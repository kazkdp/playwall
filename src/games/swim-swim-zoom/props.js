import {ShaderMaterial} from '@iwsdk/core';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {finish,oval,painted,rounded,disc,ring,tau,mesh,group} from './toys.js';
import {crossingVertex,crossingFragment} from './bay.js';
import {hold} from './chart.js';

// Bake details into a single coloured mesh per moving part. Use the same
// per-eye glass intersection as the school for everything leaving the reef.
function paint(parts,geo,tint,x=0,y=0,z=0,roll=0){
  parts.push(painted(geo,tint,x,y,z,roll));
}
const navy=0x321850,white=0xfff6ce,pink=0xff655c,amber=0xff9221,gold=0xffda34;
function eyes(parts,x,y,z,r){
  for(const s of [-1,1]){
    paint(parts,oval(.87*r,r,.6*r,12),white,s*x,y,z);
    paint(parts,oval(.53*r,.72*r,.35*r,10),navy,s*x,y,z+.4*r);
    paint(parts,oval(.18*r,.21*r,.12*r,8),white,s*x-.14*r,y+.3*r,z+.73*r);
  }
}
function star(p){
  for(let i=0;i<5;i++){
    const a=i*tau/5,x=-Math.sin(a),y=Math.cos(a);
    paint(p,oval(.28,.58,.22,12),gold,x*.43,y*.43,0,a);
    paint(p,oval(.081,.081,.04,8),white,x*.69,y*.69,.197);
    paint(p,oval(.048,.048,.04,8),amber,x*.84,y*.84,.154);
  }
  paint(p,oval(.53,.54,.32),gold);
  eyes(p,.172,.073,.294,.135);
  paint(p,oval(.108,.088,.037,10),navy,0,-.132,.312);
  for(const s of [-1,1])paint(p,oval(.086,.055,.037,8),pink,s*.304,-.093,.267);
}
function ink(p){
  paint(p,oval(.78,.79,.8),0x8c33ff);
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    paint(p,oval(.31,.42,.36,10),0xaf43ff,-.63*Math.sin(a),.63*Math.cos(a),-.13,a);
  }
  paint(p,oval(.57,.53,.93,12),0x7024d8,0,0,-.54);
  eyes(p,.27,.09,.72,.23);
  paint(p,oval(.105,.128,.052,8),navy,0,-.25,.77);
}
function crab(p){
  paint(p,oval(.205,.119,.132,20),0xfb4837);
  paint(p,oval(.145,.066,.08),0xff9a53,0,-.047,.046);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      paint(p,oval(.084,.019,.021,8),pink,s*(.173+j*.021),-.087+.034*j,0,s*.36);
      paint(p,oval(.016,.043,.016,8),amber,s*(.257+j*.021),-.093+.032*j,0,s*.39);
    }
    paint(p,oval(.02,.071,.025,10),pink,s*.078,.105,.02);
    paint(p,oval(.105,.027,.029,10),pink,s*.211,.035,0,s*.54);
  }
  eyes(p,.078,.144,.054,.062);
  paint(p,oval(.065,.039,.025,12),navy,0,-.011,.124);
  paint(p,oval(.041,.015,.016,10),pink,0,-.027,.14);
  paint(p,rounded(.024,.025,.014,.006),white,.016,.01,.15,.18);
}
function claw(p){
  paint(p,oval(.077,.079,.064),pink);
  for(const s of [-1,1])paint(p,oval(.034,.057,.045),0xff6751,.043*s,.063,0,-s*.55);
  paint(p,oval(.013,.021,.008,8),white,-.04,.021,.053,-.44);
}
function hoop(p){
  paint(p,ring(1,.027,48),0x46fcfe);
  paint(p,ring(1.078,.012,48),0x98fbff);
  for(let i=0;i<16;i++){
    const a=tau*i/16;
    paint(p,oval(.05,.05,.05,8),i%4?white:gold,Math.sin(a),Math.cos(a));
  }
}
function reef(p){
  for(const s of [-1,1]){
    paint(p,oval(.38,.69,.42,9),0x38366a,s*1.12,-.57,-.24);
    paint(p,oval(.33,.48,.33,9),0x227697,s*.89,-.72);
    for(let j=0;j<5;j++){
      const a=.34*j-.55;
      paint(p,oval(.038,.29,.045,9),j%2?0x2de0b0:0x039495,s*(.91+.21*Math.sin(a)),-.35,.04,-s*a);
      paint(p,oval(.052,.081,.05,8),j%2?0xff729d:0xffbd50,s*(.91+.45*Math.sin(a)),-.35+.27*Math.cos(a),.04,-s*a);
    }
  }
}
export function props(root,pane){
  const kit={};
  function shape(name,build){
    const p=[];build(p);kit[name]=mergeGeometries(p);
  }
  shape('star',star);shape('ink',ink);shape('crab',crab);shape('claw',claw);
  shape('hoop',hoop);shape('reef',reef);
  function make(name,parent=root){
    const m=mesh(parent,kit[name],new ShaderMaterial({
      vertexColors:true,uniforms:{...pane,lit:{value:0}},
      vertexShader:`
        ${crossingVertex}
        varying vec3 N,C,V;
        void main(){
          windowPosition(position);
          vec4 p=modelViewMatrix*vec4(position,1.);
          N=normalMatrix*normal; C=color; V=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        ${crossingFragment}
        varying vec3 N,C,V;
        uniform float lit;
        void main(){
          windowClip();
          vec3 l=normalize(vec3(-.38,.72,.68)),n=normalize(N),v=normalize(V);
          float edge=pow(1.-max(0.,dot(v,n)),3.);
          vec3 gloss=vec3(.45)*pow(max(dot(normalize(v+l),n),0.),36.);
          vec3 c=C*(.64+.68*max(0.,dot(n,l)))+gloss+vec3(.17,.35,.42)*edge;
          c=mix(c,vec3(.16,1.,.67)+.3*c,lit);
          gl_FragColor=vec4(mix(c,vec3(.025,.265,.48),.8*smoothstep(.7,5.,-atGlass.z)),1.);
          ${finish}
        }`,
    }));
    m.visible=false;return m;
  }
  const pirate=group(root),shell=make('crab',pirate),claws=[make('claw',pirate),make('claw',pirate)];
  pirate.visible=false;shell.visible=true;
  for(const c of claws)c.visible=true;
  function pirateAt(b,hit,fire){
    const k=hold(b,359,361,391,392);
    pirate.visible=k>0;
    if(!k)return;
    pirate.position.set(.31*Math.sin(.49*b),.073+.054*Math.sin(1.6*b),-.38);
    pirate.scale.setScalar(k*(1.22-.2*hit));
    pirate.rotation.z=.12*Math.sin(b)+hit*.42*Math.sin(8*b);
    shell.material.uniforms.lit.value=hit*.52;
    for(let i=0;i<2;i++){
      const s=i?1:-1,c=claws[i];
      c.position.set(s*.297,.11+.043*Math.sin(3*b+s)+fire*.055,.02+.129*fire);
      c.rotation.z=-s*(.41+.29*Math.sin(b*5)+fire*.47);
    }
  }
  return {make,pirateAt,pirate};
}
