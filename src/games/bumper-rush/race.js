import { clamp } from './steering.js';

// One lateral unit per lane. Each row has a distance in metres, a barrel bitmask
// (left, middle, right), and a pad lane. The open route is always drivable.
const COURSES = [
  [[1.45,2,-1],[3.4,1,0],[5.5,2,1],[7.7,4,-1],[9.9,1,0],[12,2,1],[14,4,0],[16.3,2,-1]],
  [[1.55,3,1],[3.45,5,0],[5.3,6,-1],[7,1,1],[8.85,5,0],[10.6,3,1],[12.45,6,-1],
    [14.1,5,0],[15.95,3,1],[17.65,5,0],[19.25,6,-1]],
  [[1.75,6,-1],[3.5,5,0],[4.45,0,1],[5.85,3,1],[7.45,5,0],[9.1,6,-1],[10,0,0],
    [11.55,3,1],[13.25,6,-1],[14.8,5,0],[16.35,3,1],[17.25,0,0],[18.65,6,-1],[20.15,5,0],[21.7,3,1]],
];
const SPEED = [.78, .95, 1.1, 1.21], LENGTH = [19, 21, 23.5, 23.5];
export const GRID = [0, -1, 0, 1, -1, 1];
export const START = [0, .118, .35, .118, -.17, -.17];
export const PICKUP_GAP = .27;
export const REBOUND = .42;
export const ZAP = .78;
export const SPIN = .89;
export const LIMIT = 1.13;
export const PAD = .91;
const LEAD = 1;

export function race(emit) {
  const cars = GRID.map(() => ({ x: 0, d: 0, vx: 0, speed: 0, boost: 0, kick: 0, aim: 0, next: 0, cooldown: 0, bounce: 0, side: 0, stun: 0 }));
  const rows = COURSES[2].map(() => ({ d: 0, mask: 0, pad: 0, drift: 0, hit: null, orb: false }));
  const player = cars[0];
  const s = { cars, rows, count: 0, heat: 0, trophies: 0, phase: 'grid', age: 0, light: -1,
    bank: false, armed: false, target: 1, shot: 0, victim: 0, rank: 4, length: 0, speed: 0, spin: 0, lap: 0, boosts: 0, hits: 0 };

  function grid() {
    s.phase = 'grid';
    s.age = s.spin = s.boosts = s.hits = 0;
    s.speed = SPEED[s.heat];
    s.length = LENGTH[s.heat];
    s.light = -1;
    s.rank = 4;
    s.bank = s.armed = false;
    s.shot = s.victim = 0;
    s.target = 1;
    const course = COURSES[Math.min(s.heat, 2)];
    s.count = course.length;
    const mirror = s.lap % 2;
    for (let i = 0; i < s.count; i++) {
      const r = rows[i], src = course[i], mask = src[1];
      r.d = src[0];
      r.mask = mirror ? ((mask & 1) << 2) | (mask & 2) | (mask >> 2) : mask;
      r.pad = mirror ? -src[2] : src[2];
      r.hit = null;
      r.orb = i % 3 === 0;
      r.drift = 0;
    }
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.d = START[i];
      c.x = c.aim = GRID[i];
      c.vx = c.kick = c.next = c.speed = c.boost = c.cooldown = c.bounce = c.stun = c.side = 0;
    }
  }

  function steerAI(c, i, r) {
    if (!r || r.d - c.d > 1.18) return;
    if (c.next && c.d - rows[c.next - 1].d < .18) return;
    let best = Infinity;
    // Prefer clear lanes, then short moves. Faster rivals seek pads and slip
    // alongside the player.
    for (let lane = -1; lane <= 1; lane++) {
      if (r.mask & (1 << (lane + 1))) continue;
      let cost = Math.abs(c.x - lane) * .35;
      if (s.heat && r.pad === lane) cost -= i === LEAD ? 1 : .55;
      for (let j = 0; j < cars.length; j++) {
        const other = cars[j];
        if (j !== i && Math.abs(c.d - other.d) < .21 && Math.abs(other.x - lane) < .5) cost += .7;
      }
      if (cost < best) { best = cost; c.aim = lane; }
    }
  }

  function drive(c, i, dt, turn) {
    const r = c.next < s.count ? rows[c.next] : null;
    c.boost = Math.max(0, c.boost - dt);
    c.cooldown = Math.max(0, c.cooldown - dt);
    c.bounce = Math.max(0,c.bounce-dt);
    c.stun = Math.max(0,c.stun-dt);
    c.kick *= Math.exp(-7 * dt);
    let pace = 1;
    if (i) {
      steerAI(c, i, r);
      const gap = player.d - c.d;
      // Form a queue before narrow gates. Being alongside a bumper means
      // conceding a little road, never steering through the barrel.
      if (r && r.mask && r.d - c.d < .65) {
        for (let j=0;j<cars.length;j++) {
          const other = cars[j], ahead = other.d - c.d;
          if (j === i || ahead < 0 || ahead >= .155) continue;
          const lane = j ? other.aim : other.x;
          if (Math.abs(lane - c.aim) < .6) pace = Math.min(pace, .82);
        }
      }
      const chase = clamp(gap * .32, -.07, .23);
      pace += chase + .026 * Math.sin(c.d * 1.8 + i * 2) +
        (i === LEAD ? .034 + .013 * s.heat : i === 2 ? .007 : -.013);
      if (c.boost) pace += i === LEAD ? .39 : .32;
    } else {
      c.aim = turn * LIMIT;
      if (c.boost) pace += .43;
      if (s.spin) pace = .24;
    }
    if (c.stun) pace *= .36;
    c.speed += (pace * s.speed - c.speed) * (1 - Math.exp(-12 * dt));
    const old = c.x;
    c.x = clamp(old + (c.aim - old) * (1 - Math.exp(-(i ? 6 : 16) * dt)) + c.kick * dt, -LIMIT, LIMIT);
    c.vx = (c.x - old) / dt;
    c.d += c.speed * dt;
    if (i) clearGate(c);
    // Collect on approach, before the driver turns towards the next gate.
    if (!i && r?.orb && c.d >= r.d - PICKUP_GAP) {
      r.orb = false;
      if (!s.spin && Math.abs(r.pad-c.x) < .55 && !s.armed) {
        s.armed = true;
        emit('pickup');
      }
    }
    if (!r || c.d < r.d) return;
    c.next++;
    if (!i) {
      for (let k = -1; k <= 1; k++) {
        if ((r.mask & (1 << (k + 1))) && Math.abs(k + r.drift - c.x) < .49) {
          r.hit = k;
          s.hits++;
          s.spin = SPIN;
          c.boost = 0;
          emit('bonk');
          return;
        }
      }
    }
    if (Math.abs(r.pad - c.x) < (s.heat ? .47 : .59)) {
      c.boost = Math.max(c.boost, i ? .71 : PAD);
      if (!i) { s.bank = true; s.boosts++; emit('boost'); }
    }
  }

  function clearGate(c) {
    for (let j = Math.max(0,c.next-1); j <= c.next && j < s.count; j++) {
      const row = rows[j];
      if (row.mask && Math.abs(c.d-row.d) < .16) {
        c.x = clamp(c.x,c.aim-.29,c.aim+.29);
      }
    }
  }

  function contacts() {
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j], dx = a.x - b.x, dz = (a.d - b.d) / .235;
        if (dx * dx + dz * dz >= .59 * .59) continue;
        const sign = dx >= 0 ? 1 : -1;
        if (!i && !b.cooldown && !s.spin) {
          // One spring response per contact. Boost adds punch, never hand speed.
          const punch = a.boost ? 1.3 : 1;
          a.kick = sign * 3;
          b.kick = -sign * 8 * punch;
          b.speed *= .78;
          a.bounce = b.bounce = REBOUND;
          a.side = sign;
          b.side = -sign;
          b.cooldown = .52;
          emit('rub', sign, j);
        }
        // Resolve overlap, with most of the deflection taken by the rival.
        const overlap = Math.sqrt(.59 * .59 - dz * dz) - Math.abs(dx);
        const share = i ? .5 : .15;
        b.x = clamp(b.x - sign * overlap * (1 - share), -LIMIT, LIMIT);
        a.x = clamp(a.x + sign * overlap * share, -LIMIT, LIMIT);
        clearGate(b);
        if (i) clearGate(a);
        // The rail or a narrow gate can prevent lateral separation.
        const separation = Math.abs(a.x-b.x);
        if (separation < .59) {
          const distance = .235 * Math.sqrt(.59*.59 - separation*separation);
          if (Math.abs(b.d-a.d) < distance) {
            if (i && a.d < b.d) a.d = b.d-distance;
            else b.d = a.d + (b.d > a.d ? distance : -distance);
          }
        }
      }
    }
  }

  function aim() {
    // Nearest rival in either direction. A small margin keeps the indicator
    // steady while opponents trade places.
    let best = Infinity;
    for (let i=1; i<cars.length; i++) {
      const c = cars[i];
      const range = Math.hypot(c.d-player.d, (c.x-player.x)*.235);
      const cost = range + (c.stun ? 2 : 0) - (i===s.target ? .06 : 0);
      if (cost < best) { best = cost; s.target = i; }
    }
  }

  function useButtons(wheel) {
    if (s.spin) return;
    if (wheel.boost && s.bank) {
      s.bank = false;
      player.boost = Math.max(PAD,player.boost) + .65;
      emit('turbo');
    }
    if (wheel.fire && s.armed) {
      s.armed = false;
      s.victim = s.target;
      const c = cars[s.victim];
      c.stun = ZAP;
      c.boost = 0;
      s.shot = .28;
      emit('zap',0,s.victim);
    }
  }

  function tick(dt, turn) {
    s.age += dt;
    s.shot = Math.max(0,s.shot-dt);
    if (s.phase === 'finish') {
      for (const c of cars) {
        c.stun = Math.max(0,c.stun-dt);
        c.bounce = Math.max(0,c.bounce-dt);
      }
      if (s.age >= 2.1) {
        if (s.rank === 1) {
          s.heat = Math.min(3, s.heat + 1);
          s.lap++;
        }
        grid();
      }
      return;
    }
    if (s.phase === 'countdown') {
      const light = Math.min(2, Math.floor(s.age / .68));
      if (s.light !== light) {
        s.light = light;
        emit(light === 2 ? 'go' : 'beep');
      }
      if (light !== 2) return;
      s.phase = 'racing';
      s.age = 0;
    }
    if (s.phase !== 'racing') return;
    s.spin = Math.max(0, s.spin - dt);
    for (let i = 0; i < s.count; i++) {
      const r = rows[i];
      // Drift back to the marked lane before contact, leaving the gap readable.
      if (s.heat >= 2) r.drift = (i % 2 ? 1 : -1) * .36 * clamp((r.d - player.d) / 1.45, 0, 1);
    }
    for (let i = 0; i < cars.length; i++) drive(cars[i], i, dt, turn);
    contacts();
    aim();
    s.rank = 1;
    for (let i = 1; i < cars.length; i++) if (cars[i].d > player.d) s.rank++;
    if (player.d >= s.length) {
      s.phase = 'finish';
      s.age = 0;
      if (s.rank === 1) s.trophies = Math.min(3, s.heat + 1);
      emit(s.rank === 1 ? 'win' : 'lose');
    }
  }
  grid();
  s.update = (dt, wheel) => {
    if (wheel.tracked === false && (s.phase === 'countdown' || s.phase === 'racing')) return;
    if (s.phase === 'racing') useButtons(wheel);
    if (s.phase === 'grid' && wheel.touch) { s.phase = 'countdown'; s.age = 0; }
    const steps = Math.ceil(dt * 90);
    for (let i = 0; i < steps; i++) tick(dt / steps, wheel.drive);
  };
  return s;
}
