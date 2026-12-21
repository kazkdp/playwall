import { clamp, center, width, playerZ, scroll, surface, LIP } from './race.js';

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
  return {on:false, x:0,y:0,z:0, ox:0,oy:0,oz:0, arc:0, contact:false};
}
// The same parabola drives the visible stream, spray, and force. Stop at
// the duck's back if the ray intersects it before reaching the surface.
export function cast(jet,race,origin,dir) {
  jet.on=jet.contact=false;
  const {x,y,z}=origin, cam=scroll(race);
  if (!Number.isFinite(x+y+z+dir.x+dir.y+dir.z) || dir.z>-.13 || dir.y>.28 || y<-.03 || z<-.52) return;
  const d=race.ducks[0], dz=playerZ(d.s);
  const tail=(dz+.045-z)/dir.z;
  const tx=x+dir.x*tail, ty=y+dir.y*tail-DROP*tail*tail;
  const body=tail>=0 && Math.abs(tx-d.x)<.087 && ty>=d.y-.018 && ty<=d.y+.129;
  let length=tail;
  if (!body) {
    let h=0;
    for (let i=0;i<3;i++) {
      const disc=dir.y*dir.y+4*DROP*(y-h);
      if (disc<0) return;
      length=(dir.y+Math.sqrt(disc))/(2*DROP);
      h=surface(race,cam-z-dir.z*length);
    }
  }
  if (length<0 || length>3.3) return;
  const endZ=z+dir.z*length, s=cam-endZ, endX=x+dir.x*length;
  if (endZ>LIP+.045 || endZ< -2.8 || Math.abs(endX-center(race,s))>width(race,s)+.075) return;
  jet.on=true; jet.contact=body;
  jet.ox=x; jet.oy=y; jet.oz=z;
  jet.x=endX; jet.z=endZ; jet.y=body ? clamp(ty,d.y+.006,d.y+.112) : surface(race,s)+.005;
  jet.arc=DROP*length*length;
}
