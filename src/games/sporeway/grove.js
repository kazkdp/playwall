import { Clay,group,nearFirst,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,backdrop,behindGlass,shelves } from './bank.js';
import { groveSky,groveMaterial } from './grove-light.js';
import { homeStem,homeDoor,hillside,village,forest,undergrowth,lanterns,bridges,spores,plan,deck,posts,foothold,rim } from './grove-garden.js';

// Lantern Grove. A valley where everything is a mushroom: the trees, the
// houses and the ledge underfoot. The travellers step out of a red toadstool
// at sunset and go home into the big orange one, at the foot of a hill full of
// small houses. Every arrival lights another, and the dark lights the rest.
// Yields between small parts, see woodland.js.
export function* lanternGrove(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Grove'),{x,w,bank,front,edge}=view;
  const rand=random(home?793:99),low=l.floor-l.y;
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},low:{value:low},wind:{value:0}};
  const inner=groveMaterial(uniforms,test),outer=groveMaterial(uniforms);
  const dome=backdrop(bank,groveSky(uniforms,test),'Grove');

  const g=new Clay(),houses=plan(home),doors=houses.map(({X,z,k})=>[X,z+k*.45,k*.45]);
  const scene={low,home:+home,x,rand,houses,doors};
  // Near things first, so they hide the detail behind them.
  homeStem(g,x,low,home);posts(g,x,home);yield;
  yield* village(g,scene);
  bridges(g,scene);lanterns(g,scene);yield;
  yield* hillside(g,scene);yield;
  yield* forest(g,scene);
  const essential=g.index.length;
  yield* undergrowth(g,scene);
  spores(g,scene);
  yield;
  g.index=nearFirst(g,essential);yield;
  const world=yield* g.pourInto(bank,inner);
  world.name=home?'Lantern village':'Red toadstool';
  shelves(view,deck,l,home,inner,outer,'Grove');yield;
  const ground=new Clay(),frame=new Clay();
  foothold(ground,l,w,+home);
  ground.mesh(front,outer).name='Grove foothold';
  rim(frame,edge,low,rand);
  frame.mesh(front,outer).name='Grove rim';
  let hinge;
  if(home){
    const planks=new Clay();homeDoor(planks);
    // The frame leans back with the stem, so the door does too. Upright,
    // its top would stand out through the frame when it opens.
    const jamb=group(bank,x-.090,0,-.072);jamb.rotation.x=-.19;
    hinge=group(jamb);
    planks.mesh(hinge,inner).name='Grove door';
  }
  behindGlass(edge,[dome,world]);
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    uniforms.wind.value=gust(s.world.time-(home?1.1:0));
    if(hinge)hinge.rotation.y=1.54*ease(s.door*2);
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
