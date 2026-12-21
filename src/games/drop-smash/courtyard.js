import * as T from 'three';
import { batch, mesh, ivory, cobalt, gold, stone, pane } from './stage.js';
import { limits } from './layout.js';

const terracotta=0xcc6033;
function sky(root) {
  mesh(root,new T.SphereGeometry(19,32,22),new T.ShaderMaterial({
    ...pane,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 col=mix(vec3(1.,.902,.69),vec3(.094,.56,.918),smoothstep(-.15,.34,d.y));
        float cloud=sin(d.x*23.+d.z*21.)*.034+.025*cos(47.*d.x);
        col=mix(col,vec3(1.,.978,.824),.51*(1.-smoothstep(.005,.06,abs(d.y-.106-cloud))));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })).renderOrder=-12;
}

function arcade(b,x0,y,z) {
  const r=.745, foot=y+1.23;
  for(let j=-2;j<=2;j++) {
    const x=x0+j*1.76;
    const shape=new T.Shape();
    shape.moveTo(-.88,0); shape.lineTo(-r,0);
    shape.absarc(0,0,r,Math.PI,0,true);
    shape.lineTo(.88,0); shape.lineTo(.88,1.07); shape.lineTo(-.88,1.07); shape.closePath();
    b.add(new T.ExtrudeGeometry(shape,{depth:.26,bevelEnabled:false,curveSegments:12}),stone,x,foot,z);
    for(let i=0;i<13;i++) {
      const angle=Math.PI*(i+.5)/13;
      b.box(i===6?0xebc790:ivory,x+.79*Math.cos(angle),foot+.79*Math.sin(angle),z+.27,
        i===6 ? .166:.093,.183,.09,0,0,0,0,angle);
    }
    b.box(stone,x-.88,y+.61,z+.11,.27,1.26,.43);
    for(const h of [.13,1.18]) {
      b.box(ivory,x-.88,y+h,z+.11,.357,.102,.53,0,.014);
      b.box(cobalt,x-.88,y+h-.078,z+.11,.334,.057,.46,1);
    }
    b.box(terracotta,x,foot+1.08,z+.112,1.76,.085,.51,0,.012);
  }
}

// The backdrop has depth between the bands and the arcade. The optical
// horizon stays completely stationary as the player moves.
export function courtyard(root,L,material) {
  sky(root);
  const b=batch(), leaves=batch();
  let seed=38;
  function rand(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
  for(let i=0;i<3;i++){
    const path=new T.Shape();
    path.moveTo(-14,-5);
    for(let j=-70;j<=70;j++) {
      const x=j*.2;
      path.lineTo(x,.22-i*.27+.33*Math.sin(x*1.26+i*2)+.17*Math.cos(2.36*x+i)+.083*rand());
    }
    path.lineTo(14,-5);
    b.add(new T.ShapeGeometry(path),[0x5a91c5,0x438fa9,0x458875][i],0,0,-12+2*i,4);
  }
  for(let j=0;j<25;j++){
    const x=rand()*13-6.5,y=-.7+.49*Math.cos(x),z=-7+rand()*.53;
    b.box(ivory,x,y-.925,z,.28,2.34,.29);
    b.box(0x436998,x,y+.073,z+.148,.058,.109,.016);
    b.box(0xe5bf82,x,y+.188,z,.315,.042,.311);
    b.add(new T.ConeGeometry(.238,.137,4),terracotta,x,y+.307,z,0,0,.785);
  }
  const ridge=new T.Shape();
  ridge.moveTo(-9,-6);
  for(let i=-70;i<=70;i++) {
    const x=i*.13;
    ridge.lineTo(x,-.93+.36*Math.cos(x)+.07*Math.sin(x*4.)+.05*rand());
  }
  ridge.lineTo(9,-6);
  b.add(new T.ShapeGeometry(ridge),0x619060,0,0,-6.19,4);
  const y=L.bottom+.41;
  arcade(b,-.18,y,-4.36);
  b.box(stone,0,y-.64,-4.115,10,1.32,.45);
  b.box(ivory,0,y,-4.08,10,.13,.64,0,.019);
  b.box(cobalt,0,y-.16,-3.88,10,.128,.046,1);
  b.box(stone,0,L.bottom-.45,-1.8,10,.58,7);
  for(const side of [-1,1]) {
    const x=side*1.82-.19;
    for(let i=0;i<8;i++) {
      const z=-.16-.51*i;
      const high=.34-i*.16;
      b.box(stone,x,(L.bottom+high)/2,z,.43,high-L.bottom+.39,.506);
      b.box(ivory,x,high+.18,z,.53,.082,.52,0,.013);
      for(let k=0;k<3;k++) {
        b.box(k===1?0x267daf:cobalt,x-side*.218,high-.12,z+.163*(k-1),.036,.162,.158,1);
        b.box(0x67c2cb,x-side*.24,high-.12,z+.163*(k-1),.007,.071,.071,1,0,.7854);
      }
    }
    for(let j=0;j<2;j++){
      const tx=side*(j?1.33:1.08)-.168, z=j?-1.65:-3.67;
      const base=L.bottom-.17+(j ? .61:0);
      b.box(stone,tx,base-.41,z,.52,.81,.53,0,.019);
      b.box(cobalt,tx,base-.064,z,.54,.068,.54,1,.009);
      b.box(ivory,tx,base-.019,z,.56,.038,.56,0,.009);
      b.add(new T.CylinderGeometry(.23,.135,.39,16),terracotta,tx,base+.196,z);
      b.pin(cobalt,tx,base+.33,z,.239,.084,1);
      b.pin(gold,tx,base+.381,z,.24,.014);
      b.pin(0x704324,tx,base+.87,z,.055,1.04,2);
      for(let k=0;k<9;k++){
        const a=k*2.4;
        const fx=tx+.25*Math.sin(a),fy=base+1.31+rand()*.53,fz=z+.24*Math.cos(a);
        b.add(new T.IcosahedronGeometry(.235,1),k%2?0x30744e:0x478b43,fx,fy,fz,4);
        for(let i=0;i<14;i++){
          const l=rand()*Math.PI*2, r=.19+rand()*.09;
          const px=fx+r*Math.sin(l),py=fy+.33*(rand()-.5),pz=fz+r*Math.cos(l);
          if (i<2) leaves.add(new T.IcosahedronGeometry(.053,1),0xff8413,px,py-.072,pz,1);
          else leaves.add(new T.OctahedronGeometry(.067).scale(.59,.27,1.36),
            i%2?0x86aa37:0x3c904d,px,py,pz,4,.49*rand(),l,l*.52);
        }
      }
    }
  }
  for(let j=0;j<20;j++) {
    b.box(0x665a50,limits.left+.106+j*.089,L.bottom-.158,-3.685,.053,.023,.24,3);
  }
  b.finish(root,material).name='Limestone loggia';
  const crown=leaves.finish(root,material);
  crown.name='Mandarin grove';
  return t=>{ crown.position.x=.009*Math.sin(t*.9); crown.position.y=.004*Math.sin(t*1.57); };
}
