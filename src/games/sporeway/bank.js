import { Mesh,ReplaceStencilOp,Shape,ShapeGeometry } from 'three';
import { Clay,group,TAU,paint } from './craft.js';
import { V } from './layout.js';

// What every world is built from, apart from its plants.
const {sin,cos,abs,PI}=Math;
// The cut in the wall that every world looks out of. `bank` lies behind the
// glass, `front` in the room. Both stay hidden until the world is shown.
export function aperture(stage,interior,l,home,mask,name){
  const x=abs(l.x),side=-l.sign;
  const bank=group(interior,0,l.y,0),front=group(stage,0,l.y,0);
  bank.visible=front.visible=false;
  bank.scale.x=front.scale.x=side;
  const edge=[],w=home?Math.max(1.016,l.radius+.19):Math.max(.89,l.radius+.115);
  const top=Math.max(1.49,l.height-l.y+.16);
  for(let i=0;i<=72;i++){
    const a=TAU*i/72,t=cos(a);
    const X=Math.sign(sin(a))*abs(sin(a))**.53*w*(1+.006*sin(7*a));
    const y=t>0?top*t**.49*(1+.008*sin(a*6)):Math.max(l.floor-l.y,-2.9*abs(t)**.55);
    edge.push(V(X,y,0));
  }
  const opening=new Mesh(new ShapeGeometry(new Shape(edge)),mask.material);
  opening.name=name+' opening';opening.renderOrder=-90;
  bank.add(opening);
  mask.opening=opening;mask.front=front;
  return {x,w,bank,front,edge};
}
// Half a sphere far behind everything. The shader paints it along each ray.
export function backdrop(bank,material,name){
  const g=new Clay();
  g.grid(24,12,(a,b)=>{
    const t=(a-.5)*PI,k=(b-.5)*PI,r=16*cos(k);
    g.vertex(r*sin(t),16*sin(k),-.001-r*cos(t),0xffffff);
  },false);
  const sky=g.mesh(bank,material);
  sky.name=name+' sky';sky.renderOrder=6;
  return sky;
}
// A recessed, lamplit turn at the end of the long shelf. Enclose the last
// stride on all sides, including for a player looking down into the flower.
export function passage(bank,x,u,test){
  const g=new Clay();
  const arch=(t,z)=>{
    const a=Math.PI*t;
    return V(x-.133*cos(a),.049+.143*sin(a),z);
  };
  const ring=[V(x-.133,-.012,0),...Array.from({length:17},(_,i)=>arch(i/16,0)),V(x+.133,-.012,0)];
  const rows=[[-.64,1.03,0x743c49],[-.652,1.09,0xffbd54],[-.67,1.1,0x9d4b34],
    [-1.02,1,0x683647],[-1.02,0,0x733647],[-.742,0,0xffef9d],[-.742,.96,0xffac43],[-.64,1.03,0x743c49]];
  g.grid(ring.length,rows.length-1,(t,v,i,j)=>{
    const [z,k,c]=rows[j],p=ring[i];
    g.vertex(x+(p.x-x)*k,.065+(p.y-.065)*k,z,c);
  });
  g.cord(ring.map(p=>p.setZ(-.64)),.008,0xe89c3c,6);
  g.mesh(bank,paint(u,'','','',test)).name='Passage';
}
// The travellers' ledge in two halves that meet at the glass.
export function shelves({x,bank,front},deck,l,home,inner,outer,name){
  const back=new Clay(),lip=new Clay();
  deck(back,x,home?-.30:-.82,0,l.sill);
  deck(lip,x,0,l.sill,l.sill);
  back.mesh(bank,inner).name=name+' shelf';
  lip.mesh(front,outer).name=name+' lip';
}
// Only the window can show what lies behind it, wherever the player looks.
// A world is painted after the bridge and the people, which stand in front of
// it: what they cover is then never worked out.
export function behindGlass(edge,meshes){
  const visible=edge.reduce((r,p)=>Math.max(r,p.length()),0);
  for(const mesh of meshes){
    const {geometry}=mesh;mesh.renderOrder||=1;
    geometry.boundingSphere.center.set(0,0,0);geometry.boundingSphere.radius=visible;
  }
}

// Still water and its reflections come after everything solid, so nothing is
// painted that a flower then covers. The water marks where it can be seen with
// one more stencil bit, and the reflection, which passes the depth test the
// other way round, lands only there. It is the very last solid thing: a chip
// that sorts by depth gives up on that once the test turns round.
const WET=0x20;
export function still(water,mirror){
  water.renderOrder=2;mirror.renderOrder=7;
  Object.assign(water.material,{stencilRef:128|WET,stencilFuncMask:128,stencilWriteMask:WET,stencilZPass:ReplaceStencilOp});
  Object.assign(mirror.material,{stencilRef:128|WET,stencilFuncMask:128|WET});
}
