// One valley mesh. Solid sloping ground carries a winding brook, the
// native plants and their roots. No camera-facing foliage or cutout cards.
import { DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { clip, localEye, rng } from './sky.js';
import { Paint } from './paint.js';
import { meadowPoint } from './meadow.js';
import { GUST } from '../breeze.js';

const {PI,abs,sin,cos,max,min}=Math,turn=2*PI;
export function banks(parent,params,lamps) {
  const b=new Paint(),random=rng(82537),size=params.size.value;
  const base=(x,t)=>meadowPoint(x,t,size,params.level.value);
  const k=min(1,size.y*.51,size.x*.31);
  const bend=[];
  function mark(n) {
    while(bend.length<b.xyz.length/3) bend.push(n);
  }
  function pt(p,hex,light,flex=0) {
    bend.push(flex);
    return b.pt(p,hex,light);
  }
  function strip(n,m,draw) {
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) {
      const a=draw(i/n,j/m);
      if(i && j) b.idx.push(a-n-2,a-n-1,a,a-n-2,a,a-1);
    }
  }
  const creek=t=>-.285+.071*sin(t*11.5+.87)+.038*sin(t*6.6);
  const width=t=>.014+.017*(1-t)+.009*sin(t*15)**2;
  strip(67,34,(u,t)=>{
    const x=(u-.5)*1.82;
    const edge=min(1,max(0,(abs(x)-.16)*3.41));
    const sun=.5+.34*sin(16*x+t*6.7)+.16*cos(15*t-6*x);
    const glow=sin(t*PI);
    const shore=t+.049*sin(27*x)+.03*sin(68*x-5*t);
    const lit=1- min(1, max(0, (t-.045)*6));
    const deep=abs(x-creek(t))<width(t);
    const ink=deep?0x245956:shore>.96?0x8ea357:shore>.8?0x587e50:edge>.57?0x527440:0x396851;
    return pt(base(x,t),ink,(.87+.075*glow+.11*sun+.14*random())*(1.+.33*edge*sun+.18*lit));
  });
  strip(5,72,(u,t)=>{
    const x=creek(t)+(2*u-1)*width(t)*(1+.12*sin(70*t+u*7));
    const p=base(x,t);
    p[1]+=.012*k;
    p[2]+=.016;
    return pt(p,u<.11||u>.89 ? 0x205453 : 0x579797,.81+.30*random(),-1);
  });
  // Short, broken strokes on the bank. An independent seed keeps the
  // taller reed and flower beds stable when the stroke density changes.
  const dab=rng(4904);
  for(let i=0;i<540;i++) {
    const x=(dab()-.5)*1.38;
    const t=i<152?.91+.086*dab():dab();
    if(abs(x-creek(t))<width(t)+.006) continue;
    const margin=min(1,max(0,(abs(x)-.12)*4));
    const sun=min(1,margin+.38*(1-t)**5+.46*t**7);
    const green=dab()>.31 ? 0x96a344:0xe4ca60;
    const height=k*(.008+.029*dab())*(.47+.72*sun);
    const [a,y,z]=base(x,t);
    for(let j=0;j<4;j++) {
      const u=a+(dab()-.5)*.115*k, v=y+(dab()-.5)*.013*k;
      const lean=(dab()-.34)*height;
      const r=k*(.003+.008*dab());
      const colour=sun>.25?green:0x548265;
      const light=.74+.24*dab()+.14*sun;
      const n=pt([u-r,v,z+.009],colour,light*.83);
      pt([u+r,v,z+.009],colour,light*.89);
      pt([u+lean,v+height*(.55+.66*dab()),z+.011],colour,light,height);
      b.idx.push(n,n+1,n+2);
    }
  }
  // Mossy stones along the spring. The dark layer contacts the ground.
  for(let i=0;i<65;i++) {
    const t=.07+random()*.84;
    const x=creek(t)+(i%2?1:-1)*(width(t)+.023*random());
    const [a,y,z]=base(x,t),r=k*(.011+.043*random()**2);
    b.oval(0x2c5745,a,y,z,r*1.41,r*.54,r,6,3);
    b.oval(i%4?0x7d9254:0x90886b,a,y+r*.38,z,r*1.34,r*.61,r*.93,7,3);
  }
  mark(0);
  function grass(x,t,height,lean,grain) {
    const [a,y,z]=base(x,t);
    const thick=height*(grain?.013:.044);
    const petiole=(s,v)=>{
      const f=v*(.65+.35*v);
      return [a+height*lean*f+s*thick*(1-.96*v),y+height*(v+.18*sin(v*PI)),z+height*.22*v];
    };
    const green=grain?0xf4c562:random()<.5 ? 0x75a947:0xc0c957;
    strip(1,grain?6:3,(u,v)=>pt(petiole(2*u-1,v),green,.38+.64*v+.095*u,height*v*v));
    if(!grain) return;
    const p=petiole(0,1);
    strip(2,4,(u,v)=>{
      const r=.024*height*sin(PI*v)**.7*(2*u-1);
      return pt([p[0]+v*height*.27*lean+r,p[1]+v*height*.09-r*lean,p[2]+.003],
        u===.5?0xffeab0:0xe3b852,.87+.27*v,height);
    });
  }
  for(const side of [-1,1]) {
    for(let i=0;i<125;i++) {
      const x=side*(.267+.37*random()),t=.024+.95*random();
      if(abs(x-creek(t))<width(t)) continue;
      const h=k*(.032+.11*random())*(.67+abs(x));
      for(let j=0;j<4;j++) grass(x+.018*(random()-.5),t,h*(.42+.57*random()),(j-1.17)*.57,false);
    }
    for(let i=0;i<25;i++) {
      const x=side*(.39+.117*random()),t=.06+random()*(side<0?.85:.62);
      grass(x,t,k*(.132+.28*random()),-side*(.25+.57*random()),i%2===0);
    }
    // Small broken clusters, keeping the centre in quiet shadow.
    for(let i=0;i<19;i++) {
      const x=side*(.245+random()*.36),t=.10+.78*random();
      if(abs(x-creek(t))<width(t)+.012) continue;
      const hue=i%4===0?0xff9283:i%3?0xffedb6:0xf3b441;
      for(let j=0;j<7;j++) {
        const p=base(x+.036*(random()-.5),t+.162*(random()-.5));
        const r=(.004+random()*.012)*k;
        b.tri([p[0]-r,p[1]+.027*k,p[2]],[p[0]+r,p[1]+.028*k,p[2]],
          [p[0],p[1]+.027*k+r,p[2]+r],hue,.74+.35*random());
      }
    }
  }
  mark(.041);
  // Wild relatives of the receiving lotus grow beside the brook.
  for(const t of [.22,.54,.84]) {
    const [x,y,z]=base(creek(t),t);
    const r=(.10-.064*t)*k;
    for(let j=0;j<5;j++) {
      b.oval(j%2?0x789840:0x418452,x+r*cos(4*j),y+.022*k,z+r*sin(4*j),.76*r,.049*r,.49*r,8,2);
    }
    mark(0);
    for(let j=0;j<13;j++) {
      const a=j*2.4;
      strip(2,4,(u,v)=>{
        const s=r*(2*u-1)*.29*sin(PI*v),d=r*v*(j<8?.94:.48);
        return pt([x+cos(a)*d-sin(a)*s,y+.032*k+r*v*(j<8?.62:.93),z+sin(a)*d+cos(a)*s],
          j<8?0xff7092:0xffcbc2,.63+.38*v+.09*u,-2-v);
      });
    }
    b.oval(0xffca64,x,y+.038*k+.66*r,z,r*.29,r*.32,.33*r,7,4);
    mark(-2);
  }

  // An earlier harvest hangs just beyond the opening on the left.
  const [x,y,z]=base(-.436,.82);
  const r=.051*k;
  const point=t=>[x+k*(.19*t+.072*sin(t*PI)),y+k*(.43*t-.113*t**6),z+.13*k*t];
  for(let i=0;i<14;i++) {
    b.line(0x698531,point(i/14),point((i+1)/14),k*(.014-.00065*i));
    if(i===0 || i%3!==0) continue;
    const [a,bud,d]=point(i/14),s=i%2?1:-1;
    b.tri([a,bud,d],[a+k*.037*s,bud+k*.045,d+.026],[a+k*.105*s,bud-.012,d],0x81b840);
    b.tri([a,bud,d],[a+k*.105*s,bud-.012,d],[a+k*.052*s,bud-.024,d+.02],0x457b34);
  }
  const [a,g,d]=point(1);
  b.line(0xcc8c47,[a,g,d],[a,g-r,d],r*.17);
  b.oval(0xf5a632,a,g-r*1.47,d,r,r*.94,r,12,6);
  b.oval(0xfff6b2,a-r*.41,g-r*1.22,d+r*.84,r*.22,r*.26,r*.14,6,3);
  lamps.push([a,g-r*1.45,d+r,r*2.73,.51,false]);
  mark(0);
  const geo=b.geo();
  geo.setAttribute('bend',new Float32BufferAttribute(bend,1));
  const mat=new ShaderMaterial({
    uniforms:params,side:DoubleSide,
    vertexShader:`
      ${GUST}
      attribute float bend;
      attribute vec3 dye;
      uniform vec3 metric,pollen;
      uniform float clock,wind,impact,season;
      varying vec3 wp,eye,shade;
      varying float stream;
      void main(){
        ${localEye}
        wp=position;
        vec3 metres=wp*metric;
        float gust=gustAt(metres);
        float phase=14.*position.x+6.*position.z+1.63*clock;
        stream=1.-step(.2,abs(bend+1.));
        if(bend>0.) wp.x+=bend*(.075*sin(phase)+.075*wind+.32*gust);
        float sun=.5+.5*sin(6.*wp.x+3.*wp.y+.28*clock+sin(wp.z*4.));
        shade=dye*(.94+.095*sun)+vec3(.13,.116,.035)*abs(gust);
        if(bend<=-2.) {
          float reach=impact-.22+position.z*.75;
          float open=smoothstep(.0,.39,reach)*(1.-smoothstep(.83,1.66,reach));
          shade+=pollen*(.027+.22*open)+vec3(.074,.012,.0)*season;
          wp.y+=.016*(-bend-2.)*(open+season);
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      ${clip}
      varying vec3 shade;
      varying float stream;
      uniform float clock;
      void main(){
        edge();
        vec3 ink=shade;
        if(stream>.5) {
          float line=sin(137.*wp.z-3.18*clock+sin(26.*wp.x)+1.32*sin(11.*wp.x+clock));
          ink+=vec3(.22,.19,.119)*smoothstep(.80,1.,line)+vec3(.035,.05,.046)*line;
        }
        gl_FragColor=vec4(ink,1.);
      }`,
  });
  const bank=new Mesh(geo,mat);
  bank.name='Meadow and spring';
  parent.add(bank);
}
