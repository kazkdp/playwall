import test from 'node:test';
import assert from 'node:assert/strict';
import {collar,cavern,gate,depth} from './cavern.js';
import {Group,Vector3,Matrix4} from 'three';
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
   const end=mine.portalCentre.clone().add(outlet);
   assert.ok(Math.hypot(end.x-car.position.x,end.z-car.position.z)<1e-6);
   assert.ok(end.y-car.position.y>.22);
   const p=toMine(new Vector3(),-.075,.04,-.062).add(origin);
   const hit=digPoint(p,origin);
   assert.ok(Math.abs(hit.x+.075)<1e-6 && Math.abs(hit.z+.062)<1e-6);
 });
});

test('digging only the left edge leaves the opposite crystals buried',()=>{
 const parent=new Group(),car=new Group();
 const state={phase:'loading'},mine=cargo(parent,car,{tone(){},noise(){}});
 const path=route();
 mine.reset(state,path);
 path.pose(car,path.pickup-hitch,.115);
 const swipe=(x,t)=>mine.load(state,t,[{id:'right',p:toMine(new Vector3(),x,0,-.02).add(mine.trayCentre)}],null,1,1/60);
 for(let i=0;i<32;i++)swipe(i%2?-.092:-.108,i/60);
 assert.equal(state.released,2);
 for(let i=0;i<=20;i++)swipe(-.1+i*.01,1+i/60);
 assert.equal(state.released,capacity);
 assert.ok(state.cargo<capacity);
 assert.ok(mine.load(state,6,[],null,1,1/60));
 assert.equal(state.cargo,capacity);
 // Hold the final loading pose before departure. A counted stone must
 // already be sitting in the wagon, even while the mine is still visible.
 mine.draw(state,6,6,()=>{},1/60,0);
 const gems=parent.getObjectByName('Sun crystals'),matrix=new Matrix4();
 assert.equal(gems.count,capacity);
 for(let i=0;i<capacity;i++){
   gems.getMatrixAt(i,matrix);
   const point=new Vector3().setFromMatrixPosition(matrix).sub(car.position);
   assert.ok(Math.abs(point.y-.079)<1e-5 && Math.hypot(point.x,point.z)<.06);
 }
});

test('the mine keeps a recessed shell and a single animated gallery behind the sand',()=>{
 const parent=new Group();
 collar(parent);
 for(const part of parent.children){
   part.geometry.computeBoundingBox();
   const bounds=part.geometry.boundingBox;
   assert.ok(bounds.min.z+part.position.z>=-.331 && bounds.max.z+part.position.z<=.054);
 }
 const animate=cavern(parent),gallery=parent.getObjectByName('Sunstone depths');
 const {position,glow}=gallery.geometry.attributes;
 assert.equal(position.count,glow.count);
 assert.ok(position.count/3<12000);
 assert.ok(glow.array.some(x=>x>1.9) && glow.array.some(x=>x>0 && x<1.9));
 gallery.geometry.computeBoundingBox();
 assert.ok(Math.abs(gallery.geometry.boundingBox.min.z+depth)<1e-5);
 assert.ok(gallery.geometry.boundingBox.max.z<=-gate+1e-6);
 animate(.125);
 assert.equal(gallery.material.uniforms.time.value,.125);
});
