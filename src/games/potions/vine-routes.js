// One continuous line per harvest, measured in metres before easing.
// The rack, the tip and the shader all use the same wall-local coordinates.
import { CatmullRomCurve3, Curve, Vector3 } from 'three';
import { VINES_PER_SIDE } from './room-garden.js';
import { bankOak, canopyFrame } from './bank-oak.js';

const {min,max,sin,cos,PI} = Math;
export const TRAVEL = 5.5;

// Leave the heart quickly. Approach the hanging bud at one tenth the
// initial speed. The time after arrival drives petals and the fading wake.
export function sapDistance(seconds) {
  const t=min(1,max(0,seconds/TRAVEL));
  return t*(1.82-.82*t);
}

export class VineRoute extends Curve {
  constructor(w,h,side,crown,{slot,fork,path}) {
    super();
    const oak=bankOak(w,h),{rise,arch}=canopyFrame(w,h);
    const lane=Math.floor(slot/2);
    const fan=lane/(VINES_PER_SIDE-1)-.5;
    const phase=lane*1.68+side*.37;
    this.lanePhase=phase;
    this.depthLimit=()=>.063;
    // Bury each thread behind the scaled collecting pool. Run both
    // colours up the left fork. Only the east lanes cross the arch.
    const pitch=min(.016,.067*oak.scale);
    const root=oak.heart.clone().add(new Vector3(side*pitch*(lane+.5),
      .025*oak.scale,-.096*oak.scale));
    const points=[root];
    const drift=(fan+.21*side)*.074;
    for(const [x,y,z] of [[-.27,-.306,.116],[-.14,-.19,.087],[-.028,.036,.05],
      [-.094,.183,.016],[-.241,.25,-.02],[-.33,.43,-.14]]) {
      points.push(oak.point(x+drift,y,z));
    }
    for(let j=0;j<=5;j++) {
      const p=rise.getPointAt(j/5);
      p.x+=.014*fan+.005*sin(j+phase);
      p.z+=.007+.005*cos(j+phase);
      points.push(p);
    }
    if(side>0) for(let j=1;j<=16;j++) {
      const p=arch(.455*w*(j/8-1));
      p.y+=.016*fan+.007*cos(phase+j);
      p.z+=.009+.006*sin(phase+j);
      points.push(p);
    }
    // Separate arcs pass over the crown. The final knot is shared
    // with this vine's own room curve, never with another colour.
    for(let j=0;j<5;j++) {
      const u=j/5;
      const q=crown.getPointAt(fork*u);
      q.y+=(-.029*fan+.012*sin(phase+u*PI*2))*(1-u);
      q.z+=(.018+.009*cos(phase+u*PI*2))*(1-u);
      q.z+=.034*sin(phase+u*PI)*sin(PI*u);
      q.y+=.021*cos(phase+u*PI*2)*sin(PI*u);
      points.push(q);
    }
    points.push(path.getPointAt(0));
    this.stem=new CatmullRomCurve3(points);
    this.room=path;
    this.fork=fork;
    const wood=this.stem.getLength();
    this.split=wood/(wood+path.getLength());
  }
  // Keep all the growth attributes in the original parameter space. Map
  // elapsed travel to actual fitted ring lengths, including the join.
  measure() {
    this.lengths=this.stem.getLengths(this.stem.points.length-1);
    this.woodLength=this.lengths.at(-1);
    this.metres=this.woodLength+this.room.getLength();
  }
  travel(u) {
    if(!this.lengths || u<=0 || u>=1) return u;
    const d=u*this.metres;
    if(d>=this.woodLength) return this.distanceAt((d-this.woodLength)/this.room.getLength());
    let l=0,r=this.lengths.length-1;
    while(r-l>1) {
      const m=(l+r)>>1;
      if(this.lengths[m]<d) l=m; else r=m;
    }
    const k=(d-this.lengths[l])/Math.max(1e-8,this.lengths[r]-this.lengths[l]);
    return this.split*(l+k)/(this.lengths.length-1);
  }
  // Both component splines already use arc-length sampling. Avoid a
  // second approximate mapping which would move the leaf joints.
  getPointAt(d,out) {
    return d<this.split ? this.stem.getPointAt(d/this.split,out)
      : this.room.getPointAt(this.roomFraction(d),out);
  }
  getPoint(d,out) { return this.getPointAt(d,out); }
  getTangentAt(d,out) { return this.getTangent(d,out); }
  distanceAt(u) { return this.split+(1-this.split)*u; }
  roomFraction(d) { return min(1,max(0,(d-this.split)/(1-this.split))); }
  flex(d) {
    if(d>=this.split) return this.fork+(1-this.fork)*this.roomFraction(d);
    const t=max(0,(d/this.split-.69)/.31);
    return this.fork*t*t*(3-2*t);
  }
}
