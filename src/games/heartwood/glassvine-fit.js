// One physical plant in PlayWall metres. The wall is z=0, the room is +z.
// Solve the low geometry once, before creating any per-colour routes.
import { CatmullRomCurve3, Vector3 } from 'three';
import { soilPoint } from './world-fit.js';

const {min,max,sin,cos,PI}=Math;

export function windowFit(w,h) {
  const trim=min(.05,max(.018,.028*w),.058*h);
  const span=.5*w-.5*trim;
  const rise=min(.12*h,.11*w);
  return {trim,span,rise,top:.5*h-.5*trim};
}

export function shootBase(w,h,side) {
  return new Vector3(side*.425*w,h*(side<0?.349:.323),.041);
}

// The two existing climbs share a base. Only the vines depend on wall
// dimensions. The bottle destination is part of the tree in tree/shape.js.
export function glassvineFit(w,h) {
  return {scale:min(.61*w,.91*h,.94),soil:soilPoint(w,h)};
}

// A second branch follows the inside bank to the east. Both branches
// share the very same soil joint and end at the existing canopy seats.
export function runner(w,h,side,plant) {
  const {span,trim}=windowFit(w,h);
  const {soil,scale}=plant;
  const base=shootBase(w,h,side);
  const p=[soil];
  if(side>0) {
    for(let i=1;i<=8;i++) {
      const t=i/8;
      p.push(new Vector3(soil.x+(.35*w-soil.x)*t,
        soil.y+scale*(.028+.022*sin(7*t)**2),soil.z*(1-.42*t+.13*sin(8*t))));
    }
  }
  const start=p.at(-1);
  p.push(new Vector3(side*.39*w,start.y+.074*h,soil.z*.34));
  const low=start.y+.134*h;
  for(let i=0;i<13;i++) {
    const u=i/13,phase=side*.86+u*PI*(side<0?3.54:3.1);
    const x=span-trim*(.76+1.19*cos(phase))-.04*scale*(1-u)**8;
    p.push(new Vector3(side*x,low+(base.y-low)*u,.021+.006*sin(phase)));
  }
  p.push(base);
  return new CatmullRomCurve3(p);
}
