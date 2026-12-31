import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from '@iwsdk/core';
import { crossClip, vec, lacquer, TAU } from './craft.js';

// A flared column, sliding lobes and the dry helix share an axis. The
// lower bend stays attached to the bite while the upper end follows the lip.
export function airflow(parent,base) {
  const foot=vec(),rim=vec(),feel=new Vector4();
  const uniforms={...base,foot:{value:foot},rim:{value:rim},feel:{value:feel}};
  const common=`
    uniform vec3 rim,foot;
    uniform vec4 feel;
    uniform float clock;
    uniform mat4 glass;
    varying vec3 local,toEye,N;
    varying vec2 sampleAt;
    void main(){
      float t=uv.y,a=uv.x*6.283185;
      vec3 axis=normalize(rim-foot+vec3(0.,.0001,0.));
      vec3 u=normalize(cross(axis,abs(axis.y)<.98?vec3(0.,1.,0.):vec3(1.,0.,0.)));
      vec3 v=cross(axis,u);
      float roll=clock*13.-t*12.;
      float wave=sin(3.14159*t);
      float rush=clock*19.-t*23.+sin(roll*.67);
      float lump=pow(.5+.5*cos(rush),3.);
      vec3 curve=mix(foot,rim,t)+wave*(.014*(cos(roll)*u+sin(roll)*v)+vec3(0.,.058,0.));
      float r=(.038+.037*(1.-t)+.115*exp(-19.*t))*(.25+.75*feel.x);
      r*=1.+.38*lump+.079*sin(a*3.+roll);
      N=u*cos(a)+v*sin(a);
      local=curve+N*r;
      sampleAt=vec2(a,t);
      vec3 eye=(glass*vec4(cameraPosition,1.)).xyz;
  `;
  const end=`
      toEye=eye-local;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
    }`;
  function ribbon(air) {
    const material=new ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
      vertexShader:common+(air?`
        float angle=t*14.-clock*12.;
        vec3 radial=u*cos(angle)+v*sin(angle);
        local=curve+radial*(.045+.095*(1.-t))+.007*(uv.x*2.-1.)*axis;
      `:'')+end,
      fragmentShader:crossClip+`
        varying vec3 N;
        varying vec2 sampleAt;
        uniform vec4 feel;
        uniform float clock;
        void main(){
          clipGlass();
          float t=sampleAt.y;
          ${air?`
            gl_FragColor=vec4(.64,.94,1.,.37*sin(t*3.14159)*sin(sampleAt.x*.5));
          `:`
            vec3 n=normalize(N),v=normalize(toEye);
            if(dot(n,v)<0.) discard;
            float f=1.-max(0.,dot(n,v));
            float a=sampleAt.x+sin(10.*t-clock*7.)*.42;
            float milk=.5+.5*cos(a*2.-12.*t+clock*9.);
            vec3 c=mix(vec3(.19,.06,.62),vec3(.012,.85,.68),milk);
            float sheen=pow(max(0.,sin(a*3.+clock*3.-t*8.)),18.);
            c+=vec3(.74,.95,1.)*(f*f+.65*sheen+.15*milk);
            float bead=smoothstep(.66,.91,cos(40.*t-clock*35.));
            gl_FragColor=vec4(c,.6*mix(bead*feel.y,1.,smoothstep(.025,.29,feel.x)));
          `}
          #include <colorspace_fragment>
        }`,
    });
    const obj=new Mesh(new PlaneGeometry(1,1,air?1:16,64),material);
    obj.frustumCulled=false;obj.renderOrder=air?3:2;
    parent.add(obj);
    return obj;
  }
  const stream=ribbon(false),air=ribbon(true);
  return (s,ray)=>{
    air.visible=!!ray?.on;
    stream.visible=!!ray && (s.pull>.025 || s.straw>0);
    if(!ray) return;
    foot.set(s.spot.x,s.grid.y+.045,s.spot.z);
    rim.copy(ray);
    feel.set(s.pull,s.straw,0,0);
  };
}

export function splash(parent,cast,base) {
  const drops=cast(),pose=new Vector4();
  drops.gloss=.9;
  for(let i=0;i<23;i++) {
    const a=i*TAU/23;
    drops.tag=i;
    drops.oval(i%2?0x71ffdc:0xc993ff,Math.cos(a),Math.sin(a),0,.038,.064,.039,6,0,0,a-Math.PI/2);
  }
  const mesh=drops.mount(parent,lacquer({...base,pose:{value:pose}},{cross:true,motion:`
    p*=.078+.28*(1.-pow(1.-pose.x,3.));
    p.z+=pose.x*(.094+.09*sin(part*17.));
  `}));
  mesh.frustumCulled=false;mesh.visible=false;
  const forward=vec(0,0,1),axis=vec();
  let start=-1,y=0;
  return {
    burst(ray,t) {
      start=t;mesh.position.copy(ray);
      y=ray.y;mesh.quaternion.setFromUnitVectors(forward,axis.set(ray.dx,ray.dy,ray.dz));
    },
    update(t) {
      pose.x=(t-start)/.43;
      mesh.visible=pose.x<1;
      if(mesh.visible) mesh.position.y=y-.09*pose.x*pose.x;
    },
  };
}
