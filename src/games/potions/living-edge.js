// A rounded bark return and the woody sockets for rooted foliage.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
} from '@iwsdk/core';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { WINDOW_LIGHT } from './lighting.js';

const {sin, cos, PI, min, max, ceil, abs} = Math;

// Keep the painted highlights below the glass highlights. Shoulder the
// hottest yellows together and let the shaded undersides read in stereo.
export const SPRAY = /* glsl */ `
  vec3 sprayColour(vec3 c) {
    float hot=max(c.r,max(c.g,c.b));
    c*=vec3(.90,1.,1.07)/(1.+.42*max(0.,hot-.24));
    return gl_FrontFacing ? c : c*vec3(.69,.83,.77)+vec3(.005,.011,.004);
  }
`;

export function dressWindow(room,w,h,magic,bark,atlas,cards) {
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
      if(j===4) segments[i].seat={x:px+nx*out,y:py+ny*out,z};
      xyz.push(px+nx*out,py+ny*out,z);
      uv.push(d*1.64,v);
      const n=xyz.length/3-1;
      if(i && j) index.push(n-10,n-9,n,n-10,n,n-1);
    }
  }
  // Each stem starts inside a small burl. Its back extends into the tree.
  for(const {x,y,z,size} of cards) {
    const r=min(.024,size*.21);
    for(let j=0;j<=5;j++) for(let k=0;k<=8;k++) {
      const a=2*PI*k/8, v=j/5;
      const width=r*(.91+.12*sin(3*a+x*50))*sin(v*PI);
      xyz.push(x+width*cos(a),y+.83*width*sin(a),-.012+(z+.026)*v);
      uv.push(x*1.6+k*.018,.09+.62*v);
      const n=xyz.length/3-1;
      if(j && k) index.push(n-10,n-9,n,n-10,n,n-1);
    }
  }
  // Clumps break up long straight runs. Leave the gems, Home and the
  // space in front of the lowest shelf clear of foreground foliage.
  for(let i=0;i<segments.length;i+=5) {
    const {px,py,seat}=segments[i];
    if(abs(px)<(py>0 ? .145 : .28) || Math.hypot(px-magic.home.value.x,py-magic.home.value.y)<.17) continue;
    if(sin(i*1.33)+cos(i*.19)<-.39) continue;
    const size=.054+.025*(1+sin(i*4.8));
    const a=.92*sin(i*3.6)+(py>0 ? PI : 0);
    const flip=sin(i*4.32)<0;
    for(let j=0;j<=3;j++) for(let k=0;k<=2;k++) {
      const u=k*.5,v=[0,.16,.55,1][j], dx=(u-.5)*size*(j===0?.45:1),dy=(v-.021)*size;
      const z=seat.z-.007+.025*v+.011*sin(PI*u)*sin(PI*v);
      xyz.push(seat.x+dx*cos(a)-dy*sin(a),seat.y+dx*sin(a)+dy*cos(a),z);
      uv.push(.009+.48*(flip?1-u:u),-1.509-.48*v);
      const p=xyz.length/3-1;
      if(j && k) index.push(p-4,p-3,p,p-4,p,p-1);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  const mat=new ShaderMaterial({
    side:DoubleSide,
    uniforms:{...magic,bark:{value:bark},ivy:{value:atlas}},
    vertexShader:`
      ${WINDOW_LIGHT}
      ${HOME_VERTEX}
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
        gl_Position=gardenProjection(modelViewMatrix*vec4(position,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform sampler2D bark,ivy;
      ${SPRAY}
      varying vec2 st;
      varying vec3 tint;
      varying float show;
      void main(){
        vec3 c;
        if(st.y<0.){
          vec4 leaf=texture2D(ivy,vec2(st.x,-1.-st.y));
          if(leaf.a<.49 || show<.5 || inHomeView()) discard;
          c=sprayColour(leaf.rgb)*(.45+.38*smoothstep(.0,.32,-1.51-st.y));
        }else{
          vec2 barkUV=vec2(st.y*.32+.038*sin(st.x*9.),st.x);
          // Follow the length of the root and tuck the return into
          // the same deep shade as the baked outer arch.
          c=texture2D(bark,barkUV).rgb*(.074+.163*sin(st.y*3.14));
          float moss=smoothstep(.36,1.57,sin(st.x*13.+st.y)+.72*cos(st.x*29.-st.y*12.));
          c=mix(c,vec3(.039,.067,.012),.53*moss);
        }
        gl_FragColor=vec4(c*tint,1.);
        #include <colorspace_fragment>
      }`,
  });
  const edge=new Mesh(geo,mat);
  edge.name='Ivy on the window lip';
  room.add(edge);
}
