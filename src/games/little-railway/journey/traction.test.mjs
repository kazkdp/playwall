import test from 'node:test';
import assert from 'node:assert/strict';
import {travel,exhaust} from './traction.js';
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
