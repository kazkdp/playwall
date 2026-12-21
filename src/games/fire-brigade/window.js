import {
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  ShaderMaterial,
  BackSide,
  AlwaysStencilFunc,
  ReplaceStencilOp,
  EqualStencilFunc,
  KeepStencilOp,
} from '@iwsdk/core';
import { waterline } from './town.js';

export function windowMask(root, inside, width, height) {
  const mask = new Mesh(
    new PlaneGeometry(width - 0.008, height - 0.008),
    new MeshBasicMaterial({
      colorWrite: false,
      depthTest: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 128,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
      stencilFail: ReplaceStencilOp,
      stencilZFail: ReplaceStencilOp,
    }),
  );
  mask.renderOrder = -90;
  root.add(mask);
  inside.traverse((o) => {
    if (!o.material) return;
    Object.assign(o.material, {
      stencilWrite: true,
      stencilRef: 128,
      stencilFunc: EqualStencilFunc,
      stencilFuncMask: 128,
      stencilWriteMask: 0,
      stencilZPass: KeepStencilOp,
      stencilFail: KeepStencilOp,
      stencilZFail: KeepStencilOp,
    });
  });
}

export function evening(inside, uniforms) {
  const sky = new Mesh(
    new SphereGeometry(20, 36, 20),
    new ShaderMaterial({
      uniforms,
      side: BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 p;
      uniform float day,time;
      float rand(vec2 p){return fract(sin(dot(p,vec2(71.73,59.68)))*6347.3);}
      void main(){
        vec3 d=normalize(p);
        float h=smoothstep(-.027,.19,d.y);
        vec3 night=mix(vec3(.15,.244,.62),vec3(.009,.022,.137),h);
        vec3 light=mix(vec3(1.,.67,.36),vec3(.048,.45,.98),h);
        vec3 col=mix(night,light,day);
        vec2 st=vec2(atan(d.x,-d.z),asin(d.y))*38.;
        float s=rand(floor(st));
        float stars=(1.-smoothstep(.01,.057,length(fract(st)-.5)))*step(.78,s);
        col+=stars*(1.-day)*(.59+.32*sin(time+s*20.));
        vec2 q=(st/38.-vec2(.219,.081));
        float halo=exp(-13.*length(q));
        col+=vec3(.45,.55,.78)*halo;
        float disc=1.-smoothstep(.037,.039,length(q));
        float cut=smoothstep(.033,.035,length(q-vec2(.015,.01)));
        col=mix(col,vec3(1.,.92,.63),disc*mix(cut,1.,day));
        float cloud=sin(st.x*.52+time*.08)+sin(st.y*1.32-st.x*.17)+.46*sin(st.x*1.4+st.y*2.6);
        col+=vec3(.21,.16,.15)*smoothstep(1.1,1.7,cloud)*(.3+.7*day);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.renderOrder = -85;
  inside.add(sky);

  const canal = new Mesh(
    new PlaneGeometry(14, 4, 72, 16).rotateX(-Math.PI / 2).translate(0, waterline, -2),
    new ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec3 p;
      uniform float time;
      void main(){
        p=position;
        p.y+=.002*sin(26.*p.z+time*2.2)+.0015*sin(14.*p.x-19.*p.z+time);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec3 p;
      uniform float time,day;
      uniform vec3 ripples[4];
      uniform vec4 fire;
      void main(){
        vec2 u=p.xz;
        float waves=sin(u.y*135.+u.x*13.+time*3.)*.65+sin(u.y*206.-u.x*29.-time*2.3)*.45+
          .31*sin(u.y*328.+sin(u.x*79.)+time*4.);
        float x=u.x+waves*.031;
        float lanes=pow(max(0.,cos(x*26.8)),9.);
        float flash=smoothstep(.34,1.14,waves);
        vec3 col=mix(vec3(.003,.029,.109),vec3(.025,.255,.364),.46+waves*.23+day*.26);
        col+=vec3(.08,.19,.29)*flash;
        col+=vec3(1.,.41,.084)*lanes*(.23+flash)*(.66+.55*fire.w*exp(-15.*abs(x)));
        for(int i=0;i<4;i++){
          float age=time-ripples[i].z;
          float dist=length(u-ripples[i].xy);
          float ring=abs(dist-.4*age);
          col+=vec3(.52,.82,1.)*(1.-smoothstep(.001,.012,ring))*max(0.,1.-age*2.);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  inside.add(canal);
}
