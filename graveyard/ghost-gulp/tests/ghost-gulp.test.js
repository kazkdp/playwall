import * as S from '../src/games/ghost-gulp/soup.js';
import { home } from '../src/games/ghost-gulp/flight.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { disposeGame } from '../src/games/kit.js';
import game from '../src/games/ghost-gulp/game.js';
import { inside } from '../src/games/ghost-gulp/outline.js';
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

function rig(space={},world,extra={},random=rng(364),listener) {
  const group=new Group(),head=new Group(),room={glassZ:-.02,setPortal(v){room.open=v;},...extra};
  head.position.set(0,.2,1.6);
  const hand={id:'right',x:0,y:-.35,z:1.35,dir:new Vector3(0,-1,0),active:false};
  const pod=game.create({PW:1.1,PH:.66,group,head,room,listener,space:()=>space,world,random});
  function tick(n=1,tracked=true) {
    while(n--) {listener?.().advance(1/60);pod.update(1/60,0,[],tracked?[hand]:[]);}
    return pod.state.round;
  }
  function leave() {
    pod.dispose();pod.dispose();tick();disposeGame(group);assert.ok(room.open);
  }
  return {pod,group,head,hand,room,tick,leave};
}
test('real gun drains before start, held squeeze and tracking recovery require release',()=>{
  const {pod,hand,tick,leave}=rig();
  hand.active=true;
  const s=tick(195);
  assert.equal(s.phase,'attract');
  assert.ok(s.grid.wetArea<s.grid.area);
  hand.active=false;tick();tick(5,false);
  hand.active=true;tick();
  assert.equal(s.phase,'attract');
  hand.active=false;tick();hand.active=true;tick();
  assert.equal(s.phase,'play');
  const snapshot=structuredClone(s.ghosts),time=s.time;
  tick(90,false);
  assert.equal(s.time,time);assert.deepEqual(s.ghosts,snapshot);
  for(const y of [0,1]) {
    hand.dir.set(1,y,0).normalize();tick(60);
    const r=pod.state.ray;
    assert.ok(Math.abs(Math.hypot(s.spot.x-r.x,s.spot.z-r.z)-1.1)<.001);
  }
  leave();
});

test('bite on first frame, straw as the hole opens, no rumble over dry floor',()=>{
  const {hand,tick,leave}=rig();
  let pulses=0;
  hand.buzz=()=>pulses++;
  tick(200);hand.active=true;
  const s=tick();
  assert.ok(s.pull>.4 && pulses===1);
  tick(32);
  assert.ok(s.straw>.1);
  const end=pulses;
  tick(50);
  assert.equal(pulses,end);
  assert.ok(s.pull<.001 && !s.straw);
  leave();
});

test('one cornered group reels through the rim on separate beats, then hands-free home and replay',()=>{
  const {hand,tick,leave}=rig();
  const s=tick(200),g=s.grid;
  g.soup.fill(0);
  const k=Math.floor(g.nz/2)*g.nx+Math.floor(g.nx/2);
  for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) g.soup[k+j*g.nx+i]=1;
  for(const w of s.ghosts) Object.assign(w,{x:.04,z:1.3,goal:false});
  tick(8);
  hand.active=true;
  for(let i=0;i<120 && s.phase!=='gulped';i++) tick();
  assert.equal(s.phase,'gulped');
  hand.active=false;
  const pops=[];
  for(let i=0;i<150;i++) {
    const n=s.inside;
    tick();
    if(s.inside>n) pops.push(i);
  }
  assert.equal(pops.length,3);
  assert.ok(pops[2]-pops[0]>=21 && pops[2]-pops[0]<=22);
  assert.ok(!g.soup.some(Boolean));
  tick(4);
  assert.equal(s.phase,'home');
  hand.active=true;tick(385);
  assert.equal(s.phase,'attract');
  assert.notEqual(s.grid,g);
  hand.active=false;tick();hand.active=true;tick();
  assert.equal(s.phase,'play');
  leave();
});

// The brief’s pilots drive a tracked grip and head. Only read positions
// from the pod. Nothing writes a suction spot or a catch.
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const players={
  dreamy:{hand:.6,walk:.5,react:1.6,err:.25},
  child:{hand:.9,walk:.7,react:1,err:.2},average:{hand:1.4,walk:1,react:.5,err:.1},
  quick:{hand:2.2,walk:1.5,react:.25,err:.05},still:{hand:1.4,walk:0,react:.5,err:.1},
};
const rooms={small:[2,1.8],medium:[3,2.6],big:[3.6,2.8]};
// plan 'trap' clears soup and goes for ghosts once cornered. 'chase' always aims at a ghost.
function play(p,[W,D],plan,seed,scenario,verify=false) {
  const r=rng(seed);
  const sim=scenario??rig({scanned:true,x0:-W/2,x1:W/2,z0:.35,z1:.35+D},null,{},r);
  const {hand,head,tick,room}=sim;
  const eye=head.position;
  eye.set(0,.25,.35+D*.6+room.glassZ);
  hand.active=false;
  let s;
  for(let i=0;i<190;i++) {
    s=tick();
    if(verify) checkFloor(s);
  }
  const g=s.grid,ghosts=s.ghosts;
  const spot={x:0,z:1};
  hand.active=true;
  let t=0,aim=null,wait=0,ox=0,oz=0;
  while(t<180 && s.phase!=='gulped') {
    const dt=1/60;t+=dt;wait-=dt;
    if(wait<=0 || (aim && !('live' in aim) && !S.wet(g,aim.x,aim.z))) {
      wait=p.react*(.6+.8*r());aim=null;
      const open=ghosts.filter(w=>w.live && (plan==='chase' || w.state==='corner' || w.state==='flop'));
      let best=Infinity;
      if(open.length) {
        for(const w of open) {const d=Math.hypot(w.x-spot.x,w.z-spot.z);if(d<best) {best=d;aim=w;}}
      } else for(let k=0;k<g.soup.length;k++) {
        if(g.soup[k]<=S.WET) continue;
        const x=S.cellX(g,k),z=S.cellZ(g,k);
        const d=Math.hypot(x-spot.x,z-spot.z)+.4*r()+.15*Math.hypot(x-eye.x,z-(eye.z-room.glassZ));
        if(d<best) {best=d;aim={x,z};}
      }
      if(aim) {ox=(r()-.5)*2*p.err;oz=(r()-.5)*2*p.err;}
    }
    if(aim) {
      let dx=aim.x+ox-spot.x,dz=aim.z+oz-spot.z,m=Math.min(1,p.hand*dt/(Math.hypot(dx,dz)||1));
      spot.x+=dx*m;spot.z+=dz*m;
      dx=aim.x-eye.x;dz=aim.z-(eye.z-room.glassZ);m=Math.hypot(dx,dz);
      if(m>.8) {eye.x+=dx/m*p.walk*dt;eye.z+=dz/m*p.walk*dt;}
    }
    // Match the reference player's arm span. The rim still does its own
    // independent clamp (also exercised with unrestricted horizontal rays).
    let dx=spot.x-eye.x,dz=spot.z+room.glassZ-eye.z;
    const length=Math.hypot(dx,dz);
    if(length>S.TUNE.reach) {
      dx*=S.TUNE.reach/length;dz*=S.TUNE.reach/length;
      spot.x=eye.x+dx;spot.z=eye.z-room.glassZ+dz;
    }
    head.rotation.y=Math.atan2(-dx,-dz);
    hand.x=eye.x;hand.z=eye.z;
    hand.dir.set(dx,g.y-hand.y-.073,dz).normalize();
    tick();
    if(verify) checkFloor(s);
  }
  if(!scenario) sim.leave();
  return t;
}
function checkFloor(s) {
  const g=s.grid;
  for(let k=0;k<g.soup.length;k++) {
    if(!Number.isFinite(g.soup[k]) || (!g.floor[k] && g.soup[k])) assert.fail('unsafe cell '+k);
  }
  for(const w of s.ghosts) assert.equal(g.floor[S.cellAt(g,w.x,w.z)],1);
}

test('seven runs per pace and strategy finish in range, stationary pilots time out',()=>{
  for(const [room,pace,a,b] of [
    ['medium','dreamy',137,35],['medium','child',56,21],['medium','average',33,20],
    ['medium','quick',27,19],['medium','still',0,0],['big','child',80,23],['small','child',25,14],
  ]) for(const [plan,ref] of [['trap',a],['chase',b]]) {
    const times=Array.from({length:7},(_,i)=>play(players[pace],rooms[room],plan,i*13+5)).sort((a,b)=>a-b);
    console.log(room,pace,plan,times.map(t=>t.toFixed(1)).join(' '));
    if(ref) {
      assert.ok(times[6]<180);
      assert.ok(times[3]>=ref/2 && times[3]<=ref*2);
    } else assert.ok(times[0]>=180);
  }
});

test('a gun locked on a swimmer never hooks it in a big puddle, and a parked gun cannot finish',()=>{
  // Close pursuit may carve a small island around a ghost. Only that counts.
  for(let seed=1;seed<=12;seed++) {
  const sim=rig(box,null,{},rng(seed)),{hand,tick,head}=sim;
  const s=tick(200),w=s.ghosts[0],g=s.grid;
  hand.active=true;
  for(let i=0;i<600 && w.live;i++) {
    hand.x=head.position.x=w.x;
    hand.z=w.z+sim.room.glassZ;
    head.position.z=hand.z+.35;
    const puddle=g.sizes[g.pool[S.cellAt(g,w.x,w.z)]];
    tick();
    assert.ok(w.live || puddle<S.TUNE.shallow,'hooked in '+puddle+' m²');
    assert.ok(w.live || i>120);
  }
  sim.leave();
  }
  const parked=rig({scanned:true,x0:-1.5,x1:1.5,z0:.35,z1:2.95});
  parked.tick(200);parked.hand.active=true;
  assert.equal(parked.tick(10800).phase,'play');
  parked.leave();
});

test('an 8 cm dry channel blocks swimmers even on long frames, no refill when afraid',()=>{
  const sim=rig(),s=sim.tick(200),g=s.grid;
  sim.hand.active=true;sim.tick();sim.hand.active=false;
  for(let j=0;j<g.nz;j++) g.soup[j*g.nx+15]=0;
  S.pools(g);
  const dry=g.soup.slice();
  for(const w of s.ghosts) Object.assign(w,{x:-.002,z:1.4,goal:true,tx:.5,tz:1.4,think:1,fear:2});
  g.pace=1;
  for(let i=0;i<10;i++) {
    sim.pod.update(.1,0,[],[sim.hand]);
    for(const w of s.ghosts) assert.ok(w.x<0);
  }
  assert.deepEqual(g.soup,dry);sim.leave();
});

test('an actual cut below 0.55 m² corners all three and one .45 s hold takes the pool, even as it splits',()=>{
  const sim=rig(),{tick,hand}=sim,s=tick(200),g=s.grid;
  // Two islands joined by a thin neck. Cut through the neck with the gun.
  for(let k=0;k<g.floor.length;k++) {
    const x=S.cellX(g,k),z=S.cellZ(g,k);
    if(x<.23 && !(Math.abs(x+.42)<.33 && Math.abs(z-1.35)<.31) && Math.abs(z-1.35)>.032) g.soup[k]=0;
  }
  for(const w of s.ghosts) Object.assign(w,{x:-.48,z:1.35,goal:false});
  tick(8);
  assert.ok(s.ghosts.every(w=>w.state==='swim'));
  hand.active=true;tick(28);
  assert.ok(s.ghosts.every(w=>w.state==='corner'));
  hand.active=false;tick(2);
  // Put the trio within the nozzle's radius on the remaining rim.
  hand.x=-.42;
  for(const w of s.ghosts) Object.assign(w,{x:-.44,z:1.35,goal:false,hold:0});
  tick(5);hand.active=true;
  for(let i=0;i<180 && !s.caught;i++) {
    const w=s.ghosts[0];
    hand.x=w.x;hand.z=w.z+sim.room.glassZ;
    tick();
    if(i<26) assert.equal(s.caught,0);
  }
  assert.equal(s.caught,3);assert.equal(s.batch.length,3);
  sim.leave();
});

test('refill never exceeds the integrated 60 percent budget, even when clearing stops',()=>{
  const sim=rig(),{tick,hand}=sim,s=tick(200),g=s.grid;
  let budget=0,returned=0;
  const mass=()=>g.soup.reduce((a,b)=>a+b,0)*.0064;
  let last=mass();
  for(let i=0;i<1800;i++) {
    hand.active=i<700;
    hand.x=.85*Math.sin(i/77);hand.z=1.25+.65*Math.cos(i/130);
    tick();
    const total=mass();
    returned+=total-last+s.flow/60;
    last=total;budget+=.6*g.pace/60;
    assert.ok(returned<=budget+.00001);
  }
  assert.ok(returned>.01);sim.leave();
});

test('full rounds in unscanned, L, turned, furnished and bounded rooms stay inside on every frame',async()=>{
  for(const [space,world,extra,bounds] of [
    [{},null,{}],[box,planes(L),{}],[box,planes(turned),{}],[box,null,table],
    [box,planes(L),table,guard],
  ]) {
    if(bounds) Object.assign(world,{session:{async requestReferenceSpace(){return {boundsGeometry:bounds};}},
      xrFrame:{getPose:()=>({transform:{matrix:identity.elements}})}});
    const sim=rig(space,world,extra);
    await Promise.resolve();
    const t=play(players.average,rooms.medium,'chase',73,sim,true);
    assert.ok(t<180);
    const s=sim.pod.state.round;
    if(bounds) assert.ok(s.grid.area<5);
    sim.hand.active=false;
    for(let i=0;i<335;i++) checkFloor(sim.tick());
    assert.equal(s.phase,'attract');sim.leave();
  }
});

test('home clearance also holds if a moving head intercepts the arc',()=>{
  const s={launch:{x:.2,y:.07,z:1.6}},door={x:0,y:0,z:-.35};
  const p=new Vector3(),head=new Vector3();
  for(let kind=0;kind<3;kind++) for(let i=0;i<180;i++) {
    s.time=i/60;
    home(p,{kind},s,door,{x:0,y:5,z:0});
    head.copy(p);head.z+=.18*Math.sin(i);
    home(p,{kind},s,door,head);
    assert.ok(p.distanceTo(head)>=.4);
  }
});

// A counted destination for the real PositionalAudio graph. Simulated time
// advances buffer endings so only the three beds should survive each flood.
function countedListener() {
  const connected=new Set(),running=new Set();
  const param=()=>({setTargetAtTime(x){assert.ok(Number.isFinite(x));}});
  function node() {
    return {gain:param(),playbackRate:param(),setPosition(){},setOrientation(){},
      connect(){connected.add(this);},
      disconnect(dest){
        if(dest && !connected.has(this)) throw Error('already disconnected');
        connected.delete(this);
      },
      start(t=0){running.add(this);this.end=t+this.buffer.duration/this.playbackRate.value;},
      stop(){running.delete(this);}};
  }
  const context={currentTime:0,createGain:node,createBufferSource:node,createPanner:node,
    createBuffer(channels,n,rate){
      const samples=new Float32Array(n);
      return {duration:n/rate,getChannelData:()=>samples};
    }};
  function advance(dt) {
    context.currentTime+=dt;
    for(const source of running) if(!source.loop && source.end<context.currentTime) {
      running.delete(source);source.onended?.();
    }
  }
  return {context,connected,running,advance,getInput:()=>context};
}
function resources(group) {
  const all=new Set();
  group.traverse(o=>{
    if(!o.geometry) return;
    all.add(o.geometry);all.add(o.material);
    if(o.material.map) all.add(o.material.map);
    for(const u of Object.values(o.material.uniforms??{})) if(u.value?.isTexture) all.add(u.value);
  });
  return all;
}
test('three consecutive full rounds reuse meshes, maps and sound nodes and dispose cleanly',()=>{
  const audio=countedListener(),sim=rig({},null,{},rng(83),()=>audio);
  const initial=resources(sim.group);
  let count;
  for(let round=0;round<3;round++) {
    assert.ok(play(players.average,rooms.medium,'chase',23+round,sim)<180);
    sim.hand.active=false;
    const s=sim.tick(336);
    assert.equal(s.phase,'attract');
    assert.deepEqual(resources(sim.group),initial);
    count??=audio.connected.size;
    assert.equal(audio.connected.size,count);assert.equal(audio.running.size,3);
  }
  console.log('stable resources',initial.size,'connected sound nodes',count);
  for(const r of initial) r.addEventListener('dispose',()=>initial.delete(r));
  sim.leave();
  assert.equal(initial.size,0);
  assert.equal(audio.connected.size,0);assert.equal(audio.running.size,0);
});
test('tracking loss holds the hunt and any gulp, the rest carries on, and every phase can be left',()=>{
  for(const phase of ['attract','play','gulped','home']) {
    const audio=countedListener(),sim=rig({},null,{},rng(4),()=>audio);
    const s=sim.tick();
    if(phase==='play') {sim.tick(185);sim.hand.active=true;sim.tick();}
    if(phase==='gulped' || phase==='home') {
      assert.ok(play(players.quick,rooms.medium,'chase',42,sim)<180);
      sim.tick(phase==='home'?184:8);
    }
    assert.equal(s.phase,phase);
    const time=s.time,holds=phase==='play' || s.ghosts.some(w=>w.reel);
    assert.ok(phase!=='gulped' || holds);
    sim.tick(60,false);
    assert.equal(s.time===time,holds);assert.equal(sim.pod.state.ray,null);
    sim.group.updateMatrixWorld(true);
    sim.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    sim.leave();
    assert.equal(audio.connected.size,0);assert.equal(audio.running.size,0);
  }
});

test('soup floods in with no hand in sight, and calm ghosts spread out instead of clumping',()=>{
  const sim=rig(box),s=sim.tick(240,false),g=s.grid;
  assert.ok(g.wetArea>.98*g.area && s.ghosts.every(w=>w.live));
  let apart=0;
  for(let i=0;i<600;i++) {
    sim.tick(1,false);
    const [a,b,c]=s.ghosts,d=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
    apart+=Math.min(d(a,b),d(b,c),d(a,c))/600;
  }
  assert.ok(apart>.45,'closest pair '+apart);
  assert.equal(s.phase,'attract');sim.hand.active=true;sim.tick();
  assert.equal(s.phase,'attract');sim.leave();
});

test('a fresh trigger on the other open controller starts play even when ownership changes',()=>{
  const {hand,pod,leave}=rig();
  const left={...hand,id:'left',dir:new Vector3(0,0,-1)};
  for(let i=0;i<190;i++) pod.update(1/60,0,[],[left,hand]);
  assert.equal(pod.state.hand,'left');
  hand.active=true;
  pod.update(1/60,0,[],[left,hand]);
  assert.equal(pod.state.hand,'right');
  assert.equal(pod.state.round.phase,'play');
  hand.active=false;
  pod.update(1/60,0,[],[left,hand]);
  assert.equal(pod.state.hand,'right');
  leave();
});

test('the ceiling and horizon actually drain a fresh patch 1.1 metres beyond the rim',()=>{
  for(const y of [0,1]) {
    const {hand,tick,pod,leave}=rig();
    hand.x=-1;hand.dir.set(1,y,0).normalize();
    const s=tick(190);
    hand.active=true;tick();
    assert.ok(Math.abs(s.spot.x-pod.state.ray.x-1.1)<.001);
    assert.ok(s.flow>.1);
    tick(33);
    assert.ok(!S.wet(s.grid,s.spot.x,s.spot.z));
    leave();
  }
});

test('the flood freezes the floor until the next round and waits out a fully obstructed room',()=>{
  const furniture=[{label:'sofa',min:[-4,-1.4,-1],max:[4,0,5]}];
  const sim=rig({},null,{furniture:()=>furniture});
  const s=sim.tick(120);
  assert.equal(s.grid.area,0);
  assert.ok(s.ghosts.every(w=>!w.live));
  furniture.length=0;sim.tick(90);
  assert.ok(s.grid.area>4);
  const grid=s.grid;
  furniture.push(...table.furniture());
  sim.tick(190);
  assert.equal(s.grid,grid);assert.ok(s.grid.area>4);
  sim.leave();
});
