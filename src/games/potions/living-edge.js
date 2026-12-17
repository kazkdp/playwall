// The playable procedural oak and the shared material for its replacement foliage.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
} from '@iwsdk/core';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { homeSight } from './home-sight.js';
import { bankOak, climbingLimb, MASTER_W, MASTER_H } from './bank-oak.js';
import { growOak } from './grotto-oak.js';
import { reliefField } from './grotto-relief.js';
import { undergrowth } from './grotto-ferns.js';
import { OAK, ORCHARD_SPILL } from './oak-material.js';
import { treeGarden } from './tree-garden.js';
import { WINDOW_LIGHT } from './lighting.js';

export function dressWindow(room,width,height,magic) {
  const w=MASTER_W,h=MASTER_H,space=null;
  const xyz=[],uv=[],index=[],tint=[];
  growOak(w,h,space,xyz,uv,index,tint);
  // Keep structural faces separate, even when all surfaces share one draw.
  const contact=index.slice();
  treeGarden(w,h,magic.home.value,space,xyz,uv,index,tint,contact);
  const sample=reliefField(w,h,xyz,contact,tint);
  undergrowth(w,h,space,sample,xyz,uv,index,tint);
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setAttribute('pigment',new Float32BufferAttribute(tint,3));
  geo.setIndex(index);
  geo.userData.barkIndex=new Uint32Array(contact);
  geo.computeVertexNormals();
  bankOak(width,height).place(geo);
  const mat=new ShaderMaterial({
    side:DoubleSide,
    uniforms:{...magic},
    vertexShader:`
      ${WINDOW_LIGHT}
      ${HOME_VERTEX}
      uniform vec3 head,left,right;
      ${ORCHARD_SPILL}
      varying vec3 pos,face,eyeRay,reflected;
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
        pos=position;
        face=normal;
        // Move only the distal half of each lobed blade. Stalks keep
        // their attachment even while the canopy catches a breeze.
        if(st.y<=-1. && st.y>=-2.) {
          float tip=smoothstep(.38,1.,-st.y-1.);
          float sweep=wind*1.11+pos.x*6.+pos.z*3.;
          float gust=sin(sweep)+.38*sin(2.31*sweep+pos.y*12.);
          pos+=tip*vec3(.0034*gust,.0023*cos(sweep+tip),.0031*gust*st.x);
        }
        eyeRay=-(modelViewMatrix*vec4(pos,1.)).xyz*mat3(modelViewMatrix);
        reflected=reflectedSap(pos);
        tint=pigment*windowLight(pos);
        gl_Position=gardenProjection(modelViewMatrix*vec4(pos,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform float frost;
      ${OAK}
      varying vec2 st;
      varying vec3 tint;
      varying float show;
      void main(){
        vec3 c;
        if(st.y<0. && (show<.5 || inHomeView())) discard;
        vec3 n=normalize(face+vec3(.00001));
        if(dot(n,eyeRay)<0.) n=-n;
        c=st.y<0. ? understory(st,tint,n) : liveBark(st,tint,n);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const edge=new Mesh(geo,mat);
  edge.name='Procedural oak';
  const limb=new Mesh(climbingLimb(width,height),mat);
  limb.name='Climbing oak limb';
  room.add(edge,limb);
  homeSight(room,magic)(edge);
  return {wood:geo,edge};
}
