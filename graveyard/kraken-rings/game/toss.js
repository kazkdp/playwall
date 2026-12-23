import { Vector3 } from '@iwsdk/core';

export const RADIUS=.093, WOOD=.0125, HOLE=RADIUS-WOOD, G=6.4;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function smooth(x) { x=clamp(x); return x*x*(3-2*x); }
export const up=new Vector3(0,1,0);

// Grip positions, never fingertips (opening a fist itself moves the tips).
// Fit slopes over ~70 ms, allowing for a few late, slowing release samples.
export function sampler() {
  const points=Array.from({length:18},()=>new Vector3()), times=new Float64Array(18);
  let next=0, count=0;
  const v=new Vector3();
  return {
    reset(){ count=next=0; },
    add(t,p) {
      points[next].copy(p); times[next]=t;
      next=(next+1)%18; count=Math.min(18,count+1);
    },
    velocity(out) {
      out.setScalar(0);
      const now=times[(next+17)%18];
      for(let skip=0; skip<count-1; skip++){
        const end=(next+17-skip)%18;
        // One 50 ms stalled frame can separate the last stroke from
        // the trigger edge. Keep one prior fit across this gap.
        if(now-times[end]>.061) break;
        let n=0,t=0,tt=0,x=0,y=0,z=0,xt=0,yt=0,zt=0;
        for(let i=skip;i<count;i++){
          const j=(next+17-i)%18, p=points[j], a=times[j]-times[end];
          if(a<-.077 && n>=2) break;
          n++; t+=a; tt+=a*a;
          x+=p.x; y+=p.y; z+=p.z; xt+=a*p.x; yt+=a*p.y; zt+=a*p.z;
        }
        const d=n*tt-t*t;
        if(d<1e-6 || (n===2 && count>=3 && skip && -t<.035)) continue;
        v.set(n*xt-t*x,n*yt-t*y,n*zt-t*z).divideScalar(d);
        if(v.lengthSq()>out.lengthSq()) out.copy(v);
      }
      return out.clampLength(0,3);
    },
  };
}

// Both the dotted guide and the release use this launch. Lift and range
// saturate early. A near throw is corrected once, never steered in flight.
export function launch(p,motion,targets,out) {
  const speed=Math.hypot(motion.x,motion.z), soft=clamp((.65-speed)/.58);
  if(motion.z>.11 || (speed<.055 && motion.y<.09) || motion.y<-.8) {
    return out.copy(motion).clampLength(0,1.6);
  }
  const fwd=Math.min(-.085*soft,motion.z);
  // The player can step back after opening the portal. Normalise gentle
  // pushes to the field's depth without extending the capture tolerance.
  let range=0;
  for(const a of targets) if(a.live) range=Math.max(range,p.z-a.tip.z);
  const reach=1+clamp((range-.4)*2.36,0,2.1);
  const gain=Math.min(Math.min(2.65,1.1+.27/(speed+.08))*reach,3.12/Math.max(.1,speed));
  out.set(motion.x*gain,clamp(1.01+motion.y*.52+speed*.19,.88,2.32),fwd*gain);
  let best=.186, tx=0,tz=0;
  for(const a of targets) {
    if(!a.live) continue;
    const disc=out.y*out.y+2*G*(p.y-a.tip.y);
    if(disc<.12) continue;
    const t=(out.y+Math.sqrt(disc))/G;
    const dx=a.tip.x+clamp(a.velocity.x*t,-.055,.055)-p.x;
    const dz=a.tip.z+clamp(a.velocity.z*t,-.045,.045)-p.z;
    if(dz>.065 || dx*out.x+dz*out.z<-.001) continue;
    const miss=Math.hypot(dx-out.x*t,dz-out.z*t);
    if(miss<best){ best=miss; tx=dx/t; tz=dz/t; }
  }
  if(best<.186) {
    const k=.97-.29*(best/.186)**3;
    out.x+=(tx-out.x)*k; out.z+=(tz-out.z)*k;
  }
  return out;
}

const rel0=new Vector3(), rel1=new Vector3(), delta=new Vector3(), normal=new Vector3(), rel=new Vector3();
// Intersection of a moving tip with the plane of a translating, tilting
// hoop. The signed distance numerator is quadratic in time. Substeps limit
// rotation, then bisection finds the crossing (including high speed shots).
// 1 = passes through the bore, -1 = strikes wood, 0 = clean miss.
export function crossing(p0,p1,n0,n1,tip0,tip1,axis,tipRadius=.018) {
  rel0.subVectors(tip0,p0); rel1.subVectors(tip1,p1);
  if(rel0.dot(n0)>0 || rel1.dot(n1)<=0 || p1.y>=p0.y) return 0;
  delta.subVectors(rel1,rel0);
  let lo=0, hi=1;
  for(let i=0;i<12;i++){
    const t=(lo+hi)*.5;
    normal.lerpVectors(n0,n1,t);
    if(rel.copy(rel0).addScaledVector(delta,t).dot(normal)>0) hi=t;
    else lo=t;
  }
  normal.normalize();
  const radial=rel.addScaledVector(normal,-rel.dot(normal)).length();
  const align=normal.dot(axis);
  if(align>.49 && radial+tipRadius/align<=HOLE) return 1;
  return Math.abs(radial-RADIUS)<=WOOD+tipRadius ? -1 : 0;
}

export function handMetric(h) {
  return h.shape ? Math.max(h.shape.pinch??0,h.shape.curl??0) : Number(h.active||h.start||false);
}
export function opening(h,grip,m,dt){
  if(!h.shape) return h.end || !h.active;
  return m<.31 || (grip.peak-m>.22 && (grip.last-m)>dt*1.55 && m<.69);
}
