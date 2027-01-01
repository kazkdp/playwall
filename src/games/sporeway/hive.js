import { Vector4 } from 'three';
import { Clay,group,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,backdrop,behindGlass,shelves } from './bank.js';
import { flight } from './homeward.js';
import { hiveSky,hiveMaterial } from './hive-light.js';
import { heights,nearby,threshold,capDoor,motes,deck,foothold,rim,bumblebee } from './hive-garden.js';

// Honeycomb Heights. Both windows open high among giant trees, above a sea
// of mist. Wild combs hang from every bough and the cells are the houses:
// the travellers leave through one beside the honey falls and go home
// through another in the city across the valley.
// Yields between small parts, see woodland.js.
export function* honeycombHeights(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Hive'),{x,w,bank,front,edge}=view;
  const rand=random(home?509:137);
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    wind:{value:0},bee:{value:new Vector4()}};
  const inner=hiveMaterial(uniforms,test),outer=hiveMaterial(uniforms);
  const dome=backdrop(bank,hiveSky(uniforms,test),'Hive');

  const g=new Clay();
  // Near things first, so they hide the detail behind them.
  threshold(g,x,home?-.088:-.735,home?{left:.37,right:.36,top:1.16,bottom:.34,roll:.20,r:.0285}:
    {left:.34,right:.42,top:.98,bottom:.30,roll:.18,r:.0285},home?2.7:6.2);yield;
  yield* nearby(g,home,x,l,rand);
  bumblebee(g,rand);yield;
  yield* heights(g,home,rand);
  const essential=g.index.length;
  motes(g,rand);
  const world=yield* g.pourInto(bank,inner);
  world.name=home?'Comb city':'Honey falls';
  shelves(view,deck,l,home,inner,outer,'Hive');yield;
  const ground=new Clay(),bead=new Clay();
  foothold(ground,l,w,+home);
  ground.mesh(front,outer).name='Hive foothold';
  rim(bead,edge,l.floor-l.y);
  bead.mesh(front,outer).name='Hive rim';
  let hinge;
  if(home){
    const cap=new Clay();capDoor(cap);
    hinge=group(bank,x-.1016,0,-.076);
    cap.mesh(hinge,inner).name='Hive door';
  }
  behindGlass(edge,[dome,world]);
  const at=V();
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const time=s.world.time;
    uniforms.wind.value=gust(time-(home?1.1:0));
    const yaw=flight(time,at,home);
    uniforms.bee.value.set(at.x,at.y,at.z,yaw);
    if(hinge)hinge.rotation.y=1.54*ease(s.door*2);
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
