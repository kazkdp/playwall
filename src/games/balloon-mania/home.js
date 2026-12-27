// Board fractions shared by the painted rings and the grip test.
const colours = [
  '#ff4b92',
  '#9b60ff',
  '#ef762a',
  '#17c7f2',
  '#5bcc36',
  '#3778ff',
  '#ffbf12',
  '#ee4ac7',
  '#00cba1',
  '#ff5040',
];
export const rings = colours.map((colour, i) => ({
  colour,
  x: ((i % 5) - 2) * 0.17,
  y: i < 5 ? -0.105 : -0.373,
}));

export function createSockets(s) {
  const w = s.width * 0.9,
    h = s.height * 0.88;
  // Keep adjacent targets separate even on a small board. The lit ring
  // sits in front of the meadow so a hand never has to touch a real wall.
  const radius = Math.min(0.055, w * 0.07, h * 0.11);
  return rings.map(({ x, y }, id) => ({
    x: x * w,
    y: y * h,
    z: 0.012,
    target: {
      x: x * w,
      y: y * h,
      z: 0.12,
      radius,
      // Split overlapping magnetic areas halfway between adjacent pins.
      left: id % 5 === 0 ? -Infinity : -w * 0.085,
      right: id % 5 === 4 ? Infinity : w * 0.085,
      bottom: id >= 5 ? -Infinity : -h * 0.134,
      top: id < 5 ? Infinity : h * 0.134,
    },
    lift: h * 0.136,
    scale: Math.min(w * 0.32, h * 0.37, 0.52),
    used: false,
  }));
}

// The visible ring stays small. Only the gripping hand can pull it in.
export function approach(p, grip, target, dt) {
  const x = p.x - target.x,
    y = p.y - target.y,
    z = p.z - target.z;
  const distance = Math.hypot(x, y, z);
  // Require real progress after pickup or tracking recovery. Forget old
  // movement so resting beside the wall cannot arm a later jitter.
  const previous = grip.distance ?? distance;
  grip.distance = distance;
  grip.farthest = Math.min(distance + 0.09, Math.max(distance, (grip.farthest ?? distance) - dt * 0.04));
  if (
    p.z < 0 ||
    x <= target.left ||
    x >= target.right ||
    y <= target.bottom ||
    y >= target.top ||
    x * x + y * y > 0.14 ** 2
  )
    return 0;
  const progress = grip.farthest - distance;
  if (Math.abs(z) <= 0.12 && progress >= 0.04 && distance < previous) return 1;
  return Math.min(0.9, progress / 0.04, Math.max(0, (0.34 - z) / 0.22));
}

export function send(a, socket, events) {
  socket.used = true;
  a.socket = socket;
  a.aim = null;
  a.mode = 'return';
  a.owner = null;
  a.grips.length = 0;
  a.travel = 0;
  a.from = { x: a.x, y: a.y, z: a.z, scale: a.scale };
  a.tail = a.line.map((p) => ({ ...p }));
  events.zip?.(a);
}

// Land the loop first, then let the animal settle above its fixed pin.
export function returnHome(a, dt, events) {
  const u = (a.travel = Math.min(1, a.travel + dt / 0.56));
  const ring = a.socket;
  const slide = u * u * (3 - 2 * u);
  const pull = 1 - (1 - Math.min(1, u / 0.46)) ** 2;
  if (!a.latched && u >= 0.46) {
    a.latched = true;
    events.home?.(ring);
  }
  a.x = a.from.x + (ring.x - a.from.x) * slide;
  a.y = a.from.y + (ring.y + ring.lift - a.from.y) * slide + 0.065 * Math.sin(Math.PI * u);
  a.z = a.from.z + (0.027 - a.from.z) * slide;
  a.scale = a.from.scale + (ring.scale - a.from.scale) * slide;
  a.stretch = 0.14 * Math.sin(2 * Math.PI * u);
  a.squeeze *= 0.8;
  a.attention *= 0.8;
  for (let j = 0; j < a.line.length; j++) {
    const v = j / (a.line.length - 1),
      p = a.line[j],
      from = a.tail[j];
    const slack = 1 - pull;
    p.x = a.x * (1 - v) + ring.x * v + (from.x - a.from.x * (1 - v) - ring.x * v) * slack;
    p.y =
      (a.y - 0.07 * a.scale) * (1 - v) +
      ring.y * v +
      (from.y - (a.from.y - 0.07 * a.from.scale) * (1 - v) - ring.y * v) * slack;
    p.z = a.z * (1 - v) + ring.z * v + (from.z - a.from.z * (1 - v) - ring.z * v) * slack;
  }
  if (u < 1) return false;
  a.mode = 'home';
  a.stretch = 0;
  a.tail = null;
  return true;
}
