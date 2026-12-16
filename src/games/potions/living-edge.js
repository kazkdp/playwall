// A rounded bark return and the woody sockets for rooted foliage.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
} from '@iwsdk/core';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { homeSight } from './home-sight.js';
import { BLADE } from './vine-botany.js';
import { growOak } from './grotto-oak.js';
import { reliefField } from './grotto-relief.js';
import { undergrowth } from './grotto-ferns.js';
import { OAK, ORCHARD_SPILL } from './oak-material.js';
import { treeGarden } from './tree-garden.js';
import { WINDOW_LIGHT } from './lighting.js';

const {sin, cos, PI, min, max, ceil, abs} = Math;

function barkReturn(w,h,magic,xyz,uv,index) {
  const r=min(.05,min(w,h)*.08);
  const x=w/2-r,y=h/2-r;
  // Walk the four quarter turns and the straight lands in metres.
  const segments=[];
  let distance=0;
  function sample(px,py,nx,ny) {
    const prev=segments.at(-1);
    if (prev) distance+=Math.hypot(px-prev.px,py-prev.py);
    segments.push({px,py,nx,ny,d:distance});
  }
  for(let k=0;k<4;k++) {
    const cx=k===0||k===3 ? x : -x, cy=k<2 ? y : -y;
    for(let j=0;j<=8;j++) {
      const a=(k+j/8)*PI*.5;
      sample(cx+r*cos(a),cy+r*sin(a),cos(a),sin(a));
    }
    const dx=k%2 ? 0 : -2*cx, dy=k%2 ? -2*cy : 0;
    const n=ceil(Math.hypot(dx,dy)/.013);
    const {px,py,nx,ny}=segments.at(-1);
    for(let j=1;j<n;j++) sample(px+dx*j/n,py+dy*j/n,nx,ny);
  }
  sample(x+r,y,1,0);
  const length=distance;
  for (const [i,{px,py,nx,ny,d}] of segments.entries()) {
    const u=2*PI*d/length;
    const shift=.009*sin(Math.round(length*3)*u)+.004*cos(Math.round(length*8)*u);
    const span=.019+.005*sin(Math.round(length*5)*u+.8);
    // Recess the wood itself at the socket. At an oblique angle even
    // the rounded lip can otherwise sit in front of the resting ring.
    const gap=Math.hypot(px-magic.home.value.x,py-magic.home.value.y);
    const k=min(1,max(0,(gap-.107)/.115));
    const rim=k*k*(3-2*k);
    for(let j=0;j<=8;j++) {
      const v=j/8, a=PI*v;
      const out=shift*.62*rim-(span+.007)*cos(a)*(.55+.45*rim)-.016*(1-rim);
      const z=-.009+(.007+rim*(.059+.007*cos(17*u)))*sin(a);
      xyz.push(px+nx*out,py+ny*out,z);
      uv.push(d*1.64,v);
      const n=xyz.length/3-1;
      if(i && j) index.push(n-10,n-9,n,n-10,n,n-1);
    }
  }
  const tint=new Array(xyz.length).fill(1);
  return tint;
}

export function dressWindow(room,w,h,magic,bark,space,stone) {
  const grotto=!!stone;
  const xyz=[],uv=[],index=[];
  const tint=grotto ? [] : barkReturn(w,h,magic,xyz,uv,index);
  if(grotto) {
    growOak(w,h,space,xyz,uv,index,tint);
    magic.heartJoined.value=1;
  }
  // Keep structural faces separate, even when all surfaces share one draw.
  const contact=index.slice();
  const sockets=treeGarden(w,h,magic.home.value,space,xyz,uv,index,tint,grotto,contact);
  if(grotto) {
    const sample=reliefField(w,h,space,stone,xyz,contact,tint);
    undergrowth(w,h,space,sample,xyz,uv,index,tint);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setAttribute('pigment',new Float32BufferAttribute(tint,3));
  geo.setIndex(index);
  geo.userData.barkIndex=new Uint32Array(contact);
  if(grotto) geo.computeVertexNormals();
  const mat=new ShaderMaterial({
    side:DoubleSide,
    defines:grotto?{GROTTO:1}:{},
    uniforms:{...magic,bark:{value:bark}},
    vertexShader:`
      ${WINDOW_LIGHT}
      ${HOME_VERTEX}
      uniform vec3 head,left,right,veinCentre,veinLight;
      #ifdef GROTTO
        ${ORCHARD_SPILL}
        varying vec3 pos,face,eyeRay,reflected;
      #endif
      attribute vec3 pigment;
      varying vec2 st;
      varying vec3 tint;
      varying float show;
      float clearBottle(vec3 b) {
        if(b.z==10.) return 1.;
        vec3 line=position-head;
        float u=clamp(dot(b-head,line)/max(.001,dot(line,line)),0.,1.);
        return smoothstep(.055,.094,length(b-head-u*line));
      }
      void main(){
        show=clearBottle(left)*clearBottle(right);
        st=uv;
        #ifdef GROTTO
          pos=position;
          face=normal;
          eyeRay=-(modelViewMatrix*vec4(pos,1.)).xyz*mat3(modelViewMatrix);
          reflected=reflectedSap(pos);
          tint=pigment*windowLight(pos);
        #else
        vec3 d=position-veinCentre;
        tint=pigment*(windowLight(position)+veinLight*max(0.,1.-dot(d,d)*35.));
        #endif
        gl_Position=gardenProjection(modelViewMatrix*vec4(position,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform sampler2D bark;
      uniform float frost;
      ${BLADE}
      #ifdef GROTTO
        ${OAK}
      #endif
      varying vec2 st;
      varying vec3 tint;
      varying float show;
      void main(){
        vec3 c;
        if(st.y<0. && (show<.5 || inHomeView())) discard;
        #ifdef GROTTO
        vec3 n=normalize(face+vec3(.00001));
        if(dot(n,eyeRay)<0.) n=-n;
        c=st.y<0. ? understory(st,tint,n) : liveBark(st,tint,n);
        #else
        if(st.y<0.) {
          c=st.y< -2.5 ? tint : bladeColour(tint,vec2(st.x,-1.-st.y),frost);
        }else{
          vec2 barkUV=vec2(st.y*.32+.038*sin(st.x*9.),st.x);
          // Follow the length of the root and tuck the return into
          // the same deep shade as the baked outer arch.
          c=texture2D(bark,barkUV).rgb*(.074+.163*sin(st.y*3.14));
          float moss=smoothstep(.36,1.57,sin(st.x*13.+st.y)+.72*cos(st.x*29.-st.y*12.));
          c=mix(c,vec3(.039,.067,.012),.53*moss)*tint;
        }
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const edge=new Mesh(geo,mat);
  edge.name=grotto?'Grotto oak':'Tree limbs and ivy';
  room.add(edge);
  if(grotto && w<1.1) homeSight(room,magic)(edge);
  return {sockets,wood:geo,edge};
}
