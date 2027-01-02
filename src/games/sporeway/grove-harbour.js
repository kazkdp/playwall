import { TAU } from './craft.js';
import { V } from './layout.js';
import { blend } from './joinery.js';
import { stalk } from './garden.js';
import { button } from './parts.js';
import { homeDoor } from './grove-garden.js';
import { slice,bowl,panel,frame,windowPane } from './shipyard.js';

const {sin,cos,abs,PI}=Math;

function* ship(g){
  // A pale fan of gills extends from the old stem to the rolled lip.
  g.tag=4;
  bowl(g,.157,.233,[[0,0,0xcc8859],[.72,0,0xffd090],[.81,.007,0xe7a56c],
    [.91,.045,0xffdc9d],[.96,.049,0xffc88c],[1,.038,0xf14125],
    [1,.009,0xeb301f],[.95,-.020,0xb61f1b],[.78,-.049,0xb72818],
    [.51,-.065,0x91232a],[0,-.069,0x712136]],64);
  yield;
  // Irregular flecks sit on the two slopes of the cap, each tangent
  // to its own ring. Keep the pale scales well above the keel.
  for(let i=0;i<38;i++){
    const a=i*2.39996,k=i%2?.979:.862,r=.004+.004*(1+sin(i*7));
    const h=i%2?-.003:-.035;
    g.tag=0;
    g.grid(9,3,(u,t)=>{
      const s=r*cos(u*TAU)*t,b=a+r*sin(u*TAU)*t/.19,q=k+s*(i%2?1.72:5.86)+.007*(1-t*t);
      g.vertex(.157*q*sin(b),h+s-.001*(1-t*t),.233*q*cos(b),0xffedbe);
    });
  }
  yield;
  stalk(g,[V(0,0,.175),V(.027,.166,.212),V(.02,.296,.22),
    V(-.06,.324,.165),V(-.079,.297,.131)],[.014,.009,.006,.004,.002],9,30,0,0x819641);
  const x=-.079,z=.131;
  g.tag=0;g.cord([V(x,.297,z),V(x,.166,z)],.0018,0x783724,5);
  for(const y of [.188,.275])g.lathe(x,y,z,[[-.005,.012],[0,.022],[.005,.012]],0x87352a,14);
  g.tag=6;
  g.grid(24,22,(u,t)=>{
    const r=.013+.022*sin(PI*t)**.7+.0015*cos(20*PI*t);
    g.vertex(x+r*sin(TAU*u),.188+.087*t,z+r*cos(TAU*u),blend(0xe85222,0xffdd71,sin(PI*t)));
  });
  g.tag=3;g.lathe(x,.156,z,[[-.015,0],[-.012,.009],[.015,.002],[.02,.006],[.023,0]],0xe53b28,10);
}

function* dock(g,l,wall){
  const {at,length}=slice(g,l,wall,{
    top:t=>blend(0xf5b568,0xc45124,abs(t)),belly:t=>blend(0xb04f2c,0xffdfa1,abs(t)),
    rim:[0xffdfab,0xffe2ad,0xffc279,0xb75b33,0xde9251],
    depth:.044,edge:(d,t)=>.004+.003*sin(67*d+t)
  });
  yield;
  for(let i=0;i<48;i++){
    const a=i*TAU/48,k=.995/Math.max(abs(cos(a)),abs(sin(a)));
    g.tag=0;
    const points=Array.from({length:7},(_,j)=>{
      const t=j/6,x=sin(a)*t*k;
      return at(x,length*(.5+.5*k*t*cos(a)),-.044*(1-.46*x*x)-.001*t);
    });
    g.cord(points,[0,.002,.0025,.003,.003,.002,.0002],0xffd39a,4);
  }
  const c=at(0,length*.5,-.044);
  g.bean(c.x,c.y,c.z,.017,.009,.017,0xd08148,10,4);
}

function* door(g){
  panel(g,homeDoor,(x,y)=>[.31+y,.092+y*.36,.033]);
  yield;
  frame(g,0xf2c386,0xff9927,.020);
  for(const side of [-1,1]){
    for(const y of [.046,.115]){
      g.tag=0;g.bean(side*.073,y,-.010,.027,.006,.003,0x48282b,10,5);
      g.tag=2;g.bean(side*.062,y,-.013,.0025,.0025,.0025,0xffbd66,6,3);
    }
    for(let i=0;i<3;i++){
      const x=side*(.092-i*.030),y=[.114,.166,.192][i];
      button(g,V(x,y,-.006),.52,side*.38);
    }
    yield;
  }
  windowPane(g,.143,.026,0x492125);
}

export const grove={name:'Toadstool',lock:.008,ship,door,dock,
  motion:'if(kind==3.)p.x+=.002*sin(clock*1.7)*clamp((.18-position.y)*26.,0.,1.);',
  light:`
    if(kind==4.||kind==20.||kind==21.)pigment+=color*(.22*rim+.16*night);
    if(kind==6.)pigment+=vec3(.22,.09,.015)*face;
  `,
  surface:`
    if(k==4.&&local.y>=0.){
      float gill=cos(40.*atan(local.x*1.48,local.z+.0001));
      c*=.83+.17*gill;
    }
    if(k==20.){
      float edge=abs(across)+.021*sin(local.z*72.+across);
      c*=1.+.18*cos(49.*edge)*smoothstep(.44,.8,edge);
      c=mix(c,vec3(.094,.29,.22),.80*(1.-smoothstep(.005,.027,abs(edge-.82))));
      c=mix(c,vec3(.94,.71,.39),smoothstep(.90,.99,edge));
    }

    if(k==25.){
      float x=local.x*29.,seam=smoothstep(.415,.49,abs(fract(x)-.5));
      c*=1.+.10*sin(34.*x+3.*sin(local.y*53.+x))-.68*seam;
    }
  `
};
