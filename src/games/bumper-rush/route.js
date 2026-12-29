import { GATES } from './course.js';

export const RUN=GATES.at(-1);
export const DEPTH=.428;
export const PATCHES={
  bridge:[13.8,22.4], cutting:[24,31], forest:[36.8,45.5],
  tunnel:[48.1,51.6], falls:[55,64], railway:[75.4,79.6],
  drop:[86.2,90.2], parade:[99,107],
};
export function smooth(a,b,d) {
  const u=Math.max(0,Math.min(1,(d-a)/(b-a)));
  return u*u*(3-2*u);
}
export function section(d,[start,end],edge=1) {
  return smooth(start-edge,start,d)*(1-smooth(end,end+edge,d));
}

// The player's immediate patch is level. Transition the distant bend and
// grade between these waypoints without rotating the window or the camera.
const route=[
  // course mark, lateral sweep, change in elevation
  [0,.73,.015],[6,.88,.062],[12,-.3,-.042],[16,0,0],[21,0,.02],
  [26,-.71,.086],[31,.32,-.045],[37,.68,-.01],[43,-.53,.056],
  [47,0,0],[52,0,0],[57,-.74,-.082],[63,.57,.018],[69,.86,.073],
  [74,0,0],[80,0,0],[84,-.48,.107],[87,-.18,-.146],[90,.04,-.058],
  [95,.8,.068],[100,0,0],[108,0,0],
];
export function profile(out,s) {
  const scale=s.length/RUN, d=s.cars[0].d/scale;
  let i=1;
  while (i<route.length-1 && d>route[i][0]) i++;
  const a=route[i-1], b=route[i], k=smooth(a[0],b[0],d);
  out.bend=(a[1]+(b[1]-a[1])*k)*(s.lap%2?-1:1);
  out.grade=a[2]+(b[2]-a[2])*k;
  out.scale=scale;
  out.d=d;
  return out;
}
