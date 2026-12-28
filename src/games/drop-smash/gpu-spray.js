import * as T from 'three';
import { containmentGLSL, surface } from './layout.js';
import { pane } from './stage.js';

export const sprayLimit=1920;
// One interleaved ring. Only dirty spans are submitted on a burst, including
// a second span if it straddles the wrap. No per-particle simulation in JS.
export function gpuSpray(root,s) {
  const data=new T.InstancedInterleavedBuffer(new Float32Array(sprayLimit*12),12).setUsage(T.DynamicDrawUsage);
  const geometry=new T.TetrahedronGeometry(1);
  geometry.setAttribute('launch',new T.InterleavedBufferAttribute(data,4,0));
  geometry.setAttribute('motion',new T.InterleavedBufferAttribute(data,4,4));
  geometry.setAttribute('pigment',new T.InterleavedBufferAttribute(data,4,8));
  const time={value:0};
  const mat=new T.ShaderMaterial({...pane,uniforms:{time},transparent:false,depthWrite:true,
    vertexShader:`
      ${containmentGLSL(s.L)}
      uniform float time;
      attribute vec4 launch,motion,pigment;
      varying vec3 rgb;
      void main(){
        float t=time-launch.w;
        if(t<0. || t>.94 || pigment.a==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 vel=motion.xyz;
        float hit=(vel.y+sqrt(max(0.,vel.y*vel.y+19.62*(launch.y-motion.w))))/9.81;
        vec3 p=launch.xyz+vel*t;
        p.y-=4.905*t*t;
        vel.y-=9.81*t;
        if(t>hit){
          float u=t-hit, up=.39*(9.81*hit-motion.y);
          p.y=motion.w+up*u-4.905*u*u;
          p.xz-=vel.xz*u*.45;
          vel.y=up-9.81*u;
          vel.xz*=.55;
        }
        vec3 boundary=contain(p,launch.x);
        vec3 overshoot=p-boundary;
        p=boundary-.38*overshoot;
        if(overshoot.x!=0.)vel.x*=-.38;
        if(overshoot.z!=0.)vel.z*=-.38;
        vec3 lateral=vec3(frameOffset(p),0.,0.);
        vec3 center=(modelViewMatrix*vec4(p+lateral,1.)).xyz;
        float r=pigment.a*(1.-smoothstep(.24,.94,t))*smoothstep(.16,.55,length(center));
        if(p.y<motion.w)r=0.;
        vec3 dir=normalize(vel+vec3(.0001));
        vec3 off=position+dir*dot(position,dir)*length(vel)*.91;
        rgb=pigment.rgb+vec3(pow(max(0.,normal.y),6.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(framed(contain(p+off*r,launch.x),launch.x,lateral.x),1.);
      }`,
    fragmentShader:`varying vec3 rgb;
      void main(){
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`});
  const mesh=new T.InstancedMesh(geometry,mat,sprayLimit);
  mesh.name='Ballistic spray';mesh.frustumCulled=false;mesh.visible=false;root.add(mesh);
  const tint=new T.Color(),rnd=s.random;
  let cursor=0,until=-1;
  // Find the tread each droplet will really reach, so that spray leaving
  // an edge falls to the next step. A riser behind it turns it back.
  function landing(x,y,z,i){
    const a=data.array;
    let g=surface(s.L,x,-z);
    for(let k=0;k<4&&g;k++){
      const vy=a[i+5], t=(vy+Math.sqrt(Math.max(0,vy*vy+19.62*(y-g.y))))/9.81;
      const next=surface(s.L,x,Math.max(0,-z-a[i+6]*t));
      if(!next||next===g)break;
      if(next.y>g.y){a[i+6]*=-.35;continue;}
      g=next;
    }
    return g?.y??-4;
  }
  function burst(p,color,n,clock,mist=false,power=1) {
    tint.set(color);
    const start=cursor, a=data.array;
    for(let j=0;j<n;j++){
      const i=12*cursor, ring=j<128;
      const theta=6.283185*((ring?j:j-128)+rnd())/(mist?n:ring?128:n-128);
      const speed=power*(mist?.4+rnd()*.9:ring?6+rnd()*5:1+rnd()*4);
      a[i]=p.x;a[i+1]=p.y+.024;a[i+2]=p.z;a[i+3]=clock+(ring?rnd()*.012:.026);
      a[i+4]=Math.sin(theta)*speed;a[i+5]=power*(ring?.15+rnd()*.87:rnd()*3.4);
      a[i+6]=Math.cos(theta)*speed;a[i+7]=landing(p.x,p.y+.024,p.z,i);
      a[i+8]=tint.r;a[i+9]=tint.g;a[i+10]=tint.b;a[i+11]=.002+.009*rnd();
      cursor=(cursor+1)%sprayLimit;
    }
    data.addUpdateRange(start*12,Math.min(n,sprayLimit-start)*12);
    if(cursor<start&&cursor)data.addUpdateRange(0,cursor*12);
    data.needsUpdate=true;until=clock+.98;
  }
  function clear(){data.array.fill(0);data.clearUpdateRanges();data.addUpdateRange(0,data.array.length);data.needsUpdate=true;until=-1;}
  return {burst,clear,update(){time.value=s.clock-s.lag;mesh.visible=s.clock<until;}};
}
