import {poweredBase} from './fleet.js';
import {rails as scenicRails} from './scenic-track.js';
import {hillsRoute,summitRoute} from './hills-route.js';
import {loadScene} from './scenery-fixture.mjs';
const props=await loadScene('Wayside');
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {buildRoute,builds} from './builds.js';
import {layout,sweep,autoLay} from './route.js';
const compact={boxes:[],scale:.8,glass:0,y:0};
test('track is continuous, distance indexed and both bogies follow the track',()=>{
 for(const extra of builds.keys()){
  const {path:r}=buildRoute(extra,compact),o=new Group();
  assert.ok(r.at(0).distanceTo(r.at(r.length))<1e-8);
  for(let d=-.8;d<r.length;d+=.005){
   assert.ok(Math.abs(r.at(d).distanceTo(r.at(d+.001))-.001)<1e-7);
   for(const base of [.086,.115,poweredBase]){
    r.pose(o,d,base);
    for(const side of [-1,1]){
     const axle=new Vector3(0,0,side*base/2).applyQuaternion(o.quaternion).add(o.position);
     // A rigid wheelbase is a chord. Project along the tangent to
     // compare axle centre to the rail on the tighter coils.
     const s=d+side*base/2;
     const tangent=r.at(s+.0001).sub(r.at(s-.0001)).normalize();
     const correction=axle.clone().sub(r.at(s)).dot(tangent);
     assert.ok(Math.abs(correction)<.002);
     assert.ok(axle.distanceTo(r.at(s+correction))<.00001);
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
test('one fingertip lays the joints in the direction of the stroke from either side',()=>{
 const pts=Array.from({length:30},(_,i)=>new Vector3(.03*i,0,0));
 for(const dir of [-1,1]){
   const work=sweep(pts);
   const finger=i=>work.step([{id:'tip',tip:true,p:pts[i]}],1/72);
   finger(12);finger(12);
   assert.equal(work.focus,12);
   assert.equal(work.count,0);
   finger(12+dir*4);
   assert.ok(work.count>=5);
   for(const [j,i] of work.order.entries()){
     assert.equal(work.direction[i],dir);
     if(j)assert.equal(i-work.order[j-1],dir);
   }
   work.step([],1/72);
   assert.equal(work.focus,-1);
 }
});

test('assistance waits for a stroke and finishes steadily after the hand leaves',()=>{
 for(const n of [37,323])for(const fps of [30,72,90]){
   const work=sweep(Array.from({length:n},(_,i)=>new Vector3(.03*i,0,0)));
   const help=autoLay(work,.03);
   for(let i=0;i<fps;i++)help(1/fps);
   assert.equal(work.count,0);
   work.mend(1);
   help(.8); // A frame stall must not skip the lead-in.
   assert.equal(work.count,1);
   let duration=0;
   while(work.count<n&&duration<10){
     help(1/fps);duration+=1/fps;
   }
   assert.equal(work.count,n);
   const target=n===37?5.35:8.42;
   assert.ok(Math.abs(duration-target)<.14,'duration '+duration+' at '+fps+' Hz');
   assert.deepEqual(work.order,Array.from({length:n},(_,i)=>i));
 }
});

test('compact layout on a missing scan or nearby furniture',()=>{
 const scan={scanned:true,z1:2};
 assert.equal(layout(1.2,.7,scan,[],0).scale,.8);
 assert.ok(layout(1.2,.7,null,[],0).scale<1);
 assert.ok(layout(1.2,.7,scan,[{min:{x:-.3,y:-.3,z:.55},max:{x:0,y:0,z:1}}],0).scale<.5);
});

import {OBB} from 'three/addons/math/OBB.js';
import {InstancedMesh,MeshBasicMaterial,Matrix4} from 'three';
import {existsSync} from 'node:fs';
import {levitation,sockets,gateSupports} from './levitation.js';
import {skyRoute,marshRoute} from './valley-route.js';
const kit=existsSync(new URL('../model/TrackKit.glb',import.meta.url))?await loadScene('TrackKit'):null;
import {trestle} from './construction.js';
import {wayside} from './wayside.js';

const fit=(width,z=2.4,boxes=[])=>({scale:1,glass:0,y:0,boxes,space:{scanned:true,x0:-width,x1:width,z1:z}});
const sofa={min:{x:-2,y:-1,z:.1},max:{x:-.83,y:.5,z:1.9}};
function sleepers(path,a,b,inside=false){
 const count=Math.ceil((b-a)/.033);
 return Array.from({length:count},(_,i)=>{
   const step=(b-a)/count,s=a+(i+.5)*step;
   const d=path.at(s+step/2).sub(path.at(s-step/2)).normalize();
   return {s,p:path.at(s),idx:inside?-1:i,angle:Math.atan2(d.x,d.z),pitch:-Math.asin(d.y)};
 });
}

function checkBridge(path,context){
 const batches=[];
 const batch=(geo,color,n)=>{
   const b=new InstancedMesh(geo,new MeshBasicMaterial(),n);batches.push(b);return b;
 };
 const bridge=trestle(batch,true);
 bridge.reset(path);
 bridge.claim(bridge.points.map(()=>true),0);
 bridge.draw(2);
 wayside(batch,props)(bridge.fixtures,bridge.starts,2,new Vector3(),()=>{});
 if(context){
   const nodes=levitation(batch,kit);
   const rail=sleepers(path,.36,path.room-.36);
   nodes.reset(path,rail,context);
   // Include a second phase of the mobile fittings in the swept volume.
   const starts=rail.map(()=>0);
   nodes.draw(starts,2,-1,()=>{});
   for(const o of batches.filter(b=>b.name.startsWith('TrackKit ')))batches.push(o.clone());
   nodes.draw(starts,3.45,-1,()=>{});
 }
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
 for(let d=0;d<path.room;d+=.003){
   for(const [base,x,y,z] of [[.086,.066,.169,.155],[poweredBase,.061,.171,.151],[.115,.064,.171,.108]]){
     path.pose(o,d,base);o.updateMatrix();
     const box=new OBB(new Vector3(0,(y+.021)/2,0).applyQuaternion(o.quaternion),new Vector3(x,(y-.021)/2,z)).applyMatrix4(o.matrix);
     for(const part of parts)if(part.center.distanceToSquared(o.position)<.1)
       assert.ok(!box.intersectsOBB(part),'obstruction at '+d+' near '+part.center.toArray());
   }
 }
}

const openPlan={scale:1,y:.31,glass:0,boxes:[],
 space:{scanned:true,tooClose:false,x0:-5,x1:2.43,z1:4.38,floorY:-.94,ceilY:1.66}};
for(const context of [compact,fit(.9,1.4),fit(1.65),fit(2.75,3,[sofa]),openPlan]){
 for(const [index,recipe] of builds.entries()){
  test(recipe.name+' train, deck and track clearance '+(context.space?.x1??'no scan'),()=>{
   const {path,diagnostics}=buildRoute(index,context);
   assert.ok(path);
   if(!context.space)assert.equal(diagnostics.actual,recipe.name);
   checkBridge(path,context);
   const rails=[],vehicle=new Group();
   for(let d=0;d<path.room;d+=.024){
     path.pose(vehicle,d,.024);vehicle.updateMatrix();
     rails.push({d,box:new OBB(new Vector3(0,-.016,0),new Vector3(.074,.018,.013)).applyMatrix4(vehicle.matrix)});
   }
   for(const base of [.086,poweredBase])for(let d=0;d<path.room;d+=.012){
     path.pose(vehicle,d,base);vehicle.updateMatrix();
     const body=new OBB(new Vector3(0,.085,0),new Vector3(.066,.085,.155)).applyMatrix4(vehicle.matrix);
     const p=path.at(d),q=path.at(d+.01);
     assert.ok(Math.abs(p.y-q.y)<.0036,'grade '+d);
     assert.ok(Math.abs(p.distanceTo(q)-.01)<.000003,'continuity '+d);
     for(const rail of rails){
       if(Math.abs(rail.d-d)<.5||rail.box.center.distanceToSquared(body.center)>.22)continue;
       assert.ok(!body.intersectsOBB(rail.box),'track at '+rail.d+' hits train at '+d);
     }
   }
  });
 }
}

test('partial scans keep the compact catalog and distinct sweep paths',()=>{
 const signatures=new Set();
 for(const [index,recipe] of builds.entries()){
   const {path,diagnostics}=buildRoute(index,{...compact,space:{scanned:true,z1:2}});
   assert.equal(diagnostics.mode,'partial');
   assert.equal(diagnostics.actual,recipe.name);
   // Compare the actual hand path in 5 cm bins, independent of bridge art.
   const trace=[];
   for(let j=0;j<=20;j++){
     const p=path.at(.36+(path.room-.72)*j/20);
     trace.push(...p.toArray().map(n=>Math.round(n/.05)));
   }
   signatures.add(trace.join(','));
   if(index===1||index===8)assert.equal(path.spans.length,1);
   if(recipe.twin)assert.equal(path.spans.length,2);
 }
 assert.equal(signatures.size,builds.length);
});

test('tight depth rotates fitting alternatives and records each rejected shape',()=>{
 const ctx=fit(1.65,1.2);
 const recent=[];
 for(const [i,b] of builds.entries()){
   const {path,diagnostics}=buildRoute(i,ctx,undefined,recent);
   assert.equal(diagnostics.requested,b.name);
   assert.equal(diagnostics.actual,path.spec.name);
   assert.ok(!recent.includes(diagnostics.actual));
   if(b.shape)assert.ok(diagnostics.rejected.some(r=>r.name===b.name&&r.reason==='depth'));
   recent.push(diagnostics.actual);
   if(recent.length>4)recent.shift();
 }
});

test('honour known obstacles without a full scan and allow overhead shelves',()=>{
 const shelf={min:{x:-1,y:.72,z:0},max:{x:1,y:2,z:2}};
 const ctx={...compact,boxes:[shelf]};
 assert.equal(buildRoute(1,ctx).diagnostics.actual,'Flying Eight');
 const block={min:{x:-1,y:-1,z:0},max:{x:1,y:1,z:.4}};
 const result=buildRoute(6,{...compact,boxes:[block]});
 assert.equal(result.path.spec.name,'Meadow Loop');
 assert.equal(result.diagnostics.fallback,true);
 assert.equal(result.diagnostics.rejected.length,builds.length);
});
test('wall skin and placeholder extents allow every compact recipe',()=>{
 const boxes=[{min:{x:-3,y:-2,z:-.08},max:{x:3,y:2,z:.03}}];
 for(const space of [{scanned:false,x0:0,x1:0,z1:0},{scanned:true,x0:0,z1:.1},
   {scanned:true,tooClose:true,x0:-.1,x1:.1,z1:0}]){
   for(const [i,recipe] of builds.entries()){
     const {diagnostics}=buildRoute(i,{...compact,space,boxes});
     assert.equal(diagnostics.actual,recipe.name);
     assert.equal(diagnostics.fallback,false);
   }
 }
});

test('a low wall leaves room for the level track above the floor',()=>{
 const context=fit(1.65);
 const floorY=context.space.floorY=-.66/2+.05;
 const {scale,y}=layout(1.1,.66,context.space,[],0,0);
 assert.ok(y>=floorY+.12*scale);
 assert.equal(buildRoute(0,{...context,y,scale}).diagnostics.fallback,false);
});

const livingRoom={
 ...fit(2,3.5),eye:{z:1},
 space:{scanned:true,x0:-2,x1:2,z1:3.5,floorY:-1,ceilY:1.5}
};
const couch={label:'COUCH',min:{x:-2,y:-1,z:0},max:{x:-.52,y:-.065,z:2.5}};
const cabinet={label:'OTHER',min:{x:.66,y:-1,z:0},max:{x:2,y:1,z:3}};
function inspect(path,check){
 for(let s=0;s<path.room;s+=.005)check(path.at(s));
}
test('shell and slab meshes affect neither scale nor selected route',()=>{
 const boxes=[
  {min:{x:-2.2,y:-1,z:-.4},max:{x:2.2,y:1.7,z:3.8}},
  {min:{x:-3,y:-1.1,z:-1},max:{x:3,y:-.99,z:4}},
  {min:{x:-3,y:1.5,z:-1},max:{x:3,y:1.7,z:4}},
  {min:{x:-3,y:-1,z:-.1},max:{x:3,y:2,z:.03}},
  {label:'GLOBAL_MESH',min:{x:-1,y:-1,z:-.2},max:{x:1,y:1,z:2}}
 ];
 assert.equal(layout(1.3,1,livingRoom.space,boxes,0,.39).scale,.8);
 for(const i of [0,1,2,3]){
   const {diagnostics:d}=buildRoute(i,{...livingRoom,boxes});
   assert.equal(d.raw,5);assert.equal(d.kept,0);
   assert.equal(d.actual,builds[i].name);assert.equal(d.fallback,false);
 }
});
test('long asymmetric routes clear the low sofa and stay beside a tall cabinet',()=>{
 for(const i of [1,2,4,5,7,10,11]){
   const {path,diagnostics:d}=buildRoute(i,{...livingRoom,boxes:[couch,cabinet]});
   assert.equal(d.actual,builds[i].name);
   assert.ok(path.spec.depth>2.4);
   let over=false;
   inspect(path,p=>{
     assert.ok(p.x+.10<cabinet.min.x);
     if(p.x<couch.max.x&&p.z<couch.max.z){
       over=true;
       assert.ok(p.y-.04>couch.max.y);
     }
   });
   if(i===2||i===10)assert.ok(over);
   checkBridge(path);
 }
});
test('a chest-high obstruction in the route forces a safe detour',()=>{
 const solid={min:{x:-1.5,y:-1,z:1},max:{x:-.57,y:.7,z:2.2}};
 const {path,diagnostics:d}=buildRoute(2,{...livingRoom,boxes:[solid]});
 assert.equal(d.actual,'Cedar Cape');
 assert.ok(path.spec.depth>2.4);
 inspect(path,p=>{
   if(p.z>.9&&p.z<2.3)assert.ok(p.x>-.47);
 });
});

test('a narrow corridor preserves forward length on both sides',()=>{
 const left={label:'COUCH',min:{x:-2,y:-1,z:0},max:{x:-.59,y:1,z:3}};
 const right={...cabinet,min:{...cabinet.min,x:.59}};
 for(const i of [1,2,4,7,11]){
   const {path,diagnostics}=buildRoute(i,{...livingRoom,boxes:[left,right]});
   assert.equal(diagnostics.actual,builds[i].name);
   assert.ok(path.spec.depth>2.4);
   inspect(path,p=>assert.ok(Math.abs(p.x)<.49));
 }
});

test('level approach rises locally above a low table without moving the gates',()=>{
 const table={min:{x:-.65,y:-1,z:.73},max:{x:-.25,y:.015,z:1.02}};
 assert.equal(layout(1.3,1,livingRoom.space,[table],0,.39).scale,.8);
 const {path,diagnostics}=buildRoute(4,{...livingRoom,boxes:[table]});
 assert.equal(diagnostics.actual,'River Slalom');
 assert.equal(diagnostics.lifted,true);
 assert.ok(path.at(0).distanceTo(new Vector3(-.36,0,0))<1e-6);
 inspect(path,p=>{
   if(p.x<0&&p.z>=.73&&p.z<=1.02)assert.ok(p.y>.06);
 });
});

test('Quest inverted ceiling still fits all fourteen requested builds in order',()=>{
 const space={scanned:true,tooClose:false,x0:-5,x1:2.42,z1:4.37,floorY:-.97,ceilY:-1.09};
 const recent=[];
 for(const [index,recipe] of builds.entries()){
   const {diagnostics:d}=buildRoute(index,{space,scale:1,y:.12,glass:0,boxes:[]},undefined,recent);
   assert.equal(d.fallback,false,recipe.name);
   assert.equal(d.actual,recipe.name);
   recent.push(d.actual);
   if(recent.length>4)recent.shift();
 }
});

test('open-plan bounds keep all 14 sequential builds forward of the wall',()=>{
 const recent=[];
 for(const [i,recipe] of builds.entries()){
   const {path,diagnostics}=buildRoute(i,openPlan,undefined,recent);
   assert.equal(diagnostics.actual,recipe.name);
   assert.equal(diagnostics.fallback,false);
   recent.push(diagnostics.actual);
   if(recent.length>4)recent.shift();
   let left=0,right=0,front=0;
   inspect(path,p=>{
     left=Math.max(left,-p.x);right=Math.max(right,p.x);front=Math.max(front,p.z);
   });
   const max=recipe.shape==='summit'?1.16:recipe.shape==='spiral'?.96:.90;
   assert.ok(Math.max(left,right)<=max+.001,recipe.name);
   assert.ok(i?front>2.4&&front<=2.851:front<.8,recipe.name);
   if(i===2)assert.ok(left>.85&&right<.45);
   if(i===12)assert.ok(left>=1.15&&right<=.901);
 }
});

test('Summit can mirror its wider coil without widening both wings',()=>{
 const space={...openPlan.space,x0:-1.1};
 const {path,diagnostics}=buildRoute(12,{...openPlan,space});
 assert.equal(diagnostics.actual,'Summit Express');
 let right=0;
 inspect(path,p=>{assert.ok(p.x>=-.901);right=Math.max(right,p.x)});
 assert.ok(right>=1.15&&right<=1.161);
 checkBridge(path);
});

test('a shorter sofa can be passed at its end instead of crossed',()=>{
 const short={...couch,max:{...couch.max,z:2.1}};
 const {path,diagnostics}=buildRoute(10,{...livingRoom,boxes:[short,cabinet]});
 assert.equal(diagnostics.actual,'Spiral Stair');
 inspect(path,p=>{
   assert.ok(p.x+.10<cabinet.min.x);
   if(p.x<short.max.x+.1&&p.z<short.max.z+.1)assert.ok(p.y-.04>short.max.y);
 });
});

test('full room puts hero decks near the wall and clears both sides of gate height',()=>{
 const ctx={...openPlan,scale:.8,y:.20};
 for(const [i,recipe] of builds.entries()){
   const {path,diagnostics}=buildRoute(i,ctx);
   assert.equal(diagnostics.actual,recipe.name);
   if(recipe.bridge||recipe.shape){
     const depths=[path.centre,...path.spans].map(d=>path.at(d).z*ctx.scale);
     assert.ok(depths.some(z=>z>=.6&&z<=2),recipe.name);
   }
   if([1,3,4,6,8,9,10,12].includes(i)){
     let low=0,high=0;
     inspect(path,p=>{low=Math.min(low,p.y*ctx.scale);high=Math.max(high,p.y*ctx.scale)});
     assert.ok(low<=-.30&&high>=.30,recipe.name);
   }
 }
});

test('only the two showcase builds have suspension bays',()=>{
 const bridge=trestle((geo,color,n)=>new InstancedMesh(geo,new MeshBasicMaterial(),n),true);
 for(const [i,recipe] of builds.entries()){
   const {path}=buildRoute(i,compact);
   const showcase=[5,12].includes(i);
   bridge.reset(path);
   assert.equal(bridge.points.length>0,showcase,recipe.name);
   assert.equal(path.spec.bridge,showcase?'suspension':undefined);
 }
});

test('stone spacing covers the entire loop including gate seams and raised marsh bays',()=>{
 for(const interior of [skyRoute,marshRoute,hillsRoute]){
   for(const ctx of [compact,{...openPlan,scale:.8},{...openPlan,scale:.48}]){
     for(const [i,recipe] of builds.entries()){
       const {path}=buildRoute(i,ctx,interior);
       const segments=[...sleepers(path,.36,path.room-.36),...sleepers(path,path.room-.36,path.length,true)];
       const seats=sockets(path,segments,ctx);
       assert.ok(seats.some(a=>a.idx<0),recipe.name);
       for(const a of seats)for(const g of gateSupports(path,ctx)){
         const d=Math.abs(a.s-g.s);
         assert.ok(Math.min(d,path.length-d)*ctx.scale>=1,recipe.name);
       }
       for(const [j,a] of seats.entries()){
         const next=seats[j+1]?.s??(path.length+seats[0].s);
         assert.ok((next-a.s)*ctx.scale>=2,recipe.name);
         if(a.idx<0&&interior!==skyRoute){
           assert.ok(a.p.y-.022-.18*a.size>-.046,'submerged stone');
         }
       }
     }
   }
 }
});

test('cedar stays seated on pitched sleepers while the stone moves independently',()=>{
 const ctx={...openPlan,scale:.8}, {path}=buildRoute(9,ctx);
 const segments=sleepers(path,.36,path.room-.36);
 const seats=sockets(path,segments,ctx);
 const batches=[];
 const nodes=levitation((geo,color,n)=>{
   const b=new InstancedMesh(geo,new MeshBasicMaterial(),n);
   batches.push(b);return b;
 },kit);
 nodes.reset(path,segments,ctx);
 const starts=segments.map(()=>0);
 nodes.draw(starts,1,-1,()=>{});
 const yoke=batches.find(o=>o.name==='TrackKit Yoke');
 const matrix=new Matrix4();
 assert.equal(yoke.count,seats.length+2);
 for(const [j,a] of seats.entries()){
   yoke.getMatrixAt(j,matrix);
   const bottom=a.p.clone().add(new Vector3(0,-.015,0));
   const normal=new Vector3().setFromMatrixColumn(matrix,1).normalize();
   bottom.addScaledVector(normal,-.007);
   assert.ok(Math.abs(new Vector3().setFromMatrixPosition(matrix).sub(bottom).dot(normal)-.001)<1e-6);
 }
 const before=yoke.instanceMatrix.array.slice(),stone=batches[0].instanceMatrix.array.slice();
 nodes.draw(starts,2,-1,()=>{});
 assert.deepEqual(yoke.instanceMatrix.array,before);
 assert.notDeepEqual(batches[0].instanceMatrix.array,stone);
});

test('automatic construction waits for contact and fills enclosed gaps first',()=>{
 const work=sweep(Array.from({length:56},(_,i)=>new Vector3(.03*i,0,0)));
 const help=autoLay(work,.03);
 const tick=x=>{work.step(x==null?[]:[{id:'right',p:new Vector3(x,0,0)}],.05);help(.05)};
 for(let i=0;i<100;i++)tick(null);
 assert.equal(work.count,0);
 tick(.42);tick(.45);tick(null);tick(.81);tick(.84);
 assert.ok(!work.made[21]);
 for(let i=0;i<40&&!work.made[21];i++)tick(null);
 assert.ok(work.made[21]&&!work.made[0]&&!work.made.at(-1));
});

test('both gate stones seat under the bearer and clear small windows and floor',async()=>{
 const gates=await loadScene('Gates');
 for(const interior of [skyRoute,marshRoute,hillsRoute]){
   const {path}=buildRoute(0,compact,interior);
   for(const y of [0,-.238]){
     const ctx={...compact,y,wallHeight:.66,space:{floorY:-.33}};
     const pair=gateSupports(path,ctx);
     assert.equal(pair.length,2);
     for(const [i,{p,size}] of pair.entries()){
       const mesh=gates.getObjectByName(i?'LR_Post':'LR_Home');
       mesh.geometry.computeBoundingBox();
       const {min,max}=mesh.geometry.boundingBox;
       assert.ok(Math.abs((min.x+max.x)/2-p.x)<.001);
       assert.ok(Math.abs(p.y-min.y-.001)<1e-6);
       assert.ok(y+(p.y-size*.18)*ctx.scale>=ctx.space.floorY);
       assert.equal(p.z,-.026);
     }
   }
 }
});

test('fixed rails join both sockets at full gauge without gaps on all four lines',()=>{
 for(const interior of [skyRoute,marshRoute,hillsRoute,summitRoute]){
   const {path}=buildRoute(0,compact,interior);
   const steps=Math.ceil((path.length-path.room)/.033);
   const ends=[new Vector3(.40,0,0),new Vector3(.32,0,0)];
   let count=0;
   scenicRails(path,path.room,steps,(mid,len,yaw,tilt)=>{
     const side=count++%2;
     const half=new Vector3(Math.sin(yaw)*Math.cos(tilt),-Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt))
       .multiplyScalar((len-.0015)/2);
     assert.ok(mid.clone().sub(half).distanceTo(ends[side])<1e-7);
     ends[side].copy(mid).add(half);
   });
   assert.ok(count>0&&count<2*steps&&count<=2000);
   assert.ok(ends[0].distanceTo(new Vector3(-.40,0,0))<1e-7);
   assert.ok(ends[1].distanceTo(new Vector3(-.32,0,0))<1e-7);
 }
});
