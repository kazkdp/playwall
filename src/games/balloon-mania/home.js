// One opening in the wall. Its visual size follows the panel, while the
// magnetic field stays wide enough for two hands on a small board.
export function createRing(w, h) {
  const radius = Math.min(w * 0.16, h * 0.224);
  return { x: 0, y: -0.116 * h, z: 0.025, radius, reach: Math.max(0.25, radius * 1.45), w, h };
}

export function approach(p, grip, ring) {
  const radial = Math.hypot(p.x - ring.x, p.y - ring.y);
  const distance = Math.hypot(radial, p.z - ring.z);
  // Measure progress since pickup or reacquisition, independent of speed.
  // A stationary hand inside the field must still bring the string closer.
  grip.farthest = Math.max(grip.farthest ?? distance, distance);
  const progress = grip.farthest - distance;
  if (p.z < 0 || radial > ring.reach + 0.1 || p.z > 0.7) return 0;
  if (progress >= 0.035 && radial <= ring.reach && p.z <= 0.44) return 1;
  return Math.min(0.93, progress / 0.035, (ring.reach + 0.1 - radial) / 0.1, (0.7 - p.z) / 0.26);
}

export function send(a, ring, hand, events) {
  a.ring = ring;
  a.lane = (hand === 'left' ? -1 : 1) * ring.radius * 0.37;
  a.aim = null;
  a.mode = 'return';
  a.owner = null;
  a.grips.length = 0;
  a.travel = 0;
  a.from = { x: a.x, y: a.y, z: a.z, scale: a.scale };
  a.tail = a.line.map((p) => ({ ...p }));
  events.zip?.(a);
}

const smooth = (u) => u * u * (3 - 2 * u);
const mix = (a, b, u) => a + (b - a) * u;

// Shrink into the throat, then fan out into the meadow behind the wall.
// Left and right hands can deliver simultaneously without reserving a slot.
export function returnHome(a, dt, events) {
  const r = a.ring,
    u = (a.travel = Math.min(1, a.travel + dt / 0.82));
  const entry = smooth(Math.min(1, u / 0.55));
  const settle = smooth(Math.max(0, (u - 0.55) / 0.45));
  const row = Math.floor(a.id / 2);
  const side = a.id % 2 ? 1 : -1;
  const inner = row === 1 || row === 3;
  const size = Math.min(0.48, r.h * 0.34, r.w * 0.19);
  const throat = r.radius * 1.38;
  a.x = mix(mix(a.from.x, a.lane, entry), side * (inner ? 0.208 : 0.355) * r.w, settle);
  a.y =
    mix(mix(a.from.y, r.y, entry), (0.06 - row * 0.096) * r.h, settle) + 0.05 * Math.sin(Math.PI * settle);
  a.z = mix(mix(a.from.z, 0, entry), inner ? -0.21 : -0.135, settle);
  a.scale = mix(mix(a.from.scale, throat, entry), size, settle);
  a.stretch = 0.22 * Math.sin(Math.PI * entry);
  a.squeeze *= 0.8;
  a.attention *= 0.8;
  if (u < 0.55) {
    for (let j = 0; j < a.line.length; j++) {
      const v = j / (a.line.length - 1),
        p = a.line[j],
        from = a.tail[j];
      const pull = smooth(Math.min(1, u / (0.55 - 0.23 * v)));
      p.x = mix(from.x, a.lane, pull);
      p.y = mix(from.y, r.y - 0.07 * throat * (1 - v), pull);
      p.z = mix(from.z, 0, pull);
    }
  }
  if (!a.inside && u >= 0.55) {
    a.inside = true;
    a.tail = null;
    events.home?.(a);
  }
  if (u < 1) return false;
  a.mode = 'home';
  return true;
}
