// A short history of the liquid leaving one lip. All times are in seconds,
// distances in metres, and volume in puzzle units. Both the mesh and the
// receiving bottle sample the same history, including after the wrist turns.
export const GRAVITY = 9.81;
const HISTORY = 128;
const clamp01 = x => Math.max(0, Math.min(1, x));

export function distanceFallen(speed, age) {
  return age * (speed + 0.5 * GRAVITY * age);
}

function fallTime(speed, distance) {
  return (Math.sqrt(speed * speed + 2 * GRAVITY * distance) - speed) / GRAVITY;
}

function sample() {
  return { t: 0, x: 0, y: 0, z: 0, flow: 0, phase: 0, volume: 0 };
}

export function createFlight() {
  return {
    history: Array.from({ length: HISTORY }, sample),
    scratch: sample(), live: false, feeding: false,
  };
}

function record(f, lip, flow) {
  f.index = (f.index + 1) % HISTORY;
  f.count = Math.min(HISTORY, f.count + 1);
  const s = f.history[f.index];
  s.x = lip.x; s.y = lip.y; s.z = lip.z;
  s.flow = flow;
  s.phase = f.phase;
  s.t = f.time;
  s.volume = f.volume;
}

export function startFlight(f, lip, rate, outside, inside) {
  f.live = f.feeding = true;
  f.index = -1;
  f.cursor = f.count = f.time = f.phase = f.volume = f.landed = 0;
  f.age = f.tail = f.head = f.separation = 0;
  f.glug = f.impact = f.lastDrop = false;
  f.firstContact = f.surge = f.bead = false;
  f.arrivalPhase = f.arrivalFlow = 0;
  f.satellite = -1;
  f.pulse = 0;
  f.speed = 0.28 + 0.15 * rate;
  f.outside = outside;
  f.duration = fallTime(f.speed, outside + inside);
  f.mouthTime = fallTime(f.speed, outside);
  record(f, lip, rate);
}

// A brief constriction as air enters the bottle, followed by a fuller surge.
// Vary the period gently so successive gulps aren't metronomic. At low flow
// the filament nearly pinches shut between individual beads.
export function emitLiquid(f, dt, lip, rate, remaining) {
  const strength = clamp01((rate - 0.55) / 2.7);
  const last = f.phase;
  const hz = (8.6 - 4.9 * strength) * (1 + 0.13 * Math.sin(f.time * 11 + strength));
  f.time += dt;
  f.phase += hz * dt;
  const beat = Math.sin(2 * Math.PI * f.phase);
  f.pulse = beat * (0.66 - 0.30 * strength) + (1 - 2 * beat * beat) * 0.16;
  f.glug = strength > 0.32 && Math.floor(last) < Math.floor(f.phase);
  if (f.glug && f.mouthTime > 0.095 && f.time - f.satellite > f.mouthTime) {
    f.satellite = f.time;
    f.side = Math.floor(f.phase) % 2 ? -1 : 1;
  }
  const flow = rate * (1 + f.pulse);
  const amount = Math.min(remaining, flow * dt);
  f.volume += amount;
  record(f, lip, flow);
  return amount;
}

// Resolve an emission by its age. The cursor walks backwards as the renderer
// visits successive sections from the newest to the oldest.
export function sampleFlight(f, age) {
  const t = f.time - age;
  let i = f.cursor;
  if (i >= f.count || f.history[(f.index - i + HISTORY) % HISTORY].t < t) i = 0;
  while (i + 1 < f.count && f.history[(f.index - i - 1 + HISTORY) % HISTORY].t > t) i++;
  f.cursor = i;
  const b = f.history[(f.index - i + HISTORY) % HISTORY];
  const a = i + 1 < f.count ? f.history[(f.index - i - 1 + HISTORY) % HISTORY] : b;
  const k = a === b ? 1 : clamp01((t - a.t) / (b.t - a.t));
  const s = f.scratch;
  s.x = a.x + (b.x - a.x) * k;
  s.y = a.y + (b.y - a.y) * k;
  s.z = a.z + (b.z - a.z) * k;
  s.flow = a.flow + (b.flow - a.flow) * k;
  s.phase = a.phase + (b.phase - a.phase) * k;
  s.volume = a.volume + (b.volume - a.volume) * k;
  return s;
}

export function advanceFlight(f, dt, inside) {
  f.cursor = 0;
  f.lastDrop = f.impact = false;
  f.firstContact = f.surge = f.bead = false;
  f.arrivalFlow = 0;
  if (!f.live) return;
  if (!f.feeding) {
    f.age += dt;
    f.time += dt;
  }

  // Recalculate the delay as the receiving pool rises. Bound the change so
  // moving a bottle cannot reverse the flow or make an airborne drop hover.
  const target = fallTime(f.speed, f.outside + inside);
  const delta = Math.min(dt * 0.5, Math.max(-dt * 0.5, target - f.duration));
  f.duration += delta;
  f.mouthTime = Math.min(f.duration - 0.001, fallTime(f.speed, f.outside));
  f.head = Math.min(f.time, f.duration);

  // Surface tension pulls the thread ahead of the last two beads. They are
  // made from the already emitted tail, never spawned at a departing wrist.
  const pinch = clamp01(f.age / 0.065);
  f.separation = Math.min(0.083, (f.time - f.age) * 0.55, f.duration * 0.51)
    * pinch * pinch * (3 - 2 * pinch);
  f.tail = f.age + f.separation;

  const previous = f.landed;
  if (f.age >= f.duration) {
    f.landed = f.volume;
    f.live = false;
    f.lastDrop = true;
  } else if (f.time >= f.duration) {
    // Once the thread has pinched off only the two small beads remain.
    // Hold that volume during the air gaps instead of filling an empty pool.
    const beads = Math.min(0.008, f.volume * 0.18);
    const timeLeft = f.duration - f.age;
    let delivered;
    if (f.tail >= f.duration) {
      f.bead = timeLeft <= 0.48 * f.separation;
      delivered = f.volume - beads * (f.bead ? 0.25 : 1);
    } else {
      const pull = f.separation * clamp01(2 - timeLeft / Math.max(0.0001, f.separation));
      delivered = sampleFlight(f, f.duration - pull).volume;
      if (!f.feeding) delivered = Math.min(f.volume - beads, delivered);
    }
    f.landed = Math.max(previous, delivered);
  }
  f.impact = f.landed > previous;
  f.bead = f.impact && (f.bead || f.lastDrop);
  f.firstContact = f.impact && previous === 0;
  if (f.impact && f.tail < f.duration) {
    // Sample the glug that arrived, even after the source has stopped.
    const s = sampleFlight(f, f.duration);
    f.arrivalFlow = s.flow;
    f.surge = Math.floor(s.phase) > Math.floor(f.arrivalPhase);
    f.arrivalPhase = s.phase;
  }
}
