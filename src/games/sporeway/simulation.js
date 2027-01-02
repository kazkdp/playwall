import { playRow } from './together.js';
import { advanceLight } from './daylight.js';
import { V,clamp,ease } from './layout.js';
import { crossing,species } from './levels.js';
import { graph,choose,readyTime,tapTime,testEnd,mechanisms,supported } from './track.js';
import { hopIn } from './boat.js';
import { palms,read,construct,catches,palmPoint } from './hands.js';
import { landscape,mapFor,visitor,weather } from './landscape.js';
import { squeeze,passes,mingle,vacate,center,shape,height } from './berths.js';
import { journey,embark,docksFor,safe } from './journey.js';
import { obstruction,react } from './reactions.js';
import { arrival,trip,claim,saved } from './incidents.js';
import { adrift } from './trouble.js';
import { findLanding,free,isPath,perchPoint,place } from './landing.js';

const ahead=V(),tmp=V(),target=V();
const foot=V(),rim=V();
const empty=[];
function actor(id,type,entry){
  // Roll once per trip. The visual load never changes the puzzle mass.
  const roll=Math.random(),pack=roll<.35?0:roll<.60?1:roll<.75?2:roll<.90?3:4;
  const cap=type==='chanterelle'?.073:type==='puff'?.052:type==='parasol'?.069:.061;
  const p=entry.start.clone();
  return {id,type,pack,cap,mark:V(),jam:false,spec:species[type],edge:entry,u:0,mode:'aboard',p,prev:p.clone(),from:p.clone(),
    age:0,wait:0,speed:0,pace:0,yaw:0,lean:0,slope:0,squash:0,hand:null,
    inset:0,released:false,px:0,pz:0,balance:0,test:0,seed:id*2.399,lock:0,wave:0,failures:0};
}
// The next graph can be built before the next ship, without advancing
// the village clock or touching either hand.
export function prepare(s,index){
  const layout={...s.survey,trip:index};
  layout.dock=shape(layout);
  const def=crossing(index),track=graph(layout,def);
  track.gap=track.edges.find(edge=>edge.kind==='hand');
  docksFor(layout,track);
  return {def,layout,track,level:index};
}
// Explicit jumps are for tests. Normal play always uses the completed trip.
export function start(s,index){
  if(index!==undefined){s.trip=index;s.save=undefined}
  const trip=index=s.trip;
  const plan=s.upcoming?.level===index?s.upcoming:prepare(s,index);
  const {def,track}=plan;
  s.upcoming=null;s.layout=plan.layout;
  s.view=trip%12;
  s.deep=s.view>=6;
  const world=s.world;
  world.map=mapFor(trip);
  const village=world.villages[world.map];
  world.light.homes=Math.min(12,village.count);
  world.light.festival=+village.celebrated;
  const folk=Array.from({length:def.count},(_,i)=>actor(i,def.cast[i%def.cast.length],track.entry));
  const rare=visitor(trip,village);
  if(rare){folk[2].rare=rare;folk[2].pack=0}
  track.sway={x:0,y:0,z0:s.layout.sill,span:s.layout.span};
  for(const e of track.edges)e.sway=track.sway;
  Object.assign(s,{def,level:index,track,folk,shuffled:false,clock:0,arrived:0,
    cheer:0,nextHint:7,door:0});
  s.trouble=arrival(s,index);
  if(track.row.length>1)for(const part of track.row){
    const t=part.track;
    t.entry??=track.entry;t.exit??=track.exit;
    part.scene=Object.assign(Object.create(s),{track:t,palms:[]});
  }
  embark(s);
  advanceLight(s,0);
  for(const h of s.palms) h.owner=h.held=h.passenger=null;
}
export function simulation(layout,emit=()=>{},trip=0,{world=landscape(),save,requested}={}){
  const s={trip,survey:layout,layout,emit,world,save,requested,palms:palms(),eye:layout.eye.clone(),residue:0};
  start(s);
  return s;
}
function mode(a,name){if(a.roam)vacate(a);a.spot=null;a.mode=name;a.age=0;a.wait=0;a.hover=a.crowded=false;a.released=false;if(name!=='walk')a.inset=0}
export function fall(s,a){
  a.push=a.drop=a.focus=a.gag=null;a.jam=false;a.lean=a.slope=0;
  mode(a,'fall');a.from.copy(a.p);a.lock=.04;a.speed=0;a.hand=null;a.failures++;
  s.emit('surprise',a.p);
}
function land(s,a,e,u){
  // A returning parachute can land behind the gangplank queue too.
  if(e===s.track.entry&&a.mode==='return')s.shuffled=true;
  a.edge=e;a.u=u;a.hand=null;a.lock=.46;a.squash=.7*a.spec.mass;
  a.deployed=false;a.jam=false;a.lean=0;
  mode(a,'walk');
  // Hand drops can land level with a waiting pair. Rejoin by way of
  // a reserved side seat instead of squeezing into the same queue slot.
  if(e===s.track.entry&&s.shuffled&&s.folk.some(b=>b!==a&&b.mode==='walk'&&b.edge===e)){
    a.roam=true;a.inset=0;
  }
  react(a,'balance',s.clock,.46);s.emit('land',a.p,a.type);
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
  const caught=a.mode==='fall'||a.mode==='return'||a.mode==='pinch';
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
    if(a.mode==='done'||a.mode==='aboard'||a.mode==='plank'||a.p.z>s.layout.depth)continue;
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

// Come down on whatever `findLanding` chose. False if nothing is below.
function touchDown(s,a){
  const to=a.drop;
  if(!to)return false;
  a.drop=null;a.push=a.destination=a.gag=null;a.balance=a.lean=a.slope=0;a.hand=null;
  if(to.kind==='seat'){
    hopIn(s,a,to.seat);a.spot=null;
    if(to.on.edge)a.edge=to.on.edge;
    return true;
  }
  a.from.copy(a.p);
  a.duration=clamp(Math.sqrt(Math.max(0,a.p.y-a.mark.y)/2.6),.12,.78);
  // The hand that let go is still right below. It may not catch again yet.
  mode(a,'transfer');a.released=true;a.lock=.22;
  if(isPath(to)){
    if(to===s.track.entry)s.shuffled=true;
    a.edge=to;a.u=a.dropU;
    if(to===s.track.entry||to===s.track.exit)a.inset=a.mark.x-(to===s.track.entry?center(s.layout,s.layout.sill-a.mark.z):s.layout.x);
    a.hover=!free(s,a,a.mark);
  }else a.spot=to;
  return true;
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
    target.z=clamp(target.z,s.track.entry.end.z-s.layout.roomLength,s.layout.depth);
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
  if(!touchDown(s,a))fall(s,a);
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
    if(e.gap||e.kind!=='exit'&&!supported(e)) continue;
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
    // Anything solid on the way down ends the fall there.
    if(t>.03){
      findLanding(s,a);
      if(touchDown(s,a)){a.failures--;return}
    }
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
    } else a.u=clamp(a.u+.09,0,.98);
    return;
  }
}
// Stand where there is no way on: wobble, wave for a lift, and after a while
// float back to the queue. A path finished under their feet takes them along.
const patience=9;
function perch(s,a){
  const on=a.spot;
  mode(a,'perch');a.spot=on;a.speed=0;a.squash=.7*a.spec.mass;a.lock=.3;a.deployed=false;
  react(a,'balance',s.clock,.6);s.emit('land',a.p,a.type);
}
function wait(s,a,dt){
  const was=a.age-dt;
  if(!perchPoint(a.spot,a.p)){
    findLanding(s,a);
    if(!touchDown(s,a))fall(s,a);
    return;
  }
  face(a,s.eye.x-a.p.x,s.eye.z-a.p.z,dt*.6);
  for(const at of [1.2,4.4])if(was<at&&a.age>=at){a.wave=.8;s.emit('hello',a.p,a.type)}
  if(a.spot.on.kind&&supported(a.spot.on)||a.age>1&&Math.floor(a.age*2)!==Math.floor(was*2)){
    const spot=a.spot;
    findLanding(s,a);
    if(isPath(a.drop)||a.drop?.kind==='seat'){touchDown(s,a);return}
    a.drop=null;a.spot=spot;
  }
  if(a.age>patience){a.from.copy(a.p);a.edge=s.track.entry;a.u=.04;mode(a,'return');s.emit('puff',a.p)}
}
// Not in anybody's way on the path.
const aside=new Set(['done','aboard','palm','pinch','perch','hang','float','taken']);
function walk(s,a,dt){
  const e=a.edge;
  if(a.roam){
    mingle(s,a,dt);
    a.p.y=height(s.layout,s.layout.sill-a.p.z);
    return;
  }
  if(e.a>=0 && e!==s.track.exit && !supported(e)){fall(s,a);return}
  if(e===s.track.exit){if(a.age>.03)safe(s,a);return}
  // Touch down where the fingers opened on a broad ledge, then walk
  // sideways into a free space in the queue instead of sliding in midair.
  if(a.inset){
    place(e,a.u,target);
    const step=clamp(-a.inset,-a.spec.speed*dt,a.spec.speed*dt);
    target.x+=a.inset+step;
    face(a,step,0,dt);
    // Whoever is nearer the lane goes first, or two side by side would wait
    // for each other for ever.
    if(s.folk.some(b=>b!==a && b.mode==='walk' && b.p.distanceToSquared(target)<.005 &&
      ((b.roam?Math.abs(b.p.x-center(s.layout,s.layout.sill-b.p.z)):Math.abs(b.inset))-Math.abs(a.inset)||b.id-a.id)<0)&&!squeeze(s,a,dt)){a.speed=0;return}
    a.inset+=step;a.p.copy(target);a.speed=a.spec.speed;
    a.pace+=Math.abs(step)/a.spec.stride;
    return;
  }
  const left=(1-a.u)*e.length;
  const next=e.b===s.track.exit.a?s.track.exit:choose(s,e.b);
  let speed=a.spec.speed*(1+.072*Math.sin(a.seed));
  if(s.trouble&&a.gag!=='dash'&&e!==s.track.entry&&e!==s.track.exit)speed*=clamp(s.layout.span/1.45,.35,1);
  if(e.kind==='entry' && a.id%4===2) speed*=1.18;
  let room=left,behind=a.u*e.length,leader=null;
  // Reserve space across a seam too.
  for(const b of s.folk) if(b!==a && !aside.has(b.mode)){
    const sep=e===s.track.entry?.089:a.type==='parasol'||b.type==='parasol'?.086:.077;
    // A walker already under a descending passenger has right of way.
    // A returning seed has no feet in the queue until it lands. On a
    // short leaf it can otherwise block the walker it needs to move.
    if(b.inset || b.hover || b.roam || b.mode==='return')continue;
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
  if(jam&&!a.jam){
    react(a,hand?'brake':'bump',s.clock,a.pack===4?.86:.53);
    s.emit(hand?'skid':'bop',a.p,a.type);
  }
  a.jam=jam;
  if(hand||a.hold)blocked=true;
  // Nobody sets out into a storm.
  if(s.trouble?.shut && e===s.track.entry && left<.012)blocked=true;
  // Panic never crosses an unsupported seam or reverses into a follower.
  const gag=s.clock>=a.cue&&s.clock<a.until?a.gag:null;
  const back=gag==='reverse';
  if(gag==='dash'||gag==='late'&&s.clock-a.cue>.76)speed*=1.82;
  if(back)speed*=1.43;
  if(gag==='freeze'||gag==='hide'||gag==='duck'||gag==='trip'||gag==='catch'||
      gag==='late'&&s.clock-a.cue<.76)blocked=true;
  if(s.level===0 && e===s.track.entry){
    // Let the scout discover the drop, then draw the party to the lip.
    if(a.id && s.clock<.79+a.id*.073)blocked=true;
    // Leave room for the planted foot behind the deck bevel.
    if(!a.id && !next && left<.011)blocked=true;
    if(!a.id && next && left<.012 && !a.tested && s.clock<readyTime(0))blocked=true;
    if(!a.id && next && left<.012 && !a.tested && s.clock>=readyTime(0)){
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
  if(!next && left<.004) blocked=true;
  if(e.kind==='hand' && e.assist || e.kind==='rope') speed*=.82;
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
  // Finish the last stride on the socket itself. A fractional remainder
  // must not count as a landing a few microns outside the wall leaf.
  const progress=a.u+step/e.length;
  const u=progress>=.99999?1:progress;
  if((next===s.track.exit&&left<.09||e===s.track.entry)&&!passes(s,a,place(e,u,target),dt)){
    a.speed=0;return;
  }
  a.u=u;
  const beat=Math.floor(a.pace*2);
  a.pace+=Math.abs(step)/a.spec.stride;
  if(beat!==Math.floor(a.pace*2))
    s.emit(e.kind==='entry'?'moss':'step',a.p,a.type);
  place(e,a.u,a.p);
  place(e,a.u+.023,ahead);
  if(next && left<.035 && !a.test) place(next,.035,ahead);
  ahead.sub(a.p);
  if(back)ahead.negate();
  if(ahead.lengthSq()>1e-9){
    const turn=Math.atan2(ahead.x,ahead.z)-a.yaw;
    a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*16);
    a.slope=clamp(ahead.y/ahead.length(),-.72,.72);
  }
  if(a.u<1 || blocked) return;
  if(next){
    a.edge=next;a.u=0;a.wait=0;
  }
}
function updateActor(s,a,dt){
  if(a.mode==='aboard'||a.mode==='plank'||a.mode==='done'||a.mode==='taken'||a.mode==='pinch'||a.mode==='ride') return;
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
      if(a.spot){
        // Somewhere to stand, but no way on from there.
        if(!perchPoint(a.spot,target)){fall(s,a);break}
        a.p.lerpVectors(a.from,target,t);a.p.y=a.from.y+(target.y-a.from.y)*t*t;
        if(t===1)perch(s,a);
        break;
      }
      if(!r && a.edge.a>=0 && a.edge!==s.track.exit && !supported(a.edge)){fall(s,a);break}
      place(a.edge,a.u,target);
      if(r&&a.edge===s.track.entry&&!free(s,a,target)){
        // Two passengers can fall off the same palm. Bring them back to
        // separate patches on the short leaf.
        for(let i=1;i<=5;i++){
          a.edge.at(i/5,target);
          if(free(s,a,target)){a.u=i/5;break}
        }
      }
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
        if(t===1 && (free(s,a,target)||(a.crowded=a.edge===s.track.exit&&a.age>2))){
          a.from.copy(a.p);a.hover=false;a.age=0;a.duration=.19;
        }else if(a.released && a.age>.5){
          // Somebody else took the place, so come down beside them.
          findLanding(s,a);
          if(a.drop && (!isPath(a.drop) || free(s,a,a.mark)))touchDown(s,a);
          else a.drop=null;
        }else if(a.age>2.5)fall(s,a);
      }else if(t===1){
        // Home is reached even if a friend already stands on this patch of the
        // wall leaf, and in a small room somebody always does. They find a
        // place of their own from there (berths.js).
        if(free(s,a,target)||(r||a.crowded)&&a.edge===s.track.exit)land(s,a,a.edge,a.u);
        else if(r&&a.age>2.5){a.edge=s.track.exit;a.u=.25;a.from.copy(a.p);a.age=0}
        else if(!r){a.mark.copy(target);a.hover=true}
      }
      break;
    }
    case 'perch': wait(s,a,dt);break;
    case 'hang': case 'float': adrift(s,a,dt);break;
    case 'fall': rescue(s,a);break;
  }
  // Once a step-off starts, the supporting hand cannot recapture the
  // same feet on their way to the board.
  if(a.mode==='transfer' && !a.released || a.mode==='ride' || a.mode==='done' || a.lock>0 || a.mode==='walk' && a.edge===s.track.exit) return;
  for(const h of s.palms){
    // A waiting traveller can hop sideways onto a deliberately offered
    // palm. A pass over a moving line should never sweep up the queue.
    if(catches(h,a.prev,a.p) || h.open && h.seen && (a.mode==='perch' || a.mode==='hang' || a.mode==='float' || a.mode==='walk' && !a.roam && a.wait>.17) &&
      h.p.distanceTo(a.p)<.134 && h.p.y<a.p.y+.025 && h.p.y>a.p.y-.082 &&
      h.p.z>a.p.z-.018 && h.velocity.lengthSq()<.12){
      if(board(s,a,h)) break;
    }
  }
}

function tick(s,dt){
  weather(s.world,dt);advanceLight(s,dt);
  if(!journey(s,dt,start))return;
  const old=s.clock;s.clock+=dt;
  const delay=readyTime(s.level);
  if(!s.level && old<2.91 && s.clock>=2.91 && s.folk[0].wait>0){
    s.folk[0].wave=.59;s.emit('hello',s.folk[0].p);
  }
  const call=delay-(s.level===0?.66:.94);
  if(old<call && s.clock>=call) s.emit('call',s.track.exit.start);
  for(const h of s.palms){claim(s,h);pick(s,h)}
  if(s.track.row.length>1)playRow(s,dt);
  else (s.track.row[0]?.spec.play??construct)(s,dt);
  for(const h of s.palms)ferry(s,h,dt);
  if(s.clock>s.nextHint){
    s.nextHint+=5;
    for(const p of s.track.chain?.pieces??s.track.pieces) if(p.home){s.emit('rustle',p.pos);s.folk[0].wave=1;break}
  }
  for(const stand of s.track.stands){
    if(stand.seated()){
      if(stand.up===1)s.emit('rustle',stand.on);
      stand.up=Math.max(0,stand.up-dt*2);
    }else stand.up=Math.min(1,stand.up+dt*6);
  }
  mechanisms(s,dt);
  trip(s,dt,fall);
  for(const a of s.folk) updateActor(s,a,dt);
  saved(s);
}
export function advance(s,dt,hands=empty,touches=empty){
  if(s.phase==='disposed') return;
  dt=clamp(dt,0,.075);
  for(const h of s.palms) read(h,hands,touches,s.layout.glassZ,dt,s.layout.turned?s.layout.depth:0);
  s.residue+=dt;
  while(s.residue>=1/90){
    tick(s,1/90);s.residue-=1/90;
    for(const h of s.palms) {h.press=false;h.prev.copy(h.p);h.prevN.copy(h.n)}
    // Present the fully closed door once, even on a multi-tick frame.
    if(s.phase==='next')break;
  }
}
