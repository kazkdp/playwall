import {loadScene} from './scenery-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Texture,Vector3,Matrix4} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync} from 'node:fs';
import {railway} from './play.js';
import {capacity,loader} from './cargo.js';
import {RADIUS} from '../model/motion.js';
import {speedFor} from './traction.js';
import {berthX,extension,stationRise} from './valley-route.js';
import {berthZ} from './station.js';
// Exercise the scene and the state machine without WebGL or XR.
for(const width of [null,2.75])test('eight complete freight journeys with '+(width?'wide room':'compact fallback'),async()=>{
 const bytes=readFileSync(new URL('../model/emerald-express.glb',import.meta.url));
 const engine=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene;
 let whistles=0;
 const stage=new Group(),sound={tone(o){if(o.f2===466)whistles++},noise(){},success(){}};
 const [windroot,gateModel,scenery,marshModel]=await Promise.all(['Windroot','Gates','Wayside','LanternMarsh'].map(loadScene));
 const seen=new Set();
 const game=railway({mineStop:true,marshModel,windroot,gateModel,scenery,painting:new Texture(),billows:new Texture(),PW:1.1,PH:.66,group:stage,room:{glassZ:-.018},space:()=>({scanned:true,z1:2,x0:width?-width:undefined,x1:width??undefined})},engine,sound);
 const tick=(hands=[])=>game.update(1/60,hands);
 const car=stage.getObjectByName('Crystal Wagon'),gems=stage.getObjectByName('Sun crystals');
 const matrix=new Matrix4(),pos=new Vector3();
 const swipe=(offset,id='left')=>{
   const palm=game.trayCentre.clone();palm.x+=offset;
   return [{id,assist:true,hand:true,shape:{palm:palm.multiplyScalar(game.root.scale.x).add(game.root.position)}}];
 };
 assert.equal(game.state.phase,'build');
 const sweepAll=()=>{
   const phase=game.state.phase;
   for(const p of game.points)if(game.state.phase===phase)tick([{id:'left',hand:true,shape:{palm:p.clone().multiplyScalar(game.root.scale.x).add(game.root.position)}}]);
 };
 for(let round=1;round<=8;round++){
   assert.equal(game.state.world,Math.floor((round-1)/2)%2?'Lantern Marsh':'Windroot');
   assert.equal(stage.getObjectByName('Lantern Marsh').visible,game.state.world==='Lantern Marsh');
   assert.equal(stage.getObjectByName('Windroot').visible,game.state.world==='Windroot');
   assert.ok(engine.position.z<-.155 && car.position.z<-.11);
   assert.equal(game.state.deliveries,round-1);
   assert.equal(game.state.cargo,0);
   if(round>=3){
     assert.equal(game.state.phase,'bridge');
     assert.equal(game.state.built,0);
     assert.equal(game.points.length,game.state.beamCount);
     sweepAll();
     assert.equal(game.state.beams,game.state.beamCount);assert.equal(game.state.phase,'settle');
     for(let i=0;i<130;i++)tick();
   }
   assert.equal(game.state.phase,'build');assert.equal(game.state.round,round);
   for(let i=0;i<15;i++)tick();
   assert.equal(Math.abs(engine.getObjectByName('BrakeRF').rotation.x),0);
   sweepAll();
   assert.equal(game.state.phase,'fasten');
   for(let i=0;i<120&&game.state.phase==='fasten';i++)tick();
   assert.equal(game.state.phase,'gold');
   for(const part of scenery.children){
     const instances=stage.getObjectByName('Wayside '+part.name.slice(3));
     assert.ok(instances.count<=instances.instanceMatrix.count);
     if(instances.count)seen.add(part.name);
   }
   if(round===8)for(const key of ['Pendant','Crown','Bell','Sock'])assert.ok(seen.has('LR_'+key));
   const prev=engine.position.clone(),axle=engine.getObjectByName('FrontAxle');
   const orientation=axle.quaternion.clone();
   const stops=[],loading=new Set(),unloading=new Set();
   let wait=0,inside=0;
   let phase='gold';
   for(let j=0;j<7200&&!['build','bridge'].includes(game.state.phase);j++){
    let hands=[];
    if(game.state.phase==='loading'){
      wait++;
      if(wait<60)hands=swipe(-.09);
      if(wait===60)assert.equal(game.state.released,0);
      if(wait>=60 && wait<=65)hands=swipe(-.09+(wait-60)*.012);
      if(wait===160)assert.equal(game.state.cargo,2);
      if(wait>=160 && wait<=170)hands=swipe(-.04+(wait-160)*.013,'right');
    }
    const maxStep=speedFor(phase)/60;
    tick(hands);
    if(engine.position.z<0 && ['lap','unloading','celebrate','return'].includes(phase))inside+=1/60;
    // Bound both displacement and rotation by the commanded cruise speed.
    // The rigid axle chord can move slightly faster than its midpoint in bends.
    assert.ok(prev.distanceTo(engine.position)<maxStep*1.02);
    prev.copy(engine.position);
    assert.ok(orientation.angleTo(axle.quaternion)<=maxStep/RADIUS+1e-6);
    orientation.copy(axle.quaternion);
    const state=game.state;
    if(state.phase!==phase){phase=state.phase;stops.push(phase)}
    if(phase==='loading'){
      assert.ok(Math.abs(car.position.z-game.portalCentre.z+.09)<1e-7);
      assert.ok(car.position.x-game.portalCentre.x>=.289 && car.position.x-game.portalCentre.x<=.491);
      assert.equal(gems.count,capacity);
      loading.add(state.cargo);
    }
    if(phase==='lap'){
      assert.equal(state.cargo,capacity);
      assert.equal(gems.count,capacity);
      for(let i=0;i<capacity;i++){
        gems.getMatrixAt(i,matrix);
        pos.setFromMatrixPosition(matrix).sub(car.position).applyQuaternion(car.quaternion.clone().invert());
        assert.ok(Math.abs(pos.y-.079)<1e-6 && Math.abs(pos.x)<.03 && Math.abs(pos.z)<.06);
      }
    }
    if(phase==='unloading'){
      assert.ok(Math.abs(car.position.x-berthX)<1e-6 && Math.abs(car.position.z-berthZ+extension)<.006 && Math.abs(car.position.y-stationRise)<.001);
      assert.equal(state.cargo+state.unloaded,capacity);
      assert.equal(gems.count,state.cargo);
      unloading.add(state.unloaded);
    }
    if(phase==='celebrate'||phase==='return'){
      assert.equal(state.cargo,0);
      assert.equal(gems.count,0);
      assert.equal(state.unloaded,capacity);
      assert.equal(state.deliveries,round);
    }
   }
   assert.ok(inside>40,'inside time '+inside);
   assert.deepEqual(stops,['approach','loading','lap','unloading','celebrate','return',...(round%2===0?['shutter']:[]),round>=2&&round<8?'bridge':'build']);
   assert.deepEqual([...loading],[0,1,2,3,4,5,6]);
   assert.deepEqual([...unloading],[0,1,2,3,4,5]);
   assert.equal(whistles,3*round);
   assert.equal(game.state.round,round+1);assert.equal(game.state.built,0);
   game.root.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.count<=o.instanceMatrix.count)});
 }
 game.dispose();
});

test('no free loads on tracking loss, teleport, hand swap or paused frame',()=>{
 const sweep=loader(new Vector3());
 const step=(x,id='left',dt=.016)=>sweep.step([{id,p:new Vector3(x,0,0)}],null,1,dt);
 assert.equal(step(-.12),0);
 assert.equal(step(.12),0);
 sweep.step([],null,1,.016);
 assert.equal(step(0),0);
 assert.equal(step(.1,'right'),0);
 assert.equal(step(0,'right',.33),0);
 assert.equal(step(.06,'right'),2);
 sweep.reset();
 assert.equal(step(.06,'right'),0);
});

test('repeated short strokes at comfortable reach can operate a distant mine',()=>{
 const sweep=loader(new Vector3(-.6,.3,.5)),eye=new Vector3(0,.6,1.4);
 let count=0;
 for(let i=0;i<12;i++)
   count=sweep.step([{id:'left',p:new Vector3(.04*(i%2),.32,1)}],eye,1,1/72);
 assert.equal(count,capacity);
});

test('a slow sweep counts while small tracking jitter does not',()=>{
 const sweep=loader(new Vector3());
 const sample=x=>sweep.step([{id:'palm',p:new Vector3(x,0,0)}],null,1,1/90);
 for(let i=0;i<360;i++)assert.equal(sample(.002*Math.sin(i)),0);
 for(let i=0;i<145;i++)sample(i*.001);
 assert.equal(sample(.145),capacity);
});

test('a yawed wall uses the starting headset height and stays locked after a lean',async()=>{
 const bytes=readFileSync(new URL('../model/emerald-express.glb',import.meta.url));
 const engine=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene;
 const stage=new Group(),head=new Group();
 stage.position.set(.8,1.36,-.7);
 stage.rotation.y=.56;
 head.position.copy(stage.localToWorld(new Vector3(.04,.24,.79)));
 const game=railway({head,group:stage,PW:1.1,PH:.66,painting:new Texture(),billows:new Texture(),
   room:{glassZ:-.018},space:()=>({scanned:true,z1:2.4})},engine,{tone(){},noise(){},success(){}});
 const anchor=game.root.getObjectByName('LR_IslandAnchor');
 const start=anchor.getWorldPosition(new Vector3());
 assert.ok(Math.abs(head.position.y-game.root.getWorldPosition(new Vector3()).y-.478)<1e-6);
 assert.ok(Math.abs(head.position.y-start.y-.334)<1e-6);
 head.position.add(new Vector3(.36,-.32,.15));
 game.update(1/60,[]);
 assert.ok(start.equals(anchor.getWorldPosition(new Vector3())));
 game.dispose();
});

import {builds} from './builds.js';

test('sweep all fourteen blueprints with no scan, run through all four worlds and wrap',async()=>{
 const [engine,windroot,gateModel,scenery,marshModel,coachModel]=await Promise.all(
   ['emerald-express','Windroot','Gates','Wayside','LanternMarsh','LanternCoach'].map(loadScene));
 const stage=new Group();
 let whistles=0;
 const skies={painting:new Texture(),billows:new Texture(),daySky:new Texture(),hillSky:new Texture()};
 const released=[];
 for(const [key,texture] of Object.entries(skies))texture.addEventListener('dispose',()=>released.push(key));
 const game=railway({windroot,gateModel,scenery,marshModel,coachModel,group:stage,PW:1.1,PH:.66,
   room:{glassZ:0},...skies},
   engine,{tone(o){if(o.f2===466)whistles++},noise(){},success(){}});
 const {state,root}=game;
 const tail=root.getObjectByName('Lantern Coach'),wagon=root.getObjectByName('Crystal Wagon');
 assert.ok(tail.getObjectByName('LanternCoach'));
 const axles=tail.children.filter(o=>o.isGroup&&o.position.y===.021);
 assert.equal(axles.length,2);
 assert.equal(game.hall,undefined);
 assert.equal(stage.getObjectByName('Sun crystals'),undefined);
 const tick=(p)=>game.update(1/30,p?[{id:'left',shape:{palm:p.clone().multiplyScalar(root.scale.x).add(root.position)}}]:[]);
 function swipe(){
   const phase=state.phase;
   for(const p of game.points){
     if(state.phase!==phase)break;
     tick(p);
   }
 }
 for(const [i,recipe] of builds.entries()){
   assert.equal(state.round,i+1);
   assert.equal(state.route.name,recipe.name);
   const worlds=['Windroot','Lantern Marsh','Honeywind Hills','Starfall Summit'];
   assert.equal(state.world,worlds[Math.floor(i/2)%worlds.length]);
   for(const name of worlds)assert.equal(root.getObjectByName(name).visible,state.world===name);
   assert.equal(state.planner.mode,'compact');
   assert.equal(state.phase,'build');
   if(recipe.bridge){
     const points=game.points;
     assert.equal(state.beams,0);
     tick(points[0]);
     assert.equal(state.beams,0);
     let partial=false;
     for(const p of points.slice(1)){
       if(state.phase!=='build')break;
       tick(p);
       if(state.beams>0&&state.beams<state.beamCount)partial=true;
     }
     assert.ok(partial,'bays attach progressively during the sweep');
     assert.equal(state.beams,state.beamCount);
   }else swipe();
   assert.equal(state.phase,'fasten');
   const phases=new Set();
   for(let n=0;n<3000&&!['bridge','build'].includes(state.phase);n++){
     phases.add(state.phase);
     tick();
     const spacing=tail.position.distanceTo(wagon.position);
     assert.ok(spacing>.22&&spacing<.34,'coach coupling '+spacing);
     assert.equal(axles[0].rotation.x,axles[1].rotation.x);
   }
   assert.deepEqual([...phases],['fasten','gold','lap','return',...(i%2?['shutter']:[])]);
   assert.equal(state.round,i+2);
   assert.equal(whistles,i+1);
   root.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.count<=o.instanceMatrix.count)});
 }
 assert.equal(state.route.name,builds[0].name);
 assert.equal(released.length,0);
 game.dispose();
 assert.deepEqual(released.sort(),Object.keys(skies).sort());
});

for(const obstructed of [false,true])test('live world and playable tracks with '+(obstructed?'blocked gates':'flush wall mesh'),async()=>{
 const engine=await loadScene('emerald-express'),stage=new Group(),head=new Group();
 head.position.set(0,.24,1.5);
 const boxes=[{min:[-3,-1,-.08],max:[3,1,obstructed?.4:.03]}];
 const game=railway({group:stage,head,PW:1.1,PH:.66,painting:new Texture(),billows:new Texture(),
   space:()=>({scanned:true,x0:-2,x1:2,z1:2}),room:{glassZ:0,furniture:()=>boxes}},
   engine,{tone(){},noise(){},success(){}});
 assert.equal(game.state.phase,'build');
 assert.equal(game.state.planner.fallback,obstructed);
 assert.equal(game.state.planner.rejected.length,obstructed?14:0);
 assert.equal(engine.parent.visible,true);
 assert.ok(game.points.length>0);
 const batches=[];
 game.root.traverseVisible(o=>{if(o.isInstancedMesh&&o.count>0)batches.push(o)});
 assert.ok(batches.some(o=>o.geometry.parameters?.width===.0053),'interior rails');
 assert.ok(batches.some(o=>o.geometry.parameters?.width===.009&&o.count===game.points.length*2),'blue guides');
 game.previewRoute(3);
 const koi=stage.getObjectByName('Koi').instanceMatrix;
 const resting=koi.array.slice();
 for(let i=0;i<60;i++)game.update(1/60,[]);
 assert.notDeepEqual(koi.array,resting);
 game.previewRoute(1);
 const seeds=stage.getObjectByName('Winged seeds').instanceMatrix;
 const before=seeds.array.slice();
 for(let i=0;i<60;i++)game.update(1/60,[]);
 assert.notDeepEqual(seeds.array,before);
 assert.equal(stage.getObjectByName('Swallows').visible,false);
 // Casual chest motion cannot paint a route even when the gate is blocked.
 const chest=x=>game.update(1/60,[{id:'left',shape:{palm:new Vector3(x,-.08,1.2)}}]);
 for(let i=0;i<300;i++)chest(.02*Math.sin(i*.45));
 assert.equal(game.state.built,0);
 if(obstructed){
   for(let i=0;i<300&&game.state.phase==='build';i++)chest(.15*Math.sin(i*.25));
 }else{
   const finger=p=>game.update(1/60,[{id:'left',hand:true,shape:{palm:new Vector3(0,-.08,1.2),
     tip:p.clone().multiplyScalar(game.root.scale.x).add(game.root.position)}}]);
   for(const p of game.points.slice(0,4))finger(p);
   const built=game.state.built;
   assert.ok(built>0&&built<game.state.total);
   for(let i=0;i<420&&game.state.phase==='build';i++)game.update(1/60,[]);
   assert.equal(game.state.built,game.state.total);
 }
 assert.equal(game.state.phase,'fasten');
 for(let i=0;i<240&&game.state.phase!=='lap';i++)game.update(1/60,[]);
 assert.equal(game.state.phase,'lap');
 game.dispose();
});

test('one short sweep starts the full track from a seat, including the high bridge',async()=>{
 const head=new Group();
 head.position.set(0,.24,1.6);
 const game=railway({group:new Group(),head,PW:1.1,PH:.66,painting:new Texture(),billows:new Texture(),
   room:{glassZ:0}},await loadScene('emerald-express'),{tone(){},noise(){},success(){}});
 game.previewRoute(6);
 const sample=x=>game.update(1/60,[{id:'left',hand:true,shape:{palm:new Vector3(x,-.08,1.24)}}]);
 for(let i=0;i<90;i++)sample(-.105);
 assert.equal(game.state.built,0);
 for(let i=0;i<21;i++)sample(-.105+i*.01);
 assert.ok(game.state.built>0);
 for(let i=0;i<400&&game.state.phase==='build';i++)game.update(1/60,[]);
 assert.equal(game.state.phase,'fasten');
 assert.equal(game.state.built,game.state.total);
 assert.equal(game.state.beams,game.state.beamCount);
 game.dispose();
});
