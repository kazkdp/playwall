import { Clay,TAU,random } from './craft.js';
import { V } from './layout.js';

// Sculpt in millimetres, toes on zero, face along +Z. Tags 1/2 feet,
// 3/4 sleeves, 5 pileus, 6 luggage, 7 eyes, 8 gills, 9 visor, 10 pinpoints,
// 11 raised spots, 12 straps fixed to the stem.
const ivory=0xffebc9,oak=0x854727,cream=0xfff2d9;
const hats={
  red:[24.6,20.5,0xd92c1d,0xf44727,0x92231b],
  brown:[25,20,0x994726,0xb97142,0x663321],
  parasol:[29,18,0xe5bf90,0xffedcf,0xb9885d],
  glow:[23,24,0x1aa9c8,0x147eac,0x62f5eb],
  ink:[23,28,0xdbb88c,0xffefd2,0x382b30]
};
function cap(g,type,h,n,close){
  const [r,t,mid,tip,edge]=hats[type],cool=type==='glow',wide=type==='parasol',ink=type==='ink';
  const rand=random(49);
  function radius(v){
    return r*(wide?1-v:ink?1-v:Math.cos(v*Math.PI*.5))*(cool?1-.18*Math.sin(v*Math.PI):1);
  }
  function height(v){
    return h+t*(wide?.5*v+.5*v**5:ink||cool?v:Math.sin(v*Math.PI*.5)**.85);
  }
  g.tag=5;
  g.grid(n,10,(u,v)=>{
    const a=u*TAU,w=radius(v)*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
    const notch=wide?Math.cos(a*14)*.7:.52*Math.sin(a*4);
    g.vertex(Math.sin(a)*w-1.3*v,height(v)+(1-v)*(notch+.9*Math.sin(a)),Math.cos(a)*w,
      v<.1?edge:v>.62?tip:mid,.87+.13*v+.045*Math.sin(a*7+v));
  });
  // A rounded return where the coloured cuticle folds over the gills.
  g.grid(n,3,(u,v)=>{
    const a=u*TAU,w=(r-.98*v+.63*Math.sin(v*Math.PI))*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
    const notch=wide?Math.cos(a*14)*.7:.52*Math.sin(a*4);
    g.vertex(Math.sin(a)*w,h+notch+.9*Math.sin(a)-.83*v,Math.cos(a)*w,v<.5?edge:cool?0x81fcff:0xe1aa75);
  });
  g.tag=8;
  const gills=cool?0x83e9ef:ivory;
  g.grid(close?112:40,4,(u,v,i)=>{
    const a=u*TAU,w=(r-(r-6)*v)*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
    const notch=wide?Math.cos(a*14)*.7:.52*Math.sin(a*4);
    g.vertex(Math.sin(a)*w,h+(1-v)*(notch+.9*Math.sin(a)-.52)+v*2-Math.sin(Math.PI*v)*(1.5+(i%2)*.73),
      Math.cos(a)*w,gills,(i%2?.99:.61)*(1-v*.56));
  });
  g.tag=5;
  if(type==='red'||cool){
    for(let j=0;j<24;j++){
      const u=(j*.61803)%1,a=u*TAU,v=.08+.68*((j+.45)/24);
      const w=radius(v)*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
      const k=(1.03+rand()*1.81)*(cool?.7:1);
      // Flatten each raised spot along its cap normal.
      const center=V(Math.sin(a)*w-1.3*v,height(v)+(1-v)*(.52*Math.sin(a*4)+.9*Math.sin(a)),Math.cos(a)*w);
      const normal=V(Math.sin(a),Math.tan(v*1.42),Math.cos(a)).normalize();
      const right=V(Math.cos(a),0,-Math.sin(a)),up=V().crossVectors(normal,right);
      g.tag=cool?10:11;
      g.grid(close?9:6,close?4:2,(s,f)=>{
        const p=center.clone().addScaledVector(normal,(f-.22)*1.24)
          .addScaledVector(right,k*Math.cos(TAU*s)*Math.sin(Math.PI*f))
          .addScaledVector(up,k*.91*Math.sin(TAU*s)*Math.sin(Math.PI*f));
        g.vertex(p.x,p.y,p.z,cool?0x9ffff8:cream,.82+.18*f);
      });
    }
  }
  g.tag=5;
  if(ink){
    // Four overlapping skirts of individually scalloped scales.
    for(let j=0;j<4;j++)for(let i=0;i<14-j*2;i++){
      g.grid(close?6:3,4,(u,v)=>{
        const a=(i+j*.5+(u-.5)*1.18)*TAU/(14-j*2);
        const q=.215*j+.285*v;
        const w=radius(q)+(.5+2.3*(1-v)**2)*Math.sin(Math.PI*u);
        g.vertex(Math.sin(a)*w-1.3*q,height(q)-2*Math.sin(Math.PI*u)*(1-v),Math.cos(a)*w,
          j===0&&v<.5?edge:j>1?tip:mid,.76+.22*Math.sin(Math.PI*u));
      },false);
    }
  }
  if(wide) g.lathe(0,h-9,0,[[0,9],[1,10],[4,7],[12,6]],ivory,n,.09);
}
function pack(g,type,w,col,close){
  const basket=type==='ink'||type==='glow',green=type==='parasol';
  const leather=green?0x60723c:basket?0xb07a42:0xba7443;
  g.tag=6;
  g.lathe(0,12,-w-4,[[0,5,3],[1,9,5],[4,11,6],[17,11,6],[20,9,5],[21,2,1]],leather,14,.02);
  for(const side of [-1,1]){
    // Follow the stem's changing girth in polar coordinates. The lower
    // loop winds around the belly, the upper run turns over the shoulder.
    g.tag=12;
    const path=[[14,2.57,1.09],[12,1.99,1.08],[12,1.41,1.08],[13,.96,1.07],
      [16,.73,1.05],[19,.72,1.02],[23,.72,.96],[28,.72,.84],[31,.86,.87],
      [32,1.29,.94],[32,1.85,.96],[31,2.38,1.06],[29,2.63,1.22]];
    g.grid(close?10:6,path.length-1,(u,v,i,j)=>{
      const [y,angle,k]=path[j],a=TAU*u,roll=j<5?(5-j)*.314:j>7?(7-j)*.314:0;
      const wide=1.76*Math.sin(a),r=w*k+.58+.76*Math.cos(a);
      const theta=angle+wide*Math.cos(roll)/r;
      g.vertex(side*r*Math.sin(theta),y+wide*Math.sin(roll),r*Math.cos(theta),leather,.85+.13*Math.cos(a));
    });
    if(side<0){
      const start=g.index.length-(close?10:6)*(path.length-1)*6;
      for(let j=start;j<g.index.length;j+=3){
        const k=g.index[j];g.index[j]=g.index[j+1];g.index[j+1]=k;
      }
    }
    const strap=(y,across=0)=>{
      const k=y<23?.96+.015*(23-y):.96-.024*(y-23);
      const r=w*k+1.47,t=.72+across/r;
      return V(side*r*Math.sin(t),y,r*Math.cos(t));
    };
    if(close){
      g.cord([strap(21,-1.8),strap(24.7,-1.8),strap(24.7,1.8),strap(21,1.8),strap(21,-1.8)],.4,0xe9b264);
      g.cord([strap(21),strap(23)],.32,0xffce72);
      for(let i=0;i<4;i++){
        const p=strap(19.4-1.25*i);
        g.bean(p.x,p.y,p.z,.34,.35,.24,0x683b26,5,3);
      }
      for(let i=0;i<5;i++){
        const p=strap(25+i*.76,1.06);
        g.bean(p.x,p.y,p.z,.17,.26,.16,cream,4,3);
      }
    }else{
      const p=strap(23);
      g.bean(p.x,23,p.z,1.7,1.53,1.3,0xe7b86d,6,4);
    }
  }
  g.tag=6;
  if(basket){
    for(let j=0;j<8;j++) g.lathe(0,15+j*2,-w-4,[[0,10.8,6],[1,11.45,6.55],[2,10.8,6]],j%2?leather:0x986035,14);
    for(let i=-2;i<=2;i++) g.cord([V(i*3,13,-w-9),V(i*3,27,-w-11),V(i*3,35,-w-9)],.54,oak,4);
    if(type==='ink') for(let i=0;i<6;i++) g.leaf(0,30,-w-6,i*2,9,2,8+i,0x709344);
    if(type==='glow'){
      g.cord([V(-9,31,7),V(-4,26,w),V(9,17,w*.83)],1,oak);
      g.bean(9,16,10,3,5,3,0x59e6ef);g.bean(9,21,10,1.9,1.8,2,oak);
    }
  }else{
    g.bean(0,28,-w-9,10,5.5,2.6,leather);
    g.bean(0,23,-w-11,2.2,4,1.1,oak);
    g.bean(0,24,-w-12,1.75,1.4,.55,0xffcb69);
    const cloth=green?0x889741:0xe4ba82;
    g.cord([V(-14,35,-w-4),V(14,35,-w-4)],5,cloth,12);
    for(const sign of [-1,1]){
      const end=sign*14;
      g.bean(end,35,-w-4,.52,5,5,cloth);
      if(close) {
        const spiral=[];
        for(let i=0;i<=34;i++) spiral.push(V(end+sign*.55,35+i*.126*Math.cos(i*.45),-w-4+i*.126*Math.sin(i*.45)));
        g.cord(spiral,.42,0x784c32,4);
      }
      g.cord([V(end*.58,35,-w-4),V(end*.68,35,-w-4)],5.32,oak,10);
    }
    if(close){
      for(const d of [-1,1]){
        g.bean(d*10.5,19,-w-4,2.64,5.7,4.86,0xa45b30,10);
        g.bean(d*11.2,21.7,-w-4,2.19,2.04,4.8,leather);
        g.bean(d*13.5,20.3,-w-4,.42,.8,.8,0xffc864,6,4);
        g.cord([V(d*8,31,-w-10),V(d*7,28,-w-11),V(d*4,25,-w-11.45),V(0,25,-w-11.45)],.32,oak,5);
      }
    }
    if(green){
      g.cord([V(-8,32,6),V(1,24,w+1),V(11,16,8)],1.1,oak);
      g.bean(12,13,8,4,6,4,0xbb6d31);g.bean(12,17,8,4.8,2.8,4.7,oak);
    }
    if(close) for(let i=-3;i<=3;i++) g.bean(i*2.2,27,-w-11.6,.64,.27,.25,col,5,3);
  }
}
export function mushroom(type,close=true){
  const g=new Clay(),big=type==='brown',slim=type==='parasol',cold=type==='glow';
  const w=big?16:slim?10.7:13.5,h=slim?59:type==='ink'?46:49,n=close?36:18;
  const flesh=cold?0xc8f6ff:type==='ink'?0xffcb7b:big?0xd7a276:ivory;
  const shadow=cold?0x84bacc:big?0x985b37:0xd7ad7e;
  g.lathe(0,0,0,[[4,2,2,shadow],[5,w*.54,w*.54,shadow],[7,w*.8],[11,w*.95],[17,w*1.04],[23,w*.96],
    [28,w*.83],[31,w*.86],[34,w*.96],[39,w],[44,w*.98,w*.98,shadow],[h-1,w*.88,w*.88,shadow],[h+4,w*.56,w*.56,oak]],flesh,n,.012);
  for(const s of [-1,1]){
    g.tag=s<0?1:2;
    g.lathe(s*w*.5,0,1,[[0,3,4,shadow],[.46,4.6,5.7,shadow],[2,4.88,6.2],[3.3,4.94,6.14],[5,4.63,4.8],[9,4.5,4.5],[11,.5]],big?shadow:flesh,12);
    if(big && close)for(let j=-1;j<=1;j++)g.bean(s*w*.5+j*2.53,1.7,6.45-j*j*.58,1.6,1.42,1.69,0xb9815c,8,4);
    g.tag+=2;
    g.cord([V(s*(w-5),29,0),V(s*w,26,0),V(s*(w+3),21,.3),V(s*(w+4.8),15,2),V(s*(w+4),13,2.6),V(s*(w+4),12,2.7)],
      [2,3.72,big?4.6:3.61,3.21,2.66,.08],flesh,close?12:7);
    g.bean(s*(w+2.2),15,4.1,1.54,2.54,1.4,flesh,7,4);
  }
  // Concentric superellipses form a rolled flesh rim, bevel and inset.
  const cy=39,fw=slim?7.9:big?11:10.05;
  g.tag=9;
  g.grid(n,7,(u,v,i,j)=>{
    const a=-u*TAU,k=[1.14,1.09,1.04,1,.98,.94,.7,0][j];
    const sp=x=>Math.sign(x)*Math.pow(Math.abs(x),.78);
    const x=sp(Math.sin(a))*fw*k,y=sp(Math.cos(a))*6.25*k;
    const z=Math.sqrt(Math.max(0,w*w-x*x))+.68-y*y*.015+[-.23,.18,.41,.32,.22,.23,.46,.6][j];
    g.vertex(x,cy+y,z,j<3?flesh:j<5?0x241c27:0x182033);
  });
  g.tag=7;
  for(const side of [-1,1]){
    const x=side*fw*.53;
    g.grid(14,5,(u,v,i,j)=>{
      const xx=x+Math.cos(u*TAU)*(1-v)*2.21;
      g.vertex(xx,cy+Math.sin(u*TAU)*(1-v)*2.99,Math.sqrt(w*w-xx*xx)+1+v*.96,
        cold?0x93ffff:0xffe5ad,[.26,.75,1.24,1.56,1.68,1.76][j]);
    });
  }
  pack(g,type,w,flesh,close);cap(g,type,h,n,close);
  return g.geometry();
}
