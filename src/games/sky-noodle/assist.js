import { Vector3 } from '@iwsdk/core';
import { blocked, bore, driftCenter, side } from './courses.js';

function smooth(x){
  x=Math.max(0,Math.min(1,x));
  return x*x*(3-2*x);
}

// Return a new aim in out, leaving the requested target and the gate
// untouched. The optional prior offset belongs to this flight, never
// to a shared gate. A clean line needs no correction.
export function ringAssist(pos,vel,target,gate,dt,out,prior,glass=-.018){
  const d=side(pos,gate), normal=gate.normal, along=vel.dot(normal);
  const eta=along ? -d/along : -1;
  const speed=vel.length();
  const depth=side(target,gate), radius=gate.radius;
  let x=0,y=0,z=0;
  if(speed>.08 && eta>0 && eta<.42 && (depth-d)*d<0){
    const dx=target.x-gate.center.x-depth*normal.x;
    const dy=target.y-gate.center.y-depth*normal.y;
    const dz=target.z-gate.center.z-depth*normal.z;
    const r=Math.hypot(dx,dy,dz)/radius;
    if(r>.15 && r<1.45){
      // The target may be off-centre while banking through a clean
      // opening. Help only if the actual flight line grazes the rim.
      const miss=Math.hypot(pos.x+vel.x*eta-gate.center.x,
        pos.y+vel.y*eta-gate.center.y,pos.z+vel.z*eta-gate.center.z)/radius;
      const grazing=smooth((r-.45)/.50)*smooth((1.45-r)/.42);
      const line=smooth((miss-.78)/.17)*smooth((1.12-miss)/.14);
      const cap=gate.center.z<glass-.45 ? .24 : .14;
      const pull=-cap*grazing*line*smooth((speed-.08)/.22)*smooth(1-eta/.42)/r;
      x=dx*pull;y=dy*pull;z=dz*pull;
    }
  }
  const k=1-Math.exp(-10*dt);
  out.set(target.x+k*x,target.y+k*y,target.z+k*z);
  return prior?out.addScaledVector(prior,1-k):out;
}

// B reads the history of the unassisted hand command. Using Pip's
// corrected velocity here would mistake our own nudge for a new turn.
export function predictiveAssist(glass){
  const last=new Vector3(), motion=new Vector3(), trend=new Vector3(), line=new Vector3();
  const contact=new Vector3(), center=new Vector3(), radial=new Vector3(), exit=new Vector3();
  const correction=new Vector3();
  let ready=false, active=null, closing=0, cleanAt=-Infinity;
  function reset(){
    ready=false;active=null;closing=0;cleanAt=-Infinity;
    trend.setScalar(0);
  }

  function approach(s,q,dt){
    const {normal,radius}=q;
    const d=side(s.pos,q), along=line.dot(normal);
    // Both the latest stroke and its recent trend must be closing.
    // Ignore a stationary hand, a reversal and a swipe across the face.
    if(d*motion.dot(normal)>=0 || d*trend.dot(normal)>=0 ||
       Math.abs(along)<Math.max(.065,.32*line.length()))return false;
    const distance=side(s.aim,q), eta=-distance/along;
    if(eta>.52 || Math.abs(d)>1.85*radius)return false;
    // A fast command may already be beyond the plane while the head
    // catches up. Keep only that crossing's correction until it passes.
    if(eta<0){
      const before=side(last,q);
      if(before*d<0)return active===q && eta>-.09;
      contact.lerpVectors(last,s.aim,before/(before-distance));
    }else contact.copy(s.aim).addScaledVector(line,eta);
    // Only the timed lap advances the drift and the vane. In reverse
    // practice, judge the opening exactly as it stands.
    const ahead=s.runState==='running'?Math.max(0,eta):0;
    if(q.row.shutter && blocked(q,contact,q.angle+ahead*q.row.shutter.speed))return false;
    if(q.row.drift)driftCenter(q,s.runTime+ahead,center);
    else center.copy(q.center);
    radial.subVectors(contact,center).projectOnPlane(normal);
    const r=radial.length(), error=r-bore*radius;
    if(error>.32*radius)return false;

    if(active!==q){closing=0;cleanAt=-Infinity;}
    else closing+=dt;
    correction.setScalar(0);
    if(error<=0){cleanAt=s.time;return true;}
    radial.divideScalar(r);
    // In deep, angled gates a small error in depth is hard to see.
    // Increase tolerance along that part of the plane only.
    const deep=smooth((glass-.45-center.z)/.55);
    let budget=Math.min(.033,.18*radius)+.026*deep*Math.abs(radial.z);
    // If a good line opens into an early bank toward the next gate,
    // let it skim this exit rim. Never pull towards the next centre.
    const direction=s.direction || (q.index===0?1:-1);
    const next=s.gates[q.index+direction];
    if(next && s.time-cleanAt<.2 && eta<.16){
      exit.subVectors(next.center,center).projectOnPlane(normal).normalize();
      if(motion.dot(exit)>.12*motion.length() && radial.dot(exit)>.55)budget+=.012;
    }
    budget=Math.min(budget,.31*radius);
    // Ease in over a sustained approach, reaching full strength before
    // contact even on a brisk push. Leave clean passes and wide misses alone.
    const intent=smooth(closing/.042)*smooth((.52-eta)/.35);
    const near=smooth((1.85-Math.abs(d)/radius)/1.12);
    const weight=smooth((budget-error)/(.29*budget));
    const inset=Math.min(.004,.025*radius)*smooth(error/.003);
    correction.copy(radial).multiplyScalar(-(error+inset)*intent*near*weight);
    return true;
  }

  function apply(s,dt,out,prior){
    if(!ready){
      last.copy(s.aim);ready=true;
      return out.copy(s.aim);
    }
    motion.subVectors(s.aim,last).multiplyScalar(1/dt);
    trend.lerp(motion,1-Math.exp(-dt/.045));
    line.lerpVectors(trend,motion,.4);
    const q=s.hoop, ruby=s.direction>0 && q.shortcut;
    if(approach(s,q,dt))active=q;
    else if(ruby && approach(s,ruby,dt))active=ruby;
    else {active=null;correction.setScalar(0);}
    last.copy(s.aim);
    // Ease back into the player's own turn or hover. Flight still owns
    // the original target, speed limits and physical crossing.
    const rate=correction.lengthSq()>prior.lengthSq()?60:21;
    return out.lerpVectors(prior,correction,1-Math.exp(-rate*dt)).add(s.aim);
  }
  return {apply,reset};
}
