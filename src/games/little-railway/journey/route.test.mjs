import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {layout,route,sweep} from './route.js';
test('track is continuous, distance indexed and both bogies follow the track',()=>{
 for(const extra of [0,1,2,3,4]){
  const r=route(extra),o=new Group();
  assert.ok(r.at(0).distanceTo(r.at(r.length))<1e-8);
  for(let d=-.8;d<r.length;d+=.005){
   assert.ok(Math.abs(r.at(d).distanceTo(r.at(d+.001))-.001)<1e-7);
   for(const base of [.086,.115]){
    r.pose(o,d,base);
    for(const side of [-1,1]){
     const axle=new Vector3(0,0,side*base/2).applyQuaternion(o.quaternion).add(o.position);
     assert.ok(axle.distanceTo(r.at(d+side*base/2))<.0004);
    }
   }
  }
 }
});
test('tracking loss, a jump and a stationary hand do not bridge the gap',()=>{
 const s=sweep(Array.from({length:21},(_,i)=>new Vector3(i*.03,0,0)));
 const touch=x=>s.step([{id:'left',p:new Vector3(x,0,0)}],.016);
 touch(0);touch(0);touch(.6);s.step([],.016);touch(0);assert.equal(s.count,0);
 for(let i=1;i<=6;i++)touch(i*.1);
 assert.equal(s.count,21);
});
test('compact layout on a missing scan or nearby furniture',()=>{
 const scan={scanned:true,z1:2};
 assert.equal(layout(1.2,.7,scan,[],0).scale,1);
 assert.ok(layout(1.2,.7,null,[],0).scale<1);
 assert.ok(layout(1.2,.7,scan,[{min:{x:-.3,y:-.3,z:.55},max:{x:0,y:0,z:1}}],0).scale<.5);
});

import {OBB} from 'three/addons/math/OBB.js';
import {InstancedMesh,MeshBasicMaterial,Matrix4} from 'three';
import {trestle} from './construction.js';

for(const index of [2,3,4])test(route(index).spec.name+' clears the train along the grade',()=>{
 const path=route(index),batches=[];
 const bridge=trestle((geo,color,n)=>{
   const b=new InstancedMesh(geo,new MeshBasicMaterial(),n);batches.push(b);return b;
 });
 bridge.reset(path);
 bridge.claim(bridge.points.map(()=>true),0);
 bridge.draw(2);
 const parts=[],matrix=new Matrix4(),solid=batches[0];
 assert.ok(solid.count<=solid.instanceMatrix.count);
 for(let j=0;j<solid.count;j++){
   solid.getMatrixAt(j,matrix);
   const obb=new OBB(new Vector3(),new Vector3(.5,.5,.5)).applyMatrix4(matrix);
   parts.push(obb);
 }
 const o=new Group();
 for(let d=.36;d<path.room-.36;d+=.003){
   for(const [base,x,y,z] of [[.086,.066,.169,.155],[.115,.055,.143,.108]]){
     path.pose(o,d,base);o.updateMatrix();
     const box=new OBB(new Vector3(0,(y+.021)/2,0).applyQuaternion(o.quaternion),new Vector3(x,(y-.021)/2,z)).applyMatrix4(o.matrix);
     for(const part of parts)if(part.center.distanceToSquared(o.position)<.1)
       assert.ok(!box.intersectsOBB(part),'obstruction at '+d+' near '+part.center.toArray());
   }
 }
});
