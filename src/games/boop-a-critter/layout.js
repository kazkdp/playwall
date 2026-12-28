// Pure ergonomic layout for Boop-a-Critter (no Three.js so it can be unit-tested).
// Coordinates are booth-root metres: glass at z = 0, +x right, +y up, +z toward player.
//
// Critical Quest 3 ergonomic rule: the wooden critter stage is tilted ~45 deg
// facing directly toward the standing player at chest-to-eye height, protruding
// gently forward from the wall so both bare hands slap freely with zero neck
// strain and zero wall clipping.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 45 degrees tilt: local +Z (critter pop axis) points up-and-toward player
// along (0, +sin(45°), +cos(45°)).
export const STAGE_TILT = Math.PI / 4;
export const STAGE_SIN = Math.sin(STAGE_TILT);
export const STAGE_COS = Math.cos(STAGE_TILT);

// PlaySystem reserves 0.22 m around the Home pull-ring; keep holes clear of it.
export const RING_KEEP = 0.27;

// Seen from eye e, project a point behind the glass onto the glass plane, and reverse.
export const onGlass = (v, ev, ez, d) => ev + (v - ev) * ez / (ez + d);
export const behindGlass = (w, ev, ez, d) => ev + (w - ev) * (ez + d) / ez;

// Staggered 7-hole layout (3 upper row, 4 lower row) in normalized board units,
// scaled by board scale `s`. Generous spacing (> 3.2x hole radius center-to-center)
// so fast bare-hand slaps cleanly target individual holes.
const HOLE_LAYOUT = [
  // Upper row (3 holes)
  { id: 0, row: 0, col: 0, u: -0.21, v: 0.106 },
  { id: 1, row: 0, col: 1, u: 0.0, v: 0.106 },
  { id: 2, row: 0, col: 2, u: 0.21, v: 0.106 },
  // Lower row (4 holes, staggered)
  { id: 3, row: 1, col: 0, u: -0.27, v: -0.106 },
  { id: 4, row: 1, col: 1, u: -0.09, v: -0.106 },
  { id: 5, row: 1, col: 2, u: 0.09, v: -0.106 },
  { id: 6, row: 1, col: 3, u: 0.27, v: -0.106 },
];

// Comfortable neighboring twin pairs (left hand + right hand simultaneous double slap).
export const TWIN_PAIRS = [
  [0, 1],
  [1, 2],
  [0, 2],
  [3, 4],
  [4, 5],
  [5, 6],
  [3, 5],
  [4, 6],
  [0, 4],
  [2, 5],
];

// Convert a stage-local point (u right, v up-slope, w outward pop normal)
// into booth coordinates (x, y, z). Writes into `out` to allow zero allocations.
export function stageToBooth(stage, u, v, w, out = { x: 0, y: 0, z: 0 }) {
  out.x = stage.x + u;
  out.y = stage.y + v * STAGE_COS + w * STAGE_SIN;
  out.z = stage.z - v * STAGE_SIN + w * STAGE_COS;
  return out;
}

// Convert a booth-space point (x, y, z) into stage-local coordinates (u, v, w).
// Writes into `out` to allow zero allocations.
export function boothToStage(stage, x, y, z, out = { u: 0, v: 0, w: 0 }) {
  const dx = x - stage.x;
  const dy = y - stage.y;
  const dz = z - stage.z;
  out.u = dx;
  out.v = dy * STAGE_COS - dz * STAGE_SIN;
  out.w = dy * STAGE_SIN + dz * STAGE_COS;
  return out;
}

// Compute booth & 45° stage dimensions once on entry so the stage stays rock-solid.
export function fitBooth(PW, PH, eye = { x: 0, y: 0.14, z: 0.85 }, floor = -1.4, ring = { x: PW / 2 + 0.045, y: 0 }) {
  const k = clamp(Math.min(PW / 1.1, PH / 0.66), 0.78, 1.28);
  const s = clamp(k, 0.84, 1.12); // board/hole scale stays near physical hand size
  const ex = clamp(eye.x, -PW / 2, PW / 2);
  const ey = eye.y;
  const ez = clamp(eye.z, 0.55, 1.55);

  const holeR = 0.055 * s;
  const popHeight = 0.128 * s;
  const stageW = 0.76 * s;
  const stageH = 0.42 * s;
  const stageThick = 0.15 * s;

  // Chest-to-eye height: ~24 cm below eyes so standing player sees all 7 holes
  // straight ahead/slightly down with zero neck strain, never waist-down.
  const floorChest = floor + 0.84;
  let stageY = clamp(ey - 0.24, Math.max(floorChest, -PH / 2 + 0.08), ey - 0.14);
  // Keep top of the tilted stage cleanly below the top arch marquee.
  const maxStageY = PH / 2 - 0.17 * k - (stageH * 0.5) * STAGE_COS;
  stageY = Math.min(stageY, maxStageY);

  // Protrude gently toward the player so upper-row holes sit cleanly in front of
  // the glass (z > 0.08) while all 7 holes stay framed and within natural reach.
  const minZForClearance = (stageH * 0.5) * STAGE_SIN + 0.075;
  const idealZ = ez - 0.50;
  const stageZ = clamp(idealZ, minZForClearance, 0.34);

  // Keep rightmost hole clear of the Home pull-ring keepout disc.
  let stageX = clamp(ex * 0.35, -PW * 0.12, PW * 0.12);
  const maxHoleU = 0.27 * s;
  for (const rowV of [0.106 * s, -0.106 * s]) {
    const hy = stageY + rowV * STAGE_COS;
    const dy = hy - ring.y;
    if (Math.abs(dy) < RING_KEEP) {
      const safeX = ring.x - Math.sqrt(Math.max(0, RING_KEEP * RING_KEEP - dy * dy)) - maxHoleU - holeR * 0.6;
      stageX = Math.min(stageX, safeX);
    }
  }
  stageX = clamp(stageX, -PW * 0.25, PW * 0.12);

  const stage = {
    x: stageX,
    y: stageY,
    z: stageZ,
    w: stageW,
    h: stageH,
    thick: stageThick,
    tilt: STAGE_TILT,
    normal: { x: 0, y: STAGE_SIN, z: STAGE_COS },
    upSlope: { x: 0, y: STAGE_COS, z: -STAGE_SIN },
    holeR,
    popHeight,
  };

  // Precompute all 7 holes in both stage-local and booth coordinates.
  const holes = HOLE_LAYOUT.map(h => {
    const u = h.u * s;
    const v = h.v * s;
    const pos = stageToBooth(stage, u, v, 0);
    const tip = stageToBooth(stage, u, v, popHeight);
    return {
      id: h.id,
      row: h.row,
      col: h.col,
      u,
      v,
      r: holeR,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      tipX: tip.x,
      tipY: tip.y,
      tipZ: tip.z,
    };
  });

  // Back carnival tent enclosure behind the glass (stencil 0x80).
  const back = -0.82 * clamp(k, 0.85, 1.18);
  const seeBack = (PW / 2) * (ez - back) / ez;
  const booth = {
    back,
    halfW: seeBack + 0.36,
    floor: Math.min(-PH / 2 - 0.18, stageY - 0.55),
    ceil: behindGlass(PH / 2 + 0.05, ey, ez, -back) + 0.12,
  };

  // Top marquee arch & diegetic score + combo bulbs sit cleanly across the top of the booth.
  const arch = {
    y: PH / 2 - 0.02 * k,
    z: 0.065 * k,
    w: PW + 0.08 * k,
    h: 0.155 * k,
  };

  return {
    PW,
    PH,
    k,
    s,
    eye: { x: ex, y: ey, z: ez },
    floor,
    ring,
    stage,
    holes,
    booth,
    arch,
  };
}
