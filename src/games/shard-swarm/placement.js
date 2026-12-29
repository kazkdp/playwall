import { Box3, Matrix4, Vector3, SceneUnderstandingSystem, XRPlane } from '@iwsdk/core';
import { blocksRoute, ENTRY } from './layout.js';

// SDK room geometry can veto a placement. It cannot establish that an area
// is clear: always require a deliberate confirmation in live passthrough.
export function routeBlocked(world, room, group, root, width) {
  root.updateWorldMatrix(true,false);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const map = new Matrix4().multiplyMatrices(inverse,group.matrixWorld);
  // Do not lead the player back through the fixed PlayWall.
  const a = new Vector3(-width/2,0,0).applyMatrix4(map);
  const b = new Vector3( width/2,0,0).applyMatrix4(map);
  if (blocksRoute(a,b)) return true;
  for (const item of room?.furniture?.() ?? []) {
    const box = new Box3(new Vector3(...item.min),new Vector3(...item.max)).applyMatrix4(inverse);
    if (box.max.y<.035 || box.min.y>2.2) continue;
    if (box.max.z>=-1.02 && box.min.z<=1.02 && box.min.x<=1.02 && box.max.x>=-1.02) return true;
    if (box.max.z>=.95 && box.min.z<=ENTRY+.08 && box.min.x<=.62 && box.max.x>=-.62) return true;
  }
  const sys = world?.getSystem?.(SceneUnderstandingSystem);
  let hasFloor=false, fitsFloor=false;
  for (const entity of sys?.queries?.planeEntities?.entities ?? []) {
    const plane = entity.getValue(XRPlane,'_plane');
    if (!entity.object3D || !plane?.polygon?.length) continue;
    entity.object3D.updateWorldMatrix(true,false);
    map.multiplyMatrices(inverse,entity.object3D.matrixWorld);
    const points=Array.from(plane.polygon,p=>new Vector3(p.x,p.y??0,p.z).applyMatrix4(map));
    const label=plane.semanticLabel?.toLowerCase();
    if (label==='floor') {
      // Require the centre to be inside the scanned floor, and the route
      // not to cross its perimeter, even for a non-convex floor plan.
      hasFloor=true;
      let inside=false, crosses=false;
      for (let i=0,j=points.length-1;i<points.length;j=i++) {
        const p=points[i], q=points[j];
        if ((p.z>0)!==(q.z>0) && p.x-p.z*(q.x-p.x)/(q.z-p.z)>0) inside=!inside;
        if (blocksRoute(p,q)) crosses=true;
      }
      if (inside && !crosses) fitsFloor=true;
    } else if (plane.orientation==='vertical' || label==='table' || label==='couch') {
      if (points.every(p=>p.y>2.2) || points.every(p=>p.y<.035)) continue;
      for (let i=0;i<points.length;i++) if (blocksRoute(points[i],points[(i+1)%points.length])) return true;
    }
  }
  return hasFloor && !fitsFloor;
}
