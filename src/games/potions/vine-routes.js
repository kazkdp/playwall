// One continuous line per harvest, measured in metres before easing.
// The rack, the tip and the shader all use the same wall-local coordinates.
import { CatmullRomCurve3, Curve, Vector3 } from 'three';
import { VINES_PER_SIDE } from './room-garden.js';
import { CUP_TILT, lilyFit, reed } from './lily-fit.js';

const {min,max,sin,cos,PI} = Math;
export const TRAVEL = 5.5;
// The strike, climb and bud share one existing 5.5 s travel clock.
// Give the climb the same screen time even on a tiny wall with long vines.
const SOAK=.19;
export const FORK_TIME=1.84;

// Beyond the reeds, ease into the hanging bud. The time after arrival
// drives petals and the fading wake.
export function sapDistance(seconds) {
  const t=min(1,max(0,seconds/TRAVEL));
  return t*(1.82-.82*t);
}

export class VineRoute extends Curve {
  constructor(w,h,side,crown,{slot,fork,path}) {
    super();
    const {heart,scale,water}=lilyFit(w,h);
    const stem=reed(w,h,side);
    const lane=Math.floor(slot/2);
    const fan=lane/(VINES_PER_SIDE-1)-.5;
    const phase=lane*1.68+side*.37;
    // Separate outlets in the cup. The eastward dose runs through the
    // water as light alone, then emerges among reeds on the far side.
    const angle=.21+.44*lane;
    const root=new Vector3(side*.071*sin(angle),-.029,-.058*cos(angle))
      .applyAxisAngle(new Vector3(1,0,0),CUP_TILT).multiplyScalar(scale).add(heart);
    const points=[root];
    if(side>0) {
      for(let i=1;i<=6;i++) {
        const t=i/7;
        const p=root.clone().lerp(stem.points[0],t);
        p.y=water+.003;
        p.z-=(.14+.05*fan)*sin(PI*t)*scale;
        points.push(p);
      }
    }
    const foot=points.length;
    for(let j=0;j<=10;j++) {
      const t=j/10,p=stem.getPointAt(t);
      const slit=sin(t*PI)*min(1,scale*1.8);
      p.x+=slit*(.023*fan+.009*sin(phase+12*t));
      p.z+=slit*(.012*cos(phase+12*t)+.007);
      points.push(p);
    }
    const forkIndex=points.length-1;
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
    const lengths=this.stem.getLengths(12*(points.length-1));
    this.split=lengths.at(-1)/(lengths.at(-1)+path.getLength());
    this.riseStart=side<0 ? 0 : this.split*lengths[foot*12]/lengths.at(-1);
    this.riseEnd=this.split*lengths[forkIndex*12]/lengths.at(-1);
  }
  pulseAt(seconds) {
    if(seconds<=SOAK) return 0;
    if(seconds>=TRAVEL) return 1;
    const end=this.riseEnd;
    // Meet at the slower of the two speeds. Blend out that adjustment
    // on the far side so even a long eastward route leaves without a jerk.
    const climb=FORK_TIME-SOAK, onward=TRAVEL-FORK_TIME;
    const speed=min(1.44*end/climb,1.82*(1-end)/onward);
    if(seconds<FORK_TIME) {
      const t=(seconds-SOAK)/climb;
      return t*(end+(speed*climb-end)*(t-1));
    }
    const t=(seconds-FORK_TIME)/onward;
    const blend=(speed*onward-1.82*(1-end))*t*(1-t)**2;
    return end+(1-end)*sapDistance(t*TRAVEL)+blend;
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
    const t=max(0,(d-this.riseEnd)/(this.split-this.riseEnd));
    return this.fork*t*t*(3-2*t);
  }
}
