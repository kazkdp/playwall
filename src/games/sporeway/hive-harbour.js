import { TAU } from './craft.js';
import { V } from './layout.js';
import { blend } from './joinery.js';
import { capDoor } from './hive-garden.js';
import { bowl,slice,panel } from './shipyard.js';

const {sin,cos,abs,PI}=Math;

function* ship(g){
  // A single sheet of comb, bent into a coracle. The short turned lip
  // above the wells catches light even when seen edge on.
  g.tag=4;
  bowl(g,.163,.209,[[0,0,0xffcb78],[.76,0,0xe49838],[.85,0,0xbf6721],
    [.89,.016,0xe98b23],[.925,.027,0xffbe42],[.96,.029,0xffdc86],
    [1,.019,0xf19823],[.99,-.009,0xe18724],[.92,-.032,0xc2691d],
    [.70,-.054,0x9f5017],[.36,-.065,0xe18120],[0,-.068,0xffbd4f]]);
  yield;
  // A little well in each scallop round the hull.
  for(let i=0;i<26;i++){
    const a=i*TAU/26,b=sin(a),d=cos(a),x=b*.154,z=d*.197;
    g.tag=6;
    g.bean(x,-.018,z,.011,.011+.004*cos(4*a),.011,0xffa72e,7,4,0);
    const path=Array.from({length:7},(_,j)=>{
      const f=j*PI/3,r=.018*cos(f);
      return V(x*1.018+r*d,-.018+.016*sin(f),z*1.018-r*b);
    });
    g.tag=0;g.cord(path,.0026,0xffce6b,4);
  }
  yield;
  // The sail's central vein continues the stem and coils at the tip.
  const spine=t=>V(.065*t*t-.025*sin(t*PI),.111+.279*t+.045*sin(t*PI),.171+.09*sin(PI*t)-.095*t**5);
  const pole=[V(0,-.012,.156),...Array.from({length:25},(_,i)=>spine(i/24))];
  g.tag=0;g.cord(pole,pole.map((_,i)=>.009-.006*i/25),0x8d6325,8);
  const point=(s,t)=>{
    const p=spine(t),w=.145*sin(PI*t)**.78;
    return V(p.x+w*s,p.y-.24*w*s*s+.018*s*sin(t*TAU),p.z-w*(.62*s*s+.26*s));
  };
  g.tag=3;
  g.grid(16,24,(u,t)=>{
    const s=u*2-1,p=point(s,t);
    g.vertex(p.x,p.y,p.z,blend(0x49883d,0xdbe75e,t),1-.21*abs(s));
  },false);
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const line=Array.from({length:9},(_,j)=>point(side*j/8,.035+.126*i+.17*j/8));
    g.cord(line,line.map((_,j)=>.0026-.00028*j),0xffdb66,4);
  }
  g.tag=6;g.bean(0,.069,.166,.015,.021,.014,0xffae26,10,6);
}

function* dock(g,l,wall){
  const {at,length}=slice(g,l,wall,{
    top:t=>blend(0xffcd76,0xe88c1d,abs(t)),
    rim:[0xffcd69,0xffbc44,0xe18c29,0xc07424,0xa25119],
    belly:()=>0xc87823,depth:.037,edge:d=>.003+.002*cos(d*141)
  });
  yield;
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const p=at(side*.96,length*(.22+.18*i+.024*side),-.011);
    const h=.028+.027*(1+sin(4*i+side))*.5;
    const rows=[[0,.009],[.24,.005],[.6,.0025],[.79,.005],[.91,.006],[1,0]];
    g.tag=7;
    g.lathe(p.x,p.y,p.z,rows.map(([t,r])=>[-t*h,r]),0xffad29,8);
  }
}

function* door(g){
  panel(g,capDoor,(x,y)=>[.78+.15*y,.26+.72*y,.039],.088*1.1547);
  yield;
  // Follow the actual front row of the cap, including its worn corners.
  const ring=(t,k,z)=>{
    const i=3*(9*48+t%48);
    return V(g.pos[i]*k,Math.max(.001,.086+(g.pos[i+1]-.086)*k),z);
  };
  for(const [k,z,r,col] of [[1.12,0,.016,0xbc611c],[1,-.012,.004,0xffcd6b],[1.25,-.003,.005,0xffb737]]){
    g.tag=k===1?2:0;
    g.cord(Array.from({length:49},(_,i)=>ring(i,k,z)),r,col,8);
  }
  for(let i=1;i<48;i+=2){
    const p=ring(i,1.12,-.017);
    if(p.y<.01)continue;
    g.tag=5;g.bean(p.x,p.y,p.z,.008,.008,.008,0xffba49,8,5,0);
  }
}

// Same two staggered rows as the rooms in hive-light. A darker bevel
// downhill and a narrow glint uphill give each cell a rounded meniscus.
export const hive={name:'Wax',ship,door,dock,
  motion:`
    if(kind==3.)p.z+=.005*sin(clock*1.6+position.y*16.)*position.x*6.;
    if(kind==7.)p.y+=.0015*sin(clock*1.4+position.z*38.);
  `,
  light:`
    if(kind==7.||kind==4.||kind==20.||kind==22.)pigment+=color*(.12+.28*rim+.12*night);
    if(kind==5.)pigment=color*(.4+.76*face+.84*call)+vec3(.35,.3,.16)*pow(key,8.);
    if(kind==3.)pigment+=color*.21;
  `,
  surface:`
    if(k==20.||k==22.||k==4.||k==25.){
      vec2 p=k==25.?vec2(local.x,local.y-.086)*37.:local.xz*51.;
      vec2 s=vec2(3.4641016,2.);
      vec2 a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5;
      vec2 q=dot(a,a)<dot(b,b)?a:b;
      float r=max(abs(q.y),dot(abs(q),vec2(.8660254,.5)));
      float lane=k==20.?smoothstep(.48,.74,abs(across)):0.;
      float well=.64-.39*r+.19*q.y;
      float lip=smoothstep(.76,.93,r);
      c*=mix(k==22.?well:1.-.24*r*r+.12*q.y,1.05,lip);
      c=mix(c,c*.44+vec3(1.1,.38,.018)*well,lane*(1.-lip));
      c+=vec3(.35,.23,.09)*max(0.,1.-abs(r-.71)*10.)*max(0.,-q.y);
    }
  `
};
