import { Clay,TAU,random } from './craft.js';
import { V } from './layout.js';
import { maps } from './landscape.js';

// Bluebell Hollow shares one indexed landscape across both banks. Keep the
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

export function bluebells(){
  const g=new Clay(),rand=random(77+2*673),leaf=maps[2].leaf;
  // The tips silhouetted against the horizon are real folded surfaces.
  for(const side of [-1,1]){
    for(let j=0;j<5;j++){
      const z=-1.85-j*1.23-rand()*.41,r=.23+.042*j+rand()*.15;
      const x=side*(.87+rand()*.48+j*.31);
      const p=V(x,-.59,z),h=.76+rand()*.79;
      const top=stem(g,p,h,-side*r*.88,r*.103,leaf);
      bells(g,top,r*.49,side);
    }
    // Cathedral roots frame the far gorge, with warm shelf fungi below.
    g.tag=0;
    g.cord([V(side*2.41,-1,-4),V(side*2.18,.62,-4.3),V(side*1.56,1.53,-4.5),
      V(side*.68,1.8,-4.21),V(-side*.55,2.2,-4.47)],[.68,.42,.34,.28,.22],0x4b3851,12);
    for(let j=0;j<6;j++){
      const x=side*(1.93-j*.106),y=.12+j*.19,z=-4.02+j*.033;
      g.tag=11;g.bean(x,y,z,.31,.067,.38,0xffb353,12,4);
      g.tag=0;g.bean(x,y+.058,z,.33,.106,.39,0xb25938,12,4);
    }
    for(let j=0;j<4;j++){
      const p=V(side*(.91+j*.23),-.44,-.63-j*.82);
      const top=stem(g,p,.34+rand()*.26,side*.06,.019,leaf);
      bells(g,top,.084,side);
      for(let i=0;i<7;i++)blade(g,p,TAU*i/7,.16+rand()*.17,.032+rand()*.047,.26+rand()*(j?.53:.25),leaf);
    }
  }
  const essential=g.index.length;
  // Optional distant layer at the end of the same buffer. Drop it first.
  for(let i=0;i<66;i++){
    const p=V((rand()-.5)*8,-.54,-2.42-rand()*4.3);
    if(Math.abs(p.x)<.59)continue;
    blade(g,p,rand()*TAU,.22+rand()*.24,.019+rand()*.047,.42+rand()*.82,leaf);
  }
  const geo=g.geometry();
  geo.userData.essential=essential;
  return geo;
}
