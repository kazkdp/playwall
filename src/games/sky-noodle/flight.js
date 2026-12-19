import { Vector3 } from '@iwsdk/core';
import { airspace, passes, side, start } from './courses.js';
import { pilotInput, steering, speedLimit } from './steering.js';
import { playground, protect } from './room.js';

export const TAU=2*Math.PI;
export const crest=s=>s.struck?(s.time-s.struck.hit)*2.05:-1;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const ease=v=>{ v=clamp(v,0,1); return v*v*(3-2*v); };
export const damp=(rate,dt)=>1-Math.exp(-rate*dt);
let visits=0;
export function nextVisit(){ return visits++%4; }

export function createFlight(width,height,random=Math.random,visit=0,glass=-.018) {
  const space=airspace(width,height,glass), {gates,scale}=space;
  const input=pilotInput(), steer=steering(width), room=playground(width,height,space);
  const fallback={x0:-width*.5-1.5,x1:width*.5+1.5,z1:3.5,floorY:-1.4,ceilY:1.2};
  const eye=new Vector3(0,.22,.8), prev=new Vector3(), delta=new Vector3();
  const lag=new Vector3(), command=new Vector3(), waypoint=new Vector3(), nextPilot=new Vector3();
  const forecast=new Vector3();
  let press=0, armed=false, rebase=0;
  const pos=space.toWorld(start,new Vector3()), vel=new Vector3();
  const events=[];
  const s={
    mode:'idle',time:0,phase:0, hand:null, palm:new Vector3(), pilot:start.clone(),
    controller:false,press:0,recalling:false,
    pos,vel,scale,eye,aim:pos.clone(),ceiling:fallback.z1, gates,hoop:gates[0],direction:0,count:0,lap:0,
    events,struck:null,approach:0,flash:0,sky:visit%4,growth:0,tilt:0,opening:0,blink:0,
    joy:0,wave:0,sneeze:0,paddle:0,still:1,search:0,ink:0,
    lost:0,hint:0,wind:0,royal:0,celebration:0,variation:0,
  };
  let flying=false, waiting=0, roll=0, wake=0, nextBlink=1.63;
  let nudge=false, quiet=0, sneezeAt=Infinity, lastSide=0;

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
    s.count++;
    if(s.count===gates.length) {
      s.count=0; s.lap++;
      s.celebration=1; sneezeAt=s.time+.52;
      s.sky=(s.sky+1)%4;
      s.variation=random()<.19?1+(s.lap%3):0;
      events.push('lap');
    }
    s.hoop=gates[(q.index+s.direction+gates.length)%gates.length];
    lastSide=0; waiting=0; nudge=false;
  }

  function anchor() {
    space.toPilot(pos,s.pilot);
    steer.reset(s.palm,s.pilot);
    lag.setScalar(0);
    s.aim.copy(pos); vel.setScalar(0); lastSide=0;
  }

  function fly(dt,control,area,changed) {
    if(control.reset){
      armed=false; press=0; s.press=0;
      rebase=0; s.recalling=false;
      anchor();
      return;
    }
    // A pinch or trigger holds Pip while the player repositions their
    // hand. A longer hold calls him home without changing the course.
    if(control.pressed && !s.recalling) {
      press=0; armed=true;
    }
    if(armed && control.down) {
      press+=dt; s.press=clamp(press/.85,0,1);
      if(s.press===1){
        armed=false; s.recalling=true; events.push('recall');
      }
    }
    if(control.released){
      armed=false; s.press=0;
      // Allow the fingers to open before taking the new reference.
      rebase=s.time+.105;
    }
    if(!s.recalling && (control.down || rebase)) {
      vel.setScalar(0); s.aim.copy(pos);
      if(!control.down && s.time>=rebase){anchor();rebase=0;}
      return;
    }
    if(s.recalling)space.toWorld(start,s.aim);
    else room.target(steer.destination(control.palm,command,s.pilot,lag,dt),s.aim,area);
    prev.copy(pos);
    room.route(pos,s.aim,waypoint,eye,s.recalling);
    // Follow in pilot coordinates. In the deep sky, measuring the cap
    // in world metres would leave Pip catching up long after a turn.
    space.toPilot(waypoint,nextPilot);
    const step=delta.subVectors(nextPilot,s.pilot);
    // Keep the launch and the pull back responsive. Cap the outward
    // sweep before the sky reaches its full 5.6x depth expansion.
    const deep=ease((-s.pilot.z-.49)/.06);
    const distance=step.length();
    const returning=clamp(step.z/Math.max(.001,distance),0,1);
    const limit=s.recalling?1.9:speedLimit-deep*(.72-.40*returning);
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
    const guarded=protect(pos,eye);
    if(guarded)space.toPilot(pos,s.pilot);
    // A detour around the viewer or the window lip must finish even
    // when the player has already stopped moving the hand.
    if(guarded || !waypoint.equals(s.aim) || s.aim.z>=eye.z-.035)lag.setScalar(0);
    else {
      lag.subVectors(nextPilot,s.pilot);
      // Only the deep projection magnifies lateral lag. Preserve
      // full side reach around the shoulders and beside the pane.
      if(!deep)lag.x=lag.y=0;
    }
    delta.subVectors(pos,prev);
    vel.lerp(delta.multiplyScalar(1/dt).clampLength(0,2.55),damp(22,dt));
    if(s.recalling){
      if(pos.distanceToSquared(s.aim)<1e-8){
        s.recalling=false; anchor(); wake=s.time;
      }
      return;
    }
    if(changed || guarded)return;
    if(!s.direction)s.hoop=pos.z>glass+.028?gates.at(-1):gates[0];
    const q=s.hoop, d=side(pos,q);
    if(passes(prev,pos,q,q.contact)) pass(q);
    else {
      if(Math.sign(d)!==Math.sign(lastSide) && lastSide && Math.abs(d)>.001) waiting=Math.max(waiting,2.2);
      if(d) lastSide=d;
      waiting+=dt;
    }
  }

  function expression(dt,control) {
    const speed=vel.length(), t=s.time;
    const gate=s.hoop, d=side(pos,gate);
    // Test the projected path against the same two-sided opening used
    // for scoring. This drives light and sound only, never steering.
    const horizon=.38;
    forecast.copy(pos).addScaledVector(vel,horizon);
    const incoming=control && !control.down && !s.recalling && speed>.06 &&
      passes(pos,forecast,gate);
    const closing=incoming?1-clamp(-d/(horizon*vel.dot(gate.normal)),0,1):0;
    s.approach+=(closing-s.approach)*damp(incoming?26:40,dt);
    quiet=speed>.069?0:quiet+dt;
    s.still+=(ease((quiet-.04)/.43)-s.still)*damp(10,dt);
    s.search=flying && !control?ease((s.lost-.27)*2):0;
    s.wave=flying?ease((t-wake)*4)*ease((1.16-t+wake)*3):.35*(1+Math.sin(4*t));
    s.hint=ease((waiting-.82)/1.53);
    if(waiting>4.1 && !nudge){ events.push('question'); nudge=true; }
    s.opening=flying?ease((t-wake)*2.4):0;
    s.joy=Math.max(s.flash,.61*s.celebration,s.wave*.47);
    if(t>nextBlink+.18)nextBlink=t+1.72+random()*2.82;
    s.blink=Math.max(ease(s.sneeze*2),Math.sin(Math.PI*clamp((t-nextBlink)/.16,0,1)));
    s.paddle+=dt*(4.36+Math.min(7,speed*4.35)+s.joy*3.14);
    roll+=((control?.roll??0)-roll)*damp(8,dt);
    const bank=clamp(-.37*vel.x+roll*.46,-.69,.69);
    s.tilt+=(bank+.125*s.still*Math.sin(t*2.68)-s.tilt)*damp(7,dt);
    s.wind+=(clamp(speed/1.23,0,1)-s.wind)*damp(7,dt);
    s.ink=.32+.58*s.wind+.10*s.flash;
    s.growth+=(6*(s.count/gates.length+.9*s.celebration)-s.growth)*damp(3.15,dt);
    s.royal=Math.max(.67*s.celebration,.09*s.growth);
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
    const control=input(valid && eye.z>.46?hands:[],eye,dt,s.recalling || rebase>0);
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
    // If the viewer leans into the course, shorten just the room end.
    // Reprojection and hand reacquisition must never count as a pass.
    const changed=space.fit(eye.z);
    if(protect(pos,eye)){
      space.toPilot(pos,s.pilot);
      if(control)control.reset=true;
    }
    if(control) fly(dt,control,area,changed);
    else { vel.setScalar(0); s.aim.copy(pos); }
    expression(dt,control);
    return s;
  }
  return {state:s,step};
}
