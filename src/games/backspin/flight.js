// Positions are metres in PlayWall's stage, +Z toward the player.
// Flight, preview and swept contact tests share the same clock and curve.
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
export const point = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function follow(p, goal, rate, dt) {
  const k = 1 - Math.exp(-rate * dt);
  p.x = mix(p.x, goal.x, k);
  p.y = mix(p.y, goal.y, k);
  p.z = mix(p.z, goal.z, k);
  return p;
}

export function arena(w, h, eye) {
  const s = clamp(Math.min(w / 1.06, h / .62, eye.z / .76), .52, 1.55);
  return {
    s, xMax: w * .5 - .065 * s, yMax: h * .5 - .06 * s,
    y: clamp(eye.y - .215, -.09 * s, .065 * s),
    z: .062 * s + clamp((eye.z - .78) * .3, 0, .62),
  };
}

// A hand-width left/right of the sternum points down the middle. Rolling
// through palm-down flattens the arc, then switches the side of the bend.
// Attraction is limited to the preview, never the live steering input.
export function aimFor(a, eye, hand, side, tilt, keys, first) {
  const s = a.s;
  const x = clamp((hand.x - eye.x - side * .175) * 2.05, -.39, .39) * s;
  const y = a.y + clamp((hand.y - eye.y + .255) * 1.42, -.22, .22) * s;
  const aim = { x, y, z: a.z, bend: side * s * clamp(.253 + tilt * .53, -.318, .44) };
  let best = first ? .212 : .103;
  let near = null, lane = Infinity;
  for (const k of keys) {
    if (k.off) continue;
    lane = Math.min(lane, k.z);
    const d = Math.hypot(k.x - x, k.y - y) / s;
    if (d < best) { best = d; near = k; }
  }
  // Let an exposed leader inherit the return pass after its escorts fall.
  if (lane !== Infinity) aim.z = Math.max(a.z, lane);
  if (near) {
    const assist = 1 - smooth(.042, first ? .212 : .103, best);
    aim.x = mix(x, near.x, assist);
    aim.y = mix(y, near.y, assist);
    aim.z = mix(aim.z, near.z, assist);
  }
  return aim;
}

export function cast(a, start, aim, push = 0) {
  // One short push gives the full throw. Faster throws confer no advantage.
  const duration = 2.12 - .19 * smooth(.025, .32, push);
  const p = { ...start };
  return {
    a, start: { ...start }, aim: { ...aim }, duration, p, prev: { ...p },
    t: 0, mode: 'out', guide: point(), home: { ...p }, combo: 0, loops: 0,
    curl: clamp(aim.x + aim.bend, -a.xMax, a.xMax) - aim.x,
  };
}

// Cubic Hermite, with derivatives specified in whole-flight time. Broad
// outside pass, round turn, a shallow crossing behind the keys, then home.
function span(t, t0, t1, p, q, vp, vq) {
  const dt = t1 - t0, u = (t - t0) / dt;
  return mix(p, q, u*u*(3 - 2*u)) + dt*u*(1-u)*((1-u)*vp - u*vq);
}

export function sample(f, t, out = point()) {
  const { a, aim: m, start: h, guide, home, curl: b } = f;
  const s = a.s, r = smooth(.18, .54, t);
  const x = clamp(m.x + guide.x * r, -a.xMax, a.xMax);
  const y = clamp(m.y + guide.y * r, -a.yMax, a.yMax);
  const apex = m.z - .223*s;
  const dz = Math.max(.11*s, h.z - apex);
  if (t < .235) {
    out.x = span(t, 0, .235, h.x, x+b, (m.x+b-h.x)*4, 0);
    out.y = span(t, 0, .235, h.y, y+.038*s, (m.y+.07*s-h.y)*4, .22*s);
    out.z = span(t, 0, .235, h.z, apex+.305*dz, -2.55*dz, -2.35*dz);
  } else if (t < .39) {
    out.x = span(t, .235, .39, x+b, x+.59*b, 0, -5*b);
    out.y = span(t, .235, .39, y+.038*s, y+.064*s, .22*s, 0);
    out.z = span(t, .235, .39, apex+.305*dz, apex, -2.35*dz, 0);
  } else if (t < .555) {
    out.x = span(t, .39, .555, x+.59*b, x, -5*b, 0);
    out.y = span(t, .39, .555, y+.064*s, y, 0, 0);
    out.z = span(t, .39, .555, apex, m.z-.057*s, 0, .48*s);
  } else if (t < .835) {
    out.x = x;
    out.y = y;
    out.z = span(t, .555, .835, m.z-.057*s, m.z+.036*s, .48*s, .47*s);
  } else {
    out.x = span(t, .835, 1, x, home.x, 0, (home.x-x)*5);
    out.y = span(t, .835, 1, y, home.y, 0, (home.y-y)*5);
    out.z = span(t, .835, 1, m.z+.036*s, home.z, .47*s, (home.z-m.z)*4);
  }
  // Ease the turn inside the opening before crossing the wall. A hard
  // clamp at z=0 would teleport a wide, steered throw at the seam.
  const edge = (1 - smooth(.015, .16*s, out.z)) * smooth(0, .18, t) * (1 - smooth(.835, 1, t));
  out.x = mix(out.x, clamp(out.x, -a.xMax, a.xMax), edge);
  out.y = mix(out.y, clamp(out.y, -a.yMax, a.yMax), edge);
  return out;
}

// The hand can move the whole return pass across the formation. The
// filtered offset preserves inertia, with a small dead zone for tremor.
function steer(delta, s) {
  return Math.sign(delta) * Math.min(.79, Math.max(0, Math.abs(delta) - .012) * 2.72) * s;
}
export function advance(f, dt, hand, palm = hand) {
  Object.assign(f.prev, f.p);
  if (hand) {
    follow(f.home, hand, 12, dt);
    const k = 1 - Math.exp(-18*dt);
    const anchor = f.anchor ?? f.start;
    f.guide.x = mix(f.guide.x, steer(palm.x - anchor.x, f.a.s), k);
    f.guide.y = mix(f.guide.y, steer(palm.y - anchor.y, f.a.s), k);
  }
  if (f.mode === 'bounce' || f.mode === 'loop') {
    const bounce = f.mode === 'bounce';
    f.t = Math.min(1, f.t + dt / (bounce ? .63 : .82));
    const u = f.t, start = f.turn, v = smooth(0, 1, u);
    const sweep = Math.sin(Math.PI*u), radius = f.a.s * (bounce ? .165 : .106);
    f.p.x = mix(start.x, f.home.x, v) + radius*f.sign*sweep;
    f.p.y = mix(start.y, f.home.y, v) + radius*.55*Math.sin(2*Math.PI*u);
    f.p.z = mix(start.z, f.home.z, v) + (bounce ? 1 : -1)*radius*.58*sweep;
    return;
  }
  f.t = Math.min(1, f.t + dt/f.duration);
  f.mode = f.t < .39 ? 'out' : 'return';
  sample(f, f.t, f.p);
}

export function divert(f, mode, sign) {
  f.mode = mode;
  f.turn = { ...f.p };
  f.t = 0;
  f.sign = sign;
  if (mode === 'loop') f.loops++;
}

export function canCatch(f, hand, pinching) {
  const late = f.mode === 'return' ? f.t >= .904 : f.mode !== 'out' && f.t >= .52;
  return late && hand && distance(f.p, hand) < (pinching ? .235 : .136);
}

// Segment vs ellipsoid, including the start point. Use the first contact
// time so a shield can't be skipped on a slow frame or a fast lateral sweep.
export function intersect(p, q, c, rx, ry, rz) {
  const x = (p.x-c.x)/rx, y = (p.y-c.y)/ry, z = (p.z-c.z)/rz;
  const dx = (q.x-p.x)/rx, dy = (q.y-p.y)/ry, dz = (q.z-p.z)/rz;
  const cc = x*x + y*y + z*z - 1;
  if (cc <= 0) return 0;
  const aa = dx*dx + dy*dy + dz*dz, bb = x*dx + y*dy + z*dz;
  const disc = bb*bb - aa*cc;
  if (bb >= 0 || disc < 0 || aa < 1e-10) return Infinity;
  const hit = (-bb - Math.sqrt(disc))/aa;
  return hit <= 1 ? hit : Infinity;
}
