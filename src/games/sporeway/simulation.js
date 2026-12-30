import { V,clamp,ease } from './layout.js';
import { levels,species } from './levels.js';
import { graph,choose,mechanisms,sample,supported } from './track.js';
import { palms,read,construct,catches,palmPoint } from './hands.js';
import { visit } from './visitor.js';

const ahead=V(),tmp=V(),target=V();
const spots=[[-.027,.043],[.03,-.012],[-.033,-.056]];
const empty=[];
function actor(id,type,entry){
  const u=.58-id*.086/entry.length;
  const p=entry.start.clone().lerp(entry.end,u);
  return {id,type,spec:species[type],edge:entry,u,mode:'walk',p,prev:p.clone(),from:p.clone(),
    age:0,wait:0,speed:0,pace:0,yaw:0,lean:0,slope:0,squash:0,hand:null,
    spot:0,seed:id*2.399,lock:0,wave:0,failures:0};
}
export function start(s,index){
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
    phase:'opening',cheer:0,nextHint:7,door:0,lit:false});
  for(const h of s.palms) h.held=null;
}
export function simulation(layout,emit=()=>{},index=0){
  const s={layout,emit,palms:palms(),eye:layout.eye.clone(),residue:0};
  start(s,index);
  return s;
}
function place(e,u,out){
  if(e.kind==='entry'||e.kind==='exit') return out.lerpVectors(e.start,e.end,u);
  sample(e,u,out);
  if(e.temporary && !e.piece) out.add(e.temporary.pos).sub(e.center);
  return out;
}
function mode(a,name){a.mode=name;a.age=0;a.wait=0}
export function fall(s,a){
  mode(a,'fall');a.from.copy(a.p);a.lock=.12;a.speed=0;a.hand=null;a.failures++;
  s.emit('surprise',a.p);
}
function land(s,a,e,u){
  a.edge=e;a.u=u;a.hand=null;a.lock=.46;a.squash=.7*a.spec.mass;
  mode(a,'walk');s.emit('land',a.p,a.type);
}
function free(s,a,p){
  for(const b of s.folk) if(b!==a && b.mode==='walk' && b.p.distanceToSquared(p)<.005) return false;
  return true;
}
export function board(s,a,h){
  for(let k=0;k<spots.length;k++){
    let busy=false;
    for(const b of s.folk) if(b.hand===h && b.spot===k) busy=true;
    if(busy) continue;
    a.spot=k;a.hand=h;a.speed=0;a.from.copy(a.p);a.squash=.9;a.slide=0;
    mode(a,'palm');s.emit('palm',h.p,a.type);
    return true;
  }
  return false;
}
// Short walks from a palm to any nearby usable surface (including the
// destination). Project onto the arc, not the straight line between sockets.
function stepOff(s,a){
  let edge,u,best=.164;
  const {track}=s;
  for(let i=-1;i<track.edges.length;i++){
    const e=i<0?track.exit:track.edges[i];
    if(e.gap||e.roof||e.kind!=='exit'&&!supported(e)) continue;
    for(let k=0;k<=24;k++){
      const t=k/24;
      place(e,t,tmp);
      if(tmp.z<a.p.z-.055 || tmp.z<a.p.z+.016 && e===a.edge) continue;
      const d=tmp.distanceTo(a.p)-.25*(tmp.z-a.p.z);
      if(d<best && Math.abs(tmp.y-a.p.y)<.095 && free(s,a,tmp)){
        best=d;edge=e;u=t;
      }
    }
  }
  if(!edge) return false;
  a.from.copy(a.p);a.edge=edge;a.u=u;a.hand=null;mode(a,'transfer');return true;
}
function carry(s,a,dt){
  const h=a.hand;
  if(h.lost>.14 || h.grip || h.jumped){fall(s,a);return}
  if(!h.seen) return;
  const [x,z]=spots[a.spot];
  if(h.n.y<.69) a.slide+=dt*(1-h.n.y)*.39;
  palmPoint(h,x,z,target);
  target.x+=h.n.x*a.slide;target.z+=h.n.z*a.slide;target.y-=a.slide*h.n.y;
  a.p.lerpVectors(a.from,target,ease(a.age/.16));
  a.lean=clamp(-h.acc.z*.038,-.2,.2);
  a.yaw+=(Math.atan2(s.eye.x-a.p.x,s.eye.z-a.p.z)-a.yaw)*dt*5;
  if(a.age>.43 && stepOff(s,a)) return;
  for(const other of s.palms) if(other!==h && other.open && a.age>.36 &&
      other.p.z>h.p.z+.065 && other.p.distanceTo(a.p)<.19 && board(s,a,other)) return;
  if(a.slide>.081 || h.n.y<.14) fall(s,a);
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
  const left=(1-a.u)*e.length;
  let next=e.b===s.track.last?s.track.exit:choose(s,e.b,a);
  const last=e===s.track.exit;
  const slide=e.kind==='chute'||e.kind==='bank'||e.kind==='spiral';
  let speed=a.spec.speed*(1+.072*Math.sin(a.seed))*(slide?2.24:1);
  if(e.kind==='entry' && a.id%4===2) speed*=1.18;
  let room=left;
  // Reserve space across a seam too, including when two branches merge.
  for(const b of s.folk) if(b!==a && b.mode!=='done' && b.mode!=='palm'){
    const sep=a.type==='parasol'||b.type==='parasol'?.086:.077;
    if(b.edge===e && (b.u>a.u || b.u===a.u && b.id<a.id))
      room=Math.min(room,(b.u-a.u)*e.length-sep);
    else if(next && b.edge===next) room=Math.min(room,left+b.u*next.length-sep);
    else if(b.edge.b===e.b && b.edge!==e && b.id<a.id && (1-b.u)*b.edge.length<sep)
      room=Math.min(room,left-sep);
  }
  let blocked=room<.00001 && room<left-.000001;
  for(const h of s.palms) if(h.seen && !h.grip && !h.open && h.tip.distanceTo(a.p)<.085) blocked=true;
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
    for(const b of s.folk) if(b!==a && b.mode!=='done'){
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
    if(!a.bye){a.bye=1.28;a.wave=1.28;s.emit('hello',a.p)}
    a.bye-=dt;blocked=true;if(a.bye<=0) a.farewell=true;
  }
  if(!next && !last && left<.004) blocked=true;
  if(e.kind==='hand' && e.assist) speed*=.82;
  if(blocked){
    a.wait+=dt;speed=0;
    const gap=s.track.gap;
    if(a.wait>6 && !next && gap?.a===e.b){
      gap.assist=true;s.emit('chime',gap.center);
    }
  } else a.wait=0;
  const before=a.speed;
  a.speed+=(speed-a.speed)*Math.min(1,dt*12);
  a.lean+=(clamp((a.speed-before)/dt*.13,-.15,.19)-a.lean)*dt*8;
  const step=blocked?0:Math.min(Math.max(0,room),a.speed*dt);
  a.u=Math.min(1,a.u+step/e.length);
  const beat=Math.floor(a.pace*2);
  a.pace+=step/a.spec.stride;
  if(beat!==Math.floor(a.pace*2) && a.p.z>-.12 && !slide)
    s.emit(e.kind==='entry'?'moss':'step',a.p,a.type);
  place(e,a.u,a.p);
  place(e,a.u+.023,ahead);
  if(next && left<.035) place(next,.035,ahead);
  ahead.sub(a.p);
  if(ahead.lengthSq()>1e-9){
    const turn=Math.atan2(ahead.x,ahead.z)-a.yaw;
    a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*16);
    a.slope=clamp(ahead.y/ahead.length(),-.72,.72);
  }
  if(last && a.u>.12) s.door=1;
  if(a.u<.99999 || blocked) return;
  if(last){
    mode(a,'done');s.arrived++;s.emit('hello',a.p,a.type);
    if(s.arrived===s.folk.length){s.phase='celebrate';s.emit('cheer',s.track.exit.start)}
  } else if(next){
    a.edge=next;a.u=0;a.wait=0;
    if(a.type==='glow'){s.lit=true;next.lit=true}
    if(next.kind==='air'){mode(a,'flight');s.emit('bounce',a.p,a.type)}
    if(next.kind==='chute'||next.kind==='spiral') s.emit('slide',a.p);
  }
}
function updateActor(s,a,dt){
  if(a.mode==='done'||a.mode==='bird') return;
  a.age+=dt;a.squash*=Math.exp(-dt*10);a.wave=Math.max(0,a.wave-dt);a.lock-=dt;
  a.prev.copy(a.p);
  switch(a.mode){
    case 'walk': walk(s,a,dt);break;
    case 'palm': carry(s,a,dt);return;
    case 'transfer':
    case 'return': {
      const r=a.mode==='return',t=clamp(a.age/(r?1.55:.42),0,1);
      place(a.edge,a.u,target);
      a.p.lerpVectors(a.from,target,ease(t));
      a.p.y+=(r?.25:.036)*Math.sin(Math.PI*t);
      if(t===1 && free(s,a,a.p)) land(s,a,a.edge,a.u);
      else if(t===1 && a.age>2.5){a.edge=s.track.exit;a.u=.25;a.from.copy(a.p);a.age=0}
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
    if(catches(h,a.prev,a.p) || h.open && h.seen && a.wait>.05 &&
      h.p.distanceTo(a.p)<.134 && h.p.y<a.p.y+.035 && h.p.z>a.p.z){
      if(board(s,a,h)) break;
    }
  }
}

function tick(s,dt){
  const old=s.clock;s.clock+=dt;
  if(s.phase==='celebrate'){
    s.cheer+=dt;
    if(s.cheer>3.2) start(s,s.level===levels.length-1?7:s.level+1);
    return;
  }
  const delay=s.level===0?3.25:.54;
  if(old<delay-.42 && s.clock>=delay-.42) s.emit('call',s.track.exit.start);
  if(s.clock>delay){
    s.phase='crossing';
    construct(s,dt);
    if(s.clock>s.nextHint){
      s.nextHint+=5;
      for(const p of s.track.pieces) if(p.home){s.emit('rustle',p.pos);s.folk[0].wave=1;break}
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
