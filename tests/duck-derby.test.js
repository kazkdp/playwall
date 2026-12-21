import test from 'node:test';
import assert from 'node:assert/strict';
import { center, width, courses, newRace, playerZ, stepRace, R, LIP, propX } from '../src/games/duck-derby/race.js';
import { cast, emptyJet, handChoice } from '../src/games/duck-derby/aim.js';

const push = (d,offset=0) => ({on:true,x:d.x+offset,z:playerZ(d.s)+.084});
const off = {on:false};
function play(race,seconds,aim,rate=90) {
  const d=race.ducks[0];
  for (let i=0;i<Math.round(rate*seconds);i++) stepRace(race,aim(d),1/rate);
  return d;
}

test('Duck Derby waits for a hit, accelerates, coasts and overtakes a moving rival', () => {
  const r=newRace(), d=r.ducks[0], red=r.ducks[1];
  play(r,2,()=>({on:true,x:.25,z:.24}));
  assert.equal(r.phase,'ready');
  play(r,.2,push);
  play(r,.84,()=>off);
  assert.ok(red.s>d.s);
  const drifting=d.v;
  play(r,1.35,push);
  assert.ok(d.v>drifting+.28 && d.s>red.s && red.look>0);
  play(r,1,()=>off);
  assert.ok(d.v>.12 && d.v<.28);
});

test('opposite flanks steer across the lane at both headset rates',()=>{
  for (const hz of [72,90]) {
    const r=newRace(); r.ducks[1].x=.278;
    const d=play(r,.57,p=>push(p,-.069),hz);
    assert.ok(d.x>.035);
    play(r,.83,p=>push(p,.069),hz);
    assert.ok(d.x<-.1);
  }
});

test('a simulated stream can win each course and mirror with small pointing errors',()=>{
  for(let i=0;i<2*courses.length;i++) {
    const race=newRace(i), d=race.ducks[0], jet=emptyJet();
    const origin={x:i%2 ? .185 : -.185,y:.19,z:.41};
    const hz=i%2?72:90;
    for (let frame=0;frame<hz*37 && !d.place;frame++) {
      const x=d.x-origin.x+.011*Math.sin(frame*.08);
      const z=playerZ(d.s)+.073-origin.z;
      const y=-origin.y+.085*(x*x+z*z);
      const n=Math.hypot(x,y,z);
      cast(jet,race,origin,{x:x/n,y:y/n,z:z/n});
      stepRace(race,jet,1/hz);
    }
    assert.equal(d.place,1);
    assert.equal(race.phase,'party');
    assert.equal(stepRace(race,off,.1),false);
    play(race,3.6,()=>off);
    assert.ok(stepRace(race,off,.01));
  }
});

test('the aiming hand keeps the nozzle through small dropouts, with automatic handover',()=>{
  const choose=handChoice();
  const left={id:'left',x:-.18,y:0,z:.5,dir:{x:0,y:-.3,z:-.95}};
  const right={...left,id:'right',y:-.36};
  assert.equal(choose([left,right],.01),left);
  assert.equal(choose([right],.04),null);
  assert.equal(choose([right],.34),right);
  const jet=emptyJet();
  cast(jet,newRace(),{x:0,y:.12,z:.42},left.dir);
  assert.ok(jet.on);
  cast(jet,newRace(),{x:0,y:.12,z:.42},{x:0,y:.4,z:.9});
  assert.ok(!jet.on);
});

test('a frontal buoy collision costs momentum but the current flushes the toy past',()=>{
  const r=newRace(), p=r.course.props[0], d=r.ducks[0];
  r.phase='racing'; d.s=p.s-.105; d.x=propX(r,p); d.v=.53;
  play(r,.05,()=>off);
  assert.ok(d.hit>0 && d.v<.35);
  play(r,2,()=>off);
  assert.ok(d.s>p.s+.12);
});

test('the narrow channel beats the detour, cascades launch then re-float',()=>{
  function branch(side) {
    const r=newRace(1), d=r.ducks[0];
    r.phase='racing'; d.s=3.54; d.v=.4; d.x=center(r,d.s)+side*.235;
    return play(r,.74,push).s;
  }
  assert.ok(branch(1)>branch(-1)+.14);
  const r=newRace(2), d=r.ducks[0];
  r.phase='racing'; d.s=2.2; d.v=.52;
  play(r,.65,push);
  assert.ok(d.y>.06 && d.air);
  play(r,.69,push);
  assert.ok(!d.air && Math.abs(d.y)<.02);
});

test('all courses and mirrors have room for the toys and recover even with no further spray',()=>{
  for (let i=0;i<courses.length*2;i++) {
    const r=newRace(i);
    for (let s=-LIP;s<r.course.length;s+=.02) {
      assert.ok(width(r,s)>R*3);
      assert.ok(Math.abs(center(r,s))+width(r,s)<.51);
    }
    play(r,.1,push);
    for (let j=0;j<120*72 && r.phase==='racing';j++) {
      stepRace(r,off,1/72);
      for (const d of r.ducks) assert.ok(Math.abs(d.x-center(r,d.s))<=width(r,d.s)-R+1e-7);
    }
    assert.equal(r.phase,'party');
    assert.equal(r.ducks[0].place,r.ducks.length);
  }
});

test('bad tracking samples cannot fire, take ownership or keep a stale hit',()=>{
  const choose=handChoice();
  const bad={id:'left',x:NaN,y:0,z:.5,dir:{x:0,y:-.3,z:-.95}};
  assert.equal(choose([bad],.05),null);
  const jet=emptyJet();
  jet.on=jet.contact=true;
  cast(jet,newRace(),bad,bad.dir);
  assert.equal(jet.on,false);
  assert.equal(jet.contact,false);
});

test('a later course is still steerable after an update stall',()=>{
  const race=newRace(3), d=race.ducks[0];
  stepRace(race,push(d),8);
  assert.ok(race.time<=.101);
  play(race,.4,p=>push(p,.06));
  assert.ok(Number.isFinite(d.x) && d.s>0 && d.x<-.09);
});
