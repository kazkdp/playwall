import { TAU } from './craft.js';

// Short, irregular velvet mounds. The dark rolled edge sinks into its
// support. A tighter second contour breaks up the skyline of the crown.
export function cushion(g,x,y,z,rx,ry,rz,phase,n=9){
  const base=g.parts.length,tint=.92+.12*Math.cos(phase);
  g.grid(n,3,(u,v,i,j)=>{
    const a=u*TAU,k=Math.sin(3*a+phase)+.54*Math.cos(5*a-phase);
    const r=[.69,1,.91,.56][j]*(1+.119*k);
    const h=[-.41,.035,.54,.87][j]+.124*k*r;
    g.vertex(x+rx*r*Math.sin(a),y+h*ry,z+rz*r*Math.cos(a),0xffffff,
      [.22,.48,.87,1.06][j]*(tint+.073*k));
  });
  const tip=g.parts.length,last=base+3*n;
  g.vertex(x,y+ry,z,0xffffff,1.15*tint);
  for(let i=0;i<n;i++)g.index.push(last+i,last+(i+1)%n,tip);
}
