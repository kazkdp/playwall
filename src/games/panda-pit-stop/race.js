// Pure race and tool arbitration. Distances in the model use +X along the pit straight.
export const ROUND = 45,
  SWAP = 0.46,
  UNDO = 0.23,
  TORQUE = 0.26;
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));
export const smooth = (n) => {
  const k = clamp(n);
  return k * k * (3 - 2 * k);
};
export const AXLE = 0.132,
  HUB = 0.144,
  LIFT = 0.019,
  R = 0.054;
export const PAD = 0.222;
// Allow the ejected tyre to clear the elevator before it rises.
export const feed = (progress) => 1 - smooth((progress - 0.27) / 0.73);
export const rear = (i) => (i ? AXLE : -AXLE);
export const paints = [0xe82432, 0x177be9, 0x19b86b, 0x914ada];
export const team = 0xe82432,
  bonus = 0xffb30c;
const sequence = [0, 1, 2, 0, 3, 1, 2, 3, 0, 2, 1, 3];
const wheel = () => ({ stage: 'worn', owner: -1, progress: 0, pop: 2, flash: 0 });
export function layout(width, height, eye) {
  const scale = Math.min(1.12, (width - 0.012) / 1.18, height / 0.61);
  const y = clamp(eye.y - 0.41, -height * 0.5 + 0.098 * scale, height * 0.5 - 0.335 * scale);
  const pit = clamp((eye.z - 0.4) / scale - HUB, 0.275, 0.68 / scale);
  return { scale, y, pit };
}
export function newRace() {
  const race = {
    phase: 'in',
    age: 0,
    time: ROUND,
    timed: false,
    count: 0,
    points: 0,
    streak: 0,
    best: 0,
    rank: 1,
    round: 0,
    laps: [0, 0, 0],
    rivals: [0, 0, 0],
    wheels: [wheel(), wheel()],
    history: [],
    buttonDown: false,
    pressed: 0,
    prize: 0,
    awards: 0,
    rush: false,
  };
  arrive(race);
  return race;
}
function enter(r, phase) {
  r.phase = phase;
  r.age = 0;
}
function arrive(r) {
  enter(r, 'in');
  const n = r.timed ? r.count + 1 : 0;
  r.kind = sequence[n % sequence.length];
  r.gold = n % 5 === 3 || (r.rush && n % 3 === 1);
  r.paint = r.gold ? bonus : paints[r.kind];
  r.duration = !n ? 2.15 : r.rush ? 0.56 : Math.max(0.62, 0.99 - 0.044 * n);
  r.service = 0;
  r.clean = true;
  r.braked = false;
  r.perfect = false;
  const single = n && r.kind !== 3 && !r.gold && (n % 3 === 1 || r.rush);
  for (let i = 0; i < 2; i++) {
    const w = r.wheels[i];
    w.stage = single && i !== n % 2 ? 'done' : 'worn';
    w.pop = 2;
    w.flash = w.progress = 0;
    w.owner = -1;
  }
}
function release(r, emit) {
  if (r.timed) {
    r.count++;
    r.perfect = r.clean && r.service <= 3.85;
    r.streak = r.perfect ? r.streak + 1 : 0;
    r.best = Math.max(r.best, r.streak);
    r.points += 10 + (r.gold ? 10 : 0) + (r.kind === 3 ? 5 : 0) + Math.min(6, 2 * r.streak);
  } else {
    r.timed = true;
    emit('start');
  }
  r.history.push({ kind: r.kind, paint: r.paint });
  r.pressed = 0.19;
  enter(r, 'out');
  emit('launch');
}
// Championship distance is continuous, with an extra burst after each release.
// 8 ordinary services or 5–6 quick, accurate services beat the pace car.
function standings(r, dt) {
  const elapsed = ROUND - r.time;
  const d = r.rivals;
  d[0] = 0.093 * elapsed + r.points * 0.017;
  d[1] = 0.122 * elapsed + 0.045 * Math.sin(elapsed * 0.7);
  d[2] = 0.115 * elapsed + 0.057 * Math.sin(elapsed * 0.61);
  for (let i = 0; i < 3; i++) r.laps[i] += Math.min(dt * 0.64, d[i] - r.laps[i]);
  r.rank = 1 + (d[1] > d[0]) + (d[2] > d[0]);
}
export function paradeDuration(r) {
  return 4.35 + 0.315 * (r.history.length - 1);
}
function service(r, w, i, tools, dt, emit) {
  if (w.stage === 'done') return;
  if (w.stage === 'swap') {
    w.progress += dt / SWAP;
    if (w.progress >= 1) {
      w.stage = 'loose';
      w.progress = 0;
      emit('seat', i);
    }
    return;
  }
  // Exactly one motor drives a nut. A new operator must seat their socket afresh.
  const prev = w.owner;
  if (prev !== -1) {
    const tool = tools[prev];
    if (!tool?.down || tool.target !== i) {
      w.progress = 0;
      w.owner = -1;
      r.clean = false;
      emit('slip', i, prev);
    }
  }
  if (w.owner === -1) {
    for (let j = 0; j < tools.length; j++) {
      if (tools[j]?.target === i && tools[j].down) {
        w.owner = j;
        emit('motor', i, j);
        break;
      }
    }
  }
  if (w.owner === -1) return;
  w.progress += dt / (w.stage === 'worn' ? UNDO : TORQUE);
  if (w.progress < 1) return;
  const j = w.owner;
  w.progress = 0;
  w.owner = -1;
  if (w.stage === 'worn') {
    w.stage = 'swap';
    w.pop = 0;
    emit('pop', i, j);
  } else {
    w.stage = 'done';
    w.flash = 0.36;
    emit('lock', i, j);
  }
}
const noop = () => {};
export function tick(r, dt, tools, contact, emit = noop) {
  const tap = contact && !r.buttonDown;
  r.buttonDown = contact;
  r.age += dt;
  r.pressed = Math.max(0, r.pressed - dt);
  for (const w of r.wheels) {
    w.pop += dt;
    w.flash = Math.max(0, w.flash - dt);
  }
  if (r.phase === 'prize') {
    if (tap && r.age > 0.45) {
      const round = r.round + 1,
        awards = r.awards;
      Object.assign(r, newRace(), { round, awards, buttonDown: true, pressed: 0.18 });
      emit('restart');
    }
    return;
  }
  if (r.phase === 'parade') {
    if (r.age >= paradeDuration(r)) {
      enter(r, 'prize');
      emit('prize');
    }
    return;
  }
  if (r.timed) {
    r.time = Math.max(0, r.time - dt);
    standings(r, dt);
    if (!r.rush && r.time <= 9) {
      r.rush = true;
      emit('rush');
    }
    if (r.time <= 1e-8) {
      r.time = 0;
      for (const w of r.wheels) {
        w.owner = -1;
        w.progress = 0;
      }
      r.prize = r.awards % 4;
      r.awards++;
      enter(r, 'parade');
      emit('finish');
      return;
    }
  }
  if (r.phase === 'in') {
    if (!r.braked && r.age >= r.duration * 0.74) {
      r.braked = true;
      emit('brake');
    }
    if (r.age >= r.duration) {
      enter(r, 'work');
      emit('lift');
    }
  } else if (r.phase === 'work') {
    r.service += dt;
    for (let i = 0; i < 2; i++) service(r, r.wheels[i], i, tools, dt, emit);
    if (r.wheels[0].stage === 'done' && r.wheels[1].stage === 'done') {
      enter(r, 'ready');
      emit('ready');
    }
  } else if (r.phase === 'ready') {
    r.service += dt;
    if (tap) release(r, emit);
  } else if (r.phase === 'out' && r.age >= (r.rush ? 0.59 : 0.78)) {
    arrive(r);
  }
}
export function lift(r) {
  if (r.phase === 'work') return LIFT * smooth(r.age / 0.14);
  if (r.phase === 'ready') return LIFT * (1 - smooth(r.age / 0.11));
  return 0;
}
