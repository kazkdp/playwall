// Potion Pour — pure layout & motion maths (no three.js, unit-tested in Node).
// Wall coordinates: x right, y up, z out of the wall towards the player (metres).

// Stepped rack: up to three floating tiers coming out of the wall like stairs.
// Tier 0 is high and close to the wall, tier 2 is low and closest to the player,
// so kids reach up, out and down. The dark wall stays behind every tier.
export const TIER_DROP  = 0.19;  // each tier is this much lower...
export const TIER_STEP  = 0.20;  // ...and this much further out from the wall
export const SLOT_STEP  = 0.17;  // bottle spacing along a tier
export const BACK_Z     = 0.13;  // tier 0 bottles' distance from the wall
const TIER_SHIFT        = 0.07;  // tiers slide sideways so bottles don't hide each other

// How many bottles sit on each tier (back, middle, front).
export function tierCounts(count) {
  const n = Math.max(1, Math.floor(count));
  const table = { 1: [0, 1, 0], 2: [1, 0, 1], 3: [1, 1, 1], 4: [1, 2, 1], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3] };
  if (table[n]) return table[n];
  const front = Math.ceil(n / 3), mid = Math.ceil((n - front) / 2);
  return [n - front - mid, mid, front];
}

// Bottle slots, tier ledges and the cauldron spot, from the player's eye height.
export function computeRackLayout(count, pw, ph, eyeY = 0.06) {
  const counts = tierCounts(count);
  // Back tier just below eye level; never let the front tier sink far below the wall.
  const lo = -ph * 0.5 + 2 * TIER_DROP + 0.04;
  const hi = ph * 0.5;
  const eye = Number.isFinite(eyeY) ? eyeY : 0.06;
  const backY = lo <= hi ? Math.max(lo, Math.min(hi, eye - 0.10)) : hi;
  const rackX = -0.05; // leave room for the cauldron on the right

  const slots = [];
  const tiers = [];
  counts.forEach((n, t) => {
    if (n <= 0) return;
    const y = backY - t * TIER_DROP;
    const z = BACK_Z + t * TIER_STEP;
    const cx = rackX + (t - 1) * TIER_SHIFT;
    const xs = [];
    for (let i = 0; i < n; i++) xs.push(cx + (i - (n - 1) / 2) * SLOT_STEP);
    for (const x of xs) slots.push({ x, y, z, yaw: -x * 0.6, tier: t, scale: 1.0 });
    tiers.push({ tier: t, y, z, xMin: xs[0], xMax: xs[xs.length - 1] });
  });

  const frontY = backY - 2 * TIER_DROP;
  const cauldron = {
    x: Math.min(0.52, Math.max(0.36, pw * 0.36)),
    y: frontY - 0.16,
    z: BACK_Z + 2 * TIER_STEP - 0.04,
  };
  return { slots, tiers, cauldron };
}

// Pour speed from how far the bottle is tipped: a small tilt trickles, a big tip glugs.
export const POUR_START_DEG = 30;
export function pourRate(tiltDeg) {
  const k = Math.max(0, Math.min(1, (tiltDeg - POUR_START_DEG) / 80));
  return 0.55 + k * k * 0.6 + k * 2.1; // units per second: 0.55 .. 3.25
}

// Throw velocity from recent held positions [{t, x, y, z}], newest last.
// A late pinch release means the hand is already slowing down, so take the
// fastest short window in the last 0.16 s rather than the very last frames.
export function releaseVelocity(samples, span = 0.05, lookback = 0.16) {
  const out = { x: 0, y: 0, z: 0 };
  if (!samples || samples.length < 2) return out;
  const tEnd = samples[samples.length - 1].t;
  let best = -1;
  for (let j = samples.length - 1; j > 0; j--) {
    const b = samples[j];
    if (tEnd - b.t > lookback) break;
    let i = j - 1;
    while (i > 0 && b.t - samples[i].t < span) i--;
    const a = samples[i];
    const dt = b.t - a.t;
    if (dt <= 1e-4) continue;
    const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt, vz = (b.z - a.z) / dt;
    const s = vx * vx + vy * vy + vz * vz;
    if (s > best) { best = s; out.x = vx; out.y = vy; out.z = vz; }
  }
  return out;
}

// Velocity that carries `p` to `target` in time T under gravity g (m/s², positive).
export function launchVelocity(p, target, T, g) {
  return {
    x: (target.x - p.x) / T,
    y: (target.y - p.y + 0.5 * g * T * T) / T,
    z: (target.z - p.z) / T,
  };
}

// Gentle aim help: a throw heading roughly at the cauldron is bent into it.
// Returns the (possibly) adjusted velocity.
export function assistThrow(p, v, target, g, { maxAngleDeg = 38, blend = 0.75, maxDist = 3.0 } = {}) {
  const dx = target.x - p.x, dz = target.z - p.z;
  const hd = Math.hypot(dx, dz);
  const hs = Math.hypot(v.x, v.z);
  if (hd > maxDist || hs < 0.25) return { ...v };
  const cos = (v.x * dx + v.z * dz) / (hs * Math.max(1e-6, hd));
  if (hd > 0.08 && cos < Math.cos((maxAngleDeg * Math.PI) / 180)) return { ...v };
  const T = Math.max(0.3, Math.min(1.1, hd / Math.max(0.9, hs)));
  const need = launchVelocity(p, target, T, g);
  return {
    x: v.x + (need.x - v.x) * blend,
    y: v.y + (need.y - v.y) * blend,
    z: v.z + (need.z - v.z) * blend,
  };
}
