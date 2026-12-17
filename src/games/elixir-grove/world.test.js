import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { updateHomeView } from './room-garden.js';
import { computeRackLayout, rippleY } from './layout.js';
import { worldFit, soilPoint } from './world-fit.js';
import { lightLog, floatPath, villageSpots, VILLAGE } from './hollow/lights.js';
import { rootCurves } from './hollow/roots.js';
import { ridge } from './hollow/shared.js';
import { CatmullRomCurve3 } from 'three';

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


test('each orb takes the next far-off light, and undo gives it back',()=>{
  const log=lightLog(3);
  assert.equal(log.deliver(0xff0000,1).slot,0);
  assert.equal(log.deliver(0x00ff00,2).slot,1);
  assert.equal(log.recall(1).hex,0xff0000);
  // The freed spot is reused first.
  assert.equal(log.deliver(0x0000ff,3).slot,0);
  assert.equal(log.deliver(0x123456,4).slot,2);
  // Past the last spot the oldest light passes its place on: it never ends.
  const next=log.deliver(0x654321,5);
  assert.equal(log.used.size,3);
  assert.ok(!log.used.has(2) && next.slot===1);
  assert.equal(log.recall(999),null);
});

test('the far lights sit on the hillside, far behind the wall, and the float starts at the perch',()=>{
  const eye=new Vector3(0,.05,1.2);
  const spots=villageSpots(eye,130);
  for(const s of spots) {
    const d=s.clone().sub(eye);
    assert.ok(d.length()>80 && d.length()<160,'inside the far plane');
    const az=Math.atan2(d.x,-d.z), el=Math.asin(d.y/d.length());
    assert.ok(el<ridge(az),'below the ridge');
    assert.ok(Math.abs(az-VILLAGE.az)<=VILLAGE.width+1e-9);
  }
  const from=new Vector3(.8,-.45,-1.8);
  assert.ok(floatPath(from,spots[0],0).distanceTo(from)<1e-9);
  assert.ok(floatPath(from,spots[0],1).distanceTo(spots[0])<1e-9);
});

test('the roots meet at the soil joint and the courier perches on a root twig',()=>{
  for(const [w,h] of openings) {
    const soil=soilPoint(w,h), fit=worldFit(w,h), {perch}=fit.destination;
    const roots=rootCurves(w,h,soil,fit);
    for(const [pts,r0,,off] of roots.slice(0,2)) {
      assert.equal(off,0);
      assert.ok(Math.abs(pts[0].y+r0-soil.y)<.01 && Math.abs(pts[0].x-soil.x)<1e-9,'root top meets the soil at '+[w,h]);
    }
    for(const [pts] of roots) {
      const c=new CatmullRomCurve3(pts);
      for(let i=0;i<=100;i++) assert.ok(c.getPointAt(i/100).z<-.05,'a root crosses the wall at '+[w,h]);
    }
    const twig=new CatmullRomCurve3(roots[3][0]);
    let near=Infinity;
    for(let i=0;i<=200;i++) near=Math.min(near,twig.getPointAt(i/200).distanceTo(perch));
    assert.ok(near<.08,'perch is on the twig at '+[w,h]);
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
