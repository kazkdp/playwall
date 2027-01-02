import { V,ease,clamp } from './layout.js';
import { BOARD,passes,look,center,height,roomPoint } from './berths.js';
import { react } from './reactions.js';

const IN=2.9,OUT=2.2,point=V();
// A crooked trail of six from the hatch to the rail. Each new passenger
// rises through the hatch only once the one before has cleared it.
const rail=[[-.043,-.090],[-.045,.002],[-.038,.092],[.043,.094],[.049,.006],[.049,-.084]];
export function ship(s,rand){
  const f=s.ship={p:V(),route:s.layout.trip%5,time:0,hidden:0,yaw:0,scale:0,leaving:0,plank:0,side:s.layout.sign};
  for(const a of s.folk){
    a.run=.47+.19*rand();a.ticket=a.id;a.below=a.id>=6;
    a.berthOnShip=Math.min(a.id,5);
    a.ready=0;a.errand=a.id===3?1:0;
  }
  sail(s,0);
}
function passenger(s,a,dt){
  const f=s.ship,l=s.layout,side=l.sign;
  if(a.below){
    if(f.time<IN||s.folk.some(b=>b!==a&&!b.below&&b.mode==='aboard'&&b.berthOnShip>4))return;
    a.below=false;a.rising=1;
  }
  if(a.rising)a.rising=Math.max(0,a.rising-dt*4);
  const [x,z]=rail[a.berthOnShip];
  point.set(side*x,0,z).applyAxisAngle(up,f.yaw).multiplyScalar(f.scale).add(f.p);
  if(f.time<IN||a.rising){
    a.p.copy(point);a.p.y-=.071*(a.rising||0);
    a.yaw=f.yaw-side*1.3;
    return;
  }
  const prev=s.folk[a.id-1];
  if(a.berthOnShip>0){
    // Advance one berth at a time, keeping the hatch end occupied.
    if(!prev||prev.mode!=='aboard'||prev.berthOnShip<a.berthOnShip-1){
      const [u,v]=rail[a.berthOnShip-1];
      point.set(f.p.x+side*u,f.p.y,f.p.z+v);
      if(walkDeck(s,a,dt))a.berthOnShip--;
    }else a.speed=0;
    return;
  }
  if(!a.ready){
    if(prev?.mode==='aboard'||s.folk.some(b=>b.mode==='plank'&&(b.errand||side*(b.p.x-f.p.x)>-.062)))return;
    // Reserve the landing before committing to the plank. A moving
    // head can extend the gangway, but must never fill it with a line.
    let walking=0;
    for(const b of s.folk)if(b.mode==='plank')walking++;
    if(walking>=2||walking>=s.picnic.filter(q=>!q.guest).length)return;
    a.ready=f.time+.025+.12*(a.run-.47)/.19;
  }
  if(f.time<a.ready)return;
  a.mode='plank';
}
const up=V(0,1,0);
function walkDeck(s,a,dt){
  const d=point.distanceTo(a.p);
  a.speed=0;
  if(d<.0001)return true;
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
    a.paused=true;a.pause=a.id===1?.46:.57;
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
  if(a.errand===2)point.x=f.p.x-side*.134;
  if(!walkDeck(s,a,dt))return;
  if(a.errand===2){a.errand=0;a.pause=.19;s.emit('rustle',a.p);return}
  a.mode='walk';a.roam=true;a.age=0;a.u=1-BOARD/l.roomLength;
  if(s.phase==='ship'){s.phase='crossing';s.elapsed=0}
  s.emit('land',a.p,a.type);
  if(a.rare)s.emit('visitor',a.p,a.rare);
}

export function sail(s,dt){
  const f=s.ship,l=s.layout,side=l.sign;
  if(f.leaving>=OUT)return;
  f.time+=dt;
  if(f.leaving)f.leaving+=dt;
  const t=f.leaving?ease((f.leaving-.35)/(OUT-.35)):ease(1-f.time/(IN-.35));
  const x=center(l,BOARD),y=height(l,BOARD),z=l.sill-BOARD+.09;
  const route=f.leaving?4:f.route;
  let bounds=l.bounds;
  // Nobody may wait for ever because the player stands at the only berth of
  // a small room. After three seconds the boat comes down on the far side of
  // the head, even if its hull then reaches through the real wall.
  if(f.hidden>3){
    bounds={...bounds,left:bounds.left-1.2,right:bounds.right+1.2};
    f.route=2;
  }
  const back=l.turned?bounds.back:-2,front=l.turned?bounds.front:l.depth;
  const cross=route<2,turn=route===4,arc=Math.sin(Math.PI*t),eye=s.eye;
  const direction=route===0?1:route===1?-1:side;
  const end=direction>0?bounds.right:bounds.left;
  f.yaw=cross?direction*t*1.12:turn?side*1.32*arc:side*.22*arc;
  // In a narrow lane keep the long axis parallel to the bridge.
  if(side*((side>0?bounds.right:bounds.left)-l.x)<.90)f.yaw*=.35;
  const c=Math.cos(f.yaw),sn=Math.abs(Math.sin(f.yaw));
  // The curled stern is shorter than the bow to fit a compact survey.
  const rx=.21*c+.33*sn,tail=.28*c+.21*sn,nose=.33*c+.21*sn;
  const lo=bounds.left+rx,hi=bounds.right-rx;
  const outer=side>0?hi:lo;
  const max=side*(outer-x),docked=f.time>=IN&&!f.leaving;
  const clearance=side*(eye.x-x)+.505+rx;
  const offset=Math.min(max,Math.max(.36,rx+.095+side*(l.x-x),clearance,docked?f.offset:0));
  let X=x+side*offset,Y=y,Z=z;
  if(cross){
    // Sweep past the back of the dock before turning in. When there
    // isn't a full boat length behind it, cross above the socket.
    const across=ease((t-.28)/.65);
    X+=(end-direction*rx-X)*across;
    Z-=.78*ease(t*4);
    if(direction!==side&&back+.84>l.sill){
      const high=Math.max(y+.56,eye.y+.59);
      const pass=y+1.22<=bounds.ceiling?high:Math.min(y-.56,eye.y-.94);
      Y+=(pass-y)*ease(t/.28);
    }
  }else if(turn){
    X+=side*arc*Math.min(1.04,max-offset);
    Z+=.88*t-.46*arc;
    Y+=.23*t;
  }else{
    Y+=((route===2?bounds.ceiling-.43:l.floor+.08)-y)*t;
    X+=side*.16*arc;
  }
  X=clamp(X,lo,hi);Y=clamp(Y,l.floor+.08,bounds.ceiling-.43);
  Z=clamp(Z,back+tail,front-nose);
  // Keep the entire swept box clear, including the mast and hatch. Once
  // moored, extend the plank outwards only, carrying the deck with it.
  const dx=Math.max(0,Math.abs(eye.x-X)-rx);
  const dy=Math.max(0,Y-.08-eye.y,eye.y-Y-.43);
  const dz=Math.max(0,Z-tail-eye.z,eye.z-Z-nose);
  // If the player blocks the only berth in a small scan, pause out
  // of sight until there is physical space to show the hull.
  let clearView=lo<=hi&&back+tail<=front-nose;
  if(dx*dx+dy*dy+dz*dz<.25){
    if(t>.15&&eye.z-.505-nose>=back+tail)Z=eye.z-.505-nose;
    else if(t>.15&&eye.y+.59<=bounds.ceiling-.43)Y=eye.y+.59;
    else if(t>.15&&eye.y-.94>=l.floor+.08)Y=eye.y-.94;
    else clearView=false;
  }
  if(!clearView&&!f.leaving){f.scale=0;f.time-=dt;f.hidden+=dt;return}
  if(docked&&offset>f.offset){
    for(const a of s.folk){
      if(a.mode==='aboard'||a.mode==='plank'&&side*(f.p.x-a.p.x)<.135)
        a.p.x+=side*(offset-f.offset);
    }
  }
  f.offset=offset;
  f.p.set(X,Y,Z);
  f.scale=clearView?ease((1-t)*6):0;
  f.plank=ease((f.time-IN+.35)/.35)*ease(1-f.leaving/.35);
  f.length=offset-.14;
  if(f.leaving)return;
  let waiting=false;
  for(const a of s.folk){
    if(a.mode==='aboard')passenger(s,a,dt);
    if(a.mode==='plank')disembark(s,a,dt);
    if(a.mode==='aboard'||a.mode==='plank')waiting=true;
  }
  if(!waiting)f.leaving=dt;
}
