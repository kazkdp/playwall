// Sand Carve: where the sand board sits on the wall (pure maths, no three.js, unit-tested).
// All values are wall-local metres: x right, y up, 0 = wall centre.

const MAX_BOARD_W = 1.20;       // Safe Quest 3 playable width ceiling (up to 1024px crisp texels)
const MAX_BOARD_H = 1.15;       // Safe Quest 3 playable height ceiling
const MIN_BOARD_H = 0.40;
const MIN_ASPECT = 0.50;        // Short reach zones still use the wall's width (Kas 2026-12-07); flow tested down to 0.50
const MAX_ASPECT = 1.35;        // Prevent overly skinny vertical boards on narrow walls

// Comfortable reach zone around the player's eyes (Kas 2026-12-07: nobody should have to bend
// down to the floor to finish a path). Works for a child and an adult because it follows the eyes.
export const REACH_ABOVE_EYE = 0.10;  // top of the sand: a little above eye level
export const REACH_BELOW_EYE = 0.75;  // bottom of the sand (and the chute): about waist height
const MIN_CHUTE_ABOVE_FLOOR = 0.35;   // the chute always has room for marbles to fall out

// eyeY: the player's eye height in wall-local metres when the game opens (null when unknown).
// With an eye height, the board fits inside the part of the wall the player can reach
// comfortably; without one it sits on the wall's bottom edge as before.
export function computeBoardLayout(PW, PH, floorY, eyeY = null) {
  const wallBot = -PH * 0.5, wallTop = PH * 0.5;
  let bandBot = wallBot, bandTop = wallTop;
  if (Number.isFinite(eyeY)) {
    bandTop = Math.min(wallTop, eyeY + REACH_ABOVE_EYE);
    bandBot = Math.max(wallBot, eyeY - REACH_BELOW_EYE, floorY + MIN_CHUTE_ABOVE_FLOOR);
    if (bandTop - bandBot < MIN_BOARD_H) {
      // Not enough comfortable wall: grow downwards first (bottom edge as high as possible), then up
      bandBot = Math.max(wallBot, bandTop - MIN_BOARD_H);
      bandTop = Math.min(wallTop, bandBot + MIN_BOARD_H);
    }
  }
  const bandH = bandTop - bandBot;

  let boardW = Math.max(0.32, Math.min(MAX_BOARD_W, PW));
  let boardH = Math.max(MIN_BOARD_H, Math.min(MAX_BOARD_H, bandH));
  if (boardH / boardW > MAX_ASPECT) {
    boardH = boardW * MAX_ASPECT;
  } else if (boardH / boardW < MIN_ASPECT) {
    boardW = boardH / MIN_ASPECT;
  }

  let boardBottomY;
  if (Number.isFinite(eyeY)) {
    // Centre the board in the reach zone when it came out smaller than the zone
    boardBottomY = bandBot + Math.max(0, bandH - boardH) * 0.5;
  } else {
    // No eye height: bottom flush with the wall's bottom edge unless the wall is extra tall (> 1.35 m)
    const liftY = PH > 1.35 ? Math.min(0.14, (PH - 1.35) * 0.5) : 0;
    boardBottomY = wallBot + liftY;
  }
  const boardCenterY = boardBottomY + boardH * 0.5;
  const boardTopY = boardCenterY + boardH * 0.5;

  // On walls bigger than the board, the sand feathers out over up to 18 cm (strictly inside PW x PH)
  const MAX_FADE = 0.18;
  const extraSide = Math.max(0, (PW - boardW) * 0.5);
  const extraTop = Math.max(0, wallTop - boardTopY);
  const extraBot = Math.max(0, boardBottomY - wallBot);

  const padL = Math.min(MAX_FADE, extraSide);
  const padR = Math.min(MAX_FADE, extraSide);
  const padT = Math.min(MAX_FADE, extraTop);
  const padB = Math.min(MAX_FADE * 0.7, extraBot);

  const visW = boardW + padL + padR;
  const visH = boardH + padT + padB;
  const visCenterX = (padR - padL) * 0.5;
  const visCenterY = boardCenterY + (padT - padB) * 0.5;

  return {
    boardW, boardH, boardCenterY, floorY,
    padL, padR, padT, padB,
    padFracL: padL / boardW,
    padFracR: padR / boardW,
    padFracT: padT / boardH,
    padFracB: padB / boardH,
    visW, visH, visCenterX, visCenterY,
  };
}

// ---- Gem slots (gem-slots.js) ----
const SLOT_GAP = 0.095;   // metres between slots
const MIN_SIDE = 0.11;    // free wall needed beside the sand for a slot column

// Where the slots go (wall-local metres). Pure maths, unit-tested.
// Prefer a column on the wall right of the playable sand, then left; otherwise a row under the sand,
// left of the chute (the counter sits right of the chute).
export function slotPositions(layout, PW, count) {
  if (count <= 0) return [];
  // The sand only feathers out past the board edge, so slots may sit on that fade
  const { boardW, boardH, boardCenterY } = layout;
  const rightEdge = boardW * 0.5, leftEdge = boardW * 0.5;
  const rightSpace = PW * 0.5 - rightEdge, leftSpace = PW * 0.5 - leftEdge;
  const midY = boardCenterY + boardH * 0.12;
  const column = x => Array.from({ length: count }, (_, i) => ({ x, y: midY + ((count - 1) * 0.5 - i) * SLOT_GAP }));
  if (rightSpace >= MIN_SIDE) return column(rightEdge + Math.min(0.09, rightSpace * 0.5));
  if (leftSpace >= MIN_SIDE) return column(-(leftEdge + Math.min(0.09, leftSpace * 0.5)));
  const y = boardCenterY - boardH * 0.5 - 0.048;
  const x0 = -Math.max(0.19, boardW * 0.3);
  return Array.from({ length: count }, (_, i) => ({ x: x0 - i * SLOT_GAP, y }));
}

// ---- Crown (crown.js) ----
// Where the crown goes: centred above the sand if the wall has room there, else on the free wall
// left of the sand, else resting on the sand's top edge. Returns { x, y, scale } in wall-local metres. Pure, unit-tested.
export const CROWN_W = 0.22, CROWN_H = 0.075;
export function crownPosition(layout, PW, PH) {
  const top = layout.boardCenterY + layout.boardH * 0.5;
  const room = PH * 0.5 - top;
  const scale = Math.min(1, (PW * 0.9) / CROWN_W);
  if (room >= CROWN_H * scale + 0.02) return { x: 0, y: top + Math.min(room * 0.5, 0.01 + CROWN_H * scale * 0.5 + 0.03), scale, above: true };
  // no room above: the free wall left of the sand, at its top (gem locks take the right side)
  const side = PW * 0.5 - layout.boardW * 0.5;
  const sideScale = Math.min(1, (side - 0.02) / CROWN_W);
  if (sideScale >= 0.5) return { x: -(layout.boardW * 0.5 + side * 0.5), y: top - CROWN_H * sideScale * 0.5 - 0.02, scale: sideScale, side: true };
  const s = Math.min(scale, 0.8);
  return { x: 0, y: top - CROWN_H * s * 0.5 - 0.01, scale: s, above: false };
}
