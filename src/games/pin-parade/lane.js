// Lane units are metres before the uniform fit to the aperture. +Z faces the player.
export const HALF = 0.27,
  GATE = -1.55,
  R = 0.055,
  STEP = 1 / 144;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smooth = (x) => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));

export function layout(width, height, eye, glass, floor) {
  const scale = Math.min(1.08, (width - 0.016) / 0.98, height / 0.61);
  const y = clamp(eye.y - 0.51, -0.5 * height + 0.09 * scale, 0.5 * height - 0.43 * scale);
  const front = clamp(eye.z - glass - 0.305, 0.225, 0.64) / scale;
  // Home reserves a 22 cm disc in XY even when the cups project into the room.
  const ringY = clamp(-floor, 0.85, 1.4) + floor;
  const gapY = y + 0.082 * scale - ringY;
  const guard = Math.sqrt(Math.max(0, 0.245 ** 2 - gapY ** 2));
  const x = Math.min(0, width / 2 + 0.045 - guard - 0.363 * scale);
  return {
    scale,
    x,
    y,
    glass,
    front,
    floor: Math.min(-0.26, (floor - y) / scale),
    width: width / scale,
    height: height / scale,
    top: (0.5 * height - y) / scale,
  };
}

const specs = {
  // size, mass, cadence
  classic: [1, 1, 1],
  tiny: [0.71, 0.56, 1.54],
  heavy: [1.32, 1.83, 0.79],
  gold: [0.94, 0.87, 1.16],
  jester: [0.94, 0.91, 1.04],
  king: [1.83, 4.4, 1],
};
const waves = [
  [0, 'triangle'],
  [2.6, 'pair'],
  [4.9, 'triangle'],
  [7.6, 'pair'],
  [10, 'line'],
  [12.3, 'diagonal'],
  [14.8, 'line'],
  [17.1, 'diagonal'],
  [19.5, 'mixed'],
  [22, 'rush'],
  [24, 'cluster'],
  [26.5, 'rush'],
  [28.5, 'mixed'],
  [30.8, 'cluster'],
  [33, 'rush'],
  [35, 'royal'],
  [37.5, 'guards'],
  [40, 'guards'],
  [42.1, 'guards'],
];

export function formation(name, add, sign = 1) {
  const row = (n, z, kind, gap = 0.112, offset = 0) => {
    for (let i = 0; i < n; i++) add(kind, offset + (i - (n - 1) / 2) * gap, z);
  };
  switch (name) {
    case 'triangle':
    case 'cluster':
      for (let i = 1; i <= (name === 'cluster' ? 4 : 3); i++)
        row(i, -0.106 * (i - 1), name === 'cluster' && i === 1 ? 'gold' : 'classic');
      break;
    case 'pair':
      row(2, 0, 'classic', 0.135, sign * 0.085);
      break;
    case 'line':
      row(4, 0, 'classic', 0.127);
      add('jester', 0, -0.17);
      break;
    case 'diagonal':
      for (let i = 0; i < 4; i++) add(i === 2 ? 'jester' : 'classic', sign * (i - 1.5) * 0.119, -i * 0.128);
      break;
    case 'mixed':
      add('heavy', 0, 0);
      row(2, -0.02, 'classic', 0.31);
      row(3, -0.17, 'tiny');
      break;
    case 'rush':
      row(2, 0, 'tiny', 0.24);
      add('gold', 0, -0.09);
      row(4, -0.2, 'tiny', 0.13);
      break;
    case 'royal':
      add('king', 0, 0);
      row(2, 0, 'classic', 0.355);
      row(3, -0.15, 'classic');
      break;
    case 'guards':
      row(2, 0, 'classic', 0.36);
      row(3, -0.14, 'classic');
      break;
  }
}

export function newLane(front = 0.45, emit = () => {}) {
  const s = {
    front,
    emit,
    phase: 'idle',
    time: 0,
    elapsed: 0,
    score: 0,
    knocked: 0,
    escapes: 0,
    round: 0,
    wave: 0,
    debt: 0,
    sequence: 0,
    boss: 0,
    prize: 0,
    wind: 0,
    balls: Array.from({ length: 12 }, (_, id) => ({ id, ball: true, mode: 'off' })),
    pins: Array.from({ length: 38 }, (_, id) => ({ id, ball: false, mode: 'off' })),
    docks: [-1, 1].map((side) => ({
      side,
      x: side * 0.363,
      y: 0.082,
      z: front - 0.059,
      age: 1.15,
      color: side < 0 ? 0 : 1,
    })),
  };
  s.bodies = s.balls.concat(s.pins);
  spawn(s, 'jester', 0, -0.49);
  return s;
}

export function spawn(s, kind, x, z, team = null) {
  const p = s.pins.find((a) => a.mode === 'off');
  if (!p) return;
  const [size, mass, pace] = specs[kind];
  const speed = ((s.front - GATE) / (kind === 'king' ? 10.3 : s.elapsed < 10 ? 7.5 : 6.25)) * pace;
  Object.assign(p, {
    mode: 'walk',
    kind,
    team,
    x,
    z,
    home: x,
    size,
    mass,
    r: 0.042 * size,
    speed,
    vx: 0,
    vz: speed,
    y: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    yaw: 0,
    twist: 0,
    dir: 0,
    age: 0,
    blow: 0,
    panic: 0,
    hits: 0,
    source: null,
    chain: 0,
    sleep: false,
    side: 0,
  });
  return p;
}

function deploy(s) {
  const [at, name] = waves[s.wave++];
  const team = { left: 0, lost: false };
  if (name === 'royal') {
    s.boss = 3;
    s.emit('fanfare');
  }
  formation(
    name,
    (kind, x, z) => {
      const p = spawn(s, kind, x, GATE + z, team);
      if (p) team.left++;
      else team.lost = true;
    },
    at % 2 ? 1 : -1,
  );
}

export function take(s, dock, hand) {
  const b = s.balls.find((a) => a.mode === 'off');
  if (!b || dock.age < 1 || hand == null || s.balls.some((a) => a.owner === hand)) return;
  Object.assign(b, {
    mode: 'held',
    owner: hand,
    x: dock.x,
    y: dock.y,
    z: dock.z,
    color: dock.color,
    r: R,
    mass: 3.6,
    age: 0,
    vx: 0,
    vz: 0,
    spin: 0,
    rot: 0,
    hitKing: false,
  });
  dock.age = 0;
  dock.color = (dock.color + 2 + (dock.color >= 4 ? 1 : 0)) % 6;
  s.emit('pickup', b);
  return b;
}

// Project a soft underarm motion onto the lane. The impulse budget is identical
// for a small push and a hard swing. A modest lateral component adds hook.
export function release(s, b, vx, vz, vy = 0) {
  if (b.mode !== 'held') return false;
  b.owner = null;
  if (!Number.isFinite(vx + vy + vz + b.x + b.y + b.z) || vz > -0.025 || b.z < -0.35) {
    b.mode = 'off';
    return false;
  }
  if (s.phase === 'idle' || s.phase === 'prize') {
    for (const p of s.pins) p.mode = 'off';
    for (const other of s.balls) if (other !== b && other.mode !== 'held') other.mode = 'off';
    Object.assign(s, {
      phase: 'count',
      elapsed: 0,
      count: 1.2,
      wave: 0,
      score: 0,
      escapes: 0,
      knocked: 0,
      boss: 0,
      wind: 0,
    });
    s.round++;
    s.emit('tick', null, 3);
  }
  // Keep the player's line. Only guide a release outside the playable
  // boards back across the rail. Never select a target from the pin list.
  const lateral = clamp(vx / Math.max(0.32, -vz), -1, 1);
  const edge = HALF - R - 0.006;
  const laneX = clamp(b.x, -edge, edge);
  const correction = b.x - laneX;
  const lift = clamp(vy, -0.8, 0.65);
  const gravity = 9.81;
  const drop = Math.max(0, b.y - R);
  const flight = clamp((lift + Math.sqrt(lift * lift + 2 * gravity * drop)) / gravity, 0.045, 0.38);
  const duration = Math.max(flight, Math.min(0.17, Math.abs(correction) * 0.85));
  const startZ = Math.min(s.front - 0.026, b.z);
  const travel = s.phase === 'count' ? 1.53 : 0.86;
  const speed = (startZ - GATE) / travel + 0.13 * travel;
  const sideSpeed = (lateral * 0.175 - clamp(correction * 1.22, -0.23, 0.23)) / travel;
  Object.assign(b, {
    mode: 'feed',
    age: 0,
    duration,
    lift,
    fromY: b.y,
    fromX: b.x,
    fromZ: b.z,
    laneX: clamp(laneX + sideSpeed * duration, -edge, edge),
    laneZ: startZ - speed * duration,
    speed,
    sideSpeed,
    spin: (lateral * 0.105) / travel,
    source: { hits: 0, id: ++s.sequence },
    chain: 0,
  });
  return true;
}

function score(s, p) {
  p.mode = 'down';
  p.age = 0;
  const multi = p.source ? ++p.source.hits : 1;
  const award = p.kind === 'king' ? 500 : p.kind === 'gold' ? 100 : p.kind === 'heavy' ? 35 : 10;
  s.score += award + Math.min(5, multi - 1) * 5 + Math.min(4, p.chain) * 5;
  s.knocked++;
  s.emit(p.kind === 'king' ? 'royal' : p.kind === 'gold' ? 'gold' : 'fall', p, multi);
  if (p.team && --p.team.left === 0 && !p.team.lost) {
    s.score += 75;
    s.emit('strike', p, multi);
  }
}

function struck(s, p, other, nx, nz, k) {
  if (p.ball) return;
  p.sleep = false;
  if (p.mode === 'down') {
    p.twist += k * nx;
    return;
  }
  if (other.source && k > 0.18) {
    p.source = other.source;
    p.chain = other.ball ? 0 : other.chain + 1;
  }
  if (p.kind === 'king') {
    if (!other.ball || other.hitKing || k < 0.08) return;
    other.hitKing = true;
    p.hits++;
    s.boss = 3 - p.hits;
    p.blow = 1;
    s.emit('bossHit', p, p.hits);
    if (s.boss > 0) {
      p.omega = 3 + p.hits * 1.25;
      p.dir = Math.atan2(nx, nz);
      p.vz = -0.32 - 0.08 * p.hits;
      p.vx = nx * 0.26;
      return;
    }
    // The final recoil sends the king into his own following ranks. They
    // still need contact energy to fall, just like every other formation.
    p.vz = -3.7;
    p.vx = nx * 0.33;
    p.vy = 1.22;
    p.omega = 17;
    p.dir = Math.PI;
    p.twist = 5;
    score(s, p);
    return;
  }
  if (k < 0.11) return;
  if (p.omega < k * 8) p.dir = Math.atan2(nx, nz);
  p.omega = Math.min(23, Math.max(0, p.omega) + k * 12);
  p.twist = clamp((nx * 0.86 + nz * ((p.id % 3) - 1) * 0.24) * k * 5, -9, 9);
  p.vy = Math.max(p.vy, Math.min(1.78, (k - 0.65) * 0.59));
  p.blow = 1;
}

// Relative segment vs expanded circle. Return first contact, including
// overlapping stationary pairs, so an impulse never uses the exit normal.
export function sweep(x, z, dx, dz, r) {
  const c = x * x + z * z - r * r,
    a = dx * dx + dz * dz,
    b = x * dx + z * dz;
  if (c <= 0) return 0;
  if (a < 1e-12 || b >= 0 || b * b < a * c) return -1;
  const t = (-b - Math.sqrt(b * b - a * c)) / a;
  return t <= 1 ? t : -1;
}

function collide(s, a, b) {
  if ((a.sleep && b.sleep) || Math.abs(a.y - b.y) > 0.118) return;
  const x = b.px - a.px,
    z = b.pz - a.pz,
    dx = b.x - a.x - x,
    dz = b.z - a.z - z,
    r = a.r + b.r;
  if (Math.abs(x) > r + Math.abs(dx) || Math.abs(z) > r + Math.abs(dz)) return;
  const t = sweep(x, z, dx, dz, r);
  if (t < 0) return;
  const len = Math.hypot(x + t * dx, z + t * dz);
  const nx = len > 1e-7 ? (x + t * dx) / len : 1,
    nz = len > 1e-7 ? (z + t * dz) / len : 0;
  const approach = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  const ia = 1 / a.mass,
    ib = 1 / b.mass;
  const correction = Math.max(0, r - ((b.x - a.x) * nx + (b.z - a.z) * nz)) / (ia + ib);
  a.x -= nx * ia * correction;
  a.z -= nz * ia * correction;
  b.x += nx * ib * correction;
  b.z += nz * ib * correction;
  if (approach <= 0.001) return;
  const impulse = ((1 + (a.ball || b.ball ? 0.49 : 0.65)) * approach) / (ia + ib);
  a.vx -= impulse * ia * nx;
  a.vz -= impulse * ia * nz;
  b.vx += impulse * ib * nx;
  b.vz += impulse * ib * nz;
  if (approach > 0.39) s.emit('clack', b, approach);
  // Marching traffic alone cannot score.
  if (a.ball || b.ball || a.source || b.source) {
    struck(s, a, b, -nx, -nz, impulse * ia);
    struck(s, b, a, nx, nz, impulse * ib);
  }
}

function pinStep(s, p, h) {
  p.age += h;
  p.blow = Math.max(0, p.blow - h * 2.4);
  const down = p.mode === 'down',
    king = p.kind === 'king';
  p.panic = Math.max(0, p.panic - 4 * h);
  if (down) {
    if (p.age > 1.12 || p.z < GATE - (king ? 1.18 : 0.59)) {
      p.mode = 'off';
      return;
    }
    if (p.sleep) return;
    const drag = Math.exp(-h * (king ? 0.38 : p.y > 0 ? 0.68 : 3.05));
    p.vx *= drag;
    p.vz *= drag;
    p.twist *= drag;
    p.angle += h * p.omega;
    if (!p.y && p.angle > Math.PI * 0.5) {
      const flat = (Math.floor(p.angle / Math.PI) + 0.5) * Math.PI;
      p.angle += (flat - p.angle) * h * 24;
      p.omega *= Math.exp(-h * 19);
    }
    if (!p.y && p.age > 0.72 && Math.abs(p.vx) + Math.abs(p.vz) < 0.075) p.sleep = true;
  } else {
    if (p.mode !== 'walk') return;
    for (const b of s.balls)
      if (b.mode === 'roll' && b.z > p.z && b.z - p.z < 0.52 && Math.abs(b.x - p.x) < 0.137) p.panic = 1;
    const sway = p.kind === 'jester' ? 0.099 * Math.sin(4 * p.age) : 0;
    const drive = king ? 6 : 3.7;
    p.vx += h * drive * (clamp((p.home + sway - p.x) * 3, -0.3, 0.3) - p.vx);
    p.vz += h * drive * (p.speed - p.vz);
    p.omega -= h * (59 * p.angle + 5.4 * p.omega);
    p.angle += p.omega * h;
    if (king) p.angle = clamp(p.angle, -0.58, 0.58);
    if (!p.blow && Math.abs(p.angle) < 0.04 && Math.abs(p.omega) < 0.4) {
      p.source = null;
      p.chain = 0;
    }
    if (!king && p.source && p.angle > 0.44) {
      p.omega = Math.max(6, p.omega);
      score(s, p);
    }
    p.twist *= 1 - h * 8;
    if (p.z > s.front - 0.022 && p.mode === 'walk') {
      s.escapes++;
      if (p.team) p.team.lost = true;
      p.side = p.x < 0 ? -1 : 1;
      p.startX = p.x;
      p.mode = s.pins.filter((q) => q.mode === 'escape').length < 4 ? 'escape' : 'off';
      p.age = 0;
      p.angle = 0;
      p.yaw = 0;
      s.emit('laugh', p);
      return;
    }
  }
  p.yaw += h * p.twist;
  if (p.mode === 'walk') p.yaw *= 1 - h * 5;
  p.vy -= h * 7.6;
  p.y += h * p.vy;
  if (p.y <= 0) {
    p.y = 0;
    p.vy = p.vy < -0.67 ? -p.vy * 0.24 : 0;
  }
}

function ballStep(s, b, h) {
  if (b.mode === 'off') return;
  b.age += h;
  if (b.mode === 'feed') {
    const f = Math.min(1, b.age / b.duration);
    // Continuous forward motion through the countdown. The arc starts at
    // the actual carry height and meets the boards under gravity.
    const prevZ = b.z;
    b.z = b.fromZ + (b.laneZ - b.fromZ) * f;
    b.x = b.fromX + (b.laneX - b.fromX) * f;
    b.y = R + (b.fromY - R) * (1 - f * f) + b.lift * b.duration * f * (1 - f);
    b.y = Math.max(R, b.y);
    b.rot += (b.z - prevZ) / R;
    if (f === 1) {
      b.mode = 'roll';
      b.age = 0;
      b.vz = -b.speed;
      b.vx = b.sideSpeed;
      b.y = 0;
      s.emit('roll', b);
    }
  } else if (b.mode === 'roll') {
    b.vx += b.spin * h;
    b.spin *= 1 - h * 1.6;
    const speed = Math.hypot(b.vx, b.vz);
    const drag = Math.max(0, 1 - (h * 0.26) / Math.max(0.01, speed));
    b.vx *= drag;
    b.vz *= drag;
    b.rot -= (speed * h) / R;
    if (b.z < GATE - 0.36 || b.z > s.front || speed < 0.11 || b.age > 2.65) b.mode = 'off';
  }
}

function step(s, h) {
  for (const d of s.docks)
    if (d.age < 1.15) {
      d.age += h * 2.55;
      if (d.age >= 1 && d.age - h * 2.55 < 1) s.emit('return', d);
    }
  for (const p of s.pins) if (p.mode === 'escape' && (p.age += h) > 3.34) p.mode = 'off';
  if (s.phase === 'prize') {
    s.time += h;
    if (s.wind > 0) s.wind = Math.max(0, s.wind - h);
    return;
  }
  if (s.phase === 'idle') {
    const p = s.pins[0];
    p.age += h;
    p.z = -0.49 + 0.57 * smooth(p.age / 2.4) + 0.032 * Math.sin(p.age * 2);
    return;
  }
  if (s.phase === 'count') {
    const prev = Math.ceil(s.count / 0.4);
    s.count -= h;
    if (s.count <= 0) {
      s.phase = 'play';
      s.emit('go');
    } else if (Math.ceil(s.count / 0.4) !== prev) s.emit('tick', null, prev - 1);
  }
  if (s.phase === 'play') {
    if (s.elapsed >= 45 - 1e-8) {
      s.phase = 'prize';
      s.elapsed = 45;
      s.time = 0;
      s.prize = (s.round * 7 + Math.floor(s.score / 35)) % 12;
      for (const a of s.bodies) {
        a.mode = 'off';
        a.live = false;
        a.owner = null;
      }
      for (const d of s.docks) d.age = 0;
      s.emit('finish');
      return;
    }
    while (s.wave < waves.length && s.elapsed >= waves[s.wave][0] - 1e-8) deploy(s);
    s.elapsed += h;
  }
  for (const a of s.bodies) {
    a.px = a.x;
    a.pz = a.z;
    if (a.ball) ballStep(s, a, h);
    else if (a.mode === 'walk' || a.mode === 'down') pinStep(s, a, h);
    a.live = a.mode === 'roll' || a.mode === 'walk' || a.mode === 'down';
    if (!a.live) continue;
    a.x += h * a.vx;
    a.z += h * a.vz;
  }
  for (let i = 0; i < s.bodies.length; i++) {
    const a = s.bodies[i];
    if (!a.live) continue;
    for (let j = i + 1; j < s.bodies.length; j++) if (s.bodies[j].live) collide(s, a, s.bodies[j]);
    const edge = HALF - a.r;
    if (Math.abs(a.x) > edge) {
      a.x = Math.sign(a.x) * edge;
      a.vx *= -0.34;
      if (a.ball) a.spin *= -0.45;
    }
    if (a.mode === 'down') a.z = Math.min(s.front - a.r, a.z);
  }
}

export function advance(s, dt) {
  s.debt += clamp(dt, 0, 0.15);
  while (s.debt >= STEP - 1e-10) {
    step(s, STEP);
    s.debt -= STEP;
  }
}
