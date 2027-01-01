import { advanceLight } from './daylight.js';
import { Euler } from 'three';
import { V,clamp,ease } from './layout.js';
import { levels,species } from './levels.js';
import { graph,choose,readyTime,tapTime,testEnd,mechanisms,sample,supported } from './track.js';
import { link } from './links.js';
import { unroll } from './fern.js';
import { sail } from './boat.js';
import { tickle } from './snooze.js';
import { swing } from './vine.js';
import { weigh } from './scales.js';
import { spin } from './wheels.js';
import { draw } from './drawbridge.js';
import { palms,read,construct,catches,palmPoint } from './hands.js';
import { landscape,mapFor,nextLevel,weather,arrive,celebration } from './landscape.js';
import { obstruction,react } from './reactions.js';
import { visit } from './visitor.js';

const ahead=V(),tmp=V(),target=V();
const foot=V(),rim=V(),rotation=new Euler();
const empty=[];
function actor(id,type,entry){
  const u=.58-id*.086/entry.length;
  // Roll once per trip. The visual load never changes the puzzle mass.
  const roll=Math.random(),pack=roll<.35?0:roll<.60?1:roll<.75?2:roll<.90?3:4;
  const cap=type==='chanterelle'?.073:type==='puff'?.052:type==='parasol'?.069:.061;
  const p=entry.start.clone().lerp(entry.end,u);
  return {id,type,pack,cap,mark:V(),jam:false,spec:species[type],edge:entry,u,mode:'walk',p,prev:p.clone(),from:p.clone(),
    age:0,wait:0,speed:0,pace:0,yaw:0,lean:0,slope:0,squash:0,hand:null,
    inset:0,released:false,px:0,pz:0,balance:0,test:0,seed:id*2.399,lock:0,wave:0,failures:0};
}
export function start(s,index){
  if(s.world.map!==mapFor(index)){
    s.world.map=mapFor(index);
    s.world.entered=s.world.time;
    const village=s.world.villages[s.world.map];
    s.world.light.homes=Math.min(12,village.count);
    s.world.light.festival=+village.celebrated;
  }
  const def=levels[index],track=graph(s.layout,def);
  const end=track.nodes.at(-1),begin=track.nodes[0];
  track.gap=track.edges.find(edge=>edge.kind==='hand');
  const entry={kind:'entry',a:-1,b:0,start:begin.clone(),end:begin,length:1.15};
  entry.start.z-=entry.length;
  track.entry=entry;
  track.exit={kind:'exit',a:track.last,b:-2,start:end,end:end.clone(),length:s.layout.sill+.18};
  track.exit.end.z+=track.exit.length;
  const folk=Array.from({length:def.count},(_,i)=>actor(i,def.cast[i%def.cast.length],entry));
  const bird={mode:'away',time:0,p:V(),home:V(),from:V(),victim:null,done:false};
  Object.assign(s,{def,level:index,track,folk,bird,clock:0,gate:null,gateCool:0,arrived:0,
    phase:'opening',cheer:0,nextHint:7,farewell:0,door:0,lit:false});
  advanceLight(s,0);
  for(const h of s.palms) h.held=h.passenger=null;
}
export function simulation(layout,emit=()=>{},index=0){
  const s={layout,emit,world:landscape(),palms:palms(),eye:layout.eye.clone(),residue:0};
  start(s,index);
  return s;
}
function place(e,u,out){
  if(e.kind==='entry'||e.kind==='exit') return out.lerpVectors(e.start,e.end,u);
  sample(e,u,out);
  const held=e.temporary;
  if(held && !e.piece) out.sub(e.center).multiplyScalar(held.scale)
    .applyEuler(rotation.set(held.tilt,held.rotation,0,'YXZ')).add(held.pos);
  return out;
}
function mode(a,name){a.mode=name;a.age=0;a.wait=0;a.hover=false;a.released=false;if(name!=='walk')a.inset=0}
export function fall(s,a){
  a.push=a.drop=a.focus=a.gag=null;a.jam=false;a.lean=a.slope=0;
  mode(a,'fall');a.from.copy(a.p);a.lock=.04;a.speed=0;a.hand=null;a.failures++;
  s.emit('surprise',a.p);
}
function land(s,a,e,u){
  a.edge=e;a.u=u;a.hand=null;a.lock=.46;a.squash=.7*a.spec.mass;
  a.deployed=false;a.jam=false;a.lean=0;
  mode(a,'walk');react(a,'balance',s.clock,.46);s.emit('land',a.p,a.type);
}
function free(s,a,p){
  for(const b of s.folk)if(b!==a && b.mode==='walk' && b.p.distanceToSquared(p)<.005)return false;
  return true;
}
function clearPalm(s,a,h,x,z){
  for(const b of s.folk)if(b!==a&&b.hand===h&&(b.px-x)**2+(b.pz-z)**2<.00384)return false;
  return true;
}
export function board(s,a,h){
  // Project the contact into the moving hand's tangent plane. Search
  // outwards only if another passenger already occupies that patch.
  if(s.track.gap && h.p.distanceToSquared(s.track.gap.center)<.043 &&
    s.folk.some(b=>b.hand===h))return false;
  foot.subVectors(a.p,h.p);
  const x=clamp(foot.dot(h.side),-.04,.04),z=clamp(foot.dot(h.forward),-.054,.065);
  let best=Infinity;
  for(let i=0;i<48;i++){
    const r=.019*Math.sqrt(i),u=clamp(x+r*Math.sin(i*2.4),-.041,.041),v=clamp(z+r*Math.cos(i*2.4),-.054,.065);
    const cost=(u-x)**2+(v-z)**2;
    if(cost<best && clearPalm(s,a,h,u,v)){best=cost;a.px=u;a.pz=v;if(!cost)break}
  }
  if(!Number.isFinite(best))return false;
  const caught=a.mode==='fall'||a.mode==='return'||a.mode==='flight'||a.mode==='pinch';
  a.push=a.destination=a.gag=a.focus=a.drop=null;a.test=0;a.tapped=a.deployed=a.jam=false;
  a.caught=caught;
  if(caught)react(a,'catch',s.clock,.76);
  a.hand=h;a.speed=0;a.from.copy(a.p);a.squash=.65;a.slide=0;a.balance=0;
  a.boardTime=clamp(a.p.distanceTo(palmPoint(h,a.px,a.pz,target))/.32,.085,.29);
  mode(a,'palm');s.emit('palm',h.p,a.type);
  h.buzz?.(.055,21);
  return true;
}
function face(a,dx,dz,dt){
  const turn=Math.atan2(dx,dz)-a.yaw;
  a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*12);
}
// Instanced travellers have no individual Object3D handles. Resolve a
// local cap pinch before timber contact and keep ownership until release.
function pick(s,h){
  if(!h.seen||!h.press||h.locked||h.held||h.passenger)return;
  let chosen,best=.055**2;
  for(const a of s.folk){
    if(a.mode==='done'||a.p.z<-.018||a.p.z>s.layout.depth)continue;
    if(a.hand===h || a.edge===s.track.exit && a.mode==='walk')continue;
    tmp.copy(a.p);tmp.y+=a.cap;
    const distance=tmp.distanceToSquared(h.pinch);
    if(distance<best){chosen=a;best=distance}
  }
  if(!chosen)return;
  // Even a contested pinch targets a cap, never the log underneath.
  h.press=false;
  if(chosen.mode==='pinch')return;
  const a=h.passenger=chosen;
  a.from.copy(a.p);a.hand=a.push=a.destination=a.gag=a.focus=null;
  a.speed=a.slope=a.test=a.squash=a.wave=0;a.tapped=a.deployed=a.jam=false;
  a.lean=0;a.drop=null;mode(a,'pinch');
  s.emit('pluck',a.p,a.type);h.buzz?.(.12,24);
}

// The landing lights and release use the same vertical projection. Rank
// the surface under the feet ahead of lower decks on a looping route.
// Check occupancy separately so a crowded lane cannot erase the floor.
function consider(s,a,e,u,p,best){
  const height=a.p.y-p.y;
  if(height<-.069)return best;
  const cost=Math.hypot(p.x-a.p.x,p.z-a.p.z)+Math.abs(height)*.025;
  if(a.drop && p.y<a.mark.y-.085)return best;
  const higher=a.drop && p.y>a.mark.y+.085;
  if(!higher && cost>=best)return best;
  let score=cost;
  for(const b of s.folk)if(b!==a){
    if(b.mode==='transfer' && b.mark.distanceToSquared(p)<.005 ||
       b.mode==='walk' && b.p.distanceToSquared(p)<.005){
      score+=.18;break;
    }
  }
  if(!higher && score>=best)return best;
  a.drop=e;a.dropU=u;a.mark.copy(p);
  return score;
}
function findLanding(s,a){
  const {entry,exit,edges}=s.track,l=s.layout;
  let best=Infinity;
  a.drop=null;
  // The playable lips extend farther towards the centre of the room
  // than towards the outer rail. Both banks mirror with the surveyed lane.
  const side=(a.p.x-l.x)*l.sign;
  const narrow=s.world.map!==2;
  const half=narrow?.225:.247;
  if(Math.abs(side+.116)<=half+.012){
    const home=a.p.z>l.depth*.5,e=home?exit:entry;
    const z=home?l.depth-a.p.z:a.p.z;
    const front=l.sill-(narrow?Math.min(.055,l.sill*.6)*ease((Math.abs(side)-.064)/.233):0);
    if(z>=-.02 && z<=front+.017){
      const depth=clamp(z,.012,front-.008);
      tmp.set(l.x+l.sign*clamp(side,-.116-half+.037,half-.153),l.y,home?l.depth-depth:depth);
      const u=(tmp.z-e.start.z)/e.length;
      best=consider(s,a,e,u,tmp,best);
      // Give a returning passenger a patch beside a full departure queue.
      if(best>=.18 && Math.abs(side)<.09){
        tmp.x=l.x-l.sign*.105;
        best=consider(s,a,e,u,tmp,best);
      }
    }
  }
  for(const e of edges){
    if(e.roof || e.kind==='air' || !supported(e))continue;
    const steps=Math.ceil(e.length/.018);
    const radius=e.width*.5+.014;
    for(let j=0;j<=steps;j++){
      const u=j/steps;
      place(e,u,tmp);
      const dx=tmp.x-a.p.x,dz=tmp.z-a.p.z;
      if(dx*dx+dz*dz>radius*radius)continue;
      // No invisible extension along a missing span.
      if(e.kind!=='spiral' && (a.p.z<e.start.z-.018 || a.p.z>e.end.z+.018))continue;
      best=consider(s,a,e,u,tmp,best);
    }
  }
}

function ferry(s,h,dt){
  const a=h.passenger;
  if(!a)return;
  if(!h.seen && h.lost<=.14)return;
  if(!h.seen||h.jumped)h.locked=true;
  if(h.grip&&!h.locked){
    a.age+=dt;
    target.copy(h.pinch);target.y-=a.cap;
    target.y=Math.max(target.y,s.layout.floor+.005);
    target.z=clamp(target.z,0,s.layout.depth);
    a.p.lerpVectors(a.from,target,ease(a.age/.085));
    face(a,s.eye.x-a.p.x,s.eye.z-a.p.z,dt*.49);
    a.lean+=(clamp(h.velocity.z*.29,-.45,.45)-a.lean)*dt*12;
    a.balance+=(clamp(h.velocity.x*2,-1,1)-a.balance)*dt*12;
    findLanding(s,a);
    return;
  }
  // Use the final held pose. Opening the fingers moves their midpoint.
  h.passenger=null;
  for(const other of s.palms)if(other!==h && other.seen && other.open &&
    catches(other,a.p,a.p)&&board(s,a,other))return;
  findLanding(s,a);
  if(!a.drop){fall(s,a);return}
  a.from.copy(a.p);a.edge=a.drop;a.u=a.dropU;a.drop=null;
  a.duration=clamp(Math.sqrt(Math.max(0,a.p.y-a.mark.y)/2.6),.12,.78);
  a.balance=a.lean=0;mode(a,'transfer');a.released=true;
  if(a.edge===s.track.entry||a.edge===s.track.exit)a.inset=a.mark.x-s.layout.x;
  a.hover=!free(s,a,a.mark);
}

function approach(s,a,goal,dt){
  const h=a.hand;
  foot.subVectors(goal,h.p);
  const x=clamp(foot.dot(h.side),-.042,.042),z=clamp(foot.dot(h.forward),-.058,.069);
  const d=Math.hypot(x-a.px,z-a.pz);
  face(a,goal.x-a.p.x,goal.z-a.p.z,dt);
  if(d<.004)return true;
  const k=Math.min(1,dt*a.spec.speed*.74/d);
  const u=a.px+(x-a.px)*k,v=a.pz+(z-a.pz)*k;
  if(!clearPalm(s,a,h,u,v))return a.p.distanceTo(goal)<.105;
  a.px=u;a.pz=v;a.pace+=k*d/a.spec.stride;a.speed=k*d/dt;
  return false;
}
// Short walks from a palm to any nearby usable surface (including the
// destination). Project onto the arc, not the straight line between sockets.
function stepOff(s,a,dt){
  let edge,u,best=.181;
  const {track}=s;
  for(let i=-1;i<track.edges.length;i++){
    const e=i<0?track.exit:track.edges[i];
    if(e.gap||e.roof||e.kind!=='exit'&&!supported(e)) continue;
    for(let k=0;k<=24;k++){
      const t=k/24;
      place(e,t,tmp);
      if(tmp.z<a.p.z-.025 || e===a.edge && tmp.z<a.p.z+.032) continue;
      const d=tmp.distanceTo(a.p)-.25*(tmp.z-a.p.z);
      if(d<best && Math.abs(tmp.y-a.p.y)<.095 && free(s,a,tmp)){
        best=d;edge=e;u=t;
      }
    }
  }
  if(!edge){a.destination=null;return false}
  place(edge,u,tmp);
  // A pass near the bank isn't an invitation to walk out onto the fingers.
  // Check the remaining step from the rim before taking the first stride.
  const h=a.hand;
  foot.subVectors(tmp,h.p);
  palmPoint(h,clamp(foot.dot(h.side),-.042,.042),clamp(foot.dot(h.forward),-.058,.069),rim);
  const reach=edge===track.exit?.075:.148;
  if(rim.distanceTo(tmp)>reach){a.destination=null;return false}
  if(a.destination!==edge){a.destination=edge;a.dwell=0}
  a.dwell+=dt;
  if(a.dwell<.1)return true;
  if(!approach(s,a,tmp,dt))return true;
  if(a.p.distanceTo(tmp)>.153)return false;
  a.mark.copy(tmp);a.from.copy(a.p);a.edge=edge;a.u=u;a.push=h;a.hand=null;
  a.duration=clamp(a.p.distanceTo(tmp)/.31,.17,.5);
  mode(a,'transfer');return true;
}
function carry(s,a,dt){
  const h=a.hand;
  if(h.lost>.14 || h.grip || h.jumped){fall(s,a);return}
  a.speed=0;
  if(!h.seen) return;
  if(h.n.y<.69)a.slide+=dt*(1-h.n.y)*.39;
  else a.slide=Math.max(0,a.slide-dt*.07);
  if(a.slide>.081 || h.n.y<.14){fall(s,a);return}
  const accel=h.acc.dot(h.side);
  a.balance+=(clamp(-accel*.11,-.8,.8)-a.balance)*dt*10;
  a.lean+=(clamp(-h.acc.dot(h.forward)*.041,-.21,.21)-a.lean)*dt*9;
  a.slope=0;
  if(a.age>=a.boardTime)palmPoint(h,a.px,a.pz,a.p);
  let stepping=false;
  if(a.age>(a.caught?.72:.34)){
    stepping=stepOff(s,a,dt);
    if(a.mode!=='palm')return;
    if(!stepping)for(const other of s.palms)if(other!==h && other.open && other.seen &&
        other.p.z>h.p.z+.065 && other.p.distanceTo(a.p)<.21 && Math.abs(other.p.y-h.p.y)<.095){
      stepping=true;
      if(approach(s,a,other.p,dt)&&board(s,a,other))return;
      break;
    }
  }
  if(!stepping && a.age>.29){
    face(a,s.eye.x-a.p.x,s.eye.z-a.p.z,dt*.48);
  }
  palmPoint(h,a.px,a.pz,target);
  // Gravity projected into the tangent plane. Acceleration only affects lean.
  target.addScaledVector(h.n,a.slide*h.n.y);target.y-=a.slide;
  const t=Math.min(1,a.age/a.boardTime);
  a.p.lerpVectors(a.from,target,ease(t));
  if(t<1){
    a.p.y+=.012*Math.sin(t*Math.PI);
    a.speed=Math.min(.2,a.p.distanceTo(a.prev)/dt);
    a.pace+=dt*a.speed/a.spec.stride;
  }
}
function rescue(s,a){
  const t=a.age;
  if(t<1.65){
    const drop=a.type==='parasol'?.12:.23;
    a.p.y=Math.max(s.layout.floor+.16,a.from.y-drop*ease(Math.min(1,t*2.5))-.075*t);
    a.p.x=a.from.x+.05*Math.sin(t*4);
    if(t>.24 && !a.deployed){a.deployed=true;s.emit('puff',a.p)}
    return;
  }
  // Circle over a free patch on a connected edge; a removed edge may
  // return during flight. After several misses, float to the arrival lip.
  if(a.mode==='fall'){
    a.deployed=false;a.from.copy(a.p);mode(a,'return');
    if(a.failures>=3){
      a.edge=s.track.exit;a.u=0;
    } else if(!supported(a.edge) && a.edge!==s.track.entry){
      a.edge=s.track.entry;a.u=.04;
    } else if(a.edge.kind==='air'){
      a.edge=s.track.exit;a.u=0;
    } else a.u=clamp(a.u+.09,0,.98);
    return;
  }
}
function walk(s,a,dt){
  const e=a.edge;
  if(e.a>=0 && e!==s.track.exit && !supported(e)){fall(s,a);return}
  // Touch down where the fingers opened on a broad ledge, then walk
  // sideways into a free space in the queue instead of sliding in midair.
  if(a.inset){
    place(e,a.u,target);
    const step=clamp(-a.inset,-a.spec.speed*dt,a.spec.speed*dt);
    target.x+=a.inset+step;
    face(a,step,0,dt);
    if(!free(s,a,target)){a.speed=0;return}
    a.inset+=step;a.p.copy(target);a.speed=a.spec.speed;
    a.pace+=Math.abs(step)/a.spec.stride;
    return;
  }
  const left=(1-a.u)*e.length;
  let next=e.b===s.track.last?s.track.exit:choose(s,e.b,a);
  const last=e===s.track.exit;
  const slide=e.kind==='chute'||e.kind==='bank'||e.kind==='spiral';
  let speed=a.spec.speed*(1+.072*Math.sin(a.seed))*(slide?2.24:1);
  if(e.kind==='entry' && a.id%4===2) speed*=1.18;
  let room=left,behind=a.u*e.length,leader=null;
  // Reserve space across a seam too, including when two branches merge.
  for(const b of s.folk) if(b!==a && b.mode!=='done' && b.mode!=='palm' && b.mode!=='pinch'){
    const sep=a.type==='parasol'||b.type==='parasol'?.086:.077;
    // A walker already under a descending passenger has right of way.
    if(b.inset || b.hover)continue;
    let gap=Infinity;
    if(b.edge===e){
      if(b.u>a.u || b.u===a.u && b.id<a.id)gap=(b.u-a.u)*e.length-sep;
      else behind=Math.min(behind,(a.u-b.u)*e.length-sep);
    }else if(next && b.edge===next)gap=left+b.u*next.length-sep;
    else if(b.edge.b===e.b && b.id<a.id && (1-b.u)*b.edge.length<sep)gap=left-sep;
    if(gap<room){room=gap;leader=b}
  }
  let blocked=room<.00001 && room<left-.000001;
  // A stop ripples back through the line. Open hands remain platforms.
  const hand=obstruction(s,a),jam=hand||!!(blocked && leader?.jam);
  if(jam&&!a.jam && a.p.z>-.08){
    react(a,hand?'brake':'bump',s.clock,a.pack===4?.86:.53);
    s.emit(hand?'skid':'bop',a.p,a.type);
  }
  a.jam=jam;
  if(hand)blocked=true;
  // Panic never crosses an unsupported seam or reverses into a follower.
  const gag=s.clock>=a.cue&&s.clock<a.until?a.gag:null;
  const back=gag==='reverse'&&!slide&&!last;
  if(gag==='dash'||gag==='late'&&s.clock-a.cue>.76)speed*=1.82;
  if(back)speed*=1.43;
  if(gag==='freeze'||gag==='hide'||gag==='duck'||gag==='trip'||gag==='catch'||
      gag==='late'&&s.clock-a.cue<.76)blocked=true;
  if(e.kind==='flower' && !e.lit){
    if(a.type==='glow'||s.lit || a.wait>2){e.lit=true;s.lit=true;s.emit('chime',a.p)}
    else if(a.u>.17) blocked=true;
  }
  if((e.kind==='seesaw'||e.kind==='flower') && a.u>.95 && e.amount<.955) blocked=true;
  if(e.kind==='flower') {
    for(const b of s.folk) if(b.edge===e && b!==a && b.mode==='walk' && b.u>a.u) speed*=.94;
  }
  // Reserve a landing before launching into a merge. A shorter branch
  // yields to a walker already descending the long route.
  if(next?.kind==='air' && left<.025){
    const landing=choose(s,next.b,a);
    if(!landing) blocked=true;
    for(const b of s.folk) if(b!==a && b.mode!=='done' && b.mode!=='pinch' && b.mode!=='palm'){
      if(b.edge===next || b.edge===landing && b.u*b.edge.length<.09) blocked=true;
      if(b.edge.b===next.b && b.edge!==next && (1-b.u)*b.edge.length<.35) blocked=true;
    }
  }
  if(next?.kind==='flower'){
    if(next.amount>.045) blocked=blocked||left<.085;
    for(const b of s.folk) if(b.edge===next && b!==a && b.mode==='walk' && left<.083) blocked=true;
  }
  if(e.kind==='spring' && a.u>.91 && !a.charged){
    if(!a.charging){a.charging=.22;s.emit('creak',a.p)}
    e.pulse=Math.min(1,a.spec.mass*.68);a.charging-=dt;
    if(a.charging<=0){a.charged=true;a.charging=0}
    else blocked=true;
  }
  if(last && s.arrived===s.folk.length-1 && a.u>.49 && !a.farewell){
    if(!a.bye){a.bye=1.28;a.wave=1.28;s.farewell=s.clock;s.emit('hello',a.p)}
    a.bye-=dt;blocked=true;if(a.bye<=0) a.farewell=true;
  }
  if(s.level===0 && e===s.track.entry){
    // Let the scout discover the drop, then draw the party to the lip.
    if(a.id && s.clock<.79+a.id*.073)blocked=true;
    // Leave room for the planted foot behind the deck bevel.
    if(!a.id && !next && left<.011)blocked=true;
    if(!a.id && next && left<.012 && !a.tested){
      a.test+=dt;
      if(a.test>=tapTime && !a.tapped){
        a.tapped=true;next.pulse=1;s.emit('test',next.start);
        for(const b of s.folk)if(b.id && b.mode==='walk' && b.wait>.05)
          b.cheerAt=s.clock+.09+b.id*.157;
      }
      if(a.test<testEnd)blocked=true;
      else {a.tested=true;a.test=0}
    }
    if(!next){a.test=0;a.tapped=false}
  }
  if(!next && !last && left<.004) blocked=true;
  if(e.kind==='hand' && e.assist) speed*=.82;
  if(blocked){
    a.wait+=dt;speed=0;
    const gap=s.track.gap;
    if(!next && gap?.a===e.b && !gap.assist && a.wait>2.2 && !a.invited){
      a.invited=true;a.wave=.8;s.emit('hello',a.p);
    }
    if(a.wait>16 && !next && gap?.a===e.b && !s.palms.some(h=>h.seen&&h.p.distanceTo(gap.center)<.23)){
      gap.assist=true;s.emit('chime',gap.center);
    }
  } else a.wait=0;
  const before=a.speed;
  a.speed+=(speed-a.speed)*Math.min(1,dt*12);
  a.lean+=(clamp((a.speed-before)/dt*.13,-.15,.19)-a.lean)*dt*8;
  const step=back&&!jam?-Math.min(Math.max(0,behind-.004),speed*dt):
    blocked?0:Math.min(Math.max(0,room),a.speed*dt);
  if(back)a.speed=Math.abs(step)/dt;
  a.u=Math.min(1,a.u+step/e.length);
  const beat=Math.floor(a.pace*2);
  a.pace+=Math.abs(step)/a.spec.stride;
  if(beat!==Math.floor(a.pace*2) && a.p.z>-.12 && !slide)
    s.emit(e.kind==='entry'?'moss':'step',a.p,a.type);
  place(e,a.u,a.p);
  place(e,a.u+.023,ahead);
  if(e.kind==='entry' && a.id){
    const x=(a.id%2?1:-1)*(.024+.009*Math.sin(a.seed));
    a.p.x+=x*ease((1-a.u)*13);
    ahead.x+=x*ease((1-a.u-.023)*13);
  }
  if(next && left<.035 && !a.test) place(next,.035,ahead);
  ahead.sub(a.p);
  if(back)ahead.negate();
  if(ahead.lengthSq()>1e-9){
    const turn=Math.atan2(ahead.x,ahead.z)-a.yaw;
    a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*16);
    a.slope=clamp(ahead.y/ahead.length(),-.72,.72);
  }
  if(last && a.u>.12) s.door=1;
  if(a.u<.99999 || blocked) return;
  if(last){
    a.enteredAt=s.world.time;mode(a,'done');
    s.arrived++;arrive(s.world,a);s.emit('hello',a.p,a.type);
    if(s.arrived===s.folk.length){
      s.world.villages[s.world.map].celebrated=true;
      s.phase='celebrate';s.emit('cheer',s.track.exit.start);
    }
  } else if(next){
    a.edge=next;a.u=0;a.wait=0;
    if(a.type==='glow'){s.lit=true;next.lit=true}
    if(next.kind==='air'){mode(a,'flight');s.emit('bounce',a.p,a.type)}
    if(next.kind==='chute'||next.kind==='spiral') s.emit('slide',a.p);
  }
}
function updateActor(s,a,dt){
  if(a.mode==='done'||a.mode==='bird'||a.mode==='pinch'||a.mode==='ride') return;
  if(a.cheerAt && s.clock>=a.cheerAt){
    a.cheerAt=0;a.notice=s.clock;if(a.id%3===1||s.level)a.wave=.49+.11*Math.sin(a.seed);
  }
  a.age+=dt;a.squash*=Math.exp(-dt*10);a.wave=Math.max(0,a.wave-dt);a.lock-=dt;
  a.prev.copy(a.p);
  switch(a.mode){
    case 'walk': walk(s,a,dt);break;
    case 'palm': carry(s,a,dt);return;
    case 'transfer':
    case 'return': {
      const r=a.mode==='return',t=clamp(a.age/(r?1.55:a.duration),0,1);
      if(!r && a.edge.a>=0 && a.edge!==s.track.exit && !supported(a.edge)){fall(s,a);break}
      place(a.edge,a.u,target);
      target.x+=a.inset;
      // Keep the rear foot on the moving palm through toe-off. Once
      // airborne, withdrawing that hand cannot drag the traveller back.
      if(a.push){
        if(t>.24 || !a.push.open || a.push.jumped)a.push=null;
        else palmPoint(a.push,a.px,a.pz,a.from);
      }
      const step=r||a.released?t:clamp((t-.24)/.76,0,1);
      a.p.lerpVectors(a.from,target,ease(step));
      if(a.released)a.p.y=a.from.y+(target.y-a.from.y)*t*t;
      else a.p.y+=(r?.25:Math.min(.019,a.from.distanceTo(target)*.17))*Math.sin(Math.PI*step);
      if(!r){
        a.speed=a.push?0:Math.min(.24,a.p.distanceTo(a.prev)/dt);
        a.pace+=a.speed*dt/a.spec.stride;
      }
      if(a.hover){
        a.p.y+=ease(t*2)*(.089+.007*Math.sin(a.age*21));
        if(t===1 && free(s,a,target)){
          a.from.copy(a.p);a.hover=false;a.age=0;a.duration=.19;
        }else if(!a.released && a.age>2.5)fall(s,a);
      }else if(t===1){
        if(free(s,a,target))land(s,a,a.edge,a.u);
        else if(r&&a.age>2.5){a.edge=s.track.exit;a.u=.25;a.from.copy(a.p);a.age=0}
        else if(!r){a.mark.copy(target);a.hover=true}
      }
      break;
    }
    case 'fall': rescue(s,a);break;
    case 'flight': {
      const glide=a.type==='parasol',t=Math.min(1,a.age/(glide?1.48:.83));
      a.u=t;place(a.edge,t,a.p);
      a.p.y+=4*t*(1-t)*(glide?.13:.265/a.spec.mass);
      if(t===1){
        const n=choose(s,a.edge.b,a);
        if(n && free(s,a,a.p)) land(s,a,n,0);
        else fall(s,a);
      }
      break;
    }
  }
  // Once a step-off starts, the supporting hand cannot recapture the
  // same feet on their way to the board.
  if(a.mode==='transfer' || a.mode==='done' || a.lock>0 || a.mode==='walk' && (a.p.z<0 || a.edge===s.track.exit)) return;
  for(const h of s.palms){
    // A waiting traveller can hop sideways onto a deliberately offered
    // palm. A pass over a moving line should never sweep up the queue.
    if(catches(h,a.prev,a.p) || h.open && h.seen && a.mode==='walk' && a.wait>.17 &&
      h.p.distanceTo(a.p)<.134 && h.p.y<a.p.y+.025 && h.p.y>a.p.y-.082 &&
      h.p.z>a.p.z-.018 && h.velocity.lengthSq()<.12){
      if(board(s,a,h)) break;
    }
  }
}

function tick(s,dt){
  weather(s.world,dt);advanceLight(s,dt);
  const old=s.clock;s.clock+=dt;
  if(s.phase==='celebrate'){
    s.cheer+=dt;
    s.door=Math.max(0,s.door-dt*.66);
    if(s.cheer>=celebration) start(s,nextLevel(s.level));
    return;
  }
  const delay=readyTime(s.level);
  if(!s.level && old<2.91 && s.clock>=2.91 && s.folk[0].wait>0){
    s.folk[0].wave=.59;s.emit('hello',s.folk[0].p);
  }
  const call=delay-(s.level===0?.66:.94);
  if(old<call && s.clock>=call) s.emit('call',s.track.exit.start);
  if(s.clock>delay){
    s.phase='crossing';
    for(const h of s.palms)pick(s,h);
    if(s.track.chain)link(s,dt);
    else if(s.track.fern)unroll(s,dt);
    else if(s.track.draw)draw(s,dt);
    else if(s.track.boat)sail(s,dt);
    else if(s.track.wheels)spin(s,dt);
    else if(s.track.scales)weigh(s,dt);
    else if(s.track.vine)swing(s,dt);
    else if(s.track.sleeper)tickle(s,dt);
    else construct(s,dt);
    for(const h of s.palms)ferry(s,h,dt);
    if(s.clock>s.nextHint){
      s.nextHint+=5;
      for(const p of s.track.chain?.pieces??s.track.pieces) if(p.home){s.emit('rustle',p.pos);s.folk[0].wave=1;break}
    }
  }
  s.door=Math.max(0,s.door-dt*.66);
  s.gateCool-=dt;
  for(const e of s.track.edges) if(e.kind==='gate' && e.piece && s.gateCool<=0){
    for(const h of s.palms) if(h.seen && !h.grip && h.tip.distanceTo(e.end)<.16 && h.velocity.length()>.045){
      s.gate=!s.gate;s.gateCool=.7;s.emit('snap',e.end);break;
    }
  }
  mechanisms(s,dt);
  for(const a of s.folk) updateActor(s,a,dt);
  if(s.def.bird) visit(s,dt,fall);
}
export function advance(s,dt,hands=empty,touches=empty){
  if(s.phase==='disposed') return;
  dt=clamp(dt,0,.075);
  for(const h of s.palms) read(h,hands,touches,s.layout.glassZ,dt);
  s.residue+=dt;
  while(s.residue>=1/90){
    tick(s,1/90);s.residue-=1/90;
    for(const h of s.palms) {h.press=false;h.prev.copy(h.p);h.prevN.copy(h.n)}
  }
}
