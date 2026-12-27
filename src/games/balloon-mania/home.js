// Board fractions shared by the painted rings and the grip test.
export const rings = Array.from({ length: 10 }, (_, i) => ({
  x: ((i % 5) - 2) * 0.17,
  y: i < 5 ? -0.105 : -0.373,
}));

export function createSockets(s) {
  const w = s.width * 0.9,
    h = s.height * 0.88;
  return rings.map(({ x, y }) => ({
    x: x * w,
    y: y * h,
    z: 0.012,
    lift: h * 0.136,
    scale: Math.min(w * 0.32, h * 0.37, 0.52),
    used: false,
  }));
}

// A nearby loop snaps straight in. From farther back the same gesture
// can reach the ring along the line of sight after a deliberate push.
export function aim(a, grip, p, sockets, head) {
  if (p.z < -0.06) return;
  const near = p.z <= 0.42;
  const depth = head.z - p.z;
  if (!near && depth < 0.19) return;
  const ratio = near ? 1 : head.z / depth;
  const x = head.x + (p.x - head.x) * ratio;
  const y = head.y + (p.y - head.y) * ratio;
  let socket,
    best = Infinity,
    direct,
    closest = 0.133 ** 2;
  for (const ring of sockets) {
    if (ring.used) continue;
    const hand = (p.x - ring.x) ** 2 + (p.y - ring.y) ** 2;
    if (hand < closest) {
      direct = ring;
      closest = hand;
    }
    const d = (x - ring.x) ** 2 + (y - ring.y) ** 2;
    if (d < best) {
      best = d;
      socket = ring;
    }
  }
  const radius = near ? 0.133 : Math.min(0.34, 0.086 * ratio);
  // A low, straight push also works at chest height.
  if (best > radius * radius) socket = direct;
  if (!socket) return;
  a.aim = socket;
  if (near || grip.startZ - p.z >= 0.09) return socket;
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
