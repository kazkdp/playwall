// Glass-local metres. The hoist constrains the height of the bob, while the
// travelling suspension point takes up the long part of the forward stroke.
export const RADIUS = .12, HOME = .36, STOP = -2.05, FAR = -2.45;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function pendulum(width, baseEyeY, height) {
  const pivotY = Math.min(baseEyeY + .44, height * .5 - .14);
  const restY = baseEyeY - .30;
  const chain = Math.max(.56, pivotY - restY);
  const limit = Math.max(.18, Math.min(width * .40, width * .5 - RADIUS - .07));
  return {
    limit, pivotY, chain, restY, phase: 'rest',
    x: 0, y: restY, z: HOME, tx: 0, tz: HOME,
    swayX: 0, swayZ: 0, swayVx: 0, swayVz: 0, bank: 0, spin: 0, spinRate: 0,
    vx: 0, vz: 0, tension: 0, light: false, hit: false, impactCooldown: 0, elapsed: 0,
    fromZ: HOME, fromX: 0, fromRail: HOME, duration: 0,
    mutation: null, charges: 0, pending: null, bounces: 0, leg: 0, bounceX: 0, bounceZ: 0,
    heldHands: 0, charge: 0, overcharged: false, meteor: false,
    rhythmStreak: 0, restTime: 0, swingsOnFortress: 0,
  };
}

// Apply even during hitstop, when the player can still move. Clamp along -Z
// so leaning into the ball can never push it up or back towards the face.
export function protect(p, head) {
  const nearFace = Math.abs(head.y - p.y) < .20;
  const clearance = nearFace ? .54 : p.phase === 'held' ? .34 : .42;
  const gap2 = clearance ** 2 - (head.x - p.x) ** 2;
  if (gap2 > 0) p.z = Math.min(p.z, head.z - Math.sqrt(gap2) - 1e-6);
}

function rail(z) {
  return z >= 0 ? HOME : Math.max(STOP, z + .18 + .18 * Math.exp(3 * z));
}

// The short-wall winch takes up any spare chain at rest. Use the full
// swing radius for the rise so the ball still meets the plinth at chest height.
export function flightY(p, z, pivot = rail(z)) {
  const d = z - pivot;
  return p.restY + p.chain - Math.sqrt(Math.max(.01, p.chain * p.chain - d * d));
}

export function nudge(p, vx, vz) {
  if (p.phase !== 'rest') return;
  p.swayVx = clamp(p.swayVx + vx * .34, -.34, .34);
  p.swayVz = clamp(p.swayVz + vz * .34, -.34, .34);
}

export function spin(p, direction) {
  p.spinRate = (direction < 0 ? -1 : 1) * Math.min(8, 3.8 + Math.abs(direction));
}

function hang(p, head, dt, lateral) {
  p.y = flightY(p, p.z, p.tz);
  const drop = Math.max(.08, p.pivotY - p.y);
  if (p.phase === 'rest') {
    p.y += p.swayX * p.swayX / (2 * p.chain);
    p.bank = Math.atan2(p.x - p.tx, drop);
  } else {
    // The suspension leads the mass. Keep the authored firing lane exact
    // and let the bank flatten against a trolley stop.
    const target = clamp(-lateral * .19, -.42, .42);
    p.bank += (target - p.bank) * (1 - Math.exp(-13 * dt));
    p.tx = clamp(p.x - drop * Math.tan(p.bank), -p.limit, p.limit);
    p.bank = Math.atan2(p.x - p.tx, drop);
  }
  p.spin += p.spinRate * dt;
  p.spinRate *= Math.exp(-3.1 * dt);
  protect(p, head);
}

export function hold(p, x, pull, dt, head, heldHands = 1) {
  p.phase = 'held';
  p.heldHands = heldHands;
  p.rhythmStreak = p.restTime = 0;
  const k = 1 - Math.exp(-23 * dt);
  const dx = (clamp(x, -p.limit, p.limit) - p.x) * k;
  p.x += dx;
  p.swayX = p.swayZ = p.swayVx = p.swayVz = 0;
  // Keep the pull signal even when the safety envelope limits actual travel.
  p.tension += (clamp(pull / .32, 0, 1) - p.tension) * k;
  const charging = heldHands === 2 && p.tension >= .78;
  p.charge = clamp(p.charge + (charging ? dt / .45 : -dt * 6), 0, 1);
  if (p.charge > 1 - 1e-8) p.charge = 1;
  p.overcharged = p.charge === 1;
  p.z = HOME + .32 * p.tension;
  hang(p, head, dt, dx / Math.max(.001, dt));
}

export function launch(p, vx, vz, strike) {
  const early = strike && p.phase === 'return' && p.z >= .16;
  if (early) p.rhythmStreak++;
  else if (!strike) p.rhythmStreak = 0;
  p.meteor = !strike && p.overcharged;
  p.heldHands = p.charge = p.restTime = 0;
  p.overcharged = false;
  p.swingsOnFortress++;
  p.phase = 'out';
  p.swayX = p.swayZ = p.swayVx = p.swayVz = 0;
  p.bounces = p.leg = 0;
  p.elapsed = 0;
  p.hit = false;
  p.impactCooldown = 0;
  // A modest gesture already reaches the toys. Cap stronger gestures.
  const push = clamp(-vz, 0, 1.7);
  const speed = strike ? 3.65 + .95 * push : 3.75 + 1.85 * p.tension + .75 * push;
  p.light = strike && push < 1.25;
  p.vz = -speed * (p.meteor ? 1.32 : 1 + .06 * Math.min(3, p.rhythmStreak));
  p.vx = clamp(vx * .58, -.95, .95);
  p.tension = 0;
}

// Pickups earned on the outbound stroke never change that stroke. Later
// pickups in a chain supersede earlier ones, including during the return.
export function award(p, kind) {
  const power = kind === 'sunbell' ? 'gong' : kind;
  if (p.phase === 'out') p.pending = power;
  else { p.mutation = power; p.charges = 2; }
}

export function winch(p) {
  p.heldHands = p.charge = p.restTime = 0;
  p.meteor = p.overcharged = false;
  if (p.phase === 'out' && p.charges && --p.charges === 0) p.mutation = null;
  p.phase = 'return';
  if (p.pending) { award(p, p.pending); p.pending = null; }
  p.fromZ = p.z;
  p.fromRail = p.tz;
  p.fromX = p.x;
  p.duration = p.light ? .50 : .75;
  p.elapsed = p.tension = p.vx = p.vz = 0;
}

const LEG = .19;
export function ricochet(p, emit) {
  if (p.phase !== 'out' || p.mutation !== 'slime' || p.bounces >= 3) return;
  if (!p.bounces) p.bounceZ = p.z;
  p.bounces++;
  p.leg = 0;
  p.bounceX = p.x;
  p.vx = ((p.x > 0 ? -p.limit : p.limit) - p.x) / LEG;
  p.vz = (FAR - p.bounceZ) / (3 * LEG);
  spin(p, p.vx);
  emit?.('boing', p, p.bounces);
}

export function step(p, dt, head, emit) {
  const startX = p.x;
  if (p.phase === 'rest') {
    p.restTime += dt;
    if (p.restTime > .65 + 1e-8) p.rhythmStreak = 0;
    const delta = head.x - p.tx;
    const follow = head.x - clamp(delta, -.14, .14);
    p.tx += (clamp(follow, -p.limit, p.limit) - p.tx) * (1 - Math.exp(-4 * dt));
    const gravity = 9.81 / p.chain, decay = Math.exp(-3.9 * dt);
    p.swayVx = (p.swayVx - gravity * p.swayX * dt) * decay;
    p.swayVz = (p.swayVz - gravity * p.swayZ * dt) * decay;
    p.swayX = clamp(p.swayX + p.swayVx * dt, -.061, .061);
    p.swayZ = clamp(p.swayZ + p.swayVz * dt, -.061, .061);
    p.x = clamp(p.tx + p.swayX, -p.limit, p.limit);
    p.z = HOME + p.swayZ;
  } else if (p.phase === 'out') {
    p.elapsed += dt;
    p.impactCooldown = Math.max(0, p.impactCooldown - dt);
    if (p.bounces) {
      // Three bounded sweeps, even on a wide wall or a late first contact.
      p.leg = Math.min(LEG, p.leg + dt);
      const target = p.bounceX > 0 ? -p.limit : p.limit;
      p.x = p.bounceX + (target - p.bounceX) * p.leg / LEG;
      p.z = p.bounceZ + (FAR - p.bounceZ) * (p.bounces - 1 + p.leg / LEG) / 3;
      p.tz = rail(p.z);
      if (p.leg === LEG) {
        if (p.bounces < 3) ricochet(p, emit);
        else winch(p);
      }
    } else {
      const d = clamp(p.z - p.tz, -.5, .5);
      p.vz += (-9.81 * d / p.chain - .42 * p.vz) * dt;
      p.z = Math.max(FAR, p.z + p.vz * dt);
      p.x = clamp(p.x + p.vx * dt, -p.limit, p.limit);
      p.tz = rail(p.z);
      if (Math.abs(p.x) >= p.limit && p.vx * p.x > 0) ricochet(p, emit);
      if (!p.bounces && (p.z <= FAR || p.vz > -.35 || p.elapsed > 1.25)) winch(p);
    }
  } else if (p.phase === 'return') {
    p.elapsed += dt;
    const t = Math.min(1, p.elapsed / p.duration);
    let u = t * t * (3 - 2 * t);
    // Reserve 30% of the winch time for the last 16 cm. Match the slope
    // of the approach cubic to the quadratic brake at +20 cm.
    if (p.fromZ < -.06) {
      const a = t / .7, b = (1 - t) / .3;
      const travel = t < .7
        ? (.20 - p.fromZ) * a * a * (3 - 2 * a) + (.32 * .7 / .3) * a * a * (a - 1)
        : HOME - p.fromZ - .16 * b * b;
      u = travel / (HOME - p.fromZ);
    }
    p.tz = p.fromRail + (HOME - p.fromRail) * u;
    p.z = p.fromZ + (HOME - p.fromZ) * u;
    p.x = p.fromX;
    if (t === 1) {
      p.phase = 'rest';
      p.tx = p.x;
      p.z = p.tz = HOME;
      p.swayVz = p.light ? .058 : .082;
    }
  }
  hang(p, head, dt, (p.x - startX) / Math.max(.001, dt));
}
