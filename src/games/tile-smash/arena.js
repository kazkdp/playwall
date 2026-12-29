import { DoubleSide, Mesh, ShaderMaterial, Vector2 } from 'three';
import { BACK } from './formations.js';
import { solid, oct, mask, inside, metalSurface, metalVertex } from './geometry.js';

const dark = 0x091328, steel = 0x466585, blue = 0x243b60, cyan = 0x56faff, amber = 0xffac48;

// Each entry is an axial section of the machined lining. Negative offsets
// recess a channel, the narrow bright shoulders catch the strip light.
function rib(g,x,y,z,d,lip) {
  let last;
  for (const [a,b,col,light] of [
    [0,-1,dark],[.7,-1,blue],[1,-.68,steel],[1,-.48,blue],[.91,-.36,dark],
    [.91,-.17,cyan,1],[1,0,steel],[.8,.15,0x91b5ca],[.28,.15,blue],[0,0,dark],
  ]) {
    const loop = oct(x-a*lip,y-a*lip,z+b*d,Math.min(x,y)*.19-a*lip*.3);
    if (last) g.strip(last,loop,col,light);
    last = loop;
  }
}

// Local a and b run across and along a panel, c is relief above the base.
function panel(g,point,w,h,thick,color,light=0) {
  const loop = (k,d) => oct(w*k,h*k,d,.38*Math.min(w,h)).map(q=>point(...q));
  const rim = loop(1,0), face = loop(.954,thick);
  g.strip(rim,face,light ? color : steel,light*.65);
  g.cap(face,point(0,0,thick),color,light);
}

export function arena(root,s) {
  mask(root,s.width,s.height);
  const g = solid(), x = s.half, y = s.roof, length = -BACK, bay = length/7;
  const front = oct(x,y,0,.18*y), back = oct(x,y,BACK,.18*y);
  g.strip(front,back,dark);
  g.cap(back,[0,0,BACK],blue);
  for (let i=0; i<7; i++) {
    const z = -bay*(i+.5);
    rib(g,x,y,-bay*i-.04,.11,.057*y);
    for (const side of [-1,1]) {
      const wall = (a,b,c)=>[side*(x-c),a,z+b];
      panel(g,wall,y*.79,bay*.405,.019,i%2 ? blue : 0x304669);
      for (const k of [-1,1]) {
        const ledge = (a,b,c)=>wall(a+k*y*.58,b,c+.02);
        panel(g,ledge,.073*y,.36*bay,.022,dark);
        panel(g,(a,b,c)=>ledge(a,b,c+.023),.022*y,bay*.328,.009,cyan,1);
        // Chamfered corner raceways
        const corner = (a,b,c)=>[side*(x-y*.09+a-c),k*(y*.91-a-c),z+b];
        panel(g,corner,.073*y,.40*bay,.012,blue);
        panel(g,(a,b,c)=>corner(a,b,c+.013),.019*y,.32*bay,.007,0xb8fbff,1);
      }
      for (let j=0;j<3;j++) {
        panel(g,(a,b,c)=>wall(a+.08*y,b+(j-1)*.058+a*.28,c+.021),
          .113*y,.016,.009,j ? dark : amber,j ? 0 : 2);
      }
      const ceiling = (a,b,c)=>[side*(x*.49+a), y-c,z+b];
      panel(g,ceiling,x*.41,bay*.40,.018,blue);
      panel(g,(a,b,c)=>ceiling(a-x*.11,b,c+.019),x*.12,bay*.34,.022,dark);
      panel(g,(a,b,c)=>ceiling(a-x*.11,b,c+.042),x*.067,bay*.29,.006,0xaffbff,1);
      const floor = (a,b,c)=>[side*(a+x*.45),-y+c,z+b];
      panel(g,floor,x*.446,bay*.46,.009,0x1e3651);
      panel(g,(a,b,c)=>floor(a+x*.26,b,c+.01),.009*x,bay*.41,.004,cyan,1);
      for (let j=0;j<3;j++) panel(g,(a,b,c)=>floor(a+x*.155,b+(j-1)*.047,c+.011),
        .029*x,.009,.004,amber,2);
    }
  }
  for (let j=0; j<4; ++j) rib(g,x*(1-.125*j),y*(1-.145*j),BACK+.12+j*.095,.095,y*.095);
  // Seal the chamfer cut-outs to the rounded stencil with a continuous flange.
  const lipX=s.width*.496, lipY=s.height*.494;
  g.strip(oct(s.width*.52,s.height*.52,-.001,.012),
    oct(lipX,lipY,-.003,Math.min(lipX,lipY)*.19),0x223953);
  rib(g,lipX,lipY,-.003,.058,Math.min(.026,s.height*.036));
  // Bolted corner plates and chevron inserts, merged with the lining.
  for(const i of [-1,1]) for(const j of [-1,1]) {
    const w=Math.min(lipX,lipY);
    const plate=(a,b,c)=>[i*(lipX-.1*w+a+b),j*(lipY-.1*w-a+b),-.002-c];
    panel(g,plate,.103*w,.041*w,.004,steel);
    for(const sign of [-1,1]) {
      const pin=(a,b,c)=>plate(a+sign*w*.068,b,.006+c);
      panel(g,pin,w*.015,w*.015,.001,dark);
      panel(g,pin,w*.009,w*.005,.002,cyan,1);
    }
  }
  const uniforms = {
    dims:{value:new Vector2(x,y)}, age:{value:0}, run:{value:-10}, gold:{value:0}, core:{value:0},
  };
  root.add(new Mesh(g.build(),new ShaderMaterial({
    ...inside, vertexColors:true, side:DoubleSide, uniforms, vertexShader:metalVertex,
    fragmentShader: `
      uniform vec2 dims;
      uniform float age, run, gold, core;
      ${metalSurface}
      void main() {
        vec2 q=abs(p.xy/dims);
        float bay=abs(fract(-p.z*1.4433)-.5);
        float on=.15+.85*smoothstep(0.,.23,age+p.z*.085);
        float wave=gold+.85*max(0.,1.-abs(run-p.z)*.8);
        vec3 lamp=mix(vec3(.012,.65,1.),vec3(1.,.38,.028),min(1.,wave));
        vec3 c=metal()*.59;
        float grain=fract(sin(dot(floor(vec2((p.x+p.y)*90.,p.z*980.)),vec2(1.81,9.45)))*763.3);
        c*=.88+.19*grain;
        c*=1.-.53*smoothstep(.33,.5,bay);
        float pool=exp(-14.*abs(q.y-.58))*q.x + exp(-18.*abs(q.x-.38))*q.y;
        if(p.y < -dims.y*.93) {
          float streak=exp(-10.*abs(q.x-.71))+.48*exp(-14.*abs(q.x-.38));
          c=c*.53+lamp*streak*(.18+.12*grain)*on;
          c+=vec3(.32,.065,.12)*exp(-15.*abs(q.x-.60))*(1.-2.*bay);
        }
        c+=lamp*on*(.016+.13*pool)*(1.-bay);
        float halo=exp(-6.*length(q-vec2(.0,.0)));
        c+=vec3(.014,.044,.15)*(1.-bay)*smoothstep(1.,4.,-p.z);
        c+=halo*vec3(1.,.32,.02)*core;
        if(glow>.1) c=mix(rgb,vec3(1.,.54,.075),min(wave,1.))*on*1.27;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })));
  return state => {
    uniforms.age.value=s.age;
    uniforms.run.value=state.phase==='charge' ? -5+state.time*4.6 :
      state.phase==='wave' ? -3.6+state.time*7 : -10;
    uniforms.core.value=s.level===7?1.4+.36*Math.sin(s.age*3):.23*s.collected;
    uniforms.gold.value=.42*state.orb.charge+.073*s.collected+s.pulse;
  };
}
