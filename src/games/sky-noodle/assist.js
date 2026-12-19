import { side } from './courses.js';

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
