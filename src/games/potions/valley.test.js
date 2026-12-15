// Geometry guards for the stereo window. No WebGL or browser required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { valleyFit, valleyLayout } from './valley-layout.js';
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

test('fitted valley keeps the door seated and the falls at the pond across the size change',()=>{
  for(const [w,h] of [...sizes,[1.474,.9],[1.475,.9]]) {
    const {wide,source,anchors,xAt,yAt}=valleyFit(w,h);
    assert.equal(wide,w>=1.475);
    const layout=valleyLayout(w,h);
    for (const [name,[x,y,z]] of Object.entries(anchors)) {
      assert.ok([x,y,z].every(Number.isFinite),name);
      assert.equal(z,source.anchors[name][2]);
      if(w===source.w && h===source.h) {
        assert.ok(Math.abs(x-source.anchors[name][0])<1e-9);
        assert.ok(Math.abs(y-source.anchors[name][1])<1e-9);
      }
    }
    assert.ok(Math.abs(anchors.Door[0]+layout.centre(layout.depth))<1e-9);
    assert.equal(yAt(source.floor,true),yAt(source.floor,false));
    assert.ok(Math.abs(anchors.Pool[1]-layout.water)<1e-9);
    for(const d of [0,source.landing,source.depth,source.lip]) {
      assert.ok(Math.abs(xAt(source.centre(d),d)-layout.centre(d))<1e-9);
    }
  }
});
