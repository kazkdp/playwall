// Scenic routes in the arrival bank's own coordinates, in metres.
// The builders and walkers use the same plank centres, even on a short survey.
import { V,ease } from './layout.js';
import { wallPoint } from './hollow-stem.js';
import { TURF } from './hollow-garden.js';

// The sagging bridge of the seed roost.
export function promenade(x){
  const a=wallPoint(x,.278,-1.16,.069),b=V(-.444,.162,-.609);
  const points=Array.from({length:17},(_,i)=>{
    const t=i/16,p=a.clone().lerp(b,t);
    p.y-=.121*Math.sin(Math.PI*t);
    p.z+=.038*Math.sin(Math.PI*t);
    return p;
  });
  const axis=points[0].clone().sub(points[1]).setY(0).normalize();
  points.unshift(points[0].clone().addScaledVector(axis,.153));
  return points;
}

// A small roofed passage hides the start of each walk, including from
// above. The innermost planks run through the sealed back of the arch.
export function passage(g,points,wood,roof){
  const start=points[0],axis=points[1].clone().sub(start).normalize();
  const side=V(-axis.z,0,axis.x).normalize();
  const at=(d,w,h)=>start.clone().addScaledVector(axis,d).addScaledVector(side,w).add(V(0,h,0));
  const arch=d=>[at(d,-.062,-.022),...Array.from({length:11},(_,i)=>
    at(d,-.062*Math.cos(i*Math.PI/10),.082+.053*Math.sin(i*Math.PI/10))),at(d,.062,-.022)];
  g.tag=wood;
  const back=arch(-.062),inner=arch(.06),lip=arch(.153);
  for(const [ring,d] of [[back,-.062],[inner,.06]]){
    g.grid(ring.length,1,(u,v,i)=>{
      const p=v?ring[i]:at(d,0,.053);
      g.vertex(p.x,p.y,p.z,0x401f22);
    });
  }
  g.grid(lip.length,1,(u,v,i)=>{
    const p=v?lip[i]:back[i];
    g.vertex(p.x,p.y,p.z,i===0||i>=lip.length-2?0x884329:roof,.46+.54*v);
  });
  g.cord(lip,.009,0xffb951,6);
  g.cord(back,.008,0x75412d,5);
}

// The other worlds carry their people instead. In the ocean a canoe circles
// from behind the flower to the open sea. In the heights a bumblebee flies a
// loop round the city, in the hollow a snail leaves its trail in the moss.
// All of them come past the front of the bank.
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
export const voyage=(time,out)=>lapAt(time,46,sea,out);
export const flight=(time,out,home=true)=>lapAt(time,home?34:27,home?air:falls,out);
export const amble=(time,out)=>lapAt(time,58,trail,out);
// Seats run from front to back. `look` is when they turn to the player.
const rides=[
  {lap:46,go:voyage,seats:[.11,-.01,-.13],sit:time=>-.030+.004*Math.sin(time*1.3),look:[18,33],waves:[20,27]},
  {lap:34,go:flight,seats:[.062,-.020,-.100],sit:time=>.074+.004*Math.sin(time*2.3),look:[16,29],waves:[18,24.5]},
  // One on its neck, one right on top of the shell, one on the tail.
  {lap:58,go:amble,seats:[.082,-.030,-.160],up:[.060,.203,.022],sit:()=>0,look:[27,49],waves:[31,42]},
];
const aboard=ride=>(s,index,actor,p)=>{
  const {lap,look:[from,to],waves:[first,second]}=ride;
  const l=s.layout,time=s.world.time,ready=s.world.villages[rides.indexOf(ride)].residents[2].ready;
  // They step in while the ride is hidden behind their home.
  if(Math.floor(time/lap)<=Math.floor(ready/lap))return false;
  const yaw=ride.go(time,p),along=ride.seats[index],age=(time/lap%1)*lap;
  p.set(p.x+along*Math.sin(yaw),p.y+ride.sit(time)+(ride.up?.[index]??0),p.z+along*Math.cos(yaw));
  p.set(l.sign*p.x,l.y+p.y,l.depth-p.z);
  const course=Math.atan2(l.sign*Math.sin(yaw),-Math.cos(yaw));
  const look=Math.atan2(s.eye.x-p.x,s.eye.z-p.z),turn=Math.atan2(Math.sin(look-course),Math.cos(look-course));
  const face=ease((age-from-index*.4)/1.2)*ease((to+index*.4-age)/1.2);
  actor.yaw=course+turn*face;actor.slope=0;actor.speed=0;actor.pace=0;
  actor.wave=+(age>first+index*.7&&age<first+2.4+index*.7||age>second+index*.5&&age<second+1.6+index*.5);
  return true;
};

// Walk in formation, stop by the rail, turn to wave, then retrace the
// route in reverse order. Measure gait along the sloping boards, not X.
export function outing(map,x){
  if(rides[map])return aboard(rides[map]);
  const points=promenade(x),length=[0],dir=V();
  for(let i=1;i<points.length;i++)length.push(length[i-1]+points[i].distanceTo(points[i-1]));
  // Turn before the mossy shoulders of the terraces.
  const end=length[12];
  const speed=.153,leg=end/speed,pause=2.1,cycle=2*leg+pause+2.6;
  return (s,index,actor,p)=>{
    const l=s.layout,v=s.world.villages[map];
    const age=s.world.time-v.residents[2].ready;
    const t=age%cycle,offset=index*.123;
    if(age<0)return false;
    const distance=Math.min(t,leg,2*leg+pause-t)*speed-offset;
    if(distance<=0)return false;
    let i=1;
    while(length[i]<distance)i++;
    const u=(distance-length[i-1])/(length[i]-length[i-1]);
    p.lerpVectors(points[i-1],points[i],u);
    p.set(l.sign*p.x,l.y+p.y,l.depth-p.z);
    dir.subVectors(points[i],points[i-1]).normalize();
    const face=ease((t-leg)/.36),back=ease((t-leg-pause+.36)/.36);
    const yaw=Math.atan2(l.sign*dir.x,-dir.z);
    const eye=Math.atan2(s.eye.x-p.x,s.eye.z-p.z);
    const turn=Math.atan2(Math.sin(eye-yaw),Math.cos(eye-yaw));
    actor.yaw=yaw+turn*face+((turn<0?-Math.PI:Math.PI)-turn)*back;
    actor.slope=Math.max(-.39,Math.min(.39,dir.y))*(1-face-back);
    actor.speed=t<leg||t>leg+pause?speed:0;
    actor.pace=(t<leg?distance:2*(end-offset)-distance)/actor.spec.stride;
    actor.wave=+(t>leg+.32+.19*index && t<leg+1.3+.19*index);
    return true;
  };
}
