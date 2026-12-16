import test from 'node:test';
import assert from 'node:assert/strict';
import {orchard,FLIGHT,IMPACT,SETTLE,BLOOM,PLUCK,ARRIVE,DEPART,BOTTLES_PER_FRUIT} from './harvest-cycle.js';

function exercise(slots=[0,1,2,3,4,5,6,7]) {
  const tree=orchard(slots), log=[];
  const events=Object.fromEntries(['launch','drink','retire','ripen','pluck','deliver'].map(name=>
    [name,j=>log.push([name,j.id,j.hex,j.slot])]));
  function seal(hex) {
    const b={state:'rack',held:false,done:true,corkPop:1};
    tree.seal(b,hex,1);
    return b;
  }
  function step(seconds) {
    for(let i=0;i<seconds*60;i++){
      tree.update(1/60,events);
      const tips=[...tree.fruits.values()].map(f=>f.slot).filter(s=>s!==null);
      assert.equal(new Set(tips).size,tips.length);
      assert.ok(tree.jobs.filter(j=>j.trip>=0 && j.trip<ARRIVE+DEPART).length<=1);
      assert.ok(tree.jobs.filter(j=>j.age>=0 && j.age<FLIGHT).length<=1);
    }
  }
  function feed(hex,n) {
    for(let i=0;i<n;i++) {
      const b=seal(hex);
      step(IMPACT+SETTLE+.05);
      tree.detach([b]);
    }
  }
  return {tree,log,step,seal,feed};
}

test('the first dose waits for release, survives rack change and stays on the vine',()=>{
  const {tree,log,step,seal}=exercise();
  const b=seal(11); b.held=true;tree.seal(b,11,1);
  step(5); b.held=false;b.state='returning';step(.5);
  assert.equal(log.length,0);assert.equal(tree.ready([b]),false);
  b.state='rack';step(2.3);assert.ok(tree.ready([b]));
  tree.detach([b]);step(90);
  assert.deepEqual(log.map(l=>l[0]),['launch','drink','retire']);
  assert.equal(tree.fruits.get(11).units,1);
  assert.equal(tree.count,0);assert.equal(tree.jobs.length,0);
});

test('eight matching bottles fill one fruit on its original vine, then one bird comes',()=>{
  const {tree,log,step,seal,feed}=exercise();
  assert.equal(BOTTLES_PER_FRUIT,8);
  feed(12,1);
  const bud=tree.fruits.get(12);
  feed(31,7);feed(12,6);step(25);
  assert.equal(tree.fruits.get(12),bud);
  assert.equal(bud.units,7);assert.equal(tree.count,0);
  assert.equal(log.some(([e])=>e==='ripen'),false);
  const b=seal(12);
  step(IMPACT+SETTLE+.1);
  assert.equal(bud.units,8);assert.equal(b.harvest.trip,-1);
  step(BLOOM+PLUCK-.3);
  assert.ok(b.harvest.trip>0 && b.harvest.trip<PLUCK);
  assert.equal(tree.count,0);
  step(15);
  assert.deepEqual(log.filter(([e])=>['ripen','pluck','deliver'].includes(e)).map(([e,,color,slot])=>[e,color,slot]),
    [['ripen',12,0],['pluck',12,0],['deliver',12,0]]);
  assert.equal(tree.stock.get(12),1);
  assert.equal(tree.fruits.get(31).units,7);
  assert.ok(!tree.fruits.has(12));
});

test('full fruit waits for the previous bird to leave and the rack remains playable',()=>{
  const {tree,log,step,seal,feed}=exercise();
  for(const hex of [1,2,3]) feed(hex,7);
  const rack=[1,2,3].map(seal);
  step(7);assert.ok(tree.ready(rack));tree.detach(rack);
  step(60);
  assert.deepEqual(log.filter(([e])=>e==='deliver').map(([, ,hex])=>hex),[1,2,3]);
  assert.equal(tree.count,3);assert.equal(tree.jobs.length,0);
});

test('undo retracts only the new dose, including during flight or after shop delivery',()=>{
  for(const wait of [.1,1.7,4.5,5,8,11,14,18,25]) {
    const {tree,step,seal,feed}=exercise();
    feed(7,7);const b=seal(7);
    step(wait);tree.cancel(b);step(22);
    assert.equal(tree.count,0);assert.equal(tree.jobs.length,0);
    assert.equal(tree.fruits.get(7).units,7);
    tree.seal(b,7,1);step(25);assert.equal(tree.count,1);
  }
  const {tree,step,seal}=exercise();
  const b=seal(6);step(9);tree.cancel(b);
  assert.equal(tree.fruits.size,0);
});

test('two short crown tips preserve six separate counters through a busy harvest',()=>{
  const {tree,step,seal}=exercise([0,1]);
  const rack=Array.from({length:48},(_,i)=>seal(i%6));
  step(110);assert.ok(tree.ready(rack));tree.detach(rack);
  step(100);
  assert.equal(tree.count,6);assert.equal(tree.stock.size,6);
  assert.equal(tree.jobs.length,0);
  assert.equal(tree.fruits.size,0);
});

test('new fruit uses all eight alternating vine positions before recycling',()=>{
  const {tree,feed,step,log}=exercise();
  for(let i=0;i<8;i++) {feed(i%6,8);step(18);}
  assert.deepEqual(log.filter(([e])=>e==='deliver').map(([, , ,slot])=>slot),[0,1,2,3,4,5,6,7]);
  assert.equal(tree.count,8);
});

test('the ninth dose waits for pickup then feeds a new fruit while the bird flies',()=>{
  const {tree,step,seal,feed,log}=exercise();
  feed(2,7);
  const eighth=seal(2);
  step(IMPACT+SETTLE+.1);
  tree.detach([eighth]);
  const ninth=seal(2);
  step(3);
  assert.ok(tree.ready([ninth]));
  assert.equal(tree.fruits.get(2).units,8);
  assert.equal(ninth.harvest.flow,-1);
  step(4);
  assert.ok(ninth.harvest.flow>=0);
  assert.equal(tree.fruits.get(2).units,0);
  step(18);
  assert.equal(tree.fruits.get(2).units,1);
  assert.equal(tree.count,1);
  assert.equal(log.filter(([event])=>event==='pluck').length,1);
});
