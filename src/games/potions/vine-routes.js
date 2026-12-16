// One continuous line per harvest, measured in metres before easing.
// The rack, the tip and the shader all use the same wall-local coordinates.
import { CatmullRomCurve3, Curve, Vector3 } from 'three';
import { heartSeat, VINES_PER_SIDE } from './room-garden.js';
import { trunkRadius, rackFit } from './wall-fit.js';

const {min,max,sin,cos,PI} = Math;
export const TRAVEL = 5.5;

// Leave the heart quickly. Approach the hanging bud at one tenth the
// initial speed. The time after arrival drives petals and the fading wake.
export function sapDistance(seconds) {
  const t=min(1,max(0,seconds/TRAVEL));
  return t*(1.82-.82*t);
}

export class VineRoute extends Curve {
  constructor(w,h,side,crown,{slot,fork,path},grotto=false) {
    super();
    const r=trunkRadius(w);
    const {lowest,highest,scale,pitch,rows,back}=rackFit(w,h);
    // Keep the rear glass and peg strip free over the full range of eye heights.
    const glass=(rows===2?1.75:1.41)*pitch+.058;
    if(grotto) this.depthLimit=p=>Math.abs(p.x)<glass && p.y>=lowest-.114*scale-.054 &&
      p.y<=highest+.136*scale+.018 ? back-.056 : .204;
    const lane=Math.floor(slot/2);
    const fan=lane/(VINES_PER_SIDE-1)-.5;
    const phase=lane*1.68+side*.37;
    this.lanePhase=grotto ? phase : null;
    const seat=new Vector3(...heartSeat(w,h));
    // Eight separate sockets buried in the back of the hollow. Fan
    // around the shelves and weave gently over the grain of the bough.
    const root=seat.clone().add(new Vector3(side*(.014+.015*lane),.025+.004*cos(phase),-.096));
    const points=[root];
    const at=(x,y,z)=>points.push(new Vector3(side*x,y,z));
    const spread=min(.093,.4*r);
    points.push(new Vector3(-r*.57+side*(.062+.069*fan),
      root.y*.83+fan*.024,.036+.011*sin(phase)));
    at(r*.56+spread*(fan+.23*sin(phase)),root.y*.55+.016*sin(phase),.044+.012*cos(phase));
    // Stagger the bends and sink the inside of each bend back into the
    // trunk. Each stem keeps its own root, fork and end in the room.
    at(r*.79+spread*(fan+.32*cos(phase)),.016*h+.051*fan,.029+.016*sin(phase));
    at(r*.74+spread*(fan+.27*sin(2*phase)),.102*h+.022*cos(phase),.022+.013*cos(phase));
    at(r*.71+spread*(fan-.4*sin(phase)),.21*h+.026*cos(phase),.031-.015*cos(phase));
    at(r*.86+spread*(fan-.31*cos(phase)),.32*h+.014*sin(phase),.027-.015*sin(phase));
    at(r*1.12,.418*h-.066*fan,.051+.012*cos(phase));
    at(.345*w,.466*h-.070*fan,.05+.014*sin(phase));
    // Separate arcs pass over the crown. The final knot is shared
    // with this vine's own room curve, never with another colour.
    for(let j=0;j<5;j++) {
      const u=j/5;
      const q=crown.getPointAt(fork*u);
      q.y+=(-.063*fan+.013*sin(phase+u*PI*2))*(1-u);
      q.z+=(.042+.013*cos(phase+u*PI*2))*(1-u);
      if(grotto) {
        q.z+=.034*sin(phase+u*PI)*sin(PI*u);
        q.y+=.021*cos(phase+u*PI*2)*sin(PI*u);
      }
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
    if(this.lanePhase==null) return;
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
