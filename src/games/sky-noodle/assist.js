// This is a single-frame correction in the plane of the opening. The
// caller retains the raw destination, so a stop cannot store a pull.
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function ringAssist(pos,vel,target,gate,glass,dt,out){
  const speed=vel.length(), n=gate.normal, c=gate.center;
  const closing=vel.dot(n);
  out.copy(target);
  if(speed<=.08 || Math.abs(closing)<1e-6 || dt<=0)return out;
  const eta=(c.dot(n)-pos.dot(n))/closing;
  if(eta<=0 || eta>=.42 || (target.dot(n)-pos.dot(n))*closing<=0)return out;

  const d=target.dot(n)-c.dot(n);
  const x=target.x-c.x-d*n.x, y=target.y-c.y-d*n.y, z=target.z-c.z-d*n.z;
  const r=Math.hypot(x,y,z)/gate.radius;
  if(r<=.45 || r>=1.45)return out;
  // A diagonal can sweep through the band on its way to a
  // clean pass or a wide miss. Don't tug against that steering stroke.
  const diagonal=ease(Math.abs(x*vel.x+y*vel.y+z*vel.z)/(.20*speed*r*gate.radius));
  const miss=Math.hypot(pos.x+vel.x*eta-c.x,pos.y+vel.y*eta-c.y,pos.z+vel.z*eta-c.z)/gate.radius;
  const graze=ease((miss-.78)/.16)*ease((1.16-miss)/.13);
  const band=(1-diagonal*(1-graze))*ease((r-.45)/.52)*ease((1.45-r)/.07);
  const budget=.13+.09*ease((glass-c.z-.32)/.85);
  const k=budget*band*ease((speed-.08)/.22)*ease((.42-eta)/.16)*(1-Math.exp(-10*dt))/r;
  out.x-=x*k;out.y-=y*k;out.z-=z*k;
  return out;
}
