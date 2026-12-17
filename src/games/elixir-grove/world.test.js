import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { updateHomeView } from './room-garden.js';
import { computeRackLayout, rippleY } from './layout.js';
import { worldFit, soilPoint } from './world-fit.js';
import { lanternLog, orbPath } from './crown-world/lights.js';
import { limbCurves } from './crown-world/limbs.js';
import { forestLayout } from './crown-world/forest.js';
import { LANTERN_TREES } from './crown-world/shared.js';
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


test('each orb wakes the next lantern tree, and undo puts that tree back',()=>{
  const log=lanternLog(3);
  const a=log.deliver(0xff0000,1);
  assert.equal(a.tree,0);
  log.land(a);
  assert.deepEqual(log.lit[0],{hex:0xff0000,k:1});
  const b=log.deliver(0x00ff00,2);
  assert.equal(b.tree,1);
  // Undo before it lands: no tree changes and the same tree is next again.
  log.recall(2);
  assert.equal(log.lit[1].k,0);
  assert.equal(log.deliver(0x0000ff,3).tree,1);
  // Undo after it lands restores the old colour.
  log.land(log.trips.get(3));
  log.recall(3);
  assert.equal(log.lit[1].k,0);
  for(let i=0;i<5;i++) log.land(log.deliver(0x123456,10+i));
  assert.ok(log.lit.every(t=>t.k===1),'wraps round all trees');
  assert.equal(log.recall(999),null);
});

test('the orb arc starts at the perch, ends at the lantern and clears the treetops',()=>{
  const from=new Vector3(.8,-.45,-1.8), to=new Vector3(5,2,-30);
  assert.ok(orbPath(from,to,0).distanceTo(from)<1e-9);
  assert.ok(orbPath(from,to,1).distanceTo(to)<1e-9);
  assert.ok(orbPath(from,to,.5).y>to.y);
});

test('vines root on the great limb and the courier perches on its branch',()=>{
  for(const [w,h] of openings) {
    const soil=soilPoint(w,h), fit=worldFit(w,h), {perch}=fit.destination;
    const [main,branch]=limbCurves(w,h,soil,fit);
    const limb=new CatmullRomCurve3(main[0]);
    let best=Infinity,top=null;
    for(let i=0;i<=400;i++) {
      const p=limb.getPointAt(i/400);
      const d=Math.hypot(p.x-soil.x,p.z-soil.z);
      if(d<best) { best=d; top=p.y+main[1]; }
    }
    assert.ok(Math.abs(top-soil.y)<.03,'limb top meets the soil at '+[w,h]);
    // Everything of our tree stays behind the glass.
    for(const [pts] of limbCurves(w,h,soil,fit)) {
      const c=new CatmullRomCurve3(pts);
      for(let i=0;i<=100;i++) assert.ok(c.getPointAt(i/100).z<-.05,'limb crosses the wall at '+[w,h]);
    }
    const twig=new CatmullRomCurve3(branch[0]);
    let near=Infinity;
    for(let i=0;i<=200;i++) near=Math.min(near,twig.getPointAt(i/200).distanceTo(perch));
    assert.ok(near<.08,'perch is on the branch at '+[w,h]);
  }
});

test('the forest has every lantern tree behind the wall, above the sea',()=>{
  for(const [w,h] of openings) {
    const fit=worldFit(w,h);
    const crowns=forestLayout(w,h,.05,fit);
    const lanterns=crowns.filter(c=>c.lantern>=0);
    assert.equal(lanterns.length,LANTERN_TREES);
    assert.ok(crowns.every(c=>c.centre.z+c.r<0),'a crown pokes through the wall');
    // Nearest lantern first, so the first orb is easy to follow.
    const d=lanterns.sort((a,b)=>a.lantern-b.lantern).map(c=>-c.centre.z);
    assert.ok(d.every((v,i)=>!i || v>d[i-1]));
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
