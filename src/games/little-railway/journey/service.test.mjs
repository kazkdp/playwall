import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,Group,Texture,Vector3} from 'three';
import {bookings,exchange} from './service.js';
import {wave,greeting} from './greetings.js';
import {loadScene} from './scenery-fixture.mjs';
import {railway} from './play.js';

const car=()=>({seats:[true,false].map(occupied=>({occupied,colour:new Color()}))});

test('boarding, alighting and empty platforms preserve occupancy between calls',()=>{
 const riders=car(),book=bookings(()=>.88);
 const first=book(riders,'Lantern Marsh',3);
 assert.equal(first.kind,'board');
 exchange(first,.9);
 assert.equal(first.seat.occupied,false);
 exchange(first,2.5);
 assert.equal(first.seat.occupied,true);
 const second=book(riders,'Lantern Marsh',4);
 assert.notEqual(first.seat,second.seat);
 assert.notDeepEqual(first.profile,second.profile);
 assert.equal(first.seat.occupied,true);
 assert.equal(book(riders,'Starfall Summit',7).kind,'quiet');
 assert.equal(book(car(),'Starfall Summit',7).kind,'board');
 assert.equal(book(undefined,'Windroot',2).kind,'quiet');
 const next=car(),alight=bookings(()=>.37)(next,'Honeywind Hills',5);
 assert.equal(alight.kind,'alight');
 exchange(alight,-2);
 assert.equal(alight.seat.occupied,true);
 exchange(alight,.5);
 assert.equal(alight.seat.occupied,false);
 assert.equal(bookings(()=>.13)(car(),'Honeywind Hills',5).kind,'quiet');
});

const hand=(x,id='right',curl=0)=>({id,hand:true,shape:{palm:new Vector3(x,0,.5),curl}});
const stroke=[0,.03,.066,.074,.041,.009];

test('a wave needs a reversal by one open hand without tracking jumps',()=>{
 for(const samples of [
   stroke.map(x=>hand(x,'left',.86)),
   stroke.map((x,i)=>hand(x,i<3?'left':'right')),
   [0,.04,.08,.09,.15,.18].map(x=>hand(x)),
   [0,.03,.06,.28,.24,.2].map(x=>hand(x)),
   [hand(0),hand(.03),hand(.08),null,null,null,null,hand(.04),hand(0)]
 ]){
   const detect=wave();
   for(const h of samples)assert.equal(detect(h?[h]:[],.04),undefined);
 }
 for(const tracked of [true,false]){
   const detect=wave();
   const read=x=>tracked?hand(x):{hand:false,x,y:0,z:.5,id:'left'};
   assert.ok(stroke.some(x=>detect([read(x)],.04)));
 }
});

test('only an occupied passing car can answer, at most once in a lap',()=>{
 const frame=new Group(),seat={role:0,occupied:false,greet:0};
 const respond=greeting({cars:[{frame,seats:[seat]}]},new Group());
 const ask=()=>stroke.some(x=>respond([hand(x)],.04));
 assert.equal(ask(),false);
 seat.occupied=true;
 assert.equal(ask(),false);
 frame.position.z=.5;
 assert.equal(ask(),true);
 for(let i=0;i<12;i++)respond([],.04);
 assert.ok(seat.greet>.95);
 for(let i=0;i<48;i++)respond([],.04);
 ask();assert.equal(seat.greet,0);
});

test('the Windroot reunion completes with an empty seat and no player input after construction',async()=>{
 const [engine,coachModel,cab,trailer]=await Promise.all(
   ['emerald-express','LanternCoach','SunsetCab','SunsetTrailer'].map(loadScene));
 const game=railway({coachModel,group:new Group(),PW:1.1,PH:.66,room:{glassZ:0},
   painting:new Texture(),billows:new Texture(),loadTrain:async()=>({cab,trailer})},
   engine,{tone(){},noise(){},success(){}});
 const {root,state}=game;
 await game.previewRoute(2);
 for(const point of game.points){
   if(state.phase!=='build')break;
   const palm=point.clone().multiplyScalar(root.scale.x).add(root.position);
   game.update(1/30,[{id:'right',hand:true,shape:{palm}}]);
 }
 const riders=root.getObjectByName('Travellers'),guest=root.getObjectByName('Alighting passenger');
 const greeter=root.getObjectByName('Waiting at the halt'),hearth=root.getObjectByName('Windroot neighbour').userData.power;
 let onBoard,met=false,home=false;
 for(let i=0;i<2900&&state.round===2;i++){
   game.update(1/30,[]);
   assert.equal(game.encounter,undefined);
   if(state.phase==='lap')onBoard=riders.count;
   if(guest.visible&&greeter.visible){
     met=true;
     assert.equal(riders.count,onBoard-2); // a single seat, seen through both sides
     assert.equal(hearth.value,0);
   }
   if(hearth.value===1){
     assert.ok(met&&!guest.visible&&!greeter.visible);
     home=true;
   }
   if(state.phase==='shutter')break;
 }
 assert.ok(home);
 assert.equal(state.phase,'shutter');
 assert.equal(state.waved,false);
 game.dispose();
});
