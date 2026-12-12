import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {sandBed,toMine, digPoint, outlet} from './mine.js';
import {cargo,capacity} from './cargo.js';
import {route,journeys,hitch} from './route.js';

test('sand cuts stay local, ridges settle and the next load restores the bed',()=>{
 const bed=sandBed(),p=bed.geo.attributes.position,base=p.array.slice();
 const changes=()=>Array.from({length:p.count},(_,i)=>p.getY(i)-base[i*3+1]);
 bed.stroke(-.076,-.05,.031);bed.update(.01);
 const delta=changes();
 assert.ok(Math.min(...delta)<-.026);
 assert.ok(Math.max(...delta)>.006);
 assert.ok(delta.every((d,i)=>p.getX(i)<.025 || d===0));
 bed.update(1.1);
 assert.ok(Math.max(...changes())<.005);
 assert.equal(Math.min(...changes()),Math.min(...delta));
 bed.reset();
 assert.deepEqual(p.array,base);
 bed.geo.dispose();
});

test('angled mine converts a palm back to sand coordinates on every route',()=>{
 const car=new Group(),mine=cargo(new Group(),car,{}),origin=mine.trayCentre;
 journeys.forEach((_,i)=>{
   const path=route(i);
   mine.reset({},path);path.pose(car,path.pickup-hitch,.115);
   const end=origin.clone().add(outlet);
   assert.ok(Math.hypot(end.x-car.position.x,end.z-car.position.z)<1e-6);
   assert.ok(end.y-car.position.y>.22);
   const p=toMine(new Vector3(),-.075,.04,-.062).add(origin);
   const hit=digPoint(p,origin);
   assert.ok(Math.abs(hit.x+.075)<1e-6 && Math.abs(hit.z+.062)<1e-6);
 });
});

test('digging only the left edge leaves the opposite crystals buried',()=>{
 const state={},mine=cargo(new Group(),new Group(),{tone(){},noise(){}});
 mine.reset(state,route());
 const swipe=(x,t)=>mine.load(state,t,[{id:'right',p:toMine(new Vector3(),x,0,-.02).add(mine.trayCentre)}],null,1,1/60);
 for(let i=0;i<32;i++)swipe(i%2?-.092:-.108,i/60);
 assert.equal(state.released,2);
 for(let i=0;i<=20;i++)swipe(-.1+i*.01,1+i/60);
 assert.equal(state.released,capacity);
 assert.ok(state.cargo<capacity);
 assert.ok(mine.load(state,6,[],null,1,1/60));
 assert.equal(state.cargo,capacity);
});
