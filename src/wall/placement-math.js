// All lengths are metres; the wall is upright. Its local X/Y plane is the face.
export const LIMITS = Object.freeze({ minWidth: 0.6, maxWidth: 2.8, minHeight: 0.4, maxHeight: 1.8 });
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// Upright yaw facing the viewer. No translation and no dependence on room planes.
export function facingYaw(wall, viewer) {
  const x=viewer.x-wall.x,z=viewer.z-wall.z;
  return Math.hypot(x,z)<.001?null:Math.atan2(x,z);
}
