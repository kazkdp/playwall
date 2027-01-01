import {
  AlwaysStencilFunc, ReplaceStencilOp, MeshBasicMaterial, ShaderMaterial,
  PlaneGeometry, Matrix4, Vector2,
} from '@iwsdk/core';
import { garden } from './garden.js';
import { lagoon } from './lagoon.js';
import { mesh, stencil, finish } from './toys.js';


// Same aperture for the stencil and the fragment test. A crossing object stays
// in one mesh. Intersect the ray from EACH eye with the glass only for z < 0.
export const crossingVertex=`
  uniform mat4 inverseGlass;
  varying vec3 atGlass,eye;
  void windowPosition(vec3 p){
    atGlass=(inverseGlass*modelMatrix*vec4(p,1.)).xyz;
    eye=(inverseGlass*vec4(cameraPosition,1.)).xyz;
  }
`;
export const crossingFragment=`
  uniform vec2 halfPane;
  varying vec3 atGlass,eye;
  void windowClip(){
    if(atGlass.z<0.){
      vec2 hit=mix(eye.xy,atGlass.xy,eye.z/max(.0001,eye.z-atGlass.z));
      if(eye.z<=0.||any(greaterThan(abs(hit),halfPane)))discard;
    }
  }
`;
export function aperture(root,w,h){
  const m=mesh(root,new PlaneGeometry(w-.012,h-.012),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:0x80,stencilFunc:AlwaysStencilFunc,
    stencilFail:ReplaceStencilOp,stencilZFail:ReplaceStencilOp,stencilZPass:ReplaceStencilOp,
  }));
  m.renderOrder=-90;
  return {inverseGlass:{value:new Matrix4()},halfPane:{value:new Vector2(w*.5-.006,h*.5-.006)}};
}

// Shallow turquoise overhead, tapering into deep blue in the ravine. The
// ceiling and rolling sand are world surfaces with independent parallax.
const light=`
  uniform float time;
  float lace(vec2 p){
    p+=.41*vec2(sin(1.6*p.y+time*.61),cos(1.7*p.x-time*.48));
    vec2 q=vec2(1.2*p.x+.82*p.y,1.31*p.y-.73*p.x);
    float k=sin(p.x*2.+.3*time)+cos(p.y*2.1-.48*time)+.72*sin(q.x*2.+p.y);
    float l=cos(q.y*2.1-.33*time)+.62*sin(q.x*2.7+.77*time)+.55*sin(p.y*3.);
    return .036/(.048+k*k)+.027/(.045+l*l);
  }
`;
function water(root,time,h){
  mesh(root,new PlaneGeometry(110,80),new ShaderMaterial({
    ...stencil,uniforms:{time},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      ${light}
      void main(){
        vec3 col=mix(vec3(.001,.052,.22),vec3(.006,.48,.74),smoothstep(-3.4,1.4,p.y));
        col=mix(col,vec3(.04,.91,.89),smoothstep(-.3,5.,p.y));
        vec2 sun=(p-vec2(2.3,4.7))*vec2(.19,.28);
        col+=vec3(.33,.36,.18)*exp(-dot(sun,sun));
        float x=(p.x-2.3)/(12.-min(9.,p.y))+.022*sin(.24*time);
        float rays=pow(.5+.23*sin(x*46.)+.19*sin(x*103.+.24*time)+.08*cos(x*224.),3.);
        col+=vec3(.27,.52,.43)*rays*smoothstep(-3.9,2.4,p.y);
        float ceiling=smoothstep(1.5,5.,p.y);
        col+=ceiling*lace(vec2(.77*p.x,p.y*5.))*.38;
        gl_FragColor=vec4(col,1.);
        ${finish}
      }`,
  }),0,0,-11);

  const ground=new PlaneGeometry(32,12,100,44).rotateX(-Math.PI/2).translate(0,0,-6);
  mesh(root,ground,new ShaderMaterial({
    ...stencil,uniforms:{time},
    vertexShader:`
      varying vec3 q;
      void main(){
        q=position;
        float bend=q.x+.22*sin(q.z*2.);
        q.y+=.049*q.z+.049*sin(q.x*4.+q.z*3.)+.029*cos(5.*q.z+1.6*q.x);
        q.y+=.12*smoothstep(.2,1.,abs(bend));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      varying vec3 q;
      ${light}
      void main(){
        float ripple=sin(47.*q.z+sin(q.x*6.)+4.*sin(2.3*q.x+q.z));
        float beds=smoothstep(.23,.91,abs(q.x+.22*sin(q.z*2.))+.14*q.z);
        float caustics=lace(q.xz*4.);
        vec3 sand=mix(vec3(.88,.76,.41),vec3(.14,.55,.54),beds);
        sand*=.88+.092*ripple+.069*sin(3.*q.x+6.*q.z);
        sand+=vec3(.46,.56,.42)*caustics;
        sand=mix(sand,vec3(.008,.30,.44),.69*beds+.1);
        sand=mix(sand,vec3(.003,.092,.26),smoothstep(.75,5.6,-q.z));
        gl_FragColor=vec4(sand,1.);
        ${finish}
      }`,
  }),0,-h*.52-.04);
}

export function reef(root,w,h,time){
  water(root,time,h);
  garden(root,time,w,h);
  return lagoon(root,time,w,h);
}
