import test from 'node:test';
import assert from 'node:assert/strict';
import { glassLayout, hexReach, ringSocket, RING_MIN, RING_MAX, MAX_U } from '../src/wall/hex-layout.js';
import { LIMITS } from '../src/wall/placement-math.js';

const H = Math.sqrt(3) / 2;
const sizes = [[1.1, .66], [LIMITS.minWidth, LIMITS.minHeight], [LIMITS.maxWidth, LIMITS.maxHeight], [1.6, .9], [.7, 1.5], [LIMITS.minWidth, LIMITS.maxHeight]];
const hexes = l => [l.reactor, ...l.games, ...l.empties];

for (const [w, h] of sizes) test(`glass hub on a ${w} x ${h} wall stays inside the wall`, () => {
  const l = glassLayout(w, h, 7);
  assert.equal(l.games.length, 7);
  assert.equal(l.conduits.length, 7);
  for (const p of hexes(l)) {
    assert.ok(Math.abs(p.x) + p.r <= w / 2 + 1e-9, 'inside left/right');
    assert.ok(Math.abs(p.y) + p.r * H <= h / 2 + 1e-9, 'inside top/bottom');
  }
});

test('hexes never overlap', () => {
  for (const [w, h] of sizes) {
    const all = hexes(glassLayout(w, h, 7));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y;
      assert.ok(Math.hypot(dx, dy) > hexReach(a.r, dx, dy) + hexReach(b.r, -dx, -dy), `${w}x${h}: ${i} and ${j}`);
    }
  }
});

test('hexReach is the inner radius across an edge and the full radius at a corner', () => {
  assert.ok(Math.abs(hexReach(1, 0, 1) - H) < 1e-9);
  assert.ok(Math.abs(hexReach(1, 1, 0) - 1) < 1e-9);
  assert.ok(Math.abs(hexReach(1, -1, 0) - 1) < 1e-9);
});

test('the reactor is the biggest hex and sits in the middle', () => {
  for (const [w, h] of sizes) {
    const l = glassLayout(w, h, 7);
    for (const p of [...l.games, ...l.empties]) assert.ok(p.r < l.reactor.r);
    assert.ok(Math.abs(l.reactor.x) < w * .05 && Math.abs(l.reactor.y) < h * .05, `${w}x${h}`);
  }
});

test('each conduit runs from the reactor edge to its portal and misses every other hex', () => {
  for (const [w, h] of sizes) {
    const l = glassLayout(w, h, 7);
    l.conduits.forEach((c, i) => {
      assert.ok(Math.hypot(c.x1 - c.x0, c.y1 - c.y0) > 0, 'has length');
      const others = [...l.games.filter((_, j) => j !== i), ...l.empties];
      for (let s = 0; s <= 20; s++) {
        const x = c.x0 + (c.x1 - c.x0) * s / 20, y = c.y0 + (c.y1 - c.y0) * s / 20;
        for (const o of others) assert.ok(Math.hypot(x - o.x, y - o.y) > o.r * H, `${w}x${h}: conduit ${i} crosses a hex`);
      }
    });
  }
});

test('the hub grows with the wall but stops at a hand-friendly size, and turns on a tall wall', () => {
  const small = glassLayout(LIMITS.minWidth, LIMITS.minHeight, 7).u, big = glassLayout(LIMITS.maxWidth, LIMITS.maxHeight, 7).u;
  assert.ok(big > small && big <= MAX_U);
  assert.equal(glassLayout(1.1, .66, 7).turned, false);
  assert.equal(glassLayout(.7, 1.5, 7).turned, true);
});

test('the pull-ring sits outside the right edge, between its floor limits', () => {
  for (const [w, h] of sizes) for (const centreY of [.3, .6, 1.0, 1.2, 1.7]) {
    const t = ringSocket(w, h, centreY), y = centreY + t.y;
    assert.ok(t.x > w / 2, 'outside the play area');
    assert.ok(y >= RING_MIN - 1e-9 && y <= RING_MAX + 1e-9, 'reachable height');
    if (centreY >= RING_MIN && centreY <= RING_MAX) assert.equal(t.y, 0, 'middle of the side when the wall allows it');
  }
});
