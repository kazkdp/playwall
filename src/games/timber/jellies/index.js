import { Group } from 'three';
import { singer } from './singers.js';
import { ensemble, names } from './ensemble.js';
import { touches } from './hands.js';
import { pipRig } from './pip.js';
export { names, ensemble } from './ensemble.js';
export { touches } from './hands.js';
export { windowed, roomHalf } from './sugar.js';
export { placement, tops } from './play.js';

function dispose(root) {
  root.removeFromParent();
  const owned=new Set();
  root.traverse(o=>{if(o.isMesh){owned.add(o.geometry);owned.add(o.material);}});
  for(const resource of owned)resource.dispose();
}

const NONE=Object.freeze([]), CUE=Object.freeze({});
export function createJellies({x=0,y=0,z=0,s=.2}={}) {
  const layout={x,y,z,s};
  const root=new Group(),anim=ensemble(layout),read=touches(layout);
  root.position.set(x,y,z);
  root.scale.setScalar(s);
  const rigs=names.map((name,i)=>{
    const group=new Group();
    group.name=name;
    root.add(group);
    return {group,pose:singer(group,i)};
  });
  // Pass one persistent options object every frame to avoid allocation.
  function update(dt,{tips=NONE,hands=NONE,fingers=NONE,cue=CUE,pressed}=CUE) {
    const hits=pressed??read(dt,tips,hands,fingers).pressed;
    const t=anim.update(dt,hits,tips,cue);
    for(let i=0;i<rigs.length;i++)rigs[i].pose(t,anim.state.players[i],anim.state,dt);
  }
  update(0);
  return {root,groups:rigs.map(r=>r.group),state:anim.state,update,dispose:()=>dispose(root)};
}

export function createPip({small=false}={}) {
  const root=new Group(),update=pipRig(root,small);
  update(0);
  return {root,update,dispose:()=>dispose(root)};
}
