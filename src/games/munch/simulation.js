import { clamp } from './room.js';
import { gapAhead } from './routes.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const canEat = (a, p) => a.fit <= p.r + 0.006;
const isStrip = (a) => a.kind === 'street' || a.kind === 'track';
const ease = (t) => t * t * (3 - 2 * t);
const noop = () => {};
function change(a, phase) {
  a.phase = phase;
  a.time = 0;
}

// An independent, bounded arc. Never spawn a second copy of a broken part.
function toss(g, a, dx, dz, lift = 0.075, duration = 0.46) {
  if (a.phase === 'fall' || a.phase === 'gone') return;
  change(a, 'air');
  const w = g.frame.W / 2 - a.fit - 0.045,
    d = g.frame.D / 2 - a.fit - 0.045;
  a.ox = a.x;
  a.oz = a.z;
  a.oy = a.y;
  a.op = a.pitch;
  a.or = a.roll;
  a.tx = clamp(a.x + dx, -w, w);
  a.tz = clamp(a.z + dz, -d, d);
  a.lift = lift;
  a.duration = duration;
}
function stopTrain(g, emit) {
  g.chain = null;
  for (const a of g.rail.traffic)
    if (a.phase === 'live') {
      const side = (a.i % 2 ? 1 : -1) * 0.086;
      toss(g, a, Math.cos(a.yaw) * side, -Math.sin(a.yaw) * side, 0.05, 0.34 + a.i * 0.024);
      a.yaw += side * 3;
    }
  emit('crash', g.rail.traffic[0]);
}
function breakSite(g, s, emit) {
  if (s.phase !== 'live') return;
  change(s, 'break');
  emit(s.kind, s.parts[0]);
  if (s.kind === 'stack') for (const a of s.parts) toss(g, a, (a.variant - 1.5) * 0.105, 0.065 * a.variant);
  if (s.kind === 'bridge') {
    g.rail.gap[s.deck.i] = 1;
    toss(g, s.deck, 0.07, 0);
  }
  if (s.kind === 'pad') for (const a of s.parts) if (a.side) toss(g, a, a.side * 0.153, 0.05);
}

function capture(g, a, emit) {
  const p = g.pit;
  if (a.phase === 'gone' || a.phase === 'fall' || a.phase === 'ignite') return;
  if (a.kind === 'rocket' && !a.spent) {
    a.spent = true;
    change(a, 'ignite');
    breakSite(g, a.site, emit);
    emit('ignite', a);
    return;
  }
  change(a, 'fall');
  a.ox = a.x;
  a.oz = a.z;
  a.oy = a.y;
  a.op = a.pitch;
  a.or = a.roll;
  a.tx = p.x;
  a.tz = p.z;
  a.duration = a.kind === 'engine' ? 0.51 : a.kind === 'wagon' ? 0.38 : 0.215 + 1.42 * a.fit;
  a.bite = a.kind === 'engine' ? 1.43 : a.kind === 'rocket' ? 0 : isStrip(a) ? 1.19 : 0.96;
  if (isStrip(a)) a.route.gap[a.i] = 1;
  if (a.site && a.kind !== 'chimney' && a.kind !== 'roof' && a.kind !== 'load' && !a.side)
    breakSite(g, a.site, emit);
  if (a.kind === 'leg' || a.kind === 'gantry') breakSite(g, a.site, emit);
  if (a.route === g.rail && !isStrip(a)) {
    if (!g.chain && g.rail.traffic.some((b) => b.phase === 'live')) {
      g.chain = { s: a.s, x: a.x, z: a.z, index: a.i, time: 0 };
      emit('whistle', a);
      // Cars ahead of the torn coupling coast off the rails.
      for (const b of g.rail.traffic) if (b.i < a.i && b.phase === 'live') toss(g, b, 0.06, 0.09);
    } else emit('couple', a);
  }
  if (a.kind === 'bus' || a.kind === 'ice') emit('beep', a);
  if (a.kind === 'rocket') a.duration = 0.46;
  if (a.kind === 'wheel') emit('rattle', a);
}

function swallow(g, a, dt, emit) {
  const p = g.pit,
    t = Math.min(1, a.time / a.duration);
  // Once below the lip, finish at the entry point. Before commitment a
  // missed bite instead drops back onto the floor and remains edible.
  const offset = Math.hypot(p.x - a.ox, p.z - a.oz);
  if (t < 0.32 && offset <= p.r + Math.min(0.104, a.fit * 1.18)) {
    // Keep an intercepted nose on the lip as the opening comes underneath.
    // Limit correction to the original support, never tow it around the room.
    a.tx = p.x;
    a.tz = p.z;
  } else if (t < 0.32 && Math.hypot(p.x - a.tx, p.z - a.tz) > p.r + 0.052) {
    change(a, 'loose');
    toss(g, a, 0.03, -0.025, 0.035, 0.23);
    return;
  }
  const k = ease(Math.min(1, t * 1.65));
  a.x = a.ox + (a.tx - a.ox) * k;
  a.z = a.oz + (a.tz - a.oz) * k;
  a.pitch = a.op + a.bite * ease(t);
  a.roll = a.or + Math.sin(t * 3.14) * (a.id % 2 ? 0.19 : -0.19);
  a.y = a.oy * (1 - k) + Math.sin(t * Math.PI) * a.fit * 0.4 - t * t * (0.53 + 2 * a.fit);
  if (t < 1) return;
  change(a, 'gone');
  g.count++;
  g.combo = g.time - g.last < 0.32 ? g.combo + 1 : 1;
  g.last = g.time;
  g.mass += isStrip(a) ? 0.34 : 0.72 + a.fit * 5;
  p.target = p.min + (p.max - p.min) * Math.min(1, Math.sqrt(g.mass / 42));
  p.pulse = Math.max(p.pulse, 0.24 + Math.min(0.76, a.fit * 3));
  emit(
    a.kind === 'rocket' ? 'hiccup' : a.kind === 'wagon' && a.i === g.rail.traffic.length - 1 ? 'clunk' : 'gulp',
    a,
  );
}

function trains(g, dt, emit) {
  const route = g.rail,
    c = g.chain,
    p = g.pit;
  if (c) {
    c.time += dt;
    const next = route.traffic[c.index + 1];
    if (!next || next.phase !== 'live') {
      g.chain = null;
      return;
    }
    if (distance(c, p) > p.r + 0.115 || !p.aiming) {
      if (c.time > 0.27) stopTrain(g, emit);
      return;
    }
    for (const a of route.traffic)
      if (a.phase === 'live') {
        if (c.s - a.s > 0.26 && gapAhead(route, a.s, 0.06)) {
          stopTrain(g, emit);
          return;
        }
        a.s = Math.min(c.s, a.s + dt * 0.92);
        route.at(a.s, a);
        if (a === next) {
          const k = clamp(1 - (c.s - a.s) / 0.22, 0, 1);
          a.pitch = k * 0.42;
          a.y = 0.023 + (a.i === route.traffic.length - 1 ? 0.046 : 0) * Math.sin(k * Math.PI);
        }
      }
    if (c.s - next.s < 0.038) {
      c.index++;
      c.time = 0;
      capture(g, next, emit);
    }
    return;
  }
  const lead = route.traffic[0];
  if (lead.phase !== 'live') return;
  for (const a of route.traffic) {
    if (a.phase !== 'live') continue;
    if (gapAhead(route, a.s, 0.079) || gapAhead(route, a.s, 0)) {
      if (p.aiming && distance(a, p) < p.r + 0.09) capture(g, a, emit);
      else stopTrain(g, emit);
      return;
    }
    a.s += dt * a.speed;
    route.at(a.s, a);
    a.y = 0.023;
  }
  if ((g.whistle -= dt) <= 0) {
    emit('whistle', lead);
    g.whistle = 11;
  }
  if ((g.ambient -= dt) <= 0) {
    emit('chug', lead);
    g.ambient = 0.29;
  }
}

function traffic(g, dt, emit) {
  const route = g.road;
  for (const a of route.traffic) {
    if (a.phase !== 'live') continue;
    let gap = Infinity;
    for (const b of route.traffic)
      if (b !== a && b.phase === 'live') {
        const d = (((b.s - a.s) % route.length) + route.length) % route.length;
        if (d < gap) gap = d;
      }
    // Remember the break even after the bus backs away from it.
    const stop = (a.stranded ||= gapAhead(route, a.s, 0.1) || gapAhead(route, a.s, 0.035));
    const brake = stop || gap < 0.19 || (a.near > 0.16 && a.i % 3 && a.brake < 0.43);
    if (brake && a.brake === 0) emit('brake', a);
    a.brake = brake || a.near > 0.05 ? a.brake + dt : 0;
    if (stop && a.brake > 0.55) {
      toss(g, a, 0.063, 0, 0.04, 0.35);
      continue;
    }
    const reverse = a.kind === 'bus' && a.brake < 0.38 && !gapAhead(route, a.s, -0.13);
    a.speed += (brake ? (reverse ? -0.093 : 0) - a.speed : a.cruise - a.speed) * Math.min(1, dt * 14);
    if (gap < 0.151 && a.speed > 0) a.speed = 0;
    a.s += a.speed * dt;
    route.at(a.s, a);
    a.y = 0.01 + 0.0016 * Math.sin(g.time * 14 + a.id);
    a.pitch = brake ? 0.098 * Math.sin(a.brake * 19) : 0;
    a.yaw += 0.024 * Math.sin(g.time * 2 + a.id);
  }
}

function animateSite(g, s, dt, emit) {
  const a = s.parts,
    t = (s.time += dt),
    broken = s.phase !== 'live';
  if (s.kind === 'crane') {
    const [, mast, jib, load] = a;
    if (!broken) {
      jib.yaw = s.side * 1.57 + Math.sin(t * 0.85) * 0.65;
      if (load.phase === 'live') {
        load.x = s.x + 0.242 * Math.sin(jib.yaw);
        load.z = s.z + 0.242 * Math.cos(jib.yaw);
        load.y = 0.299 + 0.105 * Math.sin(t * 1.73);
      }
    } else {
      const k = ease(clamp((t - 0.12) / 0.63, 0, 1));
      if (mast.phase === 'live') mast.roll = -s.side * (0.07 * Math.sin(38 * t) + k * 1.31);
      if (jib.phase === 'live') {
        jib.x = s.x + s.side * 0.23 * k;
        jib.y = 0.535 - 0.48 * k;
        jib.roll = k * 0.59;
      }
      if (load.phase === 'live') {
        load.x = s.x + s.side * (0.232 + 0.075 * Math.sin(t * 14));
        load.y = 0.32 * (1 - k) + 0.07;
      }
      if (t > 0.44 && !s.hit) {
        s.hit = true;
        emit('crash', load);
        for (let i = 3; i < a.length; i++) toss(g, a[i], (i - 4) * 0.074, (i % 2 ? 1 : -1) * 0.16);
      }
      if (t > 0.72) for (const b of a) if (b.phase === 'live') toss(g, b, 0.035, 0.05);
    }
  } else if (s.kind === 'fair') {
    const wheel = a[3];
    if (wheel.phase === 'live') wheel.spin -= dt * 0.67;
    if (!broken) return;
    if (t > 0.13) for (let i = 0; i < 3; i++) if (a[i].phase === 'live') toss(g, a[i], (i - 1.4) * 0.12, 0.09);
    if (wheel.phase === 'live') {
      wheel.roll = 0.13 * Math.sin(t * 30);
      if (t > 0.32) {
        change(wheel, 'rolling');
        wheel.side = s.x > 0 ? -1 : 1;
        wheel.origin = s.x;
        emit('roll', wheel);
      }
    }
  } else if (s.kind === 'house' && broken) {
    const side = s.variant % 2 ? 1 : -1;
    if (a[1].phase === 'live') a[1].roll = side * t * 1.45;
    if (a[2].phase === 'live') a[2].x = s.x - side * t * 0.39;
    for (let i = 0; i < a.length; i++)
      if (a[i].phase === 'live' && t > [0.11, 0.28, 0.19, 0.09][i])
        toss(g, a[i], side * (1 - i) * 0.084, 0.024 * i, 0.04 + i * 0.018);
  } else if (s.kind === 'pad' && broken && a[1].phase === 'live') {
    a[1].y = Math.max(0, 0.04 - t * 0.16);
  }
}

function roll(g, a, dt, emit) {
  const t = clamp(a.time / 1.17, 0, 1);
  a.x = a.origin + a.side * 0.78 * (1 - (1 - t) ** 2);
  a.y = 0.268 + 0.036 * Math.abs(Math.cos(t * 10)) * (1 - t);
  a.spin -= a.side * dt * 5 * (1 - t);
  a.roll = 0.08 * Math.sin(17 * t);
  for (const b of g.items)
    if (
      b.phase === 'live' &&
      (b.kind === 'tent' || b.kind === 'tree' || b.kind === 'cone') &&
      distance(a, b) < 0.33
    ) {
      toss(g, b, 0.13 * a.side, 0.092);
      emit('couple', b);
    }
  if (t === 1) {
    change(a, 'loose');
    a.roll = 0;
    a.y = 0.268;
  }
}

function stepItem(g, a, dt, emit) {
  const p = g.pit;
  a.time += dt;
  if (g.time < a.flight) return;
  if (a.route && !isStrip(a) && (a.phase === 'live' || a.phase === 'fall')) a.spin += (dt * a.speed) / 0.031;
  if (a.phase === 'fall') return swallow(g, a, dt, emit);
  if (a.phase === 'ignite') {
    const k = a.time;
    a.y = 0.04 + 0.25 * Math.sin((Math.PI * k) / 0.86) + 0.016 * Math.sin(39 * k);
    a.roll = 0.048 * Math.sin(35 * k);
    if (k > 0.825) {
      change(a, 'loose');
      if (distance(a, p) <= p.r + 0.07 && p.aiming) capture(g, a, emit);
      else toss(g, a, 0, 0, 0.065);
    }
    return;
  }
  if (a.phase === 'rolling') roll(g, a, dt, emit);
  if (a.phase === 'air') {
    const k = clamp(a.time / a.duration, 0, 1);
    a.x = a.ox + (a.tx - a.ox) * k;
    a.z = a.oz + (a.tz - a.oz) * k;
    a.y = a.oy * (1 - k) + a.lift * 4 * k * (1 - k);
    a.pitch = a.op * (1 - k) + Math.sin(k * Math.PI) * 0.71;
    a.roll = a.or * (1 - k) + (a.id % 2 ? -1 : 1) * Math.sin(k * 5) * 0.45 * (1 - k);
    if (a.kind === 'mast' || a.kind === 'gantry' || a.kind === 'leg' || a.kind === 'tree') {
      const side = a.side || a.site?.side || 1;
      a.roll = a.or * (1 - k) - side * 1.57 * ease(k);
      a.y += a.fit * 0.54 * k;
    }
    if (k < 1) return;
    change(a, 'loose');
    a.speed = 0;
  }
  const dist = distance(a, p);
  const reach = p.r + Math.min(0.058, a.fit * 0.47) + (a.kind === 'engine' ? 0.054 : 0);
  const active = g.started && p.aiming && g.time > a.delay;
  a.near = active ? clamp((reach + 0.16 - dist) / 0.16, 0, 1) : 0;
  if (a.near > 0.88 && !canEat(a, p) && g.time > (g.creak ?? 0)) {
    g.creak = g.time + 1.35;
    emit('strain', a);
  }
  if (!active || dist > reach || !canEat(a, p)) {
    if (a.peel > 0) {
      a.pitch = 0;
      a.peel = 0;
    }
    return;
  }

  if (a.phase === 'live') {
    if (a.site?.kind === 'house' && a.kind !== 'slab') return;
    if (a.site?.kind === 'stack' && a.variant) return;
    if (a.site?.kind === 'crane' && a.kind !== 'foot' && a.kind !== 'frame') return;
    if (a.kind === 'wheel' || a.kind === 'stand') return;
    if (a.route === g.rail && !isStrip(a) && g.chain) return;
    if (a.kind === 'frame' && a.site.phase === 'break' && !a.site.hit) return;
    if (isStrip(a)) {
      // Peel after the passing wheels, not through them.
      if (a.route === g.rail && g.chain && distance(a, g.chain) < 0.36) {
        // Pull the exposed rail out from under the tipping engine. Keep
        // supporting the cars behind it until their wheels reach the lip.
        if (distance(a, g.chain) < 0.135) capture(g, a, emit);
        return;
      }
      for (const b of a.route.traffic) if (b.phase === 'live' && distance(a, b) < 0.196) return;
      if (!a.peel) {
        a.peel = 0.035 + 0.034 * (a.i % 4);
        return;
      }
      if ((a.peel -= dt) > 0) {
        a.pitch = 0.19;
        return;
      }
    }
  }
  capture(g, a, emit);
}

export function advance(g, dt, emit = noop) {
  const p = g.pit;
  g.time += dt;
  p.pulse *= Math.exp(-6 * dt);
  if (g.phase === 'burp') {
    g.ending += dt;
    if (g.ending > 0.38) p.r += (p.min - p.r) * (1 - Math.exp(-5 * dt));
    return;
  }
  if (p.aiming && Math.hypot(p.x - g.initialX, p.z - g.initialZ) > 0.012) g.started = true;
  p.r += (p.target - p.r) * (1 - Math.exp(-9 * dt));
  trains(g, dt, emit);
  traffic(g, dt, emit);
  if (Math.floor(g.time * 1.42) !== Math.floor((g.time - dt) * 1.42)) {
    for (const s of g.sites)
      if (s.phase === 'live') {
        if (s.kind === 'fair') emit('tick', s.parts[3]);
        if (s.kind === 'crane' && Math.abs(Math.sin(s.time * 1.73)) < 0.39) emit('winch', s.parts[3]);
      }
  }
  for (const s of g.sites) animateSite(g, s, dt, emit);
  let major = 0,
    left = 0,
    falling = 0;
  for (const a of g.items) {
    if (a.phase === 'gone') continue;
    stepItem(g, a, dt, emit);
    if (a.phase === 'gone') continue;
    if (a.major) major++;
    if (a.phase === 'fall') falling++;
    left++;
  }
  g.falling = falling;
  g.remaining = left;
  g.major = major;
  if (!major && left < 18 && Math.abs(p.x) <= g.frame.W / 2 && Math.abs(p.z) <= g.frame.D / 2) {
    // A finite tail of crumbs comes to the lip, even after tracking loss.
    for (const a of g.items)
      if (a.phase === 'loose' || a.phase === 'live') {
        // Pull only inside the same reserved floor rectangle.
        const k = Math.min(1, dt * 2.7);
        a.x += (p.x - a.x) * k;
        a.z += (p.z - a.z) * k;
        if (distance(a, p) < p.r) capture(g, a, emit);
      }
  }
  if (!left) {
    g.phase = 'burp';
    p.pulse = 1.7;
    emit('burp', p);
  }
}
