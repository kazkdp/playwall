import {Quaternion,Vector3} from 'three';
import {coachHitch} from './route.js';

// Measure both end corners along a common separating axis. A small sliding
// drawbar gives the inside corners room on bends and the roof room in dips.
// Compute from the odometer each time so reversing or pausing cannot drift.
export function followCoach(wagon,coach,offset=coachHitch,{
 length=.103,height=.091,width=.060,frontWidth=.062,frontLength=.102
}={}){
 const axis=new Vector3(),local=new Vector3(),inverse=new Quaternion();
 function reach(vehicle,halfWidth,halfLength,bottom,top){
   local.copy(axis).applyQuaternion(inverse.copy(vehicle.quaternion).invert());
   return Math.abs(local.x)*halfWidth+Math.abs(local.z)*halfLength+
     local.y*(local.y>0?top:bottom);
 }
 return (path,distance)=>{
   const seat=distance-offset;
   let extension=0;
   for(let i=0;i<5;i++){
     path.pose(coach,seat-extension,.115);
     if(i===4)break;
     axis.subVectors(coach.position,wagon.position);
     const gap=axis.length();
     axis.normalize();
     const rear=reach(wagon,width,length,.037,height);
     axis.negate();
     const front=reach(coach,frontWidth,frontLength,.037,.171);
     const shortfall=rear+front+.006-gap;
     if(shortfall<=0)break;
     extension+=shortfall*1.05;
   }
   return extension;
 };
}
