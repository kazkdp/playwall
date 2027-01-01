import {
  Color, Float32BufferAttribute, Vector3, ShaderMaterial, DoubleSide, TubeGeometry, CatmullRomCurve3,
  PlaneGeometry, IcosahedronGeometry,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ramp } from './chart.js';
import { mesh, painted, oval, stencil, finish, lathe } from './toys.js';

// One vertex-painted reef. The bend attribute lets just the kelp
// move in the current, leaving the seabed and rocks rigid.
export function garden(root,time,w,h){
  const pieces=[],tone=new Color(),tip=new Color(0xffed99);
  let seed=761;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function part(g,c,x,y,z,roll=0,sway=0){
    g=painted(g,c,x,y,z,roll);
    const attrs=g.attributes;
    const p=attrs.position,col=attrs.color;
    // Bake soft darkening into the roots.
    const bend=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const weight=Math.max(0,p.getY(i)-y);
      bend[i]=weight*sway;
      if(sway){
        const k=.42+.65*Math.min(1,weight*5);
        col.setXYZ(i,col.getX(i)*k,col.getY(i)*k,col.getZ(i)*k);
      }
    }
    g.setAttribute('bend',new Float32BufferAttribute(bend,1));
    pieces.push(g);
  }
  function rock(x,y,z,rx,ry,rz,c){
    const g=new IcosahedronGeometry(1,1);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),d=p.getZ(i);
      const swell=1+.096*Math.sin(6*a+3*d+x)*Math.cos(5*b+3*a+y)+.054*Math.cos(9*d-7*b);
      p.setXYZ(i,rx*(swell*a+.16*b),ry*swell*Math.sign(b)*Math.pow(Math.abs(b),.79),rz*swell*d);
    }
    g.computeVertexNormals();
    // IcosahedronGeometry is non-indexed. Supply indices before merging.
    g.setIndex(Array.from({length:p.count},(_,i)=>i));
    part(g,c,x,y,z);
  }
  function staghorn(x,y,z,k,c){
    const twig=(x0,y0,x1,y1,r)=>{
      const a=new Vector3(x0,y0,0),b=new Vector3(x1,y1,.044*k);
      const m=new Vector3((x0+x1)*.5+.04*k,(y0+y1)*.5,.025*k);
      part(new TubeGeometry(new CatmullRomCurve3([a,m,b ]),3,r,5),c,x,y,z);
      part(oval(r*1.14,r*1.35,r*1.14,6),tone.setHex(c).lerp(tip,.5),x+x1,y+y1,z+.044*k);
    };
    twig(0,0,0,k,.057*k);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const a=k*(.16+.24*j),b=s*k*(.46-.114*j);
        twig(0,a,b,a+.21*k,.043*k);
        twig(b,a+.21*k,b+s*.044*k,a+k*(.37+.09*random()),.034*k);
        twig(.62*b,a+.14*k,.57*b,a+.31*k,.028*k);
      }
    }
  }
  function leaf(x,y,z,k,c,angle){
    const g=new PlaneGeometry(1,1,2,10),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getY(i)+.5,v=p.getX(i);
      const width=Math.sin(u*Math.PI)**.6;
      p.setXYZ(i,k*(v*width*.22+.07*Math.sin(7*u)),k*u,
        k*(.08*Math.sin(3*u)-v*v*.23*width+.022*Math.sin(19*u)));
    }
    g.computeVertexNormals();part(g,c,x,y,z,angle,.098);
  }
  function sponge(x,y,z,k,c){
    const tube=lathe([[.12,0],[.14,.36],[.23,.84],[.22,.99],[.19,1.03],[.153,1],[.142,.89],[.13,.68],[0,.68]],11);
    const p=tube.attributes.position;
    const tilt=(random()-.5)*.86;
    tube.scale(k,k,k).rotateX(.32);
    part(tube,c,x,y,z,tilt);
    const col=tube.attributes.color;
    for(let i=0;i<p.count;i++){
      const j=i%9;
      if(j===4||j===3)col.setXYZ(i,1,.53,.19);
      if(j>=6)col.setXYZ(i,.12,.008,.08);
    }
  }
  // An eroded arch behind the swim lane and a series of increasingly
  // blue outcrops provide landmarks when the viewer looks around the pane.
  for(let i=0;i<12;i++){
    const a=Math.PI*i/11;
    const x=-.61+1.9*Math.cos(a),y=-1.13+2.27*Math.sin(a);
    rock(x,y,-4.85+.42*Math.sin(a),.54,.47,.51,0x11546a);
    if(i>3&&i<9&&i%2)staghorn(x,y+.20,-4.59,.34+random()*.4,0xea6062);
  }
  for(let i=0;i<18;i++){
    const x=(i-9)*1.18;
    rock(x,-2.65,-7.8-random(),1.2,1.1+random()*1.48,1.2,0x0d4564);
  }
  // Asymmetric shelves and distinct species instead of repeating a border.
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const z=-.35-.83*j;
      const k=Math.min(1.26,h/.86)*(.29-.156*z);
      const x=s*(w*(.46+.059*random())-.37*z);
      const y=-h*.53+.04*z+k*(.12+.47*random()+(j===3?.58:0));
      rock(x+s*.29*k,y-.64*k,z,k*.92,k*.94,k*.69,0x173356);
      rock(x,y-.29*k,z+.07*k,k*.74,k*.52,k*.62,0x116065);
      for(let i=0;i<6;i++){
        const r=k*(.21+random()*.28);
        const a=-s*.13+(random()-.5)*.48;
        const x0=x-s*k*(.49+.14*random()),y0=y+k*(.14-i*.12);
        part(oval(r,r*.16,.72*r,10),i%2?0xd43e82:0xb649a3,x0,y0,z+.22*k,a);
        part(oval(.96*r,r*.113,.71*r,10),i%2?0xff887b:0xffac56,x0,y0+.063*r,z+.22*k,a);
      }
      for(let i=0;i<5;i++){
        const t=i/4;
        leaf(x+s*(t-.21)*k,y-.02*k,z-.23*k,(.56+random()*.90)*k,
          [0x00ac89,0x01d4aa,0x32bb76][i%3],s*(.45-.89*t));
      }
      if((j+(s>0?1:0))%2===0)staghorn(x-s*.19*k,y,z+.28*k,k*(.86+random()*.42),j%2?0xff7041:0xfe4367);
      else for(let i=0;i<5;i++)
        sponge(x+(i-2)*.204*k,y,z+.29*k,k*(.46+.51*random()),i%2?0xfa7227:0xf54165);
      // Short, luminous anemones on the near ledge.
      if(j<4)for(let i=-4;i<=4;i++){
        const r=k*(.18+random()*.26),a=i*.27;
        const xx=x-s*.36*k,yy=y-.21*k,zz=z+.53*k;
        part(oval(k*.046,r,k*.044,7),0x5847af,xx,yy,zz,a);
        part(oval(.049*k,.047*k,.049*k,6),i%2?0x31fff6:0xffdeb2,xx-r*Math.sin(a),yy+r*Math.cos(a),zz);
      }
    }
  }
  // Five-armed sea stars and small banks of tumbled stones on the sand.
  const sand=(x,z)=>-h*.52-.04+.049*z+.049*Math.sin(4*x+3*z)+.029*Math.cos(5*z+1.6*x)
    +.12*ramp(Math.abs(x+.22*Math.sin(2*z)),.2,1);
  for(const s of [-1,1]){
    for(let j=0;j<18;j++){
      const z=-.48-2.15*random(),x=s*(.32*w-.35*z+.21*(random()-.5));
      const radius=.018+.055*random();
      part(oval(radius,.59*radius,.78*radius,6),j%2?0x2f949a:0x75bcad,x,sand(x,z),z);
    }
    const x=s*.29*w,z=s>0?-.90:-.51,y=sand(x,z)+.021;
    for(let j=0;j<5;j++){
      const a=j*Math.PI*.4;
      const arm=oval(.025,.019,.064,8).rotateY(a).rotateX(.39);
      part(arm,0xff6636,x+.049*Math.sin(a),y-.019*Math.cos(a),z+.045*Math.cos(a));
      part(oval(.009,.007,.01,6),0xffdf63,x+.038*Math.sin(a),y+.016-.014*Math.cos(a),z+.035*Math.cos(a));
    }
  }
  const geo=mergeGeometries(pieces);
  mesh(root,geo,new ShaderMaterial({
    side:DoubleSide,vertexColors:true,...stencil,uniforms:{time},
    vertexShader:`
      attribute float bend;
      uniform float time;
      varying vec3 tint;
      void main(){
        vec3 p=position;
        p.x+=bend*sin(time*1.46+p.y*6.+p.z*2.7+p.x*.8);
        vec3 n=normalize(normal);
        float sun=smoothstep(-.49,.97,dot(n,normalize(vec3(.31,.85,.4))));
        float depth=smoothstep(.32,6.85,-p.z);
        vec3 base=color*mix(vec3(.23,.24,.46),vec3(1.44,1.22,1.09),sun);
        float k=sin(19.*p.x+8.*p.y+time*.71)+cos(13.*p.z+11.*p.x-time*.84)+.6*sin(21.*p.y);
        base+=sun*vec3(.16,.34,.32)*.052/(.066+k*k);
        base+=pow(1.-abs(n.z),3.)*vec3(.022,.074,.091);
        vec3 haze=mix(vec3(.002,.057,.18),vec3(.006,.39,.56),smoothstep(-1.9,2.6,p.y));
        tint=mix(base,haze,depth*.87);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 tint;void main(){
      gl_FragColor=vec4(tint,1.);
      ${finish}
    }`,
  }));
}
