// The four side and rear limbs end behind the rack. Grow their fans
// directly on the fitted bark, reserving the right limb for the courier.
import { Vector3 } from 'three';
import { CHARGE, FORK_TIME } from '../vine-routes.js';
import { barkTime, WAVE_SPEED } from './pulse.js';
import { BAKED } from './shape.js';

const {cos,sin,max,min}=Math;
const sites=9, fanSize=6;
export const MAX_LIMB_LEAVES=4*sites*fanSize;

export function limbLeaves(geometry,place,space) {
  const {position,normal,color}=geometry.attributes;
  const limbs=[[],[],[],[]];
  for(let i=0;i<position.count;i++) {
    if(color.getY(i)<.95) continue;
    const branch=Math.round(color.getZ(i)*16)-8;
    if(limbs[branch] && normal.getY(i)>-.22) limbs[branch].push(i);
  }
  const perch=place.toWall(BAKED.LimbMid[1].clone().add(new Vector3(0,.13,0)));
  const high=space?.ceilY??place.floorY+2.6;
  const back=Number.isFinite(space?.gap)?space.gap:2;
  const fans=[];
  for(const [k,limb] of limbs.entries()) {
    if(!limb.length) continue;
    limb.sort((a,b)=>color.getX(a)-color.getX(b));
    const side=k%2?1:-1;
    // Choose outward-facing points along the terminal half. Bury each
    // petiole just enough to meet the wood throughout the bark pulse.
    for(let j=0;j<sites;j++) {
      const t=j/(sites-1),seed=k*83+j*11;
      const id=limb[Math.floor((limb.length-1)*(.43+.57*t))];
      const n=new Vector3().fromBufferAttribute(normal,id);
      const joint=new Vector3().fromBufferAttribute(position,id)
        .addScaledVector(n,-.009).multiplyScalar(place.scale).add(place.base);
      const available=min(joint.x-(space?.x0??-3),(space?.x1??3)-joint.x,
        high-joint.y,joint.z+back,-.073-joint.z,joint.distanceTo(perch)-.146);
      // The crown clock starts at the fork. Convert remaining bark
      // travel to an equivalent length for the shared light shader.
      const metres=max(0,barkTime(color.getX(id))-(FORK_TIME-CHARGE))*WAVE_SPEED;
      for(let i=0;i<fanSize;i++) {
        const phase=seed+i*2.4;
        const length=min((available-.019)/1.12,(.19+.044*cos(phase))*(.83+.26*t));
        if(length<.055) continue;
        const axis=new Vector3(cos(phase)+.44*side,.42*sin(phase*2.37),sin(phase))
          .addScaledVector(n,.84).normalize();
        const across=new Vector3(.19,-1,.23).cross(axis).normalize();
        const shade=.92+.23*sin(phase);
        const start=.016+.34*t+.036*k+.006*i;
        fans.push({joint,axis:axis.multiplyScalar(length),across:across.multiplyScalar(length),
          shade,youth:.09+.28*t,start,flex:.08,phase,side,metres});
      }
    }
  }
  return fans.sort((a,b)=>a.start-b.start);
}
