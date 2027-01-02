import { workingSpan,paths,fit } from './approaches.js';
import { V,clamp,ease } from './layout.js';
import { sampleLink } from './links.js';
import { kindOf,mount,spans } from './spans.js';
const steps=72;

// Precompute an arc-length table. Rendering,
// walking, grasp tests and landing all query the same centre line.
export const tapTime=.52,testEnd=.88,tapDepth=.003;
export const readyTime=level=>level===0?4.24:1.05;
export function graph(layout,level) {
  const shared=level.parts&&fit(layout,level);
  if(level.parts&&!shared){
    // A pocket barely wider than a cup gets the first familiar gesture.
    const part=level.parts[0],n=part.links?.length??1;
    return graph(layout,{...part,nodes:Array.from({length:n+1},(_,i)=>[i/n,0]),
      edges:Array.from({length:n},(_,i)=>[spans[kindOf(part)].edge,i,i+1])});
  }
  const {x,y}=layout,{low:sill,high}=workingSpan(layout,level),span=high-sill;
  // A short crossing has no room for a ledge between two swings.
  if(level.vine&&span<.95)level={...level,nodes:[[0,0],[1,0]],edges:[['swing',0,1]]};
  const nodes=shared?.nodes??level.nodes.map(([t,h])=>V(x,y+h,sill+t*span));
  // The cup needs the same room on a short crossing.
  if(level.scales)nodes[1].z=sill+Math.min(.224,span*.5);
  const edges=(shared?.edges??level.edges).map(([kind,a,b],id)=>{
    const start=nodes[a],end=nodes[b], center=start.clone().lerp(end,.5);
    const points=[],dist=[0];
    for(let i=0;i<=steps;i++){
      points.push(start.clone().lerp(end,i/steps));
      if(i) dist.push(dist[i-1]+points[i].distanceTo(points[i-1]));
    }
    const length=dist[steps];
    return {id,kind,a,b,start,end,center,points,dist,length,arc:length,width:kind==='log'?.128:.112,
      entry:points[1].clone().sub(start).normalize(),exit:end.clone().sub(points[steps-1]).normalize(),
      piece:null,load:0,pulse:0,gap:kind==='hand',linked:kind==='ledge'};
  });
  const pieces=[];
  for(const edge of edges){
    if(edge.kind!=='log') continue;
    const base=edge.center.clone();
    // Contact pickup needs a reachable rest even for the first long log.
    base.set(layout.stageX,y-.225,layout.depth/2);
    pieces.push({kind:edge.kind,design:edge,base,pos:base.clone(),aim:base.clone(),rotation:0,tilt:0,slot:null,
      near:null,held:0,settle:0,returning:false,home:true,cool:0});
  }
  for(const p of pieces){p.scale=p.restScale=1;p.focus=0;p.rest=p.rotation}
  const t=paths({nodes,edges,pieces,last:nodes.length-1},layout);
  if(!shared)t.row=kindOf(level)?[mount(layout,level,t)]:[];
  else{
    let first=0;
    t.row=level.parts.map(d=>{
      const end=first+(d.links?.length??1);
      const local={nodes:nodes.slice(first,end+1),edges:edges.slice(first,end),last:end,pieces,
        lead:edges[first-1]??t.lead,trail:edges[end]??t.trail};
      const part=mount(layout,d,local);
      t[part.key]=part.state;
      first=end;
      return part;
    });
    if(t.fern&&t.vine)t.vine.arm=t.fern;
    if(t.boat)t.boat.edge=t.row.at(-1).track.edges[0];
    if(t.zip)t.zip.edge=t.row.at(-1).track.edges[0];
  }
  // The renderer and landing predictions use the same supports. A loose
  // chain tied to itself still rests on the rack until it reaches a bank.
  t.stands=[];
  function stand(base,seated,log=false){
    const on=base.clone();on.y-=log?.093:.034;
    if(on.y>=layout.floor+.05)t.stands.push({kind:'stump',on,r:log?.104:.082,seated,up:1});
  }
  for(const p of pieces)stand(p.base,()=>!!p.slot,true);
  for(const p of t.chain?.pieces??[])stand(p.base,()=>anchored(p,0)||anchored(p,1));
  for(const n of t.scales?.nuts??[])stand(n.base,()=>n.slot>=0);
  if(t.draw)stand(t.draw.peg,()=>t.draw.closed);
  return t;
}
function anchored(p,end){
  const link=p.link[end];
  return !!link&&(link.peg||anchored(link.p,1-link.end));
}

// The vertex shader flexes along local Z.
function flex(edge,out){
  const along=clamp((out.z-edge.start.z)/(edge.end.z-edge.start.z),0,1);
  out.y+=(edge.piece?settle(edge.piece):0)-.008*Math.sin(Math.PI*along)*edge.load;
}
export function sample(edge,u,out,dynamic=true){
  if(dynamic && edge.live)return edge.live(u,out);
  if(dynamic && edge.link)return sampleLink(edge,u,out);
  const d=(edge.arc??edge.length)*clamp(u,0,1);
  let l=0,r=steps;
  while(r-l>1){const m=(r+l)>>1;if(edge.dist[m]<d) l=m;else r=m}
  out.lerpVectors(edge.points[l],edge.points[r],(d-edge.dist[l])/(edge.dist[r]-edge.dist[l]));
  if(dynamic) {
    if(edge.kind==='log')out.y-=tapDepth*edge.pulse*(1-ease(((out.z-edge.start.z)-.021)/.055));
    if(edge.piece||edge.temporary)flex(edge,out);
  }
  return out;
}
export function settle(p){return .018*Math.sin(p.settle*22)*p.settle}
export const compatible=(p,e)=>!!e&&!e.piece&&p.design===e;
export function connect(p,e) {
  if(!compatible(p,e)||p.slot) return false;
  e.piece=p;e.length=p.design.arc;p.slot=e;p.near=null;p.returning=p.home=false;
  p.scale=1;p.pos.copy(e.center);p.rotation=p.tilt=0;p.settle=.48;
  return true;
}
export function disconnect(p){
  if(p.slot) {p.slot.length=p.slot.arc;p.slot.piece=null;p.slot=null}
  p.settle=0;
}

export function supported(e) {
  return e.linked || e.piece || e.temporary || e.assist;
}
export function choose(sim,node){
  const t=sim.track;
  if(node===t.entry.b&&t.lead){
    if(t.row[0]?.spec.carrier||supported(t.edges[0]))return t.lead;
    return;
  }
  return t.paths.find(e=>e.a===node&&supported(e));
}
export function mechanisms(sim,dt){
  for(const e of sim.track.paths){
    let weight=0;
    for(const a of sim.folk)if(a.edge===e&&a.mode==='walk')weight+=a.spec.mass;
    e.load+=(Math.min(1.5,weight*.38)-e.load)*dt*9;
    e.pulse*=Math.exp(-dt*7);
  }
}
