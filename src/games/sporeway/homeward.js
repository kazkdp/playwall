// What carries the first three arrivals of each world past the glass. Paths
// are in the arrival bank's own coordinates, in metres, and the shaders use
// the same ones.
import { CatmullRomCurve3 } from 'three';
import { V,ease } from './layout.js';
import { TURF } from './hollow-garden.js';
import { ICE } from './frost-light.js';

// In the ocean a petal boat sails off to the horizon, and the next trip starts
// out of sight again. In the hollow a snail leaves its trail in the moss. Over
// the meadow they hang from three seeds that sink out of the sky, drift by and
// are lifted away again.
const drift=u=>2*Math.PI*(u+.045*Math.sin(2*Math.PI*u));
function lapAt(time,lap,place,out){
  place(drift((time/lap+.004)%1),out);const {x,z}=out;
  place(drift(time/lap%1),out);
  return Math.atan2(x-out.x,z-out.z);
}
// From behind the home, out through the open water and away. Never back.
const sea=[true,false].map(home=>new CatmullRomCurve3((home?
  [[.72,-1.84],[.15,-1.80],[-.40,-1.92],[-.84,-2.32],[-1.08,-3.1],[-1.38,-4.7],[-1.78,-7.2],[-2.15,-10],[-2.5,-13.6]]:
  [[.62,-1.42],[.12,-1.44],[-.34,-1.58],[-.64,-2.02],[-.76,-3.0],[-.90,-4.8],[-1.12,-7.2],[-1.35,-10],[-1.6,-13.6]])
  .map(([x,z])=>V(x,0,z))));
// Nothing else may float here.
export const course=home=>sea[+!home].getSpacedPoints(70);
export const TRIP=84;
const SAIL=70,ahead=V();
// Over the ice they need no boat. They skate out between the crystals.
const rink=new CatmullRomCurve3([[.98,-1.72],[.45,-1.56],[-.02,-1.36],[-.42,-1.12],[-.78,-1.24],[-.84,-1.82],[-.42,-2.62],[.06,-3.3],[-.14,-4.4],[-.62,-5.8],[-.40,-7.6],[.10,-10],[.30,-13.4]].map(([x,z])=>V(x,0,z)));
export const track=()=>rink.getSpacedPoints(70);
// Slow past the glass, then the wind takes it. Ends at rest in the haze.
const run=t=>{const a=.34*t+.0115*t*t;return a/(.34*SAIL+.0115*SAIL*SAIL)};
// Where the boat is `age` seconds after it set out. Returns its heading and
// puts how much of it there is to see into `out.y`.
export const voyage=(age,out,home=true)=>away(sea[+!home],age,out);
export const skate=(age,out)=>away(rink,age,out);
function away(path,age,out){
  const t=((age%TRIP)+TRIP)%TRIP,u=run(Math.min(SAIL,t));
  if(age<0||t>=SAIL){path.getPointAt(0,out);out.y=0;return 0}
  path.getPointAt(Math.min(1,u+.004),ahead);path.getPointAt(Math.max(0,Math.min(.996,u)),out);
  out.y=ease(t/2.5)*ease((SAIL-t)/3);
  return Math.atan2(ahead.x-out.x,ahead.z-out.z);
}
// It waits for three passengers, then leaves with them again and again.
export const aboardSince=(world,map=0)=>{const last=world.villages[map].residents[2];return last?world.time-last.ready:-1};
const trail=(a,p)=>p.set(-.34+.60*Math.cos(a),TURF,-1.24-.37*Math.sin(a));
const down=(a,p)=>p.set(-.44+.46*Math.cos(a),.10+.06*Math.sin(a*2+1)+2.7*Math.max(0,Math.cos(a))**3,-1.12-.34*Math.sin(a));
export const amble=(time,out)=>lapAt(time,58,trail,out);
export const float=(time,out)=>lapAt(time,44,down,out);
// Seats run from front to back. `look` is when they turn to the player.
const rides=[
  {lap:TRIP,sea:true,go:voyage,seats:[.075,-.020,-.115],sit:time=>-.024+.004*Math.sin(time*1.3),look:[5,27],waves:[8,19]},
  // Nobody flies through the heights for now (Kas, 2027-01-01: no bee).
  null,
  // One on its neck, one right on top of the shell, one on the tail.
  {lap:58,go:amble,seats:[.082,-.030,-.160],up:[.060,.203,.022],sit:()=>0,look:[27,49],waves:[31,42]},
  // Hanging in a row, each from a parachute of their own.
  {lap:44,go:float,seats:[.17,0,-.17],up:[.05,0,.05],sit:(time,i)=>.030*Math.sin(time*.9-2*(i-1)),look:[14,31],waves:[17,24]},
  {walk:stroll},
  // Each on their own feet, one after the other through the same bends.
  {lap:TRIP,sea:true,go:skate,apart:1.9,seats:[0,0,0],sit:()=>ICE,look:[14,30],waves:[16,24]},
];
// In the grove they stroll over the rope walk from the back of their new home
// to the houses on the hill, lantern in hand, and come back a while later.
const ropeWalk=new CatmullRomCurve3([V(.16,.300,-.80),V(-.06,.245,-.82),V(-.30,.215,-.88),V(-.54,.225,-.97),V(-.76,.275,-1.10)]).getSpacedPoints(36);
export const path=()=>ropeWalk;
const STROLL=.118,GAP=.115,VIEW=2.6,REST=7;
// Out in single file, a stop to turn and wave, then back in reverse order.
function stroll(s,index,actor,p){
  const l=s.layout,n=ropeWalk.length-1,whole=n*ropeWalk[0].distanceTo(ropeWalk[1]),far=whole*.84;
  const leg=far/STROLL,age=s.world.time-s.world.villages[s.world.map].residents[2].ready,t=age%(2*leg+VIEW+REST);
  const along=Math.min(t,leg,2*leg+VIEW-t)*STROLL-index*GAP;
  if(age<0||along<=0)return false;
  const at=along/whole*n,i=Math.min(n-1,Math.floor(at)),from=ropeWalk[i],to=ropeWalk[i+1];
  p.lerpVectors(from,to,at-i);p.set(l.sign*p.x,l.y+p.y,l.depth-p.z);
  const yaw=Math.atan2(l.sign*(to.x-from.x),from.z-to.z),look=Math.atan2(s.eye.x-p.x,s.eye.z-p.z);
  const face=ease((t-leg)/.5),back=ease((t-leg-VIEW+.5)/.5);
  const turn=Math.atan2(Math.sin(look-yaw),Math.cos(look-yaw)),moving=t<leg||t>leg+VIEW;
  actor.size=1;actor.yaw=yaw+turn*face+((turn<0?-Math.PI:Math.PI)-turn)*back;
  actor.slope=Math.atan2(to.y-from.y,Math.hypot(to.x-from.x,to.z-from.z))*(1-face-back);
  actor.speed=moving?STROLL:0;
  actor.pace=(t<leg?along:2*(far-index*GAP)-along)/actor.spec.stride;
  actor.wave=+(t>leg+.5+.2*index&&t<leg+1.9+.2*index);
  return true;
}
const aboard=ride=>(s,index,actor,p)=>{
  const {lap,look:[from,to],waves:[first,second]}=ride;
  const l=s.layout,now=s.world.time,time=ride.sea?aboardSince(s.world,rides.indexOf(ride))-index*(ride.apart??0):now;
  // They step in while the ride is hidden behind their home.
  if(ride.sea?time<0:Math.floor(now/lap)<=Math.floor(s.world.villages[rides.indexOf(ride)].residents[2].ready/lap))return false;
  const yaw=ride.go(time,p),along=ride.seats[index],age=(time/lap%1)*lap;
  actor.size=1;
  if(ride.sea){
    // Far out they melt into the haze a little before the boat does.
    actor.size=p.y*ease((10+p.z)/4);p.y=0;
    if(actor.size<.01)return false;
  }
  p.set(p.x+along*Math.sin(yaw),p.y+ride.sit(now,index)+(ride.up?.[index]??0),p.z+along*Math.cos(yaw));
  p.set(l.sign*p.x,l.y+p.y,l.depth-p.z);
  const course=Math.atan2(l.sign*Math.sin(yaw),-Math.cos(yaw));
  const look=Math.atan2(s.eye.x-p.x,s.eye.z-p.z),turn=Math.atan2(Math.sin(look-course),Math.cos(look-course));
  const face=ease((age-from-index*.4)/1.2)*ease((to+index*.4-age)/1.2);
  actor.yaw=course+turn*face;actor.slope=0;actor.speed=0;actor.pace=0;
  actor.wave=+(age>first+index*.7&&age<first+2.4+index*.7||age>second+index*.5&&age<second+1.6+index*.5);
  return true;
};

export const outing=map=>rides[map]?.walk??(rides[map]?aboard(rides[map]):()=>false);
