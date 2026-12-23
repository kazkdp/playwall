import {
  AlwaysStencilFunc, DoubleSide, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, ReplaceStencilOp, ShaderMaterial, Shape, ShapeGeometry, Vector3,
} from '@iwsdk/core';
import { sculpt, paint, behind, pi, ink, cream, gold, red, sea } from './paint.js';
import { captain } from './captain.js';
import { clamp, smooth } from './toss.js';

const Y=-.244;
function mask(parent,w,h,z) {
  const x=w*.5-.004,y=h*.5-.004,r=Math.min(.05,.08*Math.min(w,h));
  const rect=new Shape();
  rect.moveTo(-x+r,-y);
  rect.lineTo(x-r,-y); rect.quadraticCurveTo(x,-y,x,-y+r);
  rect.lineTo(x,y-r); rect.quadraticCurveTo(x,y,x-r,y);
  rect.lineTo(-x+r,y); rect.quadraticCurveTo(-x,y,-x,y-r);
  rect.lineTo(-x,-y+r); rect.quadraticCurveTo(-x,-y,-x+r,-y);
  const gate=new Mesh(new ShapeGeometry(rect),new MeshBasicMaterial({
    depthTest:false,depthWrite:false,colorWrite:false,stencilWrite:true,
    stencilRef:0x80,stencilWriteMask:0x80,stencilFunc:AlwaysStencilFunc,stencilZPass:ReplaceStencilOp,
  }));
  gate.renderOrder=-90; gate.position.z=z; parent.add(gate);
}

function elements(world,u){
  const vertexShader=`
    varying vec3 v;
    void main(){
      v=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
  const sky=new Mesh(new PlaneGeometry(200,120),behind(new ShaderMaterial({
    vertexShader,
    fragmentShader:`
      varying vec3 v;
      void main(){
        vec3 c=mix(vec3(1.,.86,.55),vec3(.11,.71,1.),smoothstep(-1.,3.6,v.y));
        c=mix(c,vec3(.031,.34,.85),smoothstep(3.5,10.,v.y));
        float d=length((v.xy-vec2(3.6,1.38)));
        c+=vec3(1.,.77,.29)*(.63/(.19+d*d)+1.-smoothstep(.65,.72,d));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })));
  sky.position.z=-12; sky.renderOrder=4; world.add(sky);
  const water=new Mesh(new PlaneGeometry(80,24),behind(new ShaderMaterial({
    uniforms:u,side:DoubleSide,vertexShader,
    fragmentShader:`
      varying vec3 v;
      uniform float clock,flash;
      uniform vec2 wake;
      // Analytic reflections. No extra camera or reflection texture.
      float spot(vec2 p,vec2 width){
        vec2 q=p/width;
        return 1.-smoothstep(.28,1.,dot(q,q));
      }
      void main(){
        vec2 p=vec2(v.x,-v.y-12.);
        float t=clock;
        float wave=sin(p.x*16.+sin(6.*p.y+t)+t*.83);
        float ripple=wave*sin(34.*p.y+t*1.7);
        float f=sin(67.*p.y+2.*sin(p.x*12.+t)+t*1.6);
        vec2 mirror=p+vec2(.021*wave,.024*ripple+.009*f);
        vec3 c=mix(vec3(.005,.65,.55),vec3(.004,.175,.40),smoothstep(0.,3.4,-p.y));
        c=mix(c,vec3(.26,.68,.83),smoothstep(2.3,12.,-p.y));
        float shore=min(length((mirror+vec2(1.146,1.19))*vec2(.79,1.)),
                        length((mirror-vec2(1.06,-1.1))*vec2(.79,1.)));
        c=mix(c,vec3(.035,.87,.73),1.-smoothstep(.4,.74,shore));
        c+=vec3(.46,.38,.28)*(1.-smoothstep(.012,.034,abs(shore-.435)));
        vec2 body=mirror-wake;
        float d=length(body*vec2(.86,1.13));
        c*=.54+.46*smoothstep(.1,.4,d);
        float reflection=spot(body-vec2(0.,.18),vec2(.198,.235));
        c=mix(c,vec3(.95,.21,.10),reflection*(.18+.10*f));
        c*=1.-.34*spot(mirror-vec2(.49,-.366),vec2(.16,.102));
        c+=vec3(.47,.21,.02)*spot(mirror-vec2(.49,-.245),vec2(.134,.105))*(.4+.28*f);
        float r=sin(81.*d-t*3.+ripple*.9);
        c+=vec3(.5,.62,.53)*smoothstep(.78,.99,r)*(1.-smoothstep(.178,.34,d));
        float ring=abs(d-(.11+(1.-flash)*.49));
        c+=vec3(.76,.84,.52)*(1.-smoothstep(.002,.026,ring))*flash;
        c+=vec3(.028,.11,.10)*smoothstep(.28,.39,ripple+.21*f);
        float path=exp(-2.8*abs(p.x+.41*p.y));
        float shine=smoothstep(.71,1.14,ripple+f*.35);
        c+=vec3(1.,.83,.51)*(shine*(.25+path)+path*.105);
        c+=vec3(.41,.5,.44)*smoothstep(.55,.63,f*.29+ripple*.48);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })));
  // Opaque near bank closes the sliver below the surface on tall walls.
  const bank=new Mesh(new PlaneGeometry(60,10),behind(new MeshBasicMaterial({color:0x019db2})));
  bank.position.set(0,Y-4.999,-.002); world.add(bank);
  water.rotation.x=-pi/2; water.position.set(0,Y,-12); world.add(water);
}

function palm(b,x,y,z,size,dir){
  const tx=x+size*.2*dir, ty=y+size;
  b.sweep([[x,y,z],[x+.16*dir*size,y+.41*size,z],[tx,ty,z]],[.056*size,.033*size],(n,t)=>Math.floor(t*11)%2?0x844527:0xa35e2a,12,6);
  const v=new Vector3(),n=new Vector3(0,1,0);
  for(let i=0;i<9;i++){
    const a=i*2.4, c=Math.cos(a),s=Math.sin(a), k=size*(i%2?.66:.55);
    const col=[0x53b733,0x96cf34,0x0c9961,0x36c24e][i%4];
    for(let j=0;j<=6;j++){
      const t=j/6, span=.178*Math.sin(t*pi)*k, dy=k*(t*(i%2?.76:1.58)-1.25*t*t);
      for(let l=-1;l<=1;l++){
        const index=b.vertex(v.set(tx+k*t*c-span*l*s,ty+dy-(l?span*.5:0),z+k*t*s+span*l*c),n,l===-1?0x258f53:col);
        if(j && l>-1) b.quad(index-4,index-3,index,index-1);
      }
    }
  }
  for(let j=-1;j<=1;j++) b.ball(0x754428,tx+.052*size*j,ty-.02,z+.025,.05*size,.068*size,.052*size,6);
}

// A narrow waterfall drops over the rock shelf. Strands and the
// scalloped foam lip share the same mesh and scrolling highlight.
function waterfall(world,u){
  const b=sculpt();
  for(let j=0;j<5;j++){
    const x=-.773+.031*j;
    b.sweep([[x,.31,-1.32],[x,.284,-1.213],[x,.14,-1.195],
      [x+.012*Math.sin(j),Y,-1.147]],[.022,.019,.016,.022],j%2?0x82eeec:0x35bacd,9,5);
  }
  for(let j=0;j<12;j++)
    b.ball(j%3?cream:0x9ffff2,-.72+.101*Math.sin(2.4*j),Y+.009,-1.12+.032*Math.cos(1.7*j),.034,.02+.006*(j%3),.043,6);
  b.mesh(world,paint(u,true,`
    float t=clock*5.+p.x*36.;
    p.x+=.006*sin(t+p.y*10.);
    if(p.y<-.19)p.y+=.013*sin(t);
    vC+=.26*smoothstep(.39,.97,sin(p.y*44.+4.*t));
  `));
}

function shores(b){
  for(let i=0;i<28;i++){
    const x=i*.76-10,z=-6.6+.89*Math.sin(i*2.3),h=.31+.32*(1+Math.cos(i*7));
    b.rock(0x61adc1,x,Y,z,1.51,h,1.02);
    b.rock(0x66c3a1,x,Y+h*.58,z,.74,h*.51,.65);
    if(i%3===0) for(let k=-2;k<=2;k++) b.ball(0xfffce6,x+.51*k,1.14+.39*Math.cos(i)+.12*(2-Math.abs(k)),-8.2,.96,.54-.12*Math.abs(k),.62,8);
  }
  // A rock arch with real open water and a second, shaded grotto behind it.
  for(let i=0;i<10;i++){
    const a=pi*i/9,x=-1.042+.472*Math.cos(a),y=Y+Math.sin(a)*.63;
    b.rock([0x3f6680,0x495472,0x657187][i%3],x,y,-1.64,.19,.24,.23,0,0,-a);
    b.rock(0x273d62,x*1.30,y-.046,-2.25,.245,.32,.25,0,0,-a);
    if(i>1 && i<9) b.rock(i%2?0x168469:0x78b83a,x,y+.23,-1.64,.25,.16,.25);
  }
  b.rock(0x102949,-1.49,Y,-2.81,1.06,.94,.45);
  for(const s of [-1,1]){
    const x=s<0?-1.146:1.06,z=s<0?-1.19:-1.1;
    b.ball(0x34c7b8,x,Y-.037,z,.59,.12,.44,15);
    b.ball(0xffefcb,x,Y-.022,z,.553,.123,.422,15);
    b.ball(0xfdb960,x,Y-.026,z,.524,.17,.41,16);
    b.ball(0xffdf8a,x,Y+.024,z,.478,.142,.398,17);
    palm(b,s<0?-.91:x-.065,Y+.14,z+(s<0?.21:0),s<0?.361:.476,-s);
    palm(b,x+s*.21,Y+.11,z-.16,.36,s);
    for(let j=0;j<8;j++) {
      const dx=.33*Math.cos(j*2.8);
      b.rock(j%2?0x259c49:0x92c432,x+dx,Y+.15,z+.05*Math.sin(j),.096,.137,.112);
    }
  }
  for(let i=0;i<9;i++){
    const x=2.37+i*.44,h=.63+.4*Math.sin(i*4.1);
    b.rock(0x528aa3,x,Y,-2.43,.65,h,.61);
    b.rock(0x36a57a,x,Y+h*.81,-2.43,.43,.32,.61);
  }
}

function schooner(world,m) {
  const b=sculpt();
  b.ball(0x762d25,0,.043,0,.46,.126,.148,12);
  b.box(gold,0,.101,.104,.752,.022,.074);
  b.box(ink,0,.143,0,.78,.066,.249);
  for(let i=-3;i<=3;i++) b.ball(gold,i*.094,.145,.13,.019,.019,.011,6);
  for(let i=0;i<2;i++){
    const x=i?.188:-.115, h=i?.694:.913;
    b.drum(0x753131,x,h/2,0,.016,h,.01,7);
    for(let j=0;j<2;j++){
      const k=j?.68:1;
      b.box(0x8a462a,x,h*(.51+j*.31),0,.328*k,.015,.016);
      // A curved, wind-filled square sail, reefed on the upper yard.
      const p=new Vector3(), n=new Vector3(0,0,1);
      for(let a=0;a<=6;a++) {
        const t=a/6;
        for(const d of [-1,1]) {
          const idx=b.vertex(p.set(x+d*.146*k-.036*Math.sin(t*pi),h*(.51+.31*j-.28*t),
            .023+.063*Math.sin(t*pi)),n,j?red:cream);
          if(a && d===1) b.quad(idx-3,idx-2,idx,idx-1);
        }
      }
    }
    b.box(i?red:ink,x+.075,h-.032,.004,.17,.09,.016,0,0,.14);
    if(!i) b.ball(cream,x+.072,h-.031,.019,.023,.029,.008,6);
  }
  return b.mesh(world,m);
}

function treasure(world,m) {
  const chest=new Group(),b=sculpt(),lid=sculpt();
  world.add(chest);
  b.box(0x723321,0,.048,0,.258,.104,.15);
  for(let i=0;i<3;i++) b.box(0xad4a22,0,.019+i*.034,.077,.25,.031,.008);
  b.box(gold,0,.099,0,.269,.014,.161);
  lid.drum(0x9c4129,0,.012,.076,.075,.255,.075,12,0,0,pi/2);
  for(let i=-1;i<=1;i++){
    b.box(gold,i*.106,.05,.08,.025,.109,.012);
    lid.drum(gold,i*.106,.012,.076,.078,.025,.078,12,0,0,pi/2);
  }
  lid.box(gold,0,0,.154,.046,.058,.012);
  lid.ball(ink,0,0,.162,.009,.012,.006,6);
  for(let i=0;i<16;i++) b.ball(i%5?gold:sea,Math.sin(i*4)*.097,.108,.053*Math.cos(i*1.17),.02,.01,.018,6);
  b.mesh(chest,m);
  const top=lid.mesh(chest,m);
  top.position.set(0,.109,-.076);
  return {chest,top};
}

export function lagoon(group,w,h,z,eye,u) {
  mask(group,w,h,z);
  const world=new Group(), k=Math.min(w/1.12,h/.682,1.72);
  world.scale.setScalar(k);
  const d=Math.max(.5,eye.z-z);
  world.position.set(clamp(-eye.x*.35*k/d,-w*.18,w*.18),clamp(-eye.y*.35*k/d,-h*.24,h*.24),z);
  group.add(world);
  elements(world,u);
  const m=paint(u,true), b=sculpt();
  const scenery=paint(u,true,'',`
    // Distance haze separates the distant ridges from the ship.
    c=mix(c,vec3(.49,.84,.92),smoothstep(1.9,11.,-raw.z)*.75);
    float rim=smoothstep(.0,.19,raw.y+.244);
    c*=.79+.21*rim;
    c+=vec3(.003,.073,.06)*(1.-rim);
  `);
  shores(b);
  b.rock(0x597483,-.722,.276,-1.434,.241,.103,.212);
  b.rock(0x43a253,-.71,.337,-1.431,.237,.078,.196);
  b.mesh(world,scenery);
  waterfall(world,u);
  const ship=schooner(world,m), {chest,top}=treasure(world,m), hero=captain(world,m);
  const fish=sculpt();
  for(let i=0;i<4;i++){
    const x=i*.084, y=Math.sin(i*2.7)*.038, col=[gold,red,sea,0xff65a0][i];
    fish.ball(col,x,y,0,.036,.022,.015,8);
    fish.rock(col,x-.039,y,0,.016,.026,.006);
    fish.ball(ink,x+.016,y+.006,.013,.005,.006,.004,6);
    fish.ball(cream,x-.005,y,0,.005,.022,.016,7);
  }
  const shoal=fish.mesh(world,m);
  // Slender shafts only, with falloff to zero at both edges.
  const rays=new Mesh(new PlaneGeometry(3.8,2.8),behind(new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:u,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock;void main(){
      float x=v.x-.35*v.y+.01*sin(clock*.6);
      float a=pow(max(0.,cos(x*47.)),6.)+.41*pow(max(0.,cos(113.*x)),5.);
      gl_FragColor=vec4(1.,.99,.75,.17*a*smoothstep(.05,.68,v.y)*smoothstep(.0,.25,v.x));
    }`,
  })));
  rays.position.set(-1.69,1.13,-.98); world.add(rays);
  const anchor=new Vector3();
  return {world,hero,update(s) {
    const t=s.clock;
    hero.update(s,group);
    u.wake.value.set(hero.actor.position.x,-.39);
    ship.position.set(1.21+.127*Math.sin(t*.29),Y+.025*Math.cos(t*2.1),-3.46);
    ship.rotation.z=.061*Math.sin(t*2.1);
    chest.position.set(.493,Y+.024+.012*Math.sin(t*2.36),-.389);
    chest.rotation.set(-.06,-.39,.06*Math.sin(t*2.11));
    const dance=s.phase==='dance', lift=dance?smooth((s.age-.32)/.52):0;
    const tremble=dance?1-smooth(s.age/.49):0;
    chest.rotation.z+=.09*tremble*Math.sin(s.age*43);
    top.rotation.x=-lift*(1.65+.32*Math.sin(pi*lift));
    chest.localToWorld(anchor.set(0,.127,0));
    s.prizeStart.copy(group.worldToLocal(anchor));
    shoal.position.set((t*.185)%2.5-1.46,Y-.009+.056*Math.sin(t*5.3),-.156);
    shoal.rotation.z=.27*Math.cos(t*5.3);
  }};
}
