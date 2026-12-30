import * as T from 'three';
import { pane } from './stage.js';
import { clamp, containmentGLSL, surface } from './layout.js';
import { capacities } from './debris.js';
import { capacity } from './physics.js';
import { keep } from './dynamics.js';
import { filmView } from './film-view.js';
import { glint, looks, pose, sphere } from './fillings.js';
import { drawStains, stainGeometry, stainLimit, stainShade } from './stains.js';
const unitSize=new T.Vector3(.12,.12,.12);
const color=new T.Color();
const pos=new T.Vector3(), up=new T.Vector3(0,1,0), spin=new T.Quaternion(), dir=new T.Vector3();

// Hex colours to linear light without a power per channel per frame.
const linear=Float32Array.from({length:256},(_,i)=>color.setRGB(i/255,0,0,T.SRGBColorSpace).r);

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
  const at=m.instanceMatrix.array, rgb=m.instanceColor.array, params=a.array, aux=b.array;
  // Written straight into the arrays: this runs thousands of times a frame.
  function set(i,p,q,x,y,z,c,f=0,g=0,h=0,k=0,l=0,o=0,r=0,t=0){
    const j=16*i, u=3*i, v=4*i;
    if(q){
      const {x:X,y:Y,z:Z,w:W}=q, x2=X+X,y2=Y+Y,z2=Z+Z;
      const xx=X*x2,xy=X*y2,xz=X*z2,yy=Y*y2,yz=Y*z2,zz=Z*z2,wx=W*x2,wy=W*y2,wz=W*z2;
      at[j]=(1-(yy+zz))*x;at[j+1]=(xy+wz)*x;at[j+2]=(xz-wy)*x;
      at[j+4]=(xy-wz)*y;at[j+5]=(1-(xx+zz))*y;at[j+6]=(yz+wx)*y;
      at[j+8]=(xz+wy)*z;at[j+9]=(yz-wx)*z;at[j+10]=(1-(xx+yy))*z;
    }else{
      at[j]=x;at[j+5]=y;at[j+10]=z;
      at[j+1]=at[j+2]=at[j+4]=at[j+6]=at[j+8]=at[j+9]=0;
    }
    at[j+3]=at[j+7]=at[j+11]=0;at[j+15]=1;
    at[j+12]=p.x;at[j+13]=p.y;at[j+14]=p.z;
    rgb[u]=linear[c>>16&255];rgb[u+1]=linear[c>>8&255];rgb[u+2]=linear[c&255];
    params[v]=f;params[v+1]=g;params[v+2]=h;params[v+3]=k;
    aux[v]=l;aux[v+1]=o;aux[v+2]=r;aux[v+3]=t;
  }
  return {
    m,set,
    // Shrink one to nothing and leave its place in the row.
    hide(i){at.fill(0,16*i,16*i+15);},
    put(p,q,x,y,z,c,f,g,h,k,l,o,r,t) {
      if(m.count<limit)set(m.count++,p,q,x,y,z,c,f,g,h,k,l,o,r,t);
    },
    finish(start=0,end=m.count){
      m.visible=!!m.count;
      if(start<end){
        for(let i=0;i<attributes.length;i++){
          const value=attributes[i], range=ranges[i];
          // Rinse can hide a batch before the renderer consumes the
          // cleared slots. Union a pending span with the next update.
          const pending=value.updateRanges.length>0;
          const last=pending?Math.max(range.start+range.count,end*value.itemSize):end*value.itemSize;
          range.start=pending?Math.min(range.start,start*value.itemSize):start*value.itemSize;
          range.count=last-range.start;
          value.updateRanges[0]=range;value.needsUpdate=true;
        }
      }
    },
  };
}

// The two cream rectangles are reflections of sunlit archways. The dark
// cobalt horizon and thin rim give transparent shells thickness over any room.
export function wet(vertex='', fragment='', opacity=.86, clipped=false, double=false, vertexFunctions='',bounds='',fragmentFunctions='') {
  const mat = new T.ShaderMaterial({
    ...(clipped ? pane : {}), transparent:opacity<1, depthWrite:opacity>=1,
    side:double?T.DoubleSide:T.FrontSide,
    vertexShader:`
      attribute vec4 params,aux;
      varying vec4 data,extra;
      varying vec3 tint,p,v,n;
      varying vec2 coord;
      ${vertexFunctions}
      ${bounds}
      void main(){
        data=params; extra=aux; tint=instanceColor; coord=uv;
        p=position;
        vec3 localNormal=normal;
        ${vertex}
        vec3 center=(modelViewMatrix*instanceMatrix[3]).xyz;
        ${clipped?'p*=smoothstep(.12,.55,length(center));':''}
        vec4 local=instanceMatrix*vec4(p,1.);
        ${bounds?'local.xyz=contain(local.xyz);':''}
        vec4 mv=modelViewMatrix*local;
        n=normalMatrix*mat3(instanceMatrix)*localNormal;
        v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 data,extra;
      varying vec3 tint,p,v,n;
      varying vec2 coord;
      ${fragmentFunctions}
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
// Most of a mess lies still. Everything small keeps one place in its batch
// and is written again only after it has moved.
export function pile(n,used,fresh,update){
  let seen=0;
  return into=>{
    const count=used();
    let start=n, end=0;
    // Places that come into use may still hold something old.
    for(let i=seen;i<count;i++)fresh[i]=1;
    for(let i=0,most=Math.max(seen,count);i<most;i++)if(fresh[i]){
      update(i);
      if(start>i)start=i;
      end=i+1;
    }
    seen=count;
    for(const a of into){a.m.count=count;a.finish(start,end);}
  };
}
export function fluidsView(court,s,renderer){
  const {L,fx}=s, batches=[];
  const lone=(g,m,n,label,order)=>instances(court,g,m,n,label,order);
  function make(g,m,n,label,order){
    const a=lone(g,m,n,label,order);batches.push(a);return a;
  }
  const bounds=containmentGLSL(L);
  const opaque=(fragment,vertex='',functions='')=>wet(vertex,fragment,1,true,true,functions,bounds);
  const drops=make(sphere(),opaque(glint,'p.xz*=.78-.29*p.y;'),capacities.drops,'Droplets');
  // Four facets per flake, with open edges and a slight eggshell curl.
  const flake=new T.BufferGeometry();
  flake.setAttribute('position',new T.Float32BufferAttribute([
    -.72,-.9,.64, 1,-.32,.42, .12,.16,-.3,
    1,-.32,.42, .37,.67,.18, .12,.16,-.3,
    .37,.67,.18, -.42,1,.36, .12,.16,-.3,
    -.42,1,.36, -.72,-.9,.64, .12,.16,-.3,
  ],3));
  flake.computeVertexNormals();
  const shards=lone(flake,opaque(`
    if(data.x>.5)c=tint*(.62+.4*max(light,0.))+.09*gloss;
    else c+=vec3(3.8*pow(max(0.,dot(R,key)),96.)+.36*step(.94,abs(R.x)));`),capacities.shards,'Glass grit');
  const film=filmView(court,s,renderer);
  // A soft dark patch under anything close to a surface. Strength falls
  // with size and height, so grit and shards never leave black discs.
  const patch=wet('',`
    vec2 offset=coord*2.-1.;
    float d=length(offset);
    float depth=extra.y+offset.y*extra.x;
    if(d>1. || depth<data.z || depth>data.w)discard;
    alpha=data.x*(1.-smoothstep(.1,1.,d));c=vec3(.10,.09,.12);`,.75,true,false,'',bounds);
  const most=keep.litter+2*capacity, shadow=make(flatPlane(),patch,most,'Contact shadows',3);
  function contact(p,g,r,h,strength,into=shadow,slot=into.m.count++){
    const radius=r*(1.3+2*h);
    pos.set(p.x,g.y+.0025,p.z);
    into.set(slot,pos,null,radius,1,radius,0,strength/(1+9*h),0,g.near,g.far,radius,-p.z);
  }
  // Disconnected, ragged strips retract from the original balloon skin.
  const rubber=new T.SphereGeometry(1,24,8,0,Math.PI*2,.21,2.64);
  const faces=rubber.index.array;
  rubber.setIndex(Array.from(faces).filter((_,i)=>Math.floor(i/6)%4!==3));
  const skin=make(rubber,opaque('c=tint*(.63+.39*max(light,0.))+.08*gloss;',`
    float a=atan(p.z,p.x);
    float fold=smoothstep(0.,.64,params.x);
    p.y=mix(p.y,-.76+.1*sin(a*16.+p.y*12.),fold);
    p.xz*=1.+fold*(.46+.19*sin(11.*a));`),capacities.membranes,'Latex recoil');
  function particle(pool,draw,i,slot){
    const {life,pos:xyz,vel,rad,color}=pool, k=3*i, r=rad[i]*clamp(life[i]*4.5), chip=pool===fx.shards;
    pos.fromArray(xyz,k);dir.fromArray(vel,k);
    if(!chip||pool.stamp[i]>=0)pos.addScaledVector(dir,-s.lag);
    const speed=dir.length();
    spin.setFromUnitVectors(up,speed?dir.divideScalar(speed):up);
    if(chip)draw.set(slot,pos,spin,r*.72,r,.28*r,color[i],pool.stamp[i]===1||pool.stamp[i]===-1?1:0);
    else draw.set(slot,pos,spin,r,r*(1+speed*.7),r,color[i]);
  }
  const splats=make(stainGeometry(),wet('',stainShade,.95,true,true),stainLimit,'Wall splats',2);
  const walls=drawStains(splats,s);
  // A wet grain wears the paint it went through.
  const worn=new T.Color();
  function dyed(load,i){
    if(!(load.coat[i]>.04)||load.spec.floats)return load.color[i];
    return color.set(load.color[i]).lerp(worn.set(load.dye[i]),.85*Math.min(1,load.coat[i]*1.3)).getHex();
  }
  const chips=pile(capacities.shards,()=>fx.shards.used,fx.shards.fresh,i=>{
    const {life,stamp,fresh}=fx.shards;
    if(life[i]>0)particle(fx.shards,shards,i,i);else shards.hide(i);
    if(!(life[i]>0)||stamp[i]<0&&life[i]>1)fresh[i]=0;
  });
  const loose=Object.values(s.loads).map(load=>{
    const {spec,fresh}=load, look=looks[spec.name], n=spec.limit;
    const batch=lone(look.geometry(),opaque(look.shade,look.vertex,look.functions),n,'Loose '+spec.name);
    const under=lone(flatPlane(),patch,n,'Shade under '+spec.name,3);
    const draw=pile(n,()=>load.count,fresh,i=>{
      if(load.settled(i))fresh[i]=0;
      if(!(load.life[i]>0)){batch.hide(i);under.hide(i);return;}
      load.seen(pos,i);
      const {x,y,z}=pos, a=pose(L,load,i,pos), [f,g,h,k,l,o,r]=a.data;
      batch.set(i,pos,a.q,a.x,a.y,a.z,dyed(load,i),f,g,h,k,l,o,r);
      // Every other sweet is enough.
      if(a.h<.06&&(spec.name!=='sweet'||i%2===0))contact(pos.set(x,y,z),surface(L,-z),a.x,a.h,.4,under,i);else under.hide(i);
    });
    return ()=>draw([batch,under]);
  });
  function draw(){
    for(const a of batches)a.m.count=0;
    walls();
    for(let i=0;i<capacities.drops;i++)if(fx.drops.life[i]>0)particle(fx.drops,drops,i,drops.m.count++);
    chips([shards]);for(const draw of loose)draw();
    film.draw();
    for(const a of s.litter){
      const {x,y,z}=a.m.part?.size??a.m.pivot??unitSize, wide=Math.max(x,y,z)/2;
      const g=surface(L,-a.p.z);
      if(wide>.024)contact(a.p,g,wide*.8*a.fade,0,.3*a.fade);
    }
    for(const b of s.pool)if(b.mode==='free'&&b.entered){
      const moving=b.live&&!b.placed,at=moving?b.seen:b.p,q=moving?b.seenQ:b.q;
      const g=surface(L,-at.z);
      if(!g)continue;
      const upright=Math.abs(1-2*(q.x*q.x+q.z*q.z));
      const bottom=b.m.r+(b.m.half-b.m.r)*upright, h=Math.max(0,at.y-g.y-bottom);
      if(h<.4)contact(at,g,b.m.r*b.fade,h,(b.piece?.3:.5)*b.fade);
    }
    for(const a of fx.membranes)if(a.active){
      const t=a.age/.29,r=a.r*(1-t*t);
      skin.put(a.p,null,r,r,r,a.color,t);
    }
    shadow.m.count=Math.min(shadow.m.count,most);
    for(const a of batches)a.finish();
  }
  return {draw,dispose:film.dispose};
}
