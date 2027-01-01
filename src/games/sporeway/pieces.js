import { Mesh } from 'three';
import { steady } from './wind.js';
import { transition } from './landscape.js';
import { V,ease } from './layout.js';
import { Clay,group } from './craft.js';
import { linkage } from './linkage.js';
import { frond } from './frond.js';
import { coracle } from './coracle.js';
import { peapod } from './peapod.js';
import { balance } from './balance.js';
import { daisies } from './daisies.js';
import { bascule } from './bascule.js';
import { docks } from './docks.js';
import { tightrope } from './tightrope.js';
import { popups } from './popups.js';
import { plume } from './plume.js';
import { snail } from './snail.js';
import { lift } from './lift.js';
import { finish } from './joinery.js';
import { blade,stump } from './parts.js';
import { trunk } from './trunk.js';
import { readyTime } from './track.js';

// How each kind of crossing is drawn. Plain timber is the fallen log.
const puzzles=[['chain',linkage],['fern',frond],['draw',bascule],['boat',coracle],['wheels',daisies],
  ['scales',balance],['vine',peapod],['rope',tightrope],['stones',popups],['fan',plume],['winder',snail],['zip',lift]];
export function construction(root,u){
  let track,stage,reed,rack,links,banks;
  function rebuild(s){
    if(stage){
      stage.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
      stage.removeFromParent();
    }
    stage=group(root);track=s.track;
    reed=null;
    links=(puzzles.find(([key])=>track[key])?.[1]??trunk)(stage,s,u);banks=docks(stage,s,u);
    const l=s.layout;
    // Everything loose waits on a stump. Those of one height share a model.
    const bark=finish(steady(u)).mat,cut=new Map(),stand=(p,r,rest)=>{
      const h=p.y-l.floor-rest;if(h<.05)return;
      const seed=cut.size%3,key=`${h.toFixed(3)},${r},${seed}`;
      if(!cut.has(key))cut.set(key,stump(h,r,seed).geometry());
      const m=new Mesh(cut.get(key),bark);m.position.set(p.x,l.floor,p.z);rack.add(m);
    };
    rack=group(stage);
    const loose=track.chain?.pieces??(track.draw?[{base:track.draw.peg}]:track.scales?.nuts??[]);
    for(const p of loose)stand(p.base,.082,.034);
    for(const p of track.pieces)stand(p.base,.104,.093);
    for(const e of track.edges){
      if(e.kind==='hand'){
        const m=new Clay();blade(m,V(0,-.002,-e.length/2-.012),0,e.length+.024,.075,0x7dc243,{rise:.14,fall:.14});
        reed=m.mesh(stage,bark);reed.position.copy(e.center);
      }
    }
  }
  return (s,scene=transition(s))=>{
    if(track!==s.track) rebuild(s);
    const k=scene.timber*ease((s.clock-readyTime(s.level)+.62)/.62);
    stage.visible=k>.001;
    links(k);banks(k);
    rack.scale.y=k;rack.position.y=s.layout.floor*(1-k);
    if(reed) reed.visible=!!track.edges[1].assist;
  };
}
