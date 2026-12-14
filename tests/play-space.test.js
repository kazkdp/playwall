// Play space from the room scan (src/wall/play-space.js): front vs around.
import test from 'node:test';
import assert from 'node:assert/strict';
import { playSpace, wallGapBehind, inPane, BACKED_GAP, TOO_CLOSE } from '../src/wall/play-space.js';

const wall = { width: 1.1, height: 0.66, floorY: -1.4 };
// A vertical plane parallel to the glass at depth z (negative = behind), spanning x0..x1.
const wallPlane = (z, x0 = -2, x1 = 2) => ({ vertical: true, n: { x: 0, y: 0, z: 1 }, pts: [
  { x: x0, y: -1.4, z }, { x: x1, y: -1.4, z }, { x: x1, y: 1.2, z }, { x: x0, y: 1.2, z }] });
const floorPlane = (x0, x1, z0, z1) => ({ vertical: false, n: { x: 0, y: 1, z: 0 }, pts: [
  { x: x0, y: -1.4, z: z0 }, { x: x1, y: -1.4, z: z0 }, { x: x1, y: -1.4, z: z1 }, { x: x0, y: -1.4, z: z1 }] });

test('no room scan: play stays in front of the wall', () => {
  const s = playSpace([], wall);
  assert.equal(s.mode, 'front'); assert.equal(s.scanned, false); assert.equal(s.gap, Infinity);
  assert.ok(s.z0 > 0);
});

test('wall near the room edge (real wall 80 cm behind): front, no warning', () => {
  const s = playSpace([wallPlane(-0.8), floorPlane(-2.5, 2.5, -0.8, 4)], wall);
  assert.equal(s.mode, 'front'); assert.ok(Math.abs(s.gap - 0.8) < 1e-9); assert.equal(s.tooClose, false);
  assert.ok(s.z0 > 0 && s.x0 < -1 && s.x1 > 1);
});

test('wall pushed flat on a real wall: warns the adult', () => {
  const s = playSpace([wallPlane(-0.1)], wall);
  assert.equal(s.tooClose, true); assert.ok(TOO_CLOSE > 0.1);
});

test('free-standing wall in the middle of a room: play all the way around', () => {
  const s = playSpace([wallPlane(-2.5), wallPlane(4), floorPlane(-3, 3, -2.5, 4)], wall);
  assert.ok(s.gap > BACKED_GAP);
  assert.equal(s.mode, 'around');
  assert.ok(s.z0 < -2 && s.z0 > -2.5, 'stays 25 cm inside the real wall behind');
  assert.ok(s.z1 < 4);
});

test('a side wall or a wall off to one side does not count as behind', () => {
  const side = { vertical: true, n: { x: 1, y: 0, z: 0 }, pts: [{ x: -1, y: 0, z: -3 }, { x: -1, y: 0, z: 3 }] };
  assert.equal(wallGapBehind([side, wallPlane(-0.3, 2, 4)], 1.1), Infinity);
});

test('a forced mode wins (emulator and Quest checks)', () => {
  assert.equal(playSpace([], wall, 'around').mode, 'around');
  assert.equal(playSpace([wallPlane(-3)], wall, 'front').mode, 'front');
});

test('inPane: the glass pane and a pad round it', () => {
  const s = playSpace([], wall);
  assert.equal(inPane({ x: 0, y: 0, z: 0.05 }, s), true);
  assert.equal(inPane({ x: 1.2, y: 0, z: 0 }, s), false);
});

test('Quest downward floor cannot replace an overhead ceiling after the safety margin', () => {
  const lowWall = { ...wall, floorY: -0.97 };
  const down = (y, label = '') => ({
    vertical: false, label, n: { y: -1 }, pts: [{ x: 0, y, z: 1 }]
  });
  const bad = [down(-0.97), down(0.5), down(0.8, 'table')];
  for (const planes of [[bad[0]], bad, [down(NaN)], [down(Infinity)]]) {
    const { ceilY } = playSpace(planes, lowWall);
    assert.ok(Number.isFinite(ceilY) && ceilY > lowWall.floorY + 1.4 && ceilY > 0.35, String(ceilY));
    assert.equal(ceilY, lowWall.floorY + 2.6);
  }
  const valid = [down(1.9), down(1.6, 'ceiling')];
  assert.equal(playSpace([...bad, ...valid], lowWall).ceilY, 1.6 - 0.12);
  assert.ok(playSpace([], { ...wall, floorY: -2.4 }).ceilY > 0.35);
});
