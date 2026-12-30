import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { disposeGame } from '../src/games/kit.js';
import game,{scan} from '../src/games/ghost-gulp/game.js';
import { newRound, step } from '../src/games/ghost-gulp/round.js';
import { bonus, FULL, SEALS, START, TURN } from '../src/games/ghost-gulp/nights.js';
import { castList, CREEPER, GOLD, LIMIT, MORSEL, rooms, season, SPLITTER } from '../src/games/ghost-gulp/cast.js';
import { playfield, react } from '../src/games/ghost-gulp/flight.js';
import { walls } from '../src/games/ghost-gulp/haunts.js';
import { contact } from '../src/games/ghost-gulp/suction.js';
import { inside, outline } from '../src/games/ghost-gulp/outline.js';
import { REACH, wander } from '../src/games/ghost-gulp/chase.js';
import { addJuice, CAPACITY, load, pour } from '../src/games/ghost-gulp/juice.js';
import { shelf, record, save, launch, nextPlace } from '../src/games/ghost-gulp/bottles.js';
import { arcPath } from '../src/games/ghost-gulp/shelf.js';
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
  assert.ok(until(),`stuck in ${s.phase} at ${s.count}`);
}

test('each shuffle deals all twelve rooms without a boundary repeat',()=>{
  const deck=seeded();
  let previous;
  for(let i=0;i<4;i++) {
    const batch=rooms.map(()=>deck.deal());
    assert.deepEqual(new Set(batch),new Set(rooms));
    assert.notEqual(batch[0],previous);
    previous=batch.at(-1);
  }
});

test('a pause or a long wait cannot use up the round, and the practice ghost is free',()=>{
  const s=fresh();
  run(s,12);
  assert.equal(s.phase,'attract');
  pilot(s,()=>s.phase==='opening');
  assert.equal(s.score,0);
  run(s,.3);
  const time=s.time;
  run(s,3,()=>null);
  assert.equal(s.time,time);
  run(s,40);
  assert.equal(s.phase,'play');
  assert.ok(s.remaining>START-42 && s.remaining<START-37);
  assert.equal(s.ghosts.length,LIMIT);
  assert.ok(s.ghosts.some(g=>g.live));
});

test('cone tolerates an imperfect aim without reaching through the player',()=>{
  const g={x:0,y:idle.y,z:0,r:.075,strain:0};
  assert.equal(contact(g,idle),1);
  g.x=.11;
  assert.ok(contact(g,idle)>0 && contact(g,idle)<1);
  g.x=.18;
  assert.equal(contact(g,idle),0);
  assert.ok(contact(g,idle,1)>0);
  g.x=0;g.z=1;
  assert.equal(contact(g,idle),0);
  // Anything further than an arm's length or so has to be walked up to.
  g.z=idle.z-REACH-g.r+.01;
  assert.ok(contact(g,idle)>0);
  g.z-=.02;
  assert.equal(contact(g,idle),0);
});

test('a squeeze hooks, a release springs it free half tired, and tracking loss freezes the gulp',()=>{
  const s=fresh(), g=s.ghosts[0],events=[];
  run(s,2);
  for(let i=0;i<900 && !g.hooked;i++) step(s,1/90,aim(g),e=>events.push(e));
  assert.ok(g.hooked && events.includes('hook'));
  run(s,.5,()=>aim(g));
  assert.ok(g.tension>0 && g.strain>.2);
  const progress=g.strain;
  run(s,.7,()=>idle,e=>events.push(e));
  assert.ok(events.includes('snap') && !g.hooked && g.live);
  assert.ok(g.worn>.4*progress && g.worn<progress);
  run(s,.5);
  assert.ok(g.tension<.05);
  pilot(s,()=>g.reel>.48);
  const old=g.reel;
  run(s,1,()=>null);
  assert.equal(g.reel,old);
  assert.equal(s.phase,'attract');
  run(s,.5);
  assert.equal(s.phase,'opening');
});

test('gold grants four juice, a rapid sweep powers the vortex, and the boost runs out',()=>{
  const s=fresh(false);
  run(s,5.8);
  const live=s.ghosts.filter(g=>g.live && g.age>1.5);
  assert.ok(live.length>=3);
  live[0].kind=GOLD;live[0].role=castList[GOLD];
  for(let i=1;i<3;i++) {live[i].kind=0;live[i].role=castList[0];}
  const events=[];
  step(s,1/90,{...idle,on:true});
  for(let i=0;i<3;i++) {
    live[i].reel=.999;
    step(s,1/90,aim(live[i]),e=>events.push(e));
  }
  assert.equal(s.tank.units,6);
  assert.equal(s.combo,3);
  assert.equal(events.filter(e=>e==='tornado').length,1);
  run(s,.5);
  assert.ok(s.pressure>.85);
  run(s,5);
  assert.equal(s.tornado,0);
  assert.ok(s.pressure<.001);
  run(s,9);
  const g=s.ghosts.find(g=>g.live && !g.exit && g.age>1.8);
  g.reel=.999;
  step(s,1/90,idle);
  assert.equal(s.combo,1);
});

test('optional furniture anchors are transformed from world space and unsafe or stale candidates are skipped',()=>{
  const s=fresh(false,1.45),f=s.field;
  const good={label:'COUCH',min:[1.51,-.64,.31],max:[1.86,-.4,.59]};
  scan(f,[good,{...good,label:'wall'},{...good,min:null},
    {...good,max:[1.8,9,.5]},{...good,min:[1.7,-.1,1.1],max:[2.1,.1,1.52]}],
    new Matrix4().makeTranslation(-2,0,0));
  assert.equal(f.perches.length,1);
  let seats=0;
  run(s,2);
  const g=s.ghosts[0];
  for(let i=0;i<30;i++) {
    wander(s,g);
    if(g.state==='perch') {seats++;assert.ok(g.ty>-.4 && g.tx<0);}
  }
  assert.ok(seats>0);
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
        assert.ok(g.z>0 && g.z<=1.45);
        assert.ok(Math.hypot(g.x,g.y-.24,g.z-z)-g.r>.49);
        maxDepth=Math.max(maxDepth,g.z);
      }
    }
    if(z>=.79) assert.ok(maxDepth>.35);
  }
});

test('the clock runs on tracked time only and ends the round at 72 and 90 Hz',()=>{
  for(const hz of [72,90]){
    const s=fresh();
    run(s,150,()=>idle,null,hz);
    assert.equal(s.ghosts.filter(g=>g.live).length,1);
    pilot(s,()=>s.phase==='play',12,hz);
    let ticks=0;
    const record=name=>{if(name==='softTick') ticks++;};
    run(s,30,()=>idle,record,hz);
    const time=s.remaining;
    run(s,10,()=>null,record,hz);
    assert.equal(s.remaining,time);
    assert.ok(Math.abs(time-(START-30))<.05);
    run(s,time-.06,()=>idle,record,hz);
    assert.equal(s.phase,'play');
    run(s,.12,()=>idle,record,hz);
    assert.equal(s.phase,'finale');
    assert.equal(ticks,10);
    assert.equal(s.remaining,0);
  }
});

test('every bottle buys time, less each night and never more than the dial holds',()=>{
  const s=fresh(false);
  run(s,2);
  s.remaining=20;
  fill(s);
  run(s,1);
  assert.ok(Math.abs(s.remaining-(20-1+bonus(1)))<.05);
  for(let n=1;n<12;n++) assert.ok(bonus(n+1)<=bonus(n) && bonus(n+1)>0);
  s.remaining=FULL-1;
  fill(s);
  run(s,1);
  assert.ok(s.remaining<=FULL);
});

test('three bottles end a night: the clock rests, empties arrive and catches in the meantime count',()=>{
  const s=fresh(false),events=[];
  const record=name=>events.push(name);
  run(s,2);
  const first=s.room;
  for(let i=0;i<SEALS;i++) {fill(s);run(s,.92,()=>idle,record);}
  assert.equal(events.filter(e=>e==='night').length,1);
  assert.ok(s.turn>0 && s.night===1 && s.room===first);
  const time=s.remaining;
  fill(s);
  assert.equal(s.target,null);
  run(s,TURN,()=>idle,record);
  assert.equal(s.night,2);
  assert.notEqual(s.room,first);
  assert.ok(time-s.remaining<.3);
  assert.equal(s.score,3);
  assert.equal(s.target,s.bottles[0]);
  run(s,1);
  assert.equal(s.score,4);
  assert.ok(s.bottles[0].full && !s.bottles[1].full && !s.bottles[2].full);
});

test('invalid tracking is rejected and a fresh pinch or trigger transfers ownership',()=>{
  const l={id:'left',hand:true,x:0,y:0,z:.5,dir:{x:0,y:0,z:-1},shape:{pinch:1}};
  const r={...l,id:'right',hand:false,shape:null};
  assert.equal(owner([l,r],'right'),l);
  assert.equal(owner([l,{...r,start:true}],'left').id,'right');
  assert.equal(owner([{...r,z:NaN},{...l,dir:{x:0,y:0,z:0}}],'left'),null);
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

test('a moving streak advances through the four boosts and releases overdrive',()=>{
  const s=fresh(false);
  run(s,4);
  const target=s.ghosts[0],boosts=[];

  for(let i=0;i<15;i++){
    Object.assign(target,{live:true,kind:0,role:castList[0],reel:.999,age:2,x:.11,y:.07,z:.18});
    s.sweep=.7;
    step(s,.02,aim(target),name=>{if(name==='boost') boosts.push(s.combo);});
  }
  assert.deepEqual(boosts,[3,5,7,9]);
  assert.ok(s.tornado>5);
  run(s,10);
  assert.equal(s.accent,0);
  assert.ok(s.pressure<.01);
});

function trio(hz) {
  const s=fresh(false,1.04);
  run(s,5.2,()=>idle,null,hz);
  const group=s.ghosts.slice(0,3);
  // The longest cheek jam between two short ones, with gold at the end.
  for(const [i,kind] of [0,1,GOLD].entries()) {
    // Stage a chance meeting after the entrance, away from other visitors.
    Object.assign(group[i],{age:4,kind,role:castList[kind],x:(i-1)*.29,y:.07,z:.26,
      tx:(i-1)*.29,ty:.07,tz:.26,vx:0,vy:0,vz:0,state:'puff',dwell:9,breath:0,notice:0,fright:0});
  }
  return s;
}

test('a trio braces, freezes on tracking loss, and gulps in order after release',()=>{
  for(const hz of [72,90]) {
    const s=trio(hz);
    const [lead,middle,last]=s.ghosts;
    const events=[];
    const record=(name,g)=>{if(name==='pop'||name==='jam') events.push([name,g.link]);};
    for(let i=0;i<4*hz && !(lead.brace>0);i++) step(s,1/hz,aim(lead,.68),record);
    assert.ok(lead.brace>0);
    assert.equal(middle.holding,lead);
    assert.equal(last.holding,middle);
    const brace=lead.brace;
    run(s,1,()=>null,record,hz);
    assert.equal(lead.brace,brace);
    assert.equal(s.score,0);
    run(s,2.5,()=>idle,record,hz);
    assert.deepEqual(events,[['jam',0],['pop',0],['jam',1],['pop',1],['jam',2],['pop',2]]);
    assert.equal(s.tank.units,8);
    assert.equal(s.combo,3);
    assert.equal(s.count,3);
    assert.ok(s.ghosts.every(g=>!g.holding && !g.helper));
  }
});

test('abandoning a rescue before commitment releases every helper without credit',()=>{
  const s=trio(90);
  const [lead,middle,last]=s.ghosts;
  run(s,.7,()=>aim(lead,.68));
  assert.equal(last.holding,middle);
  run(s,.7);
  assert.ok([lead,middle,last].every(g=>g.live && !g.reel && !g.helper && !g.holding && !g.link));
  assert.equal(s.score,0);
  assert.equal(s.count,0);
});

// Put one ghost alone in a scanned room, a given distance from the player.
function alone(kind,distance,more={}) {
  const s=scannedRound();
  run(s,3);
  for(const h of s.ghosts) h.live=false;
  s.spawnIn=99;
  const e=s.field.eye,g=s.ghosts[0],z=e.z+distance;
  Object.assign(g,{live:true,kind,role:castList[kind],serial:1,age:4,x:0,y:.07,z,tx:0,ty:.07,tz:z,vx:0,vy:0,vz:0,
    state:'roam',dwell:3,breath:1,notice:0,fright:0,hooked:false,strain:0,worn:0,reel:0,exit:0,wall:null,
    visited:true,encore:99,act:'',holding:null,helper:null,...more});
  return {s,g,e};
}

test('a sleeper lets the player closer than an awake ghost, then wakes and runs',()=>{
  const {s,g,e}=alone(1,1.2,{state:'sleep',act:'nap',dwell:9}),cues=[];
  const record=name=>cues.push(name);
  run(s,1.5,()=>idle,record);
  assert.equal(g.act,'nap');
  assert.equal(g.state,'sleep');
  assert.ok(cues.includes('snore'));
  e.z+=.6;
  run(s,.8,()=>idle,record);
  assert.ok(cues.indexOf('wake')<cues.indexOf('escape'));
  assert.equal(g.state,'run');
});

const scanned={scanned:true,x0:-2.25,x1:2.25,z1:3.75,floorY:-1.2,ceilY:1.28};
function scannedRound() {
  const s=fresh(false,1.24);
  s.field=playfield(s.field.eye,scanned);
  return s;
}

function wallFixture() {
  const object3D=new Group();
  object3D.rotation.x=Math.PI/2;
  object3D.position.z=4;
  const plane={semanticLabel:'wall',orientation:'vertical',
    polygon:[[-2,-1],[2,-1],[2,1],[-2,1]].map(([x,z])=>({x,z}))};
  const entities=[{object3D,getValue:()=>plane}];
  const world={getSystem:()=>({queries:{planeEntities:{entities}}})};
  return {world,plane,entities};
}

test('the opening pair scatters into the room before the gun can reach it',()=>{
  const s=scannedRound(),e=s.field.eye;
  const [pip,pudding]=s.ghosts;
  run(s,3.6,()=>pip.live?aim(pip,.84):idle);
  assert.equal(s.count,0);
  for(const g of [pip,pudding]) assert.ok(Math.hypot(g.x-e.x,g.z-e.z)>1.2);
});

test('a ghost gasps, runs away from a walk-up and tires so a walking player can catch it',()=>{
  const {s,g,e}=alone(3,1.4),events=[];
  run(s,.1,()=>idle,name=>events.push(name));
  assert.equal(g.state,'roam');
  assert.ok(!events.includes('escape') && g.fright>0);
  run(s,.9,()=>idle,name=>events.push(name));
  assert.ok(events.includes('escape'));
  assert.ok(Math.hypot(g.x-e.x,g.z-e.z)>1.7);
  // Follow at 1.4 m/s with the gun an arm's length ahead.
  for(let i=0;i<90*25 && s.count===0;i++) {
    const dx=g.x-e.x,dz=g.z-e.z,d=Math.hypot(dx,dz);
    if(d>.85) {e.x+=dx/d*1.4/90;e.z+=dz/d*1.4/90;}
    const o={x:e.x+dx/d*.38,y:.07,z:e.z+dz/d*.38},v=new Vector3(g.x-o.x,g.y-o.y,g.z-o.z).normalize();
    step(s,1/90,{...o,dx:v.x,dy:v.y,dz:v.z,on:true},name=>events.push(name));
  }
  assert.equal(s.count,1);
  assert.ok(events.includes('puff') || events.includes('hook'));
});

test('a hooked ghost fights: following it always wins, holding still often loses it',()=>{
  let followed=0,held=0;
  for(let i=0;i<24;i++) for(const follow of [true,false]) {
    const {s,g,e}=alone([0,2,1,GOLD][i%4],1.2,{state:'puff',dwell:9});
    for(let j=0;j<i;j++) s.deck.random();
    const ray={...idle,z:e.z+.4,dz:1,on:true};
    let done='';
    for(let k=0;k<90*8 && !done;k++) {
      if(follow) {
        const v=new Vector3(g.x-ray.x,g.y-ray.y,g.z-ray.z).normalize();
        const u=new Vector3(ray.dx,ray.dy,ray.dz).lerp(v,1-Math.exp(-4/90)).normalize();
        ray.dx=u.x;ray.dy=u.y;ray.dz=u.z;
      }
      step(s,1/90,ray,name=>{if(name==='gulp'||name==='snap') done=name;});
    }
    if(done==='gulp') follow?followed++:held++;
  }
  assert.ok(followed>=23,`followed ${followed}`);
  assert.ok(held<=16,`held ${held}`);
});

test('ghosts stay inside the scanned room, also when it is turned, L-shaped or next to another room',()=>{
  const turned=[[-2,-.4],[2,-.4],[2,3.4],[-2,3.4]].map(([x,z])=>[x*.91+z*.41,z*.91-x*.41]);
  const shapes=[turned,[[-2.2,-.4],[2.2,-.4],[2.2,1.6],[.2,1.6],[.2,3.8],[-2.2,3.8]]];
  const plane=points=>({semanticLabel:'floor',orientation:'horizontal',polygon:points.map(([x,z])=>({x,y:0,z}))});
  const next=plane([[3,-.4],[6,-.4],[6,3],[3,3]]);
  for(const points of shapes) {
    const planes=[next,plane(points)],object3D=new Group();
    const world={getSystem:()=>({queries:{planeEntities:{entities:planes.map(p=>({object3D,getValue:()=>p}))}}})};
    const s=fresh(false,1.1),e=s.field.eye;
    s.field=playfield(e,{scanned:true,x0:-2.6,x1:5,z1:3.9,floorY:-1.2,ceilY:1.28});
    outline(s.field,world,new Matrix4());
    const room=s.field.outline;
    assert.equal(room.length,points.length);
    let seen=0;
    for(let i=0;i<90*70;i++) {
      e.x=-.7+.5*Math.sin(i/200);e.z=1.4+.7*Math.sin(i/310);
      step(s,1/90,{...idle,x:e.x,z:e.z+.3,dx:Math.sin(i/90),dz:Math.cos(i/90),on:true});
      for(const g of s.ghosts) {
        if(!g.live || g.exit || g.reel || g.age<2.2) continue;
        seen++;
        for(const [dx,dz] of [[g.r,0],[-g.r,0],[0,g.r],[0,-g.r]]) assert.ok(inside(room,g.x+dx,g.z+dz));
        assert.ok(Math.hypot(g.x-e.x,g.y-e.y,g.z-e.z)-g.r>.45);
      }
    }
    assert.ok(seen>5000);
    outline(s.field,null,new Matrix4());
    assert.equal(s.field.outline,null);
  }
});

test('scanned walls get two knocks, a look back and a departure, and stale walls cancel',()=>{
  for(const stale of [false,true]){
    const s=scannedRound(), {world,plane,entities}=wallFixture();
    const f=s.field, events=[];
    plane.semanticLabel='window';
    walls(f,world,new Matrix4());
    assert.equal(f.walls.length,0);
    plane.semanticLabel='wall';
    walls(f,world,new Matrix4());
    assert.equal(f.walls.length,1);
    const record=(name,g)=>{if(name==='knock'||name==='puzzled') events.push([name,g.serial]);};
    for(let i=0;i<900&&!events.length;i++) step(s,1/90,idle,record);
    const g=s.ghosts.find(h=>h.knock>0);
    assert.ok(g && g.wall);
    assert.ok(Math.abs(g.z-3.61)<.01);
    if(stale) entities.length=0;
    walls(f,world,new Matrix4());
    run(s,2.25,()=>idle,record);
    assert.deepEqual(events.map(e=>e[0]),stale?['knock']:['knock','knock','puzzled']);
    assert.equal(g.wall,null);
    assert.notEqual(g.state,'wall');
  }
});

test('moving through the scan spreads ghosts to both sides and behind, with no passive catches',()=>{
  for(const hz of [72,90]){
    const s=scannedRound(),f=s.field;
    let left=false,right=false,rear=false;
    for(let i=0;i<hz*42;i++) {
      const t=i/hz;
      f.eye.x=.68*Math.sin(t*.43);
      f.eye.z=1.47+.5*Math.sin(t*.61);
      step(s,1/hz,{...idle,on:true,dx:.004*Math.sin(t*16)});
      for(const g of s.ghosts){
        if(!g.live || g.exit || g.age<1.75) continue;
        left ||= g.x<-1.2;
        right ||= g.x>1.2;
        rear ||= g.z>f.eye.z+.67;
        assert.ok(g.x-g.r>=f.left-.001 && g.x+g.r<=f.right+.001);
        assert.ok(g.z+g.r<=f.back+.001 && g.z>.14);
        assert.ok(Math.hypot(g.x-f.eye.x,g.y-f.eye.y,g.z-f.eye.z)-g.r>.5);
      }
    }
    assert.ok(left && right && rear);
    assert.equal(s.count,0);
  }
});

// Walk to the nearest ghost with a bounded turn rate, reaction delay and aiming
// error. Speed 0 is a player who only turns on the spot.
function simulate(seed,{walk,turn,react,error}) {
  const s=fresh(false,1.3,seeded(seed)),e=s.field.eye,hz=72;
  s.field=playfield(e,scanned);
  let target,delay=0,yaw=0,pitch=0,wobble=0;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const ray={...idle,on:true};
  for(let i=0;i<hz*600 && s.phase!=='finale';i++){
    if(!target?.live || target.exit || target.reel || target.holding){
      let closest=Infinity;target=null;
      for(const g of s.ghosts) {
        if(!g.live || g.exit || g.reel || g.holding || g.age<1.5) continue;
        const d=Math.hypot(g.x-e.x,g.z-e.z);
        if(d<closest) {target=g;closest=d;}
      }
      delay=react;
    }
    if(i%18===0) wobble=error*(2*s.deck.random()-1);
    if(target && (delay-=1/hz)<=0) {
      const dx=wrap(Math.atan2(target.x-ray.x,ray.z-target.z)+wobble-yaw);
      const dy=Math.atan2(target.y-ray.y,Math.hypot(target.x-ray.x,target.z-ray.z))-pitch;
      const k=Math.min(1,turn/hz/Math.max(.0001,Math.hypot(dx,dy)));
      yaw+=k*dx;pitch+=k*dy;
      const x=target.x-e.x,z=target.z-e.z,d=Math.hypot(x,z);
      if(d>.85) {
        e.x=Math.max(s.field.left+.15,Math.min(s.field.right-.15,e.x+x/d*walk/hz));
        e.z=Math.max(.45,Math.min(s.field.back-.15,e.z+z/d*walk/hz));
      }
    }
    s.field.look.x=Math.sin(yaw);s.field.look.z=-Math.cos(yaw);
    ray.dx=Math.sin(yaw)*Math.cos(pitch);ray.dy=Math.sin(pitch);ray.dz=-Math.cos(yaw)*Math.cos(pitch);
    ray.x=e.x+.38*Math.sin(yaw);ray.z=e.z-.38*Math.cos(yaw);ray.y=idle.y;
    step(s,1/hz,ray);
  }
  assert.equal(s.phase,'finale');
  return s;
}

test('a slow player sees night two, a quick one goes further, and every round ends',()=>{
  const mean=(player,runs)=>{
    let night=0,count=0;
    for(let seed=1;seed<=runs;seed++) {const s=simulate(seed,player);night+=s.night/runs;count+=s.count/runs;}
    return {night,count};
  };
  const child=mean({walk:.9,turn:1.4,react:1.4,error:.14},4),quick=mean({walk:1.9,turn:4.5,react:.25,error:.02},3);
  const still=mean({walk:0,turn:2.4,react:.5,error:.05},4);
  console.log(JSON.stringify({child,quick,still}));
  assert.ok(child.night>=2 && quick.night>=child.night+2);
  assert.equal(still.night,1);
});

test('a parked gun catches at most three visitors in two minutes',()=>{
  for(let seed=1;seed<=10;seed++) {
    const s=fresh(false,1.24,seeded(seed));
    run(s,120,()=>({...idle,z:.94,on:true}));
    assert.equal(s.score,0);
    assert.ok(s.count<=3,`seed ${seed}: ${s.count}`);
  }
});

test('juice values, separate colour bands and overflow survive a pour',()=>{
  const tank=load(),bottle=load();
  for(const role of castList) {
    const expected={Pudding:3,Skipper:3,Button:3,Bling:4,Rascal:2,Dusk:2,Shush:3,Gobble:3,Nibble:2};
    assert.equal(role.juice,expected[role.name]??1);
  }
  for(let i=0;i<CAPACITY-1;i++) addJuice(tank,{kind:0,role:castList[0]});
  addJuice(tank,{kind:GOLD,role:castList[GOLD]});
  pour(tank,bottle);
  assert.equal(bottle.units,CAPACITY);
  assert.equal(bottle.kinds[CAPACITY-2],0);
  assert.equal(bottle.kinds[CAPACITY-1],GOLD);
  assert.equal(tank.units,3);
  assert.deepEqual([...tank.kinds.slice(0,3)],[GOLD,GOLD,GOLD]);
});

function fill(s){
  while(s.tank.units<CAPACITY) addJuice(s.tank,{kind:0,role:castList[0]});
  launch(s);
}

test('a transfer scores on landing and catches carry on meanwhile',()=>{
  const s=fresh(false);
  run(s,2);
  fill(s);
  run(s,.8);
  assert.equal(s.score,0);
  addJuice(s.tank,{kind:1,role:castList[1]});
  run(s,.1);
  assert.equal(s.score,1);
  assert.equal(s.tank.units,3);
  assert.equal(s.phase,'play');
  assert.equal(nextPlace(s).index,1);
});

test('the creeper moves only unseen, freezes when looked at, sips from the tank and can be caught',()=>{
  const {s,g,e}=alone(CREEPER,2,{state:'creep',tip:0}),f=s.field,events=[];
  const record=name=>events.push(name);
  s.creepIn=s.splitIn=Infinity;
  addJuice(s.tank,{kind:1,role:castList[1]});addJuice(s.tank,{kind:1,role:castList[1]});
  f.look.x=0;f.look.z=1;
  const z=g.z;
  run(s,2,()=>idle,record);
  assert.ok(Math.abs(g.z-z)<.02 && g.seen && g.act==='peekaboo');
  assert.ok(!events.includes('tiptoe'));
  f.look.z=-1;
  run(s,.8,()=>idle,record);
  assert.ok(g.z<z-.3 && !g.seen && events.includes('tiptoe'));
  f.look.z=1;
  run(s,.1);
  const {x,z:stopped}=g;
  run(s,1);
  assert.ok(Math.hypot(g.x-x,g.z-stopped)<.02);
  f.look.z=-1;
  run(s,3,()=>idle,record);
  assert.equal(events.filter(e=>e==='tickle').length,1);
  assert.equal(s.tank.units,4);
  // Seen and in reach it is caught like any other.
  Object.assign(g,{state:'creep',x:0,y:.07,z:e.z+1,fright:0,notice:0,vx:0,vz:0});
  f.look.z=1;
  for(let i=0;i<90*6 && !s.count;i++) {
    const v=new Vector3(g.x,g.y-.07,g.z-e.z-.4).normalize();
    step(s,1/90,{...idle,z:e.z+.4,dx:v.x,dy:v.y,dz:v.z,on:true});
  }
  assert.equal(s.count,1);
});

test('the splitter bursts into three catchable little ones, even in a busy room',()=>{
  const s=scannedRound();
  run(s,3);
  s.night=3;s.creepIn=Infinity;s.splitIn=0;
  for(let i=0;i<90*40 && !s.ghosts.some(g=>g.live && g.kind===SPLITTER);i++) {
    step(s,1/90,idle);
    // Somebody keeps catching the others.
    if(i%200===0) {const g=s.ghosts.find(h=>h.live && h.kind!==SPLITTER);if(g) g.live=false;}
  }
  const g=s.ghosts.find(h=>h.live && h.kind===SPLITTER);
  assert.ok(g);
  run(s,12);
  assert.ok(s.ghosts.filter(h=>h.live).length<=3);
  const events=[];
  g.burst=true;s.splitIn=Infinity;
  step(s,1/90,idle,name=>events.push(name));
  assert.ok(events.includes('split'));
  assert.equal(s.ghosts.filter(h=>h.live && h.kind===MORSEL).length,3);
  assert.equal(s.count,0);
  run(s,1);
  for(const h of s.ghosts) if(h.live && h.kind===MORSEL) assert.ok(h.age>=h.readyAt && Number.isFinite(h.x));
});

test('shelf margins and the entire arc clear the player',()=>{
  const arc=arcPath(),p=new Vector3();
  for(const w of [.6,1.5,2.8]) for(const h of [.4,.9,1.8]) {
    for(const b of shelf(w,h)){
      assert.ok(Math.abs(b.x)+b.size/2<w/2-.04);
      assert.ok(b.y+b.size*.3<-.15*h && b.z>b.size/2);
      for(const eye of [new Vector3(0,.2,.62),new Vector3(-.6,0,1.4)]){
        for(const from of [eye, new Vector3(.2,.13,.32), eye.clone().multiplyScalar(2).sub(b)]){
          arc.begin(from,b,eye);
          for(let i=0;i<=100;i++) assert.ok(arc.sample(p,i/100,eye).distanceTo(eye)>.374);
        }
      }
    }
  }
});

test('best persists between sessions, including when access is blocked mid-round',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const storage=new Map();
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),
    }});
    save({score:6,best:0});
    assert.equal(storage.get('playwall_ghost_gulp_run'),'6');
    assert.equal(record(),6);
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked');}});
    assert.equal(record(),0);
    const s={score:7,best:6};
    save(s);
    assert.equal(s.best,7);
  } finally {
    if(old) Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage;
  }
});

function stealing(){
  const s=fresh(false,1.24);
  run(s,2);
  for(let i=0;i<2;i++){fill(s);run(s,1);}
  s.time=29.9;s.remaining=55;
  run(s,.05);
  assert.equal(s.thief,null);
  run(s,1.7);
  assert.ok(s.thief && s.thief.thief.full);
  return s;
}

test('pulling pauses a thief and a rescue adds three units without dodging',()=>{
  const s=stealing(),g=s.thief;
  s.spawnIn=3;
  for(const other of s.ghosts) if(other!==g) other.live=false;
  run(s,.16,()=>aim(g,.88));
  const tug=g.tug;
  run(s,.36,()=>aim(g,.88));
  assert.equal(g.tug,tug);
  assert.ok(g.strain>0 && g.hooked);
  run(s,1.3,()=>aim(g,.88));
  assert.equal(s.thief,null);
  assert.equal(s.score,2);
  assert.equal(s.tank.units,3);
});

test('eight seconds of tugging frees catchable ghosts and the next transfer repairs the gap',()=>{
  const s=stealing(),g=s.thief,b=g.thief;
  s.spawnIn=20;
  run(s,7.99-g.tug);
  assert.equal(s.score,2);
  run(s,.04);
  assert.equal(s.thief,null);
  assert.equal(s.score,1);
  assert.equal(b.full,false);
  assert.ok(s.ghosts.some(h=>h.live && h.reaction==='laugh' && h.age>=h.readyAt));
  assert.ok(s.robbed);
  fill(s);
  assert.equal(s.target,b);
  run(s,1);
  assert.equal(s.score,2);
  assert.ok(b.full);
});

test('the thief needs two bottles on the first night and leaves the last twelve seconds alone',()=>{
  const s=fresh(false,1.24);
  run(s,2);
  fill(s);run(s,1);
  s.time=31;s.remaining=50;
  run(s,5);
  assert.equal(s.thief,null);
  fill(s);run(s,1);
  s.remaining=20;
  run(s,3);
  assert.equal(s.thief,null);
  s.remaining=50;
  run(s,2);
  assert.ok(s.thief);
  s.remaining=11;
  run(s,.1);
  assert.equal(s.thief,null);
  assert.equal(s.score,2);
});

test('a full load in the air saves the round, and replay needs a release and a new squeeze',()=>{
  const s=fresh(false);
  run(s,2);
  fill(s);
  s.remaining=.3;
  addJuice(s.tank,{kind:1,role:castList[1]});
  const held=()=>({...idle,on:true});
  const events=[];
  const record=name=>events.push(name);
  run(s,.7,held,record);
  assert.equal(s.phase,'play');
  assert.equal(s.remaining,0);
  run(s,.3,held,record);
  assert.equal(s.score,1);
  assert.ok(s.remaining>bonus(1)-1);
  s.remaining=.1;
  for(const g of s.ghosts) g.live=false;
  run(s,1.5,held,record);
  assert.equal(s.phase,'finale');
  assert.equal(s.partial.units,3);
  run(s,1,()=>idle,record);
  run(s,5,held,record);
  assert.equal(s.phase,'finale');
  assert.equal(events.filter(e=>e==='uncork').length,1);
  assert.equal(events.filter(e=>e==='cheer').length,1);
  run(s,.4,()=>null);
  run(s,.2,held);
  assert.equal(s.phase,'finale');
  run(s,.2);
  run(s,.2,held);
  assert.equal(s.phase,'opening');
  assert.equal(s.score,0);
  assert.equal(s.night,1);
  assert.equal(s.remaining,START);
  assert.ok(s.bottles.every(b=>!b.full && !b.units));
});

test('the finale opens the bottles on the shelf, rings each night once, and zero still celebrates',()=>{
  for(const [score,open,rings] of [[0,0,0],[4,1,2],[6,0,2]]){
    const s=fresh(false),events=[];
    run(s,2);
    for(let i=0;i<score;i++) {fill(s);run(s,(i%3===2)?TURN+1:.95);}
    assert.equal(s.score,score);
    for(const g of s.ghosts) g.live=false;
    s.remaining=.01;
    run(s,7,()=>idle,name=>events.push(name));
    assert.equal(events.filter(e=>e==='uncork').length,open);
    assert.equal(events.filter(e=>e==='toll').length,rings);
    assert.ok(s.celebrated && s.ghosts.some(g=>g.live && g.state==='again'));
  }
});

test('five exits restore the portal, release the tool and stop updates',()=>{
  const head=new Group(),calls=[];
  head.position.set(0,.18,1.24);
  const room={glassZ:0,setPortal:v=>calls.push(v)};
  const hand={...idle,id:'right',dir:new Vector3(0,0,-1),hand:true,shape:{curl:.89}};
  for(let i=0;i<5;i++){
    const group=new Group(),inst=game.create({group,head,room,PW:.6,PH:.4});
    inst.update(.04,0,[],[hand]);
    assert.equal(inst.state.ray.on,true);
    const time=inst.state.round.time;
    inst.dispose();inst.dispose();disposeGame(group);
    inst.update(.04,0,[],[hand]);
    assert.equal(inst.state.hand,null);
    assert.equal(inst.state.ray,null);
    assert.equal(inst.state.round.time,time);
  }
  assert.deepEqual(calls,Array(5).fill([false,true]).flat());
});

test('a gulp that began before time ran out still counts',()=>{
  const s=fresh(false);
  run(s,5);
  const g=s.ghosts.find(h=>h.live);
  while(s.tank.units<CAPACITY-1) addJuice(s.tank,{kind:0,role:castList[0]});
  g.hooked=true;g.strain=1;g.reel=.2;
  s.remaining=.005;
  run(s,1.2);
  assert.equal(s.score,1);
  assert.equal(s.phase,'play');
});

import { boundaryReader, playfield as safe } from '../src/games/ghost-gulp/floor.js';
const eye={x:0,z:1.6},identity=new Matrix4();
const box={scanned:true,x0:-2,x1:2,z1:3.7,floorY:-1.4};
const polygon=(...pairs)=>pairs.map(([x,z])=>({x,z}));
function planes(points,y=-1.34) {
  const object3D=new Group();
  object3D.position.y=y;
  const entities=[{object3D,getValue:()=>({semanticLabel:'floor',polygon:points})}];
  return {getSystem:()=>({queries:{planeEntities:{entities}}})};
}
const L=polygon([-2,0],[2,0],[2,2],[0,2],[0,3.7],[-2,3.7]);
const turned=polygon([-2,2],[0,0],[2,2],[0,4]);
const guard=polygon([-1.2,.2],[1.2,.2],[1.2,2.8],[-1.2,2.8]);
const table={furniture:()=>[{label:'table',min:[-.35,-1.4,1],max:[.35,-.3,1.6]}]};
test('floor uses the scan underfoot, rotated walls, furniture and the area cap',()=>{
  const plain=safe(eye,{},null,{},identity);
  assert.equal(plain.nx,30);assert.equal(plain.nz,25);
  assert.ok(plain.area>4.6);
  for(const points of [L,turned]) {
    const f=safe(eye,box,planes(points),table,identity);
    assert.ok(f.area>3 && f.area<=10);
    assert.ok(Math.abs(f.y+1.335)<1e-5);
    f.floor.forEach((open,k)=>{
      if(!open) return;
      const x=f.x0+(k%f.nx+.5)*.08,z=f.z0+(Math.floor(k/f.nx)+.5)*.08;
      assert.ok(inside(points,x,z) && (Math.abs(x)>=.43 || z<=.92 || z>=1.68));
    });
  }
  assert.ok(safe(eye,box,null,{},identity).area<=10);
});
test('optional boundary has one request, fresh pose and geometry, frozen snapshots and safe fallback',async()=>{
  const floor=p=>safe(eye,box,null,{},identity,p);
  const b={boundsGeometry:guard};
  let calls=0;
  const read=boundaryReader({session:{async requestReferenceSpace(kind){
    assert.equal(kind,'bounded-floor');calls++;return b;
  }},xrFrame:{getPose:()=>({transform:{matrix:new Matrix4().makeTranslation(1,0,0).elements}})}});
  await Promise.resolve();
  const inv=new Matrix4().makeTranslation(-1,0,0);
  const first=floor(read(inv));
  assert.ok(first.area>4 && first.area<5);
  for(const p of [[],[{}],polygon([0,0],[NaN,1],[1,1]),guard.map(q=>({...q,x:q.x+5})),
    guard.map(q=>({...q,x:q.x*.3}))]) {
    b.boundsGeometry=p;
    assert.deepEqual(floor(read(inv)).floor,floor(null).floor);
  }
  assert.equal(calls,1);assert.ok(first.area<5);
  const refused=boundaryReader({session:{async requestReferenceSpace(){throw Error();}}});
  await Promise.resolve();
  assert.equal(refused(inv),null);
});
