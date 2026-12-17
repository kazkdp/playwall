import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { POTION_COLORS } from './levels.js';
import { STEM_REACH } from './room-garden.js';
import { gardenPaths, growGarden, homeLane } from './vines.js';

const openings=[[.6,.4],[1.1,.66],[1.85,1.3]];

function fixture(w,h,space,fullyGrown=true) {
  const home=homeLane(w,space),room=new Group(),paths=gardenPaths(w,h,space);
  const magic={wallSize:{value:{x:w,y:h}},home:{value:home},
    fruiting:{value:new Float32Array(8).fill(fullyGrown?8:0)},
    growth:{value:1},season:{value:1},unfurled:{value:new Float32Array(8).fill(fullyGrown?1.155:0)}};
  const garden=growGarden(room,paths,magic,space);
  const {geometry}=room.getObjectByName('Bellflower vines');
  return {paths,geometry,garden,magic,room};
}

test('scanned room contains open stems, blade tips, curls, bells and loaded harvests',()=>{
  for(const [w,h] of openings) for(const [west,east,z1] of [[.30,.30,1.6],[.06,.21,.83],[.04,.032,.31]]) {
    const space={scanned:true,x0:-w/2-west,x1:w/2+east,z1,floorY:-1.4,ceilY:Math.max(.85,h/2+.16)};
    const {paths,geometry}=fixture(w,h,space);
    const {position,motion}=geometry.attributes;
    const p=new Vector3();
    function check(p,margin) {
      const room=Math.min(p.x-space.x0,space.x1-p.x,space.ceilY-p.y,space.z1-p.z);
      assert.ok(room>=margin,`${w},${z1} at ${p.toArray()} leaves ${room} vs ${margin}`);
    }
    for(let i=0;i<geometry.drawRange.count;i++) {
      const id=geometry.index.getX(i);
      check(p.fromBufferAttribute(position,id),.055*motion.getZ(id));
    }
    for(const {shoots,crown,drape,tassel} of paths) {
      assert.ok(shoots.some(s=>s.slot>=0));
      for(const path of [crown,drape,tassel,...shoots.map(s=>s.path)]) {
        for(let i=0;i<=200;i++) check(path.getPointAt(i/200,p),.063);
      }
      for(const s of shoots) if(s.slot>=0) {
        s.path.getPointAt(1,p);
        assert.ok(p.z+.128+.095<space.z1);
        assert.ok(p.x-.11>space.x0 && p.x+.11<space.x1);
        if(p.z>.3 && Math.abs(p.x)<.4) assert.ok(p.y-.026-.14-.04>space.floorY+2.13);
      }
    }
  }
});

test('ceiling fans keep their full motion envelope above players, glass and presented fruit',()=>{
  for(const [w,h,ceilY,z1] of [[.6,.4,.89,1.6],[1.1,.66,.96,2],[1.85,1.3,1.16,2.4],[2.8,1.8,1.55,3]]) {
    const space={scanned:true,x0:-w/2-.75,x1:w/2+.44,z1,floorY:-1.4,ceilY};
    const {paths,room,garden}=fixture(w,h,space);
    const tips=paths.flatMap(s=>s.shoots.filter(v=>v.route).map(v=>v.path.getPointAt(1)));
    for(const potion of POTION_COLORS) garden.foliage.feed(0,potion.hex,1);
    const canopies=room.children.filter(o=>o.geometry?.isInstancedBufferGeometry);
    let checked=0;
    for(const {geometry:{attributes,instanceCount}} of canopies) {
      const {joint,axis,across,bud,traits}=attributes;
      const p=new Vector3(),a=new Vector3(),b=new Vector3(),n=new Vector3(),q=new Vector3();
      for(let i=0;i<instanceCount;i++) {
        if(traits.getW(i)<0) continue; // hanging clearances are checked in world.test
        checked++;
        const margin=.055*bud.getY(i);
        p.fromBufferAttribute(joint,i);
        a.fromBufferAttribute(axis,i);
        b.fromBufferAttribute(across,i);
        n.crossVectors(a,b).normalize().multiplyScalar(a.length());
        // Enclose the closed spear, open lobes and curl in the same prism.
        for(const t of [0,1]) for(const s of [-.37,.37]) for(const c of [-.15,.15]) {
          q.copy(p).addScaledVector(a,t).addScaledVector(b,s).addScaledVector(n,c);
          assert.ok(Math.min(q.x-space.x0,space.x1-q.x,ceilY-q.y,z1-q.z,q.z,q.y-h/2)>=margin);
          if(q.z+margin>.23) assert.ok(q.y-margin>space.floorY+2.13);
          for(const tip of tips) {
            const z=Math.max(0,tip.z-q.z,q.z-tip.z-STEM_REACH);
            assert.ok(Math.hypot(q.x-tip.x,q.y-tip.y+.121,z)>.05+margin);
          }
        }
      }
    }
    assert.ok(checked>0,'missing overhead leaves');
  }
});

test('late doses can open dormant buds once, including after a trunk refit',()=>{
  const {room,garden}=fixture(1.85,1.3,null);
  const {foliage}=garden;
  const batches=room.children.filter(o=>o.geometry?.isInstancedBufferGeometry);
  const counts=()=>batches.map(o=>o.geometry.instanceCount);
  const total=()=>counts().reduce((sum,n)=>sum+n,0);
  for(const [i,potion] of POTION_COLORS.entries()) {
    const before=total();
    foliage.feed(i%2,potion.hex,1+i);
    assert.ok(total()>before);
    const opened=counts();
    foliage.feed(1-i%2,potion.hex,1.4+i);
    garden.reveal();
    assert.deepEqual(counts(),opened);
    foliage.refit([]);
    garden.reveal();
    assert.deepEqual(counts(),opened);
  }
});

test('the first feed reveals only its own rings and repeated updates keep the same draw range',()=>{
  const {garden,geometry,magic,paths}=fixture(1.85,1.3,null,false);
  const {routeUV}=geometry.attributes,buffer=geometry.index.array;
  const active=()=>buffer.subarray(0,geometry.drawRange.count);
  assert.ok(active().every(i=>routeUV.getX(i)===-1));
  const slot=4;
  const {route}=paths[0].shoots.find(s=>s.slot===slot);
  magic.unfurled.value[slot]=route.riseEnd-.01;
  garden.reveal();
  assert.ok(active().every(i=>routeUV.getX(i)===-1),'only shared wood before the fork');
  magic.unfurled.value[slot]=route.riseEnd+.035;
  garden.reveal();
  const before=active().slice();
  assert.ok(before.some(i=>routeUV.getX(i)===slot));
  assert.ok(before.every(i=>routeUV.getX(i)<0 || routeUV.getX(i)===slot && routeUV.getY(i)<.4));
  garden.reveal();
  assert.deepEqual(active(),before);
  magic.unfurled.value.fill(1.155);
  magic.fruiting.value.fill(8);
  garden.reveal();
  garden.reveal();
  assert.equal(geometry.drawRange.count,buffer.length);
  assert.deepEqual(active().subarray(0,before.length),before);
});

test('later doses reveal only their own slot and reusing the slot never duplicates indices',()=>{
  const {garden,geometry,magic}=fixture(1.85,1.3,null,false);
  const {routeUV,motion}=geometry.attributes;
  magic.unfurled.value.fill(1.155);
  garden.reveal();
  const first=geometry.drawRange.count;
  const active=()=>geometry.index.array.subarray(first,geometry.drawRange.count);
  magic.fruiting.value[3]=2;
  garden.reveal();
  const second=active().slice();
  assert.ok(second.length>0);
  assert.ok(second.every(i=>routeUV.getX(i)===3 && motion.getX(i)<10));
  magic.fruiting.value[3]=8;
  garden.reveal();
  const picked=active().slice();
  assert.ok(picked.length>second.length);
  assert.ok(picked.every(i=>routeUV.getX(i)===3));
  for(const units of [0,3,2,8]) {
    magic.fruiting.value[3]=units;
    garden.reveal();
    assert.deepEqual(active(),picked);
  }
  magic.fruiting.value.fill(8);
  garden.reveal();
  assert.equal(geometry.drawRange.count,geometry.index.count);
});

test('mature foliage clears the full presentation of each loaded vial',()=>{
  // In the asymmetric scan the first bend can cross a second vial
  // even when the controls on either side both clear it.
  const layouts=openings.flatMap(([w,h])=>[null,.69,1.6].map(depth=>[w,h,depth]));
  layouts.push([1.1,.66,.83],[2.8,.4,.83],[1.34,.92,.83],[.6,1.8,.83],[.6,1.8,.31]);
  layouts.push([1.2,1.2,1.6],[1.5,1.5,2.4],[1.8,1.8,1.6]);
  for(const [w,h,depth] of layouts) {
    const space=w===h ? {scanned:true,x0:-w/2-.7,x1:w/2+.6,z1:depth,floorY:-h/2,ceilY:2.48-h/2}
      : depth===.31 ? {scanned:true,x0:-.34,x1:.332,z1:depth,floorY:-1.4,ceilY:1.004}
      : h===1.8 ? {scanned:true,x0:-.40,x1:.46,z1:depth,floorY:-1.8,ceilY:1.10}
      : depth===.83 ? {scanned:true,x0:-w/2-.06,x1:w/2+.21,z1:depth,
      floorY:-1.4,ceilY:.85} : depth && {scanned:true,x0:-w/2-.25,x1:w/2+.30,z1:depth,
      floorY:-1.8,ceilY:depth<1 ? h/2+.104 : 1.2};
    const {geometry,paths}=fixture(w,h,space);
    const {position,routeUV}=geometry.attributes;
    const p=new Vector3();
    const tips=paths.flatMap(s=>s.shoots.filter(s=>s.route));
    if(!space) assert.equal(tips.length,8);
    assert.ok(position.count<65536);
    for(const {crown,shoots} of paths) for(const s of shoots) {
      assert.ok(crown.getPointAt(s.fork).distanceTo(s.path.getPointAt(0))<1e-6);
    }
    for(const {path,slot} of tips) {
      const centre=path.getPointAt(1);
      centre.y-=.095+.026;
      for(let i=0;i<position.count;i++) {
        p.fromBufferAttribute(position,i).sub(centre);
        p.y-=.026*routeUV.getW(i);
        p.z-=Math.min(STEM_REACH,Math.max(0,p.z));
        assert.ok(p.lengthSq()>=.05**2,`vial ${slot} at ${w} × ${h}, scan depth ${depth}`);
      }
    }
  }
});
