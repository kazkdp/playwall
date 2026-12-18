import { Vector3 } from '@iwsdk/core';
import { course, crossing, endless, place, project, reach, sketch, TRAILS } from './courses.js';
import { playtime } from './playtime.js';

export const TAU = 2 * Math.PI;
export const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
export const ease = v=>{ v=clamp(v,0,1); return v*v*(3-2*v); };
export const damp = (rate,dt)=>1-Math.exp(-rate*dt);
const finite=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
const finales=['gold','heart','spirits','aurora','bubble'];
const heartX=a=>Math.sin(a)**3;
const heartY=a=>.77*Math.cos(a)-.33*Math.cos(2*a)-.15*Math.cos(3*a)-.069*Math.cos(4*a);

let visits=0;
export function nextVisit(){ return visits++%20; }

// IWSDK index tips are supplied separately from the grip by PlayWall.
// This continuous path has no select or pose gate.
function pointer(h,touches,out) {
  const palm=h.shape?.palm;
  if(!h.hand) return out.copy(h);
  const tip=touches.find(t=>t.id===h.id);
  if(tip) {
    out.set(tip.x,tip.y,tip.d);
    if(finite(out) && (!finite(palm) || out.distanceTo(palm)<.21)) return out;
  }
  return out.copy(finite(palm)?palm:h);
}

// Delay by time to preserve curves across refresh rates. Smooth only
// the sampled point so even the tight loops in a drawing survive.
function wake() {
  const samples=Array.from({length:48},()=>new Vector3());
  let start=0,n=0;
  return (p,time,out,reset)=>{
    if(reset) n=0;
    if(n===samples.length){ start=(start+1)%samples.length; n--; }
    const q=samples[(start+n++)%samples.length];
    q.copy(p); q.t=time;
    const then=time-.106;
    while(n>1 && samples[(start+1)%samples.length].t<=then){
      start=(start+1)%samples.length; n--;
    }
    const a=samples[start], b=samples[(start+1)%samples.length];
    if(n<2 || a.t>=then) out.copy(a);
    else out.lerpVectors(a,b,(then-a.t)/(b.t-a.t));
  };
}

export function createFlight(width,height,random=Math.random,visit=0) {
  const scale=Math.min(1,width/.97,height/.61), arena=reach(width);
  const nest=new Vector3(.121*scale,-.024*scale,-.194);
  const pos=nest.clone(), vel=new Vector3(), guide=new Vector3(), butterfly=nest.clone();
  const aim=nest.clone(), anchor=new Vector3(), takeoff=new Vector3(), delta=new Vector3();
  const old=new Vector3(), tip=new Vector3(), palm=new Vector3(), stillAt=new Vector3();
  const events=[], pending=[], drawing=sketch(), follow=wake();
  const next=place(arena,-.79,.23,0,'next',.079);
  const seed=place(arena,.79,.23,0,'seed',.079);
  const repeat=place(arena,0,.87,-.24,'repeat',.061);
  const exit=place(arena,0,-1.14,0,'crown',.062);
  const state={
    mode:'idle', sky:visit%4, route:0, round:0, count:0, hoop:null, road:[],
    arena, drawing, pending, butterfly, options:[], nextRoute:1, custom:false,
    pos, vel, guide, nest, scale, size:1, growth:0, time:0, phase:0, joy:0,
    still:0, blink:0, tilt:0, sneeze:0, sleepy:1, waking:0, opening:0,
    pride:0, search:0, surprise:0, imp:0, nuzzle:0, shy:0, yawn:0, wave:0,
    cuddle:0, paddle:0, lookBack:1, flower:false, beat:0, plunge:0, regal:0,
    opacity:1, finale:'gold', reward:'', rewardTime:-10, variation:0, hand:null,
    flash:0, events, ceiling:.44, lost:0, hint:0, arrival:0, flight:0,
    preview:[], stars:[], cursor:0, saved:false, endlessExit:null,
  };
  const react=playtime(state,random);
  let burstIndex=0, launchSide=1, mirror=1, lastId=null, still=0, joined=false;
  let since=0, misses=0, finished=false, moving=0, offset=0;
  let switched=false, tracked=false, second=null, prompted=false;
  const emit=name=>events.push(name);
  function enter(mode) {
    state.mode=mode; state.phase=0;
    if(mode==='return' || mode==='rewind') takeoff.copy(butterfly);
    if(mode==='perch'){
      state.round++;
      state.options=state.saved?[next,seed,repeat]:[next,seed];
      state.preview=course(arena,state.nextRoute);
      // Put both choices in the same comfortable reach plane as the
      // returning hand. Keep them there while the player decides.
      offset=clamp(guide.z-arena.near+.152,-.098,.11);
      arena.z=clamp(guide.z,Math.max(arena.outset,arena.near-.25),arena.near-.042);
      for(const option of state.options) {
        option.armed=false;
        project(arena,option);
      }
      still=0; stillAt.copy(guide);
      emit('perch');
    }
  }

  function input(dt,hands,touches,eyeZ,eyeY) {
    const s=state;
    let first=null,best=-1;
    second=null;
    for(const h of hands) {
      pointer(h,touches,tip);
      if(!finite(tip) || tip.z<-.028 || tip.z>eyeZ+.15 || Math.abs(tip.x)>.86 ||
        Math.abs(tip.y-eyeY)>.78) continue;
      const speed=h.hand ? touches.find(t=>t.id===h.id)?.speed??h.speed : h.speed;
      const priority=h.hand ? 10+(speed>.17?3:0) : h.active?5:speed>.16?3:0;
      const locked=s.mode==='perch'||s.mode==='draw'||still<.62;
      const score=priority+(lastId===h.id?(h.hand && locked?4:2):0)+
        (tip.y>eyeY-.55?1:0);
      if(score>best){ second=first; first=h; best=score; }
      else second=h;
    }
    switched=!!first && (first.id!==s.hand || !tracked);
    tracked=!!first;
    s.hand=first?.id??null;
    s.lost=tracked?0:s.lost+dt;
    if(!tracked){ still=0; return; }
    lastId=first.id;
    pointer(first,touches,tip);
    palm.copy(first.hand && finite(first.shape?.palm)?first.shape.palm:tip);
    tip.y+=first.hand ? .012 : .023;
    tip.z=clamp(tip.z,Math.min(.053,s.ceiling),s.ceiling);
    tip.x=clamp(tip.x,-.63,.63);
    tip.y=clamp(tip.y,-.6,.66);
    if(switched || guide.distanceToSquared(tip)>.32**2){
      switched=true;
      guide.copy(tip); stillAt.copy(tip); still=0;
    } else {
      guide.lerp(tip,damp(68,dt));
      if(guide.distanceToSquared(stillAt)>.017**2) { stillAt.copy(guide); still=0; }
      else still+=dt;
    }
  }

  function layout(dt,eyeX,eyeY,eyeZ) {
    const a=arena;
    a.near=state.ceiling;
    a.outset=Math.min(a.near,.137);
    const z=clamp(eyeZ-.462+offset,a.outset,a.near);
    const y=clamp(eyeY-.24,-.31,.365);
    // Anchor to the room through head bob and ordinary leaning.
    const f=joined?damp(3.5,dt):1;
    if(!joined || Math.abs(a.y-y)>.085) a.y+=(y-a.y)*f;
    if(!joined || Math.abs(a.z-z)>.068) a.z+=(z-a.z)*f;
    a.z=clamp(a.z,a.outset,a.near);
    // If the player consistently reaches in a different plane, bring
    // the road to that depth. Cap the adjustment and keep the actual
    // sweep test in 3D. Drawings retain their recorded perspective.
    if(tracked && !state.custom && state.mode==='follow' && state.hoop) {
      const target=state.hoop;
      if(Math.hypot(guide.x-target.x,guide.y-target.y)<target.radius*1.35 &&
        Math.abs(target.z-guide.z)>.108) {
        const fit=clamp(guide.z,Math.max(a.outset,eyeZ-.56),a.near);
        a.z+=(fit-a.z)*damp(5,dt);
        offset=clamp(a.z-eyeZ+.462,-.098,.11);
      }
    }
    if(!joined) a.x=Math.min(a.right-a.w,clamp(eyeX,-.13,.13)+(a.right-.244)/2);
    for(const q of state.road) {
      if(state.custom) q.z=Math.min(q.depth,a.near);
      else project(a,q,state.route===5 ? .018*Math.sin(1.28*state.time+q.v*4):0);
    }
    for(const q of state.options) project(a,q);
    if(state.endlessExit) project(a,exit);
  }

  function copyDrawing() {
    return drawing.rings.map(q=>Object.assign(q.clone(),{
      kind:q.kind, radius:q.radius, depth:q.z, index:q.index,
    }));
  }

  function start(route,custom=false) {
    const s=state;
    enter('follow');
    s.options=[]; s.stars=[]; s.preview=[]; s.count=0; s.custom=custom;
    s.route=route;
    mirror=s.round%2?-1:1;
    if(!custom) {
      if(!s.round && guide.x<arena.x) mirror=-1;
      s.nextRoute=(route+1)%TRAILS.length;
    }
    s.road=custom?copyDrawing():
      course(arena,route,mirror);
    s.hoop=s.road[0];
    s.total=route===7?7:s.road.length;
    s.flight=0; s.endlessExit=null;
    misses=0; finished=false; prompted=false; switched=true;
    emit(s.round?'catch':'hello');
  }

  function light(q,final) {
    const s=state;
    pending.push({q,at:s.time,final});
    if(s.route===6) s.stars.push(q.clone());
    s.hoop=s.road[0]??null;
    misses=0; prompted=false;
    emit('touch');
  }

  function collect() {
    const s=state;
    // Keep the order of close passes. The rim peels away on Pip's beat.
    while(pending.length && s.time-pending[0].at>=.175) {
      const hit=pending.shift();
      s.reward=hit.q.kind; s.rewardTime=s.time; s.flash=1;
      s.count++; s.lookBack=Math.sign(guide.x-pos.x)||1;
      emit(s.reward);
      if(s.route===7 && s.count%7===0 && !hit.final) {
        s.endlessExit=exit;
        s.sky=(s.sky+1)%4;
        emit('wonder');
      }
      if(hit.final && !finished) {
        finished=true;
        s.finale=finales[(visit+s.round)%finales.length];
        s.popped=false; s.endlessExit=null;
        burstIndex=0; launchSide=pos.x>0?-1:1;
        takeoff.copy(pos);
        enter('festival');
      }
    }
  }

  function steer(dt) {
    const s=state;
    s.flight+=dt;
    if(tracked && !switched && s.hoop && s.flight>.46 && s.ceiling>.088) {
      misses+=dt;
      if(misses>3.6 && !prompted){ emit('question'); prompted=true; }
      let u=0;
      if(s.endlessExit && crossing(old,butterfly,exit)>=0){
        s.road=[]; s.endlessExit=null; light(exit,true); return;
      }
      while(s.hoop && (u=crossing(old,butterfly,s.hoop,u))>=0) {
        const hit=s.road.shift();
        if(s.route===7) s.road.push(endless(arena,s.count+pending.length+5,mirror));
        light(hit,!s.road.length);
        if(s.custom) break;
      }
    }
    s.hint=ease((misses-1.62)/1.1);
  }
  const stroke=new Vector3(), lastStroke=new Vector3();
  let reconnect=false;
  function constrain(p) {
    p.x=clamp(p.x,arena.x-arena.w-.055,arena.right);
    p.y=clamp(p.y,arena.y-.214,arena.y+.214);
    p.z=clamp(p.z,arena.outset,arena.near);
    return p;
  }
  function choose() {
    const s=state;
    if(!tracked || s.phase<.25) return;
    // Only the medallion underneath a returning hand is locked.
    // Passing straight to another one works even on the smallest wall.
    let choice=null;
    for(const q of s.options) {
      const inside=crossing(butterfly,butterfly,q)>=0;
      if(q.armed && (inside || (!switched && crossing(old,butterfly,q)>=0))) {
        choice=q; break;
      }
      if(!inside) q.armed=true;
    }
    if(!choice) return;
    s.options=[]; s.preview=[];
    s.sky=(s.sky+1)%4;
    s.variation=random()<.05?3:random()<.23?1+Math.floor(random()*2):0;
    s.flower=s.sky===2 && random()<.56;
    if(choice===seed){
      enter('draw'); s.count=0; s.route=-1; s.custom=true; s.stars=[];
      lastStroke.copy(constrain(butterfly));
      drawing.reset(butterfly);
      reconnect=false; s.saved=false; s.cursor=0;
      emit('seed');
    } else start(choice===repeat?-1:s.nextRoute,choice===repeat);
  }

  function build(dt) {
    const s=state;
    if(!tracked || switched) reconnect=true;
    constrain(stroke.copy(guide));
    if(reconnect && tracked && stroke.distanceTo(lastStroke)<.084) reconnect=false;
    s.reconnect=reconnect;
    if(reconnect){ butterfly.copy(lastStroke); return; }
    butterfly.copy(stroke);
    lastStroke.copy(stroke);
    const n=drawing.rings.length;
    if(drawing.draw(stroke,dt)) {
      s.saved=true;
      enter('rewind'); emit('release');
    } else if(drawing.rings.length>n) emit('drop');
  }
  function race(dt) {
    const s=state;
    if(s.mode==='rewind') {
      const u=ease(s.phase/1.06);
      butterfly.lerpVectors(takeoff,drawing.points[0],u);
      butterfly.y+=.108*Math.sin(Math.PI*u);
      if(u>=1){
        enter('race'); emit('catch');
        s.cursor=0; s.road=copyDrawing(); s.hoop=s.road[0];
        finished=false;
      }
    } else {
      s.cursor=Math.min(drawing.length,s.cursor+dt*22);
      drawing.sample(s.cursor,butterfly);
      while(s.hoop && s.cursor>=s.hoop.index){
        const hit=s.road.shift();
        light(hit,!s.road.length);
      }
    }
  }

  function festival(t,eyeZ,eyeX,eyeY) {
    const a=TAU*(t-1.68)/3.48, r=ease((t-1.01)/.98);
    state.beat=ease(t/.18)*(1-ease((t-.53)/.27));
    state.plunge=ease((t-.57)/.6)*(1-ease((t-1.21)/.52));
    const kind=state.finale;
    let x=Math.sin(a), y=.79*Math.sin(2*a);
    if(kind==='heart') { x=heartX(a); y=heartY(a); }
    if(kind==='spirits') { y=Math.cos(a); }
    if(kind==='aurora') { y=.58*Math.cos(a*3)-.24*Math.sin(a); }
    if(kind==='bubble') {
      x*=.44; y=.49*Math.sin(2*a)+.144*Math.sin(9*a);
      if(t>4.68 && !state.popped) { state.popped=true; emit('pop'); }
    }
    // Scale into the depth of the kingdom. Use the viewing angle at the
    // start of the dive, never drive the wall or camera with the player.
    if(!burstIndex) {
      anchor.set(clamp(eyeX/Math.max(.4,eyeZ),-.28,.28),clamp(eyeY/Math.max(.4,eyeZ),-.49,.49),0);
      burstIndex=1; emit('hush');
    }
    const dive=ease((t-.53)/.72);
    if(t>=1.22 && !state.raised) {emit('coronation'); state.raised=true;}
    const depth=.23*dive+r*(1.16+.38*Math.cos(a+.92))+.72*state.plunge;
    const span=Math.min(width*.87,1.04), rise=Math.min(height*.57,.53);
    aim.set(launchSide*x*span*r-anchor.x*depth, y*rise*r-anchor.y*depth,-depth);
    aim.y+=rise*(.061*(1-dive)-1.78*state.plunge);
    aim.lerp(takeoff,1-dive);
    state.regal=r;
    state.opacity=(1-ease((t-5.17)/.75))*(1-ease((state.plunge-.42)/.51));
    if(t>1.63+(burstIndex-1)*.55 && burstIndex<=7) { emit('bloom'); burstIndex++; }
    if(t>5.14 && burstIndex===8) { emit('scatter'); burstIndex++; }
    if(t>6.12) { enter('return'); emit('gather'); state.regal=0; state.raised=false; }
  }

  function homecoming() {
    const s=state;
    if(tracked){
      aim.copy(palm); aim.y+=.071*scale;
      // Compare against the same safe target used by the spring.
      aim.z=Math.min(s.ceiling,aim.z-.037);
    } else {
      aim.set(arena.x,arena.y-.052,arena.z-.03);
    }
    if(s.mode==='return') {
      s.opacity=ease((s.phase-.62)/.74);
      if(s.phase>1.51 && tracked && pos.distanceTo(aim)<.102) {
        enter('sniff'); emit('sniff');
      }
    } else if(s.mode==='sniff' && s.phase>.89) {
      enter('sneeze'); s.sneeze=1; emit('sneeze');
    } else if(s.mode==='sneeze') {
      if(s.phase>.49 && !s.giggled) { s.giggled=true; emit('giggle'); }
      if(s.phase>1.58) { s.giggled=false; enter('perch'); }
    } else if(s.mode==='perch') choose();
  }

  function step(deltaTime,hands=[],touches=[],eyeZ=.8,eyeX=0,eyeY=.22) {
    const dt=clamp(deltaTime||0,0,.05), s=state;
    events.length=0;
    s.time+=dt; s.phase+=dt;
    s.sneeze=Math.max(0,s.sneeze-dt*2.5);
    s.flash=Math.max(0,s.flash-dt*2.3);
    const t=s.time;
    eyeZ=Number.isFinite(eyeZ)?eyeZ:.39;
    s.ceiling=clamp(eyeZ-.31,-.26,2.35);
    input(dt,hands,touches,eyeZ,eyeY);
    if(!joined && tracked) offset=clamp(.72*(guide.z-eyeZ+.462),-.074,.067);
    layout(dt,eyeX,eyeY,eyeZ);
    if(!joined && tracked && s.ceiling>.088){
      joined=true; since=t;
      takeoff.copy(butterfly);
      start(0);
    }
    s.opening=joined?ease((t-since)/.56):0;
    s.arrival=joined?ease((t-since)/.46):0;
    old.copy(butterfly);
    if(!joined){
      aim.copy(nest);
      aim.y+=.005*Math.cos(t*3.3);
      const u=ease(t/1.37);
      butterfly.set(arena.x+.055*Math.sin(t*2.31),arena.y+.026*Math.cos(3.2*t),arena.z);
      butterfly.lerp(nest,1-u); butterfly.z+=.096*(1-u);
    } else if(s.mode==='festival') {
      festival(s.phase,eyeZ,eyeX,eyeY);
      butterfly.copy(aim);
    } else {
      butterfly.copy(guide);
      if(s.arrival<1) {
        butterfly.lerp(takeoff,1-s.arrival);
        butterfly.y+=.085*Math.sin(Math.PI*s.arrival);
      }
      if(s.mode==='return' || s.mode==='sneeze' || s.mode==='sniff' || s.mode==='perch') {
        if(s.mode==='return') butterfly.lerp(takeoff,1-ease(s.phase/1.11));
        homecoming();
      } else {
        if(s.mode==='draw') build(dt);
        else if(s.mode==='rewind' || s.mode==='race') race(dt);
        else steer(dt);
        follow(butterfly,t,aim,switched && (s.mode==='follow'||s.mode==='draw'));
        // Keep the face above the wing tips in the player's sightline.
        // The snout reaches the insect and the mane stays behind it.
        const unit=.059*scale*s.size;
        aim.y+=unit*(.57+.13*Math.sin(t*3.24)*s.still);
        aim.z-=unit*1.19;
        if(s.arrival<1) aim.lerp(nest,1-ease((t-since-.085)/.44));
        collect();
      }
    }
    const big=s.mode==='festival';
    const flying=s.mode==='follow'||s.mode==='draw'||s.mode==='rewind'||s.mode==='race';
    const returning=joined && !big && !flying;
    aim.z=Math.min(aim.z,s.ceiling);
    butterfly.z=Math.min(butterfly.z,s.ceiling);
    const rate=big?19:flying?32:s.mode==='idle'?7:17;
    const steps=Math.max(1,Math.ceil(dt*144)), h=dt/steps;
    for(let i=0;i<steps;i++) {
      delta.subVectors(aim,pos);
      vel.addScaledVector(delta,h*rate*rate).multiplyScalar(1/(1+1.88*rate*h));
      vel.clampLength(0,big?4.1:2.35);
      pos.addScaledVector(vel,h);
    }
    pos.z=Math.min(pos.z,s.ceiling);
    if(big && s.regal>.32) pos.z=Math.min(pos.z,-.45);
    const total=s.custom?drawing.rings.length:s.total??7;
    const growth=returning?0:big?7:Math.min(7,7*s.count/total);
    s.growth+=(growth-s.growth)*damp(returning?5.2:6.3,dt);
    const size=big?1.23+2.69*s.regal:returning ? .72:joined ? .78+.05*s.growth:1;
    s.size+=(size-s.size)*damp(returning?7:4.3,dt);
    s.still=ease((still-.36)/.72);
    moving+=(vel.length()-moving)*damp(6,dt);
    s.tilt+=((s.still*.28+.071*Math.sin(t*2.8)-clamp(vel.x*.33,-.68,.68))-s.tilt)*damp(7,dt);
    react(dt,second,touches,still,moving);
    return s;
  }
  return {state,step};
}
