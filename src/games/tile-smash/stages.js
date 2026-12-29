// Metres relative to the glass. The same poses drive collisions and the meshes.
export const WALL = -1.06, CORE = -1.58, BACK = -3.8;
export const GLAZE = 0, CLAY = 1, FAULT = 2, TWIN = 3;
export const COBALT = 0x1854ce, AQUA = 0x0bbeb5, GOLD = 0xffb621;
export const IVORY = 0xfff1cf, RUST = 0xcd532b;
const paints = [COBALT, AQUA, IVORY, GOLD, RUST];

// Continuous sloping deck from the sill down to the mosaic.
export function deck(s, z) {
  const k = Math.max(0, Math.min(1, -z / .95));
  return s.floor + k * (Math.min(s.floor, -3 * s.size) - s.floor);
}

export function makeStage(width, height) {
  const size = Math.min(width * .158, height * .295, .37);
  return {
    size, width, height, floor: -height * .42, number: 0, kind: 0,
    age: 0, celebration: 0, remaining: 0, combo: 0, best: 0,
    idol: { x: 0, y: 0, z: CORE, target: 0, targetY: 0, hits: 0, shake: 0, nerves: 0 },
    tiles: Array.from({ length: 36 }, (_, i) => ({
      x: (i % 9 - 4) * size, y: (Math.floor(i / 9) - 2.28) * size, z: WALL,
      type: 0, hp: 0, color: 0, link: 0, delay: 0, pitch: 0,
    })),
    shields: Array.from({ length: 4 }, () => ({
      x: 0, y: 0, z: 0, angle: 0, w: 0, h: 0, flash: 0,
    })),
    count: 0, gongs: 0,
  };
}

export function advance(s) {
  s.kind = s.number++ % 4;
  s.age = s.celebration = s.remaining = s.gongs = 0;
  const idol = s.idol;
  idol.x = idol.target = idol.hits = idol.shake = idol.nerves = 0;
  idol.y = idol.targetY = -.28 * s.size;
  const lap = Math.floor((s.number - 1) / 4);
  for (let i = 0; i < 36; i++) {
    const t = s.tiles[i], col = i % 9, row = Math.floor(i / 9);
    const c = lap % 2 ? 8 - col : col;
    const boss = s.kind === 3;
    const rim = boss && (row === 0 || row === 3 || c === 0 || c === 8);
    t.link = t.delay = t.pitch = 0;
    t.type = (i + lap * 3 + s.kind) % (7 - s.kind) === 0 ? CLAY : GLAZE;
    if (row === 1 && c < 4) t.link = 1;
    if (row === 2 && c >= 5) t.link = 2;
    if (t.link) t.type = FAULT;
    if (row === 1 && c === 4 || row === 3 && c === 1 + s.kind) t.type = TWIN;
    t.hp = t.type === CLAY ? 2 : 1;
    if (boss && (row === 0 || row === 3) && (c === 0 || c === 8)) t.hp = 0;
    t.color = t.type === CLAY ? RUST : t.type === FAULT ? COBALT : t.type === TWIN ? AQUA
      : boss ? (rim ? GOLD : row === 1 ? COBALT : IVORY) : paints[(c + row * 2 + s.number) % 5];
    t.z = WALL + (t.type === CLAY ? .035 : 0);
    if (t.hp) s.remaining++;
  }
  s.count = s.kind === 0 ? 0 : s.kind === 1 ? 4 : 2;
  for (let i = 0; i < s.count; i++) s.shields[i].flash = 0;
  pose(s, 0);
}

function pose(s, dt) {
  const d = s.size, time = s.age, idol = s.idol;
  idol.x += (idol.target - idol.x) * (1 - Math.exp(-dt * 10));
  idol.y += (idol.targetY - idol.y) * (1 - Math.exp(-dt * 10));
  idol.shake = Math.max(0, idol.shake - dt);
  idol.nerves = Math.max(0, idol.nerves - dt);
  for (let i = 0; i < s.count; i++) {
    const q = s.shields[i], side = i % 2 ? 1 : -1;
    q.flash = Math.max(0, q.flash - dt);
    q.angle = 0;
    q.z = -.62;
    if (s.kind === 1) {
      q.x = side * d * (i < 2 ? 2.45 : 1.2);
      q.y = d * (i < 2 ? -1.2 : .65);
      q.angle = side * (i < 2 ? .56 : -.49);
      q.w = 1.24 * d;
      q.h = .86 * d;
    } else if (s.kind === 2) {
      q.x = side * d * (1.65 + 1.48 * Math.sin(time * 1.35));
      q.y = (-.25 + .62 * side) * d;
      q.w = 2.9 * d;
      q.h = .8 * d;
    } else {
      q.x = idol.x * .52 + side * d * (1.45 + .84 * Math.sin(time * 2));
      q.y = (-.34 + .69 * Math.sin(time * 2.5 + i * 2)) * d;
      q.w = d * 1.23;
      q.h = d * 1.45;
    }
  }
}

export function tickStage(s, dt, fx) {
  if (s.celebration > 0) {
    s.celebration -= dt;
    if (s.celebration <= 0) advance(s);
    return;
  }
  s.age += dt;
  pose(s, dt);
  for (let i = 0; i < 36; i++) {
    const t = s.tiles[i];
    if (t.delay > 0 && (t.delay -= dt) <= 1e-8) shatter(s, t, fx);
  }
}

function shatter(s, t, fx) {
  t.hp = t.delay = 0;
  s.remaining--;
  if (Math.abs(t.x - s.idol.x) < s.size * 1.55) s.idol.nerves = .55;
  fx.burst(t, t.color, 8);
  if (s.celebration) return;
  s.best = Math.max(s.best, ++s.combo);
  fx.sound('break', t.pitch);
  if (t.type === TWIN) fx.split(t);
}

export function strike(s, t, mega, fx) {
  if (!t.hp || t.delay > 0) return;
  if (!mega && t.hp === 2) {
    t.hp = 1;
    fx.burst(t, RUST, 4);
    fx.sound('clay');
    return;
  }
  if (t.link) {
    let step = 0;
    const start = s.tiles.indexOf(t);
    for (let j = 1; j < 36; j++) {
      const next = s.tiles[(start + j) % 36];
      if (next.link === t.link && next.hp) {
        next.pitch = ++step;
        next.delay = step * .045;
      }
    }
  }
  shatter(s, t, fx);
}

export function hitIdol(s, fx) {
  const idol = s.idol;
  if (idol.shake > 0 || s.celebration) return;
  if (++idol.hits === 3) {
    s.celebration = 1.6;
    for (let i = 0; i < 36; i++) {
      if (s.tiles[i].hp) shatter(s, s.tiles[i], fx);
    }
    fx.burst(idol, GOLD, 96);
    fx.sound('breach');
    return;
  }
  idol.shake = .45;
  fx.sound('idol');
  fx.burst(idol, IVORY, 18);
  // Prefer a covered nose in a new column, away from the previous sightline.
  let score = -Infinity;
  idol.target = idol.x <= 0 ? 2 * s.size : -2 * s.size;
  idol.targetY = -.28 * s.size;
  for (let i = 0; i < 36; i++) {
    const t = s.tiles[i];
    if (!t.hp || t.delay) continue;
    const distance = Math.abs(t.x - idol.x) / s.size;
    const weight = (distance >= 1 ? 10 : 0) + Math.min(3, distance)
      - 3 * Math.abs(t.y - idol.y) / s.size - Math.abs(t.x) / s.size * .18;
    if (weight > score) {
      score = weight;
      idol.target = t.x;
      idol.targetY = t.y;
    }
  }
}
