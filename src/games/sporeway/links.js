import { V,clamp,ease } from './layout.js';

// One joint fits every piece. Each piece is a short chain of points, so rope
// drapes, a half-built bridge sways and the last joint pulls everything tight.
// Logical order runs from the departure bank. `flip` keeps the rendered
// geometry still when a player turns a piece end for end.
// The acorn hangs at CUP below the treads, clear of every foot.
export const NODES=13,HEAD=.022,CUP=.042;
const last=NODES-1,up=V(0,1,0);
const slack=1.045,HANGS=.10,DRAW=.13,taut=1.005;
const a=V(),b=V(),t=V(),axis=V(),goal=V();
const low=p=>p.flip?1:0,high=p=>p.flip?0:1;
const tip=(p,end)=>p.x[end?last:0];
const at=(p,j)=>p.x[p.flip?last-j:j];

// `kinds` lists [look, units]. `units` is the exact length of the gap. One unit
// more still reaches and hangs like a hammock.
export function chain(layout,start,end,kinds,units=kinds.length,rack=.097){
  const {floor,stageX,y,depth,sign}=layout;
  const pitch=Math.min(.24,depth*.19);
  const pieces=kinds.map((entry,i)=>{
    const [kind,size]=[].concat(entry,1),piece=(end.z-start.z)*size/units;
    const base=V(stageX,Math.max(floor+.15,y-.225),depth/2+rack+(i-(kinds.length-1)/2)*pitch);
    // Draped across its own stump, both ends hanging.
    const rest=Array.from({length:NODES},(_,j)=>{
      const s=(j/last-.5)*piece,over=Math.max(0,Math.abs(s)-.07);
      return V(base.x-sign*s,base.y-1.5*over*over,base.z);
    });
    return {kind,i,size,length:piece,free:0,strain:0,base,rest,pos:base.clone(),flip:false,held:0,home:true,focus:0,recover:false,
      restScale:1,x:rest.map(v=>v.clone()),prev:rest.map(v=>v.clone()),side:rest.map(()=>V(0,0,-1)),
      link:[null,null],spin:[0,0],open:[0,0],heading:-sign*Math.PI/2,turned:0,from:0,wave:9,sliding:false};
  });
  const c={pieces,units,tight:slack,near:{peg:true,p:start.clone(),link:null},far:{peg:true,p:end.clone(),link:null},
    clicks:0,joined:false,closed:false,closedAt:0,hum:0,lean:null,time:0};
  // The cord hangs from the wall end of the working span, facing in.
  const bank=end,out=-1;
  const eyelet=V(bank.x-sign*.10,bank.y-.012,bank.z+out*.022),rest=eyelet.clone().add(V(0,-HANGS,out*.012));
  c.cord={eyelet,rest,out,pos:rest.clone(),vel:V(),held:0,recover:false,pull:0,focus:0,wave:9,tick:0};
  for(let i=0;i<4;i++)for(const p of pieces)frame(p,1);
  return c;
}

// Pieces from the low end to the high end of whatever `p` is joined to.
export function component(p){
  const out=[];
  let q=p;
  for(let n;(n=q.link[low(q)]) && !n.peg;)q=n.p;
  for(;q;){out.push(q);const n=q.link[high(q)];q=n&&!n.peg?n.p:null}
  return out;
}
const measure=g=>g.reduce((n,p)=>n+p.length,0),count=g=>g.reduce((n,p)=>n+p.size,0);
const bottom=c=>c[0].link[low(c[0])],top=c=>c.at(-1).link[high(c.at(-1))];

function frame(p,k){
  for(let j=0;j<NODES;j++){
    t.subVectors(p.x[Math.min(last,j+1)],p.x[Math.max(0,j-1)]);
    if(t.lengthSq()<1e-10)continue;
    t.normalize();
    const s=p.side[j];
    // Keep treads level. A piece hanging straight down keeps its last roll.
    a.crossVectors(up,t);
    const flat=a.length();
    if(flat>.12){
      a.divideScalar(flat);
      if(a.dot(s)<-.9)s.addScaledVector(up,.2);
      s.lerp(a,k*flat);
    }
    s.addScaledVector(t,-s.dot(t));
    if(s.lengthSq()<1e-6)s.copy(a);
    s.normalize();
  }
}

// Heights of the walking surface above the centre line. Beetle shells dome.
const stiff=new Set(['shell','log','bloom']);
export const shells=4,shellSpan=length=>length-.02;
const dome=(z,length)=>{
  const w=shellSpan(length)/shells,d=clamp((z-.01)/w,0,shells-.001);
  const q=clamp((d-Math.floor(d)-.5)*2/1.12,-1,1);
  return -.014+.03*Math.sqrt(1-q*q);
};
export function sampleLink(e,u,out){
  const p=e.link,f=clamp(u,0,1)*last,j=Math.min(last-1,Math.floor(f));
  out.lerpVectors(at(p,j),at(p,j+1),f-j);
  if(p.kind==='shell')out.y+=dome(u*.9999*p.length,p.length)*ease(u*14)*ease((1-u)*14);
  return out;
}

function distance(p,j,point,skin){
  a.subVectors(p.x[j+1],p.x[j]);
  const k=clamp(b.subVectors(point,p.x[j]).dot(a)/(a.lengthSq()||1),0,1);
  b.addScaledVector(a,-k);
  const s=p.side[j],x=Math.abs(b.dot(s)),n=t.crossVectors(a,s).normalize().dot(b);
  b.addScaledVector(s,-b.dot(s)).addScaledVector(t,-n);
  return Math.hypot(Math.max(0,x-.056),Math.max(0,n-.016,-.05-n),b.length())-skin;
}
function grab(s,c,h){
  let best=0,node=0,found;
  const skin=h.contact===h.pinch?.024:.034;
  for(const p of c.pieces)for(let j=0;j<last;j++){
    const d=distance(p,j,h.contact,skin);
    if(d<best){best=d;found=p;node=h.contact.distanceToSquared(p.x[j])<h.contact.distanceToSquared(p.x[j+1])?j:j+1}
  }
  if(!found)return;
  h.held=found;h.node=node;found.held|=h.bit;
  h.offset.subVectors(found.x[node],h.contact);h.grasp=Math.max(.02,h.offset.length());h.origin.copy(h.contact);
  h.buzz?.(.08,18);s.emit('rustle',h.contact);
}
function drop(h){
  h.held.held&=~h.bit;h.held=null;
}
function rebase(s,parts){
  for(const h of s.palms)if(h.held&&parts.includes(h.held))h.offset.subVectors(h.held.x[h.node],h.contact);
}

// Ends that could meet: a high end and a low end, or an end and its bank.
export function sockets(c){
  const out=[],groups=[];
  for(const p of c.pieces)if(!groups.some(g=>g.includes(p)))groups.push(component(p));
  for(const g of groups){
    const first=g[0],end=g.at(-1),ready=g.some(p=>p.held&&!p.home);
    if(g.some(p=>p.free>0))continue;
    const reaches=(...parts)=>parts.reduce((n,p)=>n+count(p),0)>=c.units&&parts.reduce((n,p)=>n+count(p),0)<=c.units+1;
    if(ready&&!bottom(g)&&!c.near.link&&(!top(g)||reaches(g)))out.push({from:first,end:low(first),to:c.near});
    if(ready&&!top(g)&&!c.far.link&&(!bottom(g)||reaches(g)))out.push({from:end,end:high(end),to:c.far});
    if(top(g))continue;
    for(const f of groups){
      if(f===g||bottom(f)||f[0].home||end.home&&!ready||f.some(p=>p.free>0))continue;
      if(bottom(g)&&top(f)&&!reaches(g,f))continue;
      if(ready||f.some(p=>p.held&&!p.home))
        out.push({from:end,end:high(end),to:{p:f[0],end:low(f[0])}});
    }
  }
  return out;
}
export const socketPoint=q=>q.peg?q.p:tip(q.p,q.end);

function join(s,q){
  const c=s.track.chain,{from,end,to}=q;
  const p=tip(from,end);
  if(to.peg){to.link={p:from,end};from.link[end]=to;p.copy(to.p)}
  else{
    p.lerp(tip(to.p,to.end),.5);tip(to.p,to.end).copy(p);
    from.link[end]={p:to.p,end:to.end};to.p.link[to.end]={p:from,end};to.p.spin[to.end]=1;
    to.p.home=false;
  }
  from.spin[end]=1;from.home=false;
  const parts=component(from);
  // The light leaves the joint and runs both ways through every piece.
  let z=0,joint=0;
  for(const v of parts){
    if(v===from)joint=z+(end===high(v)?v.length:0);
    z+=v.length;
  }
  z=0;
  for(const v of parts){
    v.wave=0;v.from=(joint-z-v.length/2)*(v.flip?-1:1);z+=v.length;
  }
  rebase(s,parts);
  for(const h of s.palms)if(h.held&&parts.includes(h.held))h.buzz?.(.6,48);
  s.emit('click',p,c.clicks++);
  if(bottom(parts)&&top(parts)){
    c.joined=true;s.emit('lean',c.cord.pos);
    // Release the seated ends. Pulling one back off needs a fresh grip.
    for(const h of s.palms)if(parts.includes(h.held))drop(h);
  }
}
// The cord is all the way out, so the bridge is as tight as it gets.
function tighten(s){
  const c=s.track.chain,parts=component(c.near.link.p);
  c.closed=true;c.closedAt=c.time;c.cord.wave=0;
  parts.forEach((v,i)=>{
    const e=s.track.edges[i];
    e.link=v;e.length=e.arc=v.length*taut;e.start=at(v,0);e.end=at(v,last);
    e.b=i===parts.length-1?s.track.last:i+1;
    // One light runs the whole way over, piece after piece.
    v.wave=-.14*i;v.from=v.flip?v.length/2:-v.length/2;
  });
  s.emit('click',c.cord.pos,3);s.emit('tight',parts[1]?.x[6]??parts[0].x[6]);
}
function haul(s,dt){
  const c=s.track.chain,k=c.cord;k.wave+=dt;
  let hand=null;
  for(const h of s.palms){
    if(h.held===k&&(!h.grip||h.lost>.14)){k.held&=~h.bit;h.held=null}
    if(h.seen&&h.press&&!h.held&&!h.passenger&&!h.locked&&!c.closed&&h.contact.distanceTo(k.pos)<.055){
      h.held=k;k.held|=h.bit;h.offset.subVectors(k.pos,h.contact).clampLength(0,.02);h.buzz?.(.1,20);s.emit('rustle',k.pos);
    }
    if(h.held===k)hand=h;
  }
  k.focus+=((hand?1:0)-k.focus)*(1-Math.exp(-dt*8));
  // It gives a few centimetres before the span is whole, and no more.
  const most=HANGS+(c.joined?DRAW:.03);
  if(hand?.seen){
    a.addVectors(hand.contact,hand.offset).sub(k.eyelet);
    a.clampLength(HANGS*.5,most);a.add(k.eyelet);k.pos.lerp(a,1-Math.exp(-dt*26));k.vel.setScalar(0);
  }else{
    // Made fast, it hangs out at its full length.
    a.copy(k.rest);if(c.closed)a.y-=DRAW;
    a.sub(k.pos).multiplyScalar(70).addScaledVector(k.vel,-7);
    k.pos.addScaledVector(k.vel.addScaledVector(a,dt),dt);
  }
  k.pull=c.closed?1:c.joined?clamp((k.pos.distanceTo(k.eyelet)-HANGS)/DRAW,0,1):0;
  const tick=Math.floor(k.pull*6);
  if(tick>k.tick){s.emit('creak',k.eyelet);hand?.buzz?.(.15+.05*tick,16)}k.tick=tick;
  if(c.joined&&!c.closed&&k.pull>.94){if(hand){hand.held=null;hand.press=false;k.held=0;hand.buzz?.(.6,48)}tighten(s)}
}

// A soft pose, never a rigid one. Verlet carries the wobble around it.
function pull(parts,c,k,hold){
  const all=measure(parts)*c.tight;
  let from=0;
  for(const p of parts){
    const h=p.length/last*c.tight;
    for(let j=0;j<NODES;j++){
      hold(from+j*h,all,goal);
      at(p,j).lerp(goal,k);
    }
    from+=last*h;
  }
}
function reachOut(c,root,dir,q,out){
  const span=c.far.p.z-c.near.p.z,over=Math.max(0,q*.985-span);
  // A piece too many bunches up at the far lip instead of poking through it.
  out.copy(root);out.z+=dir*(q*.985-over);out.y-=.1*q*q/(1+.4*q)+.3*over;
  out.x+=.012*q*Math.sin(c.time*1.7+q*3);
}
function shape(s,c,parts,dt){
  const hands=s.palms.filter(h=>h.held&&parts.includes(h.held));
  const base=bottom(parts),far=top(parts);
  if(base&&far)return;
  if(base||far){
    // Reach out from the bank with a droop, so the open end waits in the gap.
    const root=(base??far).p,dir=base?1:-1;
    pull(parts,c,hands.length?.014:.045,(d,n,out)=>{
      reachOut(c,root,dir,base?d:n-d,out);
    });
    return;
  }
  if(hands.length){
    const h=hands[0];
    const reach=h=>{
      const i=parts.indexOf(h.held),p=parts[i];
      return (measure(parts.slice(0,i))+(p.flip?last-h.node:h.node)*p.length/last)*c.tight;
    };
    // Swing round in the air towards the crossing, never through itself.
    const lead=hands[0].held;
    lead.heading*=1-(1-Math.exp(-dt*7));
    axis.set(Math.sin(lead.heading),0,Math.cos(lead.heading));
    if(hands[1]){
      const g=hands[1],d=reach(g)-reach(h);
      a.subVectors(g.contact,h.contact).add(g.offset).sub(h.offset);
      if(Math.abs(d)>.05&&a.length()>.05){axis.copy(a).multiplyScalar(Math.sign(d)).normalize();lead.heading=Math.atan2(axis.x,axis.z)}
    }
    const s0=reach(h);
    b.addVectors(h.contact,h.offset);
    pull(parts,c,.055,(d,_,out)=>{
      const q=d-s0;out.copy(b).addScaledVector(axis,q);
      out.y-=.75*q*q/(1+1.8*Math.abs(q));
    });
    return;
  }
  // Nothing falls out of reach. Loose pieces drift back to the stumps.
  if(parts.length===1){
    const p=parts[0];
    let done=true;
    for(let j=0;j<NODES;j++){
      p.x[j].lerp(p.rest[j],.05);
      if(p.x[j].distanceToSquared(p.rest[j])>9e-6)done=false;
    }
    if(done){
      p.home=true;p.flip=false;p.heading=-s.layout.sign*Math.PI/2;
      for(let j=0;j<NODES;j++){p.x[j].copy(p.rest[j]);p.prev[j].copy(p.rest[j])}
    }
  }else{
    const root=c.pieces[1]?.base??parts[0].base;
    pull(parts,c,.04,(d,n,out)=>{out.copy(root);out.y+=.07;out.z+=d-n/2});
  }
}

// Whichever end a child holds should fit the joint they are reaching for.
function misfit(s,c,g){
  const hands=s.palms.filter(h=>h.held&&g.includes(h.held)&&!h.held.home);
  if(!hands.length||g.some(p=>p.turned>0))return false;
  if(hands.length>1)return at(g.at(-1),last).z<at(g[0],0).z-.05;
  const h=hands[0],i=g.indexOf(h.held),p=h.held;
  const f=(i*last+(p.flip?last-h.node:h.node))/(g.length*last);
  if(Math.abs(f-.5)<.2)return false;
  let role=0,near=.22;
  const consider=(point,r)=>{const d=point.distanceTo(h.contact);if(d<near){near=d;role=r}};
  // Role 1 needs a low end, role 2 needs a high end.
  const first=c.near.link&&component(c.near.link.p).at(-1),final=c.far.link&&component(c.far.link.p)[0];
  consider(first?at(first,last):c.near.p,1);consider(final?at(final,0):c.far.p,2);
  return role===1&&f>.5||role===2&&f<.5;
}

function solve(s,c,parts){
  const base=bottom(parts),far=top(parts);
  const n=parts.length*last;
  const node=i=>{const k=Math.min(parts.length-1,Math.floor(i/last));return at(parts[k],i-k*last)};
  for(let pass=0;pass<28;pass++){
    if(base)at(parts[0],0).copy(base.p);
    if(far)at(parts.at(-1),last).copy(far.p);
    for(let q=0;q<n;q++){
      const i=pass%2?n-1-q:q,k=Math.floor(i/last),j=i-k*last;
      const v=at(parts[k],j),w=at(parts[k],j+1);
      a.subVectors(w,v);
      const len=a.length()||1e-6,h=parts[k].length/last*c.tight;
      a.multiplyScalar((len-h)/len*.5);v.add(a);w.sub(a);
      // Neighbouring pieces share the joint position.
      if(j===last-1&&k<parts.length-1){const o=at(parts[k+1],0);w.lerp(o,.5);o.copy(w)}
      if(j===0&&k){const o=at(parts[k-1],last);v.lerp(o,.5);o.copy(v)}
    }
    // Every shell, log and blossom is stiff. Only its lashings bend.
    for(const p of parts)if(stiff.has(p.kind))for(let j=0;j<last;j+=3){
      const v=p.x[j],w=p.x[j+3];
      for(let i=1;i<3;i++){a.lerpVectors(v,w,i/3);p.x[j+i].lerp(a,.5)}
    }
    for(const g of s.palms)if(g.held&&parts.includes(g.held)&&!g.held.home){
      a.addVectors(g.contact,g.offset);g.held.x[g.node].lerp(a,.6);
    }
  }
  if(base)at(parts[0],0).copy(base.p);
  if(far)at(parts.at(-1),last).copy(far.p);
  for(let i=0;i<=n;i++)node(i).y=Math.max(s.layout.floor+.03,node(i).y);
}

// Pull a tied piece hard and it comes away at the joint nearest its bank.
function part(s,p,end){
  const q=p.link[end];
  if(!q)return;
  if(q.peg)q.link=null;else q.p.link[q.end]=null;
  p.link[end]=null;s.track.chain.joined=false;p.free=.55;p.turned=.55;p.strain=0;
  p.heading=0;
  s.emit('pop',tip(p,end));
}

export function link(s,dt){
  const c=s.track.chain;c.time+=dt;
  const reach=s.layout.assist?.2:.165,touch=s.layout.assist?.05:.038;
  haul(s,dt);
  let ends=sockets(c);
  for(const h of s.palms){
    if(h.held===c.cord)continue;
    if(!c.closed&&h.press&&!h.held&&!h.passenger&&!h.locked)grab(s,c,h);
    if(!h.held)continue;
    const p=h.held;
    if(p.recover){p.recover=false;rebase(s,component(p))}
    // A tracking jump leaves the piece behind the fingers. Slide it back in.
    const away=h.offset.length();
    if(away>h.grasp)h.offset.multiplyScalar(Math.max(h.grasp/away,Math.exp(-dt*7)));
    if(p.home&&h.contact.distanceTo(h.origin)>.028){p.home=false;ends=sockets(c)}
    if(!h.grip){
      // A deliberate release beside a socket still counts. Lost tracking
      // never builds anything by itself.
      const parts=component(p),seen=h.seen;
      const q=seen&&ends.filter(q=>parts.includes(q.from)||!q.to.peg&&parts.includes(q.to.p))
        .map(q=>({q,d:tip(q.from,q.end).distanceTo(socketPoint(q.to))})).sort((x,y)=>x.d-y.d)[0];
      drop(h);
      if(q&&q.d<reach*.6){join(s,q.q);ends=sockets(c)}
    }
  }
  c.tight+=(slack+(taut-slack)*c.cord.pull-c.tight)*(1-Math.exp(-dt*(c.closed?6:12)));
  const groups=[];
  for(const p of c.pieces){
    p.free=Math.max(0,p.free-dt);
    p.wave+=dt;p.turned=Math.max(0,p.turned-dt);
    p.focus+=((p.held?1:0)-p.focus)*(1-Math.exp(-dt*8));
    p.pos.copy(p.x[6]);
    for(const e of [0,1])p.spin[e]=Math.max(0,p.spin[e]-dt*2.6);
    if(!p.home&&!groups.some(g=>g.includes(p)))groups.push(component(p));
  }
  for(const g of groups){
    // A pair of hands may turn a loose piece round. Its ends swap jobs.
    if(!bottom(g)&&!top(g)&&misfit(s,c,g)){
      for(const p of g){
        p.flip=!p.flip;p.turned=.35;p.heading+=p.heading>0?-Math.PI:Math.PI;
      }
      // A socket cached before the flip would connect two low ends and loop.
      ends=sockets(c);
    }
    const parts=component(g[0]),loose=!parts.some(p=>p.held)&&!bottom(parts)&&!top(parts);
    const closed=c.closed,damp=closed?.982:.93;
    for(const p of parts)for(let j=0;j<NODES;j++){
      const x=p.x[j],v=p.prev[j];
      a.subVectors(x,v).multiplyScalar(damp).clampLength(0,.05);
      v.copy(x);x.add(a);
      if(!loose)x.y-=(closed?2.4:1.6)*dt*dt;
      if(closed){
        x.x+=.24*s.world.wind*Math.sin(c.time*2.3+x.z*2)*dt*dt;
        x.x+=(c.near.p.x-x.x)*.004;
      }
    }
    if(closed)for(const f of s.folk)if(f.mode==='walk'&&f.edge.link){
      const j=f.edge.link.flip?last-Math.round(f.u*last):Math.round(f.u*last);
      f.edge.link.x[j].y-=2.6*f.spec.mass*dt*dt;
    }
    shape(s,c,parts,dt);
  }
  // The closest pair lean towards each other, then jump together while the
  // piece is still in the hand.
  let best=null,near=reach;
  for(const q of ends){
    // Shorter spans can swing a free tail past a socket during pickup.
    // While carrying one loose piece by its tip, offer that tip first.
    if(s.palms.some(h=>{
      const p=h.held;
      if(!p?.link||p.link[0]||p.link[1])return false;
      const from=p===q.from;
      if(!from&&p!==q.to.p)return false;
      const node=(from?q.end:q.to.end)*last;
      if(Math.abs(h.node-node)>last*.72)return true;
      const target=from?socketPoint(q.to):tip(q.from,q.end);
      return Math.abs(h.node-node)<=2&&h.contact.distanceTo(target)>.075;
    }))continue;
    const d=tip(q.from,q.end).distanceTo(socketPoint(q.to));
    if(d<near){near=d;best=q}
  }
  if(best&&!c.lean)s.emit('lean',socketPoint(best.to));
  c.lean=best;
  c.hum+=((best?1-near/reach:0)-c.hum)*(1-Math.exp(-dt*14));
  if(best){
    const g=1-near/reach,k=.05+.2*g*g;
    const p=best.from,e=best.end,point=socketPoint(best.to);
    a.subVectors(point,tip(p,e)).multiplyScalar(k*(best.to.peg?1:.5));
    for(let j=0;j<5;j++)p.x[e?last-j:j].addScaledVector(a,1-j/5);
    if(!best.to.peg)for(let j=0;j<5;j++)best.to.p.x[best.to.end?last-j:j].addScaledVector(a,-(1-j/5));
  }
  for(const g of groups){
    // A single loose piece follows its resting drape exactly.
    const parts=component(g[0]);
    if(parts.length>1||parts[0].held||bottom(parts)||top(parts))solve(s,c,parts);
  }
  for(const p of c.pieces)if(!p.home)frame(p,.2);
  if(best&&tip(best.from,best.end).distanceTo(socketPoint(best.to))<touch)join(s,best);
  for(const h of s.palms)if(h.held?.x&&!h.held.home){
    a.addVectors(h.contact,h.offset);
    // Let go rather than drag a tied bridge across the room.
    const p=h.held,away=a.distanceTo(p.x[h.node]),g=component(p),base=bottom(g),far=top(g);
    let pulled=away>.075;
    // Carrying a tied piece well off its line means "I want this one back".
    if(!c.joined&&(base||far)){
      const i=g.indexOf(p),d=(measure(g.slice(0,i))+(p.flip?last-h.node:h.node)*p.length/last)*c.tight;
      reachOut(c,(base??far).p,base?1:-1,base?d:measure(g)*c.tight-d,goal);
      pulled||=goal.distanceTo(a)>.23;
    }
    // Hooked up at both ends it takes a long, hard pull, never a slip.
    if(c.joined)pulled=away>.17;
    p.strain=pulled&&!c.closed?p.strain+dt:0;
    if(!c.closed&&(p.strain>(c.joined?.35:.16)||away>.17&&!c.joined)&&p.link.some(Boolean)){
      const parts=g,i=parts.indexOf(p);
      if(base)part(s,p,low(p));
      else if(far)part(s,p,high(p));
      else if(parts.length>1)part(s,p,i?low(p):high(p));
      continue;
    }
    if(away>(c.joined&&!c.closed?.3:.17)){s.emit('creak',h.contact);drop(h)}
  }
  for(const p of c.pieces)for(const e of [0,1]){
    const lit=ends.some(q=>q.from===p&&q.end===e||q.to.p===p&&q.to.end===e)?1:0;
    p.open[e]+=(Math.max(lit*.4,best&&(best.from===p&&best.end===e||best.to.p===p&&best.to.end===e)?c.hum:0)-p.open[e])*(1-Math.exp(-dt*12));
  }
  if(c.closed&&c.time-c.closedAt>.62)for(const e of s.track.edges)if(e.link)e.linked=true;
}
