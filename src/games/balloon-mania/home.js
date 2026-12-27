// Cross the opening before settling into one of two offset rows. The string
// trails the animal, with its last point leaving the room last.
const smooth = (u) => u * u * (3 - 2 * u);
export function send(a, events) {
  a.mode = 'return';
  a.owner = null;
  a.grips.length = 0;
  a.travel = 0;
  a.from = { x: a.x, y: a.y, z: a.z, scale: a.scale };
  a.tail = a.line.map((p) => ({ ...p }));
  a.slotX = ((a.id % 5) - 2) * 0.155;
  a.slotY = a.id < 5 ? 0.01 : -0.23;
  events.suction?.(a);
}
export function returnHome(a, dt, s, events) {
  const u = (a.travel = Math.min(1, a.travel + dt / 0.81));
  const inward = Math.min(1, u / 0.63);
  const along = smooth(inward);
  const settle = Math.max(0, (u - 0.63) / 0.37);
  const x = a.slotX * s.width,
    y = a.slotY * s.height;
  const z = a.id < 5 ? -0.218 : -0.123;
  const bow = Math.sin(Math.PI * along);
  a.x = a.from.x * (1 - along) + x * along + (a.id % 2 ? 1 : -1) * 0.07 * bow;
  a.y = a.from.y * (1 - along) + y * along + 0.125 * bow + 0.034 * Math.sin(settle * Math.PI);
  const previous = a.z;
  a.z = a.from.z * (1 - inward * inward) + z * (1 - (1 - settle) ** 3);
  if (previous > 0 && a.z <= 0) a.ripple = 1;
  const scale = Math.min(0.41, s.width * 0.325, s.height * 0.52);
  a.scale = a.from.scale * (1 - along) + scale * along;
  a.stretch = 0.28 * Math.exp(-90 * (u - 0.56) ** 2) - 0.12 * Math.sin(Math.PI * settle);
  a.squeeze *= 0.8;
  a.attention *= 0.8;
  for (let j = 0; j < a.line.length; j++) {
    const v = j / (a.line.length - 1),
      start = a.tail[j],
      p = a.line[j];
    const follow = Math.min(1, u / (0.63 + 0.22 * v));
    // Keep the loose end visible until it follows the knot into the window.
    const lag = 1 - smooth(follow);
    p.x = a.x + (start.x - a.from.x) * lag;
    p.y = a.y + (start.y - a.from.y) * lag - 0.07 * a.scale * (1 - lag);
    p.z = Math.max(0, Math.max(0, a.z) + (start.z - a.from.z) * lag + 0.18 * v * Math.sin(Math.PI * follow));
  }
  if (u < 1) return false;
  a.mode = 'home';
  a.stretch = 0;
  a.tail = null;
  events.home?.(a);
  return true;
}
