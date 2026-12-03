// All lengths are metres; the wall is upright. Its local X/Y plane is the face,
// and yaw 0 means the face points along +Z.
export const LIMITS = Object.freeze({ minWidth: 0.6, maxWidth: 2.8, minHeight: 0.4, maxHeight: 1.8 });
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// Upright yaw facing the viewer. No translation and no dependence on room planes.
export function facingYaw(wall, viewer) {
  const x=viewer.x-wall.x,z=viewer.z-wall.z;
  return Math.hypot(x,z)<.001?null:Math.atan2(x,z);
}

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

// Frame drag: the held edge point stays under the hand and the wall turns,
// upright, to face the viewer. `local` is the held point in wall-local space.
export function dragFrame(hand, local, viewer, previousYaw) {
  const guess=toRoom(local, previousYaw);
  const yaw=facingYaw({x:hand.x-guess.x, z:hand.z-guess.z}, viewer) ?? previousYaw;
  const o=toRoom(local, yaw);
  return { yaw, center: {x:hand.x-o.x, y:hand.y-o.y, z:hand.z-o.z} };
}
