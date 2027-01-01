import { Vector4 } from 'three';
import { Clay,group,random,nearFirst } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,backdrop,behindGlass,shelves } from './bank.js';
import { amble } from './homeward.js';
import { hollowSky,hollowMaterial } from './hollow-light.js';
import { meadow,carpet,giants,fallenBell,bulbHome,bulbDoor,burrow,snailRide,fireflies,causeway,deck,foothold,rim } from './hollow-garden.js';

// Bluebell Hollow. A moonlit valley full of bluebells, from flowers the size
// of a hand to bells as big as houses. The travellers walk out of a bell
// that has bowed to the ground and go home into the glowing bulb of another.
// The glass also cuts through the turf: under the flowers lies a burrow.
// Yields between small parts, see woodland.js.
export function* bluebellHollow(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Hollow'),{x,w,bank,front,edge}=view;
  const rand=random(home?733:419);
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    wind:{value:0},ring:{value:0},snail:{value:new Vector4()}};
  const inner=hollowMaterial(uniforms,test),outer=hollowMaterial(uniforms);
  const dome=backdrop(bank,hollowSky(uniforms,test),'Hollow');

  const g=new Clay();
  // Near things first, so they hide the detail behind them.
  if(home)bulbHome(g,x);else fallenBell(g,x);
  causeway(g,home,x,rand);
  yield;burrow(g,l,+home,x,rand);yield;
  if(home)snailRide(g);
  yield* giants(g,home,rand);
  meadow(g,home,x);yield;
  yield* carpet(g,home,x,rand);
  const essential=g.index.length;
  fireflies(g,rand);
  g.index=nearFirst(g,essential);yield;
  const world=yield* g.pourInto(bank,inner);
  world.name=home?'Bulb home':'Fallen bell';
  shelves(view,deck,l,home,inner,outer,'Hollow');yield;
  const ground=new Clay(),frame=new Clay();
  foothold(ground,l,w,+home,x);
  ground.mesh(front,outer).name='Hollow foothold';
  rim(frame,edge,l.floor-l.y,rand);
  frame.mesh(front,outer).name='Hollow rim';
  let hinge;
  if(home){
    const coat=new Clay();bulbDoor(coat);
    hinge=group(bank,x-.090,0,-.078);
    coat.mesh(hinge,inner).name='Hollow door';
  }
  behindGlass(edge,[dome,world]);
  const at=V();
  let last=0,chime=-5;
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const time=s.world.time,{count}=s.world.villages[2];
    uniforms.wind.value=gust(time-(home?1.1:0));
    // Every rescue sets the great bells swinging.
    if(count!==last){last=count;chime=time}
    const age=time-chime;
    uniforms.ring.value=Math.sin(age*6.2)*(1-ease(age/(s.phase==='celebrate'?4.2:2.6)));
    if(home){
      uniforms.snail.value.set(0,0,0,amble(time,at));
      uniforms.snail.value.x=at.x;uniforms.snail.value.y=at.y;uniforms.snail.value.z=at.z;
      hinge.rotation.y=1.54*ease(s.door*2);
    }
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
