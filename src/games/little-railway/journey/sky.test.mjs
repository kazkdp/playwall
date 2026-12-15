import {poweredBase} from './fleet.js';
import {wayside} from './wayside.js';
import {loadScene} from './scenery-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {layout,route,hitch} from './route.js';
import {skyRoute,stationRise,berthX} from './valley-route.js';
import {station} from './station.js';
import {skyWorld} from './sky.js';
import {solarTime,sunlight} from './daylight.js';

test('daylight waits for cargo, holds sunset at the island and returns gradually at dawn',()=>{
 const {room,drop,length}=route();
 const sun=sunlight(new T.Group(),new T.Group());
 const target=(phase,d)=>solarTime(phase,d,room,drop,length);
 assert.equal(target('loading',room),0);
 assert.equal(target('lap',drop),.5);
 assert.equal(target('unloading',drop),.5);
 assert.equal(target('return',drop),.5);
 assert.equal(sun.update(5,target('celebrate',drop)),.5);
 assert.equal(sun.gold.value,1);
 assert.equal(sun.night.value,0);
 assert.equal(sun.update(5,target('return',length)),1);
 assert.equal(sun.night.value,1);
 assert.ok(sun.update(.1,target('build',0))>.98);
 assert.equal(sun.update(10,target('build',0)),0);
 assert.equal(sun.night.value,0);
});

test('rail height follows initial local eye height within the aperture',()=>{
 const scan={scanned:true,z1:2};
 for(const y of [-.22,0,.27,.62]){
   const fit=layout(2.3,2,scan,[],0,y);
   assert.ok(Math.abs(fit.y-y+.50)<1e-7);
   assert.ok(Math.abs(fit.y+fit.scale*stationRise-y+.356)<1e-7);
 }
 for(const y of [-1,1,undefined,NaN]){
   const fit=layout(1.05,.66,scan,[],0,y);
   assert.ok(fit.y>=-.33+.115*fit.scale&&fit.y<=.33-.287*fit.scale);
 }
});

test('one island and a single sky pass with no scene lights',async()=>{
 const root=new T.Group();
 const animate=skyWorld(root,1.4,.78,-.17,new T.Texture(),new T.Texture(),
   await loadScene('Windroot'),await loadScene('Gates'));
 const island=root.getObjectByName('LR_IslandAnchor');
 const start=island.position.clone();
 let skies=0;
 root.traverse(o=>{
   if(o.material?.uniforms?.skyMap)skies++;
   assert.ok(!o.isLight);
 });
 assert.equal(skies,1);
 assert.equal(island.children.length,1);
 assert.ok(island.getObjectByName('LR_Canopy'));
 assert.equal(root.getObjectByName('Swallows').count,3);
 assert.equal(root.getObjectByName('Swallows').visible,false);
 assert.equal(root.getObjectByName('Winged seeds').count,13);
 animate(2,1,1,()=>{});
 assert.ok(island.position.equals(start));
 assert.ok(Math.abs(root.getObjectByName('Apricot horizon').material.uniforms.evening.value-1)<1e-6);
});

test('the entire sky line clears both vehicles and stops with the wagon level',async()=>{
 const root=new T.Group(),parts=[],hooks=[];
 skyWorld(root,1.4,.78,-.17,new T.Texture(),new T.Texture(),await loadScene('Windroot'),await loadScene('Gates'),hooks);
 const draw=wayside((geometry,color,n)=>{
   const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),n);
   root.add(mesh);
   return mesh;
 },await loadScene('Wayside'),hooks);
 draw([],[],1,.016,new T.Vector3(),()=>{});
 station(root);
 root.updateMatrixWorld(true);
 root.traverse(o=>{
   if(o.isInstancedMesh&&o.name.startsWith('Wayside ')&&o.count){
     const bvh=new MeshBVH(o.geometry);
     for(let i=0;i<o.count;i++){
       const inv=new T.Matrix4();
       o.getMatrixAt(i,inv);
       parts.push({name:o.name+i,bvh,inv:inv.invert()});
     }
   }
   if(o.isMesh&&!o.isInstancedMesh&&(o.material.vertexColors||o.name.startsWith('LR_'))){
     parts.push({name:o.name,bvh:new MeshBVH(o.geometry),inv:o.matrixWorld.clone().invert()});
   }
 });
 const path=route(),vehicle=new T.Object3D(),matrix=new T.Matrix4();
 path.pose(vehicle,path.drop-hitch,.115);
 assert.ok(vehicle.position.distanceTo(new T.Vector3(berthX,stationRise,-2.15))<.0001);
 assert.ok(Math.abs(vehicle.rotation.x)<1e-6);
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[poweredBase,.061,.171,.151],[.115,.064,.171,.108]]){
   const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
   for(let s=0;s<skyRoute.length;s+=.005){
     path.pose(vehicle,path.room+s,base);
     vehicle.updateMatrix();
     for(const {name,bvh,inv} of parts)
       assert.ok(!bvh.intersectsBox(box,matrix.multiplyMatrices(inv,vehicle.matrix)),
         name+' hits '+base+' m wheelbase at '+s+' m');
   }
 }
});

test('baked Windroot replaces both studies and retains the unloading dock',()=>{
 const root=new T.Group(),model=new T.Group();
 const tree=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
 model.add(tree);
 const animate=skyWorld(root,1.4,.78,-.17,new T.Texture(),new T.Texture(),model);
 station(root);
 assert.equal(model.parent.name,'LR_IslandAnchor');
 assert.equal(root.getObjectByName('LR_TicketOfficeStudy'),undefined);
 assert.equal(root.getObjectByName('Windroot • island study'),undefined);
 assert.ok(root.getObjectByName('LR_KeepDock'));
 assert.ok(model.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(0,.18,-2.15))<1e-6);
 animate(1,0,0,()=>{});
 assert.equal(tree.material.color.getHex(),0xffffff);
 assert.equal(tree.material.stencilFunc,T.EqualStencilFunc);
});

test('Windroot departure lifts the flock once, then the night sky clears before the next build',async()=>{
 const root=new T.Group(),light=sunlight(new T.Group(),new T.Group());
 const animate=skyWorld(root,1.4,.78,-.17,new T.Texture(),new T.Texture(),
   await loadScene('Windroot'),null,[],null,light);
 const flock=root.getObjectByName('Swallows');
 const horizon=root.getObjectByName('Apricot horizon').material.uniforms;
 const leaves=root.getObjectByName('Windward leaves');
 const tick=(age,unloaded)=>animate(.1,age>12?1:.5,1,()=>{},new T.Vector3(),age,unloaded);
 tick(0,0);
 assert.equal(flock.visible,false);
 assert.equal(light.charge.value,0);
 assert.ok(leaves.geometry.attributes.position.count/3<2000);
 assert.equal(leaves.material.stencilFunc,T.EqualStencilFunc);
 tick(2,6);
 const beats=flock.geometry.attributes.beat.array.slice();
 assert.ok(flock.visible&&light.charge.value>0);
 const before=flock.instanceMatrix.array.slice();
 tick(2.1,6);
 assert.notDeepEqual(beats,flock.geometry.attributes.beat.array);
 assert.notDeepEqual(before,flock.instanceMatrix.array);
 assert.ok(flock.instanceMatrix.array.every(Number.isFinite));
 tick(22.9,6);
 assert.equal(flock.visible,false);
 assert.ok(horizon.meteor.value>0&&horizon.meteor.value<1);
 for(let i=0;i<25;i++)tick(0,0);
 assert.ok(horizon.meteor.value<0&&light.charge.value<.001);
});
