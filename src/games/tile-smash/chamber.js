import { BACK, WALL, strike } from './formations.js';

export const RAIL=.006;

function flash(s,p) {
  s.flash=.19;
  s.flashX=p.x; s.flashY=p.y; s.flashZ=p.z;
}

// The leading edge reaches a single plane shared by all tile faces.
export function impact(s,b,fx) {
  const face=WALL+s.depth*.5+b.r;
  if(b.prev.z<face || b.p.z>face || b.v.z>=0) return false;
  const f=(face-b.prev.z)/(b.p.z-b.prev.z||1);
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
  flash(s,b.p);
  b.surge=.14;
  return true;
}

// Continuous plane events. At a bank only the normal component changes.
// The return value is time still available for room flight, or -1 inside.
export function tunnel(s,b,fx,dt,returnLane) {
  const {p,v,r}=b;
  const x=s.half-r-RAIL, y=s.roof-r-RAIL, offset=s.depth*.5+r;
  for(let i=0;i<8 && dt>0;i++) {
    const tx=v.x?(Math.sign(v.x)*x-p.x)/v.x:Infinity;
    const ty=v.y?(Math.sign(v.y)*y-p.y)/v.y:Infinity;
    const inward=v.z<0;
    const front=inward && !b.behind;
    const z=front?WALL+offset:inward?BACK+r:0;
    const tz=(z-p.z)/v.z;
    const time=Math.max(0,Math.min(tx,ty,tz));
    b.prev.copy(p);
    if(time>dt) {
      p.addScaledVector(v,dt);
      return -1;
    }
    p.addScaledVector(v,time);
    dt-=time;
    let bank=false;
    if(tx<=time+1e-9) { p.x=Math.sign(v.x)*x; v.x*=-1; bank=true; }
    if(ty<=time+1e-9) { p.y=Math.sign(v.y)*y; v.y*=-1; bank=true; }
    if(tz<=time+1e-9) {
      p.z=z;
      if(front) {
        if(impact(s,b,fx)) {
          v.z*=-1;
          returnLane?.();
        }
        else b.behind=true;
      } else if(inward) {
        // The backstop is flush behind the grid. A gap is a clean bank,
        // never a second chance to damage a neighbouring tile from behind.
        v.z*=-1;
        b.behind=false;
        returnLane?.();
        bank=true;
      } else return dt;
    }
    if(bank) {
      s.banks++;
      flash(s,p);
      fx.sound('bank',p.x,0,p.y,p.z);
    }
  }
  return -1;
}
