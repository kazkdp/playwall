import { Vector4 } from 'three';
import { Clay,group,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture } from './bank.js';
import { flight } from './homeward.js';
import { hiveSky,hiveMaterial } from './hive-light.js';
import { heights,nearby,threshold,capDoor,motes,deck,foothold,rim,bumblebee } from './hive-garden.js';

// Honeycomb Heights. Both windows open high among giant trees, above a sea
// of mist. Wild combs hang from every bough and the cells are the houses:
// the travellers leave through one beside the honey falls and go home
// through another in the city across the valley.
export function honeycombHeights(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front,edge}=aperture(stage,interior,l,home,mask,'hive');
  const rand=random(home?509:137);
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    wind:{value:0},bee:{value:new Vector4()}};
  const inner=hiveMaterial(uniforms,test),outer=hiveMaterial(uniforms);
  const shell=new Clay();
  shell.grid(24,12,(a,b)=>{
    const t=(a-.5)*Math.PI,k=(b-.5)*Math.PI,r=16*Math.cos(k);
    shell.vertex(r*Math.sin(t),16*Math.sin(k),-.001-r*Math.cos(t),0xffffff);
  },false);
  const dome=shell.mesh(bank,hiveSky(uniforms,test));
  dome.name='Hive sky';dome.renderOrder=6;

  const g=new Clay();
  // Near things first, so they hide the detail behind them.
  threshold(g,x,home?-.088:-.735,home?{left:.37,right:.36,top:1.16,bottom:.34,roll:.20,r:.0285}:
    {left:.34,right:.42,top:.98,bottom:.30,roll:.18,r:.0285},home?2.7:6.2);
  nearby(g,home,x,l,rand);
  bumblebee(g,rand);
  heights(g,home,x,l,rand);
  const essential=g.index.length;
  motes(g,rand);
  const world=g.mesh(bank,inner);
  world.name=home?'Comb city':'Honey falls';
  const back=new Clay(),lip=new Clay(),ground=new Clay();
  deck(back,x,home?-.30:-.82,0,l.sill);
  deck(lip,x,0,l.sill,l.sill);
  back.mesh(bank,inner).name='Hive shelf';
  lip.mesh(front,outer).name='Hive lip';
  foothold(ground,l,w,+home);
  ground.mesh(front,outer).name='Hive foothold';
  const bead=new Clay();
  rim(bead,edge,l.floor-l.y);
  bead.mesh(front,outer).name='Hive rim';
  let hinge;
  if(home){
    const cap=new Clay();capDoor(cap);
    hinge=group(bank,x-.1016,0,-.076);
    cap.mesh(hinge,inner).name='Hive door';
  }
  // Only the window can show them, wherever the player looks.
  const visible=edge.reduce((r,p)=>Math.max(r,p.length()),0);
  for(const mesh of [dome,world]){
    mesh.geometry.boundingSphere.center.set(0,0,0);mesh.geometry.boundingSphere.radius=visible;
  }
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
