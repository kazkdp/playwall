import { Quaternion, Vector3 } from 'three';
import { clamp, limits, surface } from './layout.js';

const axle=new Vector3(1,0,0), spin=new Quaternion();
const speed=2.12;
export const waveDepth=time=>.68+time*speed;

// Keep the moving material in its original render pool. The wave takes
// over from contact physics at the front and drains beyond the far edge.
export function rinse(s,solids,marks,trails,waves) {
  const tint=[0xbffcff,0xbffcff];
  function carry(a,d,front,dt,body) {
    const {p}=a, radius=body ? a.m.r:a.r;
    const distance=front-d;
    if(!a.swept) {
      a.swept=true;
      a.ink=0;
      a.sleep=false;
      a.v.set(0,0,-speed*.62);
    }
    // Accelerate fragments into the current. Let heavy pieces lag and
    // tumble, with a bounded separation from the crest.
    const lag=Math.min(.15,.023+1.27*radius);
    a.v.z+=(-speed-4.2*(distance-lag)-a.v.z)*clamp(dt*27);
    p.z+=a.v.z*dt;
    const depth=-p.z;
    if(depth>=limits.far-radius*.36 || front>limits.far+.22) {
      if(body) a.mode='idle';
      else a.active=false;
      return;
    }
    const g=surface(s.L,p.x,depth,s.lift);
    if(!g) return;
    if(body) a.floor=g; else a.ground=g;
    const target=g.y+radius+.026+.018*Math.sin(14*depth+26*p.x);
    p.y=Math.max(target,p.y-dt*3.5);
    a.q.premultiply(spin.setFromAxisAngle(axle,-dt*Math.min(16,.62/Math.max(.01,radius))));
  }
  // Stock released onto an already-cleaned area belongs to the next
  // round. Catch older debris even when it bounced across the front.
  function reached(a,front) {
    const distance=front+a.p.z;
    return distance>=0 && (a.swept || distance<.23 || a.age>=s.wash-.001);
  }
  function step(dt) {
    if(s.wash<0) return;
    if(s.wash===0) tint.fill(0xbffcff);
    s.wash+=dt;
    const front=waveDepth(s.wash);
    for(const list of solids) for(const a of list) {
      if(!a.active || !reached(a,front)) continue;
      if(a.type==='drop' || a.type==='foam') { a.active=false; continue; }
      carry(a,-a.p.z,front,dt,false);
    }
    for(const b of s.pool) {
      if(b.mode==='free' && b.floor && !b.breaking && reached(b,front))
        carry(b,-b.p.z,front,dt,true);
    }
    for(const a of waves) if(a.active && reached(a,front)) a.active=false;
    for(const a of trails) if(a.active && reached(a,front)) a.active=false;
    for(const a of marks) {
      if(!a.active || !reached(a,front)) continue;
      if(!a.swept) {
        if(a.type==='dye' && a.r>.06) tint[Number(a.p.x>0)]=a.color;
        a.swept=true;
        a.feed=0;
        a.r=Math.min(.17,a.r);
      }
      a.p.z-=speed*dt*.92;
      const g=surface(s.L,a.p.x,-a.p.z,s.lift);
      if(!g || a.r<.007 || front>limits.far+.22) { a.active=false; continue; }
      a.ground=g;
      a.p.y=g.y+.008;
      a.r*=Math.exp(-dt*2.3);
      a.far=.12;
    }
    if(front>limits.far+.23) s.wash=-1;
  }
  return {step,tint};
}
