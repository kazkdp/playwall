// All of the small working parts are woven into the bank's Clay batch.
// Keep tags below 64, where the moving door surround begins.
import { V } from './layout.js';
import { TAU } from './craft.js';
import { OAK,PANE,lantern,porthole } from './acorn-village.js';
import { HUSK } from './dandelions.js';

export const CABIN=44,PULLEY=45,CORD=46,LAUNDRY=47,RESIDENT=48,PORTER=49,GLASS=50,GEAR=51;
const oak=0x71321d,cedar=0xc47034,straw=0xfbb753,flax=0xe4b462;
const {sin,cos,PI}=Math;
const line=(n,at)=>Array.from({length:n+1},(_,j)=>at(j/n));

export function basketLift(g,x,y,z){
  // The beam passes through the shelf. A return line runs behind the
  // grooved wheel, with the front rope extending as the cage descends.
  const p=(a,b,c=0)=>V(x+a,y+b,z+c);
  g.tag=OAK;
  g.cord([p(0,-.16,-.232),p(0,.27,-.213),p(0,.316,-.213)],.019,oak,7);
  g.cord([p(0,.14,-.207),p(0,.284,-.081)],.012,cedar,5);
  g.cord([p(0,.283,-.278),p(0,.283,.056)],.016,oak,6);
  g.cord([p(0,.04,-.132),p(0,.3,-.098),p(0,.3,.026)],.004,flax,4);
  for(const s of [-1,1]){
    const at=t=>p(.017*s,.298+.04*cos(TAU*t),-.04+.04*sin(TAU*t));
    g.cord(line(16,at),.006,straw,5);
    for(let i=0;i<3;i++)g.cord([at(i/6),at(.5+i/6)],.004,cedar,4);
  }
  g.cord([p(-.032,.298,-.04),p(.032,.298,-.04)],.009,oak,7);
  // Interpolating the rope's tag anchors the upper endpoint exactly.
  const first=g.parts.length;
  g.cord([p(0,.301),p(0,.012)],.0043,flax,5);
  for(let j=first;j<g.parts.length;j++)g.parts[j]=CORD+(j-first>=5?.5:0);
  g.tag=PULLEY;
  g.lathe(x,y,z,[[-.203,0],[-.203,.048],[-.192,.063],[-.117,.079],[-.111,.081],
    [-.108,.069],[-.174,.053],[-.176,0]],cedar,12);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    g.cord([p(.057*sin(a),-.198,.057*cos(a)),p(.078*sin(a),-.112,.078*cos(a)),p(0,.014)],
      [.004,.004,.002],i%2?oak:flax,4);
    if(i%2)g.bean(x+.037*sin(a),y-.114,z+.037*cos(a),.027,.024,.029,0xffb01e,6,3);
  }
  for(const t of [0,.48,1]){
    const r=.059+.018*t;
    g.cord(line(12,a=>p(r*sin(a*TAU),-.194+.08*t,r*cos(a*TAU))),.005,straw,4);
  }
}

export function laundry(g,a,b){
  const path=line(20,t=>{
    const p=a.clone().lerp(b,t);p.y-=.081*sin(PI*t);
    return p;
  });
  g.tag=OAK;
  g.cord(path,.0039,flax,4);
  for(let i=0;i<5;i++){
    const p=path[2+i*4],shirt=i%2===0;
    const col=[0xe4542f,0xffda62,0x1c9189,0xffeee1,0x3a74af][i];
    // Vary shoulder width and give each sleeve a square cuff.
    g.grid(6,6,(u,t,j,k)=>{
      const width=shirt?[.022,.05,.049,.029,.028,.028,.032][k]:.021+(k>4?.012:0);
      const x=(u*2-1)*width;
      g.tag=LAUNDRY+t*.5;
      g.vertex(p.x+x+(shirt?0:k>4?.011:0),p.y-.077*t-.004*cos(u*TAU),
        p.z+.009*sin(u*9)+.012*t,k===5?0xffdea1:col,.79+.19*cos(u*10));
    },false);
    g.tag=OAK;
    for(const sign of [-1,1])g.cord([V(p.x+sign*.014,p.y+.009,p.z),V(p.x+sign*.014,p.y-.012,p.z+.009)],.0035,cedar,4);
  }
}

function box(g,x,y,z,w){
  g.tag=OAK;
  g.lathe(x,y,z,[[-.028,0],[-.027,w*.56,.021],[-.002,w*.68,.033],[.003,0]],0xb15324,8);
  for(let i=-2;i<=2;i++){
    const X=x+w*.23*i,h=y+.023+.011*cos(i*8);
    g.tag=HUSK;
    g.leaf(X,y,z,i<0?-.88:.88,.021,.008,.024,0x639d39);
    g.cord([V(X,y,z),V(X,h,z+.006)],.002,0x679833,3);
    for(let j=0;j<5;j++){
      const a=TAU*j/5;
      g.grid(1,2,(u,t)=>{
        const k=.014*t,d=(u-.5)*.012*sin(PI*t);
        g.vertex(X+k*sin(a)+d*cos(a),h+k*cos(a)-d*sin(a),z+.006+.009*t,i%2?0xffd138:0xff8556);
      },false);
    }
    g.bean(X,h,z+.011,.005,.005,.005,0xfff9cb,5,2);
  }
}

// Low-detail neighbours share the scenery draw. They step through the
// cabin wall onto the balcony. The watch keeper is on duty from the start.
function neighbour(g,x,y,z,keeper=false){
  g.tag=keeper?PORTER:RESIDENT;
  for(const s of [-1,1]){
    g.bean(x+s*.009,y+.005,z,.007,.006,.012,oak,5,3);
    g.bean(x+s*.017,y+.029,z,.006,.011,.006,0xffdc91,5,3);
    g.bean(x+s*.006,y+.042,z+.015,.0024,.0038,.002,0x311c18,5,3);
  }
  g.bean(x,y+.032,z,.016,.026,.015,0xffe5af,8,5);
  g.lathe(x,y,z,[[.05,0],[.051,.032],[.059,.036],[.075,.026],[.08,0]],keeper?0xfaad20:0xe64525,10,.036);
  for(let i=-1;i<2;i++)g.bean(x+.017*i,y+.069,z+.029-.006*i*i,.004,.004,.003,0xffecbf,5,2);
}

export function balcony(g,x,y,z,keeper=false){
  const at=(a,b=0,r=.128)=>V(x+r*sin(a),y+b,z+r*.72*cos(a));
  g.tag=OAK;
  g.lathe(x,y,z,[[-.046,.071,.05],[-.021,.145,.106],[-.009,.15,.108],[0,.145,.103],[0,0]],cedar,16);
  for(const s of [-1,1]){
    g.cord([at(.97*s,-.01),V(x+s*.048,y-.101,z-.072)],[.011,.019],oak,5);
    for(const j of [.34,1.03,1.67])g.cord([at(s*j,-.014),at(s*j,.047)],.005,oak,5);
  }
  g.cord(line(12,t=>at((t-.5)*3.46,.044)),.005,flax,4);
  box(g,x-.079,y+.033,z+.082,.069);
  neighbour(g,x+.029,y,z+.031,keeper);
}

// A rolled leaf forms the roof and its own tapering gable. The outer
// edges dip below the wall plate and meet the ribs on the underside.
export function leafHouse(g,x,y,z,r){
  const at=(u,t)=>{
    const a=PI*(t-.5),k=sin(PI*t);
    return V(x+r*(u*.982-.33*sin(a*1.4)),
      y+r*(.69*k+.183*t-.49*u*u+.21*u*sin(4*a)+.36*t**9),
      z+r*(2.34*t-1.11-.34*t**8+.15*u));
  };
  g.tag=HUSK;
  g.grid(12,14,(u,t,i)=>{
    const q=at(2*u-1,t);
    g.vertex(q.x,q.y,q.z,i===6?0xebcc51:i===0||i===12?0xc4ce49:0x338960,.68+.27*t+.16*cos(6*u));
  },false);
  for(const s of [-1,0,1])g.cord(line(12,t=>at(s,t)),.006,s?0x84aa2f:straw,5);
  g.tag=OAK;
  g.lathe(x,y,z,[[-.067,.116],[-.011,.138],[.064,.095],[.132,0]],oak,12);
  porthole(g,(a,b,c)=>V(x+a,y+.014+b,z+.134+c-.48*b),.038);
}

// The high platform is lashed to its own stalk, behind the footpath.
// A brass spotting scope points out along the flight path.
export function lookout(g,x,y,z){
  g.tag=HUSK;
  g.cord([V(x-.083,-.85,z-.156),V(x-.074,y-.305,z),V(x,y,z),V(x+.045,y+.203,z-.083)],
    [.122,.081,.044,.026],0x82a231,10);
  for(let i=0;i<7;i++)g.leaf(x+.045,y+.198,z-.083,i*.9,.186,.059,.05+.027*sin(i*5),0x72a12d);
  balcony(g,x,y,z+.091,true);
  g.tag=OAK;
  const pivot=V(x-.043,y+.091,z+.127);
  for(let i=0;i<3;i++)g.cord([V(x-.043+.031*sin(i*2.1),y,z+.127+.031*cos(i*2.1)),pivot],.003,oak,4);
  g.cord([V(x-.02,y+.083,z+.071),pivot,V(x-.085,y+.125,z+.201)],
    [.012,.017,.024],straw,9);
  g.tag=PANE;
  g.bean(x-.085,y+.125,z+.201,.023,.023,.011,0x5fb3be,8,3);
}

// A sunburst gear and winding crank feed pollen to the wicker bins.
export function workshop(g,x){
  const at=(a,r,z)=>V(x+r*sin(a),.16+r*cos(a),z);
  g.tag=OAK;
  g.cord([V(x,.056,-.706),V(x,.262,-.704)],.023,oak,7);
  g.cord([V(x,.16,-.731),V(x,.16,-.554)],.016,cedar,8);
  g.tag=GEAR;
  for(const [r,w] of [[.089,.009],[.073,.006],[.022,.011]]){
    g.cord(line(24,t=>at(TAU*t,r,-.584)),w,r>.08?oak:straw,6);
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    g.cord([at(a,.021,-.584),at(a,.096,-.584)],.006,cedar,5);
    g.cord([at(a,.091,-.584),at(a,.106,-.584)],.008,straw,4);
  }
  g.cord([at(.75,0,-.56),at(.75,.055,-.56),at(.75,.055,-.514)],.008,oak,6);
  g.tag=OAK;
  for(const side of [-1,1]){
    g.cord([V(x+.091*side,.107,-.612),V(x+.122*side,.065,-.51)],.022,cedar,4);
  }
  box(g,x+.194,.071,-.339,.127);
  lantern(g,V(x-.243,.252,-.401),.021);
  g.cord([V(x-.243,.303,-.401),V(x-.243,.312,-.549)],.004,oak,5);
  // An inhabited alcove cut into the thickened base of the flower stem.
  g.tag=CABIN;
  g.lathe(x-.093,0,-.884,[[-.82,.309],[.061,.209],[.29,.172],[.432,.122],[.487,.042]],
    0x96ae3c,18,.071);
  porthole(g,(a,b,c)=>V(x-.093+a,.217+b,-.696+c-.24*b),.069,true);
}

// Cloth tails stream away from a fixed mast. Closely spaced cross
// sections at the root keep the first fold tied to the brass finial.
export function windsock(g,x,y,z){
  g.tag=OAK;
  g.cord([V(x,y-.063,z),V(x,y+.21,z)],[.009,.006],oak,6);
  g.bean(x,y+.216,z,.013,.022,.013,straw,7,4);
  for(const s of [-1,1]){
    g.grid(10,3,(u,v,i)=>{
      g.tag=LAUNDRY+.47*u;
      const d=.247*u,fold=sin(8*u);
      g.vertex(x+d,y+.152+.022*s+(v-.5)*.045-.074*u*u+.017*fold,
        z-.031*fold+.042*s*u,i===1||i===7?0xffd57c:s>0?0xe4421b:0x168b85,.89+.11*fold);
    },false);
  }
}

// A dock lantern swings below a wrought hook. All dimensions follow
// the underside of the moving shelf, including its shortest survey.
export function dockLight(g,x,sill){
  const X=x-.281,z=sill*.48;
  g.tag=OAK;
  g.cord([V(X,-.028,z),V(X,-.087,z),V(X+.024,-.109,z),V(X+.019,-.121,z)],
    [.012,.01,.007,.004],oak,6);
  lantern(g,V(X+.019,-.158,z),.013);
}

// A vine tied to a root droops in front of the rock. Diminishing pairs
// of leaves and nodding flowers break the long horizontal moss hem.
export function cascade(g,root,h,s){
  const at=t=>V(root.x+s*(.052*sin(t*4.1)-.012*t),root.y-h*t,root.z+.022*sin(PI*t));
  g.tag=HUSK;
  g.cord(line(9,at),.006,0x5e7427,4);
  for(let i=0;i<9;i++){
    const t=(i+1)/10,q=at(t),side=i%2?1:-1;
    const size=.082-.034*t;
    g.leaf(q.x,q.y,q.z,side*1.26,size,.027,-size*.55,i%3?0x6aab34:0xaac840);
    if(i%3!==1)continue;
    g.cord([q,V(q.x,q.y-.048,q.z+.021)],.0025,0x638142,4);
    g.lathe(q.x,q.y-.047,q.z+.021,[[-.024,.017],[-.015,.011],[0,.012],[.008,0]],
      i===4?0xffac27:0xffdf8c,7,.143);
  }
}
