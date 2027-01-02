import { V,ease,clamp } from './layout.js';
import { BOARD,passes,look,center,height,roomPoint } from './berths.js';
import { react } from './reactions.js';

const IN=7.85,OUT=3.45,point=V(),up=V(0,1,0),bow=V(0,0,1);
const {sin,cos,abs,min,max,PI}=Math;
// A continuous queue winds across the deck. Leave the forward end clear
// for the mast. The first feet are always opposite the hinge at z=-.09.
const seats=[
  [-1,0],[-1,1],[-1,2],[0,2],[1,2],[1,1],[0,1],[0,0],[1,0],
  [1,-1],[0,-1],[-1,-1]
];
// The two larger casts in older routes fill the outer seats as well.
const full=[
  [-1.5,0],[-1.5,1],[-1.5,2],[-1.5,3],[-.5,3],[-.5,2],[-.5,1],[-.5,0],
  [.5,0],[.5,1],[.5,2],[.5,3],[1.5,3],[1.5,2],[1.5,1],[1.5,0],
  [1.5,-1],[.5,-1],[-.5,-1],[-1.5,-1]
];

export function ship(s,rand){
  const l=s.layout,side=l.sign,b=l.bounds;
  const deck=s.folk.length>12?full:seats;
  const f=s.ship={p:V(),route:l.trip%5,time:0,hidden:0,yaw:0,bank:0,scale:0,leaving:0,plank:0,side,
    rail:deck.map(([x,z])=>V(side*x*.076,0,z*.076-.09)),
    outer:side>0?b.right:-b.left,back:l.turned?b.back:-2,front:l.turned?b.front:l.depth,
    offset:0,origin:s.eye.clone()};
  for(const a of s.folk){
    a.run=.59+.17*rand();a.ticket=a.berthOnShip=a.id;
    a.ready=0;a.errand=a.id===3?1:0;
  }
  sail(s,0);
}

function passenger(s,a,dt){
  const f=s.ship,l=s.layout,side=l.sign;
  if(f.time<IN){
    a.p.copy(f.rail[a.id]).applyAxisAngle(bow,f.bank).applyAxisAngle(up,f.yaw).add(f.p);
    const t=f.time,beat=sin(t*2+a.seed);
    a.brace=abs(f.bank)*10;
    a.pointing=a.id%4===0&&t>2.65&&t<5.6;
    a.wave=!a.pointing&&beat>.32&&a.brace<.7&&t<7?1:0;
    a.lean=.1*beat+.18*a.brace;
    const aim=a.pointing?s.track.entry.end:s.eye;
    const yaw=a.pointing||a.wave?Math.atan2(aim.x-a.p.x,aim.z-a.p.z):f.yaw-side*(.88+.28*beat);
    if(!dt)a.yaw=yaw;
    else look(a,yaw,dt);
    return;
  }
  a.wave=a.lean=a.brace=0;a.pointing=false;
  const prev=s.folk[a.id-1];
  if(a.berthOnShip>0){
    // Advance into an empty place only. At a corner the preceding
    // passenger must have cleared the bend before the next sets off.
    if(prev.mode!=='aboard'||prev.berthOnShip<a.berthOnShip-1){
      point.copy(f.rail[a.berthOnShip-1]).add(f.p);
      if(walkDeck(s,a,dt))a.berthOnShip--;
    }else a.speed=0;
    return;
  }
  if(!a.ready){
    if(prev?.mode==='aboard'||s.folk.some(b=>b.mode==='plank'&&(b.errand||side*(b.p.x-f.p.x)>-.14)))return;
    let walking=0,free=0;
    for(const b of s.folk)if(b.mode==='plank')walking++;
    for(const q of s.picnic)if(!q.guest)free++;
    if(walking>=2||walking>=free)return;
    a.ready=f.time+.035;
  }
  if(f.time>=a.ready)a.mode='plank';
}
function walkDeck(s,a,dt){
  const d=point.distanceTo(a.p);
  a.speed=0;
  if(d<.0001){a.p.copy(point);return true}
  point.lerp(a.p,Math.max(0,1-dt*a.run/d));
  if(!passes(s,a,point,dt,.071))return false;
  look(a,Math.atan2(point.x-a.p.x,point.z-a.p.z),dt);
  a.p.copy(point);a.speed=a.run;a.pace+=Math.min(d,dt*a.run)/a.spec.stride;
  return d<=dt*a.run;
}
function disembark(s,a,dt){
  const f=s.ship,l=s.layout,side=l.sign;
  const travel=side*(f.p.x-a.p.x);
  if(!a.paused&&travel>.173&&(a.id===1||a.id===2)){
    a.paused=true;a.pause=a.id===1?.28:.33;
    if(a.id===1)react(a,'trip',s.clock,.55);
    else a.wave=.55;
  }
  if(a.pause>0){
    a.pause-=dt;a.speed=0;
    if(a.id===2)look(a,Math.atan2(s.eye.x-a.p.x,s.eye.z-a.p.z),dt);
    return;
  }
  a.wave=0;
  if(a.errand===1&&travel>.22)a.errand=2;
  if(a.errand!==2&&side*(a.p.x-center(l,BOARD))<.246){
    if(s.folk.some(b=>b.id<a.id&&b.mode==='plank')){a.speed=0;return}
    for(const b of s.folk)if(b!==a&&b.mode==='walk'&&b.edge===s.track.entry&&
      (b.roam&&(!b.satDown||b.joining)||!b.roam&&l.sill-b.p.z>BOARD-.078)){a.speed=0;return}
  }
  roomPoint(l,BOARD,point);
  if(a.errand===2)point.x=f.p.x-side*.19;
  if(!walkDeck(s,a,dt))return;
  if(a.errand===2){a.errand=0;a.pause=.12;s.emit('rustle',a.p);return}
  a.mode='walk';a.roam=true;a.age=0;a.u=1-BOARD/l.roomLength;
  if(s.phase==='ship'){s.phase='crossing';s.elapsed=0}
  s.emit('land',a.p,a.type);
  if(a.rare)s.emit('visitor',a.p,a.rare);
}

// Ease the first and last fifth, with a steady cruise in between.
function cruise(t){
  t=clamp(t,0,1);
  if(t>.8)return 1-cruise(1-t);
  return t<.2?(t-.2/PI*sin(5*PI*t))/1.6:(t-.1)/.8;
}

const starts=[.46,2.68,1.57,1.9,1.04];
function course(s){
  const {layout:l,ship:f,eye}=s,side=l.sign;
  const x=side*center(l,BOARD),y=height(l,BOARD),z=l.sill-BOARD+.09;
  // Work outwards from the lane. Reserve the full turning circle,
  // including the tip of a 43 cm mast when the ship heels.
  const assisted=f.hidden>3;
  const outside=assisted?max(f.outer,side*eye.x+1.38,side*l.x+1.06):f.outer;
  const back=assisted?min(f.back,z-.43):f.back;
  const inner=max(side*l.x+.53,side*f.origin.x+.93);
  const far=min(f.outer-.42,inner+.86),front=f.front-.42;
  const near=max(back+.42,min(front-.16,f.origin.z-.17));
  const wide=far-inner>.24&&front-near>.26;
  const exit=f.leaving>0,docked=f.time>=IN&&!exit;
  const u=exit?ease((f.leaving-.4)/(OUT-.4)):1-ease((f.time-4.55)/2.9);
  const lap=cruise(f.time/5.15),start=starts[f.route],a=start+2*PI*lap;
  const turn=sin(PI*lap);
  let high=y+.19+.10*sin(a)+.08*turn;
  if(f.route===2)high+=.26*(1-lap);
  if(f.route===3)high-=.53*(1-lap);
  let X,Z;
  if(exit){
    X=min(outside-.39,x+f.offset+.66);
    Z=min(f.front-.4,z+1.52);
    high=y+.41;
    f.yaw=side*.64*sin(PI*u);
  }else if(wide){
    X=inner+(far-inner)*(.5+.5*cos(a));
    Z=front-min(.86,front-near)*(.5-.5*sin(a));
    f.yaw=-side*(2*PI*lap+start*u);
  }else{
    // Too narrow to turn round. Trace an S in depth and height instead.
    X=min(f.outer-.27,inner+.42)+.1*sin(a*2);
    Z=front-(front-near)*(.14+.74*lap);
    high+=.13*cos(a);
    f.yaw=side*.105*sin(a*2)*u;
  }
  f.bank=side*(exit?-.065*sin(PI*u):(wide?.09:.038)*turn*sin(a+.7));
  const c=cos(f.yaw),sn=abs(sin(f.yaw)),lean=abs(sin(f.bank));
  const beam=.21+.43*lean,rx=beam*abs(c)+.33*sn;
  const tail=(c<0?.33:.28)*abs(c)+beam*sn,nose=(c<0?.28:.33)*abs(c)+beam*sn;
  const lo=max(x+.36,side*l.x+.305,side*eye.x+.716);
  const offset=exit?f.offset:max(lo-x,docked?f.offset:0);
  const berth=x+offset;
  const limit=outside-rx;
  X=clamp(berth+(X-berth)*u,side*l.x+rx+.09,limit);
  const Y=clamp(y+(high-y)*u,l.floor+.08+.21*lean,l.bounds.ceiling-.43-.21*lean);
  Z=clamp(z+(Z-z)*u,back+tail,f.front-nose);
  const dy=max(0,Y-.08-eye.y,eye.y-Y-.43)-.21*lean;
  const dz=max(0,Z-tail-eye.z,eye.z-Z-nose);
  const gap=.505**2-max(0,dy)**2-dz*dz;
  if(gap>0)X=max(X,side*eye.x+rx+Math.sqrt(gap));
  if(!assisted&&u===0&&z<back+tail-1e-6)return false;
  if(X>limit||X<side*l.x+rx+.04||back+tail>f.front-nose||
    Y-.08-.21*lean<l.floor-1e-6)return false;
  if(docked&&X-x>f.offset){
    for(const a of s.folk){
      if(a.mode==='aboard'||a.mode==='plank'&&side*(f.p.x-a.p.x)<.135)
        a.p.x+=side*(X-x-f.offset);
    }
  }
  if(!exit)f.offset=X-x;
  f.p.set(side*X,Y,Z);
  return true;
}

export function sail(s,dt){
  const f=s.ship;
  if(f.leaving>=OUT)return;
  f.time+=dt;
  if(f.leaving)f.leaving+=dt;
  // Never unload into a blocked berth. After three hidden seconds allow
  // the hull to go through the real side wall, still clear of the head.
  const clear=course(s);
  f.scale=clear?1-ease((f.leaving-2.55)/.9):0;
  if(!clear&&!f.leaving){f.time-=dt;f.hidden+=dt;return}
  if(f.hidden<=3)f.hidden=0;
  f.plank=ease((f.time-IN+.4)/.4)*ease(1-f.leaving/.4);
  f.length=f.offset-.14;
  if(f.leaving)return;
  let waiting=false;
  for(const a of s.folk){
    if(a.mode==='aboard')passenger(s,a,dt);
    if(a.mode==='plank')disembark(s,a,dt);
    if(a.mode==='aboard'||a.mode==='plank')waiting=true;
  }
  if(!waiting)f.leaving=dt;
}
