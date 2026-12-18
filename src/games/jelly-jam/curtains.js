import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from '@iwsdk/core';
import { finish } from './sugar.js';

// Pleat the fabric in depth. Widen the panels at the rail and hem, pinch
// them at the braided ties. Pulling the curtain only changes a uniform.
export function curtains(parent,w,h,clock,chorus,rig) {
  const shape = new PlaneGeometry(1,1,56,24);
  const material = new ShaderMaterial({
    uniforms: {
      size:{value:new Vector2(w,h)}, time:clock, chorus, ...rig,
      radius:{value:Math.min(.05,.08*Math.min(w,h))},
    },
    vertexShader:`
      varying vec2 st, point;
      varying float fold, width;
      uniform vec2 size;
      uniform float time, chorus;
      uniform vec4 fx;
      void main() {
        st=uv;
        float y = uv.y-.62;
        float open = smoothstep(.0,.72,time-.074*(1.-uv.y));
        float sway = (.002+.004*chorus)*sin(time*2.4+uv.y*6.);
        width=mix(.502,.069+(.184+.267*sign(y))*pow(abs(y),1.54)
          +.155*max(-y,0.)+sway-.051*fx.x,open);
        float phase=uv.x*25.13+1.46*y+.52*sin(13.*uv.x+.4*y);
        fold=sin(phase)+.19*sin(phase*2.-.27);
        float bow = min(1.,.23+abs(y)*2.7);
        // The fabric meets the back panel along the frame. Flatten the
        // outermost pleats at the rail to keep both eyes inside the trim.
        vec2 edge=(.5-abs(vec2((1.-uv.x)*width-.5,uv.y-.5)))*size;
        float tucked=smoothstep(.0,.054,min(edge.x,edge.y));
        float depth = -.011+tucked*(.027+.014*fold*bow)*min(size.y/.66,1.42);
        point=vec2(.5-(1.-uv.x)*width,uv.y-.5)*size;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,depth,1.);
      }`,
    fragmentShader:`
      varying vec2 st, point;
      varying float fold, width;
      uniform vec2 size;
      uniform float time, radius, chorus;
      uniform vec3 cloth;
      void main() {
        vec2 q=abs(point)-size*.5+radius;
        float border=radius-length(max(q,0.))-min(max(q.x,q.y),0.);
        if (border<.004) discard;
        float r=clamp(.53+.46*fold,.01,1.);
        float sheen=smoothstep(.66,1.,r);
        vec3 c=mix(cloth*vec3(.253,.162,.31),cloth,r);
        c+=vec3(.145,.076,.147)*sheen*sheen;
        c*=.66+.33*st.y+.08*chorus;
        float edge=st.x*width;
        float tie=st.y-.621+.037*sin(st.x*2.45);
        float braid=abs(tie+.002*sin(168.*edge));
        float seam=abs(edge-.0046);
        c*=1.-.55*exp(-abs(tie)*27.);
        c+=vec3(.41,.093,.18)*exp(-edge*123.);
        vec3 thread=mix(vec3(.75,.30,.04),vec3(1.,.86,.36),.5+.42*r);
        c=mix(c,thread,(1.-smoothstep(.0008,.002,seam))*.91);
        if(braid<.021) {
          vec3 cord=mix(vec3(.64,.205,.03),vec3(1.,.84,.32),smoothstep(-.014,.005,tie));
          cord+=.13*cos(124.*st.x+278.*tie);
          cord+=vec3(.45,.38,.31)*exp(-abs(tie-.007)*280.);
          c=mix(c,cord,1.-smoothstep(.013,.016,braid));
        }
        c+=vec3(.97,.44,.44)*exp(-border*65.);
        c=mix(vec3(1.,.97,.85),c,smoothstep(.004,.006,border));
        ${finish}
      }`,
  });
  for (const sign of [-1,1]) {
    const curtain=new Mesh(shape,material);
    curtain.scale.x=sign;
    curtain.frustumCulled=false;
    parent.add(curtain);
  }
}
