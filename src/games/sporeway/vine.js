import { V,clamp,ease } from './layout.js';
import { NODES } from './links.js';
import { nextUp,hopIn,hopOut,ride } from './boat.js';

// A pea pod on a long vine. Hold it against the near bank while three climb
// on, let go, and it swings them across. A tendril on the far bank catches
// it, and once it is empty it swings back towards the hand.
export const KNOT=.21;
const pitch=.079,last=NODES-1,GRAVITY=5,a=V(),b=V();
export function vine(layout,start,end){
  const span=end.z-start.z,half=Math.min(.135,span*.29),reach=span/2-half-.012;
  const seats=Math.max(1,Math.min(3,Math.floor((half*2-.03)/pitch)));
  const high=clamp(reach*1.45,.35,.98),length=Math.hypot(reach,high);
  const w={start,end,half,reach,seats,inward:-layout.sign,length,limit:Math.atan2(reach,high),
    pivot:V(start.x,start.y+high,(start.z+end.z)/2),
    angle:.05,speed:0,lag:0,held:0,recover:false,focus:0,wave:9,at:0,pause:0,ring:0,caught:false,rest:0,whee:false,
    p:V(),knob:V(),knot:V(),rope:Array.from({length:NODES},()=>V())};
  pose(w);
  return w;
}
export const lean=w=>w.angle*.3;
export function podPoint(w,x,y,z,out){
  const t=lean(w),c=Math.cos(t),n=Math.sin(t);
  return out.set(w.p.x+x,w.p.y+y*c+z*n,w.p.z-y*n+z*c);
}
function pose(w){
  // The floor of the pod is level with both banks at the ends of the swing.
  w.p.set(w.pivot.x,w.pivot.y-w.length*Math.cos(w.angle),w.pivot.z+w.length*Math.sin(w.angle));
  podPoint(w,0,KNOT,0,w.knot);podPoint(w,w.inward*.088,-.03,0,w.knob);
  for(let i=0;i<=last;i++){
    const t=i/last;
    w.rope[i].lerpVectors(w.pivot,w.knot,t);
    // The middle of the vine trails behind.
    w.rope[i].z-=w.lag*Math.sin(Math.PI*t);
  }
}
const spot=(w,i)=>((w.seats-1)/2-i)*pitch;
const near=(w,h)=>{
  const c=h.contact??h.p;a.subVectors(c,w.p);
  const pod=Math.hypot(Math.max(0,Math.abs(a.x)-.045),Math.max(0,Math.abs(a.y+.02)-.034),Math.max(0,Math.abs(a.z)-w.half));
  return Math.min(c.distanceTo(w.knob)-.02,pod,c.distanceTo(w.knot)-.015);
};
const bearing=(w,h)=>Math.atan2(h.contact.z-w.pivot.z,Math.max(.12,w.pivot.y-h.contact.y));
export function swing(s,dt){
  const w=s.track.vine,riders=s.folk.filter(m=>m.mode==='ride');
  w.wave+=dt;w.pause-=dt;
  let want=0,hands=0;
  for(const h of s.palms){
    if(h.held===w&&(!h.grip||h.lost>.14)){w.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked)continue;
    // It is moving, so the catch is generous.
    if(h.press&&!h.held&&!h.passenger&&near(w,h)<.05+.03*Math.min(1,Math.abs(w.speed))){
      h.held=w;w.held|=h.bit;h.twist=w.angle-bearing(w,h);w.caught=false;h.buzz?.(.12,22);s.emit('rustle',w.knob);
    }
    if(h.held===w){
      if(w.recover){w.recover=false;h.twist=w.angle-bearing(w,h)}
      want+=bearing(w,h)+h.twist;hands++;
    }else if(!h.grip&&Math.abs(h.velocity.z)>.15&&near(w,h)<.03&&!w.caught){
      const v=clamp(h.velocity.z/w.length,-1.2,1.2);
      if(v*w.speed<=0||Math.abs(v)>Math.abs(w.speed))w.speed+=(v-w.speed)*(1-Math.exp(-dt*14));
    }
  }
  w.focus+=((hands?1:0)-w.focus)*(1-Math.exp(-dt*8));
  const old=w.speed;
  if(hands){
    // A light touch on either bank helps to hold it still.
    let goal=clamp(want/hands,-w.limit,w.limit);
    if(w.limit-Math.abs(goal)<.07)goal=Math.sign(goal)*w.limit;
    w.speed+=(clamp((goal-w.angle)*17,-2.4,2.4)-w.speed)*(1-Math.exp(-dt*22));
  }else if(w.caught)w.speed+=((w.limit-w.angle)*90-w.speed*15)*dt;
  else{
    w.speed+=(-GRAVITY/w.length*Math.sin(w.angle)-w.speed*(riders.length?.05:.22))*dt;
    // The far tendril reaches for a loaded pod as it slows down.
    if(riders.length&&w.speed>=0&&w.speed<.55&&w.limit-w.angle<.2){w.caught=true;s.emit('rustle',w.end)}
  }
  w.angle+=w.speed*dt;
  if(Math.abs(w.angle)>w.limit){
    w.angle=clamp(w.angle,-w.limit,w.limit);
    if(!hands&&!w.caught)w.speed*=-.2;else w.speed=0;
  }
  w.lag+=(clamp(w.speed*.05,-.07,.07)-w.lag)*(1-Math.exp(-dt*7));
  pose(w);
  w.rest=hands||w.caught||Math.abs(w.speed)>.25?0:w.rest+dt;
  const still=Math.abs(w.speed)<.12,at=still&&w.limit-Math.abs(w.angle)<.03?Math.sign(w.angle):0;
  if(at&&at!==w.at&&(hands||w.caught)){
    s.emit('click',w.p,at>0?3:1);w.wave=0;for(const h of s.palms)if(h.held===w)h.buzz?.(.35,34);
  }
  w.at=at;
  if(at<0&&hands&&w.pause<=0&&riders.length<w.seats){
    const m=nextUp(s);
    if(m){
      const taken=riders.map(r=>r.seat);let i=0;while(taken.includes(i))i++;
      hopIn(s,m,i);w.pause=.4;riders.push(m);if(riders.length===w.seats)w.ring=.5;
    }
  }
  if(w.ring>0&&(w.ring-=dt)<=0){
    // All aboard. They look ahead and wave: let go!
    w.wave=0;s.emit('chime',w.p);for(const m of riders)m.wave=.6+.1*m.seat;
  }
  if(at>0&&w.pause<=0&&riders.length){
    const m=riders.sort((x,y)=>x.seat-y.seat)[0];
    if(hopOut(s,m,s.track.exit))w.pause=.34;
  }
  if(w.caught&&!s.folk.some(m=>m.mode==='ride')&&w.pause<-.35){w.caught=false;w.speed=-.2;s.emit('rustle',w.end)}
  // One cheer as they fly through the lowest point.
  if(!w.whee&&riders.some(m=>m.sat)&&old>.7&&Math.abs(w.angle)<.15){
    w.whee=true;const m=riders[0];s.emit('hello',m.p,m.type);for(const r of riders)r.wave=.7;
  }
  if(!riders.length)w.whee=false;
  for(const m of riders)if(m.mode==='ride'){
    if(ride(s,m,podPoint(w,0,.002,spot(w,m.seat),b),dt)&&!hands)w.speed+=.02;
    m.u=clamp((m.p.z-w.start.z)/(w.end.z-w.start.z),0,1);
    m.lean=clamp(w.speed*.16,-.28,.28);
    m.balance+=(Math.sin(s.clock*5+m.seat)*Math.min(.5,Math.abs(w.speed)*.35)-m.balance)*Math.min(1,dt*7);
  }
}
// Where a tug would help: -1 back to the queue, 1 onwards, 0 nothing.
export function vineHint(s){
  const w=s.track.vine,riders=s.folk.some(m=>m.mode==='ride');
  if(w.rest<1)return 0;
  return riders?1:s.folk.some(m=>m.mode==='walk'&&m.edge===s.track.entry)?-1:0;
}
