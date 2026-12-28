// Pure coordinates, standing-height ergonomics, ramp surface, and scoring ring layout
// for Skee-Roll. Stage units are metres before uniform scaling to the PlayWall aperture;
// +X is right, +Y is up, +Z points out of the glass into the room toward the player.

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

// Ball & alley dimensions (stage metres)
export const BALL_R = 0.042;
export const LANE_HALF_W = 0.255;
export const RAIL_W = 0.048;
export const RAIL_H = 0.072;

// Longitudinal landmarks along Z (z = 0 is the glass plane)
export const Z_RAMP_START = -0.78;
export const Z_RAMP_END = -1.05;
export const RAMP_LEN = Z_RAMP_START - Z_RAMP_END; // 0.27 m curved jump lip
export const RUN_SLOPE = 0.03; // gentle upward incline along the wooden run
export const RAMP_CURVE_K = 0.132; // quadratic lift -> ~45.2 deg exit angle

// Target board plane behind the jump lip
export const BOARD_Z0 = -1.16;
export const BOARD_Y0 = 0.08;
export const BOARD_ANGLE = (32 * Math.PI) / 180; // 32 deg from horizontal
export const BOARD_COS = Math.cos(BOARD_ANGLE);
export const BOARD_SIN = Math.sin(BOARD_ANGLE);
export const BOARD_LEN = 0.66;
export const BOARD_HALF_W = LANE_HALF_W;

// Backstop baffle behind the top of the board
export const BACKSTOP_Z = BOARD_Z0 - BOARD_LEN * BOARD_COS; // ~-1.72
export const BACKSTOP_Y = BOARD_Y0 + BOARD_LEN * BOARD_SIN; // ~0.43

// Physics constants
export const GRAVITY = 5.8;
export const RACK_SIZE = 9;
export const RACK_SLOTS = 3;
export const MAX_ACTIVE_BALLS = 6;

// Helper: deck height on the flat sloped run at z = Z_RAMP_START
export const Y_RAMP_START = (0.35 - Z_RAMP_START) * RUN_SLOPE; // ~0.0339

/**
 * Evaluate the wooden lane + curved jump ramp surface height and tangent at z.
 * Valid for z in [Z_RAMP_END, front].
 */
export function laneSurface(z, out = { y: 0, slope: 0, ny: 1, nz: 0 }) {
  if (z >= Z_RAMP_START) {
    const y = (0.35 - z) * RUN_SLOPE;
    const slope = RUN_SLOPE;
    const inv = 1 / Math.hypot(1, slope);
    out.y = y;
    out.slope = slope;
    out.ny = inv;
    out.nz = slope * inv;
    return out;
  }
  const u = clamp((Z_RAMP_START - z) / RAMP_LEN, 0, 1);
  const y = Y_RAMP_START + RUN_SLOPE * RAMP_LEN * u + RAMP_CURVE_K * u * u;
  const slope = RUN_SLOPE + (2 * RAMP_CURVE_K * u) / RAMP_LEN;
  const inv = 1 / Math.hypot(1, slope);
  out.y = y;
  out.slope = slope;
  out.ny = inv;
  out.nz = slope * inv;
  return out;
}

// Precomputed launch kinematics at the ramp lip (u = 1)
const _lip = laneSurface(Z_RAMP_END);
export const LIP_Y = _lip.y;
export const LIP_SLOPE = _lip.slope;
export const LIP_COS = 1 / Math.hypot(1, LIP_SLOPE);
export const LIP_SIN = LIP_SLOPE * LIP_COS;

/**
 * Convert board surface coordinates (x, s) to stage (x, y, z).
 * s = 0 is the bottom edge of the target board; s increases up the board.
 */
export function boardPoint(x, s, out = { x: 0, y: 0, z: 0 }) {
  out.x = x;
  out.y = BOARD_Y0 + s * BOARD_SIN;
  out.z = BOARD_Z0 - s * BOARD_COS;
  return out;
}

/**
 * Project a stage point (x, y, z) onto the target board plane:
 * returns s (distance up board) and d (signed height perpendicular to board normal).
 */
export function boardCoords(y, z, out = { s: 0, d: 0 }) {
  const dy = y - BOARD_Y0;
  const dz = BOARD_Z0 - z; // positive going back along -Z
  out.s = dz * BOARD_COS + dy * BOARD_SIN;
  // Normal of the tilted board facing up and toward player: (0, BOARD_COS, BOARD_SIN)
  out.d = dy * BOARD_COS - dz * BOARD_SIN;
  return out;
}

// Scoring rings: center column (10, 20, 30, 50) + two top corner bonus cups (100, 100).
// Every ring's hole radius is comfortably larger than BALL_R (0.042 m), plus a forgiving funnel rim.
const RAW_RINGS = [
  { id: 'r10', points: 10, x: 0, s: 0.115, holeR: 0.072, funnelR: 0.102, color: 0xffb347, tier: 0 },
  { id: 'r20', points: 20, x: 0, s: 0.258, holeR: 0.067, funnelR: 0.095, color: 0xff7043, tier: 1 },
  { id: 'r30', points: 30, x: 0, s: 0.394, holeR: 0.063, funnelR: 0.09, color: 0x35d6e8, tier: 2 },
  { id: 'r50', points: 50, x: 0, s: 0.524, holeR: 0.059, funnelR: 0.085, color: 0xff4d8d, tier: 3 },
  { id: 'r100L', points: 100, x: -0.17, s: 0.562, holeR: 0.056, funnelR: 0.082, color: 0xffd43b, tier: 4 },
  { id: 'r100R', points: 100, x: 0.17, s: 0.562, holeR: 0.056, funnelR: 0.082, color: 0xffd43b, tier: 4 },
];

export const RINGS = RAW_RINGS.map((r) => {
  const p = boardPoint(r.x, r.s);
  return Object.freeze({ ...r, y: p.y, z: p.z });
});

/**
 * Compute stage placement & scale for any PlayWall size and standing player eye height.
 * Places the front ball rack and lane entry at comfortable standing waist-to-chest height
 * while guaranteeing full sightline clearance to the target board and marquee scoreboard
 * AND keeping the right-edge PlayWall pull-ring unobstructed.
 */
export function layout(width, height, eye = { x: 0, y: 0.22, z: 0.85 }, glass = 0, floor = -1.35) {
  const scale = Math.min(1.05, (width - 0.02) / 0.96, height / 0.72);
  // Keep lane entry ~48 cm below standing eye height (comfortable waist-to-chest height),
  // clamped so the deck stays above the bottom bezel and the scoreboard fits cleanly below the top.
  const y = clamp(eye.y - 0.48, -0.5 * height + 0.09 * scale, 0.5 * height - 0.54 * scale);
  // Front edge extends naturally into the room within easy standing arm reach.
  const front = clamp(eye.z - glass - 0.34, 0.24, 0.5) / scale;
  // Preserve 24 cm clearance disc around the home pull-ring docked outside the wall's right edge.
  const ringY = clamp(-floor, 0.85, 1.4) + floor;
  const gapY = y + 0.06 * scale - ringY;
  const guard = Math.sqrt(Math.max(0, 0.24 ** 2 - gapY ** 2));
  const x = Math.min(0, width / 2 + 0.045 - guard - (LANE_HALF_W + RAIL_W + 0.04) * scale);

  return {
    scale,
    x,
    y,
    glass,
    front,
    floor: Math.min(-0.28, (floor - y) / scale),
    width: width / scale,
    height: height / scale,
    top: (0.5 * height - y) / scale,
    bottom: (-0.5 * height - y) / scale,
  };
}

/**
 * Front wooden ball rack slot coordinates (3 ready balls right at the front edge of the lane).
 */
export function rackSlotPositions(front) {
  const z = front + 0.015;
  const y = laneSurface(front).y + BALL_R + 0.024;
  return [
    { x: -0.135, y, z },
    { x: 0, y, z },
    { x: 0.135, y, z },
  ];
}
