import { Vector3 } from '@iwsdk/core';
import { farDepth } from './courses.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function ease(x){
  x=clamp(x,0,1);
  return x*x*(3-2*x);
}
const alpha=(hz,dt)=>1-1/(1+2*Math.PI*hz*dt);
const finite=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

export const speedLimit=1.54;
export const handGrace=.080;
const pinchGrace=.16;
const depthGain=3.5, returnDepth=.16*depthGain;
const outerRoom=.67; // Beyond the deepest room gate at any launch distance.

// A single reversible curve, independent of hand speed. Keep the
// first two gates linear, then spread the distant turn over more reach.
const taperStart=.50, taper=.21;
function depth(z) {
  const x=-z-taperStart;
  return x>0 ? -taperStart-x/(1+taper*x) : z;
}
function travel(z) {
  const x=-z-taperStart;
  return x>0 ? -taperStart-x/(1-taper*x) : z;
}

function point(h) {
  return h.hand && finite(h.shape?.palm) ? h.shape.palm : h;
}

// The wall can keep both hands tracked even with one down by the player's
// side. Measure an offer from actual palm travel, independent of handedness,
// array order, finger motion and the instantaneous speed reported by XR.
function handoff(filtered) {
  const resting=new Vector3(), start=new Vector3(), previous=new Vector3();
  let watching=false, elapsed=0, cooldown=0;
  return (owner,other,eye,dt,blocked)=>{
    cooldown=Math.max(0,cooldown-dt);
    if(blocked || cooldown || !owner || !other || !!owner.hand!==!!other.hand ||
       owner.active || owner.start || other.active || other.start) {
      watching=false;
      return false;
    }
    // Test rest on the same filtered coordinates that drive Pip, so
    // sub-centimetre jitter cannot indefinitely delay an offer.
    const a=filtered, b=point(other);
    if(!watching || previous.distanceToSquared(b)>(.082+dt*2.6)**2) {
      watching=true; elapsed=0;
      resting.copy(a); start.copy(b);
    }
    previous.copy(b);
    // A deliberate sweep with the current pilot always has priority.
    if(resting.distanceToSquared(a)>.01**2) {
      resting.copy(a); start.copy(b); elapsed=0;
    }
    elapsed+=dt;
    // Slowly forget old movement so drifts cannot accumulate into a swap.
    start.lerp(b,alpha(.34,dt));
    const raised=b.y>eye.y-.62 && b.y>=start.y-.018;
    const offered=raised && start.distanceToSquared(b)>.031**2;
    // A low pilot may simply be diving. Require the spare hand to
    // move even when it is already higher than the steering hand.
    if(elapsed<.16 || !offered)return false;
    // Give the outgoing hand time to settle. The caller will rebase
    // the new one at the current head position before flight resumes.
    watching=false; cooldown=.42;
    return true;
  };
}

// The SDK supplies the palm in wall coordinates and the discrete select
// gesture. Steering and recall have no grab or poke target.
export function pilotInput() {
  const last=new Vector3(), palm=new Vector3(), filtered=new Vector3();
  const velocity=new Vector3(), delta=new Vector3();
  const sample={palm,reset:false,roll:0,id:null,controller:false,down:false,pressed:false,released:false,pending:false,held:0};
  let source=null,hand=false,normal=0,joints=false,lost=0,down=false,held=0,sweep=false;
  const offer=handoff(filtered);
  return (hands,eye,dt,locked=false)=>{
    let best=-1, owner=null, other=null;
    for(const h of hands) {
      const p=point(h);
      if(!finite(p) || !h.id || p.z<-.035 || Math.abs(p.z-eye.z)>1.05 ||
        Math.abs(p.x-eye.x)>.95 || Math.abs(p.y-eye.y)>.94) continue;
      if(source===h.id && hand===!!h.hand){ owner=h; continue; }
      const score=(h.hand?12:0)+(h.active?5:0)+(h.speed>.15?3:0)+
        (p.y>eye.y-.52?1:0)+(h.id==='right'?.1:0);
      if(score>best){ best=score; other=h; }
    }
    const swap=offer(owner,other,eye,dt,locked || held>0 || lost>0);
    const selected=swap?other:owner??other;
    if(!selected || (!owner && source && lost<.32)){
      lost+=dt;
      held=0;
      return null;
    }
    const p=point(selected), joint=p!==selected;
    const tilt=selected.shape?.normal?.x;
    const roll=Number.isFinite(tilt)?tilt:0;
    const selecting=!!(selected.active || selected.start) && !selected.end;
    const same=source===selected.id && hand===!!selected.hand;
    const gap=lost>0;
    const jump=last.distanceToSquared(p);
    // Keep the original reference across a few missing frames only
    // for the same, nearby palm. Never join up two different poses.
    const resume=gap && same && hand && !down && !selecting && !locked &&
      lost<=handGrace && joint===joints && jump<Math.min(.058,.012+1.25*(dt+lost))**2;
    sample.reset=!same || (gap && !resume) ||
      (!down && !selecting && (joint!==joints || jump>(.082+dt*2.6)**2));
    if(resume)dt+=lost;
    lost=0; source=selected.id; hand=!!selected.hand;
    // Let a continuous palm sweep carry on through an incidental curl.
    // A pinch from rest, a joint switch or a jump in the closing pose
    // must not steer while the gesture is being confirmed.
    if(hand && selecting){
      if(!held || sample.reset)sweep=!sample.reset && velocity.lengthSq()>.04**2;
      if(!joint || !joints || jump>(.008+1.25*dt)**2)sweep=false;
    }
    held=selecting?(sample.reset?0:held)+dt:0;
    sample.held=held;
    const tentative=hand && selecting && held<pinchGrace;
    sample.pending=tentative && !sweep;
    sample.down=selecting && !tentative;
    sample.pressed=!sample.reset && sample.down && !down;
    sample.released=!sample.reset && !sample.pending && !sample.down && down;
    sample.id=source; sample.controller=!hand;
    down=sample.down;
    if(sample.reset){
      palm.copy(p); filtered.copy(p); normal=roll;
      velocity.setScalar(0); last.copy(p); joints=joint;
    }
    // A false select never incurs the release delay of an intentional clutch.
    if(sample.pending)return sample;
    joints=joint;
    // Adaptive One Euro filter, with one shared cutoff to keep curves
    // intact. The small radial margin catches involuntary motion at rest.
    velocity.lerp(delta.subVectors(p,last).multiplyScalar(1/dt),alpha(1.65,dt));
    // Keep Silk's shallow response to tremor. Move towards Direct's
    // faster tracking only during a sustained sweep.
    const speed=velocity.length();
    const intent=clamp((speed-.04)/.13,0,1);
    const cutoff=Math.min(21,1.65+speed*(27+17*intent));
    filtered.lerp(p,alpha(cutoff,dt));
    last.copy(p);
    const slack=hand?.0034:.0027;
    const d=palm.distanceTo(filtered);
    if(d>slack)palm.lerp(filtered,1-slack/d);
    const bank=clamp(roll-normal,-.85,.85);
    sample.roll=sample.reset?0:sample.roll+(bank-sample.roll)*(1-Math.exp(-10*dt));
    return sample;
  };
}

// A fixed, reversible hand-to-position map. Small sweeps are for aiming.
// Long sweeps gradually open up the room without a separate mode switch.
function reach(d,gain) {
  const extra=Math.max(0,Math.abs(d)-.105);
  const ramp=extra<.12?extra*extra/.24:extra-.06;
  return d*gain+Math.sign(d)*ramp*2.5;
}

// There is less tracked space below a relaxed forearm. Keep the
// first two centimetres for aiming, then shorten the downward stroke.
function vertical(d) {
  const down=Math.max(0,-d-.02);
  return reach(d,1.92)-.85*(down<.05?down*down/.10:down-.025);
}

// If an exit pull or the glass leaves very little reach, make up
// the shortfall in the outer sweep. Keep the first 30% at the same
// precision for both hands. The ramp and its slope are continuous.
function extension(d,available,extra) {
  if(extra<=0 || d<=available*.3)return 0;
  const x=d/available-.3;
  return extra*(x<.4?x*x/.4:2*x-.4);
}

export function steering(width) {
  const origin=new Vector3(), anchor=new Vector3();
  let pushRoom,rightRoom,pushExtra,rightExtra,centre,excess;
  let guard=null, atGuard=0, farthest=0, unflown=0, back=0;
  function lateral(x,position) {
    origin.x=x; anchor.x=position;
    rightRoom=Math.max(.045,width*.5+.045-.22-.018-x);
    const courseRight=Math.min(.5,width*.43)*1.16;
    rightExtra=Math.min(5*rightRoom,courseRight-position-reach(rightRoom,1.94));
  }
  function longitudinal(z,position) {
    farthest=back=unflown=0;
    origin.z=z; anchor.z=travel(position);
    pushRoom=Math.max(.055,z-.099);
    const range=anchor.z+farDepth+.068;
    pushExtra=Math.min(14.5*pushRoom,range-depthGain*pushRoom);
  }
  function reset(palm,pilot) {
    guard=null;
    lateral(palm.x,pilot.x);
    origin.y=palm.y; anchor.y=pilot.y;
    // On reacquisition far behind, fold the unreachable part of the
    // return into the first 16 cm, including the old shoulder offset.
    centre=pilot.z>0?clamp((pilot.length()-.73)/.27,0,1):0;
    excess=Math.max(0,pilot.z-returnDepth);
    longitudinal(palm.z,pilot.z-excess);
  }
  function destination(palm,out,pilot) {
    // A sweep past the shoulder may clear the guard. Commit the new
    // reference only when the hand actually pushes away from it.
    if(guard!==null && palm.z<atGuard-1e-7) {
      // Compute the hand position at the glass first. This keeps the
      // short-reach assist entirely in the sky even on a close launch.
      longitudinal(atGuard-guard/depthGain,0);
      excess=0;
    }
    out.subVectors(palm,origin);
    out.x=reach(out.x,1.94)+extension(out.x,rightRoom,rightExtra);
    out.y=vertical(out.y);
    const push=-out.z*depthGain+extension(-out.z,pushRoom,pushExtra);
    const progress=ease(push/returnDepth);
    out.z=depth(anchor.z-push+excess*(1-progress));
    out.x+=anchor.x*(1-centre*progress);
    out.y+=anchor.y*(1-centre*progress);
    if(progress===1 && (excess || centre)) {
      anchor.x*=1-centre; anchor.y*=1-centre;
      excess=centre=0;
    }
    if(out.z<=0)farthest=0;
    const pushBack=farthest-out.z, far=ease((farthest-outerRoom)/.30);
    back=ease(pushBack/returnDepth)*far;
    if(!back){
      // Remember any lag at the outside of the turn. A held pull
      // reaches its full depth and clears this term on its own.
      unflown=out.z>outerRoom?clamp(1-pilot.z/out.z,0,.75):0;
    }else{
      // A reversal can already be underway while Pip is still flying
      // out. Blend away the unflown distance over the first 1.2 cm.
      const trim=Math.max(.64*back,far*unflown*ease(pushBack/.042));
      // Shorten the distant section. The curve rejoins direct steering
      // with the same position and slope at the pane.
      out.z-=trim*out.z*out.z/(out.z+.10);
    }
    return out;
  }
  // Only physical stops slide a reference. Velocity limits, steering
  // around a shoulder and routing through the aperture never do.
  function boundary(palm,limits,viewerStop,requestedZ) {
    // When recovering from behind, the target can brush the sphere
    // while Pip is still rounding the shoulder. Keep the recovery intact.
    const recovering=((centre || excess) && palm.z<origin.z) || back>0;
    guard=recovering ? null : viewerStop;
    atGuard=palm.z;
    if(viewerStop===null && !centre && !excess)farthest=Math.max(farthest,requestedZ);
    if(Number.isFinite(limits.x))lateral(palm.x,limits.x);
    if(Number.isFinite(limits.y)){origin.y=palm.y; anchor.y=limits.y;}
    if(Number.isFinite(limits.z)){
      longitudinal(palm.z,limits.z);
      excess=0;
    }
  }
  return {reset,destination,boundary,get returning(){return back;}};
}
