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

// Bottle slots and tier ledges, from the player's eye height.
export function computeRackLayout(count, pw, ph, eyeY = 0.06) {
  const counts = tierCounts(count);
  // Back tier just below eye level; never let the front tier sink far below the wall.
  const lo = -ph * 0.5 + 2 * TIER_DROP + 0.04;
  const hi = ph * 0.5;
  const eye = Number.isFinite(eyeY) ? eyeY : 0.06;
  const backY = lo <= hi ? Math.max(lo, Math.min(hi, eye - 0.10)) : hi;
  const rackX = 0;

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

  return { slots, tiers };
}

// Pour speed from how far the bottle is tipped: a small tilt trickles, a big tip glugs.
export const POUR_START_DEG = 30;
export function pourRate(tiltDeg) {
  const k = Math.max(0, Math.min(1, (tiltDeg - POUR_START_DEG) / 80));
  return 0.55 + k * k * 0.6 + k * 2.1; // units per second: 0.55 .. 3.25
}
