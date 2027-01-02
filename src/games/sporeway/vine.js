import { V,clamp } from './layout.js';
import { NODES } from './links.js';
import { nextUp,hopIn,hopOut,ride } from './boat.js';

// A little boat on a long rope. Two hooks on either bank take hold of the
// rings at its ends. Bring it in and three climb aboard, then a push or a tug
// slips the hooks and it swings across to the other pair. Once empty it comes
// back for the next three by itself. With two swings there is a ledge between.
export const KNOT=.21;
// The rings, from the middle of the boat: sideways, up, and past its end.
export const RING=V(.046,.031,.016);
const pitch=.079,last=NODES-1,GRAVITY=5,a=V(),b=V();
function swingOver(layout,{edge,start,end},i){
  const span=end.z-start.z,half=Math.min(.135,span*.29),reach=span/2-half-.012;
  const seats=Math.max(1,Math.min(3,Math.floor((half*2-.03)/pitch)));
  const high=clamp(reach*1.45,.35,.98),length=Math.hypot(reach,high);
  const w={i,edge,start,end,half,reach,seats,inward:-layout.sign,length,limit:Math.atan2(reach,high),
    pivot:V(start.x,start.y+high,(start.z+end.z)/2),
    angle:.05,speed:0,lag:0,held:0,recover:false,focus:0,wave:9,pause:0,ring:0,moored:0,cool:0,rest:0,whee:false,
    grip:[0,0],p:V(),knob:V(),knot:V(),rope:Array.from({length:NODES},()=>V()),moorings:[]};
  // Where the rings come to rest at either bank. The hooks are built there.
  for(const bank of [-1,1]){
    w.angle=bank*w.limit;pose(w);
    w.moorings.push([-1,1].map(x=>podPoint(w,x*RING.x,RING.y,bank*(half+RING.z),V())));
  }
  // The second swing of a pair waits at the ledge, ready for passengers.
  w.angle=i?-w.limit:.05;w.moored=i?-1:0;pose(w);
  return w;
}
export const vines=(layout,parts,{look})=>({look,list:parts.map((part,i)=>swingOver(layout,part,i))});
export const lean=w=>w.angle*.3;
function podPoint(w,x,y,z,out){
  const t=lean(w),c=Math.cos(t),n=Math.sin(t);
  return out.set(w.p.x+x,w.p.y+y*c+z*n,w.p.z-y*n+z*c);
}
function pose(w){
  // The floor of the boat is level with both banks at the ends of the swing.
  w.p.set(w.pivot.x,w.pivot.y-w.length*Math.cos(w.angle),w.pivot.z+w.length*Math.sin(w.angle));
  podPoint(w,0,KNOT,0,w.knot);podPoint(w,w.inward*.088,-.03,0,w.knob);
  for(let i=0;i<=last;i++){
    const t=i/last;
    w.rope[i].lerpVectors(w.pivot,w.knot,t);
    // The middle of the rope trails behind.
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
function castOff(s,w){
  w.cool=.6;s.emit('pop',w.p);w.moored=0;
}
function moor(s,w,side){
  w.moored=side;w.wave=0;s.emit('click',w.p,side>0?3:1);
  for(const h of s.palms)if(h.held===w)h.buzz?.(.5,40);
}
const from=(s,w)=>w.i?s.track.edges[w.edge.id-1]:s.track.entry;
const onto=(s,w)=>s.track.edges[s.track.edges.indexOf(w.edge)+1]??s.track.exit;
const aboard=(s,w)=>s.folk.filter(m=>m.mode==='ride'&&m.edge===w.edge);
export function swing(s,dt){for(const w of s.track.vine.list)sway(s,w,dt)}
function sway(s,w,dt){
  const riders=aboard(s,w);
  w.wave+=dt;w.pause-=dt;w.cool-=dt;
  let want=0,hands=0;
  for(const h of s.palms){
    if(h.held===w&&(!h.grip||h.lost>.14)){w.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked)continue;
    // It is moving, so the catch is generous.
    if(h.press&&!h.held&&!h.passenger&&near(w,h)<.05+.03*Math.min(1,Math.abs(w.speed))){
      h.held=w;w.held|=h.bit;h.twist=w.angle-bearing(w,h);h.buzz?.(.12,22);s.emit('rustle',w.knob);
    }
    if(h.held===w){
      if(w.recover){w.recover=false;h.twist=w.angle-bearing(w,h)}
      want+=bearing(w,h)+h.twist;hands++;
    }else if(riders.length&&!h.grip&&Math.abs(h.velocity.z)>.15&&near(w,h)<.03){
      const v=clamp(h.velocity.z/w.length,-1.2,1.2);
      // A push away from the bank slips the hooks.
      if(w.moored&&v*w.moored<-.22)castOff(s,w);
      if(!w.moored&&(v*w.speed<=0||Math.abs(v)>Math.abs(w.speed)))w.speed+=(v-w.speed)*(1-Math.exp(-dt*14));
    }
  }
  w.focus+=((hands?1:0)-w.focus)*(1-Math.exp(-dt*8));
  const old=w.speed;
  if(hands){
    want/=hands;
    // So does a tug: a hand's width, or less on a short rope.
    if(w.moored&&w.limit-want*w.moored>Math.min(.065/w.length,w.limit*.32))castOff(s,w);
  }
  if(w.moored)w.speed+=((w.moored*w.limit-w.angle)*90-w.speed*15)*dt;
  else if(hands){
    let goal=clamp(want,-w.limit,w.limit);
    if(w.cool<=0&&w.limit-Math.abs(goal)<.07)goal=Math.sign(goal)*w.limit;
    w.speed+=(clamp((goal-w.angle)*17,-2.4,2.4)-w.speed)*(1-Math.exp(-dt*22));
  }else{
    const pull=GRAVITY/w.length;
    w.speed+=(-pull*Math.sin(w.angle)-w.speed*(riders.length?.05:.1))*dt;
    // Passengers lean into it, so even a gentle push gets them over.
    if(riders.length&&w.speed*w.speed/2+pull*(1-Math.cos(w.angle))<pull*(1-Math.cos(w.limit)))w.speed+=(w.speed<0?-.5:.5)*dt;
  }
  w.angle+=w.speed*dt;
  if(Math.abs(w.angle)>w.limit){
    w.angle=clamp(w.angle,-w.limit,w.limit);
    if(!hands&&!w.moored)w.speed*=-.2;else w.speed=0;
  }
  // The hooks reach out as it slows down beside them.
  const side=Math.sign(w.angle),gap=w.limit-Math.abs(w.angle);
  if((!hands||w.limit-want*side<Math.min(.065/w.length,w.limit*.32))&&(side>0||!s.track.vine.arm||s.track.vine.arm.pinned)&&!w.moored&&w.cool<=0&&gap<(hands?.05:Math.min(.16,w.limit*.35))&&Math.abs(w.speed)<.9&&w.speed*side>=-.05)moor(s,w,side);
  for(const k of [0,1])w.grip[k]+=((w.moored===(k?1:-1)?1:0)-w.grip[k])*(1-Math.exp(-dt*13));
  w.lag+=(clamp(w.speed*.05,-.07,.07)-w.lag)*(1-Math.exp(-dt*7));
  pose(w);
  w.rest=hands||Math.abs(w.speed)>.25?0:w.rest+dt;
  const at=w.moored&&gap<.03&&Math.abs(w.speed)<.12?w.moored:0;
  const boarding=at<0&&w.pause<=0&&riders.length<w.seats;
  if(!w.i)s.track.vine.boarding=boarding;
  if(boarding){
    const m=nextUp(s,from(s,w));
    if(m){
      const taken=riders.map(r=>r.seat);let i=0;while(taken.includes(i))i++;
      hopIn(s,m,i,w.edge);w.pause=.4;w.rest=0;riders.push(m);if(riders.length===w.seats)w.ring=.5;
    }
  }
  if(w.ring>0&&(w.ring-=dt)<=0){
    // All aboard. They look ahead and wave: push!
    w.wave=0;s.emit('chime',w.p);for(const m of riders)m.wave=.6+.1*m.seat;
  }
  if(at>0&&w.pause<=0&&riders.length){
    const m=riders.sort((x,y)=>x.seat-y.seat)[0];
    if(hopOut(s,m,onto(s,w)))w.pause=.34;
  }
  // Empty, it lets go and swings back for the others.
  if(at>0&&!hands&&!aboard(s,w).length&&w.pause<-.35){castOff(s,w);w.speed=-.2}
  // One cheer as they fly through the lowest point.
  if(!w.whee&&riders.some(m=>m.sat)&&old>.7&&Math.abs(w.angle)<.15){
    w.whee=true;const m=riders[0];s.emit('hello',m.p,m.type);for(const r of riders)r.wave=.7;
  }
  if(!riders.length)w.whee=false;
  for(const m of riders)if(m.mode==='ride'){
    if(ride(s,m,podPoint(w,0,.002,spot(w,m.seat),b),dt)&&!hands&&!w.moored)w.speed+=.02;
    m.u=clamp((m.p.z-w.start.z)/(w.end.z-w.start.z),0,1);
    m.lean=clamp(w.speed*.16,-.28,.28);
    m.balance+=(Math.sin(s.clock*5+m.seat)*Math.min(.5,Math.abs(w.speed)*.35)-m.balance)*Math.min(1,dt*7);
  }
}
// Where a push would help: -1 back to the queue, 1 onwards, 0 nothing.
export function vineHint(s,w){
  if(w.rest<1)return 0;
  const waiting=nextUp(s,from(s,w)),riders=aboard(s,w).length;
  if(w.moored<0)return riders&&(riders===w.seats||!waiting)?1:0;
  return riders?1:waiting&&!w.moored?-1:0;
}
