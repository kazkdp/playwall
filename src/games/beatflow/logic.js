// Beat Flow: the pure maths (no three.js, no browser), so it can be unit
// tested: tempo, the reach envelope round a calibrated upright player, rail
// curves, where things meet the player, the flow (streak) levels, the
// upright-eye calibration, the clap and the beams, and the best score.
// Coordinates are the wall's (metres): x right, y up, z out of the wall
// towards the player.

export const BPM = 112, BEAT = 60 / BPM, BAR = 4 * BEAT;

// ---- the child-friendly reach envelope (all relative to the calibrated player) ----
export const HALF_W = 0.52;       // targets stay within ±0.52 m of the player's centre
export const RAIL_TOP = 0.08;     // melody rails: from eye - 0.08 ...
export const RAIL_LOW = 0.36;     // ... down to eye - 0.36 (chest and shoulders)
export const DRUM_DROP = 0.40;    // taiko orbs at eye - 0.40 (waist-high slap)
export const CLAP_DROP = 0.20;    // gold clap drop at eye - 0.20
export const DUCK_DROP = 0.14;    // a duck beam's bottom edge at eye - 0.14
export const PERSONAL = 0.58;     // targets meet the player on this shell round the eye
export const MIN_REACH = 0.32;    // ... but always at least this far in front
export const CAPTURE = 0.18;      // a hand within 18 cm of a rail rides it
export const LEAD_BEATS = 4;      // things leave the wall 4 beats before they reach you
export const SPAWN_Z = 0.02;      // just in front of the wall's backdrop
export const MAX_SPEED = 0.7;     // m/s; a player far from the wall sees things start closer
export const CLAP_WINDOW = 0.25;  // both hands into the clap drop within 250 ms
export const DRUM_R = 0.085, CLAP_R = 0.15;
export const HIGH_KEY = 'playwall_beatflow_highscore';

export const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
// normalised authoring units -> metres. nx -1..1 across the lane, ny 0 (low) .. 1 (high)
export const laneX = (cx, nx) => cx + nx * HALF_W;
export const railY = (base, ny) => base - RAIL_LOW + (RAIL_LOW - RAIL_TOP) * clamp01(ny);

// ---- flow: a streak of hits climbs five flow levels ----
export const FLOW_STEPS = [0, 6, 16, 32, 56];
export function flowLevel(streak) {
  let l = 0;
  for (let i = 1; i < FLOW_STEPS.length; i++) if (streak >= FLOW_STEPS[i]) l = i;
  return l;
}
export const multFor = streak => 1 + flowLevel(streak);
// A miss never ends anything: the streak only halves (no buzzer, the music plays on).
export const missStreak = s => Math.floor(s / 2);
export const POINTS = { ride: 5, drum: 10, perfect: 5, clap: 50, duck: 25, curtain: 15 };

// ---- rails: Catmull-Rom through authored keypoints [[beat, nx, ny], ...] ----
// b: beats since the rail's start. Writes {x: nx, y: ny} into out (clamped at the ends).
export function railAt(pts, b, out) {
  const n = pts.length;
  if (b <= pts[0][0]) { out.x = pts[0][1]; out.y = pts[0][2]; return out; }
  if (b >= pts[n - 1][0]) { out.x = pts[n - 1][1]; out.y = pts[n - 1][2]; return out; }
  let i = 0;
  while (i < n - 2 && b > pts[i + 1][0]) i++;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
  const u = (b - p1[0]) / (p2[0] - p1[0] || 1), u2 = u * u, u3 = u2 * u;
  for (const k of [1, 2]) {
    const v = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
    if (k === 1) out.x = v; else out.y = v;
  }
  return out;
}

// ---- where things meet the player ----
// The depth at which a target at (x, y) reaches the player: on the personal
// shell round the (calibrated) eye, never nearer than MIN_REACH in front.
export function hitZ(eye, x, y) {
  const dx = x - eye.x, dy = y - eye.y, r2 = PERSONAL * PERSONAL - dx * dx - dy * dy;
  return eye.z - Math.max(MIN_REACH, Math.sqrt(Math.max(0, r2)));
}
// How fast things glide out of the wall (m/s): LEAD_BEATS from the wall to the player.
export function glideSpeed(eye) {
  return Math.min(MAX_SPEED, Math.max(0.15, (eye.z - 0.45 - SPAWN_Z) / (LEAD_BEATS * BEAT)));
}
// Depth of a target due `ahead` beats from now that meets the player at hz.
export const depthAt = (hz, ahead, speed) => Math.max(SPAWN_Z, hz - ahead * BEAT * speed);
// 0 at the wall, 1 once it has fully come out (it grows out of the portal)
export const emerge = z => clamp01((z - SPAWN_Z) / 0.14);
// Beats along a rail for a hand at depth handZ (the rail's point at the hand's
// depth), so a hand can ride a rail anywhere along its depth near the front.
export function railTau(hz, handZ, speed) {
  const tau = (hz - handZ) / (BEAT * speed);
  return Math.max(-0.6, Math.min(0.9, tau));
}

// ---- calibrated upright eye ----
// Never follows the live head down (a duck would drag the beams down with it).
// Rises quickly to a taller player, and only settles down slowly to the
// highest the head has been over the last 6 s (so a new, shorter player is
// picked up in ~10 s, but ducks, slaps and bobbing are ignored).
const RING = 24, SAMPLE = 0.25;
export function createCalib() {
  return { base: NaN, x: NaN, z: NaN, ring: new Float32Array(RING).fill(-1e9), ri: 0, acc: 0, t: 0 };
}
// head {x,y,z} live; opts.freezeX (a curtain or beam is coming: don't follow
// sideways), opts.hold (a duck beam is near: don't learn from the head now),
// opts.min / opts.max (eye height limits from the floor).
export function stepCalib(c, dt, head, opts = {}) {
  const { freezeX = false, hold = false, min = -1e9, max = 1e9 } = opts;
  if (!Number.isFinite(c.base)) {
    c.base = Math.min(max, Math.max(min, head.y)); c.x = head.x; c.z = head.z; c.t = 0;
    c.ring.fill(c.base);
    return c;
  }
  c.t += dt;
  // the first 1.5 s: take the tallest reading (settling in after putting the headset on)
  if (c.t < 1.5 && head.y > c.base) c.base = Math.min(max, head.y);
  c.acc += dt;
  if (c.acc >= SAMPLE) { c.acc = 0; if (!hold) { c.ring[c.ri] = head.y; c.ri = (c.ri + 1) % RING; } }
  let upright = -1e9;
  for (let i = 0; i < RING; i++) if (c.ring[i] > upright) upright = c.ring[i];
  if (upright > c.base + 0.02 && !hold) c.base = Math.min(upright, c.base + 0.15 * dt);       // taller: adapt gently but soon
  else if (upright < c.base - 0.01 && !hold) c.base = Math.max(upright, c.base - 0.03 * dt); // shorter: settle slowly
  c.base = Math.min(max, Math.max(min, c.base));
  if (!freezeX) c.x += (head.x - c.x) * Math.min(1, dt / 3);
  c.z += (head.z - c.z) * Math.min(1, dt / 2);
  return c;
}

// ---- gold clap drop: both hands into it within 250 ms, or a clap on it ----
// touchL/touchR: the last time each hand was inside it (or -1e9). L, R: hands {x,y,z} or null.
export function clapHit(now, touchL, touchR, L, R, c) {
  if (Math.abs(touchL - touchR) <= CLAP_WINDOW && now - Math.max(touchL, touchR) < 0.05) return true;
  if (!L || !R) return false;
  const dx = L.x - R.x, dy = L.y - R.y, dz = L.z - R.z;
  if (dx * dx + dy * dy + dz * dz > 0.17 * 0.17) return false;
  const mx = (L.x + R.x) / 2 - c.x, my = (L.y + R.y) / 2 - c.y, mz = (L.z + R.z) / 2 - c.z;
  return mx * mx + my * my + mz * mz < (CLAP_R + 0.14) ** 2;
}
// ---- beams (zero fail: not clearing one only makes it wobble) ----
export const duckCleared = (lowestHeadY, bottomY) => lowestHeadY < bottomY;
// side +1: the curtain covers the right half; clear by leaning or stepping left
export const curtainCleared = (headX, centreX, side) => (headX - centreX) * side < -0.03;

// ---- best score ----
export function readHigh(storage) {
  try { const v = parseInt(storage?.getItem(HIGH_KEY) ?? '0', 10); return Number.isFinite(v) && v > 0 ? v : 0; } catch { return 0; }
}
export function saveHigh(storage, score) {
  if (score <= readHigh(storage)) return false;
  try { storage?.setItem(HIGH_KEY, String(score)); } catch { /* private mode */ }
  return true;
}

// HSL (h 0..1) -> rgb into out [r,g,b] without allocating (rainbow ribbons)
export function hue(h, s, l, out, o = 0) {
  h = ((h % 1) + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  out[o] = f(h + 1 / 3); out[o + 1] = f(h); out[o + 2] = f(h - 1 / 3);
  return out;
}
