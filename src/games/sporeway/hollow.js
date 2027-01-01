import { Vector4 } from 'three';
import { Clay,group,random,nearFirst } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,behindGlass,shelves } from './bank.js';
import { amble } from './homeward.js';
import { hollowSky,hollowMaterial,hollowPlants,hollowMaps,PETAL,STALK,BLADE,MEAD,SPRIG,MOSS,STAMEN,ROOT,PEBBLE } from './hollow-light.js';
import { meadow,carpet,giants,fallenBell,bulbHome,bulbDoor,burrow,snailRide,fireflies,causeway,deck,foothold,rim } from './hollow-garden.js';

// The frame and the houses grow flowers too. Separate these before adding
// the big stands of pure flowers. A triangle never crosses a tag boundary.
const garden=new Set([PETAL,STALK,BLADE,MEAD,SPRIG,MOSS,STAMEN,ROOT,PEBBLE]);
function* separate(g){
  const close=new Clay(),plants=new Clay(),numbers=new Uint32Array(g.parts.length);
  for(let i=0;i<g.parts.length;i++){
    const part=g.parts[i],to=garden.has(Math.round(part))?plants:close,k=i*3;
    numbers[i]=to.parts.length;
    to.tag=part;
    to.raw(g.pos[k],g.pos[k+1],g.pos[k+2],g.colors[k],g.colors[k+1],g.colors[k+2]);
    if(i%4096===4095)yield;
  }
  for(let i=0;i<g.index.length;i+=3){
    const a=g.index[i],to=garden.has(Math.round(g.parts[a]))?plants:close;
    to.index.push(numbers[a],numbers[g.index[i+1]],numbers[g.index[i+2]]);
    if(i%24000===23997)yield;
  }
  return [close,plants];
}

// The gradient, river and shafts of light need a finer grid than backdrop().
// The disc itself is still cut along the view ray.
function* sky(bank,material){
  const g=new Clay();
  for(let row=0;row<8;row++){
    g.grid(128,8,(a,b)=>{
      const t=(a-.5)*Math.PI,k=((row+b)/8-.5)*Math.PI,r=16*Math.cos(k);
      g.vertex(r*Math.sin(t),16*Math.sin(k),-.001-r*Math.cos(t),0xffffff);
    },false);
    yield;
  }
  const dome=yield* g.pourInto(bank,material);
  dome.name='Hollow sky';dome.renderOrder=6;
  return dome;
}

// Bluebell Hollow. A moonlit valley full of bluebells, from flowers the size
// of a hand to bells as big as houses. The travellers walk out of a bell
// that has bowed to the ground and go home into the glowing bulb of another.
// The glass also cuts through the turf: under the flowers lies a burrow.
// Yields between small parts, see woodland.js.
export function* bluebellHollow(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Hollow'),{x,w,bank,front,edge}=view;
  yield;
  const rand=random(home?733:419);
  const maps=yield* hollowMaps(u.cloudy.value);
  yield;
  const uniforms={...u,...maps,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    wind:{value:0},ring:{value:0},snail:{value:new Vector4()}};
  const inner=hollowMaterial(uniforms,test),outer=hollowMaterial(uniforms);
  const dome=yield* sky(bank,hollowSky(uniforms,test));

  const g=new Clay();
  if(home)bulbHome(g,x);else fallenBell(g,x);
  yield;
  causeway(g,home,x,rand);
  yield;burrow(g,l,+home,x,rand);yield;
  if(home)snailRide(g);
  yield;
  const [close,plants]=yield* separate(g);
  yield* giants(plants,home,rand);
  meadow(plants,home,x);yield;
  yield* carpet(plants,home,x,rand);
  const essential=close.index.length;
  fireflies(close,rand);
  close.index=nearFirst(close,essential);yield;
  const world=yield* close.pourInto(bank,inner);
  world.name=home?'Bulb home':'Fallen bell';
  plants.index=nearFirst(plants,plants.index.length);yield;
  const field=yield* plants.pourInto(bank,hollowPlants(uniforms,test));
  field.name='Hollow bluebells';
  shelves(view,deck,l,home,inner,outer,'Hollow');yield;
  // Keep the frame out of the foothold's bounds so it can be culled
  // independently when facing the other way.
  const ground=new Clay(),frame=new Clay(),border=hollowPlants(uniforms);
  foothold(ground,l,w,+home,x);yield;
  ground.index=nearFirst(ground,ground.index.length);
  ground.mesh(front,border).name='Hollow foothold';yield;
  rim(frame,edge,l.floor-l.y,rand);yield;
  frame.index=nearFirst(frame,frame.index.length);
  frame.mesh(front,border).name='Hollow rim';yield;
  let hinge;
  if(home){
    const coat=new Clay();bulbDoor(coat);
    hinge=group(bank,x-.090,0,-.078);
    coat.mesh(hinge,inner).name='Hollow door';
  }
  behindGlass(edge,[dome,world,field,bank.getObjectByName('Hollow shelf'),...(hinge?.children??[])]);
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
