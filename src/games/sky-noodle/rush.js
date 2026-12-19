import { Vector3 } from '@iwsdk/core';
import { gateSlot } from './courses.js';
import { clearance, protect } from './room.js';
import { ringAssist } from './assist.js';

export const rushSeconds=8, breakoutSeconds=.35, tunnelCount=15, visibleRings=7;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
function smooth(x){ x=clamp(x,0,1);return x*x*(3-2*x); }

// Index along the distant train. The last opening always arrives at
// eight seconds, including when the player misses the entire sequence.
const rate=1.4, accel=(tunnelCount/rushSeconds-rate)/rushSeconds;
const arrivals=Array.from({length:tunnelCount},(_,i)=>
  2*(i+1)/(Math.sqrt(rate*rate+4*accel*(i+1))+rate));

export function hyperStream(space,width,height,room){
  const {glass,scale}=space;
  const lock=glass-1, depth=space.pilotDepth(-1);
  const spanX=Math.min(width*.208,.237),spanY=Math.min(height*.17,.126);
  const limitX=Math.min(width*.5-.08*scale,spanX*1.55);
  const limitY=Math.min(height*.5-.08*scale,spanY*1.53);
  const origin=new Vector3(),offset=new Vector3(),command=new Vector3();
  const plane=gateSlot(),relative=new Vector3(),flow=new Vector3(),assisted=new Vector3();
  const takeoff=new Vector3(),landing=new Vector3(),landingPilot=new Vector3(),lip=new Vector3();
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
  function layout(){
    const progress=r.elapsed*(rate+accel*r.elapsed);
    r.visible=Math.min(visibleRings,tunnelCount-r.passed);
    for(let i=0;i<r.visible;i++){
      const j=r.passed+i, q=gates[i]=all[j%all.length];
      if(q.index!==j){
        q.index=j;q.hit=-10;q.tailPending=false;q.tunnel=true;
        q.normal.set(0,0,-1);q.right.set(-1,0,0);q.up.set(0,1,0);
        const angle=Math.PI*j/(tunnelCount-1);
        q.pilot.set(dir*spanX*Math.sin(3*angle),spanY*Math.sin(4*angle),depth);
        q.radius=plane.radius;
        q.arm=1.78;
      }
      // In the distance keep two metres between hoops. Blend to the
      // earned closing speed near Pip without jumping the other rings.
      const eta=Math.max(0,arrivals[j]-r.elapsed);
      const distance=eta*r.speed+(2*(j+1-progress)-eta*r.speed)*smooth(eta/1.9);
      space.toWorld(q.pilot,q.center).addScaledVector(axis,distance);
    }
  }

  function begin(s){
    r.active=true;r.elapsed=r.passed=r.hits=r.streak=r.travel=0;
    r.speed=2.95;r.energy=r.pose=r.burst=0;
    for(let i=0;i<all.length;i++){all[i].index=-1;all[i].hit=-10;}
    dir=s.lap%2?1:-1;
    entryDepth=s.pilot.z;
    origin.copy(s.palm);offset.copy(s.pilot);free=true;
    space.toWorld(command.set(0,0,depth),axis);
    axis.z=-1;
    plane.radius=.146*scale*(1+1/(space.eye.z-glass));
    plane.normal.set(0,0,-1);
    layout();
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
    const x=offset.x+(s.palm.x-origin.x)*2.55;
    const y=offset.y+(s.palm.y-origin.y)*2.32;
    command.set(clamp(x,-limitX,limitX),clamp(y,-limitY,limitY),depth);
    // Slide at a real edge so even a small reversal responds immediately.
    origin.x+=(x-command.x)/2.55;origin.y+=(y-command.y)/2.32;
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
    const follow=1-Math.exp(-46*dt);
    p.x+=(command.x-p.x)*follow;p.y+=(command.y-p.y)*follow;
    p.z=entryDepth+(depth-entryDepth)*smooth(r.elapsed/.32);
    space.toWorld(p,s.pos);
    return steering && !control.reset;
  }

  function race(s,prev,dt,control,hit){
    const was=r.elapsed;
    r.elapsed=Math.min(rushSeconds,r.elapsed+dt);
    r.pose=smooth(r.elapsed/.30);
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
        landingPilot.set(s.pilot.x*.68,s.pilot.y*.68,0);
        s.gates=space.gates;s.hoop=s.gates[0];s.flash=1;
        s.events.push('breakout');
        return;
      }
    }
    layout();
    s.hoop=gates[0];
  }

  function breakout(s,dt,area){
    r.exitAge=Math.min(breakoutSeconds,r.exitAge+dt);
    const u=r.exitAge/breakoutSeconds;
    // Resolve the destination through the same scanned furniture and
    // viewer constraints as manual flight. Keep the pane crossing central.
    const front=Math.max(0,Math.min(.16,s.eye.z-clearance-glass-.035,area.z1-glass-.09));
    command.copy(landingPilot);command.z=space.pilotDepth(front);
    room.target(command,landing,area,0);
    // A scanned tabletop can lift the endpoint above the opening.
    // Take the usual straight line unless the room router clips it.
    room.route(takeoff,landing,lip,s.eye,false);
    const t=smooth(u);
    if(lip.z===glass && landing.z>glass){
      const crossing=(glass-takeoff.z)/(landing.z-takeoff.z);
      if(t<crossing)s.pos.lerpVectors(takeoff,lip,t/crossing);
      else s.pos.lerpVectors(lip,landing,(t-crossing)/(1-crossing));
    }else s.pos.lerpVectors(takeoff,landing,t);
    protect(s.pos,s.eye);
    space.toPilot(s.pos,s.pilot);
    r.pose=1-smooth(u);
    if(u>=1)r.breaking=false;
  }

  function advance(dt){
    r.burst=Math.max(0,r.burst-dt*3.8);
    if(r.active){
      r.speed=Math.min(2.95+.15*r.hits,r.speed+.75*dt);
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
