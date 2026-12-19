import { Vector3 } from '@iwsdk/core';
import { farDepth } from './courses.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const alpha=(hz,dt)=>1-1/(1+2*Math.PI*hz*dt);
const finite=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

export const speedLimit=1.54;
const depthGain=3.5, returnDepth=.16*depthGain;

// Keep the opening push intact. Past the third ring give the hand
// more travel per metre of sky, including on the way back. Invert
// the curve when taking a new neutral so even a deep hover stays put.
function depth(z) {
  const x=Math.max(0,-z-.62);
  return x ? -.62-x/(1+.45*x) : z;
}
function travel(z) {
  const x=Math.max(0,-z-.62);
  return x ? -.62-x/(1-.45*x) : z;
}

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
  return d*gain+Math.sign(d)*ramp*2.5;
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
  let pushRoom,rightRoom,pushExtra,rightExtra,centre,returned;
  let previous=0, unused=0;
  function reset(palm,pilot) {
    origin.copy(palm); anchor.copy(pilot);
    anchor.z=travel(pilot.z);
    // A new hand far out in the room may have no lateral reach
    // left. Only outside the ring circuit, ease that old offset away
    // during the return push. Leave deliberate side steering intact.
    centre=pilot.z>0?clamp((pilot.length()-.73)/.27,0,1):0;
    returned=false;
    previous=pilot.z; unused=0;
    // Reserve the wall's exit pull area and avoid reaching into the glass.
    // These gains are frozen at acquisition, independent of hand speed.
    rightRoom=Math.max(.045,width*.5+.045-.22-.018-palm.x);
    pushRoom=Math.max(.055,palm.z-.099);
    const courseRight=Math.min(.5,width*.43)*1.16;
    rightExtra=Math.min(5*rightRoom,courseRight-pilot.x-reach(rightRoom,1.94));
    const range=Math.min(anchor.z,returnDepth)+farDepth+.068;
    pushExtra=Math.min(14.5*pushRoom,range-depthGain*pushRoom);
  }
  // A fast hand can run past the speed cap, the far sky or the viewer
  // guard. On reversal, start from the depth Pip actually reached.
  // Release the difference with hand travel, never while hovering.
  function brake(z,current) {
    const from=Math.abs(previous), to=Math.abs(z);
    if(z*previous<=0)unused=0;
    else if(to<from) {
      const gap=from-Math.abs(current);
      if(current*z>0 && gap>unused+.035)unused=gap;
      unused*=to/from;
    } else unused=Math.max(0,unused-.25*(to-from));
    previous=z;
    return z-Math.sign(z)*unused;
  }
  function destination(palm,out,current) {
    out.subVectors(palm,origin);
    out.x=reach(out.x,1.94)+extension(out.x,rightRoom,rightExtra);
    out.y=reach(out.y,1.92);
    // The same push and pull work on both sides of the pane. After
    // reacquiring far out in the room, shed the excess distance over
    // a 16 cm push so a child can get back without another clutch.
    const push=-out.z*depthGain+extension(-out.z,pushRoom,pushExtra);
    const u=clamp(push/returnDepth,0,1);
    // Once back, a small pull must not restore the old room offset.
    if(u===1)returned=true;
    const progress=returned?1:u*u*(3-2*u);
    const excess=Math.max(0,anchor.z-returnDepth)*progress;
    out.z=brake(depth(anchor.z-push-excess),current);
    out.x+=anchor.x*(1-centre*progress);
    out.y+=anchor.y*(1-centre*progress);
    return out;
  }
  return {reset,destination};
}
