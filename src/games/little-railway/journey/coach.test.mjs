import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Matrix3,Vector3} from 'three';
import {OBB} from 'three/addons/math/OBB.js';
import {loadScene} from './scenery-fixture.mjs';
import {builds,buildRoute} from './builds.js';
import {skyRoute,marshRoute} from './valley-route.js';
import {hillsRoute,summitRoute} from './hills-route.js';
import {hitch,coachHitch} from './route.js';
import {followCoach} from './coach.js';

test('the baked coach seats at deck height inside the checked clearance envelope',async()=>{
 const shell=await loadScene('LanternCoach');
 assert.ok(shell.getObjectByName('CoachLights').isMesh);
 const {min,max}=new Box3().setFromObject(shell,true);
 assert.ok(Math.abs(min.y-.05)<1e-6&&max.y<.171);
 assert.ok(min.x>-.064&&max.x<.064&&min.z>-.108&&max.z<.108);
});

test('the sliding drawbar clears inside corners, rolls forward and closes on straight track',()=>{
 const wagon=new Group(),tail=new Group(),follow=followCoach(wagon,tail);
 function bounds(o,x,y,z,h){
   o.updateMatrix();
   return new OBB(new Vector3(0,y,0).applyMatrix4(o.matrix),new Vector3(x,h,z),new Matrix3().setFromMatrix4(o.matrix));
 }
 const lines=[skyRoute,marshRoute,hillsRoute,summitRoute];
 for(const space of [{},{scanned:true,x0:-2.75,x1:2.75,z1:3.4}]){
   for(const i of builds.keys()){
     const {path}=buildRoute(i,{scale:.8,glass:0,y:0,boxes:[],space},lines[i%4]);
     let previous=-Infinity;
     // Include the full scenic loop once per world and every room recipe.
     const end=i<4?path.length:path.room+1;
     for(let d=0;d<end;d+=.005){
       path.pose(wagon,d-hitch,.115);
       const travel=d-coachHitch-follow(path,d);
       assert.ok(travel>previous,'coach reversed at '+d);
       previous=travel;
       const car=bounds(wagon,.060,.064,.103,.027);
       assert.ok(!car.intersectsOBB(bounds(tail,.062,.1035,.102,.0665)),path.spec.name+' at '+d);
     }
     // The first 200 mm of some room approaches are already banking.
     // At the glass both trailing axles still occupy the straight exit.
     path.pose(wagon,0,.115);
     assert.equal(follow(path,hitch),0);
   }
 }
});
