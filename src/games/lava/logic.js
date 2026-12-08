// Floor is Lava: the pure maths (no three.js, no browser), so it is unit
// tested in tests/lava.test.js. Coordinates are floor-local metres in the
// wall's frame: x across the wall, z out from the glass towards the player,
// y up from the real floor.

export const HIGH_KEY = 'playwall_lava_highscore';
export const LIVES = 3;

// stones
// (the brief asked for 34-44 cm radius; that is 0.9 m across and only ~5 fit the
// 2.2 x 1.8 m fallback zone, so stones are a child's stride: 52-68 cm across)
export const STONE_R0 = 0.26, STONE_R1 = 0.34, RAFT_R = 0.36;
export const MAX_GAP = 0.35;     // edge-to-edge: a child can always step or hop it
export const MIN_GAP = 0.12;     // stones never touch
export const FURN_PAD = 0.32;    // keep stones this far from real furniture
export const CRACK_T = 3.5;      // a cracking stone glows and rumbles this long, then sinks

// the player (the headset is all we know about where the feet are)
export const SAFE_PAD = 0.22;    // leaning over a stone's edge never burns
export const BURN_DELAY = 0.18;  // off every stone this long before a burn
export const JUMP_UP = 0.08;     // head this far above standing height = a jump
export const JUMP_VY = 0.9;      // or rising this fast (m/s)
export const LEAP_GRACE = 0.5;   // mid-air grace after a jump
export const SHIELD_T = 2.5;     // invulnerable after a burn

// the zone the pit fills
export const ZONE_W = 2.8, ZONE_D = 2.4, ZONE_Z0 = 0.45;
export const FALLBACK = { x0: -1.1, x1: 1.1, z0: 0.45, z1: 2.25 }; // the clear zone with no room scan

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// A small seeded random (tests and layouts can repeat).
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------- the pit's zone and outline ----------
// space: play-space box (wall coordinates) or null; furniture: [{x0,x1,z0,z1}]
// footprints (floor-local) in the wall frame. Returns {x0,x1,z0,z1}.
export function lavaZone(space = null) {
  if (!space || !space.scanned) return { ...FALLBACK, scanned: false };
  const x0 = Math.max(-ZONE_W / 2, space.x0 + 0.2), x1 = Math.min(ZONE_W / 2, space.x1 - 0.2);
  const z0 = ZONE_Z0, z1 = Math.min(ZONE_Z0 + ZONE_D, space.z1 - 0.2);
  // a room too small for the full pit still gets the small clear zone
  if (x1 - x0 < 1.4 || z1 - z0 < 1.2) return { ...FALLBACK, scanned: true };
  return { x0, x1, z0, z1, scanned: true };
}

// An organic fissure: a rounded box (superellipse) with a rocky, jagged edge.
// Returns [{x, z}] counter-clockwise, n points.
export function fissureOutline(zone, n = 72, seed = 7) {
  const r = rng(seed), cx = (zone.x0 + zone.x1) / 2, cz = (zone.z0 + zone.z1) / 2;
  const ax = (zone.x1 - zone.x0) / 2, az = (zone.z1 - zone.z0) / 2;
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    // superellipse (exponent 4): squarish so the zone is used well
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
// the nearest point a little inside the outline (for a start stone)
export function insideNear(x, z, poly, inset) {
  if (edgeDist(x, z, poly) >= inset) return { x, z };
  let cx = 0, cz = 0; for (const p of poly) { cx += p.x; cz += p.z; } cx /= poly.length; cz /= poly.length;
  for (let k = 1; k <= 40; k++) {
    const t = k / 40, px = x + (cx - x) * t, pz = z + (cz - z) * t;
    if (edgeDist(px, pz, poly) >= inset) return { x: px, z: pz };
  }
  return { x: cx, z: cz };
}

// distance from (x,z) to a furniture footprint box (0 inside)
export function furnDist(x, z, f) {
  const dx = Math.max(f.x0 - x, 0, x - f.x1), dz = Math.max(f.z0 - z, 0, z - f.z1);
  return Math.hypot(dx, dz);
}

// ---------- stones ----------
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;

function fits(c, stones, poly, furniture, skip = -1) {
  if (edgeDist(c.x, c.z, poly) < c.r * 0.75) return false;
  for (let i = 0; i < stones.length; i++) if (i !== skip && stones[i].on !== false && gap(c, stones[i]) < MIN_GAP) return false;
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
      if (gap(stones[i], stones[j]) <= MAX_GAP) { seen.add(j); q.push(j); }
    }
  }
  return seen;
}
// stones the player can step onto straight from the rim (real floor)
export const rimStone = (s, poly) => edgeDist(s.x, s.z, poly) - s.r <= MAX_GAP;

// Lay a chain of new stones from stone `from` towards (tx, tz) until one is
// close enough to hold a crystal over it. Appends to `stones`; returns the
// index of the stone nearest the target the chain reached.
export function walkTo(stones, from, tx, tz, { poly, furniture = [], rand = Math.random, maxSteps = 14, close = 0.3 } = {}) {
  let cur = from;
  for (let step = 0; step < maxSteps; step++) {
    const p = stones[cur];
    if (Math.hypot(tx - p.x, tz - p.z) < close) return cur;
    // an existing stone in reach that is closer to the target: hop onto it
    let best = -1, bestD = Math.hypot(tx - p.x, tz - p.z) - 0.05;
    for (let j = 0; j < stones.length; j++) {
      if (j === cur || stones[j].on === false || gap(p, stones[j]) > MAX_GAP) continue;
      const d = Math.hypot(tx - stones[j].x, tz - stones[j].z);
      if (d < bestD) { bestD = d; best = j; }
    }
    if (best >= 0) { cur = best; continue; }
    // a stone closer to the target but out of reach: bridge to it with a
    // stone beside both (circle intersection), so chains can join up
    let placed = false;
    for (let j = 0; j < stones.length && !placed; j++) {
      const q = stones[j];
      if (j === cur || q.on === false || Math.hypot(tx - q.x, tz - q.z) >= Math.hypot(tx - p.x, tz - p.z)) continue;
      const D = Math.hypot(q.x - p.x, q.z - p.z);
      if (gap(p, q) > 2 * STONE_R1 + 2 * MAX_GAP) continue;
      for (let k = 0; k < 8 && !placed; k++) {
        const r = STONE_R0 + rand() * (STONE_R1 - STONE_R0);
        const a1 = p.r + r + MIN_GAP + 0.03 + rand() * (MAX_GAP - MIN_GAP - 0.06), a2 = q.r + r + MIN_GAP + 0.03 + rand() * (MAX_GAP - MIN_GAP - 0.06);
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
      const r = STONE_R0 + rand() * (STONE_R1 - STONE_R0) * (k < 12 ? 1 : 0.3);
      const g = MIN_GAP + 0.04 + rand() * (MAX_GAP - MIN_GAP - 0.09);
      const a = base + (rand() - 0.5) * (k < 6 ? 0.7 : k < 12 ? 1.6 : 2.6);
      const d = p.r + r + g, c = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r };
      // don't overshoot: a stone right on the target is fine
      if (fits(c, stones, poly, furniture)) { stones.push(c); cur = stones.length - 1; placed = true; }
    }
    if (!placed) return cur;
  }
  return cur;
}

// A wave's stone layout. start: {x, z, r?} where the player stands (a stone is
// put under them, kept if it already exists); crystals: how many crystal
// stones to aim for. Returns {stones: [{x,z,r,role}], crystal: [index...]}.
export function planLayout({ poly, zone, furniture = [], start, crystals = 2, fillers = 4, seed = 1, keep = null }) {
  const rand = rng(seed);
  const stones = [];
  const r0 = keep?.r ?? STONE_R1;
  const s0 = keep ? { x: keep.x, z: keep.z, r: keep.r } : { ...insideNear(start.x, start.z, poly, r0 * 0.8), r: r0 };
  s0.role = 'start'; stones.push(s0);
  // crystal targets: far from the start, well inside, spread apart
  const targets = [];
  for (let c = 0; c < crystals; c++) {
    let best = null, bestScore = -Infinity;
    for (let k = 0; k < 80; k++) {
      const x = zone.x0 + rand() * (zone.x1 - zone.x0), z = zone.z0 + rand() * (zone.z1 - zone.z0);
      const e = edgeDist(x, z, poly);
      if (e < 0.35) continue;
      if (furniture.some(f => furnDist(x, z, f) < STONE_R1 + FURN_PAD)) continue;
      const ds = Math.hypot(x - s0.x, z - s0.z);
      let dt = 9; for (const t of targets) dt = Math.min(dt, Math.hypot(x - t.x, z - t.z));
      const score = (ds < 0.9 ? -2 : 0) + Math.min(ds, 1.6) + Math.min(dt, 1.0) * 0.8 + Math.min(e, 0.8) * 0.5 + rand() * 0.2;
      if (score > bestScore) { bestScore = score; best = { x, z }; }
    }
    if (best) targets.push(best);
  }
  const crystal = [];
  for (const t of targets) {
    // start each chain from the reached stone nearest the target
    let from = 0, fd = Infinity;
    const reach = reachable(stones, 0);
    for (const i of reach) { const d = Math.hypot(t.x - stones[i].x, t.z - stones[i].z); if (d < fd) { fd = d; from = i; } }
    const at = walkTo(stones, from, t.x, t.z, { poly, furniture, rand });
    if (at !== 0 && !crystal.includes(at)) { stones[at].role = 'crystal'; crystal.push(at); }
  }
  // always at least one crystal: the reachable stone farthest from the start
  if (!crystal.length) {
    let far = -1, fd = -1;
    for (const i of reachable(stones, 0)) { const d = Math.hypot(stones[i].x - s0.x, stones[i].z - s0.z); if (i && d > fd) { fd = d; far = i; } }
    for (let k = 0; far < 0 && k < 8; k++) {
      const a = k * Math.PI / 4, at = walkTo(stones, 0, s0.x + Math.cos(a) * 1.1, s0.z + Math.sin(a) * 1.1, { poly, furniture, rand, maxSteps: 3 });
      if (at > 0) far = at;
    }
    if (far > 0) { stones[far].role = 'crystal'; crystal.push(far); }
  }
  for (const s of stones) s.role ??= 'path';
  // fillers: a few more stones next to the path, for choice and looks
  for (let k = 0, made = 0; k < fillers * 40 && made < fillers; k++) {
    const p = stones[Math.floor(rand() * stones.length)];
    const r = STONE_R0 + rand() * (STONE_R1 - STONE_R0), a = rand() * Math.PI * 2, d = p.r + r + MIN_GAP + 0.04 + rand() * 0.18;
    const c = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r, role: 'filler' };
    if (fits(c, stones, poly, furniture)) { stones.push(c); made++; }
  }
  return { stones, crystal };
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
  // standing taller and still for a while: a taller player, not a jump
  if (eyeY > b.base + 0.03 && Math.abs(b.vy) < 0.2) { b.high += dt; if (b.high > 0.8) { b.base = eyeY; b.high = 0; } } else b.high = 0;
  const up = eyeY > b.base + JUMP_UP || b.vy > JUMP_VY;
  if (up) { if (!b.air) b.jumps++; b.air = true; b.leap = LEAP_GRACE; } else b.air = false;
  return b;
}

// Where is the player safe? Returns the stone index, -2 on the real floor
// outside the pit, -1 over lava.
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
// The burn rule: off every stone for BURN_DELAY while not in a leap or shield.
// st: {off, shield}; returns true when the player gets burnt this frame.
export function stepBurn(st, safe, leap, dt) {
  st.shield = Math.max(0, st.shield - dt);
  if (safe || leap > 0 || st.shield > 0) { st.off = 0; return false; }
  st.off += dt;
  if (st.off > BURN_DELAY) { st.off = 0; st.shield = SHIELD_T; return true; }
  return false;
}

// ---------- crystals in flight ----------
export const G_CRYSTAL = 4.5;   // light gravity: cross-room throws carry
// One step of a thrown crystal with the magnetic pull to the core. p, v:
// {x,y,z}; core {x,y,z,r}. Mutates p and v.
export function stepThrow(p, v, core, dt) {
  const dx = core.x - p.x, dy = core.y - p.y, dz = core.z - p.z, d = Math.hypot(dx, dy, dz);
  const sp = Math.hypot(v.x, v.y, v.z);
  let pull = 0;
  if (d > 1e-3 && sp > 0.6) {
    const cos = (dx * v.x + dy * v.y + dz * v.z) / (d * sp);
    // within ~40 degrees of the core, heading for the wall: steer in, harder when close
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

// Points: a crystal is worth 10, +5 for each delivery in a row (up to +30),
// +5 for a long throw.
export const crystalPoints = (streak, longShot) => 10 + 5 * Math.min(6, Math.max(0, streak - 1)) + (longShot ? 5 : 0);

// A wave's plan: crystals, cracking, rafts, bubbles, golden heart.
export function planWave(wave, lives) {
  return {
    crystals: wave <= 1 ? 2 : Math.min(4, 2 + Math.floor((wave - 1) / 2)),
    cracking: wave >= 2,
    rafts: wave >= 3 ? Math.min(2, 1 + Math.floor((wave - 3) / 3)) : 0,
    bubbles: wave >= 3,
    golden: wave % 3 === 0 && lives < LIVES,
    fillers: wave <= 1 ? 3 : 4,
  };
}

export function readHigh(store) { try { return Math.max(0, parseInt(store?.getItem(HIGH_KEY) ?? '0', 10) || 0); } catch { return 0; } }
export function saveHigh(store, score) {
  const best = readHigh(store);
  if (score <= best) return false;
  try { store?.setItem(HIGH_KEY, String(score)); } catch { /* private mode */ }
  return true;
}

// A raft's back-and-forth path between two stones, over open lava: it
// docks next to each (gap 0.15) so you can step on and off. Returns
// {ax, az, bx, bz} or null if no pair has a clear run.
export function raftPath(stones, poly, furniture = [], rand = Math.random) {
  const ids = stones.map((s, i) => i).filter(i => stones[i].on !== false && stones[i].role !== 'raft');
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < 60; k++) {
    const i = ids[Math.floor(rand() * ids.length)], j = ids[Math.floor(rand() * ids.length)];
    if (i === j || i === undefined || j === undefined) continue;
    const a = stones[i], b = stones[j], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d < 1.0 || d > 2.6) continue;
    const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
    const A = { x: a.x + ux * (a.r + RAFT_R + 0.12), z: a.z + uz * (a.r + RAFT_R + 0.12) };
    const B = { x: b.x - ux * (b.r + RAFT_R + 0.15), z: b.z - uz * (b.r + RAFT_R + 0.15) };
    const run = Math.hypot(B.x - A.x, B.z - A.z);
    if (run < 0.25) continue;
    let ok = true;
    for (let t = 0; t <= 1.001 && ok; t += 0.1) {
      const x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
      if (edgeDist(x, z, poly) < RAFT_R * 0.8) ok = false;
      for (const f of furniture) if (furnDist(x, z, f) < RAFT_R + FURN_PAD) ok = false;
      for (const m of ids) if (m !== i && m !== j && Math.hypot(x - stones[m].x, z - stones[m].z) < stones[m].r + RAFT_R + 0.06) ok = false;
    }
    if (!ok) continue;
    const score = run + rand() * 0.3;
    if (score > bestScore) { bestScore = score; best = { ax: A.x, az: A.z, bx: B.x, bz: B.z, from: i, to: j }; }
  }
  if (best) return best;
  // no pair of stones with open lava between them: the raft ferries from a
  // stone out to a new little island across the lava
  for (let k = 0; k < 120; k++) {
    const i = ids[Math.floor(rand() * ids.length)]; if (i === undefined) break;
    const a = stones[i], ang = rand() * Math.PI * 2, ux = Math.cos(ang), uz = Math.sin(ang);
    const run = 0.3 + rand() * 0.5, r = STONE_R0 + rand() * (STONE_R1 - STONE_R0);
    const A = { x: a.x + ux * (a.r + RAFT_R + 0.12), z: a.z + uz * (a.r + RAFT_R + 0.12) };
    const B = { x: A.x + ux * run, z: A.z + uz * run };
    const island = { x: B.x + ux * (RAFT_R + 0.12 + r), z: B.z + uz * (RAFT_R + 0.12 + r), r };
    if (!fits(island, stones, poly, furniture)) continue;
    let ok = true;
    for (let t = 0; t <= 1.001 && ok; t += 0.1) {
      const x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
      if (edgeDist(x, z, poly) < RAFT_R * 0.8) ok = false;
      for (const f of furniture) if (furnDist(x, z, f) < RAFT_R + FURN_PAD) ok = false;
      for (const m of ids) if (m !== i && Math.hypot(x - stones[m].x, z - stones[m].z) < stones[m].r + RAFT_R + 0.06) ok = false;
      if (Math.hypot(x - island.x, z - island.z) < island.r + RAFT_R + 0.06) ok = false;
    }
    if (ok) return { ax: A.x, az: A.z, bx: B.x, bz: B.z, from: i, to: -1, island };
  }
  return null;
}

// When there is no room for a ferry, a path stone becomes a gliding raft
// instead: it drifts back and forth across its spot, as far as it can go
// without bumping anything, and never drifts more than a short hop (MAX_GAP
// + 0.12) from the stones it joined. Returns {ax, az, bx, bz} or null.
export function raftSwing(stones, i, poly, furniture = [], rand = Math.random) {
  const s = stones[i], nb = [];
  for (let j = 0; j < stones.length; j++) if (j !== i && stones[j].on !== false && gap(s, stones[j]) <= MAX_GAP) nb.push(j);
  const ok = (x, z) => {
    const c = { x, z, r: s.r };
    if (!fits(c, stones, poly, furniture, i)) return false;
    for (const j of nb) if (gap(c, stones[j]) > MAX_GAP + 0.12) return false;
    return true;
  };
  let best = null;
  for (let k = 0; k < 16; k++) {
    const a = rand() * Math.PI, ux = Math.cos(a), uz = Math.sin(a);
    for (let A = 0.45; A >= 0.18; A -= 0.03) {
      let good = true;
      for (const t of [-1, -0.5, 0.5, 1]) if (!ok(s.x + ux * A * t, s.z + uz * A * t)) { good = false; break; }
      if (good) { if (!best || A > best.A) best = { A, ax: s.x - ux * A, az: s.z - uz * A, bx: s.x + ux * A, bz: s.z + uz * A }; break; }
    }
  }
  return best;
}
