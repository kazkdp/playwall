import { advanceView } from './vista.js';
import { Vector3 } from '@iwsdk/core';
import { airspace, bore, passes, side, start, separate, visibleGates } from './courses.js';
import { handGrace, pilotInput, steering, speedLimit } from './steering.js';
import { competition } from './race.js';
import { course, milestone, relayTime, stride, flightPace } from './circuit.js';
import { ringAssist } from './assist.js';
import { hyperStream } from './rush.js';
import { clearance, playground, protect } from './room.js';

export const TAU=2*Math.PI;
export const crest=s=>s.struck?(s.time-s.struck.hit)*2.05:-1;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const ease=v=>{ v=clamp(v,0,1); return v*v*(3-2*v); };
export const damp=(rate,dt)=>1-Math.exp(-rate*dt);

export function createFlight(width,height,random=Math.random,{glass=-.018,route,league=false,storage,mode=0,seed=0}={}) {
  if(league)route=course(seed);
  const space=airspace(width,height,glass,route), {gates,scale}=space;
  let input=pilotInput(league);
  const room=playground(width,height,space);
  const stream=hyperStream(space,width,height), rush=stream.state;
  const pace=league?flightPace:1;
  const steer=steering(width,pace);
  const assisted=new Vector3();
  const empty=[];
  const fallback={x0:-width*.5-1.5,x1:width*.5+1.5,z1:3.5,floorY:-1.4,ceilY:1.2,obstacles:empty};
  const eye=new Vector3(0,.22,.8), prev=new Vector3(), delta=new Vector3();
  const command=new Vector3(), waypoint=new Vector3(), nextPilot=new Vector3();
  const forecast=new Vector3(), crossing=new Vector3();
  const portal={point:new Vector3(),direction:0,time:-1};
  let armed=false, rebase=0;
  const pos=space.toWorld(start,new Vector3()), vel=new Vector3();
  const events=[];
  const s={
    mode:'idle',time:0,push:0,directionOfTravel:space.directionOfTravel,glass,pace,visible:3, hand:null, palm:new Vector3(), pilot:start.clone(),
    controller:false,press:0,adjusting:false,recalling:false,
    pos,vel,scale,eye,aim:pos.clone(),ceiling:fallback.z1,gates,rush,
    all:space.all.concat(rush.all),hoop:gates[0],count:0,lap:0,
    events,portal,struck:null,approach:0,flash:0,bolt:1,unroll:1,pop:0,arrival:0,snap:0,sky:0,growth:0,tilt:0,opening:0,blink:0,
    joy:0,flourish:0,wave:0,sneeze:0,paddle:0,still:1,search:0,ink:0,
    lost:0,hint:0,wind:0,royal:0,celebration:0,
  };
  const race=league?competition(route,space,mode,storage):null;
  const run=s.run=race?.state;
  s.launch=space.eye;
  if(run)s.sky=route.world(0);
  let flying=false, waiting=0, roll=0, wake=0, nextBlink=1.63;
  let nudge=false, quiet=0, sneezeAt=Infinity, lastSide=0, paneSide=0;

  function impact(q) {
    // Reward head placement at the actual plane intersection. Every
    // clean crossing counts, with a richer response near the centre.
    const miss=q.contact.distanceTo(q.center)/q.radius;
    q.precision=1-ease((miss-.24)/.68);
    q.hit=s.time;
    s.struck=q;
    s.bolt=s.unroll=q.tunnel || q.entry?1:0;
    s.pop=s.arrival=0;
    s.approach=0;
    s.flash=1;
    events.push('ring');
  }

  function pass(q) {
    // Both faces count, including a reversal after missing the opening.
    q.stream=side(prev,q)<0?1:-1;
    q.exit.subVectors(pos,prev).normalize();
    impact(q);
    race?.hit(s,q);
    if(run?.ended){
      s.bolt=s.unroll=1;s.celebration=1;
      sneezeAt=s.time+.72;
      return;
    }
    space.advance();
    s.hoop=gates[0];
    if(q.entry){
      sneezeAt=Infinity;armed=false;rebase=0;s.press=0;
      stream.begin(s);
    }else if(++s.count===milestone){
      s.count=0;s.lap++;
      if(!s.hoop.entry)s.sky=s.lap%4;
      s.celebration=1;sneezeAt=s.time+.52;
      events.push('lap');
    }
    if(run && !q.entry && s.count===4)events.push('landmark');
    lastSide=0; waiting=0; nudge=false;
  }

  function anchor(keepPane=false) {
    space.toPilot(pos,s.pilot);
    const front=space.pilotDepth(clamp(eye.z-glass-clearance,0,.5));
    steer.reset(s.palm,s.pilot,eye,front);
    if(!keepPane)paneSide=0;
    s.aim.copy(pos); vel.setScalar(0); lastSide=0;
  }

  // During a short hand interruption use only the last confirmed
  // destination. Never extrapolate, cross a gate or traverse the pane.
  function bridge(dt,age,allowed) {
    if(age>handGrace || !allowed || vel.lengthSq()<.01) {
      vel.setScalar(0); s.aim.copy(pos);
      return;
    }
    room.route(pos,s.aim,waypoint,eye,false);
    delta.subVectors(waypoint,pos).clampLength(0,.36*dt*pace*(1-age/handGrace));
    waypoint.copy(pos).add(delta);
    if((pos.z-glass)*(waypoint.z-glass)>0 && !passes(pos,waypoint,s.hoop) &&
       (!s.cut || !passes(pos,waypoint,s.cut)) && !protect(waypoint,eye)){
      pos.copy(waypoint);
      space.toPilot(pos,s.pilot);
    }
    vel.multiplyScalar(Math.exp(-18*dt));
  }

  function crossPane() {
    // Arm outside a narrow band so hover jitter and the initial launch
    // stay silent. Remember the actual intersection for the ripple.
    const a=prev.z-glass, b=pos.z-glass;
    if(a*b<=0 && a!==b)crossing.lerpVectors(prev,pos,a/(a-b));
    if(Math.abs(b)<.016)return;
    const sign=Math.sign(b);
    if(paneSide && sign!==paneSide && s.time-portal.time>.28){
      portal.point.copy(crossing);
      portal.direction=sign; portal.time=s.time;
      events.push('portal');
    }
    paneSide=sign;
  }

  function fly(dt,control,area,changed) {
    if(control.reset){
      armed=false; s.press=0;
      rebase=0; s.recalling=false;
      anchor();
      return;
    }
    if(control.pending && !s.recalling) {
      bridge(dt,control.held,!changed && !rebase);
      return;
    }
    // Moving the held hand commits to repositioning until release.
    // Only a stationary hold can call Pip home.
    if(control.pressed && !s.recalling)armed=true;
    if(armed && control.down) {
      s.adjusting=control.moved;
      s.press=s.adjusting?0:clamp(control.held/.85,0,1);
      if(s.press===1){
        armed=false; s.recalling=true; events.push('recall');
      }
    }
    if(control.released){
      armed=false; s.press=0;
      // Allow the fingers to open before taking the new reference.
      rebase=s.time+.105;
    }
    if(!s.recalling && (control.dropping || control.down || rebase)) {
      vel.setScalar(0); s.aim.copy(pos);
      if(rebase && !control.down && s.time>=rebase){anchor();rebase=0;}
      return;
    }
    if(s.recalling)space.toWorld(start,s.aim);
    else {
      steer.destination(control.palm,command,s.pilot);
      room.target(command,s.aim,area,steer.returning);
    }
    prev.copy(pos);
    if(!s.recalling && !control.down && !control.pending && !changed){
      // Keep the unmodified hand command for the next frame and for
      // tracking gaps. A correction never moves the hand reference.
      ringAssist(pos,vel,s.aim,s.hoop,glass,dt,assisted);
    }else{
      assisted.copy(s.aim);
    }
    room.route(pos,assisted,waypoint,eye,s.recalling);
    follow(dt,control);
    const guarded=protect(pos,eye);
    if(guarded)space.toPilot(pos,s.pilot);
    delta.subVectors(pos,prev);
    vel.lerp(delta.multiplyScalar(1/dt).clampLength(0,2.55),damp(22,dt));
    if(s.recalling){
      if(pos.distanceToSquared(s.aim)<1e-8){
        s.recalling=false; anchor(); wake=s.time;
      }
      return;
    }
    if(changed || guarded){paneSide=0;return;}
    crossPane();
    score(dt);
  }

  function follow(dt,control) {
    if(!s.recalling && !run?.ended)steer.boundary(control.palm,room.limits,room.guard,command.z);
    // Follow in pilot coordinates. In the deep sky, measuring the cap
    // in world metres would leave Pip catching up long after a turn.
    space.toPilot(waypoint,nextPilot);
    const step=delta.subVectors(nextPilot,s.pilot);
    // Apply the limit to motion only. A short burst of extra follow
    // speed in the tapered sky keeps the nose close to the palm.
    const deep=ease((-s.pilot.z-.49)/.16);
    const distance=step.length();
    // A diagonal room sweep used to split one speed allowance between
    // depth and steering. Give the longer shoulder arcs room to keep up.
    const wide=ease((Math.max(s.pilot.z,nextPilot.z)-.26)/.38);
    const homing=s.recalling || run?.ended;
    const limit=homing?1.9+1.55*wide:speedLimit+.29*deep+1.35*wide;
    const follow=homing?1:damp(86+65*clamp(distance/.055,0,1),dt);
    step.multiplyScalar(follow).clampLength(0,limit*pace*dt);
    s.pilot.add(step);
    if(s.pilot.distanceToSquared(nextPilot)<1e-10)s.pilot.copy(nextPilot);
    space.toWorld(s.pilot,pos);
    // The outer room projection amplifies both axes. Limit the actual
    // three-dimensional step on the way out AND back, preserving its
    // direction. A depth-only clamp lets the head bolt sideways.
    const inRoom=Math.max(pos.z,prev.z)>glass;
    if(!homing && (inRoom || league)){
      // Bound actual sky travel too. The far projection must never
      // turn a small hand movement into a jump across the landscape.
      const maxStep=(inRoom?1.95:4.2)*pace*dt;
      delta.subVectors(pos,prev);
      if(delta.lengthSq()>maxStep*maxStep){
        pos.copy(prev).add(delta.setLength(maxStep));
        space.toPilot(pos,s.pilot);
      }
    }
  }

  function score(dt){
    const q=s.hoop, d=side(pos,q);
    if(passes(prev,pos,q,q.contact))pass(q);
    else if(s.cut && passes(prev,pos,s.cut,s.cut.contact))pass(s.cut);
    else {
      if(Math.sign(d)!==Math.sign(lastSide) && lastSide && Math.abs(d)>.001) waiting=Math.max(waiting,2.2);
      if(d) lastSide=d;
      waiting+=dt;
    }
  }

  function expression(dt,control) {
    const speed=vel.length(), t=s.time;
    const gate=s.hoop, d=side(pos,gate);
    // Fade the prediction across the rim so a small wobble cannot
    // switch the pickup on and off. Only passes() can award a ring.
    const horizon=run?.timed ? .56 : .38;
    const normalSpeed=vel.dot(gate.normal);
    const eta=Math.abs(normalSpeed)>.025?-d/normalSpeed:-1;
    let closing=0;
    if(rush.active){
      const remaining=(pos.z-gate.center.z)/rush.speed;
      const miss=Math.hypot(s.pilot.x-gate.pilot.x,s.pilot.y-gate.pilot.y)/(.146*scale);
      closing=ease(1-remaining/horizon)*ease((1.14-miss)/.38);
    }else if(!run?.ended && !rush.breaking && control && !control.down && !s.recalling && eta>0 && eta<horizon){
      forecast.copy(pos).addScaledVector(vel,eta);
      const miss=forecast.distanceTo(gate.center)/(gate.radius*bore);
      closing=(1-eta/horizon)*ease((1.14-miss)/.38);
    }
    s.approach+=(closing-s.approach)*damp(closing>s.approach?22:13,dt);
    quiet=speed>.069?0:quiet+dt;
    s.still+=(ease((quiet-.04)/.43)-s.still)*damp(10,dt);
    s.search=flying && !control?ease((s.lost-.27)*2):0;
    s.wave=flying?ease((t-wake)*4)*ease((1.16-t+wake)*3):.35*(1+Math.sin(4*t));
    s.hint=ease((waiting-.82)/1.53);
    if(!run?.ended && waiting>4.1 && !nudge){ events.push('question'); nudge=true; }
    s.opening=flying?ease((t-wake)*2.4):0;
    s.joy=Math.max(s.flash,.61*s.celebration,s.wave*.47);
    if(t>nextBlink+.18)nextBlink=t+1.72+random()*2.82;
    const u=s.struck?clamp((t-s.struck.hit)/.16,0,1):1;
    s.snap=Math.sin(Math.PI*Math.sqrt(u))*(1-u*u);
    s.blink=Math.max(ease(s.sneeze*2),Math.sin(Math.PI*clamp((t-nextBlink)/.16,0,1)));
    s.paddle+=dt*pace*(4.36+Math.min(7,speed*4.35)+s.joy*3.14);
    roll+=((control?.roll??0)-roll)*damp(8,dt);
    const bank=clamp(-.37*vel.x+roll*.46,-.69,.69);
    s.tilt+=(bank+.125*s.still*Math.sin(t*2.68)-s.tilt)*damp(7,dt);
    s.wind+=(Math.max(rush.pose,clamp(speed/1.23,0,1))-s.wind)*damp(7,dt);
    const flow=run?.timed?Math.min(1,run.chain/3):0;
    s.ink=.32+.58*s.wind+.10*s.flash+.27*flow;
    s.flourish=Math.max(0,s.flourish-dt*1.36);
    if(events.includes('chain'))s.flourish=1;
    s.growth+=(Math.min(6,6*(s.count/milestone+s.celebration))-s.growth)*damp(3.15,dt);
    const regal=Math.max(.67*s.celebration,.09*s.growth);
    s.royal+=(regal-s.royal)*damp(4,dt);
  }

  let returnOnRecall=false;
  function tunnelHit(q){
    impact(q);
    race?.hit(s,q);
  }
  function restart(area){
    race.reset();
    // Keep the same calibration across retries after a modest lean.
    // A new stance or a changed scan still gets a fresh room fit.
    const ref=space.eye.distanceToSquared(eye)<.12**2?space.eye:eye;
    space.reset(ref.x,ref.y,ref.z,area);
    s.gates=gates;s.hoop=gates[0];s.sky=route.world(0);
    s.count=s.lap=s.press=s.approach=s.snap=s.celebration=0;
    s.bolt=s.unroll=1;s.struck=s.cut=null;
    s.recalling=s.adjusting=armed=nudge=false;
    lastSide=waiting=rebase=0;sneezeAt=Infinity;
    space.toWorld(start,pos);anchor();
    input=pilotInput(true);
    s.hand=null;flying=false;
    s.events.push('ready');
  }

  function result(dt,area){
    // Let the nose follow through the last opening in slow motion.
    // The headset, palm sampling and result dwell stay on real time.
    if(run.phase==='win' && run.age<.72){
      pos.addScaledVector(s.struck.exit,dt*pace*.67);
      space.toPilot(pos,s.pilot);
    }else if(run.age>1.05){
      prev.copy(pos);
      space.toWorld(start,s.aim);
      room.route(pos,s.aim,waypoint,eye,true);
      follow(dt);
      protect(pos,eye);
      space.toPilot(pos,s.pilot);
      vel.subVectors(pos,prev).multiplyScalar(1/dt).clampLength(0,1.5);
      if(run.age>3.7 && pos.distanceToSquared(s.aim)<1e-6)restart(area);
    }else vel.multiplyScalar(Math.exp(-14*dt));
  }

  function step(deltaTime,hands=empty,touches=empty,eyeZ=.8,eyeX=0,eyeY=.22,area=fallback) {
    const frame=Number.isFinite(deltaTime)?clamp(deltaTime,0,.05):0;
    events.length=0;
    if(!frame)return s;
    race?.advance(s,frame);
    const dt=s.effectStep=run?.phase==='win' && run.age<.72?frame*.18:frame;
    const valid=Number.isFinite(eyeZ+eyeX+eyeY);
    if(valid)eye.set(eyeX,eyeY,eyeZ);
    s.time+=dt;
    stream.advance(dt);
    // A new opening can score immediately, even before its visual
    // handoff finishes on a rapid double crossing.
    if(s.struck && !s.struck.tunnel && !s.struck.entry){
      const age=s.time-s.struck.hit;
      s.bolt=Math.min(1,age/relayTime);
      const u=clamp((age-relayTime)/.18,0,1);
      s.unroll=ease(u);
      s.pop=Math.sin(Math.PI*u);
      s.arrival=s.bolt===1?1-ease(u):0;
    }
    s.flash=Math.max(0,s.flash-dt*2.15);
    s.sneeze=Math.max(0,s.sneeze-dt*2.44);
    s.celebration=Math.max(0,s.celebration-dt*.35);
    if(s.time>=sneezeAt){ s.sneeze=1; sneezeAt=Infinity; events.push('sneeze'); }
    s.ceiling=area.z1;
    const sample=input(valid && eye.z>.46?hands:empty,eye,frame,s.recalling || rebase>0,rush);
    const control=sample?.resting?null:sample;
    s.adjusting=false;
    s.hand=control?.id??null;
    s.lost=control?0:s.lost+dt;
    if(control){
      s.palm.copy(control.palm); s.controller=control.controller;
    }else {
      armed=false; s.press=0; s.recalling=false;
    }
    s.mode=control?'flight':flying?'hover':'idle';
    if(!flying){
      space.place(eye.x,eye.y,eye.z,area);
      space.toWorld(start,pos);
      if(control){
        flying=true; wake=s.time;
        events.push('hello');
      }
    }
    // A lean can move a room hoop across Pip, never a sky hoop.
    // Keep real crossings of the fixed sky openings on those frames.
    const changed=space.fit(eye.z,area,eye.x,eye.y) && (pos.z>=glass || s.hoop.center.z>glass);
    if(run?.timed && space.wings.revision){
      run.changed=true;run.delta=null;run.best=0;
    }
    if(protect(pos,eye)){
      space.toPilot(pos,s.pilot);
      if(control)control.reset=true;
    }
    if(run?.ended){
      armed=false;s.press=0;s.recalling=false;
      result(dt,area);
    }else if(rush.active){
      prev.copy(pos);
      stream.race(s,prev,dt,control,tunnelHit);
      vel.lerp(delta.subVectors(pos,prev).multiplyScalar(1/dt),damp(22,dt));
      if(rush.breaking){paneSide=-1;s.sky=run?route.world(s.lap):s.lap%4;}
    }else if(rush.breaking){
      stream.breakout(s,dt);
      // Follow the current filtered palm throughout the exit. A missing
      // hand acquires a fresh neutral through the ordinary input reset.
      anchor(true);
    }else if(control)fly(dt,control,area,changed);
    else bridge(dt,s.lost,!sample?.resting && valid && eye.z>.46 && !s.controller && s.time-wake>.08 && !changed);
    if(run){
      if(run.phase==='free' && s.events.includes('recall'))returnOnRecall=true;
      if(returnOnRecall && !s.recalling){
        space.toWorld(start,command);
        if(pos.distanceToSquared(command)<1e-6)restart(area);
        returnOnRecall=false;
      }
      s.push=advanceView(s.push,glass-pos.z,frame);
      // The first bank teaches one clear line before introducing a fork.
      s.cut=rush.active || run.ended || (run.banked && !run.leg)?null:space.cut;
      if(!rush.active){
        const gold=gates[0];
        if(s.cut && (!separate(s.cut,gold,eye,s) || !separate(s.cut,gates[1],eye,s)))s.cut=null;
        const count=gold.entry?1:2;
        s.visible=visibleGates(gates,count,eye,s.cut,s);
      }
      for(const gate of gates)gate.finish=gate.entry && gate.index===run.legs*stride-1;
    }
    expression(dt,control);
    return s;
  }
  return {state:s,step};
}
