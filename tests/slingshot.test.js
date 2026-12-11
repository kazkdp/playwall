import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMMO_TYPES,
  MATERIAL_SPECS,
  clampRailHeight,
  computePseudoHapticPull,
  computeSlingshotLaunch,
  sampleTrajectoryArc,
  findArcHitTarget,
  computeTriSplitVelocities,
  evaluateImpactDamage,
  computeBlastImpulse,
  countRemainingGems,
  computeStageStars,
} from '../src/games/slingshot/ballistics.js';
import { TOTAL_LEVELS, WORLD_ORDER, LEVELS, CURRICULUM, getLevel, pieceExtents } from '../src/games/slingshot/levels.js';
import { generateFort } from '../src/games/slingshot/fort-gen.js';
import { standCheck, winCheck, play } from './slingshot-sim.mjs';
import { tutorialAim, hintsLearned, markHintsLearned, HINT_STORAGE_KEY } from '../src/games/slingshot/hints.js';
import { KIT, KIT_FILES, kitCollider, fireworkBurstPoints, FIREWORK, JELLY, GEM, FORT_SCALE } from '../src/games/slingshot/fort-config.js';
import { createGemGeometry } from '../src/games/slingshot/gems.js';
import {
  CAMPAIGN_STORAGE_KEY,
  MAX_CAMPAIGN_LEVELS,
  createDefaultProgress,
  recordLevelClear,
  getTotalStars,
  loadCampaignProgress,
  saveCampaignProgress,
} from '../src/games/slingshot/campaign.js';
import fs from 'node:fs';
import path from 'node:path';
import {
  DECK, TOWER_VIEW, GROUND_DROP, SLING_TO_DECK, VOID_DROP, WORLD_DEFS, VALID_PARTICLE_STYLES, frameWorld, worldTheme,
} from '../src/games/slingshot/world-config.js';
import { PLINTH, createRockGeometry, createTimberGeometry } from '../src/games/slingshot/plinth-geometry.js';

test('auto-height rail clamps comfortably inside wall frame for kids and adults', () => {
  const kidY = clampRailHeight(-0.20, 1.05);
  const adultY = clampRailHeight(0.30, 1.05);
  const tallY = clampRailHeight(0.95, 1.05);
  assert.ok(kidY >= -1.05 * 0.34 - 1e-6);
  assert.ok(adultY > kidY);
  assert.ok(tallY <= 1.05 * 0.16 + 1e-6);
});

test('pseudo-haptic pull introduces smooth elastic resistance lag at deep draw', () => {
  const light = computePseudoHapticPull({ x: 0, y: 0, z: 0.20 });
  const deep = computePseudoHapticPull({ x: 0, y: 0, z: 0.80 });
  assert.ok(deep.lagDist > light.lagDist, 'deeper draw produces stronger visual resistance lag');
  assert.ok(deep.visualPull.z < deep.handPull.z, 'pouch visually lags behind hand at deep draw');
  assert.ok(deep.strain > 0.8, 'deep draw reports high elastic strain');
  assert.equal(light.strain, 0, 'light pull below resistance knee has zero strain lag');
});

test('slingshot launch rejects tiny pulls below deadzone and clamps excessive pulls', () => {
  const tiny = computeSlingshotLaunch({ x: 0.01, y: 0, z: 0.02 });
  assert.equal(tiny.canFire, false);
  assert.equal(tiny.speed, 0);

  const huge = computeSlingshotLaunch({ x: 0, y: 0, z: 2.0 }, { maxPull: 0.84 });
  assert.equal(huge.canFire, true);
  assert.ok(Math.hypot(huge.clampedPull.x, huge.clampedPull.y, huge.clampedPull.z) <= 0.8401);
  assert.ok(huge.velocity.z < -4, 'must launch forward (-z) into the fortress');
  assert.ok(huge.velocity.y > 0, 'loft bias lifts trajectory smoothly');
});

test('trajectory arc curves downward under gravity and locates fortress impact target', () => {
  const pts = sampleTrajectoryArc(
    { x: 0, y: 0, z: 0.45 },
    { x: 0, y: 2.2, z: -9.5 },
    { gravity: -9.81, steps: 22, dt: 0.032, floorY: -1.5, maxDepthZ: -3.5 },
  );
  assert.ok(pts.length >= 6 && pts.length <= 22);
  assert.ok(pts[pts.length - 1].z < pts[0].z, 'arc advances into negative Z');

  const hit = findArcHitTarget(pts, [
    { x: 0, y: 0.1, z: -1.65, hx: 0.3, hy: 0.5, hz: 0.2, material: 'glass' },
  ], -1.5);
  assert.ok(hit && hit.hitType === 'block' && hit.material === 'glass');
});

test('tri-split produces 3 diverged high-speed trajectories', () => {
  const vels = computeTriSplitVelocities({ x: 0, y: 1.0, z: -9.0 }, 0.16);
  assert.equal(vels.length, 3);
  assert.ok(vels[1].x < 0 && vels[2].x > 0, 'side bearings fan left and right');
  assert.ok(vels[0].y > vels[1].y, 'center bearing lifts slightly higher');
});

test('material damage: ice is brittle, stone is tough, iron shots crack stone', () => {
  const iceHit = evaluateImpactDamage('ice', MATERIAL_SPECS.ice.hp, 4.2, 2.0, 1.0);
  const stoneHit = evaluateImpactDamage('stone', MATERIAL_SPECS.stone.hp, 3.2, 2.0, 1.0);
  assert.equal(iceHit.broken, true, 'a sharp hit shatters ice');
  assert.equal(stoneHit.broken, false, 'the same kind of hit does not break heavy stone');

  const heavyIronOnStone = evaluateImpactDamage('stone', MATERIAL_SPECS.stone.hp, 7.5, 4.0, AMMO_TYPES.iron.damageMul);
  assert.equal(heavyIronOnStone.damaged, true);
  assert.ok(heavyIronOnStone.nextHp < MATERIAL_SPECS.stone.hp * 0.4);
});

test('only Fort Kit materials remain (old gadgets removed)', () => {
  assert.deepEqual(Object.keys(MATERIAL_SPECS).sort(),
    ['battlement', 'firework', 'gem', 'ice', 'jelly', 'roof', 'sail', 'spire', 'stone', 'wood']);
  for (const l of LEVELS) for (const p of l.pieces) {
    if (!p.visualOnly) assert.ok(MATERIAL_SPECS[p.material], `${l.name}: ${p.material} has a spec`);
  }
});

test('surgical blast balance avoids wiping distant towers while delivering punchy local impulse', () => {
  assert.ok(FIREWORK.blastRadius <= 0.62, 'firework box radius stays surgical (<= 0.62m)');
  assert.ok(AMMO_TYPES.blast.blastRadius <= 0.65, 'Fuse Bomb radius stays surgical (<= 0.65m)');
  const close = computeBlastImpulse({ x: 0, y: 0, z: -1.0 }, { x: 0.1, y: 0.1, z: -0.9 }, 0.58, 6.8);
  const far = computeBlastImpulse({ x: 0, y: 0, z: -1.0 }, { x: 0.85, y: 0, z: -1.0 }, 0.58, 6.8);
  assert.equal(close.affected, true);
  assert.ok(close.impulse.y > 0 && close.impulse.z > 0);
  assert.equal(far.affected, false, 'an adjacent wing 0.85m away is spared');
});

test('stars reward shot efficiency', () => {
  assert.equal(computeStageStars({ unusedShots: 2, shotsFired: 2, parShots: 2 }), 3);
  assert.equal(computeStageStars({ unusedShots: 1, shotsFired: 2, parShots: 2 }), 3);
  assert.equal(computeStageStars({ unusedShots: 1, shotsFired: 3, parShots: 2 }), 2);
  assert.equal(computeStageStars({ unusedShots: 0, shotsFired: 4, parShots: 2 }), 1);
});

test('campaign persistence tracks best stars, unlocks next stage, and round-trips through storage', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: k => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, String(v)),
  };

  let p = createDefaultProgress();
  p = recordLevelClear(p, 1, 2);
  assert.equal(p.highestUnlocked, 2);
  assert.equal(p.currentLevel, 2);
  assert.equal(p.starsByLevel['1'], 2);

  // Replaying with fewer stars must keep the previous best
  p = recordLevelClear(p, 1, 1);
  assert.equal(p.starsByLevel['1'], 2);

  // Improving to 3 stars updates total
  p = recordLevelClear(p, 1, 3);
  p = recordLevelClear(p, 7, 2);
  assert.equal(getTotalStars(p), 5);
  assert.equal(MAX_CAMPAIGN_LEVELS, TOTAL_LEVELS);
  assert.match(CAMPAIGN_STORAGE_KEY, /v3$/, 'new 24-level campaign: old progress is not reused');

  saveCampaignProgress(p, mockStorage);
  assert.ok(mem.has(CAMPAIGN_STORAGE_KEY));
  const loaded = loadCampaignProgress(mockStorage);
  assert.equal(loaded.starsByLevel['1'], 3);
  assert.equal(loaded.starsByLevel['7'], 2);
  assert.equal(getTotalStars(loaded), 5);
});

test('Levels: 24 generated forts on the deck, no overlaps, every piece supported', () => {
  assert.equal(TOTAL_LEVELS, 24);
  assert.equal(LEVELS.length, 24);
  const names = new Set();
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    const lvl = getLevel(i);
    const P = lvl.pieces;
    names.add(lvl.name);
    assert.ok(WORLD_ORDER.includes(lvl.worldId));
    assert.equal(lvl.seed, CURRICULUM[i].seed, `${lvl.name}: the stored seed lays out (no fallback)`);
    assert.ok(P.length >= 5 && P.length <= 64, `${lvl.name}: ${P.length} pieces`);
    assert.equal(lvl.shots.length, 3, `${lvl.name}: 3 shots`);
    for (const s of lvl.shots) assert.ok(AMMO_TYPES[s], `${lvl.name} uses valid ammo ${s}`);
    assert.ok(P.filter(p => p.material === 'gem').length >= 2, `${lvl.name} has gem stars`);
    assert.ok(P.filter(p => p.shape === 'lantern').length <= 3, 'at most 3 lanterns (3 light slots)');
    for (const q of P) if (!q.visualOnly) assert.ok(MATERIAL_SPECS[q.material], `${lvl.name}: ${q.material} has a spec`);
    const E = P.map(pieceExtents);
    const eps = 1e-4;
    for (let a = 0; a < P.length; a++) {
      const A = E[a];
      assert.ok(A.x0 >= -DECK.w / 2 - eps && A.x1 <= DECK.w / 2 + eps && A.z0 >= -DECK.d / 2 - eps && A.z1 <= DECK.d / 2 + eps, `${lvl.name} #${a} on the deck`);
      assert.ok(A.y1 <= TOWER_VIEW + 0.02, `${lvl.name} #${a} fits the window view (TOWER_VIEW)`);
      for (let b = a + 1; b < P.length; b++) {
        const B = E[b];
        const overlap = A.x0 < B.x1 - eps && B.x0 < A.x1 - eps && A.y0 < B.y1 - eps && B.y0 < A.y1 - eps
          && A.z0 < B.z1 - eps && B.z0 < A.z1 - eps;
        assert.equal(overlap, false, `${lvl.name}: #${a} ${P[a].material} overlaps #${b} ${P[b].material}`);
      }
      if (P[a].shape === 'windmill') {
        const mount = P.some((q) => !q.visualOnly && q.shape === 'block' && Math.abs(q.z + q.d / 2 - P[a].mountZ) < 2e-3
          && q.x - q.w / 2 <= P[a].x && P[a].x <= q.x + q.w / 2 && q.y - q.h / 2 <= P[a].y && P[a].y <= q.y + q.h / 2);
        assert.ok(mount, `${lvl.name}: windmill #${a} mounted on a beam's front face`);
        continue;
      }
      if (P[a].visualOnly) {
        const hang = P.some((q, k) => !q.visualOnly && Math.abs(E[k].y0 - P[a].hangY) < 2e-3
          && E[k].x0 <= P[a].x && P[a].x <= E[k].x1 && E[k].z0 <= P[a].z && P[a].z <= E[k].z1);
        assert.ok(hang, `${lvl.name}: ${P[a].shape} #${a} hangs from a beam`);
        continue;
      }
      if (A.y0 > 1e-3) {
        const sup = P.some((q, k) => k !== a && !q.visualOnly && Math.abs(E[k].y1 - A.y0) < 2e-3
          && E[k].x0 < A.x1 && A.x0 < E[k].x1 && E[k].z0 < A.z1 && A.z0 < E[k].z1);
        assert.ok(sup, `${lvl.name}: #${a} ${P[a].material} rests on something`);
      }
    }
  }
  assert.equal(names.size, 24);
  assert.equal(countRemainingGems([
    { material: 'gem', broken: false },
    { material: 'gem', broken: true },
    { material: 'stone', broken: false },
  ]), 1);
});

test('Levels teach slowly (Kas 2026-12-11): one new thing per level, no firework with jelly, wood and ice first, stone least', () => {
  const kinds = (P) => new Set(P.flatMap(p => (p.shape === 'kit' && p.kit !== 'gem') ? [p.kit] : (p.shape === 'jelly' || p.visualOnly) ? [p.shape] : []));
  const seen = new Set();
  const mats = { wood: 0, ice: 0, stone: 0 };
  let allWood = 0; let allIce = 0; let threeRows = 0; let tall = 0; let long = 0;
  LEVELS.forEach((lvl, i) => {
    const P = lvl.pieces;
    const k = kinds(P);
    if (i === 0) {
      assert.equal(k.size, 0, 'level 1: just timber and stars');
      assert.ok(lvl.tutorial, 'level 1 shows the hint');
      assert.ok(P.length <= 12, 'level 1 is small');
    }
    assert.ok(!(k.has('firework') && k.has('jelly')), `${lvl.name}: a firework box and a jelly cube never share a level`);
    const fresh = [...k].filter(x => !seen.has(x));
    assert.ok(fresh.length <= 1, `${lvl.name} shows off one new thing at a time (new: ${fresh.join(', ')})`);
    for (const x of k) seen.add(x);
    const m = { wood: 0, ice: 0, stone: 0 };
    for (const p of P) if (p.shape === 'block') m[p.material]++;
    for (const x in m) mats[x] += m[x];
    if (m.stone > 0) assert.ok(i >= 16, `${lvl.name}: no stone before the Stone Keep (level 17)`);
    if (m.wood && !m.ice && !m.stone) allWood++;
    if (m.ice && !m.wood && !m.stone) allIce++;
    const zs = P.map(p => p.z);
    const xs = P.map(p => p.x);
    if (Math.max(...zs) - Math.min(...zs) > 0.5) threeRows++;
    if (Math.max(...P.map(p => p.y + p.h / 2)) > 0.52) tall++;
    if (Math.max(...xs) - Math.min(...xs) > 0.75) long++;
    if (i > 0) assert.ok(Math.max(...zs) - Math.min(...zs) > 0.2, `${lvl.name}: built in rows, not in a line`);
  });
  for (const x of ['roof', 'spire', 'battlement', 'sail', 'firework', 'jelly', 'windmill', 'bell', 'lantern']) assert.ok(seen.has(x), `${x} appears in some level`);
  const total = mats.wood + mats.ice + mats.stone;
  assert.ok(mats.stone / total <= 0.05, `stone is ${(100 * mats.stone / total).toFixed(0)}% of the blocks`);
  assert.ok(mats.ice / total >= 0.25, `ice is ${(100 * mats.ice / total).toFixed(0)}% of the blocks`);
  assert.ok(allWood >= 3 && allIce >= 3, `all-wood levels ${allWood}, all-ice levels ${allIce}`);
  assert.ok(threeRows >= 3 && tall >= 3 && long >= 3, `front-to-back ${threeRows}, tall ${tall}, long ${long}`);
  assert.equal(generateFort(CURRICULUM[0], CURRICULUM[0].seed).length, LEVELS[0].pieces.length, 'the generator is deterministic');
});

test('Level 1 hint: the target ring sits where one shot knocks a star down; learned once, never shown again', async () => {
  const lvl = LEVELS[0];
  const aim = tutorialAim(lvl.pieces);
  assert.ok(aim && aim.y > 0.03, 'the hint is on the fort');
  const r = await play(lvl.pieces, [aim]);
  assert.ok(r.got >= 1, `a shot at the hint ring collects a star (got ${r.got})`);
  const mem = new Map();
  const store = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  assert.equal(hintsLearned(store), false);
  markHintsLearned(store);
  assert.equal(hintsLearned(store), true);
  assert.equal(mem.get(HINT_STORAGE_KEY), '1');
  const src = fs.readFileSync(path.resolve('src/games/slingshot/game.js'), 'utf8');
  assert.match(src, /lvl\.tutorial && !hintsLearned\(\)/, 'hints only on the tutorial level until learned');
  assert.match(src, /hints\.dispose\(\)/);
});

test('Levels under real Havok: every fort stands once woken and 3 seed balls can win it', async () => {
  for (const lvl of LEVELS) {
    const st = await standCheck(lvl.pieces);
    assert.ok(st.stands, `${lvl.name} stands (sag ${st.sag.toFixed(3)} m, drift ${st.move.toFixed(3)} m, turn ${(st.turn * 57.3).toFixed(1)} deg)`);
    const w = await winCheck(lvl.pieces, 3);
    assert.ok(w.won, `${lvl.name}: 3 shots collect every star (got ${w.got}/${w.total})`);
  }
});

test('Fort Kit assets and payoffs: 8 GLBs + textures, procedural gem star, primitive colliders, fireworks keep out of the face', () => {
  const dir = path.resolve('src/games/slingshot/assets/fort-kit');
  for (const f of KIT_FILES) assert.ok(fs.existsSync(path.join(dir, `${f}.glb`)), `${f}.glb present`);
  assert.equal(KIT_FILES.length, 8);
  assert.ok(!fs.existsSync(path.join(dir, 'soot_imp.glb')), 'soot imp model removed (not loaded)');
  assert.ok(!fs.existsSync(path.resolve('src/games/slingshot/imps.js')), 'imps.js removed');
  assert.equal(KIT.gem.file, null, 'the gem star is procedural');
  assert.ok(FORT_SCALE < 1, 'forts scaled down');
  const g = createGemGeometry(0.13);
  g.computeBoundingBox();
  assert.equal(g.attributes.position.count / 3, 60, 'star-cut crystal: 60 facet triangles');
  assert.ok(g.attributes.facet, 'per-facet sparkle value');
  assert.ok(Math.abs(g.boundingBox.min.y) < 1e-6 && Math.abs(g.boundingBox.max.y - 0.13) < 1e-3, 'gem bottom at 0, 0.13 tall');
  assert.ok(GEM.points === 5 && GEM.fallCollect > 0);
  for (const t of ['wood_albedo', 'stone_albedo', 'wood_normal', 'stone_normal']) {
    assert.ok(fs.existsSync(path.join(dir, `${t}.webp`)), `${t}.webp present`);
  }
  for (const kind of Object.keys(KIT)) {
    const c = kitCollider(kind);
    if (kind === 'lantern' || kind === 'bell' || kind === 'windmill') { assert.equal(c, null, `${kind} is visual only`); continue; }
    assert.ok(c.length === 3 && c.every(v => v > 0 && v < 0.5), `${kind} collider is a small box`);
  }
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const eye = { x: 0, y: 0.25, z: 0.85 };
  for (let k = 0; k < 40; k++) {
    for (const p of fireworkBurstPoints(eye, 5, rnd)) {
      const d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      assert.ok(d >= FIREWORK.headBubble + FIREWORK.burstRadius - 1e-6, `burst ${d.toFixed(2)} m from the eye`);
      assert.ok(p.z > 0, 'bursts happen in the room');
    }
  }
  assert.ok(JELLY.maxScale >= 3 && JELLY.swell > 0.3, 'jelly swells ~3x (visual only)');
  const src = ['fort-kit.js', 'fort-render.js', 'gems.js', 'windmills.js', 'lanterns.js', 'jelly.js', 'fort-fx.js', 'game.js']
    .map(f => fs.readFileSync(path.resolve('src/games/slingshot', f), 'utf8')).join('\n');
  assert.ok(!/transmission\s*[:=]\s*(0\.[1-9]|[1-9])/.test(src), 'no transmission');
  assert.ok(!/new PointLight|castShadow\s*=\s*true|UnrealBloom|MinMaxSoftOcclusion/.test(src), 'no point lights, shadow maps or bloom');
  assert.ok(!/PhysicsShapeType\.TriMesh|ConvexHull/.test(src), 'primitive colliders only');
  assert.match(src, /new GLTFLoader\(\)/);
  assert.ok(!/new Worker/.test(src));
  assert.match(src, /fortKit\.dispose\(\)/);
  assert.match(src, /gems\.dispose\(\)/);
  assert.match(src, /windmills\.clear\(\)/);
  assert.match(src, /fortFx\.dispose\(\)/);
});

const SLING = path.resolve('src/games/slingshot');

function webpInfo(fp) {
  const b = fs.readFileSync(fp);
  assert.ok(b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP', `${fp} is WebP`);
  const kind = b.subarray(12, 16).toString('latin1');
  let w; let h; let alpha = false;
  if (kind === 'VP8X') { w = 1 + b.readUIntLE(24, 3); h = 1 + b.readUIntLE(27, 3); alpha = Boolean(b[20] & 0x10); }
  else if (kind === 'VP8L') { const v = b.readUInt32LE(21); w = 1 + (v & 0x3fff); h = 1 + ((v >> 14) & 0x3fff); alpha = true; }
  else { w = b.readUInt16LE(26) & 0x3fff; h = b.readUInt16LE(28) & 0x3fff; }
  return { w, h, alpha };
}

test('Ghibli day worlds: one palette per campaign world, a countryside floor instead of a void, no painted art', () => {
  assert.deepEqual(WORLD_DEFS.map(w => w.id), [...WORLD_ORDER]);
  assert.equal(WORLD_DEFS[0].name, 'Sky Meadow');
  const hex = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
  for (const w of WORLD_DEFS) {
    for (const k of ['zenith', 'mid', 'horizon', 'cloudLit', 'cloudDark', 'sun', 'mistLit', 'mistDark']) {
      assert.ok(hex(w.sky[k]), `${w.id} sky.${k}`);
    }
    for (const k of ['a', 'b', 'c', 'hedge']) assert.ok(hex(w.ground[k]), `${w.id} ground.${k}`);
    assert.ok(w.ground.lights >= 0 && w.ground.lights <= 1);
    assert.ok(Math.abs(w.sky.sunU) <= 1 && w.sky.sunV > 0.3 && w.sky.sunV <= 1, `${w.id} sun in the sky`);
    assert.ok(w.sky.stars >= 0 && w.sky.stars <= 1);
    assert.ok(hex(w.keyColor) && hex(w.hemiSky) && hex(w.hemiGround) && hex(w.particleColor));
    assert.ok(VALID_PARTICLE_STYLES.includes(w.particleMode));
    const t = worldTheme(w);
    assert.match(t.fogColor, /^#[0-9a-f]{6}$/);
    assert.equal(t.gorgeAudio, undefined); // things land in the meadow now (playMeadowLanding)
  }
  // every painted backdrop, the arch, the 360 sky and the platform GLBs are gone
  for (const old of ['assets/worlds', 'assets/platforms', 'assets/sky360', 'assets/natural_stone_arch.glb', 'world-diorama.js']) {
    assert.ok(!fs.existsSync(path.join(SLING, old)), `${old} removed`);
  }
});

test('framing: floating deck just under the sling, tower kept in the window', () => {
  const cases = [
    { PH: 0.66, slingY: -0.1, eyeY: 0.24, eyeZ: 0.79 },
    { PH: 1.0, slingY: 0.0, eyeY: 0.34, eyeZ: 0.8 },
    { PH: 1.0, slingY: -0.3, eyeY: 0.04, eyeZ: 0.8 },
    { PH: 0.8, slingY: -0.2, eyeY: 0.14, eyeZ: 1.2 },
  ];
  for (const c of cases) {
    const f = frameWorld(c);
    assert.ok(f.deckY <= c.slingY - SLING_TO_DECK + 1e-9, 'deck at most sling - 0.14');
    assert.ok(f.deckY > -c.PH * 0.5, 'deck inside the window');
    assert.ok(Math.abs(f.voidY - (f.deckY - VOID_DROP)) < 1e-9);
    assert.ok(f.win.h > 0 && f.win.top > f.win.bot);
    assert.ok(f.eye.z === c.eyeZ && f.eye.y === c.eyeY);
  }
  const a = frameWorld(cases[0]);
  assert.ok(a.deckY >= -0.66 * 0.42 - 1e-9, 'deck never below -0.42 PH');
  for (const c of cases) {
    const f = frameWorld(c);
    assert.ok(Math.abs(f.groundY - (f.deckY - GROUND_DROP)) < 1e-9, 'countryside floor far below the deck');
  }
  const d = frameWorld({ PH: 0.66 });
  assert.ok(Number.isFinite(d.deckY) && d.voidY < d.deckY);
});

test('sky-plinth: procedural, deck slab covers the collider, low-poly crag and timber under it', () => {
  assert.ok(PLINTH.slab.w >= DECK.w && PLINTH.slab.d >= DECK.d, 'slab covers the deck');
  assert.ok(PLINTH.slab.w - DECK.w <= 0.04 && PLINTH.slab.d - DECK.d <= 0.04, 'slab hugs the deck');
  const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const rock = createRockGeometry();
  const wood = createTimberGeometry();
  for (const g of [rock, wood]) {
    for (const a of ['position', 'normal', 'uv']) assert.ok(g.attributes[a], `has ${a}`);
    g.computeBoundingBox();
    assert.ok(g.boundingBox.max.y <= -PLINTH.slab.h + 0.001, 'everything sits under the slab (the deck top stays flat)');
    assert.ok(g.boundingBox.max.x <= PLINTH.slab.w / 2 && g.boundingBox.max.z <= PLINTH.slab.d / 2, 'inside the slab footprint');
  }
  assert.ok(rock.attributes.color, 'crag darkens towards the tip (baked colour)');
  assert.ok(rock.boundingBox.min.y < -0.75, 'a deep crag under the deck');
  assert.ok(tri(rock) + tri(wood) <= 300, `crag + timber ${tri(rock) + tri(wood)} triangles`);
  for (const f of ['platform_top_albedo', 'platform_rock_albedo']) {
    const info = webpInfo(path.join(SLING, 'assets/plinth', `${f}.webp`));
    assert.ok(info.w <= 1024 && info.h <= 1024, `${f} small`);
  }
  const src = fs.readFileSync(path.join(SLING, 'plinth.js'), 'utf8');
  assert.ok(!/GLTFLoader|\.glb/.test(src), 'no GLB');
  assert.ok(!/PhysicsBody|setPosition/.test(src), 'the plinth never touches physics (deck collider stays static in game.js)');
  assert.match(src, /pebbles\.dispose\(\)/);
});

test('slingshot world code: stencilled, disposed, no per-frame allocation in update loops', () => {
  const src = fs.readFileSync(path.join(SLING, 'sky-world.js'), 'utf8');
  assert.ok(!/transmission/.test(src));
  // every visible material goes through clipMat (portal stencil); only the off-screen PMREM copy doesn't
  const mats = (src.match(/new ShaderMaterial\(/g) || []).length;
  const clipped = (src.match(/clipMat\(regM\(new ShaderMaterial\(/g) || []).length;
  assert.equal(mats - clipped, 1);
  assert.match(src, /envTarget\.dispose\(\)/);
  assert.match(src, /pmrem\.dispose\(\)/);
  assert.ok(!/TextureLoader|\.webp|\.png|\.jpg/.test(src), 'nothing painted: the sky and fields are all shader and geometry');
  const upd = src.slice(src.indexOf('function update(dt, time)'), src.indexOf('function dispose()'));
  assert.ok(!/new [A-Z]|\[\]|\{\s*\}|=>/.test(upd.replace(/\/\/.*$/gm, '')), 'world update() allocates');
  const dio = fs.readFileSync(path.join(SLING, 'diorama.js'), 'utf8');
  assert.match(dio, /SLINGSHOT_PORTAL_REF = 160/);
  assert.match(dio, /createPlinth\(/);
  assert.ok(!/GLTFLoader|\.glb|PointLight/.test(dio), 'no platform GLBs, no point lights');
  const game = fs.readFileSync(path.join(SLING, 'game.js'), 'utf8');
  assert.match(game, /contactShadows\.dispose\(\)/);
  assert.ok(!/setPlatform|portalMats|buildPieceVisual|glassLink|cursedUrn|swayPlatform|ricochet/.test(game), 'old gadgets and platform code gone');
  const grounding = game.slice(game.indexOf('function updateGrounding('), game.indexOf('function destroyBlockEntity('));
  assert.ok(!/new [A-Z]|\[\]|=>/.test(grounding), 'grounding update allocates');
  const mats2 = fs.readFileSync(path.join(SLING, 'materials.js'), 'utf8');
  assert.ok(!/transmission|buildPieceVisual|applyWorldTextures/.test(mats2));

});

test('feel pack: blocks split into chunks that fit the block, fort held (not rebuilt) until woken, real firework shells', async () => {
  const { splitBlock } = await import('../src/games/slingshot/chunks.js');
  for (const [w, h, d] of [[0.3, 0.03, 0.08], [0.06, 0.24, 0.06], [0.1, 0.1, 0.1]]) {
    for (const n of [2, 3]) {
      const parts = splitBlock(w, h, d, n, () => 0.5);
      assert.equal(parts.length, n);
      const L = w >= h && w >= d ? 0 : (h >= d ? 1 : 2);
      const sum = parts.reduce((a, p) => a + p.size[L], 0);
      assert.ok(Math.abs(sum - [w, h, d][L]) < 1e-9, 'pieces add up to the block length');
      for (const p of parts) {
        for (let k = 0; k < 3; k++) {
          assert.ok(p.size[k] > 0 && p.size[k] <= [w, h, d][k] + 1e-9, 'a piece never outgrows its block');
          assert.ok(Math.abs(p.offset[k]) + p.size[k] / 2 <= [w, h, d][k] / 2 + 1e-9, 'a piece stays inside the block');
        }
      }
    }
  }
  const game = fs.readFileSync(path.join(SLING, 'game.js'), 'utf8');
  const wake = game.slice(game.indexOf('function wakeFort()'), game.indexOf('function readEyeLocal('));
  assert.ok(!/createBlockPhysicsEntity|dispose\(/.test(wake), 'waking the fort rebuilds no bodies');
  assert.match(wake, /setValue\(PhysicsBody, 'gravityFactor', 1\.0\)/);
  assert.ok(!/hitstop/i.test(game), 'no hit-stop');
  assert.ok(!/addShake|havok-direct|isDirectHavok/.test(game), 'no world shake, one physics engine');
  assert.match(game, /updateFrequency: 90/);
  assert.match(game, /chunks\.clear\(\)/);
  const fx = fs.readFileSync(path.join(SLING, 'fort-fx.js'), 'utf8');
  for (const shell of ['peony', 'willow', 'ring', 'crackle']) assert.match(fx, new RegExp(`'${shell}'`));
  const shatter = game.slice(game.indexOf("} else if (b.material === 'firework') {"), game.indexOf('const look = KIT_BURST'));
  assert.match(shatter, /quiet|, true\)/, 'a firework box lifts off quietly, no explosion');
  assert.ok(!/new PointLight|castShadow\s*=\s*true/.test(fs.readFileSync(path.join(SLING, 'chunks.js'), 'utf8') + fx));
});
