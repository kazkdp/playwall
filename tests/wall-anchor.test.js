import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeSaved,readSaved,saveWall,clearWall,usablePose,KEY} from '../src/wall/wall-anchor.js';
function storage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
test('empty storage does not imply a saved wall',()=>assert.deepEqual(decodeSaved(null),{kind:'empty'}));
test('round-trip anchor and independent dimensions',()=>{const s=storage();assert.equal(saveWall(s,'anchor-1',1.6,.9),true);assert.deepEqual(readSaved(s),{kind:'saved',handle:'anchor-1',width:1.6,height:.9});assert.equal(clearWall(s),true);assert.equal(readSaved(s).kind,'empty');});
test('corrupt or out-of-range record fails closed',()=>{for(const r of ['bad','{}',JSON.stringify({schema:1,handle:'x',width:99,height:.9}),JSON.stringify({schema:1,handle:'',width:1,height:1})])assert.equal(decodeSaved(r).kind,'invalid');});
test('storage access failure is not a saved anchor',()=>{const s={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};assert.equal(readSaved(s).kind,'unavailable');assert.equal(saveWall(s,'x',1,1),false);assert.equal(clearWall(s),false);});
test('reject emulated and invalid tracking poses',()=>{const good={transform:{position:{x:0,y:1,z:2},orientation:{x:0,y:0,z:0,w:1}}};assert.equal(usablePose(good),true);assert.equal(usablePose({...good,emulatedPosition:true}),false);assert.equal(usablePose(null),false);assert.equal(usablePose({transform:{...good.transform,orientation:{x:0,y:0,z:0,w:0}}}),false);});
