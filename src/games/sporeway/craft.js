import { BufferGeometry, Float32BufferAttribute, Color, Mesh, ShaderMaterial, DoubleSide, Group } from 'three';
import { V } from './layout.js';

export const TAU=Math.PI*2;
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
export function group(root,x=0,y=0,z=0){
  const g=new Group();root.add(g);g.position.set(x,y,z);return g;
}
const c=new Color();
// Indexed parametric surfaces. Consecutive sections share their normals.
// A per-vertex tag identifies a moving part (e.g. the tip of a fern).
export class Clay {
  pos=[]; colors=[]; index=[]; parts=[]; tag=0;
  vertex(x,y,z,col,k=1){
    this.pos.push(x,y,z);
    c.set(col);this.colors.push(c.r*k,c.g*k,c.b*k);this.parts.push(this.tag);
  }
  grid(n,m,fn,closed=true){
    const base=this.parts.length,w=closed?n:n+1;
    for(let j=0;j<=m;j++)for(let i=0;i<w;i++){
      fn(i/n,j/m,i,j);
      if(j<m && i<n){
        const a=base+j*w+i,b=base+j*w+(i+1)%w;
        this.index.push(a,b,a+w,b,b+w,a+w);
      }
    }
  }
  lathe(x,y,z,rows,col,n=14,warp=0){
    this.grid(n,rows.length-1,(u,v,i,j)=>{
      const [h,r,d=r,tint=col,offset=0]=rows[j],a=u*TAU;
      const k=1+warp*(Math.sin(a*3+h*5)+.6*Math.cos(a*5));
      this.vertex(x+r*Math.sin(a)*k,y+h,z+d*Math.cos(a)*k+offset,tint,.84+.16*v);
    });
  }
  bean(x,y,z,rx,ry,rz,col,n=9,m=6,warp=.035){
    this.grid(n,m,(u,v)=>{
      const a=u*TAU,k=Math.sin(v*Math.PI)*(1+warp*Math.cos(3*a+v*4));
      this.vertex(x+rx*Math.sin(a)*k,y-ry*Math.cos(v*Math.PI),z+rz*Math.cos(a)*k,col,.72+.28*v);
    });
  }
  cord(points,r,col,n=6){
    const axis=V(),across=V(),out=V(),p=V();
    this.grid(n,points.length-1,(u,v,i,j)=>{
      if(!i){
        axis.subVectors(points[Math.min(j+1,points.length-1)],points[Math.max(0,j-1)]).normalize();
        if(!j) across.set(Math.abs(axis.x)>.88?0:1,Math.abs(axis.x)>.88?1:0,0);
        out.crossVectors(across,axis).normalize();across.crossVectors(axis,out);
      }
      const w=typeof r==='number'?r:r[j];
      p.copy(points[j]).addScaledVector(across,w*Math.sin(u*TAU)).addScaledVector(out,w*Math.cos(u*TAU));
      this.vertex(p.x,p.y,p.z,col,.94+.06*Math.cos(3*u*TAU));
    });
  }
  leaf(x,y,z,a,len,w,rise,col){
    this.grid(2,5,(u,t)=>{
      const side=(u*2-1)*Math.sin(Math.PI*t)*w;
      this.vertex(x+len*t*Math.sin(a)+side*Math.cos(a),y+rise*t+len*.25*Math.sin(t*Math.PI)-Math.abs(side)*.44,
        z+len*t*Math.cos(a)-side*Math.sin(a),col,.61+t*.38+(u===.5?.22:0));
    },false);
  }
  geometry(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    g.setAttribute('part',new Float32BufferAttribute(this.parts,1));
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  mesh(parent,material){
    const obj=new Mesh(this.geometry(),material);parent.add(obj);return obj;
  }
}

// One shader family for painted timber, fabric and velvet. Directional
// lighting stays in model space so both groves have their own warm key.
export function paint(uniforms,header='',motion='',surface='',options={},fragmentHeader=''){
  return new ShaderMaterial({uniforms,vertexColors:true,side:DoubleSide,
    vertexShader:`
    precision highp float;
    attribute float part;
    varying vec3 pigment, norm, local, viewDir;
    varying float id;
    uniform float clock, night, harvest, welcome;
    uniform vec4 sunPath,weather;
    ${header}
    void main(){
      vec3 p=position,n=normal;
      pigment=color;local=p;id=part;
      ${motion}
      vec4 obj=vec4(p,1.);
      #ifdef USE_INSTANCING
        obj=instanceMatrix*obj;
        n=mat3(instanceMatrix)*n;
      #endif
      norm=normalize(n);
      vec4 mv=modelViewMatrix*obj;
      viewDir=-mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    precision highp float;
    varying vec3 pigment,norm,local,viewDir;
    varying float id;
    uniform float clock,night,harvest,welcome;
    uniform vec4 sunPath,weather;
    ${fragmentHeader}
    float hash(vec2 p){
      vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
      v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
    }
    void main(){
      vec3 n=normalize(norm),v=normalize(viewDir);
      float key=max(0.,dot(n,normalize(vec3(-.32+sunPath.x*.63,.55+sunPath.y*.53,.38))));
      vec3 light=mix(vec3(.42,.42,.48),vec3(.72,.76,.79),.5+.5*n.y)+key*vec3(.62,.51,.37);
      light*=mix(vec3(1.),vec3(1.19,.91,.71),harvest*(.35+.65*key));
      vec3 c=pigment*light*mix(vec3(1.),vec3(.47,.64,.86),night);
      float rim=pow(1.-abs(dot(normalize(mat3(viewMatrix)*n),v)),3.);
      c+=.082*rim*vec3(1.,.91,.7);
      ${surface}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,...options});
}
