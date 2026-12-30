import { MathUtils, Vector3 } from 'three';
import { WALL } from './formations.js';

const { clamp } = MathUtils;
export const BUBBLE = .58, RADIUS = .052, PALM = .088;
export function palm(id) {
  return {
    id, swing:0, valid: false, ready: false, pulse: 0, reach: 0,
    p: new Vector3(), last: new Vector3(), v: new Vector3(), n: new Vector3(),
    tip: new Vector3(), priorTip: new Vector3(), contact: new Vector3(),
  };
}
const finite = p => p && Number.isFinite(p.x + p.y + p.z);

// PlaySystem omits lost sources and hands reserved by the exit ring. A fresh
// sample seeds both endpoints, but never qualifies as a sweep by itself.
export function track(h, hands, dt, glassZ, stale) {
  const was = h.valid;
  h.valid = h.ready = false;
  h.swing=was?Math.max(0,h.swing-dt):0;
  h.pulse = Math.max(0, h.pulse - dt);
  h.v.setScalar(0);
  if (stale) return;
  for (const input of hands) {
    const s = input.shape;
    if (input.id !== h.id || !input.hand || !finite(s?.palm) || !finite(s.normal)) continue;
    if (h.n.copy(s.normal).lengthSq() < .25) continue;
    h.n.normalize();
    h.last.copy(h.p);
    h.priorTip.copy(h.tip);
    h.p.copy(s.palm);
    h.p.z -= glassZ;
    h.tip.copy(h.p);
    if (finite(s.tip)) {
      h.tip.copy(s.tip);
      h.tip.z -= glassZ;
      h.tip.sub(h.p).clampLength(0, .135).multiplyScalar(.84).add(h.p);
    }
    const curl = s.fingers?.[0] ?? s.curl ?? 0;
    h.reach = PALM - .018 * clamp(curl, 0, 1);
    if (was && (h.p.distanceTo(h.last) > .035 + dt * 6 || h.tip.distanceTo(h.priorTip) > .075 + dt * 7)) return;
    h.valid = true;
    if (!was) {
      h.last.copy(h.p);
      h.priorTip.copy(h.tip);
      return;
    }
    h.ready = true;
    h.v.subVectors(h.p, h.last).divideScalar(Math.max(dt, .005)).clampLength(0, .85);
    if(h.v.z<-.045 || h.v.x*h.v.x+h.v.y*h.v.y>.0081) h.swing=.095;
    return;
  }
}

// First sphere intersection in relative space over a slice of a tracking frame.
export function swept(a, b, last, p, r, start = 0, end = 1) {
  const u = p.x-last.x, v = p.y-last.y, w = p.z-last.z;
  const x = a.x-last.x-u*start, y = a.y-last.y-v*start, z = a.z-last.z-w*start;
  const dx = b.x-a.x-u*(end-start), dy = b.y-a.y-v*(end-start), dz = b.z-a.z-w*(end-start);
  const c = x*x+y*y+z*z-r*r;
  if (c <= 0) return 0;
  const proj = -(x*dx+y*dy+z*dz), speed = dx*dx+dy*dy+dz*dz;
  const disc = proj*proj-speed*c;
  if (proj <= 0 || disc < 0) return Infinity;
  const t = c / (proj + Math.sqrt(disc));
  return t <= 1 ? t : Infinity;
}

export function contactTime(b, h, start, end) {
  if (!h.ready) return Infinity;
  return Math.min(swept(b.prev,b.p,h.last,h.p,b.r+h.reach,start,end),
    swept(b.prev,b.p,h.priorTip,h.tip,b.r+.052,start,end));
}

export function avoidHead(b, head) {
  const safe = BUBBLE + b.r;
  const x = b.p.x-head.x, y = b.p.y-head.y;
  const gap = safe*safe-x*x-y*y;
  if (gap > 0) b.p.z = Math.min(b.p.z, head.z - Math.sqrt(gap));
}

export function intercept(out, state, h, r) {
  const head = state.head;
  const x = h.valid ? h.p.x-head.x : .17;
  const y = h.valid ? h.p.y-head.y : -.36;
  // Project short reaches radially onto the safe sphere. Pushing Z alone
  // can leave a low seated palm just outside both contact volumes.
  const min=BUBBLE+r+.006;
  const u=clamp(x,-.31,.31),v=clamp(y,-.51,-.25);
  const w=h.valid?clamp(head.z-h.p.z,.29,.63):.45;
  const stretch=clamp(min/Math.hypot(u,v,w),1,1.55);
  out.set(head.x+u*stretch,head.y+v*stretch,
    Math.max(.035,head.z-Math.sqrt(Math.max(.085,min*min-(u*u+v*v)*stretch*stretch))));
}

// Aim at the front contact plane. No attraction to the centre or rear wall.
export function aim(out,s,b,h) {
  const x=-2*h.n.x*h.n.z+clamp(h.v.x,-.5,.5)*1.3;
  const y=-2*h.n.y*h.n.z+clamp(h.v.y,-.5,.5)*1.3;
  const margin=b.r+.012;
  out.set(clamp(x*6.8*s.dx,margin-s.half,s.half-margin),
    clamp(y*4.8*s.dy,margin-s.roof,s.roof-margin),WALL+s.depth*.5+b.r);
  // Catch near misses at an exposed edge, particularly the final few tiles.
  if(s.remaining>=12) return out;
  let best=1.22, nearest=null;
  for(const t of s.tiles) {
    if(!t.alive || t.crack) continue;
    const d=Math.hypot((t.x-out.x)/s.dx,(t.y-out.y)/s.dy);
    if(d<best) { best=d; nearest=t; }
  }
  if(nearest && best>.55) {
    out.x=clamp(nearest.x,margin-s.half,s.half-margin);
    out.y=clamp(nearest.y,margin-s.roof,s.roof-margin);
  }
  return out;
}
