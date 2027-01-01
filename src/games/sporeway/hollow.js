import { Vector4 } from 'three';
import { Clay,group,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture } from './bank.js';
import { amble } from './homeward.js';
import { hollowSky,hollowMaterial } from './hollow-light.js';
import { meadow,carpet,giants,fallenBell,bulbHome,bulbDoor,burrow,snailRide,fireflies,deck,foothold,rim } from './hollow-garden.js';

// Bluebell Hollow. A moonlit valley full of bluebells, from flowers the size
// of a hand to bells as big as houses. The travellers walk out of a bell
// that has bowed to the ground and go home into the glowing bulb of another.
// The glass also cuts through the turf: under the flowers lies a burrow.
export function bluebellHollow(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front,edge}=aperture(stage,interior,l,home,mask,'hollow');
  const rand=random(home?733:419);
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    wind:{value:0},ring:{value:0},snail:{value:new Vector4()}};
  const inner=hollowMaterial(uniforms,test),outer=hollowMaterial(uniforms);
  const shell=new Clay();
  shell.grid(24,12,(a,b)=>{
    const t=(a-.5)*Math.PI,k=(b-.5)*Math.PI,r=16*Math.cos(k);
    shell.vertex(r*Math.sin(t),16*Math.sin(k),-.001-r*Math.cos(t),0xffffff);
  },false);
  const dome=shell.mesh(bank,hollowSky(uniforms,test));
  dome.name='Hollow sky';dome.renderOrder=6;

  const g=new Clay();
  // Near things first, so they hide the detail behind them.
  if(home)bulbHome(g,x);else fallenBell(g,x);
  burrow(g,l,+home,x,rand);
  if(home)snailRide(g);
  giants(g,home,x,rand);
  meadow(g,home,x);
  carpet(g,home,x,rand);
  const essential=g.index.length;
  fireflies(g,rand);
  const world=g.mesh(bank,inner);
  world.name=home?'Bulb home':'Fallen bell';
  const back=new Clay(),lip=new Clay(),ground=new Clay(),frame=new Clay();
  deck(back,x,home?-.30:-.82,0,l.sill);
  deck(lip,x,0,l.sill,l.sill);
  back.mesh(bank,inner).name='Hollow shelf';
  lip.mesh(front,outer).name='Hollow lip';
  foothold(ground,l,w,+home);
  ground.mesh(front,outer).name='Hollow foothold';
  rim(frame,edge,l.floor-l.y,rand);
  frame.mesh(front,outer).name='Hollow rim';
  let hinge;
  if(home){
    const coat=new Clay();bulbDoor(coat);
    hinge=group(bank,x-.090,0,-.078);
    coat.mesh(hinge,inner).name='Hollow door';
  }
  // Only the window can show them, wherever the player looks.
  const visible=edge.reduce((r,p)=>Math.max(r,p.length()),0);
  for(const mesh of [dome,world]){
    mesh.geometry.boundingSphere.center.set(0,0,0);mesh.geometry.boundingSphere.radius=visible;
  }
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
