import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, facingYaw, LIMITS, resizeFromCorner, dragFrame, toRoom, toLocal } from '../src/wall/placement-math.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`expected ${b}, got ${a}`);
test('clamp keeps size inside wall limits',()=>{
  assert.equal(clamp(99,LIMITS.minWidth,LIMITS.maxWidth),LIMITS.maxWidth);
  assert.equal(clamp(0,LIMITS.minHeight,LIMITS.maxHeight),LIMITS.minHeight);
});
test('face me turns the wall toward the viewer',()=>{
  near(facingYaw({x:0,z:-1},{x:0,z:0}),0);
  near(facingYaw({x:0,z:0},{x:1,z:0}),Math.PI/2);
  assert.equal(facingYaw({x:0,z:0},{x:0,z:0}),null);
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
test('dragging the frame keeps the held point under the hand and faces the viewer',()=>{
  const viewer={x:0,y:1.6,z:0};
  const {yaw,center}=dragFrame({x:.5,y:1.7,z:-.8},{x:0,y:.33,z:0},viewer,0);
  near(center.y,1.7-.33);near(yaw,facingYaw(center,viewer));
  const held=toRoom({x:.55,y:0,z:0},yaw);
  const r=dragFrame({x:center.x+held.x,y:center.y,z:center.z+held.z},{x:.55,y:0,z:0},viewer,yaw);
  near(r.center.x,center.x);near(r.center.z,center.z);
});
