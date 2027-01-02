import { V,clamp } from './layout.js';
import { supported } from './track.js';
import { place } from './landing.js';

// Something goes wrong on the way over (Kas, 2027-01-01). Only on crossings
// the party walks by itself, once per crossing, always in the room between
// the two worlds. Whoever gets into trouble waits for a hand, and after a
// while finds the way back alone: nobody is ever lost.
// This file holds what every kind shares, incidents.js the list of them.
const spot=V(),to=V();

export function turnTo(t,mode){t.mode=mode;t.time=0}
// Everybody on the bridge itself, away from both banks.
export function onBridge(s,rim=.1){
  const l=s.layout;
  return s.folk.filter(a=>a.mode==='walk'&&a.edge.a>=0&&a.edge!==s.track.exit&&!a.inset&&
    a.p.z>l.sill+rim&&a.p.z<l.depth-l.sill-rim);
}
// The first moment the bridge is well filled.
export function busy(s,count=3){
  const on=onBridge(s,0),most=Math.min(count,Math.ceil(s.folk.length/2));
  return on.length>=most&&on.some(a=>a.p.z>s.layout.sill+s.layout.span*.42);
}
export function leave(s,a,name){
  a.hand=a.push=a.destination=a.gag=a.focus=a.drop=a.spot=null;a.jam=a.hold=false;
  a.inset=a.lean=a.slope=a.speed=a.wait=0;a.roll=a.stream=a.alone=0;a.lock=.1;
  a.mode=name;a.age=0;a.from.copy(a.p);a.saved=a.helped=false;
  if(!s.trouble.lost.includes(a))s.trouble.lost.push(a);
  s.emit('surprise',a.p,a.type);
}
// Over the edge, but both hands still have hold of it. `side` is the way off.
export function hang(s,a,side){leave(s,a,'hang');a.side=side;a.grip=V()}
// Off the bridge and away on the air.
export function float(s,a,x,y,z){leave(s,a,'float');a.vel=V(x,y,z)}

// Use the space below the head, not the opposite side of the bridge.
// The nearest shoulder is beside the midpoint. Bias the flight forward
// where there is more space for an outstretched hand.
export function reachable(s,p,r=.565,min=.105,drifting=false){
  const l=s.layout,mid=l.depth/2,dir=s.trouble.dir;
  const reach=Math.min(.37,mid-.075);
  p.x=clamp(l.x+dir*clamp(dir*(p.x-l.x),min,.33),l.bounds.left+.065,l.bounds.right-.065);
  p.z=clamp(p.z,mid-reach,mid+reach);
  const eye=s.eye;
  // Slide around the front of the bubble before having to sink below the waist.
  const front=r*r-(p.x-eye.x)**2-(eye.y-l.y+.09)**2;
  if(front>0&&Math.abs(p.z-eye.z)<Math.sqrt(front)){
    const offset=Math.sqrt(front);
    // A loose seed can drift back when the forward arc runs out of room.
    p.z=drifting&&eye.z+offset>mid+reach?Math.max(mid-reach,eye.z-offset):Math.min(mid+reach,eye.z+offset);
  }
  const dy=r*r-(p.x-eye.x)**2-(p.z-eye.z)**2;
  if(dy>0)p.y=Math.min(p.y,eye.y-Math.sqrt(dy));
  p.y=clamp(p.y,l.floor+.07,l.y+.21);
}

// How far below its hands somebody hangs, and the face above the rim.
const CHIN=.031;
export function adrift(s,a,dt){
  const t=s.trouble,l=s.layout,e=a.edge,calm=t.force<.2;
  if(calm&&a.age>2.2&&Math.floor(a.age/3.1)!==Math.floor((a.age-dt)/3.1)){a.wave=.9;s.emit('hello',a.p,a.type)}
  a.alone=calm?a.alone+dt:0;
  if(a.mode==='hang'){
    if(!supported(e)){float(s,a,.2*a.side,.2,0);return}
    place(e,a.u,a.grip);a.grip.x+=a.side*(e.kind==='rope'?.012:e.width*.5+.002);
    // Streaming out like a flag in the gust, kicking in the quiet.
    const out=.16+1.15*t.force+.1*Math.sin(s.clock*(9+6*t.force)+a.seed);
    a.stream=a.stream+(out-a.stream)*Math.min(1,dt*9);
    a.yaw=Math.atan2(a.side,0);a.focus=s.eye;
    // Turn outwards and reach back to the rim. Keep the cap pinch
    // and the drawn body on the same pivot as the gust changes.
    a.p.set(a.grip.x+a.side*(.044+.013*Math.sin(a.stream)),a.grip.y-CHIN*Math.cos(a.stream),a.grip.z);
    if(e.kind==='rope'||Math.abs(a.p.z-l.depth/2)>.39||a.p.distanceToSquared(s.eye)<.46**2){
      float(s,a,.18*a.side,0,0);reachable(s,a.p,.565,.105,true);return;
    }
    if(a.alone>13+a.id%3&&!s.folk.some(b=>b!==a&&b.mode==='walk'&&b.p.distanceToSquared(a.grip)<.011)){
      // Up again by themselves.
      a.from.copy(a.p);a.mark.copy(a.p);a.duration=.7;a.released=true;a.hover=false;a.alone=0;
      a.mode='transfer';a.age=0;
    }
    return;
  }
  spot.set(l.x+t.dir*.195+.07*Math.sin(s.clock*.5+a.seed),
    l.y+.10+.035*Math.sin(s.clock*1.1+a.seed*2),
    l.depth/2+.29+.08*Math.sin(s.clock*.37+a.seed));
  to.subVectors(spot,a.p).multiplyScalar(calm?1.9:1.1).addScaledVector(a.vel,-1.7);
  to.x+=t.dir*t.force*.55;to.y+=t.force*.2*Math.sin(s.clock*5+a.seed);
  // Leave enough space to pinch each cap separately.
  for(const b of s.folk){
    if(b===a||b.mode!=='float')continue;
    const p=b.p,r=.13,d=a.p.distanceTo(p);
    if(d<r&&d>1e-4)to.addScaledVector(spot.subVectors(a.p,p),(r-d)*18/d);
  }
  a.vel.addScaledVector(to,dt).clampLength(0,.75);
  a.p.addScaledVector(a.vel,dt);
  // Keep downdrafts and neighbouring seeds from pushing a rescue below the waist.
  a.p.y=Math.max(a.p.y,l.y-.09);
  reachable(s,a.p,.565,Math.min(.105,a.age*.32),true);
  a.yaw+=dt*(.6+2.5*t.force)*(a.id%2?1:-1);
  if(a.alone>15+a.id%4){
    if(!supported(e)){a.edge=s.track.entry;a.u=.04}
    a.from.copy(a.p);a.mode='return';a.age=0;a.alone=0;
  }
}
// A flat hand on the near side catches them before they leave the path.
export function sheltered(s,p,dir){
  for(const h of s.palms){
    if(!h.seen||h.grip)continue;
    const off=(h.p.x-p.x)*dir;
    if(off>.02&&off<.36&&Math.abs(h.p.z-p.z)<.125&&Math.abs(h.p.y-p.y-.03)<.15&&Math.abs(h.n.x)>.42)return h;
  }
  return null;
}
// The path under a place on the crossing, and which way it slopes.
export function ground(s,z,out){
  const e=s.track.edges.find(e=>supported(e)&&z>=e.start.z-.001&&z<=e.end.z+.001);
  if(!e)return null;
  let a=0,b=1;
  for(let i=0;i<9;i++){const m=(a+b)/2;if(place(e,m,out).z<z)a=m;else b=m}
  return e;
}
// A hand on something loose.
export function beside(h,p,r){return h.seen&&!h.locked&&h.contact&&h.contact.distanceTo(p)<r}
