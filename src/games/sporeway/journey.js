// All times except the continuous village clock are local to this trip.
// The crossing clock starts on the scout's first landing.
import { V,clamp,ease } from './layout.js';
import { arrive } from './landscape.js';
import { berths,queue } from './berths.js';

const IN=2.9,HOP=.49,OUT=2.2,FOLD=.52,RIPPLE=1.2;
const at=V();
function phase(s,name){s.phase=name;s.elapsed=0}

export function docksFor(l,track){
  track.entry=queue(l,track.nodes[0]);
  const start=track.nodes.at(-1),length=l.sill;
  track.exit={kind:'exit',a:track.last,b:-2,start,end:V(l.x,l.y,l.depth),length};
}

export function embark(s){
  const l=s.layout;
  phase(s,'ship');
  s.places=berths(l,s.folk.length);
  const across=s.places.map(p=>(p.x-l.x)*l.sign);
  s.leftRim=Math.min(-.341,...across)-.052;
  s.rightRim=Math.max(.074,...across)+.052;
  s.origin=V(l.x,l.y+.083,l.depth-.032);
  s.reveal=0;s.fold=1;
  s.ship={p:V(),time:0,yaw:0,scale:0,leaving:0,next:IN};
  voyage(s,0);
}

// The outside rail of the dock is on the side away from the player.
// Keep the entire rotated hull and sail beyond a separating plane, even
// after a recentre or when the player walks round the back.
function voyage(s,dt){
  const f=s.ship,l=s.layout,side=l.sign,e=s.track.entry;
  f.time+=dt;
  if(f.leaving)f.leaving+=dt;
  const t=f.leaving?ease(f.leaving/OUT):ease(1-f.time/IN);
  f.yaw=side*(f.leaving?1:-1)*t*1.15;
  const c=Math.cos(f.yaw),n=Math.sin(f.yaw);
  const reach=.33*c+.56*Math.abs(n);
  const offset=Math.max(.36+1.38*t,reach+.11,side*(s.eye.x-l.x)+.505+reach);
  f.p.set(l.x+side*offset,l.y+.25*t+.009*Math.sin(3*f.time),
    l.sill-l.roomLength*.5+(f.leaving?1:-1)*.53*Math.sin(t*2.5));
  f.scale=ease((1-t)*6);
  if(f.leaving)return;
  let waiting=false,tail=.012;
  for(const a of s.folk){
    if(a.edge===e&&(a.mode==='walk'||a.mode==='hop'||a.mode==='transfer'))
      tail=Math.max(tail,(1-a.u)*e.length+.094);
  }
  for(const a of s.folk){
    if(a.mode==='aboard'){
      const x=(a.id%2?1:-1)*.051,z=.346-.077*Math.floor(a.id/2);
      a.p.set(x*c+z*n,0,z*c-x*n).multiplyScalar(f.scale).add(f.p);
      a.yaw=f.yaw-side*.54;
      const d=a.id?tail:Math.min(e.straight-.01,.39);
      if(f.time>=f.next&&d<=e.length){
        // Leave those still without a place on board. Recheck every step,
        // including when a palm has put somebody back into the queue.
        e.at(1-d/e.length,at);
        if(!s.folk.some(b=>b.mode==='walk'&&b.p.distanceToSquared(at)<.007)){
          a.mode='hop';a.from.copy(a.p);a.age=0;a.u=1-d/e.length;
          f.next=f.time+.145;
        }
      }
    }
    if(a.mode==='hop'){
      a.age+=dt;
      const u=clamp(a.age/HOP,0,1);
      a.p.lerpVectors(a.from,e.at(a.u,at),ease(u));
      a.p.y+=.14*Math.sin(Math.PI*u);
      a.yaw=-side*1.5*(1-u);
      if(u===1){
        a.mode='walk';a.squash=.62;a.age=0;
        s.emit('land',a.p,a.type);
        if(s.phase==='ship')phase(s,'crossing');
      }
    }
    if(a.mode==='aboard'||a.mode==='hop')waiting=true;
  }
  if(!waiting)f.leaving=dt;
}

// Reaching the last ledge is permanent. The line is immediately free for
// the next walker, even while this one is bounding sideways to their place.
export function safe(s,a){
  a.berth=s.arrived++;
  a.mode='done';a.enteredAt=s.world.time;a.from.copy(a.p);
  a.speed=a.wait=a.slope=a.lean=a.roll=a.balance=a.wave=0;
  a.gag=a.focus=a.hand=a.push=null;
  a.settle=.2+Math.min(.23,.37*a.p.distanceTo(s.places[a.berth]));
  arrive(s.world,a);s.emit('hello',a.p,a.type);
  if(s.arrived===s.folk.length){
    s.world.villages[s.world.map].celebrated=true;
    phase(s,'celebrate');s.emit('cheer',s.track.exit.start);
    for(const h of s.palms)h.held=h.passenger=null;
    if(s.trouble)Object.assign(s.trouble,{watch:null,force:0,buzz:0,mode:'done'});
  }
}

function look(a,yaw,dt){
  const d=yaw-a.yaw;
  a.yaw+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*12);
}
function gather(s,dt){
  let ready=true;
  for(const a of s.folk)if(a.mode==='done'){
    const p=s.places[a.berth],u=(s.world.time-a.enteredAt)/a.settle;
    a.p.lerpVectors(a.from,p,ease(u));
    if(u<1){
      a.p.y+=.087*Math.sin(Math.PI*u);ready=false;
      look(a,Math.atan2(p.x-a.from.x,p.z-a.from.z),dt);
    }else{
      const asking=!a.berth&&(s.phase==='wait'||s.phase==='open');
      a.reach=asking?(s.phase==='open'?1-ease(s.elapsed*3):ease((s.elapsed+.03)*4)):0;
      const to=s.phase==='crossing'||s.phase==='celebrate'?s.origin:s.eye;
      look(a,Math.atan2(to.x-p.x,to.z-p.z),dt);
    }
  }
  return ready;
}

// Distance to the face of the little arched door, independent of velocity.
function contact(s,h){
  const {x,y,depth}=s.layout;
  const close=p=>{
    const dx=p.x-x,dy=p.y-y;
    const rim=Math.max(0,Math.hypot(dx,Math.max(0,dy-.104))-.098);
    return rim*rim+Math.min(0,dy)**2+(p.z-depth+.032)**2<=.12**2;
  };
  if(h.hasTip&&close(h.tip))return h.tip;
  if(h.seen){
    if(close(h.p))return h.p;
    if(close(h.pinch))return h.pinch;
  }
}
function listen(s){
  const l=s.layout;
  for(const h of s.palms){
    const p=contact(s,h);
    if(!p){h.atDoor=false;continue}
    if(h.atDoor&&s.elapsed<.5)continue;
    s.origin.set(clamp(p.x,l.x-.098,l.x+.098),clamp(p.y,l.y,l.y+.2),l.depth-.032);
    return true;
  }
  return s.elapsed>=6;
}

// One place at a time through the centre of the original hall. Even at
// twenty the last traveller is behind its solid back before the iris closes.
function home(s,dt){
  const l=s.layout;
  let finished=true;
  for(const a of s.folk){
    const i=a.berth,t=s.elapsed-i*.32;
    if(t<0){
      finished=false;
      if(i%4===2&&t>-.72)a.wave=.6;
      continue;
    }
    a.reach=0;a.wave=0;
    const p=s.places[i],run=.46;
    const u=clamp(t/run,0,1);
    a.p.lerpVectors(p,at.set(l.x,l.y,l.depth+.008),ease(u));
    a.p.y+=.076*Math.sin(u*Math.PI);
    a.p.z+=.32*Math.max(0,t-run);
    a.speed=.32;a.pace+=dt*.32/a.spec.stride;
    look(a,u<.52?Math.atan2(l.x-p.x,l.depth-p.z):0,dt);
    if(a.p.z<=l.depth+.39)finished=false;
    else if(!a.inside){
      a.inside=true;
      const resident=s.world.villages[s.world.map].residents[i];
      if(resident?.ready===Infinity)resident.ready=s.world.time;
    }
  }
  return finished;
}

// Return true only while crossing physics should run.
export function journey(s,dt,startNext){
  s.elapsed+=dt;
  if(s.ship.leaving<OUT)voyage(s,dt);
  if(s.phase==='ship')return false;
  if(s.phase==='crossing'){if(s.arrived)gather(s,dt);return true}
  s.cheer+=dt;
  const t=s.elapsed;
  switch(s.phase){
    case 'celebrate':
      if(gather(s,dt))phase(s,'fold');
      break;
    case 'fold':
      gather(s,dt);s.fold=1-ease(t/FOLD);
      if(t>=FOLD){
        phase(s,'wait');
        for(const h of s.palms)h.atDoor=!!contact(s,h);
      }
      break;
    case 'wait':
      gather(s,dt);
      if(listen(s)){phase(s,'open');s.emit('chime',s.origin)}
      break;
    case 'open':
      gather(s,dt);s.reveal=ease(t/RIPPLE);s.door=ease(t/.85);
      if(t>=RIPPLE)phase(s,'enter');
      break;
    case 'enter':
      if(home(s,dt))phase(s,'close');
      break;
    case 'close':
      s.door=1-ease(t/.67);s.reveal=1-ease(t/RIPPLE);
      if(t>=RIPPLE)phase(s,'next');
      break;
    case 'next':startNext(s);break;
  }
  return false;
}
