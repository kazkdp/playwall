// Geometry guards for the stereo window. No WebGL or browser required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { springPlan, valleyFit, valleyLayout } from './valley-layout.js';
import { valleyMesh } from './valley-mesh.js';
import { buildCottage } from './cottage.js';
import { buildWoodland } from './woodland.js';
import { buildSpring } from './spring.js';
import { buildShelter } from './spring-habitat.js';

const sizes=[[1.10,.66],[1.85,1.30],[.6,.4],[.6,1.8],[2.8,.4],[2.8,1.8]];

test('valley geometry clears the deepest frame and all shelf supports',()=>{
  for (const [w,h] of sizes) {
    const layout=valleyLayout(w,h), b=valleyMesh();
    buildCottage(b,layout);
    buildWoodland(b,layout);
    buildSpring(b,layout);
    buildShelter(b,layout);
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

test('fitted valley keeps the door seated and the pond at the waterline across the size change',()=>{
  for(const [w,h] of [...sizes,[1.474,.9],[1.475,.9]]) {
    const {wide,source,anchors,xAt,yAt}=valleyFit(w,h);
    assert.equal(wide,w>=1.475);
    const layout=valleyLayout(w,h);
    for (const [name,[x,y,z]] of Object.entries(anchors)) {
      assert.ok([x,y,z].every(Number.isFinite),name);
      assert.equal(z,source.anchors[name][2]);
      if(w===source.w && h===source.h) {
        if(x>=0) assert.ok(Math.abs(x-source.anchors[name][0])<1e-9);
        assert.ok(Math.abs(y-source.anchors[name][1])<1e-9);
      }
    }
    assert.equal(anchors.Door[0],xAt(-source.centre(source.depth),source.depth));
    // The same door must still be visible after stepping back from a pour.
    for(const eyeZ of [1.1,1.48,2.1]) for(const eyeX of [-.032,.032]) {
      const x=eyeX+(anchors.Door[0]-eyeX)*eyeZ/(eyeZ+layout.depth);
      assert.ok(Math.abs(x+layout.axis)<layout.gap*.5,`Door outside ${w} m wall at ${eyeZ} m`);
    }
    // Both steps of the display need to stay inside the opening. The
    // width of the foreground bark takes up part of each side.
    if(w>=1.1) for(const eyeZ of [1.1,2.1]) for(const eyeX of [-.032,.032]) {
      for(const dx of [-.34,-.20]) for(const dz of [.113,.216]) {
        const [x,,z]=source.home(dx,.13,dz);
        const screen=eyeX+(xAt(x,-z)-eyeX)*eyeZ/(eyeZ-z);
        assert.ok(Math.abs(screen+layout.axis)<layout.gap*.435,`Display clipped at ${w}, ${eyeZ}`);
      }
    }
    assert.equal(yAt(source.floor,true),yAt(source.floor,false));
    assert.ok(Math.abs(anchors.Pool[1]-layout.water)<1e-9);
    for(const d of [0,source.landing,source.depth,source.lip]) {
      assert.ok(Math.abs(xAt(source.centre(d),d)-layout.centre(d))<1e-9);
    }
  }
});

test('every exposed pool edge stays within the bank above the wave crest',()=>{
  for(const [w,h] of [...sizes,[1.474,.9],[1.475,.9]]) {
    const fit=valleyFit(w,h), b=valleyMesh();
    buildSpring(b,fit.source);
    const pool=b.parts.find(p=>p.name==='Spring pool');
    // Boundary edges are used exactly once. Check the actual mesh rather
    // than assuming a particular number of rows or a rectangular waterline.
    const boundary=new Map();
    for(let i=0;i<pool.index.length;i+=3) for(let j=0;j<3;j++) {
      const a=pool.index[i+j], c=pool.index[i+(j+1)%3];
      const key=a<c ? [a,c].join() : [c,a].join();
      if(!boundary.delete(key)) boundary.set(key,[a,c]);
    }
    const keyAt=(p,i)=>[fit.xAt(p[3*i],-p[3*i+2]),p[3*i+2]].join();
    const crest=new Set();
    for(const {material,position:p} of b.parts) if(material==='shore') {
      for(let i=0;i<p.length/3;i++) {
        if(fit.yAt(p[3*i+1])>fit.anchors.Pool[1]+.002) crest.add(keyAt(p,i));
      }
    }
    assert.ok(boundary.size>0);
    for(const [a,c] of boundary.values()) {
      assert.ok(crest.has(keyAt(pool.position,a)) && crest.has(keyAt(pool.position,c)),
        `open pool edge at ${w} × ${h}, vertices ${a} and ${c}`);
    }
  }
});

test('the six lily seats clear the bank and the nest follows the loaded valley',()=>{
  for(const [w,h] of [...sizes,[1.474,.9],[1.475,.9]]) {
    const fit=valleyFit(w,h),source=fit.source;
    const {pads,nest,root,scale}=springPlan(fit);
    assert.equal(pads.length,6);
    assert.ok(scale>0 && nest[1]>fit.anchors.Pool[1] && root[1]>nest[1]);
    assert.ok(nest[2]<fit.anchors.PondFlight[2]);
    assert.ok(Math.abs(nest[0]-fit.xAt(source.spring(1.62)+.37*source.bank(1.62),1.62))<1e-7);
    for(const [i,{centre:[x,y,z],radius:r}] of pads.entries()) {
      assert.ok(r>.005 && r<.1);
      assert.ok(Math.abs(y-fit.anchors.Pool[1])<1e-7);
      for(let k=0;k<24;k++) {
        const a=k*Math.PI/12,d=-z+r*Math.sin(a),edge=x+r*Math.cos(a);
        assert.ok(edge>fit.xAt(source.spring(d)-source.bank(d),d));
        assert.ok(edge<fit.xAt(source.spring(d)+source.bank(d),d));
      }
      assert.ok(pads.slice(i+1).every(p=>Math.hypot(x-p.centre[0],z-p.centre[2])>r+p.radius));
    }
  }
});
