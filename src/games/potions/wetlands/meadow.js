// Both the bank and Glassvine use this low ground in wall metres.
import { Vector3 } from 'three';

export const shelfDepth=w=>Math.min(.77,.43*w);
export const shelfRise=(w,h)=>Math.min(.155,.103*w,.139*h);
export function ground(x,t) {
  const {sin,cos}=Math;
  return (.12+.86*t+.23*sin(5*t+8*x)*t+.32*cos(13*x-7*t)*t*t
    +.14*sin(29*x+9*t)*t*t+.42*Math.abs(x)*t);
}
export function soilPoint(w,h) {
  const x=-.285,t=.37;
  return new Vector3(w*x,-.5*h+shelfRise(w,h)*ground(x,t)+.008,-t*shelfDepth(w));
}
