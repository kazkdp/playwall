// Pure ballistic, slingshot tension, impact-damage, explosion, and star-mastery math for Slingshot Smash.
// Zero Three.js or DOM dependencies so Node unit tests verify all physics & scoring rules deterministically.

export const AMMO_TYPES = {
  iron: {
    id: 'iron',
    name: 'Iron Cannonball',
    radius: 0.056,
    density: 8.2,
    restitution: 0.24,
    friction: 0.55,
    speedMul: 1.0,
    damageMul: 1.50,
    blastRadius: 0,
    blastImpulse: 0,
    splitCount: 0,
  },
  split: {
    id: 'split',
    name: 'Tri-Split Cluster',
    radius: 0.052,
    density: 5.4,
    restitution: 0.36,
    friction: 0.45,
    speedMul: 1.08,
    damageMul: 1.05,
    blastRadius: 0,
    blastImpulse: 0,
    splitCount: 3,
  },
  blast: {
    id: 'blast',
    name: 'Fuse Bomb',
    radius: 0.056,
    density: 4.8,
    restitution: 0.20,
    friction: 0.60,
    speedMul: 0.94,
    damageMul: 1.15,
    // Surgical blast radius: punchy and tactile without trivially wiping whole multi-wing fortresses
    blastRadius: 0.62,
    blastImpulse: 7.2,
    splitCount: 0,
  },
};

export const MATERIAL_SPECS = {
  glass: {
    density: 1.35,
    friction: 0.42,
    restitution: 0.14,
    hp: 24,
    crackThreshold: 1.30,
    breakThreshold: 2.75,
    massResist: 0.65,
  },
  wood: {
    density: 1.95,
    friction: 0.68,
    restitution: 0.16,
    hp: 58,
    crackThreshold: 2.25,
    breakThreshold: 5.10,
    massResist: 1.0,
  },
  stone: {
    density: 4.2,
    friction: 0.78,
    restitution: 0.08,
    hp: 132,
    crackThreshold: 3.45,
    breakThreshold: 8.30,
    massResist: 1.65,
  },
  tnt: {
    density: 1.85,
    friction: 0.65,
    restitution: 0.18,
    hp: 20,
    crackThreshold: 1.25,
    breakThreshold: 2.40,
    massResist: 0.60,
    // Surgical powder keg radius (down from 1.05m so bombs catalyze localized collapses, not full wipes)
    blastRadius: 0.58,
    blastImpulse: 6.8,
  },
  crystal: {
    density: 2.1,
    friction: 0.62,
    restitution: 0.12,
    hp: 22,
    crackThreshold: 1.15,
    breakThreshold: 2.25,
    massResist: 0.55,
  },
  // ---- World 2-5 Tactile Physics Gadgets ----
  boulder: {
    density: 5.6,
    friction: 0.36,
    restitution: 0.14,
    hp: 260,
    crackThreshold: 5.8,
    breakThreshold: 12.5,
    massResist: 2.2,
  },
  glassLink: {
    density: 1.25,
    friction: 0.42,
    restitution: 0.12,
    hp: 12,
    crackThreshold: 0.85,
    breakThreshold: 1.65,
    massResist: 0.45,
  },
  pendulumWeight: {
    density: 6.0,
    friction: 0.65,
    restitution: 0.12,
    hp: 300,
    crackThreshold: 6.2,
    breakThreshold: 13.5,
    massResist: 2.5,
  },
  ricochet: {
    density: 8.0,
    friction: 0.10,
    restitution: 0.92,
    hp: 9999,
    crackThreshold: 99,
    breakThreshold: 99,
    massResist: 10.0,
    indestructible: true,
    isStatic: true,
  },
  ice: {
    density: 1.65,
    friction: 0.04,
    restitution: 0.12,
    hp: 34,
    crackThreshold: 1.85,
    breakThreshold: 4.0,
    massResist: 0.80,
  },
  swayPlatform: {
    density: 4.5,
    friction: 0.76,
    restitution: 0.10,
    hp: 9999,
    crackThreshold: 99,
    breakThreshold: 99,
    massResist: 10.0,
    indestructible: true,
    isKinematic: true,
  },
  cursedUrn: {
    density: 1.85,
    friction: 0.58,
    restitution: 0.14,
    hp: 18,
    crackThreshold: 1.10,
    breakThreshold: 2.05,
    massResist: 0.55,
    isHazard: true,
  },
  // ---- Hybrid Fort Kit (2026-12-10) ----
  // Soot-Imp targets: a firm bonk, a crush or a fall pops them (like the old crystals, a touch sturdier)
  imp: {
    density: 1.6, friction: 0.7, restitution: 0.18, hp: 24,
    crackThreshold: 1.2, breakThreshold: 2.4, massResist: 0.55, isTarget: true,
  },
  // Jelly Cube: any real knock starts the swell (game.js); it never breaks on its own
  jelly: {
    density: 1.1, friction: 0.9, restitution: 0.4, hp: 9999,
    crackThreshold: 0.9, breakThreshold: 99, massResist: 10.0,
  },
  // Firework Box: lacquered crate, goes off when hit or crushed
  firework: {
    density: 1.4, friction: 0.65, restitution: 0.16, hp: 18,
    crackThreshold: 1.1, breakThreshold: 2.3, massResist: 0.6,
  },
  // terracotta roof cap: shatters into tile shards
  roof: {
    density: 2.0, friction: 0.7, restitution: 0.1, hp: 46,
    crackThreshold: 2.1, breakThreshold: 4.6, massResist: 0.95,
  },
  // stone battlement crown: heavy
  battlement: {
    density: 3.6, friction: 0.8, restitution: 0.08, hp: 110,
    crackThreshold: 3.2, breakThreshold: 7.6, massResist: 1.5,
  },
  // slate spire: timber frame under slate shingles
  spire: {
    density: 1.8, friction: 0.7, restitution: 0.12, hp: 50,
    crackThreshold: 2.2, breakThreshold: 5.0, massResist: 1.0,
  },
};

export function clamp(x, min, max) {
  return x < min ? min : (x > max ? max : x);
}

/**
 * Clamps the vertical rail carriage height to stay comfortably inside the PlayWall frame
 * while tracking the player's eye height (headY - 0.34m).
 */
export function clampRailHeight(headLocalY, wallHeight, opts = {}) {
  const eyeOffset = opts.eyeOffset ?? 0.34;
  const minY = -wallHeight * (opts.minFrac ?? 0.34);
  const maxY = wallHeight * (opts.maxFrac ?? 0.16);
  const raw = Number.isFinite(headLocalY) ? headLocalY - eyeOffset : -wallHeight * 0.14;
  return clamp(raw, minY, maxY);
}

/**
 * Pseudo-haptic Control-Display gain mapping:
 * Up to ~42% draw, the leather cradle follows the hand 1:1. Beyond 42%, non-linear elastic
 * resistance makes the visual pouch subtly lag behind the real hand, creating a tangible
 * proprioceptive sensation of stretching a heavy rubber band across the room.
 */
export function computePseudoHapticPull(rawPull, opts = {}) {
  const maxHandPull = opts.maxHandPull ?? 0.84;
  const maxVisualPull = opts.maxVisualPull ?? 0.68;
  const resistStart = opts.resistStart ?? 0.42;

  const rx = Number.isFinite(rawPull?.x) ? rawPull.x : 0;
  const ry = Number.isFinite(rawPull?.y) ? rawPull.y : 0;
  const rz = Math.max(0, Number.isFinite(rawPull?.z) ? rawPull.z : 0);

  const rawDist = Math.hypot(rx, ry, rz);
  if (rawDist < 1e-6) {
    return {
      handPull: { x: 0, y: 0, z: 0 },
      visualPull: { x: 0, y: 0, z: 0 },
      lagDist: 0,
      strain: 0,
    };
  }

  const clampedHandDist = Math.min(rawDist, maxHandPull);
  const handRatio = clampedHandDist / maxHandPull;

  let visualNorm;
  if (handRatio <= resistStart) {
    visualNorm = handRatio * (maxHandPull / maxVisualPull);
    visualNorm = Math.min(visualNorm, handRatio / resistStart * resistStart);
  } else {
    const excess = (handRatio - resistStart) / (1 - resistStart);
    const resisted = Math.pow(excess, 0.72);
    visualNorm = resistStart + resisted * (1 - resistStart);
  }

  const visualDist = Math.min(maxVisualPull, visualNorm * maxVisualPull);
  const invRaw = 1 / rawDist;
  const nx = rx * invRaw;
  const ny = ry * invRaw;
  const nz = rz * invRaw;

  const handPull = { x: nx * clampedHandDist, y: ny * clampedHandDist, z: nz * clampedHandDist };
  const visualPull = { x: nx * visualDist, y: ny * visualDist, z: nz * visualDist };
  const lagDist = Math.max(0, clampedHandDist - visualDist);
  const strain = clamp((handRatio - resistStart) / (1 - resistStart), 0, 1);

  return { handPull, visualPull, lagDist, strain };
}

/**
 * Converts a 3D slingshot pull offset (in wall-local metres) into a clamped pull offset,
 * normalized tension [0..1], and launch velocity vector.
 */
export function computeSlingshotLaunch(pull, opts = {}) {
  const maxPull = opts.maxPull ?? 0.84;
  const minPull = opts.minPull ?? 0.065;
  const maxSpeed = opts.maxSpeed ?? 13.4;
  const speedMul = opts.speedMul ?? 1.0;
  const loftBias = opts.loftBias ?? 0.11;

  let px = Number.isFinite(pull?.x) ? pull.x : 0;
  let py = Number.isFinite(pull?.y) ? pull.y : 0;
  let pz = Math.max(0, Number.isFinite(pull?.z) ? pull.z : 0);

  const rawDist = Math.hypot(px, py, pz);
  if (rawDist > maxPull && rawDist > 1e-6) {
    const k = maxPull / rawDist;
    px *= k;
    py *= k;
    pz *= k;
  }

  const dist = Math.hypot(px, py, pz);
  const clampedPull = { x: px, y: py, z: pz };

  if (dist < minPull) {
    return {
      canFire: false,
      tension: clamp(dist / maxPull, 0, 1),
      pullDistance: dist,
      clampedPull,
      speed: 0,
      velocity: { x: 0, y: 0, z: 0 },
    };
  }

  const tNorm = clamp((dist - minPull) / (maxPull - minPull), 0, 1);
  const power = Math.pow(tNorm, 0.84);
  const speed = (3.6 + power * (maxSpeed - 3.6)) * speedMul;

  let dx = -px / dist;
  let dy = (-py / dist) + loftBias * (0.40 + 0.60 * tNorm);
  let dz = -pz / dist;
  if (dz > -0.34) dz = -0.34;
  const dLen = Math.hypot(dx, dy, dz) || 1;
  dx /= dLen;
  dy /= dLen;
  dz /= dLen;

  return {
    canFire: true,
    tension: clamp(dist / maxPull, 0, 1),
    pullDistance: dist,
    clampedPull,
    speed,
    velocity: {
      x: dx * speed,
      y: dy * speed,
      z: dz * speed,
    },
  };
}

/**
 * Samples a 3D ballistic parabola under gravity for the dotted aiming arc.
 */
export function sampleTrajectoryArc(origin, velocity, opts = {}) {
  const gravity = opts.gravity ?? -9.81;
  const steps = opts.steps ?? 22;
  const dt = opts.dt ?? 0.032;
  const floorY = opts.floorY ?? -1.0;
  const maxDepthZ = opts.maxDepthZ ?? -3.6;

  const pts = [];
  for (let i = 1; i <= steps; i++) {
    const t = i * dt;
    const x = origin.x + velocity.x * t;
    const y = origin.y + velocity.y * t + 0.5 * gravity * t * t;
    const z = origin.z + velocity.z * t;
    pts.push({ x, y, z, t });
    if (y <= floorY || z <= maxDepthZ) break;
  }
  return pts;
}

/**
 * Finds the first fortress piece (or courtyard deck) intersected by the sampled aiming arc.
 */
export function findArcHitTarget(pts, boxes, floorY) {
  if (!pts || !pts.length) return null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (boxes) {
      for (let j = 0; j < boxes.length; j++) {
        const b = boxes[j];
        const hx = b.hx ?? b.hw ?? 0.05;
        const hy = b.hy ?? b.hh ?? 0.05;
        const hz = b.hz ?? b.hd ?? 0.05;
        if (
          Math.abs(p.x - b.x) <= hx + 0.045 &&
          Math.abs(p.y - b.y) <= hy + 0.045 &&
          Math.abs(p.z - b.z) <= hz + 0.045
        ) {
          return { x: p.x, y: p.y, z: b.z + hz + 0.014, index: i, hitType: 'block', material: b.material };
        }
      }
    }
    if (p.y <= floorY + 0.02) {
      return { x: p.x, y: floorY + 0.015, z: p.z, index: i, hitType: 'floor', material: 'stone' };
    }
  }
  return null;
}

/**
 * Computes three spread launch velocities when a Tri-Split Cluster Pod splits mid-flight.
 */
export function computeTriSplitVelocities(baseVel, spreadAngleRad = 0.16) {
  const speed = Math.hypot(baseVel.x, baseVel.y, baseVel.z) || 6.0;
  const dirX = baseVel.x / speed;
  const dirY = baseVel.y / speed;
  const dirZ = baseVel.z / speed;

  const xzLen = Math.hypot(dirX, dirZ) || 1;
  const rightX = -dirZ / xzLen;
  const rightZ = dirX / xzLen;

  const sinA = Math.sin(spreadAngleRad);
  const cosA = Math.cos(spreadAngleRad);

  const mk = (yawSign, pitchBoost) => {
    const vx = (dirX * cosA + rightX * sinA * yawSign) * speed * 1.06;
    const vy = (dirY + pitchBoost) * speed * 1.06;
    const vz = (dirZ * cosA + rightZ * sinA * yawSign) * speed * 1.06;
    return { x: vx, y: vy, z: vz };
  };

  return [
    mk(0, 0.045),
    mk(-1, -0.025),
    mk(1, -0.025),
  ];
}

/**
 * Evaluates structural impact damage from per-tick Havok velocity/angular-velocity deltas.
 */
export function evaluateImpactDamage(materialKey, currentHp, deltaSpeed, deltaAngSpeed = 0, damageMul = 1.0) {
  const spec = MATERIAL_SPECS[materialKey] ?? MATERIAL_SPECS.wood;
  if (spec.indestructible) {
    return {
      damaged: false,
      cracked: false,
      broken: false,
      damageDealt: 0,
      nextHp: currentHp,
      impactStrength: 0,
    };
  }

  const effectiveJolt = (deltaSpeed + deltaAngSpeed * 0.14) * damageMul;

  if (effectiveJolt < spec.crackThreshold) {
    return {
      damaged: false,
      cracked: currentHp < spec.hp * 0.65,
      broken: false,
      damageDealt: 0,
      nextHp: currentHp,
      impactStrength: 0,
    };
  }

  let damageDealt = (effectiveJolt - spec.crackThreshold * 0.55) * (16 / spec.massResist);
  if (effectiveJolt >= spec.breakThreshold) {
    damageDealt = Math.max(damageDealt, spec.hp * 0.72);
  }

  const nextHp = Math.max(0, currentHp - damageDealt);
  const broken = nextHp <= 0.001;
  const cracked = !broken && nextHp < spec.hp * 0.68;
  const impactStrength = clamp((effectiveJolt - spec.crackThreshold) / (spec.breakThreshold * 1.4), 0.12, 1.0);

  return {
    damaged: true,
    cracked,
    broken,
    damageDealt,
    nextHp,
    impactStrength,
  };
}

/**
 * Computes radial explosion impulse with tighter surgical falloff so bombs trigger
 * tactical collapses without effortlessly vaporizing distant towers.
 */
export function computeBlastImpulse(origin, targetPos, radius, maxImpulse, roomOutBias = 0.22) {
  const dx = targetPos.x - origin.x;
  const dy = targetPos.y - origin.y;
  const dz = targetPos.z - origin.z;
  const dist = Math.hypot(dx, dy, dz);

  if (dist >= radius || radius <= 1e-6) {
    return { affected: false, falloff: 0, impulse: { x: 0, y: 0, z: 0 }, damage: 0 };
  }

  const falloff = Math.pow(1 - dist / radius, 1.35);
  const invD = dist > 1e-4 ? 1 / dist : 0;
  let nx = dist > 1e-4 ? dx * invD : 0;
  let ny = dist > 1e-4 ? dy * invD : 1;
  let nz = dist > 1e-4 ? dz * invD : 1;

  ny += 0.50;
  nz += roomOutBias;
  const nLen = Math.hypot(nx, ny, nz) || 1;
  nx /= nLen;
  ny /= nLen;
  nz /= nLen;

  const mag = maxImpulse * falloff;
  return {
    affected: true,
    falloff,
    impulse: {
      x: nx * mag,
      y: ny * mag,
      z: nz * mag,
    },
    damage: 78 * falloff,
  };
}

/**
 * Counts the targets still standing: Soot-Imps (and the old crystal relics).
 */
export function countRemainingCrystals(blocks) {
  let left = 0;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if ((b.material === 'crystal' || b.material === 'imp') && !b.broken) left++;
  }
  return left;
}

/**
 * Counts intact Cursed Obsidian Hazard Urns in the current stage.
 */
export function countRemainingHazards(blocks) {
  let left = 0;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.material === 'cursedUrn' && !b.broken) left++;
  }
  return left;
}

/**
 * Computes 1-3 Gold Star mastery from remaining unused shots, par target, and cursed-urn restraint.
 * - 3 Stars: cleared at/under Par OR with 2+ shots spare (and zero cursed urns broken)
 * - 2 Stars: cleared with 1 shot spare (or 3-star shot efficiency minus 1 cursed urn penalty)
 * - 1 Star:  cleared on the final shot (minimum reward for shattering all Relics)
 */
export function computeStageStars({ unusedShots = 0, shotsFired = 1, parShots = 2, cursedBroken = 0 } = {}) {
  const safeUnused = Math.max(0, Math.floor(unusedShots));
  const safeFired = Math.max(1, Math.floor(shotsFired));
  const safePar = Math.max(1, Math.floor(parShots));
  const safeCursed = Math.max(0, Math.floor(cursedBroken));

  let baseStars = 1;
  if (safeUnused >= 2 || (safeUnused >= 1 && safeFired <= safePar)) {
    baseStars = 3;
  } else if (safeUnused >= 1 || safeFired <= safePar) {
    baseStars = 2;
  }
  return clamp(baseStars - safeCursed, 1, 3);
}
