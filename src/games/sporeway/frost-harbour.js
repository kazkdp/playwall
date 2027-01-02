import { V } from './layout.js';
import { blend } from './joinery.js';
import { curve,hoop } from './garden.js';
import { iceDoor } from './frost-garden.js';
import { bowl,slice,panel,frame } from './shipyard.js';

const {sin,cos,abs,PI}=Math;
function* ship(g){
  g.tag=4;
  bowl(g,.135,.236,[[0,0,0x21839c],[.82,0,0x2d92ad],[.92,0,0x90ddd7],
    [1,-.009,0xbaf7ff],[.99,-.023,0x5ec0d4],[.86,-.038,0x237aa5],[0,-.039,0x17497b]],16);
  for(const side of [-1,1]){
    const point=(z,y)=>V(side*.094,y,z);
    const path=curve([point(-.21,.005),point(-.237,.032),point(-.258,.006),
      point(-.23,-.043),point(-.17,-.058),point(.15,-.058),point(.23,-.039),
      point(.269,.048),point(.235,.088),point(.204,.055),point(.223,.039)],48);
    // A broad runner with a sharply cut bevel along its length.
    g.tag=5;
    g.cord(path,path.map((_,i)=>.011-.007*(2*i/48-1)**4),0x80d4f6,7);
    for(const z of [-.105,.095]){
      g.lathe(side*.094,-.058,z,[[0,.011],[.028,.009],[.048,.022]],0x51accc,7);
    }
    yield;
  }
  // A lantern suspended in the thickest part of the ice. Paint the
  // heart on the facets themselves so the shell needs no second pass.
  g.tag=7;
  g.lathe(0,0,.168,[[0,.044],[.05,.035],[.076,.031],[.101,.019],[.11,.008]],0x67d9f9,9);
  g.tag=5;
  g.cord(curve([V(0,.104,.168),V(.025,.236,.185),V(0,.339,.155)],16),.005,0x86e9fa,6);
  yield;
  // One rippled curtain. Fold the hem towards the mast at the ends.
  g.tag=3;
  g.grid(52,8,(u,t)=>{
    const s=u*2-1,h=.12*(1-.82*s*s);
    const y=.293+.038*sin(7*u)+.022*cos(12*u)+h*(t-.5);
    g.vertex(.181*s,y,.187+.052*sin(11*u)+.013*cos(23*u),
      blend(t<.24?0xaffff2:0x39eebe,0x656af7,t),.72+.28*cos(63*u));
  },false);
}

function* dock(g,l,wall){
  const {at,length}=slice(g,l,wall,{
    top:t=>blend(0x155370,0x398f9a,abs(t)),belly:t=>blend(0x112f55,0x238292,abs(t)),
    rim:[0xc5efff,0x8fd7ed,0x57b4c6,0x26738a,0x0f4567],depth:.048,
    edge:d=>.002+.002*sin(d*117)
  });
  yield;
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const p=at(side*.96,length*(.20+i*.12),-.014);
    const h=.031+.032*(1+sin(i*18+side))*.5;
    g.tag=5;
    g.lathe(p.x,p.y,p.z,[[-h,0],[-h*.91,.002],[-.018,.006],[0,.008]],0x76c4eb,5);
  }
}

function* door(g){
  panel(g,iceDoor,(x,y)=>[.016,.1+y*.3,.31+x]);
  yield;
  frame(g,0x3578ad,0x89eded,.016);
  const path=hoop(0,1.06);
  for(let i=0;i<44;i+=2){
    g.tag=5;
    g.cord(path.slice(i,i+3).map(p=>V(p.x,p.y,-.006)),[.014,.020,.014],0x87d6ee,6);
  }
  g.tag=2;g.bean(0,.145,-.016,.032,.032,.005,0xffaa45,24,6,0);
  for(let i=0;i<6;i++){
    const a=i*PI/3,at=(r,w=0)=>V(r*sin(a)+w*cos(a),.145+r*cos(a)-w*sin(a),-.022);
    g.tag=0;g.cord([at(0),at(.029)],.0016,0x114674,5);
    for(const r of [.010,.018])for(const side of [-1,1])
      g.cord([at(r),at(r+.005,.006*side)],.0012,0x184768,4);
  }
}

export const frost={name:'Ice',ship,door,dock,
  motion:'if(kind==3.)p.z+=.007*sin(clock*1.4+position.x*24.);',
  light:`
    if(kind==3.)pigment=color*(.92+.5*rim+.27*night);
    if(kind==7.){
      float lamp=1.-smoothstep(.014,.055,abs(position.y-.05));
      pigment=mix(pigment,vec3(1.27,.54,.11),lamp);
    }
    if(kind==20.||kind==22.||kind==4.||kind==5.||kind==25.){
      // The sky slides across the bevel as the eye moves. Carry one
      // refracted offset to the fracture lines, in object coordinates.
      vec3 ray=normalize(viewDir)*mat3(modelViewMatrix);
      norm=ray*.014;
      vec3 skyIce=mix(vec3(.10,.16,.57),vec3(.16,.87,.76),.5+.5*sin(ray.x*6.+ray.z*4.));
      pigment+=skyIce*(.07+rim*.62)+vec3(.44,.67,.89)*pow(key,12.)*.46;
    }
  `,
  surface:`
    if(k==20.||k==22.||k==4.){
      vec2 q=local.xz+norm.xz;
      float x=q.x+.56*q.y+.039*abs(fract(q.y*14.)-.5);
      float y=q.y-.31*q.x+.023*abs(fract(x*19.)-.5);
      float line=min(abs(fract(x*6.5)-.5),abs(fract(y*5.3+x*2.)-.5));
      c+=vec3(.21,.46,.52)*(1.-smoothstep(.0,.013,line));
      if(k==20.)c=mix(c,vec3(.65,.78,.92)*(1.-.51*night),smoothstep(.90,.96,abs(across)+.025*sin(q.y*85.)));
    }
    if(k==25.){
      float bevel=abs(fract(local.x*30.+.5)-.5);
      c+=vec3(.19,.44,.55)*smoothstep(.34,.47,bevel);
      c*=1.-.74*smoothstep(.45,.50,bevel);
    }
  `
};
