import test from 'node:test';
import assert from 'node:assert/strict';
import {orchard,FLIGHT,PLUCK,ARRIVE} from './harvest-cycle.js';
const bottle=()=>({state:'rack',done:true,corkPop:1,held:false});
function exercise(slots=[0,1,2,3,4,5,6,7]) {
  const tree=orchard(slots), log=[];
  const events=Object.fromEntries(['launch','drink','retire','ripen','pluck','deliver'].map(name=>
    [name,j=>log.push([name,j.id,j.hex,j.slot])]));
  function step(seconds) {
    for(let i=0;i<seconds*60;i++){
      tree.update(1/60,events);
      const live=tree.jobs.filter(j=>j.age>=0 && j.trip<PLUCK);
      assert.equal(new Set(live.map(j=>j.slot)).size,live.length);
      assert.ok(tree.jobs.filter(j=>j.trip>=0 && j.trip<ARRIVE).length<=2);
      assert.ok(tree.jobs.filter(j=>j.age>=0 && j.age<FLIGHT).length<=1);
    }
  }
  return {tree,log,step};
}
test('a held seal waits for release and return, then survives a rack change',()=>{
  const {tree,log,step}=exercise();
  const b=bottle(); b.held=true;
  tree.seal(b,0xffb300);tree.seal(b,0xffb300);
  step(5); b.held=false;b.state='returning';step(.5);
  assert.equal(log.length,0);assert.equal(tree.ready([b]),false);
  b.state='rack';step(2.3);assert.ok(tree.ready([b]));
  tree.detach([b]);step(19);
  assert.deepEqual(log.map(l=>l[0]),['launch','drink','retire','ripen','pluck','deliver']);
  assert.ok(log.every(l=>l[2]===0xffb300));assert.equal(tree.count,1);assert.equal(tree.jobs.length,0);
});
test('two rapid batches keep all colours with a single heart and at most two birds',()=>{
  const {tree,log,step}=exercise([0,1,2]);
  for(let i=0;i<12;i++) tree.seal(bottle(),i%6);
  step(80);
  assert.equal(tree.count,12);assert.equal(tree.jobs.length,0);
  assert.ok(log.every(([_,id,hex])=>hex===id%6));
  for(const n of tree.stock.values())assert.equal(n,2);
});
test('undo cancels any stage including a delivered order and permits resealing',()=>{
  for(const wait of [.1,1.7,4.5,8,10,14,25]) {
    const {tree,step}=exercise();
    const b=bottle();tree.seal(b,1);step(wait);tree.cancel(b);step(22);
    assert.equal(tree.count,0);assert.equal(tree.jobs.length,0);
    tree.seal(b,2);step(25);assert.equal(tree.stock.get(2),1);assert.equal(tree.count,1);
  }
});

test('the first eight solves alternate sides before a free vine carries a new colour',()=>{
  const {tree,log,step}=exercise();
  const colours=[1,0,1,0,2,1,0,3,4,5,0,1];
  for(const colour of colours) tree.seal(bottle(),colour);
  step(80);
  const launched=log.filter(([e])=>e==='launch').map(([, , ,slot])=>slot);
  assert.deepEqual(launched.slice(0,8),[0,1,2,3,4,5,6,7]);
  for(const [,id,colour,slot] of log) {
    assert.equal(colour,colours[id]);
    assert.equal(slot,launched[id]);
  }
  assert.equal(tree.count,colours.length);
});
