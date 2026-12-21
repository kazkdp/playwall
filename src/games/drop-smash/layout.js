// Launch-locked coordinates. +Y up, -Z away from the viewer. Distances in
// metres for the full-sized installation. No camera transform or shear.
export const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
export const ramp = { x: .435, half: .163, near: .195, gate: .55, end: .71 };
export const rampY = d => -.267 - .42 * (d - ramp.near);
export const tray = { x: .165, half: .156, near: .206, pivot: .44, y: -.605 };
export const knobs = {
  gate: [.233, -.195, -.39], tip: [.12, -.538, -.178],
  slow: [.251, -.367, -.21], lift: [-.184, -.485, -.264], rinse: [-.176, -.275, -.205],
};
export const stock = [
  'marbles', 'soda', 'dice', 'spring',
  'egg', 'beads', 'ice', 'honey',
  'paint', 'melon', 'water', 'bottle',
  'cake', 'jelly', 'dye', 'flask',
];
export const columns = [[-.394, -.132], [-.404, -.304], [-.358, -.472], [-.374, -.623]];
export const shelfY = row => -.055 - row * .213;
export const limits = { left: -1.19, split: 0, right: .75, near: .72, far: 3.52 };
export const upper = -.88;
export const floorY = (L, lift) => L.bottom + (upper - L.bottom) * lift;

export function plan({ PW, PH, eye, glassZ, space = {}, boxes = [] }) {
  const height = eye.y - (space.floorY ?? -1.4);
  const gap = Math.max(.05, eye.z - glassZ);
  const side = Math.min(eye.x - (space.x0 ?? -2), (space.x1 ?? 2) - eye.x);
  let scale = clamp(Math.min(.59 + height * .23, gap / .78, side / .63), .66, 1);
  // Respect solid scanned objects near the controls by shortening the reach.
  for (const box of boxes) {
    if (box.max.y < eye.y - .73 * scale || box.min.y > eye.y + .14 * scale ||
        box.min.x > eye.x + .6 * scale || box.max.x < eye.x - .5 * scale ||
        box.min.z > eye.z) continue;
    scale = Math.min(scale, clamp((eye.z - box.max.z - .08) / .61, .62, 1));
  }
  const distance = gap / scale;
  const width = (PW - .009) / scale, h = (PH - .009) / scale;
  const wallX = -eye.x / scale, wallY = -eye.y / scale;
  const sill = wallY - h / 2;
  // Cross-sections of a bent stencil, ordered from the wall top toward us.
  // The bend flares beneath a narrow/high pane, keeping its lower edge open
  // even when the seated viewer's eyes are below the original sill.
  const bend = Math.min(.55, distance * .83);
  const lip = Math.min(.276, bend * .73);
  const seam = clamp(sill, -.43 * distance, -.02 * distance);
  const sections = [
    [wallX, wallY + h / 2, distance, width / 2],
    [wallX, Math.min(seam, wallY + h / 2 - .005), distance, width / 2],
    [0, -.095 * bend, bend, .54],
    [0, -.69, lip, .49],
  ];
  // Keep dy/dd well below the ray slope to the last nosing. Larger values
  // progressively hide the entire tread behind the preceding tread.
  const count = 9, start = limits.near;
  const tread = clamp(.196 + width * .016, .206, .235);
  const top = -.94 - .06 * (1 - scale);
  const rise = Math.min(.127, tread * (-top - .14) / (start + .73));
  const steps = Array.from({ length: count }, (_, i) => ({
    id: i, near: start + i * tread, far: start + (i + 1) * tread, y: top - i * rise,
  }));
  // PlaySystem reserves a .22 m cylinder for the home ring, independent
  // of depth. Shorten the crank arm or bring it inboard on narrow walls.
  const centre = -(space.floorY ?? -1.4);
  const ringX = (PW / 2 + .045 - eye.x) / scale;
  const ringY = (clamp(centre,.85,1.4) - centre - eye.y) / scale;
  const handles = {};
  for (const [key,[x,y,z]] of Object.entries(knobs)) {
    const keep = .252 / scale;
    const reach = Math.sqrt(Math.max(0,keep*keep-(ringY-y)**2));
    const safe = Math.abs(x-ringX)<reach ? ringX-reach : x;
    handles[key] = [safe,y,z];
  }
  const landing = { id: -1, y: top-rise*count, near: steps.at(-1).far, far: limits.far };
  const deck = { id: -2, y: landing.y, near: limits.near, far: limits.far };
  return { origin: { ...eye }, scale, sections, steps, handles, landing, deck, tread, rise, top, distance,
    lip, bottom: top - rise * count, end: steps.at(-1).far };
}

// Ray / aperture intersection for clearance sweeps, including stereo offsets.
export function through(L, eye, target) {
  const [x, y, d] = target, [ex, ey, ed] = eye;
  for (let i = 1; i < L.sections.length; i++) {
    const [ax, ay, ad, aw] = L.sections[i - 1], [bx, by, bd, bw] = L.sections[i];
    const det = (y - ey) * (bd - ad) - (d - ed) * (by - ay);
    if (Math.abs(det) < 1e-9) continue;
    const t = ((ay - ey) * (bd - ad) - (ad - ed) * (by - ay)) / det;
    const u = ((ay - ey) * (d - ed) - (ad - ed) * (y - ey)) / det;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1 &&
        Math.abs(ex + t * (x - ex) - ax - u * (bx - ax)) <= aw + u * (bw - aw)) return true;
  }
  return false;
}

export function surface(L, x, d, lift) {
  if (x < limits.left || x > limits.right || d < limits.near || d > limits.far) return null;
  if (x < 0) {
    L.deck.y = floorY(L,lift);
    return L.deck;
  }
  const i = Math.floor((d - limits.near) / L.tread);
  return L.steps[i] ?? L.landing;
}
