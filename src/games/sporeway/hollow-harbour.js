import { TAU } from './craft.js';
import { V } from './layout.js';
import { blend } from './joinery.js';
import { stalk,hoop } from './garden.js';
import { bulbDoor } from './hollow-garden.js';
import { slice,bowl,panel,frame,windowPane } from './shipyard.js';

const {sin,cos,abs,PI}=Math;
const silk=t=>blend(0x423693,0x8885ed,abs(t));

function* ship(g){
  g.tag=4;
  bowl(g,.124,.221,[[0,0,0x423695],[.78,0,0x6664bd],[.94,.016,0x8b7fe3],
    [1,.016,0x8173dc],[.98,-.015,0x5848b3],[.73,-.047,0x463397],[0,-.051,0xaba0ff]]);
  yield;
  // Six overlapping lobes of a bell seen on its side. The lips roll
  // right over and taper to points. A low pair leaves both exits clear.
  for(let i=0;i<6;i++){
    const a=i*TAU/6,low=i===2||i===4;
    g.grid(12,21,(u,t)=>{
      const s=2*u-1,b=Math.max(0,(t-.57)/.43),f=b*4.12;
      const q=a+.59*s*(1-b*b),r=Math.min(1,.15+t*1.62)+.23*(1-cos(f));
      const h=-.070+.085*Math.min(1,t/.57)+.017*sin(f);
      const z=(i===3?.182:.218)*r*cos(q);
      const y=low||abs(z+.09)<.066?Math.min(.001,h):h+.056*b+.025*sin(b*PI)-.008*s*s;
      g.tag=5+.25*s;
      g.vertex(.129*r*sin(q),y,z,blend(silk(s),0xc8bcff,b),.72+.28*t);
    },false);
    yield;
  }
  // Anthers light the curled mouth. The filament grows out of a green
  // calyx at the other end, clear of the six caps on deck.
  for(const i of [-1,0,1]){
    const p=V(.071*i,.274-.065*abs(i),.186+.022*i);
    stalk(g,[V(0,-.01,.153),V(.025*i,.11,.199),V(.074*i,p.y-.062,p.z+.012),p],
      [.009,.005,.004,.004],7,16,0,0xffd887);
    g.tag=6;g.bean(p.x,p.y,p.z,.014,.027,.014,0xffcb60,10,7);
  }
  stalk(g,[V(0,-.031,-.132),V(0,.006,-.214),V(-.02,.068,-.247),V(-.05,.066,-.232)],
    [.023,.016,.009,.002],8,18,0,0x819c42);
}

function* dock(g,l,wall){
  const {at,length}=slice(g,l,wall,{
    top:silk,belly:t=>blend(0x382683,0x8178d4,abs(t)),depth:.026,
    rim:[0x9396fa,0xc7c4ff,0x817ceb,0x5749ad,0x6953b4],edge:()=>.004
  });
  yield;
  for(const side of [-1,1]){
    const point=(t,d,y)=>at(t*side,length*d,y);
    stalk(g,[point(.18,.07,-.018),point(.25,.22,-.047),point(.72,.47,-.023),
      point(.60,.75,-.064),point(.32,.85,-.043),point(.43,.81,-.037)],
      [.013,.011,.008,.005,.003,.0001],7,22,0,0xae7251);
    for(let i=0;i<6;i++){
      const p=point(.996,.14+i*.14,-.009),r=.003+.002*(1+sin(i*9+side))*.5;
      g.tag=7;g.bean(p.x+side*.002,p.y,p.z,r,r,r,0x94dcff,7,5,0);
    }
  }
}

function* door(g){
  panel(g,bulbDoor,(x,y)=>[.065+x*x*16,.057+y*.36,.48+y]);
  yield;
  frame(g,0xbd7649,0xffbb68);
  const line=hoop(0,1.10);
  for(let i=6;i<=38;i+=4){
    const p=line[i];
    g.tag=0;
    g.grid(14,7,(u,t)=>{
      const q=TAU*u,r=.010*sin(t*2.2)+.006*t**7;
      g.vertex(p.x+r*sin(q),p.y+.016-.025*t+t**4*.003*cos(6*q),-.012+r*cos(q),silk(t));
    });
    g.tag=2;g.bean(p.x,p.y-.011,-.014,.004,.007,.004,0xffb55c,7,4);
  }
  windowPane(g,.141,.021,0x392249);
}

export const hollow={name:'Bluebell',ship,door,dock,
  motion:'if(kind==7.)p.y+=.001*sin(1.2*clock+position.z*49.);',
  light:`
    if(kind==7.)pigment=color*(.26+.84*rim)+vec3(.66)*pow(key,8.);
    if(kind==5.||kind==20.||kind==22.||kind==25.)pigment+=vec3(.12,.10,.45)*(.14+.53*rim);
  `,
  surface:`
    if(k==4.||k==5.||k==20.||k==22.||k==25.){
      float x=k==25.?local.x*12.:k==4.?local.x*8.:across;
      float way=x*(8.-local.z*5.-local.y*14.);
      float vein=abs(fract(way)-.5),thread=abs(fract(way*4.)-.5);
      c*=.84+.16*smoothstep(0.,.33,vein);
      c+=vec3(.034,.04,.12)*(1.-smoothstep(.02,.25,thread));
    }
  `
};
