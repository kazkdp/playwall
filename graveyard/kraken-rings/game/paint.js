import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry,
  DoubleSide, EqualStencilFunc, Euler, IcosahedronGeometry, InstancedMesh, Matrix3, Matrix4,
  Mesh, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3,
} from '@iwsdk/core';

export const pi=Math.PI, TAU=pi*2;
export const ink=0x232043, cream=0xfff5d6, gold=0xffb625, red=0xec3448, sea=0x0bc6bf;
export function behind(mat){
  mat.stencilWrite=true; mat.stencilRef=mat.stencilFuncMask=0x80;
  mat.stencilWriteMask=0; mat.stencilFunc=EqualStencilFunc;
  return mat;
}

// Painted vertex colours, a cool bounce light and a satin edge. Lighting
// stays fixed in the diorama's coordinates when the wall is rotated.
export function paint(uniforms,inWorld=false,vertex='',finish=''){
  const m=new ShaderMaterial({
    uniforms,vertexColors:true,side:DoubleSide,
    vertexShader:`
      varying vec3 vC,vN,vView,vP,raw;
      uniform float clock;
      uniform mat4 local;
      void main(){
        vec3 p=position, n=normal;
        vC=color; raw=position;
        ${vertex}
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
          n=mat3(instanceMatrix)*n;
          #ifdef USE_INSTANCING_COLOR
            vC*=instanceColor;
          #endif
        #endif
        mat4 m=local*modelMatrix;
        vP=(m*vec4(p,1.)).xyz;
        vN=normalize(mat3(m)*n);
        vView=(local*vec4(cameraPosition,1.)).xyz-vP;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 vC,vN,vView,vP,raw;
      uniform float clock,flash;
      uniform vec2 aperture;
      void main() {
        ${inWorld?'':`
          if(vP.z<0.){
            vec3 eye=vView+vP;
            vec2 gate=abs(vP.xy+vView.xy*(-vP.z/max(.0001,vView.z)));
            if(eye.z<=0. || any(greaterThan(gate,aperture))) discard;
          }`}
        vec3 V=normalize(vView), N=normalize(vN);
        vec3 L=vec3(-.49,.72,.49);
        float diff=smoothstep(-.6,.89,dot(N,L));
        vec3 shade=mix(vec3(.44,.35,.59),vec3(1.21,1.09,.94),diff);
        float fres=1.-max(0.,dot(N,V)), h=max(0.,dot(N,normalize(L+V)));
        vec3 c=vC*shade;
        c+=vec3(1.,.81,.52)*(.23*pow(h,75.)+.054*pow(h,14.));
        c+=vec3(.18,.29,.31)*fres*fres*(.39+max(0.,N.y));
        // A warm edge from the sun and coloured light bouncing off the lagoon.
        float edge=fres*fres*max(0.,dot(N,vec3(.74,.51,-.33)));
        c+=vec3(.62,.34,.115)*edge;
        c+=vec3(.004,.048,.064)*max(0.,-N.y);
        ${finish}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  return inWorld?behind(m):m;
}

// Static parts are painted directly into one index/vertex stream per
// animated pivot. No individual bolts, spots or leaves in the scene graph.
export function sculpt(){
  const P=[],N=[],C=[],I=[];
  const p=new Vector3(),n=new Vector3(),m=new Matrix4(),nm=new Matrix3(),q=new Quaternion();
  const color=new Color(), e=new Euler();
  function vertex(v,normal,c) {
    color.set(c);
    P.push(v.x,v.y,v.z); N.push(normal.x,normal.y,normal.z); C.push(color.r,color.g,color.b);
    return P.length/3-1;
  }
  function put(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(rx.isQuaternion) q.copy(rx);
    else q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
    m.compose(p.set(x,y,z),q,n.set(w,h,d)); nm.getNormalMatrix(m);
    const offset=P.length/3;
    for(let i=0;i<g.attributes.position.count;i++){
      p.fromBufferAttribute(g.attributes.position,i);
      const tint=typeof c==='function'?c(p,i):c;
      n.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(nm);
      vertex(p.applyMatrix4(m),n,tint);
    }
    if(g.index) for(const ix of g.index.array) I.push(offset+ix);
    else for(let j=offset;j<P.length/3;j++) I.push(j);
    g.dispose();
  }
  function quad(a,b,c,d){ I.push(a,b,d,b,c,d); }
  function sweep(nodes,radii,tint,steps=12,sides=8) {
    const curve=new CatmullRomCurve3(nodes.map(v=>new Vector3(...v)));
    const {normals,binormals}=curve.computeFrenetFrames(steps,false);
    const k=P.length/3, a=new Vector3();
    for(let j=0;j<=steps;j++){
      const t=j/steps, f=t*(radii.length-1), l=Math.min(radii.length-2,Math.floor(f));
      const r=radii[l]+(radii[l+1]-radii[l])*(f-l);
      curve.getPointAt(t,a);
      for(let i=0;i<sides;i++){
        const angle=TAU*i/sides;
        n.copy(normals[j]).multiplyScalar(Math.cos(angle)).addScaledVector(binormals[j],Math.sin(angle));
        p.copy(a).addScaledVector(n,r);
        vertex(p,n,typeof tint==='function'?tint(n,t):tint);
        const u=k+j*sides+i,v=k+j*sides+(i+1)%sides;
        if(j) quad(u-sides,v-sides,v,u);
      }
    }
  }
  function geometry(){
    const g=new BufferGeometry();
    for(const [key,a] of [['position',P],['normal',N],['color',C]]) g.setAttribute(key,new BufferAttribute(new Float32Array(a),3));
    g.setIndex(I);
    return g;
  }
  return {
    put, vertex, quad, sweep, geometry,
    ball(c,x,y,z,w,h=w,d=w,k=9,...rot){
      put(new SphereGeometry(1,k,Math.max(4,Math.ceil(k*.62))),c,x,y,z,w,h,d,...rot);
    },
    rock(c,x,y,z,w,h,d,...rot){put(new IcosahedronGeometry(1,0),c,x,y,z,w,h,d,...rot);},
    box(c,x,y,z,w,h,d,...rot){put(new BoxGeometry(),c,x,y,z,w,h,d,...rot);},
    drum(c,x,y,z,r,h,top=r,k=12,...rot){put(new CylinderGeometry(top,r,h,k),c,x,y,z,1,1,1,...rot);},
    hoop(c,x,y,z,r,width,rx=0,ry=0,rz=0,k=24){
      put(new TorusGeometry(r,width,6,k),c,x,y,z,1,1,1,rx,ry,rz);
    },
    mesh(parent,material){
      const o=new Mesh(geometry(),material); parent.add(o); return o;
    },
  };
}

export function instances(parent,g,m,count) {
  const o=new InstancedMesh(g,m,count);
  o.frustumCulled=false; o.count=0; parent.add(o);
  return o;
}

const stamp=new Matrix4(), spin=new Quaternion(), size=new Vector3(), hue=new Color(), xyz=new Vector3();
export function mark(o,p,r,c,q=spin.identity(),y=r,z=r){
  stamp.compose(xyz.copy(p),q,size.set(r,y,z));
  o.setMatrixAt(o.count,stamp); o.setColorAt(o.count++,hue.set(c));
}
export function flush(o) {
  o.instanceMatrix.needsUpdate=true;
  if(o.instanceColor) o.instanceColor.needsUpdate=true;
}
