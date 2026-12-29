import { MathUtils, Vector3 } from 'three';
import { WALL } from './formations.js';

const { clamp } = MathUtils;
export const BUBBLE = .58, RADIUS = .08, SUPER = .198, PALM = .088;
export function palm(id) {
  return {
    id, anchor:new Vector3(), direction:new Vector3(), valid: false, ready: false, pulse: 0, reach: 0,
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
  // Project short reaches radially onto the safe sphere. Pushing Z alone
  // can leave a low seated palm just outside both contact volumes.
  const min=BUBBLE+r+.006;
  const u=clamp(x,-.31,.31),v=clamp(y,-.51,-.25);
  const w=h.valid?clamp(head.z-h.p.z,.29,.63):.45;
  const stretch=clamp(min/Math.hypot(u,v,w),1,1.55);
  out.set(head.x+u*stretch,head.y+v*stretch,
    Math.max(.035,head.z-Math.sqrt(Math.max(.085,min*min-(u*u+v*v)*stretch*stretch))));
}

// Work in projected cell units so the same small tilt covers a similar
// fraction of a wide, tall or child-sized opening. Never target the reactor.
export function aim(out,s,b,h,head=null) {
  const nx=-2*h.n.x*h.n.z, ny=-2*h.n.y*h.n.z;
  const x=nx+clamp(h.v.x,-.5,.5)*1.26+clamp((b.p.x-h.p.x)*.74,-.08,.08);
  const y=ny+clamp(h.v.y,-.5,.5)*1.14+clamp((b.p.y-h.p.y)*.74,-.08,.08);
  const ax=clamp(x*6.7+(head?(h.p.x-head.x)*2.4:0),-10,10);
  const ay=clamp(y*4.7+(head?(h.p.y-head.y+.36)*2.8:0),-7,7);
  out.set(ax*s.dx,ay*s.dy,WALL);
  if(!head) return out;

  // Only a changed return can increase help. Compare to the last intentional
  // pose, not to incoming ball velocity (which changes even for a still hand).
  const active=h.v.lengthSq()>.0036 || h.anchor.distanceToSquared(h.p)>.00032 ||
    h.direction.distanceToSquared(h.n)>.0012;
  if(active) { h.anchor.copy(h.p); h.direction.copy(h.n); }
  let best=Infinity,tx=0,ty=0;
  for(const t of s.keys) {
    if(!t.alive || t.crack) continue;
    const k=(b.p.z-WALL)/(b.p.z-t.z);
    const u=(b.p.x+(t.x-b.p.x)*k-out.x)/s.dx;
    const v=(b.p.y+(t.y-b.p.y)*k-out.y)/s.dy;
    const d=Math.hypot(u,v);
    if(d<best && ax*t.x/s.dx>=-.55 && ay*t.y/s.dy>=-.44) {
      best=d; tx=u; ty=v;
    }
  }
  const help=active ? clamp((s.failed-2)*.37,0,3.7) : 0;
  const range=(s.level===0?1.82:1.09)+help;
  if(best<range && best>0) {
    const a=Math.min(.92,((s.level===0?.54:.34)+help*.79)/best);
    out.x+=tx*s.dx*a; out.y+=ty*s.dy*a;
    if(help>0) s.assists++;
  }
  return out;
}

// Sweep the orb against a local, radius-expanded oriented box. Return time
// in seconds and the first entering face normal transformed to wall space.
// The same proxy describes both sides of tiles and the rear flippers.
export function sweepBox(p,v,r,t,max,n) {
  const c=Math.cos(t.yaw), s=Math.sin(t.yaw);
  const dx=p.x-t.x, dz=p.z-t.z;
  const x=dx*c-dz*s, y=p.y-t.y, z=dx*s+dz*c;
  const u=v.x*c-v.z*s, w=v.x*s+v.z*c;
  const a=t.w*.458+r, b=t.h*.458+r, d=t.d*.5+r;
  let near=-Infinity, far=max, axis=0, sign=1;
  for(let i=0;i<3;i++) {
    const q=i===0?x:i===1?y:z, speed=i===0?u:i===1?v.y:w, extent=i===0?a:i===1?b:d;
    if(Math.abs(speed)<1e-8) {
      if(Math.abs(q)>extent) return Infinity;
      continue;
    }
    const dir=speed>0?-1:1;
    const enter=(dir*extent-q)/speed;
    if(enter>near) { near=enter; axis=i; sign=dir; }
    far=Math.min(far,(-dir*extent-q)/speed);
    if(near>far) return Infinity;
  }
  if(far<0 || near===-Infinity) return Infinity;
  if(axis===0) n.set(c*sign,0,-s*sign);
  else if(axis===1) n.set(0,sign,0);
  else n.set(s*sign,0,c*sign);
  return Math.max(0,near);
}
