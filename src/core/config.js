export const VERSION = '0.2.0-dev';
export const WALL = Object.freeze({ width: 1.6, height: 0.9, depth: 0.035, centerY: 1.35, distance: 1.6 });
export function validateWall(wall) {
  return ['width','height','depth','centerY','distance'].every(key => Number.isFinite(wall[key]) && wall[key] > 0);
}
