// The post at the flower bank and the roost across the gap share a
// building tradition: split stalks, glowing resin and pleated leaf roofs.
import { promenade,passage } from './homeward.js';
import { TAU } from './craft.js';
import { V } from './layout.js';
import { hollowStem,wallPoint } from './giant-caps.js';
import { lantern,walk,porthole,BARK,OAK,PANE,STUCCO,TURF } from './acorn-village.js';
import { windsock,GLASS,balcony,basketLift,leafHouse,laundry,lookout,workshop } from './seed-trade.js';
import { leaf,HUSK } from './dandelions.js';

const {sin,cos,PI}=Math;
const oak=0x713420,cedar=0xb6602c,gold=0xf7b03c;
const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));

function terrace(g,x,y,z,w,d){
  // The buttress enters the earth behind the ridge. Sloping secondary
  // forks return to the lip and frame the shadow beneath the walkway.
  g.tag=BARK;
  g.cord([V(x,-1.03,z-.21),V(x-.1,y-.45,z-.14),V(x,y-.13,z)],
    [.72*w,.47*w,.61*w],oak,10);
  for(const sign of [-1,1]){
    g.cord([V(x-.07,y-.49,z-.13),V(x+sign*w*.54,y-.24,z+.03),
      V(x+sign*w*.76,y-.064,z+d*.44)],[.33*w,.21*w,.09*w],cedar,7);
  }
  g.lathe(x,y,z,[[-.21,w*.46,d*.47],[-.094,w*.95,d],[-.038,w,d]],oak,19,.068);
  g.tag=TURF;
  g.grid(24,5,(u,v,i,j)=>{
    const a=u*TAU,r=[.89,1,1.024,.94,.73,0][j]*(1+.061*sin(5*a+x)+.036*sin(9*a));
    const h=[-.12,-.083,-.039,-.011,0,0][j]+r**6*.014*sin(a*6+y);
    g.vertex(x+w*r*sin(a),y+h,z+d*r*cos(a),0xfadc62,[.16,.53,.84,1.15,1.07,.32][j]);
  });
}

function roof(g,x,y,z,r,tint){
  g.tag=HUSK;
  const folds=r>.3?10:7;
  g.grid(folds*(r>.3?4:3),6,(u,v,i,j)=>{
    const a=TAU*u+.29*v,fold=cos(TAU*u*folds);
    const w=r*[.41,.84,.99,1,.746,.319,0][j]*(1-.074*fold);
    const h=r*[-.16,-.137,-.116,-.061,.351,.671,.882][j]+w*(.09*sin(a*3)-.11*fold);
    g.vertex(x+w*sin(a)-v**5*r*.18,y+h,z+w*cos(a),j<2?0xa66424:j===2?gold:tint,
      j<2?.62:.81+.29*v-.26*fold);
  });
  g.tag=OAK;
  g.bean(x-.18*r,y+.88*r,z,.078*r,.13*r,.078*r,gold,6,3);
}

function house(g,x,y,z,k,yaw,tint,style,settlers=0){
  const first=g.pos.length;
  g.tag=STUCCO;
  g.lathe(0,0,0,[[-.038,.088],[.02,.142],[.106,.152],[.193,.132],[.222,.144]],
    0xffc574,12,.014);
  if(style==='leaf')leafHouse(g,0,.221,0,.233);
  else roof(g,0,.224,0,.231,tint);
  if(style==='loft')balcony(g,0,.017,.177);
  for(const a of [-.926,.926]){
    porthole(g,(dx,dy,d)=>{
      const r=.15+d-.081*dy,t=a+dx/.15;
      return V(r*sin(t),.103+dy,r*cos(t));
    },.034);
  }
  g.tag=OAK;
  for(const a of [-1.59,-.493,.493,1.59]){
    g.cord([V(.136*sin(a),0,.136*cos(a)),V(.16*sin(a),.113,.16*cos(a)),
      V(.14*sin(a),.211,.14*cos(a))],[.014,.009,.015],oak,5);
  }
  g.lathe(0,.016,0,[[0,.144],[.014,.151],[.024,.145]],cedar,16);
  g.grid(10,3,(u,v)=>{
    const t=(u-.5)*.646,r=.163-.012*(1-v)**2;
    g.vertex(r*sin(t),(.104+.034*sin(PI*u))*v,r*cos(t),0x8c4323,.8+.21*cos(TAU*u*5));
  },false);
  g.cord(line(10,t=>V(.055*cos(t*PI),.107+.038*sin(PI*t),.15)),.009,oak,5);
  g.bean(.029,.064,.163,.007,.007,.007,gold,6,3);
  for(let i=first;i<g.pos.length;i+=3){
    const a=g.pos[i],h=g.pos[i+1],b=g.pos[i+2];
    if((settlers||style==='loft')&&g.parts[i/3]===PANE)g.parts[i/3]=GLASS+settlers/32;
    if(g.parts[i/3]===STUCCO){
      const shade=h>.17?.46:h<.03?.49:1;
      for(let j=0;j<3;j++)g.colors[i+j]*=shade;
    }
    g.pos[i]=x+k*(cos(yaw)*a+sin(yaw)*b);
    g.pos[i+1]=y+k*h;
    g.pos[i+2]=z+k*(cos(yaw)*b-sin(yaw)*a);
  }
}

function bridge(g,a,b,sag,n,steps=false){
  const points=line(n,t=>{
    const p=a.clone().lerp(b,t);
    p.y-=sag*sin(PI*t);
    p.z+=.038*sin(PI*t);
    return p;
  });
  walk(g,points,.11,.061,{steps,cross:!steps,far:true});
  if(steps)g.cord(points.map(p=>p.clone().add(V(0,-.046,0))),.052,oak,6);
}

// Ink-dark suspension line, with each pendant hanging from its own pin.
function lights(g,a,b,dip,n){
  const path=line(n*2,t=>{
    const p=a.clone().lerp(b,t);p.y-=dip*sin(t*PI);
    return p;
  });
  g.tag=OAK;g.cord(path,.004,oak,4);
  for(let i=1;i<path.length;i+=2)lantern(g,path[i].clone().add(V(0,-.054,0)),.017);
}

export function roost(g,x){
  // Carry the hollow shell below the deepest hollow in the ground.
  const foot=g.pos.length;
  hollowStem(g,x);
  for(let i=foot+1;i<g.pos.length;i+=3)if(g.pos[i]<-.55)g.pos[i]=-1.19;
  roof(g,x+.062,.808,-.848,.421,0x418b66);
  windsock(g,x-.014,1.189,-.848);
  // Carve the windows into the same bent surface as the door and the
  // gallery. The base travels with the hinge, the crown stays still.
  const facade=g.parts.length;
  g.tag=OAK;
  g.cord([V(x+.103,-.012,-.039),...line(22,t=>V(x+.103*cos(t*PI),.078+.122*sin(t*PI),-.039)),
    V(x-.103,-.012,-.039)],.016,oak,8);
  for(const [a,y,r] of [[.794,.103,.044],[-.827,.124,.036],[-.69,.472,.044],[.16,.487,.067],[1.13,.516,.04]]){
    porthole(g,(u,v,d)=>wallPoint(x,y+v,a+u/.279,d+.009),r,true);
  }
  for(const sign of [-1,1]){
    const p=V(x+sign*.157,.126,-.056);
    g.tag=OAK;
    g.cord([wallPoint(x,.193,sign*.491),p.clone().add(V(0,.061,0))],.008,oak,5);
    lantern(g,p,.019);
  }
  const gallery=line(22,t=>wallPoint(x,.278+.038*t,-1.16+2.891*t,.069));
  walk(g,gallery,.134,.063,{braces:true,cross:true});
  for(const t of [0,.36,.67,1]){
    const a=-1.16+2.891*t;
    g.cord([wallPoint(x,.179,a),wallPoint(x,.264+.038*t,a,.103)],[.024,.014],oak,6);
  }
  const stair=line(15,t=>wallPoint(x,-.039+.355*t,.76+.971*t,.094));
  walk(g,stair,.119,.063,{steps:true,braces:true});
  g.cord([stair[0],V(x+.27,-.19,-.214),V(x+.17,-.389,-.28)],[.043,.061,.12],oak,8);
  // Only this join moves. The near bridge end shares the gallery's lift.
  const path=promenade(3,x);
  walk(g,path,.11,.032,{cross:true,far:true});
  passage(g,path,OAK,0x318773);
  for(let i=facade;i<g.parts.length;i++)g.parts[i]+=64;

  terrace(g,-.668,.156,-.814,.491,.342);
  house(g,-.729,.154,-.827,1.11,.46,0xc94a21,'loft',1);
  house(g,-.387,.153,-.849,.68,.13,0xe68224,'leaf',2);
  terrace(g,-1.28,.53,-1.48,.629,.439);
  house(g,-1.356,.526,-1.464,1.21,.73,0x318773,'leaf',5);
  house(g,-.962,.526,-1.551,.81,.43,0xc34516,null,6);
  terrace(g,-.328,.416,-2.03,.574,.424);
  house(g,-.452,.413,-2.093,.95,.114,0xe48222,'leaf',8);
  house(g,-.104,.412,-2.123,.77,-.21,0xb23b20,null,9);
  terrace(g,1.154,.076,-1.287,.48,.384);
  house(g,1.041,.072,-1.245,1.04,-.46,0xc7451f,'loft',3);
  house(g,1.418,.072,-1.391,.79,-.83,0xed9222,null,10);
  bridge(g,V(-.889,.16,-.634),V(-1.175,.54,-1.161),.035,15,true);
  bridge(g,V(-1.02,.536,-1.233),V(-.416,.422,-1.746),.114,10);
  const rightBridge=g.parts.length;
  bridge(g,V(1.096,.081,-1.03),gallery.at(-1),.091,14);
  // Fade the opposite foot into the right-hand root terrace.
  for(let i=rightBridge;i<g.parts.length;i++)g.parts[i]+=96;
  lights(g,V(-.615,.527,-.836),V(-1.154,.78,-1.374),.14,4);
  basketLift(g,-.839,.156,-.356);
  lookout(g,-1.096,.693,-.789);
  bridge(g,V(-1.177,.54,-1.067),V(-1.143,.697,-.738),.026,9,true);
  laundry(g,V(-.812,.414,-.781),V(-1.091,.824,-.791));
  // The tower's other lookout is above the moving part of the stem.
  balcony(g,x+.069,.603,-.48);
  const left=V(x-.132,.756,-.533),right=V(x+.312,.738,-.544);
  g.tag=OAK;
  for(const mast of [left,right]){
    g.cord([V(mast.x,.72,-.793),mast],.009,oak,6);
    g.bean(mast.x,mast.y,mast.z,.014,.014,.014,gold,6,3);
  }
  laundry(g,left,right);
}

function hamper(g,x,y,z,r){
  g.tag=OAK;
  g.lathe(x,y,z,[[0,.68],[.12,.93],[.88,1.05],[1,1.08],[1.04,.97],[.68,.86],[.61,0]]
    .map(([h,w])=>[r*h,r*w]),cedar,12);
  for(let j=0;j<3;j++){
    const w=r*(.956+.06*j);
    g.cord(line(12,t=>V(x+w*sin(TAU*t),y+r*(.19+.393*j),z+w*cos(TAU*t))),r*.063,oak,4);
  }
  g.tag=PANE;
  for(let j=0;j<8;j++){
    const a=j*2.4,w=r*.66*sin(j*8);
    g.bean(x+w*sin(a),y+r*(1.17-.04*j),z+w*cos(a),.35*r,.35*r,.35*r,0xff9e11,5,3);
  }
}

export function post(g,silk,lane){
  const x=lane-.818;
  terrace(g,x,.018,-.619,.482,.328);
  terrace(g,x-.559,.286,-1.476,.437,.357);
  house(g,x-.583,.282,-1.463,1.03,.683,0xdb631f,'leaf');
  terrace(g,lane+.487,.106,-1.624,.473,.339);
  house(g,lane+.466,.102,-1.656,.93,-.44,0x318873,'loft');
  bridge(g,V(x-.243,.021,-.547),V(x-.437,.291,-1.224),.036,14,true);
  bridge(g,V(x-.268,.294,-1.472),V(lane+.284,.117,-1.417),.156,21);
  // The queue end travels with the boarding shelf. Keep each plank
  // level across its width by projecting onto the bridge centreline.
  const start=g.parts.length;
  const a=V(x+.32,.023,-.57),b=V(lane-.323,.003,-.235);
  walk(g,line(8,t=>a.clone().lerp(b,t)),.11,.061,{cross:true,far:true});
  const axis=b.clone().sub(a);axis.y=0;axis.multiplyScalar(1/axis.lengthSq());
  for(let i=start;i<g.parts.length;i++){
    const t=(g.pos[3*i]-a.x)*axis.x+(g.pos[3*i+2]-a.z)*axis.z;
    g.parts[i]=28+Math.max(0,Math.min(1,t));
  }
  // Pollen hampers under a lean-to. A caught parachute in the curled
  // leaf eave is a small version of the one that rescues the walkers.
  for(const side of [-1,1]){
    const X=x+side*.244;
    g.tag=OAK;
    g.cord([V(X,0,-.557),V(X,.249,-.571),V(X,.366,-.741)],[.019,.014,.013],oak,7);
    g.cord([V(X,.177,-.56),V(X,.296,-.451)],.01,cedar,5);
  }
  g.cord([V(x-.319,.31,-.535),V(x+.319,.31,-.535)],.015,cedar,6);
  for(let j=-2;j<=2;j++)leaf(g,V(x+j*.066,.333,-.868),j*.339,.538,-.062,.156,.088,true,HUSK);
  lights(g,V(x-.276,.311,-.533),V(x+.276,.311,-.533),.049,4);
  for(const [dx,z,r] of [[-.161,-.494,.065],[-.06,-.417,.051],[.114,-.545,.077],[.179,-.438,.044]]){
    hamper(g,x+dx,.014,z,r);
  }
  workshop(g,x);
  windsock(g,lane+.115,.714,-1.69);
  basketLift(g,x-.286,.016,-.272);
  lookout(g,lane+.161,.496,-1.654);
  bridge(g,V(lane+.379,.116,-1.446),V(lane+.178,.496,-1.521),.039,12,true);
  laundry(g,V(lane+.181,.594,-1.642),V(lane+.498,.402,-1.647));
  // A short line on the lee side of the shelter is visible on a lean.
  laundry(g,V(x-.244,.294,-.562),V(x-.539,.469,-1.309));
  silk.parachute(V(x+.173,.331,-.434),V(.46,.888,0),.099,.067,12,1);
}
