import { clamp, center, width, playerZ, scroll, surface, LIP, targetPoint } from './race.js';

// The wall gives us IWSDK's grip and target ray in the same frame. The
// first hand that brings the nozzle into play owns it until lowered/lost.
export function handChoice() {
  let owner='', idle=0;
  return (hands,dt,target) => {
    let held=null, best=null, score=-Infinity, ownerScore=-Infinity;
    for (const h of hands) {
      if (!h.dir || !Number.isFinite(h.x+h.y+h.z+h.dir.x+h.dir.y+h.dir.z)) continue;
      // An idle wrist can also point forwards. Prefer a deliberate ray
      // through the near race lane, with hysteresis once a side is chosen.
      const k=h.shape?.palm??h;
      if (!Number.isFinite(k.x+k.y+k.z)) continue;
      let rank=-h.dir.z+.42*k.y-.36*Math.abs(h.dir.x)-.65*Math.max(0,h.dir.y);
      if (target && h.dir.z<-.13) {
        const t=(target.z-k.z)/h.dir.z;
        const dx=k.x+h.dir.x*t-target.x;
        const dy=k.y+h.dir.y*t+.066-target.y;
        if (t>0) rank+=2*clamp(1-Math.hypot(dx,dy)/.36,0,1);
      }
      if (h.id===owner) { held=h; ownerScore=rank; }
      if (rank>=score) { best=h; score=rank; }
    }
    const aimed=held?.dir.z<-.23 && held.dir.y<.35 && held.y>-.36;
    if (aimed && score<ownerScore+.88) idle=0;
    else idle+=dt;
    if (!owner || idle>.34) { owner=best?.id??''; idle=0; return best; }
    return held;
  };
}

const DROP=.085; // y = y0 + dy * distance - DROP * distance²
export function emptyJet() {
  return {on:false, x:0,y:0,z:0, ox:0,oy:0,oz:0, arc:0, contact:false, target:null, point:{}};
}

// Pick the first contact along the parabolic jet. In particular, a shot
// into a paddle shouldn't also propel a duck further down the same line.
export function cast(jet,race,origin,dir) {
  jet.on=jet.contact=false;
  jet.target=null;
  const {x,y,z}=origin, cam=scroll(race);
  if(!Number.isFinite(x+y+z+dir.x+dir.y+dir.z) || dir.z>-.13 || dir.y>.32 || y<-.03 || z<-.52) return;
  const duck=race.ducks[0];
  const tail=(playerZ(duck.s)+.067-z)/dir.z;
  const tx=x+dir.x*tail, ty=y+dir.y*tail-DROP*tail*tail;
  const body=tail>=0 && Math.abs(tx-duck.x)<.083 && ty>=duck.y-.016 && ty<=duck.y+.142;
  let length=body?tail:3.31;
  let hit=null;
  for (const p of race.targets) {
    if(p.s<cam-.17 || p.s>cam+2.7) continue;
    const b=targetPoint(jet.point,race,p);
    const u=(b.z-z)/dir.z;
    if(u<=0 || u>=length) continue;
    const dx=x+u*dir.x-b.x, dy=y+dir.y*u-DROP*u*u-b.y;
    if(dx*dx+dy*dy<b.r*b.r) { length=u; hit=p; }
  }
  // Bracket and refine the first surface crossing, including banked
  // turns and a rising wave. Stop marching beyond the useful view.
  let wet=false;
  for(let lo=0;lo<length;) {
    const u=Math.min(length,lo+.052);
    const h=y+dir.y*u-DROP*u*u;
    if(h<.24 && h<=surface(race,cam-z-dir.z*u,x+dir.x*u)) {
      length=u;
      for(let j=0;j<5;j++) {
        const mid=(lo+length)*.5;
        if(y+dir.y*mid-DROP*mid*mid>surface(race,cam-z-dir.z*mid,x+dir.x*mid)) lo=mid;
        else length=mid;
      }
      wet=true; hit=null;
      break;
    }
    lo=u;
  }
  if(length<.001 || length>3.3) return;
  const endZ=z+dir.z*length, s=cam-endZ, endX=x+dir.x*length;
  if(!hit && (endZ>LIP+.024 || endZ< -2.8 || Math.abs(endX-center(race,s))>width(race,s)+.06)) return;
  jet.on=true; jet.target=hit; jet.contact=!hit && !wet && body;
  jet.ox=x; jet.oy=y; jet.oz=z;
  jet.x=endX; jet.z=endZ; jet.arc=DROP*length*length;
  jet.y=wet?surface(race,s,endX)+.004:y+dir.y*length-jet.arc;
}
