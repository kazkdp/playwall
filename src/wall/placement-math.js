// All lengths are metres; the wall is upright. Its local X/Y plane is the face,
// and yaw 0 means the face points along +Z.
export const LIMITS = Object.freeze({ minWidth: 0.6, maxWidth: 2.8, minHeight: 0.4, maxHeight: 1.8 });
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// Rotate a wall-local offset (x, y, z) by yaw into room space.
export function toRoom(local, yaw) {
  const c=Math.cos(yaw), s=Math.sin(yaw);
  return {x:local.x*c+local.z*s, y:local.y, z:-local.x*s+local.z*c};
}
// Inverse of toRoom.
export function toLocal(offset, yaw) { return toRoom(offset, -yaw); }

// Corner drag in wall-local coordinates. The opposite corner stays fixed.
export function resizeFromCorner(fixed, dragged, sx, sy) {
  const width = clamp((dragged.x - fixed.x) * sx, LIMITS.minWidth, LIMITS.maxWidth);
  const height = clamp((dragged.y - fixed.y) * sy, LIMITS.minHeight, LIMITS.maxHeight);
  return { width, height, centerX: fixed.x + sx * width / 2, centerY: fixed.y + sy * height / 2 };
}

// Frame drag: the held edge point stays under the hand and the wall keeps its
// angle (no turning while held). `local` is the held point in wall-local space.
export function moveFrame(hand, local, yaw) {
  const o=toRoom(local, yaw);
  return {x:hand.x-o.x, y:hand.y-o.y, z:hand.z-o.z};
}

// Side edge drag (Kas 2026-12-17: in a new room the wall came up sideways and
// could only be slid): the wall swings like a door round its other side edge,
// upright. pivot: the other side edge's middle (room); side: +1 when the
// right edge is held, -1 the left; viewer: the adult's head. Returns the new
// {yaw, x, z}, or null when the hand is too close to the pivot to aim, or the
// swing would turn the wall's face away from the adult.
export function swingFrame(hand, pivot, side, width, viewer, minReach = .1) {
  const dx = hand.x - pivot.x, dz = hand.z - pivot.z, len = Math.hypot(dx, dz);
  if (len < minReach) return null;
  // the wall's +x in the room is (cos yaw, -sin yaw); the held edge lies side * that from the pivot
  const yaw = Math.atan2(-side * dz, side * dx);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const x = pivot.x + side * width / 2 * c, z = pivot.z - side * width / 2 * s;
  // its face points along (sin yaw, cos yaw): keep it towards the adult
  if (viewer && (viewer.x - x) * s + (viewer.z - z) * c <= 0) return null;
  return { yaw, x, z };
}
