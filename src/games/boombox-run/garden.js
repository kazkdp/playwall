import {
  Color, Float32BufferAttribute, Vector3, ShaderMaterial, DoubleSide, TubeGeometry, CatmullRomCurve3,
  PlaneGeometry, IcosahedronGeometry, BoxGeometry, CylinderGeometry,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ramp } from './chart.js';
import { mesh, painted, oval, stencil, finish, lathe } from './toys.js';

// One vertex-painted reef. The bend attribute lets just the kelp
// move in the current, leaving the seabed and rocks rigid.
export function garden(root,time,w,h,journey,passage,glow,drive){
  const pieces=[],tone=new Color(),tip=new Color(0xffed99);
  let seed=761,layer=0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function part(g,c,x,y,z,roll=0,sway=0){
    g=painted(g,c,x,y,z,roll);
    const attrs=g.attributes;
    const p=attrs.position,col=attrs.color;
    // Bake soft darkening into the roots.
    const bend=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const weight=Math.abs(p.getY(i)-y);
      bend[i]=weight*sway;
      if(sway){
        const k=.28+.69*Math.min(1,weight*5);
        col.setXYZ(i,col.getX(i)*k,col.getY(i)*k,col.getZ(i)*k);
      }
    }
    g.setAttribute('bend',new Float32BufferAttribute(bend,1));
    g.setAttribute('layer',new Float32BufferAttribute(new Float32Array(p.count).fill(layer),1));
    pieces.push(g);
    return g;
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
  // Scalloped table coral. A fluted living lip curls over the darker shelf.
  function plate(x,y,z,k,tilt,c){
    const g=lathe([[0,-.08],[.63,-.025],[1,.049],[.976,.107],[.86,.112],[.46,.039],[0,.024]],24);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getZ(i),p.getX(i)),r=1+.11*Math.cos(5*a+y*8)+.067*Math.sin(3*a+x);
      p.setXYZ(i,p.getX(i)*r,p.getY(i)+.081*Math.sin(5*a+x)*Math.hypot(p.getX(i),p.getZ(i)),p.getZ(i)*r*.76);
    }
    g.computeVertexNormals();
    const col=part(g.scale(k,k,k).rotateX(.23),c,x,y,z,tilt).attributes.color;
    for(let i=0;i<p.count;i++){
      if(i%7===3)col.setXYZ(i,1,.73,.29);
      if(i%7===0||i%7===1)col.setXYZ(i,.23,.021,.092);
    }
  }
  // A broken mast leaning over a half-buried hull. The high, ragged stern
  // comes through the haze as the arch passes to port during the swim.
  layer=2;
  function timber(x,y,w,h,a=0,z=0,c=0x123b50){
    part(new BoxGeometry(w,h,.11),c,x+3.32,y-1.24,-6.35+z,a-.19);
  }
  for(let i=0;i<15;i++){
    const u=i/14-.5;
    timber(3*u,1.5*u*u-.54*u-.25,.24,.72+.43*u,-u*.88,.23*Math.sin(3*u));
  }
  timber(.04,.062,2.8,.091);
  timber(-1.14,.48,1,.3);timber(-1.18,.72,.94,.084);
  timber(-.39,.96,.081,2.44);timber(-.24,1.78,1.29,.073,.06);
  timber(.66,.46,.071,1.44,-.39);timber(.91,.95,.85,.07,-.14);
  timber(-.84,1.09,.021,2.5,-.39);timber(.65,1.01,.019,2.57,.89);
  timber(1.53,.26,1.01,.069,.52);
  for(let i=0;i<7;i++)timber(-.81+.176*i,1.59-.019*i,.18,.23+random()*.32,.06,-.06,0x376778);
  for(let i=0;i<5;i++)part(new CylinderGeometry(.046,.046,.12,8).rotateX(Math.PI/2),
    0x67abba,2.46+i*.39,-1.24-i*.069,-6.05);
  rock(3.38,-2.12,-6.39,2.28,.81,1.27,0x164962);
  // Eroded basalt, offset pillars, a deep notch, and fronds hanging down
  // into the light. A single contiguous silhouette leaves the lane open.
  layer=1;
  for(let i=0;i<15;i++){
    const a=Math.PI*i/14;
    const x=-1.24+1.77*Math.cos(a),y=-1.33+2.53*Math.sin(a)+.29*Math.cos(a);
    const k=.305+.21*Math.pow(Math.cos(a),2)+.12*random();
    rock(x,y,-4.39+.29*Math.sin(a),k*1.22,k,k*1.29,i%2?0x166271:0x104665);
    if(i===4||i===10)staghorn(x,y+.23,-4.23,.57,0xf16a61);
    if(i>6&&i<12){
      for(let j=0;j<3;j++)leaf(x+.14*j,y-.23,-4.1,.22+.57*random(),0x13716b,Math.PI-.15+random()*.36);
    }
  }
  rock(-3.54,-.47,-4.68,1.45,1.93,1.24,0x193e61);
  rock(.57,-1.43,-4.57,1.08,1.11,.96,0x194359);
  layer=0;
  for(let i=0;i<18;i++){
    const x=(i-9)*1.18;
    rock(x,-3.38,-8.4-random(),1.2,1.41+random()*1.62,1.2,0x0d4564);
  }

  // Distinct clusters rather than a mirrored row. A close sponge garden,
  // an outcrop of scroll coral, an overhanging grove and a distant sea fan.
  const unit=Math.min(1.23,Math.max(.68,h/.98));
  function outcrop(side,depth,offset,rise,size,species){
    const x=side*(.436*w+offset),y=-h*.51+unit*rise,z=-depth,k=size*unit;
    rock(x+side*.28*k,y-.74*k,z-.14*k,1.04*k,1.02*k,.71*k,0x143554);
    rock(x,y-.32*k,z,.79*k,.59*k,.64*k,0x146171);
    rock(x-side*.42*k,y-.57*k,z+.28*k,.47*k,.33*k,.41*k,0x137976);
    for(let j=0;j<8;j++){
      const a=j/7;
      leaf(x+side*(a-.39)*k,y-.01*k,z-.24*k,(.51+random()*1.06)*k,
        [0x089c95,0x17b89b,0x43c789,0x137f94][j%4],side*(.5-.97*a));
    }
    if(species==='fan'||species==='shelf'){
      staghorn(x-side*.19*k,y,z+.24*k,k*(species==='fan'?1.07:.68),species==='fan'?0xff5264:0xff9756);
      for(let j=0;j<6;j++)plate(x-side*(.41+.09*random())*k,y+k*(.13-.117*j),z+.46*k,
        k*(.21+random()*.29),side*(.10-random()*.39),j%2?0xfb636b:0xff9233);
    }else{
      for(let j=0;j<7;j++){
        const a=j/6;
        sponge(x+side*(a-.51)*k,y-.07*k,z+.25*k,k*(.45+.78*random()),j%2?0xf44964:0xff823a);
      }
    }
    if(depth>2)return;
    const xx=x-side*.36*k,yy=y-.27*k,zz=z+.59*k;
    for(let j=-6;j<=6;j++){
      const r=k*(.15+random()*.25),a=j*.21;
      part(oval(k*.04,r,k*.039,6),0x6a43c3,xx,yy,zz,a);
      part(oval(.048*k,.048*k,.048*k,6),j%2?0x45ffe4:0xffcb97,xx-r*Math.sin(a),yy+r*Math.cos(a),zz);
    }
  }
  outcrop(-1,.51,.03,.045,.35,'sponge');
  outcrop(-1,1.43,.57,.29,.51,'fan');
  outcrop(-1,2.94,.94,.14,.93,'shelf');
  outcrop(1,.72,.13,.24,.49,'shelf');
  outcrop(1,1.98,.81,.09,.62,'sponge');
  outcrop(1,3.15,2.15,.38,.79,'sponge');
  // A few small curls at the edge of the upper-left canopy.
  for(let i=0;i<9;i++){
    const x=-.51*w-i*.09;
    rock(x,h*.90,-1.15,.22,.19,.27,0x125775);
    leaf(x,h*.82,-1.09,.15+.29*random(),i%2?0x1bbe9a:0x098e83,3.3+.33*random());
  }
  // Crevice in the right shelf. A tiny hermit crab peers out behind the lip.
  const cx=.395*w,cy=-h*.51+.13*unit,cz=-.36;
  part(oval(.061,.044,.045,10),0xe65032,cx,cy,cz);
  part(oval(.044,.057,.052,10),0xf5a349,cx+.024,cy+.024,cz-.034);
  for(const s of [-1,1]){
    part(oval(.024,.023,.025,8),0xfe6347,cx+s*.071,cy-.007,cz+.02);
    part(oval(.013,.027,.013,8),0xffc561,cx+s*.021,cy+.037,cz+.019);
    part(oval(.012,.015,.013,8),0x101e41,cx+s*.021,cy+.053,cz+.027);
    part(oval(.004,.004,.004,6),0xffffff,cx+s*.02,cy+.061,cz+.036);
  }
  // Five-armed sea stars and small banks of tumbled stones on the sand.
  const sand=(x,z)=>-h*.52-.04+.049*z+.049*Math.sin(4*x+3*z)+.029*Math.cos(5*z+1.6*x)
    +.12*ramp(Math.abs(x+.22*Math.sin(2*z)),.2,1);
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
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
    side:DoubleSide,vertexColors:true,...stencil,uniforms:{time,journey,passage,glow,drive},
    vertexShader:`
      attribute float bend,layer;
      uniform float time,journey,passage,drive;
      uniform vec2 glow;
      varying vec3 tint;
      void main(){
        vec3 p=position;
        if(layer>.5){
          float arch=1.-step(1.5,layer);
          p.x-=journey*mix(1.15,1.96,arch);
          p.z+=journey*mix(.59,.82,arch);
        }
        if(layer<.5){
          float nearLayer=1.-smoothstep(.5,4.,-p.z);
          p.x*=1.+passage*.19+.1*drive*nearLayer*sin(time*1.59+p.z);
          p.y+=.066*drive*nearLayer*sin(time*1.43+p.x);
          p.z-=.21*drive*nearLayer*(1.+sin(time*1.43+p.x));
        }
        p.x+=bend*sin(time*1.46+p.y*6.+p.z*2.7+p.x*.8);
        vec3 n=normalize(normal);
        float sun=smoothstep(-.49,.97,dot(n,normalize(vec3(.31,.85,.4))));
        float depth=smoothstep(.32,6.85,-p.z);
        vec3 base=color*mix(vec3(.23,.24,.46),vec3(1.44,1.22,1.09),sun);
        float k=sin(19.*p.x+8.*p.y+time*.71)+cos(13.*p.z+11.*p.x-time*.84)+.6*sin(21.*p.y);
        base+=sun*vec3(.16,.34,.32)*.052/(.066+k*k);
        base+=pow(1.-abs(n.z),3.)*vec3(.022,.074,.091);
        vec3 haze=mix(vec3(.002,.057,.18),vec3(.006,.39,.56),smoothstep(-1.9,2.6,p.y));
        float shaft=.5+.5*sin(3.*p.x-1.3*p.y+time*.21);
        base*=.79+.22*shaft+.086*sin(4.*p.x+3.*p.z);
        float fog=depth*.75;
        if(layer>1.5)fog=mix(.98,.40,smoothstep(.48,1.66,journey));
        tint=mix(base,haze,fog)*mix(vec3(1.),vec3(.17,.36,.61),passage);
        float pulse=mix(glow.x,glow.y,smoothstep(-.23,.23,p.x));
        float tip=smoothstep(.35,.92,max(color.r,color.g));
        tint+=tip*(pulse+.19*passage)*mix(vec3(.19,1.,.79),vec3(1.,.17,.52),color.r)
          *(.66+.34*sin(9.*p.y-7.*time+5.*p.x));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 tint;void main(){
      gl_FragColor=vec4(tint,1.);
      ${finish}
    }`,
  }));
}
