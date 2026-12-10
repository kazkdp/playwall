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
  countRemainingCrystals,
  countRemainingHazards,
  computeStageStars,
} from '../src/games/slingshot/ballistics.js';
import { TOTAL_LEVELS, LEVELS_PER_WORLD, WORLD_ORDER, LEVELS, getLevel, getMood } from '../src/games/slingshot/levels.js';
import {
  CAMPAIGN_STORAGE_KEY,
  createDefaultProgress,
  recordLevelClear,
  getTotalStars,
  getWorldIndexForLevel,
  getLevelInWorld,
  loadCampaignProgress,
  saveCampaignProgress,
} from '../src/games/slingshot/campaign.js';
import fs from 'node:fs';
import path from 'node:path';
import {
  LAYERS, LAYER_ASPECT, LAYER_HORIZON_V, DECK, HORIZON, PLATFORMS, SLING_TO_DECK, VOID_DROP, WORLD_DEFS, frameWorld,
  paintingArc, platformForLevel, worldTheme,
} from '../src/games/slingshot/world-config.js';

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

test('material damage reflects glass brittleness, stone toughness, and indestructible gadgets', () => {
  const glassHit = evaluateImpactDamage('glass', MATERIAL_SPECS.glass.hp, 3.2, 2.0, 1.0);
  const stoneHit = evaluateImpactDamage('stone', MATERIAL_SPECS.stone.hp, 3.2, 2.0, 1.0);
  const ricochetHit = evaluateImpactDamage('ricochet', MATERIAL_SPECS.ricochet.hp, 14.0, 8.0, 2.0);
  assert.equal(glassHit.broken, true, 'sharp hit shatters glass immediately');
  assert.equal(stoneHit.broken, false, 'same hit does not break heavy stone');
  assert.equal(ricochetHit.damaged, false, 'brass ricochet plates never break');

  const heavyIronOnStone = evaluateImpactDamage('stone', MATERIAL_SPECS.stone.hp, 7.5, 4.0, AMMO_TYPES.iron.damageMul);
  assert.equal(heavyIronOnStone.damaged, true);
  assert.ok(heavyIronOnStone.nextHp < MATERIAL_SPECS.stone.hp * 0.4);
});

test('surgical blast balance avoids wiping distant towers while delivering punchy local impulse', () => {
  assert.ok(MATERIAL_SPECS.tnt.blastRadius <= 0.62, 'TNT radius stays surgical (<= 0.62m)');
  assert.ok(AMMO_TYPES.blast.blastRadius <= 0.65, 'Fuse Bomb radius stays surgical (<= 0.65m)');
  const close = computeBlastImpulse({ x: 0, y: 0, z: -1.0 }, { x: 0.1, y: 0.1, z: -0.9 }, 0.58, 6.8);
  const far = computeBlastImpulse({ x: 0, y: 0, z: -1.0 }, { x: 0.85, y: 0, z: -1.0 }, 0.58, 6.8);
  assert.equal(close.affected, true);
  assert.ok(close.impulse.y > 0 && close.impulse.z > 0);
  assert.equal(far.affected, false, 'adjacent wing 0.85m away is spared from surgical TNT');
});

test('star mastery rewards shot efficiency and penalizes broken cursed hazard urns', () => {
  assert.equal(computeStageStars({ unusedShots: 2, shotsFired: 2, parShots: 2, cursedBroken: 0 }), 3);
  assert.equal(computeStageStars({ unusedShots: 1, shotsFired: 2, parShots: 2, cursedBroken: 0 }), 3);
  assert.equal(computeStageStars({ unusedShots: 1, shotsFired: 3, parShots: 2, cursedBroken: 0 }), 2);
  assert.equal(computeStageStars({ unusedShots: 0, shotsFired: 4, parShots: 2, cursedBroken: 0 }), 1);
  // Cursed urn deducts 1 star but never below 1 star on stage clear
  assert.equal(computeStageStars({ unusedShots: 2, shotsFired: 2, parShots: 2, cursedBroken: 1 }), 2);
  assert.equal(computeStageStars({ unusedShots: 0, shotsFired: 4, parShots: 2, cursedBroken: 2 }), 1);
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
  p = recordLevelClear(p, 41, 2);
  assert.equal(getTotalStars(p), 5);
  assert.equal(getWorldIndexForLevel(1), 0);
  assert.equal(getWorldIndexForLevel(40), 0);
  assert.equal(getWorldIndexForLevel(41), 1);
  assert.equal(getLevelInWorld(41), 1);
  assert.equal(getWorldIndexForLevel(200), 4);
  assert.equal(getLevelInWorld(200), 40);

  saveCampaignProgress(p, mockStorage);
  assert.ok(mem.has(CAMPAIGN_STORAGE_KEY));
  const loaded = loadCampaignProgress(mockStorage);
  assert.equal(loaded.starsByLevel['1'], 3);
  assert.equal(loaded.starsByLevel['41'], 2);
  assert.equal(getTotalStars(loaded), 5);
});

test('all 200 campaign levels have valid bounds, finite shot queues, zero spawn overlaps, and proper gadget schedule', () => {
  assert.equal(TOTAL_LEVELS, 200);
  assert.equal(LEVELS.length, 200);
  assert.equal(WORLD_ORDER.length, 5);

  let bossCount = 0;
  let w1TntCount = 0;
  let w2GadgetCount = 0;
  let w3GadgetCount = 0;
  let w4GadgetCount = 0;
  let w5ComboCount = 0;

  for (let i = 0; i < TOTAL_LEVELS; i++) {
    const lvl = getLevel(i);
    const expectedWorld = WORLD_ORDER[Math.floor(i / LEVELS_PER_WORLD)];
    assert.equal(lvl.worldId, expectedWorld, `level ${i + 1} belongs to world ${expectedWorld}`);
    assert.ok(Array.isArray(lvl.shots) && lvl.shots.length >= 3 && lvl.shots.length <= 6, `level ${i + 1} has 3-6 curated shots`);
    for (const s of lvl.shots) {
      assert.ok(AMMO_TYPES[s], `level ${i + 1} uses valid ammo ${s}`);
    }
    assert.ok(lvl.parShots >= 1 && lvl.parShots <= lvl.shots.length, `level ${i + 1} parShots valid`);
    assert.ok(lvl.pieces.length >= 8, `level ${i + 1} has substantial structure`);
    assert.ok(getMood(lvl.mood).skyTop > 0);
    if (lvl.isBoss) bossCount++;

    const crystals = lvl.pieces.filter(p => p.material === 'crystal');
    assert.ok(crystals.length >= 1, `level ${i + 1} has at least 1 Crystal Relic`);

    const mats = new Set(lvl.pieces.map(p => p.material));
    if (i < 40 && mats.has('tnt')) w1TntCount++;
    if (i >= 40 && i < 80 && (mats.has('boulder') || mats.has('pendulumWeight'))) w2GadgetCount++;
    if (i >= 80 && i < 120 && (mats.has('ricochet') || mats.has('ice') || mats.has('tnt'))) w3GadgetCount++;
    if (i >= 120 && i < 160 && (mats.has('swayPlatform') || mats.has('cursedUrn'))) w4GadgetCount++;
    if (i >= 160) {
      const gadgetTypes = ['boulder', 'pendulumWeight', 'ricochet', 'ice', 'swayPlatform', 'cursedUrn', 'tnt']
        .filter(g => mats.has(g)).length;
      if (gadgetTypes >= 2) w5ComboCount++;
    }

    // Bounds & zero AABB spawn interpenetration check across every piece in all 200 stages
    const EPS = 0.004;
    for (let a = 0; a < lvl.pieces.length; a++) {
      const pa = lvl.pieces[a];
      assert.ok(pa.y - pa.h * 0.5 >= -0.002, `level ${i + 1} piece ${a} (${pa.material}) does not sink below deck`);
      assert.ok(Math.abs(pa.x) + pa.w * 0.5 <= 0.90, `level ${i + 1} piece ${a} stays inside courtyard width`);
      if (pa.material === 'ricochet' || pa.rz) continue; // tilted deflector plates have rotated local bounds

      for (let b = a + 1; b < lvl.pieces.length; b++) {
        const pb = lvl.pieces[b];
        if (pb.material === 'ricochet' || pb.rz) continue;
        const ox = (pa.w + pb.w) * 0.5 - Math.abs(pa.x - pb.x);
        const oy = (pa.h + pb.h) * 0.5 - Math.abs(pa.y - pb.y);
        const oz = (pa.d + pb.d) * 0.5 - Math.abs(pa.z - pb.z);
        const overlaps = ox > EPS && oy > EPS && oz > EPS;
        assert.equal(
          overlaps,
          false,
          `level ${i + 1} (${lvl.name}) overlap between #${a} ${pa.material}@(${pa.x},${pa.y},${pa.z}) and #${b} ${pb.material}@(${pb.x},${pb.y},${pb.z}) [ox=${ox.toFixed(3)}, oy=${oy.toFixed(3)}, oz=${oz.toFixed(3)}]`,
        );
      }
    }
  }

  assert.equal(w1TntCount, 0, 'World 1 (Levels 1-40) has ZERO TNT kegs');
  assert.ok(w2GadgetCount >= 25, 'World 2 prominently features Boulders & Pendulum Drops');
  assert.ok(w3GadgetCount >= 30, 'World 3 prominently features Ricochet Plates, Ice Sliders & Shielded TNT');
  assert.ok(w4GadgetCount >= 30, 'World 4 prominently features Swaying Platforms & Cursed Hazard Urns');
  assert.ok(w5ComboCount >= 30, 'World 5 combines multiple world gadgets in master fortresses');
  assert.equal(bossCount, 25, 'Campaign features 25 milestone boss fortresses (5 per world)');

  assert.equal(countRemainingCrystals([
    { material: 'crystal', broken: false },
    { material: 'crystal', broken: true },
    { material: 'stone', broken: false },
  ]), 1);
  assert.equal(countRemainingHazards([
    { material: 'cursedUrn', broken: false },
    { material: 'cursedUrn', broken: true },
  ]), 1);
});

const SLING = path.resolve('src/games/slingshot');

function readGlbPositions(file) {
  const buf = fs.readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const accIdx = json.meshes[0].primitives[0].attributes.POSITION;
  const acc = json.accessors[accIdx];
  const view = json.bufferViews[acc.bufferView];
  const off = binStart + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const out = new Float32Array(acc.count * 3);
  for (let i = 0; i < out.length; i++) out[i] = buf.readFloatLE(off + i * 4);
  return { pos: out, min: acc.min, max: acc.max };
}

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

test('world presets: one colour grade per campaign world over a complete art pack (far art only)', () => {
  assert.deepEqual(WORLD_DEFS.map(w => w.id), [...WORLD_ORDER]);
  assert.equal(WORLD_DEFS[0].name, 'Sky Meadow');
  const hex = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
  for (const w of WORLD_DEFS) {
    for (const k of ['zenith', 'mid', 'fog']) assert.ok(hex(w.sky[k]), `${w.id} sky.${k}`);
    assert.ok(hex(w.grade) && hex(w.lift) && hex(w.sunColor) && hex(w.hemiSky) && hex(w.hemiGround));
    const t = worldTheme(w);
    assert.match(t.fogColor, /^#[0-9a-f]{6}$/);
    assert.equal(t.gorgeAudio, 'echo');
    for (const f of ['L0_sky', 'L1_mountains', 'tex_wood', 'tex_wood_normal', 'tex_stone', 'tex_stone_normal']) {
      webpInfo(path.join(SLING, 'assets/worlds', w.pack, `${f}.webp`));
    }
  }
  // nothing near is painted any more, and the grounded arch / meadow art is gone
  for (const old of ['L1_mountains_hills', 'L2_flanking_trees', 'ground_seamless', 'sky_backdrop', 'sky', 'mountains', 'hills']) {
    assert.ok(!fs.existsSync(path.join(SLING, 'assets/worlds/meadow', `${old}.webp`)), `old ${old}.webp removed`);
  }
  assert.ok(!fs.existsSync(path.join(SLING, 'assets/natural_stone_arch.glb')));
  assert.ok(!fs.existsSync(path.join(SLING, 'assets/sky360')));
});

test('framing: floating deck just under the sling, tower kept in the window, painted horizon low in the window', () => {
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
    assert.ok(f.horizonAngle >= HORIZON.steepest && f.horizonAngle <= HORIZON.flattest);
    assert.ok(f.windowHorizon < 0.6, `horizon at ${f.windowHorizon} of the window`);
    assert.ok(f.win.h > 0 && f.win.top > f.win.bot);
  }
  const a = frameWorld(cases[0]);
  assert.ok(Math.abs(a.deckY - (-0.24)) < 1e-9, 'ordinary adult: deck exactly 14 cm under the sling');
  assert.ok(a.windowHorizon > 0.4 && a.windowHorizon < 0.5);
  const d = frameWorld({ PH: 0.66 });
  assert.ok(Number.isFinite(d.deckY) && d.voidY < d.deckY);
});

test('painted layers: fitted to the window (16:9 kept), mirrored past the sides, mist reaches below the window', () => {
  const f = frameWorld({ PW: 1.1, PH: 0.66, slingY: -0.1, eyeY: 0.24, eyeZ: 0.79 });
  const arc = paintingArc(f.horizonAngle, undefined, f.win);
  assert.ok(Math.abs(arc.span - (2 * arc.hA) / LAYER_ASPECT) < 1e-9, '16:9 kept: no squash or stretch');
  assert.ok(arc.hA >= f.win.h * 1.3 - 1e-9, 'covers the window width with margin');
  assert.ok(arc.v1 > f.win.top, 'picture top above the window top (no cropped sky)');
  assert.ok(arc.span < 1.0 && arc.hA < 0.9, 'not a wide panorama: the mountains stay as big as in the picture');
  assert.ok(arc.vLow <= f.win.bot - 0.2 && arc.vLow <= arc.v0, 'mist reaches under the window bottom');
  assert.ok(Math.abs(arc.v0 + arc.horizonV * arc.span - arc.horizonAngle) < 1e-12, 'horizon row sits at the horizon angle');
  assert.ok(LAYER_HORIZON_V > 0.3 && LAYER_HORIZON_V < 0.42);
  assert.deepEqual(LAYERS.map(l => l.id), ['sky', 'mountains'], 'far art only: sky + far mountains');
  assert.ok(LAYERS[1].R < LAYERS[0].R);
  for (const l of LAYERS) {
    assert.ok(l.mirror >= 2, 'mirrored wide enough that leaning never finds an edge');
    assert.ok(arc.hA * l.mirror < Math.PI);
    const info = webpInfo(path.join(SLING, 'assets/worlds/meadow', `${l.file}.webp`));
    assert.equal(info.alpha, l.alpha, `${l.file} alpha`);
    assert.ok(Math.abs(info.w / info.h - LAYER_ASPECT) < 0.01, `${l.file} is 16:9`);
  }
});

test('floating platforms: 3 GLBs with a flat 1.50 x 0.70 m top at y = 0, one per level in turn', () => {
  assert.equal(PLATFORMS.length, 3);
  for (const p of PLATFORMS) {
    const fp = path.join(SLING, 'assets/platforms', `${p.file}.glb`);
    assert.ok(fs.statSync(fp).size < 1024 * 1024, `${p.file} under 1 MB`);
    const { pos, min, max } = readGlbPositions(fp);
    assert.ok(Math.abs(max[1]) < 1e-4, 'top at y = 0');
    assert.ok(Math.abs(max[0] - DECK.w / 2) < 0.01 && Math.abs(min[0] + DECK.w / 2) < 0.01, 'deck width');
    assert.ok(Math.abs(max[2] - DECK.d / 2) < 0.01 && Math.abs(min[2] + DECK.d / 2) < 0.01, 'deck depth');
    assert.ok(Math.abs(-min[1] - p.depth) < 0.01, 'depth matches the model');
    // the top really is a flat surface over the whole deck (corners present at y = 0)
    let top = 0;
    for (let i = 0; i < pos.length; i += 3) if (Math.abs(pos[i + 1]) < 0.003) top++;
    assert.ok(top >= 4);
  }
  assert.deepEqual([0, 1, 2, 3].map(i => platformForLevel(i).id), ['basalt', 'timber_fort', 'mossy_islet', 'basalt']);
});

test('slingshot world code: stencilled, disposed, no per-frame allocation in update loops', () => {
  const src = fs.readFileSync(path.join(SLING, 'world-diorama.js'), 'utf8');
  assert.ok(!/transmission/.test(src));
  // every visible material goes through clipMat (portal stencil); only the off-screen PMREM copies don't
  const mats = (src.match(/new ShaderMaterial\(/g) || []).length;
  const clipped = (src.match(/clipMat\(regM\(new ShaderMaterial\(/g) || []).length;
  assert.equal(mats - clipped, 2);
  assert.match(src, /envTarget\.dispose\(\)/);
  assert.match(src, /pmrem\.dispose\(\)/);
  const upd = src.slice(src.indexOf('function update(dt, time)'), src.indexOf('function dispose()'));
  assert.ok(!/new [A-Z]|\[\]|\{\s*\}|=>/.test(upd.replace(/\/\/.*$/gm, '')), 'world update() allocates');
  assert.ok(!/meadow|Meadow|mound/.test(src.replace(/assets\/worlds\/meadow/g, '')), 'no 3D meadow or knoll');
  const dio = fs.readFileSync(path.join(SLING, 'diorama.js'), 'utf8');
  assert.match(dio, /SLINGSHOT_PORTAL_REF = 160/);
  assert.match(dio, /new GLTFLoader\(\)/);
  assert.match(dio, /assets\/platforms\/\*\.glb/);
  assert.match(dio, /platformGltfRes\) r\.dispose\(\)/);
  assert.match(dio, /clipMat\(regM\(new MeshStandardMaterial/);
  assert.ok(!/arch/i.test(dio.replace(/archive/g, '')), 'no stone arch');
  assert.match(src, /birdsMesh\.dispose\(\)/);
  assert.ok(!/fence|bush/i.test(src + dio), 'no 3D fences or bushes');
  const game = fs.readFileSync(path.join(SLING, 'game.js'), 'utf8');
  assert.match(game, /contactShadows\.dispose\(\)/);
  assert.match(game, /diorama\.setPlatform\(stageIndex\)/);
  assert.ok(!/MEADOW_Y|moundH/.test(game), 'no meadow or knoll colliders');
  const grounding = game.slice(game.indexOf('function updateGrounding('), game.indexOf('function destroyBlockEntity('));
  assert.ok(!/new [A-Z]|\[\]|=>/.test(grounding), 'grounding update allocates');
  const mats2 = fs.readFileSync(path.join(SLING, 'materials.js'), 'utf8');
  assert.ok(!/transmission:\s*[1-9]|transmission:\s*0\.[1-9]/.test(mats2));
});
