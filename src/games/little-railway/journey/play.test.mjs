import {loadScene} from './scenery-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Texture,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync} from 'node:fs';
import {railway} from './play.js';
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
 const wagon=root.getObjectByName('Crystal Wagon');
 const [lead,tail]=root.getObjectsByProperty('name','Lantern Coach');
 assert.equal(lead.getObjectByName('LanternCoach').geometry,tail.getObjectByName('LanternCoach').geometry);
 assert.ok(tail.getObjectByName('LanternCoach'));
 const axles=tail.children.filter(o=>o.isGroup&&o.position.y===.021);
 assert.equal(axles.length,2);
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
   for(let n=0;n<3000&&state.phase!=='build';n++){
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
   for(let i=0;i<600&&game.state.phase==='build';i++)game.update(1/60,[]);
   assert.equal(game.state.built,built);
   for(const p of game.points)if(game.state.phase==='build')finger(p);
 }
 assert.equal(game.state.phase,'fasten');
 for(let i=0;i<240&&game.state.phase!=='lap';i++)game.update(1/60,[]);
 assert.equal(game.state.phase,'lap');
 game.dispose();
});

test('seated strokes build the high bridge in stages and pause when the hand stops',async()=>{
 const head=new Group();
 head.position.set(0,.24,1.6);
 const game=railway({group:new Group(),head,PW:1.1,PH:.66,painting:new Texture(),billows:new Texture(),
   room:{glassZ:0}},await loadScene('emerald-express'),{tone(){},noise(){},success(){}});
 game.previewRoute(6);
 const sample=x=>game.update(1/60,[{id:'left',hand:true,shape:{palm:new Vector3(x,-.08,1.24)}}]);
 for(let i=0;i<90;i++)sample(-.105);
 assert.equal(game.state.built,0);
 for(let i=0;i<21;i++)sample(-.105+i*.01);
 const partial=game.state.built;
 assert.ok(partial>0&&partial<game.state.total/4);
 for(let i=0;i<660;i++)game.update(1/60,[]);
 assert.equal(game.state.phase,'build');
 assert.equal(game.state.built,partial);
 for(let i=0;i<400&&game.state.phase==='build';i++)sample(.15*Math.sin(i*.14));
 assert.equal(game.state.phase,'fasten');
 assert.equal(game.state.built,game.state.total);
 assert.equal(game.state.beams,game.state.beamCount);
 game.dispose();
});
