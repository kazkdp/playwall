import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { disposeGame } from '../src/games/kit.js';
import game,{scan} from '../src/games/ghost-gulp/game.js';
import { newRound, step } from '../src/games/ghost-gulp/round.js';
import { castList, GOLD, LIMIT, rooms, season } from '../src/games/ghost-gulp/cast.js';
import { playfield, destination, react } from '../src/games/ghost-gulp/flight.js';
import { walls } from '../src/games/ghost-gulp/haunts.js';
import { contact, drawIn } from '../src/games/ghost-gulp/suction.js';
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
  run(s,100);
  assert.equal(s.phase,'play');
  assert.ok(s.remaining>20 && s.remaining<22);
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
  s.quiet=0;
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

test('one continuous round lasts exactly 120 tracked seconds at 72 and 90 Hz',()=>{
  for(const hz of [72,90]){
    const s=fresh();
    run(s,150,()=>idle,null,hz);
    assert.equal(s.ghosts.filter(g=>g.live).length,1);
    pilot(s,()=>s.phase==='play',12,hz);
    let ticks=0;
    const record=name=>{if(name==='softTick') ticks++;};
    run(s,60,()=>idle,record,hz);
    const time=s.remaining;
    run(s,10,()=>null,record,hz);
    assert.equal(s.remaining,time);
    assert.ok(Math.abs(time-60)<.02);
    run(s,59.97,()=>idle,record,hz);
    assert.equal(s.phase,'play');
    run(s,.04,()=>idle,record,hz);
    assert.equal(s.phase,'finale');
    assert.equal(ticks,10);
    assert.equal(s.remaining,0);
  }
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
  run(s,7);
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
      tx:(i-1)*.29,ty:.07,tz:.26,vx:0,vy:0,vz:0,state:'roam',dwell:3});
  }
  return s;
}

test('a trio braces, freezes on tracking loss, and gulps in order after release',()=>{
  for(const hz of [72,90]) {
    const s=trio(hz);
    const [lead,middle,last]=s.ghosts;
    const events=[];
    const record=(name,g)=>{if(name==='pop'||name==='jam') events.push([name,g.link]);};
    run(s,.4,()=>aim(lead,.68),record,hz);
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
  run(s,.12,()=>aim(lead,.68));
  assert.equal(last.holding,middle);
  run(s,.6);
  assert.ok([lead,middle,last].every(g=>g.live && !g.reel && !g.helper && !g.holding && !g.link));
  assert.equal(s.score,0);
  assert.equal(s.count,0);
});

test('a sleeping ghost wakes immediately on suction and stays catchable',()=>{
  const s=fresh(false);
  run(s,3.11);
  const [pip,pudding]=s.ghosts;
  pip.live=false;
  const cues=[];
  const record=(name,g)=>{if(g===pudding) cues.push(name);};
  run(s,.42,()=>idle,record);
  assert.equal(pudding.act,'nap');
  run(s,1.30,()=>idle,record);
  run(s,.05,()=>aim(pudding),record);
  assert.equal(pudding.act,'');
  assert.ok(pudding.strain>0 && !pudding.bolted);
  run(s,1,()=>aim(pudding),record);
  assert.ok(pudding.reel>0);
  assert.deepEqual(cues.filter(e=>e==='snore'||e==='wake'),['snore','wake']);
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

test('the opening gives both ghosts space and time even under continuous suction',()=>{
  const s=scannedRound();
  const [pip,pudding]=s.ghosts;
  run(s,4.55,()=>pip.live?aim(pip,.84):idle);
  assert.equal(s.count,0);
  assert.ok(pip.x<-.5 && pudding.x>.5);
  assert.equal(pip.act,'peekaboo');
  assert.equal(pudding.act,'nap');
  assert.equal(pip.strain+pudding.strain,0);
});

test('a ghost runs from a walk-up, then can be tracked away from the mansion',()=>{
  const s=scannedRound();
  run(s,5.25);
  const g=s.ghosts[0];
  for(const h of s.ghosts) if(h!==g) h.live=false;
  s.spawnIn=4;
  const e=s.field.eye;
  Object.assign(g,{x:.25,y:e.y,z:2.24,tx:.25,ty:e.y,tz:2.24,dwell:2});
  e.z=1.61;
  const events=[];
  run(s,.1,()=>idle,name=>events.push(name));
  assert.ok(events.includes('escape'));
  assert.equal(g.state,'bolt');
  run(s,.62);
  assert.ok(g.z>2.6 && g.x>.65);
  const behind=()=>aim(g,e.z+.2);
  assert.ok(behind().dz>.34);
  run(s,1.65,behind);
  assert.equal(s.count,1);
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

test('steady acquisition needs uninterrupted contact for 350 ms',()=>{
  const s=fresh(false);
  run(s,5);
  const g=s.ghosts[0];
  s.steady=2;s.quiet=10;
  const beam={...idle,on:true};
  Object.assign(g,{x:0,y:idle.y,z:.2});
  for(let i=0;i<30;i++) drawIn(s,g,beam,.01);
  drawIn(s,g,idle,.01);
  for(let i=0;i<34;i++) drawIn(s,g,beam,.01);
  assert.equal(g.strain,0);
  drawIn(s,g,beam,.01);
  assert.ok(g.strain>0);
});

// Continuous squeeze, bounded angular velocity, a reaction delay on each
// new target and a fixed aiming error for that target. Pan to look for more.
function simulate(seed,fast=false,hz=72) {
  const s=fresh(false,1.24,seeded(seed)),e=s.field.eye;
  s.nextTheft=Infinity; // Measure pace without theft losses.
  s.field=playfield(e,scanned);
  let target,delay=0,yaw=0,pitch=0,error=0,escapes=0,catches=0;
  const speed=(fast?360:80)*Math.PI/180/hz;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const ray={...idle,on:true};
  const desired=g=>Math.atan2(g.x-e.x,e.z-g.z);
  function record(name) {
    if(name==='escape') escapes++;
    if(name==='pop') catches++;
  }
  for(let i=0;i<hz*122;i++){
    if(!target?.live || target.exit || target.reel || target.holding){
      target=null;
      let closest=.8;
      for(const g of s.ghosts) {
        if(!g.live || g.exit || g.reel || g.holding || g.age<1.45) continue;
        const angle=Math.abs(wrap(desired(g)-yaw));
        if(angle<closest) {target=g;closest=angle;}
      }
      delay=fast?.12:.8;
      error=fast?0:.11*Math.sin(seed*13+i);
    }
    if(!target) yaw+=speed*.6;
    else if((delay-=1/hz)<=0) {
      const dx=wrap(desired(target)+error-yaw);
      const dy=Math.atan2(target.y-idle.y,Math.hypot(target.x-e.x,target.z-e.z))-pitch;
      const k=Math.min(1,speed/Math.max(.0001,Math.hypot(dx,dy)));
      yaw+=k*dx;pitch+=k*dy;
    }
    ray.dx=Math.sin(yaw)*Math.cos(pitch);ray.dy=Math.sin(pitch);ray.dz=-Math.cos(yaw)*Math.cos(pitch);
    ray.x=e.x+.27*ray.dx;ray.z=e.z+.27*ray.dz;ray.y=idle.y+.27*ray.dy;
    step(s,1/hz,ray,record);
  }
  assert.equal(s.phase,'finale');
  return {catches,escapes,score:s.score};
}

test('scanned slow and fast players meet escape and no-loss bottle targets',()=>{
  let catches=0,escapes=0;
  const slow=[],fast=[];
  for(let seed=1;seed<=10;seed++){
    const result=simulate(seed);
    slow.push(result.score);
    fast.push(simulate(seed,true).score);
    catches+=result.catches;escapes+=result.escapes;
  }
  console.log(JSON.stringify({catches,escapes,slow,fast}));
  const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
  assert.ok(mean(slow)>=4 && mean(slow)<=7);
  assert.ok(mean(fast)>=9 && mean(fast)<=11);
  assert.ok(catches>0 && escapes/catches<=.8);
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
    const expected={Pudding:3,Skipper:3,Button:3,Bling:4,Rascal:2,Dusk:2};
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

test('transfer scores on landing, keeps catching, switches room and wraps to gold',()=>{
  const s=fresh(false);
  run(s,2);
  const first=s.room;
  fill(s);
  run(s,.8);
  assert.equal(s.score,0);
  addJuice(s.tank,{kind:1,role:castList[1]});
  run(s,.1);
  assert.equal(s.score,1);
  assert.equal(s.tank.units,3);
  assert.notEqual(s.room,first);
  assert.equal(s.phase,'play');
  for(let i=0;i<10;i++) {fill(s);run(s,.91);}
  assert.equal(s.score,11);
  assert.ok(s.bottles[0].gold);
  assert.equal(nextPlace(s).index,1);
});

test('shelf margins and the entire arc clear the player',()=>{
  const arc=arcPath(),p=new Vector3();
  for(const w of [.6,1.5,2.8]) for(const h of [.4,.9,1.8]) {
    for(const b of shelf(w,h)){
      assert.ok(Math.abs(b.x)+b.size/2<w/2-.04);
      assert.ok(b.y+b.size*.22<-.28*h && b.z>b.size/2);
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
    assert.equal(storage.get('playwall_ghost_gulp_best'),'6');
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
  s.time=29.9;
  run(s,.05);
  assert.equal(s.thief,null);
  run(s,1.7);
  assert.ok(s.thief && s.thief.thief.full);
  return s;
}

test('pulling pauses a thief and a rescue adds three units without dodging',()=>{
  const s=stealing(),g=s.thief,tug=g.tug;
  s.spawnIn=3;
  for(const other of s.ghosts) if(other!==g) other.live=false;
  run(s,.36,()=>aim(g,.88));
  assert.equal(g.tug,tug);
  assert.ok(g.strain>0 && !g.bolted && !g.dodged);
  run(s,1.1,()=>aim(g,.88));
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
  fill(s);
  assert.equal(s.target,b);
  run(s,1);
  assert.equal(s.score,2);
  assert.ok(b.full);
});

test('the thief leaves the final bottle and the last twelve seconds alone',()=>{
  const s=stealing();
  s.score=1;
  run(s,24);
  assert.equal(s.score,1);
  assert.equal(s.thief,null);
  s.score=2;s.time=108;
  run(s,11);
  assert.equal(s.thief,null);
  assert.equal(s.score,2);
});

test('last flight lands after time, partial stays uncounted, replay requires release and a new squeeze',()=>{
  const s=fresh(false);
  run(s,2);
  fill(s);
  s.time=119.68;
  addJuice(s.tank,{kind:1,role:castList[1]});
  const held=()=>({...idle,on:true});
  const events=[];
  const record=name=>events.push(name);
  run(s,.42,held,record);
  assert.equal(s.phase,'finale');
  assert.equal(s.score,0);
  run(s,1.55,held,record);
  assert.equal(s.score,1);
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
  assert.equal(s.remaining,120);
  assert.ok(s.bottles.every(b=>!b.full && !b.units));
});

test('counting includes each gold refill exactly once and zero still celebrates',()=>{
  for(const score of [0,11]){
    const s=fresh(false),notes=[];
    run(s,2);
    for(let i=0;i<score;i++) {fill(s);run(s,.92);}
    s.time=119.99;
    run(s,7,()=>idle,name=>{if(name==='uncork') notes.push(s.counted);});
    assert.deepEqual(notes,Array.from({length:score},(_,i)=>i+1));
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

test('a ghost in front of a gun already held still is caught, not pushed out of the beam',()=>{
  for(const kind of [0,1,2,3,5,7]) for(const z of [.3,.7]) {
    const s=fresh(false,1.24),beam={...idle,z:1,on:true};
    run(s,5,()=>beam);
    for(const h of s.ghosts) h.live=false;
    const g=s.ghosts[0];
    Object.assign(g,{live:true,kind,role:castList[kind],serial:1,age:4,x:.04,y:idle.y,z,tx:.04,ty:idle.y,tz:z,
      vx:0,vy:0,vz:0,state:'roam',dwell:3,beam:0,strain:0,reel:0,exit:0,escape:0,flee:0,act:'',encore:99,visited:true,wall:null,leader:-1});
    s.spawnIn=9;
    assert.ok(s.steady>.62);
    run(s,2.2,()=>beam);
    assert.ok(!g.live || g.reel,`${castList[kind].name} at ${z}`);
  }
});

test('a gulp that began before time ran out still counts',()=>{
  const s=fresh(false);
  run(s,5);
  const g=s.ghosts.find(h=>h.live);
  while(s.tank.units<CAPACITY-1) addJuice(s.tank,{kind:0,role:castList[0]});
  g.strain=1;g.reel=.2;
  s.time=119.995;
  run(s,1.2);
  assert.equal(s.phase,'finale');
  assert.equal(s.score,1);
});
