import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Texture,Vector3} from 'three';
import {crossing,horizon,straight} from './tide-route.js';
import {radius} from './valley-route.js';
import {tide} from './tide.js';
import {route,hitch,journeys} from './route.js';

test('Glasswater has two straight leads and hides the whole train before turning',()=>{
 for(let i=0;i<=100;i++){
   const d=horizon*i/100;
   assert.ok(crossing.at(d).distanceTo(new Vector3(radius,0,-d))<1e-8);
   assert.ok(crossing.at(crossing.length-d).distanceTo(new Vector3(-radius,0,-d))<1e-8);
 }
 for(let s=straight;s<crossing.length-straight;s+=.003)
   assert.ok(crossing.at(s).z< -horizon);
 for(const i of journeys.keys()){
   const path=route(i,null,crossing);
   assert.ok(path.at(path.drop-hitch).z+.13< -horizon);
   assert.ok(path.at(path.drop).z+.18< -horizon);
 }
});

test('water, timber and lanterns share three batches, lamps only glow after daylight',()=>{
 const root=new Group(),sky=new Texture(),sea=tide(root,1.4,.78,-.269,sky);
 assert.equal(root.children.length,3);
 assert.equal(root.getObjectByName('Glasswater').material.map,sky);
 const lights=[],glow=(...p)=>lights.push(p);
 sea.update(.016,0,glow,new Vector3());
 assert.equal(lights.length,0);
 assert.equal(sea.glass.material.emissive.r,0);
 sea.update(.016,1,glow,new Vector3());
 assert.equal(lights.length,12);
 assert.ok(lights.every(([x,y,z])=>Math.abs(x)>radius+.085&&y>0&&z<0&&z> -horizon));
 assert.ok(sea.glass.material.emissive.r>1);
});
