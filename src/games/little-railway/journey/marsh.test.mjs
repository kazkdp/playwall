import {poweredBase,lastDoor} from './fleet.js';
import {followCoach} from './coach.js';
import {halt,localService} from './halt.js';
import {hillsRoute,summitRoute} from './hills-route.js';
import {ice} from './polar-night.js';
import {starfall} from './summit.js';
import {honeywind} from './honeywind.js';
import {lanternMarsh} from './marsh.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {loadScene} from './scenery-fixture.mjs';
import {marshRoute,skyRoute} from './valley-route.js';
import {meadowLoop,hitch,coachHitch,parked} from './route.js';
import {shutter} from './shutter.js';

test('the shutter changes maps once, behind fully closed slats, on repeated trips',()=>{
 const root=new T.Group();
 const {move}=shutter(root,1.4,.7,0,{tone(){},noise(){}});
 let swaps=0;
 for(let loop=1;loop<=3;loop++){
   for(let i=0;i<145;i++){
     const done=move(i/60,()=>{
       swaps++;
       assert.equal(root.children[0].material.uniforms.amount.value,1);
     });
     if(done)break;
   }
   assert.equal(swaps,loop);
   assert.equal(root.children[0].visible,false);
 }
});

test('marsh scenery leaves all wheelbases clear through the gates and around the willow',async()=>{
 const arts=await Promise.all(['LanternMarsh','Gates'].map(loadScene));
 // Include the shaped canopy and ferry loft used in the live world.
 lanternMarsh(new T.Group(),arts[0],new T.Vector3());
 const parts=[];
 for(const scene of arts){
   scene.updateMatrixWorld(true);
   scene.traverse(o=>{
     if(o.isMesh)parts.push({name:o.name,bvh:new MeshBVH(o.geometry),inv:o.matrixWorld.clone().invert()});
   });
 }
 const path=meadowLoop(marshRoute),vehicle=new T.Object3D(),matrix=new T.Matrix4();
 assert.ok(marshRoute.length>26);
 assert.ok(marshRoute.at(marshRoute.length).distanceTo(new T.Vector3(-.36,0,0))<1e-5);
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[poweredBase,.061,.171,.151],[.115,.064,.171,.108]]){
   const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
   for(let s=0;s<marshRoute.length;s+=.005){
     path.pose(vehicle,path.room+s,base);vehicle.updateMatrix();
     for(const {name,bvh,inv} of parts)assert.ok(!bvh.intersectsBox(box,matrix.multiplyMatrices(inv,vehicle.matrix)),name+' at '+s);
   }
 }
});

test('marsh ripples and falling petals stay in the window and reuse their instance buffers',async()=>{
 const engine=new T.Group(),car=new T.Group(),root=new T.Group();
 const scene=lanternMarsh(root,await loadScene('LanternMarsh'),new T.Vector3());
 scene.train([engine,car]);
 const rings=scene.land.getObjectByName('Lily ripples');
 const leaves=scene.land.getObjectByName('Willow petals');
 assert.equal(scene.land.visible,false);
 // Wait for the angler's float. The koi can remain submerged for a whole lap.
 for(let i=0;i<240;i++){
   scene.animate(1/60,.68,()=>{},0);
   if(rings.count)break;
 }
 assert.ok(rings.count);
 const first=rings.instanceMatrix.array.slice(),colors=rings.instanceColor,petals=leaves.instanceMatrix;
 for(let i=0;i<60;i++)scene.animate(1/60,1,()=>{},1);
 assert.equal(colors,rings.instanceColor);
 assert.equal(petals,leaves.instanceMatrix);
 assert.notDeepEqual(first,rings.instanceMatrix.array);
 for(const o of [rings,leaves]){
   assert.equal(o.material.stencilRef,128);
   assert.equal(o.material.stencilFunc,T.EqualStencilFunc);
   assert.ok(o.instanceMatrix.array.every(Number.isFinite));
 }
});


test('Honeywind fields, orchard, viaduct and mill leave both vehicles clear',()=>{
 assert.ok(hillsRoute.at(hillsRoute.berth).distanceTo(new T.Vector3(-.56,.898,-6.98))<1e-6);
 assert.ok(hillsRoute.at(hillsRoute.length).distanceTo(new T.Vector3(-.36,0,0))<1e-6);
 const {land}=honeywind(new T.Group(),new T.Texture());
 const parts=land.children.filter(o=>o.name&&!o.isInstancedMesh&&o.name!=='Linen sails').map(o=>({
   name:o.name,bvh:new MeshBVH(o.geometry)
 }));
 // Enclose every angle of the sails about the actual export pivot.
 const sails=land.getObjectByName('Linen sails'),v=sails.geometry.attributes.position;
 let radius=0;
 for(let i=0;i<v.count;i++)radius=Math.max(radius,Math.hypot(v.getX(i),v.getY(i)));
 sails.geometry.computeBoundingBox();
 const {min,max}=sails.geometry.boundingBox;
 const sweep=new T.Box3(new T.Vector3(-radius,-radius,min.z),new T.Vector3(radius,radius,max.z));
 sweep.translate(sails.parent.position);
 const path=meadowLoop(hillsRoute),vehicle=new T.Object3D(),worldBox=new T.Box3();
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[poweredBase,.061,.171,.151],[.115,.064,.171,.108]]){
   const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
   for(let s=0;s<hillsRoute.length;s+=.005){
     path.pose(vehicle,path.room+s,base);vehicle.updateMatrix();
     assert.ok(!worldBox.copy(box).applyMatrix4(vehicle.matrix).intersectsBox(sweep),'sails at '+s);
     for(const {name,bvh} of parts)assert.ok(!bvh.intersectsBox(box,vehicle.matrix),name+' at '+s);
   }
 }
});


test('parallel lake tracks, winter camp and fox crossings clear all wheelbases',()=>{
 const line=summitRoute;
 assert.ok(line.at(line.platform).distanceTo(new T.Vector3(0,.051,-14))<1e-6);
 for(let s=0;s<11.14;s+=.1){
   const a=line.at(s),b=line.at(line.length-s);
   assert.ok(Math.abs(a.x-.36)<1e-6&&Math.abs(a.x+b.x)<1e-6);
   assert.ok(Math.abs(a.z-b.z)<1e-6&&Math.abs(a.y-b.y)<1e-6);
 }
 assert.ok(line.at(line.length).distanceTo(new T.Vector3(-.36,0,0))<1e-6);
 assert.ok(Math.ceil(line.length/.033)<1000);
 const summit=starfall(new T.Group());
 const path=meadowLoop(line),vehicle=new T.Object3D();
 const piles=new MeshBVH(summit.land.getObjectByName('Lake trestles').geometry);
 const worldBox=new T.Box3();
 const rail=[];
 for(let s=0;s<line.length;s+=.025)rail.push(line.at(s));
 for(let i=0;i<rail.length;i++)for(let j=i+18;j<rail.length;j++){
   const a=rail[i],b=rail[j];
   if(Math.hypot(a.x-b.x,a.z-b.z)<.18)assert.ok(Math.abs(a.y-b.y)>.29);
 }
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[poweredBase,.061,.171,.151],[.115,.064,.171,.108]]){
   const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
   for(let s=0;s<line.length;s+=.005){
     path.pose(vehicle,path.room+s,base);vehicle.updateMatrix();
     worldBox.copy(box).applyMatrix4(vehicle.matrix);
     assert.ok(worldBox.min.y>ice,'ice at '+s);
     assert.ok(!piles.intersectsBox(box,vehicle.matrix),'trestle at '+s);
   }
 }
 // Include the largest paw swing and tail lift in every animated bound.
 const animals=summit.land.getObjectByName('Arctic foxes');
 animals.geometry.computeBoundingBox();
 const envelope=animals.geometry.boundingBox.clone().expandByVector(new T.Vector3(.033,.036,0));
 const frame=new T.Matrix4();
 for(const side of [-1,1]){
   const seen=new Set(),moment={visit:true,outing:true,side};
   for(let i=0;i<890;i++){
     summit.animate(.05,i*.035,()=>{},moment);
     if(!animals.visible)continue;
     for(let j=0;j<animals.count;j++){
       animals.getMatrixAt(j,frame);
       worldBox.copy(envelope).applyMatrix4(frame);
       assert.ok(!piles.intersectsBox(worldBox,new T.Matrix4()),'fox near trestle '+j);
       for(const x of [-.36,.36]){
         if(worldBox.max.x<x-.08||worldBox.min.x>x+.08)continue;
         seen.add(j+':'+x);
         assert.ok(worldBox.max.y<line.at(6).y-.032,'fox under track '+j);
       }
     }
   }
   assert.equal(seen.size,animals.count*2);
 }
 summit.dispose();
});

test('all wheelbases clear the remote platforms and stop level with the door',()=>{
 for(const line of [skyRoute,marshRoute,hillsRoute,summitRoute]){
   const land=new T.Group(),path=meadowLoop(line);
   const stop=halt(land,line),platform=land.getObjectByName('Far platform');
   land.updateMatrixWorld(true);
   const bvh=new MeshBVH(platform.geometry),inv=platform.matrixWorld.clone().invert();
   const vehicle=new T.Object3D(),matrix=new T.Matrix4();
   for(const [base,width,height,length] of [[.086,.069,.173,.155],[poweredBase,.061,.171,.151],[.115,.064,.171,.108]]){
     const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
     for(let s=0;s<line.length;s+=.01){
       path.pose(vehicle,path.room+s,base);vehicle.updateMatrix();
       assert.ok(!bvh.intersectsBox(box,matrix.multiplyMatrices(inv,vehicle.matrix)),'platform at '+s);
     }
   }
   const tail=new T.Group();
   path.pose(vehicle,path.room+stop.seat+coachHitch-hitch,.115);
   assert.equal(followCoach(vehicle,tail)(path,path.room+stop.seat+coachHitch),0);
   assert.ok(tail.position.distanceTo(line.at(stop.seat))<.001);
   for(const offset of [hitch,coachHitch,...(line===summitRoute?[-.069,lastDoor]:[])]){
     const service=localService(path,parked,stop,offset);
     let waiting=0,previous=parked,seen=false;
     for(let i=0;i<80*30;i++){
       const s=service.at(i/30);
       assert.ok(s>=previous-1e-8&&s-previous<.024);
       service.draw(i/30,s,()=>{});
       if(Math.abs(s-path.room-stop.seat-offset)<1e-6){
         waiting++;
         seen||=land.getObjectByName('Alighting passenger').visible;
       }
       previous=s;
     }
     assert.ok(waiting>=77&&waiting<=82);
     assert.ok(seen);
     assert.ok(Math.abs(previous-path.length-parked)<1e-6);
   }
 }
});
