import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '@iwsdk/core';
import { createFlight } from './flight.js';
import { streamRow } from './circuit.js';
import { clearance } from './room.js';

const glass=-.018;
function pilot(hz,width=1.1,height=.66,eyeZ=.8,controller=false){
  const {step,state:s}=createFlight(width,height,()=>.5,{glass,route:streamRow});
  const palm=new Vector3(-.046,-.056,eyeZ-.396);
  const source=controller?Object.assign(palm,{id:'left',hand:false}):{id:'right',hand:true,shape:{palm}};
  const hands=[source],empty=[],delta=new Vector3();
  function tick(lost=false){
    step(1/hz,lost?empty:hands,empty,eyeZ);
    assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
  }
  tick();
  function enter(){
    const base=s.lap;
    for(let i=0;i<=12;i++){
      const q=s.hoop;
      assert.equal(q.entry,i===12);
      for(let j=0;j<4*hz && s.hoop===q;j++){
        palm.addScaledVector(delta.subVectors(q.pilot,s.pilot).normalize(),.164/hz);
        tick();
      }
      assert.equal(s.struck?.index,q.index,'failed to reach regular gate '+q.index);
      if(!q.entry)for(let j=0;j<hz*.22;j++)tick();
    }
    assert.equal(s.lap,base+1);
    assert.ok(s.rush.active && s.pos.z<glass);
    assert.equal(s.rush.visible,7);
    assert.ok(s.gates[6].center.z< -13);
  }
  return {s,palm,tick,enter};
}

test('successive 12-ring legs enter a timed 15-gate rush, then rebase at the resting palm',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    const {s,palm,tick,enter}=pilot(hz,1.1,.66,.8,controller);
    const r=s.rush;
    for(let lap=1;lap<=6;lap++){
      enter();
      const origin=palm.clone(),start=s.pilot.clone();
      let hits=0,previous=0;
      for(let frame=1;frame<=8*hz;frame++){
        const q=s.hoop;
        const x=origin.x+(q.pilot.x-start.x)/2.55;
        const y=origin.y+(q.pilot.y-start.y)/2.32;
        palm.x+=(x-palm.x)*.16;palm.y+=(y-palm.y)*.16;
        palm.z=origin.z+(.404-origin.z)*Math.min(1,frame/hz)+.04*Math.sin(frame/hz*4);
        const z=q.center.z;
        tick();
        if(s.events.includes('ring'))hits++;
        if(frame>hz*.32)assert.ok(Math.abs(s.pos.z-glass+1)<1e-6);
        if(frame<8*hz){
          assert.ok(r.active && s.hoop===s.gates[0]);
          if(q===s.hoop)assert.ok(q.center.z>z,'no backward hitch after a hit');
          assert.ok(r.speed>=previous);
          previous=r.speed;
          for(let i=0;i<r.visible;i++)assert.ok(s.gates[i].center.z<glass);
        }
      }
      assert.equal(hits,15);
      assert.equal(r.passed,15);
      assert.ok(r.breaking && r.speed>4.9 && s.events.includes('breakout'));
      let portals=0;
      for(let i=0;r.breaking;i++){
        assert.ok(i<hz*.35+2);
        palm.z-=.13/hz;
        tick();
        if(s.events.includes('portal'))portals++;
        assert.ok(!s.events.includes('ring'));
      }
      assert.equal(portals,1);
      assert.ok(s.pos.z>glass && s.hoop.center.z>glass);
      assert.equal(s.lap,lap);
      assert.equal(s.count,0);
      const parked=s.pos.clone();
      for(let i=0;i<hz*.35;i++)tick();
      assert.ok(parked.distanceTo(s.pos)<.0001,'resting palm must not tow Pip');
      for(let i=0;i<hz*.2;i++){palm.z-=.001;tick();}
      assert.ok(s.pos.z<parked.z-.017);
    }
  }
});

test('a lost hand misses without scoring, slowing the world or aborting the breakout',()=>{
  for(const hz of [72,90]){
    const {s,tick,enter}=pilot(hz);
    enter();
    for(let i=0;i<8*hz;i++){
      tick(true);
      assert.equal(s.rush.hits,0);
      assert.equal(s.rush.speed,2.95);
    }
    assert.ok(s.rush.breaking);
    for(let i=0;i<hz*.5;i++)tick(true);
    const parked=s.pos.clone();
    for(let i=0;i<hz*.4;i++)tick();
    assert.ok(!s.rush.active && !s.rush.breaking && s.pos.distanceTo(parked)<.001);
  }
});

test('a pure palm-depth sweep cannot steer in the tunnel, even on a small wall',()=>{
  for(const [w,h,z] of [[.6,.4,.65],[2.8,1.8,1.41]]){
    const {s,palm,tick,enter}=pilot(90,w,h,z);
    enter();
    for(let i=0;i<50;i++)tick();
    const start=s.pos.clone();
    for(let i=0;i<630;i++){
      palm.z+=.002*Math.cos(i/58);
      tick();
      assert.ok(s.pos.distanceTo(start)<.008);
    }
    while(s.rush.active || s.rush.breaking)tick();
    assert.ok(s.rush.hits<15 && s.pos.z>glass);
  }
});

test('a wide miss skips just its boost and the following hit starts a fresh scale',()=>{
  const {s,tick,enter,palm}=pilot(90);
  enter();
  const origin=palm.clone(),start=s.pilot.clone(),r=s.rush;
  const speeds=[],streaks=[];
  let last=0;
  while(r.passed<4){
    const q=s.hoop;
    const x=origin.x+((q.index===1?-.21:q.pilot.x)-start.x)/2.55;
    const y=origin.y+(q.pilot.y-start.y)/2.32;
    palm.x+=(x-palm.x)*.15;palm.y+=(y-palm.y)*.15;
    tick();
    if(last!==r.passed){
      speeds.push(r.speed);
      streaks.push(r.streak);
      last=r.passed;
    }
  }
  assert.deepEqual(streaks,[1,0,1,2]);
  assert.ok(speeds[1]>speeds[0] && speeds[1]===speeds[2] && speeds[3]>speeds[2]);
});
