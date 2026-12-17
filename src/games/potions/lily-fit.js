// One wall-local waterline for the pads, the impact and both rising shoots.
// +Z is the player. Tilt the cup towards them while the jet stays vertical.
import { CatmullRomCurve3, Vector3 } from 'three';
import { BACK_Z, rackFit } from './wall-fit.js';
import { WATER, wetlandFit } from './wetlands/passage.js';

const {min,max}=Math;
export const CUP_TILT=.42;
export function lilyFit(w,h) {
  const water=WATER*wetlandFit(w,h).scale.y;
  const scale=min(.61*w,.91*h,1.16);
  // Short openings bring the glass forward. Use that extra depth for
  // the flower and tuck it farther left where there is room for a pad.
  const {back}=rackFit(w,h);
  const offset=back>BACK_Z ? min(.435*w,.5*w+.015-.23*scale) : .363*w;
  const z=min(.019,back-.062-.237*scale+max(0,w-1.18)*.36);
  const heart=new Vector3(-offset,water+.074*scale,z);
  return {heart,scale,water};
}

// Two separate shoots break the surface among the near reeds. There is
// no crossbar. Each shoot feeds its own flower light and overhead fans.
export function shootBase(w,h,side) {
  return new Vector3(side*.425*w,h*(side<0?.349:.323),.012);
}

export function reed(w,h,side) {
  const {heart,scale,water}=lilyFit(w,h);
  const foot=side<0 ? heart.clone().add(new Vector3(-.066,-.074,-.103).multiplyScalar(scale))
    : new Vector3(.425*w,water,-.19*scale);
  const head=shootBase(w,h,side);
  const point=(x,t,z)=>new Vector3(side*x*w,water+(head.y-water)*t,z*scale);
  return new CatmullRomCurve3(side<0 ?
    [foot,point(.448,.19,-.13),point(.416,.44,-.115),point(.433,.64,-.061),
      point(.461,.81,-.038),head] :
    [foot,point(.452,.18,-.205),point(.438,.48,-.153),point(.395,.75,-.12),
      point(.399,.91,-.047),head]);
}
