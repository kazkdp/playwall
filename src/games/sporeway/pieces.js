import { Mesh } from 'three';
import { steady } from './wind.js';
import { transition } from './landscape.js';
import { V,ease } from './layout.js';
import { Clay,group } from './craft.js';
import { docks,joint,painter } from './docks.js';
import { carved } from './joinery.js';
import { blade,stump } from './parts.js';
import { trunk } from './trunk.js';

export function construction(root,u){
  let active,pending;
  function *grow(stage,s){
    const {track,layout:l}=s,draw=[];
    if(!track.row.length)draw.push(trunk(stage,s,u));
    for(const [i,part] of track.row.entries()){
      const view=Object.assign(Object.create(s),{track:part.track});
      const show=part.spec.draw(stage,view,u);
      draw.push(k=>{
        view.phase=track.next&&track.next!==part?'waiting':s.phase;
        show(k);
      });
      yield;
      if(i){draw.push(joint(stage,s,part.start,u));yield}
    }
    const pull=track.row.length>1&&painter(stage,s,u);
    if(pull)draw.push(pull);
    const banks=docks(stage,s,u);
    yield;
    let reed;
    const rack=group(stage);
    // Everything loose waits on a stump. Those of one height share a model.
    const bark=carved(steady(u)).mat,cut=new Map(),stand=(p,r,rest)=>{
      const h=p.y-l.floor-rest;if(h<.05)return;
      const seed=cut.size%3,key=`${h.toFixed(3)},${r},${seed}`;
      if(!cut.has(key))cut.set(key,stump(h,r,seed,track.row.length>1).geometry());
      const m=new Mesh(cut.get(key),bark);m.position.set(p.x,l.floor,p.z);rack.add(m);
    };
    const loose=track.chain?.pieces??(track.draw?[{base:track.draw.peg}]:track.scales?.nuts??[]);
    for(const p of loose){stand(p.base,.082,.034);yield}
    for(const p of track.pieces)stand(p.base,.104,.093);
    for(const e of track.edges){
      if(e.kind==='hand'){
        const m=new Clay();blade(m,V(0,-.002,-e.length/2-.012),0,e.length+.024,.075,0x7dc243,{rise:.14,fall:.14});
        reed=m.mesh(stage,bark);reed.position.copy(e.center);
      }
    }
    return k=>{
      for(const show of draw)show(k);
      banks(k);
      rack.scale.y=k;rack.position.y=l.floor*(1-k);
      if(reed)reed.visible=!!track.edges[1].assist;
    };
  }
  function job(s,plan){
    const stage=group(root);
    stage.visible=false;
    // Read live time, phase and passengers only once this plan is active.
    const scene=Object.assign(Object.create(s),{track:plan.track,layout:plan.layout,def:plan.def,level:plan.level});
    const steps=grow(stage,scene);
    return {stage,track:scene.track,step(){
      const r=steps.next();
      if(r.done)this.show=r.value;
    },dispose(){
      steps.return();
      const freed=new Set();
      stage.traverse(o=>{
        for(const v of [o.geometry,o.material])if(v&&!freed.has(v)){v.dispose();freed.add(v)}
      });
      stage.removeFromParent();
    }};
  }
  return (s,scene=transition(s))=>{
    if(active?.track!==s.track){
      active?.dispose();
      if(pending&&pending.track!==s.track){pending.dispose();pending=null}
      active=pending??job(s,s);pending=null;
      while(!active.show)active.step();
    }
    if(s.upcoming){
      pending??=job(s,s.upcoming);
      if(!pending.show)pending.step();
    }
    const k=scene.timber*(s.phase==='ship'?ease((s.ship.time-2.5)/.62):1);
    active.stage.visible=k>.001;
    if(active.stage.visible)active.show(k);
  };
}
