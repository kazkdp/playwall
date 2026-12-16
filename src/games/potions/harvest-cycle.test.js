import test from 'node:test';
import assert from 'node:assert/strict';
import { springMemory } from './spring-memory.js';
import {orchard,FLIGHT,RACK_CLEAR,STAGGER,FEED,EMPTY,IMPACT,SETTLE,BLOOM,PLUCK,ARRIVE,DEPART,BOTTLES_PER_FRUIT} from './harvest-cycle.js';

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
      assert.ok(tree.jobs.filter(j=>j.age>=FEED && j.age<EMPTY+.15).length<=1);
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
  b.state='rack';step(RACK_CLEAR-.1);assert.equal(tree.ready([b]),false);
  step(.2);assert.ok(tree.ready([b]));
  const flight=b.harvest;
  assert.deepEqual([...tree.detach([b])],[b]);
  assert.equal(flight.bottle,b);
  step(FLIGHT);assert.equal(flight.bottle,null);
  step(90);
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
  step(2*STAGGER+RACK_CLEAR+.1);
  assert.ok(tree.ready(rack));
  assert.deepEqual([...tree.detach(rack)],rack);
  step(3*(BLOOM+ARRIVE+DEPART+2)+IMPACT+SETTLE);
  assert.deepEqual(log.filter(([e])=>e==='deliver').map(([, ,hex])=>hex),[1,2,3]);
  assert.equal(tree.count,3);assert.equal(tree.jobs.length,0);
});

test('undo retracts only the new dose, including during flight or after shop delivery',()=>{
  for(const wait of [.1,1.7,4.5,5,8,11,14,18,25,29,36]) {
    const {tree,step,seal,feed}=exercise();
    feed(7,7);const b=seal(7);
    step(wait);tree.cancel(b);step(22);
    assert.equal(tree.count,0);assert.equal(tree.jobs.length,0);
    assert.equal(tree.fruits.get(7).units,7);
    tree.seal(b,7,1);step(30);assert.equal(tree.count,1);
  }
  const {tree,step,seal}=exercise();
  const b=seal(6);step(9);tree.cancel(b);
  assert.equal(tree.fruits.size,0);
});

test('two short crown tips preserve six separate counters through a busy harvest',()=>{
  const {tree,step,seal}=exercise([0,1]);
  const rack=Array.from({length:48},(_,i)=>seal(i%6));
  step(48*FLIGHT);assert.ok(tree.ready(rack));tree.detach(rack);
  step(6*(BLOOM+ARRIVE+DEPART+1));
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
  step(BLOOM+PLUCK-2);
  assert.ok(ninth.harvest.flow>=0);
  assert.equal(tree.fruits.get(2).units,0);
  step(18);
  assert.equal(tree.fruits.get(2).units,1);
  assert.equal(tree.count,1);
  assert.equal(log.filter(([event])=>event==='pluck').length,1);
});

test('a pour delays the ripe cue and each bird comes home before the next cue',()=>{
  const {tree,feed,seal}=exercise();
  feed(1,7);feed(2,7);
  const rack=[seal(1),seal(2)], cues=[];
  let t=0;
  const events={launch(){},drink(){},retire(){},pluck(){},
    ripen:j=>cues.push(['ripen',j.hex,t]),depart:j=>cues.push(['depart',j.hex,t]),
    deliver:j=>cues.push(['deliver',j.hex,t])};
  const advance=(seconds,pouring)=>{
    for(let i=0;i<seconds*60;i++){t+=1/60;tree.update(1/60,events,pouring);}
  };
  advance(FLIGHT+IMPACT+SETTLE+.1,true);
  assert.ok(tree.ready(rack));
  assert.equal(tree.fruits.get(1).units,8);
  assert.equal(tree.fruits.get(2).units,8);
  assert.deepEqual(cues,[]);
  tree.detach(rack);
  advance(1,false);
  advance(2,true);
  assert.equal(cues.length,1);
  advance(2*(BLOOM+ARRIVE+DEPART+1),false);
  assert.deepEqual(cues.map(c=>c.slice(0,2)),[
    ['ripen',1],['depart',1],['deliver',1],['ripen',2],['depart',2],['deliver',2]
  ]);
  assert.ok(cues[3][2]-cues[2][2]>=DEPART);
  assert.equal(tree.count,2);
});

test('pond history counts delivered colours once and reverses the last delivery on undo',()=>{
  const memory=springMemory();
  const {tree,feed,seal,step}=exercise();
  const [first,second]=memory.buds;
  feed(first.hex,7);
  const b=seal(first.hex);
  const delivery=IMPACT+SETTLE+BLOOM+ARRIVE;
  step(delivery-1);
  assert.equal(memory.update(tree.stock,6),0);
  step(2);
  assert.equal(memory.update(tree.stock,2.6),1);
  assert.ok(first.open>0 && first.open<1);
  tree.cancel(b);
  assert.equal(memory.update(tree.stock,3),0);
  assert.equal(first.open,0);
  tree.seal(b,first.hex,1);
  step(delivery+.5);tree.detach([b]);
  memory.update(tree.stock,6);
  assert.equal(first.open,1);
  feed(first.hex,7);
  const repeat=seal(first.hex);
  step(delivery+DEPART+1);
  assert.equal(tree.count,2);
  assert.equal(memory.update(tree.stock,1),1);
  tree.cancel(repeat);
  assert.equal(memory.update(tree.stock,4),1);
  assert.equal(first.open,1);
  feed(second.hex,8);step(23);
  assert.equal(memory.update(tree.stock,5),2);
  assert.deepEqual(memory.buds.map(bud=>bud.open),[1,1,0,0,0,0]);
});

test('a solved pair clears before either jet, keeps both flights and allows another rack',()=>{
  const {tree,seal,step,log}=exercise();
  const pair=[seal(1),seal(2)];
  step(.4);
  assert.ok(tree.ready(pair));
  assert.ok(pair[0].harvest.age-pair[1].harvest.age>=STAGGER-.017);
  assert.deepEqual([...tree.detach(pair)],pair);
  const next=seal(3);
  step(.4);
  assert.ok(tree.ready([next]));
  assert.equal(tree.flights.length,3);
  assert.deepEqual(log.map(([name])=>name),['launch','launch','launch']);
  step(FEED);
  tree.cancel(next);
  step(20);
  assert.equal(tree.flights.length,0);
  for(const event of ['drink','retire']) {
    assert.deepEqual(log.filter(([e])=>e===event).map(([, ,hex])=>hex),[1,2]);
  }
  assert.deepEqual([...tree.fruits.values()].map(f=>f.units),[1,1]);
});

test('releasing an earlier bottle late cannot interrupt the active pour',()=>{
  const {tree,seal,step,log}=exercise();
  const first=seal(1);first.held=true;
  const second=seal(2);
  step(FEED+.2);first.held=false;
  step(.5);
  assert.deepEqual(tree.flights.map(j=>j.hex),[2,1]);
  tree.cancel(second);
  step(15);
  assert.deepEqual(log.filter(([e])=>e==='retire').map(([, ,hex])=>hex),[1]);
  assert.equal(tree.fruits.size,1);
  assert.equal(tree.fruits.get(1).units,1);
});

test('six simultaneous corks release the rack on the same clock as one',()=>{
  const {tree,seal,step}=exercise();
  const rack=[1,2,3,4,5,6].map(seal);
  step(RACK_CLEAR+.02);
  assert.ok(tree.ready(rack));
  assert.deepEqual([...tree.detach(rack)],rack);
  step(.78);
  assert.ok(tree.flights.every(j=>j.age>.38 && j.age<FEED));
  step(30);
  assert.equal(tree.flights.length,0);
  assert.equal(tree.fruits.size,6);
  assert.ok([...tree.fruits.values()].every(f=>f.units===1));
});
