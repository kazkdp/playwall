import {loadScene} from './scenery-fixture.mjs';
const props=await loadScene('Wayside');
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
import {wayside} from './wayside.js';

const fit=(width,z=2.4,boxes=[])=>({scale:1,glass:0,y:0,boxes,space:{scanned:true,x0:-width,x1:width,z1:z}});
const rightSofa={min:{x:.83,y:-1,z:.1},max:{x:2,y:.5,z:1.9}};
const sofa={min:{x:-2,y:-1,z:.1},max:{x:-.83,y:.5,z:1.9}};
for(const context of [undefined,fit(1.65),fit(.9,1.4),fit(2.75,3,[sofa]),fit(1.66,2.4,[rightSofa]),fit(1,1,[{min:{x:-1,y:-1,z:.6},max:{x:1,y:1,z:2}}])])
for(const index of [2,3,4,5,6,7])test(route(index).spec.name+' clears the train along the grade '+(context?.space.x1??'fallback'),()=>{
 const path=route(index,context),batches=[];
 const batch=(geo,color,n)=>{
   const b=new InstancedMesh(geo,new MeshBasicMaterial(),n);batches.push(b);return b;
 };
 const bridge=trestle(batch,true);
 bridge.reset(path);
 bridge.claim(bridge.points.map(()=>true),0);
 bridge.draw(2);
 wayside(batch,props)(bridge.fixtures,bridge.starts,2,.33,new Vector3(),()=>{});
 const parts=[],matrix=new Matrix4();
 for(const solid of batches){
   assert.ok(solid.count<=solid.instanceMatrix.count);
   solid.geometry.computeBoundingBox();
   for(let j=0;j<solid.count;j++){
     solid.getMatrixAt(j,matrix);
     parts.push(new OBB().fromBox3(solid.geometry.boundingBox).applyMatrix4(matrix));
   }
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

test('adapt wings independently, preserve loading level and limit grade',t=>{
 const compact=fit(.9,1.4),family=fit(1.65),wide=fit(2.75,3),left=fit(1.65,2.4,[sofa]);
 const lengths=[];
 for(const room of [compact,family,wide,left]){
   for(let i=0;i<5;i++){
     const path=route(i,room),dock=path.at(path.centre);
     assert.ok(path.spec.depth);
     assert.ok(Math.abs(dock.x)<1e-5);
     assert.ok(Math.abs(path.at(path.centre+.35).y-path.at(path.centre-.35).y)<1e-6);
     let low=0,high=0;
     for(let d=0;d<path.room;d+=.005){
       const p=path.at(d),q=path.at(d+.005);
       assert.ok(Math.abs(p.distanceTo(q)-.005)<.000002);
       assert.ok(Math.abs(p.y-q.y)<.005*.34);
       assert.ok(Math.abs(p.x)<=room.space.x1-.169&&p.z<=room.space.z1-.179);
       low=Math.min(low,p.x);high=Math.max(high,p.x);
     }
     if(i===4){
       lengths.push(path.room);
       t.diagnostic(path.room.toFixed(2)+' m with sides '+low.toFixed(2)+', '+high.toFixed(2));
       if(room===left)assert.ok(low>-.67&&high>1.45);
     }
   }
 }
 assert.ok(lengths[0]<lengths[1]&&lengths[1]<lengths[2]&&lengths[2]>10);
 assert.ok(lengths[3]<lengths[1]&&lengths[3]>lengths[0]);
});
test('station depth follows the initial viewpoint and respects obstacles',()=>{
 const room=fit(2.5,3);
 for(const z of [1.6,2.5]){
   const path=route(4,{...room,eye:{z}});
   assert.ok(Math.abs(path.at(path.centre).z-z+.34)<1e-5);
 }
 room.boxes.push({min:{x:-3,y:-1,z:1.57},max:{x:3,y:.9,z:2}});
 const shorter=route(4,room);
 assert.ok(shorter.spec.depth<1.4);
 assert.equal(route(4,{...room,space:{scanned:false}}).spec.depth,undefined);
});

test('stacked rail clearance, bridge count, grade and level loading on adventure routes',()=>{
 for(const [context,counts] of [[fit(.9,1.4),[1,2,1]],[fit(1.65),[1,2,2]],
   [fit(1.65,2.4,[sofa]),[1,1,2]],[fit(2.75,3),[1,2,2]]]){
   for(let i=5;i<8;i++){
     const path=route(i,context),track=[],vehicle=new Group();
     assert.equal(path.spans.length,counts[i-5]);
     for(let d=0;d<path.room;d+=.025){
       path.pose(vehicle,d,.025);vehicle.updateMatrix();
       const below=new Vector3(0,-.021,0).applyQuaternion(vehicle.quaternion);
       track.push({d,box:new OBB(below,new Vector3(.074,.024,.014)).applyMatrix4(vehicle.matrix)});
       assert.ok(Math.abs(path.at(d).y-path.at(d+.01).y)<.0036);
     }
     const dock=path.at(path.centre);
     assert.ok(Math.abs(dock.x)<1e-5);
     for(const delta of [-.32,.32])assert.ok(Math.abs(path.at(path.centre+delta).y-dock.y)<1e-5);
     let layered=false;
     for(let s=0;s<path.room;s+=.012){
       path.pose(vehicle,s,.086);vehicle.updateMatrix();
       // Enclose both the cab and the smaller loaded cart.
       const body=new OBB(new Vector3(0,.085,0).applyQuaternion(vehicle.quaternion),
         new Vector3(.066,.085,.155)).applyMatrix4(vehicle.matrix);
       for(const {d,box} of track){
         if(Math.abs(s-d)<.5||box.center.distanceToSquared(body.center)>.22)continue;
         if(Math.hypot(body.center.x-box.center.x,body.center.z-box.center.z)<.02)layered=true;
         assert.ok(!body.intersectsOBB(box),'vehicle on '+s+' near track '+d+' for '+path.spec.name);
       }
     }
     assert.ok(layered);
   }
 }
});

test('the raised mine collar clears a high shelf above the loading straight',()=>{
 const open=route(4,fit(1.65)).spec;
 const shelf={min:{x:-.4,y:open.height+.86,z:open.depth-.08},max:{x:-.2,y:2,z:2}};
 const adapted=route(4,fit(1.65,2.4,[shelf])).spec;
 assert.ok(adapted.depth-.065+.36<shelf.min.z);
});

test('mine sits well beside each loading stop and draws inward for a narrow room',()=>{
 for(let i=0;i<8;i++){
   assert.equal(route(i,fit(1.65)).mineOffset,.49);
   const compact=route(i,fit(.9,1.4));
   assert.ok(compact.mineOffset+.42<=.9);
 }
});
