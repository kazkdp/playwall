// Ergonomic layout for Coconut Shy, fixed once on booth entry.
// Pure (no three.js) so every standing/wall size can be unit-tested.
// Coordinates are booth-root metres: glass at z = 0, x right, y up,
// +z out into the room towards the player, -z inside the stall.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Seen from eye e, where a point at coordinate v and depth d (behind glass)
// crosses the glass plane, and the inverse.
export const onGlass = (v, ev, ez, d) => ev + (v - ev) * ez / (ez + d);
export const behindGlass = (w, ev, ez, d) => ev + (w - ev) * (ez + d) / ez;

export const RING_KEEP = 0.27;   // Home pull-ring keep-out radius (play-system uses 0.22 m XY)
export const POST_COUNT = 5;     // 5 turned-wood posts in one readable firing lane
export const BALL_SLOTS = 5;     // 5 chunky tan wooden balls in the front counter trough

// PW, PH: wall dimensions. eye {x, y, z}: player's eyes. floor: floor Y.
// ring {x, y}: Home ring socket. All in booth-root coordinates.
export function fitBooth(PW, PH, eye, floor = -1.4, ring = { x: PW / 2 + 0.045, y: 0 }) {
  const k = clamp(Math.min(PW / 1.1, PH / 0.66), 0.75, 1.35);
  const cs = clamp(k, 0.88, 1.12); // targets & balls stay near physical toy size
  const ex = clamp(eye.x, -PW / 2, PW / 2);
  const ey = eye.y;
  const ez = clamp(eye.z, 0.45, 1.6);

  // Chunky tan wooden balls (~7.6 cm diameter) and fuzzy coconuts (~9.6 cm diameter).
  const R = 0.038 * cs;
  const cocoR = 0.048 * cs;
  const cupR = cocoR * 0.72;
  const postR = 0.017 * cs;

  // Front ball bin: comfortable chest-to-waist height, clear of Home ring.
  const pitch = 2 * R + 0.013;
  const troughLen = BALL_SLOTS * pitch + 0.036;

  let top = Math.min(ey - 0.38, -PH / 2 + 0.40 * PH);
  top = clamp(top, Math.max(floor + 0.62, ey - 0.72), ey - 0.22);
  const front = clamp(ez - 0.33, 0.20, 0.62);
  const troughZ = front - R - 0.018;

  let troughX = clamp(ex, -PW / 2 + 0.22, PW / 2 - 0.22);
  const dyRing = top + R - ring.y;
  if (Math.abs(dyRing) < RING_KEEP) {
    troughX = Math.min(troughX, ring.x - Math.sqrt(RING_KEEP ** 2 - dyRing * dyRing) - troughLen / 2);
  }
  troughX = Math.max(troughX, -PW / 2 - 0.14);

  const counterW = clamp(Math.max(PW - 0.04, troughLen + 0.14), 0.68, 1.55);
  let counterX = 0;
  const over = Math.abs(troughX) + troughLen / 2 + 0.035 - counterW / 2;
  if (over > 0) counterX = Math.sign(troughX) * over;

  const counter = { x: counterX, w: counterW, top, front, thick: 0.046 };
  const halfSlots = (BALL_SLOTS - 1) / 2;
  const trough = {
    x: troughX,
    z: troughZ,
    y: top + R + 0.005,
    len: troughLen,
    pitch,
    slots: Array.from({ length: BALL_SLOTS }, (_, i) => troughX + (i - halfSlots) * pitch),
  };

  // Single readable depth lane for all 5 turned-wood posts, placed at chest-to-eye height.
  const bottomGlass = Math.max(-PH / 2, top) + 0.042;
  const upperGlass = PH / 2 - 0.195 * k; // clear headroom for valance + unobstructed diegetic top sign
  let laneD = 0.62 * clamp(k, 0.86, 1.18);
  let laneLo = behindGlass(bottomGlass, ey, ez, laneD);
  let laneHi = behindGlass(upperGlass, ey, ez, laneD);

  // If the window is unusually short, pull the lane closer so coconuts stay tall and legible.
  for (const candD of [0.62, 0.54, 0.46, 0.38].map(d => d * clamp(k, 0.86, 1.18))) {
    const lo = behindGlass(bottomGlass, ey, ez, candD);
    const hi = behindGlass(upperGlass, ey, ez, candD);
    laneD = candD;
    laneLo = lo;
    laneHi = hi;
    if (hi - lo >= cocoR * 4.0) break;
  }

  // Aim coconut centers at comfortable chest-to-eye height inside the window band.
  const marginBot = cocoR * 1.45;
  const marginTop = cocoR * 1.55; // room for helmet/crown + slight vertical bob
  const safeLo = laneLo + marginBot;
  const safeHi = Math.max(safeLo, laneHi - marginTop);
  const wantCocoY = clamp(ey - 0.16, safeLo, safeHi);
  const targetY = clamp(wantCocoY, safeLo, safeHi);
  const maxStagger = clamp((safeHi - safeLo) * 0.28, 0.015, 0.062 * cs);

  // Horizontal span of the 5 posts inside the visible lane width (with room for gentle sway).
  const seeHalfW = (PW / 2) * (ez + laneD) / ez;
  const usableHalfW = Math.max(cocoR * 4.6, seeHalfW * 0.84 - cocoR * 1.15);
  const postGap = clamp((usableHalfW * 2) / (POST_COUNT - 1), cocoR * 2.45, 0.24 * cs);
  const halfSpan = postGap * ((POST_COUNT - 1) / 2);
  const postXs = Array.from({ length: POST_COUNT }, (_, i) => (i - 2) * postGap);
  const maxSway = clamp(seeHalfW * 0.88 - halfSpan - cocoR * 1.2, 0.03, 0.11 * cs);

  // Stage rail / deck sitting just below the visible posts so posts look firmly anchored.
  const stageY = Math.min(laneLo - 0.05 * cs, targetY - 0.26 * cs);
  const lane = {
    z: -laneD,
    y: targetY,
    stageY,
    postXs,
    postGap,
    halfSpan,
    maxStagger,
    maxSway,
    minY: safeLo,
    maxY: safeHi,
  };

  // Back taut canvas curtain + booth walls + rear catch gutter.
  const backZ = -(laneD + 0.44 * clamp(k, 0.9, 1.2));
  const seeBack = (PW / 2) * (ez - backZ) / ez;
  const booth = {
    back: backZ,
    halfW: seeBack + 0.36,
    floor: stageY - 0.34,
    ceil: behindGlass(PH / 2 + 0.04, ey, ez, -backZ) + 0.12,
    gutterY: stageY - 0.16,
  };

  // Diegetic top booth sign mounted cleanly below the scalloped awning valance!
  const signZ = -0.10 * k;
  const signH = 0.108 * k;
  const signY = behindGlass(PH / 2 - 0.130 * k, ey, ez, -signZ);
  const sign = {
    x: 0,
    y: signY,
    z: signZ,
    w: clamp(PW * 0.52, 0.40, 0.68),
    h: signH,
  };

  const bellX = behindGlass(PW / 2 - 0.13 * k, ex, ez, -backZ - 0.06);
  const bellY = behindGlass(PH / 2 - 0.16 * k, ey, ez, -backZ - 0.06);
  const bell = { x: bellX, y: bellY, z: backZ + 0.06 };

  return {
    PW, PH, k, cs,
    eye: { x: ex, y: ey, z: ez },
    floor, ring,
    R, cocoR, cupR, postR,
    counter, trough, lane, booth, sign, bell,
  };
}

// Is a point behind the glass visible inside the wall window from the player's eye?
export function inWindow(fit, x, y, z) {
  const { eye: e, PW, PH } = fit;
  const d = -z;
  const wx = onGlass(x, e.x, e.z, d);
  const wy = onGlass(y, e.y, e.z, d);
  return Math.abs(wx) <= PW / 2 && Math.abs(wy) <= PH / 2;
}
