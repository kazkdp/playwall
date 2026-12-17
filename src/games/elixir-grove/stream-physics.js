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
  return { t: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, flow: 0, phase: 0, volume: 0 };
}

export function createFlight() {
  return {
    history: Array.from({ length: HISTORY }, sample),
    scratch: sample(), live: false, feeding: false,
  };
}

function record(f, lip, flow) {
  const last = f.history[f.index];
  f.index = (f.index + 1) % HISTORY;
  f.count = Math.min(HISTORY, f.count + 1);
  const s = f.history[f.index];
  s.x = lip.x; s.y = lip.y; s.z = lip.z;
  // Carry a little of the moving lip's momentum into the unsupported jet.
  // Reject discontinuities when tracking resumes or the low side flips.
  const dt = last ? f.time - last.t : 0;
  s.vx = s.vz = 0;
  if (dt > 0) {
    const vx = (s.x - last.x) / dt, vz = (s.z - last.z) / dt;
    const speed = Math.hypot(vx, vz);
    if (speed < 2) {
      const gain = Math.min(1, 0.38 / Math.max(0.001, speed));
      const k = 1 - Math.exp(-dt / 0.043);
      s.vx = last.vx + k * (vx * gain - last.vx);
      s.vz = last.vz + k * (vz * gain - last.vz);
    }
  }
  s.flow = flow;
  s.phase = f.phase;
  s.t = f.time;
  s.volume = f.volume;
}

export function startFlight(f, lip, rate, outside, inside, viscosity = 0) {
  f.live = f.feeding = true;
  f.emitted = false;
  f.viscosity = clamp01(viscosity);
  f.index = -1;
  f.cursor = f.count = f.time = f.phase = f.volume = f.landed = 0;
  f.age = f.tail = f.head = f.separation = 0;
  f.glug = f.impact = f.lastDrop = false;
  f.firstContact = f.surge = f.bead = false;
  f.arrivalPhase = f.arrivalFlow = 0;
  f.satellite = -1;
  f.pulse = 0;
  f.speed = (0.28 + 0.15 * rate) * (1 - 0.19 * f.viscosity);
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
  f.emitted = true;
  f.phase += hz * (1 - 0.21 * f.viscosity) * dt;
  const beat = Math.sin(2 * Math.PI * f.phase);
  f.pulse = beat * (0.66 - 0.30 * strength) + (1 - 2 * beat * beat) * 0.16;
  // Thick liquids damp pressure fluctuations without changing the target rate.
  f.pulse *= 1 - 0.43 * f.viscosity;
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
  s.vx = a.vx + (b.vx - a.vx) * k;
  s.vz = a.vz + (b.vz - a.vz) * k;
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
  // finishActivePour can close the tap between emission and advance. That
  // frame has already elapsed. Do not skip the first length of the tail.
  if (!f.feeding && !f.emitted) {
    f.age += dt;
    f.time += dt;
  }

  f.emitted = false;

  // Recalculate the delay as the receiving pool rises. Bound the change so
  // moving a bottle cannot reverse the flow or make an airborne drop hover.
  const target = fallTime(f.speed, f.outside + inside);
  const delta = Math.min(dt * 0.5, Math.max(-dt * 0.5, target - f.duration));
  f.duration += delta;
  f.mouthTime = Math.min(f.duration - 0.001, fallTime(f.speed, f.outside));
  f.head = Math.min(f.time, f.duration);

  // Surface tension pulls the thread ahead of the last two beads. They are
  // made from the already emitted tail, never spawned at a departing wrist.
  const pinch = clamp01(f.age / (0.065 + 0.045 * f.viscosity));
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

// Stage-local jet, shared by the strand and its detached beads. The free
// flight is nearly ballistic, then the last bend enters along the receiver
// axis. The guide remains centred even if either hand moves after release.
export function traceStream(f, age, mouth, up, end, out) {
  const s = sampleFlight(f, age);
  const d = distanceFallen(f.speed, age);
  const entry = distanceFallen(f.speed, f.mouthTime);
  if (age < f.mouthTime) {
    const t = age / f.mouthTime, left = 1 - t;
    const turn = t * t * t * left;
    const follow = left - turn;
    const drift = age * left * left;
    const slope = (f.speed + GRAVITY * f.mouthTime) * f.mouthTime / Math.max(0.5, up.y);
    const curve = Math.min(0.14, slope) * turn;
    const sway = turn * Math.min(0.014, entry * 0.12) * (1 - 0.68 * f.viscosity);
    out.x = mouth.x + (s.x - mouth.x) * follow + s.vx * drift + up.x * curve + sway * Math.sin(4.6 * s.phase);
    out.z = mouth.z + (s.z - mouth.z) * follow + s.vz * drift + up.z * curve + sway * Math.sin(7.3 * s.phase);
    out.y = s.y + (mouth.y - s.y) * d / entry;
  } else {
    const inside = distanceFallen(f.speed, f.duration) - entry;
    const t = clamp01((d - entry) / Math.max(0.0001, inside));
    const guide = t * (1 - t) * inside;
    out.x = mouth.x + (end.x - mouth.x) * t*t - up.x * guide;
    out.y = mouth.y + (end.y - mouth.y) * t*t - up.y * guide;
    out.z = mouth.z + (end.z - mouth.z) * t*t - up.z * guide;
  }
  return s.flow;
}
