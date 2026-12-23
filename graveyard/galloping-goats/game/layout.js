export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const START = -4.37, FINISH = 4.36;
export const R = .027, HALF = .23, REST = .093, GUTTER = .297;

// Freeze the launch viewpoint. The player can lean into the diorama without
// the courses (or the ball under their hand) moving around to follow them.
export function layout(width, height, glass, eye, bounds, furniture = []) {
  const floor = bounds.floorY, stature = clamp(eye.y - floor, .78, 2.15);
  const depth = clamp(eye.z - glass, .48, bounds.z1 - glass);
  const reach = Math.min(clamp(stature * .166, .19, .31), depth * .415);
  const scale = Math.min(1.12, (width - .035) / .63, (depth - reach - .018) / .469);
  const x = clamp(eye.x, -.5 * width + .31 * scale, .5 * width - .35 * scale);
  const angle = clamp(.092 / depth, .058, .16);
  const far = glass + .018;
  const near = Math.min(bounds.z1 - .04, depth + glass - reach + REST * scale);
  const length = (near - far) / (scale * Math.cos(angle));
  const drop = clamp(.33 * stature, .32, .58);
  let clear = floor + Math.min(.52, .62 * stature);
  // Prefer the clear space above a scanned table to a cradle in its surface.
  for (const box of furniture) {
    if (box.max.x > x - .13 && box.min.x < x + .13 &&
        box.min.z < near + .07 && box.max.z > near - reach &&
        box.max.y < eye.y - .3) clear = Math.max(clear, box.max.y + .048);
  }
  const unit = Math.min(width / 12, height / 7.25, depth * .15);
  const bias = clamp(eye.y - .24, -height * .5 + 3.55 * unit, height * .5 - 3.55 * unit);
  // Ensure the backstop doesn't hide the front lane on low walls.
  const top = bias - 2.51 * unit - Math.sin(angle) * length * scale - .054 * scale;
  const y = Math.max(clear, eye.y - drop - .065, Math.min(eye.y - drop, top));
  const view = { x: clamp(eye.x, -width * .38, width * .38) / unit,
    y: (eye.y - bias) / unit, d: depth / unit };
  const lanes = Array.from({ length: 5 }, (_, i) => layer(view, -2.43 + i * .86, .67 + i * .76));
  return { width, height, unit, bias, view, lanes, x, y, near, scale, angle, length };
}

// A point on the pane projects back along the same ray to the given depth.
// All lanes take the same fraction of the window from the launch viewpoint.
export function layer(view, y, depth) {
  const k = depth / view.d;
  return { x: -view.x * k, y: y * (1 + k) - view.y * k, z: -depth, scale: 1 + k };
}

export function targets(length) {
  return [
    { x: -.15, s: length * .495, r: .062, kind: 0 },
    { x:  .15, s: length * .495, r: .062, kind: 0 },
    { x:    0, s: length * .655, r: .05, kind: 1 },
    { x: -.105, s: length * .854, r: .039, kind: 2 },
    { x:  .105, s: length * .854, r: .039, kind: 2 },
  ];
}

export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
