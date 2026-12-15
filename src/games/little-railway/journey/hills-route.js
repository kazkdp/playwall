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
 const {seats,berth=skyRoute.berth,crossing}=plot(curve);
 const end=lengths.at(-1),length=end+.59;
 return {length,seats,berth,crossing,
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

// Two long tangents across the ice. Turn at the horizon, climb
// across the outgoing line and curl down to the left-hand gate.
export const summitRoute=measuredLoop(curve=>{
 const out=curve([-.88,.18,-2.15],[-1.036,.141,-2.63],[-1.12,.13,-3.3]);
 curve([-1.4,.11,-5.54],[-1.68,.09,-7.78],[-1.96,.07,-10.02]);
 curve([-2.12,.059,-11.30],[-1.48,.055,-12.26],[0,.055,-12.26]);
 curve([1.48,.055,-12.26],[2.12,.05,-11.30],[1.96,.14,-10.02]);
 curve([1.8,.23,-8.74],[1.64,.32,-7.46],[1.48,.41,-6.18]);
 const crest=curve([1.28,.5,-4.58],[.24,.6,-4.54],[-1.275,.6,-4.54]);
 curve([-2.33,.6,-4.54],[-2.72,.46,-3.85],[-2.72,.36,-3.04]);
 curve([-2.72,.26,-2.09],[-2.21,.148,-1.48],[-1.37,.089,-1.38]);
 curve([-.63,.037,-1.292],[-radius,0,-1.01],[-radius,0,-.59]);
 return {crossing:crest,seats:[out+.2,crest-1.41,crest+1.71]};
});
