import { V,clamp,ease } from './layout.js';

// Reactions belong to the incident. A new fright deals a fresh set of
// roles to the crowd, with no per-character decision loop or pathfinding.
const routines=['trip','hide','late','duck'];
const offset=V();
export function react(a,gag,time,duration,delay=0){
  a.gag=gag;
  a.cue=time+delay;
  a.until=a.cue+duration;
}

export function alarm(s,p){
  // Give the first runner a clear lane. The next can double back once
  // the one behind freezes. With a packed queue the order matters.
  const crowd=s.folk.filter(a=>a.mode==='walk'&&a.edge!==s.track.exit&&a.p.z<s.track.exit.start.z-.20);
  crowd.sort((a,b)=>b.p.z-a.p.z);
  const first=Math.floor(s.world.time*7);
  for(const [i,a] of crowd.entries()){
    const gag=i===0?'dash':i===1?'reverse':i===2?'freeze':routines[(i+first)%routines.length];
    const delay=i===1?.90:.07+.31*a.p.distanceTo(p)+.043*(i%3);
    react(a,gag,s.clock,gag==='late'?1.86:1.32,delay);
  }
}

// Sample the trunk and the tip separately. A raised hand across a path
// should still stop a tiny walker when the fingertips are above its head.
export function obstruction(s,a){
  let nearest=.155,focus=null,stop=false;
  for(const h of s.palms){
    if(!h.seen||h.grip||h.locked)continue;
    const p=a.p,dist=h.tip.distanceToSquared(p);
    if(dist<nearest*nearest){
      nearest=Math.sqrt(dist);focus=h.tip;
    }
    if(h.open)continue;
    offset.subVectors(p,h.p);offset.y+=.036;
    if(dist<.085**2 || Math.abs(offset.dot(h.n))<.049 && Math.abs(offset.dot(h.side))<.079 &&
      Math.abs(offset.dot(h.forward))<.101)stop=true;
  }
  a.focus=focus;
  return stop;
}

// Pose weights are calculated once per instance. A deep crouch draws the
// brim down, a face plant pivots over the toes, a catch sits back first.
export function expression(a,t,out){
  const start=t-a.cue,left=a.until-t;
  const k=a.gag && start>=0 && left>0?ease(start*8)*ease(left*4):0;
  let tuck=0,pitch=0,arms=0,eyes=1;
  if(k)switch(a.gag){
    case 'reverse': case 'dash': case 'late':
      if(a.gag==='late'&&start<.76){eyes=1+.5*ease((start-.5)*5);break}
      arms=k*(1.49+.38*Math.sin(start*28));eyes+=k*.38;pitch=-.13*k;break;
    case 'freeze':eyes+=.57*k;arms=.91*k;pitch=.16*k;break;
    case 'brace':tuck=.34*k;arms=1.25*k;eyes-=.55*k;break;
    case 'hide':tuck=.73*k;arms=2.66*k;eyes-=.87*k;break;
    case 'duck':tuck=k;pitch=-.54*k;arms=1.46*k;eyes-=.93*k;break;
    case 'trip':case 'bump': {
      const flop=a.gag==='trip'||a.pack===4;
      pitch=k*(flop?-1.28:.24)*ease((left-.13)*4);
      tuck=.27*k;arms=(flop?1.46:1.01)*k;eyes-=k*.89;break;
    }
    case 'brake':pitch=.29*k;arms=1.43*k;eyes+=.42*k;break;
    case 'balance':arms=1.64*k;pitch=.17*Math.sin(start*22)*k;break;
    case 'catch':pitch=.22*k;arms=.6*k;eyes-=k*.96*ease((.44-start)*8);break;
    case 'dust':arms=k*(.8+.74*Math.sin(start*25));tuck=.16*k;break;
  }
  return out.set(tuck,pitch,arms,clamp(eyes,.04,1.62));
}
