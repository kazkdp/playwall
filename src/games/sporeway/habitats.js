import { Clay,TAU,random } from './craft.js';
import { V } from './layout.js';
import { maps } from './landscape.js';

// One indexed landscape per map, reused on both banks. Keep the central
// valley open. Part 8 bends in the breeze, 9 is petal, 10 dew, 11 gills.
const {sin,cos,PI}=Math;
function blade(g,p,a,len,w,height,col){
  g.tag=8;
  g.grid(4,7,(u,t)=>{
    const side=(2*u-1)*w*sin(PI*t)**.76;
    const along=len*t*t;
    g.vertex(p.x+along*sin(a)+side*cos(a),
      p.y+height*(1.62*t-.62*t*t)+len*.4*sin(PI*t)-Math.abs(side)*.48,
      p.z+along*cos(a)-side*sin(a),col,.38+.63*t+(u===.5?.32:0));
  },false);
}
function stem(g,p,h,lean,r,col){
  const tip=p.clone().add(V(lean,h,0));
  g.tag=8;
  g.cord([p,p.clone().add(V(-lean*.17,h*.33,0)),p.clone().add(V(lean*.22,h*.78,0)),tip],
    [r,r*.89,r*.71,r*.49],col,8);
  return tip;
}
function clover(g,p,r,a,col){
  for(let i=0;i<3;i++){
    const dir=a+i*TAU/3;
    g.tag=8;
    g.grid(8,6,(u,t)=>{
      const b=2*u-1,side=b*r*.57*sin(PI*t)**.55;
      const l=r*t*(1-.12*Math.cos(b*PI)*t);
      const y=r*(.20*t+.16*sin(t*PI)+.14*Math.abs(b)*sin(PI*t));
      const stripe=Math.abs(t-.54+.21*Math.abs(b))<.072;
      g.vertex(p.x+l*sin(dir)+side*cos(dir),p.y+y,p.z+l*cos(dir)-side*sin(dir),
        stripe?0xbad865:col,.65+.38*t+(u===.5?.29:0));
    },false);
  }
}
function blossom(g,p,r,lotus){
  // Two offset courses of cupped petals, tilted together towards the light.
  const count=lotus?14:16;
  g.tag=9;
  for(let j=0;j<count;j++){
    const a=TAU*j/count+.19*sin(j*4),k=j%2;
    g.grid(4,5,(u,t)=>{
      const b=u*2-1,side=r*b*(lotus?.31:.128)*sin(PI*t)**(lotus?.9:.48);
      const l=r*(.082+t*(lotus?.94-.38*k:.93-.065*k));
      const x=l*sin(a)+side*cos(a),z=l*cos(a)-side*sin(a);
      const cup=lotus?t*(.46+.38*k)+t**3*.19:.08*k+.19*sin(t*PI);
      g.vertex(p.x+x,p.y+r*cup+Math.abs(side)*.35-z*(lotus?.23:.48),p.z+z,
        lotus?(t>.75?0xff86a7:0xffceb1):0xfff9da,.68+.39*t+.09*b*b);
    },false);
  }
  g.bean(p.x,p.y+r*.084,p.z,r*.29,r*.18,r*.29,0xffb534,12,6,.1);
}
function pad(g,p,r){
  g.tag=8;
  g.grid(36,5,(u,t,i)=>{
    const a=u*(TAU-.26)+.13,d=r*t*(1+.042*sin(6*a));
    g.vertex(p.x+sin(a)*d,p.y+r*t*(.18+.065*sin(a*6)+.31*cos(a+.5)),p.z+cos(a)*d,
      i%3?0x36977c:0x81c895,.52+.68*t);
  },false);
}
function bells(g,top,r,side){
  for(let i=0;i<4;i++){
    const s=i%2?1:-1;
    const p=top.clone().add(V(s*side*r*1.22,-i*r*1.02,i*r*.36));
    g.tag=8;
    g.cord([top,top.clone().lerp(p,.59).add(V(0,r*.56,0)),p],[r*.1,r*.076,r*.062],0x45766c,6);
    g.tag=9;
    g.grid(15,5,(u,t)=>{
      const a=u*TAU,d=r*(.07+.57*sin(PI*t*.82)+.41*t**5);
      g.vertex(p.x+sin(a)*d,p.y-r*(1.48*t+.19*cos(5*a)*t*t),p.z+cos(a)*d,
        t>.8?0xacb3ff:t>.3?0x7768da:0x4647b0,.8+t*.3+.16*cos(5*a));
    });
    g.tag=11;
    for(let j=0;j<3;j++)g.bean(p.x+r*.23*sin(j*2),p.y-r*1.42,p.z+r*.23*cos(j*2),
      r*.085,r*.31,r*.085,0xffcc66,5,3);
  }
}

export function habitat(map){
  const g=new Clay(),rand=random(77+map*673),leaf=maps[map].leaf;
  // The tips silhouetted against the horizon are real folded surfaces.
  for(const side of [-1,1]){
    for(let j=0;j<5;j++){
      const z=-1.85-j*1.23-rand()*.41,r=.23+.042*j+rand()*.15;
      const x=side*(.87+rand()*.48+j*.31);
      const p=V(x,-.59,z),h=.76+rand()*.79;
      const top=stem(g,p,h,-side*r*.88,r*.103,leaf);
      if(map===0){
        if(j%2)clover(g,top,r*1.78,j,leaf);
        else blossom(g,top,r*1.26,false);
      }else if(map===1){
        if(j%2)blossom(g,top,r*1.46,true);
        else pad(g,top,r*1.82);
      }else bells(g,top,r*.49,side);
    }
    if(map===2){
      // Cathedral roots frame the far gorge, with warm shelf fungi below.
      g.tag=0;
      g.cord([V(side*2.41,-1,-4),V(side*2.18,.62,-4.3),V(side*1.56,1.53,-4.5),
        V(side*.68,1.8,-4.21),V(-side*.55,2.2,-4.47)],[.68,.42,.34,.28,.22],0x4b3851,12);
      for(let j=0;j<6;j++){
        const x=side*(1.93-j*.106),y=.12+j*.19,z=-4.02+j*.033;
        g.tag=11;g.bean(x,y,z,.31,.067,.38,0xffb353,12,4);
        g.tag=0;g.bean(x,y+.058,z,.33,.106,.39,0xb25938,12,4);
      }
    }
    for(let j=0;j<4;j++){
      const p=V(side*(.91+j*.23),-.44,-.63-j*.82);
      const top=stem(g,p,.34+rand()*.26,side*.06,.019,leaf);
      if(map===0)clover(g,top,.225,.37*j,leaf);
      if(map===1){
        g.bean(top.x,top.y+.084,top.z,.038,.145,.038,0xca772c,8,6);
        pad(g,p.clone().add(V(-side*.17,.22,.06)),.28);
      }
      if(map===2)bells(g,top,.084,side);
      for(let i=0;i<7;i++)blade(g,p,TAU*i/7,.16+rand()*.17,.032+rand()*.047,.26+rand()*(j?.53:.25),leaf);
    }
  }
  // A single giant bloom seen past the rope bridge gives the cottages a
  // scale. Its stem starts below the valley floor, safely behind the mill.
  if(map!==2){
    const top=stem(g,V(-1.04,-.74,-3.28),1.39,.61,.045,leaf);
    blossom(g,top,.39,map===1);
  }
  const essential=g.index.length;
  // Optional distant layer at the end of the same buffer. Drop it first.
  for(let i=0;i<66;i++){
    const p=V((rand()-.5)*8,-.54,-2.42-rand()*4.3);
    if(Math.abs(p.x)<.59)continue;
    if(map===1){
      const top=stem(g,p,.52+rand()*.81,.16*rand(),.016,0x789349);
      g.bean(top.x,top.y+.08,top.z,.031,.127,.031,0xc78041,6,4);
    }else blade(g,p,rand()*TAU,.22+rand()*.24,.019+rand()*.047,.42+rand()*.82,leaf);
  }
  const geo=g.geometry();
  geo.userData.essential=essential;
  return geo;
}
