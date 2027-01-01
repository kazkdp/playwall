import { BufferGeometry,Mesh,Vector4 } from 'three';
import { Clay,group,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,backdrop,behindGlass,shelves } from './bank.js';
import { ICE,iceMap,frostSky,lakeMaterial,frostMaterial,frostMirror } from './frost-light.js';
import { iceHome,iceDoor,frozenWave,lake,below,flakes,deck,foothold,rim } from './frost-garden.js';

// Frostlight Lake. A wide frozen lake under the northern lights, ringed by
// crystals as tall as houses. The travellers walk out through the barrel of a
// wave that froze as it broke and go home into a hall of ice with a lamp in
// it. The glass also cuts through the ice: below it a narwhal goes round.
// Yields between small parts, see woodland.js.
// Ice is dear to paint, so the nearest pieces are drawn first and hide the rest.
// The reflection keeps the order they were made in, far to near.
function nearFirst({index,pos},end){
  const size=96,blocks=[];
  for(let i=0;i<end;i+=size){
    const k=index[i]*3;
    blocks.push([Math.hypot(pos[k],pos[k+1]-.4,pos[k+2]-1),i]);
  }
  blocks.sort((a,b)=>a[0]-b[0]);
  const out=[];
  for(const [,i] of blocks)for(let j=i;j<Math.min(end,i+size);j++)out.push(index[j]);
  for(let i=end;i<index.length;i++)out.push(index[i]);
  return out;
}
export function* frostlightLake(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Frost'),{x,w,bank,front,edge}=view;
  const rand=random(home?947:523);
  // Both banks look into the same ice.
  if(!u.frozen)u.frozen={value:yield* iceMap()};
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    wind:{value:0},flare:{value:0},whale:{value:new Vector4()}};
  const inner=frostMaterial(uniforms,test),outer=frostMaterial(uniforms);
  const dome=backdrop(bank,frostSky(uniforms,test),'Frost');
  const sheet=new Clay();
  sheet.grid(24,16,(a,b)=>sheet.vertex((2*a-1)*(2+14*b),ICE,-15.4*b*b,0xffffff),false);
  const ice=sheet.mesh(bank,lakeMaterial(uniforms,test));
  ice.name='Frost lake';ice.renderOrder=-60;

  // Everything tall enough to be mirrored goes first.
  const g=new Clay(),haze=yield* lake(g,home,x,rand);
  const mirrored=(home?iceHome:frozenWave)(g,x,rand);yield;
  yield* below(g,l,w,home,rand);
  const essential=g.index.length;
  flakes(g,rand);
  const order=nearFirst(g,essential);yield;
  const world=yield* g.pourInto(bank,inner);
  world.name=home?'Ice home':'Frozen wave';
  // The reflection borrows the same buffers and covers only the nearer things.
  const twin=new BufferGeometry();
  for(const key in world.geometry.attributes)twin.setAttribute(key,world.geometry.attributes[key]);
  twin.setIndex(g.index.slice(haze,mirrored));twin.boundingSphere=world.geometry.boundingSphere;
  const mirror=new Mesh(twin,frostMirror(uniforms,test));
  mirror.name='Frost reflection';mirror.renderOrder=-50;
  bank.add(mirror);yield;
  world.geometry.setIndex(order);yield;

  shelves(view,deck,l,home,inner,outer,'Frost');yield;
  const ground=new Clay(),frame=new Clay();
  foothold(ground,l,w,+home);
  ground.mesh(front,outer).name='Frost foothold';
  rim(frame,edge,l.floor-l.y);
  frame.mesh(front,outer).name='Frost rim';
  let hinge;
  if(home){
    const coat=new Clay();iceDoor(coat);
    hinge=group(bank,x-.090,0,-.078);
    coat.mesh(hinge,inner).name='Frost door';
  }
  behindGlass(edge,[dome,ice,world,mirror]);
  let last=0,lit=-9;
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const time=s.world.time,{count}=s.world.villages[s.world.map];
    uniforms.wind.value=gust(time-(home?1.1:0));
    // The sky brightens a little whenever somebody gets home.
    if(count!==last){last=count;lit=time}
    uniforms.flare.value=ease((time-lit)/.9)*(1-ease((time-lit-1.2)/3.4));
    const a=time*.085+(home?2.4:0),deepest=Math.max(l.floor-l.y+.25,ICE-.60);
    uniforms.whale.value.set((home?-.20:-.10)+.66*Math.cos(a),-.98-.42*Math.sin(a),
      Math.atan2(-.66*Math.sin(a),-.42*Math.cos(a)),deepest+.025*Math.sin(time*.3));
    if(home)hinge.rotation.y=1.54*ease(s.door*2);
    mirror.visible=s.eye.y-l.y>ICE+.02;
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
