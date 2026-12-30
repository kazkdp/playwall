import { DoubleSide, Mesh, ShaderMaterial } from 'three';
import { BACK } from './formations.js';
import { solid, oct, mask, inside, metalSurface, metalVertex } from './geometry.js';

// A shallow, straight-sided recess. All trim sits outside the tile faces.
export function arena(root,s) {
  mask(root,s.width,s.height);
  const g=solid(), x=s.half, y=s.roof, lip=Math.min(x,y)*.028;
  const section=(z,d=0)=>oct(x-d,y-d,z,lip*1.4);
  let last=section(-.001);
  for(const [z,d,color,light] of [
    [-.006,lip*.55,0x68829b],[-.011,lip,0x253a57],
    [-.017,lip,0x49d6ff,1],[-.024,0,0x1d3351],
    [-.315,0,0x142445],[-.322,0,0x258aaa,.62],
    [BACK+.02,0,0x14213c],[BACK,lip,0x283656],
  ]) {
    const next=section(z,d);
    g.strip(last,next,color,light);
    last=next;
  }
  g.cap(last,[0,0,BACK],0x101c37);
  const pulse={value:0};
  root.add(new Mesh(g.build(),new ShaderMaterial({
    ...inside,vertexColors:true,side:DoubleSide,uniforms:{pulse},vertexShader:metalVertex,
    fragmentShader:`
      uniform float pulse;
      ${metalSurface}
      void main() {
        vec3 c=metal()*.46+vec3(.003,.008,.024);
        c+=rgb*glow*(.8+pulse);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })));
  return state=>{pulse.value=state.phase==='clear'?Math.sin(state.time*2.55):0;};
}
