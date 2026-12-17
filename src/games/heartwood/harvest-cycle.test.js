import test from 'node:test';
import assert from 'node:assert/strict';
import {orchard,FLIGHT,RACK_CLEAR,STAGGER,FEED,EMPTY,IMPACT,CHARGE,SETTLE,BLOOM,PLUCK,ARRIVE,DEPART,BOTTLES_PER_FRUIT} from './harvest-cycle.js';

function exercise(slots=[0,1,2,3,4,5,6,7]) {
  const harvest=orchard(slots), log=[];
  const events=Object.fromEntries(['launch','drink','burst','retire','ripen','pluck','deliver'].map(name=>
    [name,j=>log.push([name,j.id,j.hex,j.slot])]));
  function seal(hex) {
    const b={state:'rack',held:false,done:true,corkPop:1};
    harvest.seal(b,hex,1);
    return b;
  }
  function step(seconds) {
    for(let i=0;i<seconds*60;i++){
      harvest.update(1/60,events);
      const tips=[...harvest.fruits.values()].map(f=>f.slot).filter(s=>s!==null);
      assert.equal(new Set(tips).size,tips.length);
      assert.ok(harvest.jobs.filter(j=>j.trip>=0 && j.trip<ARRIVE+DEPART).length<=1);
      assert.ok(harvest.jobs.filter(j=>j.age>=FEED && j.age<EMPTY+.15).length<=1);
    }
  }
  function feed(hex,n) {
    for(let i=0;i<n;i++) {
      const b=seal(hex);
      step(IMPACT+SETTLE+.05);
      harvest.detach([b]);
    }
  }
  return {harvest,log,step,seal,feed};
}

test('the first dose waits for release, survives rack change and stays on the vine',()=>{
  const {harvest,log,step,seal}=exercise();
  const b=seal(11); b.held=true;harvest.seal(b,11,1);
  step(5); b.held=false;b.state='returning';step(.5);
  assert.equal(log.length,0);assert.equal(harvest.ready([b]),false);
  b.state='rack';step(RACK_CLEAR-.1);assert.equal(harvest.ready([b]),false);
  step(.2);assert.ok(harvest.ready([b]));
  const flight=b.harvest;
  assert.deepEqual([...harvest.detach([b])],[b]);
  assert.equal(flight.bottle,b);
  step(FLIGHT);assert.equal(flight.bottle,null);
  step(90);
  assert.deepEqual(log.map(l=>l[0]),['launch','drink','burst','retire']);
  assert.equal(harvest.fruits.get(11).units,1);
  assert.equal(harvest.count,0);assert.equal(harvest.jobs.length,0);
});

test('eight matching bottles fill one fruit on its original vine, then one bird comes',()=>{
  const {harvest,log,step,seal,feed}=exercise();
  assert.equal(BOTTLES_PER_FRUIT,8);
  feed(12,1);
  const bud=harvest.fruits.get(12);
  feed(31,7);feed(12,6);step(25);
  assert.equal(harvest.fruits.get(12),bud);
  assert.equal(bud.units,7);assert.equal(harvest.count,0);
  assert.equal(log.some(([e])=>e==='ripen'),false);
  const b=seal(12);
  step(IMPACT+SETTLE+.1);
  assert.equal(bud.units,8);assert.equal(b.harvest.trip,-1);
  step(BLOOM+PLUCK-.3);
  assert.ok(b.harvest.trip>0 && b.harvest.trip<PLUCK);
  assert.equal(harvest.count,0);
  step(15);
  assert.deepEqual(log.filter(([e])=>['ripen','pluck','deliver'].includes(e)).map(([e,,color,slot])=>[e,color,slot]),
    [['ripen',12,0],['pluck',12,0],['deliver',12,0]]);
  assert.equal(harvest.stock.get(12),1);
  assert.equal(harvest.fruits.get(31).units,7);
  assert.ok(!harvest.fruits.has(12));
});

test('full fruit waits for the previous bird to leave and the rack remains playable',()=>{
  const {harvest,log,step,seal,feed}=exercise();
  for(const hex of [1,2,3]) feed(hex,7);
  const rack=[1,2,3].map(seal);
  step(2*STAGGER+RACK_CLEAR+.1);
  assert.ok(harvest.ready(rack));
  assert.deepEqual([...harvest.detach(rack)],rack);
  step(3*(BLOOM+ARRIVE+DEPART+2)+IMPACT+SETTLE);
  assert.deepEqual(log.filter(([e])=>e==='deliver').map(([, ,hex])=>hex),[1,2,3]);
  assert.equal(harvest.count,3);assert.equal(harvest.jobs.length,0);
});

test('undo retracts only the new dose, including during flight or after delivery',()=>{
  for(const wait of [.1,1.7,4.5,5,8,11,14,18,25,29,36]) {
    const {harvest,step,seal,feed}=exercise();
    feed(7,7);const b=seal(7);
    step(wait);harvest.cancel(b);step(22);
    assert.equal(harvest.count,0);assert.equal(harvest.jobs.length,0);
    assert.equal(harvest.fruits.get(7).units,7);
    harvest.seal(b,7,1);step(30);assert.equal(harvest.count,1);
  }
  const {harvest,step,seal}=exercise();
  const b=seal(6);step(9);harvest.cancel(b);
  assert.equal(harvest.fruits.size,0);
});

test('two short crown tips preserve six separate counters through a busy harvest',()=>{
  const {harvest,step,seal}=exercise([0,1]);
  const rack=Array.from({length:48},(_,i)=>seal(i%6));
  step(48*FLIGHT);assert.ok(harvest.ready(rack));harvest.detach(rack);
  step(6*(BLOOM+ARRIVE+DEPART+1));
  assert.equal(harvest.count,6);assert.equal(harvest.stock.size,6);
  assert.equal(harvest.jobs.length,0);
  assert.equal(harvest.fruits.size,0);
});

test('new fruit uses all eight alternating vine positions before recycling',()=>{
  const {harvest,feed,step,log}=exercise();
  for(let i=0;i<8;i++) {feed(i%6,8);step(18);}
  assert.deepEqual(log.filter(([e])=>e==='deliver').map(([, , ,slot])=>slot),[0,1,2,3,4,5,6,7]);
  assert.equal(harvest.count,8);
});

test('the ninth dose waits for pickup then feeds a new fruit while the bird flies',()=>{
  const {harvest,step,seal,feed,log}=exercise();
  feed(2,7);
  const eighth=seal(2);
  step(IMPACT+SETTLE+.1);
  harvest.detach([eighth]);
  const ninth=seal(2);
  step(3);
  assert.ok(harvest.ready([ninth]));
  assert.equal(harvest.fruits.get(2).units,8);
  assert.equal(ninth.harvest.flow,-1);
  step(BLOOM+PLUCK-2);
  assert.ok(ninth.harvest.flow>=0);
  assert.equal(harvest.fruits.get(2).units,0);
  step(18);
  assert.equal(harvest.fruits.get(2).units,1);
  assert.equal(harvest.count,1);
  assert.equal(log.filter(([event])=>event==='pluck').length,1);
});

test('a pour delays the ripe cue and each bird comes home before the next cue',()=>{
  const {harvest,feed,seal}=exercise();
  feed(1,7);feed(2,7);
  const rack=[seal(1),seal(2)], cues=[];
  let t=0;
  const events={launch(){},drink(){},burst(){},retire(){},pluck(){},
    ripen:j=>cues.push(['ripen',j.hex,t]),depart:j=>cues.push(['depart',j.hex,t]),
    deliver:j=>cues.push(['deliver',j.hex,t])};
  const advance=(seconds,pouring)=>{
    for(let i=0;i<seconds*60;i++){t+=1/60;harvest.update(1/60,events,pouring);}
  };
  advance(FLIGHT+IMPACT+SETTLE+.1,true);
  assert.ok(harvest.ready(rack));
  assert.equal(harvest.fruits.get(1).units,8);
  assert.equal(harvest.fruits.get(2).units,8);
  assert.deepEqual(cues,[]);
  harvest.detach(rack);
  advance(1,false);
  advance(2,true);
  assert.equal(cues.length,1);
  advance(2*(BLOOM+ARRIVE+DEPART+1),false);
  assert.deepEqual(cues.map(c=>c.slice(0,2)),[
    ['ripen',1],['depart',1],['deliver',1],['ripen',2],['depart',2],['deliver',2]
  ]);
  assert.ok(cues[3][2]-cues[2][2]>=DEPART);
  assert.equal(harvest.count,2);
});

test('a solved pair clears before either jet, keeps both flights and allows another rack',()=>{
  const {harvest,seal,step,log}=exercise();
  const pair=[seal(1),seal(2)];
  step(.4);
  assert.ok(harvest.ready(pair));
  assert.ok(pair[0].harvest.age-pair[1].harvest.age>=STAGGER-.017);
  assert.deepEqual([...harvest.detach(pair)],pair);
  const next=seal(3);
  step(.4);
  assert.ok(harvest.ready([next]));
  assert.equal(harvest.flights.length,3);
  assert.deepEqual(log.map(([name])=>name),['launch','launch','launch']);
  step(FEED);
  harvest.cancel(next);
  step(20);
  assert.equal(harvest.flights.length,0);
  for(const event of ['drink','retire']) {
    assert.deepEqual(log.filter(([e])=>e===event).map(([, ,hex])=>hex),[1,2]);
  }
  assert.deepEqual([...harvest.fruits.values()].map(f=>f.units),[1,1]);
});

test('releasing an earlier bottle late cannot interrupt the active pour',()=>{
  const {harvest,seal,step,log}=exercise();
  const first=seal(1);first.held=true;
  const second=seal(2);
  step(FEED+.2);first.held=false;
  step(.5);
  assert.deepEqual(harvest.flights.map(j=>j.hex),[2,1]);
  harvest.cancel(second);
  step(15);
  assert.deepEqual(log.filter(([e])=>e==='retire').map(([, ,hex])=>hex),[1]);
  assert.equal(harvest.fruits.size,1);
  assert.equal(harvest.fruits.get(1).units,1);
});

test('six simultaneous corks release the rack on the same clock as one',()=>{
  const {harvest,seal,step}=exercise();
  const rack=[1,2,3,4,5,6].map(seal);
  step(RACK_CLEAR+.02);
  assert.ok(harvest.ready(rack));
  assert.deepEqual([...harvest.detach(rack)],rack);
  step(.78);
  assert.ok(harvest.flights.every(j=>j.age>.38 && j.age<FEED));
  step(30);
  assert.equal(harvest.flights.length,0);
  assert.equal(harvest.fruits.size,6);
  assert.ok([...harvest.fruits.values()].every(f=>f.units===1));
});

test('every landing wakes the tree once even while the matching fruit is occupied',()=>{
  const {seal,step,log,harvest}=exercise([0]);
  const first=seal(1);
  step(IMPACT-.06);
  assert.deepEqual(log.map(e=>e[0]),['launch']);
  step(.1);
  assert.deepEqual(log.map(e=>e[0]),['launch','drink']);
  step(CHARGE);
  assert.deepEqual(log.map(e=>e[0]),['launch','drink','burst']);
  const second=seal(1);
  step(FLIGHT);
  assert.equal(second.harvest.flow,-1);
  assert.equal(first.harvest.settled,false);
  const bursts=()=>log.filter(([name])=>name==='burst').map(e=>e[1]);
  assert.deepEqual(bursts(),[0,1]);
  step(SETTLE*2);
  assert.deepEqual(bursts(),[0,1]);
  assert.equal(harvest.fruits.get(1).units,2);
});

test('undo during the intake cancels the pending burst',()=>{
  const {seal,step,harvest,log}=exercise();
  const b=seal(3);
  step(IMPACT+CHARGE/2);
  harvest.cancel(b);
  step(SETTLE);
  assert.deepEqual(log.map(e=>e[0]),['launch','drink']);
  assert.equal(harvest.fruits.size,0);
});
