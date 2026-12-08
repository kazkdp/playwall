// Sand Carve: where everything sits on the wall (pure maths, no three.js, unit-tested).
// All values are wall-local metres: x right, y up, 0 = wall centre, +z out into the room.
//
// Everything is on the wall itself (Kas 2026-12-08: no frame, no fake layer in front of it).
// The sand is a slab set into the wall. The rest of the wall is a rough rock face a few
// centimetres behind the glass, and behind the sand opens a whole underground cavern
// (depth-world.js, a stencil depth window). Freed gems float in the cavern just behind the sand,
// where they were dug; the player reaches in to fetch them and slots them into glowing sockets
// carved into the rock face beside the sand (right, then left). The crown sits above the sand.
//   ┌──────────────── rock face (whole wall) ────────────────┐
//   │                       crown                            │
//   │ socket ┌────────────── sand ──────────────┐ socket     │
//   │ socket │   (cavern behind, gems float)    │ socket     │
//   │        └──────────────── chute ───────────┘   counter  │
//   └────────────────────────────────────────────────────────┘

export const SAND_Z = 0.02;          // the sand's front face, on the wall
export const WINDOW_Z = 0.0;         // the depth window's mask (just in front of the glass)
export const ROCK_Z = -0.022;        // the rock face around the sand (behind the glass)
export const GEM_HOME_Z = -0.04;     // where a freed gem floats: in the cavern, 6 cm behind the sand
export const SOCKET_Z = 0.008;       // the sockets' faces, on the wall

const MIN_SAND_H = 0.30;
const MAX_SAND_H = 1.10;
const MAX_SAND_W = 1.60;
const MIN_SAND_W = 0.36;
const MIN_ASPECT = 0.50;        // h / w. Levels are tested down to 0.50
const MAX_ASPECT = 1.35;
export const SIDE_ROOM = 0.105;  // rock kept beside the sand on each side, for the sockets
export const TOP_ROOM = 0.085;   // rock kept above the sand, for the crown
const BOTTOM_ROOM = 0.03;

// Comfortable reach zone around the player's eyes (Kas 2026-12-07: nobody should have to bend
// down to the floor to finish a path). Works for a child and an adult because it follows the eyes.
export const REACH_ABOVE_EYE = 0.10;  // top of the sand: a little above eye level
export const REACH_BELOW_EYE = 0.75;  // bottom of the sand (and the chute): about waist height
const MIN_CHUTE_ABOVE_FLOOR = 0.35;   // the chute always has room for marbles to fall out

// eyeY: the player's eye height in wall-local metres when the game opens (null when unknown).
export function computeBoardLayout(PW, PH, floorY, eyeY = null) {
  const wallTop = PH * 0.5, wallBot = -PH * 0.5;
  let sandTop = wallTop - TOP_ROOM;
  let sandBot = wallBot + BOTTOM_ROOM;
  if (Number.isFinite(eyeY)) {
    const reachTop = eyeY + REACH_ABOVE_EYE;
    const reachBot = Math.max(eyeY - REACH_BELOW_EYE, floorY + MIN_CHUTE_ABOVE_FLOOR);
    if (sandTop > reachTop) sandTop = Math.max(reachTop, sandBot + MIN_SAND_H);
    if (sandBot < reachBot) sandBot = Math.min(reachBot, sandTop - MIN_SAND_H);
  }
  // never shorter than MIN_SAND_H: use the wall's margins (up first, then down)
  if (sandTop - sandBot < MIN_SAND_H) {
    sandTop = Math.min(wallTop - 0.02, sandBot + MIN_SAND_H);
    sandBot = Math.max(wallBot + 0.01, sandTop - MIN_SAND_H);
  }
  let boardH = Math.min(MAX_SAND_H, sandTop - sandBot);
  let boardW = Math.min(MAX_SAND_W, Math.max(MIN_SAND_W, PW - SIDE_ROOM * 2));
  if (boardH / boardW < MIN_ASPECT) boardW = boardH / MIN_ASPECT;            // spare width stays rock
  else if (boardH / boardW > MAX_ASPECT) boardH = boardW * MAX_ASPECT;       // narrow wall: shorter sand
  // the sand sits at the top of its zone (closer to the eyes)
  sandTop = Math.min(sandTop, sandBot + boardH);
  sandBot = sandTop - boardH;
  const boardCenterY = (sandTop + sandBot) * 0.5;

  return {
    boardW, boardH, boardCenterY, floorY,
    padL: 0, padR: 0, padT: 0, padB: 0, padFracL: 0, padFracR: 0, padFracT: 0, padFracB: 0,
    visW: boardW, visH: boardH, visCenterX: 0, visCenterY: boardCenterY,
    sandZ: SAND_Z,
    sandTop, sandBot,
    wall: { x0: -PW * 0.5, x1: PW * 0.5, y0: wallBot, y1: wallTop, w: PW, h: PH },
    sideW: Math.max(0, (PW - boardW) * 0.5),
    topRoom: Math.max(0, wallTop - sandTop),
    bottomRoom: Math.max(0, sandBot - wallBot),
  };
}

// ---- Gem sockets (gem-slots.js) ----
const SLOT_GAP = 0.11;   // metres between sockets
export const SOCKET_HALF = 0.04;

// Sockets are carved into the rock face beside the sand, a little below its top edge: the first
// right of the sand, the second left, then down again. When the wall has no rock beside the sand
// they sit above it, either side of the crown. They never cover the sand. Pure, unit-tested.
export function slotPositions(layout, PW, count) {
  if (count <= 0) return [];
  const side = layout.sideW ?? Math.max(0, (PW - layout.boardW) * 0.5);
  if (side >= SOCKET_HALF * 2 + 0.01) {
    const off = layout.boardW * 0.5 + Math.min(side * 0.5, SOCKET_HALF + 0.035);
    const top = layout.sandTop - 0.07;
    const gap = Math.min(SLOT_GAP, (layout.boardH - 0.1) / Math.max(1, Math.ceil(count / 2)));
    return Array.from({ length: count }, (_, i) => {
      const s = i % 2 === 0 ? 1 : -1;
      return { x: s * off, y: top - Math.floor(i / 2) * gap, z: SOCKET_Z };
    });
  }
  // no room at the sides: a row above the sand, outside the crown
  const y = layout.sandTop + Math.max(SOCKET_HALF + 0.005, (layout.topRoom ?? 0.08) * 0.5);
  return Array.from({ length: count }, (_, i) => {
    const s = i % 2 === 0 ? 1 : -1;
    return { x: s * (CROWN_W * 0.5 + 0.06 + Math.floor(i / 2) * SLOT_GAP), y, z: SOCKET_Z };
  });
}

// ---- Crown (crown.js) ----
// The crown sits on the rock above the middle of the sand; with too little rock there, it rests
// on the sand's top edge, a little smaller. Returns { x, y, scale, z } (y = the crown's centre).
export const CROWN_W = 0.22, CROWN_H = 0.075;
export function crownPosition(layout, PW, PH) {
  const room = layout.topRoom ?? (PH * 0.5 - layout.sandTop);
  const above = room >= CROWN_H * 0.7;
  const scale = Math.min(1, (layout.boardW * 0.5) / CROWN_W, above ? (room * 0.9) / CROWN_H : 0.8);
  const h = CROWN_H * scale;
  const y = above ? layout.sandTop + room * 0.5 : layout.sandTop - h * 0.15;
  return { x: 0, y, scale, above, z: SAND_Z + 0.004 };
}

// ---- Freed gems (gem-slots.js) ----
// Where a freed gem floats in the cavern: right behind where it was dug, kept inside the sand's
// opening and clear of other floating gems. Pure, unit-tested.
export function gemHome(layout, x, y, taken = []) {
  const hx = layout.boardW * 0.5 - 0.04, top = layout.sandTop - 0.04, bot = layout.sandBot + 0.04;
  let gx = Math.max(-hx, Math.min(hx, x));
  const gy = Math.max(bot, Math.min(top, y));
  for (let k = 0; k < 6; k++) {
    if (!taken.some(t => Math.hypot(t.x - gx, t.y - gy) < 0.07)) break;
    gx += gx < 0 ? 0.075 : -0.075;
  }
  return { x: gx, y: gy, z: GEM_HOME_Z };
}
