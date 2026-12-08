// Floor is Lava: the pure maths (no three.js, no browser), so it is unit
// tested in tests/lava.test.js. Coordinates are floor-local metres in the
// wall's frame: x across the wall, z out from the glass towards the player,
// y up from the real floor.

export const HIGH_KEY = 'playwall_lava_highscore';
export const BEST_LVL_KEY = 'playwall_lava_bestlevel';
export const LAST_WORLD_KEY = 'playwall_lava_lastworld';
export const LIVES = 3;

// stones (Kas's Quest playtest 2026-12-08: wide stones + wide forgiveness
// overlapped across the gaps, so stepping off barely burned; now fixed sizes
// with a real hazard strip between stones)
export const STONE_R = 0.32;     // 64 cm across
export const MIN_GAP = 0.35;     // edge to edge: centres ~0.99 m apart
export const MAX_GAP = 0.42;     // still an easy hop for a child
export const RESCUE_GAP = 0.1;   // a rescue stone may sit closer
export const FURN_PAD = 0.32;    // keep stones this far from real furniture
export const GEM_OFF = 0.44;     // gems float this far from their stone's centre

// the player (the headset is all we know about where the feet are)
export const SAFE_PAD = 0.10;    // lean forgiveness: safe within r + 0.10
export const REACH_PAD = 0.06;   // + this while a hand is reaching for a gem
export const BURN_DELAY = 0.12;  // off every stone this long before a burn
export const JUMP_UP = 0.08;     // head this far above standing height = a jump
export const JUMP_VY = 0.9;      // or rising this fast (m/s)
export const LEAP_GRACE = 0.45;  // mid-air grace after a jump
export const SHIELD_T = 2.0;     // invulnerable after a burn
export const HOT_FEET_T = 4.5;   // turbo levels: standing still this long heats your stone
export const SHIFT_T = 5.0;      // the Sanctuary Stone: outer stones sink over this long

// the zone the pit fills
export const ZONE_W = 2.8, ZONE_D = 2.4, ZONE_Z0 = 0.45;
export const FALLBACK = { x0: -1.1, x1: 1.1, z0: 0.45, z1: 2.25 }; // the clear zone with no room scan

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// A small seeded random (tests and layouts can repeat).
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------- the player's footprint ----------
// The headset sits ~10 cm ahead of the spine and swings further forward when
// you look down at your feet, so the feet are BEHIND the head: shift back
// along the horizontal facing by 0.10 m + up to 0.14 m more as the head pitches
// down to ~60 degrees. eye {x,z}; fwd {x,y,z} the head's forward (unit).
export function footPoint(eye, fwd, out = { x: 0, z: 0 }) {
  const h = Math.hypot(fwd.x, fwd.z);
  const pitchDown = Math.asin(clamp(-fwd.y, -1, 1));            // radians, + looking down
  const k = clamp(pitchDown / (Math.PI / 3), 0, 1);
  const back = 0.10 + k * 0.14;
  if (h < 1e-4) { out.x = eye.x; out.z = eye.z; return out; }     // straight down: no direction to go
  out.x = eye.x - fwd.x / h * back; out.z = eye.z - fwd.z / h * back;
  return out;
}

// ---------- the pit's zone and outline ----------
export function lavaZone(space = null) {
  if (!space || !space.scanned) return { ...FALLBACK, scanned: false };
  const x0 = Math.max(-ZONE_W / 2, space.x0 + 0.2), x1 = Math.min(ZONE_W / 2, space.x1 - 0.2);
  const z0 = ZONE_Z0, z1 = Math.min(ZONE_Z0 + ZONE_D, space.z1 - 0.2);
  if (x1 - x0 < 1.4 || z1 - z0 < 1.2) return { ...FALLBACK, scanned: true };
  return { x0, x1, z0, z1, scanned: true };
}

// An organic fissure: a rounded box (superellipse) with a rocky edge.
// Returns [{x, z}] counter-clockwise, n points.
export function fissureOutline(zone, n = 72, seed = 7) {
  const r = rng(seed), cx = (zone.x0 + zone.x1) / 2, cz = (zone.z0 + zone.z1) / 2;
  const ax = (zone.x1 - zone.x0) / 2, az = (zone.z1 - zone.z0) / 2;
  const ph = [r() * 6.28, r() * 6.28];
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -0.25);
    const wob = 0.955 + 0.02 * Math.sin(a * 3 + ph[0]) + 0.012 * Math.sin(a * 7 + ph[1]) + 0.01 * (r() - 0.5) + (i % 2 ? -0.006 : 0.006);
    pts.push({ x: cx + c * k * ax * wob, z: cz + s * k * az * wob });
  }
  return pts;
}

export function insidePoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
// distance from (x,z) to the outline (positive inside, negative outside)
export function edgeDist(x, z, poly) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], ex = b.x - a.x, ez = b.z - a.z;
    const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1), 0, 1);
    d = Math.min(d, Math.hypot(x - a.x - ex * t, z - a.z - ez * t));
  }
  return insidePoly(x, z, poly) ? d : -d;
}
// the nearest point a little inside the outline
export function insideNear(x, z, poly, inset) {
  if (edgeDist(x, z, poly) >= inset) return { x, z };
  let cx = 0, cz = 0; for (const p of poly) { cx += p.x; cz += p.z; } cx /= poly.length; cz /= poly.length;
  for (let k = 1; k <= 40; k++) {
    const t = k / 40, px = x + (cx - x) * t, pz = z + (cz - z) * t;
    if (edgeDist(px, pz, poly) >= inset) return { x: px, z: pz };
  }
  return { x: cx, z: cz };
}
export function furnDist(x, z, f) {
  const dx = Math.max(f.x0 - x, 0, x - f.x1), dz = Math.max(f.z0 - z, 0, z - f.z1);
  return Math.hypot(dx, dz);
}

// ---------- stones ----------
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;

export function fits(c, stones, poly, furniture, minGap = MIN_GAP, skip = -1) {
  if (edgeDist(c.x, c.z, poly) < 0.12) return false;          // may overhang the rim a little
  for (let i = 0; i < stones.length; i++) if (i !== skip && stones[i].on !== false && gap(c, stones[i]) < minGap - 1e-9) return false;
  for (const f of furniture) if (furnDist(c.x, c.z, f) < c.r + FURN_PAD) return false;
  return true;
}

// Which stones can be reached from stone `from` (edge gaps <= MAX_GAP).
export function reachable(stones, from) {
  const seen = new Set(from >= 0 ? [from] : []), q = from >= 0 ? [from] : [];
  while (q.length) {
    const i = q.pop();
    for (let j = 0; j < stones.length; j++) {
      if (seen.has(j) || stones[j].on === false) continue;
      if (gap(stones[i], stones[j]) <= MAX_GAP + 1e-9) { seen.add(j); q.push(j); }
    }
  }
  return seen;
}
// stones the player can step onto straight from the rim (real floor)
export const rimStone = (s, poly) => edgeDist(s.x, s.z, poly) - s.r <= MAX_GAP;

const stepGap = rand => MIN_GAP + 0.005 + rand() * (MAX_GAP - MIN_GAP - 0.01);

// Lay a chain of new stones from stone `from` towards (tx, tz). Appends to
// `stones`; returns the index of the reached stone nearest the target.
export function walkTo(stones, from, tx, tz, { poly, furniture = [], rand = Math.random, maxSteps = 10, close = 0.5 } = {}) {
  let cur = from;
  for (let step = 0; step < maxSteps; step++) {
    const p = stones[cur];
    const dNow = Math.hypot(tx - p.x, tz - p.z);
    if (dNow < close) return cur;
    // an existing stone in reach that is closer to the target: hop onto it
    let best = -1, bestD = dNow - 0.05;
    for (let j = 0; j < stones.length; j++) {
      if (j === cur || stones[j].on === false || gap(p, stones[j]) > MAX_GAP) continue;
      const d = Math.hypot(tx - stones[j].x, tz - stones[j].z);
      if (d < bestD) { bestD = d; best = j; }
    }
    if (best >= 0) { cur = best; continue; }
    // a stone closer to the target but out of reach: bridge with one beside both
    let placed = false;
    for (let j = 0; j < stones.length && !placed; j++) {
      const q = stones[j];
      if (j === cur || q.on === false || Math.hypot(tx - q.x, tz - q.z) >= dNow) continue;
      const D = Math.hypot(q.x - p.x, q.z - p.z);
      if (gap(p, q) > 2 * STONE_R + 2 * MAX_GAP) continue;
      for (let k = 0; k < 8 && !placed; k++) {
        const r = STONE_R, a1 = p.r + r + stepGap(rand), a2 = q.r + r + stepGap(rand);
        const x = (a1 * a1 - a2 * a2 + D * D) / (2 * D), h2 = a1 * a1 - x * x;
        if (h2 < 0) continue;
        const h = Math.sqrt(h2) * (k % 2 ? 1 : -1), ux = (q.x - p.x) / D, uz = (q.z - p.z) / D;
        const c = { x: p.x + ux * x - uz * h, z: p.z + uz * x + ux * h, r };
        if (fits(c, stones, poly, furniture)) { stones.push(c); cur = stones.length - 1; placed = true; }
      }
    }
    if (placed) continue;
    const base = Math.atan2(tz - p.z, tx - p.x);
    for (let k = 0; k < 18 && !placed; k++) {
      const r = STONE_R, a = base + (rand() - 0.5) * (k < 6 ? 0.7 : k < 12 ? 1.6 : 2.6);
      const d = p.r + r + stepGap(rand), c = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r };
      if (fits(c, stones, poly, furniture)) { stones.push(c); cur = stones.length - 1; placed = true; }
    }
    if (!placed) return cur;
  }
  return cur;
}

// A level's stone layout: as many stones as fit with the gaps (up to want),
// all joined up to the start stone (under the player, or kept). Returns
// {stones} with role 'start' | 'path'.
export function planLayout({ poly, zone, furniture = [], start, keep = null, seed = 1, want = 9 }) {
  const rand = rng(seed);
  const stones = [];
  const s0 = keep ? { x: keep.x, z: keep.z, r: keep.r } : { ...insideNear(start.x, start.z, poly, STONE_R * 0.8), r: STONE_R };
  s0.role = 'start'; stones.push(s0);
  for (let k = 0; k < 40 && stones.length < want; k++) {
    const tx = zone.x0 + rand() * (zone.x1 - zone.x0), tz = zone.z0 + rand() * (zone.z1 - zone.z0);
    if (edgeDist(tx, tz, poly) < 0.2) continue;
    let from = 0, fd = Infinity;
    for (let i = 0; i < stones.length; i++) { const d = Math.hypot(stones[i].x - tx, stones[i].z - tz); if (d < fd) { fd = d; from = i; } }
    walkTo(stones, from, tx, tz, { poly, furniture, rand, maxSteps: 3 });
  }
  // then pack: stones beside stones wherever another one fits
  for (let k = 0; k < 300 && stones.length < want; k++) {
    const p = stones[Math.floor(rand() * stones.length)], a = rand() * Math.PI * 2, d = p.r + STONE_R + stepGap(rand);
    const c = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r: STONE_R };
    if (fits(c, stones, poly, furniture)) stones.push(c);
  }
  const out = stones.slice(0, Math.max(want, 1));
  for (const s of out) s.role ??= 'path';
  return { stones: out };
}

// Where a gem floats: GEM_OFF from its stone's centre, ~12 cm past the rim,
// over open chasm, preferably on the side facing the wall, never over another
// stone or into real furniture, and apart from other gems. Returns {x, z} or null.
export function gemSpot(stone, stones, poly, furniture = [], taken = [], rand = Math.random) {
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2 + rand() * 0.1, x = stone.x + Math.cos(a) * GEM_OFF, z = stone.z + Math.sin(a) * GEM_OFF;
    if (edgeDist(x, z, poly) < -0.15) continue;                              // not out over the real floor
    if (stones.some(s => s !== stone && s.on !== false && Math.hypot(s.x - x, s.z - z) < s.r + 0.08)) continue;
    if (furniture.some(f => furnDist(x, z, f) < 0.2)) continue;
    if (taken.some(t => Math.hypot(t.x - x, t.z - z) < 0.3)) continue;
    const score = -Math.sin(a) * 0.6 + rand() * 0.3;                          // -z: the wall side
    if (score > bestScore) { bestScore = score; best = { x, z }; }
  }
  return best;
}

// ---------- the player's feet ----------
export function createBody() { return { base: null, y: 0, vy: 0, leap: 0, high: 0, air: false, jumps: 0 }; }
// eyeY: head height above the floor. Calibrates standing eye height (adapts
// up for a taller player, never down for a crouch) and spots jumps.
export function stepBody(b, eyeY, dt) {
  if (!Number.isFinite(eyeY)) return b;
  if (b.base === null) { b.base = eyeY; b.y = eyeY; return b; }
  const v = dt > 0 ? (eyeY - b.y) / dt : 0;
  b.vy += (v - b.vy) * Math.min(1, dt * 20);
  b.y = eyeY;
  b.leap = Math.max(0, b.leap - dt);
  if (eyeY > b.base + 0.03 && Math.abs(b.vy) < 0.2) { b.high += dt; if (b.high > 0.8) { b.base = eyeY; b.high = 0; } } else b.high = 0;
  const up = eyeY > b.base + JUMP_UP || b.vy > JUMP_VY;
  if (up) { if (!b.air) b.jumps++; b.air = true; b.leap = LEAP_GRACE; } else b.air = false;
  return b;
}

// Where is the player safe? Returns the stone index, -2 on the real floor
// outside the pit, -1 over the hazard.
export function footing(x, z, stones, poly, pad = SAFE_PAD) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < stones.length; i++) {
    const s = stones[i];
    if (!s.solid) continue;
    const d = Math.hypot(x - s.x, z - s.z) - s.r;
    if (d <= pad && d < bd) { bd = d; best = i; }
  }
  if (best >= 0) return best;
  return edgeDist(x, z, poly) < 0.06 ? -2 : -1;
}
export function stepBurn(st, safe, leap, dt) {
  st.shield = Math.max(0, st.shield - dt);
  if (safe || leap > 0 || st.shield > 0) { st.off = 0; return false; }
  st.off += dt;
  if (st.off > BURN_DELAY) { st.off = 0; st.shield = SHIELD_T; return true; }
  return false;
}

// ---------- gems in flight ----------
export const G_CRYSTAL = 4.5;   // light gravity: cross-room throws carry
// One step of a thrown gem with the magnetic pull to the core. Mutates p, v.
export function stepThrow(p, v, core, dt) {
  const dx = core.x - p.x, dy = core.y - p.y, dz = core.z - p.z, d = Math.hypot(dx, dy, dz);
  const sp = Math.hypot(v.x, v.y, v.z);
  let pull = 0;
  if (d > 1e-3 && sp > 0.6) {
    const cos = (dx * v.x + dy * v.y + dz * v.z) / (d * sp);
    if (cos > 0.76 && v.z < 0) pull = (cos - 0.76) / 0.24 * (d < 0.7 ? 9 : 4.5);
  }
  if (pull > 0) {
    const k = Math.min(1, pull * dt);
    v.x += (dx / d * sp - v.x) * k; v.y += (dy / d * sp - v.y) * k; v.z += (dz / d * sp - v.z) * k;
    v.y -= G_CRYSTAL * dt * (1 - Math.min(1, pull / 4.5) * 0.8);
  } else v.y -= G_CRYSTAL * dt;
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  return pull;
}
// A swat: the launch velocity that lobs a gem from p into the core under
// G_CRYSTAL (the pull then keeps it on line).
export function swatVelocity(p, core, out = { x: 0, y: 0, z: 0 }) {
  const dx = core.x - p.x, dy = core.y - p.y, dz = core.z - p.z;
  const t = clamp(Math.hypot(dx, dz) / 3.2, 0.25, 0.9);
  out.x = dx / t; out.z = dz / t; out.y = dy / t + 0.5 * G_CRYSTAL * t;
  return out;
}

// ---------- levels and worlds ----------
export const crystalPoints = (streak, longShot) => 10 + 5 * Math.min(6, Math.max(0, streak - 1)) + (longShot ? 5 : 0);
// gems per level: 3, 4, 4, 5, 5, 6, 6, 7, 7, ...
export const gemsFor = lvl => Math.min(7, 3 + Math.floor(lvl / 2));
// A level's plan. Each world gets two levels: the first with still stones, the
// second with cracking stones and the world's hazard. From level 11 (turbo):
// every level cracks, crack time tightens 4.0 -> 2.2 s, hot feet, more hazards.
export function planLevel(lvl) {
  const second = lvl % 2 === 0, turbo = lvl >= 11;
  const k = turbo ? clamp((lvl - 11) / 10, 0, 1) : 0;
  return {
    gems: gemsFor(lvl),
    cracking: second || turbo,
    hazard: second || turbo,
    crackT: turbo ? 4.0 - 1.8 * k : 4.0,
    hotFeet: turbo,
    hazardGap: turbo ? 5.5 - 2.5 * k : 6.5,
    shiftAfter: second,           // clearing an even level shifts the world
  };
}
// Which worlds a run visits: a random start (not last run's), then the others
// in a shuffled order; the run cycles through this list forever.
export function worldOrder(count, last = -1, rand = Math.random) {
  let start = Math.floor(rand() * count);
  if (count > 1 && start === last) start = (start + 1 + Math.floor(rand() * (count - 1))) % count;
  const rest = [];
  for (let i = 0; i < count; i++) if (i !== start) rest.push(i);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return [start, ...rest];
}

export function readNum(store, key) { try { return Math.max(0, parseInt(store?.getItem(key) ?? '0', 10) || 0); } catch { return 0; } }
export function saveMax(store, key, v) {
  if (v <= readNum(store, key)) return false;
  try { store?.setItem(key, String(v)); } catch { /* private mode */ }
  return true;
}
export const readHigh = store => readNum(store, HIGH_KEY);
export const saveHigh = (store, score) => saveMax(store, HIGH_KEY, score);
