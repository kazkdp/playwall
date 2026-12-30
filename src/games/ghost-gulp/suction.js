import { TUNE } from './soup.js';

// Ray starts at the moving brass rim, in glass coordinates.
export function aim(p,ray,y) {
  const flat=Math.hypot(ray.dx,ray.dz);
  if(flat>.001) {p.dx=ray.dx/flat;p.dz=ray.dz/flat;}
  const range=ray.dy<0?Math.min(TUNE.reach,Math.max(0,ray.y-y)*flat/-ray.dy):TUNE.reach;
  p.x=ray.x+p.dx*range;p.z=ray.z+p.dz*range;
}
