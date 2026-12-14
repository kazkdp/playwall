import {lanternMarsh} from './marsh.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {loadScene} from './scenery-fixture.mjs';
import {marshRoute} from './valley-route.js';
import {route} from './route.js';
import {shutter} from './shutter.js';

test('the shutter changes maps once, behind fully closed slats, on repeated trips',()=>{
 const root=new T.Group();
 const draw=shutter(root,1.4,.7,0,{tone(){},noise(){}});
 let swaps=0;
 for(let loop=1;loop<=3;loop++){
   for(let i=0;i<145;i++){
     const done=draw(i/60,()=>{
       swaps++;
       assert.equal(root.children[0].material.uniforms.amount.value,1);
     });
     if(done)break;
   }
   assert.equal(swaps,loop);
   assert.equal(root.children[0].visible,false);
 }
});

test('marsh scenery leaves both wheelbases clear through the gates and around the willow',async()=>{
 const arts=await Promise.all(['LanternMarsh','Gates'].map(loadScene));
 const parts=[];
 for(const scene of arts){
   scene.updateMatrixWorld(true);
   scene.traverse(o=>{
     if(o.isMesh)parts.push({name:o.name,bvh:new MeshBVH(o.geometry),inv:o.matrixWorld.clone().invert()});
   });
 }
 const path=route(0,undefined,marshRoute),vehicle=new T.Object3D(),matrix=new T.Matrix4();
 assert.ok(marshRoute.length>26);
 assert.ok(marshRoute.at(marshRoute.length).distanceTo(new T.Vector3(-.36,0,0))<1e-5);
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[.115,.064,.11,.108]]){
   const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
   for(let s=0;s<marshRoute.length;s+=.005){
     path.pose(vehicle,path.room+s,base);vehicle.updateMatrix();
     for(const {name,bvh,inv} of parts)assert.ok(!bvh.intersectsBox(box,matrix.multiplyMatrices(inv,vehicle.matrix)),name+' at '+s);
   }
 }
});

test('marsh ripples and falling petals stay in the window and reuse their instance buffers',async()=>{
 const engine=new T.Group(),car=new T.Group(),root=new T.Group();
 const scene=lanternMarsh(root,await loadScene('LanternMarsh'),new T.Texture(),engine,car,new T.Vector3());
 const rings=scene.land.getObjectByName('Lily ripples');
 const leaves=scene.land.getObjectByName('Willow petals');
 assert.equal(scene.land.visible,false);
 scene.animate(.5,.68,()=>{},0);
 const first=rings.instanceMatrix.array.slice(),colors=rings.instanceColor,petals=leaves.instanceMatrix;
 for(let i=0;i<60;i++)scene.animate(1/60,1,()=>{},6);
 assert.equal(colors,rings.instanceColor);
 assert.equal(petals,leaves.instanceMatrix);
 assert.notDeepEqual(first,rings.instanceMatrix.array);
 for(const o of [rings,leaves]){
   assert.equal(o.material.stencilRef,128);
   assert.equal(o.material.stencilFunc,T.EqualStencilFunc);
   assert.ok(o.instanceMatrix.array.every(Number.isFinite));
 }
});

import {lotusRoute} from './lotus-route.js';
import {lotusHollow} from './lotus.js';

test('Lotus Hollow leaves the full train clear on the moon bridge and underpass',()=>{
 const top=lotusRoute.at(lotusRoute.bridge),low=lotusRoute.at(lotusRoute.under);
 assert.ok(Math.hypot(top.x-low.x,top.z-low.z)<.001);
 assert.ok(top.y-low.y>.4);
 assert.ok(lotusRoute.at(lotusRoute.berth).distanceTo(marshRoute.at(marshRoute.berth))<1e-6);
 assert.ok(lotusRoute.at(lotusRoute.length).distanceTo(new T.Vector3(-.36,0,0))<1e-6);
 const {land}=lotusHollow(new T.Group(),new T.Texture());
 const parts=land.children.filter(o=>o.name&&!o.isInstancedMesh).map(o=>({
   name:o.name,bvh:new MeshBVH(o.geometry)
 }));
 const path=route(0,undefined,lotusRoute),vehicle=new T.Object3D();
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[.115,.064,.11,.108]]){
   const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
   for(let s=0;s<lotusRoute.length;s+=.005){
     path.pose(vehicle,path.room+s,base);vehicle.updateMatrix();
     for(const {name,bvh} of parts)assert.ok(!bvh.intersectsBox(box,vehicle.matrix),name+' at '+s);
   }
 }
});
