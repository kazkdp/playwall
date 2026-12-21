import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry,
  EqualStencilFunc, PlaneGeometry
} from '@iwsdk/core';

export const TAU = Math.PI*2;
export const gold = 0xffb744, brass = 0xc67b2c, cream=0xffe3ae;
export const scarlet=0xd32c29, blue=0x164cc5;
export const paint = side => side===1 ? blue : scarlet;
export const lit = (options={}) => new MeshStandardMaterial({roughness:.53,metalness:.08,...options});
export const ink = (options={}) => new MeshBasicMaterial({toneMapped:false,...options});
export function windowed(m,enabled=true) {
  m.stencilWrite = enabled;
  m.stencilRef = m.stencilFuncMask = 0x80;
  m.stencilFunc = EqualStencilFunc;
  return m;
}
export function place(parent,object,x=0,y=0,z=0) {
  parent.add(object);
  object.position.set(x,y,z);
  return object;
}
export const part = (parent,x,y,z) => place(parent,new Group(),x,y,z);
export const mesh = (parent,geo,material,x,y,z) => place(parent,new Mesh(geo,material),x,y,z);
export const plane = (parent,w,h,material,x,y,z) => mesh(parent,new PlaneGeometry(w,h),material,x,y,z);
export function roll(seed) {
  return () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
}

// u runs to the right, v towards the top. Used for shaped cloth and armour.
export function surface(cols,rows,sample) {
  const g=new BufferGeometry(), pos=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
    const u=i/cols, v=j/rows, a=j*(cols+1)+i;
    pos.push(...sample(u,v)); uv.push(u,v);
    if (i<cols && j<rows) indices.push(a,a+1,a+cols+1,a+1,a+cols+2,a+cols+1);
  }
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices); g.computeVertexNormals();
  return g;
}

// Keep each articulated part in one draw. Primitive templates are CPU-only.
const cube=new BoxGeometry(), shapes=new Map();
function template(key,fn) {
  if (!shapes.has(key)) shapes.set(key,fn());
  return shapes.get(key);
}
const transform=new Object3D(), matrix=new Matrix4(), tint=new Color();
export class Carver {
  constructor() {
    this.positions=[]; this.colors=[]; this.uv=[]; this.indices=[];
  }
  add(g,color,x=0,y=0,z=0,w=1,h=1,d=1,rx=0,ry=0,rz=0) {
    transform.position.set(x,y,z); transform.scale.set(w,h,d);
    transform.rotation.set(rx,ry,rz); transform.updateMatrix();
    const m=matrix.copy(transform.matrix).elements;
    tint.set(color);
    const first=this.positions.length/3, {position:p,uv}=g.attributes;
    for (let i=0;i<p.count;i++) {
      const a=p.getX(i), b=p.getY(i), c=p.getZ(i);
      this.positions.push(m[0]*a+m[4]*b+m[8]*c+x,m[1]*a+m[5]*b+m[9]*c+y,m[2]*a+m[6]*b+m[10]*c+z);
      this.colors.push(tint.r,tint.g,tint.b);
      this.uv.push(uv?.getX(i)??0,uv?.getY(i)??0);
    }
    for (let i=0;i<(g.index?.count??p.count);i++) this.indices.push(first+(g.index?g.index.getX(i):i));
    return this;
  }
  box(color,x,y,z,w,h,d,rx,ry,rz) { return this.add(cube,color,x,y,z,w,h,d,rx,ry,rz); }
  oval(color,x,y,z,w,h,d,n=12,rx,ry,rz) {
    return this.add(template('o'+n,()=>new SphereGeometry(1,n,Math.max(4,n>>1))),color,x,y,z,w,h,d,rx,ry,rz);
  }
  drum(color,x,y,z,r,h,top=r,n=16,rx,ry,rz) {
    const k=top/r;
    return this.add(template('d'+n+'/'+k,()=>new CylinderGeometry(k,1,1,n)),color,x,y,z,r,h,r,rx,ry,rz);
  }
  geometry() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices); g.computeVertexNormals();
    // Bake a cool fill on the camera-right side. No extra scene lights.
    const n=g.attributes.normal,c=g.attributes.color;
    for (let i=0;i<n.count;i++) {
      const shade=Math.min(1,.75+.275*n.getY(i)-.175*n.getX(i)+.084*n.getZ(i));
      c.setXYZ(i,c.getX(i)*shade,c.getY(i)*shade,c.getZ(i)*(.25+.75*shade));
    }
    return g;
  }
  finish(parent,options={}) { return mesh(parent,this.geometry(),lit({vertexColors:true,...options})); }
}
