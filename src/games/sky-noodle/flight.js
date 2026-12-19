import { Vector3 } from '@iwsdk/core';
import { airspace, blocked, bore, passes, side, start } from './courses.js';
import { handGrace, pilotInput, steering, speedLimit } from './steering.js';
import { race } from './race.js';
import { ringAssist } from './assist.js';
import { hybrid } from './hybrid.js';
import { showcase, hybridTrack, finishDuration } from './tracks.js';
import { playground, protect } from './room.js';

export const TAU=2*Math.PI;
export const crest=s=>s.struck?(s.time-s.struck.hit)*2.05:-1;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const ease=v=>{ v=clamp(v,0,1); return v*v*(3-2*v); };
export const damp=(rate,dt)=>1-Math.exp(-rate*dt);

export function createFlight(width,height,random=Math.random,{mode='relative',track,glass=-.018,storage}={}) {
  const absolute=mode==='hybrid';
  track??=absolute?hybridTrack:showcase;
  const space=airspace(width,height,glass,track), {gates,scale}=space;
  const input=pilotInput(!absolute), room=playground(width,height,space);
  const steer=absolute?hybrid(width,height,glass):steering(width);
  const offset=new Vector3(), assisted=new Vector3();
  let linking=absolute;
  const fallback={x0:-width*.5-1.5,x1:width*.5+1.5,z1:3.5,floorY:-1.4,ceilY:1.2};
  const eye=new Vector3(0,.22,.8), prev=new Vector3(), delta=new Vector3();
  const command=new Vector3(), waypoint=new Vector3(), nextPilot=new Vector3();
  const forecast=new Vector3(), crossing=new Vector3();
  const portal={point:new Vector3(),direction:0,time:-1};
  let press=0, armed=false, rebase=0;
  const pos=space.toWorld(start,new Vector3()), vel=new Vector3();
  const events=[];
  const s={
    mode:'idle',flightMode:mode,perch:steer.perch,time:0,phase:0, hand:null, palm:new Vector3(), pilot:start.clone(),
    controller:false,press:0,recalling:false,
    pos,vel,scale,eye,aim:pos.clone(),ceiling:fallback.z1, gates,hoop:gates[0],direction:0,count:0,lap:0,
    events,portal,struck:null,approach:0,flash:0,sky:track.world,growth:0,tilt:0,opening:0,blink:0,
    joy:0,wave:0,sneeze:0,paddle:0,still:1,search:0,ink:0,
    lost:0,hint:0,wind:0,royal:0,celebration:0,variation:0,
  };
  const run=race(s,track,space,storage);
  const finishFrom=new Vector3(), perch=new Vector3();
  let flying=false, waiting=0, roll=0, wake=0, nextBlink=1.63;
  let nudge=false, quiet=0, sneezeAt=Infinity, lastSide=0, paneSide=0;

  function pass(q) {
    if(!s.direction) s.direction=q.index===0?1:-1;
    // Reward head placement at the actual plane intersection. Every
    // clean crossing counts, with a richer response near the centre.
    const miss=q.contact.distanceTo(q.center)/q.radius;
    q.precision=1-ease((miss-.24)/.68);
    q.hit=s.time;
    // Both faces count, including a reversal after missing the opening.
    q.stream=side(prev,q)<0?1:-1;
    s.struck=q;
    s.approach=0;
    s.flash=1;
    events.push('ring');
    run.hit(q);
    s.count++;
    if(s.count===gates.length) {
      s.count=0; s.lap++;
      s.celebration=1; sneezeAt=s.time+.52;
      s.runState='finish';
      finishFrom.copy(pos);
      events.push('lap');
    }
    s.hoop=gates[(q.index+s.direction+gates.length)%gates.length];
    lastSide=0; waiting=0; nudge=false;
  }

  function anchor() {
    space.toPilot(pos,s.pilot);
    if(absolute){
      linking=true;
      steer.align(s.palm,space.eye,s.hand);
      steer.destination(s.palm,space.eye,s.aim);
    }
    else steer.reset(s.palm,s.pilot);
    offset.setScalar(0);
    paneSide=0;
    s.aim.copy(pos); vel.setScalar(0); lastSide=0;
  }

  // A short bow in the room, then a glide home. Keep the last gate
  // inert while the player rests or chooses a fresh starting pose.
  function finish(dt,area) {
    s.finishAge+=dt;
    const age=s.finishAge;
    prev.copy(pos);
    const rise=ease(age/.86), back=ease((age-2.34)/(finishDuration-2.34));
    perch.set(clamp(eye.x-.105*scale,-width*.31,width*.31),
      clamp(eye.y-.112*scale+.012*Math.sin(age*5),-.32*height,.33*height),
      Math.min(area.z1-.09,Math.max(glass+.03,eye.z-.55)));
    pos.lerpVectors(finishFrom,perch,rise);
    pos.y+=.057*scale*Math.sin(rise*Math.PI);
    space.toWorld(start,s.aim);
    pos.lerp(s.aim,back);
    protect(pos,eye);
    space.toPilot(pos,s.pilot);
    vel.lerp(delta.subVectors(pos,prev).multiplyScalar(1/dt).clampLength(0,1.7),damp(16,dt));
    if(age<finishDuration)return;
    run.reset();
    s.struck=null;s.hoop=gates[0];s.direction=0;
    s.approach=s.celebration=s.press=0;
    armed=false;press=rebase=waiting=0;nudge=false;
    anchor();
  }

  // During a short hand interruption use only the last confirmed
  // destination. Never extrapolate, cross a gate or traverse the pane.
  function bridge(dt,age,allowed) {
    offset.setScalar(0);
    if(age>handGrace || !allowed || vel.lengthSq()<.01) {
      vel.setScalar(0); s.aim.copy(pos);
      return;
    }
    room.route(pos,s.aim,waypoint,eye,false);
    delta.subVectors(waypoint,pos).clampLength(0,.36*dt*(1-age/handGrace));
    waypoint.copy(pos).add(delta);
    if((pos.z-glass)*(waypoint.z-glass)>0 && !passes(pos,waypoint,s.hoop) &&
       !(s.hoop.shortcut && passes(pos,waypoint,s.hoop.shortcut)) && !protect(waypoint,eye)){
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
      armed=false; press=0; s.press=0;
      rebase=0; s.recalling=false;
      anchor();
      return;
    }
    if(control.pending && !s.recalling) {
      bridge(dt,control.held,!changed && !rebase);
      return;
    }
    // A pinch or trigger holds Pip while the player repositions their
    // hand. A longer hold calls him home without changing the course.
    if(control.pressed && !s.recalling) {
      press=control.held-dt; armed=true;
    }
    if(armed && control.down) {
      press+=dt; s.press=clamp(press/.85,0,1);
      if(s.press===1){
        armed=false; s.recalling=true; events.push('recall');
        if(s.runState==='running')s.recalls++;
      }
    }
    if(control.released){
      armed=false; s.press=0;
      // Allow the fingers to open before taking the new reference.
      rebase=s.time+.105;
    }
    if(!s.recalling && (control.down || rebase)) {
      offset.setScalar(0);vel.setScalar(0); s.aim.copy(pos);
      if(!control.down && s.time>=rebase){anchor();rebase=0;}
      return;
    }
    if(s.recalling)space.toWorld(start,s.aim);
    else if(absolute){
      steer.destination(control.palm,space.eye,s.aim);
      room.target(space.toPilot(s.aim,command),s.aim,area,true);
    }else room.target(steer.destination(control.palm,command),s.aim,area);
    prev.copy(pos);
    if(!s.recalling && !control.pending && !control.down && !changed && !linking){
      // Keep the unmodified hand command for the next frame and for
      // tracking gaps. A correction never moves the hand reference.
      ringAssist(pos,vel,s.aim,s.hoop,dt,assisted,offset,glass);
      offset.subVectors(assisted,s.aim);
    }else{
      offset.setScalar(0);assisted.copy(s.aim);
    }
    room.route(pos,assisted,waypoint,eye,s.recalling);
    if(absolute){
      // World-space following avoids building up pilot-space debt.
      // Snap only sub-millimetre remnants, including routed lip stops.
      delta.subVectors(waypoint,pos);
      if(delta.lengthSq()<1e-8)pos.copy(waypoint);
      else pos.add(delta.multiplyScalar(damp(78,dt)).clampLength(0,12*dt));
      space.toPilot(pos,s.pilot);
    }else followRelative(dt,control);
    const guarded=protect(pos,eye);
    if(guarded)space.toPilot(pos,s.pilot);
    delta.subVectors(pos,prev);
    vel.lerp(delta.multiplyScalar(1/dt).clampLength(0,2.55),damp(22,dt));
    if(linking){
      // A new palm may be anywhere in the room. Fly to it without
      // awarding a gate along the way or triggering the glass cue.
      if(pos.distanceToSquared(s.aim)<.026**2 || room.guard!==null)linking=false;
      return;
    }
    if(s.recalling){
      if(pos.distanceToSquared(s.aim)<1e-8){
        s.recalling=false; anchor(); wake=s.time;
      }
      return;
    }
    if(changed || guarded){paneSide=0;return;}
    crossPane();
    if(!absolute && !s.direction)s.hoop=pos.z>glass+.028?gates.at(-1):gates[0];
    score(dt);
  }

  function followRelative(dt,control) {
    if(!s.recalling)steer.boundary(control.palm,room.limits,room.guard);
    // Follow in pilot coordinates. In the deep sky, measuring the cap
    // in world metres would leave Pip catching up long after a turn.
    space.toPilot(waypoint,nextPilot);
    const step=delta.subVectors(nextPilot,s.pilot);
    // Apply the limit to motion only. A short burst of extra follow
    // speed in the tapered sky keeps the nose close to the palm.
    const deep=ease((-s.pilot.z-.49)/.16);
    const distance=step.length();
    const limit=s.recalling?1.9:speedLimit+.29*deep;
    const follow=s.recalling?1:damp(86+65*clamp(distance/.055,0,1),dt);
    step.multiplyScalar(follow).clampLength(0,limit*dt);
    s.pilot.add(step);
    if(s.pilot.distanceToSquared(nextPilot)<1e-10)s.pilot.copy(nextPilot);
    space.toWorld(s.pilot,pos);
    // A distant launch can stretch even the room rings. Limit the
    // actual depth change there, after projection, in metres per second.
    if(!s.recalling && pos.z>glass && Math.abs(pos.z-prev.z)>1.95*dt) {
      pos.z=prev.z+Math.sign(pos.z-prev.z)*1.95*dt;
      space.toPilot(pos,s.pilot);
    }
  }

  function score(dt){
    run.collect(prev,pos);
    const q=s.hoop, d=side(pos,q), ruby=s.direction>0 && q.shortcut;
    if(ruby && passes(prev,pos,ruby,ruby.contact))pass(ruby);
    else if(passes(prev,pos,q,q.contact)){
      if(blocked(q,q.contact)){
        if(s.time-s.bonk>.24){
          s.bonk=s.time;s.bonks++;events.push('bonk');
        }
        s.approach=0;
        waiting=2.2;
      }else pass(q);
    }else {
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
    const horizon=.38;
    const normalSpeed=vel.dot(gate.normal);
    const eta=Math.abs(normalSpeed)>.025?-d/normalSpeed:-1;
    let closing=0;
    if(s.runState!=='finish' && control && !control.down && !s.recalling && eta>0 && eta<horizon){
      forecast.copy(pos).addScaledVector(vel,eta);
      const miss=forecast.distanceTo(gate.center)/(gate.radius*bore);
      if(!blocked(gate,forecast))closing=(1-eta/horizon)*ease((1.14-miss)/.38);
    }
    s.approach+=(closing-s.approach)*damp(closing>s.approach?22:13,dt);
    quiet=speed>.069?0:quiet+dt;
    s.still+=(ease((quiet-.04)/.43)-s.still)*damp(10,dt);
    s.search=flying && !control?ease((s.lost-.27)*2):0;
    s.wave=flying?ease((t-wake)*4)*ease((1.16-t+wake)*3):.35*(1+Math.sin(4*t));
    s.hint=ease((waiting-.82)/1.53);
    if(waiting>4.1 && !nudge){ events.push('question'); nudge=true; }
    s.opening=flying?ease((t-wake)*2.4):0;
    s.joy=Math.max(s.flash,.61*s.celebration,s.wave*.47);
    if(t>nextBlink+.18)nextBlink=t+1.72+random()*2.82;
    const flinch=1-ease((t-s.bonk)/.29);
    s.blink=Math.max(flinch,ease(s.sneeze*2),Math.sin(Math.PI*clamp((t-nextBlink)/.16,0,1)));
    s.paddle+=dt*(4.36+Math.min(7,speed*4.35)+s.joy*3.14);
    roll+=((control?.roll??0)-roll)*damp(8,dt);
    const bank=clamp(-.37*vel.x+roll*.46+.58*flinch,-.69,.69);
    s.tilt+=(bank+.125*s.still*Math.sin(t*2.68)-s.tilt)*damp(7,dt);
    s.wind+=(clamp(speed/1.23,0,1)-s.wind)*damp(7,dt);
    s.ink=.32+.58*s.wind+.10*s.flash;
    s.growth+=(6*(s.count/gates.length+.9*s.celebration)-s.growth)*damp(3.15,dt);
    const regal=s.stats.threeStarStreak>=2?1:Math.max(.67*s.celebration,.09*s.growth);
    s.royal+=(regal-s.royal)*damp(4,dt);
  }

  function step(deltaTime,hands=[],touches=[],eyeZ=.8,eyeX=0,eyeY=.22,area=fallback) {
    const dt=Number.isFinite(deltaTime)?clamp(deltaTime,0,.05):0;
    events.length=0;
    if(!dt)return s;
    const valid=Number.isFinite(eyeZ+eyeX+eyeY);
    if(valid)eye.set(eyeX,eyeY,eyeZ);
    s.time+=dt; s.phase+=dt;
    s.flash=Math.max(0,s.flash-dt*2.15);
    s.sneeze=Math.max(0,s.sneeze-dt*2.44);
    s.celebration=Math.max(0,s.celebration-dt*.35);
    if(s.time>=sneezeAt){ s.sneeze=1; sneezeAt=Infinity; events.push('sneeze'); }
    s.ceiling=area.z1;
    const control=input(valid && eye.z>.46?hands:[],eye,dt,s.recalling || rebase>0 || s.runState==='finish');
    s.hand=control?.id??null;
    s.lost=control?0:s.lost+dt;
    if(control){
      s.palm.copy(control.palm); s.controller=control.controller;
    }else {
      armed=false; s.press=0; s.recalling=false;
    }
    const mode=control?'flight':flying?'hover':'idle';
    if(s.mode!==mode){ s.mode=mode; s.phase=0; }
    if(!flying){
      space.place(eye.x,eye.y,eye.z);
      space.toWorld(start,pos);
      if(control){
        flying=true; wake=s.time;
        events.push('hello');
      }
    }
    // A lean can move a room hoop across Pip, never a sky hoop.
    // Keep real crossings of the fixed sky openings on those frames.
    const changed=space.fit(eye.z) && (pos.z>=glass || s.hoop.center.z>glass);
    if(protect(pos,eye)){
      space.toPilot(pos,s.pilot);
      if(control)control.reset=true;
    }
    if(s.runState==='finish')finish(dt,area);
    else {
      // A slow frame, a clutch, a recall or losing tracking still costs
      // real time. Keep the original integration limit for steering.
      run.advance(deltaTime);
      if(control)fly(dt,control,area,changed);
      else bridge(dt,s.lost,valid && eye.z>.46 && !s.controller && s.time-wake>.08 && !changed);
      run.sample();
    }
    expression(dt,control);
    return s;
  }
  return {state:s,step};
}
