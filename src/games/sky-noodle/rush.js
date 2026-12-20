import { Vector3 } from '@iwsdk/core';
import { gateSlot, visibleGates } from './courses.js';
import { exitDistance, flightPace as pace } from './circuit.js';
import { ringAssist } from './assist.js';

export const rushSeconds=8/pace, breakoutSeconds=.35/pace, tunnelCount=15, visibleRings=4;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
function smooth(x){ x=clamp(x,0,1);return x*x*(3-2*x); }

// Index along the distant train. The last opening always arrives at
// the end of the weave, including when the player misses the entire sequence.
const rate=1.4*pace, accel=(tunnelCount/rushSeconds-rate)/rushSeconds;
const arrivals=Array.from({length:tunnelCount},(_,i)=>
  2*(i+1)/(Math.sqrt(rate*rate+4*accel*(i+1))+rate));

const bankGain=2.55*pace, climbGain=2.32*pace;
export function hyperStream(space,width,height){
  const {glass,scale}=space;
  const lock=glass-1, depth=space.pilotDepth(-1);
  const spanX=Math.min(width*.256,.274),spanY=Math.min(height*.227,.155);
  const limitX=Math.min(width*.5-.08*scale,spanX*1.55);
  const limitY=Math.min(height*.5-.08*scale,spanY*1.53);
  const origin=new Vector3(),offset=new Vector3(),command=new Vector3();
  const plane=gateSlot(),relative=new Vector3(),flow=new Vector3(),assisted=new Vector3();
  const takeoff=new Vector3(),landing=new Vector3(),landingPilot=new Vector3();
  const axis=new Vector3();
  const all=Array.from({length:visibleRings+2},gateSlot);
  const gates=all.slice(0,visibleRings);
  const r={
    active:false,breaking:false,elapsed:0,exitAge:0,passed:0,hits:0,streak:0,
    speed:0,scroll:0,travel:0,pose:0,energy:0,burst:0,visible:0,gates,all,axis,
  };
  let entryDepth=0,free=false,dir=1;
  // The curve is in the same projected window coordinates as ordinary
  // flight. Each gate moves straight down the calibrated sight line.
  function layout(eye){
    const progress=r.elapsed*(rate+accel*r.elapsed);
    r.visible=Math.min(visibleRings,tunnelCount-r.passed);
    for(let i=0;i<r.visible;i++){
      const j=r.passed+i, q=gates[i]=all[j%all.length];
      if(q.index!==j){
        q.index=j;q.hit=-10;q.tailPending=false;q.tunnel=true;
        q.normal.set(0,0,-1);q.right.set(-1,0,0);q.up.set(0,1,0);
        // One turn in view. Enter and leave through the centre, with
        // a quarter turn per beat and a slight roll through each bank.
        const angle=(j-1)*Math.PI/2+.16*Math.sin(j*.63);
        if(j===0 || j===tunnelCount-1)q.pilot.set(0,0,depth);
        else q.pilot.set(dir*spanX*Math.cos(angle),spanY*Math.sin(angle),depth);
        q.radius=plane.radius;
        q.arm=1.78;
      }
      // In the distance keep two metres between hoops. Blend to the
      // earned closing speed near Pip without jumping the other rings.
      const eta=Math.max(0,arrivals[j]-r.elapsed);
      const distance=eta*r.speed+(2*(j+1-progress)-eta*r.speed)*smooth(eta/1.9);
      // Keep the upcoming bend visible instead of bunching the
      // whole train at the vanishing point.
      const fan=1+.88*distance/(space.eye.z-lock);
      command.set(q.pilot.x*fan,q.pilot.y*fan,depth);
      space.toWorld(command,q.center).addScaledVector(axis,distance);
    }
    r.visible=visibleGates(gates,r.visible,eye);
  }

  function begin(s){
    r.active=true;r.elapsed=r.passed=r.hits=r.streak=r.travel=0;
    r.speed=2.95*pace;r.energy=r.pose=r.burst=0;
    for(let i=0;i<all.length;i++){all[i].index=-1;all[i].hit=-10;}
    dir=s.lap%2?1:-1;
    entryDepth=s.pilot.z;
    origin.copy(s.palm);offset.copy(s.pilot);free=true;
    space.toWorld(command.set(0,0,depth),axis);
    axis.z=-1;
    plane.radius=.146*scale*space.skyScale*(1+1/(space.eye.z-glass));
    plane.normal.set(0,0,-1);
    layout(s.eye);
    s.gates=gates;s.hoop=gates[0];
    s.events.push('rush');
  }

  function weave(s,dt,control){
    const q=gates[0], p=s.pilot;
    const steering=control && !control.down && !control.pending && !control.dropping;
    if(!steering || control.reset || !free){
      origin.copy(s.palm);offset.copy(p);
    }
    free=!!steering;
    const x=offset.x+(s.palm.x-origin.x)*bankGain;
    const y=offset.y+(s.palm.y-origin.y)*climbGain;
    command.set(clamp(x,-limitX,limitX),clamp(y,-limitY,limitY),depth);
    // Slide at a real edge so even a small reversal responds immediately.
    origin.x+=(x-command.x)/bankGain;origin.y+=(y-command.y)/climbGain;
    space.toWorld(command,s.aim);
    space.toWorld(q.pilot,plane.center);
    const eta=arrivals[q.index]-r.elapsed;
    if(steering && Math.hypot(s.vel.x,s.vel.y)>.08 && eta>0 && eta<.42){
      // In the gate's moving frame, the closing velocity is the world
      // speed. Keep the nudge entirely in XY, independent of palm depth.
      relative.copy(s.pos);relative.z=lock+eta*r.speed;
      flow.set(s.vel.x,s.vel.y,-r.speed);
      ringAssist(relative,flow,s.aim,plane,glass,dt,assisted);
      space.toPilot(assisted,command);
    }
    const distance=Math.hypot(command.x-p.x,command.y-p.y);
    const follow=Math.min(1-Math.exp(-46*pace*dt),1.54*pace*dt/Math.max(distance,.0001));
    p.x+=(command.x-p.x)*follow;p.y+=(command.y-p.y)*follow;
    p.z=entryDepth+(depth-entryDepth)*smooth(r.elapsed*pace/.32);
    space.toWorld(p,s.pos);
    if(r.elapsed*pace>=.32)s.pos.z=lock; // Exact plane after the inverse projection.
    return steering && !control.reset;
  }

  function race(s,prev,dt,control,hit){
    const was=r.elapsed;
    r.elapsed=Math.min(rushSeconds,r.elapsed+dt);
    r.pose=smooth(r.elapsed*pace/.30);
    r.energy=r.pose*(.52+.48*r.hits/tunnelCount);
    const steering=weave(s,dt,control);
    const q=gates[0], at=arrivals[r.passed];
    if(r.elapsed+1e-9>=at){
      // Interpolate at the actual crossing instant, including slow
      // frames. A miss simply retires the slot, never a second chance.
      q.center.copy(plane.center);
      q.contact.lerpVectors(prev,s.pos,clamp((at-was)/dt,0,1));
      q.contact.z=lock;
      if(steering && q.contact.distanceToSquared(q.center)<q.radius*q.radius){
        q.stream=1;q.exit.set(0,0,-1);
        r.hits++;r.streak++;
        hit(q);
      }else r.streak=0;
      if(++r.passed===tunnelCount){
        r.elapsed=rushSeconds;
        r.active=false;r.breaking=true;r.exitAge=0;r.visible=0;r.burst=1;
        takeoff.copy(s.pos);
        landingPilot.set(0,0,space.pilotDepth(-exitDistance));
        space.toWorld(landingPilot,landing);
        s.gates=space.gates;s.hoop=s.gates[0];s.flash=1;
        s.events.push('breakout');
        return;
      }
    }
    layout(s.eye);
    s.hoop=gates[0];
  }

  function breakout(s,dt){
    r.exitAge=Math.min(breakoutSeconds,r.exitAge+dt);
    const u=r.exitAge/breakoutSeconds;
    // Carry through the last gate into the skyline. No trip back
    // through the pane and no automatic score on the new course.
    s.pos.lerpVectors(takeoff,landing,smooth(u));
    space.toPilot(s.pos,s.pilot);
    r.pose=1-smooth(u);
    if(u>=1)r.breaking=false;
  }

  function advance(dt){
    r.burst=Math.max(0,r.burst-dt*3.8);
    if(r.active){
      r.speed=Math.min((2.95+.15*r.hits)*pace,r.speed+.75*pace*pace*dt);
    }else{
      r.speed*=Math.exp(-7*dt);
      r.energy*=Math.exp(-7*dt);
      if(r.speed<.005)r.speed=r.energy=0;
    }
    r.scroll=(r.scroll+dt*r.speed)%21;
    r.travel+=dt*r.speed;
  }
  return {state:r,begin,race,breakout,advance};
}
