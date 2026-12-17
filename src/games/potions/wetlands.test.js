import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { wetlandFit, passage } from './wetlands/passage.js';
import { BRIDGE, course, ARCH_RADIUS, archHeight } from './wetlands/course.js';
import { banks } from './wetlands/banks.js';
import { LANTERN } from './wetlands/pigment.js';
import { soilPoint } from './wetlands/meadow.js';
import { updateHomeView } from './room-garden.js';
import { computeRackLayout, rippleY } from './layout.js';

const openings=[[.6,.4],[.6,1.8],[.84,.53],[1.2,1.2],[1.5,1.5],[1.8,1.8],[1.10,.66],[1.85,1.30],[2.8,.4],[2.8,1.8]];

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

test('the valley shoot joins the room stem and meets its reflection on both banks',()=>{
  for(const [w,h] of openings) {
    const {scale,level}=wetlandFit(w,h),group=new Group();
    const params={level:{value:level},metric:{value:scale},size:{value:{x:w/scale.x,y:h/scale.y}}};
    banks(group,params);
    const land=group.getObjectByName('Glassvine meadow and stone crossing');
    const water=group.getObjectByName('Glassvine river');
    const {position,wash}=land.geometry.attributes;
    const crossing=water.material.uniforms.crossing.value;
    assert.ok(crossing.w>crossing.y && crossing.y>0);
    // Find the centre of the ribbon at each timed junction. Petals
    // and the two continuous runners share a single indexed draw.
    function joint(delay) {
      const p=new Vector3();
      let n=0;
      for(let i=0;i<wash.count;i++) {
        if(wash.getZ(i)!==LANTERN || Math.abs(wash.getX(i)-delay)>1e-5 ||
          Math.abs(wash.getY(i)-.9)>1e-5) continue;
        p.add(new Vector3().fromBufferAttribute(position,i));
        n++;
      }
      assert.equal(n,2);
      return p.multiplyScalar(.5);
    }
    assert.ok(joint(0).multiply(scale).distanceTo(soilPoint(w,h))<1e-5);
    assert.ok(joint(.2).distanceTo(new Vector3(crossing.x,level,-crossing.y))<1e-5);
    const far=joint(.42);
    assert.ok(Math.hypot(far.x-crossing.z,far.z+crossing.w)<1e-5);
    assert.ok(Math.abs(far.y-level)*scale.y<.04);
    for(const mesh of group.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
});

test('bank buffers stay finite, the inlet clears the window and the channel clears the courier',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  for(const [w,h] of [[.6,.4],[1.1,.66],[1.5,1.5],[1.85,1.3]]) {
    const fit=wetlandFit(w,h),group=new Group();
    banks(group,{level:{value:fit.level},metric:{value:fit.scale},size:{value:{x:w/fit.scale.x,y:h/fit.scale.y}}},w===1.5?.196:0);
    for(const {geometry} of group.children) {
      const count=geometry.attributes.position.count;
      assert.ok(geometry.index.array.every(i=>i<count));
      for(const attribute of Object.values(geometry.attributes)) {
        assert.equal(attribute.count,count);
        assert.ok(attribute.array.every(Number.isFinite));
      }
    }
    // The nearest end of the water mesh must stay left of the opening.
    // Its most exposed view is the right eye leaning in from the right.
    const water=group.getObjectByName('Glassvine river').geometry;
    water.computeBoundingBox();
    const edge=water.boundingBox.max.z;
    const p=water.attributes.position,eyeX=.34+.032,eyeZ=.8;
    for(let i=0;i<p.count;i++) {
      if(p.getZ(i)!==edge) continue;
      const x=eyeX+(p.getX(i)*fit.scale.x-eyeX)*eyeZ/(eyeZ-edge*fit.scale.z);
      assert.ok(x< -w/2,'river inlet cuts across the opening');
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

function voyage(w=1.85,h=1.3) {
  const {level,scale}=wetlandFit(w,h);
  const params={level:{value:level},metric:{value:scale},clock:{value:0},hull:{value:new Matrix4()},bottle:{value:new Matrix4()},
    pace:{value:0},ferry:{value:new Vector3()},drink:{value:new Color()},dyeLight:{value:new Color()}};
  const root=new Group(),boat=passage(root,params,()=>{});
  boat.update(0);
  return {params,boat,shape:root.children[0].geometry};
}

test('the skiff accepts two successive deliveries at the same fitted loop and returns empty',()=>{
  for(const [w,h] of openings) {
    const {destination,scale}=wetlandFit(w,h);
    const {params,boat}=voyage(w,h);
    const step=t=>boat.update(params.clock.value=t);
    for(const [i,hex] of [0x00e5ff,0xffb300].entries()) {
      const start=i*23;
      step(start);
      assert.equal(params.drink.value.getHex(),0);
      boat.deliver(hex,i);
      step(start+.72);
      const berth=params.ferry.value.clone();
      assert.ok(berth.clone().multiply(scale).distanceTo(destination.perch)<1e-6);
      step(start+9);
      assert.ok(params.ferry.value.z<berth.z-3);
      step(start+17.1);
      assert.equal(params.drink.value.getHex(),0);
      step(start+20.2);
      assert.ok(Math.abs(params.ferry.value.z-berth.z)<1e-6);
    }
  }
});

test('the turning skiff, lantern and vial clear both banks and the arch across the voyage',()=>{
  // Physical speed along the river depends on the wall's width and depth.
  for(const [w,h] of [[.6,.4],[1.5,1.5],[2.8,1.8]]) {
    const {params,boat,shape}=voyage(w,h);
    const p=new Vector3(),pos=shape.attributes.position,arch=course(BRIDGE).x;
    let crossed=false;
    boat.deliver(0x00e5ff,1);
    for(let frame=0;frame<=404;frame++) {
      boat.update(frame*.05);
      for(let i=0;i<pos.count;i++) {
        p.fromBufferAttribute(pos,i);
        if(p.y>1) {
          p.y-=2;
          p.applyMatrix4(params.bottle.value);
        } else p.applyMatrix4(params.hull.value);
        const {x,width}=course(-p.z);
        assert.ok(Math.abs(p.x-x)<.9*width);
        if(Math.abs(-p.z-BRIDGE)<.24) {
          crossed=true;
          const t=Math.abs(p.x-arch)/ARCH_RADIUS;
          assert.ok(t<.93 && p.y-params.level.value<archHeight(t)-.025);
        }
      }
    }
    assert.ok(crossed);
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
