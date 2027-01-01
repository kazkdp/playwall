// Beat Flow: the pure maths (no three.js, no browser), so it can be unit
// tested: tempo, the reach envelope round a calibrated upright player, rail
// curves, where things meet the player, the flow (streak) levels, the
// upright-eye calibration, the clap and the beams, and the best score.
// Coordinates are the wall's (metres): x right, y up, z out of the wall
// towards the player.

// The tempo changes per track (setBpm); importers see the live values.
export let BPM = 112, BEAT = 60 / 112, BAR = 4 * BEAT;
export function setBpm(bpm) { BPM = bpm; BEAT = 60 / bpm; BAR = 4 * BEAT; }

// ---- the child-friendly reach envelope (all relative to the calibrated player) ----
export const HALF_W = 0.52;       // targets stay within ±0.52 m of the player's centre
export const RAIL_TOP = 0.08;     // melody rails: from eye - 0.08 ...
export const RAIL_LOW = 0.36;     // ... down to eye - 0.36 (chest and shoulders)
export const DRUM_DROP = 0.22;    // chest-high default drum target (no low hip plunge!)
export const CLAP_DROP = 0.16;    // gold clap drop at eye - 0.16 (upper chest)
export const PERSONAL = 0.58;     // targets meet the player on this shell round the eye
export const MIN_REACH = 0.32;    // ... but always at least this far in front
export const CAPTURE = 0.18;      // a hand within 18 cm of a rail rides it
export const LEAD_BEATS = 6;      // things launch deep in the tunnel 6 beats before they reach you
export const SPAWN_Z = -7;        // the launch ring, 7 m behind the glass
export const V_NEAR = 0.6;        // m/s for rails as they reach the player
export const ORB_V = 1.75;        // m/s steady near-field glide for strike toys (zero optical droop!)
export const HIT_LINE = 1.3;      // the Hit Line on the floor, 1.3 m out from the wall
export const LANE = 0.28;         // floor lanes: centres 28 cm left and right of the player's centre
const CLAP_WINDOW = 0.25;  // both hands into the clap drop within 250 ms
export const DRUM_R = 0.092, CLAP_R = 0.15, CHIME_R = 0.098, SWIPE_R = 0.13, STRETCH_R = 0.115;
export const HIGH_KEY = 'playwall_beatflow_highscore';

const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
// normalised authoring units -> metres. nx -1..1 across the lane, ny 0 (low) .. 1 (high)
export const laneX = (cx, nx) => cx + nx * HALF_W;
export const railY = (base, ny) => base - RAIL_LOW + (RAIL_LOW - RAIL_TOP) * clamp01(ny);
// Varied height tiers for 3D chimes, chest drums, swipes & stretches (chest up to sky-arc)
export const targetY = (base, ny = 0.22, scale = 1) => base + (-0.30 + 0.38 * clamp01(ny)) * scale;

// ---- flow: a streak of hits climbs five flow levels ----
const FLOW_STEPS = [0, 6, 16, 32, 56];
export function flowLevel(streak) {
  let l = 0;
  for (let i = 1; i < FLOW_STEPS.length; i++) if (streak >= FLOW_STEPS[i]) l = i;
  return l;
}
export const multFor = streak => 1 + flowLevel(streak);
// A miss never ends anything: the streak only halves (no buzzer, the music plays on).
export const missStreak = s => Math.floor(s / 2);
export const POINTS = { ride: 5, drum: 10, chime: 15, swipe: 20, stretch: 45, perfect: 5, clap: 50, duck: 25, curtain: 15, tile: 10, stomp: 15, jump: 25, pad: 40 };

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
// The glide: things launch from the far end of the tunnel and decelerate
// as they come: distance still to go = V_NEAR*s + k*s^2 for s seconds ahead.
// k is chosen so a target due LEAD_BEATS ahead is at the launch ring.
// hz0: where the player meets things (calibrated eye.z - 0.5).
export function glideFor(hz0) {
  const s = LEAD_BEATS * BEAT;
  return Math.max(0, (hz0 - SPAWN_Z - V_NEAR * s) / (s * s));
}
// Depth of a target due `ahead` beats from now that meets the player at hz
// (past its beat it carries on at V_NEAR).
export function depthAt(hz, ahead, k) {
  const s = ahead * BEAT;
  return s >= 0 ? Math.max(SPAWN_Z, hz - V_NEAR * s - k * s * s) : hz - V_NEAR * s;
}
// The inverse: how many beats ahead a target at depth z is (meeting at hz).
export function aheadFor(hz, z, k) {
  const d = hz - z;
  if (d <= 0) return d / (V_NEAR * BEAT);
  const s = k > 1e-6 ? (-V_NEAR + Math.sqrt(V_NEAR * V_NEAR + 4 * k * d)) / (2 * k) : d / V_NEAR;
  return s / BEAT;
}
// Steady-velocity near-field approach for strike toys (drums, chimes, swipes, stretch):
// glides at a crisp constant ORB_V through the final 2.6 beats so targets never stall or
// optically drop in front of the player, while still launching from SPAWN_Z at LEAD_BEATS.
export function orbDepthAt(hz, ahead) {
  const s = ahead * BEAT;
  if (s <= 0) return hz - ORB_V * 0.55 * s;
  const sLin = 2.6 * BEAT;
  if (s <= sLin) return Math.max(SPAWN_Z, hz - ORB_V * s);
  const sMax = LEAD_BEATS * BEAT;
  const zLin = hz - ORB_V * sLin;
  const remT = Math.max(0.01, sMax - sLin);
  const remD = Math.max(0, zLin - SPAWN_Z);
  const u = Math.min(1, (s - sLin) / remT);
  const vNorm = Math.min(remD, ORB_V * remT);
  const extra = Math.max(0, remD - vNorm);
  return Math.max(SPAWN_Z, zLin - vNorm * u - extra * u * u);
}
// 0 at the launch ring, 1 once it has come well out of it
export const emerge = z => clamp01((z - SPAWN_Z) / 1.2);

// ---- Directional Wide Swipes & Disco Sky-Punches ----
const INV_SQRT2 = Math.SQRT1_2;
export function swipeDirVec(dir = 'out', hand = 'R', out = { x: 1, y: 0 }) {
  const s = hand === 'L' ? -1 : 1;
  if (dir === 'up') { out.x = 0; out.y = 1; }
  else if (dir === 'diagUp') { out.x = s * INV_SQRT2; out.y = INV_SQRT2; }
  else if (dir === 'cross') { out.x = -s * 0.866; out.y = 0.5; }
  else if (dir === 'down') { out.x = 0; out.y = -1; }
  else { out.x = s; out.y = 0; } // 'out' wide wing sweep!
  return out;
}
// Forgiving ~67° directional alignment check (kids & adults both feel crisp swing control)
export function swipeAligned(vx, vy, vz, dirX, dirY, minSpeed = 0.24) {
  const spd2 = vx * vx + vy * vy + vz * vz;
  if (spd2 < minSpeed * minSpeed) return false;
  const planar = Math.hypot(vx, vy);
  if (planar < minSpeed * 0.65) return false;
  return (vx * dirX + vy * dirY) / planar >= 0.38;
}

// ---- Arm-Spread Stretch Beams (normalized 0..1 wingspan progress) ----
export function stretchProgress(L, R, eyeY, style = 'wide', scale = 1) {
  if (!L || !R) return 0;
  const s = Math.max(0.68, scale);
  const dx = Math.abs(R.x - L.x);
  const dy = R.y - L.y;
  const sep = Math.hypot(dx, dy);
  if (style === 'sunburst') {
    const wide = clamp01((dx - 0.22 * s) / (0.60 * s));
    const lift = clamp01((((L.y + R.y) * 0.5) - (eyeY - 0.22 * s)) / (0.28 * s));
    return clamp01(wide * 0.65 + lift * 0.35);
  }
  if (style === 'diagL' || style === 'diagR') {
    const dirSign = style === 'diagR' ? 1 : -1;
    const tiltBonus = clamp01((dy * dirSign) / (0.34 * s));
    const baseSep = clamp01((sep - 0.26 * s) / (0.62 * s));
    return clamp01(baseSep * 0.78 + tiltBonus * 0.22);
  }
  // 'wide': classic open-wings horizontal spread
  return clamp01((dx - 0.24 * s) / (0.62 * s));
}
// Floor tiles: is the player in the tile's lane (lane -1 left, +1 right; 0 = the
// launch pad / jump hurdle, anywhere on the runway)? headX live, centreX calibrated.
export const inLane = (headX, centreX, lane) => lane === 0 ? Math.abs(headX - centreX) < 0.7 : (headX - centreX) * lane > 0.04;
// Player-anchored Floor Hit Line depth (tracks where you actually stand, clamped safely)
export const floorHitZ = eyeZ => Math.max(0.85, Math.min(1.85, Number.isFinite(eyeZ) ? eyeZ : HIT_LINE));
// A stomp or hop: the head moved up or down fast (m/s) around the tile's beat.
export const STOMP_V = 0.45;
// Knee-high Jump Hurdle thresholds (accessible headset-pop detection with zero foot trackers)
const JUMP_V = 0.34;
const JUMP_LIFT = 0.055;
export const jumpCleared = (headLift, jumpVelPeak, scale = 1) =>
  headLift >= JUMP_LIFT * Math.max(0.7, scale) || jumpVelPeak >= JUMP_V;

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

// ---- best score & per-song records (best + 1-3 golden stars) ----
const RECORDS_KEY = 'playwall_beatflow_records';
export function readHigh(storage) {
  try { const v = parseInt(storage?.getItem(HIGH_KEY) ?? '0', 10); return Number.isFinite(v) && v > 0 ? v : 0; } catch { return 0; }
}
export function saveHigh(storage, score) {
  if (score <= readHigh(storage)) return false;
  try { storage?.setItem(HIGH_KEY, String(score)); } catch { /* private mode */ }
  return true;
}
export function readTrackRecords(storage, count = 4) {
  const out = Array.from({ length: count }, () => ({ best: 0, stars: 0 }));
  try {
    const raw = storage?.getItem(RECORDS_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    for (let i = 0; i < count; i++) {
      const r = parsed?.[i];
      if (!r) continue;
      out[i].best = Number.isFinite(r.best) && r.best > 0 ? Math.floor(r.best) : 0;
      out[i].stars = Number.isFinite(r.stars) ? Math.max(0, Math.min(3, Math.floor(r.stars))) : 0;
    }
  } catch { /* ignore corrupt storage */ }
  return out;
}
export function saveTrackRecord(storage, trackIdx, score, stars = 0, count = 4) {
  const records = readTrackRecords(storage, count);
  const idx = ((trackIdx % count) + count) % count;
  const cur = records[idx];
  const s = Math.max(0, Math.floor(score || 0));
  const st = Math.max(0, Math.min(3, Math.floor(stars || 0)));
  const newBest = s > cur.best;
  const newStars = st > cur.stars;
  if (newBest) cur.best = s;
  if (newStars) cur.stars = st;
  if (newBest || newStars) {
    try { storage?.setItem(RECORDS_KEY, JSON.stringify(records)); } catch { /* private mode */ }
  }
  saveHigh(storage, s);
  return { records, best: cur.best, stars: cur.stars, newBest, newStars };
}

// HSL (h 0..1) -> rgb into out [r,g,b] without allocating (rainbow ribbons)
export function hue(h, s, l, out, o = 0) {
  h = ((h % 1) + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  out[o] = f(h + 1 / 3); out[o + 1] = f(h); out[o + 2] = f(h - 1 / 3);
  return out;
}
