import { Vector3 } from '@iwsdk/core';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// The chest is a geometric origin, not an extra tracked joint. At rest
// Pip perches above the palm. Only a push through the window adds range.
export function hybrid(width,height,glass=-.018){
  const perch=new Vector3(), chest=new Vector3(), ray=new Vector3();
  function destination(palm,eye,out){
    chest.set(eye.x,eye.y-.24,eye.z);
    perch.set(palm.x,palm.y+.07,palm.z-.14);
    out.copy(perch);
    const wall=Math.max(.45,eye.z-glass);
    const reach=eye.z-palm.z, threshold=clamp(wall*.46,.30,.42);
    if(reach<=threshold)return out;
    ray.subVectors(perch,chest);
    const t=wall/(-ray.z);
    const x=Math.abs(chest.x+t*ray.x)-width*.5+.05;
    const y=Math.abs(chest.y+t*ray.y)-height*.5+.05;
    const outside=Math.hypot(Math.max(0,x),Math.max(0,y))+Math.min(0,Math.max(x,y))-.05;
    const edge=clamp(outside/.18,0,1);
    const aperture=1-edge*edge*(3-2*edge);

    // Leave room for the hand before the wall on unusually close
    // setups. Scale travel to cover the distance to the glass as well
    // as the sky behind it. Match value and slope at both joins.
    const stroke=clamp(wall-threshold-.09,.075,.18);
    const u=(reach-threshold)/stroke;
    const range=(wall-threshold-stroke-.14+2.69)/.84;
    const extra=Math.max(0,u-1);
    const curve=u<.32?u*u/.64:Math.min(1,u)-.16+extra/(1+8*extra);
    out.addScaledVector(ray,aperture*range*curve/(-ray.z));
    // A wide sweep may put the offset perch inside the physical wall.
    // Hold it on the room side until the ray is back inside the bezel.
    out.z+=(1-aperture)*Math.max(0,glass+.026-perch.z);
    return out;
  }
  return {perch,destination};
}
