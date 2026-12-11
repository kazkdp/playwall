// Pure ballistic, auto-height framing, slingshot tension, and swept segment-to-sphere
// collision math for Sky Rescue (zero Three.js or DOM dependencies).

export const LANE_Z_NEAR = -7.6;
export const LANE_Z_MID = -8.3;
export const LANE_Z_FAR = -9.1;
export const GRAVITY = -6.8; // Gentle arcade gravity tuned for snappy arcs across ~8.3 m

export const AMMO_TYPES = {
  berry: {
    id: 'berry',
    name: 'Seed Burr',
    radius: 0.056,
    hitBonus: 0.16,
    speedMul: 1.0,
    popCount: 5,
    airshipDamage: 1,
    blastRadius: 0,
    splitCount: 0,
    color: 0x7bc043,
    glow: 0xc6f07a,
  },
  split: {
    id: 'split',
    name: 'Triple Burr',
    radius: 0.054,
    hitBonus: 0.17,
    speedMul: 1.05,
    popCount: 4,
    airshipDamage: 1,
    blastRadius: 0,
    splitCount: 3,
    color: 0xff6bd6,
    glow: 0xffa8ec,
  },
  star: {
    id: 'star',
    name: 'Golden Burr',
    radius: 0.072,
    hitBonus: 0.24,
    speedMul: 0.96,
    popCount: 16,
    airshipDamage: 3,
    blastRadius: 1.45,
    splitCount: 0,
    color: 0xffc93b,
    glow: 0xfff3a1,
  },
};

export function clamp(x, min, max) {
  return x < min ? min : (x > max ? max : x);
}

/**
 * Clamps the vertical rail carriage height to stay comfortably inside the PlayWall frame
 * while tracking the player's eye height (headY - 0.34m).
 * Ported intact from src/games/slingshot/ballistics.js.
 */
export function clampRailHeight(headLocalY, wallHeight, opts = {}) {
  const eyeOffset = opts.eyeOffset ?? 0.34;
  const minY = -wallHeight * (opts.minFrac ?? 0.34);
  const maxY = wallHeight * (opts.maxFrac ?? 0.16);
  const raw = Number.isFinite(headLocalY) ? headLocalY - eyeOffset : -wallHeight * 0.14;
  return clamp(raw, minY, maxY);
}

/**
 * Anchors the active aerial engagement zone (balloon lift band, airship cruise altitude,
 * and window frustum clamps) relative to the slingshot's auto-adjusted railY so both kids
 * and adults always shoot comfortably straight ahead with clean margins inside the frame.
 */
export function computeVerticalFraming(railY, PH, floorY, PW = 1.45) {
  // Frustum span at the z = -8.3m theatre firing lane assuming viewer ~1.45 m in front of the wall.
  const viewerZ = 1.45;
  const laneScale = (viewerZ - LANE_Z_MID) / viewerZ; // ~6.72x
  const halfVisY = (PH * 0.5) * laneScale * 0.72;
  const halfVisX = (PW * 0.5) * laneScale * 0.72;
  const eyeY = railY + 0.34;

  // Push meadow ground lower so distant village domes sit peacefully below the open sky stage
  // Kas 2026-12-11: bring the play field down to the floor. The village meadow drops until it sits
  // at the bottom of the window (seen from the eye at the village depth), so the window is sky.
  const villageScale = (viewerZ + 9.4) / viewerZ;
  const meadowY = Math.min(floorY - 0.35, eyeY + (-PH * 0.5 - eyeY) * villageScale * 0.82);

  // Keep airborne clusters comfortably inside the open window with breathing room around all edges
  const maxClusterX = clamp(halfVisX - 0.85, 1.55, 3.35);
  const centerY = clamp(railY + 0.20, meadowY + 1.45, eyeY + halfVisY * 0.22);
  const bandMinY = Math.max(meadowY + 0.55, eyeY - halfVisY * 1.2); // bunches start low, more sky to rise through
  const bandMaxY = Math.min(eyeY + halfVisY * 0.42, centerY + 0.85);

  // Airships cruise cleanly in the upper open sky band without touching the top frame
  const airshipMinY = clamp(centerY + 0.28, bandMinY + 0.45, bandMaxY - 0.10);
  const airshipMaxY = clamp(centerY + 0.78, airshipMinY + 0.22, bandMaxY + 0.18);

  // Top escape threshold (clearly above the visible top window border)
  const escapeY = Math.max(bandMaxY + 1.45, eyeY + halfVisY * 1.15);

  return {
    meadowY,
    centerY,
    bandMinY,
    bandMaxY,
    maxClusterX,
    airshipMinY,
    airshipMaxY,
    escapeY,
  };
}

/**
 * Pseudo-haptic Control-Display gain mapping (ported intact from slingshot/ballistics.js):
 * Up to ~42% draw, the leather cradle follows the hand 1:1. Beyond 42%, non-linear elastic
 * resistance makes the visual pouch subtly lag behind the real hand.
 */
export function computePseudoHapticPull(rawPull, opts = {}) {
  const maxHandPull = opts.maxHandPull ?? 0.82;
  const maxVisualPull = opts.maxVisualPull ?? 0.66;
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
    visualNorm = Math.min(handRatio * (maxHandPull / maxVisualPull), handRatio);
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
 * normalized tension [0..1], and launch velocity vector tuned for the deeper z = -8.3m sky lane.
 */
export function computeSlingshotLaunch(pull, opts = {}) {
  const maxPull = opts.maxPull ?? 0.82;
  const minPull = opts.minPull ?? 0.06;
  const maxSpeed = opts.maxSpeed ?? 24.8;
  const minSpeed = opts.minSpeed ?? 9.8;
  const speedMul = opts.speedMul ?? 1.0;
  const loftBias = opts.loftBias ?? 0.088;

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
  const power = Math.pow(tNorm, 0.82);
  const speed = (minSpeed + power * (maxSpeed - minSpeed)) * speedMul;

  let dx = -px / dist;
  let dy = (-py / dist) + loftBias * (0.45 + 0.55 * tNorm);
  let dz = -pz / dist;
  if (dz > -0.42) dz = -0.42;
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
 * Computes three spread launch velocities when a Triple-Split Berry fans out mid-flight.
 */
export function computeTriSplitVelocities(baseVel, spreadAngleRad = 0.13) {
  const speed = Math.hypot(baseVel.x, baseVel.y, baseVel.z) || 12.0;
  const dirX = baseVel.x / speed;
  const dirY = baseVel.y / speed;
  const dirZ = baseVel.z / speed;

  const xzLen = Math.hypot(dirX, dirZ) || 1;
  const rightX = -dirZ / xzLen;
  const rightZ = dirX / xzLen;

  const sinA = Math.sin(spreadAngleRad);
  const cosA = Math.cos(spreadAngleRad);

  const mk = (yawSign, pitchBoost) => ({
    x: (dirX * cosA + rightX * sinA * yawSign) * speed * 1.04,
    y: (dirY + pitchBoost) * speed * 1.04,
    z: (dirZ * cosA + rightZ * sinA * yawSign) * speed * 1.04,
  });

  return [
    mk(0, 0.03),
    mk(-1, -0.015),
    mk(1, -0.015),
  ];
}

/**
 * Zero-allocation closest point on segment AB to point P.
 * Returns squared distance from P to segment AB, and writes closest point into `out` if provided.
 */
export function closestPointOnSeg(ax, ay, az, bx, by, bz, px, py, pz, out = null) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = abLenSq > 1e-8 ? (apx * abx + apy * aby + apz * abz) / abLenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  if (out) {
    out.x = cx;
    out.y = cy;
    out.z = cz;
    out.t = t;
  }
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Samples a 3D ballistic parabola into a pre-allocated array of `{ x, y, z, t }` points
 * (zero per-frame heap allocations when `outPts` is reused).
 */
export function sampleTrajectoryArc(origin, velocity, opts = {}, outPts = null) {
  const gravity = opts.gravity ?? GRAVITY;
  const steps = opts.steps ?? 22;
  const dt = opts.dt ?? 0.028;
  const floorY = opts.floorY ?? -2.8;
  const maxDepthZ = opts.maxDepthZ ?? -9.8;

  const pts = outPts ?? [];
  let count = 0;
  for (let i = 1; i <= steps; i++) {
    const t = i * dt;
    const x = origin.x + velocity.x * t;
    const y = origin.y + velocity.y * t + 0.5 * gravity * t * t;
    const z = origin.z + velocity.z * t;
    if (!pts[count]) pts[count] = { x: 0, y: 0, z: 0, t: 0 };
    pts[count].x = x;
    pts[count].y = y;
    pts[count].z = z;
    pts[count].t = t;
    count++;
    if (y <= floorY || z <= maxDepthZ) break;
  }
  return count;
}

/**
 * Checks if the sampled aiming arc lines up with any active aerial/ground target in the firing lane.
 * Uses swept segment-to-sphere tests between consecutive arc samples for generous lock-on feedback.
 */
const _hitScratch = { x: 0, y: 0, z: 0, t: 0 };
export function findArcTarget(pts, count, targets, outHit = null) {
  if (!pts || count < 2 || !targets || targets.length === 0) return null;
  for (let i = 1; i < count; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    for (let j = 0; j < targets.length; j++) {
      const tgt = targets[j];
      const r = tgt.radius + 0.16; // generous aim-assist lock feedback
      const d2 = closestPointOnSeg(a.x, a.y, a.z, b.x, b.y, b.z, tgt.x, tgt.y, tgt.z, _hitScratch);
      if (d2 <= r * r) {
        const res = outHit ?? { x: 0, y: 0, z: 0, index: 0, kind: 'balloon' };
        res.x = _hitScratch.x;
        res.y = _hitScratch.y;
        res.z = _hitScratch.z + 0.18;
        res.index = i;
        res.kind = tgt.kind || 'balloon';
        return res;
      }
    }
  }
  return null;
}

/**
 * 60 ms ring-buffer stabilizer for bare-hand WebXR slingshot releases.
 * Opening a pinch or fist nudges the palm 2-4 cm in the final 40-50 ms before grip drops;
 * sampling the pull pose from ~48 ms prior keeps bare-hand release aim rock-solid.
 */
export function createPullStabilizer(windowSec = 0.048) {
  const N = 10;
  const ring = Array.from({ length: N }, () => ({ t: -1, x: 0, y: 0, z: 0 }));
  let head = 0;
  let count = 0;

  return {
    reset() {
      head = 0;
      count = 0;
    },
    push(t, x, y, z) {
      const slot = ring[head];
      slot.t = t;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      head = (head + 1) % N;
      if (count < N) count++;
    },
    sample(now, fallback) {
      if (count === 0) return fallback;
      const targetT = now - windowSec;
      let best = null;
      let bestErr = Infinity;
      for (let i = 0; i < count; i++) {
        const idx = (head - 1 - i + N) % N;
        const s = ring[idx];
        const err = Math.abs(s.t - targetT);
        if (err < bestErr) {
          bestErr = err;
          best = s;
        }
      }
      if (!best || best.z < 0.04) return fallback;
      return { x: best.x, y: best.y, z: best.z };
    },
  };
}

/**
 * Subtle invisible bullet magnetism (~42% angular pull within an ~8° cone at release):
 * Computes where the unassisted ballistic arc passes each target's Z-plane; if within
 * the magnetism cone, gently blends the velocity toward the exact intercept vector.
 */
export function applyBulletMagnetism(origin, velocity, targets, opts = {}) {
  if (!targets || targets.length === 0 || velocity.z >= -1.0) return velocity;
  const gravity = opts.gravity ?? GRAVITY;
  const strength = opts.strength ?? 0.44;
  const maxConeTan = opts.maxConeTan ?? 0.145; // ~8.2 degrees

  let bestTarget = null;
  let bestScore = Infinity;
  let bestT = 0;

  for (let i = 0; i < targets.length; i++) {
    const tgt = targets[i];
    const dz = tgt.z - origin.z;
    if (dz >= -1.0) continue;
    const t = dz / velocity.z;
    if (t <= 0.08 || t > 1.65) continue;

    // Where unassisted shot lands at target's Z plane
    const px = origin.x + velocity.x * t;
    const py = origin.y + velocity.y * t + 0.5 * gravity * t * t;
    const dist = Math.hypot(px - tgt.x, py - tgt.y);
    const maxAllowed = Math.abs(dz) * maxConeTan + (tgt.radius ?? 0.5) * 0.45;
    if (dist <= maxAllowed && dist < bestScore) {
      bestScore = dist;
      bestTarget = tgt;
      bestT = t;
    }
  }

  if (!bestTarget) return velocity;

  // Exact ballistic velocity needed to hit bestTarget at time bestT
  const reqVx = (bestTarget.x - origin.x) / bestT;
  const reqVy = (bestTarget.y - origin.y - 0.5 * gravity * bestT * bestT) / bestT;
  const reqVz = (bestTarget.z - origin.z) / bestT;

  const speed = Math.hypot(velocity.x, velocity.y, velocity.z) || 12;
  const bx = velocity.x + (reqVx - velocity.x) * strength;
  const by = velocity.y + (reqVy - velocity.y) * strength;
  const bz = velocity.z + (reqVz - velocity.z) * strength;
  const bLen = Math.hypot(bx, by, bz) || 1;

  return {
    x: (bx / bLen) * speed,
    y: (by / bLen) * speed,
    z: (bz / bLen) * speed,
  };
}

