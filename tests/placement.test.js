import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, facingYaw, LIMITS } from '../src/wall/placement-math.js';
test('clamp keeps size inside wall limits',()=>{
  assert.equal(clamp(99,LIMITS.minWidth,LIMITS.maxWidth),LIMITS.maxWidth);
  assert.equal(clamp(0,LIMITS.minHeight,LIMITS.maxHeight),LIMITS.minHeight);
});
test('face me turns the wall toward the viewer',()=>{
  assert.ok(Math.abs(facingYaw({x:0,z:-1},{x:0,z:0}))<1e-9);
  assert.ok(Math.abs(facingYaw({x:0,z:0},{x:1,z:0})-Math.PI/2)<1e-9);
  assert.equal(facingYaw({x:0,z:0},{x:0,z:0}),null);
});
