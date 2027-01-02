import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, DoubleSide, Group } from 'three';
import { V } from './layout.js';

export const TAU=Math.PI*2;
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
export function group(root,x=0,y=0,z=0){
  const g=new Group();root.add(g);g.position.set(x,y,z);return g;
}
// Shapes reuse a few dozen colours over hundreds of thousands of points.
const palette=new Map();
function linear(hex){
  let c=palette.get(hex);
  if(!c)palette.set(hex,c=new Color(hex));
  return c;
}
// How many points or triangles one step of `pour` handles.
const STEP=24000;
// Indexed parametric surfaces. Consecutive sections share their normals.
// A per-vertex tag identifies a moving part (e.g. the tip of a fern).
export class Clay {
  pos=[]; colors=[]; index=[]; parts=[]; tag=0;
  vertex(x,y,z,col,k=1){
    this.pos.push(x,y,z);
    const c=linear(col);this.colors.push(c.r*k,c.g*k,c.b*k);this.parts.push(this.tag);
  }
  // Raw numbers for a shader, in place of a colour.
  raw(x,y,z,a,b,c){
    this.pos.push(x,y,z);this.colors.push(a,b,c);this.parts.push(this.tag);
  }
  // Turn the colours written since `from` into numbers for a shader.
  // `fn` gets the red channel and which point it is.
  numbers(from,fn){
    const {colors}=this;
    for(let c=from;c<colors.length;c+=3)[colors[c],colors[c+1],colors[c+2]]=fn(colors[c],c/3);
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
  // The finished buffers, a step at a time, so a whole world can be made
  // without holding up a frame. Same result as computeVertexNormals().
  *pour(){
    const g=new BufferGeometry(),count=this.parts.length,index=this.index;
    const pos=new Float32Array(this.pos);yield;
    const colors=new Float32Array(this.colors);yield;
    const n=new Float32Array(count*3);
    for(let from=0;from<index.length;from+=STEP*3){
      for(let i=from,end=Math.min(index.length,from+STEP*3);i<end;i+=3){
        const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
        const bx=pos[b],by=pos[b+1],bz=pos[b+2];
        const px=pos[c]-bx,py=pos[c+1]-by,pz=pos[c+2]-bz,qx=pos[a]-bx,qy=pos[a+1]-by,qz=pos[a+2]-bz;
        const x=py*qz-pz*qy,y=pz*qx-px*qz,z=px*qy-py*qx;
        n[a]+=x;n[a+1]+=y;n[a+2]+=z;n[b]+=x;n[b+1]+=y;n[b+2]+=z;n[c]+=x;n[c+1]+=y;n[c+2]+=z;
      }
      yield;
    }
    for(let i=0;i<n.length;i+=3){
      const k=1/(Math.sqrt(n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2])||1);
      n[i]*=k;n[i+1]*=k;n[i+2]*=k;
    }
    g.setAttribute('position',new BufferAttribute(pos,3));
    g.setAttribute('color',new BufferAttribute(colors,3));
    g.setAttribute('part',new BufferAttribute(new Float32Array(this.parts),1));
    g.setAttribute('normal',new BufferAttribute(n,3));
    g.setIndex(index);yield;
    g.computeBoundingSphere();return g;
  }
  geometry(){
    const job=this.pour();
    for(;;){const {done,value}=job.next();if(done)return value}
  }
  *pourInto(parent,material){
    const obj=new Mesh(yield* this.pour(),material);parent.add(obj);return obj;
  }
  mesh(parent,material){
    const obj=new Mesh(this.geometry(),material);parent.add(obj);return obj;
  }
}

// Two index ranges share the same positions, smooth normals and shader.
export class DistanceClay extends Clay {
  distant=[];
  grid(n,m,fn,closed=true){
    const base=this.parts.length,w=closed?n:n+1;
    super.grid(n,m,fn,closed);
    const kind=Math.round(this.parts[base]);
    const [dx,dy]=this.steps(kind,n,m,closed);
    for(let j=0;j<m;j+=dy)for(let i=0;i<n;i+=dx){
      const row=base+j*w,next=Math.min(i+dx,n),stride=Math.min(dy,m-j)*w;
      const a=row+i,b=row+next%w;
      this.distant.push(a,b,a+stride,b,b+stride,a+stride);
    }
  }
  *pour(){
    const geo=yield* super.pour();
    geo.userData.full=this.index.length;
    geo.setIndex(this.index.concat(this.distant));
    geo.setDrawRange(0,this.index.length);
    return geo;
  }
}

export function detailRange(g,distanceSq){
  const full=g.userData.full;
  if(!full)return;
  // Leave a little hysteresis so a rocking head cannot toggle detail.
  const far=distanceSq>(g.drawRange.start?.85:.95)**2;
  g.setDrawRange(far?full:0,far?g.index.count-full:full);
}

// The order to draw a world's triangles in: near ones first, so that they hide
// the rest before it is painted. `way` -1 puts the far ones first, for
// reflections. Everything from `end` on stays last.
export function nearFirst({index,pos},end,way=1){
  const size=96,blocks=[];
  for(let i=0;i<end;i+=size){
    const k=index[i]*3;
    blocks.push([Math.hypot(pos[k],pos[k+1]-.4,pos[k+2]-1),i]);
  }
  blocks.sort((a,b)=>way*(a[0]-b[0]));
  const out=[];
  for(const [,i] of blocks)for(let j=i;j<Math.min(end,i+size);j++)out.push(index[j]);
  for(let i=end;i<index.length;i++)out.push(index[i]);
  return out;
}

// A smooth line through every point, `steps` to a stretch (Catmull-Rom).
export function spline(points,steps){
  const out=[],last=points.length-1;
  for(let k=0;k<last;k++)for(let i=0;i<steps;i++){
    const t=i/steps,a=points[Math.max(0,k-1)],b=points[k],c=points[k+1],d=points[Math.min(last,k+2)];
    out.push(V(...['x','y','z'].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t))));
  }
  out.push(points[last]);return out;
}
// A surface that warms up near a hand, and sends a wave of light when used.
export function responsive(u,skin,glow=0,extra='',header='',motion=''){
  const own={focus:{value:0},glow:{value:glow},wave:{value:9}};
  return {...own,mat:paint({...u,...own},header,motion,skin,{},'uniform float focus,glow,wave;'+extra)};
}

// One shader family for painted timber, fabric and velvet. Directional
// lighting stays in model space so both groves have their own warm key.
export function paint(uniforms,header='',motion='',surface='',options={},fragmentHeader='',vertexLight=''){
  return new ShaderMaterial({uniforms,vertexColors:true,side:DoubleSide,
    vertexShader:`
    precision highp float;
    attribute float part;
    varying vec3 pigment, norm, local, viewDir;
    varying float id;
    uniform float clock, night, harvest, welcome;
    uniform vec4 sunPath,weather;
    ${header}
    ${uniforms.swayLine?'uniform vec4 swayLine;uniform vec3 swayPush;uniform vec2 swayFoot;':''}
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
      ${uniforms.swayLine?`
      // Crossings lean with a storm, feet and both ends stay put.
      vec4 w=modelMatrix*obj;
      w.xyz+=swayPush*sin(3.14159265*clamp(dot(w.xyz,swayLine.xyz)+swayLine.w,0.,1.))*clamp((w.y-swayFoot.x)*swayFoot.y,0.,1.2);
      vec4 mv=viewMatrix*w;`:'vec4 mv=modelViewMatrix*obj;'}
      viewDir=-mv.xyz;
      ${vertexLight}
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
      ${vertexLight?'vec3 c=pigment;':`vec3 n=normalize(norm),v=normalize(viewDir);
      float key=max(0.,dot(n,normalize(vec3(-.32+sunPath.x*.63,.55+sunPath.y*.53,.38))));
      vec3 light=mix(vec3(.42,.42,.48),vec3(.72,.76,.79),.5+.5*n.y)+key*vec3(.62,.51,.37);
      light*=mix(vec3(1.),vec3(1.19,.91,.71),harvest*(.35+.65*key));
      vec3 c=pigment*light*mix(vec3(1.),vec3(.47,.64,.86),night);
      float rim=pow(1.-abs(dot(normalize(mat3(viewMatrix)*n),v)),3.);
      c+=.082*rim*vec3(1.,.91,.7);`}
      ${surface}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,...options});
}
