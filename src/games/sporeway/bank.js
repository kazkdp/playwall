import { Mesh,Shape,ShapeGeometry } from 'three';
import { group,TAU } from './craft.js';
import { V } from './layout.js';

const {sin,cos,abs}=Math;
// The cut in the wall that every world looks out of.
export function aperture(stage,interior,l,home,mask,world){
  const x=abs(l.x),side=home?-l.sign:l.sign;
  const bank=group(interior,0,l.y,0),front=group(stage,0,l.y,0);
  bank.scale.x=front.scale.x=side;
  const names={hive:'Hive',ocean:'Ocean',hollow:'Hollow',meadow:'Meadow'};
  const edge=[],w=home?Math.max(1.016,l.radius+.19):Math.max(.89,l.radius+.115);
  const top=Math.max(1.49,l.height-l.y+.16);
  for(let i=0;i<=72;i++){
    const a=TAU*i/72,t=cos(a);
    const X=Math.sign(sin(a))*abs(sin(a))**.53*w*(1+.006*sin(7*a));
    const y=t>0?top*t**.49*(1+.008*sin(a*6)):Math.max(l.floor-l.y,-2.9*abs(t)**.55);
    edge.push(V(X,y,0));
  }
  const opening=new Mesh(new ShapeGeometry(new Shape(edge)),mask);
  opening.name=names[world]+' opening';opening.renderOrder=-90;
  bank.add(opening);
  return {x,w,bank,front,edge};
}
