import test from 'node:test';
import assert from 'node:assert/strict';
import { clusterLayout, ringSocket, RING_MIN, RING_MAX, MAX_R, MIN_R } from '../src/wall/hex-layout.js';
import { LIMITS } from '../src/wall/placement-math.js';

const H = Math.sqrt(3) / 2;
const sizes = [[1.1, .66], [LIMITS.minWidth, LIMITS.minHeight], [LIMITS.maxWidth, LIMITS.maxHeight], [1.6, .9], [.7, 1.5]];
const pods = l => [...l.games, ...l.outlines];

for (const [w, h] of sizes) test(`cluster on a ${w} x ${h} wall stays inside the wall`, () => {
  const l = clusterLayout(w, h, 7);
  assert.equal(l.games.length, 7);
  for (const p of pods(l)) {
    assert.ok(Math.abs(p.x) + p.r <= w / 2 + 1e-9, 'inside left/right');
    assert.ok(Math.abs(p.y) + p.r * H <= h / 2 + 1e-9, 'inside top/bottom');
  }
});

test('pods never overlap', () => {
  for (const [w, h] of sizes) {
    const all = pods(clusterLayout(w, h, 7));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      // Two hexes are apart if their centres are further apart than the sum of their inner radii.
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= (a.r + b.r) * H - 1e-9, `${i} and ${j}`);
    }
  }
});

test('pod size grows with the wall but stays hand-sized', () => {
  const small = clusterLayout(LIMITS.minWidth, LIMITS.minHeight, 7).R, big = clusterLayout(LIMITS.maxWidth, LIMITS.maxHeight, 7).R;
  assert.ok(small >= MIN_R && big <= MAX_R && big > small);
});

test('the first game is in the middle of the cluster', () => {
  const l = clusterLayout(1.6, .9, 7), [mid, ...rest] = l.games;
  for (const p of rest) assert.ok(Math.hypot(p.x - mid.x, p.y - mid.y) <= mid.r * 3.5, 'every game pod is near the middle one');
});

test('the pull-ring sits outside the right edge, between its floor limits', () => {
  for (const [w, h] of sizes) for (const centreY of [.3, .6, 1.0, 1.2, 1.7]) {
    const t = ringSocket(w, h, centreY), y = centreY + t.y;
    assert.ok(t.x > w / 2, 'outside the play area');
    assert.ok(y >= RING_MIN - 1e-9 && y <= RING_MAX + 1e-9, 'reachable height');
    if (centreY >= RING_MIN && centreY <= RING_MAX) assert.equal(t.y, 0, 'middle of the side when the wall allows it');
  }
});
