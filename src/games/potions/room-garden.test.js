// The pull travels 24 cm in any direction. Keep its glow and the cord
// outside the path of room effects from either side of the play area.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, PlaneGeometry, Triangle, Vector3 } from 'three';
import { seatVines, WOOD_RINGS } from './vine-seat.js';
import { VineRoute, TRAVEL, sapDistance } from './vine-routes.js';
import { computeRackLayout } from './layout.js';
import { treeGarden } from './tree-garden.js';
import { crownPaths } from './crown.js';
import { homeClearance, sideShoots } from './room-garden.js';

test('Home stays clear in stereo at rest and throughout a pull',()=>{
  for(const w of [.6,1.1,1.85,2.8]) {
    const home=new Vector3(w*.5+.045,-.14,.055);
    for(const lean of [-.30,0,.30]) for(const offset of [-.032,.032]) {
      const eye=new Vector3(lean+offset,.13,.91);
      for(const reach of [0,1]) for(const dir of [
        [0,0,1],[1,0,0],[0,-1,0],[-.7,.7,.3],
      ]) {
        const rim=home.clone().addScaledVector(new Vector3(...dir).normalize(),.064+.24*reach);
        for(const t of [.2,.7,1]) {
          const p=eye.clone().lerp(rim,t);
          assert.equal(homeClearance(p,eye,home,reach),0);
        }
      }
      assert.equal(homeClearance(new Vector3(-.65,.42,.61),eye,home,1),1);
    }
  }
});

test('side growth respects shallow scans, the rack and the Home approach',()=>{
  for(const w of [.6,1.1,1.85,2.8]) for(const side of [-1,1]) {
    const edge=Math.max(.41,w*.5);
    const home=new Vector3(w*.5+.045,-.09,.055);
    const stem=y=>({getPointAt:t=>new Vector3(side*(edge+.12*t),y,.37*t)});
    for(const depth of [.31,1.24,3]) {
      const space={scanned:true,x0:-edge-.3,x1:edge+.3,z1:depth,floorY:-1.49,ceilY:.86};
      const shoots=sideShoots(w,space,side,home,stem(.33));
      if(depth===.31) assert.equal(shoots.length,0);
      else assert.ok(shoots.length);
      for(const shoot of shoots) for(const [x,y,z] of shoot.points) {
        assert.ok(side*x>=.405 && x>=space.x0 && x<=space.x1);
        assert.ok(y>=space.floorY && y<=space.ceilY && z>0 && z<=depth);
        assert.ok(Math.hypot(x-home.x,y-home.y,Math.max(0,z-.36))>.20);
      }
    }
  }
});

test('pendants stay attached overhead, with room for the weight and height of a vial',()=>{
  for(const side of [-1,1]) for(const ceiling of [.88,1.097,1.2,1.56]) {
    const space={scanned:true,x0:-1.4,x1:1.4,z1:2.05,floorY:-1.4,ceilY:ceiling};
    const home=new Vector3(.595,0,.055);
    const crown={getPointAt:t=>new Vector3(side*(.55+.27*t),.34+.17*t,.4*t)};
    const shoots=sideShoots(1.1,space,side,home,crown);
    const tips=shoots.filter(s=>s.slot>=0);
    assert.equal(tips.length,4);
    for(const {points,fork,slot} of shoots){
      assert.deepEqual(points[0],crown.getPointAt(fork).toArray());
      for(const [x,y,z] of points) {
        assert.ok(y>0 && y<=ceiling-.12 && z>0);
        if(Math.abs(x)<.40) assert.ok(y-space.floorY>2.22);
      }
      const [x,y]=points.at(-1);
      if(slot>=0 && Math.abs(x)<.40) assert.ok(y-.026-.140-space.floorY>2.13);
    }
    assert.equal(tips.some(s=>Math.abs(s.points.at(-1)[0])<.40),ceiling>1);
  }
});

test('eight independent sockets connect to their own fork and weighted tip',()=>{
  const sockets=[],slots=[];
  for(const side of [-1,1]) {
    const crown={getPointAt:t=>new Vector3(side*(.55+.27*t),.34+.17*t,.4*t)};
    const shoots=sideShoots(1.1,null,side,new Vector3(.595,0,.055),crown);
    for(const s of shoots.filter(s=>s.slot>=0)) {
      const path=new CatmullRomCurve3(s.points.map(p=>new Vector3(...p)));
      const route=new VineRoute(1.1,.66,side,crown,{...s,path});
      const start=route.getPointAt(0);
      assert.ok(sockets.every(p=>p.distanceTo(start)>.014));
      sockets.push(start);
      slots.push(s.slot);
      assert.ok(route.getPointAt(route.split).distanceTo(crown.getPointAt(s.fork))<1e-7);
      assert.ok(route.getPointAt(route.split-1e-6).distanceTo(path.getPointAt(0))<.00002);
      for(const t of [0,.12,.5,.92,1]) {
        const d=route.distanceAt(t);
        assert.ok(route.getPointAt(d).distanceTo(path.getPointAt(t))<1e-7);
        assert.ok(Math.abs(route.flex(d)-(s.fork+(1-s.fork)*t))<1e-7);
      }
    }
  }
  assert.deepEqual(slots,[0,2,4,6,1,3,5,7]);
});

test('sap slows continuously while travelling to the flower and stops there',()=>{
  assert.equal(sapDistance(-1),0);
  let last=0, speed=Infinity;
  for(let i=1;i<=60;i++) {
    const d=sapDistance(TRAVEL*i/60);
    assert.ok(d>last && d-last<speed);
    speed=d-last;
    last=d;
  }
  assert.ok(Math.abs(1-last)<1e-8);
  assert.equal(sapDistance(TRAVEL+1),1);
});

test('four pendant tips remain separated on narrow, low side walls',()=>{
  for(const side of [-1,1]) {
    const space={scanned:true,x0:-.75,x1:.75,z1:1.2,floorY:-1.4,ceilY:.8};
    const crown={getPointAt:t=>new Vector3(side*(.55+.1*t),.34+.17*t,.4*t)};
    const tips=sideShoots(1.1,space,side,new Vector3(.595,0,.055),crown)
      .filter(s=>s.slot>=0).map(s=>new Vector3(...s.points.at(-1)));
    for(const [i,tip] of tips.entries()) {
      assert.ok(tips.slice(i+1).every(p=>p.distanceTo(tip)>.21));
    }
  }
});

test('a recessed trunk moves the sap path and joints together without moving the fork',()=>{
  const wood=new PlaneGeometry(2,2).translate(0,0,-.10);
  const root=new Vector3(0,-.6,.04), fork=new Vector3(0,.6,.04);
  const route={stem:new CatmullRomCurve3([root,root.clone().lerp(fork,.5),fork]),split:.5};
  const vine=new BufferGeometry();
  // A stem vertex and leaf at the same joint, then one untouched room vertex.
  vine.setAttribute('position',new Float32BufferAttribute([.01,0,.04, 0,0,.04, .2,.7,.3],3));
  vine.setAttribute('joint',new Float32BufferAttribute([0,0,.04, 0,0,.04, .2,.7,.3],3));
  vine.setAttribute('routeUV',new Float32BufferAttribute([0,.25,0,0, 0,.25,0,0, 0,.75,0,0],4));
  seatVines(wood,vine,[{route,first:0,end:1,leaves:1,leafEnd:2}]);
  const {joint,position}=vine.attributes;
  const sap=route.stem.getPointAt(.5);
  assert.ok(Math.abs(sap.z+.1)<.004);
  for(const i of [0,1]) assert.ok(new Vector3().fromBufferAttribute(joint,i).distanceTo(sap)<1e-6);
  assert.ok(Math.abs(position.getX(0)-.01)<1e-6);
  assert.ok(new Vector3().fromBufferAttribute(position,1).distanceTo(sap)<1e-6);
  assert.ok(Math.abs(position.getZ(2)-.3)<1e-6);
  assert.ok(route.stem.getPointAt(0).distanceTo(root)<1e-6);
  assert.ok(route.stem.getPointAt(1).distanceTo(fork)<1e-6);
});

test('the moving sap and stem stay within the vine radius across a steep bark fold',()=>{
  // A ledge with a 140 mm return. Looking straight into the wall misses
  // the entire vertical face between the two depths.
  const wood=new PlaneGeometry(2,2,1,3);
  const rows=[[1,.04],[-.11,.04],[-.11,-.1],[-1,-.1]];
  rows.forEach(([y,z],row)=>{
    for(let i=0;i<2;i++) wood.attributes.position.setXYZ(2*row+i,2*i-1,y,z);
  });
  const route={stem:new CatmullRomCurve3([
    new Vector3(0,-.6,-.1),new Vector3(0,0,.04),new Vector3(0,.6,.04),
  ]),split:.5};
  const vine=new BufferGeometry(),count=WOOD_RINGS;
  const knots=Array.from({length:count},(_,i)=>route.stem.getPointAt(i/count).toArray()).flat();
  vine.setAttribute('joint',new Float32BufferAttribute(knots,3));
  vine.setAttribute('position',vine.attributes.joint.clone());
  vine.setAttribute('routeUV',new Float32BufferAttribute(
    Array.from({length:count},(_,i)=>[0,i/count*route.split,0,0]).flat(),4));
  seatVines(wood,vine,[{route,first:0,end:count,leaves:count,leafEnd:count}]);
  let onFace=0;
  for(let i=0;i<count;i++) {
    const p=new Vector3().fromBufferAttribute(vine.attributes.joint,i);
    assert.ok(p.distanceTo(route.stem.getPointAt(i/count))<1e-6);
    if(p.z>-.09 && p.z<.03) {
      assert.ok(Math.abs(p.y+.11)<.005);
      onFace++;
    }
  }
  assert.ok(onFace>=3);
});

test('overhead vines clear the head, ceiling and Home, and forks move with the parent ring',()=>{
  for(const [w,h] of [[.6,.4],[1.10,.66],[1.85,1.30],[2.80,1.80]]) {
    const home=new Vector3(w/2+.045,0,.055);
    for(const ceilY of [.78,.96,1,1.02,1.2,1.62]) for(const z1 of [.55,.82,1.2,2.2]) {
      const space={scanned:true,x0:-w/2-.12,x1:w/2+.15,z1,floorY:-1.4,ceilY};
      const paths=crownPaths(w,h,space);
      const arms=paths.filter(s=>s.kind==='arm');
      if(ceilY<.9 || z1<.8) assert.equal(arms.length,0);
      if((ceilY>1.1 || ceilY>=1 && h<1.4) && z1>1) assert.equal(arms.length,2);
      if(ceilY===.78 && h<1) assert.equal(paths.filter(s=>s.kind==='crest').length,2);
      for(const s of paths) {
        if(s.parent) {
          assert.ok(s.curve.getPointAt(0).distanceTo(s.parent.curve.getPointAt(s.fork))<1e-7);
          assert.equal(s.flex(0),s.parent.flex(s.fork));
          assert.ok(s.start(0)>=s.parent.start(s.fork)+.033);
        }
        for(let i=0;i<=160;i++) {
          const p=s.curve.getPointAt(i/160);
          if(s.kind==='wall') {assert.ok(p.z<.067);continue;}
          assert.ok(p.y<ceilY-.10 && p.z<z1-.065);
          assert.ok(p.x>space.x0+.07 && p.x<space.x1-.07);
          if(s.kind==='crest') assert.ok(p.z<.16);
          if(p.z>.3) assert.ok(p.y>space.floorY+2.22);
          assert.ok(p.distanceTo(home)>.20);
        }
      }
    }
  }
});

test('the fallback branches fit tight scans and clear the rack across all eye heights',()=>{
  for(const [w,h] of [[.6,.4],[.6,1.8],[.82,.639],[.82,.64],[1.1,.66],[1.85,1.30],[2.8,.4],[2.8,1.8]]) {
    const home=new Vector3(w/2+.045,0,.055);
    const space={scanned:true,x0:-w/2-.044,x1:w/2+.032,ceilY:h/2+.1};
    const xyz=[],ix=[];
    treeGarden(w,h,home,space,xyz,[],ix,[]);
    for(let i=0;i<xyz.length;i+=3) {
      assert.ok(xyz[i]>space.x0 && xyz[i]<space.x1);
      assert.ok(xyz[i+1]<space.ceilY-.02);
    }
    // Roots can project forward below the glass. Sweep each slot between
    // the two clamped eye heights, including the stagger on short walls.
    const glass=[];
    for(let n=3;n<=8;n++) {
      const low=computeRackLayout(n,w,h,-2).slots;
      const high=computeRackLayout(n,w,h,2).slots;
      high.forEach(({x,y,z,scale},i)=>{
        const r=.036*scale;
        glass.push(new Box3(new Vector3(x-r,low[i].y-.114*scale,z-r),
          new Vector3(x+r,y+.142*scale,z+r)));
      });
    }
    const tri=new Triangle(),bounds=new Box3();
    const points=[tri.a,tri.b,tri.c];
    for(let i=0;i<ix.length;i+=3) {
      for(let j=0;j<3;j++) points[j].fromArray(xyz,3*ix[i+j]);
      bounds.setFromPoints(points);
      for(const box of glass) if(box.intersectsBox(bounds)) {
        assert.ok(!box.intersectsTriangle(tri),'glass intersects branch at '+[w,h]);
      }
    }
  }
});
