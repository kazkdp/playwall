import * as T from 'three';
import { pane } from './stage.js';
import { clamp, far, surface } from './layout.js';
import { capacities } from './debris.js';
import { marbleLimit } from './marbles-sim.js';
const matrix=new T.Matrix4(), color=new T.Color(), size=new T.Vector3(), flat=new T.Quaternion();
const pos=new T.Vector3(), up=new T.Vector3(0,1,0), spin=new T.Quaternion(), dir=new T.Vector3();

// A batch owns its geometry (including per-instance animation channels).
export function instances(parent,geometry,material,limit,name,order=0) {
  const m=new T.InstancedMesh(geometry,material,limit);
  const attr=()=>new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  const a=attr(), b=attr();
  geometry.setAttribute('params',a);
  geometry.setAttribute('aux',b);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.name=name; m.frustumCulled=false; m.renderOrder=order;
  m.setColorAt(0,color.set(0xffffff)); // prewarm the instanced colour variant
  m.count=0;
  parent.add(m);
  const attributes=[m.instanceMatrix,m.instanceColor,a,b];
  // Three clears updateRanges after the upload. Reuse each range record.
  const ranges=attributes.map(()=>({start:0,count:0}));
  return {
    m,
    put(p,q,x,y,z,c,f=0,g=0,h=0,k=0,l=0,o=0,r=0,t=0) {
      if (m.count===limit) return;
      const i=m.count++;
      matrix.compose(p,q??flat,size.set(x,y,z));
      m.setMatrixAt(i,matrix);
      m.setColorAt(i,color.set(c));
      a.setXYZW(i,f,g,h,k);
      b.setXYZW(i,l,o,r,t);
    },
    finish(){
      m.visible=!!m.count;
      if (m.count) {
        for(let i=0;i<attributes.length;i++){
          const value=attributes[i], range=ranges[i];
          range.count=m.count*value.itemSize;
          value.updateRanges[0]=range;value.needsUpdate=true;
        }
      }
    },
  };
}

// The two cream rectangles are reflections of sunlit archways. The dark
// cobalt horizon and thin rim give transparent shells thickness over any room.
export function wet(vertex='', fragment='', opacity=.86, clipped=false, double=false, vertexFunctions='') {
  const mat = new T.ShaderMaterial({
    ...(clipped ? pane : {}), transparent:opacity<1, depthWrite:opacity>=1,
    side:double?T.DoubleSide:T.FrontSide,
    vertexShader:`
      attribute vec4 params,aux;
      varying vec4 data,extra;
      varying vec3 tint,p,v,n;
      varying vec2 coord;
      ${vertexFunctions}
      void main(){
        data=params; extra=aux; tint=instanceColor; coord=uv;
        p=position;
        vec3 localNormal=normal;
        ${vertex}
        vec3 center=(modelViewMatrix*instanceMatrix[3]).xyz;
        ${clipped?'p*=smoothstep(.12,.55,length(center));':''}
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
        n=normalMatrix*mat3(instanceMatrix)*localNormal;
        v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 data,extra;
      varying vec3 tint,p,v,n;
      varying vec2 coord;
      float sq(float f){return f*f;}
      void main(){
        vec3 V=normalize(v);
        vec3 N=normalize(n);
        if (!gl_FrontFacing) N=-N;
        vec3 key=mat3(viewMatrix)*normalize(vec3(-.45,.85,.35));
        vec3 R=reflect(-V,N);
        float fres=pow(max(0.,1.-abs(dot(N,V))),2.4);
        float light=dot(key,N);
        float spec=pow(max(dot(key,R),0.),72.);
        float arc=(1.-smoothstep(.13,.155,abs(R.x+.42))) * smoothstep(.0,.046,R.y-.065)
          * (1.-smoothstep(.21,.27,abs(R.y-.315))) * smoothstep(.27,.49,R.z);
        float rim=pow(max(0.,R.y),9.)*.52 + smoothstep(.965,1.,abs(R.x))*.36;
        float gloss=spec*.97+arc*.53+rim+fres*.36;
        vec3 c=tint*(.48+max(light,0.)*.61+fres*.35)+vec3(.85,.94,1.)*gloss;
        float alpha=${opacity.toFixed(3)};
        ${fragment}
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`,
  });
  mat.forceSinglePass=true;
  return mat;
}

const flatPlane=()=>new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
const glint=`
  float sun=pow(max(0.,dot(key,R)),72.);
  c=tint*(.46+.75*max(0.,light))+vec3(.44,.74,1.)*pow(max(0.,R.y),5.)
    +vec3(.12,.07,.035)*max(0.,-R.y)+sun*2.+fres*.55;
`;
function stains() {
  return wet('',
    `vec2 uv=coord*2.-1.;
    vec2 hit=extra.xy+vec2(uv.x,-uv.y)*extra.z;
    if(hit.x*extra.x<0. || abs(hit.x)>extra.w || -hit.y<data.z || -hit.y>data.w)discard;
    float theta=atan(uv.y,uv.x)+data.x;
    float ray=pow(.5+.5*sin(22.*theta+sin(theta*7.)*1.6),6.);
    float rough=.055*sin(13.*theta)+.053*sin(35.*theta)+.028*cos(55.*theta);
    float edge=.54+rough+.36*ray+.06*sin(8.*theta);
    float r=length(uv);
    if(data.y>.5){
      vec2 bubbles=fract(hit*37.)-.5;
      float foam=length(bubbles);
      edge=.86+rough+.05*cos(48.*theta);
      c=vec3(.99,.985,.956)*(.86+.15*smoothstep(.23,.32,foam))+.21*spec;
    }else c=tint*(.94+.12*r)+vec3(.23*spec+.11*fres);
    if(r>edge)discard;
    vec2 grid=abs(fract(hit/.45)-.5);
    if(hit.x<0.)c*=1.-.24*smoothstep(.485,.5,max(grid.x,grid.y));`,1,true);
}
export function fluidsView(court,s){
  const {L,fx,marbles}=s, batches=[];
  function make(g,m,n,label,order){
    const a=instances(court,g,m,n,label,order);batches.push(a);return a;
  }
  const opaque=(fragment,vertex='')=>wet(vertex,fragment,1,true,true);
  const beads=make(new T.IcosahedronGeometry(1,1),opaque(glint+`
    float stripe=abs(sin(4.*p.y+2.*p.x*p.z+data.x));
    if(stripe<.19) c=mix(c,vec3(1.,.96,.84),.86);
    c+=vec3(1.2*spec);`),marbleLimit,'Marble cascade');
  const drops=make(new T.IcosahedronGeometry(1,1),opaque(glint,'p.xz*=.78-.29*p.y;'),
    capacities.drops,'Paint and water');
  const shards=make(new T.TetrahedronGeometry(1),opaque(`
    c+=vec3(3.8*pow(max(0.,dot(R,key)),96.)+.36*step(.94,abs(R.x)));`),capacities.shards,'Shard skitter');
  const foam=make(new T.IcosahedronGeometry(1,0),opaque('c=mix(vec3(.69,.78,.88),tint,.72+.28*light)+.12*spec;'),
    capacities.foam,'Cola foam');
  const eggs=make(new T.IcosahedronGeometry(1,1),opaque(glint,'p.xz*=1.-.13*p.y;'),48,'Paint eggs');
  const paint=make(flatPlane(),stains(),capacities.marks+capacities.trails,'Pigment',2);
  const shadow=make(flatPlane(),wet('',`
    vec2 offset=coord*2.-1.;
    float d=length(offset);
    if(d>1. || -extra.y+offset.y*extra.x<data.z || -extra.y+offset.y*extra.x>data.w)discard;
    alpha=data.x*(1.-smoothstep(.51,1.,d));c=vec3(.048,.04,.079);`,.7,true),60,'Contact shadows',3);
  const crown=make(new T.CylinderGeometry(1,.52,1,88,4,true),opaque(glint,`
    float a=atan(p.z,p.x), t=params.x;
    float fingers=.56+.18*sin(7.*a)+.19*cos(17.*a+t)+.21*sin(23.*a+params.y);
    p.y=(p.y+.5)*fingers*1.56;
    p.xz*=1.+.09*cos(9.*a)+.04*sin(21.*a);
    p.xz+=p.y*params.zw;`),16,'Liquid crowns');
  const film=make(new T.SphereGeometry(1,18,12,0,Math.PI*2,.02,2.9),opaque(glint,`
    float a=atan(p.z,p.x);
    p.y-=params.x*(p.y+1.);
    p.xz*=1.+params.x*(.42+.24*sin(11.*a));`),16,'Latex recoil');
  const stream=make(new T.IcosahedronGeometry(1,1),opaque(glint),192,'Rinse and runoff');
  function particles(pool,draw) {
    const {life,pos:xyz,vel,rad,color}=pool;
    for(let i=0;i<life.length;i++) if(life[i]>0){
      const k=3*i, r=rad[i]*clamp(life[i]*4.5);
      pos.fromArray(xyz,k);dir.fromArray(vel,k);
      const speed=dir.length();
      spin.setFromUnitVectors(up,dir.normalize());
      if(pool===fx.shards)draw.put(pos,spin,r*.72,r,.28*r,color[i]);
      else draw.put(pos,spin,r,pool===fx.drops?r*(1+speed*.9):r,r,color[i]);
    }
  }
  function decals(list) {
    for(const a of list)if(a.active){
      const u=clamp(a.age/(a.foam?.58:.21));
      const r=a.r*(1-.85*(1-u)**3);
      paint.put(a.p,null,r,1,r,a.color,a.seed,+a.foam,a.g.near,a.g.far,a.p.x,a.p.z,r,L.lane);
    }
  }
  return ()=>{
    for(const a of batches)a.m.count=0;
    particles(fx.drops,drops);particles(fx.shards,shards);particles(fx.foam,foam);
    for(let i=0;i<marbleLimit;i++)if(marbles.rad[i]){
      const r=marbles.rad[i];
      pos.fromArray(marbles.pos,i*3);
      beads.put(pos,null,r,r,r,marbles.color[i],pos.x*21+pos.z*17);
    }
    for(const a of fx.eggs)if(a.active)eggs.put(a.p,null,.029,.039,.029,a.color);
    decals(fx.marks);decals(fx.trails);
    for(const b of s.pool)if(b.mode==='free'){
      const g=surface(L,b.p.x,-b.p.z);
      if(!g)continue;
      const h=Math.max(0,b.p.y-g.y-b.m.r),r=b.m.r*(1.21+.48*h);
      pos.set(b.p.x,g.y+.005,b.p.z);
      shadow.put(pos,null,r,1,r,0,.52/(1+.59*h),0,g.near,g.far,r,b.p.z);
    }
    for(const a of fx.crowns)if(a.active&&a.age>.02){
      const t=clamp((a.age-.02)/.33),r=a.r*(.21+.95*Math.sqrt(t));
      crown.put(a.p,null,r,a.r*Math.sin(Math.PI*Math.sqrt(t)),r,a.color,t,a.seed,a.v.x*.08,a.v.z*.08);
    }
    for(const a of fx.membranes)if(a.active){
      const t=a.age/.29,r=a.r*(1-t*t);
      film.put(a.p,null,r,r,r,a.color,t);
    }
    for(const a of fx.flows)if(a.active)stream.put(a.p,null,.034,.094,.055,a.color);
    if(s.wash>=0)for(let i=0;i<144;i++){
      const x=((i%48+.5)/24-1)*L.lane,d=s.wash*far-.36*(i/144)+.071*Math.sin(i*26+s.clock*16);
      const g=surface(L,x,d);if(!g)continue;
      pos.set(x,g.y+.032+.03*Math.cos(i+s.clock*19),-d);
      stream.put(pos,null,.083,.098,.18,i%3===0?0xf5ffff:0x49deff);
    }
    for(const a of batches)a.finish();
  };
}
