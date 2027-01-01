import { Vector4 } from 'three';
import { Clay,group,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture } from './bank.js';
import { float } from './homeward.js';
import { clockwork,roomSeeds,noPoses } from './clocks.js';
import { meadowSky,meadowMaterial } from './meadow-light.js';
import { plants,hollowStalk,budHome,budDoor,ladybird,perch,pollen,deck,foothold,rim } from './meadow-garden.js';

// Dandelion Meadow. Clocks as big as houses stand against a low sun, over a
// valley that is gold with flowers to the skyline. The plants grow up from
// the real floor and the path runs through at the height of their heads.
// The travellers leave through a hollow stalk and go home into a great bud,
// which opens a little further for everyone who gets there.
export function dandelionMeadow(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front,edge}=aperture(stage,interior,l,home,mask,'meadow');
  const rand=random(home?821:367),low=l.floor-l.y;
  const hero=home?new Vector4(-.80,.98,-2.10,.56):new Vector4(x-1.02,.80,-1.30,.47);
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},low:{value:low},
    wind:{value:0},blow:{value:0},ease:{value:0},puff:{value:9},rider:{value:new Vector4(0,9,-9,0)},
    hero:{value:hero},bug:{value:V(perch(home).x,perch(home).z,perch(home).r)},poses:{value:noPoses()}};
  const inner=meadowMaterial(uniforms,test),outer=meadowMaterial(uniforms);
  const shell=new Clay();
  shell.grid(24,12,(a,b)=>{
    const t=(a-.5)*Math.PI,k=(b-.5)*Math.PI,r=16*Math.cos(k);
    shell.vertex(r*Math.sin(t),16*Math.sin(k),-.001-r*Math.cos(t),0xffffff);
  },false);
  const dome=shell.mesh(bank,meadowSky(uniforms,test));
  dome.name='Meadow sky';dome.renderOrder=6;

  const g=new Clay(),clocks=clockwork();
  // Near things first, so they hide the detail behind them.
  if(home)budHome(g,x,low);else hollowStalk(g,x,low);
  const essential=plants(g,clocks,home,x,low,hero,rand);
  ladybird(g);
  const most=g.index.length;
  pollen(g,rand);
  for(let i=0;i<46;i++)clocks.parachute(1,V(0,.02+1.35*rand()**1.2,-.75-5.5*rand()**1.5),rand(),.050+.035*rand());
  for(let i=0;i<30;i++)clocks.parachute(3,V(rand()-.5,rand()-.35,rand()-.3),rand(),.055+.02*rand());
  if(home)for(let i=0;i<3;i++)clocks.parachute(2,V(),(i+.5)/4,.125);
  const world=g.mesh(bank,inner);
  world.name=home?'Golden bud':'Hollow stalk';
  clocks.mesh(bank,uniforms,test).name='Dandelion clocks';
  const back=new Clay(),lip=new Clay(),ground=new Clay(),frame=new Clay();
  deck(back,x,home?-.30:-.82,0,l.sill);
  deck(lip,x,0,l.sill,l.sill);
  back.mesh(bank,inner).name='Meadow shelf';
  lip.mesh(front,outer).name='Meadow lip';
  foothold(ground,l,w,+home);
  ground.mesh(front,outer).name='Meadow foothold';
  rim(frame,edge,low,rand);
  frame.mesh(front,outer).name='Meadow rim';
  let hinge,flights;
  if(home){
    const coat=new Clay();budDoor(coat);
    hinge=group(bank,x-.090,0,-.078);
    coat.mesh(hinge,inner).name='Meadow door';
  }else flights=roomSeeds(front,bank,uniforms,test,l,hero);
  // Only the window can show them, wherever the player looks.
  const visible=edge.reduce((r,p)=>Math.max(r,p.length()),0);
  for(const mesh of [dome,world]){
    mesh.geometry.boundingSphere.center.set(0,0,0);mesh.geometry.boundingSphere.radius=visible;
  }
  const at=V();
  let last=0,loose=-9,before=0;
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const time=s.world.time,{count}=s.world.villages[3],season=time-(home?1.1:0);
    uniforms.wind.value=gust(season);
    uniforms.blow.value+=uniforms.wind.value*Math.min(.1,Math.max(0,time-before));before=time;
    // Every arrival shakes seeds loose, and so does every gust.
    if(count!==last){last=count;loose=time}
    if(season%18>8.6&&season%18<8.8&&time-loose>4.5)loose=time;
    uniforms.puff.value=time-loose;
    if(home){
      const yaw=float(time,at);
      uniforms.rider.value.set(at.x,at.y,at.z,yaw);
      hinge.rotation.y=1.54*ease(s.door*2);
    }else flights(s,season%18);
    uniforms.ease.value=+(quality<=.51);
    world.geometry.setDrawRange(0,quality>.66?world.geometry.index.count:quality>.51?most:essential);
  };
}
