import { spans,kindOf } from './spans.js';
import { V } from './layout.js';
import { CUT,GREEN,BRASS } from './joinery.js';
import { TREAD,SEAT } from './parts.js';

// The outside sockets never move. Only the part that needs a hand lies
// within this interval about the player's shoulder, in crossing space.
export function workingSpan(l,def){
  const mid=l.depth/2;
  const {back=Infinity,ahead=Infinity}=spans[kindOf(def)]??{};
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
  const from=g.pos.length;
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
  const drop=(path.start.y-path.end.y)*dir;
  if(drop)for(let i=from;i<g.pos.length;i+=3)
    g.pos[i+1]+=drop*Math.min(1,Math.max(0,(SEAT-g.pos[i])/len));
}

// Spend spare reach in proportion to the room each part has to grow.
// Leave enough of each approach to walk a gentle slope up to the joint.
export function fit(l,def){
  const mid=l.depth/2,low=Math.max(l.sill,mid-.37),high=Math.min(l.depth-l.sill,mid+.46);
  const specs=def.row.map(k=>spans[k]);
  const min=specs.reduce((n,p)=>n+p.min,0),max=specs.reduce((n,p)=>n+p.max,0);
  if(high-low<min)return null;
  const length=Math.min(max,high-low),share=(length-min)/(max-min);
  let z=low+(high-low-length)/2;
  const rise=Math.min(Math.abs(def.rise),.27*Math.min(z-l.sill,l.depth-l.sill-z-length))*Math.sign(def.rise);
  const nodes=[V(l.x,l.y+rise,z)],edges=[];
  for(const [i,p] of specs.entries()){
    const count=def.parts[i].links?.length??1;
    const step=(p.min+(p.max-p.min)*share)/count;
    for(let j=0;j<count;j++){
      const a=nodes.length-1;
      nodes.push(V(l.x,l.y+rise,z+=step));
      edges.push([p.edge,a,a+1]);
    }
  }
  return {nodes,edges};
}
