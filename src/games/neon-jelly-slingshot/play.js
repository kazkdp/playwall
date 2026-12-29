// All positions are metres in the PlaySystem stage. The SDK's grab pointer
// requires a select inside 7 cm. Use its wall-space palm and curl instead.
export const FORK = .20, DRAW = .32, BACK = -6.85, GRAVITY = 9.81;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
export const tension = dz => clamp(dz / DRAW, 0, 1);

export function calibrate(s, w, h, eye) {
  s.baseEyeY = eye.y;
  const chest = clamp(s.baseEyeY - .27, -h / 2 + .08, h / 2 - .14);
  // Fit the distant gallery within the view through the header and sill.
  const distance = clamp(eye.z, .55, 1.5);
  const magnification = 1 + 5.2 / distance;
  const top = eye.y + (h / 2 - .076 - eye.y) * (distance + 5.7) / (distance - .06);
  const bottom = eye.y + (Math.max(-h / 2, chest - .19) - eye.y) * magnification;
  s.scale = clamp(Math.min((w / 2 - .05) * magnification / 2.88, (top - bottom) / 2.8), .48, 1);
  s.center = clamp(chest - .74, bottom + 1.37 * s.scale, top - 1.37 * s.scale);
  // Keep the low pop-up visible over the idle jelly, even on a short wall.
  const lowRay = eye.y + (s.center - 1.14*s.scale - eye.y) * (distance - FORK) / (distance + 5.62);
  s.rest = Math.max(-h/2 + .07, Math.min(chest, lowRay - .068));
  s.pouch.y = s.rest;
}

// Store the exact launch solution while aiming. Opening the hand cannot
// disturb the last preview, even if the palm shifts as the fingers uncurl.
export function aim(s) {
  const p = s.pouch, b = s.shot;
  b.x = p.x; b.y = p.y; b.z = p.z;
  b.vz = -(8 + 8 * s.pull);
  const t = (p.z + 5.8) / -b.vz;
  b.vx = -p.x * 21 * s.scale / t;
  b.vy = (s.center - p.y - (p.y - s.rest) * 16 * s.scale) / t + .5 * GRAVITY * t;
}

export function sample(b, t, p) {
  p.x = b.x + t * b.vx;
  p.y = b.y + t * (b.vy - .5 * GRAVITY * t);
  p.z = b.z + t * b.vz;
  return p;
}

// First intersection in [0,1] in the target's moving frame, or Infinity.
// Also handles a stationary segment and a ball already inside a target.
export function sweep(a, b, target, radius) {
  const x = a.x - target.px, y = a.y - target.py, z = a.z - target.z;
  const dx = b.x - target.x - x, dy = b.y - target.y - y, dz = b.z - a.z;
  const c = x*x + y*y + z*z - radius*radius;
  if (c <= 0) return 0;
  const dot = x*dx + y*dy + z*dz;
  const len = dx*dx + dy*dy + dz*dz;
  const d = dot*dot - len*c;
  if (dot >= 0 || d < 0) return Infinity;
  const u = c / (Math.sqrt(d) - dot);
  return u <= 1 ? u : Infinity;
}

export function reward(s, points) {
  if (!points) { s.streak = 0; s.charge = 0; return; }
  s.score += points;
  s.best = Math.max(s.best, ++s.streak);
  if (++s.charge === 3) { s.mega = true; s.charge = 0; }
}

// A shallow cup bends at the knuckles while its finger bones remain nearly
// straight. Measure index-tip displacement along the palm normal as well.
// Both thresholds share the curl hysteresis, independent of select/pinch.
function grip(h, touches) {
  const shape = h.shape;
  if (!shape) return h.active ? 1 : 0;
  const { palm, normal, wrist, curl } = shape;
  if (!normal || !wrist) return curl;
  for (let i = 0; i < touches.length; i++) {
    const tip = touches[i];
    if (tip.id !== h.id) continue;
    const dx = tip.x-palm.x, dy = tip.y-palm.y, dz = tip.d-palm.z;
    if (dx*dx + dy*dy + dz*dz > .15*.15) break;
    const depth = dx*normal.x + dy*normal.y + dz*normal.z;
    const size = clamp(Math.hypot(wrist.x-palm.x,wrist.y-palm.y,wrist.z-palm.z), .046, .082);
    return Math.max(curl, depth / size - .36);
  }
  return curl;
}

const point = () => ({ x: 0, y: 0, z: FORK });
const EMPTY = [];
const TAU = Math.PI * 2;
export function gallery(events) {
  const s = {
    baseEyeY: 0, rest: 0, center: 0, scale: 1, time: 0, wave: 1, age: 0, next: 0,
    score: 0, streak: 0, best: 0, charge: 0, mega: false, cleared: 0, remaining: 0,
    owner: null, pull: 0, near: 0, pouch: point(), flight: false, snap: 0,
    shot: { ...point(), vx: 0, vy: 0, vz: 0, mega: false, t: 0 }, ball: point(),
    targets: [], side: 1, wheel: 0, color: 0,
  };
  const { targets, pouch, shot, ball } = s;
  const start = point(), end = point();
  let lost = 0;

  function add(kind, x, y, z, radius, index = 0) {
    targets.push({ kind, bx: x, by: y, z, radius, index, x: 0, y: 0, px: 0, py: 0,
      alive: true, hit: 0, flip: 1, angle: 0, peek: 1 });
  }
  for (let i = 0; i < 6; i++) add('basket', 0, 0, -6.05, .245, i);
  const cups = targets.length;
  let split = 4;
  for (let i = 0; i < 6; i++) add('cup', 0, 0, -5.42, .205, i);
  add('critter', -.12, -.80, -5.62, .35);
  add('critter', .88, -.80, -5.62, .35, 1);
  add('spinner', 0, .04, -5.80, .34);
  add('spinner', 2.27, .64, -5.90, .32, 1);
  add('balloon', .21, .94, -5.54, .30);
  add('balloon', .92, .36, -5.32, .31, 1);
  add('balloon', 1.53, .92, -5.66, .29, 2);

  function pose(q, i) {
    q.px = q.x; q.py = q.y;
    const u = s.age * (1 + Math.min(.85, .09 * (s.wave - 1)));
    const phase = u * 2 + i * 2.4;
    let x = q.bx, y = q.by;
    q.flip = clamp((s.age - .008 * i) * 4.5, 0, 1);
    switch (q.kind) {
      case 'basket': {
        const a = s.wheel + q.index * TAU / 6;
        x = -1.62 + .87 * Math.cos(a);
        y = .87 * Math.sin(a);
        break;
      }
      case 'balloon':
        x += .092 * Math.sin(phase);
        y += .088 * Math.cos(phase * .65) + (s.wave % 3 === 0 && q.index === 1 ? -.18 : 0);
        break;
      case 'spinner':
        q.angle = u * (q.index ? -2 : 2);
        if (s.wave > 1) y += .14 * Math.sin(phase);
        break;
      case 'cup':
        q.angle = .064 * Math.sin(phase * 1.6);
        x += .025 * Math.sin(phase);
        break;
      case 'critter':
        q.peek = clamp(1.7 + 2 * Math.sin(u * 1.65 + q.index * Math.PI), 0, 1);
        q.angle = .16 * Math.sin(phase * 2);
        y -= (1 - q.peek) * .34;
        break;
    }
    q.x = x * s.scale * s.side;
    q.y = s.center + y * s.scale;
  }

  function reset() {
    s.age = 0;
    s.side = s.wave % 2 ? 1 : -1;
    s.wheel = s.wave * .37;
    s.remaining = targets.length;
    split = s.wave % 4 < 2 ? 4 : 3;
    for (let i = 0; i < 6; i++) {
      const cup = targets[cups+i];
      cup.bx = i < split ? 1.72 : 2.26;
      cup.by = -.96 + .39 * (i % split);
    }
    for (let i = 0; i < targets.length; i++) {
      const q = targets[i];
      q.alive = true; q.hit = 0;
      pose(q, i);
      q.px = q.x; q.py = q.y;
    }
  }

  function letGo() {
    s.owner = null; lost = 0; s.pull = 0;
    pouch.x = 0; pouch.y = s.rest; pouch.z = FORK;
  }
  function input(hands, touches, dt) {
    s.near = 0;
    let tracked = false;
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i];
      if ((s.owner !== null && h.id !== s.owner) || (h.hand && !h.shape)) continue;
      const p = h.shape?.palm ?? h;
      const curl = grip(h, touches);
      if (!Number.isFinite(p.x + p.y + p.z + curl)) continue;
      if (s.owner === null) {
        const d = Math.hypot(p.x, p.y - s.rest, p.z - FORK);
        s.near = Math.max(s.near, clamp(1 - d / .23, 0, 1));
        if (d > .13 || curl < .32) continue;
        s.owner = h.id;
        start.x = p.x; start.y = p.y; start.z = p.z;
        h.buzz?.(.18, 16);
      }
      tracked = true;
      if (curl < .14) {
        if (s.pull >= .13 && !lost) {
          shot.t = 0; shot.mega = s.mega; s.mega = false;
          sample(shot, 0, ball);
          s.flight = true; s.snap = 1;
          events.launch(s.pull);
          h.buzz?.(.45, 42);
        }
        letGo();
        break;
      }
      lost = 0;
      const k = 1 - Math.exp(-dt * 38);
      pouch.x += (clamp(p.x - start.x, -.16, .16) - pouch.x) * k;
      pouch.y += (s.rest + clamp(p.y - start.y, -.116, .116) - pouch.y) * k;
      s.pull = tension(p.z - start.z);
      pouch.z = FORK + DRAW * s.pull;
      aim(s);
      break;
    }
    if (!tracked && s.owner !== null && (lost += dt) >= .14) letGo();
  }

  function pop(q, toppled) {
    q.alive = false; q.hit = s.time;
    s.remaining--;
    events.pop(q, toppled);
    let value = q.kind === 'basket' ? 300 : q.kind === 'critter' ? 180 : 100;
    if (!toppled && q.kind === 'cup') {
      // The two towers are contiguous, ordered from base to rim.
      for (let i = q.index + 1; i < (q.index < split ? split : 6); i++) {
        const above = targets[cups + i];
        if (above.alive) value += pop(above, true);
      }
    }
    return value;
  }

  function fly(dt) {
    const untilBack = (BACK - shot.z) / shot.vz;
    const next = Math.min(untilBack, shot.t + dt);
    sample(shot, next, end);
    let first = Infinity, hit = null;
    for (let i = 0; i < targets.length; i++) {
      const q = targets[i];
      if (!q.alive) continue;
      const u = sweep(ball, end, q, (q.radius + (shot.mega ? .185 : .105)) * s.scale);
      if (u < first) { first = u; hit = q; }
    }
    shot.t = hit ? shot.t + (next - shot.t) * first : next;
    sample(shot, shot.t, ball);
    if (!hit && next < untilBack) return;
    s.flight = false;
    let points = hit ? pop(hit, false) : 0;
    if (shot.mega) {
      const origin = hit ?? ball;
      for (let i = 0; i < targets.length; i++) {
        const q = targets[i];
        if (q.alive && Math.hypot(origin.x - q.x, origin.y - q.y, origin.z - q.z) <= 1.96 * s.scale + .26) {
          points += pop(q, false);
        }
      }
    }
    reward(s, points);
    events.impact(hit, points);
    s.color = (s.color + 1) % 5;
    if (!s.remaining) {
      s.cleared++; s.next = .94;
      events.clear();
    }
  }

  function update(dt, hands = EMPTY, touches = EMPTY) {
    s.time += dt;
    s.snap = Math.max(0, s.snap - dt * 4);
    if (s.next > 0) {
      s.next = Math.max(0, s.next - dt);
      if (!s.next) { s.wave++; reset(); }
      return;
    }
    s.age += dt;
    s.wheel += dt * Math.min(.83, .36 + .045 * s.wave);
    for (let i = 0; i < targets.length; i++) if (targets[i].alive) pose(targets[i], i);
    if (s.flight) fly(dt);
    else input(hands, touches, dt);
  }
  return { state: s, reset, update };
}
