import { Clay,group,nearFirst,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture,behindGlass,shelves } from './bank.js';
import { groveSky,groveMaterial,groveForest,groveMaps,PANE,HATCH,SHELF,HALL,LIP,BEACON } from './grove-light.js';
import { homeStem,homeDoor,hillside,village,forest,undergrowth,lanterns,bridges,spores,plan,deck,posts,foothold,rim } from './grove-garden.js';

// Keep the little windows and the entrance in a separate shader.
// The rest of the forest never needs to see inside a house.
const detail=new Set([PANE,HATCH,SHELF,HALL,LIP,BEACON]);
function* separate(g){
  const close=new Clay(),trees=new Clay(),ids=new Uint32Array(g.parts.length);
  for(let i=0;i<g.parts.length;i++){
    const tag=g.parts[i],to=detail.has(Math.round(tag))?close:trees,k=i*3;
    ids[i]=to.parts.length;to.tag=tag;
    to.raw(g.pos[k],g.pos[k+1],g.pos[k+2],g.colors[k],g.colors[k+1],g.colors[k+2]);
    if(i%4096===4095)yield;
  }
  for(let i=0;i<g.index.length;i+=3){
    const a=g.index[i],to=detail.has(Math.round(g.parts[a]))?close:trees;
    to.index.push(ids[a],ids[g.index[i+1]],ids[g.index[i+2]]);
    if(i%24000===23997)yield;
  }
  return [close,trees];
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
  dome.name='Grove sky';dome.renderOrder=6;
  return dome;
}

// Lantern Grove. A valley where everything is a mushroom: the trees, the
// houses and the ledge underfoot. The travellers step out of a red toadstool
// at sunset and go home into the big orange one, at the foot of a hill full of
// small houses. Every arrival lights another, and the dark lights the rest.
// Yields between small parts, see woodland.js.
export function* lanternGrove(stage,interior,l,home,u,mask,test){
  const view=aperture(stage,interior,l,home,mask,'Grove'),{x,w,bank,front,edge}=view;
  const rand=random(home?793:99),low=l.floor-l.y;
  const maps=yield* groveMaps(u.cloudy.value);
  const uniforms={...u,...maps,home:{value:+home},foot:{value:V(x,+home,l.sill)},low:{value:low},wind:{value:0}};
  const inner=groveMaterial(uniforms,test),outer=groveMaterial(uniforms);
  const dome=yield* sky(bank,groveSky(uniforms,test));

  const g=new Clay(),houses=plan(home),doors=houses.map(({X,z,k})=>[X,z+k*.45,k*.45]);
  const scene={low,home:+home,x,rand,houses,doors};
  // Near things first, so they hide the detail behind them.
  homeStem(g,x,low,home);posts(g,x,home);yield;
  yield* village(g,scene);
  bridges(g,scene);lanterns(g,scene);yield;
  yield* hillside(g,scene);yield;
  yield* forest(g,scene);
  const [close,trees]=yield* separate(g);
  close.index=nearFirst(close,close.index.length);yield;
  const villageMesh=yield* close.pourInto(bank,inner);
  villageMesh.name=home?'Lantern village':'Red toadstool';
  const essential=trees.index.length;
  yield* undergrowth(trees,scene);
  spores(trees,scene);yield;
  trees.index=nearFirst(trees,essential);yield;
  const world=yield* trees.pourInto(bank,groveForest(uniforms,test));
  world.name='Grove forest';
  shelves(view,deck,l,home,inner,outer,'Grove');yield;
  const ground=new Clay(),frame=new Clay(),border=groveForest(uniforms);
  foothold(ground,l,w,+home);
  ground.mesh(front,border).name='Grove foothold';
  rim(frame,edge,low,rand);
  frame.mesh(front,border).name='Grove rim';
  let hinge;
  if(home){
    const planks=new Clay();homeDoor(planks);
    // The frame leans back with the stem, so the door does too. Upright,
    // its top would stand out through the frame when it opens.
    const jamb=group(bank,x-.090,0,-.072);jamb.rotation.x=-.19;
    hinge=group(jamb);
    planks.mesh(hinge,inner).name='Grove door';
  }
  behindGlass(edge,[dome,villageMesh,world,bank.getObjectByName('Grove shelf'),...(hinge?.children??[])]);
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    uniforms.wind.value=gust(s.world.time-(home?1.1:0));
    if(hinge)hinge.rotation.y=1.54*ease(s.door*2);
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
