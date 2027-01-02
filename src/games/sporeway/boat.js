import { V,clamp,ease } from './layout.js';
import { NODES } from './links.js';

// A beetle-shell boat hangs from a pulley on a rope across the gap. It holds
// three, so it has to come back for the others. Nobody boards on the move.
export const HANG=.33;
const pitch=.079,a=V(),b=V(),last=NODES-1;
export function boat(layout,start,end){
  const span=end.z-start.z,half=Math.min(.135,span*.29);
  const seats=Math.max(1,Math.min(3,Math.floor((half*2-.03)/pitch)));
  const f={start,end,half,seats,inward:-layout.sign,low:start.z+half+.012,high:end.z-half-.012,
    z:0,speed:0,swing:0,turn:0,wave:9,focus:0,rest:0,roll:0,dock:0,full:false,pause:0,held:0,recover:false,
    p:V(),pulley:V(),knob:V(),rope:Array.from({length:NODES},()=>V()),
    from:start.clone().add(V(0,HANG,-.055)),to:end.clone().add(V(0,HANG,.055))};
  // It waits out in the middle. Fetching it is the first small puzzle.
  f.z=(f.low+f.high)/2;
  shape(f);
  return f;
}
const load=f=>f.weight??0;
function shape(f){
  const t=(f.z-f.from.z)/(f.to.z-f.from.z);
  f.pulley.set(f.start.x,f.start.y+HANG-(.022+.012*load(f))*4*t*(1-t),f.z);
  // The rope runs straight to the pulley from both sides.
  const l1=f.pulley.distanceTo(f.from),l2=f.to.distanceTo(f.pulley),L=l1+l2;
  for(let i=0;i<=last;i++){
    const d=i/last*L;
    if(d<l1)f.rope[i].lerpVectors(f.from,f.pulley,d/l1);
    else f.rope[i].lerpVectors(f.pulley,f.to,(d-l1)/l2);
  }
  f.length=L;
  seat(f,0,-HANG,0,f.p);
  seat(f,f.inward*.098,-HANG-.004,0,f.knob);
}
// A point in the hanging boat, turned about the pulley by the swing.
function seat(f,x,y,z,out){
  const c=Math.cos(f.swing),n=Math.sin(f.swing);
  return out.set(f.pulley.x+x,f.pulley.y+y*c-z*n,f.pulley.z+y*n+z*c);
}
const spot=(f,i)=>((f.seats-1)/2-i)*pitch;
const near=(f,h)=>{
  // The knob, the rim or either hanging cord.
  const c=h.contact??h.p;
  a.subVectors(c,f.p);
  const hull=Math.hypot(Math.max(0,Math.abs(a.x)-.062),Math.max(0,Math.abs(a.y+.02)-.034),Math.max(0,Math.abs(a.z)-f.half));
  const cord=a.y>0&&a.y<HANG?Math.hypot(a.x,Math.max(0,Math.abs(a.z)-f.half*(1-a.y/HANG)))+.03:1;
  return Math.min(c.distanceTo(f.knob)-.02,hull,cord);
};
// Whoever stands right at the lip goes next.
export function nextUp(s,edge=s.track.lead??s.track.entry){
  let first=null;
  for(const m of s.folk)if(m.mode==='walk'&&m.edge===edge&&!m.inset&&(1-m.u)*m.edge.length<.012&&(!first||m.u>first.u))first=m;
  return first;
}
export function hopIn(s,m,place,edge=s.track.edges[0]){
  Object.assign(m,{mode:'ride',seat:place,sat:false,age:0,wait:0,inset:0,hover:false,released:false,jam:false,gag:null,lean:0,slope:0,speed:0,edge});
  m.from.copy(m.p);s.emit('bounce',m.p,m.type);
}
// Step out onto the start of an edge once nobody is standing there.
export function hopOut(s,m,edge){
  if(m.age<.45||s.folk.some(o=>o!==m&&(o.mode==='walk'||o.mode==='transfer')&&o.edge===edge&&o.u*o.edge.length<.085))return false;
  Object.assign(m,{mode:'transfer',age:0,wait:0,edge,u:.012/edge.length,duration:.4,push:null,released:false,hover:false,inset:0,balance:0,lean:0});
  m.from.copy(m.p);m.mark.copy(edge.start);s.emit('bounce',m.p,m.type);
  return true;
}
// Follow a moving seat. True at the moment the feet touch down.
export function ride(s,m,at,dt){
  m.age+=dt;m.squash*=Math.exp(-dt*10);m.wave=Math.max(0,m.wave-dt);m.prev.copy(m.p);
  const t=clamp(m.age/.36,0,1),landed=t===1&&!m.sat;
  m.p.lerpVectors(m.from,at,ease(t));m.p.y+=.055*4*t*(1-t);
  if(landed){m.sat=true;m.squash=.6*m.spec.mass;s.emit('land',m.p,m.type)}
  m.yaw+=Math.atan2(Math.sin(-m.yaw),Math.cos(-m.yaw))*Math.min(1,dt*9);
  m.speed=0;
  return landed;
}
export function sail(s,dt){
  const f=s.track.boat,before=f.z,old=f.speed;
  f.wave+=dt;
  const aboard=s.folk.filter(m=>m.mode==='ride');
  let goal=null;
  for(const h of s.palms){
    if(h.held===f&&(!h.grip||h.lost>.14)){f.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked)continue;
    if(h.press&&!h.held&&!h.passenger&&near(f,h)<.05){
      h.held=f;f.held|=h.bit;h.offset.set(0,0,clamp(f.z-h.contact.z,-f.half-.05,f.half+.05));
      h.buzz?.(.1,20);s.emit('rustle',f.knob);
    }
    if(h.held===f){
      // After a tracking jump the boat glides back into the hand.
      if(f.recover)f.recover=false;
      goal=(goal??0)+(h.contact.z+h.offset.z);
    }else if(!h.grip&&Math.abs(h.velocity.z)>.12&&near(f,h)<.03){
      // An open hand can simply push it along.
      const v=clamp(h.velocity.z,-.9,.9);
      if(Math.abs(v)>Math.abs(f.speed)||v*f.speed<0)f.speed+=(v-f.speed)*(1-Math.exp(-dt*14));
    }
  }
  const hands=s.palms.filter(h=>h.held===f).length;
  f.focus+=((hands?1:0)-f.focus)*(1-Math.exp(-dt*8));
  f.rest=hands||Math.abs(f.speed)>.04?0:f.rest+dt;
  if(goal!==null){
    const want=clamp((goal/hands-f.z)*16,-1.25,1.25);
    f.speed+=(want-f.speed)*(1-Math.exp(-dt*20));
  }else{
    f.speed*=Math.exp(-dt*1.5);
    // Close to a bank it drifts the last bit home by itself.
    const bank=f.z-f.low<f.high-f.z?f.low:f.high,gap=bank-f.z;
    if(Math.abs(gap)<.13)f.speed+=(clamp(gap*7,-.35,.35)-f.speed)*(1-Math.exp(-dt*6));
  }
  f.z+=f.speed*dt;
  if(f.z<f.low||f.z>f.high){f.z=clamp(f.z,f.low,f.high);f.speed=0}
  f.turn+=(f.z-before)/.02;f.roll+=Math.abs(f.z-before);
  if(f.roll>.17){f.roll=0;s.emit('creak',f.pulley)}
  // The hull lags behind its pulley, then swings itself quiet.
  const push=clamp((f.speed-old)/dt,-7,7);
  f.spin=(f.spin??0)+(-f.swing*46-(f.spin??0)*3.6+push*2.6)*dt;
  f.swing=clamp(f.swing+f.spin*dt,-.24,.24);
  f.weight=(f.weight??0)+(aboard.reduce((n,m)=>n+m.spec.mass,0)/3-(f.weight??0))*(1-Math.exp(-dt*6));
  shape(f);
  const still=Math.abs(f.speed)<.05,dock=still&&f.z-f.low<.014?-1:still&&f.high-f.z<.014?1:0;
  if(dock&&!f.dock){f.wave=0;s.emit('click',f.p,dock>0?2:1);for(const h of s.palms)if(h.held===f)h.buzz?.(.4,36)}
  f.dock=dock;
  f.pause-=dt;
  f.boarding=dock<0&&f.pause<=0&&aboard.length<f.seats;
  if(f.boarding){
    // The front of the queue hops into the furthest free place.
    const first=nextUp(s);
    if(first){
      const taken=new Set(aboard.map(m=>m.seat));let i=0;while(taken.has(i))i++;
      hopIn(s,first,i);f.pause=.42;
      aboard.push(first);
      if(aboard.length===f.seats)f.ring=.5;
    }
  }
  if(f.ring>0&&(f.ring-=dt)<=0){
    // Full. The hull chimes and everyone looks ahead.
    f.wave=0;s.emit('chime',f.p);
    for(const m of aboard)m.wave=.5+.1*m.seat;
  }
  if(dock>0&&f.pause<=0){
    // Off at the front, one at a time, when the bank is clear.
    const m=aboard.sort((x,y)=>x.seat-y.seat)[0];
    if(m&&hopOut(s,m,s.track.trail??s.track.exit))f.pause=.34;
  }
  for(const m of aboard)if(m.mode==='ride'){
    if(ride(s,m,seat(f,0,-HANG+.002,spot(f,m.seat),b),dt))f.spin+=.35*(m.seat-1||.4);
    m.u=clamp((m.p.z-f.start.z)/(f.end.z-f.start.z),0,1);
    m.lean=clamp(-f.swing*1.3,-.3,.3);
    m.balance+=(clamp(f.spin*.35,-.8,.8)-m.balance)*Math.min(1,dt*8);
  }
}
// Which way a helpful tug would go: 1 across, -1 back, 0 wait.
export function advice(s){
  const f=s.track.boat,aboard=s.folk.filter(m=>m.mode==='ride').length;
  const waiting=s.folk.some(m=>m.mode==='walk'&&(m.edge===s.track.entry||m.edge===s.track.lead));
  if(f.dock>0&&aboard)return 0;
  if(f.dock<0&&waiting&&aboard<f.seats)return 0;
  return aboard?1:waiting?-1:0;
}
