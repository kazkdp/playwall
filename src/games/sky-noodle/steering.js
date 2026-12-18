import { Vector3 } from '@iwsdk/core';
import { side, travel } from './courses.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(rate,dt)=>1-Math.exp(-rate*dt);
const finite=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

// PlayWall supplies the IWSDK palm and grip in wall coordinates. Flight is
// continuous, with no discrete object for a grab or poke interaction.
function point(h) {
  return h.hand && finite(h.shape?.palm) ? h.shape.palm : h;
}

export function pilotInput() {
  const last=new Vector3(), idle=new Vector3(), palm=new Vector3();
  let source=null, hand=false, resting=0, normal=0, joints=false;
  const sample={palm,reset:false,roll:0,id:null};
  return (hands,eye,dt)=>{
    let best=-1, selected=null;
    for(const h of hands) {
      const p=point(h);
      if(!finite(p) || !h.id || p.z<-.035 || p.z>eye.z+.14 ||
        Math.abs(p.x-eye.x)>.81 || Math.abs(p.y-eye.y)>.72) continue;
      const score=(h.hand?10:h.active?5:0)+(h.speed>.15?3:0)+
        (h.id===source?(resting>.59 || !h.hand?2:4):0)+(p.y>eye.y-.52?1:0);
      if(score>best){ best=score; selected=h; }
    }
    if(!selected){ source=null; return null; }
    const p=point(selected), joint=p!==selected;
    const tilt=selected.shape?.normal?.x;
    const roll=Number.isFinite(tilt)?tilt:0;
    sample.reset=source!==selected.id || hand!==!!selected.hand || joint!==joints ||
      last.distanceToSquared(p)>(.082+dt*2.6)**2;
    source=selected.id; hand=!!selected.hand; joints=joint;
    if(sample.reset){ palm.copy(p); normal=roll; }
    last.copy(p);
    if(sample.reset || idle.distanceToSquared(p)>.016**2){ idle.copy(p); resting=0; }
    else resting+=dt;
    // A small radial slack rejects stationary tracking noise without
    // discarding a slow, deliberate movement made over many frames.
    const d=palm.distanceTo(p);
    if(d>.0021) palm.lerp(p,(1-.0021/d)*smooth(51,dt));
    sample.roll=clamp(roll-normal,-.85,.85);
    sample.id=source;
    return sample;
  };
}

// Hybrid position and velocity control. Travel sets the destination.
// The velocity lead responds immediately to a flick and decays to zero
// at rest, so holding ANY hand position brakes instead of drifting.
export function steering(initial,width) {
  const target=initial.clone(), cursor=initial.clone(), speed=new Vector3();
  const last=new Vector3(), lead=new Vector3(), error=new Vector3();
  const lower=travel.clone().negate(), upper=travel.clone();
  const gain=new Vector3(1,1,1);
  function reset(palm) {
    // The wall owns hands within 22 cm of the exit pull ring. Fit a
    // shorter sweep on narrow walls and when starting close to the
    // glass. Freeze the gain until the next handoff for predictable aim.
    const right=width*.5+.045-.22-.018-palm.x;
    gain.x=clamp((travel.x-cursor.x)/Math.max(.041,right),1,2.15);
    gain.z=clamp((travel.z+cursor.z)/Math.max(.045,palm.z-.095),1,2.15);
    last.copy(palm); target.copy(cursor);
    speed.setScalar(0); lead.setScalar(0);
  }
  function move(palm,dt) {
    error.subVectors(palm,last).multiply(gain);
    last.copy(palm);
    target.add(error).clamp(lower,upper);
    lead.lerp(error.multiplyScalar(1/dt).clampLength(0,.46),smooth(19,dt));
    const steps=Math.ceil(dt*180), h=dt/steps;
    for(let i=0;i<steps;i++) {
      error.subVectors(target,cursor).addScaledVector(lead,.043);
      speed.addScaledVector(error,h*26*26).multiplyScalar(1/(1+52*h));
      speed.clampLength(0,.242);
      cursor.addScaledVector(speed,h).clamp(lower,upper);
    }
    return cursor;
  }
  function shift(to) {
    target.sub(cursor).add(to).clamp(lower,upper);
    cursor.copy(to);
  }
  return {cursor,reset,move,shift};
}

export function assistance() {
  const lateral=new Vector3(), corrected=new Vector3();
  return (a,b,gate,space,steer)=>{
    const d=side(a,gate), next=side(b,gate);
    const advance=(d-next)*Math.sign(d);
    const radius=gate.radius;
    if(advance<=0 || Math.abs(d)>1.75*radius) return;
    lateral.subVectors(b,gate.center).addScaledVector(gate.normal,-next);
    // Ignore a deliberate turn away, even if it advances in depth.
    const away=lateral.x*(b.x-a.x)+lateral.y*(b.y-a.y)+lateral.z*(b.z-a.z);
    if(away>0) return;
    const k=clamp(1.78-lateral.length()/radius,0,1);
    if(!k) return;
    // Correction is purely transverse. Even at the centre, the player
    // provides every millimetre of travel through the plane.
    b.addScaledVector(lateral,-k*Math.min(.28,.83*advance/radius));
    space.toPilot(b,corrected);
    if(Math.abs(corrected.x)<=travel.x && Math.abs(corrected.y)<=travel.y && Math.abs(corrected.z)<=travel.z)
      steer.shift(corrected);
    else space.toWorld(steer.cursor,b);
  };
}
