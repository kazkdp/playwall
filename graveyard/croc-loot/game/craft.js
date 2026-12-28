import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide,
  Euler, Group, IcosahedronGeometry, LatheGeometry, Matrix3, Matrix4, Mesh, Quaternion,
  ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from '@iwsdk/core';

export const PI=Math.PI, TAU=2*PI;
export const brass=0xf9af37, honey=0xffde78, bronze=0x9b461b, ink=0x251b32, cream=0xffedbc;
export const WOOD=1, METAL=2, GLASS=3, LEAF=4, LIT=5;

export function node(parent,x=0,y=0,z=0) {
  const o=new Group(); parent.add(o); o.position.set(x,y,z); return o;
}

// Rigid joint palette: the vertex knows which single pivot drives it. A toy,
// including both eyes, its key and both jaws, is one draw. Static props use
// the same paint without the palette.
const vert=`
attribute vec3 paint;
attribute vec2 tag;
varying vec3 vC,vN,vV,vP,local;
varying float finish;
uniform float clock;
uniform mat4 wall;
#ifdef JOINTS
uniform mat4 rig[JOINTS];
uniform float gild;
#endif
void main(){
  vec3 p=position, n=normal;
  finish=tag.y;
  vP=p;
  #ifdef JOINTS
    mat4 bone=rig[int(tag.x)];
    p=(bone*vec4(p,1.)).xyz;
    n=mat3(bone)*n;
  #endif
  #ifdef PARK
    if (finish==4.) p.x+=.012*sin(clock*1.7+p.y*4.+p.x*3.+p.z);
  #endif
  #ifdef USE_INSTANCING
    p=(instanceMatrix*vec4(p,1.)).xyz;
    n=mat3(instanceMatrix)*n;
  #endif
  vec4 world=modelMatrix*vec4(p,1.);
  local=(wall*world).xyz;
  vN=normalize(mat3(modelMatrix)*n);
  vV=cameraPosition-world.xyz;
  vC=paint;
  #ifdef JOINTS
    if (paint.g>paint.r && paint.g>paint.b) {
      vC=mix(paint,vec3(1.,.48,.022)*(.35+paint.g),gild);
      if (gild>.86) finish=2.;
    }
  #endif
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
export const clip=`
  if (local.z<0.) {
    vec3 eye=(wall*vec4(cameraPosition,1.)).xyz;
    vec2 hit=mix(eye.xy,local.xy,eye.z/max(.0001,eye.z-local.z));
    vec2 q=abs(hit)-halfSize+.03;
    if (eye.z<=0.||length(max(q,0.))>.03) discard;
  }`;
const frag=`
varying vec3 vC,vN,vV,vP,local;
varying float finish;
uniform mat4 wall;
uniform vec2 halfSize;
uniform float clock;
void main(){
  #ifndef PARK
  ${clip}
  #endif
  vec3 N=normalize(vN), V=normalize(vV);
  if (dot(N,V)<0.) N=-N;
  vec3 L=normalize(vec3(-.42,.82,.39)*mat3(wall));
  float ndl=dot(N,L), rim=1.-max(0.,dot(V,N));
  float spec=max(0.,dot(N,normalize(L+V)));
  vec3 c=vC*(vec3(.44,.47,.54)+vec3(.69,.63,.49)*max(0.,ndl)+.22*N.y);
  c+=vC*rim*rim*.31;
  #ifdef PARK
    c=mix(c,vec3(.36,.83,.74),smoothstep(.42,5.8,-local.z)*.89);
  #else
    float f=floor(finish+.5);
    if (f==1.){
      float ring=vP.y*646.+vP.z*161.+5.*sin(vP.x*39.+vP.y*54.)+sin(vP.z*57.);
      c*=.984+.019*sin(ring)+.028*sin(ring*.47);
      c+=vec3(1.,.72,.37)*.15*pow(spec,38.);
    }else if (f==2.){
      c*=.65+.49*smoothstep(-.28,.35,N.y)+.43*sin(12.*N.y+2.);
      c+=vec3(1.,.8,.38)*(.96*pow(spec,21.)+.18*rim);
    }else if (f==3.){
      vec3 r=reflect(-V,N);
      c=vC*(.73+.61*r.y+.49*abs(r.x));
      c+=vec3(.67,.89,1.)*(.54*pow(rim,3.)+.89*smoothstep(.82,.95,r.y)+.3*smoothstep(.93,1.,-r.x));
      c+=pow(spec,32.);
    }else if (f==5.) c=vC*1.35;
    else c+=.065*pow(spec,12.);
  #endif
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;
export function surface(uniforms,rig=null,park=false) {
  return new ShaderMaterial({uniforms:rig?{...uniforms,rig:{value:rig}}:uniforms,
    side:DoubleSide, vertexShader:vert,fragmentShader:frag,
    defines:rig?{JOINTS:rig.length}:park?{PARK:1}:{}});
}

export function workshop() {
  const cache=new Map();
  function shape(key,make) {
    if (!cache.has(key)) cache.set(key,make());
    return cache.get(key);
  }
  const point=new Vector3(), normal=new Vector3(), axis=new Vector3(0,1,0);
  const col=new Color(), quat=new Quaternion(), angles=new Euler(), matrix=new Matrix4(), nm=new Matrix3();
  const size=new Vector3();
  return function painter() {
    const indices=[], pos=[], normals=[], colors=[], tags=[];
    const basis=new Matrix4();
    const b={
      joint:0, style:0,
      at(x=0,y=0,z=0,yaw=0,k=1) {
        basis.makeRotationY(yaw).scale(size.setScalar(k)).setPosition(x,y,z);
      },
      put(g,tint,x=0,y=0,z=0,w=1,h=1,d=1,rx=0,ry=0,rz=0) {
        if (rx?.isQuaternion) quat.copy(rx);
        else quat.setFromEuler(angles.set(rx,ry,rz,'YXZ'));
        matrix.compose(point.set(x,y,z),quat,size.set(w,h,d)).premultiply(basis);
        nm.getNormalMatrix(matrix);
        const a=g.attributes, start=pos.length/3;
        col.set(tint);
        for (let i=0;i<a.position.count;i++) {
          point.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
          normal.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
          pos.push(point.x,point.y,point.z); normals.push(normal.x,normal.y,normal.z);
          const k=a.shade?.getX(i)??1;
          colors.push(col.r*k,col.g*k,col.b*k); tags.push(b.joint,b.style);
        }
        if (g.index) for (const j of g.index.array) indices.push(j+start);
        else for (let i=0;i<a.position.count;i++) indices.push(start+i);
      },
      box(...args) {b.put(shape('box',()=>new BoxGeometry()),...args);},
      ball(c,x,y,z,w,h=w,d=w,n=10,...a) {
        b.put(shape('s'+n,()=>new SphereGeometry(1,n,Math.max(4,n>>1))),c,x,y,z,w,h,d,...a);
      },
      rock(...args) {b.put(shape('r',()=>new IcosahedronGeometry(1)),...args);},
      cyl(c,x,y,z,r,h,n=12,...a) {
        b.put(shape('c'+n,()=>new CylinderGeometry(1,1,1,n)),c,x,y,z,r,h,r,...a);
      },
      rod(c,x,y,z,X,Y,Z,r,n=6) {
        point.set(X-x,Y-y,Z-z);
        const len=point.length();
        quat.setFromUnitVectors(axis,point.normalize());
        b.cyl(c,(x+X)/2,(y+Y)/2,(z+Z)/2,r,len,n,quat);
      },
      ring(c,x,y,z,r,t,n=18,...a) {
        const f=+(t/r).toFixed(3);
        b.put(shape('o'+f+'/'+n,()=>new TorusGeometry(1,f,5,n)),c,x,y,z,r,r,r,...a);
      },
      lathe(profile,n=12,flat=false) {
        const g=new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),n);
        if (!flat) return g;
        const faceted=g.toNonIndexed(); faceted.computeVertexNormals(); return faceted;
      },
      geometry() {
        const g=new BufferGeometry();
        for (const [name,array,count] of [['position',pos,3],['normal',normals,3],['paint',colors,3],['tag',tags,2]])
          g.setAttribute(name,new BufferAttribute(new Float32Array(array),count));
        g.setIndex(indices); return g;
      },
      mesh(parent,mat) {
        const m=new Mesh(b.geometry(),mat);
        parent.add(m); return m;
      },
    };
    return b;
  };
}

// Loft rounded cross sections along +Z. Each row is z, half-width,
// centre height and half-height. Darker lower edges suggest contact.
export function carve(rows,power=.65,n=18) {
  const p=[], ix=[], shade=[];
  function curve(x) {return Math.sign(x)*Math.abs(x)**power;}
  for (const [z,w,y,h] of rows) for (let i=0;i<n;i++) {
    const a=TAU*i/n, k=p.length/3;
    p.push(w*curve(Math.cos(a)),y+h*curve(Math.sin(a)),z);
    shade.push(.89+.12*Math.sin(a));
    if (k>=n) {
      const j=i===n-1?k-n+1:k+1;
      ix.push(k-n,j-n,k,k,j-n,j);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Float32Array(p),3));
  g.setAttribute('shade',new BufferAttribute(new Float32Array(shade),1));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
