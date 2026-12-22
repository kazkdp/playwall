// Host-independent rules. The cabinet supplies the pressure, active frame time
// and previous best. Only complete rounds report prizes to the collection.
import { advance, dive, finishBite, follow } from './dive.js';

export const SECONDS = 75;
export const PRIZES = [
  { id: 'puff-reef/coral-star', name: 'Coral Star', tier: 'Bronze', target: 5 },
  { id: 'puff-reef/moon-shell', name: 'Moon Shell', tier: 'Silver', target: 14 },
  { id: 'puff-reef/royal-pip', name: 'Royal Pip', tier: 'Gold', target: 24 },
];

export function pins(score) {
  return PRIZES.filter((p) => p.target <= score).map((p) => p.id);
}

export function round(span, best = 0) {
  return {
    ...dive(span),
    phase: 'ready',
    y: 0,
    remaining: SECONDS,
    armed: true,
    best: Number.isSafeInteger(best) && best >= 0 ? best : 0,
    result: null,
    endedAt: 0,
    pinAt: -Infinity,
  };
}

function finish(s, pressure, emit) {
  const oldBest = s.best;
  s.phase = 'prize';
  s.endedAt = s.time;
  s.armed = pressure <= 0.03;
  s.best = Math.max(s.caught, oldBest);
  const won = pins(s.caught);
  s.result = Object.freeze({
    gameId: 'puff-reef',
    seconds: SECONDS,
    score: s.caught,
    best: s.best,
    record: s.caught > oldBest,
    prizes: Object.freeze(won),
    newPrizes: Object.freeze(won.slice(pins(oldBest).length)),
  });
  s.course.length = 0;
  s.visitor = null;
  s.festival = 0;
  s.gaze = s.focus = s.squeeze = s.appetite = s.ouch = s.v = 0;
  s.joy = 0.9;
  emit?.('finish', s.result);
}

export function playRound(s, dt, pressure, emit) {
  if (!(dt > 0)) return;
  if (s.phase === 'prize') {
    s.turn = follow(s.turn, 1, dt, 0.25);
    s.fill = follow(s.fill, 0.58, dt, 0.2);
    s.joy = follow(s.joy, 0.32, dt, 0.6);
    s.y = follow(s.y, 0, dt, 0.21);
    // A hand turning the prize over can pass through the pump. Require
    // release and a fresh stroke before accepting another round.
    if (s.pin?.holder) s.armed = false;
    else if (pressure <= 0.03) s.armed = true;
    if (!s.armed || pressure <= 0.065) {
      s.time += dt;
      return;
    }
    // Preserve the host's state reference, tracked hand, and animation clock.
    const { time, attempt, best, span } = s;
    Object.assign(s, round(span, best), { time, attempt: attempt + 1 });
  }
  if (s.phase === 'ready') {
    if (pressure <= 0.065) {
      s.time += dt;
      return;
    }
    s.phase = 'swim';
    s.started = true;
    emit?.('start');
  }

  const score = s.caught;
  const seconds = Math.ceil(s.remaining);
  const active = Math.min(s.remaining, dt);
  if (active > 0) {
    advance(s, active, pressure, emit);
    s.remaining -= active;
    if (s.remaining < 1e-8) s.remaining = 0;
  }
  // Keep a pearl already in flight at the bell. No extra swimming,
  // collisions or new food while Pip finishes that one swallow.
  if (s.remaining === 0 && s.bite) {
    s.time += dt - active;
    finishBite(s, dt - active, emit);
  }
  if (score !== s.caught) {
    const tier = PRIZES.findIndex((p) => p.target === s.caught);
    if (tier >= 0) {
      s.pinAt = s.time;
      emit?.('pin', tier);
    }
  }
  if (s.remaining === 0) {
    if (!s.bite) finish(s, pressure, emit);
  } else if (seconds !== Math.ceil(s.remaining) && s.remaining <= 5) emit?.('tick', Math.ceil(s.remaining));
}
