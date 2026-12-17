// A second shoot follows the bank to the bridge. Delay is measured in
// seconds from the SAME soil contact as the two climbing room vines.
import {Vector4} from 'three';
import {rng} from './sky.js';
import {INK,LANTERN} from './pigment.js';
import {ARCH_RADIUS,BRIDGE,DECK,DECK_DROP,course} from './course.js';

const {PI,sin,cos}=Math;
export function glassvineMeadow(b,params,shelf,hillside,shore,soil) {
  const random=rng(8742);
  b.paper=INK;

  // Folded silver-green fronds with a lit spine and a curled golden tip.
  function fern([x,y,z],r) {
    for(let i=0;i<9;i++) {
      const a=i*2.4+.8*random(),h=r*(.53+.6*random());
      const s=sin(a),c=cos(a),bend=.42+.6*random();
      for(let j=0;j<=5;j++) {
        const t=j/5,reach=t**1.6*h*bend;
        const w=h*(.013+.108*sin(PI*t));
        const k=b.xyz.length/3;
        for(const side of [-1,0,1]) {
          const p=[x+c*reach-s*w*side,y+h*(sin(2*t)-.12)-Math.abs(side)*w*.56,z+s*reach+c*w*side];
          const tint=j===5?0xffca66:side===0?0xabb457:side>0?0x276660:0x37775b;
          b.pt(p,tint,.32+.68*t,t*t*h*.36);
        }
        if(j) for(const q of [k,k+1]) b.idx.push(q-3,q-2,q,q-2,q+1,q);
      }
    }
  }
  for(const [d,r] of [[2.54,.5],[3.61,.72],[4.15,1.23],[5.27,.75],[6.41,1.26]]) {
    for(const side of [-1,1]) for(let i=0;i<2;i++)
      fern(hillside(side,d+.22*i,r+.27*random()),.16+.25*random());
  }
  for(const [x,t] of [[-.371,.62],[-.226,.68],[.391,.62],[.294,.73]]) fern(shelf(x,t),.13);

  function light(p,col,delay,amount,wind=0) {
    const k=b.pt(p,col,1,wind);
    b.wash[4*k]=delay;
    b.wash[4*k+1]=amount;
    b.wash[4*k+2]=LANTERN;
    return k;
  }

  // Small suspended bells on hooked stems. Every point is part of
  // the existing opaque landscape draw, including the lit filaments.
  function bell([x,y,z],height,delay,side) {
    const h=height,w=h*.36*side;
    for(let j=0;j<=6;j++) {
      const t=j/6,px=x+w*t*t,py=y+h*(sin(t*1.9)-.04);
      const k=b.pt([px-.013*h,py,z],0x528058,.72,t*h*.25);
      b.pt([px+.013*h,py,z],0xe9b455,.97,t*h*.25);
      if(j) b.idx.push(k-2,k-1,k,k-1,k,k+1);
    }
    const neck=y+h*(sin(1.9)-.04);
    for(let j=0;j<=3;j++) for(let i=0;i<=8;i++) {
      const a=i*PI/4,t=j/3,r=h*[.025,.098,.103,.173][j];
      const p=[x+w+cos(a)*r,neck-h*(.29*t+.048*t**5*cos(4*a)),z+sin(a)*r+.07*h*t];
      const k=light(p,[0x50614b,0x435a96,0x6b84cf,0xffc584][j],delay,[.05,.63,1,.63][j],h*.25);
      if(i&&j) b.idx.push(k-10,k-9,k,k-10,k,k-1);
    }
    const tip=neck-.33*h;
    const p=light([x+w,tip+.12*h,z+.09*h],0xffcf65,delay,1,h*.25);
    for(const sign of [-1,1]) light([x+w+sign*.046*h,tip,z+.09*h],0xfff4c5,delay,1.3,h*.25);
    light([x+w,tip-.085*h,z+.09*h],0xffdf91,delay,1,h*.25);
    b.idx.push(p,p+1,p+2,p+1,p+2,p+3);
  }

  function runner(n,point) {
    for(let i=0;i<=n;i++) {
      const [p,delay]=point(i/n),[x,y,z]=p;
      const k=light([x-.015,y+.015,z],0x355343,delay,.9);
      light([x+.015,y+.015,z],0x73913b,delay,.9);
      if(i) b.idx.push(k-2,k-1,k,k-1,k,k+1);
    }
  }
  // The promontory rolls under the river at a different distance on
  // each wall. Follow its surface all the way to the measured waterline.
  const start=soil.clone().divide(params.metric.value);
  const x=-.203*params.size.value.x,end=shore(x);
  let lo=.8,hi=1.3;
  for(let i=0;i<12;i++) {
    const mid=(lo+hi)/2;
    if(-shelf(-.203,mid)[2]<end) lo=mid;
    else hi=mid;
  }
  function near(t) {
    if(t===0) return [[start.x,start.y-.015,start.z],0];
    if(t===1) return [[x,params.level.value-.015,-end],.2];
    return [shelf(-.285+.082*t-.049*sin(2*PI*t)*sin(PI*t),.37+(hi-.37)*t),.2*t];
  }
  const far=t=>[hillside(-1,2.94+4.06*t,.021+.229*Math.min(1,t*11)+.14*sin(t*13)**2),.42+.72*t];
  runner(26,near);
  runner(74,far);
  const bank=far(0)[0];
  params.crossing={value:new Vector4(x,end,bank[0],-bank[2])};
  for(let i=0;i<6;i++) {
    const [p,delay]=near(.28+.11*i);
    bell(p,.092+.062*random(),delay,i%2?1:-1);
  }
  for(let i=0;i<29;i++) {
    const [p,delay]=far(i/28);
    bell(p,.107+.17*random(),delay,i%3?1:-1);
  }
  // Each true delivery earns another pair of lights along the parapet.
  for(let i=0;i<6;i++) for(const side of [-1,1]) {
    const t=side*(.96-.11*i);
    bell([course(BRIDGE).x+t*ARCH_RADIUS,params.level.value+DECK-DECK_DROP*t*t,-BRIDGE+.15],
      .128+.056*random(),-1-i,side);
  }
}
