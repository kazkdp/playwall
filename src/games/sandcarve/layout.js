// Sand Carve: where everything sits on the wall (pure maths, no three.js, unit-tested).
// All values are wall-local metres: x right, y up, 0 = wall centre, +z out into the room.
//
// Studio overhaul (Kas 2026-12-08, part 1): the game is a chunky 3D diorama frame of carved
// stone and warm timber filling ~94% of the wall's width and ~90% of its height. The frame
// sticks out of the wall: its cave back wall is at z = 0 and the sand face at z = +0.18 m, so a
// hand reaching into the cave stays in open air in front of any real wall.
//   ┌──────────── top bezel (crown) ────────────┐
//   │ left │                          │ right   │
//   │pillar│        kinetic sand      │ pillar  │  <- gem sockets in alcoves (right, then left)
//   │      │                          │         │
//   ├──────┴──── cave mouth + stone shelf ───────┤  <- freed gems land here
//   └──────────── bottom beam (counter) ─────────┘

export const SAND_Z = 0.18;          // the sand's front face (frame front)
export const CAVE_BACK_Z = 0.0;      // the cave's back wall
export const CAVE_FRONT_Z = 0.17;    // the cave's open front (just behind the sand)
export const FRAME_W_FRAC = 0.94;
export const FRAME_H_FRAC = 0.90;

const MIN_SAND_H = 0.30;
const MAX_SAND_H = 1.20;
const MAX_SAND_W = 1.80;
const MIN_ASPECT = 0.50;        // h / w. Levels are tested down to 0.50 (part 2 redesigns them for landscape)
const MAX_ASPECT = 1.35;
const PILLAR = 0.115;             // each side: wide enough for a gem alcove
const BOTTOM_BEAM = 0.045;

// Comfortable reach zone around the player's eyes (Kas 2026-12-07: nobody should have to bend
// down to the floor to finish a path). Works for a child and an adult because it follows the eyes.
export const REACH_ABOVE_EYE = 0.10;  // top of the sand: a little above eye level
export const REACH_BELOW_EYE = 0.75;  // bottom of the sand (and the chute): about waist height
const MIN_CHUTE_ABOVE_FLOOR = 0.35;   // the chute always has room for marbles to fall out

// eyeY: the player's eye height in wall-local metres when the game opens (null when unknown).
// The frame fills 94% x 90% of the wall; with an eye height the sand inside it also stays in the
// comfortable reach zone (the frame then ends where the reach zone ends, never below it).
export function computeBoardLayout(PW, PH, floorY, eyeY = null) {
  const wallTop = PH * 0.5, wallBot = -PH * 0.5;
  let frameW = PW * FRAME_W_FRAC;
  let frameTop = PH * FRAME_H_FRAC * 0.5;
  let frameBot = -PH * FRAME_H_FRAC * 0.5;
  const fullH = frameTop - frameBot;
  // bezels shrink a little on short walls so the sand keeps its room
  const topBezel = Math.max(0.05, Math.min(0.075, fullH * 0.10));
  const shelfH = Math.max(0.085, Math.min(0.12, fullH * 0.16));
  const beamH = BOTTOM_BEAM;

  let sandTop = frameTop - topBezel;
  let sandBot = frameBot + beamH + shelfH;
  if (Number.isFinite(eyeY)) {
    const reachTop = eyeY + REACH_ABOVE_EYE;
    const reachBot = Math.max(eyeY - REACH_BELOW_EYE, floorY + MIN_CHUTE_ABOVE_FLOOR);
    if (sandTop > reachTop) sandTop = Math.max(reachTop, sandBot + MIN_SAND_H);
    if (sandBot < reachBot) sandBot = Math.min(reachBot, sandTop - MIN_SAND_H);
  }
  // never shorter than MIN_SAND_H: grow into the wall (up first, then down)
  if (sandTop - sandBot < MIN_SAND_H) {
    sandTop = Math.min(wallTop - topBezel, sandBot + MIN_SAND_H);
    sandBot = Math.max(wallBot + beamH + shelfH, sandTop - MIN_SAND_H);
  }
  let boardH = Math.min(MAX_SAND_H, sandTop - sandBot);
  let boardW = Math.min(MAX_SAND_W, Math.max(0.30, frameW - PILLAR * 2));
  if (boardH / boardW < MIN_ASPECT) boardW = boardH / MIN_ASPECT;            // extra width goes to the posts
  else if (boardH / boardW > MAX_ASPECT) boardH = boardW * MAX_ASPECT;       // narrow wall: shorter sand
  // the sand sits at the top of its zone (closer to the eyes); the frame wraps it tightly
  sandTop = Math.min(sandTop, sandBot + boardH);
  sandBot = sandTop - boardH;
  frameTop = sandTop + topBezel;
  frameBot = sandBot - shelfH - beamH;
  const boardCenterY = (sandTop + sandBot) * 0.5;

  // the two pillars share the frame width that the sand doesn't use; the sand stays centred on
  // the wall, so the chute and the player's middle line up
  const pillarW = Math.max(0.06, (frameW - boardW) * 0.5);
  const leftW = pillarW, rightW = pillarW;
  const frameX0 = -boardW * 0.5 - leftW;
  const frameX1 = boardW * 0.5 + rightW;

  return {
    boardW, boardH, boardCenterY, floorY,
    // no feathered skirt any more: the frame is the border
    padL: 0, padR: 0, padT: 0, padB: 0, padFracL: 0, padFracR: 0, padFracT: 0, padFracB: 0,
    visW: boardW, visH: boardH, visCenterX: 0, visCenterY: boardCenterY,
    sandZ: SAND_Z,
    frame: {
      x0: frameX0, x1: frameX1, y0: frameBot, y1: frameTop,
      leftW, rightW, topBezel, shelfH, beamH,
      sandTop, sandBot,
      shelfTop: sandBot, shelfBot: sandBot - shelfH,
      backZ: CAVE_BACK_Z, frontZ: SAND_Z, caveFrontZ: CAVE_FRONT_Z,
    },
  };
}

// ---- Gem sockets (gem-slots.js) ----
const SLOT_GAP = 0.105;   // metres between sockets

// Sockets sit in recessed alcoves in the pillars beside the sand, a little below its top edge:
// the first in the right pillar, the second in the left, then down the pillars again.
// They never cover the sand. Pure maths, unit-tested.
export function slotPositions(layout, PW, count) {
  if (count <= 0) return [];
  const f = layout.frame;
  const top = f.sandTop - 0.075;
  const gap = Math.min(SLOT_GAP, (f.sandTop - f.sandBot - 0.1) / Math.max(1, Math.ceil(count / 2)));
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const x = side * (layout.boardW * 0.5 + (side > 0 ? f.rightW : f.leftW) * 0.5);
    return { x, y: top - Math.floor(i / 2) * gap, z: SAND_Z - 0.022 };
  });
}
export const MAX_ALCOVES = 2;

// ---- Crown (crown.js) ----
// The crown is mounted in the middle of the top bezel, standing proud of the frame's face.
// Returns { x, y, scale } (y = the crown's centre) in wall-local metres. Pure, unit-tested.
export const CROWN_W = 0.22, CROWN_H = 0.075;
export function crownPosition(layout, PW, PH) {
  const f = layout.frame;
  const scale = Math.min(1, (layout.boardW * 0.5) / CROWN_W, (f.topBezel * 1.05) / CROWN_H);
  // sits on the bezel, its band at the bezel's middle and its points rising above it a touch
  const y = Math.min(f.y1 - (CROWN_H * scale) * 0.5 + 0.012, PH * 0.5 - (CROWN_H * scale) * 0.5);
  return { x: 0, y, scale, above: true, z: SAND_Z + 0.012 };
}

// ---- The shelf in the cave mouth (gem-slots.js) ----
// Where a freed gem lands: under where it was dug, but kept clear of the chute in the middle and
// of other gems already waiting. Pure, unit-tested.
export function shelfSpot(layout, x, taken = []) {
  const half = layout.boardW * 0.5 - 0.05;
  const chuteClear = 0.12;
  let sx = Math.max(-half, Math.min(half, x));
  if (Math.abs(sx) < chuteClear) sx = (sx < 0 ? -1 : 1) * chuteClear;
  for (let k = 0; k < 6; k++) {
    if (!taken.some(t => Math.abs(t - sx) < 0.07)) break;
    sx += sx < 0 ? -0.075 : 0.075;
    if (Math.abs(sx) > half) sx = (sx < 0 ? 1 : -1) * (chuteClear + 0.02 * k);
  }
  const f = layout.frame;
  return { x: sx, y: f.shelfBot + 0.022, z: (CAVE_BACK_Z + CAVE_FRONT_Z) * 0.5 + 0.02 };
}
