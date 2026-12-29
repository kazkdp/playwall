import { clamp, toLocal, toRoom } from './room.js';

// A grid only for detours around scanned obstacles. Closely spaced targets
// within the reserved town take the continuous, direct path.
function navigation(room, f) {
  const step = 0.08,
    pad = Math.min(0.115, 0.14 * f.scale);
  const cols = Math.ceil((room.x1 - room.x0) / step),
    rows = Math.ceil((room.z1 - room.z0) / step);
  const valid = new Uint8Array(cols * rows),
    queue = new Int32Array(valid.length),
    parent = new Int32Array(valid.length);
  const x = (i) => room.x0 + ((i % cols) + 0.5) * step,
    z = (i) => room.z0 + (Math.floor(i / cols) + 0.5) * step;
  const index = (a, b) =>
    clamp(Math.floor((a - room.x0) / step), 0, cols - 1) +
    cols * clamp(Math.floor((b - room.z0) / step), 0, rows - 1);
  for (let i = 0; i < valid.length; i++) valid[i] = room.clear(x(i), z(i), pad + 0.041);
  const offsets = [1, -1, cols, -cols];
  let start = -1,
    end = -1,
    size = 0;
  return (p, goal) => {
    const origin = index(p.x, p.z),
      target = index(goal.x, goal.z);
    if (origin !== start || target !== end) {
      start = origin;
      end = target;
      parent.fill(-1);
      parent[start] = start;
      queue[0] = start;
      size = 1;
      let nearest = start,
        distance = Infinity;
      for (let k = 0; k < size; k++) {
        const a = queue[k],
          d = (x(a) - goal.x) ** 2 + (z(a) - goal.z) ** 2;
        if (d < distance) {
          nearest = a;
          distance = d;
        }
        if (a === end) break;
        for (const off of offsets) {
          const b = a + off;
          if (valid[b] && parent[b] === -1 && Math.abs(x(a) - x(b)) < 0.09) {
            parent[b] = a;
            queue[size++] = b;
          }
        }
      }
      while (parent[nearest] !== start) nearest = parent[nearest];
      queue[0] = nearest;
    }
    const next = queue[0];
    if (next !== target || !room.clear(goal.x, goal.z, pad)) {
      goal.x = x(next);
      goal.z = z(next);
    }
  };
}

export function steering(room, f) {
  let owner = null,
    missing = 0,
    stable = 0,
    lastX = 0,
    lastZ = 0;
  const p = {},
    goal = {},
    local = {},
    route = navigation(room, f);
  const inside = (a) => Math.abs(a.x) < f.W / 2 - 0.12 && Math.abs(a.z) < f.D / 2 - 0.12;
  return function move(dt, hands, floor, pit) {
    let best = null,
      down = 0.105;
    for (const h of hands) {
      const d = h.dir;
      if (!d || !Number.isFinite(h.x + h.y + h.z + d.x + d.y + d.z) || h.y < floor + 0.055) continue;
      const slope = -d.y / Math.hypot(d.x, d.y, d.z);
      if (!(slope > 0.105)) continue;
      if (h.id === owner) {
        best = h;
        break;
      }
      if (slope > down) {
        best = h;
        down = slope;
      }
    }
    pit.aiming = false;
    if (!best || (owner && best.id !== owner && missing < 0.19)) {
      missing += dt;
      if (missing > 0.065) stable = 0;
      return null;
    }
    const d = best.dir,
      t = (floor - best.y) / d.y;
    const x = best.x + t * d.x,
      z = best.z + t * d.z;
    if (!Number.isFinite(x + z)) return null;
    // A short occlusion still freezes the hole. Only a returning ray
    // from the same hand, close to the last hit, can resume immediately.
    const shift = Math.hypot(x - lastX, z - lastZ);
    if (best.id !== owner || shift > (missing ? 0.12 : 1.25)) stable = 0;
    owner = best.id;
    missing = 0;
    lastX = x;
    lastZ = z;
    stable += dt;
    if (stable < 0.085) return null;
    if (stable - dt < 0.085) {
      pit.pulse = Math.max(pit.pulse, 0.86);
      pit.heavy = 1;
    }
    pit.aiming = true;
    toRoom(f, pit.x, pit.z, p);
    goal.x = clamp(x, room.x0, room.x1);
    goal.z = clamp(z, room.z0, room.z1);
    toLocal(f, goal.x, goal.z, local);
    // The centre may visit other clear floor, but keep the full mouth
    // inside the town when pointing at an obstructed edge. Perimeter
    // track is still within biting distance of this inset.
    const radius = pit.r * f.scale;
    if (
      inside(pit) &&
      !room.clear(goal.x, goal.z, radius) &&
      Math.abs(local.x) < f.W / 2 + 0.12 &&
      Math.abs(local.z) < f.D / 2 + 0.12
    ) {
      const w = f.W / 2 - pit.r,
        z = f.D / 2 - pit.r;
      toRoom(f, clamp(local.x, -w, w), clamp(local.z, -z, z), goal);
    } else if (!inside(local) || !inside(pit)) route(p, goal);
    const dx = goal.x - p.x,
      dz = goal.z - p.z,
      dist = Math.hypot(dx, dz);
    const dead = Math.min(0.026, 0.009 + 0.004 * Math.hypot(t * d.x, t * d.z));
    if (dist > dead) {
      const k = Math.min(
        ((1 - Math.exp(-23 * dt)) * (dist - dead)) / dist,
        (dt * (1.05 + Math.min(2.8, stable * 5))) / dist,
      );
      const nx = p.x + k * dx,
        nz = p.z + k * dz;
      if (room.clear(nx, nz, 0.065 * f.scale)) toLocal(f, nx, nz, pit);
    }
    return best;
  };
}
