// One continuous line per harvest, measured in metres before easing.
// The rack, the tip and the shader all use the same wall-local coordinates.
import { CatmullRomCurve3, Curve } from 'three';
import { VINES_PER_SIDE } from './room-garden.js';
import { glassvineFit, runner } from './glassvine-fit.js';

const {min,max,sin,cos,PI} = Math;
export const TRAVEL = 5.5;
// The strike, climb and bud share one existing 5.5 s travel clock.
// Give the climb the same screen time even on a tiny wall with long vines.
const SOAK=.19;
export const SOIL_TIME=.85;
export const FORK_TIME=1.84;

// Beyond the arch, ease into the hanging bud. The time after arrival
// drives petals and the fading wake.
export function sapDistance(seconds) {
  const t=min(1,max(0,seconds/TRAVEL));
  return t*(1.82-.82*t);
}

export class VineRoute extends Curve {
  constructor(w,h,side,crown,{slot,fork,path},plant=glassvineFit(w,h),climb=runner(w,h,side,plant)) {
    super();
    this.stalk=plant.stalk;
    this.climb=climb;
    const lane=Math.floor(slot/2);
    const fan=lane/(VINES_PER_SIDE-1)-.5;
    const phase=lane*1.68+side*.37;
    const points=[];
    // Separate arcs pass over the crown. The final knot is shared
    // with this vine's own room curve, never with another colour.
    for(let j=0;j<5;j++) {
      const u=j/5;
      const q=crown.getPointAt(fork*u);
      q.y+=(-.029*fan+.012*sin(phase+u*PI*2))*sin(u*PI);
      q.z+=(.018+.009*cos(phase+u*PI*2))*sin(u*PI);
      q.z+=.034*sin(phase+u*PI)*sin(PI*u);
      q.y+=.021*cos(phase+u*PI*2)*sin(PI*u);
      points.push(q);
    }
    points.push(path.getPointAt(0));
    this.stem=new CatmullRomCurve3(points);
    this.room=path;
    this.fork=fork;
    const stalk=this.stalk.getLength(), rise=stalk+climb.getLength();
    const span=rise+this.stem.getLength(),total=span+path.getLength();
    this.soil=stalk/total;
    this.riseEnd=rise/total;
    this.split=span/total;
  }
  pulseAt(seconds) {
    if(seconds<=SOAK) return 0;
    if(seconds>=TRAVEL) return 1;
    if(seconds<SOIL_TIME) {
      const u=(seconds-SOAK)/(SOIL_TIME-SOAK);
      return this.soil*u*(1.32-.32*u);
    }
    if(seconds<FORK_TIME) {
      const u=(seconds-SOIL_TIME)/(FORK_TIME-SOIL_TIME);
      return this.soil+(this.riseEnd-this.soil)*u*(.66+u*(1.02-.68*u));
    }
    return this.riseEnd+(1-this.riseEnd)*sapDistance((seconds-FORK_TIME)*TRAVEL/(TRAVEL-FORK_TIME));
  }
  getPointAt(d,out) {
    if(d<this.soil) return this.stalk.getPointAt(d/this.soil,out);
    if(d<this.riseEnd) return this.climb.getPointAt((d-this.soil)/(this.riseEnd-this.soil),out);
    if(d<this.split) return this.stem.getPointAt((d-this.riseEnd)/(this.split-this.riseEnd),out);
    return this.room.getPointAt(this.roomFraction(d),out);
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
