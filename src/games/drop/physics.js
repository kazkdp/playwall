// Terrarium Drop: the fruit ladder and a small position-based sphere solver.
// Pure JavaScript (no three.js), so it is unit tested in tests/drop-physics.test.js.
// Custom on purpose: Havok is off in this project (docs/SDK.md) and the bowl
// only needs spheres in a cylinder, so a few dozen spheres are solved here
// directly, with no per-frame allocation.
//
// Coordinates are bowl-local: the bowl's axis is x = z = 0, the inside of its
// floor (the trapdoor) is y = 0 and the rim is y = height. +z points at the
// player (the same way as the wall's +z), +y is up.

// The 9-tier merge ladder (Kas's spec): radius in metres, points for making one.
export const TIERS = [
  { name: 'blueberry',   r: 0.028, pts: 2 },
  { name: 'cherry',      r: 0.036, pts: 4 },
  { name: 'kiwi',        r: 0.045, pts: 8 },
  { name: 'lemon',       r: 0.055, pts: 16 },
  { name: 'orange',      r: 0.067, pts: 32 },
  { name: 'peach',       r: 0.080, pts: 64 },
  { name: 'dragonfruit', r: 0.095, pts: 128 },
  { name: 'coconut',     r: 0.112, pts: 256 },
  { name: 'watermelon',  r: 0.132, pts: 512 },
];
export const TOP_TIER = TIERS.length - 1;        // 8 = the Giant Watermelon (tiers are 0-based in code)
export const FINALE_PTS = 1000;                  // two Giant Watermelons meeting
export const STAR_R = 0.038;                     // the Rainbow Star wildcard
export const GRAVITY = -4.5;                     // a slightly floaty, bouncy toy feel
export const SUBSTEPS = 5;
export const CHAIN_WINDOW = 1.2;
export const MERGE_SLOP = 0.003;                 // fruit resting this close count as touching
export const MAX_SPEED = 2.2;                    // corrections never fling a fruit faster than this
export const MAX_CHAIN_BONUS = 4;
export const RESTITUTION = 0.18;                 // bouncy fruit, but they settle
export const FRICTION = 0.02;
export const CONTACT_DAMP = 0.975;                // chain multiplier cap                 // a merge this soon after the last one is a chain
// Only the small five are ever handed to the player, smaller ones more often.
export const SPAWN_WEIGHTS = [0.27, 0.25, 0.2, 0.16, 0.12];

export function pickSpawnTier(rnd = Math.random) {
  let u = rnd();
  for (let i = 0; i < SPAWN_WEIGHTS.length; i++) { u -= SPAWN_WEIGHTS[i]; if (u <= 0) return i; }
  return SPAWN_WEIGHTS.length - 1;
}

// Score for a merge that made `tier`, in a chain of `chain` merges.
export const mergePoints = (tier, chain = 1) => TIERS[tier].pts * Math.min(MAX_CHAIN_BONUS, Math.max(1, chain));

// Where a fruit held over the bowl may be: its centre inside the glass with 1 cm to spare.
export function clampToBowl(x, z, r, bowlR, out) {
  const lim = Math.max(0, bowlR - r - 0.01), d = Math.hypot(x, z);
  if (d > lim && d > 1e-9) { out.x = x * lim / d; out.z = z * lim / d; } else { out.x = x; out.z = z; }
  return out;
}

// Height a fruit of radius r dropped at (x, z) would come to rest on, roughly
// (the top of whatever is under it, or the bowl floor): for the plumb line.
export function landingY(bodies, x, z, r) {
  let y = r;
  for (const b of bodies) {
    if (!b.alive || b.held || b.out) continue;
    const rr = b.r * b.grow + r, dx = b.x - x, dz = b.z - z, d2 = dx * dx + dz * dz;
    if (d2 >= rr * rr) continue;
    y = Math.max(y, b.y + Math.sqrt(rr * rr - d2));
  }
  return y;
}

let nextId = 1;

// The solver. opts: {radius, height}. Bodies are plain objects so the game
// can read and nudge them; the solver never allocates per frame.
export function createSolver({ radius = 0.24, height = 0.5 } = {}) {
  const S = {
    radius, height,
    bodies: [],
    open: false,        // the trapdoor is open: fruits fall through onto the floor
    floorY: -1,         // the real floor, bowl-local (only used while open)
    room: null,         // {x0, x1, z0, z1} bowl-local: where dumped fruit may roll
    pushers: [],        // kinematic spheres (fingertips stirring the bowl): {x, y, z, r, on}
    merges: [],         // filled by step(): pairs of same-tier bodies that touched
    stars: [],          // filled by step(): {star, fruit} the wildcard touched first
    hits: [],           // filled by step(): {b, k} hard landings (for the boop sounds)
    add(tier, x, y, z, o = {}) {
      const r = o.star ? STAR_R : TIERS[tier].r;
      const b = {
        id: nextId++, tier, star: !!o.star, r, grow: o.grow ?? 1, m: r * r * r,
        x, y, z, px: x, py: y, pz: z, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0,
        age: 0, alive: true, held: false, out: false, onFloor: false, floorT: 0,
        speed: 0, still: 0, merging: false, spin: 0, touch: 0,
      };
      S.bodies.push(b);
      return b;
    },
    remove(b) { b.alive = false; },
    // drop dead bodies (call once per frame after handling events)
    sweep() {
      let j = 0;
      for (let i = 0; i < S.bodies.length; i++) if (S.bodies[i].alive) S.bodies[j++] = S.bodies[i];
      S.bodies.length = j;
    },
    clear() { S.bodies.length = 0; },
    step(dt) {
      S.merges.length = 0; S.stars.length = 0; S.hits.length = 0;
      if (dt <= 0) return;
      const h = Math.min(dt, 1 / 30) / SUBSTEPS, B = S.bodies;
      for (let s = 0; s < SUBSTEPS; s++) {
        // integrate
        for (const b of B) {
          if (!b.alive || b.held) continue;
          b.vy += GRAVITY * h;
          b.px = b.x; b.py = b.y; b.pz = b.z;
          b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
        }
        // sphere against sphere
        for (let i = 0; i < B.length; i++) {
          const a = B[i];
          if (!a.alive || a.held) continue;
          for (let j = i + 1; j < B.length; j++) {
            const b = B[j];
            if (!b.alive || b.held || a.out !== b.out) continue;
            const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
            const ra = a.r * a.grow, rb = b.r * b.grow, rr = ra + rb, d2 = dx * dx + dy * dy + dz * dz;
            const touching = d2 < (rr + MERGE_SLOP) * (rr + MERGE_SLOP);
            if (!touching) continue;
            if (!S.open && !a.out) {
              // the wildcard upgrades the first fruit it touches
              if (a.star !== b.star && !a.merging && !b.merging) {
                const star = a.star ? a : b, fruit = a.star ? b : a;
                star.merging = fruit.merging = true;
                S.stars.push({ star, fruit });
                continue;
              }
              // two of the same fruit: merge (the game makes the next one up)
              if (!a.star && a.tier === b.tier && !a.merging && !b.merging && a.age > 0.05 && b.age > 0.05) {
                a.merging = b.merging = true;
                S.merges.push(a, b);
                continue;
              }
            }
            if (d2 >= rr * rr) continue;
            const d = Math.sqrt(d2) || 1e-6, pen = rr - d;
            const nx = d2 > 1e-12 ? dx / d : 0, ny = d2 > 1e-12 ? dy / d : 1, nz = d2 > 1e-12 ? dz / d : 0;
            const wa = 1 / a.m, wb = 1 / b.m, k = pen / (wa + wb);
            // positions: push apart (this adds no speed, so spawning overlaps never fling)
            a.x -= nx * k * wa; a.y -= ny * k * wa; a.z -= nz * k * wa;
            b.x += nx * k * wb; b.y += ny * k * wb; b.z += nz * k * wb;
            // velocities: an impulse only when they move into each other
            const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
            a.touch = b.touch = 1;
            if (vn < 0) {
              const e = vn < -0.8 ? RESTITUTION : 0, j = -(1 + e) * vn / (wa + wb);
              a.vx -= nx * j * wa; a.vy -= ny * j * wa; a.vz -= nz * j * wa;
              b.vx += nx * j * wb; b.vy += ny * j * wb; b.vz += nz * j * wb;
              // a little friction between them
              const tx = (b.vx - a.vx) * FRICTION, ty = (b.vy - a.vy) * FRICTION, tz = (b.vz - a.vz) * FRICTION;
              a.vx += tx * wa / (wa + wb); a.vy += ty * wa / (wa + wb); a.vz += tz * wa / (wa + wb);
              b.vx -= tx * wb / (wa + wb); b.vy -= ty * wb / (wa + wb); b.vz -= tz * wb / (wa + wb);
            }
          }
        }
        // fingertips stirring the bowl push fruit, nothing pushes them
        for (const p of S.pushers) {
          if (!p.on) continue;
          for (const b of B) {
            if (!b.alive || b.held || b.out) continue;
            const dx = b.x - p.x, dy = b.y - p.y, dz = b.z - p.z, rr = b.r * b.grow + p.r, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= rr * rr || d2 < 1e-12) continue;
            const d = Math.sqrt(d2), k = (rr - d) / d;
            b.x += dx * k; b.y += dy * k; b.z += dz * k;
            // a finger moving through gives the fruit a gentle shove
            const kv = Math.min(0.6, (rr - d) / h * 0.3) / d;
            b.vx += dx * kv; b.vy += dy * kv; b.vz += dz * kv;
          }
        }
        // the glass, the trapdoor and (while it is open) the real floor
        const R = S.radius;
        for (const b of B) {
          if (!b.alive || b.held) continue;
          const r = b.r * b.grow;
          if (!b.out) {
            const lim = R - r, d = Math.hypot(b.x, b.z);
            if (d > lim && d > 1e-9) {
              const nx = b.x / d, nz = b.z / d, vn = b.vx * nx + b.vz * nz;
              b.x = nx * lim; b.z = nz * lim;
              if (vn > 0) { b.vx -= nx * vn * 1.25; b.vz -= nz * vn * 1.25; }
            }
            if (!S.open) {
              if (b.y < r) {
                b.y = r; b.touch = 1;
                if (b.vy < 0) { if (b.vy < -0.9) S.hits.push(b); b.vy = b.vy < -0.6 ? -b.vy * 0.28 : 0; b.vx *= 0.995; b.vz *= 0.995; }
              }
            } else if (b.y < -r) {
              // out through the trapdoor: it rolls away from under the bowl
              b.out = true;
              const a = Math.atan2(b.z, b.x) + (Math.random() - 0.5) * 0.8, sp = 0.35 + Math.random() * 0.4;
              b.vx += Math.cos(a) * sp; b.vz += Math.sin(a) * sp;
            }
          }
          if (b.out) {
            const fy = S.floorY + r;
            if (b.y < fy) {
              b.y = fy; b.onFloor = true;
              if (b.vy < 0) { b.vy = b.vy < -0.5 ? -b.vy * 0.42 : 0; if (b.vy > 0.5) S.hits.push(b); }
              const f = Math.exp(-1.6 * h); b.vx *= f; b.vz *= f;
            }
            const Rm = S.room;
            if (Rm) {
              if (b.x < Rm.x0 + r) { b.x = Rm.x0 + r; b.vx = Math.abs(b.vx) * 0.4; } else if (b.x > Rm.x1 - r) { b.x = Rm.x1 - r; b.vx = -Math.abs(b.vx) * 0.4; }
              if (b.z < Rm.z0 + r) { b.z = Rm.z0 + r; b.vz = Math.abs(b.vz) * 0.4; } else if (b.z > Rm.z1 - r) { b.z = Rm.z1 - r; b.vz = -Math.abs(b.vz) * 0.4; }
            }
          }
        }
        // damping, and a speed limit
        for (const b of B) {
          if (!b.alive || b.held) continue;
          // resting contacts lose a little speed every sub-step, so piles settle without jitter
          const f = b.touch ? CONTACT_DAMP : 0.9985; b.vx *= f; b.vy *= f; b.vz *= f; b.touch = 0;
          const sp = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz;
          if (sp > MAX_SPEED * MAX_SPEED) { const k = MAX_SPEED / Math.sqrt(sp); b.vx *= k; b.vy *= k; b.vz *= k; }
        }
      }
      for (const b of B) {
        if (!b.alive) continue;
        b.age += dt;
        b.speed = Math.hypot(b.vx, b.vy, b.vz);
        b.still = b.speed < 0.08 ? b.still + dt : 0;
        if (b.out && b.onFloor) b.floorT += dt;
        // spin with the sideways motion (visual)
        b.spin += (b.vx - b.vz) * dt / Math.max(0.02, b.r) * 0.6;
      }
    },
  };
  return S;
}

// Overflow: a settled fruit (dropped more than 1.5 s ago) whose centre is
// above the rim. Returns the highest such fruit, or null.
export function overflowing(bodies, height, minAge = 1.5) {
  let worst = null;
  for (const b of bodies) {
    if (!b.alive || b.held || b.out || b.star || b.age < minAge) continue;
    if (b.y > height && (!worst || b.y > worst.y)) worst = b;
  }
  return worst;
}
