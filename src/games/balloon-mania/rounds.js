import { createFlight, FINALE } from './flight.js';
import { createRescue } from './rescue.js';

export const titles = ["Pop 'em!", 'Balloon Rescue', 'Balloon Mania!'];
const counts = [12, 10, FINALE];
const legacyKey = 'playwall.balloon-mania.best.v1';
const recordKey = 'playwall.balloon-mania.best.v2';
function readBest(storage) {
  try {
    const local = storage();
    // The original 70-balloon time is not comparable. Keep its key intact.
    const current = local?.getItem(recordKey);
    const saved = current == null ? JSON.parse(local?.getItem(legacyKey))?.slice(0, 2) : JSON.parse(current);
    return counts.map((_, i) => (Number.isFinite(saved?.[i]) && saved[i] > 0 ? saved[i] : null));
  } catch {
    return [null, null, null];
  }
}

export function createRounds(storage = () => globalThis.localStorage) {
  const state = {
    level: 0,
    phase: 'intro',
    age: 0,
    elapsed: 0,
    times: [],
    best: readBest(storage),
    record: false,
    remaining: 12,
  };
  let flight, rescue;
  function start(level) {
    Object.assign(state, {
      level,
      phase: 'intro',
      age: 0,
      elapsed: 0,
      remaining: counts[level],
      record: false,
    });
    if (!level) state.times = [];
    state.held = false;
    flight = level === 1 ? null : createFlight();
    rescue = level === 1 ? createRescue() : null;
  }
  start(0);
  function finish() {
    const i = state.level,
      seconds = Math.max(0.01, state.elapsed);
    state.times[i] = seconds;
    state.record = state.best[i] !== null && seconds < state.best[i];
    if (!state.best[i] || state.record) {
      state.best[i] = seconds;
      try {
        storage()?.setItem(recordKey, JSON.stringify(state.best));
      } catch {
        /* Private browsing: keep session records. */
      }
    }
    state.phase = 'result';
    state.age = 0;
  }
  function update(dt, s, head, boxes, hands, events = {}, visible = true) {
    if (!visible) return;
    state.age += dt;
    const i = state.level;
    if (state.phase === 'result') {
      if (state.age >= (i === 2 ? 6 : 3)) start((i + 1) % 3);
      return;
    }
    if (state.phase === 'intro') {
      if (i === 2) {
        flight.prepare(s, head, boxes, counts[i], state.age);
        if (state.age - dt < 0.68 && state.age >= 0.68) events.sound?.(flight.balls[1], 'stretch');
        if (state.age - dt < 1.43 && state.age >= 1.43) events.sound?.(flight.balls[9], 'rub');
      }
      if (state.age < (i === 2 ? 2 : 1.15)) return;
      state.phase = 'play';
      state.age = 0;
      if (i === 2) events.flood?.();
    }
    // Start with the first tracked hand. Freeze the clock if tracking drops out.
    if (hands.length) state.elapsed += dt;
    if (rescue) {
      rescue.step(dt, s, head, boxes, hands, events);
      state.remaining = 10 - rescue.saved;
      state.held = rescue.animals.some((a) => a.mode === 'held');
    } else {
      flight.step(dt, s, head, boxes, hands, events.burst, counts[i], events.touch, events.sound);
      state.remaining = flight.balls.length;
    }
    if (!state.remaining) finish();
  }
  return {
    state,
    update,
    get balls() {
      return flight?.balls ?? [];
    },
    get animals() {
      return rescue?.animals ?? [];
    },
    dispose() {
      flight?.clear();
      rescue?.clear();
    },
  };
}
