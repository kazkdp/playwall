// What carries the first three arrivals of each world past the glass. Paths
// are in the arrival bank's own coordinates, in metres, and the shaders use
// the same ones.
import { ease } from './layout.js';
import { TURF } from './hollow-garden.js';

// In the ocean a canoe circles from behind the flower to the open sea. In the
// heights a bumblebee flies a loop round the city, in the hollow a snail
// leaves its trail in the moss. Over the meadow they hang from three seeds
// that sink out of the sky, drift by and are lifted away again.
const drift=u=>2*Math.PI*(u+.045*Math.sin(2*Math.PI*u));
function lapAt(time,lap,place,out){
  place(drift((time/lap+.004)%1),out);const {x,z}=out;
  place(drift(time/lap%1),out);
  return Math.atan2(x-out.x,z-out.z);
}
const sea=(a,p)=>p.set(-.27+.66*Math.cos(a),0,-1.30-.50*Math.sin(a));
const air=(a,p)=>p.set(-.35+.60*Math.cos(a),.33+.10*Math.sin(a+2.2)+.03*Math.sin(3*a),-1.14-.54*Math.sin(a));
const falls=(a,p)=>p.set(-.80+.56*Math.cos(a),.36+.14*Math.sin(a+1)+.03*Math.sin(3*a),-1.85-.62*Math.sin(a));
const trail=(a,p)=>p.set(-.34+.60*Math.cos(a),TURF,-1.13-.37*Math.sin(a));
const down=(a,p)=>p.set(-.44+.46*Math.cos(a),.10+.06*Math.sin(a*2+1)+2.7*Math.max(0,Math.cos(a))**3,-1.12-.34*Math.sin(a));
export const voyage=(time,out)=>lapAt(time,46,sea,out);
export const flight=(time,out,home=true)=>lapAt(time,home?34:27,home?air:falls,out);
export const amble=(time,out)=>lapAt(time,58,trail,out);
export const float=(time,out)=>lapAt(time,44,down,out);
// Seats run from front to back. `look` is when they turn to the player.
const rides=[
  {lap:46,go:voyage,seats:[.11,-.01,-.13],sit:time=>-.030+.004*Math.sin(time*1.3),look:[18,33],waves:[20,27]},
  {lap:34,go:flight,seats:[.062,-.020,-.100],sit:time=>.074+.004*Math.sin(time*2.3),look:[16,29],waves:[18,24.5]},
  // One on its neck, one right on top of the shell, one on the tail.
  {lap:58,go:amble,seats:[.082,-.030,-.160],up:[.060,.203,.022],sit:()=>0,look:[27,49],waves:[31,42]},
  // Hanging in a row, each from a parachute of their own.
  {lap:44,go:float,seats:[.17,0,-.17],up:[.05,0,.05],sit:(time,i)=>.030*Math.sin(time*.9-2*(i-1)),look:[14,31],waves:[17,24]},
];
const aboard=ride=>(s,index,actor,p)=>{
  const {lap,look:[from,to],waves:[first,second]}=ride;
  const l=s.layout,time=s.world.time,ready=s.world.villages[rides.indexOf(ride)].residents[2].ready;
  // They step in while the ride is hidden behind their home.
  if(Math.floor(time/lap)<=Math.floor(ready/lap))return false;
  const yaw=ride.go(time,p),along=ride.seats[index],age=(time/lap%1)*lap;
  p.set(p.x+along*Math.sin(yaw),p.y+ride.sit(time,index)+(ride.up?.[index]??0),p.z+along*Math.cos(yaw));
  p.set(l.sign*p.x,l.y+p.y,l.depth-p.z);
  const course=Math.atan2(l.sign*Math.sin(yaw),-Math.cos(yaw));
  const look=Math.atan2(s.eye.x-p.x,s.eye.z-p.z),turn=Math.atan2(Math.sin(look-course),Math.cos(look-course));
  const face=ease((age-from-index*.4)/1.2)*ease((to+index*.4-age)/1.2);
  actor.yaw=course+turn*face;actor.slope=0;actor.speed=0;actor.pace=0;
  actor.wave=+(age>first+index*.7&&age<first+2.4+index*.7||age>second+index*.5&&age<second+1.6+index*.5);
  return true;
};

export const outing=map=>aboard(rides[map]);
