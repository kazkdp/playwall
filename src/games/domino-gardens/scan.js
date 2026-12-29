import { SceneUnderstandingSystem, XRPlane } from '@iwsdk/core';
import { Vector3 } from 'three';

// Re-read only for a round or a throw. Planes may disappear between ECS reads.
export function readSurfaces(world,inverse){
  const sys=world?.getSystem?.(SceneUnderstandingSystem),result=[];
  for(const e of sys?.queries?.planeEntities?.entities??[]){
    try{
      const plane=e.getValue(XRPlane,'_plane'),o=e.object3D;
      if(!o||!plane?.polygon?.length)continue;
      o.updateWorldMatrix(true,false);
      const pts=Array.from(plane.polygon,p=>new Vector3(p.x,p.y??0,p.z).applyMatrix4(o.matrixWorld).applyMatrix4(inverse));
      result.push({pts,vertical:plane.orientation==='vertical',label:plane.semanticLabel??''});
    }catch{ /* Tracking may lose a surface during a scan. */ }
  }
  return result;
}
