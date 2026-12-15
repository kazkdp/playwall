import test from 'node:test';
import assert from 'node:assert/strict';
import {gpuTimer,samplingWindow,performanceMonitor} from './performance.js';

test('display cadence, missed slots and JS/GPU samples use separate clocks',()=>{
 const m=samplingWindow();
 for(const hz of [72,90]){
   let result;
   for(let i=0;i<=hz;i++){
     if(i===5||i===22)continue;
     result=m.frame(1000*i/hz,hz,i===3?20:2,i%5?undefined:6);
   }
   assert.equal(result.fps,hz-2);
   assert.equal(result.lost,2);
   assert.equal(result.missed,hz===72?2:4);
   assert.ok(Math.abs(result.interval-1000/hz)<.001);
   assert.equal(result.js,2);
   assert.equal(result.gpu,6);
 }
});

test('refresh changes, interruptions and unknown rates do not invent missed frames',()=>{
 const m=samplingWindow();
 m.frame(0,90,1);
 m.frame(500,90,1);
 m.clear();
 assert.equal(m.frame(1100,90,1),undefined);
 assert.equal(m.frame(1700,72,1),undefined);
 assert.equal(m.frame(6500,72,1),undefined);
 assert.equal(m.frame(7200,null,1),undefined);
 let result;
 for(let t=7210;t<=8200;t+=10)result=m.frame(t,null,1);
 assert.equal(result.fps,100);
 assert.equal(result.lost,null);
 assert.equal(result.missed,0);
 assert.equal(result.gpu,null);
 assert.equal(performanceMonitor({}),undefined);
 assert.equal(gpuTimer({renderer:{getContext:()=>({getExtension:()=>null})}}),undefined);
});

test('timer never reads pending or disjoint results and releases scene hooks and queries',()=>{
 let ready=false,disjoint=false,created=0,released=0,renders=0,active=false;
 const gl={
   getExtension:()=>({}),isContextLost:()=>false,getParameter:()=>disjoint,
   createQuery:()=>++created,deleteQuery:()=>released++,getQuery:()=>active,
   beginQuery(){assert.equal(active,false);active=true},
   endQuery(){assert.equal(active,true);active=false},
   QUERY_RESULT_AVAILABLE:1, QUERY_RESULT:2,
   getQueryParameter(q,k){
     if(k===1)return ready;
     assert.ok(ready&&!disjoint);
     return 6500000;
   }
 };
 const before=()=>renders++,after=()=>renders++;
 const scene={onBeforeRender:before,onAfterRender:after};
 const timer=gpuTimer({scene,renderer:{getContext:()=>gl}});
 function draw(){scene.onBeforeRender();scene.onAfterRender()}
 timer.poll(0);draw();
 assert.equal(timer.poll(100),undefined);draw();
 assert.equal(created,1);
 ready=true;disjoint=true;
 assert.equal(timer.poll(200),undefined);draw();
 disjoint=false;
 assert.equal(timer.poll(300),6.5);draw();
 assert.equal(created,3);
 timer.dispose();
 assert.equal(released,created);
 assert.equal(renders,8);
 assert.equal(scene.onBeforeRender,before);
 assert.equal(scene.onAfterRender,after);
});
