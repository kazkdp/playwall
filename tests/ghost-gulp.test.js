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

function rig(space={},world,extra={},random) {
  const group=new Group(),head=new Group(),room={glassZ:-.02,setPortal(v){room.open=v;},...extra};
  head.position.set(0,.2,1.6);
  const hand={id:'right',x:0,y:-.35,z:1.35,dir:new Vector3(0,-1,0),active:false};
  const pod=game.create({PW:1.1,PH:.66,group,head,room,space:()=>space,world,random});
  function tick(n=1,tracked=true) {
    while(n--) pod.update(1/60,0,[],tracked?[hand]:[]);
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
