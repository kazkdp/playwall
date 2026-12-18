import { Vector3 } from '@iwsdk/core';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const alpha=(hz,dt)=>1-1/(1+2*Math.PI*hz*dt);
const finite=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

// Only timing varies in Flight Lab. All three have the same neutral,
// reach, endpoint, room limits and scoring rules.
export const profiles=[
  {name:'Direct', cutoff:2.45, beta:44, maxHz:22, follow:0, speed:2.45},
  {name:'Silk', cutoff:1.65, beta:27, maxHz:14, follow:54, speed:1.68},
  {name:'Glide', cutoff:1.5, beta:20, maxHz:10, follow:14, speed:1.46},
];

function point(h) {
  return h.hand && finite(h.shape?.palm) ? h.shape.palm : h;
}

// The SDK supplies the palm in wall coordinates and the discrete select
// gesture. Flight and mode changes don't require grabbing or poking a prop.
export function pilotInput() {
  const last=new Vector3(), palm=new Vector3(), filtered=new Vector3();
  const velocity=new Vector3(), delta=new Vector3();
  const sample={palm,reset:false,roll:0,id:null,controller:false,down:false,pressed:false,released:false};
  let source=null,hand=false,normal=0,joints=false,lost=0,down=false;
  return (hands,eye,dt,profile)=>{
    let best=-1, selected=null;
    for(const h of hands) {
      const p=point(h);
      if(!finite(p) || !h.id || p.z<-.035 || Math.abs(p.z-eye.z)>1.05 ||
        Math.abs(p.x-eye.x)>.95 || Math.abs(p.y-eye.y)>.94) continue;
      // A moving spare hand must never take over from a quiet pilot.
      if(source===h.id && hand===!!h.hand){ selected=h; break; }
      const score=(h.hand?12:0)+(h.active?5:0)+(h.speed>.15?3:0)+
        (p.y>eye.y-.52?1:0)+(h.id==='right'?.1:0);
      if(score>best){ best=score; selected=h; }
    }
    if(!selected || (source && (selected.id!==source || hand!==!!selected.hand) && lost<.32)){
      lost+=dt;
      return null;
    }
    const p=point(selected), joint=p!==selected;
    const tilt=selected.shape?.normal?.x;
    const roll=Number.isFinite(tilt)?tilt:0;
    sample.down=!!(selected.active || selected.start) && !selected.end;
    // Closing the fingers can move the reported palm sharply. During
    // selection flight is frozen, so keep the gesture alive, even when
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
    const cutoff=Math.min(profile.maxHz,profile.cutoff+velocity.length()*profile.beta);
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

export function steering(width) {
  const origin=new Vector3(), anchor=new Vector3();
  let push=0, right=0;
  function reset(palm,pilot) {
    origin.copy(palm); anchor.copy(pilot);
    // Reserve the wall's exit pull area and avoid reaching into the glass.
    // These gains are frozen at acquisition, independent of hand speed.
    const roomRight=width*.5+.045-.22-.018-palm.x;
    const courseRight=Math.min(.5,width*.43)*.63;
    right=clamp((courseRight-pilot.x)/Math.max(.045,roomRight),2.12,5);
    push=clamp((.765+pilot.z)/Math.max(.055,palm.z-.093),3.8,13);
  }
  function destination(palm,out) {
    out.subVectors(palm,origin);
    out.x=reach(out.x,out.x>0?right:2.12);
    out.y=reach(out.y,2.08);
    out.z=out.z<0 ? out.z*push:reach(out.z,3.18);
    return out.add(anchor);
  }
  return {reset,destination};
}
