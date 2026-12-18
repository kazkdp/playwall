import { Vector3 } from '@iwsdk/core';
import { farDepth } from './courses.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const alpha=(hz,dt)=>1-1/(1+2*Math.PI*hz*dt);
const finite=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

// Speed is capped in the steering volume, before the perspective
// expansion. Far turns should feel as nimble as a turn near the glass.
export const speedLimit=1.54;

function point(h) {
  return h.hand && finite(h.shape?.palm) ? h.shape.palm : h;
}

// The wall can keep both hands tracked even with one down by the player's
// side. Measure an offer from actual palm travel, independent of handedness,
// array order, finger motion and the instantaneous speed reported by XR.
function handoff(filtered) {
  const resting=new Vector3(), start=new Vector3(), previous=new Vector3();
  let watching=false, elapsed=0, low=0, cooldown=0;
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
      watching=true; elapsed=low=0;
      resting.copy(a); start.copy(b);
    }
    previous.copy(b);
    // A deliberate sweep with the current pilot always has priority.
    if(resting.distanceToSquared(a)>.01**2) {
      resting.copy(a); start.copy(b); elapsed=0;
    }
    elapsed+=dt;
    low=a.y<eye.y-.55 && b.y>a.y+.17 && b.y>eye.y-.48 ? low+dt : 0;
    // Slowly forget old movement so drifts cannot accumulate into a swap.
    start.lerp(b,alpha(.34,dt));
    const raised=b.y>eye.y-.62 && b.y>=start.y-.018;
    const offered=raised && start.distanceToSquared(b)>.031**2;
    if(elapsed<.16 || (!offered && low<.24))return false;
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
  const sample={palm,reset:false,roll:0,id:null,controller:false,down:false,pressed:false,released:false};
  let source=null,hand=false,normal=0,joints=false,lost=0,down=false;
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
    const swap=offer(owner,other,eye,dt,locked || down || lost>0);
    const selected=swap?other:owner??other;
    if(!selected || (!owner && source && lost<.32)){
      lost+=dt;
      return null;
    }
    const p=point(selected), joint=p!==selected;
    const tilt=selected.shape?.normal?.x;
    const roll=Number.isFinite(tilt)?tilt:0;
    sample.down=!!(selected.active || selected.start) && !selected.end;
    // Closing the fingers can move the reported palm sharply. During
    // a pinch, flight is frozen, so keep the gesture alive, even when
    // the SDK switches temporarily to the grip pose.
    sample.reset=lost>0 || source!==selected.id || hand!==!!selected.hand ||
      (!down && !sample.down && (joint!==joints || last.distanceToSquared(p)>(.082+dt*2.6)**2));
    lost=0; source=selected.id; hand=!!selected.hand; joints=joint;
    if(sample.reset){
      palm.copy(p); filtered.copy(p); normal=roll;
      velocity.setScalar(0); last.copy(p);
    }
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
    sample.id=source; sample.controller=!hand;
    sample.pressed=!sample.reset && sample.down && !down;
    sample.released=!sample.reset && !sample.down && down;
    down=sample.down;
    return sample;
  };
}

// A fixed, reversible hand-to-position map. Small sweeps are for aiming.
// Long sweeps gradually open up the room without a separate mode switch.
function reach(d,gain) {
  const extra=Math.max(0,Math.abs(d)-.105);
  const ramp=extra<.12?extra*extra/.24:extra-.06;
  return d*gain+Math.sign(d)*ramp*3.1;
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
  let pushRoom,rightRoom,pushExtra,rightExtra;
  function reset(palm,pilot) {
    origin.copy(palm); anchor.copy(pilot);
    // Reserve the wall's exit pull area and avoid reaching into the glass.
    // These gains are frozen at acquisition, independent of hand speed.
    rightRoom=Math.max(.045,width*.5+.045-.22-.018-palm.x);
    pushRoom=Math.max(.055,palm.z-.099);
    const courseRight=Math.min(.5,width*.43)*1.16;
    rightExtra=Math.min(5*rightRoom,courseRight-pilot.x-reach(rightRoom,1.94));
    pushExtra=Math.min(14.5*pushRoom,farDepth+.068+pilot.z-3.5*pushRoom);
  }
  function destination(palm,out) {
    out.subVectors(palm,origin);
    out.x=reach(out.x,1.94)+extension(out.x,rightRoom,rightExtra);
    out.y=reach(out.y,1.92);
    // Match the depth gain in both directions. Only a physically short
    // push needs the existing reach compensation for the far sky.
    const push=-out.z;
    out.z*=3.5;
    if(push>0)out.z-=extension(push,pushRoom,pushExtra);
    return out.add(anchor);
  }
  return {reset,destination};
}
