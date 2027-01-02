// All times except the continuous village clock are local to this trip.
// The crossing clock starts on the scout's first landing.
import { V,clamp,ease } from './layout.js';
import { arrive } from './landscape.js';
import { random } from './craft.js';
import { entry,leaf,picnic,gathering,look,walkTo,vacate } from './berths.js';
import { ship,sail } from './ship.js';

const FOLD=.52,RIPPLE=1.2;
const at=V();
function phase(s,name){s.phase=name;s.elapsed=0}

export function docksFor(l,track){
  track.entry=entry(l,track.lead?.start??track.nodes[0]);
  if(track.lead)track.entry.b=track.lead.a;
  const start=track.trail?.end??track.nodes.at(-1),length=l.sill;
  track.exit={kind:'exit',a:track.trail?.b??track.last,b:-2,start,end:V(l.x,l.y,l.depth),length};
}

export function embark(s){
  const l=s.layout;
  phase(s,'ship');
  s.seed=(s.seed??1729)+7919+s.level*73;
  const rand=random(s.seed);
  s.roomLeaf=leaf(l,false);s.wallLeaf=leaf(l,true);
  s.picnic=picnic(s,rand);
  s.sites=gathering(s);
  s.places=s.sites.map(q=>q.p);
  s.origin=V(l.x,l.y+.083,l.depth-.032);
  s.reveal=0;s.fold=1;s.rippleAt=-10;s.ripplePoint=V();
  ship(s,rand);
}

export function safe(s,a){
  a.berth=s.arrived++;
  a.mode='done';a.enteredAt=s.world.time;a.from.copy(a.p);
  a.speed=a.wait=a.slope=a.lean=a.roll=a.balance=a.wave=0;
  a.gag=a.focus=a.hand=a.push=null;
  vacate(a);
  if(!a.berth&&s.folk.length!==s.sites.length)s.sites=gathering(s);
  const q=s.sites[a.berth];
  q.guest=a;a.route=0;a.squash=0;
  if(q.base!=null){
    const b=s.sites[q.base].guest;
    q.p.y+=Math.max(.071,(b.cap+.009)*(.96+.065*Math.sin(b.seed)))*(s.smallCrowd?.72:1);
    // Take the final step from the clear side of the cap.
    q.foot=q.bend.clone();
    if(q.p.z-q.bend.z<.07)q.foot.x-=Math.sign(q.p.x-s.layout.x)*(s.smallCrowd?.048:.071);
    q.ledge=q.foot.clone().setY(q.p.y);
    q.ledge.z=Math.max(q.ledge.z,q.p.z-.071);
  }
  a.resident=arrive(s.world,a);s.emit('hello',a.p,a.type);
  if(s.arrived===s.folk.length){
    const village=s.world.villages[s.world.map];
    village.celebrated=true;village.visits++;
    s.trip++;
    s.save?.(s.trip);
    phase(s,'celebrate');s.emit('cheer',s.track.exit.start);
    for(const h of s.palms)h.held=h.passenger=null;
    if(s.trouble)Object.assign(s.trouble,{watch:null,force:0,buzz:0,mode:'done'});
  }
}

function watch(s,a,q,dt){
  const p=a.p,t=s.world.time+q.beat,hand=s.atDoor;
  a.speed=a.wave=a.chat=a.sit=a.doze=a.lean=a.reach=0;a.focus=hand;
  let aim=hand,yaw=q.angle;
  if(!hand)switch(q.job){
    case 'peek':
      aim=s.origin;a.lean=.24+.1*Math.sin(t*3);a.reach=s.phase==='wait'?ease(s.elapsed*4):0;break;
    case 'wave':
      if(Math.sin(2*t)>.41){aim=s.eye;a.wave=1}
      break;
    case 'sit':
      a.sit=ease((s.world.time-a.settled)*4);yaw=Math.PI+.4*Math.sin(t);
      if(Math.sin(t*1.7)>.72){aim=s.eye;a.wave=1}
      break;
    case 'nap':
      a.doze=ease(.5+.6*Math.sin(t));a.lean=.15*a.doze;yaw=q.angle;break;
    case 'rim':
      yaw=Math.sign(p.x-s.layout.x)*1.57;a.lean=.3*ease(.5+.5*Math.sin(t*2));break;
    case 'duet':
      aim=q.friend.p;a.chat=.34*Math.sin(s.world.time*6);break;
    case 'pace':
      at.copy(q.p);at.z-=.041*(.5+.5*Math.sin(3*t));
      walkTo(s,a,at,.09,dt);return;
  }
  if(aim)yaw=Math.atan2(aim.x-p.x,aim.z-p.z);
  look(a,yaw,dt);
}
function gather(s,dt){
  let ready=true;
  for(const q of s.sites){
    const a=q.guest;if(!a)continue;
    a.focus=s.atDoor;
    if(a.route===2){watch(s,a,q,dt);continue}
    ready=false;
    if(!a.route){
      // A shorter passenger steps up the side of a friend's cap. Go
      // back to the clear lip first when a hand landed off centre.
      if(q.base!=null&&s.sites[q.base].guest.route<2)continue;
      if(walkTo(s,a,q.foot??q.bend,q.tempo,dt))a.route=q.foot?.5:1;
    }else if(a.route===.5){
      if(walkTo(s,a,q.ledge,q.tempo,dt))a.route=1;
    }else if(walkTo(s,a,q.p,q.tempo,dt)){
      a.route=2;a.settled=s.world.time;a.speed=0;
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

function notice(s){
  s.atDoor=null;
  for(const h of s.palms){
    const p=contact(s,h);
    if(!p){h.touching=false;continue}
    s.atDoor=p;
    if(!h.touching&&s.phase!=='wait'&&s.arrived&&s.world.time-s.rippleAt>.55){
      s.rippleAt=s.world.time;s.ripplePoint.copy(p);s.emit('plink',p);
    }
    h.touching=true;
  }
}

// Unwind the routes from the inside out. Two narrow lanes let friends
// run abreast through the arch. Beyond it they keep walking out of sight.
function rush(s){
  let time=0;
  for(let i=s.sites.length-1;i>=0;i--){
    const q=s.sites[i],a=q.guest;
    if(!a)continue;
    q.leave=time;q.stage=0;q.down=0;
    q.speed=i===0?.89:i%5===2?.51:q.tempo+.19;
    time+=q.delay;
    a.sit=a.chat=a.doze=a.wave=a.reach=a.lean=0;a.focus=null;
    if(i===s.sites.length-1)time+=.14;
    if(i===s.sites.length-2)time-=q.delay;
  }
}
function home(s,dt){
  const l=s.layout;
  let finished=true;
  for(let i=s.sites.length-1;i>=0;i--){
    const q=s.sites[i],a=q.guest;
    if(!a||a.inside)continue;
    finished=false;
    if(s.elapsed<q.leave){
      if(i===1&&s.elapsed>q.leave-.68){look(a,Math.atan2(s.eye.x-a.p.x,s.eye.z-a.p.z),dt);a.wave=1}
      continue;
    }
    a.wave=0;
    const lane=q.wing<0?0:(q.wing?1:-1)*l.sign*(s.smallCrowd?.025:.035);
    const aisle=q.bend.z;
    if(q.stage===0){
      let blocked=false;
      for(let j=i+1;j<s.sites.length;j++){
        const other=s.sites[j];
        if(!other.guest||other.guest.inside)continue;
        const p=other.guest.p;
        // Someone climbing down beside the centre needs the full aisle
        // until their feet are on the floor, including the opposite lane.
        const x=(q.foot??q.bend).x;
        if(other.foot&&Math.abs(other.foot.x-l.x)<.10&&other.stage<2){blocked=true;break}
        if(q.foot&&Math.abs(x-l.x)<.10&&p.z<aisle+.075){blocked=true;break}
        if(other.wing===q.wing&&(other.stage<1||p.y>l.y+.001||
          p.z<aisle+.075&&Math.abs(p.x-l.x)>Math.abs(x-l.x)-.073)){blocked=true;break}
      }
      if(blocked)continue;
      if(q.foot&&q.down===0){
        if(walkTo(s,a,q.ledge,q.speed,dt))q.down++;
      }else if(q.wing<0||walkTo(s,a,q.foot??q.bend,q.speed,dt))q.stage++;
    }else if(q.stage===1){
      const close=q.foot&&Math.abs(q.foot.x-l.x)<.045;
      at.set(close?q.foot.x:l.x+lane,l.y,aisle+(close?.091:0));
      if(q.wing<0||walkTo(s,a,at,q.speed,dt))q.stage++;
    }else{
      at.set(l.x+lane,l.y,l.depth+(s.deep?.91:.395));
      if(walkTo(s,a,at,s.deep&&a.p.z>l.depth+.18?.89:q.speed,dt)){
        a.inside=true;
        if(a.resident)a.resident.ready=s.world.time;
      }
    }
  }
  return finished;
}

// Return true only while crossing physics should run.
export function journey(s,dt,startNext){
  s.elapsed+=dt;
  sail(s,dt);
  if(!s.reveal)notice(s);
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
      if(t>=RIPPLE){rush(s);phase(s,'enter')}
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
