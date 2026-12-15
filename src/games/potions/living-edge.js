// A climbing stem runs along the lip of the window in the room. Give it
// the same late cutout pass as a foreground prop so it can cross the trim.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
} from '@iwsdk/core';
import { WINDOW_LIGHT } from './lighting.js';

const {sin, cos, PI, min, max, ceil, abs} = Math;

export function dressWindow(room,w,h,magic,bark,atlas) {
  const xyz=[],uv=[],index=[];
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
    const shift=.004*sin(Math.round(length*3)*u)+.002*cos(Math.round(length*8)*u)-.003;
    const span=.010+.003*sin(Math.round(length*5)*u+.8);
    // Return the inner face to the wall plane. A floating strip alone
    // leaves a slit of passthrough above the bough when seen from below.
    for(let j=0;j<=5;j++) {
      const v=max(0,j-1)*.25, out=j===0 ? -.019 : shift+span*(2*v-1);
      xyz.push(px+nx*out,py+ny*out,j===0 ? .002 : .074+.005*sin(PI*v));
      uv.push(d*2.5,j===0 ? .38 : v);
      const a=xyz.length/3-1;
      if(i && j) index.push(a-7,a-6,a,a-7,a,a-1);
    }
  }
  // Clumps break up long straight runs. Leave the gems, Home and the
  // space in front of the lowest shelf clear of foreground foliage.
  for(let i=0;i<segments.length;i+=5) {
    const {px,py}=segments[i];
    if(abs(px)<(py>0 ? .145 : .28) || Math.hypot(px-magic.home.value.x,py-magic.home.value.y)<.17) continue;
    if(sin(i*1.33)+cos(i*.19)<-.39) continue;
    const size=.054+.025*(1+sin(i*4.8));
    const a=.75*sin(i*3.6);
    for(let j=0;j<=2;j++) for(let k=0;k<=2;k++) {
      const u=k*.5,v=j*.5, dx=(u-.5)*size,dy=(v-.5)*size;
      xyz.push(px+dx*cos(a)-dy*sin(a),py+dx*sin(a)+dy*cos(a),.081+.007*sin(PI*u)*sin(PI*v));
      uv.push(.01+.48*u,-1.51-.48*v);
      const p=xyz.length/3-1;
      if(j && k) index.push(p-4,p-3,p,p-4,p,p-1);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  const mat=new ShaderMaterial({
    transparent:true,side:DoubleSide,forceSinglePass:true,depthWrite:false,
    uniforms:{...magic,bark:{value:bark},ivy:{value:atlas}},
    vertexShader:`
      ${WINDOW_LIGHT}
      uniform vec3 head,left,right;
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
        tint=windowLight(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D bark,ivy;
      varying vec2 st;
      varying vec3 tint;
      varying float show;
      void main(){
        vec3 c;
        if(st.y<0.){
          vec4 leaf=texture2D(ivy,vec2(st.x,-1.-st.y));
          if(leaf.a<.49) discard;
          c=leaf.rgb;
        }else{
          c=texture2D(bark,st*vec2(1.,.09)).rgb*(.42+.68*sin(st.y*3.14));
          c=mix(c,vec3(.12,.23,.026),.23+.17*sin(st.x*17.+st.y*4.));
        }
        gl_FragColor=vec4(c*tint,show);
        #include <colorspace_fragment>
      }`,
  });
  const edge=new Mesh(geo,mat);
  edge.name='Ivy on the window lip';
  edge.renderOrder=21;
  room.add(edge);
}
