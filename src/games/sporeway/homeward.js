// Scenic routes in the arrival bank's own coordinates, in metres.
// The builders and walkers use the same plank centres, even on a short survey.
import { V,ease } from './layout.js';
import { wallPoint } from './giant-caps.js';
import { villageWalk } from './landscape.js';

function span(map,x){
  if(map===2)return Array.from({length:25},(_,i)=>{
    // Clear the two cottage stilts and the descending belfry stair.
    const t=i/24,p=villageWalk(1,t,V());
    p.z+=.132-.039*t;
    return p;
  });
  const meadow=map===3,n=meadow?16:22;
  const a=meadow?wallPoint(x,.278,-1.16,.069):wallPoint(x,.32,-.84,.05);
  const b=meadow?V(-.444,.162,-.609):V(-.655,.232,-.924);
  return Array.from({length:n+1},(_,i)=>{
    const t=i/n,p=a.clone().lerp(b,t);
    p.y-=(meadow?.121:.168)*Math.sin(Math.PI*t);
    if(meadow)p.z+=.038*Math.sin(Math.PI*t);
    return p;
  });
}

export function promenade(map,x){
  const points=span(map,x);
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

// The lotus sends its people out on the water instead. The canoe circles
// from behind the flower to the open sea, always past the front of the bank.
const lap=46;
const drift=u=>2*Math.PI*(u+.045*Math.sin(2*Math.PI*u));
export function voyage(time,out){
  const a=drift(time/lap%1),step=drift((time/lap+.004)%1);
  const at=k=>[-.27+.66*Math.cos(k),-1.30+.50*Math.sin(k)];
  const [x,z]=at(-a),[X,Z]=at(-step);
  out.set(x,0,z);
  return Math.atan2(X-x,Z-z);
}
function aboard(s,index,actor,p){
  const l=s.layout,time=s.world.time,ready=s.world.villages[0].residents[2].ready;
  // They step in while the canoe is hidden behind the petals.
  if(Math.floor(time/lap)<=Math.floor(ready/lap))return false;
  const yaw=voyage(time,p),along=[.11,-.01,-.13][index],age=(time/lap%1)*lap;
  p.set(p.x+along*Math.sin(yaw),-.030+.004*Math.sin(time*1.3),p.z+along*Math.cos(yaw));
  p.set(l.sign*p.x,l.y+p.y,l.depth-p.z);
  const course=Math.atan2(l.sign*Math.sin(yaw),-Math.cos(yaw));
  const look=Math.atan2(s.eye.x-p.x,s.eye.z-p.z),turn=Math.atan2(Math.sin(look-course),Math.cos(look-course));
  const face=ease((age-18-index*.4)/1.2)*ease((33+index*.4-age)/1.2);
  actor.yaw=course+turn*face;actor.slope=0;actor.speed=0;actor.pace=0;
  actor.wave=+(age>20+index*.7&&age<22.4+index*.7||age>27+index*.5&&age<28.6+index*.5);
  return true;
}

// Walk in formation, stop by the rail, turn to wave, then retrace the
// route in reverse order. Measure gait along the sloping boards, not X.
export function outing(map,x){
  if(map===0)return aboard;
  const points=promenade(map,x),length=[0],dir=V();
  for(let i=1;i<points.length;i++)length.push(length[i-1]+points[i].distanceTo(points[i-1]));
  // Turn before the mossy shoulders of the terraces. In the Hollow,
  // stop while the whole party is still visible to the left of the bell.
  const end=length[[0,18,10,12][map]];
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
