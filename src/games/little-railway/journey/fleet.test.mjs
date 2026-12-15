import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Texture,Box3} from 'three';
import {OBB} from 'three/addons/math/OBB.js';
import {MeshBVH} from 'three-mesh-bvh';
import {buildRoute,builds} from './builds.js';
import {skyRoute,marshRoute} from './valley-route.js';
import {hillsRoute,summitRoute} from './hills-route.js';
import {sunsetFollowers,timetable,emerald,sunset,bramble} from './fleet.js';
import {railway} from './play.js';
import {loadScene} from './scenery-fixture.mjs';

test('intro trips are distinct, later worlds draw from a shuffle without repeats',()=>{
 const pick=timetable(()=>.86);
 assert.deepEqual([1,2,3,4].map(pick),[emerald,sunset,bramble,bramble]);
 for(let i=5;i<48;i+=6){
   assert.deepEqual(new Set([i,i+2,i+4].map(pick)),new Set([emerald,sunset,bramble]));
   for(let j=i;j<i+6;j+=2){
     assert.equal(pick(j),pick(j+1));
     assert.notEqual(pick(j),pick(j-1));
   }
 }
});

test('Sunset couplings clear adjacent corners and all four cars roll forward',()=>{
 const vehicles=Array.from({length:4},()=>new Group()),follow=sunsetFollowers(vehicles);
 const pos=new Float64Array(4),previous=new Float64Array(4);
 const hulls=vehicles.map((_,i)=>new OBB(new Vector3(),new Vector3(.059,.067,i?.101:.137)));
 const lines=[skyRoute,marshRoute,hillsRoute,summitRoute];
 for(const space of [{},{scanned:true,x0:-2.75,x1:2.75,z1:3.4}]){
   for(const i of builds.keys()){
     const {path}=buildRoute(i,{scale:.8,glass:0,y:0,boxes:[],space},lines[i%4]);
     previous.fill(-Infinity);
     for(let d=0;d<(i<4?path.length:path.room+1);d+=.009){
       path.pose(vehicles[0],d,.086);
       follow(path,d,pos);
       for(const [j,v] of vehicles.entries()){
         assert.ok(pos[j]>previous[j],path.spec.name+' reversed '+j+' at '+d);
         v.updateMatrix();
         hulls[j].center.set(0,.104,0).applyMatrix4(v.matrix);
         hulls[j].rotation.setFromMatrix4(v.matrix);
         if(j)assert.ok(!hulls[j].intersectsOBB(hulls[j-1]),path.spec.name+' coupling '+j+' at '+d);
       }
       previous.set(pos);
     }
   }
 }
});

test('loaded roof trays fit under the gate beams on both wheelbases',async()=>{
 const gates=await loadScene('Gates'),v=new Group();
 const {path}=buildRoute(0,{scale:.8,glass:0,y:0,boxes:[],space:{}},skyRoute);
 const load=new Box3(new Vector3(-.026,.154,-.026),new Vector3(.026,.204,.026));
 for(const gate of gates.children){
   const bvh=new MeshBVH(gate.geometry);
   for(const base of [.086,.115])for(let d=-.16;d<.16;d+=.005){
     path.pose(v,d+(gate.name==='LR_Home'?0:path.room),base);
     v.updateMatrix();
     assert.ok(!bvh.intersectsBox(load,v.matrix));
   }
 }
});

test('shutter swaps one train at a time and the two new roof trays carry guests through the window',async()=>{
 const [engine,windroot,gateModel,scenery,marshModel,coachModel,brambleModel,cab,trailer,waystops]=await Promise.all(
   ['emerald-express','Windroot','Gates','Wayside','LanternMarsh','LanternCoach','Bramble','SunsetCab','SunsetTrailer','Waystops'].map(loadScene));
 const head=new Group();head.position.set(0,.2,1.15);
 const game=railway({head,windroot,gateModel,scenery,marshModel,coachModel,models:{bramble:brambleModel,cab,trailer},waystops,
   group:new Group(),PW:1.1,PH:.66,room:{glassZ:0},painting:new Texture(),billows:new Texture()},
   engine,{tone(){},noise(){},success(){}});
 const {state,root}=game;
 function tick(p){
   const palm=p?.clone().multiplyScalar(root.scale.x).add(root.position);
   const train=state.train,phase=state.phase;
   game.update(1/30,palm?[{id:'right',hand:true,shape:{palm}}]:[]);
   if(state.train!==train)assert.equal(phase,'shutter');
 }
 function until(predicate){
   for(let i=0;i<3000&&!predicate();i++)tick();
   assert.ok(predicate(),state.phase+' '+game.encounter);
 }
 for(const [index,name] of [emerald,sunset,bramble].entries()){
   assert.equal(state.train,name);
   const visible=[];
   root.traverseVisible(o=>{if(['SunsetCab','SunsetTrailer','Bramble','LanternCoach','Crystal Wagon'].includes(o.name))visible.push(o)});
   assert.deepEqual(visible.map(o=>o.name),[['Crystal Wagon','LanternCoach'],['SunsetCab','SunsetTrailer','SunsetTrailer','SunsetTrailer'],['Bramble']][index]);
   if(index===1)assert.equal(visible[1].geometry,visible[3].geometry);
   for(const p of game.points)if(state.phase==='build')tick(p);
   if(index){
     until(()=>game.encounter==='invite');
     const guest=root.getObjectByName(index===1?'Pippin':'Fleece');
     const start=guest.position.clone();
     tick(start);
     start.y+=.052;
     tick(start);
     if(index===1)for(let j=1;j<=8;j++)tick(start.clone().lerp(game.receiver.position,j/9).setY(start.y+.03));
     until(()=>game.encounter==='ride');
     until(()=>game.receiver.position.z<0);
     const seat=new Vector3(0,.154,0).applyQuaternion(game.receiver.quaternion).add(game.receiver.position);
     assert.ok(guest.position.distanceTo(seat)<.008);
     assert.ok(new Box3().setFromObject(guest,true).max.y<root.position.y+.208*root.scale.x);
     until(()=>game.encounter==='done');
   }
   until(()=>state.round===index+2&&state.phase==='build');
 }
 game.dispose();
});
