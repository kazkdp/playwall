import { DoubleSide, Mesh, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { BACK, WALL } from './formations.js';
import { RAIL } from './chamber.js';
import { solid, oct, mask, inside, metalVertex } from './geometry.js';

// All four cushion faces stay at the same distance from the centreline.
// The corner light strips and panel joints share one static mesh.
export function arena(root,s) {
  mask(root,s.width,s.height);
  const g=solid(), x=s.half, y=s.roof, bevel=Math.min(.021,y*.062,x*.062);
  const section=(z,d=0)=>oct(x-d,y-d,z,bevel);
  let last=section(-.001);
  function band(z,d,color,light=0) {
    const next=section(z,d);
    g.strip(last,next,color,light);
    last=next;
  }
  function bay(z) {
    const next=section(z);
    for(let i=0;i<8;i++) {
      const j=(i+1)%8;
      const rail=i%2===1;
      g.strip([last[i],last[j]],[next[i],next[j]],rail?0xffdc99:0x1a2239,rail?1.4:0,false);
    }
    last=next;
  }
  band(-.009,RAIL,0x8398ac);
  band(-.014,RAIL,0x96ebff,.9);
  band(-.024,0,0x283658);
  for(let i=1;i<=4;i++) {
    const z=WALL*i/4+.046;
    bay(z+.018);
    band(z+.012,RAIL,0x465875);
    band(z+.004,RAIL,i===4?0x77daff:0x111524,i===4?1:0);
    band(z,0,0x253356);
  }
  band(BACK+.012,0,0x171932);
  band(BACK,RAIL,0x40587d);
  g.cap(last,[0,0,BACK],0x0b1021);
  const ball={value:new Vector3()}, hit={value:new Vector4(0,0,0,0)};
  root.add(new Mesh(g.build(),new ShaderMaterial({
    ...inside,vertexColors:true,side:DoubleSide,
    uniforms:{ball,hit,extent:{value:new Vector2(x,y)}},vertexShader:metalVertex,
    fragmentShader:`
      uniform vec3 ball;
      uniform vec4 hit;
      uniform vec2 extent;
      varying vec3 p,rgb;
      varying float glow;
      void main() {
        vec2 edge=extent-abs(p.xy);
        float corner=max(edge.x,edge.y);
        vec2 panel=p.xy/extent*vec2(6.,4.);
        float u=edge.x<edge.y?panel.y:panel.x;
        float seam=abs(fract(u+.5)-.5);
        float joint=1.-smoothstep(.008,.032,seam);
        float depth=1.-smoothstep(.48,.82,-p.z);
        vec3 amber=vec3(1.,.49,.15);
        vec3 c=rgb*(.48+.46*depth)+rgb*glow;
        c+=amber*(.005/(.023+corner))*(.3+.7*depth);
        c+=vec3(.02,.09,.18)*(1.-smoothstep(0.,.074,abs(p.z+.728)));
        c*=1.-.54*joint*depth*(1.-min(1.,glow));
        // Light on the nearest panel travels with the ball. The expanding
        // contact ring stays at the exact bank point after the reflection.
        vec3 d=p-ball;
        c+=amber*(.004/(.006+dot(d,d)));
        float r=length(p-hit.xyz);
        float ring=1.-smoothstep(.004,.022,abs(r-.065-.21*(1.-hit.w)));
        c+=vec3(.28,.77,1.)*hit.w*(ring+.007/(.007+r*r));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })));
  return state=>{
    ball.value.copy(state.orb.p);
    hit.value.set(s.flashX,s.flashY,s.flashZ,s.flash/.19);
  };
}
