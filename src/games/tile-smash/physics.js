import { Vector3, MathUtils } from 'three';
import { WALL } from './stages.js';

const { clamp } = MathUtils;
export const BUBBLE = .58, PALM = .17, SMASH = .55;
export const BLOCK = 0, FIRE = 1, MEGA = 2;
export const palm = () => ({
  open: false, p: new Vector3(), last: new Vector3(), v: new Vector3(),
  n: new Vector3(), recoil: 0,
});

// No grab state. Reject stale poses, controllers and closed fists.
export function track(h, side, hands, dt, glassZ) {
  const was = h.open;
  h.open = false;
  h.recoil = Math.max(0, h.recoil - dt);
  for (let i = 0; i < hands.length; i++) {
    const input = hands[i], s = input.shape;
    if (input.id !== side || !input.hand || !s || s.curl > .55) continue;
    if (!Number.isFinite(s.palm.x + s.palm.y + s.palm.z + s.normal.x + s.normal.y + s.normal.z)) continue;
    h.open = true;
    h.last.copy(h.p);
    h.p.copy(s.palm);
    h.p.z -= glassZ;
    h.n.copy(s.normal).normalize();
    if (!was || h.p.distanceToSquared(h.last) > .35 ** 2) h.last.copy(h.p);
    h.v.subVectors(h.p, h.last).divideScalar(Math.max(dt, .004)).clampLength(0, 2);
    break;
  }
}

// Closest approach in relative coordinates. Palm and ball can both cross
// the entire contact region between consecutive tracking samples.
export function swept(a, b, h, radius, start = 0, end = 1) {
  if (!h.open) return false;
  const u = h.p.x - h.last.x, v = h.p.y - h.last.y, w = h.p.z - h.last.z;
  const x = a.x - h.last.x - u * start, y = a.y - h.last.y - v * start, z = a.z - h.last.z - w * start;
  const dx = b.x - a.x - u * (end - start), dy = b.y - a.y - v * (end - start), dz = b.z - a.z - w * (end - start);
  const t = clamp(-(x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
  return (x + t * dx) ** 2 + (y + t * dy) ** 2 + (z + t * dz) ** 2 <= radius * radius;
}

// Start steering before the tangent. Reserve the full bubble even if the
// player steps closer or ducks. Choose a side once to avoid left/right flips.
export function avoidHead(b, head) {
  const p = b.p, dy = p.y - head.y, dz = p.z - head.z;
  const safe = BUBBLE + b.r;
  const gap = safe * safe - dy * dy - dz * dz;
  if (gap < -.075) return;
  const dx = p.x - head.x;
  if (!b.side) b.side = Math.sign(dx) || 1;
  const span = gap > .075 ? Math.sqrt(gap) : (gap + .075) / Math.sqrt(.3);
  if (Math.abs(dx) < span) p.x = head.x + b.side * span;
}

export function assist(out, reflection, magnet) {
  return out.copy(reflection).normalize().multiplyScalar(.55)
    .addScaledVector(magnet.normalize(), .45).normalize();
}

export function makeAim() {
  const reflected = new Vector3(), magnet = new Vector3();
  return function aim(s, b, h, speed) {
    const p = b.p, idol = s.idol, d = s.size;
    reflected.copy(b.v).normalize().reflect(h.n).addScaledVector(h.v, .32);
    // Keep even an edge-on block inside the playfield. Map the reflected
    // angle into tile spans around the neutral return lane.
    const x = clamp(p.x * .55 + clamp(reflected.x, -1, 1) * d * 4, -4 * d, 4 * d);
    const y = clamp(p.y * .5 - .6 * d + clamp(reflected.y, -1, 1) * d * 2, -2.28 * d, .72 * d);
    let nearest = Infinity, target = idol, exposed = true;
    for (let i = 0; i < 36; i++) {
      const t = s.tiles[i];
      if (!t.hp || t.delay) continue;
      if (Math.abs(t.x - idol.x) < d * .65 && Math.abs(t.y - idol.y) < d * .65) exposed = false;
      const dist = (t.x - x) ** 2 + (t.y - y) ** 2;
      if (dist < nearest) { target = t; nearest = dist; }
    }
    if (exposed) target = idol;
    reflected.set(x - p.x, y - p.y, WALL - p.z);
    // With no wall left, interpret the palm angle around the moving nose.
    if (!s.remaining) {
      reflected.set(idol.x + .9 * x / 4 - p.x, idol.y + .4 * (y + .6 * d) - p.y, idol.z - p.z);
    }
    magnet.subVectors(target, p);
    assist(b.v, reflected, magnet).multiplyScalar(speed);
  };
}
