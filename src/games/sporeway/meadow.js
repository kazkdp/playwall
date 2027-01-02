import { Vector4 } from 'three';
import { Clay,group,nearFirst,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,backdrop,behindGlass,shelves } from './bank.js';
import { float } from './homeward.js';
import { clockwork,roomSeeds,noPoses } from './clocks.js';
import { meadowSky,meadowMaterial } from './meadow-light.js';
import { plants,hollowStalk,budHome,budDoor,ladybird,perch,pollen,deck,foothold,rim } from './meadow-garden.js';

// Dandelion Meadow. Clocks as big as houses stand against a low sun, over a
// valley that is silver with down to the skyline. The plants grow up from
// the real floor and the path runs through at the height of their heads.
// The travellers go home into a hollow stalk or a great bud,
// which opens a little further for everyone who gets there.
// Yields between small parts, see woodland.js.
export function* dandelionMeadow(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Meadow'),{x,w,bank,front,edge}=view;
  const rand=random(home?821:367),low=l.floor-l.y,stand=perch(home);
  const hero=home?new Vector4(-.80,.98,-2.10,.56):new Vector4(x-1.02,.80,-1.30,.47);
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},low:{value:low},
    wind:{value:0},blow:{value:0},ease:{value:0},puff:{value:9},rider:{value:new Vector4(0,9,-9,0)},
    hero:{value:hero},bug:{value:V(stand.x,stand.z,stand.r)},poses:{value:noPoses()}};
  const inner=meadowMaterial(uniforms,test),outer=meadowMaterial(uniforms);
  const dome=backdrop(bank,meadowSky(uniforms,test),'Meadow');

  const g=new Clay(),clocks=clockwork();
  // Near things first, so they hide the detail behind them.
  if(home)budHome(g,clocks,x,low);else hollowStalk(g,x,low);
  yield;
  const essential=yield* plants(g,clocks,home,x,low,hero,rand);
  g.index=nearFirst(g,essential);yield;
  ladybird(g);
  const most=g.index.length;
  pollen(g,rand);
  for(let i=0;i<46;i++)clocks.parachute(1,V(0,.02+1.35*rand()**1.2,-.75-5.5*rand()**1.5),rand(),.050+.035*rand());
  for(let i=0;i<30;i++)clocks.parachute(3,V(rand()-.5,rand()-.35,rand()-.3),rand(),.055+.02*rand());
  if(home)for(let i=0;i<3;i++)clocks.parachute(2,V(),(i+.5)/4,.125);
  const world=yield* g.pourInto(bank,inner);
  world.name=home?'Golden bud':'Hollow stalk';
  clocks.mesh(bank,uniforms,test).name='Dandelion clocks';yield;
  shelves(view,deck,l,home,inner,outer,'Meadow');yield;
  const ground=new Clay(),frame=new Clay();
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
  behindGlass(edge,[dome,world]);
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
    }else flights(s,s.reveal===1?season%18:0);
    uniforms.ease.value=+(quality<=.51);
    world.geometry.setDrawRange(0,quality>.66?world.geometry.index.count:quality>.51?most:essential);
  };
}
