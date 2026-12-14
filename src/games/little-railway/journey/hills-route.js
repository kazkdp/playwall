import {CubicBezierCurve3,MathUtils,Vector3} from 'three';
import {skyRoute,radius} from './valley-route.js';

// Share the gate approach, but measure each destination along its own line.
function measuredLoop(plot){
 const start=skyRoute.berth+.281;
 const points=[skyRoute.at(start)],lengths=[start];
 function curve(...controls){
   const spline=new CubicBezierCurve3(points.at(-1),...controls.map(([x,y,z])=>new Vector3(x,y,z)));
   const steps=Math.ceil(spline.getLength()/.005);
   for(let i=1;i<=steps;i++){
     const p=spline.getPoint(i/steps);
     lengths.push(lengths.at(-1)+p.distanceTo(points.at(-1)));
     points.push(p);
   }
   return lengths.at(-1);
 }
 const {seats,berth=skyRoute.berth}=plot(curve);
 const end=lengths.at(-1),length=end+.59;
 return {length,seats,berth,
   at(s){
     if(s<=start)return skyRoute.at(s);
     if(s>=end)return new Vector3(-radius,0,s-length);
     let i=0,j=points.length-1;
     while(j-i>1){const m=(i+j)>>1;if(lengths[m]<s)i=m;else j=m}
     return points[i].clone().lerp(points[j],MathUtils.inverseLerp(lengths[i],lengths[j],s));
   }
 };
}
export const hillsRoute=measuredLoop(curve=>{
 // Westbound out of the station, double back through the cutting, then
 // climb round the orchard. Each handle continues the preceding tangent.
 curve([-1.06,.18,-2.15],[-1.79,.17,-1.78],[-2.08,.225,-2.47]);
 curve([-2.37,.28,-3.16],[-1.79,.33,-3.94],[-.96,.33,-4.12]);
 curve([-.13,.33,-4.30],[.81,.145,-4.67],[1.53,.145,-4.05]);
 curve([2.25,.145,-3.43],[3.13,.24,-3.34],[3.27,.413,-4.43]);
 const east=curve([3.41,.585,-5.52],[2.88,.898,-6.98],[1.68,.898,-6.98]);
 curve([.56,.898,-6.98],[-.56,.898,-6.98],[-1.68,.898,-6.98]);
 curve([-2.8,.898,-6.98],[-3.74,.60,-6.17],[-3.46,.436,-4.82]);
 curve([-3.18,.272,-3.47],[-3.52,.14,-2.27],[-2.51,.089,-1.69]);
 curve([-1.50,.038,-1.11],[-radius,0,-1.53],[-radius,0,-.59]);
 // Three levitation sockets in the middle of open arch bays.
 return {seats:[east+.28,east+1.4,east+3.08],berth:east+2.24};
});

export const millStop=hillsRoute.at(hillsRoute.berth);

// Climb through the waist, circle the eastern crag and sail back above
// the outbound line. The descent curls behind the western firs.
export const summitRoute=measuredLoop(curve=>{
 curve([-1.19,.18,-2.15],[-2.49,.13,-2.28],[-2.54,.21,-3.16]);
 curve([-2.59,.29,-4.04],[-1.01,.27,-4.52],[0,.32,-5.14]);
 const crest=curve([1.01,.37,-5.76],[1.66,.72,-6.94],[2.69,.88,-6.23]);
 curve([3.72,1.04,-5.52],[3.08,1.19,-3.33],[1.99,1.19,-3.49]);
 const cross=curve([.9,1.19,-3.65],[.74,1.08,-4.53],[0,1.03,-5.14]);
 curve([-.74,.98,-5.75],[-1.58,.89,-7.18],[-2.89,.64,-6.32]);
 const west=curve([-4.2,.39,-5.46],[-3.49,.21,-3.35],[-3.22,.16,-2.52]);
 curve([-2.95,.11,-1.69],[-2.44,.048,-1.46],[-1.44,.048,-1.35]);
 curve([-.44,.048,-1.24],[-radius,0,-1.01],[-radius,0,-.59]);
 return {seats:[crest,cross-1.36,west-1.74]};
});
