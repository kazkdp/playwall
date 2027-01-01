import { V,clamp,ease } from './layout.js';
import { chain,sampleLink } from './links.js';
import { fern,sampleFern } from './fern.js';
import { boat } from './boat.js';
import { caterpillar,sampleBack } from './snooze.js';
import { vine } from './vine.js';
import { scales } from './scales.js';
import { wheels,samplePetals } from './wheels.js';
import { drawbridge,sampleDraw } from './drawbridge.js';

const steps=72;
const mix=(x,y,t)=>x+(y-x)*t;

// Precompute an arc-length table, including the descending helix. Rendering,
// walking, grasp tests and landing all query the same centre line.
export const tapTime=.52,testEnd=.88,tapDepth=.003;
export const readyTime=level=>level===0?4.24:1.05;
export function graph(layout,level) {
  const {x,y,sign,span,sill}=layout;
  const nodes=level.nodes.map(([t,h])=>V(x,y+h,sill+t*span));
  // The cup needs the same room on a short crossing.
  if(level.scales)nodes[1].z=sill+Math.min(.224,span*.5);
  const edges=level.edges.map(([kind,a,b,bow=0],id)=>{
    const start=nodes[a],end=nodes[b], center=start.clone().lerp(end,.5);
    const points=[],dist=[0];
    for(let i=0;i<=steps;i++){
      const u=i/steps,k=Math.sin(Math.PI*u),v=start.clone().lerp(end,u);
      v.x+=sign*bow*k;
      if(kind==='arch') v.y+=.043*k;
      if(kind==='climb') v.y+=.21*Math.sin(Math.PI*ease(u));
      if(kind==='spiral'){
        const r=Math.min(.155,(end.z-start.z)*.31);
        // Straight tangential approaches to a full corkscrew.
        const t=clamp((u-.22)/.56,0,1),theta=t*Math.PI*2;
        v.x-=sign*r*(1-Math.cos(theta));
        v.z=center.z+r*Math.sin(theta)+(end.z-start.z)*.5*(u<.22?u/.22-1:u>.78?(u-.78)/.22:0);
      }
      points.push(v);
      if(i) dist.push(dist[i-1]+v.distanceTo(points[i-1]));
    }
    const length=dist[steps];
    return {id,kind,a,b,start,end,center,points,dist,length,arc:length,width:kind==='log'?.128:.112,
      entry:points[1].clone().sub(start).normalize(),exit:end.clone().sub(points[steps-1]).normalize(),
      piece:null,amount:0,velocity:0,load:0,pulse:0,lit:false,
      gap:kind==='air'||kind==='hand',roof:kind==='canopy'};
  });
  const pieces=[];
  for(const edge of edges){
    if(edge.gap || edge.kind==='link' || edge.kind==='frond' || edge.kind==='draw' || edge.kind==='ferry' || edge.kind==='petals' || edge.kind==='swing' || edge.kind==='back' || level.scales || level.relay && edge.id===2) continue;
    const base=edge.center.clone();
    // Contact pickup needs a reachable rest even for the first long log.
    base.set(layout.stageX,y-.225,layout.depth/2);
    pieces.push({kind:edge.kind,design:edge,base,pos:base.clone(),aim:base.clone(),rotation:0,tilt:0,slot:null,
      near:null,held:0,settle:0,returning:false,home:true,cool:0});
  }
  for(let i=0;i<pieces.length;i++){
    const p=pieces[i];
    p.scale=p.restScale=1;
    p.focus=0;
    if(pieces.length>1){
      // Fit transverse timber to a cradle by its extents, never arc length.
      const pitch=Math.min(.31,layout.depth*.26);
      const row=Math.floor(i/3),count=Math.min(3,pieces.length-row*3);
      const rim=p.kind==='flower'?.119:p.design.roof?.139:.07;
      const width=Math.max(...p.design.points.map(v=>Math.abs(v.x-x)))+rim;
      p.restScale=p.scale=Math.min(1,.66/(p.design.end.z-p.design.start.z),pitch*.48/width);
      p.base.z+=((i%3)-(count-1)*.5)*pitch;
      p.base.y=Math.max(layout.floor+.15,y-.225-row*.275);
      p.base.x-=row*sign*.21;
      p.rotation=Math.PI*.5;
    }
    p.rest=p.rotation;
    p.pos.copy(p.base);
  }
  const frond=level.fern&&fern(layout,nodes[0],nodes.at(-1));
  if(frond)edges[0].live=(u,out)=>sampleFern(frond,u,out);
  const draw=level.draw&&drawbridge(layout,nodes[0],nodes.at(-1));
  if(draw)edges[0].live=(u,out)=>sampleDraw(draw,u,out);
  const weights=level.scales&&scales(layout,nodes[0],nodes[1]);
  if(weights){
    const e=edges[1];e.linked=true;
    e.live=(u,out)=>{out.lerpVectors(e.start,e.end,u);out.y-=(.05+.004*e.load)*Math.sin(Math.PI*u);return out};
  }
  const sleeper=level.sleeper&&caterpillar(layout,nodes[0],nodes.at(-1));
  if(sleeper)edges[0].live=(u,out)=>sampleBack(sleeper,u,out);
  const turning=level.wheels&&wheels(layout,nodes[0],nodes.at(-1));
  if(turning)edges[0].live=(u,out)=>samplePetals(turning,u,out);
  return {nodes,edges,pieces,last:nodes.length-1,sleeper,vine:level.vine&&vine(layout,nodes[0],nodes.at(-1)),scales:weights,wheels:turning,fern:frond,draw,boat:level.boat&&boat(layout,nodes[0],nodes.at(-1)),
    chain:level.links&&chain(layout,nodes[0],nodes.at(-1),level.links,level.units)};
}

// The vertex shader flexes along local Z, which differs from distance
// travelled on an arch, a swapped board or a helix.
function flex(edge,out){
  const along=clamp((out.z-edge.start.z)/(edge.end.z-edge.start.z),0,1);
  out.y+=(edge.piece?settle(edge.piece):0)-.008*Math.sin(Math.PI*along)*edge.load;
}
export function sample(edge,u,out,dynamic=true){
  if(dynamic && edge.live)return edge.live(u,out);
  if(dynamic && edge.link)return sampleLink(edge,u,out);
  const shape=edge.piece?.design??edge.temporary?.design;
  if(dynamic && shape && shape!==edge){
    sample(shape,u,out,false).sub(shape.center).add(edge.center);
    flex(edge,out);
    return out;
  }
  const d=(edge.arc??edge.length)*clamp(u,0,1);
  let l=0,r=steps;
  while(r-l>1){const m=(r+l)>>1;if(edge.dist[m]<d) l=m;else r=m}
  out.lerpVectors(edge.points[l],edge.points[r],(d-edge.dist[l])/(edge.dist[r]-edge.dist[l]));
  if(dynamic) {
    if(edge.kind==='log')out.y-=tapDepth*edge.pulse*(1-ease(((out.z-edge.start.z)-.021)/.055));
    if(edge.kind==='flower') out.y=mix(edge.start.y,edge.end.y,edge.amount);
    if(edge.kind==='seesaw') out.y=mix(edge.start.y,edge.end.y,u*edge.amount);
    if(edge.kind==='spring') out.y-=.014*edge.pulse*ease((u-.65)/.28);
    if(edge.piece||edge.temporary)flex(edge,out);
  }
  return out;
}
export function settle(p){return .018*Math.sin(p.settle*22)*p.settle}
const wood=new Set(['split','curve','arch','ramp']);
export function compatible(p,e){
  if(!e||e.gap||e.piece)return false;
  if(p.design===e)return true;
  return wood.has(p.kind)&&wood.has(e.kind)&&
    Math.abs((p.design.end.z-p.design.start.z)-(e.end.z-e.start.z))<.005 &&
    Math.abs((p.design.end.y-p.design.start.y)-(e.end.y-e.start.y))<.005;
}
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
  return e.linked || e.piece || e.temporary || e.kind==='air' || e.assist;
}
export function choose(sim,node,actor){
  let first,other;
  for(const e of sim.track.edges){
    if(e.a!==node || e.roof || e.drowsy || e.full || !supported(e)) continue;
    if(e.kind==='climb' && actor.type!=='ink') continue;
    if(!first) first=e;else other=e;
  }
  if(!other) return first;
  if(sim.gate===null) return actor.type==='ink'||actor.type==='red'?other:first;
  return sim.gate?other:first;
}
export function mechanisms(sim,dt){
  for(const e of sim.track.edges){
    let weight=0,goal=0;
    for(const a of sim.folk) if(a.edge===e && a.mode==='walk'){
      weight+=a.spec.mass;
      if(a.type==='glow') e.lit=true;
      if(e.kind==='seesaw') goal=Math.max(goal,clamp((a.u-.23)*a.spec.mass*1.5,0,1));
      if(e.kind==='flower' && (e.lit||a.wait>2)) goal=Math.max(goal,ease((a.u-.2)*2.1));
    }
    e.load=(e.load||0)+(Math.min(1.5,weight*.38)-(e.load||0))*dt*9;
    e.pulse*=Math.exp(-dt*7);
    if(e.kind!=='seesaw' && e.kind!=='flower') continue;
    if(goal>.1 && e.amount<.05 && e.velocity<.15) sim.emit(e.kind,e.center);
    e.velocity+=((goal-e.amount)*56-e.velocity*12)*dt;
    e.amount=clamp(e.amount+dt*e.velocity,0,1);
  }
}
