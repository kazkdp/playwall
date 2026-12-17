import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tierCounts, computeRackLayout, rippleY, pourRate,
  TIER_DROP, TIER_STEP, POUR_START_DEG,
} from '../src/games/elixir-grove/layout.js';

test('every level size fills the stepped rack exactly', () => {
  for (let n = 1; n <= 10; n++) {
    const c = tierCounts(n);
    assert.equal(c.reduce((a, b) => a + b, 0), n, `count ${n}`);
    const L = computeRackLayout(n, 1.2, 0.9, 0.2);
    assert.equal(L.slots.length, n);
  }
});

test('rack steps out of the wall and down towards the player', () => {
  const L = computeRackLayout(6, 1.2, 0.9, 0.2);
  const byTier = [0, 1, 2].map(t => L.slots.find(s => s.tier === t));
  assert.ok(byTier[0].z < byTier[1].z && byTier[1].z < byTier[2].z);
  assert.ok(byTier[0].y > byTier[1].y && byTier[1].y > byTier[2].y);
  assert.ok(Math.abs(byTier[0].y - byTier[1].y - TIER_DROP) < 1e-9);
  assert.ok(Math.abs(byTier[2].z - byTier[1].z - TIER_STEP) < 1e-9);
  assert.ok(byTier[0].z > 0.05, 'nothing touches the wall');
});

test('bottles on one tier never overlap', () => {
  for (let n = 3; n <= 8; n++) {
    const L = computeRackLayout(n, 1.2, 0.9, 0.2);
    for (const a of L.slots) for (const b of L.slots) {
      if (a !== b && a.tier === b.tier) assert.ok(Math.abs(a.x - b.x) >= 0.12);
    }
  }
});

test('rack follows eye height but stays near a short wall', () => {
  const tall = computeRackLayout(6, 1.2, 0.9, 0.5);
  const low = computeRackLayout(6, 1.2, 0.9, -0.3);
  assert.ok(tall.slots[0].y > low.slots[0].y);
  const front = Math.min(...low.slots.map(s => s.y));
  assert.ok(front >= -0.45 - 0.001, 'front tier not below the wall bottom');
  const nan = computeRackLayout(6, 1.2, 0.9, NaN);
  assert.ok(nan.slots.every(s => Number.isFinite(s.y)));
});

test('tilt sets pour speed: trickle at the start, glug when tipped right over', () => {
  const slow = pourRate(POUR_START_DEG), mid = pourRate(70), fast = pourRate(120);
  assert.ok(slow > 0.4 && slow < 0.7);
  assert.ok(mid > slow && fast > mid);
  assert.ok(fast > 3 && fast < 3.5);
});

import { pourZone, pourHeight01, NEAR_RADIUS, HIGH_MAX } from '../src/games/elixir-grove/layout.js';

test('pour zone: close to the lip, or straight above it from high up', () => {
  assert.ok(pourZone(0.05, 0.05, 0.02) > 0, 'close lip');
  assert.ok(pourZone(0.02, 0.35, 0.01) > 0, 'high above the mouth');
  assert.equal(pourZone(0.2, 0.35, 0), -1, 'high but off to the side');
  assert.equal(pourZone(0, HIGH_MAX + 0.05, 0), -1, 'too high');
  assert.equal(pourZone(0.3, -0.1, 0), -1, 'far away');
  assert.ok(pourZone(0.02, 0.1, 0) < pourZone(0.02, 0.06, 0), 'close lip beats column');
  // a running pour keeps going a little outside the start zone
  assert.equal(pourZone(0.09, 0.3, 0), -1);
  assert.ok(pourZone(0.09, 0.3, 0, true) > 0);
  assert.ok(pourZone(NEAR_RADIUS * 1.2, 0, 0, true) > 0);
});

test('pour height grows from a close pour to a high one', () => {
  assert.equal(pourHeight01(0.05), 0);
  assert.ok(pourHeight01(0.3) > 0.4 && pourHeight01(0.3) < 0.6);
  assert.equal(pourHeight01(1), 1);
});

test('floating return markers clear the glass and the bottom of each opening', () => {
  for(const [w,h] of [[.6,.4],[.82,.4],[1.1,.66],[1.85,1.3],[2.8,.4]]) {
    for(const eye of [-2,2]) for(let count=3;count<=8;count++) {
      for(const slot of computeRackLayout(count,w,h,eye).slots) {
        const lift=.0645*slot.scale*Math.sin(.16);
        assert.ok(rippleY(slot)+lift < slot.y-.114*slot.scale);
        assert.ok(rippleY(slot)-lift > -h/2);
      }
    }
  }
});
