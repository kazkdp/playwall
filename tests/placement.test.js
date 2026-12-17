import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, LIMITS, resizeFromCorner, moveFrame, toRoom, toLocal } from '../src/wall/placement-math.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`expected ${b}, got ${a}`);
test('clamp keeps size inside wall limits',()=>{
  assert.equal(clamp(99,LIMITS.minWidth,LIMITS.maxWidth),LIMITS.maxWidth);
  assert.equal(clamp(0,LIMITS.minHeight,LIMITS.maxHeight),LIMITS.minHeight);
});
test('room and local offsets round-trip',()=>{
  const r=toLocal(toRoom({x:.3,y:.2,z:.1},.7),.7);near(r.x,.3);near(r.y,.2);near(r.z,.1);
});
for(const sx of [-1,1]) for(const sy of [-1,1]) test(`corner ${sx},${sy} resize keeps the opposite corner fixed`,()=>{
  const fixed={x:-sx*.55,y:-sy*.33};
  const r=resizeFromCorner(fixed,{x:fixed.x+sx*1.5,y:fixed.y+sy*.9},sx,sy);
  near(r.width,1.5);near(r.height,.9);
  near(r.centerX-sx*r.width/2,fixed.x);near(r.centerY-sy*r.height/2,fixed.y);
});
test('corner resize cannot invert or exceed limits',()=>{
  const r=resizeFromCorner({x:0,y:0},{x:-1,y:100},1,1);
  assert.equal(r.width,LIMITS.minWidth);assert.equal(r.height,LIMITS.maxHeight);
});
test('dragging the frame keeps the held point under the hand and never turns the wall',()=>{
  const yaw=.4, local={x:.55,y:0,z:.03};
  const center=moveFrame({x:.5,y:1.4,z:-.8},local,yaw);
  const o=toRoom(local,yaw);
  near(center.x+o.x,.5);near(center.y,1.4);near(center.z+o.z,-.8);
});

// Kas 2026-12-17: a side edge swings the wall like a door, upright, never
// turning its face away from the adult.
import { swingFrame } from '../src/wall/placement-math.js';
test('a side edge swings the wall round its other side edge', () => {
  const viewer = { x: 0, z: 2 };                       // in front (+z)
  // right edge held, left edge (pivot) at x=-.5: hand straight out = yaw 0
  let r = swingFrame({ x: .5, y: 1, z: 0 }, { x: -.5, z: 0 }, 1, 1, viewer);
  assert.ok(Math.abs(r.yaw) < 1e-9 && Math.abs(r.x) < 1e-9 && Math.abs(r.z) < 1e-9);
  // pull the right edge towards the adult: the wall turns, the pivot stays put
  r = swingFrame({ x: 0, y: 1, z: .5 }, { x: -.5, z: 0 }, 1, 1, viewer);
  const back = toRoom({ x: -.5, y: 0, z: 0 }, r.yaw);
  assert.ok(Math.abs(r.x + back.x + .5) < 1e-9 && Math.abs(r.z + back.z) < 1e-9, 'left edge stays where it was');
  assert.ok(r.yaw < -0.7 && r.yaw > -0.9, 'turned about 45 degrees');
  // swinging so far that the face would point away from the adult is refused
  assert.equal(swingFrame({ x: -1.5, y: 1, z: -.01 }, { x: -.5, z: 0 }, 1, 1, viewer), null);
  // a hand on the pivot can't aim
  assert.equal(swingFrame({ x: -.5, y: 1, z: .02 }, { x: -.5, z: 0 }, 1, 1, viewer), null);
});
