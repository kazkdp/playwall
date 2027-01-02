import test from 'node:test';
import assert from 'node:assert/strict';
import { V,survey } from './layout.js';
import { connect } from './track.js';
import { simulation,advance } from './simulation.js';
import { kinds,trouble } from './incidents.js';
import { scares } from './scares.js';
import { Group } from 'three';
import { levels } from './levels.js';

const hand=(p,active=false,normal=V(0,1,0),id='left')=>({id,...p,active,hand:true,
  shape:{palm:p,normal,curl:0,wrist:V(p.x,p.y,p.z-.07)}});
// The plain log with the trouble under test, so nothing else gets in the way.
const scene=(kind,eye=V(0,.2,.97))=>{
  const heard=[],s=simulation(survey(1.22,.75,eye,{scanned:true,z1:3,floorY:-1.25}),e=>heard.push(e),0);
  s.trouble=trouble({trouble:kind});s.heard=heard;s.eye.copy(eye);
  while(s.clock<1)advance(s,1/45);
  for(const p of s.track.pieces)connect(p,p.design);
  return s;
};
const until=(s,done,limit=60,hands=()=>[])=>{
  for(let i=0;i<limit*45&&!done();i++)advance(s,1/45,hands());
  assert.ok(done(),`within ${limit} s, in ${s.trouble.mode}`);
};
const run=(s,n)=>{for(let i=0;i<n;i++)advance(s,1/45)};
const lost=s=>s.folk.filter(a=>a.mode==='hang'||a.mode==='float');

test('only crossings the party walks by itself can go wrong',()=>{
  for(const d of levels)if(d.trouble){
    assert.ok(trouble(d).mode==='wait');
    assert.ok(!d.boat&&!d.vine&&!d.scales&&!d.edges.some(e=>e[0]==='hand'),d.name);
  }
});
test('a storm leaves some hanging and some floating within reach, and everybody still gets home alone',()=>{
  for(const eye of [V(0,.2,.97),V(-.75,.2,.97),V(.3,.05,.8)]){
    const s=scene('wind',eye);let hung=0,flew=0;
    until(s,()=>{
      for(const a of lost(s)){
        if(a.mode==='hang')hung++;else flew++;
        assert.ok(a.p.distanceTo(s.eye)>.25&&Math.abs(a.p.x-s.layout.x)<.62&&a.p.z>0&&a.p.z<s.layout.depth,`${a.mode} ${a.p.toArray()}`);
        assert.ok(a.p.y>s.layout.y-.1&&a.p.y<s.layout.y+.5);
      }
      return s.phase==='celebrate';
    },120);
    assert.ok(hung>20&&flew>20);assert.equal(s.trouble.mode,'done');
    assert.ok(!s.heard.includes('saved'),'nobody helped');
  }
});
test('a hanging and a floating traveller can be pinched and put back on the bridge',()=>{
  const s=scene('wind');
  for(const mode of ['hang','float']){
    until(s,()=>s.trouble.mode==='after'&&s.folk.some(a=>a.mode===mode));
    const a=s.folk.find(a=>a.mode===mode),cap=()=>a.p.clone().add(V(0,a.cap,0));
    const pinch=(p,on)=>{const h=hand(p,on);h.shape.tip=p;return [h]};
    advance(s,1/45,pinch(cap(),false));advance(s,1/45,pinch(cap(),true));
    assert.equal(a.mode,'pinch');
    const from=cap(),goal=V(s.layout.x,s.layout.y+.13,from.z);
    for(let i=1;i<=30;i++)advance(s,1/45,pinch(from.clone().lerp(goal,i/30),true));
    advance(s,1/45,pinch(goal,false));
    until(s,()=>a.mode==='walk',4);
    assert.ok(a.helped&&s.heard.filter(e=>e==='saved').length>0);
  }
});
test('an open palm under a floating traveller catches it',()=>{
  const s=scene('wind');
  until(s,()=>s.trouble.mode==='after'&&s.folk.some(a=>a.mode==='float'));
  const a=s.folk.find(a=>a.mode==='float');
  until(s,()=>a.mode==='palm',3,()=>[hand(a.p.clone().add(V(0,-.03,0)))]);
});
test('a hand held flat beside the bridge holds people back on the player\'s side',()=>{
  const s=scene('wind');until(s,()=>s.trouble.mode==='blow');
  const l=s.layout,dir=s.trouble.dir,at=V(l.x+dir*.17,l.y+.05,l.depth/2);
  let held=0,walked=0;
  until(s,()=>{
    for(const a of s.folk)if(a.mode==='walk'&&a.edge.a>=0&&a.edge!==s.track.exit&&s.trouble.force>.6){
      if(Math.abs(a.p.z-at.z)<.1)walked+=!a.hold;else held+=a.hold;
    }
    return s.trouble.mode==='drop';
  },12,()=>[hand(at,false,V(-dir,0,0))]);
  assert.ok(held>50&&walked>40);
});
test('the dragonfly splits the queue, and a pinch takes its catch out of its legs',()=>{
  const s=scene('dragonfly'),t=s.trouble;let dash=0,back=0,ducked=0;
  until(s,()=>t.mode==='carry',20);const a=t.victim;
  assert.equal(a.mode,'taken');
  for(let j=0;j<160;j++){
    advance(s,1/90);
    for(const b of s.folk){
      if(b.mode!=='walk'||s.clock<b.cue||s.clock>b.until)continue;
      if(b.gag==='dash'&&b.speed>1.4*b.spec.speed)dash++;
      if(b.gag==='reverse')back+=Math.max(0,b.prev.z-b.p.z);
      if(b.gag==='freeze'||b.gag==='hide'||b.gag==='duck')ducked++;
    }
  }
  assert.ok(dash>10&&ducked>20,`${dash} ${back} ${ducked}`);
  const cap=()=>a.p.clone().add(V(0,a.cap,0)),pinch=on=>{const p=cap(),h=hand(p,on);h.shape.tip=p;return [h]};
  for(let i=0;i<90;i++){
    advance(s,1/45);
    assert.ok(a.p.distanceTo(s.eye)>.3&&a.p.y<s.eye.y+.05&&Math.hypot(a.p.x-s.eye.x,a.p.z-s.eye.z)<1.1,'within reach');
  }
  advance(s,1/45,pinch(false));advance(s,1/45,pinch(true));
  assert.equal(a.mode,'pinch');advance(s,1/45,pinch(true));assert.equal(t.victim,null);assert.ok(a.helped);
});
test('a hand held flat above them is a roof, a wave sends it away, and left alone it lets everybody go',()=>{
  let s=scene('dragonfly'),t=s.trouble;
  for(let k=0;k<2;k++){
    until(s,()=>t.mode==='aim',20);const a=t.victim;
    until(s,()=>t.mode!=='aim'&&t.mode!=='dive',4,()=>[hand(a.p.clone().add(V(0,.15,0)),false,V(0,-1,0))]);
    assert.equal(t.mode,'circle');assert.equal(t.dives,k+1);assert.ok(a.mode==='walk'&&t.dizzy>0);
  }
  s=scene('dragonfly');t=s.trouble;let i=0;
  until(s,()=>t.mode==='done',40,()=>t.mode==='aim'?[hand(t.p.clone().add(V(.12+.05*Math.sin(i++),0,0)))]:[]);
  assert.ok(!s.heard.includes('surprise'));
  s=scene('dragonfly');t=s.trouble;
  until(s,()=>s.phase==='celebrate',120);
  assert.ok(['away','done'].includes(t.mode));assert.ok(s.heard.includes('surprise'));
});
test('everything that can go wrong has a look that follows it to the end',()=>{
  for(const kind of Object.keys(kinds)){
    if(kind==='slip')continue; // the bridge itself is the look
    const s=scene(kind),root=new Group(),draw=scares(root,{});let seen=0;
    until(s,()=>{draw(s);root.traverse(o=>{if(o.visible&&o!==root)seen++});for(const o of root.children)assert.ok(Number.isFinite(o.position.x+o.rotation.y+o.scale.x));return s.phase==='celebrate'},120);
    draw(s);assert.ok(seen>100&&root.children.every(o=>!o.visible),kind);
  }
});
test('the beetle shoves a few over the rim, and comes away in a pinch',()=>{
  let s=scene('beetle'),t=s.trouble;
  until(s,()=>t.mode==='march'&&s.folk.some(a=>a.mode==='hang'),20);
  const grab=(p,on)=>{const h=hand(p,on);h.shape.tip=p;return [h]},from=t.p.clone().add(V(0,.03,0));
  advance(s,1/45,grab(from,false));advance(s,1/45,grab(from,true));
  assert.equal(t.mode,'held');assert.ok(s.palms[0].passenger===null);
  const off=from.clone().add(V(-s.layout.sign*.3,.1,0));
  for(let i=1;i<=30;i++)advance(s,1/45,grab(from.clone().lerp(off,i/30),true));
  assert.ok(t.p.distanceTo(off)<.07);advance(s,1/45,grab(off,false));
  assert.equal(t.mode,'fly');until(s,()=>s.phase==='celebrate',60);
  assert.ok(s.track.edges[0].piece,'the log stayed');
});
test('a hand in its way turns the beetle round, and left alone it gives up',()=>{
  let s=scene('beetle'),t=s.trouble;until(s,()=>t.mode==='march',20);
  until(s,()=>t.way===1,8,()=>[hand(V(s.layout.x,t.p.y+.04,t.p.z-.11),false,V(0,0,1))]);
  until(s,()=>t.mode==='done',20);
  s=scene('beetle');t=s.trouble;until(s,()=>s.phase==='celebrate',120);assert.equal(t.mode,'done');
});
test('the frog reels one in, a pull snaps the tongue, and it spits out whoever it eats',()=>{
  let s=scene('frog'),t=s.trouble;
  until(s,()=>t.mode==='reel',20);const a=t.victim;run(s,20);
  const p=a.p.clone().add(V(0,a.cap,0)),pinch=(p,on)=>{const h=hand(p,on);h.shape.tip=p;return [h]};
  advance(s,1/45,pinch(p,false));advance(s,1/45,pinch(p,true));assert.equal(a.mode,'pinch');
  for(let i=1;i<=30;i++)advance(s,1/45,pinch(p.clone().add(V(t.dir*.006*i,.002*i,0)),true));
  assert.equal(t.mode,'snap');assert.equal(a.mode,'pinch');
  s=scene('frog');t=s.trouble;let eaten=0;
  until(s,()=>{eaten+=t.mode==='gulp';assert.ok(!s.folk.some(a=>a.inside)||t.mode==='gulp');return s.phase==='celebrate'},150);
  assert.ok(eaten>20&&s.heard.includes('spit'));assert.ok(['bye','done'].includes(t.mode),t.mode);
});
test('a hand in the way gets the tongue instead',()=>{
  const s=scene('frog'),t=s.trouble;until(s,()=>t.mode==='look'&&t.victim,20);const a=t.victim;
  until(s,()=>t.mode==='stuck',5,()=>[hand(t.mouth.clone().lerp(a.p,.6))]);
  until(s,()=>t.mode==='look',5,()=>[hand(t.mouth.clone().lerp(a.p,.6))]);
  assert.ok(a.mode==='walk'||a.mode==='done'||a.mode==='palm');
});
test('an acorn chases them, a hand stops it, and it can be carried off',()=>{
  let s=scene('acorn'),t=s.trouble,drops=0,last='';
  until(s,()=>{
    if(t.mode!==last&&t.mode==='drop')drops++;last=t.mode;
    if(t.p)assert.ok(['rest','done','warn'].includes(t.mode)||t.p.distanceTo(s.eye)>.25);
    return s.phase==='celebrate';
  },120);
  assert.ok(drops>=2&&t.lost.length>=2,`${drops} ${t.lost.length}`);
  s=scene('acorn');t=s.trouble;
  until(s,()=>t.mode==='roll',20);
  until(s,()=>t.mode==='stop',5,()=>[hand(t.p.clone().add(V(0,.02,.08)))]);
  until(s,()=>t.mode==='fall',3,()=>[hand(t.p.clone().add(V(0,.02,.08)))]);
  assert.equal(t.lost.length,0);until(s,()=>t.mode==='roll',20);
  const pinch=(p,on)=>{const h=hand(p,on);h.shape.tip=p;return [h]},p=t.p.clone();
  advance(s,1/45,pinch(p,false));advance(s,1/45,pinch(t.p.clone(),true));assert.equal(t.mode,'held');
  for(let i=1;i<20;i++)advance(s,1/45,pinch(p.clone().add(V(t.dir*.012*i,.004*i,0)),true));
  advance(s,1/45,pinch(p,false));assert.equal(t.mode,'fall');
  // The faster queue can finish the crossing during the last bounce.
  // Require floor contact and either rest or the whole party safely home.
  until(s,()=>t.left>0,3);
  until(s,()=>t.mode==='rest'||t.mode==='done'&&s.arrived===s.folk.length,9);
});
test('raindrops carry some off, a poke bursts them, a flat hand is a roof',()=>{
  let s=scene('rain'),t=s.trouble,most=0;
  until(s,()=>{
    const out=(t.drops??[]).filter(d=>d.mode==='carry');most=Math.max(most,out.length);
    for(const d of out)assert.ok(d.p.distanceTo(s.eye)>.28,'not in the face');
    return s.phase==='celebrate';
  },150);
  assert.ok(most>=2&&t.lost.length>=3,`${most} ${t.lost.length}`);assert.ok(!s.heard.includes('saved'));
  s=scene('rain');t=s.trouble;until(s,()=>t.drops?.some(d=>d.mode==='carry'&&d.age>2),30);
  const d=t.drops.find(d=>d.mode==='carry'&&d.age>2),a=d.a;
  until(s,()=>a.mode!=='taken',1,()=>[hand(d.p.clone())]);assert.equal(d.mode,'gone');
  until(s,()=>a.mode==='walk'||a.mode==='palm',40);assert.ok(a.helped);
  s=scene('rain');t=s.trouble;until(s,()=>t.drops?.some(d=>d.mode==='drop'),30);
  const e=t.drops.find(d=>d.mode==='drop'),b=e.a,roof=b.p.clone().add(V(0,.13,0));
  until(s,()=>e.mode==='gone',4,()=>[hand(roof.clone())]);assert.ok(!t.lost.includes(b));
});
test('a lock springs open, the riders go round with it, and the player closes it again',()=>{
  const at=levels.findIndex(d=>d.name==='The Toadstool Turn');
  const s=simulation(survey(1.22,.75,V(0,.2,.97),{scanned:true,z1:3,floorY:-1.25}),()=>{},at),t=s.trouble=trouble({trouble:'slip'});
  while(s.clock<1)advance(s,1/45);
  const close=()=>{for(const f of s.track.wheels.list){f.angle=f.goal;f.speed=0;f.fixed=true}};close();
  for(let n=1;n<=2;n++){
    until(s,()=>t.mode==='loose'&&t.time>6,40);
    assert.ok(!t.f.fixed&&Math.abs(t.f.angle-t.f.goal)>.7,`${t.f.angle} ${t.f.goal}`);assert.ok(t.riders.length>0);
    for(const a of t.riders)assert.ok(Math.hypot(a.p.x-t.f.c.x,a.p.z-t.f.c.z)<t.f.d+.06);
    assert.ok(!s.folk.some(a=>a.mode==='walk'&&Math.abs(a.p.z-t.f.c.z)<t.f.d-.01));
    const who=[...t.riders];close();until(s,()=>t.mode!=='loose',2);
    assert.ok(who.every(a=>a.mode==='walk'||a.mode==='done'));
  }
  until(s,()=>s.phase==='celebrate',90);
});
test('hail pins them down, and a hand above leads one across',()=>{
  let s=scene('hail'),t=s.trouble;
  until(s,()=>t.mode==='fall'&&t.time>3,20);
  const on=()=>s.folk.filter(a=>a.mode==='walk'&&a.p.z>s.layout.sill+.05&&a.p.z<s.layout.depth-s.layout.sill-.3).sort((a,b)=>b.p.z-a.p.z);
  const a=on()[0],z=a.p.z,b=on().at(-1),far=b.p.z;
  for(let i=0;i<90;i++)advance(s,1/45,[hand(a.p.clone().add(V(0,.16,0)))]);
  assert.ok(a.p.z>z+.15,`${a.p.z} ${z}`);assert.ok(b.mode!=='walk'||b.p.z<far+.08);assert.ok(s.heard.includes('ting'));
  s=scene('hail');t=s.trouble;until(s,()=>s.phase==='celebrate',120);assert.ok(t.lost.length>0&&t.lost.length<=3,t.lost.length);
});
