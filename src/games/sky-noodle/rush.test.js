import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '@iwsdk/core';
import { createFlight } from './flight.js';
import { rushSeconds, breakoutSeconds } from './rush.js';
import { arc, streamRow, flightPace, exitDistance } from './circuit.js';
import { airspace, rim, separate } from './courses.js';
import { makePip } from './pip.js';
import { clearance } from './room.js';

const glass=-.018;
function pilot(hz,width=1.1,height=.66,eyeZ=.8,controller=false,area){
  const {step,state:s}=createFlight(width,height,()=>.5,{glass,league:true,mode:3});
  const palm=new Vector3(-.046,-.056,eyeZ-.396);
  const source=controller?Object.assign(palm,{id:'left',hand:false}):{id:'right',hand:true,shape:{palm}};
  const hands=[source],empty=[],delta=new Vector3();
  function tick(lost=false){
    step(1/hz,lost?empty:hands,empty,eyeZ,0,.22,area);
    assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
  }
  tick();
  function enter(){
    const base=s.lap;
    const goal=s.goal;
    for(let i=0;i<=goal;i++){
      const q=s.hoop;
      assert.equal(q.entry,i===goal);
      for(let j=0;j<4*hz && s.hoop===q;j++){
        palm.addScaledVector(delta.subVectors(q.pilot,s.pilot).normalize(),.164/hz);
        tick();
      }
      assert.equal(s.struck?.index,q.index,'failed to reach regular gate '+q.index);
      if(!q.entry)for(let j=0;j<hz*.22;j++)tick();
    }
    assert.equal(s.lap,base+1);
    assert.ok(s.rush.active && s.pos.z<glass);
    assert.ok(s.rush.visible>=2 && s.rush.visible<=4);
    assert.ok(s.gates[3].center.z< -8);
  }
  return {s,palm,tick,enter};
}

test('successive fitted legs enter a timed 15-gate rush, then rebase at the resting palm',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    const {s,palm,tick,enter}=pilot(hz,1.1,.66,.8,controller);
    const r=s.rush;
    for(let lap=1;lap<=6;lap++){
      enter();
      assert.equal(s.sky,(lap-1)%4);
      const origin=palm.clone(),start=s.pilot.clone();
      let hits=0,previous=0;
      for(let frame=1;frame<=rushSeconds*hz;frame++){
        const q=s.hoop;
        const x=origin.x+(q.pilot.x-start.x)/(2.55*flightPace);
        const y=origin.y+(q.pilot.y-start.y)/(2.32*flightPace);
        palm.x+=(x-palm.x)*.16;palm.y+=(y-palm.y)*.16;
        palm.z=origin.z+(.404-origin.z)*Math.min(1,frame/hz)+.04*Math.sin(frame/hz*4);
        const z=q.center.z;
        tick();
        if(s.events.includes('ring'))hits++;
        if(frame>hz*.32/flightPace)assert.ok(Math.abs(s.pos.z-glass+1)<1e-6);
        if(frame<rushSeconds*hz){
          assert.ok(r.active && s.hoop===s.gates[0]);
          if(q===s.hoop)assert.ok(q.center.z>z,'no backward hitch after a hit');
          assert.ok(r.speed>=previous);
          previous=r.speed;
          for(let i=0;i<r.visible;i++){
            assert.ok(s.gates[i].center.z<glass);
            for(let j=0;j<i;j++)assert.ok(separate(s.gates[i],s.gates[j],s.eye));
          }
        }
      }
      assert.equal(hits,15);
      assert.equal(r.passed,15);
      assert.ok(r.breaking && r.speed>4.9*flightPace && s.events.includes('breakout'));
      assert.equal(s.sky,lap%4);
      let portals=0;
      for(let i=0;r.breaking;i++){
        assert.ok(i<hz*breakoutSeconds+2);
        palm.z-=.13/hz;
        tick();
        if(s.events.includes('portal'))portals++;
        assert.ok(!s.events.includes('ring'));
      }
      assert.equal(portals,0);
      assert.ok(Math.abs(s.pos.z-glass+exitDistance)<1e-6);
      assert.ok(s.hoop.center.z<s.pos.z-.5 && s.gates[1].center.z<s.hoop.center.z-.35);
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
    for(let i=0;i<rushSeconds*hz;i++){
      tick(true);
      assert.equal(s.rush.hits,0);
      assert.equal(s.rush.speed,2.95*flightPace);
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
    assert.ok(s.rush.hits<15 && s.pos.z<glass-1);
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
    const x=origin.x+((q.index===1?-.21:q.pilot.x)-start.x)/(2.55*flightPace);
    const y=origin.y+(q.pilot.y-start.y)/(2.32*flightPace);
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

const room={scanned:true,x0:-2.35,x1:2.1,z0:.15,z1:3.4,floorY:-1.3,ceilY:1.25,obstacles:[]};
test('a scanned room fits five full openings around alternating shoulders and through the pane',()=>{
  const space=airspace(1.1,.66,glass,streamRow),p=new Vector3();
  space.place(0,.22,.85,room);
  for(let i=0;i<52;i++){
    const [a,b]=space.gates,slot=i%13;
    assert.equal(a.room,slot>=6 && slot<=10);
    if(a.room){
      assert.ok(a.radius>=.16);
      assert.ok(a.center.distanceTo(space.eye)-rim*a.radius>.60);
      assert.equal(Math.sign(a.center.x),Math.floor(i/13)%2?-1:1);
      if(slot===8)assert.ok(a.center.z>space.eye.z+.6);
      assert.ok(space.toWorld(a.pilot,p).distanceTo(a.center)<1e-8);
      assert.ok(Math.abs(a.pilot.x)<.75 && a.pilot.z<.74);
    }
    if(a.room!==b.room){
      arc(a,b,.5,p);
      assert.ok(p.z===glass && Math.abs(p.x)<.47 && Math.abs(p.y)<.25);
    }
    space.advance();
  }
  pilot(90,1.1,.66,.85,false,room).enter();
});

test('room banks clear furniture, keep a stable aim on a rescan and fall back as a group',()=>{
  const wall={min:new Vector3(.46,-1,0),max:new Vector3(2.1,1.1,3)};
  const area={...room,obstacles:[wall]};
  const space=airspace(1.1,.66,glass,streamRow);
  space.place(0,.22,.8,area);
  for(let i=0;i<6;i++)space.advance();
  assert.ok(space.gates[0].center.x<-.8);
  assert.equal(space.fit(.8,{...area}),false);
  assert.equal(space.fit(.8,{...area,x0:-.68}),true);
  for(let i=0;i<5;i++){
    const q=space.gates[0];
    assert.ok(!q.room && q.center.z<glass && q.radius>.12);
    space.advance();
  }
  pilot(72,1.1,.66,.8,false,area).enter();
});

test('a shallow or unscanned room keeps the arc lateral and outside the viewer guard',()=>{
  for(const area of [{...room,scanned:false},{...room,z1:1.6,x0:-1.4,x1:1.35}]){
    const space=airspace(1.1,.66,glass,streamRow);
    space.place(0,.22,.8,area);
    for(let i=0;i<6;i++)space.advance();
    for(let i=0;i<5;i++){
      space.fit(.57,area,.18,.22);
      const q=space.gates[0];
      assert.ok(q.room && q.radius>=.16);
      assert.ok(Math.abs(q.center.x-.18)>.80);
      assert.ok(q.center.z+rim*q.radius<area.z1 && q.center.x+rim*q.radius<area.x1);
      if(!area.scanned)assert.ok(q.center.z<=.8);
      space.advance();
    }
  }
});

test('during the rush the nose faces down the course and the tail stays behind it inside the glass',()=>{
  const {s,enter,tick}=pilot(90);
  enter();
  const group=new Group(),pose=makePip(group,{}),head=group.getObjectByName('Pip');
  const axis=new Vector3();
  while(s.rush.active || s.rush.breaking){
    tick();
    const spine=pose(s,1/90,s.eye);
    axis.set(0,0,1).applyQuaternion(head.quaternion);
    if(s.rush.active && s.rush.elapsed>.45){
      assert.ok(axis.z<-.9);
      assert.ok(spine.at(-1).z>s.pos.z+.4 && spine.at(-1).z<glass-.15);
    }
    if(s.rush.breaking)assert.ok(axis.z<-.9 && s.pos.z<=glass-1);
  }
});
