import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Texture} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync} from 'node:fs';
import {railway} from './play.js';
// Exercise the scene and the state machine without WebGL or XR.
test('build and complete five whole circuits with one train',async()=>{
 const bytes=readFileSync(new URL('../model/emerald-express.glb',import.meta.url));
 const engine=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene;
 let whistles=0;
 const stage=new Group(),sound={tone(o){if(o.f2===466)whistles++},noise(){},success(){}};
 const game=railway({painting:new Texture(),PW:1.1,PH:.66,group:stage,room:{glassZ:-.018},space:()=>({scanned:true,z1:2})},engine,sound);
 const tick=(hands=[])=>game.update(1/60,hands);
 const sweepAll=()=>{
   for(const p of game.points)tick([{id:'left',hand:true,shape:{palm:p.clone().multiplyScalar(game.root.scale.x).add(game.root.position)}}]);
 };
 for(let round=1;round<=5;round++){
   for(let j=0;j<2000&&!['build','bridge'].includes(game.state.phase);j++)tick();
   if(round>=3){
     assert.equal(game.state.phase,'bridge');
     assert.equal(game.state.built,0);
     assert.equal(game.points.length,round===3?7:9);
     sweepAll();
     assert.equal(game.state.beams,round===3?7:9);assert.equal(game.state.phase,'settle');
     for(let i=0;i<90;i++)tick();
   }
   assert.equal(game.state.phase,'build');assert.equal(game.state.round,round);
   for(let i=0;i<15;i++)tick();
   assert.equal(Math.abs(engine.getObjectByName('BrakeRF').rotation.x),0);
   sweepAll();
   assert.equal(game.state.phase,'fasten');
   for(let i=0;i<120&&game.state.phase==='fasten';i++)tick();
   assert.equal(game.state.phase,'gold');
   const prev=engine.position.clone(),axle=engine.getObjectByName('FrontAxle');
   const orientation=axle.quaternion.clone();
   const stops=[],boarding=new Set(),unloading=new Set();
   let phase='gold';
   for(let j=0;j<2000&&!['build','bridge'].includes(game.state.phase);j++){
    tick();assert.ok(prev.distanceTo(engine.position)<.01);prev.copy(engine.position);
    assert.ok(orientation.angleTo(axle.quaternion)<.22,'wheel phase is continuous at the station');
    orientation.copy(axle.quaternion);
    const state=game.state;
    if(state.phase!==phase){phase=state.phase;stops.push(phase)}
    if(phase==='boarding'||phase==='unloading'){
      const sign=phase==='boarding'?-1:1;
      const car=engine.parent.children[1];
      assert.ok(Math.abs(car.position.x-sign*.36)<1e-6);
      assert.ok(Math.abs(car.position.z-.17)<1e-6);
      (sign<0?boarding:unloading).add(state.aboard);
    }
    if(phase==='lap')assert.equal(state.aboard,4);
    if(phase==='return')assert.equal(state.aboard,0);
   }
   assert.deepEqual(stops,['approach','boarding','lap','unloading','return',round>=2&&round<5?'bridge':'build']);
   assert.deepEqual([...boarding],[0,1,2,3,4]);
   assert.deepEqual([...unloading],[4,3,2,1,0]);
   assert.equal(whistles,2*round);
   assert.equal(game.state.round,round+1);assert.equal(game.state.built,0);
   game.root.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.count<=o.instanceMatrix.count)});
 }
 game.dispose();
});
