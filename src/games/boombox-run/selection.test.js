import test from 'node:test';
import assert from 'node:assert/strict';
import {layout,selector} from './selection.js';

test('each available world has one separate reachable bubble for a seated child or adult',()=>{
  for(const height of [.83,1.24,1.72])for(let n=1;n<=5;n++){
    const eye={x:.15,y:height-1,z:1.4};
    const cells=layout(n,eye,-1);
    assert.equal(cells.length,n);
    for(const [i,c] of cells.entries()){
      const distance=p=>Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z);
      assert.ok(distance(eye)-c.r<.53&&distance(eye)-c.r>.26);
      for(const other of cells.slice(i+1))assert.ok(distance(other)>2*c.r+.035);
      const s=selector(),tip=d=>s.scan(cells,[{id:'left',x:c.x,y:c.y,d}],[],.016,true);
      assert.equal(tip(c.z+c.r+.09),-1);
      assert.equal(tip(c.z+c.r),i);
    }
  }
});

test('a hand present on entry, return or tracking recovery cannot open a world',()=>{
  const cells=layout(1,{x:0,y:.1,z:1.2},-1),c=cells[0],s=selector();
  for(const hand of [false,true]){
    const touch=(offset,armed=true,dt=.014)=>{
      const p={x:c.x,y:c.y,z:c.z+offset};
      return s.scan(cells,[],[{id:'right',hand,...p,shape:{palm:p}}],dt,armed);
    };
    s.reset();
    assert.equal(touch(0),-1);assert.equal(touch(.02),-1);
    assert.equal(touch(.26),-1);assert.equal(touch(.12,false),-1);assert.equal(touch(.08),-1);
    touch(.27);s.scan(cells,[],[],.014,true);
    assert.equal(touch(.1),-1);
    touch(.27);assert.equal(touch(.1,true,.4),-1);
    touch(.27);assert.equal(touch(.11),0);
    s.reset();assert.equal(touch(.1),-1);
  }
});
