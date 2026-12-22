import { clamp } from './dive.js';

// Metres in the wall frame. Keep the landing left of the bellows, away
// from the right-hand home ring and below the player's sightline.
export const PIN_RADIUS = 0.055;
export function perch(eye, pump) {
  return {
    x: Math.min(pump.x - 0.21, clamp(eye.x, -0.12, 0.12) - 0.132),
    y: eye.y - 0.225,
    z: Math.max(0.109, eye.z - 0.405),
  };
}

// Ease out of the socket toward the viewer before banking across the wall.
// The last small bounce settles at the same height as the idle float.
export function launchPose(out, start, end, elapsed) {
  const t = clamp(elapsed / 0.97);
  const u = t * t * (3 - 2 * t);
  out.x = start.x + (end.x - start.x) * u;
  out.y = start.y + (end.y - start.y) * u + 0.126 * 4 * t * (1 - t) ** 2 - 0.014 * Math.sin(Math.PI * u * 2);
  out.z = start.z + (end.z - start.z) * (1 - (1 - t) ** 3);
  return u;
}
