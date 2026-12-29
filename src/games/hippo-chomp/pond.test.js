import test from 'node:test';
import assert from 'node:assert/strict';
import { pond, STEP, collide, bank, RIM, inBite, CHILLI, GOLD, PLAIN } from './pond.js';
import { placement, detector, TAIL, BUTTON_X, BUTTON_Z } from './slap.js';

test('collision separates, swaps normal velocity once and preserves tangent', () => {
  const a = { x:0,z:0,r:.01,vx:1,vz:.15 }, b = { ...a,x:.018,vx:-1 };
  assert.equal(collide(a,b),2);
  assert.ok(a.vx<-.9 && b.vx>.9);
  assert.equal(a.vz,.15);
  assert.ok(Math.abs(b.x-a.x-.02)<1e-10);
  b.x -= .003;
  const v = b.vx;
  assert.equal(collide(a,b),0);
  assert.equal(b.vx,v);
  b.x = RIM;
  bank(b);
  assert.equal(b.x,RIM-b.r);
  assert.ok(b.vx<0);
});

function aimed(kind) {
  const s = pond();
  s.start();
  Object.assign(s.balls[0],{ kind,x:0,z:.16,vx:0,vz:0,air:0 });
  return s;
}

test('a forward stroke catches grounded beads inside the cone once, gold pays five', () => {
  for (const kind of [PLAIN,GOLD]) {
    const s = aimed(kind), h = s.hippos[0];
    assert.equal(inBite(h,{ x:.12,z:.22,r:.012 }),false);
    assert.equal(inBite(h,{ x:0,z:.22,r:.012,air:.1 }),false);
    assert.equal(inBite(h,{ x:0,z:-.22,r:.012 }),false);
    assert.ok(s.slap());
    assert.ok(!s.slap());
    s.update(7*STEP);
    assert.equal(h.score,kind===GOLD ? 5 : 1);
    assert.equal(s.live,0);
    assert.equal(s.phase,'pour');
  }
});

test('chilli refunds four into the dish even with an empty tube', () => {
  for (const score of [0,7]) {
    const s = aimed(CHILLI), h = s.hippos[0];
    h.score = score;
    s.slap(); s.update(.05);
    assert.equal(h.score,Math.max(0,score-4));
    assert.equal(s.live,4);
    assert.equal(s.balls.filter(b=>b.live && b.kind===PLAIN && b.air && b.vz<0).length,4);
    assert.ok(h.sneeze>.95);
    s.update(1);
    assert.equal(h.sneeze,0);
  }
});

test('fixed steps agree across frame sizes', () => {
  const a = pond(), b = pond();
  a.start(); b.start();
  for (let j=0;j<300;j++) {
    if (j%12===0) { a.slap(); b.slap(); }
    a.update(STEP*4);
    for (let k=0;k<4;k++) b.update(STEP);
  }
  assert.deepEqual(a.balls,b.balls);
  assert.deepEqual(a.hippos,b.hippos);
});

test('one halfway burst, joint gold rush, final bite, crown and fresh rematch', () => {
  let bursts = 0, wins = 0, rush = false;
  const s = pond(type=>{
    if (type==='burst') { assert.equal(s.eaten,14); bursts++; }
    if (type==='win') wins++;
  });
  assert.equal(s.live,0);
  s.start();
  for (let j=0;j<3600 && s.phase!=='won';j++) {
    s.update(STEP);
    if (s.gold && s.hippos.slice(1).every(h=>h.reach>.96)) rush = true;
    assert.equal(s.live,s.balls.filter(b=>b.live).length);
  }
  assert.ok(rush);
  assert.equal(bursts,1);
  assert.equal(s.phase,'won');
  assert.equal(s.live,0);
  assert.equal(s.dropped,43);
  assert.equal(s.eaten,51);
  assert.equal(s.hippos[s.winner].score,Math.max(...s.hippos.map(h=>h.score)));
  s.update(1);
  assert.equal(wins,1);
  assert.ok(s.slap());
  assert.equal(s.round,2);
  assert.equal(s.winner,-1);
  assert.ok(s.hippos.every(h=>h.score===0));
  assert.equal(s.live,1);
});

test('wall clearance, swept palm crossing, rearm, lost tracking and rematch button', () => {
  for (const w of [.55,1.1,2]) {
    const fit = placement(-.018,.23,w);
    const rim = fit.z+.018+.288*fit.scale;
    assert.ok(rim>=.22 && rim<=.32);
    const sample = detector(fit);
    const stroke = (y,x=0,z=TAIL,won=false,curl=0) => sample(.02,[{ id:'left',shape:{
      curl, palm:{x:x*fit.scale,y:fit.y+y*fit.scale,z:fit.z+z*fit.scale},
    }}],won);
    assert.ok(!stroke(.21,-.15));
    assert.ok(stroke(.025,.15));
    for (let i=0;i<12;i++) assert.ok(!stroke(.1));
    assert.ok(!stroke(.128));
    assert.ok(!stroke(.06));
    stroke(.18);
    sample(.02,[]);
    assert.ok(!stroke(.05));
    stroke(.18);
    assert.ok(!stroke(.06,0,TAIL,false,.9));
    stroke(.18,BUTTON_X,BUTTON_Z);
    assert.ok(!stroke(.06,BUTTON_X,BUTTON_Z));
    stroke(.18,BUTTON_X,BUTTON_Z);
    assert.ok(stroke(.06,BUTTON_X,BUTTON_Z,true));
  }
});
