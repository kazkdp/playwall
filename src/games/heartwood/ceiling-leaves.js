// The spreading crown reuses one folded oak blade. Its fans grow from
// actual stem rings and never need a new mesh when a rack is cleared.
import {
  Box3, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, ShaderMaterial, Sphere, Vector3,
} from 'three';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { CROWN_LIGHT, WINDOW_LIGHT } from './lighting.js';
import { crownDistance } from './crown.js';
import { BRUSH } from './proximity.js';
import { GUST, VINE_SWAY } from './breeze.js';

const {min,max,abs,sin,cos,PI}=Math;
const palette=[0x709f32,0x288059,0x538f36,0x87ac30,0x357641,0xa1ba39,0x468947];

// Width along the midrib in units of the full leaf length. The narrow
// heel is the petiole. Three rounded lobes cast a silhouette in either eye.
const profile=[
  [0,.009],[.11,.013],[.15,.17],[.22,.25],[.29,.223],[.33,.12],
  [.39,.287],[.46,.336],[.53,.298],[.58,.155],
  [.65,.268],[.72,.291],[.78,.21],[.81,.106],
  [.86,.166],[.93,.128],[.983,.055],[1,0],
];

// Long folded blades on the pendant sprays can be read from the side.
const pendant=[
  [0,.012],[.1,.016],[.18,.14],[.33,.244],[.50,.223],
  [.67,.175],[.78,.13],[.92,.057],[1,0],
];

export function ceilingLeaves(stems,h,space,home,fruitDistance) {
  const blades=[],head=(space?.floorY??-1.4)+2.13;
  const ceiling=space?.ceilY??1.2;
  const scan=space?.scanned;
  const low=ceiling<head+.27 || (scan && space.z1<.81);
  for(const stem of stems) {
    const {kind,curve,rings,side,seed}=stem;
    if(kind==='drop') continue;
    const sweep=kind==='sweep',arm=kind==='arm',small=kind==='fan',wing=kind==='wing';
    const arch=kind==='arch';
    const count=arch ? min(24,Math.ceil(curve.getLength()/.18)) : sweep ? min(10,Math.ceil(curve.getLength()/.15)+1) :
      small ? 2 : wing ? 3 : arm ? 7 : kind==='crest' ? 6 : 4;
    const first=stem.parent ? 1 : Math.ceil(rings*.26);
    for(let j=0;j<count;j++) {
      const shift=j>0 && j<count-1 ? .31*sin(seed+2.11*j) : 0;
      const t=Math.round(first+(rings-first)*(j+shift)/(count-1))/rings;
      const joint=curve.getPointAt(t);
      // Keep fans above the two reveal lights. Use only
      // rings beyond the fitted section and above the back row of glass.
      if(joint.y<h*.5+.032) continue;
      const flex=stem.flex(t),margin=.009+.062*flex;
      const available=(min(fruitDistance(joint)-.076,joint.distanceTo(home)-.18)-margin)/1.10;
      const phase=seed+j*2.39;
      const metres=crownDistance(stem,t);
      const size=(arch?.27:sweep?.248:small?.143:arm?.213:.184)*(.92+.26*cos(phase*3));
      const number=arch?6:small?3:wing?4:sweep || arm || low ? 5 : 4;
      for(let k=0;k<number;k++) {
        // Stagger the fans around the axis. Let the lower lip hang
        // deeper while the back pair spread out almost horizontally.
        const id=seed*13+17*j+k,angle=phase+k*2*PI/number+.19*sin(id);
        const fall=.26+.53*(.5+.5*sin(id*1.57))+.22*t;
        const axis=low && joint.z<.23
          ? new Vector3(cos(angle),-.37-.46*sin(angle),.13+.12*cos(id))
          : new Vector3(cos(angle),low ? -.32*fall : -fall,sin(angle));
        axis.normalize();
        const across=new Vector3(.13,-.79,.62).cross(axis).normalize()
          .applyAxisAngle(axis,.57*sin(id*4));
        const up=new Vector3().crossVectors(axis,across);
        // Cover the entire unfurl, including the folded edge, the
        // curling tip and the two-hand brush. Shorten the whole blade.
        let length=min(available,size*(.94+.17*sin(id*1.7)));
        function limit(gap,a,b,c) {
          length=min(length,(gap-margin)/(max(0,a)+.37*abs(b)+.15*abs(c)+.001));
        }
        limit(ceiling-joint.y,axis.y,across.y,up.y);
        if(scan) {
          limit(space.x1-joint.x,axis.x,across.x,up.x);
          limit(joint.x-space.x0,-axis.x,across.x,up.x);
          limit(space.z1-joint.z,axis.z,across.z,up.z);
        }
        limit(joint.z,-axis.z,across.z,up.z);
        const floor=h*.5+.012;
        if(joint.y<head+margin+.04 && joint.z<.23) {
          limit(.23-joint.z,axis.z,across.z,up.z);
          limit(joint.y-floor,-axis.y,across.y,up.y);
        } else {
          limit(joint.y-max(floor,head),-axis.y,across.y,up.y);
        }
        if(length<.044) continue;
        const tint=new Color(palette[id%palette.length]);
        tint.multiplyScalar((1.17-.48*fall)*(.92+.23*cos(phase))*(small?.88:1));
        const start=stem.start(t)+.018+.006*k;
        blades.push({joint,axis:axis.multiplyScalar(length),across:across.multiplyScalar(length),
          tint,start,flex,phase:angle,side,metres});
      }
    }
  }
  return blades.sort((a,b)=>a.start-b.start);
}

export function plantCeiling(room,stems,h,space,magic,fruitDistance,trailing) {
  const leaves=ceilingLeaves(stems,h,space,magic.home.value,fruitDistance);
  const fans=plantBlades(room,magic,leaves,'Overhead oak leaves');
  const falls=plantBlades(room,magic,trailing,'Trailing willow leaves',pendant);
  return ()=>{ fans?.(); falls?.(); };
}

export function plantBlades(room,magic,leaves,name,outline=profile) {
  if(!leaves.length) return;
  const geometry=new InstancedBufferGeometry();
  const vertices=[],indices=[];
  for(const [t,width] of outline) for(let s=-1;s<=1;s++) {
    const i=vertices.length/3;
    vertices.push(s*width,t,s);
    if(t && s>-1) indices.push(i-4,i-3,i,i-4,i,i-1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  const bounds=new Box3(),starts=[];
  for(const {joint,start} of leaves) {
    bounds.expandByPoint(joint);
    starts.push(start);
  }
  geometry.boundingBox=bounds.expandByScalar(.45);
  geometry.boundingSphere=bounds.getBoundingSphere(new Sphere());
  for(const key of ['joint','axis','across','tint']) {
    const data=new Float32Array(3*leaves.length);
    leaves.forEach((l,i)=>l[key].toArray(data,3*i));
    geometry.setAttribute(key,new InstancedBufferAttribute(data,3));
  }
  const params=leaves.flatMap(({start,flex,phase,side})=>[start,flex,phase,side]);
  geometry.setAttribute('bud',new InstancedBufferAttribute(new Float32Array(params),4));
  geometry.setAttribute('metres',new InstancedBufferAttribute(Float32Array.from(leaves,l=>l.metres),1));
  const mesh=new Mesh(geometry,new ShaderMaterial({
    uniforms:magic,side:DoubleSide,vertexShader,fragmentShader,
  }));
  mesh.name=name;
  room.add(mesh);
  geometry.instanceCount=0;
  return ()=>{
    while(geometry.instanceCount<starts.length && starts[geometry.instanceCount]<=magic.season.value) {
      geometry.instanceCount++;
    }
    mesh.visible=geometry.instanceCount>0;
  };
}

const vertexShader=/* glsl */ `
  ${WINDOW_LIGHT}
  ${CROWN_LIGHT}
  ${HOME_VERTEX}
  ${BRUSH}
  ${GUST}
  attribute vec3 joint,axis,across,tint;
  attribute vec4 bud;
  uniform float season,homeReach,focus;
  ${VINE_SWAY}
  uniform vec3 head,left,right;
  attribute float metres;
  varying vec3 colour,glint;
  varying vec2 st;
  float sight(vec3 b,vec3 p) {
    if(b.z==10.) return 1.;
    vec3 line=b-head;
    float u=clamp(dot(p-head,line)/max(.001,dot(line,line)),0.,1.);
    return smoothstep(.11,.24,length(p-head-u*line));
  }
  void main() {
    float t=position.y,s=position.z;
    st=vec2(s,t);
    float flex=bud.y,phase=bud.z;
    float age=(season-bud.x)/.049;
    float stretch=smoothstep(0.,.66,age);
    float spread=smoothstep(.13+.29*t,.83+.17*t,age);
    float breeze=windAt(joint,gustAt(joint));
    float flutter=sin(time*2.33+phase+joint.x*4.+t);
    vec3 normal=cross(axis,across)*inversesqrt(dot(axis,axis));
    float arch=sin(3.14159*t);
    float curl=.065*arch-.19*abs(position.x)*spread
              +.105*abs(position.x)*(1.-spread)+.024*t*t*breeze*flutter;
    vec3 local=axis*t+across*position.x*mix(.06,1.,spread)+normal*curl;
    float gap=.146+.17*homeReach;
    float lane=length(vec3(joint.xy-home.xy,max(0.,joint.z-.36)));
    float show=smoothstep(gap,gap+.096,lane)*smoothstep(.28,.56,distance(head,joint));
    show*=sight(left,joint)*sight(right,joint);
    vec3 p=joint+local*(stretch*show);
    float rise=p.y-joint.y;
    p=sway(p,joint,flex,breeze);
    p.z+=flex*rise*breeze*.105;
    vec3 spell=crownLight(bud.w,metres,.17*t+.053*abs(s));
    float lit=.5+.5*sin(phase+joint.x*5.+joint.z*4.);
    float edge=smoothstep(.51,1.,t);
    colour=tint*windowLight(joint)*(.24+.70*t+.13*arch+.11*s*bud.w);
    colour*=mix(vec3(.43,.74,1.04),vec3(1.34,1.15,.61),lit);
    float gold=(1.-smoothstep(.41,1.28,age))*stretch;
    float flicker=smoothstep(.67,.99,sin(.92*time+phase+3.*joint.z));
    glint=(spell*.78+vec3(1.,.65,.14)*(.42*gold+.19*flicker*edge))*(1.-.74*focus);
    colour+=afterglow*tint*.12+throughLeaf(joint,head,spell)*tint;
    gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
  }`;

const fragmentShader=/* glsl */ `
  ${HOME_FRAGMENT}
  varying vec2 st;
  varying vec3 colour,glint;
  void main() {
    if(inHomeView()) discard;
    float s=abs(st.x),t=st.y;
    float d=fwidth(st.x);
    float mid=(1.-smoothstep(.015,.051+d,s))*min(1.,.13/max(.001,d));
    float rib=t*4.12-.52*s+.09*s*s;
    float fine=1.-smoothstep(.13,.5,fwidth(rib));
    float veins=(1.-smoothstep(.02,.122,abs(fract(rib)-.5)))*(1.-s)*fine;
    float rim=smoothstep(.77,.99,s);
    float filament=mid*(1.-.55*t)+.53*veins+.35*rim*t;
    vec3 leaf=colour*(.86+.14*sin(3.14159*t)+.14*rim);
    leaf+=vec3(.095,.119,.019)*filament;
    leaf+=glint*(.095+1.29*filament+smoothstep(.84,1.,t));
    gl_FragColor=vec4(leaf,1.);
    #include <colorspace_fragment>
  }`;
