// The room-facing ends also carry the hanging flowers. All points in the
// curve are wall metres. Only the first few cm need refitting on GLB swap.
import { CatmullRomCurve3, Vector3 } from 'three';
import { barkJoint } from './tree/surface.js';
import { barkTime } from './tree/pulse.js';

const {min,max} = Math;
export function shootBase(w,h,side) {
  return new Vector3(side*.425*w,h*(side<0?.349:.323),.041);
}

// Two natural splits either side of the rim. Initial depths and times are
// from the bake, so arc distances can be laid out before the GLB arrives.
const FORKS = [
  {x:-.25,y:1.40,z:.316,flow:.045},
  {x: .30,y:1.52,z:.298,flow:.090},
];

// Leave room for the flared foot, including the pulse at a close wall.
export function forkAt(side,place) {
  const split={...FORKS[Number(side>0)]};
  const limit=(side<0 ? place.left : place.right)-.036;
  split.x=side*min(Math.abs(split.x),limit/place.scale);
  return split;
}

export class Bough extends CatmullRomCurve3 {
  constructor(w,h,side,space,place) {
    const {scale,base}=place;
    const limit=(side<0 ? place.left : place.right)-.036;
    const split=forkAt(side,place);
    const end=shootBase(w,h,side);
    const start=new Vector3(split.x,split.y,split.z).multiplyScalar(scale).add(base);
    const top=(space?.ceilY??1.2)-.11;
    // Follow the grain up and out across the shoulder. Roll around the
    // outer edge before curling back to the fork on a narrow wall.
    const reach=min(limit,max(.446*scale,.72*Math.abs(end.x)));
    const crest=min(top,max(start.y+.212*scale,end.y+.072*scale));
    const bend=(x,y,z)=>new Vector3(side*min(limit,x),min(top,y),z);
    const lift=crest-start.y, turn=side<0 ? .084 : .061;
    super([
      start,
      bend(Math.abs(start.x)+.038*scale,start.y+.057*scale,start.z+.038*scale),
      bend(min(reach,.382*scale),start.y+lift*.44,-.068*scale),
      bend(reach*.97,start.y+lift*.79,-.086*scale),
      bend(reach*.6+Math.abs(end.x)*.4,crest,-turn*scale*.72),
      bend(reach*.2+Math.abs(end.x)*.8,crest*.74+end.y*.26,.008*scale),
      end,
    ]);
    this.split=split;
    this.flow=split.flow;
    this.normal=new Vector3(side*.5,.16,.85).normalize();
    this.place=place;
  }
  fit(surface) {
    const hit=barkJoint(surface,this.split);
    if(!hit) return;
    this.flow=hit.flow;
    this.normal.copy(hit.normal);
    this.points[0].copy(hit.point).multiplyScalar(this.place.scale).add(this.place.base);
    this.points[1].z=this.points[0].z+.038*this.place.scale;
    this.updateArcLengths();
  }
  get arrival() { return barkTime(this.flow); }
}
