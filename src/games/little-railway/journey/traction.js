import {REV} from '../model/motion.js';

// Integrate a smoothstep velocity ramp exactly, even on a dropped frame.

export const speedFor=phase=>phase==="return"?1.42:phase==="lap"?.56:.42;
function ramp(t,duration,cruise){
 const u=t/duration;
 return cruise*duration*u*u*u*(1-u*.5);
}
export function travel(t,length,cruise=.42,launch=1.35){
 const start=cruise>1?.93:launch,stop=cruise>1?.77:1.12;
 const end=length/cruise+(start+stop)/2;
 if(t<=0)return 0;
 if(t>=end)return length;
 if(t<start)return ramp(t,start,cruise);
 if(end-t<stop)return length-ramp(end-t,stop,cruise);
 return cruise*(t-start/2);
}

// Distinct exhaust beats from both ends of each of the two cylinders.
export function exhaust(from,to,emit){
 const step=REV/4;
 for(let i=Math.floor(from/step)+1;i<=Math.floor(to/step);i++){
   emit(i&3,(i*step-from)/(to-from));
 }
}
export function whistle(sfx,short){
 const d=short?.32:.79;
 for(const [f,peak] of [[466,.052],[587,.032],[698,.023],[932,.009]]){
   sfx.tone({type:'sine',f:f*.957,f2:f,d,a:.06,peak});
 }
 sfx.noise({f:1770,f2:930,d:d*.81,a:.04,peak:.032});
}

// Stretch only the part of the original velocity curve behind the wall.
// Solve for the crossing once per leg, including crossings during acceleration.
export function journeyMotion(phase,from,to,room){
 const length=to-from,speed=speedFor(phase);
 const at=t=>travel(t,length,speed);
 if(phase==='return')return t=>at(t*.5);
 const boundary=(phase==='approach'?0:room)-from;
 let low=0,high=length/speed+3;
 for(let i=0;i<36;i++){
   const mid=(low+high)/2;
   if(at(mid)<boundary)low=mid;
   else high=mid;
 }
 return phase==='approach'
   ?t=>at(Math.max(t*.5,t-high))
   :t=>at(Math.min(t,(t+high)*.5));
}

// Pass the berth without braking. Use the existing launch curve in the room,
// then ease into the scenic return speed and stop at the opposite gate.
export function throughMotion(length,berth,launch=1.35){
 const speed=speedFor('lap'),scenic=speedFor('return')*.5;
 const pass=berth/speed+launch/2;
 return t=>{
   if(t<=pass)return travel(t,length,speed,launch);
   const u=t-pass;
   const extra=(scenic-speed)*(u<1?u*u*u*(1-u*.5):u-.5);
   // travel() takes half the launch time to reach its cruise intercept.
   return travel(launch/2+(berth+speed*u+extra)/scenic,length,scenic,launch);
 };
}
