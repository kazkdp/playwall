import { clamp, toLocal, toRoom } from './room.js';
import { loop } from './routes.js';

export function makeTown(frame, room, head, seed = 1) {
  let bits = seed | 0;
  function rand() {
    bits = (Math.imul(bits, 1664525) + 1013904223) >>> 0;
    return bits / 4294967296;
  }
  const { W, D, scale } = frame,
    X = W / 2,
    Z = D / 2;
  const rail = loop(frame, true, seed % 2 ? 1 : -1),
    road = loop(frame, false, seed % 2 ? -1 : 1);
  const items = [],
    sites = [];
  // fit is the radius of the cross section that has to pass through
  // the lip, allowing long narrow toys to go end first.
  function add(kind, x, z, fit, opts = {}) {
    const it = {
      kind,
      x,
      z,
      fit,
      id: items.length,
      yaw: 0,
      y: 0,
      pitch: 0,
      roll: 0,
      spin: 0,
      phase: 'live',
      time: 0,
      near: 0,
      major: false,
      delay: 0,
      ...opts,
    };
    items.push(it);
    return it;
  }
  function site(kind, x, z) {
    const s = { kind, x, z, parts: [], phase: 'live', time: 0 };
    sites.push(s);
    s.part = (type, dx, dz, r, opts) => {
      const it = add(type, x + dx, z + dz, r, { site: s, ...opts });
      s.parts.push(it);
      return it;
    };
    return s;
  }
  // Site the masonry arch beside the nearest furniture face where possible.
  let station = 0,
    best = Infinity;
  for (let i = 0; i < rail.count; i++) {
    const p = rail.at(i * rail.segment),
      q = toRoom(frame, p.x, p.z, {});
    if (Math.abs(Math.sin(2 * p.yaw)) > 0.31) continue;
    for (const b of room.blocks) {
      const d =
        Math.hypot(q.x - clamp(q.x, b.x0, b.x1), q.z - clamp(q.z, b.z0, b.z1)) +
        (b.label === undefined ? 0.45 : 0) +
        0.035 * Math.abs(p.x);
      if (d < best) {
        best = d;
        station = i;
      }
    }
  }
  const bridge = (station + Math.floor(rail.count * 0.47)) % rail.count;
  for (const route of [rail, road]) {
    for (let i = 0; i < route.count; i++) {
      const s = i * route.segment,
        a = route.at(s - route.segment / 2),
        b = route.at(s + route.segment / 2);
      const it = add(
        route === rail ? 'track' : 'street',
        (a.x + b.x) / 2,
        (a.z + b.z) / 2,
        route === rail ? 0.07 : 0.092,
        { route, s, i, yaw: Math.atan2(b.x - a.x, b.z - a.z) },
      );
      route.parts.push(it);
    }
  }
  // Start with rail under every axle, then extend from the train in both directions.
  for (const it of rail.parts) {
    const ahead = (it.i - station + rail.count) % rail.count;
    it.delay = 0.034 * Math.max(0, Math.min(ahead - 2, rail.count - ahead - 8));
  }
  for (const it of road.parts) it.delay = 0.007 * it.i;
  const tunnel = add('tunnel', 0, 0, 0.153, { ...rail.at(station * rail.segment), major: true });
  const span = site('bridge', rail.parts[bridge].x, rail.parts[bridge].z);
  span.deck = rail.parts[bridge];
  span.deck.site = span;
  span.part('bridge', 0, 0, 0.092, { yaw: span.deck.yaw });
  const n = scale < 0.55 ? 5 : 5 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const s = station * rail.segment - 0.225 * i;
    rail.traffic.push(
      add(i ? 'wagon' : 'engine', 0, 0, i ? 0.076 : 0.089, {
        ...rail.at(s),
        s,
        i,
        route: rail,
        major: true,
        speed: 0.37,
        variant: i % 4,
      }),
    );
  }
  const cars = scale < 0.55 ? 5 : 6 + (seed % 4);
  for (let i = 0; i < cars; i++) {
    const s = (road.length * (i + 0.16)) / cars,
      variant = (i + seed) % 6;
    road.traffic.push(
      add(['car', 'bus', 'van', 'car', 'truck', 'ice'][variant], 0, 0, variant === 1 ? 0.071 : 0.058, {
        ...road.at(s),
        s,
        i,
        route: road,
        variant,
        speed: 0.18 + rand() * 0.15,
        cruise: 0.2 + rand() * 0.15,
        brake: 0,
      }),
    );
  }

  const centres = [-0.64 * (X - 0.58), 0, 0.64 * (X - 0.58)];
  const garden = Z - 0.56,
    back = -garden * 0.27,
    front = garden * 0.49;
  function lot(i) {
    return centres[(seed + i) % 3];
  }
  const crane = site('crane', lot(0), back);
  crane.part('foot', 0, 0, 0.115);
  crane.part('mast', 0, 0, 0.096, { major: true, y: 0.053 });
  crane.part('jib', 0, 0, 0.086, { y: 0.535 });
  crane.part('load', 0, 0, 0.058, { y: 0.27 });
  const side = crane.x > 0 ? -1 : 1;
  crane.side = side;
  for (let i = 0; i < 3; i++) crane.part('frame', side * 0.245, 0.015, 0.105, { y: i * 0.084, variant: i });
  for (let i = -1; i <= 1; i++) add('cone', crane.x + i * 0.096, back - 0.204, 0.032);
  const fair = site('fair', lot(1), back);
  fair.part('stand', 0, 0, 0.155);
  for (const side of [-1, 1]) fair.part('leg', side * 0.115, 0, 0.068, { side });
  fair.part('wheel', 0, 0, 0.275, { y: 0.31, major: true });
  for (const side of [-1, 1]) add('tent', fair.x + side * 0.2, back + 0.195, 0.086, { variant: side });
  const pad = site('pad', lot(2), back);
  pad.part('launch', 0, 0, 0.183);
  pad.part('rocket', 0, 0, 0.164, { y: 0.04, major: true });
  for (const side of [-1, 1]) pad.part('gantry', side * 0.163, 0, 0.052, { side });
  const houses = scale < 0.55 ? 3 : Math.min(6, Math.floor((X - 0.66) * 4.25));
  for (let i = 0; i < houses; i++) {
    const x = (i - (houses - 1) / 2) * Math.min(0.5, (2 * (X - 0.84)) / (houses - 1));
    const h = site('house', x, front),
      v = (i + seed) % 4;
    h.variant = v;
    h.part('slab', 0, 0, 0.148, { variant: v });
    h.part('house', 0, 0, 0.134, { variant: v, y: 0.032, major: true });
    h.part('roof', 0, 0, 0.126, { variant: v, y: 0.032 + [0.18, 0.282, 0.16, 0.213][v] });
    h.part('chimney', -0.07, -0.036, 0.043, { variant: v, y: h.parts[2].y + 0.059 });
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = (i - 2) * (Z - 0.56) * 0.35;
      add(i === 2 ? 'sign' : 'tree', sign * (X - 0.4), z, 0.062, { variant: i % 3 });
    }
    const stack = site('stack', sign * (X - 0.8), -0.59 * garden);
    for (let i = 0; i < 3; i++) stack.part('crate', 0, 0, 0.057, { y: i * 0.078, variant: i });
  }
  const start = toLocal(frame, head.x, head.z - 0.55, {});
  const min = Math.min(0.14 / scale, 0.214);
  start.x = clamp(start.x, -X + 0.29, X - 0.29);
  start.z = clamp(start.z, -Z + 0.29, Z - 0.29);
  // Choose a clear lip even when the viewer starts beside a landmark.
  let rank = -Infinity,
    px,
    pz,
    angle;
  for (let i = 0; i < 180; i++) {
    const x = clamp(start.x + Math.cos(i * 2.4) * i * 0.004, -X + 0.29, X - 0.29);
    const z = clamp(start.z + Math.sin(i * 2.4) * i * 0.004, -Z + 0.29, Z - 0.29);
    const a = rand() * Math.PI * 2,
      u = x + Math.sin(a) * (min + 0.018),
      v = z + Math.cos(a) * (min + 0.018);
    let clearance = 0.09;
    for (const it of items) {
      if (it.kind === 'track' || it.kind === 'street') continue;
      clearance = Math.min(
        clearance,
        Math.hypot(it.x - u, it.z - v) - it.fit,
        Math.hypot(it.x - x, it.z - z) - it.fit - min + 0.05,
      );
    }
    const q = toRoom(frame, x, z, {});
    const score =
      clearance -
      0.00073 * i -
      Math.max(0, q.z - head.z + 0.16) -
      Math.max(0, 0.38 - Math.hypot(q.x - head.x, q.z - head.z));
    if (score > rank) {
      rank = score;
      px = x;
      pz = z;
      angle = a;
    }
  }
  for (let i = -2; i <= 2; i++)
    add(
      'marble',
      px + Math.sin(angle + i * 0.42) * (min + 0.021),
      pz + Math.cos(angle + i * 0.42) * (min + 0.021),
      0.032,
      { variant: i + 2 },
    );
  // A few marbles spill out of the painted viaduct. Keep the first two at
  // the lip. No flights through obstacles, or across the viewer's head.
  for (const a of items.slice(-3)) {
    const q = toRoom(frame, a.x, a.z, {});
    if (q.z < 0.23 || Math.hypot(head.x - q.x, head.z - q.z) < 0.32) continue;
    let clear = true;
    for (let k = 0.05; k <= 1; k += 0.05) {
      if (Math.hypot(head.x - q.x * k, head.z - q.z * k) < 0.31) clear = false;
      for (const b of room.blocks)
        if (
          b.label !== undefined &&
          q.x * k > b.x0 - 0.04 &&
          q.x * k < b.x1 + 0.04 &&
          q.z * k > b.z0 - 0.04 &&
          q.z * k < b.z1 + 0.04
        )
          clear = false;
    }
    if (clear) a.flight = 0.34 + 0.077 * a.variant;
  }
  const pit = { x: px, z: pz, r: min, min, max: 0.435, target: min, pulse: 0, aiming: false };
  return {
    items,
    sites,
    rail,
    road,
    tunnel,
    frame,
    pit,
    seed,
    phase: 'play',
    time: 0,
    count: 0,
    mass: 0,
    combo: 0,
    last: -1,
    initialX: px,
    initialZ: pz,
    started: false,
    ending: 0,
    chain: null,
    whistle: 6,
    ambient: 0,
  };
}
