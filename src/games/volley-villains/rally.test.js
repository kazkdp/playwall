import test from 'node:test';
import assert from 'node:assert/strict';
import { fight, layout, duration, dodged, swept, CLEAR, NEAR, FAR } from './rally.js';

const resting={x:0,y:.24,z:.79};
const pt=(x,y,z)=>({x,y,z});
function player(id='left') {
  return {id,hand:true,shape:{curl:.07,palm:pt(0,-.165,.38),normal:pt(0,0,-1)}};
}

function play(hz=72) {
  const eye={...resting}, events=[];
  const field=layout(1.1,.66,eye);
  const {state:s,step}=fight(field,(kind,p,value)=>events.push({kind,p:{...p},value,t:s.time}));
  const hands=[player(),player('right')];
  function tick(input=[],touches=[]) {
    step(1/hz,eye,input,touches);
    for(const b of [...s.shots,s.bubble]) {
      if(b.active || b.mode==='in' || b.mode==='out') {
        assert.ok(Math.hypot(b.p.x-eye.x,b.p.y-eye.y,b.p.z-eye.z)>=CLEAR-1e-7);
      }
    }
  }
  function until(check,input=[],seconds=10) {
    for(let i=0;i<seconds*hz;i++){
      if(check()) return;
      tick(input);
    }
    assert.ok(check(),'timed out at '+s.time+' waiting for '+check);
  }
  return {s,eye,events,hands,tick,until};
}

test('sweep catches a hand and a fast moving orb between samples, rejects near misses',()=>{
  const a=pt(-.26,0,.48),b=pt(.26,0,.36);
  assert.ok(swept(a,b,pt(0,0,.36),pt(0,0,.48),.082));
  assert.ok(!swept(a,b,pt(0,.16,.36),pt(0,.16,.48),.147));
  assert.ok(swept(a,a,a,a,.1));
  assert.ok(!swept(a,b,pt(.03,0,.48),pt(.55,0,.36),.11));
});

test('opens on a chest-height swat in under 3s and auto-aims a crossing palm',()=>{
  const {s,events,hands,tick,until}=play(36);
  const b=s.shots[0];
  until(()=>b.p.z>=NEAR);
  assert.equal(b.kind,'orb');assert.ok(s.time<3 && b.p.z<=FAR);
  assert.ok(Math.abs(b.p.y+.165)<.04);
  const left=hands[0];
  left.shape.palm.x=-.2;tick([left]);
  left.shape.palm.x=.31;tick([left]);
  assert.equal(b.mode,'out'); assert.ok(b.b.x>0 && b.b.x<.3);
  until(()=>s.hp===2);
  assert.equal(events.filter(e=>e.kind==='hit').length,1);
});

test('controllers, curled hands and sweeps across a tracking gap cannot return a shot',()=>{
  const {s,hands,events,tick,until}=play();
  const left=hands[0],right=hands[1];
  left.hand=false;right.shape.curl=.97;
  until(()=>s.shots[0].p.z>=NEAR,hands);
  right.shape.curl=.1;right.shape.palm.x=-.25;tick(hands);
  tick();right.shape.palm.x=.34;tick(hands);
  until(()=>s.kind==='fire',hands);
  assert.equal(s.hp,3);assert.ok(!events.some(e=>e.kind==='slap'));
});

test('fire targets the original upright sightline and resolves outside the face',()=>{
  assert.ok(dodged(pt(-.2,.24,.8),0,.24));
  assert.ok(dodged(pt(.19,.24,.8),0,.24));
  assert.ok(dodged(pt(0,.05,.8),0,.24));
  assert.ok(!dodged(pt(.13,.16,.8),0,.24));
  for(const move of ['duck','lean','still']){
    const {s,eye,events,hands,until}=play();
    until(()=>s.kind==='fire',hands);
    if(move==='duck') eye.y-=.24;
    if(move==='lean') eye.x+=.24;
    until(()=>s.dodge || s.laugh,hands);
    assert.equal(s.hp,2);
    assert.equal(events.at(-1).kind,move==='still'?'bonk':'dodge');
    assert.ok(events.at(-1).p.z<=FAR);
    if(move==='still'){
      const {x,y,z}=events.at(-1).p;
      assert.ok(Math.abs(Math.hypot(x-eye.x,y-eye.y,z-eye.z)-CLEAR)<1e-6);
    }
  }
});

test('a melon blinds for 3.5s and leaves the next return undefended',()=>{
  const {s,hands,events,until}=play();
  s.phase=3;
  until(()=>s.stun>0,hands,25);
  assert.equal(s.stun,3.5);
  const start=s.time;
  until(()=>events.some(e=>e.kind==='hit' && e.t>start),hands,4);
  assert.ok(s.stun>0);
  assert.equal(events.find(e=>e.kind==='hit' && e.t>start).value,0);
  until(()=>!s.stun);
  assert.ok(Math.abs(s.time-start-3.5)<.02);
});

test('a pan bubble grants twelve seconds, counts double on impact and expires',()=>{
  const {s,hands,tick,until,events}=play();
  until(()=>s.bubble.p.z>=NEAR,[],22);
  hands[1].shape.palm={...s.bubble.p};
  tick(hands);tick(hands);
  assert.equal(s.pan,12);assert.ok(!s.bubble.active);
  const start=s.time;
  until(()=>s.hp<3,hands);
  assert.ok(events.some(e=>e.kind==='bong'));
  assert.equal(s.hp,1);
  until(()=>s.pan===0,[],13);
  assert.ok(Math.abs(s.time-start-12)<.02);
  assert.ok(s.nextPan>=37 && s.nextPan<=41.02);
});

test('full bare-hand rounds break hat then barrel, crown each tier and rematch only by poke',()=>{
  const {s,hands,tick,events}=play();
  let split=false,fake=false;
  for(let tier=0;tier<3;tier++){
    s.nextPan=Infinity; // Isolate bare-hand damage from the separately tested pickup.
    for(let frame=0;frame<72*100 && s.mode!=='won';frame++){
      for(let i=0;i<2;i++){
        const b=s.shots[i];
        hands[i].shape.palm.x=b.mode==='in'?b.b.x:0;
      }
      if(s.shots[1].mode==='in')split=true;
      if(s.fake){assert.equal(tier,2);fake=true;}
      tick(hands);
    }
    assert.equal(s.mode,'won');assert.equal(s.crowns,tier+1);
    assert.equal(s.tier,Math.min(2,tier+1));
    const breaks=events.filter(e=>['hat','wood','win'].includes(e.kind));
    assert.deepEqual(breaks.map(e=>e.kind),['hat','wood','win']);
    assert.equal(events.filter(e=>e.kind==='hit').length,9);
    assert.ok(events.some(e=>e.kind==='bat' && e.value>=2));
    const tip={id:'left',x:0,y:s.medal.y,d:s.medal.z};
    tick([], [tip]);assert.equal(s.mode,'won');
    tick(hands,[tip]);assert.equal(s.mode,'playing');
    assert.equal(s.phase,1);assert.equal(s.hp,3);
    events.length=0;
  }
  assert.ok(split && fake);
  assert.ok(duration(2,0,0)<duration(1,0,0));
  assert.ok(duration(3,1,0)<duration(3,0,0));
  assert.ok(duration(3,2,3)<duration(3,2,2));
});

test('a closer starting position keeps the swat outside the head bubble at different frame rates',()=>{
  for(const hz of [30,72,90]){
    const eye=pt(0,.24,.69);
    const field=layout(.6,.4,eye);
    const {state,step}=fight(field,()=>{});
    const h=player();
    let hit=false;
    for(let i=0;i<3*hz;i++){
      const b=state.shots[0];
      if(b.mode==='in') h.shape.palm=pt(b.b.x,b.b.y,.38);
      step(1/hz,eye,[h],[]);
      if(b.mode==='off')continue;
      assert.ok(Math.hypot(b.p.x,b.p.y-eye.y,b.p.z-eye.z)>=CLEAR-1e-7);
      if(b.mode==='out'){
        assert.ok(b.p.z>=NEAR && b.p.z<=FAR);
        hit=true;break;
      }
    }
    assert.ok(hit);
  }
});
