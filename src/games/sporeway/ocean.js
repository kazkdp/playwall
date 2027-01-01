import { BufferGeometry,Mesh } from 'three';
import { Clay,group,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { aperture } from './lantern-grove.js';
import { voyage } from './homeward.js';
import { WATER,FILM,cloudMap,skyMaterial,waterMaterial,livingMaterial,mirrorMaterial } from './ocean-light.js';
import { deck,turban,lotusHome,lotusDoor,forest,raft,abyss,canoe,motes,reef } from './ocean-garden.js';

// The Lily Ocean. Both windows look out over the same still sea: the
// travellers leave a turban shell under the ringed giant and go home into a
// lotus on the other side. Below the waterline the glass shows the deep.
const giants=[
  {planet:[-.52,.41,-1,.33],axis:[.36,.80,.47],moon:[.24,.60,-1,.045],tint:[1,.46,.30],far:[.60,.055,-1,.150],farTint:[.24,.52,.60]},
  {planet:[-.52,.44,-1,.27],axis:[-.52,.74,.43],moon:[-1.02,.30,-1,.070],tint:[.60,.44,.96],far:[.02,.10,-1,.105],farTint:[.86,.40,.28]},
];
function facing([x,y,z,r]){const p=V(x,y,z).normalize();return {x:p.x,y:p.y,z:p.z,w:r}}

export function lilyOcean(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front,edge}=aperture(stage,interior,l,home,mask,'ocean');
  const g=new Clay(),rand=random(home?733:211),giant=giants[+home];
  const uniforms={...u,home:{value:+home},foot:{value:V(x,+home,l.sill)},
    heart:{value:{x:x-.114,y:home?-.02:-.30}},
    boat:{value:facing([0,0,-1,0])},planet:{value:facing(giant.planet)},moon:{value:facing(giant.moon)},
    far:{value:facing(giant.far)},farTint:{value:V(...giant.farTint)},
    ringAxis:{value:V(...giant.axis).normalize()},planetTint:{value:V(...giant.tint)},wind:{value:0}};

  const sky=new Clay();
  sky.grid(24,12,(a,b)=>{
    const t=(a-.5)*Math.PI,k=(b-.5)*Math.PI,r=16*Math.cos(k);
    sky.vertex(r*Math.sin(t),16*Math.sin(k),-.001-r*Math.cos(t),0xffffff);
  },false);
  const dome=sky.mesh(bank,skyMaterial(uniforms,test));
  dome.name='Ocean sky';dome.renderOrder=6;
  const sheet=new Clay();
  sheet.grid(24,16,(a,b)=>sheet.vertex((2*a-1)*(2+14*b),WATER,-15.4*b*b,0xffffff),false);
  const water=sheet.mesh(bank,waterMaterial(uniforms,test));
  water.name='Ocean surface';water.renderOrder=-60;

  // Everything tall enough to be mirrored goes first.
  const haze=forest(g,home,rand);
  if(home)lotusHome(g,x);else turban(g,x,-.72);
  canoe(g,!home);
  const mirrored=g.index.length;
  raft(g,home,x,rand);
  abyss(g,l,home,x,rand);
  const essential=g.index.length;
  motes(g,rand);
  const inner=livingMaterial(uniforms,test),outer=livingMaterial(uniforms);
  const world=g.mesh(bank,inner);
  world.name=home?'Lotus home':'Turban shell';
  // The reflection borrows the same buffers and covers only the tall, near things.
  const twin=new BufferGeometry();
  for(const key in world.geometry.attributes)twin.setAttribute(key,world.geometry.attributes[key]);
  twin.setIndex(world.geometry.index);twin.boundingSphere=world.geometry.boundingSphere;
  const mirror=new Mesh(twin,mirrorMaterial(uniforms,test));
  mirror.name='Ocean reflection';mirror.renderOrder=-50;
  mirror.geometry.setDrawRange(haze,mirrored-haze);bank.add(mirror);

  const back=new Clay(),lip=new Clay(),ground=new Clay(),film=new Clay();
  deck(back,x,home?-.30:-.82,0,l.sill);
  deck(lip,x,0,l.sill,l.sill);
  back.mesh(bank,inner).name='Ocean shelf';
  lip.mesh(front,outer).name='Ocean lip';
  reef(ground,l,w,home);
  ground.mesh(front,outer).name='Ocean foothold';
  // The rolled lip of water hides the cut edge of the window.
  film.tag=FILM;
  film.cord(edge.map(p=>V(p.x,Math.max(p.y,l.floor-l.y+.012),.002)),edge.map((p,i)=>.013+.003*Math.sin(i*.9)),0xffffff,9);
  film.mesh(front,outer).name='Ocean rim';

  const doors=[];
  if(home)for(const side of [-1,1]){
    const leaf=new Clay();lotusDoor(leaf,side);
    const hinge=group(bank,x+side*.100,0,-.086);
    leaf.mesh(hinge,inner).name=side<0?'Lotus door left':'Lotus door right';
    doors.push([hinge,side]);
  }
  // Only the window can show them, wherever the player looks.
  const visible=edge.reduce((r,p)=>Math.max(r,p.length()),0);
  for(const mesh of [dome,water,world,mirror]){
    mesh.geometry.boundingSphere.center.set(0,0,0);mesh.geometry.boundingSphere.radius=visible;
  }
  const at=V();
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const time=s.world.time;
    uniforms.wind.value=gust(time-(home?1.1:0));
    if(home)uniforms.boat.value.z=voyage(time,at);
    else{
      // Far out, one long quiet run across the reflected rings.
      const t=(time*.0105+.30)%1;
      at.set(.62-2.1*t,0,-2.15-.5*Math.sin(t*3));
      uniforms.boat.value.z=-Math.PI/2+.16*Math.sin(time*.2);
    }
    uniforms.boat.value.x=at.x;uniforms.boat.value.y=at.z;
    for(const [hinge,side] of doors)hinge.rotation.y=side*1.62*ease(s.door*2);
    mirror.visible=s.eye.y-l.y>WATER+.02;
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
