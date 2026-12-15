// Geometry guards for the stereo window. No WebGL or browser required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { valleyLayout } from './valley-layout.js';
import { valleyMesh } from './valley-mesh.js';
import { buildCottage } from './cottage.js';
import { buildWoodland } from './woodland.js';
import { buildSpring } from './spring.js';

const sizes=[[1.10,.66],[1.85,1.30],[.6,.4],[.6,1.8],[2.8,.4],[2.8,1.8]];

test('valley geometry clears the deepest frame and all shelf supports',()=>{
  for (const [w,h] of sizes) {
    const layout=valleyLayout(w,h), b=valleyMesh();
    buildCottage(b,layout);
    buildWoodland(b,layout);
    buildSpring(b,layout);
    for(const part of b.parts) {
      const {position,index,color,uv,name}=part;
      const n=position.length/3;
      assert.equal(n*2,uv.length,name);
      assert.equal(color.length,position.length,name);
      assert.ok(position.every((v,i)=>Number.isFinite(v) && (i%3!==2 || v<-.135)),name);
      assert.ok(index.every(i=>Number.isInteger(i) && i>=0 && i<n),name);
    }
    const {Pool,Door}=layout.anchors;
    assert.ok(layout.ground(Pool[0],-Pool[2])<Pool[1]);
    assert.equal(layout.ground(Door[0],-Door[2]),Door[1]);
  }
});

test('the roof fits both eye views and a lean changes its alignment with the fence',()=>{
  for(const [w,h] of sizes.slice(0,2)) {
    const l=valleyLayout(w,h), b=valleyMesh();
    buildCottage(b,l);
    const roof=b.parts.find(p=>p.name==='Shingles and chimney').position;
    const project=(x,z,eyeX)=>eyeX+(x-eyeX)*l.eye/(l.eye-z);
    for(const eyeX of [-.032,.032]) {
      for(let k=0;k<roof.length;k+=3) {
        const x=project(roof[k],roof[k+2],eyeX);
        assert.ok(Math.abs(x+l.axis)<.35*l.gap);
      }
    }
    const shift=([x,,z])=>project(x,z,.3)-project(x,z,0);
    assert.ok(shift(l.anchors.Door)-shift(l.anchors.Fence)>.09);
  }
});
