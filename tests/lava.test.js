// Floor is Lava: the pure maths (layouts, footing, jumps, burns, throws, best score).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lavaZone, fissureOutline, insidePoly, edgeDist, planLayout, reachable, gap, MAX_GAP, MIN_GAP, FURN_PAD,
  createBody, stepBody, footing, stepBurn, BURN_DELAY, LEAP_GRACE, SHIELD_T, stepThrow, readHigh, saveHigh,
  HIGH_KEY, furnDist, rng, planWave, raftPath, rimStone, walkTo, crystalPoints, FALLBACK,
} from '../src/games/lava/logic.js';

const zone = lavaZone(null);
const poly = fissureOutline(zone);

test('no room scan: the clear zone in front of the wall', () => {
  assert.deepEqual({ x0: zone.x0, x1: zone.x1, z0: zone.z0, z1: zone.z1 }, { x0: FALLBACK.x0, x1: FALLBACK.x1, z0: 0.45, z1: 2.25 });
  const big = lavaZone({ scanned: true, x0: -3, x1: 3, z0: 0.15, z1: 4 });
  assert.ok(Math.abs(big.x1 - big.x0 - 2.8) < 1e-9 && Math.abs(big.z1 - big.z0 - 2.4) < 1e-9);
  // the fissure stays inside its zone and the zone's middle is inside it
  for (const p of poly) assert.ok(p.x >= zone.x0 - 1e-6 && p.x <= zone.x1 + 1e-6 && p.z >= zone.z0 - 1e-6 && p.z <= zone.z1 + 1e-6);
  assert.ok(insidePoly(0, 1.35, poly));
  assert.ok(edgeDist(0, 1.35, poly) > 0.6 && edgeDist(0, 5, poly) < 0);
});

test('every crystal stone is reachable with child-sized steps, many seeds', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const start = { x: (seed % 5 - 2) * 0.4, z: 1.2 + (seed % 3) * 0.3 };
    const L = planLayout({ poly, zone, start, crystals: 2 + seed % 3, seed });
    assert.ok(L.crystal.length >= 1, `seed ${seed}: a crystal`);
    const R = reachable(L.stones, 0);
    for (const c of L.crystal) assert.ok(R.has(c), `seed ${seed}: crystal stone ${c} reachable`);
    for (let i = 0; i < L.stones.length; i++) {
      const s = L.stones[i];
      assert.ok(edgeDist(s.x, s.z, poly) >= s.r * 0.75 - 1e-9, 'stone inside the pit');
      for (let j = i + 1; j < L.stones.length; j++) assert.ok(gap(s, L.stones[j]) >= MIN_GAP - 1e-9, 'stones never touch');
    }
  }
});

test('stones keep clear of furniture', () => {
  const furniture = [{ x0: -0.3, x1: 0.4, z0: 1.0, z1: 1.6 }];
  for (let seed = 1; seed <= 80; seed++) {
    const L = planLayout({ poly, zone, furniture, start: { x: -0.8, z: 0.9 }, crystals: 2, seed });
    for (const s of L.stones.slice(1)) assert.ok(furnDist(s.x, s.z, furniture[0]) >= s.r + FURN_PAD - 1e-9, `seed ${seed}`);
    const R = reachable(L.stones, 0);
    for (const c of L.crystal) assert.ok(R.has(c));
  }
});

test('a kept stone stays where it is, and repairs reach a lost stone', () => {
  const keep = { x: 0.3, z: 1.0, r: 0.4 };
  const L = planLayout({ poly, zone, start: keep, keep, seed: 4 });
  assert.equal(L.stones[0].x, 0.3); assert.equal(L.stones[0].z, 1.0);
  const stones = [{ x: -0.6, z: 0.9, r: 0.4 }, { x: 0.7, z: 1.8, r: 0.4 }];
  assert.ok(!reachable(stones, 0).has(1));
  const at = walkTo(stones, 0, 0.7, 1.8, { poly, rand: rng(3) });
  assert.ok(reachable(stones, 0).has(1) || at === 1 || Math.hypot(stones[at].x - 0.7, stones[at].z - 1.8) < 0.31);
});

test('standing height adapts up, never down; jumps give grace', () => {
  const b = createBody();
  stepBody(b, 1.2, 1 / 72);
  for (let i = 0; i < 72; i++) stepBody(b, 0.8, 1 / 72); // crouch
  assert.equal(b.base, 1.2);
  // a hop: up 12 cm in ~0.15 s and back
  let maxLeap = 0;
  for (let i = 0; i <= 20; i++) { stepBody(b, 1.2 + 0.12 * Math.sin(Math.PI * i / 20), 1 / 72 * 0.6); maxLeap = Math.max(maxLeap, b.leap); }
  assert.equal(b.jumps, 1); assert.ok(maxLeap > LEAP_GRACE - 0.02);
  assert.equal(b.base, 1.2, 'a jump does not raise the standing height');
  for (let i = 0; i < 144; i++) stepBody(b, 1.5, 1 / 72); // a taller player
  assert.equal(b.base, 1.5);
});

test('footing: lean forgiveness, rim is safe, lava is not', () => {
  const stones = [{ x: 0, z: 1.2, r: 0.4, solid: true }, { x: 0.5, z: 1.9, r: 0.4, solid: false }];
  assert.equal(footing(0, 1.2, stones, poly), 0);
  assert.equal(footing(0.6, 1.2, stones, poly), 0, 'leaning 20 cm past the edge');
  assert.equal(footing(0.5, 1.9, stones, poly), -1, 'a sinking stone is not safe');
  assert.equal(footing(0, 3.5, stones, poly), -2, 'the real floor outside the pit');
});

test('burns need 0.18 s off the stones, not in a leap or shield', () => {
  const st = { off: 0, shield: 0 };
  let burnt = false;
  for (let t = 0; t < BURN_DELAY - 0.02; t += 1 / 72) burnt ||= stepBurn(st, false, 0, 1 / 72);
  assert.ok(!burnt);
  for (let t = 0; t < 1; t += 1 / 72) burnt ||= stepBurn(st, false, 0.3, 1 / 72);
  assert.ok(!burnt, 'leap grace');
  st.off = 0;
  for (let t = 0; t < 0.3 && !burnt; t += 1 / 72) burnt = stepBurn(st, false, 0, 1 / 72);
  assert.ok(burnt); assert.equal(st.shield, SHIELD_T);
  let again = false;
  for (let t = 0; t < SHIELD_T - 0.1; t += 1 / 72) again ||= stepBurn(st, false, 0, 1 / 72);
  assert.ok(!again, 'no second burn while shielded');
});

test('throws from across the room find the core', () => {
  const core = { x: 0, y: 0.15, z: 0.02, r: 0.24 };
  let hits = 0, n = 0;
  for (const from of [{ x: -0.8, y: 0.0, z: 2.2 }, { x: 0.6, y: -0.1, z: 1.6 }, { x: 0, y: 0.1, z: 2.6 }]) {
    for (const spread of [-0.25, 0, 0.25]) {
      const dx = core.x - from.x + spread, dz = core.z - from.z, d = Math.hypot(dx, dz), sp = 4.2;
      const p = { ...from }, v = { x: dx / d * sp, y: 1.6, z: dz / d * sp };
      n++;
      for (let t = 0; t < 2; t += 1 / 90) {
        stepThrow(p, v, core, 1 / 90);
        if (Math.hypot(p.x - core.x, p.y - core.y, p.z - core.z) < core.r + 0.06) { hits++; break; }
        if (p.z < 0) break;
      }
    }
  }
  assert.ok(hits >= n - 1, `${hits}/${n} hits`);
});

test('waves ramp up; points; rafts dock between stones; best score', () => {
  assert.equal(planWave(1, 3).crystals, 2); assert.equal(planWave(1, 3).cracking, false);
  assert.ok(planWave(2, 3).cracking); assert.equal(planWave(3, 3).rafts, 1); assert.ok(planWave(3, 3).bubbles);
  assert.ok(planWave(3, 2).golden); assert.ok(!planWave(3, 3).golden);
  assert.equal(crystalPoints(1, false), 10); assert.equal(crystalPoints(3, true), 25);
  const stones = [{ x: -0.7, z: 1.3, r: 0.4 }, { x: 0.8, z: 1.3, r: 0.4 }];
  const R = raftPath(stones, poly, [], () => 0.3);
  if (R) assert.ok(R.bx > R.ax);
  const store = new Map(); const s = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(readHigh(s), 0); assert.ok(saveHigh(s, 40)); assert.ok(!saveHigh(s, 30)); assert.equal(store.get(HIGH_KEY), '40');
  assert.ok(rimStone({ x: 0, z: 0.75, r: 0.4 }, poly));
});
