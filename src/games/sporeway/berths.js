import { V,clamp } from './layout.js';
import { random } from './craft.js';

// The walking surface stops just inside the rolled edge of each leaf.
// Local x is positive towards the ship. d is measured back from the socket
// on the room leaf, away from the glass on the wall leaf.
export const ROOM=.34,WALL=.548,BOARD=.286;
// From the socket to the gangway. The two pads share a broad waist.
// Interpolate the same cross sections for feet, dropped passengers and mesh.
const profiles=[
  [.068,.142,.153,.166,.17,.166,.153,.142,.068],
  [.065,.139,.142,.148,.148,.145,.143,.139,.065],
  [.061,.142,.17,.154,.119,.155,.17,.142,.061],
];
export function shape(l){
  const i=l.trip%6;
  const shift=l.roomClear?[0,0,-.073,.073,.093,-.093][i]:0;
  const rise=[0,0,.024,-.024,.016,-.016][i];
  return {widths:profiles[i%3],shift,rise,run:i<4?.13:.34};
}
export function widthAt(dock,d){
  const k=clamp(d*20,0,8),i=Math.min(7,Math.floor(k));
  return dock.widths[i]+(dock.widths[i+1]-dock.widths[i])*(k-i);
}
export const center=(l,d)=>l.x+l.dock.shift*clamp(d/l.dock.run,0,1);
export const height=(l,d)=>l.y+l.dock.rise*clamp(d/.1,0,1);
export function roomPoint(l,d,p){
  return p.set(center(l,d),height(l,d),l.sill-d);
}
export function leaf(l,home){
  const width=home?WALL:ROOM,depth=home?l.sill:l.roomLength;
  // Leave a wrist's width on the return-ring side of the right lane.
  const hi=home?((l.turned?-l.x:l.x)>0?.113:.209):ROOM/2;
  const lo=hi-width,r=Math.min(width*.17,depth*.245);
  return home?{width,depth,hi,lo,r}:{width,depth,hi,lo,r,...l.dock};
}
export function constrain(dock,x,d,out){
  const {lo,hi,r,depth}=dock;
  if(dock.widths){
    d=clamp(d,.009,depth-.009);
    const half=widthAt(dock,d)-.009;
    return out.set(clamp(x,-half,half),0,d);
  }
  const a=clamp(x,lo+r,hi-r),b=clamp(d,r,depth-r);
  const k=Math.min(1,(r-.009)/(Math.hypot(x-a,d-b)||1));
  return out.set(a+(x-a)*k,0,b+(d-b)*k);
}

export function entry(l,end){
  const length=l.roomLength,start=roomPoint(l,length,V());
  return {kind:'entry',a:-1,b:0,start,end,length,at:(u,p)=>roomPoint(l,(1-u)*length,p)};
}
export function look(a,yaw,dt){
  const d=yaw-a.yaw;
  a.yaw+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*12);
}
export function clear(s,a,p,space=.067){
  if(s.smallCrowd&&p.z>=s.track.exit.start.z-.08)space=.047;
  for(const b of s.folk){
    if(b.mode==='hang'||b.mode==='float'||b.mode==='taken')continue;
    if(b===a||b.inside||b.below||b.mode==='pinch'||b.mode==='fall')continue;
    if(b.p.distanceToSquared(p)<space*space)return false;
  }
  return true;
}
// People set down by hand can stand in each other's way for good. At the door,
// and on the room dock once the player has moved somebody there, whoever has
// been stuck for a moment squeezes past.
export function squeeze(s,a,dt){
  return (a.mode==='done'||s.shuffled)&&(a.stall=(a.stall??0)+dt)>=.5;
}
export function passes(s,a,p,dt,space){
  if(!clear(s,a,p,space))return squeeze(s,a,dt);
  a.stall=0;
  return true;
}
const step=V();
export function walkTo(s,a,p,speed,dt){
  const d=a.p.distanceTo(p);
  a.speed=0;
  if(d<1e-6)return true;
  step.copy(a.p).lerp(p,Math.min(1,speed*dt/d));
  look(a,Math.atan2(p.x-a.p.x,p.z-a.p.z),dt);
  if(!passes(s,a,step,dt))return false;
  a.p.copy(step);a.speed=Math.min(d/dt,speed);
  a.pace+=dt*a.speed/a.spec.stride;
  return d<=speed*dt;
}

// Keep two clear footpaths: down the middle and across the foot of the
// gangplank. The gaps either side are for wandering and talking in pairs.
export function picnic(s,rand){
  const l=s.layout,seats=[];
  const first=s.seed%2?1:-1;
  for(const d of [.034,.121,.201,.368])for(const side of [first,-first]){
    const x=.094+.043*rand(),z=d-.008*(rand()-.5);
    const p=roomPoint(l,z,V());
    p.x+=side*Math.min(x,widthAt(l.dock,z)-.017);
    seats.push({p,side,d,phase:rand()*6,pace:rand()>.43});
  }
  return seats;
}
const to=V();
export function mingle(s,a,dt){
  const e=s.track.entry,l=s.layout;
  // The one nearest the head of the queue has first refusal. Only spill
  // back onto the leaf once the two waiting at the socket have moved.
  let ahead=0;
  for(const b of s.folk)if(b!==a&&b.edge===e&&b.mode==='walk'&&
    (!b.roam||b.joining||b.ticket<a.ticket))ahead++;
  if(!a.lounge){
    if(ahead<2&&!s.folk.some(b=>b.joining)){a.joining=true}
    else{
      for(const q of s.picnic){
        if(q.d<.28&&s.picnic.some(o=>o.side===q.side&&o.guest&&o.d>q.d&&o.d<.28))continue;
        if(!q.guest){q.guest=a;a.lounge=q;break}
      }
    }
  }
  const seat=a.lounge;
  if(!seat&&!a.joining)return;
  if(seat&&!a.joining){
    const t=s.world.time+seat.phase;
    to.copy(seat.p);
    if(a.satDown&&seat.pace)to.x+=.007*Math.sin(t*2);
    // Come in from the foot of the plank, behind the waiting pair.
    if(!a.satDown){
      const d=l.sill-a.p.z,x=center(l,d);
      if(Math.abs(a.p.x-x)<.077&&Math.abs(a.p.z-seat.p.z)>.018)to.set(x+seat.side*.086,a.p.y,a.p.z);
      else{
        // Follow the bend at a safe distance from the central footpath.
        const next=d+clamp(a.p.z-seat.p.z,-.018,.018);
        to.set(center(l,next)+seat.side*Math.min(Math.abs(to.x-center(l,l.sill-seat.p.z)),widthAt(l.dock,next)-.01),
          height(l,next),l.sill-next);
      }
    }
    if(walkTo(s,a,to,.39,dt)&&Math.abs(a.p.z-seat.p.z)<.001)a.satDown=true;
    if(!a.satDown)return;
    if(ahead<2&&!s.folk.some(b=>b.joining||b.mode==='plank'&&Math.abs(b.p.x-center(l,BOARD))<.225&&l.sill-a.p.z>.22)&&!s.folk.some(b=>b!==a&&b.edge===e&&b.mode==='walk'&&!b.roam&&b.p.z<a.p.z+.089))a.joining=true;
    else{
      a.wait+=dt;
      const pal=s.picnic[s.picnic.indexOf(seat)^2]?.guest;
      a.sit=!seat.pace&&Math.sin(t)>.1?1:0;
      a.chat=.21*Math.sin(t*5);
      const p=pal&&Math.sin(.7*t)>-.6?pal.p:s.eye;
      look(a,Math.atan2(p.x-a.p.x,p.z-a.p.z),dt);
      return;
    }
  }
  a.sit=a.chat=a.wait=0;
  // Enter the line sideways, never by jumping ahead of its tail.
  roomPoint(l,l.sill-a.p.z,to);
  if(walkTo(s,a,to,.42,dt)){
    a.roam=a.joining=false;a.u=1-(l.sill-a.p.z)/e.length;
    a.inset=0;vacate(a);
  }
}
export function vacate(a){
  if(a.lounge)a.lounge.guest=null;
  a.lounge=null;a.roam=a.joining=a.satDown=false;
  a.sit=a.chat=0;
}

// Fill outwards from the two wings, leaving an aisle at the lip. People
// return by the same paths in reverse, so no-one cuts through the jamb.
// On a short sill the two edges are staggered like teeth on a zip.
export function gathering(s){
  const l=s.layout,dock=s.wallLeaf,n=s.folk.length;
  const rand=random(s.seed),list=[],wings=[[],[]];
  const rim=l.sill-.012,deep=l.sill>.154;
  const add=(x,d,wing)=>{
    const p=constrain(dock,x,d,V());
    p.set(l.x+l.sign*p.x,l.y,l.depth-p.z);
    wings[wing].push({p,wing,angle:rand()*6.28,beat:rand()*6.28,tempo:.43+rand()*.24});
  };
  for(const [wing,side,width] of [[0,-1,-dock.lo],[1,1,dock.hi]]){
    // Leave wider, uneven gaps for small parties. At capacity the
    // cap riders still need a clear way back down to the lip.
    const cols=Math.floor((width-.018)/(n<=12&&deep?.093:.08));
    for(let i=cols;i>0;i--){
      const pitch=(width-.032)/cols,x=i*pitch;
      const wiggle=()=>Math.min(.034,pitch-.070)*(rand()-.5);
      const back=x>.15?.016+rand()*.055:Math.min(.06,rim);
      if(x>.15&&rim-back>.074)add(side*(x+wiggle()),back,wing);
      const inset=Math.min(.063,Math.max(0,rim-back-.075));
      add(side*(x+wiggle()),rim-rand()*inset,wing);
    }
  }
  // A very shallow scanned room has room for fewer feet. Use the outer
  // rim first, then the caps above it. Keep the latch clear until last.
  const need=Math.ceil((n-1)/2);
  s.smallCrowd=wings[0].length+wings[1].length<need;
  if(s.smallCrowd){
    for(const [wing,side,width] of [[0,-1,-dock.lo],[1,1,dock.hi]]){
      const count=Math.round(width/.054);
      wings[wing]=[];
      for(let i=count;i>0;i--)add(side*i*(width-.014)/count,rim-rand()*.005,wing);
    }
  }
  const floor=wings[0].length+wings[1].length+1;
  let extra=Math.max(0,n-floor);
  // Spread smaller groups over both edges without filling every place.
  const cut=Math.min(floor-1,n-1);
  while(list.length<n-1&&wings.some(w=>w.length)){
    const wing=wings[1].length&&(!wings[0].length||rand()<wings[1].length/(wings[0].length+wings[1].length))?1:0;
    const w=wings[wing],q=w.shift();
    if(cut<floor-1&&w.length&&rand()<(floor-1-cut)/(floor-1)&&
      wings[0].length+wings[1].length>=n-list.length-1)continue;
    list.push(q);
    if(extra>0&&(!deep||rand()<.72||extra>=wings[0].length+wings[1].length)){
      list.push({...q,p:q.p.clone(),base:list.length-1,angle:rand()*6.28,beat:rand()*6.28});
      extra--;
    }
  }
  const p=V(l.x,l.y,l.depth-Math.min(.083,rim));
  list.push({p,wing:-1,beat:0,angle:0,tempo:.55});
  for(const q of list){
    const x=q.p.x-l.x;
    q.bend=constrain(dock,x*l.sign,rim,V());
    q.bend.set(l.x+l.sign*q.bend.x,l.y,l.depth-q.bend.z);
    q.job=q.wing<0?'peek':q.base!=null?'wave':q.p.z<l.depth-rim+.028?'sit':
      Math.abs(x)<.15?'nap':'rim';
    q.delay=.09+rand()*.15;
  }
  const idle=list.filter((q,i)=>q.job==='rim'&&q.p.z>q.bend.z+.118&&!list.some(o=>o.base===i));
  if(idle.length){
    const pacer=idle.shift();
    pacer.job='pace';
  }
  const talk=list.filter(q=>q.job==='sit'||q.job==='rim');
  if(talk.length>=2){
    const a=talk[0],b=talk.find(q=>q!==a&&q.wing===a.wing);
    if(b){a.job=b.job='duet';a.friend=b;b.friend=a}
  }
  const nap=list.find(q=>q.job==='rim'&&Math.abs(q.p.x-l.x)<.23);
  if(nap)nap.job='nap';
  return list;
}
