import {
  AlwaysStencilFunc, ReplaceStencilOp, MeshBasicMaterial, ShaderMaterial,
  PlaneGeometry, Vector3, Matrix4, Vector2, InstancedMesh, Color, Object3D,
  ConeGeometry, TubeGeometry, CatmullRomCurve3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, painted, oval, stencil, finish } from './toys.js';
import { hold } from './chart.js';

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

const waterLight=`
  uniform float time;
  float caustic(vec2 q){
    vec2 p=q*4.;
    p+=vec2(sin(p.y+time*.53),sin(p.x*.83+time*.62))*.56;
    float k=sin(p.x*1.9+time*.75)+cos(p.y*2.3)+.7*sin(p.x+p.y+time*.25);
    return .044/(.05+k*k);
  }
`;

function water(root,time,h){
  mesh(root,new PlaneGeometry(64,42),new ShaderMaterial({
    ...stencil,uniforms:{time},
    vertexShader:`
      varying vec3 ray;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        ray=position+vec3(0.,0.,-9.);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 ray;
      ${waterLight}
      void main(){
        vec2 p=ray.xy;
        float sun=exp(-.048*dot(p-vec2(-2.,4.),p-vec2(-2.,4.)));
        vec3 c=mix(vec3(.004,.052,.237),vec3(.01,.61,.77),smoothstep(-4.,3.,p.y));
        c+=vec3(.37,.48,.28)*sun;
        float u=p.x/(14.-min(p.y,10.))+.012*sin(time*.24);
        float shafts=.5+.24*sin(33.*u)+.15*sin(81.*u+.3)+.11*cos(130.*u);
        c+=smoothstep(-3.,4.,p.y)*vec3(.22,.23,.18)*shafts*shafts;
        c+=smoothstep(2.,6.,p.y)*caustic(vec2(p.x,8.*p.y))*.24;
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
  }),0,0,-9);
  const floor=new PlaneGeometry(32,10,54,32).rotateX(-Math.PI/2).translate(0,0,-5);
  mesh(root,floor,new ShaderMaterial({
    ...stencil,uniforms:{time},
    vertexShader:`
      varying vec3 q;
      void main(){
        q=position;
        q.y+=.07*sin(q.x*2.+q.z)*cos(q.z*3.)+.04*q.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      varying vec3 q;
      ${waterLight}
      void main(){
        vec3 c=mix(vec3(.074,.42,.51),vec3(.82,.85,.54),
          .49+.23*sin(q.x*4.+q.z*3.)+.07*sin(46.*q.z+3.*q.x));
        c+=.34*caustic(q.xz);
        c=mix(c,vec3(.018,.22,.44),smoothstep(0.,6.,-q.z));
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
  }),0,-h*.52-.04);
}

function garden(root,time,w,h){
  const coral=[],t=new Color();
  let seed=120;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const colors=[0xff5361,0xff7e2a,0xf7459c,0x8a68ff,0xffb73d];
  function part(g,c,x,y,z,roll=0){
    const p=painted(g,c,x,y,z,roll);
    coral.push(p);
    return p;
  }
  function branch(x,y,z,k,c,tilt){
    const path=new CatmullRomCurve3([
      new Vector3(),new Vector3(-.14*k,.35*k,0),
      new Vector3(.04*k,.72*k,.07*k),new Vector3(0,k,0),
    ]);
    const r=k*.117;
    part(new TubeGeometry(path,6,r,6),c,x,y,z,tilt);
    part(oval(r*1.23,r*1.34,r*1.23,8),t.setHex(c).lerp(new Color(0xffeda4),.57),x-k*Math.sin(tilt),y+k*Math.cos(tilt),z+k*.07);
  }
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
      const z=-.24-j*.46, x=s*(w*(.44+rnd()*.13)-.29*z);
      const k=(.19-.13*z)*Math.min(1.3,h/.65);
      const y=-h*.52-.05-.025*j+k*(.24+rnd()*.56);
      const color=colors[(j+(s+1))%colors.length];
      part(oval(1.15*k,1.25*k,k*.83,12),j%2?0x23578a:0x163c70,x+s*k*.56,y-k*.95,z);
      part(oval(k*.78,k*.39,k*.60,10),0x008888,x+s*k*.42,y-k*.16,z);
      for(let i=-2;i<=2;i++){
        const height=k*(.47+rnd()*.64);
        if(j%3===0)branch(x,y,z,height,color,i*.46);
        else if(j%3===1){
          part(oval(.13*k,height*.65,k*.085,8),i%2?0x33d793:0x15bbad,
            x+i*.25*k,y+height*.29,z+.36*k,-i*.31);
        }else{
          part(new ConeGeometry(.19*k,height,8,1,true),color,x+i*.215*k,y+height*.28,z,-i*.20+Math.PI);
          part(oval(.155*k,.052*k,.155*k,8),0x80325c,x+i*.215*k+height*.5*Math.sin(i*.2),y+height*(.28+.50*Math.cos(i*.2)),z,-i*.2);
        }
        part(oval(.44*k,.061*k,.31*k,10),colors[(j+i+3)%5],
          x-s*k*(.46-i*.085),y-k*(.47+i*.15),z+k*.52,-s*.15);
      }
    }
  }
  const geo=mergeGeometries(coral);
  mesh(root,geo,new ShaderMaterial({
    vertexColors:true,...stencil,uniforms:{time},
    vertexShader:`
      varying vec3 c;
      ${waterLight}
      void main(){
        vec3 p=position;
        p.x+=sin(time*.8+p.x*8.+p.z*5.)*.015*smoothstep(-.26,.45,p.y);
        vec3 n=normalize(normal);
        float l=dot(n,normalize(vec3(-.2,.87,.38)));
        c=color*(.46+.76*smoothstep(-.45,.92,l));
        c+=vec3(.24,.48,.47)*max(0.,n.y)*caustic(p.xz+p.y*.48);
        c=mix(c,vec3(.004,.27,.46),smoothstep(0.,6.,-p.z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 c;void main(){gl_FragColor=vec4(c,1.);
      ${finish}
    }`,
  }));
}

export function reef(root,w,h,time){
  water(root,time,h);garden(root,time,w,h);
  const geo=mergeGeometries([
    painted(oval(.095,.044,.025,8),0x156fa7,0,0,0),
    painted(new ConeGeometry(.05,.075,4),0xf4c455,-.099,0,0,-Math.PI/2),
  ]);
  const shoal=new InstancedMesh(geo,new MeshBasicMaterial({vertexColors:true,...stencil}),19);
  shoal.frustumCulled=false;root.add(shoal);
  const m=new Object3D();
  return (t,b)=>{
    const dash=hold(b,95.5,98,117,127);
    for(let i=0;i<shoal.count;i++){
      const s=i<10?1:-1,a=i*2.41;
      m.position.set(s*(Math.sin(.32*t+i*.12)*1.6-.6+i*.04+dash*4.5),
        .22+.42*Math.sin(a)+.12*Math.sin(t+a)+dash*.70,-2.7-i*.094);
      m.rotation.set(0,(s===1?0:Math.PI)+.27*Math.sin(t*6+a),.14*Math.sin(t*2+a)+s*.42*dash);
      m.scale.setScalar(.67+.32*Math.cos(a));m.updateMatrix();shoal.setMatrixAt(i,m.matrix);
    }
    shoal.instanceMatrix.needsUpdate=true;
  };
}
