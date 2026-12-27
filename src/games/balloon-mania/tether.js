import { send, approach } from './home.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const segments = 12;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const createLine = () => Array.from({ length: segments + 1 }, () => ({ x: 0, y: 0, z: 0 }));

// Rebuild the same curve used by hit tests and rendering. Held points are
// material points on the string, so they never slide as a second hand joins.
export function cord(a, t, eye, floor, boxes) {
  for (const box of boxes)
    if (
      a.y > box.max[1] &&
      a.x > box.min[0] - 0.05 &&
      a.x < box.max[0] + 0.05 &&
      a.z > box.min[2] - 0.05 &&
      a.z < box.max[2] + 0.05
    )
      floor = Math.max(floor, box.max[1] - 0.06);
  const length = Math.max(0.09, Math.min(a.y - floor - 0.08, Math.max(0.31, a.y - eye + 0.38)));
  if (!a.grips.length) a.length = length - 0.07;
  const root = a.line[0];
  root.x = a.x;
  root.y = a.y - 0.07;
  root.z = a.z;
  let start = 0;
  for (const g of a.grips) {
    if (!g.slot) continue;
    const p = a.line[start],
      q = g.p;
    const slack = clamp((a.length * (g.slot - start)) / segments - distance(p, q), 0, 0.23);
    for (let i = start + 1; i <= g.slot; i++) {
      const u = (i - start) / (g.slot - start),
        sag = Math.sin(Math.PI * u) * slack;
      const r = a.line[i];
      r.x = p.x + (q.x - p.x) * u + sag * 0.46;
      r.y = p.y + (q.y - p.y) * u - sag * 0.41;
      r.z = p.z + (q.z - p.z) * u + sag * 0.19;
    }
    start = g.slot;
  }
  const p = a.line[start];
  const rest = Math.max(0, Math.min(p.y - floor - 0.065, a.length * (1 - start / segments)));
  for (let i = start + 1; i <= segments; i++) {
    const u = (i - start) / (segments - start),
      r = a.line[i],
      sway = Math.min(1, rest * 3);
    r.x = p.x + sway * (0.038 * Math.sin(Math.PI * u) * Math.sin(t * 2 + a.id + u) - a.vx * 0.075 * u * u);
    r.z = p.z + sway * (0.026 * Math.sin(Math.PI * u) * Math.cos(t * 1.7 + a.id) - a.vz * 0.075 * u * u);
    r.y = p.y - rest * u;
    // Bend only the slack below the last hand. Both grip points stay fixed.
    if (a.aim && a.magnet) {
      const k = a.magnet * u * u;
      r.x += (a.aim.x - r.x) * k;
      r.y += (a.aim.y - r.y) * k;
      r.z += (a.aim.z - r.z) * k;
    }
  }
}
function gripOf(h, held, useTip) {
  if (!h) return null;
  const shape = h.shape;
  if (h.hand && !shape) return null;
  const pinch = (shape?.pinch ?? 0) > (held ? 0.3 : 0.66);
  const closed = pinch || (shape?.curl ?? 0) > (held ? 0.28 : 0.53) || h.active;
  // Keep measuring the same point through release.
  const tip = useTip ?? pinch;
  const p = tip && shape?.tip ? shape.tip : (shape?.palm ?? h);
  return Number.isFinite(p.x + p.y + p.z) ? { x: p.x, y: p.y, z: p.z, closed, tip } : null;
}

// Resolve both hands against the preceding frame before releasing either.
// This also permits a same-frame handoff and two independent rescues.
export function grab(animals, hands, events, latched) {
  for (const h of hands) {
    if (latched.has(h.id)) {
      const grip = gripOf(h, true);
      if (!grip || grip.closed) continue;
      latched.delete(h.id);
    }
    const p = gripOf(h, false);
    if (!p?.closed || animals.some((a) => a.grips.some((g) => g.id === h.id))) continue;
    let best = 1,
      chosen,
      slot;
    for (const a of animals) {
      if (
        (a.mode !== 'free' && a.mode !== 'held') ||
        a.cool > 0 ||
        a.reachScale < 0.85 ||
        a.grips.length >= 2
      )
        continue;
      const body = distance(a, p) / 0.205;
      if (body <= best && !a.grips.some((g) => g.slot === 0)) {
        best = body;
        chosen = a;
        slot = 0;
      }
      for (let j = 1; j <= segments; j++) {
        const q = a.line[j];
        const d = distance(p, q) / (j === segments ? 0.094 : 0.086);
        if (d >= best || a.grips.some((g) => g.slot === j)) continue;
        best = d;
        chosen = a;
        slot = j;
      }
    }
    if (!chosen) continue;
    const a = chosen;
    a.mode = 'held';
    a.grips.push({
      id: h.id,
      p,
      slot,
      startY: p.y,
      lost: 0,
      lift: slot ? Math.max(0.17, 0.07 + (a.length * slot) / segments) : 0.035,
    });
    a.grips.sort((x, y) => x.slot - y.slot);
    events.grab?.(a);
  }
}

function drop(a) {
  a.mode = 'free';
  a.aim = null;
  a.cool = 0.3;
  a.owner = null;
  a.vx *= 0.43;
  a.vz *= 0.43;
  a.vy = clamp(a.vy * 0.22 + 0.29 + a.pull * 0.8, 0.12, 0.62);
  a.release = 0.32;
}
export function carry(a, dt, hands, socket, events, latched) {
  a.aim = socket.target;
  a.magnet = 0;
  for (let j = a.grips.length - 1; j >= 0; j--) {
    const g = a.grips[j];
    const hand = hands.find((h) => h.id === g.id);
    const p = gripOf(hand, true, g.p.tip);
    if (!p) {
      g.distance = g.farthest = undefined;
      g.lost += dt;
      if (g.lost > 0.38) a.grips.splice(j, 1);
      continue;
    }
    g.lost = 0;
    const pull = approach(p, g, socket.target, dt);
    const shape = hand.shape;
    // Allow a soft pinch on approach, never a fully open hand.
    if (!p.closed && !(pull > 0 && (shape?.pinch > 0.2 || shape?.curl > 0.2))) {
      a.grips.splice(j, 1);
      continue;
    }
    a.magnet = Math.max(a.magnet, pull);
    if (pull === 1 && !socket.used) {
      for (const held of a.grips) latched.add(held.id);
      send(a, socket, events);
      return;
    }
    g.p = p;
    if (g.slot && !g.squeaked && g.startY - p.y > 0.055) {
      events.sound?.(a, 'stretch');
      g.squeaked = true;
    }
  }
  if (!a.grips.length) {
    drop(a);
    return;
  }
  // The highest grip controls the tether. A lower hand can tension the
  // slack below it, but can never drag the body away from a direct hold.
  const g = a.grips[0].lost && a.grips.length > 1 ? a.grips[1] : a.grips[0],
    p = g.p;
  a.owner = g.id;
  a.grip = p;
  a.lift = g.lift;
  if (g.lost) return;
  const hanging = g.slot > 0;
  // Limit the extra tension from the lower grip so crossing hands cannot
  // yank the animal. Releasing the upper hand transfers the entire load.
  const lower = a.grips[1];
  const tension =
    hanging && lower && lower !== g && !lower.lost
      ? clamp(p.y - lower.p.y - (lower.lift - g.lift), 0, 0.24) * 0.33
      : 0;
  a.pull = hanging ? clamp(g.startY - p.y, 0, 0.38) : 0;
  const spring = hanging ? 35 : 115,
    damping = hanging ? 7.6 : 20;
  const stretch = hanging ? clamp(distance(a, p) - g.lift, 0, 0.18) : 0;
  a.stretch += (stretch * 0.52 - a.stretch) * Math.min(1, dt * 13);
  for (const axis of ['x', 'y', 'z']) {
    const v = 'v' + axis;
    const offset = axis === 'y' ? g.lift - tension : 0;
    const pull = (p[axis] + offset - a[axis]) * spring;
    a[v] += (clamp(pull, -32, 32) - damping * a[v]) * dt;
    a[axis] += a[v] * dt;
  }
}
