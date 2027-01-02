import { TAU } from './craft.js';
import { V } from './layout.js';
import { blend } from './joinery.js';
import { curve } from './garden.js';
import { laid } from './parts.js';
import { budDoor } from './meadow-garden.js';
import { panel,frame,slice,bowl } from './shipyard.js';

const {sin,cos,abs,PI,sqrt}=Math;

// Each tuft is open between the hairs. Use the same parachutes caught
// under the rim and on the Fibonacci sphere, with no stacked alpha.
function seed(g,p,out,length,r){
  const a=V().crossVectors(out,abs(out.y)>.9?V(1,0,0):V(0,1,0)).normalize();
  const b=V().crossVectors(out,a),q=p.clone().addScaledVector(out,length);
  g.tag=3;
  g.cord([p,q],[.0012,.00047],0xffe8b7,3);
  for(let i=0;i<11;i++){
    const t=TAU*i/11,d=a.clone().multiplyScalar(cos(t)).addScaledVector(b,sin(t));
    const side=V().crossVectors(out,d);
    const j=g.parts.length;
    for(const sign of [-1,1]){
      const base=q.clone().addScaledVector(side,sign*r*.092);
      g.vertex(base.x,base.y,base.z,0xfff8e4);
    }
    const tip=q.clone().addScaledVector(d,r).addScaledVector(out,r*.43);
    g.vertex(tip.x,tip.y,tip.z,0xfff8e4);
    g.index.push(j,j+1,j+2);
  }
}

function* ship(g){
  g.tag=4;
  bowl(g,.144,.209,[[0,0,0xcc995a],[.8,0,0xb68040],[.93,.03,0xb17139],
    [1,.033,0xf3c077],[1,.016,0xbf8448],[.94,-.02,0xad6330],[.77,-.053,0x8d5029],
    [.49,-.062,0x945e36],[0,-.063,0xcb8e54]],64);
  yield;
  // Reeds crossing over and under each upright.
  for(let j=0;j<5;j++){
    const line=[];
    for(let i=0;i<=64;i++){
      const a=TAU*i/64,k=[1.008,1.003,.98,.915,.825][j]+.023*cos(16*a+j*PI);
      const z=.209*k*cos(a),y=.024-.017*j;
      line.push(V(.144*k*sin(a),abs(z+.09)<.076?Math.min(y,-.006):y,z));
    }
    g.tag=0;g.cord(line,.006,j%2?0xc38239:0xe1a052,4);
    yield;
  }
  for(let i=0;i<32;i++){
    const a=TAU*i/32,x=.144*sin(a),z=.209*cos(a);
    const upright=(k,y)=>V(x*k,y,z*k);
    g.cord([upright(.82,-.044),upright(.97,-.01),upright(1,abs(z+.09)<.083?-.006:.025)],.003,0x8e4e21,4);
  }
  yield;
  const hub=V(0,.289,.014);
  for(const x of [-1,1])for(const z of [-1,1]){
    const p=V(x*.063,.025,z*.187);
    laid(g,curve([p,V(x*.080,.146,z*.142),hub],15),.0034,0xa47338,2,.03,4);
    g.tag=0;g.bean(p.x,p.y,p.z,.009,.012,.009,0xffc86a,7,4);
  }
  g.tag=6;g.bean(0,hub.y,hub.z,.026,.024,.026,0xffb13a,14,8);
  yield;
  for(let i=0;i<112;i++){
    const h=1-(i+.5)/56,a=i*2.39996,w=sqrt(1-h*h),out=V(w*sin(a),h,w*cos(a));
    seed(g,hub.clone().addScaledVector(out,.022),out,.09+.005*sin(i*8),.028);
    if(i%12===11)yield;
  }
}

function* dock(g,l,wall){
  const {at,length}=slice(g,l,wall,{
    top:t=>blend(0x57933e,0xb0c863,abs(t)),belly:t=>blend(0xc7cc70,0x478f62,abs(t)),
    rim:[0xc7db77,0xdbe187,0x9fbd4a,0x618837,0x528752],depth:.023
  });
  yield;
  for(const side of [-1,1]){
    for(let i=1;i<9;i++){
      const d=i*length/10;
      const path=Array.from({length:9},(_,j)=>at(j*side/8,d-length*.07*j/8,-.023*(1-.46*(j/8)**2)));
      g.tag=0;g.cord(path,path.map((_,j)=>.003-.00034*j),0xe5da7a,4);
      // A tooth folds down and back from the exact edge, never up.
      g.grid(3,3,(u,t)=>{
        const m=at(side,d+length*.09*u,-.005-.007*t);
        g.vertex(m.x+side*.0075*t*sin(PI*u),m.y-.009*t*u,m.z,blend(0x498744,0xc4dc64,t*u));
      },false);
    }
    for(const d of [.32,.71]){
      const p=at(side*.97,d*length,-.008);
      seed(g,p,V(-side*.3,-.9,.31).normalize(),.022,.009);
    }
  }
}

function* door(g){
  panel(g,budDoor,()=>[1,.48,.082]);
  yield;
  frame(g,0x538641,0xded879);
  // Pairs of bracts overlap in height. Their centre edges part along
  // a single curve, leaving a sliver of the lit bud visible between.
  for(let i=0;i<3;i++)for(const side of [-1,1]){
    g.grid(10,14,(u,t)=>{
      const s=u**.78,y=.044*i+t*.107+(i?.035:0)*(1-t)*sin(PI*s*.91);
      const w=.094*Math.max(.001,1-(y/.196)**2)**.72;
      const x=side*(.002+w*s)+.012*sin(35*y)*(1-s);
      const h=.015+.003*(2-i)+.004*sin(PI*t)-.008*s*s;
      g.tag=5+.25*u;
      g.vertex(x,y,-h,blend(0x346c3b,0xafd36c,t),.72+.28*sin(PI*u));
    },false);
  }
}
export const meadow={name:'Dandelion',lock:.022,ship,door,dock,
  motion:'if(kind==3.)p.x+=.002*sin(clock*1.3+position.y*24.);',
  light:`
    if(kind==3.)pigment=color*(.91+.25*rim);
    if(kind==25.)pigment=color*(.7+call);
    if(kind==5.)pigment+=color*(.18+.26*rim);
  `,
  surface:`
    if(k==20.||k==22.){
      float a=abs(across),r=abs(fract(local.z*27.-a*1.15)-.5);
      c+=vec3(.16,.12,.032)*(1.-smoothstep(.0,.10,r))*(1.-a);
      c=mix(c,vec3(.76,.78,.30),1.-smoothstep(.012,.046,a));
    }
    if(k==4.){
      vec2 reed=fract(local.xz*74.);
      c*=.76+.24*max(sin(reed.x*3.14),sin(reed.y*3.14));
    }
    if(k==5.)c*=.94+.06*cos(across*44.-local.y*57.);
  `
};
