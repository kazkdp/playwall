import { V,clamp } from './layout.js';
import { compatible,connect,disconnect,sample } from './track.js';

const scratch=V(),delta=V(),up=V(0,1,0);
export function palms(){
  return ['left','right'].map((id,i)=>({id,bit:1<<i,p:V(),prev:V(),n:V(0,1,0),prevN:V(0,1,0),
    tip:V(),forward:V(),side:V(),velocity:V(),acc:V(),offset:V(),origin:V(),target:V(),
    lost:1,open:false,grip:false,press:false,held:null,seen:false,locked:false,travel:0}));
}

// PlaySystem already measures grip, primary select and hand joints in the
// stage frame. The palm frame has its long axis from wrist to fingertips.
export function read(h,hands,touches,z,dt){
  let input,tip;
  for(const v of hands) if(v.id===h.id) input=v;
  for(const v of touches) if(v.id===h.id) tip=v;
  h.prev.copy(h.p);h.prevN.copy(h.n);
  h.seen=!!input;
  if(!input){
    h.press=false;h.lost+=dt;
    h.velocity.setScalar(0);h.acc.setScalar(0);
    if(h.lost>.14) h.grip=h.open=false;
    return;
  }
  const s=input.shape,p=s?.palm??input;
  h.p.set(p.x,p.y,p.z-z);
  h.jumped=h.lost<=.14 && h.p.distanceTo(h.prev)>.32;
  const reset=h.lost>.14||h.jumped;
  // Rebase a discontinuous grip instead of launching the timber.
  if(h.jumped && h.held){h.offset.subVectors(h.held.pos,h.p);h.origin.copy(h.p)}
  if(reset){h.prev.copy(h.p);h.velocity.setScalar(0);h.acc.setScalar(0)}
  const v=delta.subVectors(h.p,h.prev).multiplyScalar(1/Math.max(dt,.005)).clampLength(0,2);
  h.acc.subVectors(v,h.velocity).multiplyScalar(1/Math.max(dt,.005)).clampLength(0,6);
  h.velocity.lerp(v,.55);
  h.lost=0;
  h.n.copy(s?.normal??up).normalize();
  if(reset) h.prevN.copy(h.n);
  if(tip) h.tip.set(tip.x,tip.y,tip.d-z);
  else h.tip.copy(h.p).addScaledVector(h.n,.035);
  if(s?.wrist) h.forward.set(p.x-s.wrist.x,p.y-s.wrist.y,p.z-s.wrist.z);
  else h.forward.subVectors(h.tip,h.p);
  h.forward.addScaledVector(h.n,-h.forward.dot(h.n));
  if(h.forward.lengthSq()<.0001) h.forward.set(0,0,1);
  h.side.crossVectors(h.n,h.forward).normalize();
  h.forward.crossVectors(h.side,h.n).normalize();
  const grip=input.active||input.start||(s?.pinch??0)>(h.grip?.46:.78)||(s?.curl??0)>(h.grip?.54:.79);
  h.press=!!grip&&(!h.grip||h.press);
  h.grip=!!grip;
  h.open=!h.grip && h.n.y>.32 && (s?.curl??0)<.5 && !h.locked;
  if(!grip){h.locked=false;h.press=false}
  h.buzz=input.buzz;
}

export function palmPoint(h,x,z,out){
  return out.copy(h.p).addScaledVector(h.side,x).addScaledVector(h.forward,z).addScaledVector(h.n,.017);
}

export function catches(h,from,to){
  if(!h.open||!h.seen) return false;
  const a=delta.subVectors(from,h.prev).dot(h.prevN)-.017;
  const b=delta.subVectors(to,h.p).dot(h.n)-.017;
  if(a<-.037 || b>.036 || b>a+.012) return false;
  const f=a>b?clamp(a/(a-b),0,1):1;
  delta.lerpVectors(from,to,f).sub(scratch.lerpVectors(h.prev,h.p,f));
  return Math.abs(delta.dot(h.side))<.076 && Math.abs(delta.dot(h.forward))<.102;
}

function gripDistance(p,h){
  const e=p.design;
  let d=Infinity;
  const c=Math.cos(p.rotation),s=Math.sin(p.rotation);
  for(let k=0;k<=12;k++){
    const pt=sample(e,k/12,scratch,false).sub(e.center);
    const x=pt.x*c+pt.z*s,z=pt.z*c-pt.x*s;
    pt.set(x,pt.y,z).add(p.pos);
    d=Math.min(d,pt.distanceTo(h.p),pt.distanceTo(h.tip));
  }
  return d;
}
function release(h){
  if(h.held) h.held.held&=~h.bit;
  h.held=null;
}
function grab(sim,h){
  let picked,best=Infinity;
  for(const p of sim.track.pieces){
    if(p.cool>0) continue;
    let d=gripDistance(p,h);
    // Lift the floor log from above. In tight spaces allow a reach towards
    // the rack as well. A direct grip always wins over the assisted lift.
    if((p.home || p.held && sim.level===0) && h.p.y>p.pos.y && Math.abs(h.p.x-p.pos.x)<.47 &&
      (sim.level===0||Math.abs(h.p.z-p.pos.z)<.21)) d=Math.min(d,.18+Math.abs(h.p.z-p.pos.z)*.03);
    if(d<best && d<.23){best=d;picked=p}
  }
  if(!picked) return;
  const p=picked;
  if(p.slot) disconnect(p);
  h.held=p;p.held|=h.bit;
  h.offset.subVectors(p.pos,h.p);
  h.assisted=h.offset.y<-.26;
  h.origin.copy(h.p);h.travel=0;
  p.returning=p.home=false;
  sim.emit('rustle',p.pos);
}

export function construct(sim,dt){
  const {track,layout,palms}=sim;
  for(const e of track.edges) e.temporary=null;
  for(const h of palms){
    if(h.press && !h.held && !h.locked) grab(sim,h);
    if(h.held && !h.grip){
      const p=h.held; release(h);
      const other=palms[h.bit===1?1:0];
      if(other.held===p){other.offset.subVectors(p.pos,other.p);other.assisted=false}
    }
  }
  for(const p of track.pieces){
    p.settle=Math.max(0,p.settle-dt);p.cool=Math.max(0,p.cool-dt);
    if(p.slot || p.home) continue;
    let first,second;
    for(const h of palms) if(h.held===p) {if(first) second=h;else first=h}
    if(first){
      const h=first;
      h.travel=Math.max(h.travel,h.p.distanceTo(h.origin));
      if(h.assisted) h.offset.lerp(scratch.set(0,.018,0),1-Math.exp(-dt*5));
      const target=h.target.copy(h.p).add(h.offset);
      let yaw=0,pitch=0;
      if(second){
        if(second.assisted) second.offset.lerp(scratch.set(0,.018,0),1-Math.exp(-dt*5));
        target.lerp(second.target.copy(second.p).add(second.offset),.5);
        const d=delta.subVectors(second.p,h.p);
        if(d.z<0) d.negate();
        yaw=Math.atan2(d.x,d.z);
        pitch=-Math.atan2(d.y,Math.hypot(d.x,d.z));
      }
      let near=null,distance=Infinity;
      for(const e of track.edges) if(compatible(p,e)){
        const d=target.distanceTo(e.center)-(e===p.near?.095:0);
        if(d<distance){near=e;distance=d}
      }
      const tolerance=sim.level===0?.48:layout.assist?.35:.26;
      if(distance>tolerance+.1 || (h.travel<.045 && !h.assisted)) near=null;
      if(near){
        if(p.near!==near) sim.emit('chime',near.center);
        const k=clamp(1-distance/(tolerance+.1),0,1);
        target.lerp(near.center,.42+.58*k);yaw*=1-k;pitch*=1-k;
      }
      p.near=near;
      const blend=1-Math.exp(-dt*15);
      p.pos.lerp(target,blend);p.pos.y=Math.max(layout.floor+.106,p.pos.y);
      p.rotation+=(yaw-p.rotation)*blend;p.tilt+=(pitch-p.tilt)*blend;
      if(near && p.pos.distanceTo(near.center)<.072 && Math.abs(p.rotation)<.17 && Math.abs(p.tilt)<.15){
        near.temporary=p;
        if(p.pos.distanceTo(near.center)<.037 && h.travel>.085 && !second){
          h.locked=true;h.buzz?.(.22,42);release(h);
        }
      }
    }
    if(!p.held){
      if(p.near && p.pos.distanceTo(p.near.center)<.3 && connect(p,p.near)){
        p.cool=.36;sim.emit('snap',p.pos);
      } else {
        p.near=null;p.returning=true;
        const k=1-Math.exp(-dt*5);
        p.pos.lerp(p.base,k);p.rotation+=(p.rest-p.rotation)*k;p.tilt*=1-k;
        if(p.pos.distanceTo(p.base)<.002){p.home=true;p.returning=false;p.pos.copy(p.base);p.rotation=p.rest;p.tilt=0}
      }
    }
  }
}
