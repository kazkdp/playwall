// All play coordinates are metres from the centre of the locked glass.
export const TAU = Math.PI * 2,
  LAP = 40,
  FLIGHT = 0.64,
  COUNT = 12;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export function smooth(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
export const sizeOf = (turns) => (turns < 0.86 ? 0 : turns < 1.83 ? 1 : turns < 2.8 ? 2 : 3);
export const point = () => ({ x: 0, y: 0, z: 0 });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function layout(w, h, eye) {
  const scale = Math.min(w / 0.79, h / 0.68, 1.65);
  const bowl = { x: 0, y: clamp(eye.y - 0.49, -h * 0.5 + 0.045, 0.02), z: clamp(eye.z - 0.53, 0.215, 0.48) };
  return {
    bowl,
    scale,
    radius: 0.272 * scale,
    cy: -0.023 * scale,
    cz: -0.185 * scale,
    prize: { x: -Math.min(w * 0.27, 0.23), y: bowl.y + 0.18, z: bowl.z + 0.07 },
  };
}

// Keep a signed dead band across samples. Summing absolute per-frame deltas
// would turn sub-millimetre tracking noise into a sheep.
export function winding() {
  return { turns: 0, previous: point(), valid: false, residue: 0, speed: 0, hot: 0 };
}
export function wind(w, p, dt) {
  let delta = 0;
  const r = p && Math.hypot(p.x, p.z);
  const valid = !!p && r >= 0.038 && r <= 0.182 && p.y >= -0.088 && p.y <= 0.1 && dt > 0 && dt <= 0.12;
  const a = w.previous;
  if (valid && w.valid && dist(p, a) <= 0.012 + 1.65 * dt) {
    const angle = Math.atan2(a.x * p.z - a.z * p.x, a.x * p.x + a.z * p.z);
    if (Math.abs(angle) <= Math.min(1.3, 0.095 + dt * 15)) {
      w.residue += angle;
      delta = Math.max(0, Math.abs(w.residue) - 0.115);
      w.residue -= Math.sign(w.residue) * delta;
    } else w.residue = 0;
  } else w.residue = 0;
  w.valid = valid;
  if (valid) {
    a.x = p.x;
    a.y = p.y;
    a.z = p.z;
  }
  w.turns += delta / TAU;
  w.speed += (clamp(delta / Math.max(0.001, dt) / 6) - w.speed) * (1 - Math.exp(-15 * dt));
  if (w.turns >= 3.53 && valid) w.hot += dt;
  return w.hot > 0.94;
}

export function round(view) {
  const seats = Array.from({ length: COUNT }, (_, id) => ({
    id,
    size: 2,
    sheep: 0,
    tint: 0,
    value: 0,
    age: 0,
    swing: 0,
    final: false,
    pos: point(),
  }));
  const s = {
    view,
    seats,
    angle: 0,
    phase: 'idle',
    elapsed: 0,
    age: 0,
    delivered: 0,
    score: 0,
    combo: 0,
    last: -10,
    special: -1,
    target: -1,
    tint: 0,
    wind: winding(),
    burst: 0,
    flight: { id: -1, from: point(), t: 0, turns: 0, tint: 0 },
    replay: 0,
  };
  placeSeats(s);
  return s;
}
function phase(s, name) {
  s.phase = name;
  s.age = 0;
}
function stepAngle(s, dt) {
  if (s.phase === 'idle') return 0.064 * dt;
  return s.phase === 'playing' ? (Math.min(dt, LAP - s.elapsed) * TAU) / LAP : 0;
}
export function predict(s, i, dt, p) {
  const a = s.angle + stepAngle(s, dt) + (i * TAU) / COUNT;
  const v = s.view;
  p.x = v.radius * Math.cos(a);
  p.y = v.cy + v.radius * Math.sin(a);
  p.z = v.cz;
  return p;
}
function placeSeats(s) {
  for (let i = 0; i < COUNT; i++) {
    const c = s.seats[i];
    predict(s, i, 0, c.pos);
    c.swing =
      0.035 * Math.sin(s.angle * 4 + i) + (c.sheep ? 0.28 * Math.sin(c.age * 12) * Math.exp(-3 * c.age) : 0);
  }
}

// Aim with lateral placement. Prefer the passing lower arc, with a modest
// magnet toward matching sizes. Any empty cabin can catch a gentle release.
export function choose(s, tip, aim, scratch) {
  const v = s.view,
    size = sizeOf(s.wind.turns);
  let best = Infinity,
    id = -1;
  for (let i = 0; i < COUNT; i++) {
    const c = s.seats[i];
    if (c.sheep || i === s.flight.id) continue;
    predict(s, i, FLIGHT, scratch);
    const dx = scratch.x / v.radius - clamp(tip.x * 4 + aim, -1, 1);
    const dy = (scratch.y - v.cy) / v.radius + 0.56;
    const cost = dx * dx + 0.46 * dy * dy + (size === c.size ? -0.32 : 0) - (c.final ? 1.7 : 0);
    if (cost < best) {
      best = cost;
      id = i;
    }
  }
  return id;
}
export function launch(s, id, tip) {
  const f = s.flight,
    seat = s.seats[id];
  if (
    !seat ||
    seat.sheep ||
    f.id !== -1 ||
    !sizeOf(s.wind.turns) ||
    (s.phase !== 'idle' && s.phase !== 'playing') ||
    s.elapsed >= LAP
  )
    return false;
  f.id = id;
  f.t = 0;
  f.turns = s.wind.turns;
  f.tint = s.tint;
  Object.assign(f.from, tip);
  s.wind = winding();
  s.target = -1;
  return true;
}
function land(s) {
  const f = s.flight,
    c = s.seats[f.id];
  c.sheep = sizeOf(f.turns);
  c.tint = f.tint;
  c.age = 0;
  s.combo = s.elapsed - s.last < 4.6 ? Math.min(s.combo + 1, 5) : 1;
  s.last = s.elapsed;
  c.value =
    (c.size === c.sheep ? 100 : 55) +
    (c.size === 3 ? 45 : 0) +
    (c.final ? 120 : 0) +
    (c.tint === 4 ? 80 : 0) +
    (s.combo - 1) * 15;
  s.score += c.value;
  if (s.special < 0 || c.value > s.seats[s.special].value) s.special = f.id;
  s.delivered++;
  f.id = -1;
  s.tint = s.delivered === 5 || s.delivered === 10 ? 4 : (s.delivered + s.replay) % 4;
  if (s.phase === 'idle') phase(s, 'countdown');
}
export function advance(s, dt) {
  s.age += dt;
  s.burst = Math.max(0, s.burst - dt);
  s.angle += stepAngle(s, dt);
  if (s.phase === 'countdown' && s.age >= 2.1) phase(s, 'playing');
  else if (s.phase === 'playing') {
    const before = s.elapsed;
    s.elapsed = Math.min(LAP, s.elapsed + dt);
    // Upgrade empty seats only. Never change a target under an incoming lamb.
    if ((before < 7 && s.elapsed >= 7) || (before < 16 && s.elapsed >= 16)) {
      for (const c of s.seats)
        if (!c.sheep && c.id !== s.flight.id) {
          if (c.id % 3 === 0) c.size = 1;
          if (c.id % 3 === 1 && s.elapsed >= 16) c.size = 3;
        }
    }
    if (before < 33 && s.elapsed >= 33) {
      let last = null;
      for (const c of s.seats) if (!c.sheep && c.id !== s.flight.id && (!last || c.pos.y < last.pos.y)) last = c;
      if (last) {
        last.size = 3;
        last.final = true;
      }
    }
  }
  for (let i = 0; i < COUNT; i++) s.seats[i].age += dt;
  if (s.flight.id >= 0 && (s.flight.t += dt) >= FLIGHT) land(s);
  if (s.phase === 'playing' && s.elapsed >= LAP && s.flight.id < 0) {
    phase(s, 'finish');
    s.target = -1;
    s.wind = winding();
    s.burst = 0;
  }
  if (s.phase === 'finish' && s.age >= 2.35) phase(s, 'prize');
  placeSeats(s);
}
export function restart(s) {
  const n = s.replay + 1;
  Object.assign(s, round(s.view));
  s.replay = n;
  s.tint = n % 4;
}
