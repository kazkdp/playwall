import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {valley} from './art.js';
import {station} from './station.js';
import {route,parked} from './route.js';
import {valleyRoute,start,arches,span} from './valley-route.js';
import {journeyMotion} from './traction.js';

function scenery(){
 const root=new T.Group();
 valley(root,1.4,.78,-.269,new T.Texture());
 station(root);
 root.updateMatrixWorld(true);
 const parts=[];
 root.traverse(o=>{
   if(o.isMesh&&!o.isInstancedMesh&&(o.material.vertexColors||o.name==='Painted meadow')){
     parts.push({bvh:new MeshBVH(o.geometry),inv:o.matrixWorld.clone().invert()});
   }
 });
 return parts;
}

test('engine and loaded wagon clear solid valley scenery every 5 mm',()=>{
 const scene=scenery(),path=route(0,null,valleyRoute),vehicle=new T.Object3D(),matrix=new T.Matrix4();
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[.115,.064,.11,.108]]){
   const box=new T.Box3(new T.Vector3(-width,.012,-length),new T.Vector3(width,height,length));
   for(let s=0;s<valleyRoute.length;s+=.005){
     path.pose(vehicle,path.room+s,base);
     vehicle.updateMatrix();
     for(const {bvh,inv} of scene)
       assert.ok(!bvh.intersectsBox(box,matrix.multiplyMatrices(inv,vehicle.matrix)),
         'Scenery hits '+base+' m wheelbase at '+s+' m');
   }
 }
});

test('through the glass, the firebox is visible for most of the moving journey',t=>{
 const scene=scenery(),path=route(0,null,valleyRoute),p=new T.Vector3(),ray=new T.Ray();
 const views=[-.4,0,.4].map(x=>({eye:new T.Vector3(x,.36,1.82),clear:0}));
 const dt=1/90;
 let moving=0;
 for(const [phase,from,to] of [['lap',path.pickup,path.drop],['return',path.drop,path.length+parked]]){
   const motion=journeyMotion(phase,from,to,path.room);
   for(let frame=0;frame<4000;frame++){
     const s=from+motion(frame*dt);
     if(s>=to-1e-8)break;
     if(s<path.room)continue;
     moving+=dt;
     p.copy(path.at(s));p.y+=.11;
     for(const view of views){
       const eye=view.eye;
       ray.set(eye,p.clone().sub(eye).normalize());
       const pane=ray.at(-eye.z/ray.direction.z,new T.Vector3());
       if(Math.abs(pane.x)>.7||Math.abs(pane.y-.269)>.39)continue;
       if(!scene.some(({bvh,inv})=>bvh.raycastFirst(ray.clone().applyMatrix4(inv),T.DoubleSide,0,eye.distanceTo(p))))
         view.clear+=dt;
     }
   }
 }
 for(const {eye,clear} of views){
   t.diagnostic('Eye x='+eye.x+' m: '+clear.toFixed(2)+' of '+moving.toFixed(2)+' moving seconds');
   assert.ok(clear>moving*.60);
 }
});

test('baked meadow meets the sleepers along both approaches and the hillside bend',()=>{
 const root=new T.Group(),map=new T.Texture();
 valley(root,1.4,.78,-.269,new T.Texture(),map);
 const field=root.getObjectByName('Painted meadow');
 assert.equal(field.material.map,map);
 const bvh=new MeshBVH(field.geometry);
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
 for(let s=.01;s<valleyRoute.length;s+=.01){
   if(s>=start&&s<=start+arches*span)continue;
   ray.origin.copy(valleyRoute.at(s));
   const hit=bvh.raycastFirst(ray,T.FrontSide);
   assert.ok(hit&&Math.abs(hit.distance-.027)<.004,'Rail bed mismatch at '+s);
 }
});

test('stone and foliage share a baked sheet and the river reuses the bank painting',()=>{
 const root=new T.Group(),map=new T.Texture(),wash=new T.Texture();
 const animate=valley(root,1.4,.78,-.269,new T.Texture(),map,wash);
 const water=root.getObjectByName('Alpine lake').material;
 assert.equal(water.uniforms.river.value,map);
 const surfaces=[];
 root.traverse(o=>{if(o.material?.map===wash)surfaces.push(o)});
 assert.equal(surfaces.length,2);
 for(const o of surfaces){
   const {position,uv}=o.geometry.attributes;
   assert.equal(uv.count,position.count);
   assert.ok(uv.array.every(t=>t>=0&&t<=1));
 }
 animate(.5,0,0);
 assert.equal(water.uniforms.time.value,.5);
});
