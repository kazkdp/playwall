import {headlight} from './headlight.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {InstancedMesh,MeshStandardMaterial,Matrix4,Vector3} from 'three';
import {joinery} from './joinery.js';
import {mechanism,trestle} from './construction.js';
import {builds,buildRoute} from './builds.js';

function batch(geo,color,n){
  return new InstancedMesh(geo,new MeshStandardMaterial({color}),n);
}
test('machined profiles fit the wheel contact plane and longest layout',()=>{
  const parts=joinery(batch);
  for(const o of Object.values(parts)){
    const g=o.geometry;
    g.computeBoundingBox();
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
  const {sleepers,rails}=parts;
  assert.ok(Math.abs(rails.geometry.boundingBox.max.y-.0045)<1e-7);
  assert.ok(Math.abs(sleepers.geometry.boundingBox.max.x-.064)<1e-7);
  const context={space:{scanned:true,x0:-4,x1:4,z1:4},eye:{z:3.5},scale:1,y:0,glass:0,boxes:[]};
  const n=Math.max(...builds.map((_,i)=>Math.ceil(buildRoute(i,context).path.room/.033)+2));
  assert.ok(sleepers.instanceMatrix.count>=n);
  for(const o of [rails,parts.screws,parts.plates])assert.ok(o.instanceMatrix.count>=2*n);
});

test('hinges swing, studs seat, and the final pose is independent of playback rate',()=>{
  const meshes=[];
  const bridge=trestle((...args)=>{const o=batch(...args);meshes.push(o);return o});
  const [beams,studs]=meshes;
  const {path}=buildRoute(5,{space:{scanned:true,x0:-2,x1:2,z1:3},scale:1,y:0,glass:0,boxes:[]});
  bridge.reset(path);
  bridge.draw(0);
  assert.equal(beams.count,0);
  bridge.claim(bridge.points.map(()=>true),1);
  bridge.draw(1.24);
  const partial=beams.count;
  assert.ok(partial>0);
  assert.equal(studs.count,0);
  const axis=i=>new Vector3().setFromMatrixColumn(new Matrix4().fromArray(beams.instanceMatrix.array,16*i),1).normalize();
  // Five end-shoe members and two longitudinal edges precede the cable.
  const cable=axis(7);
  bridge.draw(1.42);
  assert.ok(studs.count>0&&!bridge.settled(1.42));
  bridge.draw(4);
  assert.ok(bridge.settled(4)&&beams.count>partial);
  assert.ok(cable.angleTo(axis(7))>.05);
  const final=meshes.map(o=>o.instanceMatrix.array.slice(0,o.count*16));
  for(const o of meshes)assert.ok(o.count<=o.instanceMatrix.count);
  bridge.reset(path);
  bridge.claim(bridge.points.map(()=>true),1);
  bridge.draw(4);
  meshes.forEach((o,i)=>assert.deepEqual(o.instanceMatrix.array.slice(0,o.count*16),final[i]));
});

test('coalesces simultaneous impacts, keeps metal after wood and drops stale cues',()=>{
  const events=[];
  const fx=mechanism({tone:o=>events.push(o),noise:o=>events.push(o)});
  for(let i=0;i<300;i++){
    fx.cue(.17,'wood',i);fx.cue(.37,'steel',i);
  }
  fx.update(.16);assert.equal(events.length,0);
  fx.update(.18);assert.equal(events.length,2);
  fx.update(.38);assert.equal(events.length,5);
  fx.cue(.4,'beam',0);fx.update(.9);
  fx.cue(1,'cable',0);fx.reset();fx.update(1);
  assert.equal(events.length,5);
});


test('headlamp aims along a bend, gets brighter at dusk and fades before the wall',()=>{
  const {path}=buildRoute(2,{scale:.8,y:0,glass:0,boxes:[]});
  const origin=path.at(.94);origin.y+=.144;
  const o={material:new MeshStandardMaterial()};
  const aim=headlight([o],origin);
  const shader={uniforms:{},fragmentShader:'#include <opaque_fragment>'};
  o.material.onBeforeCompile(shader);
  const {lampDirection,lampPower}=shader.uniforms;
  aim(path,.8,0);
  assert.ok(lampDirection.value.y<0);
  assert.ok(lampDirection.value.dot(path.at(1.137).sub(origin).normalize())>.999);
  const day=lampPower.value;
  aim(path,.8,1);
  assert.ok(day>0&&lampPower.value>day);
  for(const d of [-.18,path.room,path.room+.4]){
    aim(path,d,1);
    assert.equal(lampPower.value,0);
  }
});
