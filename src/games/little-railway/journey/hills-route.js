import {CubicBezierCurve3,MathUtils,Vector3} from 'three';
import {skyRoute,radius} from './valley-route.js';

// Only the approach to the receiving wharf is common to all destinations.
// The return uses the long straight over the mill valley.
function millValley(){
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
 // Westbound out of the station, double back through the cutting, then
 // climb round the orchard. Each handle continues the preceding tangent.
 curve([-1.06,.18,-2.15],[-1.79,.17,-1.78],[-2.08,.225,-2.47]);
 curve([-2.37,.28,-3.16],[-1.79,.33,-3.94],[-.96,.33,-4.12]);
 curve([-.13,.33,-4.30],[.81,.145,-4.67],[1.53,.145,-4.05]);
 curve([2.25,.145,-3.43],[3.13,.24,-3.34],[3.27,.413,-4.43]);
 curve([3.41,.585,-5.52],[2.88,.898,-6.98],[1.68,.898,-6.98]);
 const east=lengths.at(-1);
 curve([.56,.898,-6.98],[-.56,.898,-6.98],[-1.68,.898,-6.98]);
 curve([-2.8,.898,-6.98],[-3.74,.60,-6.17],[-3.46,.436,-4.82]);
 curve([-3.18,.272,-3.47],[-3.52,.14,-2.27],[-2.51,.089,-1.69]);
 curve([-1.50,.038,-1.11],[-radius,0,-1.53],[-radius,0,-.59]);
 const end=lengths.at(-1),length=end+.59;
 // Three levitation sockets in the middle of open arch bays.
 const seats=[east+.28,east+1.4,east+3.08];
 return {length,seats,berth:skyRoute.berth,
   at(s){
     if(s<=start)return skyRoute.at(s);
     if(s>=end)return new Vector3(-radius,0,s-length);
     let i=0,j=points.length-1;
     while(j-i>1){const m=(i+j)>>1;if(lengths[m]<s)i=m;else j=m}
     return points[i].clone().lerp(points[j],MathUtils.inverseLerp(lengths[i],lengths[j],s));
   }
 };
}
export const hillsRoute=millValley();
