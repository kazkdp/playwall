import { Box3, Vector3 } from 'three';

export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const ease = t => (t = clamp(t), t * t * (3 - 2 * t));
export const finite = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

// Stage metres throughout. XR mesh bounds arrive in world axes, including on rotated walls.
export function survey(group, room, area, planes) {
  group.updateWorldMatrix(true, false);
  const inv = group.matrixWorld.clone().invert(), boxes = [], edges = [];
  const floor = area.floorY;
  for (const b of room.furniture?.() || []) {
    const box = new Box3(new Vector3().fromArray(b.min), new Vector3().fromArray(b.max)).applyMatrix4(inv);
    if (box.max.y > floor + .04) boxes.push(box);
  }
  for (const [obj, plane] of planes || []) {
    if (!obj || !plane?.polygon?.length) continue;
    obj.updateWorldMatrix(true, false);
    const m = inv.clone().multiply(obj.matrixWorld);
    const pts = Array.from(plane.polygon, p => new Vector3(p.x, p.y || 0, p.z).applyMatrix4(m));
    const label = String(plane.semanticLabel || '').toLowerCase();
    if (plane.orientation === 'vertical' || /^(wall|wall_face|door|window|floor)$/.test(label)) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i+1)%pts.length];
        if (Math.hypot(b.x-a.x,b.z-a.z) > .02) edges.push([a,b]);
      }
    } else if (label !== 'ceiling') {
      const box = new Box3().setFromPoints(pts);
      if (box.max.y > floor+.12 && box.min.y < area.ceilY-.08) {
        box.min.y = floor;
        boxes.push(box);
      }
    }
  }
  return { ...area, boxes, edges, glass: room.glassZ, floor };
}

export function clear(s, x, y, z, r, floor = false) {
  if (x-r < s.x0 || x+r > s.x1 || z+r > s.z1 || y+r > s.ceilY) return false;
  if (floor && z-r < Math.max(.025,s.z0)) return false;
  for (const [a,b] of s.edges) {
    const dx = b.x-a.x, dz = b.z-a.z;
    const t = clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
    if ((x-a.x-t*dx)**2+(z-a.z-t*dz)**2 < r*r) return false;
  }
  for (const b of s.boxes) {
    if (b.min.y > y+r || (!floor && b.max.y < y-r)) continue;
    if ((x-clamp(x,b.min.x,b.max.x))**2+(z-clamp(z,b.min.z,b.max.z))**2 < r*r) return false;
  }
  return true;
}

export function opening(s, eye) {
  const h = clamp(eye.y-s.floor,.65,2.2);
  let best = null, score = -Infinity;
  for (let r = clamp(.37*h,.44,.63); r >= .17; r -= .04) {
    for (let step = 0; step <= 18; step++) {
      const shift = Math.ceil(step/2)*.105*(step%2 ? -1 : 1);
      for (let d = .18; d < 1.65; d += .08) {
        const x = eye.x+shift, z = eye.z-d, distance = Math.hypot(shift,d);
        const value = 2.2*r - Math.abs(distance-h*.62)*.75 - Math.abs(shift)*.48 - Math.abs(x)*.09;
        if (value <= score || distance < r+.14 || distance > h*1.2+.2 || d < Math.abs(shift)*.59) continue;
        if (!clear(s,x,s.floor+.48,z,r+.035,true)) continue;
        best = { x, z, r, y:s.floor, sx:shift/h, sz:-d/h };
        score = value;
      }
    }
  }
  return best;
}

// Piecewise cubic Hermite with eased corners. Certify the actual sampled path,
// including the visible approach from the eye, before releasing the animal.
export function pathPoint(out, path, t) {
  const q = clamp(t)*(path.length-1), i = Math.min(path.length-2, Math.floor(q)), u = q-i;
  const a = path[Math.max(0,i-1)], b = path[i], c = path[i+1], d = path[Math.min(path.length-1,i+2)];
  const w = u*(1-u);
  return out.lerpVectors(b,c,ease(u)).addScaledVector(c,.42*w*(1-u)).addScaledVector(a,-.42*w*(1-u))
    .addScaledVector(b,.42*w*u).addScaledVector(d,-.42*w*u);
}

export function safe(s, eye, p, radius) {
  if (p.distanceTo(eye) < radius+.33 || !clear(s,p.x,p.y,p.z,radius)) return false;
  for (let i=1;i<9;i++) {
    const t=i/9;
    if (!clear(s,eye.x+(p.x-eye.x)*t,eye.y+(p.y-eye.y)*t,eye.z+(p.z-eye.z)*t,.025)) return false;
  }
  return true;
}

export function plan(s, eye, hole, size, side) {
  const p = new Vector3(), {x,y,z,r}=hole;
  const targetY = clamp(eye.y-.38,-s.height*.26,s.height*.23);
  for (const scale of [1,.74,.48,.3]) {
    const length = Math.min(size*scale,r*1.35,s.height*.88,s.width*.78);
    const pad = length*.56+.018;
    const level = clamp(eye.y-.45,y+.32,s.ceilY-pad-.06);
    for (const turn of [side,-side,0]) for (const lift of [0,.24,-.18]) {
      const dx = turn*Math.min(.37,z*.45), mid = Math.min(level+lift,s.ceilY-pad-.05);
      const endX = clamp(x*.32+dx*.4,-s.width*.26,s.width*.26);
      const path = [
        new Vector3(x,y+.13,z),
        new Vector3(x+dx*.18,(y+mid)*.5+.08,z),
        new Vector3(x+dx,mid,z*.95),
        new Vector3(x+dx*.62,mid+.11,z*.69),
        new Vector3(endX,targetY,s.glass+Math.min(.15,z*.26)),
        new Vector3(endX,targetY,s.glass-.32),
      ];
      let ok=true;
      for (let i=0;i<=50;i++) {
        pathPoint(p,path,i/50);
        if (p.z < s.glass) break;
        if (!safe(s,eye,p,pad)) { ok=false; break; }
      }
      if (ok) return {path,length};
    }
  }
  return null;
}

// Keep the full brass opening clear. Fan the pools across the floor,
// within steering distance from one spot. Each needs a route to the wall.
export function coves(s,eye,hole){
  const {x,y,z}=hole,pools=[];
  const r=clamp(hole.r*.49,.154,.279);
  for(const angle of [-.16,Math.PI+.16,.72,2.42,-1.57,.53,2.61,-.89,3.98,1.45,1.95]){
    for(const scale of [1,.81,.64]){
      const radius=r*scale, gap=hole.r*1.075+radius+.04;
      const p={x:x+gap*Math.cos(angle),y,z:z+gap*Math.sin(angle),r:radius};
      if(p.z>eye.z-.085||Math.hypot(p.x-eye.x,p.z-eye.z)<radius+.15)continue;
      if(!clear(s,p.x,y+.48,p.z,radius+.025,true))continue;
      if(pools.some(b=>Math.hypot(b.x-p.x,b.z-p.z)<b.r+p.r+.04))continue;
      if(!plan(s,eye,p,.21,Math.sign(x-p.x)))continue;
      pools.push(p);break;
    }
    if(pools.length===3)break;
  }
  // A tiny room can have just one clear patch. Share a cove safely
  // inside that footprint, temporarily contracting the deep aperture.
  if(!pools.length)pools.push({x:x+hole.r*.68,y,z,r:hole.r*.31,compact:true});
  return pools;
}
