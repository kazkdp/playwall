// Temporary planting for the old valley and the download fallback. All of
// it lives at the end of the opaque shore draw, removed on a new bake.
import { springPlan } from './valley-layout.js';

const {sin,cos,PI}=Math;
export function buildShelter(b,s) {
  const {nest,root,scale}=springPlan({source:s,xAt:x=>x,yAt:y=>y,sy:1});
  const {mound,grid,vertex,pole}=b;
  b.start('Root and reed shelter','shore');
  // With the cliff gone the far trees read against the sky. Frame a
  // gap in each window with uneven, overlapping crowns and forked limbs.
  for(const side of [-1,1]) for(let i=0;i<10;i++) {
    const d=3.68+.93*b.rand();
    const spread=(i%2 ? -1:1)*(.20+.125*Math.floor(i/2)+.08*b.rand());
    const x=side*s.centre(d)+s.width(d)*spread;
    const y=s.ground(x,d)-.095, h=s.h*(.60+.62*b.rand());
    const base=[x,y,-d],fork=[x+.041*h*sin(i),y+.50*h,-d];
    pole(base,fork,h*.047,h*.027,0x554333,5);
    for(let j=0;j<3;j++) {
      const top=[x+h*((j-1)*.14+.052*sin(i+j)),y+h*((j===1?.89:.65)+.088*cos(i*2+j)),-d+.076*h*sin(j*3+i)];
      const r=h*(.17+.08*b.rand());
      pole(fork,top,h*.026,h*.009,0x65553d,4);
      mound(top,r*1.19,r*(j===1?1.28:.89),r,[0x28654a,0x487534,0x447453,0x739036][(i+j)%4],6);
    }
  }
  // A low, broken shore leaves the distant trees and mountains visible.
  for(let i=0;i<13;i++) {
    const t=i/12, x=2*t-1, d=2.82+.37*sin(t*PI)+.09*cos(i*4);
    const y=.07+.24*x*x+.046*cos(i*3.5);
    const r=scale*(.18+.047*cos(i*6.7)), h=s.h*y;
    const p=[s.spring(d)+x*s.width(d)*.48,s.water+h*.47,-d];
    mound(p,r*1.48,h*.74,.25,i%3?0x56665c:0x465963,7);
    mound([p[0],p[1]+.64*h,p[2]],r*1.12,h*.24,.18,0x628134,6);
  }
  // A gnarled cantilever from the bank. The bird stands at the near lip.
  const point=(t,r=0,a=0)=>[
    root[0]+(nest[0]-root[0])*t+scale*(.09*sin(PI*t)+r*cos(a)),
    root[1]+(nest[1]-root[1])*t+scale*(-.086*sin(t*PI)-.054*t+r*sin(a)),
    root[2]+(nest[2]-root[2])*t+scale*r*.21*cos(a)];
  grid(10,17,(u,t)=>{
    const a=2*PI*u, r=(.109-.066*t)*(.93+.12*sin(3*a+12*t)+.07*cos(4*a));
    vertex(point(t,r,a),0x69402b,.74+.35*sin(a)+.09*cos(4*a+8*t));
  });
  mound(point(1),scale*.064,scale*.054,scale*.078,0x61442d);
  for(let i=0;i<7;i++) {
    const p=point(i*.121,.069-.005*i,1.91);
    mound(p,scale*.066,scale*.042,scale*.144,0x75842e,5);
  }
  const [x,y,z]=nest;
  const reed=(a,r,h)=>[x+scale*r*cos(a),y+scale*h,z+scale*(r*.88*sin(a)-.081)];
  mound(reed(0,0,-.022),scale*.114,scale*.047,scale*.093,0x603724);
  for(let i=0;i<5;i++) grid(19,4,(u,v)=>{
    const a=u*2*PI, strand=v*2*PI;
    const r=.089+.006*i+.007*sin(3*a+i)+.009*cos(strand);
    vertex(reed(a,r,-.026+.013*i+.008*sin(6*a+i)+.008*sin(strand)),i%2?0x9f602a:0xb48043,.75+.24*sin(strand));
  });
  for(let i=0;i<9;i++)pole(reed(i,.119,.016),reed(i+.81,.109,.041+.015*sin(i)),.004*scale,.002*scale,0xc49656,4);
}
