// Test the whole reach corridor, including the volume swept by the hand.
export function blocked(h, p, boxes, walls) {
  for (const f of boxes) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 3; i++) {
      const axis = i === 0 ? 'x' : i === 1 ? 'y' : 'z';
      const x = h[axis],
        v = p[axis] - x,
        a = f.min[i] - 0.085,
        b = f.max[i] + 0.085;
      if (Math.abs(v) < 1e-6) {
        if (x < a || x > b) {
          hi = -1;
          break;
        }
      } else {
        const t = (a - x) / v,
          u = (b - x) / v;
        lo = Math.max(lo, Math.min(t, u));
        hi = Math.min(hi, Math.max(t, u));
      }
    }
    if (lo <= hi) return true;
  }
  for (const w of walls ?? []) {
    const a = h.x * w.nx + h.z * w.nz - w.offset,
      b = p.x * w.nx + p.z * w.nz - w.offset;
    if (a * b >= 0) continue;
    const t = a / (a - b),
      x = h.x + t * (p.x - h.x),
      z = h.z + t * (p.z - h.z),
      y = h.y + t * (p.y - h.y);
    const u = x * w.nz - z * w.nx;
    if (u >= w.lo && u <= w.hi && y >= w.bottom && y <= w.top) return true;
  }
  return false;
}

export function reachableSpot(p, s, h, boxes, r, side, radius = 0.51) {
  for (const turn of [0, 0.62, -0.62, 1.21, -1.21, 1.78, -1.78, 2.52, -2.52, Math.PI]) {
    p.x = h.x + radius * side * Math.sin(turn);
    p.z = h.z - radius * Math.cos(turn);
    p.y = Math.max(s.floorY + r, Math.min(s.ceilY - r, h.y - 0.24));
    if (p.x < s.x0 + r || p.x > s.x1 - r || p.z < s.z0 + r || p.z > s.z1 - r) continue;
    if (
      boxes.some(
        (f) =>
          p.x > f.min[0] - 0.22 &&
          p.x < f.max[0] + 0.22 &&
          p.z > f.min[2] - 0.22 &&
          p.z < f.max[2] + 0.22 &&
          p.y > f.min[1] - 0.22 &&
          p.y < f.max[1] + 0.36,
      )
    )
      continue;
    if (!blocked(h, p, boxes, s.walls)) return true;
  }
  return false;
}

// First float over a low obstruction. If blocked for several seconds,
// shrink and reappear at a clear reach point. Never score an automatic hit.
export function recover(a, dt, s, h, boxes, urgent) {
  a.reachScale = Math.min(1, (a.reachScale ?? 1) + dt * 3);
  if (!urgent && !boxes.length && !s.walls?.length) return false;
  a.probe = (a.probe ?? 0) - dt;
  if (a.probe <= 0) {
    a.hidden = blocked(h, a, boxes, s.walls);
    a.probe = 0.24;
  }
  const far = (a.x - h.x) ** 2 + (a.z - h.z) ** 2 + (a.y - h.y) ** 2 > 0.72 ** 2;
  if (!a.hidden && !(urgent && far)) {
    a.stuck = 0;
    return false;
  }
  a.stuck = (a.stuck ?? 0) + dt;
  if (a.hidden && a.stuck > 1 && a.y < s.ceilY - a.r - 0.12) a.vy = Math.max(0.36, a.vy);
  const limit = urgent ? 5 : 8;
  if (a.stuck < limit) return false;
  const goal = (a.safe ??= {});
  if (!reachableSpot(goal, s, h, boxes, a.r, a.x < h.x ? -1 : 1)) return false;
  a.reachScale = Math.max(0.01, 1 - (a.stuck - limit) * 4);
  if (a.reachScale > 0.01) return false;
  a.x = a.ox = goal.x;
  a.z = a.oz = goal.z;
  a.y = a.oy = goal.y;
  a.vx = a.vy = a.vz = a.stuck = a.probe = 0;
  a.hidden = false;
  return true;
}
