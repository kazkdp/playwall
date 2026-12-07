// Sand Carve: sand heap maths for spill.js (pure, no three.js; unit-tested).
// Wall-local metres. A heap is { x, z, y (surface it sits on), v (volume), r, color }.
export const GRAIN_V = 1.5e-6;          // sand volume one falling grain adds (m^3)
export const PILE_ASPECT = 0.5;       // height / radius of a heap (soft angle of repose)
export const PILE_MAX_R = 0.18;       // a heap stops growing past this radius
export const MAX_PILES = 10;

// Heap profile: h(d) = H (1 - (d/r)^2)^2 for d < r. Volume = pi r^2 H / 3.
export function pileRadius(volume) {
  return Math.min(PILE_MAX_R, Math.cbrt((3 * volume) / (Math.PI * PILE_ASPECT)));
}

// Height of all heaps on the surface at baseY above (x, z), with its slope.
export function pileHeight(piles, x, z, baseY, out = { h: 0, gx: 0, gz: 0 }) {
  out.h = 0; out.gx = 0; out.gz = 0;
  for (const p of piles) {
    if (Math.abs(p.y - baseY) > 0.03 || p.r <= 0) continue;
    const dx = x - p.x, dz = z - p.z, q = (dx * dx + dz * dz) / (p.r * p.r);
    if (q >= 1) continue;
    const H = p.r * PILE_ASPECT, k = 1 - q;
    const h = H * k * k;
    if (h > out.h) {
      out.h = h;
      const s = -4 * H * k / (p.r * p.r);
      out.gx = s * dx; out.gz = s * dz;
    }
  }
  return out;
}

// A grain landed at (x, z) on the surface at baseY: grow the nearest heap
// there, or start a new one. Returns the heap, or null if all are full.
export function addGrain(piles, x, z, baseY, v = GRAIN_V) {
  let best = null, bestD = Infinity;
  for (const p of piles) {
    if (Math.abs(p.y - baseY) > 0.03) continue;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r * 0.9 + 0.06 && d < bestD) { best = p; bestD = d; }
  }
  if (!best && piles.length < MAX_PILES) {
    best = { x, z, y: baseY, v: 0, r: 0, color: null };
    piles.push(best);
  }
  if (!best) {                       // all heaps used: feed the nearest one on any surface
    for (const p of piles) { const d = Math.hypot(x - p.x, z - p.z); if (d < bestD) { best = p; bestD = d; } }
  }
  if (!best || best.r >= PILE_MAX_R) return null;
  const w = v / (best.v + v);
  best.x += (x - best.x) * w * 0.5;  // heaps creep a little towards where sand lands
  best.z += (z - best.z) * w * 0.5;
  best.v += v;
  best.r = pileRadius(best.v);
  return best;
}

