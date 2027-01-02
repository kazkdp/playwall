import { V,clamp } from './layout.js';
import { compatible,connect,disconnect } from './track.js';

const scratch=V(),delta=V(),up=V(0,1,0),across=V(1,0,0),local=V();
export function palms(){
  return ['left','right'].map((id,i)=>({id,bit:1<<i,p:V(),prev:V(),n:V(0,1,0),prevN:V(0,1,0),
    tip:V(),wrist:V(),pinch:V(),passenger:null,forward:V(),side:V(),velocity:V(),acc:V(),offset:V(),origin:V(),target:V(),
    lost:1,open:false,grip:false,press:false,held:null,seen:false,locked:false,contact:null}));
}

// PlaySystem already measures grip, primary select and hand joints in the
// stage frame. The palm frame has its long axis from wrist to fingertips.
export function read(h,hands,touches,z,dt,depth=0){
  const sign=depth?-1:1;
  const point=(out,p)=>out.set(sign*p.x,p.y,depth+sign*((p.z??p.d)-z));
  let input,tip;
  for(const v of hands) if(v.id===h.id && (!v.hand || v.shape)) input=v;
  for(const v of touches) if(v.id===h.id) tip=v;
  h.prev.copy(h.p);h.prevN.copy(h.n);
  h.hasTip=!!tip;
  if(tip)point(h.tip,tip);
  h.seen=!!input;
  if(!input){
    h.press=false;h.lost+=dt;
    h.velocity.setScalar(0);h.acc.setScalar(0);
    if(h.lost>.14) h.grip=h.open=false;
    return;
  }
  h.controller=!input.hand;
  const s=input.shape,p=s?.palm??input;
  point(h.p,p);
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
  h.n.copy(s?.normal??up).normalize();h.n.x*=sign;h.n.z*=sign;
  if(reset) h.prevN.copy(h.n);
  if(!tip) h.tip.copy(h.p).addScaledVector(h.n,.035);
  // PlaySystem supplies the midpoint of the thumb and index joints.
  // The controller fallback uses its grip centre rather than the far ray.
  if(s?.tip) point(h.pinch,s.tip);
  else h.pinch.copy(h.p);
  point(h.wrist,s?.wrist??p);
  if(s?.wrist) h.forward.subVectors(h.p,h.wrist);
  else h.forward.subVectors(h.tip,h.p);
  h.forward.addScaledVector(h.n,-h.forward.dot(h.n));
  if(h.forward.lengthSq()<.0001) h.forward.set(0,0,1);
  h.side.crossVectors(h.n,h.forward).normalize();
  h.forward.crossVectors(h.side,h.n).normalize();
  const grip=input.active||input.start||(s?.pinch??0)>(h.grip?.46:.78)||(s?.curl??0)>(h.grip?.54:.79);
  h.press=!!grip&&(!h.grip||h.press);
  // Lock the contact source for the entire grip. A curl uses the palm,
  // a pinch uses the two fingertips and controllers use the grip space.
  if(!h.grip)h.contact=s?.tip && (input.active||input.start||s.pinch>.46)?h.pinch:h.p;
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

// Measure contact in the rendered log's own frame. Its top is the centre
// line, with all the bark below it.
function contactDistance(p,h){
  const e=p.design;
  local.subVectors(h.contact,p.pos).applyAxisAngle(up,-p.rotation).applyAxisAngle(across,-p.tilt);
  return Math.hypot(Math.max(0,Math.abs(local.z)-e.length/2),Math.max(0,Math.abs(local.x)-e.width/2),
    Math.max(0,local.y,-.093-local.y))-(h.contact===h.pinch?.014:.022);
}
function release(h){
  if(h.held) h.held.held&=~h.bit;
  h.held=null;
}
// Preserve the unconstrained target through grip changes. Feeding the
// attracted position back into the grip would apply the magnet twice.
function rebase(h,p){
  h.offset.subVectors(p.aim,h.contact).applyAxisAngle(up,-p.yaw)
    .applyAxisAngle(across,-p.pitch).divideScalar(p.scale);
  h.origin.copy(h.contact);
}
function grab(sim,h){
  let picked,best=0;
  for(const p of sim.track.pieces){
    if(p.cool>0) continue;
    const d=contactDistance(p,h);
    if(d<best){best=d;picked=p}
  }
  if(!picked) return;
  const p=picked;
  if(!p.held)p.original=p.slot;
  if(p.slot)disconnect(p);
  h.held=p;p.held|=h.bit;
  if(p.held===h.bit){
    p.aim.copy(p.pos);p.intended=p.paired=p.recover=false;
    p.yaw=p.rotation;p.pitch=p.tilt;
  }
  rebase(h,p);
  h.buzz?.(.08,18);
  p.returning=p.home=false;
  sim.emit('rustle',p.pos);
}

function follow(h,p){
  return h.target.copy(h.offset).multiplyScalar(p.scale)
    .applyAxisAngle(across,p.pitch).applyAxisAngle(up,p.yaw).add(h.contact);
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
    const focus=p.held?1:0;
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
      if(h.contact.distanceTo(h.origin)>.028 || second && second.contact.distanceTo(second.origin)>.028)
        p.intended=true;
      if(second){
        const d=delta.subVectors(second.contact,h.contact);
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
        const align=Math.exp(-dt*14);
        p.yaw*=align;p.pitch*=align;
      }
      if(p.intended)p.scale+=(1-p.scale)*(1-Math.exp(-dt*12));
      const target=follow(h,p);
      if(second)target.lerp(follow(second,p),.5);
      p.aim.copy(target);
      let yaw=p.yaw,pitch=p.pitch;
      let near=null,distance=Infinity;
      for(const e of track.edges) if(compatible(p,e)){
        const d=target.distanceTo(e.center)-(e===p.near?.018:0);
        if(d<distance){near=e;distance=d}
      }
      const tolerance=layout.assist?.15:.115;
      if(!p.intended)near=p.original;
      else if(distance>tolerance)near=null;
      if(near){
        if(p.intended && p.near!==near){sim.emit('chime',near.center);h.buzz?.(.105,23)}
        const k=clamp(1-distance/tolerance,0,1);
        target.lerp(near.center,k);yaw*=1-k;pitch*=1-k;
      }
      p.near=near;p.support=null;
      const blend=1-Math.exp(-dt*32);
      p.pos.lerp(target,blend);p.pos.y=Math.max(layout.floor+.106,p.pos.y);
      p.rotation+=(yaw-p.rotation)*blend;p.tilt+=(pitch-p.tilt)*blend;
      // The long log can be centred while either end is still off the sill.
      const seated=.009;
      const angle=.012;
      if(near && p.scale>.98 && p.pos.distanceTo(near.center)<seated && Math.abs(p.rotation)<angle && Math.abs(p.tilt)<angle){
        near.temporary=p;p.support=near;
      }
    }
    if(!p.held){
      p.support=null;
      const seat=p.intended?p.near:p.original;
      if(seat && Math.abs(p.rotation)<.45 && Math.abs(p.tilt)<.4 && connect(p,seat)){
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
