import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Euler,Texture,Box3,CylinderGeometry,Matrix4} from 'three';
import {OBB} from 'three/addons/math/OBB.js';
import {MeshBVH} from 'three-mesh-bvh';
import {halt} from './halt.js';
import {buildRoute,builds} from './builds.js';
import {skyRoute,marshRoute} from './valley-route.js';
import {hillsRoute,summitRoute} from './hills-route.js';
import {assembleTrain,retireTrain,poweredBase,sunsetFollowers,timetable,emerald,sunset,bramble} from './fleet.js';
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
       path.pose(vehicles[0],d,poweredBase);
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

test('two coaches and the loaded rear wagon clear one another on every layout',async()=>{
 const stock=assembleTrain({engine:await loadScene('emerald-express'),coachModel:await loadScene('LanternCoach')});
 const {vehicles,positions}=stock;
 assert.deepEqual(vehicles.slice(1).map(o=>o.name),['Lantern Coach','Lantern Coach','Crystal Wagon']);
 assert.equal(stock.cabins.length,2);
 const hold=new Box3(new Vector3(-.05,.054,-.086),new Vector3(.05,.15,.086));
 for(const item of stock.loads){
   item.geometry.computeBoundingBox();
   assert.ok(hold.containsBox(item.geometry.boundingBox),item.name+' protrudes from the wagon');
 }
 const previous=new Float64Array(4);
 const shells=vehicles.map((o,j)=>new OBB(new Vector3(),new Vector3(j?.064:.069,.067,j?.105:.155)));
 const lines=[skyRoute,marshRoute,hillsRoute,summitRoute];
 for(const space of [{},{scanned:true,x0:-2.75,x1:2.75,z1:3.4}]){
   for(const i of builds.keys()){
     const {path}=buildRoute(i,{scale:.8,glass:0,y:0,boxes:[],space},lines[i%4]);
     previous.fill(-Infinity);
     for(let d=0;d<(i<4?path.length:path.room+1);d+=.012){
       stock.run(path,d,d,()=>{},0);
       for(const [j,v] of vehicles.entries()){
         assert.ok(positions[j]>previous[j],path.spec.name+' reversed '+j);
         v.updateMatrix();
         shells[j].center.set(0,.104,0).applyMatrix4(v.matrix);
         shells[j].rotation.setFromMatrix4(v.matrix);
         if(j)assert.ok(!shells[j].intersectsOBB(shells[j-1]),path.spec.name+' coupling '+j+' at '+d);
         previous[j]=positions[j];
       }
     }
   }
 }
 retireTrain(stock.root);
});

test('Sunset folds stay upright over crests and bends and the rear door meets every halt',async()=>{
 const stock=assembleTrain({cab:await loadScene('SunsetCab'),trailer:await loadScene('SunsetTrailer')});
 const folds=stock.root.getObjectByName('Sunset gangways').geometry.attributes.position;
 const a=new Vector3(),b=new Vector3();
 for(const [j,line] of [skyRoute,marshRoute,hillsRoute,summitRoute].entries()){
   const {path}=buildRoute([1,3,6,12][j],{scale:.8,glass:0,y:0,boxes:[]},line);
   const stop=halt(new Group(),line);
   const at=path.room+stop.seat+stock.door;
   stock.run(path,at,at,()=>{},0);
   assert.ok(stock.vehicles[3].position.distanceTo(line.at(stop.seat))<.001);
   for(let d=0;d<path.length;d+=.028){
     stock.run(path,d,d,()=>{},0,1/72,.55);
     // The vertical edges on every pleat and the bars below must point up.
     for(let i=0;i<folds.count;i+=4){
       a.fromBufferAttribute(folds,i);
       b.fromBufferAttribute(folds,i+3).sub(a).normalize();
       assert.ok(b.y>.92,'fold flipped at '+d);
     }
   }
 }
 retireTrain(stock.root);
});

test('rotating tyres clear the sculpted skirts at full suspension travel',async()=>{
 const [tram,cab,trailer]=await Promise.all(['Bramble','SunsetCab','SunsetTrailer'].map(loadScene));
 // Enclose the full rotating tyre with 1.5 mm radial clearance. Check
 // entire triangles, including apron faces that span the axle stations.
 const tyre=new CylinderGeometry(.0225,.0225,.010,48).rotateZ(Math.PI/2);
 for(const models of [{bramble:tram},{cab,trailer}]){
   const stock=assembleTrain(models);
   for(const [i,frame] of stock.vehicles.slice(0,2).entries()){
     const shell=frame.getObjectByName(i?'SunsetTrailer':models.cab?'SunsetCab':'Bramble');
     const bvh=new MeshBVH(shell.geometry);
     const axles=frame.children.filter(o=>o.name==='Wheelset');
     const span=i?.0575:poweredBase/2;
     assert.deepEqual(axles.map(a=>a.position.z),[-span,span]);
     for(const axle of axles)for(const side of [-1,1])for(const roll of [-.014,0,.014]){
       for(const load of [-1,0,1])for(const ride of [-.00023,.00023]){
         const body=new Matrix4().makeRotationFromEuler(new Euler(-.003*load,0,roll));
         body.setPosition(0,ride,-.00065*load);
         const local=body.invert().multiply(new Matrix4().makeTranslation(.04*side,axle.position.y,axle.position.z));
         assert.ok(!bvh.intersectsGeometry(tyre,local),shell.name+' wheel at '+axle.position.z);
       }
     }
   }
   retireTrain(stock.root);
 }
 tyre.dispose();
});

test('loaded roof trays fit under the gate beams on both wheelbases',async()=>{
 const gates=await loadScene('Gates'),v=new Group();
 const {path}=buildRoute(0,{scale:.8,glass:0,y:0,boxes:[],space:{}},skyRoute);
 const load=new Box3(new Vector3(-.026,.154,-.026),new Vector3(.026,.204,.026));
 for(const gate of gates.children){
   const bvh=new MeshBVH(gate.geometry);
   for(const base of [poweredBase,.115])for(let d=-.16;d<.16;d+=.005){
     path.pose(v,d+(gate.name==='LR_Home'?0:path.room),base);
     v.updateMatrix();
     assert.ok(!bvh.intersectsBox(load,v.matrix));
   }
 }
});

test('shutter covers the whole asynchronous swap and mounts one train at a time',async()=>{
 const [engine,windroot,gateModel,scenery,marshModel,coachModel,brambleModel,cab,trailer]=await Promise.all(
   ['emerald-express','Windroot','Gates','Wayside','LanternMarsh','LanternCoach','Bramble','SunsetCab','SunsetTrailer'].map(loadScene));
 const head=new Group();head.position.set(0,.2,1.15);
 const requests=[];
 function loadTrain(name){
   requests.push(name);
   return Promise.resolve(name===bramble?{bramble:brambleModel}:{cab,trailer});
 }
 const game=railway({head,windroot,gateModel,scenery,marshModel,coachModel,loadTrain,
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
   assert.ok(predicate(),state.phase);
 }
 for(const [index,name] of [emerald,sunset,bramble].entries()){
   assert.equal(state.train,name);
   const mounted=[];
   root.traverse(o=>{if(['SunsetCab','SunsetTrailer','Bramble','LanternCoach','Crystal Wagon'].includes(o.name))mounted.push(o)});
   assert.deepEqual(mounted.map(o=>o.name),[['LanternCoach','LanternCoach','Crystal Wagon'],['SunsetCab','SunsetTrailer','SunsetTrailer','SunsetTrailer'],['Bramble']][index]);
   if(index===1)assert.equal(mounted[1].geometry,mounted[3].geometry);
   for(const p of game.points)if(state.phase==='build')tick(p);
   if(index<2){
     until(()=>requests.length===index+1);
     assert.equal(requests[index],index?bramble:sunset);
     const shutter=root.getObjectByName('Brass and cedar shutter');
     const track=root.getObjectByName('Room track');
     assert.equal(track.visible,false);
     for(let j=0;j<70;j++)tick();
     assert.equal(shutter.material.uniforms.amount.value,1);
     assert.equal(state.train,name);
     assert.equal(state.phase,'shutter');
     await new Promise(resolve=>setImmediate(resolve));
   }
   for(let j=0;j<3000&&state.phase!=='build';j++){
     tick();
     assert.equal(root.getObjectByName('Room track').visible,state.phase!=='shutter');
   }
   assert.equal(state.round,index+2);
   assert.equal(state.phase,'build');
 }
 assert.deepEqual(requests,[sunset,bramble]);
 game.dispose();
});


test('failed swap retains Emerald and a late arrival is released after exit',async()=>{
 const [engine,tram]=await Promise.all(['emerald-express','Bramble'].map(loadScene));
 let resolve,disposals=0;
 const pending=new Promise(done=>{resolve=done});
 const game=railway({group:new Group(),PW:1.1,PH:.66,room:{glassZ:0},
   painting:new Texture(),billows:new Texture(),
   loadTrain:name=>name===sunset?Promise.reject(new Error('Missing cab')):pending},
   engine,{tone(){},noise(){},success(){}});
 await game.previewRoute(2);
 assert.equal(game.state.train,emerald);
 assert.ok(engine.parent);
 tram.getObjectByName('Bramble').geometry.addEventListener('dispose',()=>disposals++);
 const changing=game.previewRoute(3);
 game.dispose();
 resolve({bramble:tram});
 await changing;
 assert.equal(disposals,1);
 assert.equal(game.root.getObjectByName('Rolling stock'),undefined);
});
