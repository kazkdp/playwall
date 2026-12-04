import test from 'node:test';
import assert from 'node:assert/strict';
import { clusterLayout, homeInGame, MAX_R, MIN_R } from '../src/wall/hex-layout.js';
import { LIMITS } from '../src/wall/placement-math.js';

const H = Math.sqrt(3) / 2;
const sizes = [[1.1, .66], [LIMITS.minWidth, LIMITS.minHeight], [LIMITS.maxWidth, LIMITS.maxHeight], [1.6, .9], [.7, 1.5]];
const pods = l => [...l.games, l.home, ...l.outlines];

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

test('the first game is in the middle and home sits below it', () => {
  const l = clusterLayout(1.6, .9, 7);
  const [mid] = l.games;
  assert.ok(Math.abs(l.home.x - mid.x) < 1e-9 && l.home.y < mid.y);
});

test('during a game the home pod is inside the play area, bottom middle', () => {
  for (const [w, h] of sizes) {
    const r = clusterLayout(w, h, 7).home.r, c = homeInGame(w, h, r);
    assert.equal(c.x, 0);
    assert.ok(c.y - r * H >= -h / 2, 'not below the wall');
    assert.ok(c.y < -h / 4, 'near the bottom');
  }
});
