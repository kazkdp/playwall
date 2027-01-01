// The hollow stalk the seed roost is built in. Metres from the original
// sill height. +X is the lane side, +Z points into the room.
import { TAU } from './craft.js';
import { V,ease } from './layout.js';

const {sin,cos,PI,abs}=Math;
export const STEM=1,ARCH=5;

// The arrival stem is an open shell. The exact vertices on the inner
// edge of the cut continue into the tunnel. The last footstep is at -.18.
export function wallPoint(x,y,a,extra=0){
  const t=ease((y-.25)/.523),root=1-ease((y+.095)/.58);
  const r=.246+.14*root+.045*ease((y-.58)/.21);
  const rib=(.005*cos(13*a-5*y)+.003*sin(24*a+y*7))*ease(abs(sin(a))/.65);
  return V(x+.062*t+(r+rib+extra)*sin(a),y,-.442-.406*t+(r+rib+extra)*cos(a));
}
export function hollowStem(g,x){
  const rows=[[-.56,0],[-.29,0],[-.13,0],[-.067,0],[-.048,.103],[0,.103],[.078,.103]];
  for(let i=1;i<=14;i++){
    const a=i*PI/28;
    rows.push([.078+.122*sin(a),.103*cos(a)]);
  }
  for(const y of [.238,.295,.365,.43,.499,.56,.62,.687,.72,.795])rows.push([y,0]);
  function surface(y,u,gap){
    const r=.246+.14*(1-ease((y+.095)/.58))+.045*ease((y-.58)/.21);
    const cut=Math.asin(gap/r),a=cut+u*(TAU-2*cut);
    return wallPoint(x,y,a);
  }
  g.tag=STEM;
  g.grid(48,rows.length-1,(u,v,i,j)=>{
    const [y,gap]=rows[j],p=surface(y,u,gap);
    const heat=1-ease((Math.hypot(p.x-x,p.y-.083,p.z+.097)-.1)/.145);
    const k=(.86+.087*cos(15*TAU*u-y*2))*(.54+.46*ease((y+.251)/.36))*(1-.36*ease((y-.44)/.29));
    g.vertex(p.x,p.y,p.z,heat>.43?0xffb457:0xffe3af,k+.35*heat);
  },false);
  // Horseshoe cross-section, each ring slightly smaller and deeper.
  const arch=rows.slice(4,21);
  const points=arch.map(([y,w])=>surface(y,0,w));
  for(let i=arch.length-2;i>=0;i--)points.push(surface(arch[i][0],1,arch[i][1]));
  const tunnel=[[1,0,0xffb053],[1.021,-.047,0xffcc72],[.98,-.038,0xfda144],
    [.915,-.042,0x8b3e23],[.842,-.054,0x492032],[.82,-.091,0x7f3523],
    [.798,-.13,0xc45b24],[.77,-.188,0xfaa036],[.72,-.245,0xffcc66],[.33,-.3,0xffdf88],[0,-.31,0xfff4c8]];
  g.tag=ARCH;
  g.grid(points.length-1,tunnel.length-1,(u,v,i,j)=>{
    const a=points[i],[k,z,c]=tunnel[j];
    g.vertex(x+(a.x-x)*k,.056+(a.y-.056)*k,j===0?a.z:z,c);
  },false);
  // Extend the jambs below the step so views along the floor stay sealed.
  g.grid(1,tunnel.length-1,(u,v,i,j)=>{
    const [k,z,col]=tunnel[j];
    g.vertex(x+(u-.5)*.206*k,.056-.104*k,j?z:points[0].z,col,.58);
  },false);
}
