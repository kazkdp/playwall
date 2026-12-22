// Course lengths use one common unit on both axes. The bellows stays in metres.
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const follow = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
export const STROKE = 0.12;
export const NEUTRAL = 0.043;
export const LIMIT = 0.445;
export const BITE_TIME = 0.28;
const SPACING = 1.2;
// The rear of a fish that fits the narrow side must also clear the island.
const FORK_EXIT = 0.3;
const EXTRA_PEARLS = 4;
export const PEARL = 0.028;
const VISITORS = ['turtle', 'whale', 'manta', 'shoal', 'octopus'];

// One continuous reef. Visits and light changes use active swim time so a
// player looking for the pump or recovering tracking never misses a visit.
function reefLife(s) {
  const t = s.swimTime;
  const visit = Math.floor((t - 5) / 25);
  const age = t - 5 - visit * 25;
  s.visitor = visit >= 0 && age < 13 ? VISITORS[(visit + s.attempt * 3) % VISITORS.length] : null;
  s.visitAge = age;
  const twilight = t - 43;
  const light = clamp(Math.min(twilight, 18 - twilight) / 4);
  s.festival = light * light * (3 - 2 * light);
}
export const radius = (fill) => 0.048 + fill * 0.061;
export const length = (fill) => 0.067 + fill * 0.043;

export function layout(width, height, eye, floor) {
  const unit = Math.min(height, width / 1.36, 1.05);
  // Dock opposite the fish. PlaySystem reserves 22 cm around the home
  // ring, 4.5 cm beyond the right edge. Keep the middle 10 cm usable
  // even when the ring and cushion are level on a narrow wall.
  const pumpX = Math.min(0.18 + clamp(eye.x, -0.06, 0.06), width / 2 - 0.23);
  return {
    unit,
    span: width / unit,
    fishX: -Math.min(0.34, (width / unit) * 0.185),
    pump: {
      x: pumpX,
      y: Math.max(floor + 0.38, eye.y - 0.47),
      z: clamp(eye.z - 0.499, 0.155, 0.82),
    },
  };
}

// IWSDK poke reports a press, not a continuous 12 cm palm stroke. Use
// PlaySystem's gated, wall-local SDK poses. Hysteresis keeps a hand near the
// edge in control. Acquisition from underneath the rigid base is disallowed.
export function bellows() {
  return { owner: null, pressure: 0, lost: 0, paused: false, near: false };
}

export function readPress(b, dt, top, hands, touches = []) {
  let best = null,
    depth = -Infinity,
    stillTracked = false;
  b.near = false;
  function sample(id, x, y, z) {
    if (!Number.isFinite(x + y + z)) return;
    const held = b.owner === id;
    if (held) stillTracked = true;
    const d = (top.y - y) / STROKE;
    const r = ((x - top.x) / 0.139) ** 2 + ((z - top.z) / 0.116) ** 2;
    if (r < 2.4 && d > -1.3 && d < 1.25) b.near = true;
    if (r > (held ? 1.55 : 1) || d < -0.17 || d > (held ? 1.85 : 1.18)) return;
    if (d > depth) {
      depth = d;
      best = id;
    }
  }
  for (const h of hands) {
    const p = h.shape?.palm ?? h;
    sample(h.id, p.x, p.y - (h.hand ? 0.015 : 0.025), p.z);
  }
  for (const t of touches) {
    if (!hands.some((h) => h.id === t.id)) sample(t.id, t.x, t.y, t.d);
  }

  if (!best && b.owner && !stillTracked && b.pressure > 0.03) {
    b.lost += dt;
    if (b.lost > 0.16) {
      b.paused = true;
      b.pressure = follow(b.pressure, 0.5, dt, 0.12);
    }
    return b.pressure;
  }
  b.lost = 0;
  b.paused = false;
  b.owner = best;
  b.pressure = follow(b.pressure, clamp(depth), dt, 0.042);
  if (b.pressure < 0.0001) b.pressure = 0;
  return b.pressure;
}

// The opening is repeatable. Rotate the middle game between attempts,
// keeping the same two forks and a final open-water pearl trail.
const opening = ['coral', 'arch', 'pearl', 'slot', 'jelly', 'up', 'fork', 'oyster'];
const patterns = [
  ['spire', 'shoal', 'down', 'gate', 'oyster', 'reef', 'jelly'],
  ['tunnel', 'up', 'slot', 'guard', 'reef', 'spire', 'down'],
  ['reef', 'oyster', 'guard', 'slot', 'down', 'arch', 'jelly'],
  ['shoal', 'arch', 'guard', 'gate', 'up', 'spire', 'tunnel'],
];

function position(i) {
  if (i === 16) return 21.81;
  return 0.83 + SPACING * i + (i >= 7 ? 1.08 : 0);
}

export function encounter(i, attempt = 0) {
  const kind =
    i < 8 ? opening[i] : i === 15 ? 'fork' : i === 16 ? 'finish' : patterns[attempt % patterns.length][i - 8];
  const x = position(i);
  const sign = i < 8 ? 1 : -1;
  const e = { i, kind, x, blocks: [], pearls: [], flow: 0, reaction: 0, hit: false };
  const block = (art, w, lo, hi) => e.blocks.push({ art, w, lo, hi, base: lo, cap: hi });
  const pearl = (dx, y, hidden = false) => e.pearls.push({ x: x + dx, y, hidden, taken: false });
  const trail = (y, hidden) => {
    for (let k = -1; k <= 1; k++) pearl(k * 0.147, y + sign * k * k * 0.018, hidden);
  };
  const gap = (art, w, mid, h) => {
    block(art, w, -0.84, mid - h / 2);
    block(art, w, mid + h / 2, 0.84);
  };
  switch (kind) {
    case 'coral':
      block('coral', 0.27, -0.84, -0.025);
      trail(0.145, false);
      break;
    case 'arch':
      block('arch', 0.32, -0.005, 0.84);
      trail(-0.17, false);
      break;
    case 'finish':
      for (let k = -2; k <= 2; k++) pearl(k * 0.174, -0.04 + 0.052 * k);
      break;
    case 'pearl':
      pearl(0, 0.159);
      break;
    case 'slot':
      gap('rock', 0.14, 0.16, i === 3 ? 0.195 : 0.174);
      pearl(0, 0.16);
      break;
    case 'jelly':
      block('jelly', 0.145, -0.106, 0.106);
      pearl(0.12, -0.268 * sign);
      break;
    case 'oyster':
      block('shell', 0.34, -0.49, -0.265);
      block('lid', 0.34, -0.02, 0.04);
      trail(-0.18, true);
      break;
    case 'up':
    case 'down':
      e.flow = kind === 'up' ? 1 : -1;
      for (let k = -1; k <= 1; k++) pearl(k * 0.19, k * e.flow * 0.125);
      break;
    case 'fork':
      // One broad passage and a small grotto on the opposite side.
      block('isle', 0.4, sign > 0 ? -0.042 : -0.25, sign > 0 ? 0.25 : 0.042);
      e.side = sign;
      trail(0.343 * sign, true);
      break;
    case 'reef':
      gap('coral', 0.29, 0, 0.31);
      pearl(0, 0);
      break;
    case 'spire':
      block('coral', 0.24, -0.84, 0.077);
      trail(0.23, false);
      break;
    case 'gate':
      gap('rock', 0.24, -0.114, 0.26);
      pearl(0, -0.114);
      break;
    case 'tunnel':
      gap('rock', 0.44, 0.105 * sign, 0.277);
      trail(0.105 * sign, false);
      break;
    case 'guard':
    case 'shoal':
      block(kind, 0.168, -0.09, 0.09);
      trail(0, true);
      break;
  }
  return e;
}

export function dive(span = 1.7) {
  return {
    span,
    time: 0,
    distance: 0,
    next: 0,
    swimTime: 0,
    attempt: 0,
    visitor: null,
    visitAge: 0,
    festival: 0,
    bite: null,
    appetite: 0,
    squeeze: 0,
    lastBite: -Infinity,
    phrase: 0,
    started: false,
    y: -0.145,
    v: 0,
    turn: 1,
    fill: 0,
    pressure: 0,
    current: 0,
    course: [],
    caught: 0,
    bumps: 0,
    joy: 0,
    ouch: 0,
    focus: 0,
    gaze: 0,
  };
}

function populate(s) {
  while (s.course.length && s.course[0].x < s.distance - s.span * 0.8 - 0.8) s.course.shift();
  while (s.next <= 16 && position(s.next) < s.distance + s.span + 1.5) s.course.push(encounter(s.next++, s.attempt));
}

function motion(s, e, dt) {
  const a = e.blocks[0],
    b = e.blocks[1],
    t = (s.started ? s.swimTime : s.time) + e.i * 2.3;
  const dx = e.x - s.distance;
  switch (e.kind) {
    case 'oyster': {
      const lift = 0.045 + 0.232 * (0.5 + 0.5 * Math.cos(t * 1.66));
      b.lo = a.hi + lift;
      b.hi = b.lo + 0.06;
      break;
    }
    case 'reef':
    case 'jelly': {
      const offset = e.kind === 'jelly' ? 0.202 * Math.sin(t * 1.52) : 0.104 * Math.sin(t * 1.75);
      a.lo = a.base + offset;
      a.hi = a.cap + offset;
      if (b) {
        b.lo = b.base + offset;
        b.hi = b.cap + offset;
        e.pearls[0].y = offset;
      }
      break;
    }
    case 'guard':
    case 'shoal': {
      // The big butterflyfish flees a puff. The little school parts
      // for a small visitor. Once parted they stay clear until past.
      const welcome = e.kind === 'guard' ? s.fill > 0.66 : s.fill < 0.31;
      if (dx < 0.62 && dx > -0.2 && welcome) e.friendly = true;
      e.reaction = follow(e.reaction, e.friendly ? 1 : 0, dt, 0.21);
      a.lo = a.base + 0.337 * e.reaction;
      a.hi = a.cap + 0.337 * e.reaction;
      break;
    }
  }
}

// Exact closest corner of an axis-aligned obstacle in body-ellipse space.
// This same horizontal cross-section defines the recovery clearance.
export function section(dx, w, fill) {
  const x = Math.max(0, Math.abs(dx) - w / 2) / length(fill);
  return x >= 1 ? 0 : radius(fill) * Math.sqrt(1 - x * x);
}

function resolve(s, e, dx, dt, emit) {
  if (Math.abs(dx) > 0.51) return;
  for (const a of e.blocks) {
    const r = section(dx, a.w, s.fill);
    if (!r || s.y + r <= a.lo || s.y - r >= a.hi) continue;
    if (!e.hit) {
      e.hit = true;
      s.ouch = 1;
      s.bumps++;
      s.joy = 0;
      s.bite = null;
      s.lastBite = -Infinity;
      emit?.('bump', s.y);
    }
  }
  if (e.hit && dx > -0.34) {
    const [a, b] = e.blocks;
    // Duck around, above, or through without snapping to another depth.
    let goal;
    if (b && e.kind !== 'oyster') goal = (a.hi + b.lo) / 2;
    else {
      const hi = b ? b.hi : a.hi;
      goal = a.lo < -0.44 ? hi + 0.098 : hi > 0.44 ? a.lo - 0.098 : s.y > (a.lo + hi) / 2 ? hi + 0.098 : a.lo - 0.098;
    }
    s.fill = follow(s.fill, 0.17, dt, 0.061);
    s.v = (clamp(goal, -0.36, 0.36) - s.y) * 7;
    return; // Recovery never earns treasure in the missed passage.
  }
  if (e.kind === 'fork' && !e.hit && !e.bonus && dx <= -FORK_EXIT && dx > -FORK_EXIT - 0.04 && s.y * e.side > 0.25) {
    e.bonus = [];
    for (let j = 0; j < EXTRA_PEARLS; j++) {
      const progress = j / (EXTRA_PEARLS - 1);
      const p = {
        x: e.x + 0.56 + 0.23 * j,
        y: e.side * (0.315 - 0.17 * progress * progress),
        taken: false,
        bonus: j,
      };
      e.pearls.push(p);
      e.bonus.push(p);
    }
    emit?.('passage');
  }
}

export function reveal(dx, index) {
  return clamp((-dx - FORK_EXIT - 0.067 * index) * 6.8);
}

// The simulation and model use the same opening fraction. Pip cannot eat
// through a closed shell, steal from a guard, or scoop things with his tail.
export function pearlLight(e, p, dx) {
  if (p.taken) return 0;
  if (p.bonus !== undefined) return reveal(dx, p.bonus);
  let k = p.hidden ? clamp((0.69 - dx) * 3.4) : 1;
  if (e.kind === 'oyster') k *= clamp((e.blocks[1].lo - p.y - PEARL) * 19);
  if (e.kind === 'guard' || e.kind === 'shoal') k *= e.reaction;
  return k;
}

export function finishBite(s, dt, emit) {
  const bite = s.bite;
  bite.age += dt;
  if (bite.age >= BITE_TIME) {
    s.bite = null;
    s.caught++;
    s.phrase = s.time - s.lastBite < 1.25 ? s.phrase + 1 : 1;
    s.lastBite = s.time;
    s.joy = 1;
    emit?.('pearl', s.phrase);
  }
}

function eat(s, dt, emit) {
  s.appetite = 0;
  if (s.bite) return finishBite(s, dt, emit);
  if (s.ouch > 0 || s.time - s.lastBite < 0.095) return;
  const reach = length(s.fill) + PEARL + 0.049;
  for (const e of s.course) {
    const dx = e.x - s.distance;
    if (e.hit || dx > 0.65 || dx < -1.3) continue;
    for (const p of e.pearls) {
      const ahead = p.x - s.distance;
      if (ahead < length(s.fill) * 0.46 || ahead > 0.43 || pearlLight(e, p, dx) < 0.6) continue;
      const dy = p.y - s.y;
      const level = Math.abs(dy) / (radius(s.fill) + PEARL);
      s.appetite = clamp((0.43 - ahead) / 0.27) * clamp(2 - level);
      s.gaze = clamp(dy * 8, -1, 1);
      if (level <= 1 && ahead <= reach - 0.04 * level * level) {
        p.taken = true;
        s.bite = { age: 0, x: ahead, y: p.y };
        emit?.('slurp');
      }
      return;
    }
  }
}

function step(s, dt, pressure, emit) {
  s.time += dt;
  s.pressure = pressure;
  s.turn = follow(s.turn, s.started ? 0 : 1, dt, 0.46);
  if (pressure > 0.065) s.started = true;
  s.ouch = Math.max(0, s.ouch - dt * 1.17);
  s.joy = Math.max(0, s.joy - dt * 1.52);
  const speed = 0.286 + 0.055 * clamp((s.distance - 8 * SPACING) / (16 * SPACING));
  if (s.started) s.distance += dt * speed * (1 - 0.76 * s.ouch ** 3);
  s.current = 0;
  s.focus = 0;
  s.squeeze = 0;
  s.gaze = 0;
  for (const e of s.course) {
    const dx = e.x - s.distance;
    motion(s, e, dt);
    if (e.flow) s.current += 0.32 * e.flow * clamp(1.65 - Math.abs(dx) * 5);
    if (dx > 0 && dx < 0.81) {
      const [a, b] = e.blocks;
      const target = e.pearls[0]?.y ?? (b ? (a.hi + b.lo) / 2 : a.hi > 0.45 ? a.lo - 0.1 : a.hi + 0.1);
      s.gaze = clamp((target - s.y) * 3, -1, 1);
      if (e.kind === 'slot') s.squeeze = clamp(1 - Math.abs(dx - 0.157) / 0.047);
      if (a) s.focus = clamp(1.6 - dx * 2);
    }
  }
  if (!s.started) return;
  s.swimTime += dt;
  // Buoyancy and the collision ellipse share the same air volume. Blend
  // in a little target pressure for immediate response at stroke onset.
  // Venting is faster than drag, so a shrinking fish can still rise.
  s.fill = follow(s.fill, pressure, dt, pressure < s.fill ? 0.064 : 0.085);
  const lift = 0.6 * s.fill + 0.4 * pressure - 0.5;
  const drive = (Math.sign(lift) * Math.max(0, Math.abs(lift) - NEUTRAL)) / (0.5 - NEUTRAL);
  s.v = follow(s.v, 0.43 * drive + s.current, dt, drive === 0 ? 0.158 : drive > 0 ? 0.235 : 0.282);
  for (const e of s.course) resolve(s, e, e.x - s.distance, dt, emit);
  eat(s, dt, emit);
  const edge = LIMIT - radius(s.fill);
  const y = s.y + s.v * dt;
  s.y = clamp(y, -edge, edge);
  if (s.y !== y) s.v = 0;
}

export function advance(s, dt, pressure, emit) {
  populate(s);
  const n = Math.ceil(dt * 120);
  const previous = s.visitor,
    light = s.festival;
  for (let i = 0; i < n; i++) step(s, dt / n, clamp(pressure), emit);
  reefLife(s);
  if (s.visitor === 'whale' && previous !== 'whale') emit?.('whale');
  if (light < 0.4 && s.festival >= 0.4) emit?.('festival');
}
