import { Vector3 } from '@iwsdk/core';
import { clamp, damp, ease } from './flight.js';
import { fitLoop, lapRings, worlds, seedsPerLeg, deepest, trail } from './loop.js';
import { protect } from './room.js';

// The hand is the only engine. Sideways and up/down it places Pip, forwards and
// backwards it is the throttle: push to fly in, pull to fly home, still to hover.
// Metres and seconds. Tune these first after a Quest test.
const gain=2.3;                          // Pip's travel on the glass per metre of hand
const follow=16, slack=.003;             // how quickly he follows, tremor left out
const dead=.028, full=.105;              // hand push where he starts, and flies flat out
const roomSpeed=.75, skySpeed=1.75, engine=9;
const push=.35, maxBoost=.9, fade=.75;   // a ring's kick. It only works while flying
// The quiet helpers. All of them need the hand to be flying Pip somewhere.
const help=.6, horizon=.65, wide=2, grace=1.12, seedPull=.10;
const settleSpeed=.12, settleTime=.12, gap=.25, drop=.36, floor=.95, handoff=.5;

export function fly(width,height,glass=0){
  const eye=new Vector3(0,.22,glass+1.2);
  let loop=fitLoop(width,height,glass,eye);
  const pos=loop.home.clone(),vel=new Vector3(),prev=new Vector3();
  const rest=new Vector3(),hand=new Vector3(),anchor=new Vector3(),aim=new Vector3(),lane=new Vector3();
  const base=new Vector3(),was=new Vector3(),motion=new Vector3(),aid=new Vector3(),miss=new Vector3(),v=new Vector3();
  const all=Array.from({length:lapRings},()=>loop.make()), gates=[], seeds=[];
  for(let i=0;i<3*seedsPerLeg;i++)seeds.push({p:new Vector3(),leg:-1,taken:-1,got:true,slot:0});
  const events=[];
  const s={
    mode:'idle',time:0,pace:1,visible:3,hand:null,palm:new Vector3(),controller:false,
    pos,vel,eye,launch:loop.eye,scale:1,ceiling:eye.z-.3,gates,all,hoop:null,seeds,
    road:loop,boost:0,throttle:0,streak:0,count:0,seedCount:0,lap:0,events,
    portal:{point:new Vector3(),direction:0,time:-1},
    rush:{active:false,axis:new Vector3(0,0,-1),speed:0,pose:0,elapsed:0,energy:0,scroll:0,burst:0},
    struck:null,approach:0,flash:0,burst:0,bolt:1,unroll:1,pop:0,arrival:0,snap:0,sky:0,growth:0,
    tilt:0,opening:0,blink:0,joy:0,flourish:0,wave:0,sneeze:0,paddle:0,still:1,search:0,
    ink:0,lost:0,hint:0,wind:0,royal:0,celebration:0,press:0,teach:false,
  };

  // --- the course -------------------------------------------------------
  let head=0;
  const from=new Vector3(),out=new Vector3();
  function plant(leg){
    // Three seeds lead from one ring to the next along the line to fly.
    const b=gates[leg-head], a=leg===head?null:gates[leg-head-1];
    if(a){from.copy(a.center);out.copy(a.normal);}
    else {from.copy(pos);out.subVectors(b.center,pos).normalize();}
    for(let i=0;i<seedsPerLeg;i++){
      const q=seeds[(leg%3)*seedsPerLeg+i];
      q.leg=leg;q.slot=i;q.got=false;q.taken=-1;
      trail(from,out,b.center,b.normal,(i+1.15)/(seedsPerLeg+1.3),q.p);
      loop.toWorld(loop.clampPane(loop.toPane(q.p,lane),q.p.z),q.p.z,q.p);
    }
  }
  function lay(){
    gates.length=0;
    for(let i=0;i<3;i++)gates.push(loop.place(all[(head+i)%all.length],head+i));
    s.hoop=gates[0];
    for(let i=0;i<3;i++)plant(head+i);
  }
  function advance(){
    head++;
    gates.shift();
    gates.push(loop.place(all[(head+2)%all.length],head+2));
    s.hoop=gates[0];
    plant(head+2);
    const lap=Math.floor(head/lapRings);
    if(lap>s.lap){
      s.lap=lap; s.sky=lap%worlds; s.burst=1; s.celebration=1;
      events.push('lap');
    }
  }
  s.guide=(f,p)=>{
    // 0..1 from Pip to the gold ring, then on through the next two.
    const i=Math.min(2,Math.floor(f)), b=gates[i];
    if(i){from.copy(gates[i-1].center);out.copy(gates[i-1].normal);}
    else {from.copy(pos);out.subVectors(b.center,pos).normalize();}
    return trail(from,out,b.center,b.normal,f-i,p);
  };
  lay();

  // --- the hand ---------------------------------------------------------
  const point=h=>h.hand?h.shape?.palm:h;
  const valid=h=>{
    const p=point(h);
    return p && Number.isFinite(p.x+p.y+p.z);
  };
  let candidate=null,settled=0,releaseY=0,missing=0,idle=0,offer=null;
  const pickup=new Vector3(),parked=new Vector3(),offered=new Vector3();
  function take(h){
    const p=point(h);
    candidate=offer=null; missing=idle=0;
    s.hand=h.id; s.controller=!h.hand; s.palm.copy(p);
    rest.copy(p); hand.copy(p); parked.copy(p); releaseY=p.y-drop;
    loop.toPane(base,anchor); aim.copy(anchor);
  }
  // With both hands up, the one that moves is the one that flies. It takes over
  // only from a hand that has been parked for a while.
  function handover(hands,owner,dt){
    if(parked.distanceTo(s.palm)>.03){parked.copy(s.palm);idle=0;}
    else idle+=dt;
    let h=null;
    for(const source of hands)
      if(source!==owner && valid(source) && point(source).y>eye.y-.58)h=source;
    if(!h){offer=null;return;}
    const p=point(h);
    if(h.id!==offer){offer=h.id;offered.copy(p);return;}
    if(idle>handoff && offered.distanceTo(p)>.05){
      // The push that took over already counts as throttle.
      const z=offered.z;
      take(h);
      rest.z=z;
    }else offered.lerp(p,damp(1,dt));
  }
  function track(hands,dt){
    if(s.hand!==null){
      const owner=hands.find(h=>h.id===s.hand && !h.hand===s.controller && valid(h));
      if(!owner){
        missing+=dt;
        if(missing<=gap+1e-9)return true;
      }else{
        const p=point(owner);
        if(p.y>releaseY && p.y>eye.y-floor){
          missing=0; s.palm.copy(p);
          handover(hands,owner,dt);
          return true;
        }
      }
      s.hand=null; s.mode='hover';
    }
    // Wait for a lifted palm to come to rest, then take that as the centre.
    let h=null;
    for(const source of hands){
      if(!valid(source) || point(source).y<=eye.y-.58)continue;
      if(source.id===candidate){h=source;break;}
      if(!h || point(source).y>point(h).y)h=source;
    }
    if(!h){candidate=null;return false;}
    const p=point(h);
    settled=h.id===candidate && pickup.distanceTo(p)<dt*settleSpeed ? settled+dt : 0;
    candidate=h.id; pickup.copy(p);
    if(settled+1e-9<settleTime)return false;
    base.copy(pos); aid.setScalar(0);
    take(h);
    if(s.mode==='idle')events.push('hello');
    s.mode='flight';
    return true;
  }

  // --- flying -----------------------------------------------------------
  function steer(dt){
    // A few millimetres of slack hold a trembling hand still.
    miss.subVectors(s.palm,hand);
    const d=miss.length();
    if(d>slack)hand.addScaledVector(miss,1-slack/d);
    // Depth: the throttle. Sliding its centre at full push makes a turn
    // back answer in the first centimetres.
    let z=hand.z-rest.z;
    if(Math.abs(z)>full){rest.z=hand.z-Math.sign(z)*full;z=Math.sign(z)*full;}
    const wanted=Math.sign(z)*ease((Math.abs(z)-dead)/(full-dead));
    s.throttle+=(wanted-s.throttle)*damp(engine,dt);
    if(!wanted && Math.abs(s.throttle)<.01)s.throttle=0;
    const rel=base.z-glass, sky=ease(-rel/1.1);
    let speed=s.throttle*(roomSpeed*Math.max(.6,Math.min(1,loop.near/.5))*(1-sky)+skySpeed*sky)*(1+s.boost);
    // Settle softly at the far wall of the sky and in front of the player.
    const left=speed<0?rel+deepest+.15:loop.near-rel;
    speed*=clamp(left/.18,0,1);
    base.z+=speed*dt;
    // Sideways and up/down: Pip goes where the hand goes.
    lane.copy(anchor);
    lane.x+=(hand.x-rest.x)*gain; lane.y+=(hand.y-rest.y)*gain;
    v.copy(lane);
    loop.clampPane(lane,base.z);
    rest.x+=(v.x-lane.x)/gain; rest.y+=(v.y-lane.y)/gain;
    aim.lerp(lane,damp(follow,dt));
    loop.clampPane(aim,base.z);
    const depth=base.z;
    loop.toWorld(aim,depth,base);
  }
  // Look a moment ahead along the player's own flight. If it will nearly thread
  // the gold ring, bend it the rest of the way. A hand that stops, turns away or
  // aims elsewhere gets nothing, so Pip never flies himself.
  function guideIn(dt){
    motion.subVectors(base,was).multiplyScalar(dt?1/dt:0);
    const q=s.hoop,n=q.normal;
    let near=0;
    miss.setScalar(0);
    const closing=motion.dot(n), ahead=(q.center.dot(n)-base.dot(n));
    const eta=Math.abs(closing)>.05?ahead/closing:-1;
    if(eta>0 && eta<horizon){
      miss.copy(q.center).sub(base).addScaledVector(motion,-eta);
      miss.addScaledVector(n,-miss.dot(n));
      const off=miss.length()/q.radius, time=ease((1-eta/horizon)*1.6);
      near=time*ease((wide-off)/.8)*ease((motion.length()-.08)/.25);
      miss.multiplyScalar(help*near);
    }
    s.approach+=(near-s.approach)*damp(near>s.approach?20:12,dt);
    aid.lerp(miss,damp(near?11:5,dt));
    // Without the hand's own movement the help cannot carry him anywhere.
    const moving=ease(motion.length()/.25);
    pos.copy(base).addScaledVector(aid,moving);
    loop.toWorld(loop.clampPane(loop.toPane(pos,lane),pos.z),pos.z,pos);
    pos.z=clamp(pos.z,glass-deepest-.2,glass+loop.near);
  }
  function crossing(q){
    const n=q.normal,a=prev.dot(n)-q.center.dot(n),b=pos.dot(n)-q.center.dot(n);
    if(a===0 || a*b>0 || a===b)return false;
    v.lerpVectors(prev,pos,a/(a-b));
    if(v.distanceTo(q.center)>q.radius*grace)return false;
    q.contact.copy(v);
    return true;
  }
  function score(){
    // Any ring in view counts. Flying past one simply leaves it behind.
    for(let i=0;i<3;i++){
      const q=gates[i];
      if(!crossing(q))continue;
      q.exit.subVectors(pos,prev).normalize();
      q.stream=q.exit.dot(q.normal)>0?1:-1;
      q.precision=1-ease((q.contact.distanceTo(q.center)/q.radius-.24)/.68);
      q.hit=s.time; s.struck=q; s.count++;
      s.streak=i?1:s.streak+1;
      s.flash=1; s.boost=Math.min(maxBoost,s.boost+push);
      events.push('ring');
      if(q.landmark)events.push('landmark');
      for(let j=0;j<=i;j++)advance();
      return;
    }
  }
  function gather(dt,active){
    for(const q of seeds){
      if(q.got)continue;
      const reach=seedPull*(1+.55*(loop.zoom(pos.z)-1));
      if(q.taken<0){
        if(!active || q.leg<head-1 || pos.distanceTo(q.p)>reach)continue;
        q.taken=0;
      }
      // Once caught, a seed always comes home.
      q.taken+=dt;
      q.p.lerp(pos,damp(10+90*q.taken,dt));
      if(q.taken<.16)continue;
      q.got=true; s.seedCount++;
      events.push('seed');
      if(seeds.every(o=>o.leg!==q.leg || o.got)){s.flourish=1;events.push('chain');}
    }
  }

  let shown=false,flown=0;
  function step(dt,hands=[],eyePosition=eye,area){
    dt=clamp(dt,0,.05);
    eye.copy(eyePosition);
    events.length=0; s.time+=dt; prev.copy(pos);
    // Fit the lap to where the player stands: at the start, and again when they
    // have stepped somewhere else while Pip was waiting. He keeps his place.
    const waiting=s.mode==='idle' || s.lost>.6;
    if(s.hand===null && (!shown || (waiting && eye.distanceTo(loop.eye)>.35))){
      loop=s.road=fitLoop(width,height,glass,eye,area);
      s.launch=loop.eye;
      if(!shown || s.mode==='idle')pos.copy(loop.home);
      else{
        const z=Math.min(pos.z,glass+loop.near);
        loop.toWorld(loop.clampPane(loop.toPane(pos,lane),z),z,pos);
      }
      shown=true;
      prev.copy(pos);
      lay();
    }
    const flying=track(hands,dt);
    if(flying){
      s.lost=0;
      was.copy(base);
      steer(dt); guideIn(dt);
      if(protect(pos,eye))base.z=Math.min(base.z,pos.z);
      score();
      if((prev.z>glass)!==(pos.z>glass)){
        const portal=s.portal;
        portal.point.lerpVectors(prev,pos,(glass-prev.z)/(pos.z-prev.z));
        portal.direction=pos.z>glass?1:-1;
        if(s.time-portal.time>.4){
          events.push('portal');
          if(portal.direction>0){events.push('breakout');s.flash=1;}
        }
        portal.time=s.time;
      }
    }else{
      s.lost+=dt; s.throttle=0; s.approach=0; aid.setScalar(0);
      protect(pos,eye);
    }
    vel.subVectors(pos,prev).multiplyScalar(dt?1/dt:0);
    gather(dt,flying);
    const speed=vel.length();
    flown+=speed*dt;
    s.teach=flying && flown<.5 && s.time>1;
    s.boost*=Math.exp(-fade*dt);
    s.flash=Math.max(0,s.flash-3*dt); s.burst=Math.max(0,s.burst-2*dt);
    s.flourish=Math.max(0,s.flourish-1.4*dt); s.celebration=Math.max(0,s.celebration-.5*dt);
    s.ceiling=eye.z-.30;
    s.scale=Math.min(1,.6+.55*loop.span)*(1+.3*clamp(glass-pos.z,0,3));
    // Seeds are worn, not counted on a sign: first a longer rainbow tail, then a crown.
    s.growth+=(Math.min(4,s.seedCount/10)-s.growth)*damp(3,dt);
    s.royal+=(Math.max(.67*s.celebration,ease((s.seedCount-40)/40))-s.royal)*damp(3,dt);
    const go=flying?ease((speed-.05)/.3):0;
    s.still+=(1-go-s.still)*damp(8,dt);
    s.opening+=((flying?1:0)-s.opening)*damp(8,dt);
    s.search=s.mode==='hover'?0:flying?0:s.still;
    s.wave=s.mode==='hover'?ease(s.lost*5):0;
    s.joy=Math.max(s.flash,.6*s.celebration); s.snap=s.struck?ease(1-(s.time-s.struck.hit)/.16):0;
    s.blink=Math.max(0,1-Math.abs(s.time%3-2)*13);
    s.paddle+=dt*(4+6*go+6*s.boost);
    s.tilt+=(clamp(-.37*vel.x,-.69,.69)-s.tilt)*damp(7,dt);
    s.wind=go*Math.min(1,.2+.35*speed+.7*s.boost);
    s.ink=.32+.58*s.wind+.1*s.flash;
    return s;
  }
  return {state:s,step};
}
