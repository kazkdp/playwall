// Floor is Lava: the pure maths (layouts, gaps, gem spots, footing, jumps,
// burns, throws and swats, levels, world order, records).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lavaZone, fissureOutline, insidePoly, edgeDist, planLayout, reachable, gap, MAX_GAP, MIN_GAP, FURN_PAD, STONE_R, GEM_OFF,
  createBody, stepBody, footing, stepBurn, BURN_DELAY, LEAP_GRACE, SHIELD_T, SAFE_PAD, REACH_PAD, stepThrow, swatVelocity, readHigh, saveHigh,
  HIGH_KEY, BEST_LVL_KEY, furnDist, rng, rimStone, walkTo, gemSpot, crystalPoints, gemsFor, planLevel, worldOrder, footPoint, readNum, saveMax,
  FALLBACK,
} from '../src/games/lava/logic.js';
import { readdirSync } from 'node:fs';

const zone = lavaZone(null);
const poly = fissureOutline(zone);
const scanned = lavaZone({ scanned: true, x0: -3, x1: 3, z0: 0.15, z1: 4 });
const bigPoly = fissureOutline(scanned);

test('no room scan: the clear zone in front of the wall', () => {
  assert.deepEqual({ x0: zone.x0, x1: zone.x1, z0: zone.z0, z1: zone.z1 }, { x0: FALLBACK.x0, x1: FALLBACK.x1, z0: 0.45, z1: 2.25 });
  assert.ok(Math.abs(scanned.x1 - scanned.x0 - 2.8) < 1e-9 && Math.abs(scanned.z1 - scanned.z0 - 2.4) < 1e-9);
  for (const p of poly) assert.ok(p.x >= zone.x0 - 1e-6 && p.x <= zone.x1 + 1e-6 && p.z >= zone.z0 - 1e-6 && p.z <= zone.z1 + 1e-6);
  assert.ok(insidePoly(0, 1.35, poly));
  assert.ok(edgeDist(0, 1.35, poly) > 0.6 && edgeDist(0, 5, poly) < 0);
});

test('the feet are behind the head, further when looking down', () => {
  const eye = { x: 0, z: 1.5 };
  const level = footPoint(eye, { x: 0, y: 0, z: -1 });
  assert.ok(Math.abs(level.x) < 1e-9 && Math.abs(level.z - 1.6) < 1e-9, 'looking ahead: 10 cm back');
  const a = Math.PI / 3, down = footPoint(eye, { x: 0, y: -Math.sin(a), z: -Math.cos(a) });
  assert.ok(Math.abs(down.z - 1.74) < 1e-9, 'looking 60 degrees down: 24 cm back');
  const side = footPoint(eye, { x: 1, y: 0, z: 0 });
  assert.ok(Math.abs(side.x + 0.1) < 1e-9 && Math.abs(side.z - 1.5) < 1e-9, 'facing +x: back along -x');
  const straight = footPoint(eye, { x: 0, y: -1, z: 0 });
  assert.deepEqual(straight, { x: 0, z: 1.5 });
});

test('stones: fixed size, real gaps (>= 35 cm), all reachable, many seeds', () => {
  for (const [P, Z, min] of [[poly, zone, 2], [bigPoly, scanned, 4]]) {
    let total = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const start = { x: (Z.x0 + Z.x1) / 2, z: Z.z1 - 0.4 };
      const L = planLayout({ poly: P, zone: Z, start, seed });
      assert.ok(L.stones.length >= min, `seed ${seed}: ${L.stones.length} stones`);
      total += L.stones.length;
      for (const s of L.stones) assert.equal(s.r, STONE_R);
      for (let i = 0; i < L.stones.length; i++) for (let j = i + 1; j < L.stones.length; j++) {
        assert.ok(gap(L.stones[i], L.stones[j]) >= MIN_GAP - 1e-6, `seed ${seed}: gap ${gap(L.stones[i], L.stones[j])}`);
      }
      assert.equal(reachable(L.stones, 0).size, L.stones.length, `seed ${seed}: all joined up`);
    }
    assert.ok(total / 60 >= min + 0.5);
  }
  // a hazard strip: the middle of a gap is not safe ground, even with the lean pad
  const L = planLayout({ poly: bigPoly, zone: scanned, start: { x: 0, z: 2 }, seed: 3 });
  const [a, b] = [L.stones[0], L.stones.find(s => s !== L.stones[0] && gap(L.stones[0], s) <= MAX_GAP + 1e-9)];
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  const solid = [a, b].map(s => ({ ...s, solid: true }));
  assert.equal(footing(mx, mz, solid, bigPoly, SAFE_PAD + REACH_PAD), -1);
});

test('stones keep clear of furniture', () => {
  const furniture = [{ x0: -0.3, x1: 0.3, z0: 1.0, z1: 1.6, y1: 0.45 }];
  for (let seed = 1; seed <= 20; seed++) {
    const L = planLayout({ poly: bigPoly, zone: scanned, furniture, start: { x: 0, z: 2.4 }, seed });
    for (const s of L.stones.slice(1)) assert.ok(furnDist(s.x, s.z, furniture[0]) >= s.r + FURN_PAD - 1e-6);
  }
});

test('a kept stone stays where it is; walkTo bridges towards a target', () => {
  const keep = { x: 0.2, z: 1.2, r: STONE_R };
  const L = planLayout({ poly: bigPoly, zone: scanned, start: { x: 0, z: 2 }, keep, seed: 5 });
  assert.deepEqual({ x: L.stones[0].x, z: L.stones[0].z, r: L.stones[0].r }, keep);
  const S = [{ x: -0.9, z: 2.2, r: STONE_R }];
  const end = walkTo(S, 0, 0.9, 0.9, { poly: bigPoly, rand: rng(2), close: 0.5 });
  assert.ok(Math.hypot(S[end].x - 0.9, S[end].z - 0.9) < 0.5 + 0.8);
  assert.equal(reachable(S, 0).size, S.length);
  assert.ok(rimStone({ x: 0, z: scanned.z1 - 0.3, r: STONE_R }, bigPoly));
});

test('gems float 44 cm from their stone, over the pit, apart, never on a stone', () => {
  const rand = rng(9);
  for (let seed = 1; seed <= 30; seed++) {
    const L = planLayout({ poly: bigPoly, zone: scanned, start: { x: 0, z: 2.2 }, seed });
    const taken = [];
    for (const s of L.stones) {
      const p = gemSpot(s, L.stones, bigPoly, [], taken, rand);
      if (!p) continue;
      assert.ok(Math.abs(Math.hypot(p.x - s.x, p.z - s.z) - GEM_OFF) < 1e-9);
      assert.ok(edgeDist(p.x, p.z, bigPoly) >= -0.15);
      for (const q of L.stones) if (q !== s) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) >= q.r + 0.08 - 1e-9);
      for (const t of taken) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) >= 0.3);
      taken.push(p);
    }
    assert.ok(taken.length >= 2, `seed ${seed}: ${taken.length} gem spots`);
  }
  // and keeps off furniture
  const s = { x: 0, z: 1.3, r: STONE_R };
  const f = [{ x0: -1, x1: 1, z0: 0.5, z1: 1.05, y1: 0.5 }];
  const p = gemSpot(s, [s], bigPoly, f, [], rng(1));
  assert.ok(!p || furnDist(p.x, p.z, f[0]) >= 0.2);
});

test('standing height adapts up, never down; jumps give 0.45 s grace', () => {
  const b = createBody();
  stepBody(b, 1.4, 1 / 72);
  for (let i = 0; i < 100; i++) stepBody(b, 1.2, 1 / 72);
  assert.equal(b.base, 1.4, 'a crouch is not the new height');
  for (let i = 0; i < 80; i++) stepBody(b, 1.45, 1 / 72);
  assert.ok(Math.abs(b.base - 1.45) < 1e-9, 'a taller player adapts');
  const j = b.jumps;
  stepBody(b, 1.56, 1 / 72);
  assert.equal(b.jumps, j + 1); assert.equal(b.leap, LEAP_GRACE); assert.equal(LEAP_GRACE, 0.45);
});

test('footing: 10 cm lean forgiveness (+6 cm reaching), rim is safe, the pit is not', () => {
  const st = [{ x: 0, z: 1.3, r: STONE_R, solid: true }];
  assert.equal(footing(0, 1.3 + STONE_R + 0.09, st, bigPoly), 0);
  assert.equal(footing(0, 1.3 + STONE_R + 0.12, st, bigPoly), -1);
  assert.equal(footing(0, 1.3 + STONE_R + 0.14, st, bigPoly, SAFE_PAD + REACH_PAD), 0);
  assert.equal(footing(0, 5, st, bigPoly), -2);
  st[0].solid = false;
  assert.equal(footing(0, 1.3, st, bigPoly), -1);
});

test('burns need 0.12 s off the stones, not in a leap or shield; 2 s shield', () => {
  assert.equal(BURN_DELAY, 0.12); assert.equal(SHIELD_T, 2.0);
  const s = { off: 0, shield: 0 };
  assert.equal(stepBurn(s, false, 0, 0.1), false);
  assert.equal(stepBurn(s, false, 0, 0.03), true);
  assert.equal(s.shield, SHIELD_T);
  assert.equal(stepBurn(s, false, 0, 1.0), false, 'shielded');
  const s2 = { off: 0, shield: 0 };
  for (let i = 0; i < 10; i++) assert.equal(stepBurn(s2, false, 0.3, 0.05), false, 'mid-leap');
  assert.equal(stepBurn(s2, true, 0, 0.5), false);
});

test('throws from across the room find the core; a swat lobs into it', () => {
  const core = { x: 0, y: 0.1, z: 0.25 };
  const hits = (p, v) => {
    p = { ...p }; v = { ...v };
    for (let i = 0; i < 400; i++) { stepThrow(p, v, core, 1 / 120); if (Math.hypot(p.x - core.x, p.y - core.y, p.z - core.z) < 0.3) return true; if (p.y < -1.5 || p.z < 0) return false; }
    return false;
  };
  assert.ok(hits({ x: 0.4, y: 0.2, z: 2.0 }, { x: -0.3, y: 1.2, z: -4.2 }));
  assert.ok(!hits({ x: 0.4, y: 0.2, z: 2.0 }, { x: 3, y: 0, z: 1 }), 'a throw away from the wall is not pulled back');
  for (const p of [{ x: 0.6, y: -0.3, z: 1.8 }, { x: -0.9, y: -0.4, z: 1.2 }, { x: 0, y: -0.2, z: 2.4 }]) {
    const v = swatVelocity(p, core);
    assert.ok(v.z < 0 && hits(p, v), `swat from ${JSON.stringify(p)}`);
  }
});

test('levels: 3, 4, 4, 5 gems then up to 7; cracking + hazard on a world\'s second level; turbo from 11', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 30].map(gemsFor), [3, 4, 4, 5, 5, 6, 6, 7, 7, 7]);
  const p1 = planLevel(1), p2 = planLevel(2), p11 = planLevel(11), p30 = planLevel(30);
  assert.ok(!p1.cracking && !p1.hazard && !p1.shiftAfter);
  assert.ok(p2.cracking && p2.hazard && p2.shiftAfter && p2.crackT === 4.0);
  assert.ok(!planLevel(9).hotFeet && p11.hotFeet && p11.cracking && p11.crackT === 4.0);
  assert.ok(Math.abs(p30.crackT - 2.2) < 1e-9 && p30.hazardGap < p11.hazardGap);
  assert.ok(crystalPoints(1, false) === 10 && crystalPoints(3, true) === 25);
});

test('world order: never the last run\'s start, every world once, many seeds', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rand = rng(seed), last = seed % 5;
    const o = worldOrder(5, last, rand);
    assert.notEqual(o[0], last);
    assert.deepEqual([...o].sort(), [0, 1, 2, 3, 4]);
  }
  assert.deepEqual(worldOrder(1, 0, rng(1)), [0]);
});

test('records: best level and high score only go up', () => {
  const mem = {}; const store = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  assert.equal(readHigh(store), 0);
  assert.equal(saveHigh(store, 120), true); assert.equal(saveHigh(store, 80), false);
  assert.equal(mem[HIGH_KEY], '120');
  assert.equal(BEST_LVL_KEY, 'playwall_lava_bestlevel'); assert.equal(HIGH_KEY, 'playwall_lava_highscore');
  assert.equal(saveMax(store, BEST_LVL_KEY, 4), true); assert.equal(saveMax(store, BEST_LVL_KEY, 3), false);
  assert.equal(readNum(store, BEST_LVL_KEY), 4);
  assert.equal(readNum(null, BEST_LVL_KEY), 0);
});

test('five world plug-ins with the same shape', async () => {
  const files = readdirSync(new URL('../src/games/lava/worlds/', import.meta.url)).filter(f => !['index.js', 'common.js'].includes(f));
  assert.deepEqual(files.sort(), ['ice.js', 'lava.js', 'ocean.js', 'slime.js', 'space.js']);
});
