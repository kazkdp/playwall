import { constrain,center,height } from './berths.js';
import { Euler } from 'three';
import { V,clamp,ease } from './layout.js';
import { sample,supported } from './track.js';
import { LOG,crest } from './wheels.js';
import { capTop,spread } from './stones.js';

// Where a traveller comes down when a hand lets go. Everything solid that
// one can see below them counts: both platforms to their rims, finished
// paths, boats and cups with a free place, and things nobody can walk along
// yet. On those last ones they stand and wait for the next lift.
const tmp=V(),next=V(),spot=V(),turn=new Euler();

// A path, as the feet see it, also while a hand still holds the piece.
export function place(e,u,out){
  if(e.kind==='entry')return e.at(u,out);
  if(e.kind==='exit') return out.lerpVectors(e.start,e.end,u);
  sample(e,u,out);
  const held=e.temporary;
  if(held && !e.piece) onBoard(out.sub(e.center),held);
  const w=e.sway;
  if(w?.x||w?.y){
    const bend=Math.sin(Math.PI*clamp((out.z-w.z0)/w.span,0,1));
    out.x+=w.x*bend;out.y+=w.y*bend;
  }
  return out;
}
const onBoard=(p,{scale,tilt,rotation,pos})=>p.multiplyScalar(scale).applyEuler(turn.set(tilt,rotation,0,'YXZ')).add(pos);
export function free(s,a,p){
  for(const b of s.folk)if(b!==a && (b.mode==='walk'||b.mode==='perch'||b.mode==='done') && b.p.distanceToSquared(p)<.005)return false;
  return true;
}
const claimed=(s,a,p)=>!free(s,a,p)||s.folk.some(b=>b!==a && b.mode==='transfer' && b.mark.distanceToSquared(p)<.005);

// A spot on something that is no path moves with it. False once it is gone
// or too steep to stand on.
export function perchPoint({kind,on,u,x,z},out){
  if(kind==='live'||kind==='chain'||kind==='board'){
    const at=(t,v)=>{
      if(kind==='live')return on.live(t,v);
      if(kind==='board')return onBoard(sample(on.design,t,v,false).sub(on.design.center),on);
      const k=clamp(t,0,1)*(on.x.length-1),j=Math.min(on.x.length-2,Math.floor(k));
      return v.lerpVectors(on.x[j],on.x[j+1],k-j);
    };
    at(Math.max(0,u-.03),out);at(Math.min(1,u+.03),next);
    const level=Math.hypot(next.x-out.x,next.z-out.z)>Math.abs(next.y-out.y)*1.3;
    at(u,out);
    return level&&!on.slot;
  }
  if(kind==='flower'){
    // Flowers and toadstools are domed, and turn with whoever stands there.
    const c=Math.cos(on.angle),n=Math.sin(on.angle);
    out.set(on.c.x+x*c+z*n,on.c.y+.002+crest(on.look,Math.min(1,Math.hypot(x,z)/on.reach))-on.dip,on.c.z+z*c-x*n);
  }else if(kind==='cap')out.set(on.c.x+x,capTop(on,x,z),on.c.z+z);
  else if(kind==='cup')out.set(on.cups[1].x+x,on.cups[1].y+.002,on.cups[1].z+z);
  else out.set(on.x+x,on.y,on.z+z);
  return true;
}
// Round tops: flowers and toadstools, the free cup and tree stumps. Logs that
// roll are stood on along their highest line, which never moves.
function discs(s){
  const t=s.track,list=[],stump=(p,y)=>list.push({kind:'stump',on:V(p.x,y,p.z),r:.08});
  for(const f of t.wheels?.list??[]){
    if(t.wheels.roll)for(const k of [-.5,0,.5])list.push({kind:'stump',on:V(f.c.x,f.c.y+LOG.r,f.c.z+k*f.d),r:.05,part:f.part});
    else list.push({kind:'flower',on:f,r:f.reach*.95,part:f.part});
  }
  for(const f of t.stones?.list??[])list.push({kind:'cap',on:f,r:f.r*spread(f)*.95,part:t.stones});
  if(t.scales)list.push({kind:'cup',on:t.scales,r:t.scales.radius*.8});
  for(const p of [...t.chain?.pieces??[],...t.scales?.nuts??[]])stump(p.base,p.base.y-.034);
  if(t.draw)stump(t.draw.peg,t.draw.peg.y-.034);
  for(const p of t.pieces)if(p.base.y>=s.layout.floor+.12)stump(p.base,p.base.y-.093);
  return list;
}
// Boats, pods and cups with a free place. `seat` is the place they take.
function carriers(s){
  const {boat,vine,scales,zip}=s.track,all=[boat,...vine?.list??[],scales].filter(Boolean);
  // Only a leaf on its way over, or about to be, has room for one.
  const cups=(zip?.list??[]).filter(f=>f.q>-.001&&f.q<zip.line&&!s.folk.some(m=>m.mode==='ride'&&m.seat===f.i))
    .map(on=>({kind:'seat',on:{edge:zip.edge??s.track.edges[0]},seat:on.i,p:on.cup,wide:.045,long:.045}));
  return cups.concat(all.flatMap(on=>{
    const riders=s.folk.filter(m=>m.mode==='ride'&&(!on.edge||m.edge===on.edge));
    let seat=0;while(riders.some(m=>m.seat===seat))seat++;
    if(seat>=on.seats)return [];
    const p=on===scales?on.cups[0]:on.p;
    return [{kind:'seat',on,seat,p,wide:on.radius??.062,long:on.radius??on.half}];
  }));
}

// Rank the surface under the feet ahead of lower ones on a looping route.
// Check occupancy separately so a crowded lane cannot erase the floor.
function consider(s,a,e,u,p,best,reach=.069){
  const height=a.p.y-p.y;
  if(height<-reach)return best;
  const cost=Math.hypot(p.x-a.p.x,p.z-a.p.z)+Math.abs(height)*.025;
  if(a.drop && p.y<a.mark.y-.085)return best;
  const higher=a.drop && p.y>a.mark.y+.085;
  if(!higher && cost>=best)return best;
  const score=cost+(claimed(s,a,p)?.18:0);
  if(!higher && score>=best)return best;
  a.drop=e;a.dropU=u;a.mark.copy(p);
  return score;
}
function platform(s,a,best){
  const {entry,exit}=s.track,l=s.layout,home=a.p.z>l.depth*.5,e=home?exit:entry;
  const dock=home?s.wallLeaf:s.roomLeaf;
  const z=home?l.depth-a.p.z:l.sill-a.p.z;
  const side=(a.p.x-(home?l.x:center(l,z)))*l.sign;
  if(side<dock.lo-.042||side>dock.hi+.042||z<-.045||z>dock.depth+.045)return best;
  const put=(x,d)=>{
    constrain(dock,x,d,spot);
    if(!home)return spot.set(center(l,spot.z)+l.sign*spot.x,height(l,spot.z),l.sill-spot.z);
    // On the door side the jamb occupies the back of the leaf.
    if(home&&Math.abs(spot.x)<.15)spot.z=Math.max(spot.z,Math.min(.082,l.sill-.009));
    return spot.set(l.x+l.sign*spot.x,l.y,(home?l.depth:l.sill)-spot.z);
  };
  put(side,z);
  // The closest free patch beside a crowd.
  for(let i=1;i<90&&claimed(s,a,spot);i++){
    const r=.026*Math.sqrt(i);put(side+r*Math.sin(i*2.4),z+r*Math.cos(i*2.4));
    if(i===89)put(side,z);
  }
  // Being moved over on the ledge is no reason to miss it.
  const u=home?(spot.z-e.start.z)/e.length:1-(e.end.z-spot.z)/e.length,before=best;

  best=consider(s,a,e,u,spot,best,.11);
  return best===before?best:Math.min(best,.06);
}
export function findLanding(s,a){
  const {paths:edges,chain,pieces}=s.track;
  let best=Infinity;
  a.drop=null;
  best=platform(s,a,best);
  const walk=(e,width,length,at,path)=>{
    const steps=Math.ceil(length/.018),radius=width*.5+.03;
    for(let j=0;j<=steps;j++){
      const u=j/steps;
      const target=path?e:{kind:e.kind,on:e.on,u};
      if(!at(u,target))continue;
      const dx=tmp.x-a.p.x,dz=tmp.z-a.p.z;
      if(dx*dx+dz*dz>radius*radius)continue;
      // No invisible extension along a missing span.
      if(path&&(a.p.z<e.start.z-.018 || a.p.z>e.end.z+.018))continue;
      best=consider(s,a,target,u,tmp,best);
    }
  };
  for(const e of edges){
    if(e.kind==='path'&&a.drop&&(a.drop===s.track.entry&&a.p.z<=s.layout.sill||a.drop===s.track.exit&&a.p.z>=s.layout.depth-s.layout.sill))continue;
    if(supported(e))walk(e,e.width,e.length,u=>place(e,u,tmp),true);
    else if(e.live&&['frond','draw','ladder','lantern','ice','chimes','arch','prism','dew'].includes(e.kind))walk({kind:'live',on:e},e.width,e.length,(u,t)=>perchPoint(t,tmp));
  }
  for(const p of chain&&!chain.closed?chain.pieces:[])walk({kind:'chain',on:p},.112,p.length,(u,t)=>perchPoint(t,tmp));
  for(const p of pieces)if(!p.slot)
    walk({kind:'board',on:p},p.design.width*p.scale,p.design.length*p.scale,(u,t)=>perchPoint(t,tmp));
  for(const c of carriers(s))
    if(Math.abs(a.p.x-c.p.x)<c.wide+.03&&Math.abs(a.p.z-c.p.z)<c.long+.03)
      best=consider(s,a,c,0,tmp.set(a.p.x,c.p.y+.002,a.p.z),best);
  for(const d of discs(s)){
    // A finished path comes before the petals beside it.
    if(d.part?.closed&&isPath(a.drop))continue;
    const o=d.kind==='flower'||d.kind==='cap'?d.on.c:d.kind==='cup'?d.on.cups[1]:d.on;
    let x=a.p.x-o.x,z=a.p.z-o.z;const r=Math.hypot(x,z);
    if(r>d.r+.03)continue;
    const k=Math.min(1,(d.r-.012)/(r||1));x*=k;z*=k;
    if(d.kind==='flower'){
      const q=Math.cos(d.on.angle),n=Math.sin(d.on.angle);[x,z]=[x*q-z*n,x*n+z*q];
    }
    const target={kind:d.kind,on:d.on,x,z};
    perchPoint(target,tmp);best=consider(s,a,target,0,tmp,best);
  }
}
// Is this a path to walk on, or only a place to stand?
export const isPath=e=>!!e&&'a' in e;
