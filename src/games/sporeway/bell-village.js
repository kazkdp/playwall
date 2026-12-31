import { promenade,passage } from './homeward.js';
import { TAU } from './craft.js';
import { V } from './layout.js';
import { BARK,OAK,STUCCO,PANE,BLADE,porthole,lantern,walk } from './acorn-village.js';

const {sin,cos,PI}=Math;
const oak=0x753b26,honey=0xdf8741,trim=0xffbf58,bark=0x563549;
export const BRASS=34,CLAPPER=35,WINDOW=36,SHINGLE=37,HAND=38;
const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
function loop(g,fn,r,c,n=16){g.cord(line(n,t=>fn(t*TAU)),r,c,5)}
function link(g,a,b,sag,n=13){
  const path=line(n,t=>{
    const p=a.clone().lerp(b,t);p.y-=sag*sin(PI*t);
    return p;
  });
  walk(g,path,.096,.059,{far:true});
}
function fairyLine(g,a,b,sag){
  const thread=line(16,t=>{
    const p=a.clone().lerp(b,t);p.y-=sag*sin(PI*t);return p;
  });
  g.tag=OAK;g.cord(thread,.003,honey,4);
  for(let j=1;j<16;j+=2){
    const {x,y,z}=thread[j];
    g.tag=WINDOW;
    g.lathe(x,y,z,[[-.056,0],[-.036,.013],[-.021,.014],[0,.002]],j%4===1?0xffbf44:0x72f9fa,5);
  }
}

// A scalloped skirt turns up at the eaves. Individual ribs and copper
// bands catch the light along the silhouette of the larger roofs.
function hood(g,x,y,z,r,h,hue,large){
  const n=large?48:24;
  function at(a,t){
    const flute=sin(4*a)**2;
    const w=(.097+.93*t**1.36+.076*sin(t*PI*2))*(1+.091*flute*t);
    return V(x+w*r*sin(a),y+h*(1-t+.093*t**7)+(.13*flute-.095)*r*t**4,z+w*r*cos(a));
  }
  g.tag=SHINGLE;
  g.grid(n,8,(u,t,i,k)=>{
    const q=at(TAU*u,t);
    g.vertex(q.x,q.y,q.z,k===8?trim:k===7?0x30284d:hue,.62+.29*sin(4*TAU*u)**2+.23*cos(13*t));
  });
  g.tag=OAK;
  g.lathe(x,y+h,z,[[0,r*.121],[.026,r*.106],[.047,0]],trim,10);
  if(large){
    for(let j=0;j<8;j++){
      g.cord(line(10,t=>at(TAU*(j+.5)/8,t)),r*.014,0xb9acfe,4);
    }
    loop(g,a=>at(a,.76),r*.019,0x8273b0,40);
  }
}
function cottage(g,x,y,z,k,hue,seed){
  const r=.162*k;
  g.tag=BARK;
  g.lathe(x,y,z,[[-.67,.128],[-.36,.07],[-.14,.076],[-.054,.193*k],
    [-.022,.219*k],[.006,.228*k],[.006,0]],bark,12,.07);
  g.tag=STUCCO;
  g.lathe(x,y,z,[[0,r],[.118*k,r*.89],[.216*k,r]],seed%2?0xffc578:0xffdbb3,16);
  g.tag=OAK;
  for(let j=0;j<8;j++){
    const a=j*PI/4+.42;
    const at=t=>V(x+r*(1-.084*sin(t*PI))*sin(a),y+.21*k*t,z+r*(1-.084*sin(t*PI))*cos(a));
    g.cord(line(2,at),.013*k,oak,5);
  }
  for(const a of [0,x<0?PI/4:-PI/4]){
    const start=g.parts.length;
    porthole(g,(u,v,d)=>V(x+sin(a)*(r*.93+d)+cos(a)*u,y+.101*k+v,
      z+cos(a)*(r*.93+d)-sin(a)*u),.041*k);
    for(let i=start;i<g.parts.length;i++)if(g.parts[i]===PANE)g.parts[i]=WINDOW+[1,2,5,6,8,9,10][seed]/32;
  }
  hood(g,x,y+.169*k,z,.231*k,.246*k,hue,false);
  g.tag=BLADE;
  g.cord([V(x,y+.41*k,z),V(x,y+.493*k,z),V(x+.066*k,y+.526*k,z)],
    [.014,.01,.001],0x579761,5);
  g.leaf(x,y+.48*k,z,1.55,.134*k,.047*k,.024,0x76c382);
}

function mill(g,lane){
  // The wheel is below the drying loft. A sluice empties onto its
  // outer paddles and the access stair doubles back to the little quay.
  const x=-.538,z=-1.023;
  g.tag=OAK;
  for(const sign of [-1,1])for(const d of [-.23,.23]){
    const a=V(x+sign*.216,.179,z+d);
    g.cord([a,V(a.x,-.52,a.z)],[.042,.057],oak,8);
    g.cord([a,V(x,-.076,a.z)],.021,honey,5);
  }
  g.lathe(x,.183,z,[[-.053,.412],[0,.428],[0,0]],oak,4);
  g.tag=STUCCO;
  g.lathe(x,.18,z,[[0,.25],[.136,.239],[.276,.274]],0xffd1a0,20);
  g.tag=OAK;
  for(let i=0;i<10;i++){
    const a=(i+.5)*TAU/10;
    g.cord([V(x+.256*sin(a),.148,z+.256*cos(a)),V(x+.27*sin(a),.49,z+.27*cos(a))],.017,oak,5);
  }
  for(const a of [0,.628,1.256,-.628,-1.256]){
    porthole(g,(u,v,d)=>V(x+sin(a)*(.244+d)+cos(a)*u,.32+v,z+cos(a)*(.244+d)-sin(a)*u),.05);
  }
  hood(g,x,.406,z,.39,.403,0x347c90,true);
  walk(g,line(15,t=>V(x+.338*sin(4.5*t-2.25),.185,z+.326*cos(4.5*t-2.25))),.086,.063,{cross:true});
  const stairEnd=Math.max(-.136,lane-.345);
  walk(g,line(12,t=>V(x+.319+(stairEnd-x-.319)*t,.186*(1-t),z-.024+.7*t)),.11,.074,{steps:true});
  link(g,V(x-.27,.184,z-.04),V(-1.03,.383,-1.915),.075);
  cottage(g,-1.075,.38,-2.09,.88,0x6352be,3);
  cottage(g,.044,.066,-1.969,.81,0xa45b93,6);
  link(g,V(x+.14,.181,z-.289),V(.007,.072,-1.83),.06);
  fairyLine(g,V(-1.06,.67,-1.94),V(x,.71,z),.185);
  fairyLine(g,V(x,.79,z),V(.045,.45,-1.96),.146);
  g.tag=OAK;g.cord([V(-.532,.067,-1.09),V(-.532,.067,-.413)],.046,oak,10);
}
// Brass-bound paddles in the only rotating draw on this side.
export function waterwheel(g){
  const xy=(a,r,d)=>V(r*sin(a),r*cos(a),d);
  for(const side of [-1,1]){
    g.tag=OAK;
    for(const r of [.231,.272])loop(g,a=>xy(a,r,.052*side),.015,oak,32);
    loop(g,a=>xy(a,.257,.055*side),.005,trim,32);
    for(let j=0;j<10;j++){
      const a=j*TAU/10;
      g.cord([xy(a,.044,.039*side),xy(a,.25,.052*side)],[.017,.01],honey,5);
      if(side>0)g.bean(.25*sin(a),.25*cos(a),.069,.009,.009,.008,trim,5,3);
    }
  }
  for(let j=0;j<20;j++){
    const a=j*TAU/20;
    g.grid(4,1,(u,v,i)=>{
      const q=xy(a-.1*v+(i<2?-.026:.026),.233+.085*v,i%3?.063:-.063);
      g.vertex(q.x,q.y,q.z,v?honey:oak);
    });
  }
  g.tag=BRASS;loop(g,a=>xy(a,.063,.06),.016,honey);
  g.bean(0,0,.061,.058,.058,.032,trim,12,5);
}

function belfry(g,x){
  const z=-.388;
  g.tag=OAK;
  g.lathe(x,.272,z,[[-.058,.221],[0,.299],[.035,.296],[.039,0]],oak,24);
  g.tag=STUCCO;
  g.lathe(x,.298,z,[[0,.224],[.206,.199],[.256,.219]],0xffd2a4,24);
  for(let j=0;j<8;j++){
    const a=(j+.5)*PI/4;
    const at=(r,y)=>V(x+r*sin(a),y,z+r*cos(a));
    g.tag=OAK;
    g.cord([at(.233,.277),at(.207,.492),at(.252,.567)],.019,oak,6);
    g.cord([at(.188,.545),at(.177,.82)],.016,oak,6);
    if(j%2)g.cord([at(.19,.553),at(.24,.719)],.009,honey,4);
  }
  for(const angle of [-1.57,-.785,.785,1.57]){
    porthole(g,(u,v,d)=>V(x+sin(angle)*(.21+d)+cos(angle)*u,.417+v,
      z+cos(angle)*(.21+d)-sin(angle)*u),.057);
  }
  walk(g,line(22,t=>V(x+.319*sin(4.92*t-2.46),.305,z+.302*cos(4.92*t-2.46))),.076,.057,{braces:true,cross:true});
  // The face is an enamel disk, inset with twelve gilt hour marks.
  const dial=(a,r,d=0)=>V(x+r*sin(a),.442+r*cos(a),-.156+d);
  g.tag=BRASS;
  loop(g,a=>dial(a,.094),.009,honey,32);
  g.tag=PANE;g.bean(x,.442,-.158,.091,.091,.013,0xffde84,24,6);
  g.tag=OAK;
  for(let j=0;j<12;j++){
    const a=TAU*j/12;
    g.cord([dial(a,.081,.009),dial(a,j%3?.069:.06,.012)],.004,oak,4);
  }
  g.cord([dial(0,0,.017),dial(1.034,.048,.017)],.006,oak,5);
  g.tag=HAND;g.cord([dial(0,-.017,.024),dial(0,.072,.024)],[.006,.003],oak,5);
  g.bean(x,.442,-.124,.01,.01,.01,oak,6,4);
  g.tag=OAK;
  g.lathe(x,.55,z,[[-.014,.26],[.018,.27],[.025,0]],honey,24);
  g.cord([V(x-.18,.796,z+.043),V(x+.18,.796,z+.043)],.019,oak,7);
  g.tag=CLAPPER;
  g.lathe(x,.753,z+.043,[[-.138,.102],[-.126,.104],[-.105,.079],[-.063,.061],[-.014,.058],[.01,0]],0xffac29,20);
  g.bean(x,.608,z+.043,.018,.021,.018,0xffc347,8,4);
  g.cord([V(x,.61,z+.043),V(x,.796,z+.043)],.009,honey,5);
  hood(g,x,.776,z,.332,.358,0x4a50af,true);
  g.tag=BRASS;g.cord([V(x,1.1,z),V(x,1.264,z)],.006,trim,5);
  g.tag=BLADE;
  g.grid(6,2,(u,v)=>g.vertex(x+u*.18,1.252-.079*v+.015*sin(6*u),z+.03*sin(5*u),v?0xfa6051:0xffca56),false);
}

// Two scooped roots form a walk-through arch. The central tunnel is
// open all the way to the last footstep, even as the door turns in.
function arch(g,x,home){
  const front=home?-.048:-.732;
  g.tag=BARK;
  for(const side of [-1,1]){
    const p=(dx,y,z)=>V(x+dx*side,y,front+z);
    g.cord([p(.31,-.44,-.24),p(.209,.005,-.172),p(.184,.127,-.147),p(.13,.228,-.162),p(.034,.269,-.234)],
      [.191,.136,.11,.091,.149],bark,12);
    g.cord([p(.216,-.12,-.152),p(.169,.026,-.041),p(.145,.14,-.047),p(0,.237,-.083)],
      [.09,.066,.046,.048],oak,9);
    g.tag=OAK;
    lantern(g,p(.153,.091,.014),.019);
    g.cord([p(.147,.151,.017),p(.157,.161,-.047)],.006,honey,5);
    g.tag=BARK;
  }
  const arc=[V(x-.106,-.023,front)];
  for(let j=0;j<=20;j++)arc.push(V(x-.106*cos(j*PI/20),.069+.128*sin(j*PI/20),front));
  arc.push(V(x+.106,-.023,front));
  g.tag=OAK;g.cord(arc,.014,honey,8);
  g.tag=BARK;
  // Continue the floor and side walls beyond the inner partition.
  // From below the pier there must be no sightline to the final step.
  g.grid(home?arc.length:arc.length-1,1,(u,v,i)=>{
    const p=arc[i];g.vertex(p.x,p.y,front-v*(home?.438:.31),0x4d2a38,.81-.7*v);
  },home);
  g.grid(arc.length,1,(u,v,i)=>{
    const p=arc[i];g.vertex(v?p.x:x,v?p.y:.069,front-.249,0x261425);
  });
  if(!home){
    hood(g,x,.185,front-.226,.347,.314,0x605cbf,true);
    fairyLine(g,V(x-.18,.182,front-.169),V(-.523,.628,-1.13),.121);
  }
}

export function settlement(g,x,home){
  arch(g,x,home);
  if(!home){mill(g,x);return}
  belfry(g,x);
  const path=promenade(2,x);
  for(const p of [path[1],path.at(-1)]){
    g.tag=OAK;
    g.cord([V(p.x,p.y-.032,p.z-.21),V(p.x,p.y-.032,p.z)],[.07,.029],oak,7);
  }
  walk(g,path,.153,.032,{braces:true});
  passage(g,path,OAK,0x5955a2);
  const homes=[[-.72,-.047,-1.48,1.17,0x327c90],[.99,.216,-1.601,1.14,0x6454bd],
    [-1.304,.238,-1.937,1.03,0x9558a2],[-.77,.608,-2.479,.94,0x5383bb],
    [-.302,.447,-1.832,.83,0x8662c6],[.013,.228,-2.55,.79,0xc56787],
    [1.54,.566,-2.193,.97,0x407994]];
  for(const [i,model] of homes.entries())cottage(g,...model,i);
  for(const [a,b] of [[0,2],[2,3],[3,4],[4,5],[1,6]]){
    const at=i=>V(homes[i][0],homes[i][1]+.012,homes[i][2]+.172);
    link(g,at(a),at(b),.06,11);
  }
  link(g,path[1].clone().add(V(0,0,.069)),V(x-.314,.306,-.389),.111,19);
  link(g,V(x+.314,.306,-.389),path.at(-1).clone().add(V(0,0,.069)),.066);
  fairyLine(g,V(-1.32,.654,-1.948),V(x,.812,-.478),.232);
  fairyLine(g,V(x,.87,-.407),V(1.552,.937,-2.188),.255);
  fairyLine(g,V(-.779,1.035,-2.485),V(-1.297,.621,-1.958),.106);
}
