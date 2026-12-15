import {CubicBezierCurve3,MathUtils,Vector3} from 'three';
import {skyRoute,radius} from './valley-route.js';

// Share the gate approach, but measure each destination along its own line.
function measuredLoop(plot,start=skyRoute.berth+.281){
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
 const landmarks=plot(curve);
 const end=lengths.at(-1),length=end+.59;
 return {length,berth:skyRoute.berth,...landmarks,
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

// Both lines hold their gate x coordinate until the distant turning loop.
// Two quarter turns leave a full train length across the far platform.
export const summitRoute=measuredLoop(curve=>{
 const y=.051,x=1.4,bend=.56,back=-13.44,z=back-bend;
 const edge=x-bend,k=.552285*bend;
 curve([radius,0,-.2],[radius,0,-.4],[radius,0,-.59]);
 curve([radius,0,-1.17],[radius,y,-1.52],[radius,y,-2.2]);
 curve([radius,y,-5],[radius,y,-8],[radius,y,-11.14]);
 curve([radius,y,-12.23],[x,y,-12.38],[x,y,back]);
 curve([x,y,back-k],[edge+k,y,z],[edge,y,z]);
 const end=curve([.28,y,z],[-.28,y,z],[-edge,y,z]);
 curve([-edge-k,y,z],[-x,y,back-k],[-x,y,back]);
 curve([-x,y,-12.38],[-radius,y,-12.23],[-radius,y,-11.14]);
 curve([-radius,y,-8],[-radius,y,-5],[-radius,y,-2.2]);
 curve([-radius,y,-1.52],[-radius,0,-1.17],[-radius,0,-.59]);
 return {seats:[],platform:end-edge};
},0);
