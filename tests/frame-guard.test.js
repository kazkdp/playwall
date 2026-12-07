import test from 'node:test';
import assert from 'node:assert/strict';
import { guardFrames } from '../src/frame-guard.js';
test('one failing system does not stop the others or the frame', () => {
  const ran = [], reports = [];
  const world = { systems: [
    { update() { ran.push('a'); } },
    { update() { throw new Error('boom'); } },
    { isPaused: true, update() { ran.push('paused'); } },
    { update() { ran.push('c'); } },
  ] };
  guardFrames(world, k => reports.push(k));
  assert.doesNotThrow(() => world.update(.016, 1));
  assert.doesNotThrow(() => world.update(.016, 2));
  assert.deepEqual(ran, ['a', 'c', 'a', 'c']);
  assert.equal(reports.length, 1); // reported once, not every frame
});
