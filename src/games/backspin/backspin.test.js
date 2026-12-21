import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './play.js';
import { arena, aimFor, advance, cast, distance, point, sample, intersect } from './flight.js';
import { contacts, formation, updateSquad } from './encounters.js';

const eye = point(0,.24,.772), gate = point(.02,.03,-.37);
const a = arena(1.1,.66,eye);
const hand = (x=.175) => ({ id:'right', x, y:-.015, z:.395, active:false });
function settled(index) {
  const wave=formation(a,index);
  updateSquad(wave,2,gate);
  return wave;
}

test('palm tilt bends both ways and the preview reproduces a steady throw',()=>{
  const h=hand();
  const left=aimFor(a,eye,h,1,-1,[],false);
  const right=aimFor(a,eye,h,1,.36,[],false);
  assert.ok(left.bend<0 && right.bend>0);
  for (const m of [left,right]) {
    const f=cast(a,h,m,.32);
    assert.equal(f.duration,cast(a,h,m,100).duration);
    const preview=cast(a,h,m);
    while(f.t<1) {
      advance(f,1/72,h);
      assert.ok(distance(f.p,sample(preview,f.t))<1e-8);
      assert.ok(distance(f.p,f.prev)<.063);
    }
    assert.ok(distance(f.p,h)<1e-8);
  }
});

for(const hz of [30,72,90,120]) test('three on return with a 19.5 cm steering sweep at '+hz+' Hz',()=>{
  function run(steer) {
    const wave=settled(2), h=hand(.29);
    const f=cast(a,h,aimFor(a,eye,h,1,0,wave.keys,false),.18);
    const hits=[];
    while (f.t<1) {
      if (steer) h.x=.29-.195*Math.min(1,Math.max(0,(f.t-.51)/.267));
      updateSquad(wave,1/hz,gate);
      advance(f,1/hz,h);
      contacts(f,wave,(name,key)=> {
        assert.equal(name,'key');
        assert.equal(f.mode,'return');
        assert.ok(f.p.z>f.prev.z);
        hits.push(key.x);
      });
    }
    return hits;
  }
  const guided=run(true);
  assert.equal(guided.length,3);
  assert.ok(guided[0]>guided[1] && guided[1]>guided[2]);
  assert.equal(run(false).length,1);
});

test('front impacts deflect once, even across a thin shield, and outbound keys are immune',()=>{
  const q=settled(0), b=q.bots[0], {x,y,z}=b.shield;
  const f=cast(a,hand(),{x,y,z,bend:0}), events=[];
  const emit=e=>events.push(e);
  Object.assign(f.prev,b.keys[0]);
  Object.assign(f.p,b.keys[0]);
  contacts(f,q,emit);
  assert.equal(b.keys[0].off,false);
  f.prev=point(x,y,z+.31); f.p=point(x,y,z-.22);
  contacts(f,q,emit);
  assert.equal(f.mode,'bounce');
  assert.equal(b.dead,0);
  contacts(f,q,emit);
  assert.deepEqual(events,['shield']);
  assert.equal(intersect(f.prev,f.prev,b.shield,.01,.01,.01),Infinity);
});

test('a guard physically covers its leader until its own key breaks',()=>{
  const q=settled(4), [leader,guard]=q.bots;
  const k=leader.keys[0], events=[];
  function pass() {
    const f=cast(a,hand(),{...k,bend:0});
    f.mode='return';
    f.prev=point(k.x,k.y,k.z-.16*a.s);
    f.p=point(k.x,k.y,k.z);
    contacts(f,q,e=>events.push(e));
  }
  pass();
  assert.equal(k.off,false);
  assert.deepEqual(events,['shield']);
  guard.dead=.1;
  pass();
  assert.equal(k.off,true);
});

function setup() {
  const events=[];
  const game=play(1.1,.66,eye,gate,e=>events.push(e));
  const tick=(hands=[],frames=1)=>{for(let i=0;i<frames;i++)game.update(1/72,hands);};
  tick([],120);
  return {game,tick,events};
}

test('finger opening does not redirect a stationary palm, pinch catches and rethrows',()=>{
  const {game,tick,events}=setup(), h=hand();
  h.shape={tip:point(h.x,h.y,h.z),palm:point(.17,-.03,.42),normal:{y:0}};
  h.active=true; tick([h],12);
  h.active=false; h.shape.tip.x+=.06;
  tick([h],85);
  assert.equal(game.state.keys,1);
  h.active=true; tick([h],75);
  assert.equal(game.state.catches,1);
  assert.equal(game.state.phase,'held');
  h.active=false; tick([h]);
  assert.equal(game.state.throws,2);
  assert.ok(events.includes('catch'));
});

test('tracking loss cancels a held throw, a missed catch loops and reacquires',()=>{
  const {game,tick}=setup(), h=hand();
  h.active=true; tick([h],12); tick([],25);
  assert.equal(game.state.throws,0);
  assert.equal(game.state.phase,'ready');
  tick([h],12);
  h.active=false; tick([h]); tick([],156);
  assert.equal(game.state.loops,1);
  tick([h],65);
  assert.equal(game.state.catches,1);
  assert.equal(game.state.phase,'ready');
});

test('both hands can clear the introduction on small, default and wide walls',()=>{
  for (const [w,h,z] of [[.6,.4,.77],[1.1,.66,.772],[2.8,1.8,1.9]]) {
    const eye=point(0,.24,z);
    for(const side of [-1,1]){
      const game=play(w,h,eye,gate,()=>{});
      const input={...hand(side*.175),id:side===1?'right':'left',z:z-.38};
      for (let i=0;i<360;i++){
        input.active=i>125 && i<155;
        game.update(1/72,[input]);
      }
      assert.equal(game.state.keys,1,JSON.stringify({w,side}));
      assert.equal(game.state.catches,1);
    }
  }
});

test('guided play reaches and dismantles the three-part admiral and cycles to a fresh wave',()=>{
  const {game,tick}=setup(), h=hand();
  let target, start, bossHits=0;
  for(let frame=0;frame<72*85 && game.state.round<6;frame++){
    const {state,wave,flight}=game;
    if(state.phase==='ready' && wave.age>2 && state.remaining>0) {
      target=wave.keys.filter(k=>!k.off).at(-1);
      h.x=.303; h.y=(target.y-wave.a.y)/1.42/wave.a.s-.015;
      h.roll=.42; h.active=true; start=frame;
    } else if(frame-start>21) h.active=false;
    if(flight?.mode==='return') {
      h.x=flight.start.x+(target.x-flight.aim.x)/2.72/wave.a.s;
      h.y=flight.start.y+(target.y-flight.aim.y)/2.72/wave.a.s;
    }
    const before=state.keys;
    tick([h]);
    if(wave.kind==='admiral' && state.keys>before) {
      bossHits++;
      assert.equal(!!wave.bots[0].dead,bossHits===3);
    }
  }
  assert.equal(game.state.round,6);
  assert.equal(game.state.formation,'sentry');
  assert.equal(game.state.keys,16);
  assert.equal(bossHits,3);
});

test('a late sidestep can miss the first catch and still recover without another pinch',()=>{
  const {game,tick,events}=setup(), h=hand();
  h.active=true; tick([h],12);
  h.active=false; tick([h]);
  for(let i=0;i<225;i++){
    if (game.state.phase==='return' && game.state.phaseTime>.92) h.x+=.04;
    tick([h]);
  }
  assert.deepEqual(events.filter(e=>e==='throw' || e==='loop' || e==='catch'),['throw','loop','catch']);
  assert.equal(game.state.phase,'ready');
});
