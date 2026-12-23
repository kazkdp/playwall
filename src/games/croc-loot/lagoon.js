import { AlwaysStencilFunc, DoubleSide, EqualStencilFunc, Mesh, MeshBasicMaterial,
  PlaneGeometry, ReplaceStencilOp, ShaderMaterial, Shape, ShapeGeometry } from '@iwsdk/core';
import { carve, PI,TAU,brass,bronze,honey,LEAF,surface } from './craft.js';

function windowMask(parent,w,h) {
  const x=w/2-.004,y=h/2-.004,r=.03, outline=new Shape();
  outline.moveTo(x-r,-y); outline.quadraticCurveTo(x,-y,x,-y+r);
  outline.lineTo(x,y-r); outline.quadraticCurveTo(x,y,x-r,y);
  outline.lineTo(-x+r,y); outline.quadraticCurveTo(-x,y,-x,y-r);
  outline.lineTo(-x,-y+r); outline.quadraticCurveTo(-x,-y,-x+r,-y);
  const mask=new Mesh(new ShapeGeometry(outline),new MeshBasicMaterial({
    colorWrite:false,depthTest:false,depthWrite:false,stencilWrite:true,
    stencilRef:128,stencilFunc:AlwaysStencilFunc,stencilZPass:ReplaceStencilOp,
  }));
  mask.renderOrder=-90; parent.add(mask);
}
function inside(m) {
  m.stencilWrite=true; m.stencilRef=128; m.stencilFunc=EqualStencilFunc;
  m.stencilWriteMask=0; return m;
}
function sheet(parent,u,x,y,z,w,h,tilt,body) {
  const mat=inside(new ShaderMaterial({uniforms:u,side:DoubleSide,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock; varying vec2 v;
      void main(){
        float t=clock; vec3 c;
        ${body}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}));
  const plane=new Mesh(new PlaneGeometry(w,h),mat);
  plane.position.set(x,y,z);plane.rotation.x=tilt;parent.add(plane);
}

export function lagoon(make,glass,parent,u,w,h) {
  windowMask(glass,w,h);
  let seed=3208;
  function rand() {seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296;}
  const b=make(), park=inside(surface(u,null,true));
  const water=-.179;
  sheet(parent,u,0,0,-7,56,48,0,`
    vec2 p=(v-.5)*vec2(56.,48.);
    float haze=.5+.5*sin(6.*p.x-2.*p.y+.25*t);
    c=mix(vec3(1.,.88,.42),vec3(.11,.75,.94),smoothstep(.4,5.,p.y))+.07*haze;
  `);
  sheet(parent,u,0,water,-3.51,48,7.02,-PI/2,`
    vec2 p=vec2((v.x-.5)*48.,v.y*7.);
    float r=sin(p.y*41.+t*2.2+2.7*sin(p.x*6.+t))+sin(p.x*13.-t+p.y*31.);
    float shore=smoothstep(.31,1.35,abs(p.x)-.23*p.y+r*.11);
    c=mix(vec3(.008,.52,.57),vec3(.007,.109,.18),shore);
    c=mix(c,vec3(.39,.92,.77),smoothstep(.2,6.,p.y)*.8);
    c+=vec3(.02,.12,.12)*r*.32;
    c+=vec3(.83,1.,.74)*smoothstep(1.86,1.96,r);
    c+=.24*exp(-8.*abs(p.x-1.31+.12*r));
  `);
  // Central sun shrine. The last crocodile swims out of this doorway.
  for (let i=0;i<7;i++) {
    b.box(i%2?0x395f54:0x74946b,0,water+i*.048,-2.41,2.36-i*.18,.068,1.15-i*.06);
    b.box(0xbb9c50,0,water+i*.048+.024,-1.835-i*.03,2.34-i*.18,.014,.024);
  }
  b.box(0x0b3038,0,.395,-2.28,.91,.83,.32);
  for (const side of [-1,1]) {
    for (let j=0;j<7;j++) {
      const y=.185+j*.101;
      b.box(j%2?0x527967:0x668266,side*.481,y,-2.17,.24,.098,.29,0,.035*Math.sin(j));
      b.box(j%3===0?brass:0x9db464,side*.481,y+.038,-2.017,.242,.017,.03);
      b.rock(j%2?honey:0x2dd6be,side*.481,y,-2,.05,.048,.022);
    }
    for (let i=0;i<6;i++) {
      const X=side*(.79+i*.323),Y=.35+.73*rand(),Z=-2.96-rand()*.22;
      b.box(0x486e64,X,Y*.5-.1,Z,.34,Y+.25,.64);
      b.box(0x85b835,X,Y,Z,.37,.12,.7);
      b.rock(0x378741,X,Y+.12,Z,.38,.28,.45);
    }
  }
  for (let j=0;j<4;j++) b.box(j%2?0x8aa968:0x3c6857,0,.88+j*.102,-2.15,1.5-j*.255,.101,.45);
  b.cyl(bronze,0,.942,-1.89,.232,.076,24,PI/2);
  b.ring(brass,0,.942,-1.84,.187,.03,24);
  for (let i=0;i<12;i++) b.rock(honey,.238*Math.sin(i*PI/6),.942+.238*Math.cos(i*PI/6),-1.85,.036,.084,.034,0,0,-i*PI/6);
  b.rock(0x24f6bd,0,.942,-1.82,.107,.145,.083);
  // Split falls, falling bright threads and mist beads at the foot.
  for (const side of [-1,1]) {
    sheet(parent,u,side*1.27,.38,-2.49,.54,1.15,-.15,`
      float x=v.x+.008*sin(14.*v.y+t*3.+v.x*12.);
      if (abs(x-.5)>.48) discard;
      float flow=sin(x*32.+1.4*sin(v.y*14.+4.*t))+sin(x*95.-v.y+t*2.);
      float streak=smoothstep(.63,1.,sin(9.*v.y+t*6.+5.*sin(x*52.)));
      c=mix(vec3(.09,.61,.78),vec3(.86,1.,.92),clamp(.26+.16*flow+.38*streak+pow(1.-v.y,6.),0.,1.));
    `);
    for (let j=0;j<14;j++) b.ball(0xb9ffec,side*(1.03+rand()*.6),water+.04,-2.34+rand()*.24,.14,.05+rand()*.08,.13,7);
  }
  const greens=[0x0b5341,0x167345,0x238755,0x64ae3d,0xa0d33f];
  const leaf=carve([[0,.012,0,.003],[.22,.13,.043,.026],[.57,.197,.092,.033],
    [.84,.121,.063,.022],[1,.002,-.024,.001]],1.18,4);
  function palm(x,y,z,r) {
    b.style=LEAF;
    for (let j=0;j<9;j++) {
      const a=j*2.4+z, size=r*(.62+rand()*.42);
      const X=Math.sin(a)*size, Z=Math.cos(a)*size, Y=size*(.28+rand()*.9);
      const c=greens[j%5];
      // Creased leaves with a raised central vein.
      b.put(leaf,c,x,y,z,size,size,Math.hypot(size,Y),-Math.atan2(Y,size),a);
      b.rod(0x9bc34a,x,y,z,x+X*.76,y+Y*.85,z+Z*.76,r*.012,4);
    }
    b.style=0;
  }
  function flower(x,y,z,r) {
    for (let i=0;i<5;i++) {
      const a=i*TAU/5;
      b.rock(i%2?0xff3b52:0xfe693b,x+r*.6*Math.sin(a),y+r*.6*Math.cos(a),z,r*.42,r*.68,r*.25,0,0,-a);
    }
    b.ball(0xffd941,x,y,z+r*.22,.42*r,.42*r,.38*r,7);
  }
  for (const side of [-1,1]) {
    for (let j=0;j<24;j++) {
      const z=-.24-rand()*5.5,x=side*(.56-z*.35+rand()*2.8);
      const r=.29+rand()*.68;
      b.rock(0x295e51,x,water,z,r,.27+r*.36,r);
      b.rock(greens[j%4],x,water+.18,z,r*.97,r*.42,r*.88);
      b.rock(0x478566,side*(1.4+rand()*6),.78,-4-rand()*2,1.44,rand()*2+.7,1.4);
      if (j<9) palm(x,.31,z,.29+rand()*.55);
    }
    for (let j=0;j<7;j++) {
      const x=side*(.54+j*.087),z=-.22-j*.134;
      b.rock(0x376044,x,water,z,.2,.172,.23);
      palm(x,water+.091,z,.21+rand()*.19);
      flower(x*.91,.042+.12*rand(),z+.065,.055);
      const X=side*(.36+j*.105),Y=.14+rand()*.38,Z=-.15-j*.17;
      b.rod(0x374f1d,X,Y,Z,X+.066,1.5,Z,.009);
      for (let i=0;i<5;i++) b.rock(greens[(j+i)%5],X+.021*(i%2?1:-1),Y+i*.071,Z,.03,.059,.017,0,0,i%2 ? .6:-.6);
      if (j%2===0) flower(X,Y,Z,.039);
      palm(X,Y+.29,Z,.31);
    }
    for (let j=0;j<9;j++) {
      b.box(j%2?0x93442b:0xb05d32,side*(.43+.036*j),water+.065,-.18-j*.139,.255,.031,.134,0,side*.27,rand()*.11);
      if (j%3===0) {
        const X=side*(.33+.036*j);
        b.cyl(0x743628,X,water,-.18-j*.139,.038,.34,8);
        b.cyl(0xdb9953,X,water+.148,-.18-j*.139,.042,.028,8);
      }
    }
    b.at(side*.57,water,-.78,-side*.51);
    b.box(0x7e321b,0,0,0,.23,.157,.14,0,0,side*.23);
    for (const x of [-.087,.087]) b.box(brass,x,.01,0,.021,.17,.15,0,0,side*.23);
    b.rock(0xf81f55,0,.106,.008,.064,.076,.062);
    b.at();
  }
  // Sunlit spray over the falls. Soft edges fade into the river and the
  // shafts of sunlight stay behind all of the toys.
  const haze=inside(new ShaderMaterial({
    uniforms:u, transparent:true, depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float clock;
      void main(){
        float x=p.x-.44*p.y;
        float beam=pow(.5+.5*sin(x*12.3+.46*sin(clock*.41)+sin(19.*x)),7.);
        float mist=exp(-9.*p.y*p.y-8.*pow(abs(abs(p.x)-1.),2.));
        float fade=(1.-smoothstep(1.4,2.,abs(p.x)))*(1.-smoothstep(.0,1.38,abs(p.y)));
        gl_FragColor=vec4(1.,.93,.66,(.12*beam+.31*mist)*fade);
        #include <colorspace_fragment>
      }`
  }));
  const spray=new Mesh(new PlaneGeometry(4,3),haze);
  spray.position.set(0,.03,-1.61); parent.add(spray);
  // Mossy pillars and oversized escapements flank the water.
  const wheels=[];
  for (const side of [-1,1]) {
    const x=side*.813;
    for (let j=0;j<5;j++) b.box(j%2?0x4d705c:0x769363,x,.012+j*.16,-1.24,.306,.155,.285,0,j*.04);
    palm(x,.72,-1.24,.31);
    const gear=make();
    gear.ring(brass,0,0,0,.158,.019,20);
    for (let j=0;j<12;j++) {
      const a=j*TAU/12;
      gear.box(j%2?bronze:honey,.184*Math.sin(a),.184*Math.cos(a),0,.042,.055,.06,0,0,-a);
      if (j%2) gear.rod(brass,0,0,0,.156*Math.sin(a),.156*Math.cos(a),0,.011);
    }
    gear.cyl(bronze,0,0,0,.043,.072,10,PI/2);
    const m=gear.mesh(parent,park); m.position.set(x,.35,-1.063); wheels.push(m);
  }
  b.mesh(parent,park);
  const wings=[];
  for (let i=0;i<4;i++) {
    const wing=make();
    for (const side of [-1,1]) {
      wing.rock(i%2?0xff7342:0x4cd3ff,.028*side,.012,0,.029,.026,.007,0,0,-side*.7);
      wing.rock(0xffdf5b,.017*side,-.013,0,.019,.015,.006);
      wing.rock(0x122035,.037*side,.016,.005,.007,.01,.003);
    }
    wings.push(wing.mesh(parent,park));
  }
  return t=>{
    wheels[0].rotation.z=t*.39; wheels[1].rotation.z=-t*.39;
    for (let i=0;i<4;i++) {
      const m=wings[i],a=t*1.54+i*2.4;
      m.position.set((i%2?1:-1)*(.43+.18*Math.sin(a)),.207+.128*Math.cos(a*1.24),-.47-.23*i+.182*Math.cos(a));
      m.scale.x=.1+.9*Math.abs(Math.cos(t*12+i));
      m.rotation.z=Math.sin(a)*.44;
    }
  };
}
