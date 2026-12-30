import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Matrix4, MathUtils, Mesh, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
const TAU=2*Math.PI;
import { inside, metalSurface, oct, solid } from './geometry.js';

// Six dished, open-centred shields. Project inset octagons onto a sphere,
// retaining radial thickness along both their outer and inner lips.
export function shields() {
  const g=solid(), axes=[];
  const normal=new Vector3(), u=new Vector3(), v=new Vector3(), q=new Vector3();
  for(const axis of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
    normal.fromArray(axis);
    u.set(0,axis[1]?0:1,axis[1]?1:0);
    v.crossVectors(normal,u);
    let last=null;
    for(const [w,r,c,shine] of [
      [.85,.76,0x282a42,0],[.85,.90,0xff7416,1],[.85,.94,0xffe84a,1],
      [.85,.97,0x27303e,0],[.81,1,0xa5c4d6,0],[.755,1,0x344568,0],
      [.715,.982,0x070f24,0],[.68,.982,0x090d18,0],[.65,1,0x59657a,0],
      [.46,1.01,0x23304b,0],[.42,1.01,0x1b273c,0],[.39,1,0xb6c4da,0],
      [.37,.965,0x0d1324,0],[.36,.92,0xff8512,1],[.36,.76,0xffd538,1],
    ]) {
      const corners=oct(w,w,0,w*.38), loop=[];
      corners.forEach(([x,y],i)=>{
        const [a,b]=corners[(i+1)%8];
        for(let j=0;j<4;j++) {
          q.copy(normal).addScaledVector(u,x+(a-x)*j/4).addScaledVector(v,y+(b-y)*j/4);
          loop.push(q.setLength(r).toArray());
        }
      });
      if(last) {
        g.strip(last,loop,c,shine);
        for(let j=0;j<loop.length*6;j++) axes.push(...axis);
      }
      last=loop;
    }
    for(let i=-1;i<=1;i++) {
      const vent=oct(.025,.088,0,.015).map(([x,y])=>
        q.copy(normal).addScaledVector(u,x+i*.093).addScaledVector(v,y+.545).setLength(1.018).toArray());
      g.cap(vent,q.copy(normal).addScaledVector(u,i*.093).addScaledVector(v,.545).setLength(1.019).toArray(),
        i?0x080f1b:0xffae23,i?0:.89);
      for(let j=0;j<24;j++) axes.push(...axis);
    }
  }
  const geo=g.build();
  geo.setAttribute('axis',new Float32BufferAttribute(axes,3));
  return geo;
}

// Draw complementary halves only during straddling. Fragment clipping uses
// the glass transform, independent of the active eye or the room's yaw.
function crossing(root,geometry,options,inverse) {
  const meshes=[];
  for(const sign of [-1,1]) {
    const material=new ShaderMaterial({
      ...options,...(sign<0?inside:{}),
      uniforms:{...options.uniforms,wall:{value:inverse},halfSpace:{value:sign}},
      vertexShader:'uniform mat4 wall; varying float depthZ;\n'+options.vertexShader.replace('// split','depthZ=(wall*modelMatrix*vec4(local,1.)).z;'),
      fragmentShader:'uniform float halfSpace; varying float depthZ;\n'+options.fragmentShader.replace(
        'void main(){','void main(){ if((depthZ<0.) != (halfSpace<0.)) discard;'),
    });
    const mesh=new Mesh(geometry,material);
    mesh.frustumCulled=false;
    root.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}

function ribbon(root,inverse) {
  const count=21, geo=new BufferGeometry(), indices=[];
  const pos=new BufferAttribute(new Float32Array(count*6),3).setUsage(DynamicDrawUsage);
  const tangent=new BufferAttribute(new Float32Array(count*6),3).setUsage(DynamicDrawUsage);
  const uv=[], path=Array.from({length:count},()=>new Vector3());
  for(let i=0;i<count;i++) {
    const k=i*2;
    uv.push(-1,i/(count-1),1,i/(count-1));
    if(i) indices.push(k-2,k-1,k,k,k-1,k+1);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',pos);
  geo.setAttribute('along',tangent);
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  const radius={value:0};
  const meshes=crossing(root,geo,{
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,uniforms:{radius},
    vertexShader:`
      attribute vec3 along;
      uniform float radius;
      varying vec2 st;
      void main() {
        st=uv;
        vec3 eye=(wall*vec4(cameraPosition,1.)).xyz;
        vec3 right=cross(eye-position,along);
        float d=max(.0001,length(right));
        vec3 local=position+right/d*radius*st.x*(1.-st.y);
        // split
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      void main(){
        float f=1.-abs(st.x);
        gl_FragColor=vec4(1.,.28+.68*f*f,.025+.65*f*f,.81*f*(1.-st.y));
        #include <colorspace_fragment>
      }`,
  },inverse);
  const d=new Vector3();
  let seeded=false,elapsed=0;
  return (b,dt)=>{
    if(!seeded) {for(const p of path) p.copy(b.p); seeded=true;}
    elapsed+=dt;
    if(elapsed>=.011) {
      for(let j=count-1;j>0;j--) path[j].copy(path[j-1]);
      elapsed%=.011;
    }
    path[0].copy(b.p);
    radius.value=b.r*.78;
    let min=Infinity,max=-Infinity;
    for(let j=0;j<count;j++) {
      const p=path[j];
      min=Math.min(min,p.z); max=Math.max(max,p.z);
      d.subVectors(path[Math.max(0,j-1)],path[Math.min(count-1,j+1)]);
      for(let k=0;k<2;k++) {
        pos.setXYZ(j*2+k,p.x,p.y,p.z);
        tangent.setXYZ(j*2+k,d.x,d.y,d.z);
      }
    }
    pos.needsUpdate=tangent.needsUpdate=true;
    meshes[0].visible=min<radius.value;
    meshes[1].visible=max>=-radius.value;
  };
}

export function orb(root) {
  const hue={value:new Vector3(1,.5,.01)}, wall=new Matrix4(), flare={value:0}, gap={value:0}, time={value:0};
  const shell=crossing(root,shields(),{
    uniforms:{gap,flare,hue},vertexColors:true,side:DoubleSide,
    vertexShader:`
      attribute vec3 axis;
      attribute float finish;
      uniform float gap;
      varying vec3 rgb,n,eye,p;
      varying float glow;
      void main() {
        p=position;
        vec3 local=p+axis*gap;
        // split
        vec4 mv=modelViewMatrix*vec4(local,1.);
        n=normalize(normalMatrix*normal);
        rgb=color;
        eye=-mv.xyz;
        glow=finish;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float flare; uniform vec3 hue;
      ${metalSurface}
      void main(){
        vec3 c=metal()+vec3(.26,.22,.15)+hue*(.17+.2*flare);
        c+=vec3(.29,.086,.011)*pow(1.-abs(dot(normalize(eye),normalize(n))),2.);
        c+=mix(rgb,hue,.66)*glow*(1.66+flare);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  },wall);
  const core=crossing(root,new SphereGeometry(1,30,18),{
    uniforms:{time,flare,hue},
    vertexShader:`
      varying vec3 p, N, V;
      void main() {
        vec3 local=position;
        // split
        p=local;
        N=normalMatrix*normal;
        V=-(modelViewMatrix*vec4(local,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,
    fragmentShader:`
      varying vec3 p,N,V;
      uniform float time,flare; uniform vec3 hue;
      void main(){
        float f=max(0.,dot(normalize(N),normalize(V)));
        float plasma=sin(p.y*22.+time*3.+4.*sin(6.*p.z-time)+p.x*9.);
        float k=smoothstep(.25,1.,f+.064*plasma+.12*flare);
        float arc=1.-smoothstep(.02,.14,abs(plasma+.6*sin(13.*p.x-time*6.)));
        vec3 c=mix(hue,vec3(1.,.96,.76),k*k)+arc*(.27+.39*flare)+hue*.65*pow(1.-f,3.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  },wall);
  const trail=ribbon(root,wall);
  const cage=solid();
  for(let i=0;i<3;i++) for(let j=0;j<4;j++) {
    const ring=(r)=>Array.from({length:13},(_,n)=>{
      const a=j*TAU/4+n*.115,x=r*Math.cos(a),y=r*Math.sin(a);
      return i===0?[x,y,0]:i===1?[x,0,y]:[0,x,y];
    });
    cage.strip(ring(1),ring(.964),0xffffff,1,false);
  }
  const hoops=crossing(root,cage.build(),{
    uniforms:{hue},side:DoubleSide,
    vertexShader:`void main(){vec3 local=position;
      // split
      gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);}`,
    fragmentShader:`uniform vec3 hue;
      void main(){
        gl_FragColor=vec4(hue+vec3(.3,.49,.52),1.);
        #include <colorspace_fragment>
      }`,
  },wall);
  let angle=0;
  return (state,dt)=>{
    wall.copy(root.matrixWorld).invert();
    const b=state.orb;
    time.value=state.clock;
    const build=MathUtils.smoothstep(state.stage.age,.23,.86);
    const hit=b.surge*4;
    flare.value=hit+b.power*hit;
    if(b.v.z<0 && b.power>.4) hue.value.set(.09,.74,1);
    else hue.value.set(1,.27,.008);
    gap.value=.012+.01*Math.sin(state.clock*3)+.032*hit+.67*(1-build);
    angle+=dt*(.62+Math.min(3,b.v.length()*.46)+.86*hit);
    for(let i=0;i<2;i++) {
      const visible=i===0?b.p.z<b.r*2:b.p.z>=-b.r*2;
      const k=b.r*(.55+.45*build)/(1.02+gap.value);
      const m=shell[i], c=core[i];
      const h=hoops[i];
      h.visible=m.visible=c.visible=visible;
      h.position.copy(b.p);
      h.rotation.set(-angle*1.34,.62*angle,angle*1.86);
      h.scale.setScalar(k*(.91));
      c.position.copy(b.p);
      m.position.copy(b.p);
      m.rotation.set(.29+angle*.52,angle,.22+angle*.28);
      m.scale.set(k,k,k*(1-.135*hit**4));
      c.scale.setScalar(k*(.978+.006*Math.sin(time.value*5)+.025*hit));
    }
    trail(b,dt);
  };
}
