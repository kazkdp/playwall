import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeSaved,readSaved,saveWall,clearWall,usablePose,shouldFollow,HOLD,KEY} from '../src/wall/wall-anchor.js';
function storage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
test('empty storage does not imply a saved wall',()=>assert.deepEqual(decodeSaved(null),{kind:'empty'}));
test('round-trip anchor and independent dimensions',()=>{const s=storage();assert.equal(saveWall(s,'anchor-1',1.6,.9),true);assert.deepEqual(readSaved(s),{kind:'saved',handle:'anchor-1',width:1.6,height:.9});assert.equal(clearWall(s),true);assert.equal(readSaved(s).kind,'empty');});
test('corrupt or out-of-range record fails closed',()=>{for(const r of ['bad','{}',JSON.stringify({schema:1,handle:'x',width:99,height:.9}),JSON.stringify({schema:1,handle:'',width:1,height:1})])assert.equal(decodeSaved(r).kind,'invalid');});
test('storage access failure is not a saved anchor',()=>{const s={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};assert.equal(readSaved(s).kind,'unavailable');assert.equal(saveWall(s,'x',1,1),false);assert.equal(clearWall(s),false);});
test('reject emulated and invalid tracking poses',()=>{const good={transform:{position:{x:0,y:1,z:2},orientation:{x:0,y:0,z:0,w:1}}};assert.equal(usablePose(good),true);assert.equal(usablePose({...good,emulatedPosition:true}),false);assert.equal(usablePose(null),false);assert.equal(usablePose({transform:{...good.transform,orientation:{x:0,y:0,z:0,w:0}}}),false);});
test('a set wall ignores a passing anchor wobble',()=>{
  const held={x:0,y:1.4,z:-1,yaw:0},st={since:null};
  // 5 cm forward for half a second, then back: the wall never follows.
  for(let t=0;t<=500;t+=16)assert.equal(shouldFollow(held,{x:0,y:1.4,z:-.95,yaw:0},t,st),false);
  assert.equal(shouldFollow(held,{...held},516,st),false);
  // A big jump that comes back within the settle time is also ignored.
  for(let t=600;t<600+HOLD.settleMs-50;t+=16)assert.equal(shouldFollow(held,{x:.3,y:1.4,z:-1,yaw:0},t,st),false);
  assert.equal(shouldFollow(held,{...held},2000,st),false);
});
test('a set wall follows a real, lasting re-localisation',()=>{
  const held={x:0,y:1.4,z:-1,yaw:0},st={since:null},moved={x:.4,y:1.4,z:-1.2,yaw:.3};
  let followed=false;
  for(let t=0;t<=HOLD.settleMs+100&&!followed;t+=16)followed=shouldFollow(held,moved,t,st);
  assert.equal(followed,true);
  // Turning alone counts too, and yaw wraps around correctly.
  const st2={since:null},h2={x:0,y:1,z:0,yaw:Math.PI-.01};
  assert.equal(shouldFollow(h2,{x:0,y:1,z:0,yaw:-Math.PI+.01},0,st2),false);
  assert.equal(st2.since,null);
});
import {reachable,wallLost,forgetWall,takeForgotten,REACH,FORGET_KEY} from '../src/wall/wall-anchor.js';
test('a restored wall is used only within reach, at a sensible height (Kas 2026-12-15: another room)',()=>{
  const me={x:0,y:1.6,z:0};
  assert.equal(reachable({x:0,y:1.2,z:-1.5},me),true);
  assert.equal(reachable({x:6,y:1.2,z:-3},me),false);   // metres away: an old room's spot
  assert.equal(reachable({x:0,y:-.8,z:-1},me),false);   // under the floor
  assert.equal(reachable({x:0,y:NaN,z:-1},me),false);
});
test('a set wall far away for a while is lost; coming back in reach resets the clock',()=>{
  const me={x:0,y:1.6,z:0},st={since:null},far={x:12,y:1.2,z:0};
  assert.equal(wallLost(far,me,0,st),false);
  assert.equal(wallLost(far,me,REACH.lostMs-1,st),false);
  assert.equal(wallLost({x:1,y:1.2,z:0},me,REACH.lostMs+10,st),false);
  assert.equal(st.since,null);
  assert.equal(wallLost(far,me,10000,st),false);
  assert.equal(wallLost(far,me,10000+REACH.lostMs,st),true);
});
test('"Place the wall again" forgets the spot and hands its handle to the next session once',()=>{
  const s=storage();saveWall(s,'living-room',1.1,.66);
  assert.equal(forgetWall(s),true);
  assert.equal(readSaved(s).kind,'empty');
  assert.equal(takeForgotten(s),'living-room');
  assert.equal(takeForgotten(s),null);
  assert.equal(s.getItem(FORGET_KEY),null);
});
