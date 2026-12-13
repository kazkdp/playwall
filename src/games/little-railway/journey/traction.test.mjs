import test from 'node:test';
import assert from 'node:assert/strict';
import {travel,exhaust,journeyMotion,speedFor} from './traction.js';
import {REV} from '../model/motion.js';
import {route} from './route.js';

test('smooth starts, cruise and exact stops across frame rates and all routes',()=>{
 for(const length of [1.73,...[0,1,2,3,4].map(extra=>route(extra).length)]){
   const duration=length/.42+(1.35+1.12)/2;
   for(const fps of [30,72,90,120]){
     let before=0,peak=0;
     for(let i=1;i<=Math.ceil(duration*fps);i++){
       const at=travel(i/fps,length),speed=(at-before)*fps;
       assert.ok(speed>=0&&speed<=.42000001);
       if(i===1||i===Math.ceil(duration*fps))assert.ok(speed<.001);
       before=at;peak=Math.max(peak,speed);
     }
     assert.equal(before,length);
     assert.ok(peak>.41999);
   }
 }
});
test('four beats per turn across zero, no lost beats on a long frame or extra beats at rest',()=>{
 const beats=[];
 function emit(beat,fraction){
   assert.ok(fraction>0&&fraction<=1);
   beats.push(beat);
 }
 exhaust(-REV,-REV/4,emit);
 exhaust(-REV/4,0,emit);
 exhaust(0,0,emit);
 exhaust(0,REV,emit);
 assert.deepEqual(beats,[1,2,3,0,1,2,3,0]);
});

test('only the miniature railway runs at half speed',()=>{
 for(const [phase,a,b] of [['approach',-.183,4],['lap',2,8],['return',8,18]]){
   const move=journeyMotion(phase,a,b,5);
   const speed=speedFor(phase);
   for(let t=.1;t<30;t+=.1){
     const s=move(t),p=a+s;
     if(s<speed||b-p<speed||Math.abs(p)<.02||Math.abs(p-5)<.02)continue;
     const ratio=(move(t+.001)-s)/(.001*speed);
     assert.ok(Math.abs(ratio-(p<0||p>5?.5:1))<1e-7);
   }
 }
});
