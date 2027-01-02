import { slot } from './scales.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3,Group,Matrix4,Raycaster } from 'three';
import { V,survey,turned,furnitureInGlass } from './layout.js';
import { center,height,widthAt } from './berths.js';
import { transition,mapFor,nextLevel,landscape } from './landscape.js';
import { levels,crossing,pairs } from './levels.js';
import { random } from './craft.js';
import { fit } from './approaches.js';
import { spans } from './spans.js';
import { connect,disconnect,sample } from './track.js';
import { simulation,advance,board,fall,start } from './simulation.js';
import { travellers } from './travellers.js';
import { heart,turnLeft } from './wheels.js';
import { askew,sunk } from './stones.js';
import { catches,read } from './hands.js';
import { component } from './links.js';

// Interaction fixtures start with the first pair of feet on the leaf.
const docked=s=>{
  for(let i=0;s.phase==='ship'&&i<15*90;i++)advance(s,1/90);
  assert.equal(s.phase,'crossing',s.def.name);
  return s;
};
// Make the left lane necessary on surveys that exercise that flank.
const blockRight=sign=>sign>0?[{min:V(.21,-1,0),max:V(1,1,2)}]:[];
const create=(level=0,emit)=>docked(simulation(survey(1.22,.75,V(0,.2,.97),{scanned:true,z1:3,floorY:-1.25},blockRight(1)),emit,level));
const no=name=>levels.findIndex(l=>l.name===name);
const run=(s,n,hands=[])=>{
  if(s.driver&&hands.length)hands=s.driver(hands[0]);
  for(let i=0;i<n;i++)advance(s,1/45,hands);
};
// Carry a piece by one end to a joint and never open the hand near it.
const carryEnd=(s,p,end,goal,id='left')=>{
  const from=p.x[end?12:0].clone();
  run(s,2,[hand(from,false,id)]);run(s,2,[hand(from,true,id)]);
  assert.ok(p.held,'grips the end');
  const lift=from.clone().add(V(0,.16,0)),over=goal.clone().add(V(0,.1,0));
  for(const [a,b] of [[from,lift],[lift,over],[over,goal]])
    for(let i=1;i<=24;i++)run(s,1,[hand(a.clone().lerp(b,i/24),true,id)]);
};
const buildLinksPart=(s,order)=>{
  const c=s.track.chain;
  while(s.clock<1.2)run(s,1);
  for(const i of order){
    const p=c.pieces[i],open=component(c.pieces.find(q=>q.link.some(l=>l?.peg&&l===c.near))??p);
    const goal=c.near.link?(()=>{const q=open.at(-1);return q.x[q.flip?0:12].clone()})():c.near.p.clone();
    carryEnd(s,p,p.flip?1:0,goal);run(s,s.def.parts||s.explore?65:3);
  }
  return c;
};
// Some pieces that add up to the gap exactly.
const fitting=(c,i=0,left=c.units)=>{
  if(!left)return [];if(left<0||i>=c.pieces.length)return null;
  const rest=fitting(c,i+1,left-c.pieces[i].size);return rest?[i,...rest]:fitting(c,i+1,left);
};
// A good pull on the cord draws the whole bridge tight.
const pullCord=(s,by=.15)=>{
  const k=s.track.chain.cord,from=k.pos.clone();run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(k.held);
  for(let i=1;i<=30;i++)run(s,1,[hand(from.clone().add(V(0,-by*i/30,0)),true)]);run(s,8,[hand(from.clone().add(V(0,-by,0)),true)]);
};
const buildLinks=(s,order=s.def.name==='Short and Long'?[0,1,2]:fitting(s.track.chain))=>{
  const c=buildLinksPart(s,order);
  if(!c.joined){
    const p=component(c.near.link.p).at(-1);
    carryEnd(s,p,p.flip?0:1,c.far.p.clone());
  }
  pullCord(s);run(s,60);
};
// Pull the curl over to the far bank with one hand.
const buildFern=s=>{
  const f=s.track.fern;while(s.clock<1.2)run(s,1);
  const at=f.lip.clone().add(V(0,.01,0));run(s,2,[hand(at)]);
  for(let i=0;i<=60;i++)run(s,1,[hand(at.clone().setZ(at.z+(f.end.z-at.z)*i/60),true)]);
  run(s,30,[hand(at.clone().setZ(f.end.z+.02),true)]);assert.ok(f.pinned,`open ${f.open}`);
};
// Take the loop across and over the bollard.
const buildRope=s=>{
  const l=s.track.rope;while(s.clock<1.2)run(s,1);
  const from=l.ring.clone(),over=l.post.clone().add(V(0,.09,0));run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(l.held);
  for(const [a,b] of [[from,over],[over,l.post]])for(let i=1;i<=40;i++)run(s,1,[hand(a.clone().lerp(b,i/40),true)]);
  run(s,40);assert.ok(l.hooked);
};
// Pull each loop down over the peg, one hand, one after the other.
const pullLoop=(s,leaf,goal=leaf.hook)=>{
  const from=leaf.ring.clone();run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(leaf.held);
  for(let i=1;i<=45;i++)run(s,1,[hand(from.clone().lerp(goal,i/45),true)]);
  run(s,8,[hand(goal.clone(),true)]);
};
const buildDraw=s=>{
  const d=s.track.draw;while(s.clock<1.2)run(s,1);
  for(const leaf of d.leaves){pullLoop(s,leaf);assert.ok(leaf.hooked);run(s,2,[hand(leaf.hook.clone())]);run(s,8)}
  run(s,60);assert.ok(d.closed);
};
// Take the boat by its knob and pull it along the rope to one bank.
const tow=(s,z,frames=70)=>{
  const f=s.track.boat,from=f.knob.clone();run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(f.held);
  const d=z-f.z;
  for(let i=1;i<=frames;i++)run(s,1,[hand(from.clone().add(V(0,0,d*i/frames)),true)]);
  run(s,12,[hand(from.clone().add(V(0,0,d)),true)]);run(s,2,[hand(from.clone().add(V(0,0,d)))]);
};
const sailAll=s=>{
  const f=s.track.boat;while(s.clock<1.2)run(s,1);
  let trips=0;
  while(s.folk.some(a=>a.mode!=='done'&&a.edge!==s.track.exit)&&trips<12){
    tow(s,f.low);
    for(let i=0;i<400&&s.folk.filter(a=>a.mode==='ride').length<Math.min(f.seats,s.folk.filter(a=>a.edge!==s.track.exit).length);i++)run(s,1);
    run(s,20);tow(s,f.high);trips++;
    for(let i=0;i<300&&s.folk.some(a=>a.mode==='ride');i++)run(s,1);
  }
  return trips;
};
// Hold a petal and walk the hand round the flower by an angle.
const turn=(s,f,by,frames=70)=>{
  const {roll}=s.track.wheels,r=roll?f.reach+.02:s.driver?.052:Math.min(f.reach+.01,.13),q=.4+f.angle;
  const at=t=>{const a=q+by*t;return f.c.clone().add(roll?V(r*Math.sin(a),r*Math.cos(a),0):V(r*Math.sin(a),.01,r*Math.cos(a)))};
  run(s,2,[hand(at(0))]);run(s,2,[hand(at(0),true)]);assert.ok(f.held);
  for(let i=1;i<=frames;i++)run(s,1,[hand(at(i/frames),true)]);
  run(s,3,[hand(at(1))]);
};
// Push the button in the middle down with an open hand.
const press=(s,f)=>{const top=V(f.c.x,heart(f)+.05,f.c.z);for(let i=0;i<=14;i++)run(s,1,[hand(top.clone().add(V(0,-.004*i,0)))]);run(s,4)};
const turnAll=s=>{
  while(s.clock<1.2)run(s,1);
  for(const f of s.track.wheels.list)if(!f.fixed){turn(s,f,turnLeft(f));run(s,20);assert.ok(f.ready&&!f.fixed);press(s,f);assert.ok(f.fixed)}
  run(s,40);assert.ok(s.track.wheels.closed);
};
const dropNut=(s,n,goal)=>{
  const from=n.pos.clone(),over=goal.clone().add(V(0,.15,0));run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(n.held);
  for(const [a,b] of [[from,over],[over,goal]])for(let i=1;i<=25;i++)run(s,1,[hand(a.clone().lerp(b,i/25),true)]);
  run(s,4,[hand(goal.clone(),true)]);run(s,3,[hand(goal.clone())]);
};
// Leave the acorns in and pull the empty cup down for the next party.
const liftAll=s=>{
  const w=s.track.scales;while(s.clock<1.2)run(s,1);
  const riders=()=>s.folk.filter(m=>m.mode==='ride').length,left=()=>s.folk.filter(m=>m.mode!=='done'&&m.mode!=='ride'&&m.edge===s.track.entry).length;
  for(let trip=0;trip<4&&riders()+left();trip++){
    if(w.at>0){
      const from=w.knob.clone(),low=from.clone().add(V(0,-.24,0));run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(w.held);
      for(let i=1;i<=40;i++)run(s,1,[hand(from.clone().lerp(low,i/40),true)]);
      run(s,150,[hand(low,true)]);run(s,2,[hand(low)]);
    }else for(let i=0;i<300&&riders()<w.seats&&left();i++)run(s,1);
    for(const n of w.nuts)if(n.slot<0)dropNut(s,n,slot(w,w.nuts.filter(o=>o.slot>=0).length,V()));
    for(let i=0;i<500&&riders();i++)run(s,1);
  }
};
// Take the handle, carry the boat along its arc, then open the hand.
const pullPod=(s,w,angle,wait=0)=>{
  const first=w.angle,from=w.knob.clone();run(s,1,[hand(from)]);run(s,2,[hand(w.knob.clone(),true)]);assert.ok(w.held);
  const at=q=>V(from.x,w.pivot.y-w.length*Math.cos(q)-.03,w.pivot.z+w.length*Math.sin(q));
  for(let i=1;i<=50;i++)run(s,1,[hand(at(first+(angle-first)*i/50),true)]);
  run(s,wait,[hand(at(angle),true)]);run(s,1,[hand(at(angle))]);
};
const riding=(s,w)=>s.folk.filter(m=>m.mode==='ride'&&m.edge===w.edge).length;
// Bring each boat in once. After that a tug sends every full one across.
const swingAll=s=>{
  const {list}=s.track.vine;while(s.clock<1.2)run(s,1);
  for(const w of list)if(!w.moored){pullPod(s,w,-w.limit);assert.equal(w.moored,-1)}
  let trips=0;
  for(let i=0;i<9000&&s.folk.some(m=>m.mode!=='done'&&m.edge!==s.track.exit);i++){
    run(s,1);
    for(const w of list)if(w.moored<0&&(riding(s,w)===w.seats||riding(s,w)&&w.rest>3)){pullPod(s,w,-w.limit*.55);trips++}
  }
  return trips;
};
// Pull a toadstool up by its rim, then walk the hand round until it locks.
const pullUp=(s,f,by=f.low+.03)=>{
  const r=f.r*.5,at=f.c.clone().add(V(r,-sunk(f),0));run(s,2,[hand(at)]);run(s,2,[hand(at,true)]);assert.ok(f.held);
  for(let i=1;i<=30;i++)run(s,1,[hand(at.clone().add(V(0,by*i/30,0)),true)]);
  return at.add(V(0,by,0));
};
const twist=(s,f,at,by)=>{
  for(let i=1;i<=50&&!f.fixed;i++){const q=Math.PI/2+by*i/50;run(s,1,[hand(V(f.c.x+f.r*.5*Math.sin(q),at.y,f.c.z+f.r*.5*Math.cos(q)),true)])}
};
const popAll=s=>{
  const t=s.track.stones;while(s.clock<1.2)run(s,1);
  for(const f of t.list){const at=pullUp(s,f);assert.ok(f.ready&&!f.fixed);twist(s,f,at,-askew(f)*1.1);assert.ok(f.fixed);run(s,8)}
  run(s,40);assert.ok(t.closed);
};
// Swing one tassel round the hub, down to its bank.
const openFan=(s,side=1,to=1)=>{
  const f=s.track.fan;while(s.clock<1.2)run(s,1);
  const from=f.knob[side>0?1:0].clone(),q0=Math.atan2(from.z-f.hub.z,from.y-f.hub.y),r=Math.hypot(from.z-f.hub.z,from.y-f.hub.y),q1=side*f.angle.at(-1)*to*1.03;
  run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(f.held);
  for(let i=1;i<=60;i++){const q=q0+(q1-q0)*i/60;run(s,1,[hand(V(from.x,f.hub.y+r*Math.cos(q),f.hub.z+r*Math.sin(q)),true)])}
  run(s,12,[hand(V(from.x,f.hub.y+r*Math.cos(q1),f.hub.z+r*Math.sin(q1)),true)]);run(s,10);
};
// Crank the shell by its knob.
const crank=(s,turns,dir=1)=>{
  const w=s.track.winder;while(s.clock<1.2)run(s,1);
  const from=w.knob.clone(),q=w.turn,c=w.shell;run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(w.held);
  for(let i=1;i<=turns*40&&!w.fixed;i++){const a=q+dir*i/40*Math.PI*2;run(s,1,[hand(V(from.x,c.y+.072*Math.cos(a),c.z+.072*Math.sin(a)),true)])}
  run(s,2);
};
// One small tug for every leaf with somebody in it.
const tug=(s,f,by=.08)=>{
  const from=f.knob.clone();run(s,1,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(f.held);
  for(let i=1;i<=12;i++)run(s,1,[hand(from.clone().add(V(0,0,by*i/12)),true)]);run(s,2,[hand(from.clone().add(V(0,0,by)))]);
};
const flyAll=s=>{
  const z=s.track.zip;while(s.clock<1.2)run(s,1);
  for(let i=0;i<9000&&s.folk.some(m=>m.mode!=='done'&&m.edge!==s.track.exit);i++){
    run(s,1);const f=z.list.find(f=>!f.away&&f.rest>.3);if(f)tug(s,f);
  }
};
function light(s){
  while(s.clock<1.2)run(s,1);
  const f=s.track.lantern,from=f.ring.clone();
  run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);
  for(let j=1;j<=35;j++)run(s,1,[hand(from.clone().lerp(V(from.x,from.y,f.end.z),j/35),true)]);
  run(s,2,[hand(f.ring)]);
}
function clearIce(s){
  while(s.clock<1.2)run(s,1);
  const f=s.track.ice;
  for(let j=0;j<=48;j++){
    const p=f.start.clone().lerp(f.end,j/48).add(V(0,.03,0));
    run(s,1,[hand(p,false,'left',V(0,-1,0))]);
  }
}
function playKeys(s){
  while(s.clock<1.2)run(s,1);
  for(const key of s.track.chimes.keys)if(!key.set){
    const p=key.p.clone();
    run(s,2,[hand(p.clone().add(V(0,.11,0)))]);
    run(s,2,[hand(p,false,'left',V(0,-1,0))]);
  }
}
function stroke(s,p,by){
  const from=p.clone();
  run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);
  for(let i=1;i<=18;i++)run(s,1,[hand(from.clone().addScaledVector(by,i/18),true)]);
  run(s,2,[hand(from.clone().add(by))]);
}
function seatArch(s){
  while(s.clock<1.2)run(s,1);
  const f=s.track.arch;
  for(const b of [...f.blocks].sort((a,b)=>a.crown-b.crown)){
    if(b.dy)stroke(s,b.p,V(0,-b.dy*1.1,0));
  }
}
function lightBuds(s){
  while(s.clock<1.2)run(s,1);
  const f=s.track.prism;
  // Regrip and retrace the arc if a wandering hand began in the middle.
  for(const dir of [1,-1]){
    if(!f.left)break;
    const old=f.angle;
    run(s,2,[hand(f.p.clone())]);run(s,2,[hand(f.p.clone(),true)]);
    for(let j=1;j<=40;j++){
      const angle=old+(dir*1.37-old)*j/40;
      run(s,1,[hand(f.pivot.clone().add(V(f.sign*.059*Math.cos(angle),0,.059*Math.sin(angle))),true)]);
    }
    run(s,2,[hand(f.p.clone())]);
  }
}
function fillCup(s){
  while(s.clock<1.2)run(s,1);
  const f=s.track.dew;
  if(f.tilt<1)stroke(s,f.lip.p,V(0,-.094,0));
  run(s,60);
  if(f.press<1)stroke(s,f.cup.p,V(0,-.052,0));
}
const solve={arch:seatArch,prism:lightBuds,dew:fillCup,lantern:light,ice:clearIce,chimes:playKeys,links:buildLinks,stones:popAll,fan:openFan,winder:s=>crank(s,4),zip:flyAll,fern:buildFern,
  rope:buildRope,draw:buildDraw,boat:sailAll,wheels:turnAll,scales:liftAll,vine:swingAll};
function buildRow(s,reverse=false){
  const row=s.track.row;
  for(const p of reverse?[...row].reverse():row){
    if(p.spec.carrier&&reverse){
      const at=p.spec.point(p.state);
      run(s,3,[hand(at)]);run(s,4,[hand(at,true)]);run(s,12);
    }else if(p.kind==='links'&&reverse)buildLinks(s,[2,1]);
    else solve[p.kind](s);
  }
  if(reverse&&row.at(-1).spec.carrier)solve[row.at(-1).kind](s);
}
const build=s=>{
  const t=s.track;
  if(t.row.length>1)return buildRow(s);
  if(!t.row.length){
    for(const p of t.pieces)assert.ok(connect(p,p.design));
    return;
  }
  const result=solve[t.row[0].kind](s);
  if(t.fan)assert.ok(t.fan.fixed);
  if(t.winder)assert.ok(t.winder.fixed);
  return result;
};
const hand=(p,active=false,id='left',normal=V(0,1,0))=>({id,...p,active,hand:true,
  shape:{palm:p,normal,curl:0,wrist:V(p.x,p.y,p.z-.07)}});
test('canyon fits known space, short users, default space and furniture in rotated stage',()=>{
  for(const height of [1.04,1.44,1.86]){
    const eye=V(0,height-1.3,.85);
    const s=survey(1.2,.7,eye,{floorY:-1.3,z1:2.8,scanned:true});
    assert.ok(Math.abs(s.span-.86)<.05);
    assert.ok(s.y<eye.y-.15 && s.y>-.8 && s.x>.30);
    assert.ok(survey(1.2,.7,eye,{z1:1.29,scanned:true}).depth<1.29);
    assert.ok(survey(1.1,.6,eye).assist);
  }
  const boxes=furnitureInGlass([{min:[-1.8,-1.3,.25],max:[-.3,.34,.63]}],new Matrix4().makeRotationY(Math.PI/2));
  const s=survey(1.1,.66,V(0,.2,.9),{},boxes);
  assert.ok(s.x<0 && !s.unsafe);
  const full=survey(1.1,.66,V(0,.2,.9),{},[{min:V(-1,-1,0),max:V(1,.3,2)}]);
  assert.ok(full.raised && full.assist);
});
test('all paths start and finish on their sockets, in every crossing',()=>{
  for(let i=0;i<levels.length;i++){
    const s=create(i);
    for(const e of s.track.edges){
      assert.ok(sample(e,0,V(),false).distanceTo(e.start)<1e-6);
      assert.ok(sample(e,1,V(),false).distanceTo(e.end)<1e-6);
      assert.ok(e.length>0 && e.width>.09);
      for(let j=1;j<=100;j++)assert.ok(sample(e,j/100,V(),false).distanceTo(sample(e,(j-1)/100,V(),false))<e.length*.011);
    }
  }
});
test('contact pickup, handover, release to seat and floor clamp',()=>{
  const s=create();run(s,205);
  const p=s.track.pieces[0],goal=p.design.center;
  const near=p.base.clone();
  run(s,9,[hand(near,true)]);assert.ok(p.held);
  run(s,8,[hand(near,true),hand(p.pos.clone(),true,'right')]);assert.equal(p.held,3);
  run(s,1,[hand(near),hand(p.pos.clone(),true,'right')]);
  assert.equal(p.held,2);
  for(let i=1;i<=36;i++)run(s,1,[hand(p.base.clone().lerp(goal,i/36),true,'right')]);
  run(s,22,[hand(goal,true,'right')]);assert.ok(!p.slot && p.held===2);
  run(s,1,[hand(goal,false,'right')]);
  assert.equal(p.slot,p.design);
  assert.ok(p.pos.y>s.layout.floor);
});
test('ordered scouts queue without overlap at the edge and progress to level two',()=>{
  const s=create();run(s,320);
  const f=s.folk;
  for(let j=1;j<f.length;j++)assert.ok(f[j-1].p.distanceTo(f[j].p)>.07);
  build(s);run(s,2020);assert.equal(s.level,1);
});
test('swept palm contacts, inverted palm rejection, group carrying and tracking loss',()=>{
  const s=create(),p=V(.16,.01,.9),h=s.palms[0];
  read(h,[hand(p)],[],0,.02);
  assert.ok(catches(h,V(.16,.12,.9),V(.16,-.08,.9)));
  read(h,[hand(p,false,'left',V(0,-1,0))],[],0,.02);
  assert.ok(!catches(h,V(.16,.12,.9),V(.16,-.08,.9)));
  const [a,b]=s.folk;
  assert.ok(board(s,a,h));assert.ok(board(s,b,h));
  run(s,15,[hand(p)]);const x=a.p.x;
  p.x+=.08;run(s,2,[hand(p)]);
  assert.ok(Math.abs(a.p.x-x-.08)<.001 && a.p.distanceTo(b.p)>.06);
  run(s,3);assert.equal(a.mode,'palm');run(s,10);assert.equal(a.mode,'fall');
  run(s,13);assert.ok(a.deployed);
  run(s,183);assert.equal(a.mode,'walk');
});
test('a palm alone can carry a traveller into the arrival without any construction',()=>{
  const s=create(),a=s.folk[0],p=s.track.exit.start.clone();p.z-=.06;
  board(s,a,s.palms[0]);run(s,170,[hand(p)]);assert.equal(a.mode,'done');
});
// A lock that sprang open waits for the player.
const mend=s=>{const t=s.trouble;if(t?.mode==='loose'&&t.time>2)turnAll(s)};
test('all authored crossings, assisted gap and replay arrangements can finish',()=>{
  assert.ok(levels.length>=12);
  const pose=travellers(new Group(),{}),s=create(),world=s.world,skies=[],worlds=world.villages.length;
  let old=0; // friends who came back and already have a home
  for(let i=0;i<levels.length;i++){
    assert.equal(s.level,i);
    assert.equal(world.map,i%worlds);
    const village=world.villages[world.map],before=village.count;
    const original=village.residents.slice();
    build(s);
    for(let j=0;j<1400 && s.phase!=='celebrate';j++){
      advance(s,.05);mend(s);pose(s);
    }
    assert.equal(s.arrived,s.def.count,s.def.name);
    const returned=a=>a.rare&&original.some(r=>r.rare===a.rare);
    const again=s.folk.filter(returned).length;old+=again;
    assert.equal(village.count,before+s.arrived-again);
    assert.equal(village.celebrated,true);
    // All arrivals keep their actual luggage across return visits.
    assert.deepEqual(village.residents.slice(0,before),original);
    const party=s.folk.filter(a=>!returned(a)).sort((a,b)=>a.enteredAt-b.enteredAt);
    assert.deepEqual(village.residents.slice(before).map(({id,type,pack})=>[id,type,pack]),
      party.map(({id,type,pack})=>[id,type,pack]));
    const time=world.time;
    const phases=new Set();
    for(let j=0;j<2800 && s.level===i;j++){
      const {x,y,dark,rain}=world.light;
      advance(s,1/90);pose(s);
      const next=transition(s);
      if(s.level!==i){
        // The celebration ends at the sky this valley has on the next visit,
        // even if a short route completed early.
        skies[i%worlds]=[x,y,dark,rain];
        const then=skies[world.map];
        if(then&&i+1<levels.length){
          assert.deepEqual([world.light.x,world.light.y,world.light.dark,world.light.rain],then);
          assert(world.light.festival>.99);
        }
      }
      assert.equal(next.departure,s.layout.y);assert.equal(next.destination,s.layout.y);
      assert.equal(s.track.entry.end.y,s.layout.y);assert.equal(s.track.exit.start.y,s.layout.y);
      phases.add(s.phase);
    }
    assert.equal(s.world,world);
    assert.ok(world.time>time+3 && s.clock<.02);
    assert.equal(s.arrived,0);
    // The next ship comes with the window completely closed.
    for(const step of ['fold','wait','open','enter','close','next','ship'])assert(phases.has(step),step);
    assert.equal(s.phase,'ship');assert.equal(s.reveal,0);
  }
  assert.equal(s.level,levels.length);
  assert.deepEqual(s.def,crossing(levels.length));
  assert.equal(world.map,levels.length%worlds);
  assert.equal(world.villages.reduce((n,v)=>n+v.count,0),levels.reduce((n,l)=>n+l.count,0)-old);
});
test('the first crossings show every valley and original kind before the later discoveries',()=>{
  const kind=l=>['stones','fan','winder','zip','links','fern','rope','wheels','draw','boat','vine','scales'].find(k=>l[k])??'log';
  const all=new Set(levels.map(kind));
  let last=-1;
  for(const key of ['lantern','ice','arch','prism','chimes','dew']){
    const intro=levels.findIndex(d=>d[key]);
    assert(intro>last&&intro>no('The Flower Wheel'));
    assert(levels.findIndex(d=>d.row?.includes(key))>intro);
    assert.equal(pairs.filter(row=>row.includes(key)).length,3);
    last=intro;
  }
  assert.equal(new Set(levels.slice(0,all.size).map(kind)).size,all.size);
  const worlds=landscape().villages.length;
  assert.equal(new Set(levels.slice(0,worlds).map((_,i)=>mapFor(i))).size,worlds);
  // No design comes back before all of them were seen.
  const seen=new Set();let at=0;
  while(at<levels.length){seen.add(at);at=nextLevel(at)}
  assert.equal(seen.size,levels.length);assert.equal(at,levels.length);
});
test('a retired simulation stops moving and a fresh game owns independent state',()=>{
  const s=create();run(s,30);fall(s,s.folk[0]);s.phase='disposed';
  const t=s.clock;run(s,70);assert.equal(s.clock,t);
  const fresh=create();
  assert(fresh.world.villages.every(v=>!v.celebrated && !v.residents.length));
  assert(fresh.clock<.02);assert.equal(fresh.folk[0].mode,'walk');
});

test('a held board can support a walker before release, removing it triggers a safe descent',()=>{
  const s=create();run(s,200);
  const p=s.track.pieces[0],e=p.design;
  const a=hand(e.center.clone().add(V(0,-.02,-.12)),true);
  const b=hand(e.center.clone().add(V(0,-.02,.12)),true,'right');
  // Both grips start on the log and move by the same displacement.
  const lift=e.center.clone().sub(p.base);
  for(const h of [a,b])h.shape.palm.sub(lift);
  run(s,15,[a,b]);
  for(let i=0;i<21;i++){
    for(const h of [a,b])h.shape.palm.addScaledVector(lift,1/21);
    run(s,1,[a,b]);
  }
  run(s,100,[a,b]);
  assert.equal(p.held,3);assert.ok(e.temporary===p);
  assert.ok(s.folk[0].edge===e);
  run(s,3,[]);assert.equal(p.held,3);
  run(s,12,[]);assert.equal(p.held,0);
  assert.ok(p.slot===e || p.returning);
  if(p.slot)disconnect(p);
  run(s,1);assert.equal(s.folk[0].mode,'fall');
});
test('a traveller bridges two palms then walks onto the destination',()=>{
  const s=create(no('The Drawbridge')),a=s.folk[0],end=s.track.exit.start;
  board(s,a,s.palms[0]);
  const p=end.clone().add(V(0,-.02,-.31)),q=end.clone().add(V(0,-.02,-.14));
  run(s,55,[hand(p),hand(q,false,'right')]);
  assert.equal(a.hand,s.palms[1]);
  run(s,150,[hand(p),hand(q,false,'right')]);
  assert.equal(a.mode,'done');
});
test('a hand beside the gap can carry the queue before the leaf grows',()=>{
  const s=create(no('Lilies and a Helping Hand'));build(s);const gap=s.track.edges[1],a=s.folk[0];
  let boarded=false;
  for(let i=0;i<535;i++){
    run(s,1,[hand(gap.center)]);
    if(a.mode==='palm')boarded=true;
    if(a.edge===s.track.edges[2])break;
  }
  assert.ok(boarded && !gap.assist);assert.ok(a.edge===s.track.edges[2]);
});

test('the log works at scout touchdown and a stationary pinch never solves it',()=>{
  for(const duration of [12,23,45]){
    const s=create(),p=s.track.pieces[0],h=hand(p.base.clone(),true,'left',V(0,-1,0));
    assert(s.ship.leaving===0);run(s,duration,[h]);assert.ok(p.held);
    assert.ok(!p.near && !p.slot && p.pos.distanceTo(p.base)<.001);
    run(s,25);assert.ok(!p.slot && p.home);
  }
});
test('boarding preserves the contact and footsteps advance across the hand before transfer',()=>{
  const s=create(),a=s.folk[0],h=s.palms[0],p=s.track.exit.start.clone();
  p.z-=.13;p.y-=.017;
  read(h,[hand(p)],[],0,.02);a.p.copy(p).add(V(.019,.017,-.045));
  board(s,a,h);run(s,10,[hand(p)]);
  assert.ok(Math.abs(a.px-.019)<.001 && Math.abs(a.pz+.045)<.001);
  run(s,23,[hand(p)]);
  assert.ok(a.pace>.2 && a.pz>0 && a.mode==='palm');
  run(s,90,[hand(p)]);assert.equal(a.edge,s.track.exit);
});


test('short clear pockets win over blocked lanes and full scans stage the log near the player',()=>{
  const eye=V(-.08,.16,.95);
  const far=[{min:V(-1,-1,1.05),max:V(1,1,2)}];
  const compact=survey(1.22,.75,eye,{floorY:-1.25,scanned:true,z1:3},far);
  assert.ok(compact.depth-compact.sill+compact.roomLength<1.05 && compact.assist && !compact.unsafe);
  const solid=survey(1.22,.75,eye,{floorY:-1.25,scanned:true,z1:3},
    [{min:V(-1,-1,0),max:V(1,.5,3)}]);
  const s=simulation(solid),p=s.track.pieces[0];
  assert.ok(solid.unsafe && solid.raised && solid.depth<.9 && p.base.x===eye.x);
  docked(s);run(s,39);const grip=hand(p.base.clone(),true);
  run(s,8,[grip]);
  for(let i=1;i<=25;i++){grip.shape.palm.lerpVectors(p.base,p.design.center,i/25);run(s,1,[grip])}
  run(s,35,[grip]);grip.active=false;run(s,1,[grip]);
  assert.equal(p.slot,p.design);
});

test('a low lift steers relative to the joined grips and holds through a missing wrist',()=>{
  const s=create(),p=s.track.pieces[0];run(s,205);
  const left=p.base.clone().add(V(-.055,.004,-.035)),right=p.base.clone().add(V(.055,.081,.025));
  const frame=(...input)=>advance(s,1/90,input);
  for(let i=0;i<50;i++){frame(hand(left,true));left.y+=.002}
  const pair=()=>frame(hand(left,true),hand(right,true,'right'));
  for(let i=0;i<25;i++)pair();
  assert.equal(p.held,3);assert.ok(Math.abs(p.rotation)+Math.abs(p.tilt)<1e-6);
  for(let i=0;i<28;i++){right.z+=.002;pair()}
  assert.ok(p.rotation<-.16);
  frame(hand(left,true),hand(right,false,'right'));
  const before=p.pos.clone(),yaw=p.rotation;
  for(let i=0;i<9;i++)frame({id:'left',hand:true,active:true,shape:null});
  assert.equal(p.held,1);assert.equal(p.rotation,yaw);assert.ok(p.pos.equals(before));
  left.y+=.14;
  frame(hand(left,true));
  assert.ok(p.pos.distanceTo(before)<.005 && Math.abs(p.rotation-yaw)<.02 && !p.near);
});

test('a catch stays in the rolled palm plane until a reachable sill and a planted toe-off',()=>{
  const s=create(),a=s.folk[0],h=s.palms[0],p=s.track.exit.start.clone().add(V(0,-.017,-.22));
  const n=V(0,1,0),frame=()=>advance(s,1/90,[hand(p,false,'left',n)]);
  a.p.copy(p).add(V(.012,.023,0));fall(s,a);a.lock=0;
  frame();assert.equal(a.hand,h);
  for(let i=0;i<40;i++)frame();
  const x=a.px,z=a.pz;
  for(let i=0;i<90;i++){
    const t=Math.sin(i*Math.PI/90);
    n.set(.5*t,1,-.24*t).normalize();p.x+=.001*Math.sin(i*.21);
    frame();
    assert.equal(a.hand,h);
    assert.equal(a.px,x);assert.equal(a.pz,z);
    assert.ok(Math.abs(a.p.clone().sub(p).dot(n)-.017)<1e-6);
  }
  for(let i=0;i<100 && !a.push;i++){p.z+=.002;frame()}
  assert.equal(a.push,h);
  const before=a.p.clone();p.x+=.004;frame();
  assert.ok(Math.abs(a.p.x-before.x-.004)<1e-6);
  run(s,130,[hand(p)]);assert.equal(a.mode,'done');
});

test('the first crossing waits for a single load on the lip before stepping on',()=>{
  let taps=0;
  const s=create(0,name=>{if(name==='test')taps++}),a=s.folk[0],e=s.track.edges[0];
  run(s,220);build(s);
  for(let i=0;i<90 && !taps;i++)advance(s,1/90);
  assert.equal(taps,1);assert.equal(a.edge,s.track.entry);
  assert.ok(sample(e,.01,V()).y<e.start.y-.002);
  assert.equal(sample(e,.5,V()).y,e.center.y);
  run(s,25);assert.equal(a.edge,e);assert.equal(taps,1);
});

const pinch=(s,p,active=true,id='left')=>{
  const mid=p.clone();mid.z+=s.layout.glassZ;
  const input=hand(mid.clone().add(V(.09,.05,0)),active,id,V(0,-1,0));
  input.shape.tip=mid;input.shape.pinch=active?1:0;
  return input;
};
const top=a=>a.p.clone().add(V(0,a.cap,0));
function movePinch(s,from,to){
  for(let i=1;i<=32;i++){
    const p=from.clone().lerp(to,i/32);p.y+=.11*Math.sin(i*Math.PI/32);
    run(s,1,[pinch(s,p)]);
  }
}

test('the entire party can be pinched across either way round without moving any timber',()=>{
  for(const [x,z1,level] of [[.12,1.15,0],[-.12,3,3]]){
    const s=simulation(survey(1.22,.75,V(x,.19,.87),{floorY:-1.23,scanned:true,z1},[],-.04),()=>{},level);
    docked(s);run(s,75);
    for(const a of s.folk){
      for(let j=0;j<170&&a.p.z<s.layout.sill-.02;j++)run(s,1);
      const start=top(a),end=s.track.exit.start.clone().add(V(.018,a.cap+.038,.012));
      run(s,5,[pinch(s,start)]);
      assert.equal(s.palms[0].passenger,a);
      movePinch(s,start,end);
      assert.equal(a.drop,s.track.exit);
      run(s,1,[pinch(s,end,false)]);run(s,22);
      assert.equal(a.edge,s.track.exit);
      assert(s.track.pieces.every(p=>p.home&&!p.held&&!p.slot));
    }
    for(let i=0;i<300 && s.phase!=='wait';i++)run(s,1);
    assert.equal(s.arrived,s.folk.length);assert.equal(s.phase,'wait');
  }
});

test('pinching a cap above the installed log leaves the log seated, including an airborne catch',()=>{
  const s=create();build(s);run(s,296);
  const a=s.folk[0],log=s.track.edges[0],start=top(a),middle=log.center.clone().add(V(0,a.cap+.05,0));
  assert.equal(a.edge,log);
  run(s,6,[pinch(s,start)]);assert.equal(a.mode,'pinch');
  movePinch(s,start,middle);
  run(s,1,[pinch(s,middle,false)]);
  for(let i=0;i<58&&a.mode==='transfer';i++)run(s,1);
  assert(a.edge===log && a.mode==='walk' && log.piece);
  const pick=top(a),air=middle.clone().add(V(-.32,.12,0));
  run(s,6,[pinch(s,pick)]);movePinch(s,pick,air);run(s,1,[pinch(s,air,false)]);
  assert.equal(a.mode,'fall');
  const palm=air.clone().add(V(0,-.26,0));
  run(s,26,[hand(palm,false,'right')]);
  assert(a.mode==='palm' && a.hand===s.palms[1] && a.caught && !a.deployed);
  assert(log.piece);
});

test('two hands cannot claim the same cap, short tracking loss holds and longer loss sets down on the ledge',()=>{
  const s=create();run(s,231);
  const a=s.folk[0],p=top(a),input=pinch(s,p);
  run(s,6,[input,pinch(s,p,true,'right')]);
  assert.equal(s.palms.filter(h=>h.passenger===a).length,1);
  assert(s.palms.every(h=>!h.held));
  const saved=a.p.clone();
  run(s,5);assert(a.p.equals(saved) && a.mode==='pinch');
  run(s,2,[input]);assert.equal(a.mode,'pinch');
  run(s,8);assert.equal(a.mode,'transfer');assert(!s.palms[0].passenger);
  run(s,10);assert(a.mode==='walk' && a.edge===s.track.entry && !a.failures);
  run(s,170);assert(!s.folk.some(b=>b.mode==='pinch'));
});

test('a palm across the path stops the line with fingers above it, then clears',()=>{
  const s=create(no('The Toadstool Turn'));build(s);
  const p=s.track.wheels.list[0].c.clone().add(V(0,.052,0));
  const h=hand(p,false,'left',V(0,0,-1));
  h.shape.wrist=p.clone().add(V(0,-.08,0));
  for(let i=0;i<310;i++)advance(s,1/45,[h],[{id:'left',x:p.x,y:p.y+.16,d:p.z}]);
  const [a,b]=s.folk;
  assert(a.jam && b.jam && a.p.z<p.z && b.p.z<a.p.z && a.wait>1);
  run(s,60);assert(a.p.z>p.z && !a.jam);
});

test('the return ring leaves space for a pinch on either flank of the wall',()=>{
  for(const w of [.75,1.1,1.6]){
    for(const side of [-1,1]){
      const block=side===1?[{min:V(-1,-1,0),max:V(-.18,.5,2)}]:blockRight(1);
      const l=survey(w,.66,V(0,.43,.9),{},block);
      assert.equal(l.sign,side);
      assert(w/2+.045-(l.x+.08)>.22);
    }
  }
});

for(const [name,first,bank,boarding,arrivalHall,doorMesh] of [
  ['Lily Ocean',0,'Ocean','Turban shell','Lotus home','Lotus door'],
  ['Honeycomb Heights',1,'Hive','Honey falls','Comb city','Hive door'],
  ['Bluebell Hollow',2,'Hollow','Fallen bell','Bulb home','Hollow door'],
  ['Dandelion Meadow',3,'Meadow','Hollow stalk','Golden bud','Meadow door'],
  ['Lantern Grove',4,'Grove','Red toadstool','Lantern village','Grove door'],
  ['Frostlight Lake',5,'Frost','Frozen wave','Ice home','Frost door'],
]){
test(`${name} keeps the home shelf on its socket and a clear arch to the final footstep`,async()=>{
  const {woodland}=await import('./woodland.js');
  const layouts=[[-1,1.22,2.8],[1,1.22,2.8]];
  for(const [side,width,z1] of layouts){
    const l=survey(width,.75,V(.15*side,.22,.92),{scanned:true,z1,floorY:-1.25},blockRight(side));
    const root=new Group(),banks=woodland(root,l,{});
    for(const level of [first,first+6]){
      const s=simulation(l,()=>{},level);
      s.world.time=s.clock=5;s.reveal=1;
      banks.update(s,1,transition(s));root.updateMatrixWorld(true);
      assert.equal(root.children.length,1);
      assert.equal(!!root.getObjectByName(boarding),s.deep);
      for(const stage of root.children){
        const lip=stage.getObjectByName(bank+' lip'),back=stage.getObjectByName(bank+' shelf');
        const ground=stage.getObjectByName(bank+' foothold');
        const p=s.track.exit.start;
        for(const [mesh,lower,upper] of [[lip,0,l.sill],[back,-.82,0],[ground,0,l.sill-.005]]){
          mesh.geometry.computeBoundingBox();
          const box=mesh.geometry.boundingBox;
          assert(box.min.z>=lower-1e-6&&box.max.z<=upper+1e-6);
        }
        const distance=s.deep?.63:.18;
        for(let j=0;j<=20;j++){
          const z=(l.sill-.005)-(l.sill-.005+distance)*j/20;
          const ray=new Raycaster(V(p.x,p.y+.125,l.depth-z),V(0,-1,0));
          const hit=ray.intersectObjects([lip,back])[0];
          assert(hit&&Math.abs(hit.distance-.125)<1e-6);
        }
        const grove=stage.getObjectByName(s.deep?boarding:arrivalHall);
        const lift=grove.material.uniforms.lift?.value??0;
        assert(Math.abs(grove.getWorldPosition(V()).y+lift-p.y)<1e-6);
        // Probe the fixed arch across the width and height of a traveller.
        const offsets=[-.038,0,.038];
        for(const offset of offsets)for(const h of [.006,.055,.103]){
          const ray=new Raycaster(V(l.x+offset,l.y+h,l.depth),V(0,0,1));
          const hit=ray.intersectObject(grove)[0];
          assert(!hit || hit.distance>distance);
          if(s.deep){
            const cover=ray.intersectObject(stage.getObjectByName('Passage'))[0];
            assert(cover&&cover.distance>.64&&cover.distance<.82);
          }else assert(hit && hit.distance<.32);
        }
      }
    }
    banks.dispose();
  }
});

test(`the ${name} door clears an arriving traveller and closes after they enter`,async()=>{
  const {woodland}=await import('./woodland.js');
  const s=create(first),l=s.layout,root=new Group(),banks=woodland(root,l,{});
  s.folk.length=1;run(s,200);
  const a=s.folk[0],front=s.track.exit.start,from=top(a),to=front.clone().add(V(0,a.cap+.026,0));
  const sampleDoor=()=>{
    banks.update(s,.4,transition(s));
    root.updateMatrixWorld(true);
    // The lotus has two petals, every other home a single leaf.
    const leaves=['',' left',' right'].map(side=>root.getObjectByName(doorMesh+side)).filter(Boolean);
    return leaves.map(leaf=>new Box3().setFromObject(leaf));
  };
  const closed=()=>sampleDoor().some(box=>box.expandByScalar(1e-4).containsPoint(V(l.x,front.y+.065,l.depth+.071)));
  assert(closed());
  run(s,6,[pinch(s,from)]);movePinch(s,from,to);
  run(s,1,[pinch(s,to,false)]);
  let samples=0;
  for(let i=0;i<150&&s.phase!=='wait';i++)run(s,1);
  assert.equal(s.phase,'wait');assert(closed());assert(a.p.z<l.depth);
  run(s,1,[hand(s.origin)]);
  for(let i=0;i<600&&!a.inside;i++){
    run(s,1);
    if(a.p.z<l.depth-.035||a.p.z>l.depth+.2)continue;
    for(const door of sampleDoor())assert(door.max.x<a.p.x-.037||door.min.x>a.p.x+.037);
    samples++;
  }
  assert(samples>10 && s.arrived===1);
  run(s,143);
  assert(closed());
  banks.dispose();
});
}

test('a bank is left out only when its whole window is behind the player',async()=>{
  const {woodland}=await import('./woodland.js');
  const s=create(0),root=new Group(),banks=woodland(root,s.layout,{});
  s.world.time=6;s.reveal=1;
  const shown=(eye,gaze)=>{
    s.eye.copy(eye);s.gaze=gaze?.normalize();banks.update(s,1,transition(s));
    return root.children.map(stage=>stage.children[0].visible);
  };
  const middle=V(0,.2,1),d=s.layout.depth;
  assert.deepEqual(shown(middle),[true]);
  assert.deepEqual(shown(middle,V(0,0,-1)),[false]);
  assert.deepEqual(shown(middle,V(0,-.4,1)),[true]);
  // Looking along the crossing, or down at the pieces, both edges count.
  assert.deepEqual(shown(middle,V(-1,0,0)),[true]);
  assert.deepEqual(shown(V(0,.2,d/2),V(0,-1,0)),[true]);
  // No spot and turn of the head hides a point of glass inside the view.
  for(let i=0;i<400;i++){
    const eye=V(1.3*Math.sin(i*2.4),.5*Math.sin(i*1.3),d*((i*.618)%1)*.96+.03);
    const gaze=V(Math.sin(i*.7),.7*Math.sin(i*1.9),Math.cos(i*.7)).normalize();
    const seen=shown(eye,gaze.clone());
    for(let j=0;j<60&&!seen[0];j++){
      const p=V(.95*Math.sin(j*2.4),s.layout.floor+2.3*((j*.618)%1),d).sub(eye).normalize();
      assert(p.dot(gaze)<Math.cos(Math.PI/3));
    }
  }
  banks.dispose();
});

test('a recentre of the room never hides the world in front of the player',async()=>{
  const {viewer}=await import('./layout.js'),{woodland}=await import('./woodland.js');
  const s=create(14),scene=new Group(),root=new Group(),head=new Group();
  s.world.map=2;s.world.time=6;s.reveal=1;scene.add(root,head);root.position.set(.3,1.4,-.8);root.rotation.y=.4;
  const banks=woodland(root,s.layout,{}),d=s.layout.depth;
  // three.js looks down -Z, a plain Group's lookAt turns +Z: look the other way.
  const look=(from,to)=>{
    scene.updateMatrixWorld(true);
    head.position.copy(root.localToWorld(from.clone()));head.lookAt(root.localToWorld(from.clone().multiplyScalar(2).sub(to)));
    viewer(head,root,s.eye,s.gaze??=V());banks.update(s,1,transition(s));
    assert(s.eye.distanceTo(from)<1e-6&&s.gaze.angleTo(to.clone().sub(from))<1e-5);
    return root.children.map(stage=>stage.children[0].visible);
  };
  for(const turn of [0,.9,2.3,Math.PI,-1.7]){
    // The wall keeps its spot in the room, so its coordinates change.
    root.rotation.y=.4+turn;root.position.set(Math.sin(turn),1.4,turn);
    assert.deepEqual(look(V(0,.2,d*.45),V(0,.1,d)),[true]);
    assert.deepEqual(look(V(0,.2,d*.55),V(0,.1,0)),[false]);
  }
  banks.dispose();
});

test('the second meadow sends seeds across the room that avoid hands and eyes',async()=>{
  const {woodland}=await import('./woodland.js');
  for(const side of [-1,1]){
    const l=turned(survey(1.22,.75,V(.13*side,.2,.93),{floorY:-1.25,z1:side<0?.59:3,scanned:true}));
    const root=new Group(),banks=woodland(root,l,{}),s=simulation(l,()=>{},3);
    const fly=()=>{
      banks.update(s,1);
      root.updateMatrixWorld(true);
    };
    s.world.time=6;fly();
    assert(!root.getObjectByName('Room seeds'));
    start(s,9);s.reveal=1;fly();
    const room=root.getObjectByName('Room seeds');
    const poses=room.material.uniforms.poses.value;
    const p=V(),h=s.palms[0],flying=new Set();
    for(let frame=0;frame<=140;frame++){
      s.world.time=8+frame*.05;fly();
      if(!room.visible)continue;
      for(let i=0;i<3;i++){
        p.setFromMatrixPosition(poses[i]).applyMatrix4(room.matrixWorld);
        if(p.z>l.depth||poses[i].getMaxScaleOnAxis()<.01)continue;
        assert(p.z>0 && p.y>l.y+.7);
        if(flying.has(i))continue;
        flying.add(i);
        for(const target of [s.eye,h.p]){
          h.seen=target===h.p;
          target.copy(p);fly();
          assert.equal(poses[i].getMaxScaleOnAxis(),0);
          s.eye.copy(l.eye);h.seen=false;fly();
        }
      }
    }
    assert.equal(flying.size,3);
    s.world.time=12.3;fly();
    s.world.time=17.99;fly();assert(!room.visible);
    const replay=simulation(l,()=>{},7);
    replay.world.time=18;replay.phase='crossing';
    banks.update(replay,.4,transition(replay));
    assert(!root.getObjectByName('Room seeds'));
    banks.dispose();
  }
});

test('a pinch must start at the wood and stay attached until the player lets go',()=>{
  const s=create(),p=s.track.pieces[0],end=p.base.clone().add(V(0,0,.43));
  run(s,230);
  for(const offset of [V(0,.06,0),V(.115,0,0),V(0,.48,0)]){
    const far=end.clone().add(offset);
    run(s,3,[pinch(s,far)]);assert.equal(p.held,0);
    run(s,4,[pinch(s,end)]);assert.equal(p.held,0);
    run(s,2,[pinch(s,end,false)]);
  }
  const input=pinch(s,end);
  run(s,4,[input]);assert.equal(p.held,1);
  input.shape.palm.x+=.08;run(s,10,[input]);
  assert(p.pos.distanceTo(p.base)<.001);
  const goal=p.design.center.clone().add(V(0,0,.43));
  movePinch(s,end,goal);run(s,15,[pinch(s,goal)]);
  assert(p.held&&!p.slot && p.pos.distanceTo(p.design.center)<.003);
  run(s,1,[pinch(s,goal,false)]);assert.equal(p.slot,p.design);
  run(s,20);
  run(s,4,[pinch(s,goal.clone().add(V(0,.055,0)))]);
  assert.equal(p.slot,p.design);
});

test('high releases use the whole width of either ledge in every world',()=>{
  for(const level of landscape().villages.keys())for(const sign of [-1,1])for(const home of [false,true]){
    const s=simulation(survey(1.22,.75,V(-sign*.13,.2,.97),{scanned:true,z1:3,floorY:-1.25},blockRight(-sign)),()=>{},level);
    const a=s.folk[0],e=home?s.track.exit:s.track.entry;
    s.folk.length=1;docked(s);run(s,70);
    const l=s.layout,d=l.sill-.08;
    const x=home?l.x-.267*l.sign:center(l,d)-(widthAt(l.dock,d)-.013)*l.sign;
    const from=top(a),to=V(x,l.y+a.cap+.54,home?l.depth-.08:.08);
    run(s,5,[pinch(s,from)]);movePinch(s,from,to);
    assert(a.drop===e && Math.abs(a.mark.x-to.x)<.001);
    run(s,1,[pinch(s,to,false)]);
    for(let i=0;i<60&&a.mode==='transfer';i++){
      assert(a.p.y>=(home?l.y:height(l,d))-1e-6);run(s,1);
    }
    assert(a.mode==='walk' && a.edge===e && a.failures===0);
    assert(Math.abs(a.p.x-to.x)<.008);
    run(s,200);
    assert(home?s.arrived===1:Math.abs(a.p.x-center(l,l.sill-a.p.z))<.01);
  }
});

test('drops from above find a finished crossing, skip gaps and recheck removed boards',()=>{
  for(const [level,index,u] of [[0,0,.61],[no('Short and Long'),0,.47],[no('The Great Migration'),0,.54]]){
    const s=create(level),a=s.folk[0],e=s.track.edges[index];
    s.folk.length=1;run(s,238);build(s);
    const from=top(a);run(s,5,[pinch(s,from)]);
    const goal=sample(e,u,V()).add(V(.01,.48+a.cap,0));
    movePinch(s,from,goal);assert(a.drop===e,s.def.name);
    run(s,1,[pinch(s,goal,false)]);
    run(s,22);assert(a.mode==='walk' && a.edge===e && !a.failures,s.def.name);
    assert(a.p.distanceTo(sample(e,a.u,V()))<.002);
  }
  for(const removed of [false,true]){
    const s=create(),a=s.folk[0],p=s.track.pieces[0];
    run(s,233);const from=top(a);run(s,5,[pinch(s,from)]);
    if(removed)build(s);
    const goal=p.design.center.clone().add(V(0,a.cap+.45,0));
    movePinch(s,from,goal);run(s,1,[pinch(s,goal,false)]);
    if(removed){assert.equal(a.mode,'transfer');disconnect(p);run(s,1)}
    assert.equal(a.mode,'fall');
  }
});

test('dropping onto the full departure ledge leaves space for the line to pass',()=>{
  const s=create(),a=s.folk[0];run(s,250);
  const from=top(a),above=from.clone().add(V(0,.42,0));
  run(s,6,[pinch(s,from)]);movePinch(s,from,above);
  run(s,1,[pinch(s,above,false)]);run(s,60);
  assert(a.mode==='walk' && a.edge===s.track.entry && !a.failures);
  assert(a.p.distanceTo(s.folk[1].p)>.07);
  build(s);
  for(let j=0;j<1400 && s.phase!=='celebrate';j++)advance(s,.05);
  assert.equal(s.arrived,s.folk.length);
});

test('any order of pieces snaps into a taut bridge while each is still in the hand',()=>{
  for(const order of [[0,1,2],[2,0,1],[1,2,0]]){
    const events=[],s=create(1,(name,p,step)=>events.push([name,step]));
    buildLinks(s,order);
    const c=s.track.chain;
    assert.ok(c.closed,order.join());
    assert.deepEqual(events.filter(e=>e[0]==='click').map(e=>e[1]),[0,1,2,3,3]);
    const parts=component(c.pieces[0]);
    assert.equal(parts.length,3);
    let sag=0;
    for(const p of parts)for(const v of p.x){
      assert.ok(Number.isFinite(v.x+v.y+v.z));
      sag=Math.max(sag,s.layout.y-v.y);
      assert.ok(Math.abs(v.x-s.layout.x)<.05);
    }
    assert.ok(sag>.02&&sag<.16,`sag ${sag}`);
    for(const e of s.track.edges.slice(1))
      assert.ok(sample(e,0,V()).distanceTo(sample(s.track.edges[e.id-1],1,V()))<.004);
    for(let i=0;i<3000&&s.phase!=='celebrate';i++)run(s,1);
    assert.equal(s.arrived,s.folk.length);
  }
});
test('loose pieces join in mid-air, drift home, and nobody walks on half a bridge',()=>{
  const s=create(no('The Rope Walk')),c=s.track.chain,[p,q]=c.pieces;run(s,60);
  const from=p.x[12].clone();run(s,2,[hand(from,true)]);
  for(let i=1;i<=20;i++)run(s,1,[hand(from.clone().add(V(0,.01*i,0)),true)]);
  assert.ok(!p.home);
  run(s,200);
  assert.ok(p.home&&!p.link.some(Boolean));
  // Bring one free piece to another free piece held in the other hand.
  const l=p.x[6].clone(),r=q.x[6].clone(),half=p.length/2;
  run(s,2,[hand(l,true),hand(r,true,'right')]);
  assert.ok(p.held&&q.held);
  const at=V(s.layout.stageX,s.layout.y,s.layout.depth/2);
  for(let i=1;i<=50;i++)run(s,1,[hand(l.clone().lerp(at.clone().add(V(0,0,-half)),i/50),true),
    hand(r.clone().lerp(at.clone().add(V(0,0,half)),i/50),true,'right')]);
  run(s,30,[hand(at.clone().add(V(0,0,-half)),true),hand(at.clone().add(V(0,0,half)),true,'right')]);
  assert.equal(component(p).length,2);
  run(s,200);
  assert.ok(s.folk.every(a=>a.p.z<=s.layout.sill+.001));
  assert.ok(component(p).every(v=>v.x.every(x=>x.y>s.layout.floor)));
  // Lost tracking never builds.
  const e=component(p)[0],x=e.x[e.flip?12:0].clone();
  run(s,2,[hand(x,true)]);
  const goal=c.near.p.clone().add(V(0,.12,.02));
  for(let i=1;i<=40;i++)run(s,1,[hand(x.clone().lerp(goal,i/40),true)]);
  run(s,20);
  assert.ok(!c.near.link);
});

test('either end of any piece can be carried to either bank or an open joint',()=>{
  for(const end of [0,1])for(const i of [0,1,2])for(const side of ['near','far']){
    const s=create(no('The Rope Walk')),c=s.track.chain;run(s,60);
    const p=c.pieces[i];
    carryEnd(s,p,end,c[side].p.clone());run(s,2);
    assert.ok(c[side].link,`${side} ${i} ${end}`);
    // The next piece meets the open end, whichever end is in the hand.
    const q=c.pieces[(i+1)%3],open=p.x[p.link[0]?12:0].clone();
    carryEnd(s,q,end,open);run(s,2);
    assert.equal(component(p).length,2,`second ${side} ${i} ${end}`);
  }
});

test('a tracking jump slides the piece back into the fingers so the end still clicks',()=>{
  const s=create(no('The Rope Walk')),c=s.track.chain;run(s,60);
  const p=c.pieces[0],from=p.x[0].clone();
  run(s,2,[hand(from,true)]);
  run(s,3,[hand(from.clone().add(V(0,.06,0)),true)]);
  const near=c.near.p.clone();
  assert.ok(from.distanceTo(near)>.32);
  run(s,40,[hand(near.clone().add(V(0,.03,0)),true)]);
  assert.ok(c.near.link);
});
test('pieces of different lengths: short of the gap never ties, exact is taut, one extra hangs slack',()=>{
  const sag=s=>Math.max(...component(s.track.chain.near.link.p).flatMap(p=>p.x.map(v=>s.layout.y-v.y)));
  const exact=create(no('Short and Long'));buildLinks(exact,[2,1,0]);
  assert.ok(exact.track.chain.closed);assert.ok(sag(exact)<.16);
  assert.equal(component(exact.track.chain.pieces[0]).length,3);
  const slack=create(no('Short and Long'));buildLinks(slack,[1,2,3]);
  assert.ok(slack.track.chain.closed);assert.ok(sag(slack)>slack.track.chain.pieces[1].length*.45);
  for(const s of [exact,slack]){
    for(let i=0;i<3000&&s.phase!=='celebrate';i++)run(s,1);
    assert.equal(s.arrived,s.folk.length);
  }
  // Two, two and one leave a gap. The end reaches out but has nothing to meet.
  const short=create(no('Short and Long')),c=short.track.chain;
  buildLinksPart(short,[2,3,0]);
  const end=component(c.near.link.p).at(-1);
  carryEnd(short,end,end.flip?0:1,c.far.p.clone());run(short,20);
  assert.ok(!c.closed);
});
test('a firm pull takes the last piece off again and it can be used elsewhere',()=>{
  const s=create(no('Short and Long')),c=s.track.chain;buildLinksPart(s,[2,3]);run(s,30);
  const p=c.pieces[3];assert.equal(component(p).length,2);
  const from=p.x[6].clone();
  run(s,2,[hand(from,true)]);
  for(let i=1;i<=30;i++)run(s,1,[hand(from.clone().add(V(0,.012*i,0)),true)]);
  assert.equal(component(p).length,1);assert.ok(p.held&&!p.link.some(Boolean));
  assert.ok(c.near.link);run(s,200);assert.ok(p.home);
});

test('the fern stays where it is left, and only a hand that brings it home locks it',()=>{
  const s=create(no('The Curled Fern')),f=s.track.fern;run(s,60);
  assert.ok(f.x.every(v=>Number.isFinite(v.x+v.y+v.z)));
  // An open hand brushing outwards over the curl, several times.
  const flat=z=>({...hand(V(f.start.x,f.centre.y+f.radius+.01,z)),shape:{palm:V(f.start.x,f.centre.y+f.radius+.01,z),normal:V(0,-1,0),curl:0,wrist:V(f.start.x,f.centre.y+f.radius,z-.07)}});
  for(let i=0;i<20;i++)run(s,1,[flat(f.centre.z-.1+.012*i)]);
  assert.ok(f.open>.08,`stroke ${f.open}`);
  run(s,20);const open=f.open;run(s,700);assert.ok(Math.abs(f.open-open)<.01&&!f.pinned);
  // Almost there and let go: still nothing locks by itself.
  const at=f.lip.clone(),to=f.end.z-.13;run(s,2,[hand(at)]);
  for(let i=0;i<=40;i++)run(s,1,[hand(at.clone().setZ(at.z+(to-at.z)*i/40),true)]);
  run(s,300);assert.ok(f.open>.8&&!f.pinned,`left at ${f.open}`);
  assert.ok(s.folk.every(a=>a.p.z<=s.layout.sill+.001));
  buildFern(s);run(s,40);assert.ok(f.acorn.pos.distanceTo(f.hold)<.004);
  for(let i=0;i<3000&&s.phase!=='celebrate';i++)run(s,1);
  assert.equal(s.arrived,s.folk.length);
});

test('the long rope pays out off its reel, reels in when let go, and carries the party once hooked',()=>{
  const s=create(no('The Long Rope')),l=s.track.rope;run(s,60);
  const span=()=>l.x.slice(1).reduce((n,p,i)=>n+p.distanceTo(l.x[i]),0),turns=l.spin;
  const from=l.ring.clone(),mid=V(l.start.x,l.start.y+.05,l.start.z+l.span*.6);
  run(s,2,[hand(from,true)]);for(let i=1;i<=40;i++)run(s,1,[hand(from.clone().lerp(mid,i/40),true)]);run(s,10,[hand(mid,true)]);
  assert.ok(l.held&&l.ring.distanceTo(mid)<.03&&l.spin<turns-2);
  assert.ok(Math.abs(span()-l.length)<l.length*.06,`${span()} of ${l.length}`);
  run(s,250);assert.ok(!l.hooked&&l.ring.distanceTo(l.rest)<.02&&Math.abs(l.spin-turns)<.5);
  buildRope(s);
  assert.ok(l.x.every(v=>Number.isFinite(v.x+v.y+v.z)));
  let low=0;
  for(let i=0;i<3000&&s.phase!=='celebrate';i++){run(s,1);low=Math.max(low,...l.y.map(v=>-v))}
  assert.equal(s.arrived,s.folk.length);assert.ok(low>.004&&low<.05,`dips ${low}`);
});

test('a toadstool stays as high as it is pulled, and only a twist at the top locks it',()=>{
  const s=create(no('The Toadstool Steps')),t=s.track.stones,[f,g]=t.list;run(s,60);
  pullUp(s,f,f.low*.5);run(s,200);assert.ok(f.up>.4&&f.up<.6&&!f.ready,`left at ${f.up}`);
  pullUp(s,f);run(s,200);assert.ok(f.ready&&!f.fixed&&f.up===1);
  twist(s,f,pullUp(s,f,0),-askew(f)*.6);run(s,100);assert.ok(!f.fixed);
  // The wrist alone will do as well.
  const at=pullUp(s,g),by=-askew(g),yaw=q=>({...hand(at,true),shape:{palm:at,normal:V(0,1,0),curl:0,wrist:V(at.x-.07*Math.sin(q),at.y,at.z-.07*Math.cos(q))}});
  for(let i=1;i<=40&&!g.fixed;i++)run(s,1,[yaw(by*i/40)]);assert.ok(g.fixed);
  assert.ok(s.folk.every(a=>a.p.z<=s.layout.sill+.001));
});
test('the fan opens both ways from either tassel, stays put, and hooks on when it is brought home',()=>{
  for(const side of [1,-1]){
    const s=create(no('The Peacock Fan')),f=s.track.fan;openFan(s,side,.6);const was=f.open;
    assert.ok(was>.4&&was<.8&&!f.fixed,`${was}`);run(s,300);assert.ok(Math.abs(f.open-was)<.02&&!f.fixed);
    openFan(s,side);assert.ok(f.fixed);
  }
  const s=create(no('The Peacock Fan')),f=s.track.fan,p=V();openFan(s);run(s,60);
  for(const [u,end] of [[0,f.start],[1,f.end]]){f.edge=s.track.edges[0];sample(f.edge,u,p);assert.ok(p.distanceTo(end)<.014)}
});
test('turning the shell either way winds the mat out, holding still does nothing, the last half turn locks',()=>{
  for(const dir of [1,-1]){
    const s=create(no('The Snail Winder')),w=s.track.winder;run(s,60);
    const long=()=>w.x.slice(1).reduce((n,p,i)=>n+p.distanceTo(w.x[i]),0);
    crank(s,1,dir);const was=w.out;assert.ok(was>.3&&was<.5,`${was}`);
    run(s,200,[hand(w.knob.clone(),true)]);assert.ok(Math.abs(w.out-was)<.03);
    assert.ok(Math.abs(long()-w.length)<w.length*.05,`${long()} of ${w.length}`);
    crank(s,1.5,dir);run(s,30);assert.ok(w.out===1&&!w.fixed&&w.slack>.3);
    assert.ok(w.tip.distanceTo(w.start)<.04);
    crank(s,1,dir);assert.ok(w.fixed);
  }
});
test('each leaf takes one across, the empty ones come back round and nobody is pushed off early',()=>{
  const s=create(no('The Leaf Lift')),z=s.track.zip;run(s,60);
  for(let i=0;i<400;i++)run(s,1);
  assert.equal(s.folk.filter(m=>m.mode==='ride').length,1);assert.ok(z.list.every(f=>!f.away));
  flyAll(s);let close=9;
  for(let i=0;i<2500&&s.phase!=='celebrate';i++){run(s,1);for(const f of z.list)for(const g of z.list)if(f!==g)close=Math.min(close,f.p.distanceTo(g.p))}
  assert.equal(s.arrived,s.folk.length);assert.ok(close>.07,`${close}`);
});

test('a whole span stays slack and empty until the cord is pulled right out',()=>{
  const s=create(no('The Rope Walk')),c=s.track.chain;buildLinksPart(s,[0,1,2]);
  if(!c.joined){const p=component(c.near.link.p).at(-1);carryEnd(s,p,p.flip?0:1,c.far.p.clone())}
  run(s,120);assert.ok(c.joined&&!c.closed);
  pullCord(s,.05);run(s,90);assert.ok(!c.closed&&c.cord.pull<.05,'half a pull is not enough');
  assert.ok(s.folk.every(a=>a.p.z<=s.layout.sill+.001));
  pullCord(s);assert.ok(c.closed);
});

test('each half of the drawbridge springs back unless its loop is on the peg',()=>{
  const s=create(no('The Drawbridge')),d=s.track.draw,[near,far]=d.leaves;run(s,60);
  pullLoop(s,near,near.hook.clone().add(V(0,-.02,-.2)));
  assert.ok(near.angle<.6&&!near.hooked,`${near.angle}`);
  run(s,150);assert.ok(near.angle>1.05,`${near.angle}`);
  assert.ok([...near.rope,...near.x].every(v=>Number.isFinite(v.x+v.y+v.z)));
  pullLoop(s,near);assert.ok(near.hooked);run(s,60);
  assert.ok(!d.closed&&!s.track.edges[0].linked);
  assert.ok(s.folk.every(a=>a.p.z<=s.layout.sill+.001));
  // Changing your mind: the loop lifts off again.
  pullLoop(s,near,near.hook.clone().add(V(0,.2,-.1)));run(s,120);
  assert.ok(!near.hooked&&near.angle>1);
  // Lost tracking lets go too.
  const at=far.ring.clone();run(s,2,[hand(at)]);run(s,3,[hand(at,true)]);assert.ok(far.held);
  run(s,20);assert.equal(far.held,0);
  buildDraw(s);
  assert.ok(near.x[12].distanceTo(far.x[12])<.004);
  for(let i=0;i<3000&&s.phase!=='celebrate';i++)run(s,1);
  assert.equal(s.arrived,s.folk.length);
});

test('the shell ferry takes three at a time, waits for the hand and comes back for the rest',()=>{
  const s=create(no('The Shell Ferry')),f=s.track.boat;run(s,200);
  assert.ok(s.folk.every(a=>a.mode!=='ride'&&a.p.z<=f.start.z+.001),'nobody leaves without a boat');
  assert.equal(f.seats,3);
  tow(s,f.low);run(s,160);
  const crew=s.folk.filter(a=>a.mode==='ride');
  assert.equal(crew.length,3);
  assert.equal(new Set(crew.map(a=>a.seat)).size,3);
  // Halfway over and let go: everybody stays aboard.
  tow(s,(f.low+f.high)/2,20);run(s,120);
  assert.equal(s.folk.filter(a=>a.mode==='ride').length,3);
  assert.ok(Math.abs(f.swing)<.05&&crew.every(a=>Math.abs(a.p.y-s.layout.y)<.06));
  tow(s,f.high);run(s,160);
  assert.equal(s.folk.filter(a=>a.mode==='ride').length,0);
  assert.equal(s.arrived+s.folk.filter(a=>a.mode!=='done'&&a.edge===s.track.exit).length,3);
  assert.equal(sailAll(s),2);
  for(let i=0;i<900&&s.phase!=='celebrate';i++)run(s,1);
  assert.equal(s.arrived,9);
});

test('each flower lines up only one way round, and nothing locks until its button is pressed',()=>{
  const s=create(no('The Flower Wheel')),w=s.track.wheels,[f,g]=w.list;run(s,60);
  // Half a turn past its place the button stays down and does nothing.
  turn(s,f,turnLeft(f)+Math.PI,30);run(s,90);
  if(!f.ready){press(s,f);assert.ok(!f.fixed)}
  turn(s,f,turnLeft(f));run(s,300);
  assert.ok(f.ready&&!f.fixed,'it waits for the player');
  // A hand passing sideways over it is not a push.
  for(let i=0;i<20;i++)run(s,1,[hand(V(f.c.x-.2+.02*i,heart(f)+.03,f.c.z))]);run(s,60);
  assert.ok(!f.fixed);
  if(!f.ready)turn(s,f,turnLeft(f));run(s,30);press(s,f);assert.ok(f.fixed&&!w.closed);
  // A pinch on the button does it too.
  turn(s,g,turnLeft(g));run(s,30);const top=V(g.c.x,heart(g)+.02,g.c.z);run(s,2,[hand(top)]);run(s,3,[hand(top,true)]);assert.ok(g.fixed);
  assert.ok(s.folk.every(a=>a.p.z<=s.layout.sill+.001));
  const s2=s;turnAll(s2);
  // Neighbouring golden petals meet, tip to tip.
  const p=V();for(const u of [1/3,2/3]){s2.track.edges[0].live(u,p);assert.ok(Math.abs(p.x-s2.layout.x)<.012)}
  for(let i=0;i<3000&&s2.phase!=='celebrate';i++)run(s2,1);
  assert.equal(s2.arrived,s2.folk.length);
});

test('two acorns never lift a full cup, three do, and clearing them brings it back down',()=>{
  const s=create(no('Acorn Scales')),w=s.track.scales;run(s,460);
  assert.equal(s.folk.filter(m=>m.mode==='ride').length,3);assert.equal(w.at,-1);
  const put=n=>dropNut(s,n,slot(w,w.nuts.filter(o=>o.slot>=0).length,V()));
  put(w.nuts[0]);put(w.nuts[1]);run(s,120);assert.equal(w.at,-1,'still too light');
  put(w.nuts[2]);let lift=0;while(w.at<1&&lift<400){run(s,1);lift++}
  assert.ok(lift<130,`lifts within three seconds, took ${lift/45}`);run(s,60);
  for(let i=0;i<500&&s.folk.some(m=>m.mode==='ride');i++)run(s,1);
  assert.equal(w.at,1);assert.ok(s.folk.filter(m=>m.edge!==s.track.entry).length===3);
  // Take every acorn out again and the empty cup sinks by itself.
  for(const n of w.nuts){
    const from=n.pos.clone(),out=from.clone().add(V(.02,.25,.25));run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);assert.ok(n.held);
    for(let i=1;i<=30;i++)run(s,1,[hand(from.clone().lerp(out,i/30),true)]);run(s,3,[hand(out)]);
  }
  run(s,330);assert.equal(w.at,-1);assert.equal(s.folk.filter(m=>m.mode==='ride').length,3);
  assert.ok(w.nuts.every(n=>n.home));
  liftAll(s);for(let i=0;i<900&&s.phase!=='celebrate';i++)run(s,1);
  assert.equal(s.arrived,6);
});



test('the boat hooks on at either bank, a tug sends three across and it comes back by itself',()=>{
  for(const level of ['The Walnut Cradle','The Vine Swing','Riding the Breeze'].map(no)){
    const s=create(level),[w]=s.track.vine.list;run(s,200);
    assert.ok(s.folk.every(m=>m.mode!=='ride'&&m.p.z<=w.start.z+.001)&&!w.moored);
    // The rings stop exactly at the hooks, at both banks.
    for(const [i,bank] of [-1,1].entries())for(const p of w.moorings[i])assert.ok(Math.abs(p.z-(bank<0?w.start.z:w.end.z))<.02&&p.y>s.layout.y+.02);
    pullPod(s,w,-w.limit);assert.equal(w.moored,-1);
    run(s,170);assert.equal(riding(s,w),3);assert.ok(Math.abs(w.angle+w.limit)<.002,'the hooks hold it');
    pullPod(s,w,-w.limit*.55);
    let frames=0;while(w.moored!==1&&frames<400){run(s,1);frames++}
    assert.ok(frames<200,`across in ${frames/45} s`);
    while((riding(s,w)||w.moored===1)&&frames<800){run(s,1);frames++}
    for(let i=0;i<400&&w.moored!==-1;i++)run(s,1);
    assert.equal(w.moored,-1,'back for the others');run(s,150);assert.equal(riding(s,w),3);
    assert.ok([...w.rope].every(p=>Number.isFinite(p.x+p.y+p.z)));
    // An open hand pushing the boat slips the hooks too.
    for(let i=0;i<14;i++){const p=w.p.clone().add(V(w.inward*.05,-.01,-.05+.018*i));run(s,1,[hand(p,false,'left',V(-w.inward,0,0))])}
    assert.equal(w.moored,0);for(let i=0;i<300&&w.moored!==1;i++)run(s,1);assert.equal(w.moored,1);
  }
  const all=create(no('The Vine Swing'));assert.ok(swingAll(all)<=4);
  for(let i=0;i<900&&all.phase!=='celebrate';i++)run(all,1);
  assert.equal(all.arrived,9);
});

test('turning one poppy drives its neighbours the other way, and set ones hold still',()=>{
  const s=create(no('The Blue Poppies')),[a,b,c]=s.track.wheels.list;run(s,60);
  const before=[a.angle,c.angle];
  turn(s,b,.9,30);
  assert.ok(a.angle<before[0]-.2&&c.angle<before[1]-.2);
  turn(s,a,turnLeft(a));run(s,30);press(s,a);assert.ok(a.fixed);
  turn(s,b,.9,30);run(s,20);assert.ok(a.fixed&&Math.abs(turnLeft(a))<.03);
});

test('a path of turning pieces meets at every joint and never steps up or down',()=>{
  for(const [level,def] of levels.entries())if(def.wheels){
    const s=create(level);run(s,60);
    for(const {edge,start,end,list} of s.track.wheels.parts){
      const p=V(),q=V();edge.live(0,p);
      assert.ok(p.distanceTo(start)<.02);edge.live(1,p);assert.ok(p.distanceTo(end)<.02);
      for(let i=1;i<=200;i++){edge.live((i-1)/200,q);edge.live(i/200,p);assert.ok(Math.abs(p.y-q.y)<.004&&p.z>q.z,`${def.name} ${i}`)}
      for(const f of list)assert.ok(f.reach>.06);
    }
  }
});

test('on a forty centimetre dock the last of twelve wait aboard until the queue advances',()=>{
  const l=survey(1.22,.75,V(-.1,.2,.97),{scanned:true,z1:1.69});
  const s=simulation(l,()=>{},no('The Great Migration'));
  run(s,550);
  assert.equal(l.roomLength,.4);
  assert(s.folk.some(a=>a.mode==='aboard')&&!s.ship.leaving);
  build(s);
  for(let i=0;i<4000&&s.phase!=='wait';i++)run(s,1);
  assert.equal(s.phase,'wait');assert.equal(s.arrived,12);
  assert.equal(s.ship.scale,0);
  run(s,1,[hand(s.origin)]);
  assert.equal(s.phase,'open');
  for(let i=0;i<20*45&&s.phase!=='next';i++)run(s,1);
  assert.equal(s.phase,'next');assert(s.folk.every(a=>a.inside));
});

test('a short crossing still works for everything that turns or swings',()=>{
  const layout=survey(1.22,.75,V(-.08,.16,.95),{floorY:-1.25,scanned:true,z1:3},[{min:V(-1,-1,1.05),max:V(1,1,2)}]);
  assert.ok(layout.compact);
  for(const [level,def] of levels.entries())if(def.wheels||def.vine||def.stones||def.fan||def.winder||def.zip){
    const s=simulation(layout,()=>{},level);build(s);
    for(let i=0;i<4000&&s.phase!=='celebrate';i++){run(s,1);mend(s)}
    assert.equal(s.arrived,s.folk.length,def.name);
  }
});

test('the boat sails three settlers away from the flower and never back',async()=>{
  const {outing,voyage,aboardSince,course,TRIP}=await import('./homeward.js');
  for(const home of [true,false]){
    const at=V(),last=V();
    voyage(-1,at,home);assert.equal(at.y,0);
    let shown=false;
    for(let t=.1;t<TRIP;t+=.1){
      const yaw=voyage(t,at,home);
      assert(Number.isFinite(yaw));
      if(at.y<.01){shown=false;continue}
      // The whole hull clears the home: petals to .85 m, or a shell to .40 m.
      const [x,z,reach]=home?[.43,-.62,.85]:[.215,-.72,.40];
      for(const k of [.35,0,-.35])assert(Math.hypot(at.x+k*Math.sin(yaw)-x,at.z+k*Math.cos(yaw)-z)>reach+.10);
      if(shown){
        // It moves the way it points, and once out it only gets further off.
        const step=Math.hypot(at.x-last.x,at.z-last.z);
        assert(step>0&&step<.06);
        assert(((at.x-last.x)*Math.sin(yaw)+(at.z-last.z)*Math.cos(yaw))/step>.9);
        if(at.x<0)assert(at.z<last.z+1e-6);
      }
      shown=true;last.copy(at);
    }
    assert(course(home).at(-1).z<-12);
  }
  const s=create(0),l=s.layout,ride=outing(0),p=V(),boat=V(),actor={};
  assert.equal(aboardSince(s.world),-1);
  s.world.villages[0].residents=[0,1,2].map(id=>({id,ready:3}));
  let seen=0,waves=0;
  for(let time=3.1;time<3+TRIP;time+=.1){
    s.world.time=time;voyage(aboardSince(s.world),boat);
    for(let i=0;i<3;i++){
      if(!ride(s,i,actor,p))continue;
      seen++;waves+=actor.wave;
      assert(boat.y>0&&actor.size<=boat.y&&Number.isFinite(actor.yaw));
      assert(Math.hypot(p.x-l.sign*boat.x,p.z-(l.depth-boat.z))<.13);
    }
  }
  assert(seen>900&&waves>50);
});

test('three settlers skate out between the crystals and away, clear of the ice home',async()=>{
  const {outing,skate,track,TRIP}=await import('./homeward.js');
  const s=create(5),l=s.layout,x=Math.abs(l.x),ride=outing(5),p=V(),at=V(),actor={};
  s.world.villages[5].residents=[0,1,2].map(id=>({id,ready:3}));
  // The crown of crystals round the home reaches .65 m, and the glass is a wall.
  for(const q of track())assert(Math.hypot(q.x-x,q.z+.462)>.75&&q.z<-.9);
  assert(track().at(-1).z<-12);
  let seen=0,waves=0;
  for(let time=3.1;time<3+TRIP;time+=.1){
    s.world.time=time;
    for(let i=0;i<3;i++){
      if(!ride(s,i,actor,p))continue;
      seen++;waves+=actor.wave;
      skate(time-3-i*1.9,at);
      assert(Number.isFinite(actor.yaw)&&Math.abs(p.y-l.y+.056)<1e-6);
      assert(Math.hypot(l.sign*p.x-at.x,l.depth-p.z-at.z)<1e-6);
    }
  }
  assert(seen>900&&waves>50);
});

test('the snail carries three settlers round the hollow, clear of the bulb',async()=>{
  const {outing,amble}=await import('./homeward.js');
  const s=create(2),l=s.layout,x=Math.abs(l.x),ride=outing(2),p=V(),snail=V(),actor={};
  s.world.villages[2].residents=[0,1,2].map(id=>({id,ready:3}));
  let seen=0,waves=0;
  for(let time=4;time<180;time+=.1){
    s.world.time=time;
    const yaw=amble(time,snail);
    // Nose, middle and tail all pass the bulb, which is .40 m wide at the turf.
    for(const lane of [x,.32,.08])for(const k of [.2,0,-.2])assert(Math.hypot(snail.x+k*Math.sin(yaw)-lane,snail.z+k*Math.cos(yaw)+.462)>.43);
    for(let i=0;i<3;i++){
      if(!ride(s,i,actor,p))continue;
      seen++;waves+=actor.wave;
      assert(Number.isFinite(actor.yaw)&&p.z>l.depth+.35);
    }
  }
  assert(seen>2000&&waves>50);
});

test('three settlers sink out of the sky on seeds and drift clear of the glass and the bud',async()=>{
  const {outing}=await import('./homeward.js');
  const s=create(3),l=s.layout,x=Math.abs(l.x),ride=outing(3),p=V(),actor={};
  s.world.villages[3].residents=[0,1,2].map(id=>({id,ready:3}));
  let low=0,waves=0;
  for(let time=4;time<140;time+=.1){
    s.world.time=time;
    for(let i=0;i<3;i++){
      if(!ride(s,i,actor,p))continue;
      waves+=actor.wave;
      assert(Number.isFinite(actor.yaw)&&p.z>l.depth+.5);
      const up=p.y-l.y;
      if(up>.9)continue;
      low++;
      // The bud is .38 m wide and half a metre behind the glass.
      assert(Math.hypot(l.sign*p.x-x,p.z-l.depth-.462)>.46);
    }
    // Every lap starts high above the window, where nobody sees them board.
    if(time%44<.1&&time>40)assert(p.y-l.y>1.9);
  }
  assert(low>1000&&waves>50);
});

test('three settlers stroll over the rope walk of the grove, wave and come back',async()=>{
  const {outing,path}=await import('./homeward.js');
  const s=create(4),l=s.layout,ride=outing(4),p=V(),last=V(),actor={spec:{stride:.05}};
  s.world.villages[4].residents=[0,1,2].map(id=>({id,ready:3}));
  let seen=0,waves=0,before=false;
  for(let time=3;time<80;time+=.05){
    s.world.time=time;
    for(let i=0;i<3;i++){
      const here=ride(s,i,actor,p);
      if(here){
        seen++;waves+=actor.wave;
        // Their feet stay on the boards, well behind the glass.
        const q=V(l.sign*p.x,p.y-l.y,l.depth-p.z);
        assert(Math.min(...path().map(b=>b.distanceTo(q)))<.02&&p.z>l.depth+.6);
        assert(Number.isFinite(actor.yaw)&&Number.isFinite(actor.pace));
      }
      if(i)continue;
      if(here&&before)assert(p.distanceTo(last)<.02);
      before=here;last.copy(p);
    }
  }
  assert(seen>1000&&waves>50);
});

// Carry one traveller by the cap or tipped off an open palm, and let go at `to`.
const drop=(s,a,to,how='pinch')=>{
  const lift=V(0,a.cap,0);
  if(how==='pinch'){
    const from=top(a),end=to.clone().add(lift);
    run(s,4,[pinch(s,from)]);assert.equal(a.mode,'pinch');movePinch(s,from,end);run(s,2,[pinch(s,end)]);run(s,1,[pinch(s,end,false)]);
  }else{
    const palm=a.p.clone();run(s,2,[hand(palm)]);assert(board(s,a,s.palms[0]));run(s,8,[hand(palm)]);
    for(let i=1;i<=30;i++)run(s,1,[hand(palm.clone().lerp(to,i/30))]);
    run(s,4,[hand(to,false,'left',V(1,.05,0).normalize())]);
  }
};
test('whoever is let go above a platform lands on it, out to its rims, by pinch or palm',()=>{
  for(const how of ['pinch','palm'])for(const home of [false,true])for(const sign of [1,-1])
    for(const [side,z,high] of [[-.145,.03,.1],[.107,.05,.3],[-.116,.09,.2],[-.121,.16,.04],[0,.21,.3]]){
      const s=simulation(survey(1.22,.75,V(-sign*.13,.2,.97),{scanned:true,z1:3,floorY:-1.25},blockRight(-sign)),()=>{},1);
      const l=s.layout,a=s.folk[0];s.folk.length=1;docked(s);run(s,65);
      drop(s,a,V(l.x+l.sign*side,l.y+high,home?l.depth-z:z),how);
      for(let i=0;i<45&&a.mode!=='walk'&&a.mode!=='done';i++)run(s,1);
      assert(a.mode==='walk'&&a.edge===(home?s.track.exit:s.track.entry)&&!a.failures,`${how} ${home} ${side}`);
    }
});
test('a whole party set down side by side on the far platform files in, whatever the crossing',()=>{
  for(const level of ['The Fallen Log','The Shell Ferry','The Toadstool Turn'].map(no)){
    const s=create(level),l=s.layout;run(s,240);
    for(let i=0;i<90&&s.phase!=='celebrate';i++){
      const a=s.folk.find(b=>b.mode==='walk'&&(b.edge===s.track.entry||b.edge===s.track.lead)&&b.p.z>-.01);
      if(a)drop(s,a,V(l.x+l.sign*(-.116+.2*Math.sin(i*2)),l.y+.1,l.depth-.08));
      run(s,15);
    }
    assert.equal(s.arrived,s.folk.length,s.def.name);
  }
});
test('on a surface without a way on they stand, can be fetched again, and float back in the end',()=>{
  for(const fetched of [true,false]){
    const s=create(0),a=s.folk[0],log=s.track.pieces[0];s.folk.length=1;run(s,240);
    drop(s,a,log.pos.clone().add(V(0,.2,.2)));run(s,30);
    assert.equal(a.mode,'perch');assert(Math.abs(a.p.y-log.pos.y)<.03&&!a.failures);
    if(fetched){
      drop(s,a,s.track.exit.start.clone().add(V(0,.1,.05)));run(s,25);
      assert.equal(a.edge,s.track.exit);assert(a.mode!=='perch');
    }else{run(s,620);assert(a.mode==='walk'&&a.edge===s.track.entry)}
  }
});
test('a traveller dropped into the ferry takes a free place and is rowed over',()=>{
  const s=create(no('The Shell Ferry')),f=s.track.boat,a=s.folk[0];s.folk.length=1;run(s,240);
  drop(s,a,f.p.clone().add(V(0,.15,0)));run(s,30);
  assert(a.mode==='ride'&&a.sat);
  tow(s,f.high);run(s,60);assert(a.mode!=='ride'&&a.edge===s.track.exit);
});

test('turning pieces and hanging boats take a dropped traveller too',()=>{
  for(const level of ['The Flower Wheel','The Toadstool Turn','The Blue Poppies','The Rolling Logs'].map(no)){
    const s=create(level),a=s.folk[0],f=s.track.wheels.list[1];s.folk.length=1;run(s,240);
    drop(s,a,V(f.c.x+.05*!s.track.wheels.roll,s.layout.y+.2,f.c.z));run(s,30);
    assert.equal(a.mode,'perch',s.def.name);assert(Math.abs(a.p.y-s.layout.y)<.03);
    assert(!a.failures);
  }
  for(const level of ['The Walnut Cradle','The Vine Swing','The Two Bells','Riding the Breeze'].map(no)){
    const s=create(level),a=s.folk[0],w=s.track.vine.list[0];s.folk.length=1;run(s,240);
    drop(s,a,w.p.clone().add(V(0,.13,0)));
    for(let i=0;i<300&&a.mode!=='ride';i++)run(s,1);
    assert.equal(a.edge,w.edge,s.def.name);
    for(let i=0;i<500&&a.edge===w.edge;i++){if(w.moored<0&&a.sat&&w.rest>1)pullPod(s,w,-w.limit*.55);run(s,1)}
    assert(a.edge!==w.edge&&!a.failures,s.def.name);
  }
});

test('the next valley is grown in small parts before anyone needs it',async()=>{
  const {woodland}=await import('./woodland.js');
  const s=simulation(survey(1.22,.75,V(0,.2,.97))),root=new Group(),banks=woodland(root,s.layout,{});
  const names=()=>{const found=[];root.traverse(o=>{if(o.isMesh&&o.name)found.push(o.name)});return found};
  const draw=()=>banks.update(s,1,transition(s));
  draw();const ocean=names();
  draw();assert.deepEqual(names(),ocean);
  docked(s);draw();assert(names().length<ocean.length+4);
  for(let i=0;i<200;i++)draw();
  const grown=names();
  assert(grown.includes('Hive sky')&&!grown.includes('Hollow sky'));
  start(s,1);draw();assert.deepEqual(names(),grown);
  // Jumping ahead to a valley that is only half grown finishes it at once.
  docked(s);draw();draw();start(s,2);draw();
  const all=names();draw();assert.deepEqual(names(),all);
  assert(all.includes('Hollow door'));
  banks.dispose();
});

test('no crossing needs a shader that was not ready at the start, or leaves one behind',async()=>{
  const {woodland}=await import('./woodland.js');
  const {construction}=await import('./pieces.js');
  const {later,laterClocks}=await import('./later.js');
  const {swayUniforms}=await import('./wind.js');
  const bend=swayUniforms(),s=create(0),root=new Group(),banks=woodland(root,s.layout,{}),bridge=construction(root,bend);
  // three.js also builds a separate shader for a shape without normals.
  const program=(m,normals=true)=>m.type+m.vertexShader+m.fragmentShader+m.side+normals;
  const made=()=>{const found=new Map();root.traverse(o=>{if(o.material)found.set(o.material,program(o.material,!!o.geometry.attributes.normal))});return found};
  const draw=()=>{banks.update(s,1,transition(s));bridge(s)};
  draw();laterClocks(root,{});
  // The first scene and the bare clock meshes warm their own programs.
  const kept=made(),ready=new Set([...kept.values(),...later({},bend).map(m=>program(m))]),freed=new Set();
  let before=new Map();
  for(const index of levels.keys()){
    start(s,index);draw();
    const now=made();
    for(const [m,key] of now){
      assert(ready.has(key),`${levels[index].name} has a shader missing from later.js`);
      if(!before.has(m))m.addEventListener('dispose',()=>freed.add(m));
    }
    for(const m of before.keys())if(!now.has(m)&&!kept.has(m))assert(freed.has(m),`${levels[index].name} left a material behind`);
    before=now;
  }
  banks.dispose();
});

// Start next to the middle, approach each control with an open hand, and
// feed glass coordinates through the same half turn as tracked joints.
function player(s){
  const l=s.layout,shoulder=V(l.x-l.sign*.33,l.y+.16,l.depth/2);
  const where=shoulder.clone(),next=V();
  const input=(p,grip)=>[hand(V(-p.x,p.y,l.depth+l.glassZ-p.z),grip,'right',V(0,-1,0))];
  return h=>{
    const to=h.shape.palm;
    assert.ok(to.distanceTo(shoulder)<=.78&&to.z>=shoulder.z-.45,
      s.def.name+' out of reach '+to.clone().sub(shoulder).toArray());
    const steps=Math.ceil(where.distanceTo(to)/.035);
    for(let k=0;k<steps-1;k++){
      next.lerpVectors(where,to,k/steps);
      advance(s,1/45,input(next,h.active&&s.palms[1].grip));
    }
    where.copy(to);
    return input(to,h.active);
  };
}
for(const sign of [1,-1])for(const [level,def] of levels.entries()){
  test(`from the middle, side ${sign}, ${def.name}`,()=>{
    const l=turned(survey(1.22,.75,V(sign*.1,.2,1),{scanned:true,z1:3,floorY:-1.25},blockRight(sign)));
    assert.equal(l.sign,sign);
    const s=docked(simulation(l,undefined,level)),t=s.track;
    s.driver=player(s);
    if(!level){
      const log=t.pieces[0];
      run(s,3,[hand(log.base)]);run(s,3,[hand(log.base,true)]);
      for(let i=1;i<=30;i++)run(s,1,[hand(log.base.clone().lerp(log.design.center,i/30),true)]);
      run(s,2,[hand(log.design.center)]);
      assert(log.slot);
    }else build(s);
    if(t.chain)assert(t.chain.closed&&t.chain.cord.out===-1);
    for(let j=0;j<1800&&s.phase==='crossing';j++){advance(s,.05);mend(s)}
    assert.equal(s.arrived,def.count);
  });
}

test('seeded one-hand detours and a minute away before finishing every crossing',async()=>{
  const {random}=await import('./craft.js');
  for(const [level,def] of levels.entries()){
    const seed=4177+level,rand=random(seed),label=def.name+' seed '+seed;
    const s=create(level),l=s.layout;
    run(s,260);
    let lifts=0;
    for(let j=0;j<8;j++){
      const crowd=s.folk.filter(a=>a.mode==='walk'&&a.edge===s.track.entry);
      if(!crowd.length)break;
      const a=crowd[Math.floor(rand()*crowd.length)],from=top(a);
      const d=rand()*.38;
      const goal=j%3===0?V(l.x+(rand()-.5)*.38,l.y+.16,l.depth-.09):
        j%3===1?V(center(l,d)+(rand()-.5)*.32,height(l,d)+.10,l.sill-d):
        V(l.x+(rand()-.5)*.42,l.y+.16,l.sill+rand()*l.span);
      run(s,5,[pinch(s,from)]);
      if(s.palms[0].passenger)lifts++;
      movePinch(s,from,goal);
      if(j%2)run(s,1,[pinch(s,goal,false)]);
      run(s,32);
    }
    assert(lifts>0,label);
    // Try the lock before its parts are lined up, then abandon a grip
    // halfway across the puzzle. No hidden completion during the pause.
    const t=s.track;
    if(t.wheels)press(s,t.wheels.list.at(-1));
    if(t.chain)run(s,4,[hand(t.chain.cord.pos.clone(),true)]);
    run(s,10);
    const from=t.edges.at(-1).center.clone();
    run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);
    for(let i=1;i<=12;i++)run(s,1,[hand(from.clone().add(V(0,.005*i,-.012*i)),true)]);
    run(s,1,[hand(from.clone().add(V(0,.06,-.144)))]);
    run(s,45*60);
    assert.equal(s.phase,'crossing',label);
    // Approach the inner rim (52 mm) so the next wheel can't claim a
    // hand meant for this one after the first spin.
    if(t.wheels)s.driver=h=>[h];
    build(s);
    for(let j=0;j<1900&&s.phase==='crossing';j++){advance(s,.05);mend(s)}
    assert.equal(s.arrived,def.count,label);
    for(let j=0;j<600&&s.phase!=='next';j++)advance(s,.05);
    assert.equal(s.phase,'next',label);
  }
});

test('every selectable pair fits its sockets, with bounded lengths and no repeat on resume',()=>{
  const l=turned(survey(1.22,.75,V(.1,.2,1),{scanned:true,z1:3,floorY:-1.25}));
  const seen=new Set();
  let last;
  for(let i=0;i<600;i++){
    const d=crossing(i);
    assert.deepEqual(d,crossing(i));
    if(!d.row)continue;
    assert.notEqual(d.row.join(),last);
    assert.notEqual([...d.row].reverse().join(),last);
    last=d.row.join();
    if(i>=levels.length&&seen.size<pairs.length)assert.equal(!seen.has(last),(i-levels.length)%3===0,d.name);
    if(seen.has(last))continue;
    seen.add(last);
    const {nodes}=fit(l,d);
    let j=0;
    for(const [k,name] of d.row.entries()){
      const {min,max}=spans[name],from=nodes[j];j+=d.parts[k].links?.length??1;
      const length=nodes[j].z-from.z;
      assert(length>=min-1e-8&&length<=max+1e-8,d.name);
    }
  }
  for(const pair of pairs)assert(seen.has(pair.join()),pair.join());
});

for(const sign of [-1,1])for(const small of [true,false]){
  test(`one hand through the first 120, side ${sign}, small ${small}`,()=>{
    for(let i=0;i<120;i++){
      const l=turned(survey(1.22,.75,V(sign*.1,small?-.37:.35,1),{scanned:true,z1:small?1.33:3,floorY:-1.25},blockRight(sign)));
      const s=docked(simulation(l,undefined,i)),t=s.track;
      try{
        s.explore=true;s.driver=player(s);
        if(!i){
          const p=t.pieces[0];
          run(s,3,[hand(p.base)]);run(s,3,[hand(p.base,true)]);
          for(let j=1;j<=30;j++)run(s,1,[hand(p.base.clone().lerp(p.design.center,j/30),true)]);
          run(s,2,[hand(p.design.center)]);
        }else if(t.row.length>1)buildRow(s,sign<0);
        else build(s);
        for(let j=0;j<1800&&s.phase==='crossing';j++){advance(s,.05);mend(s)}
        assert.equal(s.arrived,s.folk.length);
      }catch(e){throw new Error(s.def.name+' seed '+i+' '+e.stack)}
    }
  });
}

test('seeded wandering hands, unfinished pulls, arbitrary drops and a minute away',()=>{
  for(let seed=0;seed<120;seed++){
    const dice=random(0x7131+seed*139),s=create(seed),l=s.layout;
    try{
      run(s,210);
      for(let j=0;j<3;j++){
        const people=s.folk.filter(a=>['walk','ride','perch','return','fall'].includes(a.mode)&&a.edge!==s.track.exit);
        if(!people.length)break;
        const a=people[Math.floor(dice()*people.length)],from=top(a);
        const goal=V(l.x+.48*(dice()-.5),l.y+.12+.29*dice(),dice()*l.depth);
        run(s,2,[pinch(s,from,false)]);run(s,4,[pinch(s,top(a))]);
        movePinch(s,from,goal);
        if(j!==1)run(s,1,[pinch(s,goal,false)]);
        run(s,12);
      }
      const last=s.track.row.at(-1),p=last?.spec.point(last.state)??s.track.pieces[0]?.base;
      if(p){
        const from=p.clone(),to=from.clone().add(V(.06*dice(),.08*dice(),.09*dice()));
        run(s,3,[hand(from)]);run(s,2,[hand(from,true)]);
        for(let j=1;j<=15;j++)run(s,1,[hand(from.clone().lerp(to,j/15),true)]);
      }
      for(let j=0;j<900;j++)advance(s,1/15);
      if(s.phase==='crossing')build(s);
      for(let j=0;j<1800&&s.phase==='crossing';j++){advance(s,.05);mend(s)}
      assert.equal(s.arrived,s.def.count);
    }catch(e){throw new Error(s.def.name+' seed '+seed+' '+e.stack)}
  }
});

test('the reserve is playable from a cold start, including the far control first',()=>{
  const seen=new Set();
  for(let i=0;i<300;i++){
    const d=crossing(i);
    if(!d.row||seen.has(d.row.join()))continue;
    seen.add(d.row.join());
    if(i<120)continue;
    const l=turned(survey(1.22,.75,V(.1,.2,1),{scanned:true,z1:3,floorY:-1.25}));
    const s=docked(simulation(l,undefined,i));
    s.driver=player(s);
    try{
      buildRow(s,true);
      for(let j=0;j<1800&&s.phase==='crossing';j++)advance(s,.05);
      assert.equal(s.arrived,d.count);
    }catch(e){throw new Error(d.name+' seed '+i+' '+e.stack)}
  }
  assert.equal(seen.size,pairs.length);
});

test('taking up slack helps the next part but leaves its lock to the player',()=>{
  for(const name of ['The Towline','The Harbour Snail','The Nutcracker']){
    const s=create(no(name)),t=s.track;
    run(s,90);
    if(t.boat)tow(s,t.boat.high);
    solve[t.row[0].kind](s);
    run(s,100);
    if(t.boat){
      assert.equal(t.boat.dock,-1,name);
      assert(!t.row[1].track.edges[0].linked);
    }
    else{
      const cap=t.stones.list[0];
      assert(cap.up>.7&&!cap.fixed&&!t.edges.at(-1).linked);
    }
  }
});

test('a ferry can board at the joint without turning open water into a road',()=>{
  const s=create(no('The Harbour Snail')),p=s.track.row[1];
  run(s,100);
  tow(s,p.state.high);run(s,60);
  assert.equal(p.ready(),false);
  tow(s,p.state.low);run(s,60);
  assert.equal(p.ready(),true);
  assert(!p.track.edges[0].linked);
  assert(s.folk.every(a=>a.mode!=='ride'));
});

// Exercise the real build gestures above, including every unique two-part
// walk in the reserve. No hand ever rebuilds a lock in the unattended pass.
test('every guest on every walking mechanism, with help, a misplaced hand or no hand',async()=>{
  const {kinds,trouble}=await import('./incidents.js');
  const {walking}=await import('./visits.js');
  const covered=new Set(),failures=[];
  for(let i=0;i<300;i++){
    const d=crossing(i),key=d.row?.join()??d.edges.map(e=>e[0]).join()+(d.wheels?.roll?' roll':'');
    if(!walking(d)||covered.has(key))continue;
    covered.add(key);
    for(const [kind,guest] of Object.entries(kinds)){
      if(guest.fits&&!guest.fits(d))continue;
      for(const how of ['alone','wrong','help']){
        const s=create(i),l=s.layout;
        s.trouble=null;build(s);
        const t=s.trouble=trouble({trouble:kind});
        let seen=false;
        for(let frame=0;frame<2250&&s.phase==='crossing';frame++){
          let input=[];
          if(t.mode!=='wait'&&t.mode!=='done'){
            seen=true;
            if(how==='wrong'&&t.time<1)input=[hand(V(l.x-.32,l.y-.21,l.depth/2))];
            if(how==='help'){
              if(t.mode==='loose'&&t.time>2){turnAll(s);continue}
              const a=t.victim??s.folk.find(a=>a.mode==='walk'&&a.edge.a>=0);
              const p=t.items?.find(q=>q.scale>.1)?.p??t.p;
              if(kind==='wind')input=[hand(V(l.x+.14*t.dir,l.y+.03,l.depth/2),false,'left',V(t.dir,0,0))];
              else if(kind==='beetle'&&t.mode==='march')input=[hand(t.p.clone().add(V(0,.04,-.09)))];
              else if(kind==='frog'&&a&&t.mouth)input=[hand(a.p.clone().lerp(t.mouth,.45))];
              else if(['dragonfly','rain','hail'].includes(kind)&&a)input=[hand(a.p.clone().add(V(0,.15,0)))];
              else if(p)input=[hand(p.clone().add(V(0,kind==='jellyfish'?-.04:.032,0)))];
            }
          }
          advance(s,.05,input);
        }
        if(!seen||s.arrived!==d.count)failures.push([d.name,kind,how,seen?t.mode:'missed',s.arrived].join(' '));
      }
    }
  }
  assert.deepEqual(failures,[]);
});

test('the loose braid leaves the first sunken cap free to grip on either side',()=>{
  const seed=Array.from({length:300},(_,i)=>i).find(i=>crossing(i).row?.join()==='links,stones');
  for(const sign of [-1,1]){
    const l=turned(survey(1.22,.75,V(sign*.1,.2,1),{scanned:true,z1:3,floorY:-1.25},blockRight(sign)));
    const s=docked(simulation(l,undefined,seed));
    s.driver=player(s);run(s,60);
    pullUp(s,s.track.stones.list[0]);
    assert(s.track.chain.pieces.every(p=>p.home&&!p.held));
  }
});

test('release, missing hands, stationary contact and the final fold, wipe and tap',()=>{
  for(const name of ['The Concertina Lantern','The Ice Path','The Singing Planks']){
    const sounds=[],s=create(no(name),event=>sounds.push(event)),t=s.track;
    const f=t.row[0].state;
    const touch=(p,on=false,n=2)=>run(s,n,[hand(p,on,'left',V(0,-1,0))]);
    const p=t.row[0].spec.point(f).clone();
    touch(p,false,90);
    const state=()=>t.lantern?f.open:f.left;
    assert.equal(state(),t.lantern?0:(f.keys??f.floes).length);
    if(t.lantern){
      touch(p,true);touch(p.clone().add(V(0,0,.18)),true);
      run(s,3);touch(f.ring.clone().setZ(f.end.z),true);
      assert(f.open>0&&f.open<.5);
    }else if(t.ice){
      touch(p.clone().add(V(0,0,.12)));
      assert(f.left&&f.left<f.floes.length);
    }else{
      touch(p.clone().add(V(0,.07,0)));touch(p);
      assert.equal(f.left,f.keys.length-1);
    }
    const was=state();
    for(let i=0;i<900;i++)advance(s,1/15);
    assert.equal(state(),was);assert(!t.edges[0].linked);
    build(s);
    assert(t.edges[0].linked);
    assert(sounds.includes(t.lantern?'pleat':t.ice?'frost':'mallet'));
  }
});

test('every lantern, ice, chime, arch, crystal and dew route at both ends of its fit, with one hand after a detour',()=>{
  const seen=new Set();
  for(let trip=0;trip<300;trip++){
    const d=crossing(trip),key=d.row?.join()??d.name,part=d.parts?.[0]??d;
    if(seen.has(key)||!(part.lantern||part.ice||part.chimes||part.arch||part.prism||part.dew))continue;
    seen.add(key);
    // The small scan leaves the combined minimum plus a millimetre.
    // A single piece gets the shortest unobstructed pocket instead.
    const min=d.row?.reduce((sum,k)=>sum+spans[k].min,0)??.54*.72;
    for(const small of [true,false])for(const sign of [-1,1]){
      const seed=trip*4+Number(small)*2+Number(sign>0),rand=random(seed);
      const room={floorY:-1.25,scanned:true,z1:small?.48+.21+min+.001:3};
      const l=turned(survey(1.22,.75,V(sign*.1,small?-.37:.35,1),room,blockRight(sign)));
      const s=docked(simulation(l,undefined,trip)),t=s.track;
      try{
        assert.equal(t.row.length,d.row?.length??1);
        run(s,135);
        // Take a passenger to an arbitrary patch, sometimes losing the hand.
        const crowd=s.folk.filter(a=>a.mode==='walk'),a=crowd[Math.floor(rand()*crowd.length)];
        const glass=p=>V(-p.x,p.y,l.depth-p.z);
        const from=glass(top(a)),to=glass(V(s.layout.x+(rand()-.5)*.4,l.y+rand()*.32,rand()*l.depth));
        run(s,2,[pinch(s,from,false)]);run(s,3,[pinch(s,glass(top(a)))]);
        movePinch(s,from,to);
        if(rand()<.5)run(s,1,[pinch(s,to,false)]);
        run(s,10);
        const next=t.row[0],p=next.spec.point(next.state)?.clone();
        if(p){
          run(s,3,[hand(glass(p),true)]);
          p.z+=rand()*.15;run(s,3,[hand(glass(p),true)]);
        }
        for(let i=0;i<900;i++)advance(s,1/15);
        s.driver=player(s);
        if(s.phase==='crossing')buildRow(s,sign<0);
        for(let i=0;i<1800&&s.phase==='crossing';i++)advance(s,.05);
        assert.equal(s.arrived,s.folk.length);
      }catch(e){throw new Error(d.name+' seed '+seed+' '+e.stack)}
    }
  }
  assert.equal(seen.size,24);
});

test('hanging stones, aimed light and a weighted cup never finish a lock on release or tracking loss',()=>{
  for(const [name,cue] of [['The Keystone Arch','keystone'],['Crystal and Bud','prism'],['The Dew Run','douse']]){
    const heard=[],s=create(no(name),key=>heard.push(key)),t=s.track;
    run(s,60);
    if(t.arch){
      const crown=t.arch.blocks.find(b=>b.crown);
      stroke(s,crown.p,V(0,-.13,0));
      assert.equal(crown.dy,.103);
      for(const b of t.arch.blocks)if(!b.crown)stroke(s,b.p,V(0,.12,0));
    }
    if(t.dew){
      stroke(s,t.dew.cup.p,V(0,-.09,0));
      assert.equal(t.dew.press,0);
      stroke(s,t.dew.lip.p,V(0,-.10,0));run(s,65);
      assert.equal(t.dew.travel,1);assert.equal(t.dew.open,.5);
    }
    const part=t.row[0],from=part.spec.point(part.state).clone();
    const by=t.prism?V(0,0,.075):V(0,-.025,0);
    run(s,2,[hand(from)]);run(s,2,[hand(from,true)]);
    run(s,3,[hand(from.clone().add(by),true)]);
    const state=()=>t.prism?.angle??t.dew?.press??t.arch.blocks.find(b=>b.crown).dy;
    const was=state();
    run(s,3);run(s,2,[hand(from.clone().addScaledVector(by,5),true)]);
    run(s,45*60);
    assert.equal(state(),was);
    assert(!t.edges[0].linked);
    assert(!s.palms[0].held);
    build(s);assert(t.edges[0].linked);assert(heard.includes(cue));
  }
});

test('every compatible interruption on the arch, crystal and dew walks in a compact room',async()=>{
  const {kinds,trouble}=await import('./incidents.js');
  const seen=new Set();
  for(let trip=0;trip<300;trip++){
    const d=crossing(trip),key=d.row?.join()??d.name,part=d.parts?.[0]??d;
    if(seen.has(key)||!(part.arch||part.prism||part.dew))continue;
    seen.add(key);
    const min=d.row?.reduce((n,k)=>n+spans[k].min,0)??.54*.72;
    for(const [kind,guest] of Object.entries(kinds)){
      if(guest.fits&&!guest.fits(d))continue;
      const l=turned(survey(1.22,.75,V(-.1,-.37,1),{floorY:-1.25,scanned:true,z1:.48+.21+min+.001}));
      const s=docked(simulation(l,undefined,trip));
      assert.equal(s.track.row.length,d.row?.length??1);
      s.trouble=null;s.driver=player(s);build(s);
      const t=s.trouble=trouble({trouble:kind});
      for(let j=0;j<2250&&s.phase==='crossing';j++)advance(s,.05);
      assert.notEqual(t.mode,'wait',d.name+' '+kind);
      assert.equal(s.arrived,d.count,d.name+' '+kind);
    }
  }
  assert.equal(seen.size,12);
});

test('every solo and pair goes lip to lip and can be finished from the midpoint',()=>{
  const seen=new Set();
  for(let trip=0;trip<300;trip++){
    const d=crossing(trip),key=d.row?.join()??d.name;
    if(seen.has(key))continue;
    seen.add(key);
    for(const sign of [-1,1])for(const small of [true,false]){
      const room={scanned:true,z1:small?1.078:3,floorY:-1.25};
      const l=turned(survey(1.22,.75,V(sign*.1,small?-.37:.35,1),room,blockRight(sign)));
      const s=docked(simulation(l,undefined,trip)),t=s.track;
      try{
        assert.equal(l.sign,sign);
        assert.equal(s.wallLeaf.depth,.21);
        assert(Math.abs(l.span-(small?.388:.86))<1e-6);
        assert.equal(t.row.length,d.row?.length??(t.pieces.length?0:1));
        assert(!('lead' in t||'trail' in t||t.edges.some(e=>e.kind==='path')));
        const near=V(l.x,l.y,l.sill),far=V(l.x,l.y,l.depth-s.wallLeaf.depth);
        assert(t.entry.at(1,V()).distanceTo(near)<.003&&t.exit.start.distanceTo(far)<.003);
        assert(t.edges[0].start.distanceTo(near)<.003&&t.edges.at(-1).end.distanceTo(far)<.003);
        if(d.row)assert.equal(t.row[0].end,t.row[1].start);
        s.driver=player(s);s.explore=true;
        if(t.pieces.length){
          const p=t.pieces[0];
          run(s,3,[hand(p.base)]);run(s,3,[hand(p.base,true)]);
          for(let j=1;j<=30;j++)run(s,1,[hand(p.base.clone().lerp(p.design.center,j/30),true)]);
          run(s,2,[hand(p.design.center)]);assert(p.slot);
        }else build(s);
        for(let j=0;j<1800&&s.phase==='crossing';j++){advance(s,.05);mend(s)}
        assert.equal(s.arrived,d.count);
      }catch(e){throw new Error([d.name,sign,l.span,e.stack].join(' '))}
    }
  }
  assert.equal(seen.size,pairs.length+levels.filter(d=>!d.row).length);
});

test('each interruption reaches its main action on the shortest span and everyone gets home',async()=>{
  const {kinds,trouble}=await import('./incidents.js');
  const action={wind:'blow',dragonfly:'carry',beetle:'march',frog:'spit',acorn:'roll',rain:'rain',slip:'loose',hail:'fall'};
  for(const kind of Object.keys(kinds)){
    const l=turned(survey(1.22,.75,V(.1,-.37,1),{scanned:true,z1:1.078,floorY:-1.25}));
    const s=docked(simulation(l,undefined,no(kind==='slip'?'The Toadstool Turn':'The Fallen Log')));
    s.driver=player(s);s.trouble=null;build(s);
    const t=s.trouble=trouble({trouble:kind});
    let active=0;
    for(let j=0;j<2400&&s.phase==='crossing';j++){
      advance(s,.05);
      if(t.mode===(action[kind]??'visit'))active++;
    }
    assert(active>=3,kind);
    assert.equal(s.arrived,s.def.count,kind);
  }
});
