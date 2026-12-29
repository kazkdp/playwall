import { MathUtils, Vector3 } from 'three';
import { WALL } from './formations.js';

const { clamp } = MathUtils;
export const BUBBLE = .58, RADIUS = .08, SUPER = .198, PALM = .088;
export function palm(id) {
  return {
    id, valid: false, ready: false, pulse: 0, reach: 0,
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
  out.set(head.x + clamp(x,-.31,.31), head.y + clamp(y,-.51,-.25), head.z-.41);
  const min = BUBBLE + r + .012;
  out.z = Math.max(.035, head.z-Math.sqrt(Math.max(.16, min*min-(out.x-head.x)**2-(out.y-head.y)**2)));
}

// Express reflected angle in wall spans. An edge-on palm still sends the
// ball into the arena. Correction is local, bounded and fades on angled shots.
export function aim(out, s, b, h) {
  out.copy(b.v);
  if (out.lengthSq() < .12) out.set(0,0,1);
  else {
    out.normalize();
    // The serve curves into reach. Limit that lateral drift before reflection.
    out.x *= .34;
    out.y *= .34;
    out.normalize();
  }
  out.reflect(h.n);
  const dx = clamp((b.p.x-h.p.x)*1.3,-.13,.13);
  const dy = clamp((b.p.y-h.p.y)*1.1,-.1,.1);
  const x = out.x + h.v.x*.56 + dx;
  const y = out.y + h.v.y*.52 + dy;
  out.set(x * s.dx * 5.8 + .18*b.p.x, y * s.dy * 3.45 + .14*b.p.y, WALL);
  const aid = clamp((s.shots-4)*.045+s.failed*.11, 0, .44);
  if (s.revealed && aid > 0 && Math.hypot(x,y) < .43) {
    const k = (b.p.z-WALL)/(b.p.z-s.star.z);
    const tx = b.p.x + (s.star.x-b.p.x)*k, ty = b.p.y + (s.star.y-b.p.y)*k;
    const distance = Math.hypot(tx-out.x,ty-out.y);
    const f = Math.min(.38, aid*Math.min(s.size*2.2, Math.max(s.dx,s.dy))/(distance || 1));
    out.x += (tx-out.x)*f;
    out.y += (ty-out.y)*f;
  }
  return out;
}

export function collidingTile(s, b) {
  const p = b.p;
  let best = Infinity, hit = null;
  for (const t of s.tiles) {
    if (!t.alive || t.crack) continue;
    const dz = Math.max(0, Math.abs(t.z-p.z)-s.depth*.5);
    if (dz > b.r) continue;
    const x = Math.abs(t.x-p.x), y = Math.abs(t.y-p.y);
    const d = Math.max(0,x-s.dx*.473)**2 + Math.max(0,y-s.dy*.473)**2 + dz*dz;
    if (d <= b.r*b.r && x*x+y*y < best) {
      best = x*x+y*y;
      hit = t;
    }
  }
  return hit;
}
