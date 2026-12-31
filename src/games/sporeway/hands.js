import { V,clamp } from './layout.js';
import { compatible,connect,disconnect,sample } from './track.js';

const scratch=V(),delta=V(),up=V(0,1,0);
export function palms(){
  return ['left','right'].map((id,i)=>({id,bit:1<<i,p:V(),prev:V(),n:V(0,1,0),prevN:V(0,1,0),
    tip:V(),pinch:V(),passenger:null,forward:V(),side:V(),velocity:V(),acc:V(),offset:V(),origin:V(),target:V(),
    lost:1,open:false,grip:false,press:false,held:null,seen:false,locked:false,travel:0}));
}

// PlaySystem already measures grip, primary select and hand joints in the
// stage frame. The palm frame has its long axis from wrist to fingertips.
export function read(h,hands,touches,z,dt){
  let input,tip;
  for(const v of hands) if(v.id===h.id && (!v.hand || v.shape)) input=v;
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
  const resumed=h.lost>0 && h.lost<=.14;
  const reset=h.lost>0||h.jumped;
  // Rebase a discontinuous grip instead of launching the timber.
  if((h.jumped||resumed) && h.held){
    h.held.recover=true;
  }
  if(reset){h.prev.copy(h.p);h.velocity.setScalar(0);h.acc.setScalar(0)}
  const v=delta.subVectors(h.p,h.prev).multiplyScalar(1/Math.max(dt,.005)).clampLength(0,2);
  h.acc.subVectors(v,h.velocity).multiplyScalar(1/Math.max(dt,.005)).clampLength(0,6);
  h.velocity.lerp(v,.55);
  h.lost=0;
  h.n.copy(s?.normal??up).normalize();
  if(reset) h.prevN.copy(h.n);
  if(tip) h.tip.set(tip.x,tip.y,tip.d-z);
  else h.tip.copy(h.p).addScaledVector(h.n,.035);
  // PlaySystem supplies the midpoint of the thumb and index joints.
  // The controller fallback uses its grip centre rather than the far ray.
  if(s?.tip) h.pinch.set(s.tip.x,s.tip.y,s.tip.z-z);
  else h.pinch.copy(tip?h.tip:h.p);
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
    pt.set(x,pt.y,z).multiplyScalar(p.scale).add(p.pos);
    d=Math.min(d,pt.distanceTo(h.p),pt.distanceTo(h.tip));
  }
  return d;
}
function release(h){
  if(h.held) h.held.held&=~h.bit;
  h.held=null;
}
function reach(sim,p,h){
  const d=gripDistance(p,h);
  if(d<.12)return d;
  const l=sim.layout;
  if(p.home || p.held && sim.level===0){
    const dx=Math.abs(h.p.x-p.pos.x),dz=Math.abs(h.p.z-p.pos.z);
    if(h.p.y>p.pos.y && dx<(l.assist?.56:.41) && dz<(sim.level===0?l.depth*.52:.155))
      return .13+dx*.07+dz*.045;
  }
  return d;
}
// Preserve the unconstrained target through grip changes. Feeding the
// attracted position back into the grip would apply the magnet twice.
function rebase(h,p){
  h.offset.subVectors(p.aim,h.p);
  h.origin.copy(h.p);h.travel=h.lift=0;
}
function grab(sim,h){
  let picked,best=.208;
  for(const p of sim.track.pieces){
    if(p.cool>0) continue;
    const d=reach(sim,p,h);
    if(d<best){best=d;picked=p}
  }
  if(!picked) return;
  const p=picked;
  if(p.slot) disconnect(p);
  h.held=p;p.held|=h.bit;
  if(p.held===h.bit){
    p.aim.copy(p.pos);p.intended=p.paired=p.recover=false;
    p.yaw=p.rotation;p.pitch=p.tilt;
  }
  rebase(h,p);
  h.assisted=p.home && best>=.12 || p.held!==h.bit && h.offset.y<-.24;
  h.buzz?.(.08,18);
  p.returning=p.home=false;
  sim.emit('rustle',p.pos);
}

function follow(h,p,dt){
  const rise=h.p.y-h.origin.y;
  h.travel=Math.max(h.travel,h.origin.distanceTo(h.p));
  h.lift=Math.max(h.lift,rise);
  if(h.assisted){
    // A pinch is a hold. Only upward movement recruits the assisted lift.
    const k=clamp((h.lift-.018)/.058,0,1);
    h.offset.lerp(scratch.set(0,.012,0),1-Math.exp(-dt*9*k*k));
    if(h.lift>.045)p.intended=true;
  }else if(h.travel>.041)p.intended=true;
  return h.target.copy(h.p).add(h.offset);
}

export function construct(sim,dt){
  const {track,layout,palms}=sim;
  for(const e of track.edges) e.temporary=null;
  for(const h of palms){
    if(h.press && !h.held && !h.passenger && !h.locked) grab(sim,h);
    if(h.held && !h.grip){
      const p=h.held;
      // Loss is only a safe release when the wood already supports the route.
      if(!h.seen && p.held===h.bit && !p.support)p.near=null;
      release(h);
      const other=palms[h.bit===1?1:0];
      if(other.held===p){
        rebase(other,p);p.paired=false;
      }
    }
  }
  for(const p of track.pieces){
    p.settle=Math.max(0,p.settle-dt);p.cool=Math.max(0,p.cool-dt);
    let focus=p.held?1:0;
    if(p.home)for(const h of palms)if(h.seen&&!h.held&&!h.passenger)focus=Math.max(focus,clamp(1-reach(sim,p,h)*3.1,0,1));
    p.focus+=(focus-p.focus)*(1-Math.exp(-dt*8));
    if(p.slot || p.home) continue;
    let first,second;
    for(const h of palms) if(h.held===p) {if(first) second=h;else first=h}
    if(first){
      const h=first;
      // Hold the last pose through short losses, including temporary support.
      if(!h.seen || second && !second.seen){
        if(p.support)p.support.temporary=p;
        continue;
      }
      if(p.recover){
        rebase(h,p);
        if(second)rebase(second,p);
        p.paired=p.recover=false;
      }
      const target=follow(h,p,dt);
      if(second){
        target.lerp(follow(second,p,dt),.5);
        const d=delta.subVectors(second.p,h.p);
        const span=Math.hypot(d.x,d.z);
        const az=Math.atan2(d.x,d.z),el=-Math.atan2(d.y,span);
        // Steer by the change since joining, even across the atan2 seam.
        if(p.paired && span>.075){
          const turn=az-p.az;
          p.yaw=clamp(p.yaw+Math.atan2(Math.sin(turn),Math.cos(turn)),-Math.PI,Math.PI);
          p.pitch=clamp(p.pitch+el-p.el,-1.2,1.2);
        }
        p.az=az;p.el=el;p.paired=span>.075;
      }else if(p.rest && p.intended){
        p.yaw=0;p.pitch=0;
      }
      p.aim.copy(target);
      let yaw=p.yaw,pitch=p.pitch;
      let near=null,distance=Infinity;
      for(const e of track.edges) if(compatible(p,e)){
        const d=target.distanceTo(e.center)-(e===p.near?.095:0);
        if(d<distance){near=e;distance=d}
      }
      const tolerance=sim.level===0?.48:layout.assist?.35:.26;
      if(distance>tolerance+.1 || !p.intended) near=null;
      if(p.intended)p.scale+=(1-p.scale)*(1-Math.exp(-dt*12));
      if(near){
        if(p.near!==near){sim.emit('chime',near.center);h.buzz?.(.105,23)}
        const k=clamp(1-distance/(tolerance+.1),0,1);
        target.lerp(near.center,layout.unsafe?.93:.42+.58*k);yaw*=1-k;pitch*=1-k;
      }
      p.near=near;p.support=null;
      const blend=1-Math.exp(-dt*15);
      p.pos.lerp(target,blend);p.pos.y=Math.max(layout.floor+.106,p.pos.y);
      p.rotation+=(yaw-p.rotation)*blend;p.tilt+=(pitch-p.tilt)*blend;
      // The long log can be centred while either end is still off the sill.
      const seated=p.kind==='log'? .009 : .072;
      const angle=p.kind==='log'? .012 : .15;
      if(near && p.scale>.98 && p.pos.distanceTo(near.center)<seated && Math.abs(p.rotation)<angle && Math.abs(p.tilt)<angle){
        near.temporary=p;p.support=near;
      }
      if(near && !second && h.travel>.085 && p.scale>.98 && p.pos.distanceTo(near.center)<.037 &&
          Math.abs(p.rotation)<.17 && Math.abs(p.tilt)<.15){
        h.locked=true;h.buzz?.(.22,42);release(h);
      }
    }
    if(!p.held){
      p.support=null;
      if(p.intended && p.near && p.pos.distanceTo(p.near.center)<.19 && Math.abs(p.rotation)<.45 && Math.abs(p.tilt)<.4 && connect(p,p.near)){
        p.cool=.36;sim.emit('snap',p.pos);
      } else {
        p.near=null;p.returning=true;
        const k=1-Math.exp(-dt*5);
        p.scale+=(p.restScale-p.scale)*k;p.pos.lerp(p.base,k);p.rotation+=(p.rest-p.rotation)*k;p.tilt*=1-k;
        if(p.pos.distanceTo(p.base)<.002){p.home=true;p.scale=p.restScale;p.returning=false;p.pos.copy(p.base);p.rotation=p.rest;p.tilt=0}
      }
    }
  }
}

// Align local +Y with the surface before turning about that normal.
// Both the instanced soles and their contact patch use this same frame.
export function orientFeet(object,a,yaw){
  const h=a?.hand??a?.push;
  if(h){
    object.quaternion.setFromUnitVectors(up,h.n);
    object.rotateY(yaw);
  }else object.rotation.set(-Math.asin(a?.slope||0),yaw,0,'YXZ');
}
