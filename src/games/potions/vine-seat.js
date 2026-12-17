// Blend only the foot of each high shoot onto its window runner. All
// descendants keep the original ring and its motion in the room.
import { Vector3 } from 'three';
import { shootBase } from './glassvine-fit.js';

export function vineBounds(geometry) {
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  // Includes the two-hand brush, gust, unfurl and loaded pendant.
  geometry.boundingBox.expandByScalar(.15);
  geometry.boundingSphere.radius+=.15;
}

export function seatShoots({position,joint,motion},roots,w,h) {
  const base=new Vector3();
  for(const root of roots) {
    base.fromBufferAttribute(joint,root.first);
    const delta=shootBase(w,h,root.side).sub(base);
    for(let i=root.first;i<root.end;i++) {
      const u=1-4*motion.getZ(i)/root.flex;
      if(u<=0) continue;
      const weight=u*u*(3-2*u);
      const x=delta.x*weight,y=delta.y*weight,z=delta.z*weight;
      joint.setXYZ(i,joint.getX(i)+x,joint.getY(i)+y,joint.getZ(i)+z);
      position.setXYZ(i,position.getX(i)+x,position.getY(i)+y,position.getZ(i)+z);
    }
  }
}
