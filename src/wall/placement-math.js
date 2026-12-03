// All lengths are metres; the wall is upright. Its local X/Y plane is the face.
export const LIMITS = Object.freeze({ minWidth: 0.6, maxWidth: 2.8, minHeight: 0.4, maxHeight: 1.8 });
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// Coordinates are in the original wall-local frame. Keep the opposite corner fixed.
export function resizeFromCorner(fixed, dragged, sx, sy) {
  const width = clamp((dragged.x - fixed.x) * sx, LIMITS.minWidth, LIMITS.maxWidth);
  const height = clamp((dragged.y - fixed.y) * sy, LIMITS.minHeight, LIMITS.maxHeight);
  return { width, height, centerX: fixed.x + sx * width / 2, centerY: fixed.y + sy * height / 2 };
}

export function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) inside = !inside;
  }
  return inside;
}

// Minimum floor-relative height of toolbar centre. Bottom row remains above .85m.
export function setupControlY(wallCenterY) { return Math.max(0,.98-wallCenterY); }
// Upright yaw facing the viewer. No translation and no dependence on room planes.
export function facingYaw(wall, viewer) {
  const x=viewer.x-wall.x,z=viewer.z-wall.z;
  return Math.hypot(x,z)<.001?null:Math.atan2(x,z);
}
