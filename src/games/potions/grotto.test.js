import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { caveLayout, grottoStone } from './grotto-shape.js';
import { updateHomeView } from './room-garden.js';
import { growOak } from './grotto-oak.js';
import { treeGarden } from './tree-garden.js';
import { boughY } from './tree-shape.js';
import { computeRackLayout, ledgeBelow } from './layout.js';

const openings=[[.6,.4],[.6,1.8],[.84,.53],[1.10,.66],[1.85,1.30],[2.8,.4],[2.8,1.8]];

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
        const shelf=ledgeBelow(tiers,x,y,z);
        assert.ok(shelf!==null && Math.abs(y-.114*scale-shelf-.004)<1e-6);
        for(const other of slots.slice(i+1)) {
          assert.ok(Math.hypot(other.x-x,other.z-z)>=.128,'overlapping grab targets');
        }
        // Project the glass outward to the pull plane from a centred eye.
        assert.ok((x+.0345*scale)*(.88-.055)/(.88-z)<=w/2+.045-.062);
      }
    }
  }
});

test('the front lip stays inside the locked opening above a distant room floor',()=>{
  for(const [w,h] of openings) {
    const space={floorY:-2.35,ceilY:1.4};
    const fit=caveLayout(w,h,space);
    assert.equal(fit.floor,-h*.5);
    const geo=grottoStone(w,h,space,new Vector3(w*.5+.045,0,.055),fit);
    const p=geo.attributes.position;
    let near=false;
    for(let i=0;i<p.count;i++) {
      if(p.getZ(i)<0) continue;
      near=true;
      assert.ok(Math.abs(p.getX(i))<=w/2+1e-6 && Math.abs(p.getY(i))<=h/2+1e-6);
    }
    assert.ok(near);
    geo.dispose();
  }
});

test('both eyes see a closed cave across the opening on a sideways lean',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  const ray=new Raycaster(), target=new Vector3();
  for(const [w,h] of openings) {
    const home=new Vector3(w*.5+.045,0,.055);
    const geometry=grottoStone(w,h,null,home,caveLayout(w,h));
    const stone=new Mesh(geometry,material);
    for(const lean of [-.43,.43]) for(const eye of [-.032,.032]) {
      const origin=new Vector3(lean+eye,.06,.87);
      for(const x of [-.36,-.24,0,.24,.36]) for(const y of [-.18,.16]) {
        ray.set(origin,target.set(w*x,h*y,0).sub(origin).normalize());
        assert.ok(ray.intersectObject(stone).length,'exposed passthrough inside cave');
      }
    }
    geometry.dispose();
  }
  material.dispose();
});

test('roots stop at the window sill and clear the fitted back glass',()=>{
  for(const [w,h] of [...openings,[2.2,1.5]]) {
    const xyz=[],floorY=-1.4;
    growOak(w,h,{floorY},xyz,[],[],[]);
    const slots=computeRackLayout(8,w,h,-2).slots.filter(slot=>!slot.tier);
    for(let i=0;i<xyz.length;i+=3) {
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      assert.ok(y>=-h/2);
      for(const slot of slots) {
        assert.ok(z<slot.z-.0345 || Math.abs(slot.x-x)>.035 || y<slot.y-.114 || y>slot.y+.142,
          'back glass intersects root at '+[w,h,x,y,z]);
      }
    }
  }
});

test('the progress gems have space to swing in front of both oak forks',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  const ray=new Raycaster(),dir=new Vector3(0,0,-1);
  for(const [w,h] of [...openings,[1.45,1.23]]) {
    const xyz=[],uv=[],index=[],tint=[];
    growOak(w,h,null,xyz,uv,index,tint);
    treeGarden(w,h,new Vector3(w/2+.045,0,.055),null,xyz,uv,index,tint,true);
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geo.setIndex(index);
    const oak=new Mesh(geo,material);
    const pitch=Math.min(.035,w*.028),r=Math.min(.011,pitch*.34);
    for(let i=0;i<6;i++) {
      const x=(i-2.5)*pitch;
      const y=boughY(x,w,h)-(4+Math.min(i,5-i))*.006-.005-1.44*r;
      for(const shift of [-.009,0,.009]) {
        ray.set(new Vector3(x+shift,y,1),dir);
        const hit=ray.intersectObject(oak)[0];
        assert.ok(!hit || hit.point.z<.065-r,'gem '+i+' intersects wood at '+[w,h]);
      }
    }
    geo.dispose();
  }
  material.dispose();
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
