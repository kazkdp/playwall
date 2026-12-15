// Bottle-local metres. The renderer and the volume solver use the same lathe profile.
// The shoulder and neck are headroom above the fourth graduation.
export const LIQUID_MIN_Y = -0.090;
export const LIQUID_MAX_Y = 0.070;
export const LIQUID_HALF_H = (LIQUID_MAX_Y - LIQUID_MIN_Y) / 2;
export const NECK_Y = 0.099;
export const LIP_Y = 0.136;
export const LIP_INNER_R = 0.022;
export const LIQUID_RADIUS = 0.0295;
export const CAVITY = [ // [height, radius]
  [LIQUID_MIN_Y, 0.025], [-0.088, 0.0285], [-0.086, LIQUID_RADIUS],
  [LIQUID_MAX_Y, LIQUID_RADIUS], [0.080, 0.027], [0.091, 0.0195],
  [NECK_Y, 0.0165], [0.125, 0.0175], [LIP_Y, LIP_INNER_R],
];

function frustum(length, a, b) {
  return Math.PI * length * (a * a + a * b + b * b) / 3;
}

const segments = CAVITY.slice(1).map(([top, b], i) => {
  const [bottom, a] = CAVITY[i];
  const length = top - bottom;
  return { bottom, top, a, b, length, volume: frustum(length, a, b) };
});
const capacity = segments.reduce((sum, s) => sum + (s.top <= LIQUID_MAX_Y ? s.volume : 0), 0);

// At each height a tilted plane cuts a circular disc. Integrate only the part of
// each frustum where the plane actually crosses the discs. This remains smooth
// even at a tiny tilt, where fixed slices would quantize the surface height.
const nodes = [-0.9324695142, -0.6612093865, -0.2386191861, 0.2386191861, 0.6612093865, 0.9324695142];
const weights = [0.1713244924, 0.3607615730, 0.4679139346, 0.4679139346, 0.3607615730, 0.1713244924];

function submergedVolume(h, c, s, end, section = null) {
  let volume = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.bottom >= end) break;
    const top = Math.min(seg.top, end);
    const length = top - seg.bottom;
    const b = top === seg.top ? seg.b : seg.a + (seg.b - seg.a) * length / seg.length;
    const d0 = h - c * seg.bottom, d1 = h - c * top;
    const lo0 = d0 - s * seg.a, lo1 = d1 - s * b;
    const hi0 = d0 + s * seg.a, hi1 = d1 + s * b;
    if (hi0 <= 0 && hi1 <= 0) continue;
    if (lo0 >= 0 && lo1 >= 0) {
      volume += top === seg.top ? seg.volume : frustum(length, seg.a, b);
      continue;
    }
    // t in [0,1] runs from this segment's bottom to its top.
    let from = 0, to = 1;
    const dr = b - seg.a;
    if (lo0 > 0) {
      from = lo0 / (lo0 - lo1);
      volume += frustum(from * length, seg.a, seg.a + from * dr);
    } else if (lo1 > 0) {
      to = lo0 / (lo0 - lo1);
      volume += frustum((1 - to) * length, seg.a + to * dr, b);
    }
    if (hi0 < 0) from = hi0 / (hi0 - hi1);
    if (hi1 < 0) to = hi0 / (hi0 - hi1);
    if (to <= from) continue;
    if (section) {
      section.low = Math.min(section.low, seg.bottom + from * length);
      section.high = Math.max(section.high, seg.bottom + to * length);
      continue;
    }

    // Six-point Gauss-Legendre quadrature over the partially filled interval.
    const half = (to - from) * 0.5, mid = (from + to) * 0.5;
    let area = 0;
    for (let k = 0; k < nodes.length; k++) {
      const t = mid + nodes[k] * half;
      const r = seg.a + dr * t;
      const x = Math.max(-1, Math.min(1, (d0 - c * length * t) / (s * r)));
      area += weights[k] * r * r * (Math.acos(-x) + x * Math.sqrt(1 - x * x));
    }
    volume += area * half * length;
  }
  return volume;
}

function heightFor(fill, c, s, low, high, end) {
  const target = fill * capacity;
  // At most 0.004 mm per step of the final bracket.
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) * 0.5;
    if (submergedVolume(mid, c, s, end) < target) low = mid;
    else high = mid;
  }
  return (low + high) * 0.5;
}

// Heights measure distance along the surface normal from the bottle origin.
// Axial symmetry lets us reuse the solution for any azimuth and for idle bottles.
export function createSurface() {
  return {
    cosine: NaN, fill: NaN, end: LIP_Y, min: 0, max: 0, height: 0,
    bounds: new Float32Array(3), solvedBounds: 0,
    low: 0, high: 0, centerY: 0, offset: 0, radius: 0,
  };
}

export function solveSurface(out, upY, fill, end = LIP_Y) {
  const c = Math.min(1, Math.max(-1, upY));
  if (out.cosine === c && out.fill === fill && out.end === end) return;
  const s = Math.sqrt(1 - c * c);
  if (out.cosine !== c || out.end !== end) {
    out.end = end;
    out.min = Infinity;
    out.max = -Infinity;
    for (let i = 0; i < CAVITY.length; i++) {
      const last = CAVITY[i][0] >= end;
      const y = (last ? end : CAVITY[i][0]) * c;
      const r = (last ? neckRadius(end) : CAVITY[i][1]) * s;
      out.min = Math.min(out.min, y - r);
      out.max = Math.max(out.max, y + r);
      if (last) break;
    }
    out.cosine = c;
    out.bounds.fill(out.max);
    out.solvedBounds = 0;
  }

  // Solve only the interfaces below the free surface. During a pour the top
  // fraction changes continuously, but each underlying colour keeps its volume.
  const count = Math.min(3, Math.floor(fill * 4));
  while (out.solvedBounds < count) {
    const i = out.solvedBounds++;
    const low = i === 0 ? out.min : out.bounds[i - 1];
    out.bounds[i] = heightFor((i + 1) * 0.25, c, s, low, out.max, end);
  }
  const low = count === 0 ? out.min : out.bounds[count - 1];
  out.fill = fill;
  out.height = fill === count * 0.25 ? low : heightFor(fill, c, s, low, out.max, end);

  // Centre the wave field on the actual exposed patch, including a shallow
  // pool in a tilted base. Bound its disc tightly for mobile fragment shading.
  out.centerY = Math.sign(c) * out.height;
  out.offset = 0;
  out.radius = LIQUID_RADIUS + 0.005;
  if (s > 1e-5 && fill > 0) {
    out.low = Infinity;
    out.high = -Infinity;
    submergedVolume(out.height, c, s, end, out);
    out.centerY = (out.low + out.high) * 0.5;
    out.offset = (out.height - c * out.centerY) / s;
    // The cut length grows when the bottle lies on its side. Reserve some
    // extra room there for waves reaching into the narrower shoulder.
    const reach = (out.high - out.low) / (2 * s);
    out.radius = Math.min(0.13, Math.hypot(reach, LIQUID_RADIUS) + 0.006 + 0.020 * s ** 8);
  }
}

// The surface normal in stage space is (x, 1, z). Keep motion history separate
// from the grab proxy so the liquid follows the bottle the player actually sees.
export function createSlosh() {
  return {
    ready: false, px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, qw: 1,
    vx: 0, vy: 0, vz: 0, x: 0, z: 0, dx: 0, dz: 0,
    layerX: 0, layerZ: 0, layerVX: 0, layerVZ: 0,
    heave: 0, dHeave: 0, speed: 0,
  };
}

function clamp(value, limit) {
  return Math.min(limit, Math.max(-limit, value));
}

export function stepSlosh(m, pos, q, fill, dt, viscosity = 0) {
  if (!(dt > 0)) return;
  const x = pos.x - m.px, y = pos.y - m.py, z = pos.z - m.pz;
  // Vector part of q * inverse(previous). Use the short arc even when the
  // tracker changes quaternion sign. Spinning about gravity cannot tip a pool.
  const dot = q.x * m.qx + q.y * m.qy + q.z * m.qz + q.w * m.qw;
  const scale = (dot < 0 ? -2 : 2) / dt;
  const turnX = (q.z * m.qw - q.w * m.qz - q.x * m.qy + q.y * m.qx) * -scale;
  const turnZ = (q.x * m.qw - q.w * m.qx - q.y * m.qz + q.z * m.qy) * scale;
  m.px = pos.x; m.py = pos.y; m.pz = pos.z;
  m.qx = q.x; m.qy = q.y; m.qz = q.z; m.qw = q.w;

  // Rebase after a pause or tracking jump. Never turn a discontinuity into
  // a giant wave or carry momentum from an empty bottle into its next fill.
  if (!m.ready || dt > 0.10 || x * x + y * y + z * z > 0.12 ** 2 || Math.abs(dot) < 0.8 || fill <= 0) {
    m.ready = true;
    m.vx = m.vy = m.vz = m.x = m.z = m.dx = m.dz = 0;
    m.layerX = m.layerZ = m.layerVX = m.layerVZ = 0;
    m.heave = m.dHeave = m.speed = 0;
    return;
  }

  // Filter velocity before differentiating. Accelerating right makes the
  // right edge fall, braking sends a crest back up the right wall.
  const filter = 1 - Math.exp(-dt / 0.045);
  const ax = (x / dt - m.vx) * filter / dt;
  const ay = (y / dt - m.vy) * filter / dt;
  const az = (z / dt - m.vz) * filter / dt;
  m.vx += ax * dt; m.vy += ay * dt; m.vz += az * dt;
  m.speed = Math.hypot(m.vx, m.vy, m.vz);

  // The wave travels farther along a horizontal bottle. Thin puddles lose
  // momentum quickly. A full bottle has less room for the crest to climb.
  const vertical = Math.abs(1 - 2 * (q.x * q.x + q.z * q.z));
  const shallow = Math.max(0, 1 - fill * 4);
  const omega = (10 + 8 * vertical + 2 * fill) * (1 - 0.35 * shallow);
  const drag = 7.8 + 3.4 * fill + 9 * shallow + 4 * viscosity;
  const response = (1 - 0.30 * fill) * (1 - 0.60 * shallow);
  const gravity = 9.81 + clamp(ay * 0.45, 4);
  const targetX = response * (ax / gravity + turnX * 0.050);
  const targetZ = response * (az / gravity + turnZ * 0.050);
  const gain = 0.40 / Math.hypot(0.40, targetX, targetZ);

  // Substep the two surface modes, including a shorter radial wave excited by
  // lifting or setting the bottle down. Decay continues after release.
  const lift = clamp(ay, 12) * 0.15;
  const steps = Math.ceil(dt * 240);
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    m.dx += ((gain * targetX - m.x) * omega * omega - drag * m.dx) * h;
    m.dz += ((gain * targetZ - m.z) * omega * omega - drag * m.dz) * h;
    m.x += m.dx * h;
    m.z += m.dz * h;
    m.dHeave += (lift - 900 * m.heave - (13 + 6 * viscosity) * m.dHeave) * h;
    m.heave += m.dHeave * h;
    // The submerged interfaces follow the bulk wave with a slower response.
    // Keep them in stage space like the free surface, even on a wrist roll.
    m.layerVX += (115 * (m.x - m.layerX) - (10 + viscosity * 4) * m.layerVX) * h;
    m.layerVZ += (115 * (m.z - m.layerZ) - (10 + viscosity * 4) * m.layerVZ) * h;
    m.layerX += m.layerVX * h;
    m.layerZ += m.layerVZ * h;
  }
  // Sleep at sub-pixel motion so resting bottles reuse their volume solution.
  if (Math.abs(m.x) + Math.abs(m.z) + (Math.abs(m.dx) + Math.abs(m.dz)) / omega < 0.0003) {
    m.x = m.z = m.dx = m.dz = 0;
  }
  if (Math.abs(m.layerX) + Math.abs(m.layerZ) + 0.1 * (Math.abs(m.layerVX) + Math.abs(m.layerVZ)) < 0.0003) {
    m.layerX = m.layerZ = m.layerVX = m.layerVZ = 0;
  }
  if (Math.abs(m.heave) + Math.abs(m.dHeave) / 30 < 0.000005) m.heave = m.dHeave = 0;
}

// The leading edge is a moving end of the filled cavity. Integrating only up
// to this edge keeps the liquid in the body while a fast tip fills the neck.
export function neckRadius(y) {
  const throat = CAVITY.at(-2);
  const [y0, r0] = y <= throat[0] ? CAVITY.at(-3) : throat;
  const [y1, r1] = y <= throat[0] ? throat : CAVITY.at(-1);
  return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
}

export function createOutlet() {
  return { end: NECK_Y, head: 0, wrap: 0, flowing: false };
}

// Signed depth at the low side of the opening. On a shallow tilt the flare
// can dip below the surface before the narrow throat does. Require a connected
// path over that high point. Past horizontal the last drops pool at the mouth.
function depthAtFront(surface, c, s, end) {
  let sill = end * c - neckRadius(end) * s;
  if (c > -0.1) {
    const lip = sill;
    for (let i = CAVITY.length - 3; i < CAVITY.length - 1 && CAVITY[i][0] < end; i++) {
      sill = Math.max(sill, CAVITY[i][0] * c - CAVITY[i][1] * s);
    }
    // Progressively release the throat constraint as the outlet points down.
    sill += (lip - sill) * Math.max(0, -c * 10);
  }
  return surface.height - sill;
}

export function stepOutlet(out, surface, upY, fill, dt) {
  const c = Math.max(-1, Math.min(1, upY));
  const s = Math.sqrt(1 - c * c);
  const step = Math.min(dt, 1 / 30);
  solveSurface(surface, c, fill, out.end);
  const pressure = depthAtFront(surface, c, s, out.end);
  // Advance the front in metres per second. A fast wrist roll still has to
  // traverse the entire neck. On return, the free surface drains naturally.
  if (pressure > 0 && fill > 0) {
    const velocity = Math.min(0.52, 0.14 + 10 * pressure);
    out.end = Math.min(LIP_Y, out.end + velocity * step);
  } else if (pressure < -0.001 && out.wrap === 0) {
    out.end = Math.max(NECK_Y, out.end - 0.42 * step);
  }
  solveSurface(surface, c, fill, out.end);
  out.head = depthAtFront(surface, c, s, out.end);
  const atLip = out.end === LIP_Y && fill > 0;
  // A little surface tension keeps the bead attached during small hand tremors.
  const wet = atLip && out.head > (out.wrap > 0 ? 0.00025 : 0.0012);
  const speed = 6.5 + 6 * Math.min(1, Math.max(0, out.head) / 0.016);
  // Show a complete bead for at least one frame before releasing the stream.
  out.flowing = wet && out.wrap === 1;
  out.wrap = wet ? Math.min(1, out.wrap + step * speed) : Math.max(0, out.wrap - step * 14);
}

// Remember recent contact in bottle space. The film is optical only. It never
// takes volume from the puzzle or opens the outlet. Keep the neck limit with
// each plane so a quick tip cannot paint the inside of a still-dry spout.
export const FILM_SAMPLES = 6;

export function createFilm() {
  return {
    planes: new Float32Array(4 * FILM_SAMPLES),
    colors: new Float32Array(3 * FILM_SAMPLES), r: 1, g: 1, b: 1,
    limits: new Float32Array(2 * FILM_SAMPLES), // neck end, remaining life
    cursor: 0, delay: 0, active: false,
    x: 0, y: 1, z: 0, cut: -1, end: NECK_Y,
  };
}

export function stepFilm(f, up, cut, end, viscosity, dt, tint) {
  const life = 0.64 + 0.48 * viscosity;
  if (f.active) {
    f.active = false;
    for (let i = 1; i < f.limits.length; i += 2) {
      f.limits[i] = Math.max(0, f.limits[i] - dt / life);
      if (f.limits[i] > 0) f.active = true;
    }
  }
  f.delay -= dt;
  const moved = Math.abs(up.x - f.x) + Math.abs(up.y - f.y) + Math.abs(up.z - f.z);
  if (f.cut !== -1 && (moved > 0.006 || Math.abs(cut - f.cut) > 0.0004 || end !== f.end)) {
    if (f.delay > 0 && cut !== -1) return;
    const i = f.cursor;
    f.planes[4*i] = f.x;
    f.planes[4*i+1] = f.y;
    f.planes[4*i+2] = f.z;
    f.planes[4*i+3] = f.cut;
    f.colors[3*i] = f.r;
    f.colors[3*i+1] = f.g;
    f.colors[3*i+2] = f.b;
    f.limits[2*i] = f.end;
    f.limits[2*i+1] = 1;
    f.cursor = (i + 1) % FILM_SAMPLES;
    f.delay = life / FILM_SAMPLES;
    f.active = true;
  }
  f.x = up.x; f.y = up.y; f.z = up.z;
  f.cut = cut; f.end = end;
  if (tint) { f.r = tint.r; f.g = tint.g; f.b = tint.b; }
}
