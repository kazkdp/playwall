// The bowl, vine roots, window and pour all use the locked wall's metres.
// +Z points into the room. The lake has its own, distant water plane.
import { CatmullRomCurve3, Vector3 } from 'three';

const {min,max,sin,cos,PI}=Math;
export const CUP_TILT=.47;
export function lilyFit(w,h) {
  const scale=min(.61*w,.91*h,.94);
  const water=-h*.5-.019*scale;
  const heart=new Vector3(0,water+.074*scale,.056+.022*scale);
  return {heart,scale,water};
}

// Both the trim profile and the per-eye aperture use this arch.
export function windowFit(w,h) {
  const trim=min(.05,max(.018,.028*w),.058*h);
  const span=.5*w-.5*trim;
  const rise=min(.12*h,.11*w);
  return {trim,span,rise,top:.5*h-.5*trim};
}

export function shootBase(w,h,side) {
  return new Vector3(side*.425*w,h*(side<0?.349:.323),.041);
}

// The two runners share the water in the basin. Each follows its own
// low waves over the sill and coils past the edge of the jamb.
export function reed(w,h,side) {
  const {heart,scale,water}=lilyFit(w,h);
  const {span,trim}=windowFit(w,h);
  const head=shootBase(w,h,side);
  const foot=heart.clone().add(new Vector3(side*.085,-.066,.003).multiplyScalar(scale));
  const p=[foot];
  const elbow=span-.069*scale;
  for(let i=1;i<=8;i++) {
    const t=i/8,phase=side*.86+t*PI*3.5;
    p.push(new Vector3(side*(.085*scale+(elbow-.085*scale)*t),
      water+scale*(.040+.015*sin(phase)+.025*t**8),
      .039+scale*(.018*cos(phase)+.024*(1-t))));
  }
  const low=water+.10*scale;
  for(let i=0;i<13;i++) {
    const u=i/13,phase=side*.75+u*PI*(side<0?4.7:3.54);
    const x=span-trim*(.43+.88*cos(phase))-.018*scale*(1-u)**8;
    p.push(new Vector3(side*x,low+(head.y-low)*u,.031+.024*sin(phase)));
  }
  p.push(head);
  return new CatmullRomCurve3(p);
}
