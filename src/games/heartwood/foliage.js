// One indexed instanced batch per species across wood, crown and trails.
// Commit a blade to its batch when its joint is reached. No per-frame
// uploads after it opens. Only refitting the trunk can move a joint.
import {
  Box3, Color, DoubleSide, DynamicDrawUsage, InstancedInterleavedBuffer,
  InterleavedBufferAttribute, Mesh, ShaderMaterial, Sphere,
} from 'three';
import { bladeGeometry, LAMINA, potionSpecies, species } from './leaf-collection.js';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { CROWN_LIGHT, SUN_DIRECTION, WINDOW_LIGHT } from './lighting.js';
import { BRUSH } from './proximity.js';
import { GUST, VINE_SWAY } from './breeze.js';
import { WAVE_SPEED } from './tree/pulse.js';
import { MAX_LIMB_LEAVES } from './tree/limb-leaves.js';

const {sin,cos,min,max}=Math;
const stride=20;
const palettes=species.map(k=>[new Color(k.base),new Color(k.tip)]);
const random=n=>{ const x=sin(n*71.17)*7631.19; return x-Math.floor(x); };
const choose=(pool,n)=>pool[Math.floor(random(n)*pool.length)];
const canopy=[0,1,1,1,2,2,3,3,3,4,4,5];
const trail=[0,0,0,0,2,2,3,4,4,5];

function batch(room,magic,kind,capacity) {
  const form=species[kind], geometry=bladeGeometry(kind);
  const data=new InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride);
  data.setUsage(DynamicDrawUsage);
  for(const [name,size,offset] of [
    ['joint',3,0],['axis',3,3],['across',3,6],['bud',4,9],['tint',3,13],['traits',4,16],
  ]) geometry.setAttribute(name,new InterleavedBufferAttribute(data,size,offset));
  const material=new ShaderMaterial({
    uniforms:{...magic,kind:{value:kind},gloss:{value:form.gloss},response:{value:form.flex}},
    side:DoubleSide,vertexShader,fragmentShader,
  });
  const mesh=new Mesh(geometry,material);
  mesh.name='Heartwood leaves / '+form.name;
  mesh.visible=false;
  geometry.instanceCount=0;
  room.add(mesh);
  const pigment=new Color();
  let uploaded=0;
  return {
    reset(bounds) {
      uploaded=geometry.instanceCount=0;
      mesh.visible=false;
      geometry.boundingBox=bounds.clone();
      geometry.boundingSphere=bounds.getBoundingSphere(new Sphere());
    },
    add(leaf,birth) {
      const {joint,axis,across,start,flex,phase,side,metres,shade,youth}=leaf;
      const offset=geometry.instanceCount++*stride,a=data.array;
      const bias=random(phase+metres);
      joint.toArray(a,offset);
      axis.toArray(a,offset+3);
      across.toArray(a,offset+6);
      a.set([start,flex,phase,side],offset+9);
      const [base,tip]=palettes[kind];
      const young=min(1,youth+.21*bias+.12*cos(phase*1.71));
      // Eucalyptus ages from copper into a powdery blue-green. Keep
      // copper on new tips so mature sprays still look alive in shade.
      const mix=kind===4 ? max(0,(young-.46)*1.8) : max(0,young)*.71;
      pigment.copy(base).lerp(tip,mix);
      pigment.multiplyScalar(shade*(.76+.44*random(phase*3.2))).toArray(a,offset+13);
      // A negative width marks the pendulous form. It is slenderer
      // and catches the gust later than the foliage on its parent.
      const width=(.82+.176*random(phase+31))*(leaf.trailing?-.79:1);
      a.set([metres,birth,bias,width],offset+16);
    },
    flush() {
      if(uploaded===geometry.instanceCount) return;
      data.addUpdateRange(uploaded*stride,(geometry.instanceCount-uploaded)*stride);
      data.needsUpdate=true;
      uploaded=geometry.instanceCount;
      mesh.visible=uploaded>0;
    },
  };
}

export function createFoliage(room,magic,fans,trailing) {
  const fixed=[...fans,...trailing];
  const capacity=fixed.length+MAX_LIMB_LEAVES;
  const batches=species.map((_,kind)=>batch(room,magic,kind,capacity));
  const feeds=[-1,-1],first=species.map(()=>null);
  let buds,cursor;
  // A few small buds wait for a specific potion, even after the crown
  // has filled the room. Coral and violet arrive after level ten.
  const waiting=species.map(()=>[]);
  function refit(limbs) {
    buds=[...fixed,...limbs].sort((a,b)=>a.start-b.start);
    const box=new Box3();
    for(const leaf of buds) box.expandByPoint(leaf.joint);
    box.expandByScalar(.47);
    for(const b of batches) b.reset(box);
    for(const q of waiting) q.length=0;
    cursor=0;
  }
  refit([]);
  function feed(side,hex,time) {
    const kind=potionSpecies.get(hex);
    if(kind===undefined) return;
    feeds[side]=kind;
    if(first[kind]!==null) return;
    first[kind]=time;
    for(const leaf of waiting[kind]) batches[kind].add(leaf,time+leaf.metres/WAVE_SPEED);
    waiting[kind].length=0;
    batches[kind].flush();
  }
  function reveal() {
    const season=magic.season.value;
    if(cursor>=buds.length || buds[cursor].start>season) return;
    while(cursor<buds.length && buds[cursor].start<=season) {
      const leaf=buds[cursor++];
      const {joint,side,phase,metres}=leaf;
      const seed=joint.x*9.8+joint.z*17.4+joint.y*5.1;
      const last=feeds[Number(side>0)];
      // Whole whorls tend to share a species. The latest dose shapes
      // opening whorls on its own side, leaving older growth untouched.
      const pool=leaf.trailing ? trail : canopy;
      const reserved=random(phase*19.3)<.124;
      if(leaf.kind===undefined) {
        if(reserved) leaf.kind=Math.floor(random(phase+2)*species.length);
        else if(last>=0 && random(seed+17)<.43) leaf.kind=last;
        else leaf.kind=choose(pool,random(phase)<.82?seed:phase);
      }
      const kind=leaf.kind;
      if(reserved && first[kind]===null) waiting[kind].push(leaf);
      else batches[kind].add(leaf,reserved?first[kind]+metres/WAVE_SPEED:-100);
    }
    for(const b of batches) b.flush();
  }
  return {feed,refit,reveal};
}

const vertexShader=/* glsl */ `
  ${WINDOW_LIGHT}
  ${CROWN_LIGHT}
  ${HOME_VERTEX}
  ${BRUSH}
  ${GUST}
  ${VINE_SWAY}
  attribute vec3 joint,axis,across,tint;
  attribute vec4 bud, traits;
  uniform float season,homeReach,focus,response;
  uniform vec3 head,left,right;
  varying vec3 colour,spell,bladeN,eye;
  varying vec2 st;
  varying float sun;
  float sight(vec3 b) {
    if(b.z==10.) return 1.;
    vec3 line=b-head;
    float u=clamp(dot(joint-head,line)/max(.001,dot(line,line)),0.,1.);
    return smoothstep(.11,.24,length(joint-head-u*line));
  }
  void main() {
    float t=position.y,x=position.x,phase=bud.z,flex=bud.y;
    float age=min((season-bud.x)/.049,(time-traits.y)/.88);
    float reach=smoothstep(0.,.68,age);
    float spread=smoothstep(.12+.31*t,.81+.19*t,age);
    float breeze=windAt(joint,gustAt(joint));
    float arch=sin(3.14159*t),bias=2.*traits.z-1.;
    float wave=sin(time*(1.38+response)+phase+joint.x*3.8-2.1*t+min(0.,traits.w));
    float swayTip=(.008+.021*abs(breeze))*response*wave;
    vec3 up=cross(across,axis)*inversesqrt(dot(axis,axis));
    // The same bend and twist carry a frond's central spine and pinnae.
    // Keep the closed blade and every wind pose inside the fitted prism.
    float twist=bias*(.09+.13*t)+.09*wave*response;
    float width=mix(.047,abs(traits.w),spread);
    float bend=(.041+.027*bias)*arch+t*t*(swayTip-.049*response);
    float lateral=x*width+.029*arch*bias;
    float cupping=position.z*spread+.24*abs(x)*(1.-spread);
    float z=clamp(bend+cupping+x*twist*spread,-.139,.139);
    vec3 local=axis*t+across*lateral+up*z;
    float gap=.146+.17*homeReach;
    float lane=length(vec3(joint.xy-home.xy,max(0.,joint.z-.36)));
    float show=smoothstep(gap,gap+.096,lane)*smoothstep(.28,.56,distance(head,joint));
    show*=sight(left)*sight(right);
    vec3 p=joint+local*(reach*show);
    float rise=p.y-joint.y;
    p=sway(p,joint,flex,breeze);
    p.z+=flex*rise*breeze*.105;
    float slope=(.041+.027*bias)*3.14159*cos(3.14159*t)+2.*t*(swayTip-.049*response);
    bladeN=normalize(across*(normal.x-twist*normal.z)+axis*(normal.y-slope*normal.z)+up*normal.z);
    eye=head-p;
    st=uv;
    // In a cluster, the outer tips receive much more sky than the heel.
    sun=sunPatch(p,.66*wind+.36*breeze);
    colour=tint*windowLight(p)*(.36+.55*t+.27*arch);
    colour+=tint*afterglow*.11;
    vec3 dose=crownLight(bud.w,traits.x,.216*t+.087*abs(uv.x));
    float flush=(1.-smoothstep(.49,1.34,age))*reach;
    spell=(dose+vec3(.58,.84,.29)*flush*.42)*(1.-.72*focus);
    gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
  }`;

const fragmentShader=/* glsl */ `
  ${HOME_FRAGMENT}
  ${LAMINA}
  uniform float kind,gloss;
  varying vec3 colour,spell,bladeN,eye;
  varying vec2 st;
  varying float sun;
  void main() {
    if(inHomeView()) discard;
    vec3 detail=lamina(st,kind);
    vec3 V=normalize(eye);
    vec3 N=normalize(bladeN);
    if(dot(N,V)<0.) N=-N;
    vec3 L=${SUN_DIRECTION};
    float nl=dot(N,L);
    float edge=1.-clamp(dot(N,V),0.,1.);
    float through=max(0.,-nl);
    float sky=.5+.5*N.y;
    float vein=detail.g;
    float margin=smoothstep(.80,1.,abs(st.x))*sin(st.y*3.14159);
    float light=.29+.59*sun+.24*max(nl,0.);
    float wet=clamp(dot(N,normalize(V+L))+.10*(detail.b-.5),0.,1.);
    float shine=wet*wet;
    shine*=shine;
    shine*=shine;
    // Waxy highlights above, light filtering through thinner green
    // tissue below. Veins on the shadowed side stay slightly warmer.
    vec3 c=colour*(.47+1.11*detail.r)*light;
    c*=mix(vec3(.74,.84,1.08),vec3(1.09,1.06,.88),sky);
    c+=colour*vec3(1.52,1.14,.51)*through*(.28+.91*sun)*(.58+.86*detail.r);
    c+=vec3(.10,.126,.026)*margin*(.26+.85*sun);
    c+=vec3(.19,.208,.067)*vein*(.32+.69*sun+.33*through);
    c+=vec3(.72,.91,.82)*(.29*shine*shine+.066*edge*edge)*gloss*(.31+.69*sun);
    c+=spell*(.086+1.42*vein+.31*margin+.12*through);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;
