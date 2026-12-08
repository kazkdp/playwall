// Fruit Slice: the pure maths (no three.js, no browser), so it is unit tested.
// Coordinates are wall-local metres: x across, y up, z out of the wall towards
// the player, floor at floorY (see src/games/index.js).

export const G_FRUIT = 2.4;          // low gravity for whole fruits (m/s²)
export const HANG_K = 0.45;          // gravity drops to 45% near the top of the arc...
export const HANG_V = 0.9;           // ...when moving slower than this (m/s): a slow-motion hang
export const PERSONAL = 0.58;        // personal-space bubble round the head (m)
export const APEX_LOW = 0.28, APEX_HIGH = 0.15; // apex between eye - 0.28 and eye - 0.15
export const SLICE_SPEED = 0.55;     // a hand must move at least this fast to slice (m/s)
export const BONK_SPEED = 0.3;       // a hand this fast touching an animal bonks it
export const SLICE_PAD = 0.035;      // forgiving extra reach round each fruit (m)
export const CALM_T = 10;            // the first 10 s of a round: no animals, 1-2 fruits
export const LIVES = 3;
export const HIGH_KEY = 'playwall_slice_highscore';

// Gravity felt at vertical speed vy: full while rising or falling fast, lighter
// near the top so a fruit hangs there for a moment.
export function gravityAt(vy, g = G_FRUIT) {
  const k = Math.min(1, Math.abs(vy) / HANG_V);
  return g * (HANG_K + (1 - HANG_K) * k);
}

// Height gained and time taken to rise from vertical speed v0 to the top
// (dh = v dv / g(v), dt = dv / g(v)), integrated in speed.
export function riseOf(v0, g = G_FRUIT, steps = 64) {
  let h = 0, t = 0;
  const dv = v0 / steps;
  for (let i = 0; i < steps; i++) {
    const v = (i + 0.5) * dv, gv = gravityAt(v, g);
    h += v * dv / gv; t += dv / gv;
  }
  return { h, t };
}

// The launch speed that tops out exactly `height` metres up, and how long the
// rise takes.
export function launchFor(height, g = G_FRUIT) {
  let lo = 0, hi = 12;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (riseOf(mid, g).h < height) lo = mid; else hi = mid; }
  const v = (lo + hi) / 2;
  return { vy: v, t: riseOf(v, g).t };
}

// One step of a flight (mutates pos and vel, both {x,y,z}).
export function stepFlight(pos, vel, dt, g = G_FRUIT) {
  vel.y -= gravityAt(vel.y, g) * dt;
  pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt;
}

// Closest point on segment a-b to point p; returns the parameter t in [0, 1].
export function closestT(ax, ay, az, bx, by, bz, px, py, pz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len2 = dx * dx + dy * dy + dz * dz;
  if (len2 < 1e-12) return 0;
  const t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / len2;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
// Distance from point p to segment a-b (a hand's sweep this frame).
export function segDist(ax, ay, az, bx, by, bz, px, py, pz) {
  const t = closestT(ax, ay, az, bx, by, bz, px, py, pz);
  const qx = ax + (bx - ax) * t - px, qy = ay + (by - ay) * t - py, qz = az + (bz - az) * t - pz;
  return Math.sqrt(qx * qx + qy * qy + qz * qz);
}

// Where a fruit should top out: in front of the player, between them and the
// wall, at chest to lower-eye height, never inside the personal bubble.
// head {x,y,z}; lane in [-1, 1] spreads fruits sideways; u in [0, 1] picks the
// height inside the band; wall {PW, floorY}. Returns {x, y, z}.
export function apexFor(head, lane, u, wall) {
  const y = Math.max(wall.floorY + 0.55, head.y - APEX_LOW + (APEX_LOW - APEX_HIGH) * u);
  const dy = head.y - y;
  // horizontal distance that keeps the apex outside the bubble (plus a little)
  const reach = Math.sqrt(Math.max(0, (PERSONAL + 0.05) ** 2 - dy * dy));
  const side = lane * 0.34;
  const fwd = Math.sqrt(Math.max(0.0001, reach * reach - side * side * 0.25));
  let x = head.x + side, z = head.z - Math.max(fwd, 0.3);
  // stay in front of the wall glass, and not far past its sides
  z = Math.max(0.22, z);
  const hw = wall.PW / 2 + 0.45;
  x = Math.max(-hw, Math.min(hw, x));
  // if the wall forced it close to the head, slide it sideways out of the bubble
  for (let i = 0; i < 12; i++) {
    const d = Math.hypot(x - head.x, y - head.y, z - head.z);
    if (d >= PERSONAL) break;
    x += (x >= head.x ? 1 : -1) * 0.05;
  }
  return { x, y, z };
}

// The launch for a fruit that tops out at apex: starts on the floor, a little
// to one side (drift), so it rises in a gentle arc and falls on the other side.
export function launchTo(apex, floorY, drift, g = G_FRUIT) {
  const { vy, t } = launchFor(Math.max(0.2, apex.y - floorY), g);
  const x0 = apex.x - drift, z0 = apex.z + drift * 0.15;
  return { x: x0, y: floorY + 0.02, z: Math.max(0.2, z0), vx: drift / t, vy, vz: (apex.z - Math.max(0.2, z0)) / t, rise: t };
}

// The next wave: how many fruits, whether an animal or a special joins.
// t: seconds into the round; score: points so far; r(): random in [0, 1).
export function planWave(t, score, r = Math.random) {
  if (t < CALM_T) return { fruits: r() < 0.45 ? 2 : 1, animal: false, frost: false, rainbow: false, gap: 2.4 };
  const level = Math.min(1, score / 60);                   // 0 at the start, 1 by 60 points
  const max = 2 + Math.round(level * 2);                   // 2 -> 4 fruits
  const fruits = Math.max(1, Math.min(4, Math.round(1 + r() * (max - 0.5))));
  const animal = r() < 0.12 + 0.2 * level;                 // occasional, a bit more as you get good
  const frost = !animal && r() < 0.07;
  return { fruits, animal, frost, rainbow: false, gap: 2.3 - 0.6 * level };
}

// Points: 1 a fruit; a sweep that slices n >= 2 fruits adds n - 1 more as it
// grows (so 2x = +1, 3x = +2 more, ...). The Rainbow Melon gives 1, 2, 3 for
// its first hits and 6 when it bursts; the Frost Berry 3.
// The streak: fruits cut in a row (a missed fruit or a zap ends it).
// x2 from 5, x3 from 12, x4 from 20.
export const STREAK_STEPS = [5, 12, 20];
export const streakMult = n => 1 + STREAK_STEPS.filter(k => n >= k).length;
// Now and then a cut is critical: big flash, +5 x the streak multiplier.
export const CRIT_CHANCE = 0.08, CRIT_POINTS = 5;
// Fruit weight: heavy fruit flies a slower, floatier arc and its halves barely
// move when cut; light fruit flies off with the swing.
export const gravityFor = mass => G_FRUIT * (0.88 + 0.12 * mass);  // heavy fruit drop a touch faster
export const kickFor = mass => 1 / Math.sqrt(mass);
export const comboBonus = n => (n >= 2 ? n - 1 : 0);
export const RAINBOW_POINTS = [1, 2, 3, 6];
export const FROST_POINTS = 3;

export function readHigh(storage) {
  try { const v = parseInt(storage?.getItem(HIGH_KEY) ?? '0', 10); return Number.isFinite(v) && v > 0 ? v : 0; } catch { return 0; }
}
export function saveHigh(storage, score) {
  const old = readHigh(storage);
  if (score <= old) return false;
  try { storage?.setItem(HIGH_KEY, String(score)); } catch { /* private mode */ }
  return true;
}

// Unit normal of the cut: perpendicular to the swipe and to the line of
// sight, so the seam lies along the swipe as the player sees it. Falls back
// to "up" for a swipe straight at the eye. Writes into out {x,y,z}.
export function cutNormal(sx, sy, sz, vx, vy, vz, out) {
  let nx = sy * vz - sz * vy, ny = sz * vx - sx * vz, nz = sx * vy - sy * vx;
  let l = Math.hypot(nx, ny, nz);
  if (l < 1e-6) { nx = -sy; ny = sx; nz = 0; l = Math.hypot(nx, ny); if (l < 1e-6) { nx = 0; ny = 1; nz = 0; l = 1; } }
  out.x = nx / l; out.y = ny / l; out.z = nz / l;
  return out;
}
