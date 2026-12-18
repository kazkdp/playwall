// All dimensions in metres. Authoring data gives the resting centre and full
// extents. Only the moving and delayed lists run in an otherwise idle scene.
export const MAX_BLOCKS = 70, HITSTOP = .038;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function distance2(x, y, z, b) {
  const dx = Math.max(0, Math.abs(x - b.x) - b.hx);
  const dy = Math.max(0, Math.abs(y - b.y) - b.hy);
  const dz = Math.max(0, Math.abs(z - b.z) - b.hz);
  return dx * dx + dy * dy + dz * dz;
}

// Exact capsule/AABB test. Between successive plane crossings the closest
// point on each axis is affine, so squared distance is a simple quadratic.
function crossing(x, v, h, t) {
  if (!v) return 1;
  const a = ((v > 0 ? -h : h) - x) / v;
  if (a > t) return a;
  const b = ((v > 0 ? h : -h) - x) / v;
  return b > t ? b : 1;
}
export function swept(a, end, r, b) {
  const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z;
  const u = end.x - a.x, v = end.y - a.y, w = end.z - a.z;
  let lo = 0;
  while (lo < 1) {
    const hi = Math.min(1, crossing(x, u, b.hx, lo), crossing(y, v, b.hy, lo), crossing(z, w, b.hz, lo));
    const mid = (lo + hi) * .5;
    const dx = x + u * mid, dy = y + v * mid, dz = z + w * mid;
    const ex = dx - clamp(dx, -b.hx, b.hx), ey = dy - clamp(dy, -b.hy, b.hy), ez = dz - clamp(dz, -b.hz, b.hz);
    const speed2 = (ex ? u * u : 0) + (ey ? v * v : 0) + (ez ? w * w : 0);
    const t = speed2 ? clamp(mid - (ex * u + ey * v + ez * w) / speed2, lo, hi) : mid;
    if (distance2(a.x + u * t, a.y + v * t, a.z + w * t, b) <= r * r) return true;
    lo = hi;
  }
  return false;
}

export function collapse(layout, halfWidth, floor, emit) {
  if (layout.length > MAX_BLOCKS) throw new RangeError('Fortress exceeds the instance pool');
  const blocks = layout.map((s, id) => ({
    ...s, id, hx: s.w / 2, hy: s.h / 2, hz: s.d / 2,
    radius: Math.hypot(s.w, s.h, s.d) * .5,
    supportedBy: [], supports: [], awake: false, gone: false, delay: 0,
    vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, fuse: 0,
  }));
  for (const b of blocks) {
    for (const a of blocks) {
      if (a === b || Math.abs(a.x - b.x) >= a.hx + b.hx - 1e-6 ||
          Math.abs(a.z - b.z) >= a.hz + b.hz - 1e-6) continue;
      // A gong hangs from its header, all other pieces bear on their base.
      const gap = b.kind === 'gong' ? a.y - a.hy - b.y - b.hy : b.y - b.hy - a.y - a.hy;
      if (Math.abs(gap) > .020001) continue;
      if (a.kind === 'gong') continue;
      b.supportedBy.push(a);
      a.supports.push(b);
    }
  }

  const active = new Array(blocks.length), delayed = new Array(blocks.length);
  let moving = 0, pending = 0, fallen = 0, notes = 0, quiet = 0, clatterWait = 0;

  function reset() {
    moving = pending = fallen = notes = quiet = clatterWait = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i], s = layout[i];
      b.x = s.x; b.y = s.y; b.z = s.z;
      b.awake = b.gone = false;
      b.delay = b.fuse = b.rx = b.ry = b.rz = b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
    }
  }

  function lostSupport(b) {
    if (b.awake || b.delay) return;
    let left = Infinity, right = -Infinity, back = Infinity, front = -Infinity;
    for (let i = 0; i < b.supportedBy.length; i++) {
      const a = b.supportedBy[i];
      if (a.awake) continue;
      left = Math.min(left, a.x - a.hx); right = Math.max(right, a.x + a.hx);
      back = Math.min(back, a.z - a.hz); front = Math.max(front, a.z + a.hz);
    }
    if (left === Infinity) {
      b.delay = .015 + (b.id * 13 % 21) * .001;
      delayed[pending++] = b;
    } else if (b.w > b.h || b.d > b.h || b.kind === 'roof') {
      const dx = Math.sign(b.x - clamp(b.x, left, right));
      const dz = Math.sign(b.z - clamp(b.z, back, front));
      if (dx || dz) {
        wake(b, .35 * dx, .05, .35 * dz);
        b.wz = -6 * dx;
        b.wx = 6 * dz;
      }
    }
  }

  function blast(source, range, strength) {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b === source || b.gone) continue;
      const dx = b.x - source.x, dy = b.y - source.y, dz = b.z - source.z;
      const r = Math.hypot(dx, dy, dz);
      if (r > range) continue;
      const force = strength * (1 - .72 * r / range), k = force / Math.max(.06, r);
      if (!b.awake) wake(b, k * dx, force * .68, k * dz);
      else {
        b.vx += k * dx; b.vy += force * .4; b.vz += k * dz;
      }
    }
  }

  function wake(b, vx, vy, vz) {
    if (b.awake) return;
    b.awake = true;
    b.delay = 0;
    active[moving++] = b;
    fallen++;
    const sign = b.id % 2 ? -1 : 1;
    b.vx = vx; b.vy = vy; b.vz = vz;
    b.wx = vz * 3 - 1.5; b.wy = sign * 3; b.wz = sign * 2 - vx * 3;
    if (b.kind === 'domino') {
      b.wx = -10; b.wz = -vx; b.wy = 0;
      b.vz = Math.min(-.52, vz); b.vy = Math.min(.18, vy);
      if (quiet > .55) notes = 0;
      quiet = 0;
      emit?.('domino', b, notes++);
    } else if (b.kind === 'keg') {
      b.fuse = .24;
      b.vx *= .42; b.vz *= .42;
      emit?.('fuse', b);
    } else if (b.kind === 'gong') {
      emit?.('gong', b);
      blast(b, .75, 3.5);
    }
    for (let i = 0; i < b.supports.length; i++) lostSupport(b.supports[i]);
  }

  function sweep(a, end, r, vx, vz) {
    let hit = false;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.awake || Math.max(a.z, end.z) < b.z - b.hz - r ||
          Math.min(a.z, end.z) > b.z + b.hz + r || !swept(a, end, r, b)) continue;
      const radial = clamp((b.x - end.x) * 6, -1, 1);
      wake(b, .48 * vx + radial, .45 + .14 * Math.abs(vz), vz * .54);
      hit = true;
    }
    return hit;
  }

  function knock(a) {
    const speed2 = a.vx ** 2 + a.vy ** 2 + a.vz ** 2;
    if (speed2 < .018) return;
    // A second sample at the tipping end carries a tall slab into its neighbour.
    const tip = a.kind === 'domino' ? a.hy * .85 : 0;
    const y = a.y + tip * Math.cos(a.rx), z = a.z + tip * Math.sin(a.rx);
    const r = Math.max(.035, Math.min(a.radius, Math.max(a.hx, a.hz) * .85));
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.awake || b.delay || (speed2 < .22 && b.kind !== 'domino')) continue;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      if (dx * dx + dy * dy + dz * dz > (a.radius + b.radius) ** 2) continue;
      if (dx * a.vx + dy * a.vy + dz * a.vz <= 0) continue;
      if (distance2(a.x, y, z, b) > r * r) continue;
      wake(b, .62 * a.vx, .32, .66 * a.vz);
    }
  }

  function step(dt) {
    quiet += dt;
    clatterWait = Math.max(0, clatterWait - dt);
    for (let i = pending - 1; i >= 0; i--) {
      const b = delayed[i];
      if (!b.awake && (b.delay -= dt) > 0) continue;
      delayed[i] = delayed[--pending];
      if (!b.awake) wake(b, (b.id % 2 ? -.16 : .16), 0, -.18);
    }
    // Reverse iteration keeps newly woken neighbours for the next tick.
    for (let i = moving - 1; i >= 0; i--) {
      const b = active[i];
      if (b.fuse > 0 && (b.fuse -= dt) <= 1e-8) {
        b.gone = true;
        emit?.('pop', b);
        blast(b, .69, 3.9);
      }
      if (!b.gone) {
        b.vy -= 9.81 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
        if (b.z > -b.radius) { b.z = -b.radius; b.vz *= -.24; }
        const over = Math.abs(b.x) < halfWidth && b.z >= -2.45 && b.z <= -.55;
        if (over && b.y > floor - .05) {
          const h = Math.abs(Math.cos(b.rx)) * b.hy + Math.abs(Math.sin(b.rx)) * b.hz;
          const bottom = floor + Math.abs(Math.cos(b.rz)) * h + Math.abs(Math.sin(b.rz)) * b.hx;
          if (b.y <= bottom && b.vy < 0) {
            b.y = bottom;
            if (b.vy < -.55 && !clatterWait) {
              clatterWait = .045;
              emit?.('clatter', b, Math.abs(b.vy));
            }
            b.vy *= b.kind === 'stone' ? -.20 : -.34;
            b.vx *= .78; b.vz *= .78;
            b.wx *= .74; b.wy *= .74; b.wz *= .74;
          }
        }
        knock(b);
        if (b.y < floor - 3) b.gone = true;
      }
      if (b.gone) active[i] = active[--moving];
    }
  }

  return { blocks, sweep, step, reset, get fallen() { return fallen; },
    get cleared() { return fallen >= .72 * blocks.length; } };
}
