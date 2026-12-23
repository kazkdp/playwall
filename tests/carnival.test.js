// The Carnival board: every ride gets a stall you can reach, and only a
// finger that comes in from the front opens one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, picker, TALL, TOUCH } from '../src/games/carnival/layout.js';

const WALLS = [[1.1, .66], [.6, .4], [2.8, 1.8], [.6, 1.8], [2.8, .4]];

test('stalls stay on the wall and apart, for any number of rides', () => {
  for (const [W, H] of WALLS) for (let n = 1; n <= 24; n++) {
    const { s, stalls } = layout(W, H, n), at = `${n} on ${W}x${H}`;
    assert.equal(stalls.length, n);
    for (const [i, a] of stalls.entries()) {
      assert.ok(Math.abs(a.x) + s / 2 <= W / 2 + 1e-9 && Math.abs(a.y) + s * TALL / 2 <= H / 2 + 1e-9, `${at}: off the wall`);
      for (const b of stalls.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= s - 1e-9 || Math.abs(a.y - b.y) >= s * TALL - 1e-9, `${at}: overlap`);
    }
  }
});

test('ten stalls are big enough to touch on the usual wall', () => assert.ok(layout(1.1, .66, 10).s > .17));

test('a finger from the front picks one stall, once', () => {
  const plan = layout(1.1, .66, 10), pick = picker(plan), { x, y } = plan.stalls[3], front = plan.s * TOUCH;
  const at = (d, px = x) => pick([{ id: 'right', x: px, y, d }]);
  assert.equal(at(front + .1).picked, -1);
  assert.ok(at(front + .05).near.has(3));
  assert.equal(at(front - .01).picked, 3);
  assert.equal(at(front - .02).picked, -1, 'held in: not again');
});

test('sliding along the wall, or a hand already inside, opens nothing', () => {
  const plan = layout(1.1, .66, 10), pick = picker(plan), front = plan.s * TOUCH;
  for (let x = -.6; x <= .6; x += .01) assert.equal(pick([{ id: 'left', x, y: plan.stalls[0].y, d: front - .02 }]).picked, -1);
});
