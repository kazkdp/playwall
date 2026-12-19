// Glass-local metres. Positive Z faces the player. The dock holds the mass
// forward of the nadir, so even a release without a push stores energy.
export const RADIUS = .12, HOME = .28, FAR = -2.45, CATCH = .12;
const PIVOT = -.68, D = HOME - PIVOT, K = -PIVOT / D;
const G = 9.81, MIN_LENGTH = 2.48;
// Dock cradle: natural frequency (rad/s) and damping ratio. Under 1, so the
// ball overshoots home a few centimetres and bobs, which reads as weight.
export const DOCK_W = 8, DOCK_ZETA = .42;
// Most the winch may shorten the chain (m), and how fast it follows the hands.
export const LIFT_MAX = .4, LIFT_RATE = 11;

function setLift(p, lift) {
  p.lift = clamp(lift, 0, p.liftMax);
  p.chain = p.length - p.lift;
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function pendulum(width, eye, height) {
  // At the glass y = yMin + L - K sqrt(L²-D²). Solve for the larger
  // root. Reserve enough radius for the far corners even on a short wall
  // by lowering the *whole* quarry when the opening eye is very high.
  const rim = height * .5 - .06;
  const rise = MIN_LENGTH - K * Math.sqrt(MIN_LENGTH ** 2 - D * D);
  const baseEyeY = clamp(Math.min(eye, rim + .39 - rise), -.10 * height, .22 * height);
  const yMin = baseEyeY - .39, gap = rim - yMin;
  const length = (gap + K * Math.sqrt(Math.max(0, gap * gap - (1 - K * K) * D * D))) / (1 - K * K);
  const chain = clamp(length, MIN_LENGTH, 3), pivotY = yMin + chain;
  const restY = pivotY - Math.sqrt(Math.max(.25, chain * chain - D * D));
  const limit = Math.max(.18, Math.min(width * .45, width * .5 - RADIUS - .025));
  // Winch: raising the hands while holding shortens the chain so the whole
  // swing runs higher. Keep the ball under the portal's top rim at the glass.
  const shortest = Math.sqrt((pivotY - (rim - RADIUS - .04)) ** 2 + PIVOT * PIVOT);
  const liftMax = clamp(chain - shortest, 0, LIFT_MAX);
  return {
    baseEyeY, limit, pivotX: 0, pivotZ: PIVOT, pivotY, chain, restY, restX: 0, phase: 'rest',
    length: chain, lift: 0, liftMax,
    x: 0, y: restY, z: HOME, vx: 0, vz: 0, spin: 0, spinRate: 0,
    swayX: 0, swayZ: 0, swayVx: 0, swayVz: 0,
    rockCooldown: 0, struckBack: false, hit: false, impactCooldown: 0, elapsed: 0, docking: false, cradled: false, dockSpeed: 0,
    mutation: null, charges: 0, pending: null,
    anchorX: 0, anchorZ: HOME, heaveX: 0, heaveZ: 0,
    heldHands: 0, prog: 0, peakProg: 0, overcharged: false, meteor: false,
    weightDip: 0, flash: 0, rhythmStreak: 0, restTime: 0, swingsOnFortress: 0,
  };
}

export function flightY(p, z, x = p.x) {
  return p.pivotY - Math.sqrt(Math.max(.01, p.chain ** 2 - x * x - (z - PIVOT) ** 2));
}

// Run even in hitstop. Recheck face clearance if shortening Z changes the
// height class. Keep the mass on the sphere after a safety correction.
export function protect(p, head) {
  for (let i = 0; i < 2; i++) {
    const face = Math.abs(head.y - p.y) < .20 + p.weightDip;
    const gap = face ? .54 : p.phase === 'held' ? .34 : .42;
    const dx = Math.max(0, Math.abs(head.x - p.x) - .004 * p.prog);
    const gap2 = gap * gap - dx * dx;
    if (gap2 <= 0) break;
    const z = head.z - Math.sqrt(gap2) - 1e-6;
    if (p.z <= z) break;
    p.z = z;
    p.vz = Math.min(0, p.vz);
    p.y = flightY(p, z);
  }
}

export function nudge(p, vx, vz) {
  if (p.phase !== 'rest') return;
  p.swayVx = clamp(p.swayVx + vx * .34, -.34, .34);
  p.swayVz = clamp(p.swayVz + vz * .34, -.34, .34);
}

export function spin(p, direction) {
  p.spinRate = (direction < 0 ? -1 : 1) * Math.min(8, 3.8 + Math.abs(direction));
}

export function hold(p, x, pull, dt, head, hands = 1, raise = 0) {
  const pair = hands === 2;
  if (p.phase !== 'held') {
    p.vx = p.vz = p.prog = p.peakProg = p.heaveX = p.heaveZ = 0;
    p.swayX = p.swayZ = p.swayVx = p.swayVz = 0;
    p.overcharged = false;
  }
  const lock = hands > p.heldHands;
  p.phase = 'held';
  p.heldHands = hands;
  p.rhythmStreak = p.restTime = 0;
  p.anchorX = x;
  p.anchorZ = HOME + pull;
  const distance = Math.hypot((x - p.restX) * .85, Math.max(0, pull) * 1.35);
  const cap = pair ? 1 : .72;
  p.prog = Math.min(cap, p.prog + (Math.min(cap, distance / .36) - p.prog) * (1 - Math.exp(-19 * dt)));
  p.peakProg = Math.max(p.peakProg, p.prog);
  if (pair && !p.overcharged && p.prog >= .86) {
    p.overcharged = true;
    p.flash = 1;
  }
  p.weightDip = lock ? .015 : p.weightDip * Math.exp(-17 * dt);
  if (lock) p.flash = 1;

  // Analytic critically damped spring. The hand anchor remains independent
  // of the clamped mass, including when the player leans into its path.
  const leverage = pair ? .89 : .84, w = pair ? 32 : 28, decay = Math.exp(-w * dt);
  const tx = clamp(x, -p.limit, p.limit);
  const tz = HOME + clamp(pull * leverage, -.28, .42);
  const dx = p.x - tx, dz = p.z - tz;
  const ax = p.vx + w * dx, az = p.vz + w * dz;
  p.x = clamp(tx + (dx + ax * dt) * decay, -p.limit, p.limit);
  p.z = tz + (dz + az * dt) * decay;
  p.vx = (p.vx - w * ax * dt) * decay;
  p.vz = (p.vz - w * az * dt) * decay;
  // The chain winches after the hands, with a little heavy lag.
  // A 3 cm dead zone ignores the small wobble of an ordinary pull-back.
  setLift(p, p.lift + (Math.max(0, raise - .03) - p.lift) * (1 - Math.exp(-LIFT_RATE * dt)));
  p.y = flightY(p, p.z);
  protect(p, head);
}

// Shared with the sight line. Project the impulse onto the tangent plane
// by subtracting its component parallel to the chain.
function impulse(out, p, vx, vz, strike, boost) {
  const push = clamp(-vz, 0, 1.7);
  let ix, iz;
  if (strike) {
    const speed = Math.hypot(vx, vz);
    const scale = (1.85 + .62 * Math.min(1.7, speed)) / Math.max(.1, speed);
    ix = vx * scale;
    iz = Math.min(0, vz) * scale;
  } else {
    // Carry a sideways sweep through release. A stationary pull still
    // crosses the pivot, but a moving hand can lead the arc either way.
    ix = -2.55 * p.x + .92 * clamp(vx, -2, 2);
    iz = -(1.54 + 1.52 * p.peakProg + .56 * push);
  }
  const dz = p.z - PIVOT, radial = (ix * p.x + iz * dz) / (p.chain * p.chain);
  out.vx = (ix - radial * p.x) * boost;
  out.vz = (iz - radial * dz) * boost;
}

export function launch(p, vx, vz, strike) {
  if (strike && p.phase === 'return' && p.z >= CATCH) p.rhythmStreak++;
  else if (!strike) p.rhythmStreak = 0;
  p.meteor = !strike && p.overcharged && p.peakProg >= .86;
  impulse(p, p, vx, vz, strike, p.meteor ? 1.32 : 1 + .06 * Math.min(3, p.rhythmStreak));
  p.heldHands = p.prog = p.weightDip = p.restTime = 0;
  p.overcharged = false;
  p.swingsOnFortress++;
  p.docking = p.cradled = p.struckBack = false;
  p.phase = 'out';
  p.swayX = p.swayZ = p.swayVx = p.swayVz = 0;
  p.elapsed = p.rockCooldown = p.impactCooldown = 0;
  p.hit = false;
}

export function award(p, kind) {
  const power = kind === 'sunbell' ? 'gong' : kind;
  if (p.phase === 'out') p.pending = power;
  else { p.mutation = power; p.charges = 2; }
}

export function winch(p) {
  const flying = p.phase === 'out';
  p.heldHands = p.prog = p.weightDip = p.restTime = 0;
  p.meteor = p.overcharged = false;
  p.struckBack = false;
  if (flying && p.charges && --p.charges === 0) p.mutation = null;
  p.phase = 'return';
  if (p.pending) { award(p, p.pending); p.pending = null; }
  // At a natural apex retain momentum. At the depth stop or after a
  // tracking dropout remove the outward impulse before gravity takes over.
  p.docking = !flying || p.z >= .14;
  p.cradled = false;
  p.vz = flying ? Math.max(0, p.vz) : 0;
  if (!flying) p.vx = 0;
  p.elapsed = 0;
}

// Hard rock candy does not break: the ball clonks off it and swings home.
export function rebound(p, x, z, rock) {
  if (p.phase === 'return' && rock) {
    // The rear face redirects the returning mass around the nearer edge.
    // Keep gravity active instead of letting the cradle pull through rock.
    const side = x >= rock.x ? 1 : -1;
    p.z = z;
    p.vx = side * Math.max(.7, .55 * Math.hypot(p.vx, p.vz));
    p.vz = 0;
    p.y = flightY(p, z);
    return;
  }
  if (p.phase !== 'out') return;
  const vx = .78 * p.vx, vz = .32 * Math.abs(p.vz);
  p.x = x; p.z = z;
  winch(p);
  p.vx = vx; p.vz = vz;
  p.y = flightY(p, p.z);
  spin(p, -vx || 1);
}

// |r|² = L² implies r·a = -|v|². The constraint force is parallel
// to r. Recover vy from r·v = 0 and integrate X/Z with a midpoint step.
function force(p, x, dz, vx, vz) {
  const l2 = p.chain * p.chain, drop = Math.sqrt(Math.max(.01, l2 - x * x - dz * dz));
  const vy = (x * vx + dz * vz) / drop;
  return (G * drop + vx * vx + vy * vy + vz * vz) / l2;
}

export function swing(p, dt) {
  const x = p.x, dz = p.z - PIVOT, k = force(p, x, dz, p.vx, p.vz);
  const mx = x + .5 * dt * p.vx, mz = dz + .5 * dt * p.vz;
  const vx = p.vx - .5 * dt * k * x, vz = p.vz - .5 * dt * k * dz;
  const mid = force(p, mx, mz, vx, vz);
  p.vx -= dt * mid * mx;
  p.vz -= dt * mid * mz;
  p.x = clamp(x + vx * dt, -p.limit, p.limit);
  p.z = Math.max(FAR, p.z + vz * dt);
  if (Math.abs(p.x) >= p.limit && p.vx * p.x > 0) p.vx *= -.42;
  p.y = flightY(p, p.z);
}

export function step(p, dt, head) {
  p.spin += p.spinRate * dt;
  p.spinRate *= Math.exp(-3.1 * dt);
  p.rockCooldown = Math.max(0, p.rockCooldown - dt);
  p.impactCooldown = Math.max(0, p.impactCooldown - dt);
  if (p.phase === 'rest' && p.lift > 0) setLift(p, p.lift * Math.exp(-2.2 * dt) - .0005);
  if (p.phase === 'rest') {
    p.restTime += dt;
    if (p.restTime > .65 + 1e-8) p.rhythmStreak = 0;
    const decay = Math.exp(-5 * dt);
    p.swayVx = (p.swayVx - 21 * p.swayX * dt) * decay;
    p.swayVz = (p.swayVz - 21 * p.swayZ * dt) * decay;
    p.swayX = clamp(p.swayX + p.swayVx * dt, -.061, .061);
    p.swayZ = clamp(p.swayZ + p.swayVz * dt, -.061, .061);
    p.x = p.restX + p.swayX;
    p.z = HOME + p.swayZ;
  } else if (p.phase === 'out') {
    p.elapsed += dt;
    swing(p, dt);
    if (p.z <= FAR || p.vz > 0 || p.elapsed > 1.9) winch(p);
  } else if (p.phase === 'return') {
    p.elapsed += dt;
    if (!p.docking) {
      swing(p, dt);
      // Keep the same spherical constraint on both passes. Lateral
      // velocity survives the apex until the ball reaches the room.
      p.vx *= Math.exp(-.18 * dt);
      // Bleed off excess approach speed, then let the magnetic dock catch
      // the last 14 cm. A short side swipe may lack energy to reach it.
      if (p.z > -.24) p.vz = Math.min(p.vz, 1.25 + 5 * Math.max(0, .14 - p.z));
      if (p.z >= .14 || p.vz < 0 || p.elapsed >= 1.65) p.docking = true;
    } else {
      // A soft, underdamped magnetic cradle: the ball keeps its momentum,
      // rides a little past home and bobs to a stop like a heavy weight,
      // instead of being snapped dead by a stiff spring.
      if (!p.cradled) { p.cradled = true; p.dockSpeed = Math.hypot(p.vx, p.vz); }
      const w = DOCK_W, c = 2 * DOCK_ZETA * w;
      // Let the sideways swing die away more slowly than the approach.
      p.vx += (-42 * p.x - 8.3 * p.vx) * dt;
      p.vz += (-w * w * (p.z - HOME) - c * p.vz) * dt;
      p.x = clamp(p.x + p.vx * dt, -p.limit, p.limit);
      if (Math.abs(p.x) >= p.limit && p.vx * p.x > 0) p.vx *= -.42;
      p.z += p.vz * dt;
      const still = Math.abs(p.z - HOME) + Math.abs(p.x) < .004 && Math.hypot(p.vx, p.vz) < .03;
      if (still || p.elapsed > 3.2) {
        p.phase = 'rest';
        p.cradled = false;
        // Hand the leftover motion to the resting sway.
        p.swayX = clamp(p.x, -.061, .061); p.swayZ = clamp(p.z - HOME, -.061, .061);
        p.swayVx = clamp(p.vx, -.34, .34); p.swayVz = clamp(p.vz, -.34, .34) + .03;
        p.x = p.vx = p.vz = 0;
        p.z = HOME;
      }
    }
  }
  p.y = flightY(p, p.z);
  protect(p, head);
}
