import {CubicBezierCurve3,MathUtils,Vector3} from 'three';
import {skyRoute,radius} from './valley-route.js';

// Only the approach to the receiving wharf is common to all destinations.
// Cross the pond twice, first on the rising red bow and then at water level.
function petalLoop(){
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
 curve([-.97,.18,-2.15],[-1.46,.19,-2.22],[-1.46,.32,-2.98]);
 curve([-1.46,.45,-3.74],[-.73,.68,-4.29],[0,.68,-4.8]);
 const bridge=lengths.at(-1);
 curve([.73,.68,-5.31],[1.36,.46,-5.97],[2.02,.32,-5.97]);
 // Round the far lotus, dipping to the surface at its sunny end.
 curve([2.68,.18,-5.97],[3.14,.055,-5.36],[3.14,.045,-4.44]);
 curve([3.14,.035,-3.52],[2.41,.012,-3.14],[1.77,.012,-3.38]);
 const under=curve([1.13,.012,-3.62],[.67,.012,-4.21],[0,.012,-4.8]);
 curve([-.67,.012,-5.39],[-1.31,.19,-6.46],[-2.23,.19,-6.46]);
 curve([-3.15,.19,-6.46],[-3.64,.09,-5.28],[-3.13,.058,-4.27]);
 curve([-2.62,.026,-3.26],[-2.52,.02,-2.01],[-1.65,.02,-1.68]);
 curve([-.78,.02,-1.35],[-radius,0,-1.45],[-radius,0,-.62]);
 const end=lengths.at(-1),length=end+.62;
 // Put each levitation mount halfway between consecutive timber bents.
 const bays=Math.ceil(length/.122),step=length/bays;
 const seats=[13,37,76,151].map(j=>(j+1.5)*step);
 return {length,bridge,under,bays,seats,berth:skyRoute.berth,
   at(s){
     if(s<=start)return skyRoute.at(s);
     if(s>=end)return new Vector3(-radius,0,s-length);
     let i=0,j=points.length-1;
     while(j-i>1){const m=(i+j)>>1;if(lengths[m]<s)i=m;else j=m}
     return points[i].clone().lerp(points[j],MathUtils.inverseLerp(lengths[i],lengths[j],s));
   }
 };
}
export const lotusRoute=petalLoop();
