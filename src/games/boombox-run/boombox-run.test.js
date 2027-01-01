import test from 'node:test';
import assert from 'node:assert/strict';
import { beat, chart, cues, clearance, contact, dodge, freezeCheck, hyper, performanceState,
  phaseAt, sample, targetZ, tracker } from './score.js';
import { mirror, percussion, mittenX } from './gestures.js';
import { soundtrack } from './audio.js';

test('the measured media grid has ordered, half-open sections',()=>{
  assert.equal(beat,.48);
  let before='intro';
  for(const phase of ['verse1','chorus1','verse2','freeze','finale','outro']){
    const t=cues[phase+'Start'];
    assert.equal(phaseAt(t-.00001),before);
    assert.equal(phaseAt(t),phase);
    const pulse=(t-cues.beatOffset)/beat;
    assert.ok(Math.abs(pulse-Math.round(pulse))<1e-7);
    before=phase;
  }
  assert.ok(cues.duration>cues.outroStart);
});

test('barrages accelerate, reserve three warning beats and never overwrite live fish',()=>{
  const events=chart();
  const last=Array(6).fill(-10);
  assert.equal(events[0].style,'practice');
  assert.deepEqual(events.slice(1,4).map(e=>e.lane),[-1,1,0]);
  const rows=events.filter(e=>phaseAt(e.t)==='verse2');
  assert.equal(rows.length,21);
  assert.equal(rows[16].style,'giant');
  for(const e of rows){
    const offset=Math.round((e.t-cues.verse2Start)/beat);
    assert.ok(offset%8<4);
  }
  assert.ok(events.at(-1).t+4*beat<=cues.lastBlast+1e-6);
  assert.ok(events.every(e=>e.t<cues.lastBlast));
  for(const [phase,n,interval] of [['verse1',32,2],['chorus1',16,4]]){
    const section=events.filter(e=>phaseAt(e.t)===phase);
    assert.equal(section.length,n);
    for(let i=1;i<n;i++)assert.ok(Math.abs(section[i].t-section[i-1].t-interval*beat)<1e-7);
  }
  for(const [i,e] of events.entries()){
    assert.notEqual(phaseAt(e.t),'freeze');
    if(e.type==='sweep'){
      assert.ok((events[i+1]?.t??cues.outroStart)-e.t>=4*beat-.00001);
    }else{
      assert.ok(e.t>last[e.slot]);
      last[e.slot]=e.t+(e.style==='normal'?1.94:4.2)*beat+.81;
    }
  }
});

test('palm sweep accepts gentle forward motion, never rest, withdrawal or reacquisition',()=>{
  const hand=tracker(),p={x:.1,y:0,z:.21};
  const move=z=>sample(hand,{x:.1,y:0,z:z-.018},.02,-.018);
  move(.211);assert.ok(!contact(hand,p));
  move(.209);assert.ok(contact(hand,p));
  move(.22);assert.ok(!contact(hand,p));
  move(.367);move(.06);assert.ok(contact(hand,p));
  sample(hand,null,.02);move(.21);assert.ok(!contact(hand,p));
  move(.85);move(.21);assert.ok(!contact(hand,p));
  move(.21);assert.ok(!contact(hand,p));
});

test('clearances preserve the comfort radius across lanes and lean depths',()=>{
  for(const head of [.48,.65,.79,1.1,1.45])for(const x of [-.24,0,.24])for(const y of [0,.14,.19]){
    const z=targetZ(head,x,y);
    assert.ok(Math.hypot(head-z,x,y)>=clearance-1e-6);
    assert.ok(z<=.72);
  }
  assert.ok(targetZ(.79)>0);
  assert.ok(targetZ(.49)<0);
});

test('the correct lean or duck must cross the threshold',()=>{
  assert.ok(dodge('duck',0,-.20));
  assert.ok(!dodge('duck',.28,-.19));
  assert.ok(dodge('leanL',-.22,0));
  assert.ok(!dodge('leanR',-.25,0));
  assert.ok(dodge('leanR',.22,.1));
});

function show(fast=false){
  const g=performanceState(),head={tracked:true,x:0,y:0,speed:0},palm={tracked:true,speed:0};
  const counts={launch:0,warn:0,judge:0,resolution:0,victory:0,clear:0};
  const fx={};
  for(const k of Object.keys(counts))fx[k]=()=>counts[k]++;
  g.start(fast);
  return {g,head,palm,counts,advance(t){g.advance(t,head,palm,palm,{x:0,y:0},fx);}};
}
test('one judgement on the fourth beat, even on a stalled clock, and no stale events on seek',()=>{
  const {advance,g,head,counts}=show();
  const t=cues.chorus1Start;
  advance(t);
  assert.equal(counts.launch,0);assert.equal(counts.warn,1);assert.equal(g.state.cue.pose,'leanL');
  head.x=-.235;
  advance(t+beat*2.98);assert.equal(g.state.stars,0);
  advance(t+beat*3);advance(t+beat*3);advance(t+beat*3.4);
  assert.equal(g.state.stars,2);assert.equal(counts.judge,1);
  advance(t+beat*4);advance(t+beat*7);
  assert.equal(counts.judge,1);advance(t+beat*7.87);
  assert.equal(counts.judge,2);assert.equal(g.state.dodges,1);
  advance(cues.outroStart);advance(cues.duration);
  assert.equal(counts.victory,1);assert.equal(g.state.cue,null);
});
test('stillness tolerates a single glitch, counts a wiggle and suspends on tracking gaps',()=>{
  const {g,head,palm}=show(), f=g.state.freeze;
  head.speed=.52;freezeCheck(f,.02,head,palm,palm);
  head.speed=0;freezeCheck(f,.05,head,palm,palm);assert.ok(f.still);
  palm.speed=.42;
  for(let i=0;i<7;i++)freezeCheck(f,.02,head,palm,palm);
  assert.ok(!f.still);
  const covered=f.seen;palm.tracked=false;
  for(let i=0;i<30;i++)freezeCheck(f,.02,head,palm,palm);
  assert.equal(f.seen,covered);
});

test('full tracks resolve Freeze once and replay without carrying score or cursor',()=>{
  const {g,advance,counts,palm}=show();
  for(const fast of [false,true]){
    g.start(fast);assert.equal(g.state.stars,0);
    assert.equal(g.state.rate,fast?hyper:1);
    for(let i=0;i<9000;i++){
      const t=i*.02;
      palm.speed=fast&&t>114&&t<115?.5:0;
      advance(t);
    }
    assert.equal(g.state.phase,'outro');
    assert.equal(g.state.bonus,fast?12:10);
    assert.equal(g.state.freeze.lights,fast?14:15);
    assert.equal(g.state.stars,g.state.bonus);
  }
  assert.deepEqual(counts,{launch:156,warn:54,judge:54,resolution:2,victory:2,clear:4});
});

test('media clock stays pitch-safe and disposes once, including a late play rejection',async()=>{
  const actions=[],master={};
  let reject;
  const volume={gain:{cancelScheduledValues(){},setTargetAtTime(){}},
    connect(node){assert.equal(node,master);},disconnect(){actions.push('volume');}};
  const source={connect(node){assert.equal(node,volume);return volume;},disconnect(){actions.push('detach');}};
  const element={play(){return new Promise((_,r)=>{reject=r;});},pause(){actions.push('stop');},
    removeAttribute(key){actions.push(key);},load(){actions.push('release');}};
  const music=soundtrack(element,{ctx:{createGain(){return volume;},createMediaElementSource(){return source;}},master},()=>actions.push('blocked'));
  music.play(hyper); assert.equal(element.playbackRate,1.18);assert.ok(element.preservesPitch);
  element.currentTime=31.4;assert.equal(music.time,31.4);
  music.dispose();music.dispose();reject(new Error('interrupted'));await Promise.resolve();
  assert.deepEqual(actions,['stop','detach','volume','src','release']);
});

test('Hyperspeed can still earn the double Freeze bonus in less real time',()=>{
  const {advance,g}=show(true);
  const frame=.02*hyper;
  for(let t=cues.freezeStart;t<cues.finaleStart+.1;t+=frame)advance(t);
  assert.equal(g.state.bonus,20);
  assert.equal(g.state.stars,20);
});

test('a slow rendering cadence covers the track, a seek across Freeze does not',()=>{
  const slow=show();
  for(let t=cues.freezeStart-.2;t<cues.finaleStart+.18;t+=.165)slow.advance(t);
  assert.equal(slow.g.state.bonus,10);
  const skipped=show();
  skipped.advance(cues.freezeStart);
  skipped.advance(cues.finaleStart);
  assert.equal(skipped.g.state.bonus,0);
});

test('either cone requires a deliberate tap and release, including after loss',()=>{
  const tap=percussion(),hand=tracker(),pair=[{x:-.09,y:0,z:.3},{x:.09,y:0,z:.3}];
  function move(x,z){
    sample(hand,{x,y:0,z},.04);return tap(hand,pair);
  }
  assert.equal(move(-.09,.51),-1);
  assert.equal(move(-.09,.32),0);
  assert.equal(move(-.09,.3),-1);
  assert.equal(move(.09,.31),-1);
  move(.09,.49);
  assert.equal(move(.09,.29),1);
  sample(hand,null,.02);tap(hand,pair);
  assert.equal(move(-.09,.32),-1);
  assert.equal(move(-.09,.29),-1);
});

test('a small wave works in either direction, tracking jumps do not',()=>{
  for(const dir of [-1,1]){
    const read=mirror(),hand=tracker();
    function move(x){
      sample(hand,{x:dir*x,y:0,z:.3},.04);
      return read(hand,{y:0},.04);
    }
    move(0);move(.032);
    assert.ok(move(0).wave>0);
    for(let i=0;i<25;i++)move(.4);
    assert.equal(move(-.4).wave,0);
  }
});

test('the visible swing forgives late moves, a sustained seated lean also counts',()=>{
  const t=cues.chorus1Start;
  for(const fast of [false,true]){
    const {advance,g,head}=show(fast);
    advance(t);advance(t+3*beat);
    head.x=-.16;advance(t+3.18*beat);
    assert.equal(g.state.dodges,0);
    advance(t+3.57*beat);
    assert.equal(g.state.dodges,1);
    head.x=0;advance(t+4*beat);
    head.x=.23;advance(t+6.52*beat);
    head.x=0;advance(t+7.23*beat);
    assert.equal(g.state.dodges,2);
  }
});

test('a failed look and a missing hand leave earlier lights intact and allow another try',()=>{
  const {advance,g,palm}=show();
  const start=cues.holdStart;
  for(let i=0;i<310;i++){
    const t=start+i*.02;
    palm.speed=i>=72&&i<144?.9:0;
    palm.tracked=i<144||i>=216;
    advance(t);
  }
  assert.equal(g.state.freeze.lights,9);
  assert.equal(g.state.bonus,4);
});

test('gold, bubbles, full charge and either replay use one score multiplier',()=>{
  const {g,advance}=show();
  for(const fast of [false,true]){
    g.start(fast);
    assert.equal(g.state.drums,0);assert.equal(g.state.blasts,0);
    assert.equal(g.state.charge,0);assert.equal(g.state.bubbles,0);
    assert.equal(g.drum(true),'drum');
    assert.equal(g.state.charge,0);
    assert.equal(g.state.drums,0);
    g.hit(4);g.collect();
    for(let i=0;i<8;i++)assert.equal(g.drum(),'drum');
    assert.ok(g.state.powered);
    assert.equal(g.drum(true),'drum');
    assert.equal(g.drum(),'blast');
    assert.equal(g.state.charge,0);
    assert.equal(g.state.stars,fast?14:7);
    advance(cues.holdStart);
    assert.equal(g.drum(),null);
    advance(cues.lastBlast);
    assert.equal(g.drum(),'final');
    assert.equal(g.drum(),null);
    assert.equal(g.state.finalBy,'player');
    assert.equal(g.state.stars,fast?24:12);
  }
});

test('the Captain completes an unclaimed final wave exactly once without player points',()=>{
  const g=performanceState(),h=tracker();
  let shots=0;
  const fx={clear(){},victory(){},assist(){shots++;assert.equal(g.drum(true),'final');}};
  g.start(false);
  for(let t=cues.lastBlast;t<cues.duration;t+=.04)g.advance(t,h,h,h,h,fx);
  assert.equal(shots,1);assert.equal(g.state.finalBy,'captain');
  assert.equal(g.state.stars,0);assert.equal(g.state.drums,0);
  g.start(true);assert.equal(g.state.finalBy,null);
});

test('normal replay keeps the starting reach and never overlaps the fast button',()=>{
  assert.equal(mittenX(0,1,true),mittenX(0,1,false));
  for(const scale of [.5,.75,1])for(const x of [-.16,0,.2]){
    assert.ok(.294*scale-mittenX(x,scale,true)>.124+.127);
  }
});

test('a green direction hint during the warning is not a free dodge',()=>{
  const {advance,g,head}=show();
  const t=cues.chorus1Start;
  advance(t);
  head.x=-.23;advance(t+beat);
  assert.ok(g.state.aligned);
  head.x=0;advance(t+beat*2);
  assert.equal(g.state.aligned,false);
  advance(t+beat*3.86);
  assert.equal(g.state.dodges,0);
});
