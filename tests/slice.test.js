// Fruit Slice: the pure maths (flight, reach, sweeps, waves, best score).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  G_FRUIT, PERSONAL, APEX_LOW, APEX_HIGH, CALM_T, SLICE_SPEED, launchFor, riseOf, stepFlight, segDist, apexFor, launchTo,
  planWave, comboBonus, readHigh, saveHigh, HIGH_KEY, cutNormal, gravityAt,
  streakMult, STREAK_STEPS, gravityFor, kickFor, CRIT_CHANCE, CRIT_POINTS,
} from '../src/games/slice/logic.js';

const fly = (L, until) => {
  const pos = { x: L.x, y: L.y, z: L.z }, vel = { x: L.vx, y: L.vy, z: L.vz };
  let top = { ...pos }, t = 0, hang = 0;
  while (t < 10) {
    stepFlight(pos, vel, 1 / 90); t += 1 / 90;
    if (pos.y > top.y) top = { ...pos, t };
    if (until && until(pos, vel, t)) break;
    if (vel.y < 0 && pos.y < L.y) break;
  }
  return { top, t };
};

test('launch speed tops out at the asked height', () => {
  for (const h of [0.6, 1.0, 1.4]) {
    const { vy } = launchFor(h);
    assert.ok(Math.abs(riseOf(vy).h - h) < 0.002, `height ${h}`);
    const { top } = fly({ x: 0, y: 0, z: 0, vx: 0, vy, vz: 0 });
    assert.ok(Math.abs(top.y - h) < 0.02, `simulated apex ${top.y} for ${h}`);
  }
});

test('gravity is lighter at the top of the arc (fruit hangs)', () => {
  assert.ok(gravityAt(0) < gravityAt(3));
  assert.equal(gravityAt(3), G_FRUIT);
});

test('fruit rises from the floor and tops out at chest to lower-eye height, outside the personal bubble', () => {
  const wall = { PW: 1.1, floorY: -1.4 };
  for (const head of [{ x: 0, y: 0.2, z: 1.2 }, { x: 0.3, y: -0.3, z: 0.9 }, { x: 0, y: 0.25, z: 0.5 }]) {
    for (const lane of [-1, -0.4, 0, 0.6, 1]) for (const u of [0, 0.5, 1]) {
      const apex = apexFor(head, lane, u, wall);
      assert.ok(apex.y <= head.y - APEX_HIGH + 1e-6 && apex.y >= head.y - APEX_LOW - 1e-6, 'apex in the height band');
      assert.ok(Math.hypot(apex.x - head.x, apex.y - head.y, apex.z - head.z) >= PERSONAL - 1e-6, 'outside the bubble');
      assert.ok(apex.z >= 0.2, 'in front of the wall');
      const L = launchTo(apex, wall.floorY, 0.2);
      assert.ok(Math.abs(L.y - wall.floorY) < 0.05, 'starts on the floor');
      const { top } = fly(L);
      assert.ok(Math.hypot(top.x - apex.x, top.y - apex.y, top.z - apex.z) < 0.03, `reaches its apex (${JSON.stringify(top)} vs ${JSON.stringify(apex)})`);
    }
  }
});

test('fruit hangs near the top long enough to slice (slow arc)', () => {
  const L = launchTo({ x: 0, y: 0, z: 0.6 }, -1.3, 0.1);
  let near = 0;
  fly(L, (p) => { if (p.y > -0.12) near += 1 / 90; return false; });
  assert.ok(near > 0.45, `spends ${near.toFixed(2)} s within 12 cm of the top`);
});

test('a swept hand segment finds a fruit it passes through, even fast', () => {
  // a hand moving 6 cm in one frame straight through a fruit centre
  assert.ok(segDist(-0.03, 0, 0, 0.03, 0, 0, 0, 0, 0) < 1e-9);
  // ends of the sweep are both outside a 10 cm fruit, the middle is inside
  assert.ok(segDist(-0.2, 0.05, 0, 0.2, 0.05, 0, 0, 0, 0) < 0.1);
  assert.ok(Math.abs(segDist(0.2, 0, 0, 0.3, 0, 0, 0, 0, 0) - 0.2) < 1e-9);
  assert.ok(segDist(0, 0, 0, 0, 0, 0, 0, 0.3, 0) - 0.3 < 1e-9);
  assert.ok(SLICE_SPEED <= 0.6, 'a gentle wave slices');
});

test('the cut lies along the swipe and across the line of sight', () => {
  const n = cutNormal(1, 0, 0, 0, 0, 1, {});
  assert.ok(Math.abs(n.x) < 1e-9 && Math.abs(Math.abs(n.y) - 1) < 1e-9 && Math.abs(n.z) < 1e-9);
  const m = cutNormal(0, 0, 1, 0, 0, 1, {}); // swipe straight at the eye
  assert.ok(Math.abs(Math.hypot(m.x, m.y, m.z) - 1) < 1e-9);
});

test('first 10 s: 1-2 fruits, no animals; later waves grow to 4 and bring animals', () => {
  let r = 0; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 300; i++) {
    const w = planWave(Math.random() * CALM_T * 0.999, 200, rnd);
    assert.ok(w.fruits >= 1 && w.fruits <= 2 && !w.animal && !w.frost);
  }
  let animals = 0, big = 0;
  for (let i = 0; i < 400; i++) {
    const w = planWave(60, 80, rnd);
    assert.ok(w.fruits >= 1 && w.fruits <= 4);
    if (w.animal) animals++; if (w.fruits >= 3) big++;
  }
  assert.ok(animals > 40 && animals < 200, `animals ${animals}/400`);
  assert.ok(big > 80, `big waves ${big}/400`);
  const early = Array.from({ length: 400 }, () => planWave(12, 0, rnd)).filter(w => w.fruits > 2).length;
  assert.equal(early, 0, 'low score keeps waves at 1-2 fruits');
});

test('combo bonus and high score storage', () => {
  assert.deepEqual([1, 2, 3, 4].map(comboBonus), [0, 1, 2, 3]);
  const mem = new Map(), store = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(readHigh(store), 0);
  assert.equal(saveHigh(store, 12), true);
  assert.equal(mem.get(HIGH_KEY), '12');
  assert.equal(saveHigh(store, 5), false);
  assert.equal(readHigh(store), 12);
  assert.equal(readHigh(null), 0);
});

test('streak multiplier climbs x2, x3, x4 and resets to x1', () => {
  assert.equal(streakMult(0), 1);
  assert.equal(streakMult(STREAK_STEPS[0] - 1), 1);
  assert.equal(streakMult(STREAK_STEPS[0]), 2);
  assert.equal(streakMult(STREAK_STEPS[1]), 3);
  assert.equal(streakMult(STREAK_STEPS[2]), 4);
  assert.equal(streakMult(500), 4);
  assert.ok(CRIT_CHANCE > 0 && CRIT_CHANCE < 0.2 && CRIT_POINTS > 1);
});

test('heavy fruit fall a little faster and kick less than light ones', () => {
  assert.ok(gravityFor(2.2) > gravityFor(1) && gravityFor(1) > gravityFor(0.5));
  assert.ok(Math.abs(gravityFor(1) - G_FRUIT) < 1e-9);
  assert.ok(kickFor(2.2) < kickFor(1) && kickFor(1) < kickFor(0.5));
});
