import { BACK, WALL, strike } from './formations.js';

// All tiles share one face. Sweep the leading edge of the sphere through
// that plane, then resolve the nearest live tile within its footprint.
export function impact(s,b,fx) {
  const face=WALL+s.depth*.5+b.r;
  if(b.prev.z<face || b.p.z>face || b.v.z>=0) return false;
  const f=(face-b.prev.z)/(b.p.z-b.prev.z);
  const x=b.prev.x+(b.p.x-b.prev.x)*f, y=b.prev.y+(b.p.y-b.prev.y)*f;
  let hit=null,best=Infinity;
  for(const t of s.tiles) {
    if(!t.alive || t.crack) continue;
    const dx=Math.abs(x-t.x),dy=Math.abs(y-t.y);
    if(Math.max(0,dx-t.w*.46)**2+Math.max(0,dy-t.h*.46)**2>b.r*b.r) continue;
    const d=dx*dx+dy*dy;
    if(d<best) {best=d; hit=t;}
  }
  if(!hit) return false;
  b.p.set(x,y,face);
  strike(s,hit,fx,b.p,b.v,b.power);
  b.surge=.14;
  return true;
}

// Follow the eye ray through the opening, then retrace it. Limit travel
// by the first side, floor, ceiling or back plane touched by the sphere.
export function bankDistance(s,b,head) {
  const p=b.p,v=b.v;
  const speed=v.length();
  v.subVectors(p,head).normalize();
  const side=s.half-b.r-.004,top=s.roof-b.r-.004;
  const x=v.x ? (Math.sign(v.x)*side-p.x)/v.x : Infinity;
  const y=v.y ? (Math.sign(v.y)*top-p.y)/v.y : Infinity;
  const depth=(BACK+b.r-p.z)/v.z;
  v.multiplyScalar(speed);
  return Math.max(0,Math.min(x,y,depth));
}
