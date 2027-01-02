import { V,ease } from './layout.js';
import { BOARD,clear,look } from './berths.js';
import { react } from './reactions.js';

const IN=2.9,OUT=2.2,point=V();
// A crooked trail of six from the hatch to the rail. Each new passenger
// rises through the hatch only once the one before has cleared it.
const rail=[[-.043,-.090],[-.045,.002],[-.038,.092],[.043,.094],[.049,.006],[.049,-.084]];
export function ship(s,rand){
  const f=s.ship={p:V(),time:0,yaw:0,scale:0,leaving:0,plank:0,side:s.layout.sign};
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
      point.set(f.p.x+side*u,l.y,f.p.z+v);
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
  if(!clear(s,a,point,.071))return false;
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
  if(a.errand!==2&&side*(a.p.x-l.x)<.246){
    if(s.folk.some(b=>b.id<a.id&&b.mode==='plank')){a.speed=0;return}
    for(const b of s.folk)if(b!==a&&b.mode==='walk'&&b.edge===s.track.entry&&
      (b.roam&&(!b.satDown||b.joining)||!b.roam&&l.sill-b.p.z>BOARD-.078)){a.speed=0;return}
  }
  point.set(a.errand===2?f.p.x-side*.134:l.x,l.y,l.sill-BOARD);
  if(!walkDeck(s,a,dt))return;
  if(a.errand===2){a.errand=0;a.pause=.19;s.emit('rustle',a.p);return}
  a.mode='walk';a.roam=true;a.age=0;a.u=1-BOARD/l.roomLength;
  if(s.phase==='ship'){s.phase='crossing';s.elapsed=0}
  s.emit('land',a.p,a.type);
}

export function sail(s,dt){
  const f=s.ship,l=s.layout,side=l.sign;
  if(f.leaving>=OUT)return;
  f.time+=dt;
  if(f.leaving)f.leaving+=dt;
  const t=f.leaving?ease((f.leaving-.35)/(OUT-.35)):ease(1-f.time/(IN-.35));
  f.yaw=side*(f.leaving?1:-1)*t*1.15;
  // Bound sail, scrolls and lantern by a separating plane in head space.
  const reach=.21*Math.cos(f.yaw)+.33*Math.abs(Math.sin(f.yaw));
  const docked=f.time>=IN&&!f.leaving;
  // While the plank is down the hull may yield to the player, but
  // never draw in on someone already walking. Carry the deck with it.
  const offset=Math.max(.36+1.38*t,side*(s.eye.x-l.x)+.505+reach,docked?f.offset:0);
  if(docked&&offset>f.offset){
    for(const a of s.folk){
      if(a.mode==='aboard'||a.mode==='plank'&&side*(f.p.x-a.p.x)<.135)
        a.p.x+=side*(offset-f.offset);
    }
  }
  f.offset=offset;
  f.p.set(l.x+side*offset,l.y+t*(.25+.009*Math.sin(3*f.time)),
    l.sill-BOARD+.09+(f.leaving?1:-1)*.53*Math.sin(t*2.5));
  f.scale=ease((1-t)*6);f.plank=ease((f.time-IN+.35)/.35)*ease(1-f.leaving/.35);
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
