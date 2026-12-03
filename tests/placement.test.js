import test from 'node:test';
import assert from 'node:assert/strict';
import { resizeFromCorner, pointInPolygon, LIMITS } from '../src/wall/placement-math.js';
for(const sx of [-1,1]) for(const sy of [-1,1]) {
  test('corner resize preserves opposite corner '+sx+','+sy,()=>{
    const fixed={x:-sx*.8,y:-sy*.45};
    const result=resizeFromCorner(fixed,{x:fixed.x+sx*2,y:fixed.y+sy*1.2},sx,sy);
    assert.equal(result.width,2);assert.ok(Math.abs(result.height-1.2)<1e-9);
    assert.ok(Math.abs(result.centerX-sx*result.width/2-fixed.x)<1e-9);
    assert.ok(Math.abs(result.centerY-sy*result.height/2-fixed.y)<1e-9);
  });
}
test('limits prevent inversion and huge wall',()=>{
  const result=resizeFromCorner({x:0,y:0},{x:-1,y:100},1,1);
  assert.equal(result.width,LIMITS.minWidth);assert.equal(result.height,LIMITS.maxHeight);
});
test('plane polygon containment',()=>{
  const p=[{x:-1,z:-1},{x:1,z:-1},{x:1,z:1},{x:-1,z:1}];
  assert.equal(pointInPolygon(0,0,p),true);assert.equal(pointInPolygon(2,0,p),false);
});
