import { Box3, Vector3 } from 'three';

export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const ease = t => (t = clamp(t), t * t * (3 - 2 * t));
export const finite = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

// Stage metres throughout. XR mesh bounds arrive in world axes, including on rotated walls.
export function survey(group, room, area, planes) {
  group.updateWorldMatrix(true, false);
  const inv = group.matrixWorld.clone().invert(), boxes = [], edges = [];
  const floor = area.floorY;
  for (const b of room.furniture?.() || []) {
    const box = new Box3(new Vector3().fromArray(b.min), new Vector3().fromArray(b.max)).applyMatrix4(inv);
    if (box.max.y > floor + .04) boxes.push(box);
  }
  for (const [obj, plane] of planes || []) {
    if (!obj || !plane?.polygon?.length) continue;
    obj.updateWorldMatrix(true, false);
    const m = inv.clone().multiply(obj.matrixWorld);
    const pts = Array.from(plane.polygon, p => new Vector3(p.x, p.y || 0, p.z).applyMatrix4(m));
    const label = String(plane.semanticLabel || '').toLowerCase();
    if (plane.orientation === 'vertical' || /^(wall|wall_face|door|window|floor)$/.test(label)) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i+1)%pts.length];
        if (Math.hypot(b.x-a.x,b.z-a.z) > .02) edges.push([a,b]);
      }
    } else if (label !== 'ceiling') {
      const box = new Box3().setFromPoints(pts);
      if (box.max.y > floor+.12 && box.min.y < area.ceilY-.08) {
        box.min.y = floor;
        boxes.push(box);
      }
    }
  }
  return { ...area, boxes, edges, glass: room.glassZ, floor };
}

export function clear(s, x, y, z, r, floor = false) {
  if (x-r < s.x0 || x+r > s.x1 || z+r > s.z1 || y+r > s.ceilY) return false;
  if (floor && z-r < Math.max(.025,s.z0)) return false;
  for (const [a,b] of s.edges) {
    const dx = b.x-a.x, dz = b.z-a.z;
    const t = clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
    if ((x-a.x-t*dx)**2+(z-a.z-t*dz)**2 < r*r) return false;
  }
  for (const b of s.boxes) {
    if (b.min.y > y+r || (!floor && b.max.y < y-r)) continue;
    if ((x-clamp(x,b.min.x,b.max.x))**2+(z-clamp(z,b.min.z,b.max.z))**2 < r*r) return false;
  }
  return true;
}
