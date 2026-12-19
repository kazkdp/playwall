import { Vector3 } from '@iwsdk/core';
import { blocked, bore, driftCenter, side } from './courses.js';

function smooth(x){
  x=Math.max(0,Math.min(1,x));
  return x*x*(3-2*x);
}

// Predict from the unassisted hand command. Using Pip's
// corrected velocity here would mistake our own nudge for a new turn.
export function ringAssist(glass){
  const last=new Vector3(), motion=new Vector3(), trend=new Vector3(), line=new Vector3();
  const contact=new Vector3(), center=new Vector3(), radial=new Vector3(), exit=new Vector3();
  const correction=new Vector3(), offset=new Vector3();
  let ready=false, active=null, closing=0, cleanAt=-Infinity;
  function reset(){
    ready=false;active=null;closing=0;cleanAt=-Infinity;
    trend.setScalar(0);offset.setScalar(0);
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
    let budget=Math.min(.029,.15*radius)+.022*deep*Math.abs(radial.z);
    // If a good line opens into an early bank toward the next gate,
    // let it skim this exit rim. Never pull towards the next centre.
    const direction=s.direction || (q.index===0?1:-1);
    const next=s.gates[q.index+direction];
    if(next && s.time-cleanAt<.2 && eta<.16){
      exit.subVectors(next.center,center).projectOnPlane(normal).normalize();
      if(motion.dot(exit)>.12*motion.length() && radial.dot(exit)>.55)budget+=.010;
    }
    budget=Math.min(budget,.24*radius);
    // Ease in over a sustained approach, reaching full strength before
    // contact even on a brisk push. Leave clean passes and wide misses alone.
    const intent=smooth(closing/.042)*smooth((.52-eta)/.35);
    const near=smooth((1.85-Math.abs(d)/radius)/1.12);
    const weight=smooth((budget-error)/(.29*budget));
    const inset=Math.min(.004,.025*radius)*smooth(error/.003);
    correction.copy(radial).multiplyScalar(-(error+inset)*intent*near*weight);
    return true;
  }

  function apply(s,dt,out){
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
    const rate=correction.lengthSq()>offset.lengthSq()?60:21;
    offset.lerp(correction,1-Math.exp(-rate*dt));
    return out.addVectors(s.aim,offset);
  }
  return {apply,reset};
}
