import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import game,{scan} from '../src/games/ghost-gulp/game.js';
import { newRound, step } from '../src/games/ghost-gulp/round.js';
import { castList, GOLD, LIMIT, rooms, season, royal, sovereigns } from '../src/games/ghost-gulp/cast.js';
import { playfield, destination, react } from '../src/games/ghost-gulp/flight.js';
import { contact } from '../src/games/ghost-gulp/suction.js';
import { owner } from '../src/games/ghost-gulp/vacuum.js';

function seeded(seed=811) {
  return season(()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296));
}
const doors=Array.from({length:5},(_,i)=>({x:i===0?0:i%2?.24:-.24,y:0,z:-.36,r:.036}));
function fresh(practice=true,z=.79,deck=seeded()) {
  return newRound(playfield({x:0,y:.24,z}),doors,deck,practice);
}
const idle={x:0,y:.07,z:.42,dx:0,dy:0,dz:-1,on:false};
function aim(g,z=idle.z) {
  const d=new Vector3(g.x,g.y-idle.y,g.z-z).normalize();
  return {...idle,z,dx:d.x,dy:d.y,dz:d.z,on:true};
}
function run(s,seconds,ray=()=>idle,event,hz=90) {
  for(let i=0;i<Math.round(seconds*hz);i++) step(s,1/hz,ray(),event);
}
function pilot(s,until,seconds=140,hz=90,onEvent) {
  let target;
  for(let i=0;i<hz*seconds && !until();i++) {
    if(!target?.live || target.exit || target.reel)
      target=s.ghosts.find(g=>g.live && !g.exit && !g.reel && g.age>1.24);
    step(s,1/hz,target?aim(target,s.field.eye.z-.36):idle,onEvent);
  }
  assert.ok(until(),`stuck in ${s.phase} chapter ${s.chapter} at ${s.count}`);
}

test('deals all rooms and all bosses independently without a boundary repeat',()=>{
  const deck=seeded(), nights=Array.from({length:28},()=>deck.deal());
  for(let i=0;i<nights.length;i+=4){
    assert.equal(new Set(nights.slice(i,i+4).flatMap(n=>n.hunts)).size,rooms.length);
    if(i) assert.notEqual(nights[i-1].hunts[2],nights[i].hunts[0]);
  }
  for(let i=0;i<nights.length;i+=7){
    const kings=nights.slice(i,i+7).map(n=>n.king);
    assert.deepEqual(new Set(kings),new Set(sovereigns));
    assert.ok(kings.every(royal));
    if(i) assert.notEqual(nights[i-1].king,nights[i].king);
  }
  assert.notDeepEqual(nights[0].hunts,seeded(63).deal().hunts);
  assert.equal(new Set([...rooms.flatMap(r=>r.kinds),...nights.map(n=>n.king)]).size,castList.length);
});

test('a pause or a long wait cannot use up the hunt, and the practice ghost is free',()=>{
  const s=fresh();
  run(s,12);
  assert.equal(s.phase,'attract');
  pilot(s,()=>s.phase==='opening');
  assert.equal(s.score,0);
  run(s,.3);
  const time=s.time;
  run(s,3,()=>null);
  assert.equal(s.time,time);
  run(s,100);
  assert.equal(s.phase,'play');
  assert.equal(s.chapter,0);
  assert.equal(s.progress,0);
  assert.equal(s.ghosts.length,LIMIT);
  assert.ok(s.ghosts.some(g=>g.live));
});

test('cone tolerates an imperfect aim without reaching through the player',()=>{
  const g={x:0,y:idle.y,z:0,r:.075,strain:0};
  assert.equal(contact(g,idle),1);
  g.x=.11;
  assert.ok(contact(g,idle)>0 && contact(g,idle)<1);
  g.x=.21;
  assert.equal(contact(g,idle),0);
  assert.ok(contact(g,idle,1)>0);
  g.x=0;g.z=1;
  assert.equal(contact(g,idle),0);
});

test('extension lags the pull, recoils on release, then commits the head before awarding a catch',()=>{
  const s=fresh(), g=s.ghosts[0];
  run(s,2);
  run(s,.11,()=>aim(g));
  assert.ok(g.tension>0 && g.tension<g.strain);
  run(s,.62);
  assert.equal(g.strain,0);
  assert.ok(g.tension<.02 && g.live);
  pilot(s,()=>g.reel>.48);
  const old=g.reel;
  run(s,1,()=>null);
  assert.equal(g.reel,old);
  assert.equal(s.phase,'attract');
  run(s,.5);
  assert.equal(s.phase,'opening');
});

test('gold grants five, a rapid sweep powers the vortex, and the boost runs out',()=>{
  const s=fresh(false);
  run(s,5.8);
  const live=s.ghosts.filter(g=>g.live && g.age>1.5);
  assert.ok(live.length>=3);
  live[0].kind=GOLD;
  for(let i=1;i<3;i++) live[i].kind=0;
  const events=[];
  step(s,1/90,{...idle,on:true});
  for(let i=0;i<3;i++) {
    live[i].reel=.999;
    step(s,1/90,aim(live[i]),e=>events.push(e));
  }
  assert.equal(s.score,7);
  assert.equal(s.combo,3);
  assert.equal(events.filter(e=>e==='tornado').length,1);
  run(s,.5);
  assert.ok(s.pressure>.85);
  run(s,5);
  assert.equal(s.tornado,0);
  assert.ok(s.pressure<.001);
  const g=s.ghosts.find(g=>g.live && !g.exit && g.age>1.8);
  g.reel=.999;
  step(s,1/90,idle);
  assert.equal(s.combo,1);
});

test('a parked vacuum cannot power a tornado or beat the boss',()=>{
  const s=fresh(false);
  run(s,150,()=>({...idle,on:true}),e=>assert.notEqual(e,'tornado'));
  assert.equal(s.phase,'play');
  assert.ok(s.count<30);
  pilot(s,()=>s.phase==='boss');
  run(s,30,()=>({...idle,on:true}));
  assert.equal(s.phase,'boss');
  assert.equal(s.boss,false);
});

test('two boss hand releases persist, the crown comes off first, and only one jar is dispensed',()=>{
  const s=fresh(false);
  pilot(s,()=>s.phase==='boss');
  const king=s.ghosts.at(-1),events=[];
  const record=e=>events.push(e);
  pilot(s,()=>king.grips===1,10,90,record);
  const side=king.tx;
  run(s,2.8);
  assert.ok(king.live && king.strain>=.31);
  pilot(s,()=>king.grips===2,10,90,record);
  assert.ok(side*king.tx<0);
  pilot(s,()=>king.crown>0,10,90,record);
  assert.ok(!s.boss && king.live);
  const before=s.score;
  pilot(s,()=>s.phase==='award',10,90,record);
  run(s,3,()=>idle,record);
  assert.equal(s.score,before+10);
  assert.equal(s.progress,1);
  assert.equal(s.prize,king.kind);
  assert.deepEqual(events.filter(e=>['slip','crown','award'].includes(e)),['slip','slip','crown','award']);
});

test('optional furniture anchors are transformed from world space and unsafe or stale candidates are skipped',()=>{
  const s=fresh(false,1.45),f=s.field;
  const good={label:'COUCH',min:[1.51,-.64,.31],max:[1.86,-.4,.59]};
  scan(f,[good,{...good,label:'wall'},{...good,min:null},
    {...good,max:[1.8,9,.5]},{...good,min:[1.7,-.1,1.1],max:[2.1,.1,1.52]}],
    new Matrix4().makeTranslation(-2,0,0));
  assert.equal(f.perches.length,1);
  s.chapter=1;s.quiet=0;
  const g={kind:0,role:castList[0],serial:1,steps:1,side:1};
  destination(s,g);
  assert.equal(g.state,'perch');
  assert.ok(g.ty>-.4 && g.tx<0);
  scan(f,null,new Matrix4());
  assert.equal(f.perches.length,0);
});

test('stationary clearance sweep covers deep and shallow rooms with no lost targets',()=>{
  for(const z of [.57,.79,1.16,1.92]) {
    const s=fresh(false,z);
    s.field=playfield(s.field.eye,{x0:-1.12,x1:1.19,z1:1.45,floorY:-1.1,ceilY:.78});
    let maxDepth=0;
    for(let i=0;i<72*60;i++) {
      step(s,1/72,idle);
      for(const g of s.ghosts) {
        if(!g.live || g.exit || g.age<1.7) continue;
        assert.ok(g.x-g.r>=-1.121 && g.x+g.r<=1.191);
        assert.ok(g.y+g.r<=.78 && g.y-g.r>=-1.1);
        assert.ok(g.z>0 && g.z<=1.45 && g.z<z);
        assert.ok(Math.hypot(g.x,g.y-.24,g.z-z)-g.r>.49);
        maxDepth=Math.max(maxDepth,g.z);
      }
    }
    if(z>=.79) assert.ok(maxDepth>.35);
  }
});

test('three complete nights can be cleared from one stance at 72 and 90 Hz',()=>{
  for(const hz of [72,90]) {
    const deck=seeded(hz);
    for(const z of [.57,.79,1.68]) {
      const s=fresh(false,z,deck);
      pilot(s,()=>s.phase==='award',150,hz);
      assert.ok(s.count>=31 && s.boss);
    }
  }
});

test('invalid tracking is rejected and a fresh pinch or trigger transfers ownership',()=>{
  const l={id:'left',hand:true,x:0,y:0,z:.5,dir:{x:0,y:0,z:-1},shape:{pinch:1}};
  const r={...l,id:'right',hand:false,shape:null};
  assert.equal(owner([l,r],'right'),l);
  assert.equal(owner([l,{...r,start:true}],'left').id,'right');
  assert.equal(owner([{...r,z:NaN},{...l,dir:{x:0,y:0,z:0}}],'left'),null);
});

test('jar can be lifted, held past auto-advance, released and rung through to a fresh night',()=>{
  const calls=[], group=new Group(), head=new Group();
  head.position.set(0,.24,.772);
  const create=()=>game.create({PW:.6,PH:.4,group,head,room:{glassZ:-.018,setPortal:v=>calls.push(v)}});
  const a=create(), hand={id:'right',x:0,y:-.006,z:.612,dir:new Vector3(0,0,-1),active:true};
  let t=0;
  function frame(hands=[hand],touches=[]) {a.update(1/72,t+=1/72,touches,hands);}
  const s=a.state.round;
  // Start the final encounter directly. All input and interactions below
  // are real game updates using synthetic wall-local controller poses.
  s.ghosts[0].live=false;
  s.phase='hush'; s.chapter=2;
  for(let i=0;i<72*24 && s.phase!=='award';i++) {
    const king=s.ghosts.at(-1);
    if(king.live) hand.dir.set(king.x,king.y-.067,king.z-.63).normalize();
    frame();
  }
  assert.equal(s.phase,'award');
  assert.equal(a.state.prize,s.king);
  hand.active=false;
  for(let i=0;i<120;i++) frame();
  hand.x=-.091;hand.y=.116;hand.z=.342;hand.active=true;
  for(let i=0;i<72*12;i++) frame();
  assert.equal(s.held,true);
  assert.equal(a.state.round,s);
  hand.active=false;
  frame();
  assert.equal(s.held,false);
  frame([hand],[{x:.154,y:.034,d:.312}]);
  assert.equal(a.state.round.night,2);
  assert.equal(a.state.prize,null);
  assert.equal(a.state.round.score,0);
  assert.equal(a.state.round.combo,0);
  assert.equal(a.state.round.phase,'opening');
  frame([]);
  assert.equal(a.state.ray,null);
  a.dispose();a.dispose();frame();
  assert.equal(a.state.hand,null);
  const b=create();
  assert.notEqual(a.state.round,b.state.round);
  assert.equal(b.state.round.phase,'attract');
  b.dispose();
  assert.deepEqual(calls,[false,true,false,true]);
});

test('one cheek jam precedes a committed pop even when tracking pauses mid-gulp',()=>{
  const s=fresh(),events=[];
  const record=name=>events.push(name);
  pilot(s,()=>s.jam>.65,10,72,record);
  assert.equal(s.phase,'attract');
  const reel=s.ghosts[0].reel;
  run(s,1,()=>null,record);
  assert.equal(s.ghosts[0].reel,reel);
  run(s,.63,()=>idle,record);
  assert.equal(s.phase,'opening');
  assert.deepEqual(events.filter(e=>['gulp','jam','practice'].includes(e)),['gulp','jam','practice']);
  assert.equal(s.kick,0);
});

test('a helper reacts to losing its friend, not the replacement in the same slot',()=>{
  const s=fresh(false);
  run(s,5.46);
  const [g,friend]=s.ghosts;
  for(const h of s.ghosts) if(h!==g && h!==friend) h.live=false;
  Object.assign(friend,{x:g.x+.13,y:g.y,z:g.z});
  react(s,g,'pull');
  assert.equal(friend.reaction,'help');
  g.serial+=500;
  step(s,1/72,idle);
  assert.equal(friend.reaction,'gasp');
  run(s,1);
  assert.equal(friend.reaction,'');
});

test('every monarch can be won with ordinary aim, even when escorts are ignored',()=>{
  for(const king of sovereigns){
    const s=fresh(false,1.04);
    s.phase='hush';s.chapter=2;s.king=king;
    const boss=s.ghosts.at(-1),events=[];
    let escorts=0,warp=false;
    for(let i=0;i<72*24 && s.phase!=='award';i++){
      step(s,1/72,boss.live?aim(boss,.68):idle,e=>events.push(e));
      escorts=Math.max(escorts,s.ghosts.filter(g=>g.live&&g.page).length);
      warp ||= !!boss.warp;
    }
    assert.equal(s.prize,king,castList[king].name);
    assert.equal(events.filter(e=>e==='award').length,1);
    assert.equal(events.filter(e=>e==='slip').length,2);
    assert.equal(s.ghosts.some(g=>g.live),false);
    assert.equal(warp,king===18);
    if([13,14,15,16,17].includes(king)) assert.ok(escorts>0);
  }
});

test('Glutton swallows unattended helpers, then a new night clears the encounter',()=>{
  const s=fresh(false,1.25);
  s.phase='hush';s.chapter=2;s.king=15;
  run(s,10);
  assert.equal(s.ghosts.at(-1).meals,3);
  assert.equal(s.score,0);
  assert.equal(s.ghosts.filter(g=>g.live).length,1);
  const next=fresh(false);
  assert.ok(next.ghosts.every(g=>!g.live));
  assert.equal(next.jam+next.kick+next.accent,0);
});

test('a moving streak advances through the four boosts and releases overdrive',()=>{
  const s=fresh(false);
  run(s,4);
  const target=s.ghosts[0],boosts=[];
  s.goal=25;
  for(let i=0;i<15;i++){
    Object.assign(target,{live:true,kind:0,role:castList[0],reel:.999,age:2,x:.11,y:.07,z:.18});
    s.sweep=.7;
    step(s,.02,aim(target),name=>{if(name==='boost') boosts.push(s.combo);});
  }
  assert.deepEqual(boosts,[5,8,12,15]);
  assert.ok(s.tornado>5);
  run(s,7);
  assert.equal(s.accent,0);
  assert.ok(s.pressure<.01);
});
