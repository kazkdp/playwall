import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { pane } from './stage.js';
import { clamp, containmentGLSL, frameGLSL, far, surface } from './layout.js';
import { capacities, liquidKind } from './debris.js';
import { liquidView } from './liquids.js';
import { marbleLimit } from './marbles-sim.js';
const matrix=new T.Matrix4(), color=new T.Color(), size=new T.Vector3();
const pos=new T.Vector3(), up=new T.Vector3(0,1,0), spin=new T.Quaternion(), dir=new T.Vector3();

// A batch owns its geometry (including per-instance animation channels).
export function instances(parent,geometry,material,limit,name,order=0,owner=null) {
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
    put(p,q,x,y,z,c,f=0,g=0,h=0,k=0,l=0,o=0,r=0,t=owner?owner.x:p.x) {
      if (m.count===limit) return;
      const i=m.count++;
      if(q)matrix.compose(p,q,size.set(x,y,z));
      else matrix.makeScale(x,y,z).setPosition(p);
      m.setMatrixAt(i,matrix);
      m.setColorAt(i,color.set(c));
      a.setXYZW(i,f,g,h,k);
      // For solids aux.z carries the common lateral offset and aux.w the side
      // even if a handle or a cap projects across the divider.
      b.setXYZW(i,l,o,owner?owner.shift:r,t);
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
export function wet(vertex='', fragment='', opacity=.86, clipped=false, double=false, vertexFunctions='',bounds='',offset=bounds?'frameOffset(instanceMatrix[3].xyz)':'') {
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
        ${bounds?`local.xyz=framed(contain(local.xyz,aux.w),aux.w,${offset});`:offset?'local.x+='+offset+';':''}
        vec4 mv=modelViewMatrix*local;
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
// IcosahedronGeometry is triangle soup. Weld its UV seams for untextured
// glossy spheres: the same 80 faces now share 42 vertices instead of 240.
function sphere(){
  const raw=new T.IcosahedronGeometry(1,1);
  raw.deleteAttribute('uv');
  const g=mergeVertices(raw);
  raw.dispose();
  return g;
}

export function fluidsView(court,s){
  const {L,fx,marbles}=s, batches=[];
  function make(g,m,n,label,order){
    const a=instances(court,g,m,n,label,order);batches.push(a);return a;
  }
  const bounds=containmentGLSL(L);
  const opaque=(fragment,vertex='')=>wet(vertex,fragment,1,true,true,'',bounds);
  const beads=instances(court,sphere(),opaque(glint+`
    float stripe=abs(sin(4.*p.y+2.*p.x*p.z+data.x));
    if(stripe<.19) c=mix(c,vec3(1.,.96,.84),.86);
    c+=vec3(1.2*spec);`),marbleLimit,'Marble cascade');
  const drops=make(sphere(),opaque(glint,'p.xz*=.78-.29*p.y;'),
    capacities.drops+fx.flights.length+fx.flows.length,'Paint and water');
  // Four facets per flake, with open edges and a slight eggshell curl.
  const flake=new T.BufferGeometry();
  flake.setAttribute('position',new T.Float32BufferAttribute([
    -.72,-.9,.64, 1,-.32,.42, .12,.16,-.3,
    1,-.32,.42, .37,.67,.18, .12,.16,-.3,
    .37,.67,.18, -.42,1,.36, .12,.16,-.3,
    -.42,1,.36, -.72,-.9,.64, .12,.16,-.3,
  ],3));
  flake.computeVertexNormals();
  const shards=make(flake,opaque(`
    if(data.x>.5)c=tint*(.62+.4*max(light,0.))+.09*gloss;
    else c+=vec3(3.8*pow(max(0.,dot(R,key)),96.)+.36*step(.94,abs(R.x)));`),capacities.shards,'Shard skitter');
  const foam=make(new T.IcosahedronGeometry(1,0),opaque('c=mix(vec3(.69,.78,.88),tint,.72+.28*light)+.12*spec;'),
    capacities.foam,'Cola foam');
  // One shared mesh, curved into a fan in the local direction of travel.
  const ribbons=make(new T.PlaneGeometry(2,1,24,6),opaque(glint+`
    float gap=sin(coord.x*31.+data.w)*.5+.5;
    if(coord.y>.32 && gap<max(0.,data.x-.48)*1.9*coord.y)discard;
    c+=.17*pow(coord.y,4.);
    if(data.y>1.5)c=mix(c,vec3(1.),.33*gap);`,`
    float u=position.x,h=uv.y,t=params.x;
    float tooth=sin(15.5*u+params.w)*.15+sin(29.*u)*.06;
    float bulge=h*(1.-.4*u*u+tooth*h);
    p=vec3(u*(.22+.78*h)*(.12+t),bulge*t*(1.4-.64*t),bulge*t);
    p.y+=.1*sin(h*3.14)*sin(u*6.+t*3.);
    localNormal=normalize(vec3(.44*u,1.,-.8+tooth));`),capacities.sheets,'Liquid sheets');
  const eggs=make(sphere(),opaque(glint,'p.xz*=1.-.13*p.y;'),48,'Paint eggs');
  const films=liquidView(court,s,instances);
  const shadow=make(flatPlane(),wet('',`
    vec2 offset=coord*2.-1.;
    float d=length(offset);
    float x=extra.z+offset.x*extra.x,depth=-extra.y+offset.y*extra.x;
    if(d>1. || depth<data.z || depth>data.w || x<data.y || x>extra.w)discard;
    alpha=data.x*(1.-smoothstep(.57,1.,d));c=vec3(.022,.018,.037);`,.75,true,false,frameGLSL(L),'','frameOffset(instanceMatrix[3].xyz)'),
    60+marbleLimit,'Contact shadows',3);
  function contact(p,g,r,h){
    const zone=g===L.deck?L.pit:L.stairs;
    const radius=r*(1.075+.38*h);
    pos.set(p.x,g.y+.004,p.z);
    shadow.put(pos,null,radius,1,radius,0,.79/(1+6*h),zone.min,g.near,g.far,radius,p.z,p.x,zone.max);
  }
  const crown=make(new T.CylinderGeometry(1,.52,1,88,4,true),opaque(glint,`
    float a=atan(p.z,p.x), t=params.x;
    float fingers=.56+.18*sin(7.*a)+.19*cos(17.*a+t)+.21*sin(23.*a+params.y);
    p.y=(p.y+.5)*fingers*1.56;
    p.xz*=1.+.09*cos(9.*a)+.04*sin(21.*a);
    p.xz+=p.y*params.zw;`),16,'Liquid crowns');
  // Water runs out in a thin, breaking ring. Keep the paint and cola
  // crowns in their opaque batch so they retain their original depth.
  const skirt=make(new T.CylinderGeometry(1,.64,1,72,3,true),wet(`
    float a=atan(p.z,p.x);
    float wave=.14*sin(12.*a+params.y)+.085*sin(19.*a-params.x*4.);
    p.xz*=1.+wave*.46;
    p.y=uv.y*(.66+wave)+.08*sin(uv.y*3.14);
    localNormal=normalize(vec3(p.x,.58+wave*2.,p.z));`,glint+`
    float lip=smoothstep(.8,1.,coord.y);
    float gaps=smoothstep(.09,.52,sin(87.*coord.x+data.y)*.5+.5);
    alpha=(.19+.4*fres+.37*lip+.23*sun)*(1.-data.x)
      *(1.-gaps*smoothstep(.24,.85,data.x)*coord.y);
    c+=vec3(.36*lip);`,.6,true,true,'',bounds),16,'Water splash',5);
  // Disconnected, ragged strips retract from the original balloon skin.
  const rubber=new T.SphereGeometry(1,24,8,0,Math.PI*2,.21,2.64);
  const faces=rubber.index.array;
  rubber.setIndex(Array.from(faces).filter((_,i)=>Math.floor(i/6)%4!==3));
  const film=make(rubber,opaque('c=tint*(.63+.39*max(light,0.))+.08*gloss;',`
    float a=atan(p.z,p.x);
    float fold=smoothstep(0.,.64,params.x);
    p.y=mix(p.y,-.76+.1*sin(a*16.+p.y*12.),fold);
    p.xz*=1.+fold*(.46+.19*sin(11.*a));`),16,'Latex recoil');
  const stream=make(sphere(),opaque(glint),144,'Rinse wave');
  function particles(pool,draw) {
    const {life,pos:xyz,vel,rad,color}=pool;
    for(let i=0;i<life.length;i++) if(life[i]>0){
      const k=3*i, r=rad[i]*clamp(life[i]*4.5);
      pos.fromArray(xyz,k);dir.fromArray(vel,k);
      pos.addScaledVector(dir,-s.lag);
      const speed=dir.length();
      spin.setFromUnitVectors(up,dir.normalize());
      if(pool===fx.shards)draw.put(pos,spin,r*.72,r,.28*r,color[i],pool.stamp[i]);
      else draw.put(pos,spin,r,pool===fx.drops?r*(1+speed*.9):r,r,color[i]);
    }
  }
  // Droplets step with the solver. Draw them at the same display time.
  const shown=a=>pos.copy(a.p).addScaledVector(a.v,-s.lag);
  return ()=>{
    for(const a of batches)a.m.count=0;
    particles(fx.drops,drops);particles(fx.shards,shards);particles(fx.foam,foam);
    // Bead IDs stay dense and stable until rinse. Settled transforms and
    // colours survive across frames without rebuilding or uploading them.
    let start=marbles.count,end=0;
    const matrices=beads.m.instanceMatrix.array;
    for(let i=0;i<marbles.count;i++){
      const r=marbles.rad[i];
      marbles.seen(pos,i);
      const k=i*16;
      if(matrices[k]!==r || matrices[k+12]!==pos.x || matrices[k+13]!==pos.y || matrices[k+14]!==pos.z){
        beads.m.count=i;
        beads.put(pos,null,r,r,r,marbles.color[i],pos.x*21+pos.z*17);
        start=Math.min(start,i);end=i+1;
      }
      const g=surface(L,pos.x,-pos.z), h=pos.y-g.y-r;
      if(h<.045)contact(pos,g,r,Math.max(0,h));
    }
    beads.m.count=marbles.count;beads.finish(start,end);
    for(const a of fx.flights)if(a.active){
      const r=Math.sqrt(a.amount)*.074;
      drops.put(shown(a),null,r,r*(1+.12*Math.abs(a.v.y)),r,a.color);
    }
    for(const a of fx.sheets)if(a.active){
      const t=a.age/a.life;
      spin.setFromAxisAngle(up,a.yaw);
      ribbons.put(shown(a),spin,a.width,a.rise,a.reach,a.color,t,a.kind,0,a.seed);
    }
    for(const a of fx.flows)if(a.active&&a.g.id>=0){
      const t=(a.age-(a.g.far+a.p.z)/a.speed)/a.hang;
      if(t>0){
        const r=a.r*(.34+.56*t);
        pos.set(a.p.x,a.g.y-.185*t*t,-a.g.far-.006);
        drops.put(pos,null,r,r*(1+t),r,a.color);
      }
    }
    for(const a of fx.eggs)if(a.active)eggs.put(shown(a),null,.029,.039,.029,a.color);
    films();
    for(const b of s.pool)if(b.mode==='free'){
      const moving=b.live&&!b.placed,at=moving?b.seen:b.p,q=moving?b.seenQ:b.q;
      const g=surface(L,at.x,-at.z);
      if(!g)continue;
      const upright=Math.abs(1-2*(q.x*q.x+q.z*q.z));
      const bottom=b.m.r+(b.m.half-b.m.r)*upright;
      contact(at,g,b.m.r,Math.max(0,at.y-g.y-bottom));
    }
    for(const a of fx.crowns)if(a.active&&a.age>.02){
      const t=clamp((a.age-.02)/.33),r=a.r*(.21+.95*Math.sqrt(t));
      const water=a.kind===liquidKind.water, width=water?r*1.27:r;
      const height=a.r*Math.sin(Math.PI*Math.sqrt(t))*(water?.2:1);
      const batch=water?skirt:crown;
      batch.put(a.p,null,width,height,width,a.color,t,a.seed,a.v.x*.08,a.v.z*.08);
    }
    for(const a of fx.membranes)if(a.active){
      const t=a.age/.29,r=a.r*(1-t*t);
      film.put(a.p,null,r,r,r,a.color,t);
    }
    if(s.wash>=0)for(let i=0;i<144;i++){
      const zone=i%48<24?L.pit:L.stairs;
      const x=zone.min+(i%24+.5)/24*(zone.max-zone.min);
      const d=s.wash*far-.36*(i/144)+.071*Math.sin(i*26+s.clock*16);
      const g=surface(L,x,d);if(!g)continue;
      pos.set(x,g.y+.032+.03*Math.cos(i+s.clock*19),-d);
      stream.put(pos,null,.083,.098,.18,i%3===0?0xf5ffff:0x49deff);
    }
    for(const a of batches)a.finish();
  };
}
