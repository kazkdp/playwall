import { Vector3 } from '@iwsdk/core';
import { sampler, handMetric, opening, launch, crossing, smooth, clamp, G, RADIUS, WOOD, up } from './toss.js';
import { moveArm, point, tangent, thickness } from './field.js';

const vec=()=>new Vector3();
const colors=[0xff355b,0x00d6d4,0xffad17,0x9766ff,0x63dc52];
const STEP=1/144;
export function newRound(arms,eye,emit=()=>{}) {
  const hands=['left','right'].map((id,i)=>({
    id,sign:i*2-1,input:null,pos:vec(),history:sampler(),held:null,
    supply:vec(),guide:vec(),supplyScale:1,peak:0,last:0,canGrab:true,collect:false,
    tint:colors[i],refill:0,near:0,
  }));
  const rings=Array.from({length:48},()=>({
    mode:'free',p:vec(),v:vec(),prev:vec(),n:vec(),oldN:vec(),start:vec(),fromN:vec(),
    color:0,age:0,spin:0,roll:0,arm:null,index:0,owner:null,rack:null,returning:false,
  }));
  const s={phase:'ready',time:0,clock:0,age:0,hands,arms,rings,eye,score:0,hits:0,combo:0,
    misses:0,throws:0,stackBonus:0,round:1,medals:0,tier:0,face:'idle',expression:0,
    focus:vec(),hook:vec(),prize:vec(),prizeHand:null,prizeTurn:0,prizeHome:vec(),prizeStart:vec(),
    tracking:false,returnCount:0,flash:0,emphasis:0,prizeReleased:false};
  const vel=vec(), center=vec(), axis=vec(), bend=vec();
  for(const a of arms) moveArm(a,0,0,0);

  function phase(name) {
    s.phase=name; s.age=0; emit(name);
  }
  function react(name,length){
    s.face=name; s.expression=length;
  }
  function clear() {
    for(const r of rings) r.mode='free';
    for(const h of hands) { h.held=null; h.collect=false; }
    for(const a of arms) a.caught=a.stacked=a.slots=0;
    s.prizeHand=null;
  }
  function start() {
    clear();
    s.time=s.hits=s.throws=s.score=s.stackBonus=s.misses=s.combo=s.flash=0;
    s.prizeReleased=false;
    phase('play');
  }
  function finish(){
    s.tier=s.score>=200?2:s.score>=60?1:0;
    s.medals |= 1<<s.tier;
    phase('dance'); react('glee',4);
    for(const r of rings) {
      if(r.mode==='stack') { r.start.copy(r.p); r.mode='parade'; r.age=0; }
      else r.mode='free';
    }
  }
  function take(h,r,rack){
    if(s.phase==='dance') { s.round++; start(); }
    if(s.phase==='ready') phase('practice');
    if(!r) {
      r=rings.find(b=>b.mode==='free');
      if(!r) return;
      r.color=rack.tint; r.rack=rack;
      rack.tint=colors[(colors.indexOf(rack.tint)+2)%colors.length];
      rack.refill=.32;
    }
    h.held=r; h.canGrab=false; h.peak=handMetric(h.input);
    h.history.reset(); r.owner=h; r.mode='held'; r.age=0; r.arm=null; r.returning=false;
    r.roll=0; r.n.copy(up);
    emit('grab',r,h);
  }
  function drop(h){
    if(h.held){
      h.held.mode='free';
      if(h.held.rack) h.held.rack.refill=0;
    }
    if(h.collect) s.prizeHand=null;
    h.collect=false; h.held=null; h.history.reset();
  }
  function rackPose(h,dt){
    const side=h.sign;
    h.refill=Math.max(0,h.refill-dt);
    // Ease the racks out of the sight line while aiming and during flight.
    let aiming=false;
    for(const r of rings) if(r.mode==='fly' || r.mode==='held'){aiming=true;break;}
    h.supplyScale+=((aiming?.34:.83)-h.supplyScale)*(1-Math.exp(-dt*11));
    h.supply.set(eye.x+side*.243,eye.y-.415+.012*Math.sin(s.clock*3+side),Math.max(.16,eye.z-.30));
    const palm=h.input?.shape?.palm??h.input;
    const near=palm && !aiming ? smooth((.29-h.supply.distanceTo(palm))/.19):0;
    h.near+=((Number.isFinite(near)?near:0)-h.near)*(1-Math.exp(-dt*16));
  }
  function input(h,dt){
    const hand=h.input, side=h.sign;
    if(!hand || (h.held && (!!hand.hand!==h.held.bare || (!hand.shape && h.held.tracked)))) {
      drop(h); h.canGrab=false; return;
    }
    const q=hand.shape?.palm??hand;
    if(!Number.isFinite(q.x+q.y+q.z)){ drop(h); h.canGrab=false; return; }
    if((h.held || h.collect) && h.pos.distanceToSquared(q)>.0729) {
      drop(h); h.canGrab=false;
    }
    h.pos.copy(q);
    const m=handMetric(hand);
    if(m<.32 || hand.start) h.canGrab=true;
    if(h.collect && m<.32){ h.collect=false; s.prizeHand=null; }
    const free=h.canGrab && !h.held && !h.collect && m>.49;
    if(free && s.phase==='dance' && s.age>1.55 && !s.prizeHand && h.pos.distanceTo(s.prize)<.124) {
      s.prizeHand=h; h.collect=true; h.canGrab=false; emit('prize',null,h);
    } else if(free && (s.phase==='ready'||s.phase==='practice'||s.phase==='play'||(s.phase==='dance' && s.age>1.6))) {
      let returned=null;
      for(const r of rings) if(r.mode==='offer' && r.p.distanceTo(h.pos)<.18) returned=r;
      const other=hands[side<0?1:0];
      const here=h.pos.distanceTo(h.supply), there=h.pos.distanceTo(other.supply);
      const rack=there<here && there<.21 ? other : h;
      const reach=here<.28 || there<.21;
      if((returned || (reach && rack.refill<=0)) && (s.phase!=='practice' || !hands[0].held && !hands[1].held)) {
        take(h,returned,rack);
        if(h.held) { h.held.tracked=!!hand.shape; h.held.bare=!!hand.hand; }
      }
    }
    const r=h.held;
    if(r) {
      h.peak=Math.max(h.peak,m);
      h.history.add(s.clock,h.pos); h.history.velocity(vel);
      // Hold the near edge, with a little of the wrist bank carried through.
      r.p.copy(h.pos); r.p.z-=RADIUS*.75;
      const palm=hand.shape?.normal??hand.dir;
      bend.set(clamp((palm?.x??0)*.52,-.52,.52),1,clamp((palm?.z??0)*.36,-.36,.36)).normalize();
      r.n.lerp(bend,1-Math.exp(-dt*19)).normalize();
      launch(r.p,vel,arms,h.guide);
      if(opening(hand,h,m,dt)){
        r.v.copy(h.guide);
        r.rack=null;
        r.mode='fly'; r.fromN.copy(r.n); r.age=0; r.spin=side*(6+Math.min(7,vel.length()*5));
        s.throws++; h.held=null; h.canGrab=m<.32;
        if(s.phase==='practice') phase('lesson');
        emit('throw',r,h); react('watch',.58);
      }
    }
    h.last=m;
  }

  function bank(r){
    const a=r.arm;
    r.mode='stack'; a.stacked++;
    a.hit=.4; a.pulse=1;
    s.flash=1;
    s.emphasis=r.gold?1:0;
    if(s.phase!=='lesson') {
      s.combo++; s.hits++;
      const triple=(a.stacked%3===0);
      const extra=triple?30:0;
      if(triple) s.emphasis=2;
      s.stackBonus+=extra;
      s.score+=(10+(a.far?5:0))*(r.gold?2:1)+extra+Math.min(5,s.combo-1)*2;
      react(triple||r.gold?'wow':'glee',.81);
      emit(triple?'triple':'score',r,r.owner);
    } else { react('glee',.8); emit('score',r,r.owner); }
  }
  function miss(r,a) {
    s.combo=0; s.misses++;
    react(a?'laugh':s.misses%3===0?'wow':'smirk',.8);
    r.mode='bounce'; r.age=0; r.v.y=Math.max(.52,Math.abs(r.v.y)*.37);
    r.v.x*=.55; r.v.z=Math.abs(r.v.z)*.23;
    emit(a?'wood':'splash',r);
    // One optional return at a time. Never send a ring at the face.
    if(s.phase==='play' && s.misses%3===2 && s.time<28 &&
       !rings.some(b=>b.returning && b.mode!=='free')) {
      for(const h of hands) if(h.input && !h.held && h.pos.y<eye.y-.24) {
        r.owner=h; r.returning=true; r.start.copy(r.p); r.mode='snatch'; s.returnCount++;
        break;
      }
    }
  }
  function fly(r,dt) {
    r.prev.copy(r.p); r.oldN.copy(r.n);
    r.p.addScaledVector(r.v,dt); r.p.y-=.5*G*dt*dt; r.v.y-=G*dt;
    r.roll+=dt*r.spin;
    r.n.copy(r.fromN).lerp(up,.26*smooth(r.age*3));
    r.n.x+=.073*Math.sin(r.roll); r.n.z+=.079*Math.cos(r.roll); r.n.normalize();
    for(const a of arms) {
      if(!a.live || Math.abs(r.p.y-a.tip.y)>.27) continue;
      const c=crossing(r.prev,r.p,r.oldN,r.n,a.prev,a.tip,a.axis);
      if(c===1) {
        r.mode='slide'; r.age=0; r.arm=a; r.gold=a.gold;
        r.index=a.slots++; r.start.copy(r.p); r.fromN.copy(r.n);
        a.caught++; a.hit=.34; emit('pop',r);
        return;
      }
      if(c===-1){ miss(r,a); return; }
    }
    // Side impacts against the bent shaft, below the threading zone.
    for(const a of arms){
      if(!a.live || r.p.y<a.base.y || r.p.y>a.tip.y-.034) continue;
      const u=(r.p.y-a.base.y)/a.height;
      point(a,u,center);
      if(Math.abs(center.distanceTo(r.p)-RADIUS)<thickness(u)+WOOD){ miss(r,a); return; }
    }
    if(r.p.z<.03 || r.p.y<arms[0].base.y+.04 || r.age>1.4 || Math.abs(r.p.x-eye.x)>1.6) {
      r.p.z=Math.max(.03,r.p.z); miss(r,null);
    }
  }
  function updateRing(r,dt) {
    if(r.mode==='free' || r.mode==='held') return;
    r.age+=dt;
    if(r.mode==='fly') fly(r,dt);
    else if(r.mode==='slide'||r.mode==='stack') {
      const a=r.arm;
      // Reserve slots at threading time so simultaneous captures stay apart.
      const settled=r.mode==='stack', k=settled?1:clamp(r.age/.31);
      const pitch=Math.min(.034/Math.max(.1,a.length),.56/Math.max(4,a.slots));
      // Let the whole stack shift down as it fills. Capping individual
      // rings at the same height made the top hoops occupy one plane.
      const base=Math.min(Math.max(.23,.69-4*pitch),.88-(a.slots-1)*pitch);
      const stop=base+r.index*pitch;
      const u=1-(1-stop)*k*k;
      point(a,u,center); tangent(a,u,axis);
      r.p.lerpVectors(r.start,center,smooth(k*2.6));
      r.n.lerpVectors(r.fromN,axis,smooth(k*1.9)).normalize();
      r.roll+=dt*r.spin*(1-k);
      if(!settled && k===1) bank(r);
    } else if(r.mode==='bounce') {
      r.p.addScaledVector(r.v,dt); r.v.y-=G*dt; r.roll+=dt*r.spin;
      r.n.z+=dt*2.4; r.n.normalize();
      if(r.age>.37) { r.mode='free'; emit('splash',r); }
    } else if(r.mode==='snatch') {
      r.p.lerpVectors(r.start,s.hook,smooth(r.age/.36));
      r.p.y+=.13*Math.sin(Math.PI*clamp(r.age/.36));
      if(r.age>.58){ r.start.copy(r.p); r.mode='return'; r.age=0; emit('pop',r); }
    } else if(r.mode==='return' || r.mode==='offer') {
      const h=r.owner;
      if(!h.input || h.held) {r.mode='free';return;}
      center.copy(h.pos);
      center.y=Math.min(center.y,eye.y-.3);
      center.z=clamp(center.z-.049,.15,Math.max(.18,eye.z-.21));
      center.x=clamp(center.x,eye.x-.47,eye.x+.47);
      const t=clamp(r.age/.56);
      r.p.lerpVectors(r.start,center,smooth(t)); r.p.y+=.115*Math.sin(t*Math.PI);
      r.n.lerp(up,.11).normalize(); r.roll+=dt*7;
      if(t===1) r.mode='offer';
      if(r.age>1.33) r.mode='free';
    }
  }
  function tick(dt) {
    s.clock+=dt;
    s.expression=Math.max(0,s.expression-dt);
    s.flash=Math.max(0,s.flash-dt*2.35);
    if(!s.expression) s.face='idle';
    const paused=!s.tracking && (s.phase==='count'||s.phase==='play');
    if(!paused) s.age+=dt;
    if(s.phase==='play' && !paused) {
      s.time=Math.min(30,s.time+dt);
      if(s.time>=30){
        for(const h of hands) drop(h);
        phase('settle');
      }
    }
    for(const a of arms) {
      const before=a.live;
      moveArm(a,s.clock,s.time,dt,s.phase==='dance');
      if(a.live && !before) emit('rise',a);
    }
    for(const r of rings) updateRing(r,dt);
    if(s.phase==='lesson' && !rings.some(r=>r.mode!=='stack' && r.mode!=='free')) {
      phase('count'); emit('tick');
    }
    if(s.phase==='count') {
      if(s.age>=2.1) start();
      else if(!paused && s.age>=.7 && Math.floor(s.age/.7)!==Math.floor((s.age-dt)/.7)) emit('tick');
    }
    if(s.phase==='settle' && (s.age>1.85 || !rings.some(r=>r.mode==='slide'||r.mode==='fly'))) finish();
    if(s.phase==='dance'){
      if(!s.prizeReleased && s.age>=.83) { s.prizeReleased=true; emit('reveal'); }
      if(s.prizeHand) {
        s.prize.copy(s.prizeHand.pos);
        s.prizeTurn=Math.atan2(s.prizeHand.input?.shape?.normal?.x??s.prizeHand.input?.dir?.x??0,.52);
      } else {
        const k=smooth((s.age-.83)/.83);
        center.lerpVectors(s.prizeStart,s.prizeHome,k); center.y+=.157*Math.sin(Math.PI*k)+.011*Math.sin(4*s.clock);
        s.prize.lerp(center,s.age<.85?1:1-Math.exp(-dt*20));
        s.prizeTurn=k<1?Math.PI*2*k:.43*Math.sin(s.clock*2);
      }
    }
  }
  function update(delta,inputs) {
    const dt=clamp(delta,0,.15);
    s.tracking=false;
    for(const h of hands) {
      h.input=null;
      for(const input of inputs) if(input.id===h.id) h.input=input;
      if(h.input) s.tracking=true;
      rackPose(h,dt);
    }
    for(const h of hands) input(h,dt);
    const steps=Math.max(1,Math.ceil(dt/STEP));
    for(let i=0;i<steps;i++) tick(dt/steps);
    s.focus.copy(eye);
    for(const r of rings) {
      if(r.mode==='held') s.focus.copy(r.p);
      if(r.mode==='slide'||r.mode==='snatch') s.focus.copy(r.p);
      if(r.mode==='fly'||r.mode==='return'){s.focus.copy(r.p);break;}
    }
    if(s.phase==='dance' && s.age<2.4) s.focus.copy(s.prize);
  }
  return {state:s,update};
}
