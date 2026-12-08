// Terrarium Drop's sphere solver (src/games/drop/physics.js): fruit settle in
// the bowl without escaping or sinking into each other, same fruits merge,
// the wildcard upgrades, overflow is seen and the trapdoor empties the bowl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIERS, createSolver, clampToBowl, landingY, overflowing, pickSpawnTier, mergePoints } from '../src/games/drop/physics.js';

const run = (S, s, dt = 1 / 72) => { for (let i = 0; i < s * 72; i++) { S.step(dt); S.sweep(); } };

test('the ladder grows and doubles its points', () => {
  assert.equal(TIERS.length, 9);
  for (let i = 1; i < 9; i++) { assert.ok(TIERS[i].r > TIERS[i - 1].r); assert.equal(TIERS[i].pts, TIERS[i - 1].pts * 2); }
  assert.equal(mergePoints(3, 2), 32);
});

test('only the small five are handed out', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(pickSpawnTier());
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4]);
});

test('fruit settle inside the glass without overlapping', () => {
  const S = createSolver({ radius: 0.24, height: 0.5 });
  const tiers = [0, 2, 4, 1, 3, 5, 7, 6, 0, 2, 4, 1, 3, 6];   // different tiers next to each other mostly
  tiers.forEach((t, i) => S.add(t, Math.sin(i) * 0.15, 0.3 + i * 0.12, Math.cos(i * 1.7) * 0.15));
  // stop merges for this test: everyone different from neighbours is not guaranteed, so just ignore merge events
  for (let i = 0; i < 6 * 72; i++) { S.step(1 / 72); for (const b of S.merges) b.merging = false; }
  let maxPen = 0;
  for (const b of S.bodies) {
    assert.ok(Math.hypot(b.x, b.z) <= 0.24 - b.r + 1e-3, 'inside the glass');
    assert.ok(b.y >= b.r - 1e-3, 'above the floor');
    assert.ok(b.speed < 0.15, `settled (${b.speed.toFixed(3)})`);
    for (const c of S.bodies) if (c !== b && c.tier !== b.tier) maxPen = Math.max(maxPen, b.r + c.r - Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z));
  }
  assert.ok(maxPen < 0.004, `overlap ${maxPen}`);
});

test('two of the same fruit touching are reported as a merge', () => {
  const S = createSolver();
  S.add(2, -0.03, 0.05, 0); S.add(2, 0.03, 0.2, 0);
  let merged = false;
  for (let i = 0; i < 200 && !merged; i++) { S.step(1 / 72); merged = S.merges.length === 2; }
  assert.ok(merged);
});

test('the wildcard reports the fruit it touches', () => {
  const S = createSolver();
  const f = S.add(4, 0, 0.07, 0);
  S.add(0, 0, 0.3, 0, { star: true });
  let hit = null;
  for (let i = 0; i < 200 && !hit; i++) { S.step(1 / 72); hit = S.stars[0]; }
  assert.equal(hit?.fruit, f);
});

test('overflow sees only settled fruit above the rim', () => {
  const b = [{ alive: true, y: 0.55, age: 2, r: 0.05 }, { alive: true, y: 0.6, age: 0.5, r: 0.05 }];
  assert.equal(overflowing(b, 0.5), b[0]);
  assert.equal(overflowing([b[1]], 0.5), null);
});

test('the open trapdoor dumps every fruit onto the floor', () => {
  const S = createSolver();
  for (let i = 0; i < 8; i++) S.add(i % 4 + 2 * (i >> 2) % 9, (i % 3 - 1) * 0.08, 0.1 + i * 0.1, 0);
  for (let i = 0; i < 72; i++) { S.step(1 / 72); for (const b of S.merges) b.merging = false; }
  S.open = true; S.floorY = -0.9; S.room = { x0: -2, x1: 2, z0: -0.5, z1: 3 };
  run(S, 3);
  for (const b of S.bodies) { assert.ok(b.out, 'left the bowl'); assert.ok(Math.abs(b.y - (-0.9 + b.r)) < 0.01, 'on the floor'); }
});

test('aiming helpers', () => {
  const o = {};
  clampToBowl(1, 0, 0.05, 0.24, o);
  assert.ok(Math.abs(o.x - 0.18) < 1e-9 && o.z === 0);
  assert.equal(landingY([], 0, 0, 0.05), 0.05);
  const y = landingY([{ alive: true, x: 0, y: 0.1, z: 0, r: 0.1, grow: 1 }], 0, 0, 0.05);
  assert.ok(Math.abs(y - 0.25) < 1e-9);
});

test('fruit that start overlapping are eased apart, not flung', () => {
  const S = createSolver();
  const a = S.add(1, -0.01, 0.2, 0), b = S.add(3, 0.01, 0.2, 0);
  S.step(1 / 72);
  assert.ok(a.speed < 0.5 && b.speed < 0.5, `${a.speed} ${b.speed}`);
});
