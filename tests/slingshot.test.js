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
  ARCH_HEIGHT, DECK, ENVIRONMENTS, FORTRESS_Z, GROUND_DROP, HORIZON, MEADOW, MOUND, MOUND_MAX, SLING_TO_DECK, WORLD_DEFS, fitArch, frameWorld,
  environmentFor, meadowHeight, measureFlatTop, moundHeight, panoramaUV, repairFlatTop, worldTheme,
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

function readGlbTriangles(file) {
  const buf = fs.readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const prim = json.meshes[0].primitives[0];
  const read = (i) => {
    const acc = json.accessors[i];
    const view = json.bufferViews[acc.bufferView];
    const off = binStart + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[acc.type] * acc.count;
    if (acc.componentType === 5126) { const a = new Float32Array(n); for (let k = 0; k < n; k++) a[k] = buf.readFloatLE(off + k * 4); return a; }
    if (acc.componentType === 5123) { const a = new Uint16Array(n); for (let k = 0; k < n; k++) a[k] = buf.readUInt16LE(off + k * 2); return a; }
    const a = new Uint32Array(n); for (let k = 0; k < n; k++) a[k] = buf.readUInt32LE(off + k * 4); return a;
  };
  return { pos: read(prim.attributes.POSITION), nor: read(prim.attributes.NORMAL), idx: read(prim.indices) };
}

function downFacingTopTris(pos, idx) {
  let maxY = -Infinity;
  for (let i = 1; i < pos.length; i += 3) maxY = Math.max(maxY, pos[i]);
  let n = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    if ([a, b, c].some(v => pos[v * 3 + 1] < maxY - 0.004)) continue;
    const ux = pos[b * 3] - pos[a * 3]; const uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3]; const vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    if (uz * vx - ux * vz < 0) n++;
  }
  return n;
}

test('meadow world presets: one colour grade per campaign world over a complete art pack', () => {
  assert.deepEqual(WORLD_DEFS.map(w => w.id), [...WORLD_ORDER]);
  assert.equal(WORLD_DEFS[0].name, 'Sky Meadow');
  const hex = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
  for (const w of WORLD_DEFS) {
    for (const k of ['zenith', 'mid', 'fog']) assert.ok(hex(w.sky[k]), `${w.id} sky.${k}`);
    assert.ok(hex(w.grade) && hex(w.lift) && hex(w.sunColor) && hex(w.hemiSky) && hex(w.hemiGround));
    const t = worldTheme(w);
    assert.match(t.fogColor, /^#[0-9a-f]{6}$/);
    assert.equal(t.gorgeAudio, 'echo');
    // each pack folder holds the meadow grass + the 4 block maps, all WebP
    for (const f of ['ground_seamless', 'tex_wood', 'tex_wood_normal', 'tex_stone', 'tex_stone_normal']) {
      const fp = path.join(SLING, 'assets/worlds', w.pack, `${f}.webp`);
      assert.ok(fs.existsSync(fp), `missing ${fp}`);
      const head = fs.readFileSync(fp).subarray(0, 12).toString('latin1');
      assert.ok(head.startsWith('RIFF') && head.endsWith('WEBP'), `${f} is WebP`);
    }
  }
  const glb = path.join(SLING, 'assets/natural_stone_arch.glb');
  assert.ok(fs.statSync(glb).size < 1024 * 1024, 'arch GLB under 1 MB');
});

test('framing: meadow on the real floor, deck just under the sling, knoll fills the gap, horizon low in the window', () => {
  const cases = [
    { PH: 0.66, slingY: -0.1, floorY: -1.36, eyeY: 0.24, eyeZ: 0.79 },
    { PH: 1.0, slingY: 0.0, floorY: -1.2, eyeY: 0.34, eyeZ: 0.8 },
    { PH: 1.0, slingY: -0.3, floorY: -1.0, eyeY: 0.04, eyeZ: 0.8 },
    { PH: 0.8, slingY: -0.2, floorY: -0.95, eyeY: 0.14, eyeZ: 1.2 },
  ];
  for (const c of cases) {
    const f = frameWorld(c);
    const floorClamped = Math.abs(f.deckY - (c.floorY + ARCH_HEIGHT)) < 1e-9;
    assert.ok(f.deckY <= c.slingY - SLING_TO_DECK + 1e-9 || floorClamped, 'deck at most sling - 0.14 unless the floor lifts it');
    assert.ok(f.deckY >= c.slingY - SLING_TO_DECK - 0.25, 'deck close under the sling (no steep downward shots)');
    assert.ok(f.deckY >= c.floorY + ARCH_HEIGHT - 1e-9, 'arch never sinks into the floor');
    assert.ok(Math.abs(f.meadowY - c.floorY) < 1e-9, 'meadow sits on the real floor');
    assert.ok(Math.abs(f.deckY - ARCH_HEIGHT - f.moundH - f.meadowY) < 1e-9, 'knoll top meets the arch feet');
    assert.ok(f.moundH >= 0 && f.moundH <= MOUND_MAX);
    assert.ok(f.horizonAngle >= HORIZON.steepest && f.horizonAngle <= HORIZON.flattest);
    assert.ok(f.windowHorizon < 0.62, `hill line at ${f.windowHorizon} of the window`);
    assert.ok(f.blendNear < f.blendFar && f.blendFar <= 21);
  }
  // an ordinary adult setup lands the deck exactly 14 cm under the sling, with the hill line near mid-window
  const a = frameWorld(cases[0]);
  assert.ok(Math.abs(a.deckY - (-0.24)) < 1e-9);
  assert.ok(a.windowHorizon > 0.42 && a.windowHorizon < 0.52);
  // a child-height eye: deck clamps up to floor + arch height and the knoll disappears
  const kid = frameWorld({ PH: 0.66, slingY: -0.3, floorY: -0.9, eyeY: 0.04, eyeZ: 0.6 });
  assert.ok(Math.abs(kid.deckY - (-0.9 + ARCH_HEIGHT)) < 1e-9 && kid.moundH === 0);
  // no head / floor yet (desktop): still a sane layout
  const d = frameWorld({ PH: 0.66 });
  assert.ok(Number.isFinite(d.deckY) && d.meadowY < d.deckY - ARCH_HEIGHT + 1e-9);
  // knoll: flat under the arch feet, eases to zero on the meadow
  assert.ok(Math.abs(moundHeight(0, FORTRESS_Z, 0.3) - 0.3) < 1e-9);
  assert.ok(Math.abs(moundHeight(MOUND.rx, FORTRESS_Z + MOUND.rz, 0.3) - 0.3) < 1e-9);
  assert.equal(moundHeight(MOUND.rx + 3, FORTRESS_Z, 0.3), 0);
  assert.equal(moundHeight(0, FORTRESS_Z, 0), 0);
});

function webpSize(b) {
  const kind = b.subarray(12, 16).toString('latin1');
  if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) }; }
  return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
}

test('360 environments: data-driven, one 2:1 panorama each, every world maps to one', () => {
  assert.ok(ENVIRONMENTS.length >= 1);
  const ids = new Set();
  for (const e of ENVIRONMENTS) {
    assert.ok(!ids.has(e.id)); ids.add(e.id);
    for (const k of ['sky', 'yaw', 'intensity', 'ground', 'groundTexture', 'groundColor', 'blend']) assert.ok(k in e, `${e.id}.${k}`);
    assert.ok(e.blend.near < e.blend.far);
    const fp = path.join(SLING, 'assets/sky360', `${e.sky}.webp`);
    const b = fs.readFileSync(fp);
    assert.ok(b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP', `${e.sky} is WebP`);
    const { w, h } = webpSize(b);
    assert.ok(Math.abs(w / h - 2) < 0.01, `${e.sky} is 2:1 (${w}x${h})`);
    assert.ok(fs.existsSync(path.join(SLING, 'assets/worlds/meadow', `${e.groundTexture}.webp`)));
  }
  assert.equal(ENVIRONMENTS[0].id, 'woodland');
  assert.equal(ENVIRONMENTS[0].ground, false, 'first test: Mode A, the panorama alone');
  for (const w of WORLD_DEFS) assert.equal(environmentFor(w).id, w.env);
  assert.equal(environmentFor({ env: 'nope' }), ENVIRONMENTS[0]);
  // straight through the window = picture centre on the horizon row; right = right of centre; up = top
  const c = panoramaUV(0, 0, -1);
  assert.ok(Math.abs(c.u - 0.5) < 1e-12 && Math.abs(c.v - 0.5) < 1e-12);
  assert.ok(Math.abs(panoramaUV(1, 0, 0).u - 0.75) < 1e-12);
  assert.ok(Math.abs(panoramaUV(-1, 0, 0).u - 0.25) < 1e-12);
  assert.ok(Math.abs(panoramaUV(0, 1, 0).v - 1) < 1e-12 && Math.abs(panoramaUV(0, -1, 0).v) < 1e-12);
  assert.ok(Math.abs(panoramaUV(0, 0, -1, 0.1).u - 0.6) < 1e-12, 'yaw turns the picture');
  // the old window-fitted layers are gone
  for (const old of ['L0_sky', 'L1_mountains_hills', 'L2_flanking_trees', 'sky_backdrop', 'sky', 'mountains', 'hills']) {
    assert.ok(!fs.existsSync(path.join(SLING, 'assets/worlds/meadow', `${old}.webp`)), `old ${old}.webp removed`);
  }
});

test('meadow geometry: flat around the fortress, wide, rolling far away', () => {
  assert.ok(MEADOW.zNear >= 0.4 && MEADOW.zFar <= -24);
  assert.ok(2 * MEADOW.halfWidthNear >= 36, 'meadow at least 36 m wide');
  for (let x = -3; x <= 3; x += 0.5) for (let z = -0.4; z >= -5; z -= 0.5) assert.ok(Math.abs(meadowHeight(x, z)) < 1e-12);
  assert.ok(Math.abs(meadowHeight(3, -30)) > 0.01, 'rolling swells far away');
});

test('arch model: the flat-top triangle that faced down (the black triangle on Quest) is re-wound', () => {
  const { pos, nor, idx } = readGlbTriangles(path.join(SLING, 'assets/natural_stone_arch.glb'));
  assert.ok(downFacingTopTris(pos, idx) > 0, 'the raw model still has the bad triangle');
  const fixed = repairFlatTop(pos, nor, idx);
  assert.ok(fixed > 0);
  assert.equal(downFacingTopTris(pos, idx), 0);
});

test('stone arch is fitted so its flat top is exactly the 1.50 m x 0.70 m deck and its feet stand on the meadow', () => {
  const { pos, min, max } = readGlbPositions(path.join(SLING, 'assets/natural_stone_arch.glb'));
  const top = measureFlatTop(pos, 0.01);
  const deckY = -0.42;
  const fit = fitArch({ min: { x: min[0], y: min[1], z: min[2] }, max: { x: max[0], y: max[1], z: max[2] } }, top, deckY);
  const X = v => v * fit.sx + fit.px; const Y = v => v * fit.sy + fit.py; const Z = v => v * fit.sz + fit.pz;
  assert.ok(Math.abs(Y(max[1]) - deckY) < 1e-6, 'top flush with the deck');
  assert.ok(Math.abs(Y(min[1]) - (deckY - GROUND_DROP)) < 1e-6, 'feet on the knoll, arch not stretched');
  assert.ok(Math.abs(fit.sy - 1) < 0.01, 'arch keeps its own height');
  assert.ok(Math.abs(X(top.cx - top.x) + DECK.w / 2) < 1e-6 && Math.abs(X(top.cx + top.x) - DECK.w / 2) < 1e-6);
  assert.ok(Math.abs(Z(top.cz - top.z) - (FORTRESS_Z - DECK.d / 2)) < 1e-6 && Math.abs(Z(top.cz + top.z) - (FORTRESS_Z + DECK.d / 2)) < 1e-6);
  // nothing pokes above the deck, and the archway is open through the middle near the ground
  let blocked = 0;
  for (let i = 0; i < pos.length; i += 3) {
    assert.ok(Y(pos[i + 1]) <= deckY + 1e-6);
    if (Math.abs(X(pos[i])) < 0.2 && Y(pos[i + 1]) < deckY - 0.45) blocked++;
  }
  assert.equal(blocked, 0, 'arch opening is clear');
});

test('slingshot meadow world code: stencilled, disposed, no per-frame allocation in update loops', () => {
  const src = fs.readFileSync(path.join(SLING, 'world-diorama.js'), 'utf8');
  assert.ok(!/transmission/.test(src));
  // every visible material goes through clipMat (portal stencil); only the off-screen PMREM copies don't
  const mats = (src.match(/new ShaderMaterial\(/g) || []).length;
  const clipped = (src.match(/clipMat\(regM\(new ShaderMaterial\(/g) || []).length;
  assert.equal(mats - clipped, 1, 'only the PMREM copy of the panorama is unclipped');
  assert.match(src, /generateMipmaps = false/, 'panorama has no mipmaps (no seam line)');
  assert.match(src, /setEye\(/);
  assert.match(src, /envTarget\.dispose\(\)/);
  assert.match(src, /pmrem\.dispose\(\)/);
  const upd = src.slice(src.indexOf('function update(dt, time)'), src.indexOf('function dispose()'));
  assert.ok(!/new [A-Z]|\[\]|\{\s*\}|=>/.test(upd.replace(/\/\/.*$/gm, '')), 'world update() allocates');
  const dio = fs.readFileSync(path.join(SLING, 'diorama.js'), 'utf8');
  assert.match(dio, /SLINGSHOT_PORTAL_REF = 160/);
  assert.match(dio, /new GLTFLoader\(\)/);
  assert.match(dio, /natural_stone_arch\.glb\?url/);
  assert.match(dio, /archGltfRes\) r\.dispose\(\)/);
  assert.match(dio, /clipMat\(regM\(new MeshStandardMaterial/);
  assert.match(dio, /repairFlatTop\(/);
  assert.match(src, /birdsMesh\.dispose\(\)/);
  assert.match(src, /createMeadowGeometry\(groundY, frame\.moundH\)/, 'knoll is merged into the meadow mesh (disposed with it)');
  assert.ok(!/fence|bush/i.test(src + dio), 'no 3D fences or bushes');
  assert.ok(!fs.existsSync(path.join(SLING, 'meadow-props.js')));
  const game = fs.readFileSync(path.join(SLING, 'game.js'), 'utf8');
  assert.match(game, /contactShadows\.dispose\(\)/);
  const grounding = game.slice(game.indexOf('function updateGrounding('), game.indexOf('function destroyBlockEntity('));
  assert.ok(!/new [A-Z]|\[\]|=>/.test(grounding), 'grounding update allocates');
  const mats2 = fs.readFileSync(path.join(SLING, 'materials.js'), 'utf8');
  assert.ok(!/transmission:\s*[1-9]|transmission:\s*0\.[1-9]/.test(mats2));
});
