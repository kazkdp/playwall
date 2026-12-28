// Where the booth goes, fixed once on entry. Pure (no three.js) so it can be
// tested. Coordinates are the booth root's: wall-local metres with the glass
// at z = 0, x right, y up, +z out into the room towards the player.
//
// In the room: a counter at chest height whose front lip holds the ball
// trough within easy reach. Behind the glass: the stall, with a raised shelf
// placed so that, seen from the player's eyes, the stacks sit inside the
// window above the counter.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Seen from eye e, where a point at height/offset v and depth d (behind the
// glass) crosses the glass, and the reverse.
export const onGlass = (v, ev, ez, d) => ev + (v - ev) * ez / (ez + d);
export const behindGlass = (w, ev, ez, d) => ev + (w - ev) * (ez + d) / ez;

export const RING_KEEP = .27;   // the play system hands hands within .22 m (XY) of the ring to the ring
export const MAX_ROWS = 5;

// PW, PH: wall size. eye {x, y, z}: the player's eyes. floor: floor height.
// ring {x, y}: the Home ring's socket. All in booth coordinates.
export function fitBooth(PW, PH, eye, floor = -1.4, ring = { x: PW / 2 + .045, y: 0 }) {
  const k = clamp(Math.min(PW / 1.1, PH / .66), .75, 1.35);   // booth size follows the wall
  const cs = clamp(k, .9, 1.12);                               // cans and balls stay near real size
  const ex = clamp(eye.x, -PW / 2, PW / 2), ey = eye.y, ez = clamp(eye.z, .45, 1.6);

  // Cans, balls and trough.
  const can = { r: .034 * cs, h: .094 * cs };
  const R = .037 * cs;                     // ball radius
  const pitch = 2 * R + .014;              // trough slot spacing
  const troughLen = 3 * pitch + .035;

  // Counter: chest height, but never hiding more than ~45% of the window and
  // never so low that the player has to stoop.
  let top = Math.min(ey - .36, -PH / 2 + .45 * PH);
  top = clamp(top, Math.max(floor + .62, ey - .72), ey - .2);
  const front = clamp(ez - .33, .2, .62);    // front lip, about a forearm from the eyes
  const troughZ = front - R - .018;
  let troughX = clamp(ex, -PW / 2 + .2, PW / 2 - .2);
  const dy = top + R - ring.y;
  if (Math.abs(dy) < RING_KEEP) troughX = Math.min(troughX, ring.x - Math.sqrt(RING_KEEP ** 2 - dy * dy) - troughLen / 2);
  troughX = Math.max(troughX, -PW / 2 - .15);
  let counterW = clamp(PW - .06, .6, 1.5), counterX = 0;
  const over = Math.abs(troughX) + troughLen / 2 + .03 - counterW / 2;
  if (over > 0) counterX = Math.sign(troughX) * over;
  const counter = { x: counterX, w: counterW, top, front, thick: .045 };
  const trough = { x: troughX, z: troughZ, y: top + R + .004, len: troughLen, pitch, slots: [-1, 0, 1].map(i => troughX + i * pitch) };

  // Shelf: try a deep stall first, shallower if the stacks would not fit in the window.
  const bottom = Math.max(-PH / 2, top) + .035, upper = PH / 2 - .07;
  const shelfDepth = .2 * cs;
  const rowH = can.h + .002;
  let best = null;
  for (const D of [.62, .54, .46, .38, .3].map(d => d * clamp(k, .85, 1.2))) {
    const lo = behindGlass(bottom, ey, ez, D - shelfDepth / 2);     // shelf front edge just above the counter line
    const hiTop = behindGlass(upper, ey, ez, D);                     // top of the tallest stack under the valance
    const rows = Math.floor((hiTop - lo) / rowH);
    const cand = { D, lo, hiTop, rows };
    if (!best || Math.min(rows, MAX_ROWS) > Math.min(best.rows, MAX_ROWS)) best = cand;
    if (rows >= MAX_ROWS) break;
  }
  const maxRows = clamp(best.rows, 3, MAX_ROWS);
  const want = ey - .5;                                  // the stage sits at chest height when it can
  const hi = best.hiTop - maxRows * rowH;
  const shelfY = clamp(want, best.lo, Math.max(best.lo, hi));
  const D = best.D;
  const seeW = (PW / 2) * (ez + D) / ez;                 // half the width seen through the window at the shelf
  const shelf = { y: shelfY, z: -D, depth: shelfDepth, w: clamp(seeW * 1.7, .75, 1.7), thick: .05 };
  const back = -(D + .46 * clamp(k, .9, 1.2));
  const seeBack = (PW / 2) * (ez - back) / ez;
  const booth = {
    back,
    halfW: seeBack + .35,
    floor: shelfY - .62,
    ceil: behindGlass(PH / 2 + .04, ey, ez, -back) + .1,
  };
  // Score board and bell hang on the back wall, cleanly below the scalloped valance.
  const cornerY = behindGlass(PH / 2 - .155 * k, ey, ez, -back - .02);
  const cornerX = PW / 2 - .165 * k;
  const board = { x: behindGlass(-cornerX, ex, ez, -back - .02), y: cornerY, z: back + .02 };
  const bell = { x: behindGlass(cornerX, ex, ez, -back - .06), y: cornerY, z: back + .06 };

  return { PW, PH, k, cs, eye: { x: ex, y: ey, z: ez }, floor, ring, can, R, counter, trough, shelf, booth, board, bell, maxRows, rowH };
}

// Is a point behind the glass inside the window as seen from the eye?
export function inWindow(fit, x, y, z) {
  const { eye: e, PW, PH } = fit, d = -z;
  const wx = onGlass(x, e.x, e.z, d), wy = onGlass(y, e.y, e.z, d);
  return Math.abs(wx) <= PW / 2 && Math.abs(wy) <= PH / 2;
}
