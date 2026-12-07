// Beat Smash layout: where lanes, portals, strike rings and jukebox orbs go.
// Pure maths on plain {x, y, z} objects (wall coordinates: origin at the wall's
// centre, +x right, +y up, +z out of the wall towards the player), so it is
// unit tested in Node.
//
// Ergonomics (spec): blocks arrive at chest to lower-eye height
// (eye - 0.15 m to eye - 0.28 m), in a gentle arc in front of the player at a
// comfortable arm's reach, and never come inside a ~0.58 m bubble around the
// head. Lanes follow the player slowly (see the game's anchor), so a child
// never has to reach high or chase them.

export const LANE_X = [-0.40, -0.14, 0.14, 0.40];   // across, from the player's middle
export const LANE_DY = [-0.17, -0.26, -0.26, -0.17]; // below the eyes (outer lanes a little higher)
export const LANE_REACH = [0.47, 0.56, 0.56, 0.47];  // forward from the eyes (the arc: outer lanes closer)
export const STRIKE_MIN_Z = 0.32;   // a strike ring never sits closer to the wall than this
export const HEAD_BUBBLE = 0.58;    // blocks never come closer than this to the head
export const ORB_COL = 0.17;        // wall width kept free for the jukebox orbs on the left edge
export const PORTAL_EDGE = 0.1;     // portals stay this far inside the wall's edges

export const laneSide = lane => (lane < 2 ? 'left' : 'right');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The strike point of a lane for a player whose eyes are at `eye`.
export function strikePoint(eye, lane, out = { x: 0, y: 0, z: 0 }) {
  out.x = eye.x + LANE_X[lane];
  out.y = eye.y + LANE_DY[lane];
  out.z = Math.max(STRIKE_MIN_Z, eye.z - LANE_REACH[lane]);
  return out;
}

// The portal on the wall a lane's blocks come out of. Portals follow the
// player across the wall but stay inside it, clear of the orb column, and
// always in lane order; on a narrow wall they squeeze together.
export function portalPoint(eye, lane, PW, PH, out = { x: 0, y: 0, z: 0 }) {
  const x0 = -PW / 2 + ORB_COL + PORTAL_EDGE, x1 = PW / 2 - PORTAL_EDGE;
  const span = Math.max(0, x1 - x0);
  const sp = Math.min(0.3, span / 3);
  const cx = clamp(eye.x, x0 + 1.5 * sp, x1 - 1.5 * sp);
  out.x = span > 0 ? cx + (lane - 1.5) * sp : (x0 + x1) / 2;
  out.y = clamp(eye.y + LANE_DY[lane] + 0.04, -PH / 2 + PORTAL_EDGE, PH / 2 - PORTAL_EDGE);
  out.z = 0.03;
  return out;
}

// A block's position on its way from the portal (u = 0) to the strike point
// (u = 1), with a small lift in the middle so it reads as being thrown.
export function pathPoint(p0, s, u, out) {
  out.x = p0.x + (s.x - p0.x) * u;
  out.y = p0.y + (s.y - p0.y) * u + 0.06 * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
  out.z = p0.z + (s.z - p0.z) * u;
  return out;
}

// Does the segment a->b (a moving hand) pass within r of c? Swept test, so a
// fast punch that jumps past a block between two frames still hits it.
export function segmentHitsSphere(ax, ay, az, bx, by, bz, cx, cy, cz, r) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len2 = dx * dx + dy * dy + dz * dz;
  let t = len2 > 1e-12 ? ((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / len2 : 0;
  t = clamp(t, 0, 1);
  const px = ax + dx * t - cx, py = ay + dy * t - cy, pz = az + dz * t - cz;
  return px * px + py * py + pz * pz <= r * r;
}

// The three jukebox orbs: a column on the wall's left edge (the home
// pull-ring lives on the right edge), around chest height, inside the wall.
export function orbPoints(PW, PH, eyeY) {
  const n = 3, gap = Math.min(0.17, (PH - 0.12) / n);
  const cy = clamp(eyeY - 0.22, -PH / 2 + 0.06 + gap, PH / 2 - 0.06 - gap);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: -PW / 2 + ORB_COL / 2, y: cy + (1 - i) * gap, z: 0.1 });
  return out;
}

// Where the player's eyes count as being for the lanes: the head, kept in a
// sensible box in front of the wall (desktop or lost tracking: a default).
export function clampEye(head, PW, out = { x: 0, y: 0, z: 0 }) {
  const ok = head && Number.isFinite(head.x) && Number.isFinite(head.y) && Number.isFinite(head.z);
  out.x = ok ? clamp(head.x, -PW / 2 - 0.3, PW / 2 + 0.3) : 0;
  out.y = ok ? head.y : 0.15;
  out.z = ok ? clamp(head.z, 0.9, 3.5) : 1.3; // closer than 0.9 m the strike rings would crowd the head
  return out;
}
