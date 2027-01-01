import { Box3, Matrix4, Vector3, SceneUnderstandingSystem, XRPlane, XRMesh } from '@iwsdk/core';
import { blocksRoute, ENTRY } from './layout.js';

// A wall game does not get room.furniture(). Read the same SDK bounded
// meshes directly. The PlayWall is the entrance, never a physical obstacle.
export function routeBlocked(world, root, space) {
  const area=space?.();
  if (area?.scanned && area.gap<=ENTRY+1.02) return true;
  const sys=world?.getSystem?.(SceneUnderstandingSystem);
  if(!sys) return false;
  root.updateWorldMatrix(true,false);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const map = new Matrix4();
  for (const entity of sys.queries?.meshEntities?.entities ?? []) {
    if(!entity.object3D || !entity.getValue(XRMesh,'isBounded3D')) continue;
    entity.object3D.updateWorldMatrix(true,false);
    map.multiplyMatrices(inverse,entity.object3D.matrixWorld);
    const box = new Box3(new Vector3(...entity.getValue(XRMesh,'min')),
      new Vector3(...entity.getValue(XRMesh,'max'))).applyMatrix4(map);
    if (box.max.y<.035 || box.min.y>2.2) continue;
    if (box.max.z>=-1.02 && box.min.z<=1.02 && box.min.x<=1.02 && box.max.x>=-1.02) return true;
    if (box.max.z>=.95 && box.min.z<=ENTRY+.08 && box.min.x<=.62 && box.max.x>=-.62) return true;
  }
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
