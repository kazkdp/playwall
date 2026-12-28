import { cord, grab, carry, createLine } from './tether.js';
import { createRing, returnHome } from './home.js';
import { recover } from './reach.js';
import { contain } from './flight.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// Alternate free sailing with staggered passes through reach. Steering
// stops after a rebound so the reflected velocity actually carries through.
function drift(a, dt, t, age, s, head, eye, remaining, index) {
  const phase = a.id * 2.4;
  const short = remaining <= 3;
  const cycle = (t * 0.1 + a.id * 0.382) % 1;
  const visiting = short || cycle < 0.24;
  const launching = age < 1.75;
  a.release = Math.max(0, a.release - dt);
  a.coast = Math.max(0, a.coast - dt);
  a.stretch *= Math.exp(-dt * 9);
  const high = a.id % 2 === 0 && !short;
  const rise = high ? 0.47 + 0.29 * Math.sin(t * 0.83 + phase) : -0.19 + 0.17 * Math.sin(t * 1.16 + phase);
  const height = clamp(eye + rise, s.floorY + 0.4, s.ceilY - 0.21);
  const drag = 1 - Math.exp(-dt * (a.release ? 1.4 : 4.6 - 0.36 * (a.id % 3)));
  if (!a.coast) {
    if (launching) {
      // Keep the initial fan and any scan deflections until the first roam.
      a.vx *= Math.exp(-0.35 * dt);
      a.vz *= Math.exp(-0.35 * dt);
    } else if (visiting) {
      const angle = short
        ? (index - (remaining - 1) / 2) * 0.65 + 0.42 * Math.sin(t * 0.95 + phase)
        : 1.12 * Math.sin(t * 0.84 + phase);
      const radius = short ? 0.5 : 0.56 + 0.08 * Math.cos(t * 1.7 + phase);
      const dx = head.x + radius * Math.sin(angle) - a.x;
      const dz = head.z - radius * Math.cos(angle) - a.z;
      const gain = Math.min(2.2, (short ? 1.16 : 1.48) / Math.max(0.01, Math.hypot(dx, dz)));
      a.vx += (dx * gain - a.vx) * drag;
      a.vz += (dz * gain - a.vz) * drag;
    } else {
      // Preserve heading, including real-wall deflections, through the roam.
      if (!a.roaming) {
        const angle = phase + a.trip++ * 1.7;
        a.vx = 0.74 * Math.cos(angle);
        a.vz = 0.74 * Math.sin(angle);
      }
      const turn = 0.36 * dt * Math.sin(t * 1.3 + phase);
      const vx = a.vx - turn * a.vz,
        vz = a.vz + turn * a.vx;
      const speed = (0.74 + 0.075 * (a.id % 4)) / Math.max(0.025, Math.hypot(vx, vz));
      a.vx = vx * (1 + (speed - 1) * drag);
      a.vz = vz * (1 + (speed - 1) * drag);
    }
    a.vy += (clamp((height - a.y) * 1.9, -0.78, 0.92) - a.vy) * drag;
  }
  a.roaming = launching || !visiting;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  a.z += a.vz * dt;
}

export function createRescue() {
  const cooldown = new Map();
  let ring,
    t = 0,
    eye,
    nextBounce = 0,
    saved = 0;
  const animals = Array.from({ length: 10 }, (_, id) => ({
    id,
    mode: 'waiting',
    x: 0,
    y: 0,
    z: 0.03,
    r: 0.17,
    vx: 0,
    vy: 0,
    vz: 0,
    cool: 0,
    coast: 0,
    trip: 0,
    roaming: false,
    scale: 0,
    bump: 0,
    impact: 0,
    attention: 0,
    margin: 0.14,
    grips: [],
    stretch: 0,
    squeeze: 0,
    reachScale: 1,
    line: createLine(),
    pull: 0,
    release: 0,
  }));
  function step(dt, s, head, boxes, hands, events = {}) {
    t += dt;
    eye = eye === undefined ? head.y : eye + (head.y - eye) * (1 - Math.exp(-4 * dt));
    const free = animals.filter((a) => a.mode !== 'home' && a.mode !== 'return');
    ring ??= createRing(s.width * 0.9, s.height * 0.88);
    for (const [id, left] of cooldown) {
      if (left <= dt) cooldown.delete(id);
      else cooldown.set(id, left - dt);
    }
    grab(free, hands, events, cooldown);
    for (const [i, a] of free.entries()) {
      const age = t - a.id * 0.135;
      if (age < 0) continue;
      let near = 0;
      for (const h of hands) {
        const p = h.shape?.palm ?? h;
        near = Math.max(near, clamp((0.49 - dist(p, a)) / 0.29, 0, 1));
      }
      a.attention += (near - a.attention) * Math.min(1, dt * 7);
      a.squeeze += ((a.mode === 'held' && a.lift <= 0.16 ? 1 : 0) - a.squeeze) * Math.min(1, dt * 13);
      a.bump *= Math.exp(-dt * 9);
      a.ox = a.x;
      a.oz = a.z;
      if (a.mode === 'waiting') {
        a.mode = 'free';
        a.cool = 0.5;
        // Two staggered rows, ten distinct headings and alternating depths.
        const lane = (a.id % 5) * 2 + Math.floor(a.id / 5) - 4.5;
        const angle = lane * 0.26;
        const speed = a.id % 2 ? 1.45 : 2.25;
        a.x = lane * s.width * 0.078;
        a.y = (a.id < 5 ? 1 : -1) * s.height * 0.19;
        a.vx = speed * Math.sin(angle);
        a.vz = speed * Math.cos(angle);
        a.vy = a.id % 2 ? -0.3 : 0.6;
        a.z = Math.max(0.2, s.z0 + a.r);
      }
      a.scale = Math.min(1, age * 2.4);
      a.cool = Math.max(0, a.cool - dt);
      if (a.mode === 'held') {
        carry(a, dt, hands, ring, events, cooldown);
        if (a.mode === 'return') continue;
      } else {
        drift(a, dt, t, age, s, head, eye, free.length, i);
      }
      // Resolve each pair once. A held animal nudges a free one without
      // transmitting that impulse to either tracked grip.
      for (let j = 0; j < i; j++) {
        const b = free[j];
        if (b.mode === 'waiting' || b.mode === 'return') continue;
        const dx = a.x - b.x,
          dy = a.y - b.y,
          dz = a.z - b.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= 0.37 * 0.37 || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        const closing = -((a.vx - b.vx) * dx + (a.vy - b.vy) * dy + (a.vz - b.vz) * dz) / d;
        const f = (Math.min(0.32, Math.max(0, closing) * 0.45) + (0.37 - d) * dt * 24) / d;
        if (a.mode === 'free') {
          a.vx += dx * f;
          a.vy += dy * f;
          a.vz += dz * f;
        }
        if (b.mode === 'free') {
          b.vx -= dx * f;
          b.vy -= dy * f;
          b.vz -= dz * f;
        }
        if (closing > 0.24 && t > 1.6) {
          a.bump = b.bump = Math.min(0.14, 0.055 * closing + 0.045);
          a.impact = closing;
        }
      }
      a.margin = a.mode === 'free' ? 0.14 : 0;
      contain(a, s, head, boxes);
      if (a.impact > 0.32 && t > nextBounce && t > 1.6) {
        events.sound?.(a, 'bounce');
        nextBounce = t + 0.42;
      }
      a.impact = 0;
      if (a.mode === 'free') {
        if (recover(a, dt, s, head, boxes, free.length <= 3)) a.cool = 0.32;
        a.scale *= a.reachScale;
      } else a.stuck = 0;
      cord(a, t, eye, s.floorY, boxes);
    }
    for (const a of animals) {
      if (a.mode === 'return' && returnHome(a, dt, events)) saved++;
    }
  }
  return {
    step,
    animals,
    get saved() {
      return saved;
    },
    clear() {
      animals.length = 0;
    },
  };
}
