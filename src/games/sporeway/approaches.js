import { V } from './layout.js';
import { CUT,GREEN,BRASS } from './joinery.js';
import { TREAD,SEAT } from './parts.js';

// The outside sockets never move. Only the part that needs a hand lies
// within this interval about the player's shoulder, in crossing space.
export function workingSpan(l,def){
  const mid=l.depth/2;
  let back=.41,ahead=.60;
  if(def.scales){back=.112;ahead=l.span/2}
  else if(def.zip){back=.11;ahead=l.span/2}
  else if(def.rope){back=.21;ahead=.53}
  else if(def.fern){back=.18;ahead=.56}
  else if(def.fan||def.draw)back=ahead=.41;
  else if(def.winder){back=l.span/2;ahead=.43}
  else if(def.wheels){back=.42;ahead=.59}
  else if(def.vine){back=.37;ahead=.60}
  else if(def.boat){back=.31;ahead=.59}
  else if(def.stones){back=.37;ahead=.55}
  else if(!def.links)back=ahead=l.span/2;
  const low=Math.max(l.sill,mid-back),high=Math.min(l.depth-l.sill,mid+ahead);
  return {low,high};
}

// Separate from the puzzle's numbered edges. Hook indices, elastic links
// and moving boats still refer to the parts in the authored level.
export function paths(t,l){
  const start=V(l.x,l.y,l.sill),end=V(l.x,l.y,l.depth-l.sill);
  function path(a,b,start,end){
    const length=end.z-start.z;
    if(length<.0001)return null;
    return {a,b,start,end,kind:'path',length,linked:true,width:.116,load:0,pulse:0,
      live:(u,p)=>p.lerpVectors(start,end,u)};
  }
  t.lead=path(t.last+1,0,start,t.nodes[0]);
  t.trail=path(t.last,t.last+2,t.nodes.at(-1),end);
  t.paths=[t.lead,...t.edges,t.trail].filter(Boolean);
  return t;
}

// Split green cane, brass pins and a pale worn strip. Cast together with
// the crosspiece at the end of the path, in its own local coordinates.
export function causeway(g,path,shift=0,dir=1){
  if(!path)return;
  const len=path.length;
  const z=shift*dir;
  const top=TREAD-.003;
  g.tag=CUT;
  g.grid(10,2,(u,v)=>{
    const a=u*2*Math.PI,k=Math.cos(a);
    g.vertex(SEAT-.004-v*len,top+Math.min(0,k*.024-.008),z+Math.sin(a)*.06,
      k>.4?0xdbaa60:k>0?0x987040:0x744234);
  });
  for(const side of [-1,1]){
    g.tag=GREEN;
    g.cord([V(SEAT,top-.004,z+side*.053),V(SEAT-.008-len,top-.004,z+side*.053)],.007,0x8eb845);
  }
  for(let i=0;i<len/.046;i++){
    const x=SEAT-(i+.5)*.046;
    if(x<SEAT-len)break;
    g.tag=i%2?CUT:GREEN;
    g.grid(4,1,(u,v)=>{
      const y=(u-.5)*.1;
      g.vertex(x+(v-.5)*.042,top+.0016*(1-y*y*290),z+y,v?0xdcb05f:0x987044);
    },false);
    g.tag=BRASS;g.bean(x,top+.001,z+(i%2?-.039:.039),.003,.0017,.003,0xffbd4d,5,3);
  }
}
