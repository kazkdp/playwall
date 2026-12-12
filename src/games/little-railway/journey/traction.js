import {REV} from '../model/motion.js';

// Integrate a smoothstep velocity ramp exactly, even on a dropped frame.
const cruise=.42, start=1.35, stop=1.12;
function ramp(t,duration){
 const u=t/duration;
 return cruise*duration*u*u*u*(1-u*.5);
}
export function travel(t,length){
 const end=length/cruise+(start+stop)/2;
 if(t<=0)return 0;
 if(t>=end)return length;
 if(t<start)return ramp(t,start);
 if(end-t<stop)return length-ramp(end-t,stop);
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
