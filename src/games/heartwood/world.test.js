import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { updateHomeView } from './room-garden.js';
import { computeRackLayout, rippleY } from './layout.js';
import { worldFit, soilPoint } from './world-fit.js';
import { placeTree, standInTrunk, ROOTS, TREE } from './tree/shape.js';
import { createPulse, BURSTS } from './tree/pulse.js';
import { curtainStrands, LOWEST } from './tree/curtain.js';

const openings=[[.6,.4],[.6,1.8],[.84,.53],[1.5,1.5],[1.10,.66],[1.85,1.30],[2.8,.4],[2.8,1.8]];

test('rack follows both dimensions, preserving glass, grab targets and Home clearance',()=>{
  const back=(w,h)=>computeRackLayout(8,w,h).slots[0];
  assert.notEqual(back(1.1,1).x,back(1.85,1).x);
  assert.notEqual(back(1.1,.66).y,back(1.1,1.30).y);
  for(const [w,h] of [...openings,[.819,.639],[.82,.639],[.819,.64],[.82,.64]]) {
    for(const eye of [-1,0,1]) for(let n=3;n<=8;n++) {
      const {slots,tiers}=computeRackLayout(n,w,h,eye);
      assert.equal(slots.length,n);
      for(const t of tiers) {
        assert.ok(t.xMin-t.pad>=-w/2 && t.xMax+t.pad<=w/2);
        assert.ok(t.y-.114*t.scale-.033>=-h/2);
      }
      for(const [i,{x,y,z,scale}] of slots.entries()) {
        assert.ok(y+.136*scale<=h/2);
        assert.ok(rippleY(slots[i])> -h/2);
        for(const other of slots.slice(i+1)) {
          assert.ok(Math.hypot(other.x-x,other.z-z)>=.128,'overlapping grab targets');
        }
        // Project the glass outward to the pull plane from a centred eye.
        assert.ok((x+.0345*scale)*(.88-.055)/(.88-z)<=w/2+.045-.062);
      }
    }
  }
});


const rooms=[undefined,{floorY:-1.4,ceilY:1.2},{floorY:-1.1,ceilY:1.1,gap:.8,x0:-1.1,x1:1.4},
  {floorY:-1.6,ceilY:1.6,gap:Infinity,x0:-4,x1:4},{floorY:-1.3,ceilY:.9,gap:2.5,x0:-2,x1:2}];

test('the tree stands on the floor, fits under the ceiling and inside the room behind and beside it',()=>{
  const {geometry}=standInTrunk();
  const pos=geometry.attributes.position, p=new Vector3(), q=new Vector3();
  for(const room of rooms) {
    const place=placeTree(room);
    const floor=room?.floorY ?? -1.4, ceil=room?.ceilY ?? floor+2.6;
    const behind=Number.isFinite(room?.gap) ? room.gap : 2;
    let low=Infinity, high=-Infinity, back=Infinity, side=0;
    for(let i=0;i<pos.count;i+=7) {
      place.toWall(p.fromBufferAttribute(pos,i),q);
      low=Math.min(low,q.y); high=Math.max(high,q.y); back=Math.min(back,q.z); side=Math.max(side,Math.abs(q.x));
    }
    assert.ok(Math.abs(low-floor)<.005,'roots on the floor');
    assert.ok(high<ceil+.02,'under the ceiling');
    // Only the limbs and roots behind the trunk give way; the trunk itself stays whole.
    const trunkBack=(.42+TREE.core+.115*(TREE.back-TREE.core))*place.scale;
    assert.ok(back>-Math.max(.45,behind-.12,trunkBack)-.01,'inside the room behind the glass');
    if(room?.x1) assert.ok(side<Math.max(1,Math.min(-room.x0,room.x1))+.05,'inside the room beside it');
    // The heart faces the player, behind the glass line.
    assert.ok(place.heart.z<0 && place.heart.z>-.2);
  }
});

test('the stand-in keeps the bake contract: flow from the heart, parts, anchors and a clear front',()=>{
  const {geometry,anchors}=standInTrunk();
  const col=geometry.attributes.color, pos=geometry.attributes.position;
  let lo=Infinity, hi=-Infinity;
  for(let i=0;i<col.count;i++) { lo=Math.min(lo,col.getX(i)); hi=Math.max(hi,col.getX(i)); }
  assert.ok(lo<.01 && Math.abs(hi-1)<1e-6,'flow runs 0..1');
  assert.equal(anchors.RootTip.length,ROOTS.length);
  assert.equal(anchors.LimbTip.length,5);
  assert.ok(Math.abs(anchors.Heart.y-TREE.heartY)<1e-9);
  // Nothing low and far out in front: the player stands there.
  const p=new Vector3();
  for(let i=0;i<pos.count;i++) {
    p.fromBufferAttribute(pos,i);
    const a=Math.atan2(p.z,p.x)*180/Math.PI, d=Math.hypot(p.x,p.z);
    if(p.y<.5 && a>60 && a<120) assert.ok(d<.75,'a root in front at '+p.toArray());
  }
  // The flow is smallest at the heart and grows out to the tips.
  const near=new Vector3(), far=anchors.RootTip[4];
  let heart=Infinity, tip=-Infinity;
  for(let i=0;i<pos.count;i++) {
    near.fromBufferAttribute(pos,i);
    if(near.distanceTo(anchors.HeartBack)<.15) heart=Math.min(heart,col.getX(i));
    if(near.distanceTo(far)<.08) tip=Math.max(tip,col.getX(i));
  }
  assert.ok(heart<.05 && tip>.6);
});

test('each potion is a burst in the oldest slot, and the breath takes on its colour',()=>{
  const bursts=Array.from({length:BURSTS},()=>({x:0,y:0,z:0,w:0}));
  const glow={r:0,g:0,b:0};
  const pulse=createPulse(bursts,glow);
  for(let i=0;i<BURSTS;i++) pulse.trigger({r:1,g:0,b:0},i);
  const slot=pulse.trigger({r:0,g:0,b:1},10,.5);
  assert.equal(slot,bursts[0]);
  assert.equal(slot.z,.5);
  assert.ok(pulse.surge(10.5)>0 && pulse.surge(30)===0);
  for(let i=0;i<300;i++) pulse.update(1/30);
  assert.ok(glow.b>glow.g,'the breath leans to the last colours');
});

test('the courier perches on the right limb, outside the trunk, and passes round it',()=>{
  for(const [w,h] of openings) for(const room of rooms) {
    const place=placeTree(room), fit=worldFit(w,h,place), {perch}=fit.destination;
    assert.ok(perch.x>.4*place.scale,'perch out on the limb');
    assert.ok(fit.passX>=.334*w && fit.passX>.5*place.scale);
    assert.ok(perch.y>place.heart.y,'perch above the heart');
  }
});

test('hanging vines stay above waist height, out of the view to the tree and inside the room',()=>{
  for(const room of rooms) for(const eye of [new Vector3(0,.2,1.2),new Vector3(.4,-.2,.9),undefined]) {
    const place=placeTree(room), floor=room?.floorY ?? -1.4;
    const stand=new Vector3(eye?.x ?? 0,0,Math.max(.9,Math.min(1.6,eye?.z ?? 1.2)));
    const toTree=Math.atan2(place.base.x-stand.x,place.base.z-stand.z);
    for(const {top,reach,order} of curtainStrands(room,eye,place)) {
      assert.ok(top.y-reach>=floor+LOWEST-1e-9,'too low');
      assert.ok(order>=0 && order<=1.2);
      if(room?.x1) assert.ok(top.x<=room.x1 && top.x>=room.x0,'outside the room');
      const a=Math.atan2(top.x-stand.x,top.z-stand.z)-toTree;
      const off=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
      // Pulled in to a real wall a strand may slide round, but never into the view to the tree.
      assert.ok(off>Math.PI*30/180,'a strand hangs between the player and the tree');
    }
  }
});

test('Home clearance follows a pull but does not follow a reach for glass',()=>{
  const socket=new Vector3(.345,0,.055), grip=socket.clone(), pull=socket.clone();
  const world={player:{gripSpaces:{right:{getWorldPosition:v=>v.copy(grip)}}},
    input:{xr:{getPrimaryInputSource:side=>side==='right'}}};
  const magic={home:{value:socket},homePull:{value:pull},homeReach:{value:0},
    left:{value:new Vector3(0,0,10)},right:{value:new Vector3(0,0,10)}};
  const frame=()=>updateHomeView(magic,world,new Matrix4(),new Vector3(),.016);
  grip.set(.142,0,.13);
  frame();
  assert.ok(pull.equals(socket));
  for(let i=0;i<=6;i++) {
    grip.copy(socket).z+=i*.04;
    frame();
    assert.ok(pull.distanceTo(grip)<1e-6);
  }
  delete world.player;
  frame();
  assert.ok(pull.equals(socket));
});
