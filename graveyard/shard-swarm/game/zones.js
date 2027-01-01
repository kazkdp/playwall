// Crystal Rush zones, palettes, musical groove descriptors, streak tiers,
// and zero-allocation swept collision / aim-assist math helpers.
// Pure JS (no DOM/WebGL dependencies) so unit tests can verify physics & progression directly.

export const ZONE_DURATION = 45.0; // seconds between Giant Crystal Gates
export const SLOWMO_DURATION = 5.0; // seconds of Golden Prism slow-motion
export const SLOWMO_SPEED_SCALE = 0.40; // tunnel glides at 40% during slow-mo
export const BASE_TUNNEL_SPEED = 4.6; // m/s base tunnel glide speed
export const MAX_CYCLE_SPEED_MULT = 1.45; // smooth tempo cap after multiple loops

export const ZONES = [
  {
    id: 'ice-cyan',
    name: 'Ice Cyan',
    accent: 0x00f0ff,
    secondary: 0x62f7ff,
    voidTop: 0x041320,
    voidBot: 0x02070d,
    ribBase: 0x121b26,
    ribEdge: 0x264860,
    glassTint: 0x8ef7ff,
    archScaleX: 1.0,
    archScaleY: 1.0,
    archCant: 0.0,
    bpm: 118,
    bassNotes: [55.0, 55.0, 65.41, 55.0, 73.42, 73.42, 65.41, 49.0], // A1 driving synthwave
    arpNotes: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63],
  },
  {
    id: 'hot-magenta',
    name: 'Hot Magenta',
    accent: 0xff2a85,
    secondary: 0xff78b7,
    voidTop: 0x1b0614,
    voidBot: 0x080209,
    ribBase: 0x1c121d,
    ribEdge: 0x522140,
    glassTint: 0xffa3cf,
    archScaleX: 0.96,
    archScaleY: 1.04,
    archCant: 0.06,
    bpm: 122,
    bassNotes: [65.41, 65.41, 77.78, 65.41, 87.31, 87.31, 77.78, 58.27], // C2 minor pulse
    arpNotes: [261.63, 311.13, 392.0, 466.16, 523.25, 466.16, 392.0, 311.13],
  },
  {
    id: 'solar-gold',
    name: 'Solar Gold',
    accent: 0xffb800,
    secondary: 0xffe073,
    voidTop: 0x1b1204,
    voidBot: 0x090602,
    ribBase: 0x1e1912,
    ribEdge: 0x594218,
    glassTint: 0xffe296,
    archScaleX: 1.04,
    archScaleY: 0.96,
    archCant: -0.05,
    bpm: 126,
    bassNotes: [73.42, 73.42, 87.31, 73.42, 98.0, 98.0, 87.31, 65.41], // D2 heroic synth
    arpNotes: [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23],
  },
  {
    id: 'deep-violet',
    name: 'Deep Violet',
    accent: 0x9d4edd,
    secondary: 0xc996ff,
    voidTop: 0x100720,
    voidBot: 0x05020d,
    ribBase: 0x161224,
    ribEdge: 0x412866,
    glassTint: 0xd5b3ff,
    archScaleX: 0.98,
    archScaleY: 1.02,
    archCant: 0.08,
    bpm: 130,
    bassNotes: [61.74, 61.74, 73.42, 61.74, 82.41, 82.41, 73.42, 55.0], // B1 electric rush
    arpNotes: [246.94, 293.66, 369.99, 440.0, 493.88, 440.0, 369.99, 293.66],
  },
];

// Pentatonic glass-harp scale (C5..E7) for streak crystals & cascades
export const CRYSTAL_PENTA = [
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0,
];

/**
 * Multi-orb count from consecutive crystal smashes:
 * 0-2 -> 1 orb, 3-6 -> 3-orb fan, 7+ -> 5-orb starburst
 */
export function orbCountForStreak(streak) {
  if (streak >= 7) return 5;
  if (streak >= 3) return 3;
  return 1;
}

/**
 * Effective zone speed multiplier (gentle tempo escalation per 4-zone loop).
 */
export function tunnelSpeedForZone(zoneIndex) {
  const cycle = Math.floor(zoneIndex / ZONES.length);
  const mult = Math.min(MAX_CYCLE_SPEED_MULT, 1.0 + cycle * 0.10 + (zoneIndex % ZONES.length) * 0.03);
  return BASE_TUNNEL_SPEED * mult;
}

/**
 * Effective BPM for the current zone & cycle loop.
 */
export function bpmForZone(zoneIndex) {
  const z = ZONES[zoneIndex % ZONES.length];
  const cycle = Math.floor(zoneIndex / ZONES.length);
  return Math.min(150, z.bpm + cycle * 5);
}

/**
 * Closest point on 3D segment AB to point P, written into `out` (zero allocation).
 * Returns parameter t in [0, 1].
 */
export function closestPointOnSeg(ax, ay, az, bx, by, bz, px, py, pz, out) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (abLenSq > 1e-8) {
    t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / abLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  out.x = ax + abx * t;
  out.y = ay + aby * t;
  out.z = az + abz * t;
  return t;
}

const _segOut = { x: 0, y: 0, z: 0 };

/**
 * Swept segment-to-sphere intersection test (zero allocation).
 */
export function segmentSphereHit(ax, ay, az, bx, by, bz, cx, cy, cz, radius) {
  closestPointOnSeg(ax, ay, az, bx, by, bz, cx, cy, cz, _segOut);
  const dx = _segOut.x - cx;
  const dy = _segOut.y - cy;
  const dz = _segOut.z - cz;
  return (dx * dx + dy * dy + dz * dz) <= radius * radius;
}

/**
 * Swept segment-to-oriented-box (rotation around Z only — covers panes, sliding doors, windmill blades).
 * Transforms endpoints A & B into the box's local XY frame and checks sphere-swept slab intersection.
 */
export function segmentZBoxHit(ax, ay, az, bx, by, bz, cx, cy, cz, hx, hy, hz, rotZ, radius, hitOut = null) {
  const cos = rotZ !== 0 ? Math.cos(-rotZ) : 1;
  const sin = rotZ !== 0 ? Math.sin(-rotZ) : 0;

  const dax = ax - cx;
  const day = ay - cy;
  const lax = dax * cos - day * sin;
  const lay = dax * sin + day * cos;
  const laz = az - cz;

  const dbx = bx - cx;
  const dby = by - cy;
  const lbx = dbx * cos - dby * sin;
  const lby = dbx * sin + dby * cos;
  const lbz = bz - cz;

  // Slab intersection against expanded AABB (hx+r, hy+r, hz+r)
  const ex = hx + radius;
  const ey = hy + radius;
  const ez = hz + radius;

  let tMin = 0;
  let tMax = 1;

  // X slab
  const dx = lbx - lax;
  if (Math.abs(dx) < 1e-8) {
    if (lax < -ex || lax > ex) return false;
  } else {
    let t1 = (-ex - lax) / dx;
    let t2 = (ex - lax) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  // Y slab
  const dy = lby - lay;
  if (Math.abs(dy) < 1e-8) {
    if (lay < -ey || lay > ey) return false;
  } else {
    let t1 = (-ey - lay) / dy;
    let t2 = (ey - lay) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  // Z slab
  const dz = lbz - laz;
  if (Math.abs(dz) < 1e-8) {
    if (laz < -ez || laz > ez) return false;
  } else {
    let t1 = (-ez - laz) / dz;
    let t2 = (ez - laz) / dz;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  if (tMax < 0 || tMin > 1) return false;

  if (hitOut) {
    const tHit = Math.max(0, Math.min(1, tMin));
    const lx = lax + dx * tHit;
    const ly = lay + dy * tHit;
    const u = hx > 1e-4 ? Math.max(-0.46, Math.min(0.46, lx / (hx * 2))) : 0;
    const v = hy > 1e-4 ? Math.max(-0.46, Math.min(0.46, ly / (hy * 2))) : 0;
    hitOut.u = u;
    hitOut.v = v;
    hitOut.x = ax + (bx - ax) * tHit;
    hitOut.y = ay + (by - ay) * tHit;
    hitOut.z = az + (bz - az) * tHit;
  }

  return true;
}

/**
 * Generous crystal/switch/gate/breacher magnetism: blends a unit firing ray toward the highest-priority
 * approaching target inside a forward cone, writing normalized aim direction into `out`.
 * Optionally writes the locked target's (x, y, z, priority) into `lockedOut` with zero allocations.
 */
export function computeMagnetAim(ox, oy, oz, dx, dy, dz, targets, out, {
  maxAngleCos = 0.72,
  blend = 0.78,
  maxDist = 18.0,
  lockedOut = null, intercept = null, orbSpeed = 0,
} = {}) {
  let bestScore = -1e9;
  let bestTx = 0;
  let bestTy = 0;
  let bestTz = 0;
  let bestPx = 0;
  let bestPy = 0;
  let bestPz = 0;
  let bestPrio = 0;
  let found = null;

  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (!t.active) continue;
    // Assist toward targets ahead of the palm/origin (including breached room cubes!)
    const vx = t.x - ox;
    const vy = t.y - oy;
    const vz = t.z - oz;
    if (vz >= -0.05) continue;
    const distSq = vx * vx + vy * vy + vz * vz;
    if (distSq < 0.025 || distSq > maxDist * maxDist) continue;
    const invDist = 1 / Math.sqrt(distSq);
    const nx = vx * invDist;
    const ny = vy * invDist;
    const nz = vz * invDist;
    const dot = nx * dx + ny * dy + nz * dz;
    if (dot < maxAngleCos) continue;

    // Priority weight: golden cubes, breached room cubes, keystones, crystals, switches > gate > glass
    const priority = t.priority ?? 1.0;
    const proxBonus = 1.0 / (1.0 + Math.sqrt(distSq) * 0.22);
    const score = dot * 2.4 + priority * 0.75 + proxBonus * 0.55;
    if (score > bestScore) {
      bestScore = score;
      bestTx = nx;
      bestTy = ny;
      bestTz = nz;
      bestPx = t.x;
      bestPy = t.y;
      bestPz = t.z;
      bestPrio = priority;
      found = t;
    }
  }

  if (!found) {
    out.x = dx;
    out.y = dy;
    out.z = dz;
    if (lockedOut) lockedOut.active = false;
    return false;
  }

  if (lockedOut) {
    lockedOut.active = true;
    lockedOut.x = bestPx;
    lockedOut.y = bestPy;
    lockedOut.z = bestPz;
    lockedOut.priority = bestPrio;
  }

  // The reticle marks the current location. Launch towards the intercept.
  const dist = Math.hypot(bestPx-ox,bestPy-oy,bestPz-oz);
  if (intercept && intercept(found,dist,orbSpeed,out)) {
    const len = Math.hypot(out.x-ox,out.y-oy,out.z-oz) || 1;
    bestTx=(out.x-ox)/len;
    bestTy=(out.y-oy)/len;
    bestTz=(out.z-oz)/len;
  }
  const mx = dx * (1 - blend) + bestTx * blend;
  const my = dy * (1 - blend) + bestTy * blend;
  const mz = dz * (1 - blend) + bestTz * blend;
  const len = Math.hypot(mx, my, mz) || 1;
  out.x = mx / len;
  out.y = my / len;
  out.z = mz / len;
  return true;
}

// ---- Dual-Dimension Portal Breacher Constants & Pure Kinematics Helpers ----

export const BREACH_HANDOFF_Z = -0.32;  // hand off to wall-crossing pool just before front bevel hits z=0
export const BREACH_HOVER_LIFE = 3.5;   // seconds hovering gently in front of the wall before harmless dissolve
export const BREACH_FADE_WINDOW = 0.6;  // final shimmer scale-down duration
export const BREACH_MIN_Z = 0.30;       // comfortably in front of the frameless wall portal
export const BREACH_MAX_Z = 0.78;       // safely clear of the player's face, comfortably in arm's reach
export const BREACH_TOUCH_PAD = 0.085;  // generous force-free fingertip/palm touch radius pad

/**
 * Deterministic safe proscenium hover depth for a breached cube slot (spaces concurrent cubes cleanly).
 */
export function computeBreachTargetZ(slotIndex) {
  const frac = ((slotIndex * 0.37) % 1 + 1) % 1;
  return BREACH_MIN_Z + frac * (BREACH_MAX_Z - BREACH_MIN_Z);
}

/**
 * Smooth exponential braking & zero-G buoyant hover step for a breached cube in room space.
 * Guarantees cubes slow sharply once past z=0 and never lunge into the player's face.
 */
export function stepBreacherMotion(b, dt, PW, PH) {
  b.age += dt;
  if (b.z < 0.0) {
    // Emerging smoothly across the portal membrane
    b.z += b.vz * dt;
    b.vz *= Math.exp(-2.2 * dt);
  } else {
    // Exponential velocity braking + soft spring pull to safe proscenium pocket [BREACH_MIN_Z..BREACH_MAX_Z]
    const damp = Math.exp(-5.6 * dt);
    b.vz *= damp;
    const pull = (b.targetZ - b.z) * 3.2;
    b.z += (b.vz + pull) * dt;
    if (b.z > BREACH_MAX_Z + 0.06) {
      b.z = BREACH_MAX_Z + 0.06;
      if (b.vz > 0) b.vz = 0;
    }
  }
  // Gentle lateral containment inside wall width + comfortable chest-to-eye reach height
  const maxX = PW * 0.44;
  const minY = -PH * 0.28;
  const maxY = PH * 0.30;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.vx *= Math.exp(-4.5 * dt);
  b.vy *= Math.exp(-4.5 * dt);
  if (b.x < -maxX) { b.x = -maxX; b.vx = Math.abs(b.vx) * 0.3; }
  else if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * 0.3; }
  if (b.y < minY) { b.y = minY; b.vy = Math.abs(b.vy) * 0.3; }
  else if (b.y > maxY) { b.y = maxY; b.vy = -Math.abs(b.vy) * 0.3; }
}

/**
 * Force-free bare-hand / controller contact distance check against a breached cube.
 */
export function isHandTouchingCube(hx, hy, hz, cx, cy, cz, cubeRadius, pad = BREACH_TOUCH_PAD) {
  const dx = hx - cx;
  const dy = hy - cy;
  const dz = hz - cz;
  const r = cubeRadius + pad;
  return (dx * dx + dy * dy + dz * dz) <= r * r;
}

// ---- Progressive Late-Game Architectural Wave Unlocks & New-Record Logic ----

/**
 * Unlocked wave pattern IDs for a given zone index (0-based):
 * - Zone 1 (0): Core 6 patterns (0..5) + Optical Resonance Filaments
 * - Zone 2 (1): + Pattern 6 (Kinetic Iris Aperture)
 * - Zone 3 (2): + Pattern 7 (Glass Domino Colonnade)
 * - Zone 4+ (3+): + Pattern 8 (Counter-Phase Glass Vault)
 */
export function wavePatternPoolForZone(zoneIndex) {
  if (zoneIndex >= 3) return [0, 1, 2, 3, 4, 5, 6, 7, 8];
  if (zoneIndex === 2) return [0, 1, 2, 3, 4, 5, 6, 7];
  if (zoneIndex === 1) return [0, 1, 2, 3, 4, 5, 6];
  return [0, 1, 2, 3, 4, 5];
}

/**
 * Signature showcase pattern queued immediately after clearing a Giant Crystal Gate into a new zone.
 */
export function signaturePatternForZone(zoneIndex) {
  const z = zoneIndex % 4;
  if (z === 1) return 6; // Kinetic Iris Aperture
  if (z === 2) return 7; // Glass Domino Colonnade
  if (z === 3) return 8; // Counter-Phase Glass Vault
  return 6 + (Math.floor(zoneIndex / 4) % 3); // Deep cycles rotate showpieces
}

/**
 * Smooth breathing radial distance for the 4 Kinetic Iris Aperture glass shutters.
 */
export function computeIrisApertureOffset(baseDist, time, phase = 0) {
  const breath = 0.5 + 0.5 * Math.sin(time * 2.15 + phase);
  // Opens wide (1.42x) to invite a clean center snipe, then closes tight (0.72x)
  return baseDist * (0.72 + breath * 0.70);
}

/**
 * Once-per-session celebratory new-record trigger (requires an existing saved record >= 25m).
 */
export function shouldTriggerNewRecord(distance, initialBest, alreadyCelebrated) {
  return !alreadyCelebrated && initialBest >= 25 && distance > initialBest;
}

// ---- Kid-First Skill-Gated Onboarding, Invisible Comfort DDA & Crystal Energy Bar ----

export const MAX_ENERGY = 100;
export const GAMEOVER_PRISM_DELAY = 0.9; // brief calm settle beat before Play Again Prism rises
export const IDLE_DRAIN_DELAY = 10.0;    // seconds of zero hits before gentle unattended energy decay begins
export const IDLE_DRAIN_RATE = 3.2;      // energy/sec gentle decay if hands are put down completely

/**
 * Pure skill-gated complexity tier (0..7) designed for first-time kids:
 * - Tier 0: Warmup solo cubes ONLY until the child lands 4 cube smashes (~20-30s)
 * - Tier 1: Introduces ONE single wide glass pane at a time until 4 panes shattered
 * - Tier 2: Twin cubes & wide split two-pane windows until 18 total hits
 * - Tier 3: Pier Switch -> Blast Door with Optical Resonance Filaments (18+ hits & 110m+)
 * - Tier 4: Slow windmills, Keystone constellations & Giant Crystal Gate (34+ hits & 220m+)
 * - Tier 5: Zone 2+ Kinetic Iris Aperture (340m+ & zone >= 1)
 * - Tier 6: Zone 3+ Glass Domino Colonnade (480m+ & zone >= 2)
 * - Tier 7: Zone 4+ Counter-Phase Glass Vault (620m+ & zone >= 3)
 */
export function computeSkillTier(cubesSmashed, panesShattered, totalHits, distance, zoneIndex = 0) {
  if (cubesSmashed < 4) return 0;
  if (panesShattered < 4) return 1;
  if (totalHits < 18 || distance < 110) return 2;
  if (totalHits < 34 || distance < 220) return 3;
  if (distance < 340 || zoneIndex < 1) return 4;
  if (distance < 480 || zoneIndex < 2) return 5;
  if (distance < 620 || zoneIndex < 3) return 6;
  return 7;
}

/**
 * Pattern pool for a given skill tier (negative IDs are ultra-gentle warmup patterns):
 * -2: Solo glowing chamfered cube dead-center/gentle offset (zero glass)
 * -1: One single wide clean glass pane + friendly side cube
 *  0..8: Progressive architectural gallery waves
 */
export function patternPoolForSkillTier(tier, comfort = 1.0) {
  // Invisible comfort breather: if a child is struggling (low comfort), mix in extra friendly solo cubes
  if (tier <= 0) return [-2];
  if (tier === 1) return comfort < 0.55 ? [-2, -2, -1] : [-2, -1, -1];
  if (tier === 2) return comfort < 0.50 ? [-2, -1, 0, 5] : [-1, 0, 5];
  if (tier === 3) return comfort < 0.45 ? [-1, 0, 2, 5] : [0, 2, 5];
  if (tier === 4) return [0, 1, 2, 3, 4, 5];
  if (tier === 5) return [0, 1, 2, 3, 4, 5, 6];
  if (tier === 6) return [0, 1, 2, 3, 4, 5, 6, 7];
  return [0, 1, 2, 3, 4, 5, 6, 7, 8];
}

/**
 * Smooth tunnel glide speed driven by skill tier + invisible comfort slowdown (DDA).
 * Starts dreamy and slow (2.7 m/s) during warmup, eases down up to -26% when struggling.
 */
export function speedForSkillAndComfort(tier, zoneIndex, comfort = 1.0) {
  const baseByTier = [2.7, 3.1, 3.5, 3.9, 4.3, 4.6, 4.9, 5.2];
  const tierBase = baseByTier[Math.min(baseByTier.length - 1, Math.max(0, tier))];
  const zoneCap = tier >= 5 ? tunnelSpeedForZone(zoneIndex) : tierBase;
  const raw = Math.max(tierBase, zoneCap);
  const c = Math.max(0, Math.min(1, comfort));
  const comfortMult = 0.74 + c * 0.26;
  return raw * comfortMult;
}

/**
 * Wave spacing interval (seconds) — generous early & wider when comfort dips.
 */
export function waveCooldownForSkillAndComfort(tier, comfort = 1.0) {
  const base = tier <= 0 ? 2.75 : tier === 1 ? 2.55 : tier === 2 ? 2.35 : tier === 3 ? 2.15 : 1.92;
  const c = Math.max(0, Math.min(1, comfort));
  const comfortPad = 1.0 + (1.0 - c) * 0.35;
  return base * comfortPad;
}

/**
 * Invisible comfort DDA step: nudges smoothly up on hits, eases down on glass impacts.
 */
export function stepComfort(comfort, delta) {
  return Math.max(0.0, Math.min(1.0, comfort + delta));
}

/**
 * Forgiving-to-tense Crystal Energy drain per un-shattered glass hit:
 * - Tiers 0–1: -10 (~10 generous chances at the start!)
 * - Tiers 2–3: -15 (~7 chances)
 * - Tiers 4–5: -22 (~5 chances)
 * - Tiers 6+:  -30 (~3-4 hits in deep mastery)
 */
export function energyDrainForTier(tier) {
  if (tier <= 1) return 10;
  if (tier <= 3) return 15;
  if (tier <= 5) return 22;
  return 30;
}

/**
 * Forgiving post-hit invulnerability window (seconds) so multi-pane waves never double-drain.
 */
export function damageGraceForTier(tier) {
  if (tier <= 1) return 1.55;
  if (tier <= 3) return 1.35;
  return 1.15;
}

/**
 * Refill Crystal Energy cleanly on positive hits, clamped to [0, MAX_ENERGY].
 */
export function refillEnergy(energy, amount) {
  return Math.max(0, Math.min(MAX_ENERGY, energy + amount));
}

/**
 * Readable arcade scoring helper.
 */
export function pointsForSmash(type, orbCount = 1, fromRoom = false) {
  const mult = Math.max(1, orbCount);
  if (type === 'cube') return 100 * mult + (fromRoom ? 50 : 0);
  if (type === 'pane') return 50;
  if (type === 'domino') return 75;
  if (type === 'mechanism') return 250; // switch, keystone, iris core, domino trigger
  if (type === 'golden' || type === 'gate') return 500;
  return 50;
}



