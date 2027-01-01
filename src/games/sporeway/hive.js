import { Clay,group,nearFirst,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,behindGlass,shelves } from './bank.js';
import { hiveSky,hiveMaterial,hiveMaps,hiveCanopy,COMB } from './hive-light.js';
import { heights,nearby,threshold,capDoor,motes,deck,foothold,rim } from './hive-garden.js';

// Keep all the wells on the near boughs, including those under the sill.
// A triangle belongs to one surface. The two groups share no vertices.
function* separate(g){
  const near=new Clay(),trees=new Clay(),ids=new Uint32Array(g.parts.length);
  for(let i=0;i<g.parts.length;i++){
    const tag=g.parts[i],to=tag===COMB?near:trees,k=i*3;
    ids[i]=to.parts.length;to.tag=tag;
    to.raw(g.pos[k],g.pos[k+1],g.pos[k+2],g.colors[k],g.colors[k+1],g.colors[k+2]);
    if(i%4096===4095)yield;
  }
  for(let i=0;i<g.index.length;i+=3){
    const a=g.index[i],to=g.parts[a]===COMB?near:trees;
    to.index.push(ids[a],ids[g.index[i+1]],ids[g.index[i+2]]);
    if(i%24000===23997)yield;
  }
  return [near,trees];
}

function* sky(bank,material){
  const g=new Clay();
  for(let row=0;row<6;row++){
    g.grid(80,8,(a,b)=>{
      const t=(a-.5)*Math.PI,k=((row+b)/6-.5)*Math.PI,r=16*Math.cos(k);
      g.vertex(r*Math.sin(t),16*Math.sin(k),-.001-r*Math.cos(t),0xffffff);
    },false);
    yield;
  }
  const dome=yield* g.pourInto(bank,material);
  dome.name='Hive sky';dome.renderOrder=6;
  return dome;
}

// Honeycomb Heights. Both windows open high among giant trees, above a sea
// of mist. Wild combs hang from every bough and the cells are the houses:
// the travellers leave through one beside the honey falls and go home
// through another in the city across the valley.
// Yields between small parts, see woodland.js.
export function* honeycombHeights(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Hive'),{x,w,bank,front,edge}=view;
  const rand=random(home?509:137);
  const maps=yield* hiveMaps(u.cloudy.value);
  const uniforms={...u,...maps,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    wind:{value:0}};
  const inner=hiveMaterial(uniforms,test),outer=hiveMaterial(uniforms);
  const dome=yield* sky(bank,hiveSky(uniforms,test));

  const nearbyClay=new Clay();
  yield* nearby(nearbyClay,home,x,l,rand);
  const [close,g]=yield* separate(nearbyClay);
  // Near things first, so they hide the detail behind them.
  threshold(close,x,home?-.088:-.735,home?{left:.37,right:.36,top:1.24,bottom:.34,roll:.20,r:.0285}:
    {left:.34,right:.42,top:1.20,bottom:.30,roll:.18,r:.0285},home?2.7:6.2);yield;
  close.index=nearFirst(close,close.index.length);yield;
  const wells=yield* close.pourInto(bank,inner);
  wells.name=home?'Comb city':'Honey falls';
  yield* heights(g,home,rand);
  const essential=g.index.length;
  motes(g,rand);
  g.index=nearFirst(g,essential);yield;
  const world=yield* g.pourInto(bank,hiveCanopy(uniforms,test));
  world.name='Hive canopy';
  shelves(view,deck,l,home,inner,outer,'Hive');yield;
  const ground=new Clay(),bead=new Clay();
  foothold(ground,l,w,+home);
  const [cells,plants]=yield* separate(ground),border=hiveCanopy(uniforms);
  cells.mesh(front,outer).name='Hive foothold';
  plants.mesh(front,border).name='Hive roots';yield;
  rim(bead,edge,l.floor-l.y);
  bead.mesh(front,border).name='Hive rim';
  let hinge;
  if(home){
    const cap=new Clay();capDoor(cap);
    hinge=group(bank,x-.1016,0,-.076);
    cap.mesh(hinge,inner).name='Hive door';
  }
  behindGlass(edge,[dome,wells,world,bank.getObjectByName('Hive shelf'),...(hinge?.children??[])]);
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const time=s.world.time;
    uniforms.wind.value=gust(time-(home?1.1:0));
    if(hinge)hinge.rotation.y=1.54*ease(s.door*2);
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
