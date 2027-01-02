import { workingSpan,paths } from './approaches.js';
import { V,clamp,ease } from './layout.js';
import { chain,sampleLink } from './links.js';
import { fern,sampleFern } from './fern.js';
import { rope,sampleRope } from './rope.js';
import { stones,sampleStones } from './stones.js';
import { fan,sampleFan } from './fan.js';
import { winder,sampleMat } from './winder.js';
import { zipline } from './zip.js';
import { boat } from './boat.js';
import { vines } from './vine.js';
import { scales } from './scales.js';
import { wheels,samplePetals } from './wheels.js';
import { drawbridge,sampleDraw } from './drawbridge.js';

const steps=72;
// Spans with their own way to play, which are never timber on a rest.
const own=new Set(['link','frond','draw','ferry','petals','swing','ledge','rope','stones','fan','mat','zip']);

// Precompute an arc-length table. Rendering,
// walking, grasp tests and landing all query the same centre line.
export const tapTime=.52,testEnd=.88,tapDepth=.003;
export const readyTime=level=>level===0?4.24:1.05;
export function graph(layout,level) {
  const {x,y}=layout,{low:sill,high}=workingSpan(layout,level),span=high-sill;
  // A short crossing has no room for a ledge between two swings.
  if(level.vine&&span<.95)level={...level,nodes:[[0,0],[1,0]],edges:[['swing',0,1]]};
  const nodes=level.nodes.map(([t,h])=>V(x,y+h,sill+t*span));
  // The cup needs the same room on a short crossing.
  if(level.scales)nodes[1].z=sill+Math.min(.224,span*.5);
  const edges=level.edges.map(([kind,a,b],id)=>{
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
    if(edge.gap || own.has(edge.kind) || level.scales) continue;
    const base=edge.center.clone();
    // Contact pickup needs a reachable rest even for the first long log.
    base.set(layout.stageX,y-.225,layout.depth/2);
    pieces.push({kind:edge.kind,design:edge,base,pos:base.clone(),aim:base.clone(),rotation:0,tilt:0,slot:null,
      near:null,held:0,settle:0,returning:false,home:true,cool:0});
  }
  for(const p of pieces){p.scale=p.restScale=1;p.focus=0;p.rest=p.rotation}
  const frond=level.fern&&fern(layout,nodes[0],nodes.at(-1));
  if(frond)edges[0].live=(u,out)=>sampleFern(frond,u,out);
  const line=level.rope&&rope(layout,nodes[0],nodes.at(-1));
  if(line)edges[0].live=(u,out)=>sampleRope(line,u,out);
  const caps=level.stones&&stones(layout,nodes[0],nodes.at(-1)),ribs=level.fan&&fan(layout,nodes[0],nodes.at(-1)),mat=level.winder&&winder(layout,nodes[0],nodes.at(-1));
  if(caps)edges[0].live=(u,out)=>sampleStones(caps,u,out);
  if(ribs)edges[0].live=(u,out)=>sampleFan(ribs,u,out);
  if(mat)edges[0].live=(u,out)=>sampleMat(mat,u,out);
  const draw=level.draw&&drawbridge(layout,nodes[0],nodes.at(-1));
  if(draw)edges[0].live=(u,out)=>sampleDraw(draw,u,out);
  const weights=level.scales&&scales(layout,nodes[0],nodes[1]);
  if(weights){
    const e=edges[1];e.linked=true;
    e.live=(u,out)=>{out.lerpVectors(e.start,e.end,u);out.y-=(.05+.004*e.load)*Math.sin(Math.PI*u);return out};
  }
  const parts=kind=>edges.filter(e=>e.kind===kind).map(edge=>({edge,start:edge.start,end:edge.end}));
  const turning=level.wheels&&wheels(layout,parts('petals'),level.wheels);
  for(const part of turning?.parts??[])part.edge.live=(u,out)=>samplePetals(part,u,out);
  return paths({nodes,edges,pieces,last:nodes.length-1,vine:level.vine&&vines(layout,parts('swing'),level.vine),
    scales:weights,wheels:turning,fern:frond,rope:line,draw,stones:caps,fan:ribs,winder:mat,zip:level.zip&&zipline(layout,nodes[0],nodes.at(-1)),boat:level.boat&&boat(layout,nodes[0],nodes.at(-1)),
    chain:level.links&&chain(layout,nodes[0],nodes.at(-1),level.links,level.units)},layout);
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
    if(t.zip||t.scales||t.boat||t.vine||supported(t.edges[0]))return t.lead;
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
