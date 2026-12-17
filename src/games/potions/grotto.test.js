import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, BufferGeometry, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { wetlandFit, passage, WATER } from './wetlands/passage.js';
import { banks } from './wetlands/banks.js';
import { updateHomeView } from './room-garden.js';
import { growOak } from './grotto-oak.js';
import { treeGarden } from './tree-garden.js';
import { boughY } from './wall-fit.js';
import { computeRackLayout, rippleY } from './layout.js';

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

test('bank buffers stay finite and the open channel clears the courier handoff',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  for(const [w,h] of [[.6,.4],[1.1,.66],[1.85,1.3]]) {
    const fit=wetlandFit(w,h),group=new Group();
    banks(group,{level:{value:WATER}},[]);
    for(const mesh of group.children) {
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    }
    const dock=new Mesh(group.children[0].geometry,material);
    dock.scale.copy(fit.scale);
    dock.updateMatrixWorld();
    const {perch}=fit.destination;
    assert.ok(fit.roost.z<perch.z && fit.roost.y>perch.y);
    for(const x of [-.08,0,.08]) {
      const eye=new Vector3(x,.12,1.1),toward=perch.clone().sub(eye);
      const ray=new Raycaster(eye,toward.clone().normalize(),0,toward.length());
      assert.equal(ray.intersectObject(dock).length,0);
    }
    for(const mesh of group.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  material.dispose();
});

function voyage() {
  const params={clock:{value:0},hull:{value:new Matrix4()},bottle:{value:new Matrix4()},
    pace:{value:0},ferry:{value:new Vector3()},drink:{value:new Color()},dyeLight:{value:new Color()}};
  const boat=passage(new Group(),params,()=>{});
  boat.update(0);
  return {params,boat};
}

test('the skiff accepts two successive deliveries at the same fitted loop and returns empty',()=>{
  const {params,boat}=voyage();
  const step=t=>boat.update(params.clock.value=t);
  for(const [i,hex] of [0x00e5ff,0xffb300].entries()) {
    const start=i*23;
    step(start);
    assert.equal(params.drink.value.getHex(),0);
    boat.deliver(hex,i);
    step(start+.72);
    for(const [w,h] of openings) {
      const {destination,scale}=wetlandFit(w,h);
      assert.ok(params.ferry.value.clone().multiply(scale).distanceTo(destination.perch)<1e-6);
    }
    const berth=params.ferry.value.clone();
    step(start+9);
    assert.ok(params.ferry.value.z<berth.z-3);
    step(start+17.1);
    assert.equal(params.drink.value.getHex(),0);
    step(start+20.2);
    assert.ok(Math.abs(params.ferry.value.z-berth.z)<1e-6);
  }
});

test('undo only recalls the current voyage',()=>{
  const {params,boat}=voyage();
  boat.deliver(0x00e5ff,2);
  boat.recall(1);
  boat.update(1);
  assert.ok(params.drink.value.g>0);
  boat.recall(2);
  boat.update(1.1);
  assert.equal(params.drink.value.getHex(),0);
  assert.equal(params.pace.value,0);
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
    treeGarden(w,h,new Vector3(w/2+.045,0,.055),null,xyz,uv,index,tint);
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
