import { HOME, FAR, RADIUS, flightY, protect, swing } from './pendulum.js';

// A shallow spring holds the hanging ball within reach. A gentle touch
// rocks in this cradle. Once clear of it the existing chain takes the load.
const LIP = HOME - .09;
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

export function advance(p, dt, eye) {
  p.spin += p.spinRate * dt;
  p.spinRate *= Math.exp(-2.1 * dt);
  p.impactCooldown = Math.max(0, p.impactCooldown - dt);
  if (p.phase === 'rest') {
    p.vx -= (11 * p.x + 2.85 * p.vx) * dt;
    p.vz -= (29 * (p.z - HOME) + 4.15 * p.vz) * dt;
    p.x = clamp(p.x + dt * p.vx, -p.limit, p.limit);
    if (Math.abs(p.x) >= p.limit && p.x * p.vx > 0) p.vx *= -.34;
    p.z = Math.min(HOME + .17, p.z + dt * p.vz);
    if (p.z >= HOME + .17) p.vz = Math.min(p.vz, 0);
    // A head-clearance correction can also move the ball behind the lip.
    // Only an inward stroke can take it out of the cradle.
    if (p.z < LIP && p.vz < -.18) {
      p.phase = 'out';
      p.hit = p.struckBack = false;
      p.elapsed = 0;
      p.swingsOnFortress++;
    }
  } else {
    p.elapsed += dt;
    swing(p, dt);
    if (p.phase === 'out' && (p.vz >= 0 || p.z <= FAR || p.elapsed > 1.9)) {
      p.phase = 'return';
      p.vz = Math.max(0, p.vz);
      p.elapsed = 0;
    }
    if (p.phase === 'return') {
      p.vx *= Math.exp(-.2 * dt);
      if (p.z > -.24) p.vz = Math.min(p.vz, .94 + 5 * Math.max(0, LIP - p.z));
      if (p.z >= LIP || (p.vz <= 0 && p.z > -.14) || p.elapsed > 1.85) {
        p.phase = 'rest';
      }
    }
  }
  p.y = flightY(p, p.z);
  protect(p, eye);
}

function probe(radius) {
  return { radius: RADIUS + radius, seen: false, valid: false,
    x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, vx: 0, vz: 0, speed: 0, travel: 0 };
}

// SDK index tips and palms are separate surfaces on each hand, not separate
// actions. A hand contributes at most one impulse at each physics step.
function sample(a, x, y, z, dt) {
  if (!Number.isFinite(x + y + z)) return;
  const dx = x - a.x, dy = y - a.y, dz = z - a.z;
  const good = a.valid && dt > 0 && dt <= .08 && Math.hypot(dx, dy, dz) < .16;
  a.x = x; a.y = y; a.z = z;
  a.seen = true;
  a.dx = good ? dx : 0; a.dy = good ? dy : 0; a.dz = good ? dz : 0;
  const vx = good ? dx / dt : 0, vz = good ? dz / dt : 0;
  // Require movement in the same direction over two samples. Tracking
  // acquisition, jumps and a lone noisy frame cannot strike the ball.
  const speed = Math.hypot(vx, vz);
  const along = speed ? (a.vx * vx + a.vz * vz) / speed : 0;
  // Grow leverage over the first two centimetres. A tremor can make the
  // ball quiver but cannot get the same leverage as a short, clean push.
  const last = Math.hypot(a.vx, a.vz);
  const aligned = last ? clamp(along / last, 0, 1) : 0;
  a.travel = good ? Math.min(.03, aligned * a.travel + speed * dt) : 0;
  a.speed = clamp(Math.min(speed, along), 0, .95) * clamp(a.travel / .022, 0, 1);
  a.vx = vx; a.vz = vz;
}

function hand() {
  return { palm: probe(.045), tip: probe(.018), buzz: null, quiet: 0, touching: false };
}

export function contact(glassZ, feedback) {
  const pads = [hand(), hand()];
  function begin(dt, tips, hands) {
    for (let i = 0; i < 2; i++) {
      const pad = pads[i];
      pad.palm.seen = pad.tip.seen = false;
      pad.quiet = Math.max(0, pad.quiet - dt);
      pad.buzz = null;
    }
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i], pad = pads[h.id === 'left' ? 0 : 1];
      const q = h.hand ? h.shape?.palm : h;
      if (q) sample(pad.palm, q.x, q.y, q.z - glassZ, dt);
      pad.buzz = h.buzz;
    }
    for (let i = 0; i < tips.length; i++) {
      const t = tips[i], pad = pads[t.id === 'left' ? 0 : 1];
      sample(pad.tip, t.x, t.y, t.d - glassZ, dt);
    }
    for (let i = 0; i < 2; i++) {
      const pad = pads[i];
      if (!pad.palm.seen) pad.palm.travel = pad.palm.vx = pad.palm.vz = 0;
      if (!pad.tip.seen) pad.tip.travel = pad.tip.vx = pad.tip.vz = 0;
      pad.palm.valid = pad.palm.seen;
      pad.tip.valid = pad.tip.seen;
    }
  }

  // Interpolate the hand path over the same short steps as the ball.
  function step(p, remaining, dt) {
    for (let i = 0; i < 2; i++) {
      const pad = pads[i];
      let best = -Infinity, ix = 0, iz = 0, intensity = 0;
      for (let j = 0; j < 2 && p.z > -RADIUS; j++) {
        const a = j ? pad.tip : pad.palm;
        if (!a.valid) continue;
        const x = p.x - a.x + remaining * a.dx;
        const y = p.y - a.y + remaining * a.dy;
        const z = p.z - a.z + remaining * a.dz;
        const d = Math.hypot(x, y, z);
        if (d > a.radius || d < .001) continue;
        const nx = x / d, nz = z / d;
        const len = Math.hypot(a.vx, a.vz) || 1;
        const ux = a.vx / len, uz = a.vz / len;
        const approach = clamp(nx * ux + nz * uz, 0, 1);
        // Skin friction lets a palm roll the ball sideways while maintaining
        // contact. It cannot tow the ball when the hand moves away.
        const slide = pad.touching && nx * ux + nz * uz > -.12 ? .43 * Math.abs(ux) : 0;
        // Blend the surface normal and stroke direction. Small, comfortable
        // pushes get leverage. Speed above a brisk swipe adds no extra power.
        const v = Math.max(0, a.speed - .048);
        const drive = v * (1.25 + 2.75 * clamp((v - .07) / .22, 0, 1)) * Math.max(slide, approach);
        const normal = .24 * approach;
        const bx = (1 - normal) * ux + normal * nx, bz = (1 - normal) * uz + normal * nz;
        const incoming = p.vx * nx + p.vz * nz;
        const resist = Math.max(0, -incoming) * (1 - Math.exp(-110 * dt));
        const push = Math.max(0, drive - Math.max(0, p.vx * bx + p.vz * bz));
        if (push + resist <= best) continue;
        best = push + resist;
        ix = bx * push + nx * resist;
        iz = bz * push + nz * resist;
        intensity = Math.max(drive, resist);
      }
      if (best < 0) { pad.touching = false; continue; }
      if (!pad.touching && !pad.quiet) {
        pad.quiet = .18;
        feedback(intensity);
        pad.buzz?.(.12 + .18 * intensity, 32);
      }
      pad.touching = true;
      p.vx = clamp(p.vx + ix, -1.7, 1.7);
      p.vz = clamp(p.vz + iz, -3.45, 1.3);
      p.spinRate = clamp(p.spinRate - ix * 3 + iz, -7, 7);
      if (p.phase === 'return' && p.vz < -.36) {
        p.phase = 'out';
        p.hit = p.struckBack = false;
        p.elapsed = 0;
        p.swingsOnFortress++;
      }
    }
  }
  return { begin, step };
}
