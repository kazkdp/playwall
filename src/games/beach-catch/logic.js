// Beach Catch: pure maths (no three.js, unit-tested in tests/beach-catch.test.js).
// Coordinates are wall-local metres: x right, y up, 0 = wall centre, +z out into the room,
// z < 0 is the cove behind the wall. Points are plain {x, y, z} objects.

export const G = 5.6;              // a beach ball is light and floaty: gentler gravity than 9.8
export const BALL_R = 0.145;       // ~0.29 m diameter
export const SLOW_K = 0.55;        // time scale of the ball close to the player (air-drag assist)
export const HEAD_BUBBLE = 0.58;   // a return never aims inside this distance from the eyes
export const THROW_SPEED = 0.78;   // two-hand push faster than this releases the ball (m/s)
export const FUNNEL_K = 0.45;      // aim-assist: how far a throw's wall crossing is pulled to the window centre
export const CATCH_GAP = [0.18, 0.52]; // palms this far apart can cradle the ball
export const CATCH_SPEED = 0.85;   // ... and must be moving slower than this
export const PALM_R = 0.16;        // forgiving palm radius for a one-hand bat
export const BAT_SPEED = 1.05;     // a palm faster than this bats the ball

// companion play zone in the cove
export const ZONE = { zNear: -1.7, zFar: -3.7, reach: 0.38, run: 3.1, react: 0.16 };
// catch heights above the sand (m)
export const BANDS = { scoop: [0.06, 0.42], chest: [0.42, 0.95], jump: [0.95, 1.6] };
// how long a return lob takes, by kind (s): longer = higher and slower
export const LOB_T = { chest: 1.35, scoop: 1.7, jump: 1.25, slap: 1.0, opening: 1.55, fresh: 1.45 };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Velocity to fly from `from` to `to` in T seconds under gravity g.
export function solveLob(from, to, T, g = G, out = { x: 0, y: 0, z: 0 }) {
  out.x = (to.x - from.x) / T;
  out.y = (to.y - from.y + 0.5 * g * T * T) / T;
  out.z = (to.z - from.z) / T;
  return out;
}

// Where a ball at p with velocity v crosses the wall plane z = 0 (no drag), or null.
export function wallCrossing(p, v, g = G, out = { t: 0, x: 0, y: 0 }) {
  if (Math.abs(v.z) < 1e-4) return null;
  const t = -p.z / v.z;
  if (t < 0) return null;
  out.t = t;
  out.x = p.x + v.x * t;
  out.y = p.y + v.y * t - 0.5 * g * t * t;
  return out;
}

// The open window: the whole wall (Kas 2026-12-09: no fake frame), inset 1 cm.
export function openingFor(PW, PH) {
  return { x0: -PW / 2 + 0.01, x1: PW / 2 - 0.01, y0: -PH / 2 + 0.01, y1: PH / 2 - 0.01 };
}
// The window the ball may pass through: {hw, hh, cy} half-sizes and centre y of the opening,
// shrunk by the ball radius. inWindow: is a crossing inside it?
export function windowFor(PW, PH) {
  const f = openingFor(PW, PH);
  const hw = Math.max(0.1, (f.x1 - f.x0) / 2 - BALL_R * 0.8);
  const bottom = f.y0 + BALL_R * 0.85, top = f.y1 - BALL_R * 0.85;
  return { hw, hh: Math.max(0.06, (top - bottom) / 2), cy: (top + bottom) / 2 };
}
export const inWindow = (c, win, m = 0) => Math.abs(c.x) <= win.hw - m && Math.abs(c.y - win.cy) <= win.hh - m;

// A lob from `from` to `to` that passes cleanly through the window. Tries flight times
// near `prefer` and keeps the first whose wall crossing has the most room; returns
// {v, T, c} (c = crossing) or the best effort when nothing fits.
export function lobThroughWindow(from, to0, win, prefer = 1.35, g = G) {
  // the crossing's x doesn't depend on the flight time: move the target sideways if needed
  const to = { x: to0.x, y: to0.y, z: to0.z };
  if (to.z !== from.z) {
    const f = -from.z / (to.z - from.z), lim = Math.max(0, win.hw - 0.07);
    const cx = from.x + (to.x - from.x) * f;
    if (Math.abs(cx) > lim && f > 0) to.x = from.x + ((cx > 0 ? lim : -lim) - from.x) / f;
  }
  let best = null, bestScore = -Infinity, fit = null, fitD = Infinity;
  const v = { x: 0, y: 0, z: 0 }, c = { t: 0, x: 0, y: 0 };
  // when no arc fits (eyes far above a small window), aim a little lower, down to 0.4 m
  for (let drop = 0; drop <= 0.4 + 1e-9 && !fit; drop += 0.05) {
  to.y = to0.y - drop;
  for (let T = 0.4; T <= 2.6 + 1e-9; T += 0.05) {
    solveLob(from, to, T, g, v);
    if (!wallCrossing(from, v, g, c)) continue;
    const room = Math.min(win.hw - Math.abs(c.x), win.hh - Math.abs(c.y - win.cy));
    const d = Math.abs(T - prefer);
    if (room > Math.min(0.06, win.hh * 0.4) && d < fitD) { fitD = d; fit = { v: { ...v }, T, c: { ...c }, to: { ...to } }; }
    if (room > bestScore) { bestScore = room; best = { v: { ...v }, T, c: { ...c }, to: { ...to } }; }
  }
  }
  return fit ?? best;
}

// Where a return lob should arrive: in front of the player's chest, at baseEyeY - 0.25,
// never inside the 0.58 m head bubble.
export function returnTarget(eye, out = { x: 0, y: 0, z: 0 }) {
  const dy = 0.25;
  const fwd = Math.sqrt(Math.max(0, (HEAD_BUBBLE + 0.02) ** 2 - dy * dy));
  out.x = eye.x * 0.92;
  out.y = eye.y - dy;
  out.z = Math.max(0.32, eye.z - fwd);
  return out;
}

// Aim-assist funnel for a player's throw at p with velocity v (mutated and returned).
// Throws that head for the wall are bent so they cross inside the open window: the crossing
// is pulled FUNNEL_K of the way to the window centre, then clamped inside it. Weak or
// sideways throws get a minimum speed toward the wall so they still reach the beach.
export function aimFunnel(p, v, win, g = G, k = FUNNEL_K) {
  const speed = Math.hypot(v.x, v.y, v.z);
  if (speed < 0.05) return v;
  // at least ~1.6 m/s toward the wall (a push forward is a pass, even a gentle one)
  const vz = Math.min(v.z, -Math.max(1.6, speed * 0.6));
  const t = -p.z / vz;
  if (!(t > 0)) return v;
  let cx = p.x + v.x * t, cy = p.y + v.y * t - 0.5 * g * t * t;
  cx += (0 - cx) * k; cy += (win.cy - cy) * k;
  cx = clamp(cx, -win.hw * 0.85, win.hw * 0.85);
  cy = clamp(cy, win.cy - win.hh * 0.85, win.cy + win.hh * 0.85);
  v.x = (cx - p.x) / t;
  v.y = (cy - p.y + 0.5 * g * t * t) / t;
  v.z = vz;
  return v;
}

// Assisted pass (Kas 2026-12-09: the companion must return nearly every pass, and a hit needs
// a little lift so it never looks like it will clip the wall's edge). Turns any throw or palm
// hit (p, v in the room) into a lob that passes through the window's middle-upper part and
// drops into the companion's hands. The child's aim still matters: left/right follows the
// throw's direction, depth follows its strength, and a steep-up throw becomes an overhead set,
// a downward one a low scoop. Returns {v, target, kind, T}.
export function assistPass(p, v, win, sandY, PW, bat = false, g = G) {
  const speed = Math.max(0.5, Math.hypot(v.x, v.y, v.z));
  const fwd = Math.max(0.35, -v.z);
  // where it would go sideways, kept inside what the window shows
  const zT = clamp(ZONE.zNear - 0.15 - (speed - 1) * 0.45, ZONE.zFar + 0.4, ZONE.zNear - 0.15);
  const run = p.z - zT;
  let xT = p.x + (v.x / fwd) * run * 0.6;
  const lim = zoneHalfWidth(zT, PW) * 0.8;
  xT = clamp(xT, -lim, lim);
  const up = v.y / speed;
  const kind = bat ? 'slap' : up > 0.75 ? 'jump' : up < -0.45 ? 'scoop' : 'chest';
  const h = kind === 'jump' ? 1.2 : kind === 'scoop' ? 0.26 : kind === 'slap' ? 0.62 : 0.58;
  const target = { x: xT, y: sandY + h, z: zT };
  // flight time from the push: a harder throw flies a bit faster (never a rocket)
  const prefer = clamp(Math.hypot(target.x - p.x, target.z - p.z) / clamp(speed * (bat ? 1.0 : 1.35), 2.4, 4.6), 0.8, 1.3);
  // through the window's middle-to-upper part: a little lift, never skimming the bottom edge
  const lob = lobThroughWindow(p, target, { ...win, cy: win.cy + win.hh * 0.12, hh: win.hh * 0.88 }, prefer, g);
  if (!lob) return { v: { x: 0, y: 2.6, z: -3 }, target, kind, T: 1 };
  // a small window only allows flat, quick shots: then an overhead set becomes a chest catch
  if (kind === 'jump' && lob.T < 0.6) return assistPass(p, { x: v.x, y: 0, z: v.z }, win, sandY, PW, false, g);
  return { v: lob.v, target: lob.to, kind, T: lob.T };
}

// How wide the companion may run at depth z (it stays where the window shows it).
export const zoneHalfWidth = (z, PW) => clamp(PW * 0.5 * (1 + Math.abs(z) / 1.7) * 0.82, 0.4, 2.0);

// Choose how the companion returns an incoming ball. ball: {p, v} just behind the wall
// (or anywhere), comp: companion's {x, z}, sandY: sand height, fast: a palm bat.
// Returns {kind, t, x, y, z} where kind is chest | scoop | jump | slap | dive.
export function chooseReturn(p0, v0, comp, sandY, PW, fast = false, g = G) {
  const dt = 1 / 60;
  let x = p0.x, y = p0.y, z = p0.z, vy = v0.y;
  let firstOther = null, land = null;
  for (let i = 1; i < 60 * 4; i++) {
    const t = i * dt;
    x += v0.x * dt; z += v0.z * dt; vy -= g * dt; y += vy * dt;
    const h = y - sandY;
    if (h < BALL_R) { land = { t, x, y: sandY + BALL_R, z }; break; }
    if (z > ZONE.zNear + ZONE.reach || z < ZONE.zFar - ZONE.reach) { if (z < ZONE.zFar - 1.2) break; continue; }
    const hw = zoneHalfWidth(z, PW) + ZONE.reach * 0.6;
    if (Math.abs(x) > hw) continue;
    const cz = clamp(z, ZONE.zFar, ZONE.zNear), cx = clamp(x, -zoneHalfWidth(cz, PW), zoneHalfWidth(cz, PW));
    const run = Math.max(0, Math.hypot(cx - comp.x, cz - comp.z) - ZONE.reach * 0.5);
    if (run > ZONE.run * Math.max(0, t - ZONE.react)) continue;
    let kind = null;
    if (h >= BANDS.chest[0] && h < BANDS.chest[1]) kind = 'chest';
    else if (h >= BANDS.scoop[0] && h < BANDS.scoop[1]) kind = 'scoop';
    else if (h >= BANDS.jump[0] && h < BANDS.jump[1]) kind = 'jump';
    if (!kind) continue;
    if (fast) return { kind: 'slap', t, x, y, z };
    if (kind === 'chest') return { kind, t, x, y, z };
    // a scoop or a jump is only used when no chest catch comes later on the same path
    if (!firstOther) firstOther = { kind, t, x, y, z };
  }
  if (firstOther) return firstOther;
  const L = land ?? { t: 1.2, x: p0.x + v0.x * 1.2, y: sandY + BALL_R, z: p0.z + v0.z * 1.2 };
  return { kind: 'dive', t: L.t, x: L.x, y: L.y, z: L.z };
}

// Can two palms cradle the ball? palms {x,y,z} (null when not tracked), speeds in m/s.
export function canCradle(pl, pr, ball, speedL, speedR) {
  if (!pl || !pr) return false;
  const gap = Math.hypot(pl.x - pr.x, pl.y - pr.y, pl.z - pr.z);
  if (gap < CATCH_GAP[0] || gap > CATCH_GAP[1]) return false;
  if (Math.max(speedL, speedR) > CATCH_SPEED + 0.9) return false; // a fast swipe is a bat, not a catch
  const mx = (pl.x + pr.x) / 2, my = (pl.y + pr.y) / 2, mz = (pl.z + pr.z) / 2;
  const d = Math.hypot(ball.x - mx, ball.y - my, ball.z - mz);
  // slow hands get a wider catch: they are waiting for it
  const slow = Math.max(speedL, speedR) < CATCH_SPEED;
  return d < gap * 0.5 + (slow ? 0.11 : 0.05);
}

// Closest distance from point c to segment a-b.
export function segDist(a, b, c) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 1e-9 ? ((c.x - a.x) * abx + (c.y - a.y) * aby + (c.z - a.z) * abz) / l2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(a.x + abx * t - c.x, a.y + aby * t - c.y, a.z + abz * t - c.z);
}

// Time scale of the ball near the player: slows inside arm's reach so small hands have time.
export function slowFactor(ball, eye, incoming) {
  if (!incoming) return 1;
  const d = Math.hypot(ball.x - eye.x, ball.z - eye.z);
  if (d >= 0.95) return 1;
  if (d <= 0.45) return SLOW_K;
  return SLOW_K + (1 - SLOW_K) * (d - 0.45) / 0.5;
}

// Weighted palm velocity over the last ~45 ms from a ring buffer of samples {t, x, y, z}.
export function palmVelocity(samples, n, now, win = 0.045, out = { x: 0, y: 0, z: 0 }) {
  out.x = out.y = out.z = 0;
  let newest = null, oldest = null;
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    if (!s || now - s.t > win + 0.02) continue;
    if (!newest || s.t > newest.t) newest = s;
    if (!oldest || s.t < oldest.t) oldest = s;
  }
  if (!newest || !oldest || newest.t - oldest.t < 0.008) return out;
  const dt = newest.t - oldest.t;
  out.x = (newest.x - oldest.x) / dt; out.y = (newest.y - oldest.y) / dt; out.z = (newest.z - oldest.z) / dt;
  return out;
}

// Is this two-hand motion a throw? v: palm-midpoint velocity. Forward means toward the wall.
export function isThrow(v) {
  const speed = Math.hypot(v.x, v.y, v.z);
  return speed > THROW_SPEED && (-v.z + Math.max(0, v.y) * 0.6) > THROW_SPEED * 0.6;
}

// Rally: every 3 consecutive passes changes the ball's stripes and lights a hut bulb.
export function rallyStep(rally) {
  const passes = rally.passes + 1;
  const milestone = passes % 3 === 0;
  const bulbs = milestone ? Math.min(8, rally.bulbs + 1) : rally.bulbs;
  return { passes, bulbs, milestone, palette: milestone ? rally.palette + 1 : rally.palette, party: milestone && rally.bulbs === 8 };
}
