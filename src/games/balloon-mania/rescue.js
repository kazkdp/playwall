import { contain } from './flight.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const segments = 12;
const point = () => ({ x: 0, y: 0, z: 0 });

// The same polyline drives both the rendered cord and the hit test.
function cord(a, t, eye, floor) {
  const length = Math.min(a.y - floor - 0.08, Math.max(0.31, a.y - eye + 0.38));
  const held = a.mode === 'held' && a.lift > 0.16;
  const knot = held ? clamp(Math.round((segments * a.lift) / Math.max(0.01, length)), 1, segments) : segments;
  for (let j = 0; j <= segments; j++) {
    const p = a.line[j],
      u = Math.min(1, j / knot),
      sag = Math.sin(Math.PI * u);
    p.x = a.x + 0.038 * sag * Math.sin(t * 2 + a.id + u);
    p.z = a.z + 0.026 * sag * Math.cos(t * 1.7 + a.id);
    p.y = a.y - 0.07 - ((length - 0.07) * j) / segments;
    if (held) {
      p.x += (a.grip.x - a.x) * u;
      p.z += (a.grip.z - a.z) * u;
      p.y = a.y - 0.07 + (a.grip.y - a.y + 0.07) * u - Math.max(0, j - knot) * 0.025;
    }
  }
}
function lineDistance(p, line) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i],
      x = b.x - a.x,
      y = b.y - a.y,
      z = b.z - a.z;
    const u = clamp(
      ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1),
      0,
      1,
    );
    best = Math.min(best, Math.hypot(p.x - a.x - u * x, p.y - a.y - u * y, p.z - a.z - u * z));
  }
  return best;
}
function gripOf(h, held, useTip) {
  if (!h) return null;
  const shape = h.shape;
  if (h.hand && !shape) return null;
  const pinch = (shape?.pinch ?? 0) > (held ? 0.3 : 0.66);
  const closed = pinch || (shape?.curl ?? 0) > (held ? 0.28 : 0.53) || h.active;
  // Keep measuring the original grip point during release. Switching
  // from the pinch midpoint to the palm can erase the forward motion.
  const tip = useTip ?? pinch;
  const p = tip && shape?.tip ? shape.tip : (shape?.palm ?? h);
  return Number.isFinite(p.x + p.y + p.z) ? { x: p.x, y: p.y, z: p.z, closed, tip } : null;
}
function nearest(animals, p) {
  let pick = null,
    score = Infinity;
  for (const a of animals) {
    if (a.mode !== 'free' || a.cool > 0) continue;
    const d = Math.min(dist(a, p) / 0.205, lineDistance(p, a.line) / 0.086);
    if (d <= 1 && d < score) {
      pick = a;
      score = d;
    }
  }
  return pick;
}
function drop(a) {
  a.mode = 'free';
  a.cool = 0.3;
  a.owner = null;
  a.vx = 0;
  a.vy = 0.08;
  a.vz = 0;
}
function send(a) {
  a.mode = 'return';
  a.owner = null;
  a.travel = 0;
  a.from = { x: a.x, y: a.y, z: a.z };
}
function carry(a, dt, h, s) {
  const p = gripOf(h, true, a.grip.tip);
  if (!p) {
    a.lost += dt;
    if (a.lost > 0.38) drop(a);
    return;
  }
  a.lost = 0;
  const near = p.z < 0.4 && Math.abs(p.x) < s.width * 0.6 + 0.12 && Math.abs(p.y) < s.height * 0.6 + 0.15;
  // Only a small forward movement is needed, even across a large room.
  const forward = a.startZ - p.z > 0.075 || a.grip.z - p.z > 0.016;
  if (near || (!p.closed && forward)) {
    send(a);
    return;
  }
  if (!p.closed) {
    drop(a);
    return;
  }
  a.grip = p;
  const hanging = a.lift > 0.16;
  const spring = hanging ? 30 : 115,
    damping = hanging ? 7 : 20;
  for (const k of ['x', 'y', 'z']) {
    const v = 'v' + k,
      goal = p[k] + (k === 'y' ? a.lift : 0);
    a[v] += ((goal - a[k]) * spring - damping * a[v]) * dt;
    a[k] += a[v] * dt;
  }
}

export function createRescue() {
  let t = 0,
    eye,
    saved = 0;
  const animals = Array.from({ length: 10 }, (_, id) => ({
    id,
    mode: 'waiting',
    x: 0,
    y: 0,
    z: 0.03,
    r: 0.17,
    vx: 0,
    vy: 0,
    vz: 0,
    cool: 0,
    scale: 0,
    line: Array.from({ length: segments + 1 }, point),
  }));
  function step(dt, s, head, boxes, hands, events = {}) {
    t += dt;
    eye = eye === undefined ? head.y : eye + (head.y - eye) * (1 - Math.exp(-4 * dt));
    const free = animals.filter((a) => a.mode !== 'home' && a.mode !== 'return');
    for (const [i, a] of free.entries()) {
      const age = t - a.id * 0.135;
      if (age < 0) continue;
      a.ox = a.x;
      a.oz = a.z;
      if (a.mode === 'waiting') {
        a.mode = 'free';
        a.cool = 0.5;
        a.x = ((a.id % 5) - 2) * s.width * 0.135;
        a.z = Math.max(0.2, s.z0 + a.r);
      }
      a.scale = Math.min(1, age * 2.4);
      a.cool = Math.max(0, a.cool - dt);
      if (a.mode === 'held') {
        carry(
          a,
          dt,
          hands.find((h) => h.id === a.owner),
          s,
        );
      } else {
        // Fan in front of the player. Each arc sweeps back into easy reach.
        const lane = free.length <= 3 ? i - (free.length - 1) / 2 : (i % 5) - 2;
        const angle = lane * 0.51 + 0.23 * Math.sin(t * 0.69 + a.id);
        const radius =
          0.51 + (0.5 + 0.5 * Math.sin(t * 0.93 + a.id * 2.3)) * (free.length <= 3 ? 0.09 : 0.48);
        const high = a.id % 2 === 0 && free.length > 2;
        const rise = high ? 0.46 + 0.39 * Math.sin(t * 0.75 + a.id) : -0.21 + 0.13 * Math.sin(t + a.id);
        const tx = head.x + radius * Math.sin(angle),
          tz = head.z - radius * Math.cos(angle);
        const ty = clamp(eye + rise, s.floorY + 0.4, s.ceilY - 0.2);
        const gain = 1 - Math.exp(-dt * 5);
        a.vx += (clamp((tx - a.x) * 2, -1, 1) - a.vx) * gain;
        a.vy += (clamp((ty - a.y) * 2, -1, 1) - a.vy) * gain;
        a.vz += (clamp((tz - a.z) * 2, -1.45, 1.45) - a.vz) * gain;
        for (const b of free) {
          if (a === b || b.mode === 'waiting') continue;
          const d = dist(a, b);
          if (d < 0.37 && d > 0.001) {
            const f = ((0.37 - d) * dt * 23) / d;
            a.vx += (a.x - b.x) * f;
            a.vy += (a.y - b.y) * f;
            a.vz += (a.z - b.z) * f;
          }
        }
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.z += a.vz * dt;
      }
      contain(a, s, head, boxes);
      cord(a, t, eye, s.floorY);
    }
    for (const h of hands) {
      const p = gripOf(h, false);
      if (!p?.closed || animals.some((a) => a.owner === h.id)) continue;
      const a = nearest(animals, p);
      if (!a) continue;
      Object.assign(a, {
        mode: 'held',
        owner: h.id,
        lost: 0,
        grip: p,
        startZ: p.z,
        lift: dist(a, p) < 0.18 ? 0.035 : Math.max(0.17, a.y - p.y),
      });
      events.grab?.(a);
    }
    for (const a of animals) {
      if (a.mode !== 'return') continue;
      a.travel = Math.min(1, a.travel + dt / 0.78);
      const u = a.travel * a.travel * (3 - 2 * a.travel);
      a.x = a.from.x * (1 - u) + ((a.id % 5) - 2) * s.width * 0.15 * u;
      a.y = a.from.y * (1 - u) + s.height * (a.id < 5 ? 0.012 : -0.26) * u + 0.13 * Math.sin(Math.PI * u);
      a.z = a.from.z * (1 - u) + 0.025 * u;
      a.scale = 1 + (Math.min(s.width * 0.34, s.height * 0.57) - 1) * u;
      if (a.travel === 1) {
        a.mode = 'home';
        saved++;
        events.home?.(a);
      }
    }
  }
  return {
    step,
    animals,
    get saved() {
      return saved;
    },
    clear() {
      animals.length = 0;
    },
  };
}
