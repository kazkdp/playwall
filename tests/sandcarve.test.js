// Unit tests for Sand Carve: decoupled 160x200 sand grid, continuous capsule carving,
// 12-point circle-vs-grid sliding (no snagging), dormant pockets, multiplier gates,
// void pits, curved 3D chute -> counted marbles spilling over the floor & Quest furniture bouncing.
import test from 'node:test';
import assert from 'node:assert/strict';

import { LEVELS, PALETTES, DORMANT_COLOR } from '../src/games/sandcarve/levels.js';
import {
  SandField, GRID_W, GRID_H, CELL_AIR, CELL_SAND, CELL_ROCK,
  MARBLE_R_U, CARVE_R_U,
} from '../src/games/sandcarve/sand-field.js';
import { MarbleSim } from '../src/games/sandcarve/physics.js';

const byId = id => LEVELS.find(l => l.id === id);

test('Sand Carve defines 20 curated levels with valid palettes and wide carve brush >= 1.9x marble radius', () => {
  assert.equal(LEVELS.length, 20);
  assert.ok(CARVE_R_U >= MARBLE_R_U * 1.9, 'brush radius must be >= 1.9x marble radius');
  for (const lvl of LEVELS) {
    assert.ok(PALETTES[lvl.palette], `level ${lvl.id} has valid palette`);
    assert.ok(lvl.quota >= 5, `level ${lvl.id} has positive quota`);
    assert.ok(lvl.spawns.length >= 1, `level ${lvl.id} has spawn cluster`);
  }
});

test('SandField 160x200 grid carves continuous capsules, protects rocks, and only dirty-flags when carved', () => {
  const field = new SandField();
  assert.equal(field.grid.length, GRID_W * GRID_H);
  const rockLevel = byId(10); // two rock barriers
  field.loadLevel(rockLevel, PALETTES[rockLevel.palette]);

  // A new level uploads the whole carve mask once, then idle frames upload nothing
  assert.equal(field.flushTexture(), true);
  assert.equal(field.flushTexture(), false);

  // Fast diagonal swipe leaves continuous open air tunnel with zero gaps
  const res = field.carveCapsule(0.25, 0.16, 0.72, 0.34, CARVE_R_U);
  assert.ok(res.carvedCells > 200, 'wide capsule removes sand');
  assert.equal(field.flushTexture(), true, 'dirty flag set after carving');
  assert.equal(field.flushTexture(), false, 'dirty flag cleared on subsequent idle frame');

  // Sample 10 points along the carved stroke centerline — all non-rock points must be open air
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const u = 0.25 + (0.72 - 0.25) * t;
    const v = 0.16 + (0.34 - 0.16) * t;
    assert.notEqual(field.cellAtUV(u, v), CELL_SAND, `no stray sand along capsule t=${t}`);
  }

  // Scraping an indestructible rock barrier must report hitRock and keep CELL_ROCK intact
  const rock = rockLevel.rocks[0];
  const midU = (rock.u0 + rock.u1) * 0.5;
  const midV = (rock.v0 + rock.v1) * 0.5;
  const rockRes = field.carveCapsule(midU, midV, midU, midV, CARVE_R_U);
  assert.equal(rockRes.hitRock, true);
  assert.equal(field.cellAtUV(midU, midV), CELL_ROCK);
});

function runLevel1(layout) {
  const field = new SandField();
  field.loadLevel(LEVELS[0], PALETTES[0]);

  let collects = 0;
  let floorBounces = 0;
  let won = false;
  let levelCompleted = false;

  const sim = new MarbleSim(field, {
    onCollect: () => { collects++; },
    onFloorBounce: () => { floorBounces++; },
    onWin: () => { won = true; },
    onLevelComplete: () => { levelCompleted = true; },
  });
  sim.setLayout(layout);
  sim.loadLevel(LEVELS[0]);

  // Carve a gentle S-curve from the top marble pocket (0.30, 0.14) down into the bottom chute (0.50, 0.94)
  field.carveCapsule(0.30, 0.14, 0.60, 0.45, CARVE_R_U);
  field.carveCapsule(0.60, 0.45, 0.38, 0.72, CARVE_R_U);
  field.carveCapsule(0.38, 0.72, 0.50, 0.95, CARVE_R_U);

  // Marbles count as they leave the chute, spill over the floor, then the next level loads
  let spread = 0;
  for (let i = 0; i < 900; i++) {
    sim.step(1 / 60);
    const floorXs = sim.marbles.filter(m => m.active && m.mode === 'floor').map(m => m.x);
    if (floorXs.length > 1) spread = Math.max(spread, Math.max(...floorXs) - Math.min(...floorXs));
    if (levelCompleted) break;
  }
  return { collects, floorBounces, won, levelCompleted, spread };
}

test('Level 1 tunnel: marbles count out of the chute, spill across the real floor, and the next level loads', () => {
  const r = runLevel1({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
  assert.ok(r.collects >= LEVELS[0].quota, `expected >= ${LEVELS[0].quota} marbles out of the chute, got ${r.collects}`);
  assert.equal(r.won, true, 'reaching the quota should start the win celebration');
  assert.ok(r.floorBounces > 0, 'marbles should bounce on the real floor');
  assert.ok(r.spread > 0.08, `marbles should spread out over the floor (spread ${r.spread.toFixed(3)} m)`);
  assert.equal(r.levelCompleted, true, 'level should advance after the celebration');
});

test('Level 1 still advances when the wall sits low (chute exit close to the floor)', () => {
  // Board bottom only ~0.25 m above the floor: the old jar was pushed out of the marbles' path here
  const r = runLevel1({ boardW: 0.65, boardH: 0.8125, boardCenterY: -0.6, floorY: -1.25 });
  assert.equal(r.levelCompleted, true, 'level should advance on a low wall too');
});

test('Level 7 dormant gray marbles wake into colorful active marbles on contact', () => {
  const lvl = byId(7);
  const field = new SandField();
  field.loadLevel(lvl, PALETTES[lvl.palette]);
  let woke = 0;
  const sim = new MarbleSim(field, { onWake: () => { woke++; } });
  sim.setLayout({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
  sim.loadLevel(lvl);

  const dormantBefore = sim.marbles.filter(m => m.active && m.mode === 'dormant' && m.color === DORMANT_COLOR).length;
  assert.equal(dormantBefore, 7);

  // Carve from top spawn (0.28, 0.13) into the sleeping pocket (0.70, 0.50)
  field.carveCapsule(0.28, 0.13, 0.28, 0.28, CARVE_R_U);
  field.carveCapsule(0.28, 0.28, 0.70, 0.50, CARVE_R_U);
  for (let i = 0; i < 200; i++) sim.step(1 / 60);

  assert.ok(woke >= 4, `expected sleeping pocket marbles to wake on contact, got ${woke}`);
});

test('Level 15 multiplier gates clone marbles that all count out of the chute', () => {
  const lvl = byId(15);
  const field = new SandField();
  field.loadLevel(lvl, PALETTES[lvl.palette]);
  let gateHits = 0;
  const sim = new MarbleSim(field, { onGateTrigger: () => { gateHits++; } });
  sim.setLayout({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
  sim.loadLevel(lvl);

  // Straight wide chute through both x2 and +5 multiplier gates
  field.carveCapsule(0.50, 0.13, 0.50, 0.96, CARVE_R_U * 1.1);
  for (let i = 0; i < 280; i++) sim.step(1 / 60);

  assert.ok(gateHits >= 2, `both multiplier gates should trigger, got ${gateHits}`);
  assert.ok(sim.collected >= 19, `multiplied cascade should count every clone (got ${sim.collected})`);
});

test('Level 18 void pit swallows stray marbles cleanly and Quest furniture catches/bounces spilled marbles', () => {
  const lvl = byId(18);
  const field = new SandField();
  field.loadLevel(lvl, PALETTES[lvl.palette]);
  let swallowed = 0;
  const sim = new MarbleSim(field, { onVoidSwallow: () => { swallowed++; } });
  sim.setLayout({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
  sim.loadLevel(lvl);

  // Carve straight through center rock gap/around into the void pit (0.50, 0.58)
  field.carveCapsule(0.50, 0.13, 0.32, 0.34, CARVE_R_U);
  field.carveCapsule(0.32, 0.34, 0.50, 0.58, CARVE_R_U);
  for (let i = 0; i < 220; i++) sim.step(1 / 60);
  assert.ok(swallowed >= 1, 'void pit should swallow marbles routed into it');

  // Verify Quest-scanned furniture table catches a falling floor marble and grounds its contact shadow
  sim.setFurniture([{ minX: -0.6, maxX: 0.6, minY: -1.35, maxY: -0.65, minZ: 0.15, maxZ: 1.2 }]);
  const testMarble = sim.marbles.find(m => !m.active) || sim.marbles[0];
  testMarble.active = true;
  testMarble.mode = 'floor';
  testMarble.floorAge = 0;
  testMarble.x = 0; testMarble.y = -0.30; testMarble.z = 0.50;
  testMarble.vx = 0; testMarble.vy = -0.5; testMarble.vz = 0;

  let bouncedOnTable = false;
  for (let i = 0; i < 90; i++) {
    sim.step(1 / 60);
    if (testMarble.y >= -0.65 && testMarble.vy > 0.1) bouncedOnTable = true;
  }
  assert.equal(bouncedOnTable, true, 'marble should bounce off Quest-scanned table top');
  assert.equal(testMarble.shadowY, -0.65, 'grounded contact shadow should lock onto furniture surface height');

  // Verify bare-hand swat pushes rolling floor marble
  const prevVx = testMarble.vx;
  sim.batNearHands([{ x: testMarble.x - 0.04, y: testMarble.y, z: testMarble.z, vx: 1.4, vy: 0.4, vz: 0.5, speed: 1.5 }]);
  assert.ok(testMarble.vx > prevVx + 0.3, 'bare hand should bat rolling floor marble');
});

test('Carve mask: one byte per texel, small dirty-rectangle uploads, rocks never carved in the look', () => {
  // stand-ins for three's DataTexture and the renderer (the game passes the real ones)
  class FakeTex { constructor(data, w, h) { this.image = { data, width: w, height: h }; } dispose() {} }
  const textures = { DataTexture: FakeTex, RedFormat: 'red', UnsignedByteType: 'u8', LinearFilter: 'lin' };
  const copies = [];
  const renderer = { copyTextureToTexture: (src, dst, region, pos) => copies.push({ src, dst, w: region.max.x - region.min.x, h: region.max.y - region.min.y, x: pos.x, y: pos.y }) };

  const field = new SandField({ margins: { boardW: 1.40, boardH: 0.75 }, textures });
  assert.ok(field.maskW <= 768 && field.maskW % 4 === 0, `mask width ${field.maskW}`);
  assert.equal(field.mask.length, field.maskW * field.maskH, 'single channel: one byte per texel');
  assert.ok(field.w > GRID_W, 'wide board gets a finer physics grid');

  const lvl = byId(10);
  field.loadLevel(lvl, PALETTES[lvl.palette]);
  assert.equal(field.flushTexture(renderer), true);
  assert.equal(copies.length, 0, 'a new level uploads the whole mask (needsUpdate), not a region');
  assert.equal(field.flushTexture(renderer), false, 'idle frame uploads nothing');

  // a short finger stroke uploads only the rectangle it touched, from the CPU copy into the GPU texture
  field.carveCapsule(0.30, 0.20, 0.36, 0.22, CARVE_R_U * 0.72);
  assert.equal(field.flushTexture(renderer), true);
  assert.equal(copies.length, 1);
  const c = copies[0];
  assert.notEqual(c.src, c.dst, 'partial uploads read from a never-uploaded CPU source texture');
  assert.equal(c.dst, field.texture);
  assert.ok(c.w * c.h < field.maskW * field.maskH * 0.05, `dirty rect ${c.w}x${c.h} is a small part of ${field.maskW}x${field.maskH}`);
  assert.ok(field.maskAt(0.33, 0.21) < 0.05, 'carved in the look');
  assert.ok(field.maskAt(0.10, 0.80) > 0.99, 'untouched sand stays full');

  // rocks stay whole in the look too
  const rock = lvl.rocks[0];
  const mu = (rock.u0 + rock.u1) / 2, mv = (rock.v0 + rock.v1) / 2;
  field.carveCapsule(mu, mv, mu + 0.02, mv, CARVE_R_U);
  assert.ok(field.maskAt(mu, mv) > 0.99, 'rock centre not carved in the mask');

  // strata colours for the falling clumps: valid, and different bands down the sand
  const top = field.sampleColorUV(0.5, 0.12), bot = field.sampleColorUV(0.5, 0.55);
  assert.ok(top >= 0 && top <= 0xffffff);
  assert.notEqual(top, bot);
});

test('Expressive marbles accumulate 3D rolling spin and elastic squash-and-stretch on impacts', () => {
  const field = new SandField({
    margins: { boardW: 1.10, boardH: 1.05, padFracL: 0, padFracR: 0, padFracT: 0, padFracB: 0 },
  });
  let bounceSurface = null;
  const sim = new MarbleSim(field, {
    onFloorBounce: (_m, _impact, surface) => { bounceSurface = surface; },
  });
  sim.setLayout({ boardW: 1.10, boardH: 1.05, boardCenterY: 0, floorY: -1.35 });
  field.loadLevel(LEVELS[0], PALETTES[0], sim.marbleRU);
  sim.loadLevel(LEVELS[0]);

  // Carve a diagonal slope so wall marbles roll and spin visibly
  field.carveCapsule(0.30, 0.14, 0.72, 0.52, sim.marbleRU * 2.1);
  for (let i = 0; i < 60; i++) sim.step(1 / 60);

  const spun = sim.marbles.some(m => m.active && (Math.abs(m.rotZ) > 0.2 || Math.abs(m.rotX) > 0.2));
  assert.equal(spun, true, 'rolling marbles should accumulate 3D spin');

  // Drop a marble onto a Quest-scanned table and verify impact squash + 'table' surface tag
  sim.setFurniture([{ minX: -0.6, maxX: 0.6, minY: -1.35, maxY: -0.65, minZ: 0.1, maxZ: 1.2 }]);
  const m = sim.marbles.find(mm => !mm.active) || sim.marbles[0];
  m.active = true; m.mode = 'floor'; m.floorAge = 0;
  m.x = 0; m.y = -0.35; m.z = 0.5; m.vx = 0.35; m.vy = -1.2; m.vz = 0.25;
  m.squash = 0;
  let sawSquash = false;
  for (let i = 0; i < 45; i++) {
    sim.step(1 / 60);
    if (m.squash > 0.15) sawSquash = true;
  }
  assert.equal(sawSquash, true, 'table impact should trigger elastic squash-and-stretch');
  assert.equal(bounceSurface, 'table', 'table bounce should report table surface for wooden knock audio');
});

test('SandField.carveCurve carves smooth continuous curved channels without gaps', () => {
  const field = new SandField();
  field.loadLevel(LEVELS[0], PALETTES[0]);
  const res = field.carveCurve(0.25, 0.22, 0.72, 0.42, 0.35, 0.72, CARVE_R_U);
  assert.ok(res.carvedCells > 350, 'curved carve removes continuous sand swath');
  // Sample points along the quadratic Bezier curve — all should be open air
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const omt = 1 - t;
    const u = omt * omt * 0.25 + 2 * omt * t * 0.72 + t * t * 0.35;
    const v = omt * omt * 0.22 + 2 * omt * t * 0.42 + t * t * 0.72;
    assert.equal(field.cellAtUV(u, v), CELL_AIR, `curved channel open at t=${t}`);
  }
});

test('Stuck-level watchdog detects unreachable quota after void pit losses and resets cleanly', () => {
  const field = new SandField();
  const lvl = byId(18); // void pit, quota 13
  field.loadLevel(lvl, PALETTES[lvl.palette]);
  const sim = new MarbleSim(field);
  sim.setLayout({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
  sim.loadLevel(lvl);

  // Fresh level is never flagged stuck
  for (let i = 0; i < 30; i++) sim.step(1 / 60);
  assert.equal(sim.isStuck, false, 'fresh uncarved level must not trigger rescue glow');

  // Simulate losing 10 marbles to the void pit so remaining reachable marbles < quota
  let removed = 0;
  for (const m of sim.marbles) {
    if (m.active && removed < 10) {
      m.active = false;
      removed++;
    }
  }
  for (let i = 0; i < 20; i++) sim.step(1 / 60);
  assert.equal(sim.isStuck, true, 'unreachable quota must flag the level for an automatic restart');

  // Reloading clears stuck flag
  sim.loadLevel(lvl);
  assert.equal(sim.isStuck, false);
});

test('Endless procedural mode generates deterministic, valid levels from Level 21 onward', async () => {
  const { getLevel } = await import('../src/games/sandcarve/levels.js');
  // Curated 0..19 match LEVELS directly
  assert.equal(getLevel(0).id, 1);
  assert.equal(getLevel(19).id, 20);

  // Endless levels 21..40 are deterministic across resets and well-formed
  for (let idx = 20; idx < 40; idx++) {
    const a = getLevel(idx);
    const b = getLevel(idx);
    assert.deepEqual(a, b, `endless level ${idx + 1} must be deterministic on reset`);
    assert.equal(a.id, idx + 1);
    assert.equal(a.endless, true);
    assert.ok(PALETTES[a.palette], `endless level ${a.id} has valid earth/ocean palette`);
    assert.ok(a.spawns.length >= 1 && a.quota >= 12 && a.quota <= 28, `endless level ${a.id} has calibrated quota`);
    const prev = getLevel(idx - 1);
    if (idx > 20) assert.notEqual(a.palette, prev.palette, 'adjacent endless levels rotate mineral palettes');
  }
});



test('Board fits the player\'s reach zone: bottom no lower than waist height, wide walls still used', async () => {
  const { computeBoardLayout, REACH_ABOVE_EYE, REACH_BELOW_EYE } = await import('../src/games/sandcarve/layout.js');
  // Wall 1.6 x 1.2 m centred 1.0 m above the floor (bottom edge at 0.4 m)
  const wallCY = 1.0, floorY = -wallCY;
  const fit = (eye, PW = 1.6, PH = 1.2) => {
    const L = computeBoardLayout(PW, PH, floorY, eye - wallCY);
    const bottom = L.boardCenterY - L.boardH / 2 + wallCY;
    return { ...L, bottom, top: bottom + L.boardH };
  };
  const adult = fit(1.6);
  assert.ok(adult.bottom >= 1.6 - REACH_BELOW_EYE - 1e-6, `adult: sand starts at ${adult.bottom.toFixed(2)} m, not near the floor`);
  assert.ok(adult.top <= 1.6 + REACH_ABOVE_EYE + 1e-6);
  assert.ok(adult.boardW >= 1.15, `adult: wide wall still used (${adult.boardW.toFixed(2)} m)`);
  const child = fit(1.1);
  assert.ok(child.bottom >= 1.1 - REACH_BELOW_EYE - 1e-6 && child.top <= 1.1 + REACH_ABOVE_EYE + 1e-6, 'child: sand inside the child\'s reach');
  assert.ok(child.bottom < adult.bottom, 'sand sits lower for a shorter player');
  // No eye height: the frame fills 94% x 90% of the wall, centred, and stays inside it
  const none = computeBoardLayout(1.6, 1.2, floorY, null);
  assert.ok(Math.abs(none.frame.y0 + 0.54) < 1e-6 && Math.abs(none.frame.y1 - 0.54) < 1e-6, 'frame is 90% of the wall height');
  assert.ok(none.frame.x1 - none.frame.x0 <= 1.6 * 0.94 + 1e-6);
});

test('Wide, short boards (aspect 0.5) still let marbles flow through a carved path', () => {
  const [W, H] = [1.2, 0.6];
  const field = new SandField({ margins: { boardW: W, boardH: H } });
  field.loadLevel(LEVELS[0], PALETTES[0]);
  let done = false;
  const sim = new MarbleSim(field, { onLevelComplete: () => { done = true; } });
  sim.setLayout({ boardW: W, boardH: H, boardCenterY: 0, floorY: -1.2 });
  sim.loadLevel(LEVELS[0]);
  // Dig down out of the marble pocket, then across and down to the chute
  const pocketBottom = 0.14 + (0.115 / (H / W)) * 0.9;
  field.carveCapsule(0.30, 0.14, 0.30, pocketBottom, CARVE_R_U);
  field.carveCapsule(0.30, pocketBottom, 0.60, 0.50, CARVE_R_U);
  field.carveCapsule(0.60, 0.50, 0.38, 0.72, CARVE_R_U);
  field.carveCapsule(0.38, 0.72, 0.50, 0.95, CARVE_R_U);
  for (let i = 0; i < 1200 && !done; i++) sim.step(1 / 60);
  assert.equal(done, true, `level should complete on a 1.2 x 0.6 m board (collected ${sim.collected}/${sim.quota})`);
});

// Every hand-made level is finishable: carve its stored path and play it to the end, on a
// standard wall, a wide wall and a wide-but-short reach zone.
for (const lvl of LEVELS) {
  test(`Level ${lvl.id} can be finished by digging its path (standard, wide and short boards)`, () => {
    for (const [W, H] of [[0.65, 0.8125], [1.2, 0.78], [1.2, 0.6]]) {
      const field = new SandField({ margins: { boardW: W, boardH: H } });
      let done = false;
      const sim = new MarbleSim(field, { onLevelComplete: () => { done = true; } });
      sim.setLayout({ boardW: W, boardH: H, boardCenterY: 0, floorY: -1.2 });
      field.loadLevel(lvl, PALETTES[lvl.palette], sim.marbleRU);
      sim.loadLevel(lvl);
      assert.ok(lvl.paths?.length, `level ${lvl.id} stores a solution path`);
      for (const path of lvl.paths) {
        for (let k = 0; k < path.length - 1; k++) field.carveCapsule(path[k][0], path[k][1], path[k + 1][0], path[k + 1][1], CARVE_R_U);
      }
      let maxCollected = 0;
      for (let i = 0; i < 60 * 30 && !done; i++) { sim.step(1 / 60); maxCollected = Math.max(maxCollected, sim.collected); }
      assert.equal(done, true, `level ${lvl.id} on ${W} x ${H} m: ${maxCollected}/${lvl.quota} marbles out`);
      assert.equal(sim.isStuck, false);
    }
  });
}

test('Buried gems start hidden in sand, never in the way, and pop out when dug free', () => {
  for (const lvl of LEVELS) {
    const field = new SandField();
    const found = [];
    const sim = new MarbleSim(field, { onGemFound: g => found.push(g.i) });
    sim.setLayout({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
    field.loadLevel(lvl, PALETTES[lvl.palette], sim.marbleRU);
    sim.loadLevel(lvl);
    assert.ok(lvl.gems.length >= 1 && lvl.gems.length <= 2, `level ${lvl.id}: one or two gems, screen stays tidy`);
    sim.step(1 / 60);
    assert.equal(found.length, 0, `level ${lvl.id}: gems start buried`);
    for (const g of lvl.gems) field.carveCapsule(g.u, g.v, g.u, g.v, CARVE_R_U);
    sim.step(1 / 60);
    assert.equal(found.length, lvl.gems.length, `level ${lvl.id}: digging a gem free pops it out`);
    const extras = lvl.bumpers.length + lvl.paints.length;
    assert.ok(extras <= 1, `level ${lvl.id}: at most one extra object`);
  }
});

test('Bouncy pads boing marbles and paint bars recolour them', () => {
  const run = id => {
    const lvl = byId(id);
    const field = new SandField();
    let bumps = 0, paints = 0;
    const sim = new MarbleSim(field, { onBumper: () => bumps++, onPaint: () => paints++ });
    sim.setLayout({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
    field.loadLevel(lvl, PALETTES[lvl.palette], sim.marbleRU);
    sim.loadLevel(lvl);
    for (const path of lvl.paths) for (let k = 0; k < path.length - 1; k++) field.carveCapsule(path[k][0], path[k][1], path[k + 1][0], path[k + 1][1], CARVE_R_U);
    for (let i = 0; i < 600; i++) sim.step(1 / 60);
    return { bumps, paints, lvl };
  };
  assert.ok(run(5).bumps > 0, 'level 5 marbles boing off the bouncy pad');
  const p = run(3);
  assert.ok(p.paints > 0, 'level 3 marbles roll through the paint bar');
});

test('Gem slots sit on the wall beside the sand, inside the wall, one per gem', async () => {
  const { computeBoardLayout, slotPositions } = await import('../src/games/sandcarve/layout.js');
  for (const [PW, PH] of [[1.6, 1.2], [1.2, 1.0], [0.9, 1.0], [2.4, 1.4]]) {
    const L = computeBoardLayout(PW, PH, -1.0, 0.6);
    for (const n of [1, 2]) {
      const ps = slotPositions(L, PW, n);
      assert.equal(ps.length, n);
      for (const p of ps) {
        assert.ok(Math.abs(p.x) <= PW / 2 - 0.015, `slot inside the wall (${PW} m wide, x ${p.x.toFixed(2)})`);
        const besideSand = Math.abs(p.x) >= L.boardW / 2 + 0.03;
        const underSand = p.y < L.boardCenterY - L.boardH / 2;
        assert.ok(besideSand || underSand, 'slot never covers the playable sand');
      }
    }
  }
  assert.deepEqual(slotPositions(computeBoardLayout(1.6, 1.2, -1, 0.6), 1.6, 0), []);
});

// ---- Marble rain (end of each set of five levels) ----
import { RAIN_PAUSE } from '../src/games/sandcarve/physics.js';

test('marble rain pours marbles into the room, they can be batted mid-air, and the level waits for it', () => {
  const sand = new SandField();
  let rained = 0, batted = 0, completed = 0, rainCounted = 0;
  const sim = new MarbleSim(sand, { onCollect: m => { if (m.rain) rainCounted++; }, onRainMarble: () => rained++, onHandBat: () => batted++, onLevelComplete: () => completed++ });
  sim.setLayout({ boardW: 1.0, boardH: 0.8, boardCenterY: 0, floorY: -1.2 });
  sim.loadLevel(byId(1));
  sim.phase = 'grace'; sim.phaseT = 0;
  sim.startRain(40);
  for (let i = 0; i < 180; i++) sim.step(1 / 60);
  assert.equal(rained, 40);
  const out = sim.marbles.filter(m => m.active && m.rain);
  assert.ok(out.length >= 30, `rain marbles out: ${out.length}`);
  assert.ok(out.every(m => m.z > 0.03), 'all in front of the wall');
  assert.equal(rainCounted, 0, 'rain does not count');
  // a hand in the way of a flying rain marble bats it
  sim.startRain(1);
  sim.step(1 / 60);
  const m = sim.marbles.find(k => k.active && k.rain && k.mode === 'air');
  assert.ok(m);
  sim.step(1 / 60, [{ x: m.x, y: m.y, z: m.z + 0.05, vx: 0, vy: 0, vz: -1, speed: 1 }]);
  assert.ok(batted >= 1);
  assert.equal(completed, 0, 'still celebrating after 3 s');
  for (let i = 0; i < Math.ceil(RAIN_PAUSE * 60); i++) sim.step(1 / 60);
  assert.equal(completed, 1);
});

// ---- Gem kinds and locks ----
import { GEM_TYPES } from '../src/games/sandcarve/levels.js';

test('every gem has one of the four kinds, in its colour, and the gems in one level differ', () => {
  const ids = GEM_TYPES.map(t => t.id);
  assert.equal(ids.length, 4);
  const used = new Set();
  for (const lvl of LEVELS) {
    for (const g of lvl.gems) {
      assert.ok(ids.includes(g.type), `level ${lvl.id} gem type ${g.type}`);
      assert.equal(g.color, GEM_TYPES.find(t => t.id === g.type).color);
      used.add(g.type);
    }
    assert.equal(new Set(lvl.gems.map(g => g.type)).size, lvl.gems.length, `level ${lvl.id} repeats a kind`);
  }
  assert.equal(used.size, 4, 'all four kinds appear across the 20 levels');
});

// ---- No flat bars (Kas 2026-12-07: marbles got stuck on horizontal bars) ----
import { getLevel, ROCK_MIN_SLOPE, barTilt } from '../src/games/sandcarve/levels.js';

test('every rock bar slopes, in handmade and endless levels, and gate/paint bars are slanted', () => {
  for (let i = 0; i < 40; i++) {
    const lvl = getLevel(i);
    for (const r of lvl.rocks) {
      const s = Math.abs((r.v1 - r.v0) / (r.u1 - r.u0));
      assert.ok(s >= ROCK_MIN_SLOPE - 1e-9, `level ${i + 1} rock slope ${s.toFixed(3)}`);
    }
    for (const b of [...(lvl.gates || []), ...(lvl.paints || [])]) assert.ok(Math.abs(barTilt(b)) >= 0.3);
  }
});

test('a marble resting on top of any rock bar rolls off it', () => {
  for (const lvl of LEVELS) {
    for (const r of lvl.rocks) {
      const field = new SandField({ margins: { boardW: 1.2, boardH: 0.78 } });
      const sim = new MarbleSim(field, {});
      sim.setLayout({ boardW: 1.2, boardH: 0.78, boardCenterY: 0, floorY: -1.2 });
      field.loadLevel(lvl, PALETTES[lvl.palette], sim.marbleRU);
      sim.loadLevel(lvl);
      for (const m of sim.marbles) m.active = false;
      // open the sand above the bar so only the rock holds the marble
      const cu = (r.u0 + r.u1) / 2, cv = (r.v0 + r.v1) / 2;
      const up = r.r + sim.marbleRU * 1.6;
      field.carveCapsule(r.u0, r.v0 - up, r.u1, r.v1 - up, sim.marbleRU * 2.2);
      const m = sim.marbles[0];
      Object.assign(m, { active: true, mode: 'wall', u: cu, v: cv - up, vu: 0, vv: 0, scale: 1, golden: false });
      const u0 = m.u;
      for (let i = 0; i < 240; i++) sim.step(1 / 60);
      assert.ok(Math.abs(m.u - u0) > 0.08 || m.mode !== 'wall', `level ${lvl.id}: marble stayed on the bar at u ${m.u.toFixed(2)}`);
    }
  }
});

test('endless levels (21+) bury one or two typed gems in plain sand too', () => {
  for (let i = 20; i < 80; i++) {
    const lvl = getLevel(i);
    assert.ok(lvl.gems.length >= 1 && lvl.gems.length <= 2, `level ${i + 1}: ${lvl.gems.length} gems`);
    assert.equal(new Set(lvl.gems.map(g => g.type)).size, lvl.gems.length);
    const field = new SandField();
    const found = [];
    const sim = new MarbleSim(field, { onGemFound: g => found.push(g.i) });
    sim.setLayout({ boardW: 0.65, boardH: 0.8125, boardCenterY: 0.05, floorY: -1.35 });
    field.loadLevel(lvl, PALETTES[lvl.palette], sim.marbleRU);
    sim.loadLevel(lvl);
    sim.step(1 / 60);
    assert.equal(found.length, 0, `level ${i + 1}: gems start buried`);
    for (const g of lvl.gems) field.carveCapsule(g.u, g.v, g.u, g.v, CARVE_R_U);
    sim.step(1 / 60);
    assert.equal(found.length, lvl.gems.length, `level ${i + 1}: every gem can be dug free`);
  }
});

// ---- Gem crown placement ----
import { crownPosition, CROWN_W, CROWN_H, computeBoardLayout } from '../src/games/sandcarve/layout.js';

test('the crown sits on the wall: above the sand when there is room, else on its top edge', () => {
  for (const [PW, PH, eye] of [[1.2, 1.6, 0.2], [1.6, 0.9, 0.1], [0.7, 0.8, null], [2.0, 2.2, 0.0], [1.6, 0.75, 0.3], [1.0, 0.7, 0.3]]) {
    const L = computeBoardLayout(PW, PH, -1.3, eye);
    const c = crownPosition(L, PW, PH);
    const top = L.boardCenterY + L.boardH / 2;
    assert.ok(Math.abs(c.x) + (CROWN_W * c.scale) / 2 <= PW / 2 + 1e-9, 'inside the wall sideways');
    assert.ok(c.y + (CROWN_H * c.scale) / 2 <= PH / 2 + 1e-9, `inside the wall at the top (${PW}x${PH})`);
    if (c.above) assert.ok(c.y - (CROWN_H * c.scale) / 2 >= top - 1e-9, 'above the sand');
    else if (c.side) assert.ok(c.x + (CROWN_W * c.scale) / 2 <= -L.boardW / 2 + 1e-9, 'beside the sand, not over it');
    else assert.ok(c.y < top);
  }
});
