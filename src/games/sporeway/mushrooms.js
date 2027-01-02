import { headdress } from './visitors.js';
import { Clay,TAU,random } from './craft.js';
import { V } from './layout.js';

// Sculpt in millimetres, toes on zero, face along +Z. Tags 1/2 feet,
// 3/4 sleeves, 5 pileus, 6 luggage, 7 eyes, 8 gills, 9 visor, 10 pinpoints,
// 11 raised spots, 12 straps fixed to the stem, 13 flap, 14 roll, 15 basket,
// 16 pockets, 17 cross-body charm.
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
  g.grid(n,close?10:6,(u,v)=>{
    const a=u*TAU,w=radius(v)*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
    const notch=wide?Math.cos(a*14)*.7:.52*Math.sin(a*4);
    g.vertex(Math.sin(a)*w-1.3*v,height(v)+(1-v)*(notch+.9*Math.sin(a)),Math.cos(a)*w,
      v<.1?edge:v>.62?tip:mid,.87+.13*v+.045*Math.sin(a*7+v));
  });
  // A rounded return where the coloured cuticle folds over the gills.
  g.grid(n,close?3:2,(u,v)=>{
    const a=u*TAU,w=(r-.98*v+.63*Math.sin(v*Math.PI))*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
    const notch=wide?Math.cos(a*14)*.7:.52*Math.sin(a*4);
    g.vertex(Math.sin(a)*w,h+notch+.9*Math.sin(a)-.83*v,Math.cos(a)*w,v<.5?edge:cool?0x81fcff:0xe1aa75);
  });
  g.tag=8;
  const gills=cool?0x83e9ef:ivory;
  g.grid(close?88:28,close?4:2,(u,v,i)=>{
    const a=u*TAU,w=(r-(r-6)*v)*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
    const notch=wide?Math.cos(a*14)*.7:.52*Math.sin(a*4);
    g.vertex(Math.sin(a)*w,h+(1-v)*(notch+.9*Math.sin(a)-.52)+v*2-Math.sin(Math.PI*v)*(1.5+(i%2)*.73),
      Math.cos(a)*w,gills,(i%2?.99:.61)*(1-v*.56));
  });
  g.tag=5;
  if(type==='red'||cool){
    for(let j=0;j<(close?24:16);j++){
      const order=(j%2?12:0)+Math.floor(j/2);
      const a=order*2.39996,v=.08+.68*((order+.45)/24);
      const w=radius(v)*(1+.023*Math.sin(a*3)+.016*Math.cos(a*5+.6));
      const k=(1.03+rand()*1.81)*(cool?.7:1);
      // Flatten each raised spot along its cap normal.
      const center=V(Math.sin(a)*w-1.3*v,height(v)+(1-v)*(.52*Math.sin(a*4)+.9*Math.sin(a)),Math.cos(a)*w);
      const normal=V(Math.sin(a),Math.tan(v*1.42),Math.cos(a)).normalize();
      const right=V(Math.cos(a),0,-Math.sin(a)),up=V().crossVectors(normal,right);
      g.tag=cool?10:11;
      g.grid(close?8:5,close?3:2,(s,f)=>{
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
      g.grid(close?6:3,close?4:2,(u,v)=>{
        const a=(i+j*.5+(u-.5)*1.18)*TAU/(14-j*2);
        const q=.215*j+.285*v;
        const w=radius(q)+(.5+2.3*(1-v)**2)*Math.sin(Math.PI*u);
        g.vertex(Math.sin(a)*w-1.3*q,height(q)-2*Math.sin(Math.PI*u)*(1-v),Math.cos(a)*w,
          j===0&&v<.5?edge:j>1?tip:mid,.76+.22*Math.sin(Math.PI*u));
      },false);
    }
  }
  if(wide) g.lathe(0,h-9,0,[[0,10],[1,12],[4,10],[12,6]],ivory,n,.04);
}
// A low, downy dome with peach freckles and clustered soft spines. The
// lower edge turns inwards around the face, leaving the eyes uncovered.
function puffball(g,n,close){
  const rand=random(387);
  function skin(a,t,offset=0){
    const r=25.5*Math.sin(t)*(1+.035*Math.sin(5*a)+.02*Math.cos(8*a+t))+offset;
    return V(r*Math.sin(a),56+18*Math.cos(t)+.62*Math.sin(a*4)*Math.sin(t),r*Math.cos(a));
  }
  g.tag=5;
  g.grid(n,close?12:7,(u,v)=>{
    const t=2.27*(1-v),p=skin(u*TAU,t);
    g.vertex(p.x,p.y,p.z,v<.12?0xf4b985:v<.35?0xffd9ac:0xfff6dd,.81+.22*v);
  });
  g.tag=8;
  g.grid(n,2,(u,v)=>{
    const p=skin(u*TAU,2.27);
    g.vertex(p.x*(1-v*.49),p.y+v*1.3,p.z*(1-v*.49),0xffdcab,.91-.4*v);
  });
  g.tag=11;
  for(let i=0;i<(close?45:19);i++){
    const a=2.4*i,t=.19+rand()*1.87,p=skin(a,t);
    const r=.9+rand()*1.65;
    const rise=V(Math.sin(a)*Math.sin(t),1.4*Math.cos(t),Math.cos(a)*Math.sin(t)).normalize();
    const right=V(Math.cos(a),0,-Math.sin(a)),along=V().crossVectors(rise,right);
    const peach=i%3===1;
    g.grid(close?6:4,close?2:1,(u,v)=>{
      const k=(1-v*v)*r;
      const q=p.clone().addScaledVector(right,Math.cos(TAU*u)*k)
        .addScaledVector(along,Math.sin(TAU*u)*k).addScaledVector(rise,(peach?1.1:2.4)*v-.29);
      g.vertex(q.x,q.y,q.z,peach?0xffaa78:0xfffbe7,.74+.32*v);
    });
  }
}

// A concave chanterelle with a rolled, wavy lip. Each forked fold runs
// down from the rim to the stem rather than ending at a flat underside.
function trumpet(g,close){
  const n=close?60:30;
  const rings=[[7,49],[11,55],[17,60],[24,65],[29,70],[30,72],[29,73.7],
    [26,73],[19,69],[12,65],[6,61],[0,60]];
  g.tag=5;
  g.grid(n,rings.length-1,(u,v,i,j)=>{
    const a=u*TAU,[r,y]=rings[j],k=r/30;
    const fold=3.4*Math.sin(a*3+.48)+1.76*Math.cos(a*5)+1.18*Math.sin(a*9);
    const ridge=j<5?i%2:0;
    const w=r*(1+.07*Math.sin(5*a)+.04*Math.cos(9*a))+.88*ridge;
    const hue=j<5?0xffbd4d:j<7?0xffda67:j<9?0xff9c1a:j<11?0xeb6713:0x9e3717;
    g.vertex(w*Math.sin(a)-2*k,y+fold*k*k-1.41*ridge,w*Math.cos(a),hue,
      (.59+.43*k+.064*Math.sin(a*15))*(ridge?.7:1));
  });
}

// The four loads share a shell and harness. The shader selects a flap,
// a roll or a basket per instance, so we don't split a queue by outfit.
function pack(g,type,w,col,close){
  const leather=type==='parasol'?0x62723c:0xbb7138;
  const n=close?12:7;
  g.tag=6;
  g.lathe(0,12,-w-4,[[0,5,3],[2,10,6],[16,11,6],[20,9,5],[21,0,0]],leather,n,.02);
  for(const side of [-1,1]){
    g.tag=12;
    const path=[[15,2.88,1.19],[14,2.57,1.13],[12,1.8,1.08],[13,.96,1.07],[19,.72,1.02],
      [23,.72,.96],[28,.72,.84],[32,1.29,.94],[32,1.85,.96],[29,2.63,1.22]];
    g.grid(close?6:3,path.length-1,(u,v,i,j)=>{
      const [y,angle,k]=path[j],a=side*TAU*u,roll=j<4?(4-j)*.44:j>6?(6-j)*.52:0;
      const wide=1.76*Math.sin(a),r=w*k+.58+.76*Math.cos(a);
      const theta=angle+wide*Math.cos(roll)/r;
      g.vertex(side*r*Math.sin(theta),y+wide*Math.sin(roll),r*Math.cos(theta),leather,.85+.13*Math.cos(a));
    });
    const strap=(y,across=0)=>{
      const k=y<23?.96+.015*(23-y):.96-.024*(y-23);
      const r=w*k+1.47,t=.72+across/r;
      return V(side*r*Math.sin(t),y,r*Math.cos(t));
    };
    if(close){
      g.cord([strap(21,-1.8),strap(24.7,-1.8),strap(24.7,1.8),strap(21,1.8),strap(21,-1.8)],.44,0xffc571,4);
      g.cord([strap(21),strap(23)],.32,0xffce72,4);
      for(let i=0;i<3;i++){
        const p=strap(19.4-1.35*i);
        g.bean(p.x,p.y,p.z,.34,.35,.24,0x683b26,4,2);
      }
    }else{
      const p=strap(23);
      g.bean(p.x,23,p.z,1.7,1.53,1.3,0xe7b86d,4,2);
    }
  }
  g.tag=13;
  g.bean(0,28,-w-9,10,5.5,2.6,0xd5924c,n,close?5:3);
  g.bean(0,23,-w-11,2.2,4,1.1,oak,6,3);
  g.bean(0,24,-w-12,1.75,1.4,.65,0xffcb69,6,3);
  g.tag=14;
  const cloth=type==='parasol'?0x98b34f:0xeaca94;
  g.cord([V(-14,35,-w-4),V(14,35,-w-4)],5,cloth,n);
  for(const sign of [-1,1]){
    const end=sign*14;
    g.bean(end,35,-w-4,.52,5,5,cloth,close?8:5,close?4:2);
    if(close){
      const spiral=[];
      for(let i=0;i<=19;i++)spiral.push(V(end+sign*.55,35+i*.22*Math.cos(i*.68),-w-4+i*.22*Math.sin(i*.68)));
      g.cord(spiral,.41,0x784c32,3);
    }
    g.cord([V(end*.58,35,-w-4),V(end*.68,35,-w-4)],5.32,oak,n);
  }
  g.tag=15;
  for(let i=0;i<5;i++)g.leaf(0,30,-w-5,i*2,10,3,7+i,0x77ae37);
  for(let i=-1;i<=1;i++)g.bean(i*5,34-i*i,-w-8,3,3,3,i?0xc5302a:0xee581c,close?7:4,close?4:2);
  if(!close)return;
  // A daisy from the verge tucked behind the fruit.
  g.cord([V(3,32,-w-5),V(9,39,-w-7)],.73,0x679938,4);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    g.bean(9+2.5*Math.sin(a),39+2.5*Math.cos(a),-w-7,1.48,1.48,.73,cream,5,2);
  }
  g.bean(9,39,-w-7.5,1.83,1.83,1.21,0xf7a40d,6,3);
  g.tag=14;
  // Rolled map under the pack and a little enamel cup on the side.
  const paper=0xffe2a2;
  g.cord([V(-11,13,-w-9),V(11,13,-w-9)],2.12,paper,8);
  for(const d of [-1,1]){
    g.cord([V(6*d,13,-w-9),V(7*d,13,-w-9)],2.44,oak,7);
    g.bean(11*d,13,-w-9,.12,1.93,1.93,oak,6,2);
  }
  g.tag=16;
  g.lathe(-12,24,-w-7,[[0,0],[.4,2.9],[6,3.1],[6.4,3.4,3.4,cream],[6.3,2.8],[4,0,0,0x193e43]],0x309c99,9);
  g.cord([V(-14,29,-w-7),V(-17,29,-w-7),V(-17,26,-w-7),V(-14,26,-w-7)],.65,0x66c4b3,5);
  // Brass clasp, flap stitches and bellows pockets on the expedition pack.
  for(const d of [-1,1]){
    g.bean(d*10.5,19,-w-4,2.64,5.7,4.86,0xa45b30,8,4);
    g.bean(d*11.2,21.7,-w-4,2.19,2.04,4.8,leather,8,4);
    g.bean(d*13.5,20.3,-w-4,.42,.8,.8,0xffc864,5,3);
  }
  g.tag=13;
  for(let i=-3;i<=3;i++)g.bean(i*2.2,27,-w-11.6,.64,.27,.25,col,4,2);
  g.tag=17;
  const pendant=V(.67*w,15,.88*w+1);
  g.cord([V(-.84*w,31,.43*w),V(-.51*w,29,.86*w),V(0,24,w+1),V(.4*w,19,w+1),pendant],.83,oak,5);
  g.bean(pendant.x,14,pendant.z,3.5,4.8,3.5,type==='glow'?0x59e6ef:0xc6732a,8,5);
  g.bean(pendant.x,17,pendant.z,4,2.5,4,oak,7,4);
}
export function sculpt(type,close,rare=0,g=new Clay()){
  const big=type==='brown',slim=type==='parasol',cold=type==='glow';
  const puff=type==='puff',tall=type==='chanterelle';
  const w=puff?17:big?16:slim||tall?10.7:13.5,h=slim?59:type==='ink'?46:puff?44:49,n=close?30:14;
  const flesh=tall?0xffcf78:puff?0xffe8c8:cold?0xc8f6ff:type==='ink'?0xffcb7b:big?0xd7a276:ivory;
  const shadow=cold?0x84bacc:big?0x985b37:0xd7ad7e;
  g.lathe(0,0,0,[[4,2,2,shadow],[5,w*.54,w*.54,shadow],[7,w*.8],[11,w*.95],[17,w*1.04],[23,w*.96],
    [28,w*.83],[31,w*.86],[34,w*.96],[39,w],[44,w*.98,w*.98,shadow],[h-1,w*.88,w*.88,shadow],[h+4,w*.56,w*.56,oak]],flesh,n,.012);
  for(const s of [-1,1]){
    g.tag=s<0?1:2;
    g.lathe(s*w*.5,0,1,[[0,3,4,shadow],[.46,4.6,5.7,shadow],[2,4.88,6.2],[3.3,4.94,6.14],[5,4.63,4.8],[9,4.5,4.5],[11,.5]],big?shadow:flesh,close?12:7);
    if(big && close)for(let j=-1;j<=1;j++)g.bean(s*w*.5+j*2.53,1.7,6.45-j*j*.58,1.6,1.42,1.69,0xb9815c,8,4);
    g.tag+=2;
    g.cord([V(s*(w-5),29,0),V(s*w,26,0),V(s*(w+3),21,.3),V(s*(w+4.8),15,2),V(s*(w+4),13,2.6),V(s*(w+4),12,2.7)],
      [2,3.72,big?4.6:3.61,3.21,2.66,.08],flesh,close?10:5);
    g.bean(s*(w+2.2),15,4.1,1.54,2.54,1.4,flesh,close?7:4,close?4:2);
  }
  // Concentric superellipses form a rolled flesh rim, bevel and inset.
  const cy=39,fw=slim||tall?7.9:big?11:10.05;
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
    g.grid(close||rare?12:7,close||rare?4:2,(u,v,i,j)=>{
      const xx=x+Math.cos(u*TAU)*(1-v)*2.21;
      g.vertex(xx,cy+Math.sin(u*TAU)*(1-v)*2.99,Math.sqrt(w*w-xx*xx)+1+v*.96,
        cold?0x93ffff:0xffe5ad,[.26,.75,1.24,1.56,1.68,1.76][j]);
    });
  }
  if(rare){headdress(g,rare);return g}
  pack(g,type,w,flesh,close);
  if(puff)puffball(g,n,close);
  else if(tall)trumpet(g,close);
  else cap(g,type,h,n,close);
  // Keep the same expressive face rig across radically different bodies.
  // Chanterelles have long shins and big shoes, Puffballs have stubby toes.
  if(tall||puff)for(let i=0;i<g.parts.length;i++){
    const foot=g.parts[i]===1||g.parts[i]===2;
    const j=3*i;
    if(foot){
      g.pos[j+2]*=tall?1.29:.85;
      if(tall)g.pos[j]*=1.19;
    }
    const y=g.pos[j+1];
    if(tall)g.pos[j+1]+=Math.min(1,Math.max(0,(y-5)/6))*8;
    if(puff)g.pos[j+1]*=.89;
  }
  // Only the recessed walkers use a hand lantern. Its loop and lens
  // share the distant body buffers and ride the non-waving sleeve.
  if(!close){
    const x=w+4,y=tall?23:puff?14:15;
    g.tag=19;
    g.cord([V(x,y,3),V(x+5,y+4,7),V(x+8,y,7)],.86,0x864220,4);
    g.lathe(x+8,y,7,[[-10,0],[-9,5],[-7,4],[-2,4],[0,5],[1,0]],0xa85222,6);
    g.tag=20;
    g.lathe(x+8,y,7,[[-8,4.5],[-2,4.5]],0xffb939,6);
  }
  return g;
}
export function mushroom(type,close=true,rare=0){
  return sculpt(type,close,rare).geometry();
}
