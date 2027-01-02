import { FrontSide,InstancedMesh,Object3D,NormalBlending,ShaderMaterial,Vector4 } from 'three';
import { Clay,TAU } from './craft.js';
import { V,clamp,ease } from './layout.js';
import { roofed } from './dragonfly.js';
import { react } from './reactions.js';
import { reachable,busy,float,leave,onBridge,turnTo } from './trouble.js';

// For somebody two inches tall a raindrop is as big as a beach ball. The fat
// ones swallow whoever they land on and wobble off with them through the
// room. Poke one and it bursts. A flat hand overhead keeps the next one off.
const COUNT=3,R=.053,OUT=3;
const at=V(),to=V(),q=V();
const touch=(s,d,r)=>s.palms.find(h=>h.seen&&(h.p.distanceTo(d.p)<r||h.contact&&h.contact.distanceTo(d.p)<r));
function burst(s,t,d){
  t.splash.p.copy(d.p);t.splash.age=0;t.splash.size=d.r/R;d.mode='gone';s.emit('splosh',d.p);
  const a=d.a;if(!a)return;
  d.a=null;
  if(a.mode!=='taken')return;
  // Back onto the bridge if it is right below, else a seed slows the fall.
  if(Math.abs(a.p.x-s.layout.x)<.07&&a.p.y>s.layout.y-.02)t.fall(s,a);
  else float(s,a,0,.12,0);
}
export const rain={
  step(s,t,dt){
    const l=s.layout;
    if(t.mode==='wait'){
      if(!busy(s))return;
      t.clear=true;t.wet=0;t.count=0;t.next=1.1;t.splash={p:V(),age:9,size:1};
      t.drops=Array.from({length:OUT},()=>({p:V(),vel:V(),goal:V(),mode:'gone',r:R,a:null,age:0,wobble:0,kick:0}));
      t.p=V(l.x-t.dir*.24,l.y+.8,l.depth/2);turnTo(t,'rain');s.emit('patter',t.p);
      for(const a of onBridge(s,0))if(a.id%2)react(a,'duck',s.clock,1.2,.07*(a.id%5));
      return;
    }
    const busyDrops=t.drops.filter(d=>d.mode!=='gone'),over=t.count>=COUNT||t.time>34||onBridge(s,-.1).length<1&&t.time>6;
    t.wet+=((over&&!busyDrops.length?0:1)-t.wet)*(1-Math.exp(-dt*1.4));t.splash.age+=dt;t.watch=null;
    if(t.wet>.3&&Math.floor(t.time*1.9)!==Math.floor((t.time-dt)*1.9)){
      at.set(l.x+.3*Math.sin(t.time*7),l.y,l.depth*(.5+.3*Math.sin(t.time*3.3)));s.emit('patter',at);
    }
    if(over&&!busyDrops.length&&t.wet<.03){turnTo(t,'done');return}
    if(!over&&t.time>t.next&&busyDrops.length<OUT){
      // Right above somebody, where there is time to see it coming.
      const open=onBridge(s,.12).filter(a=>!t.lost.includes(a)&&!t.drops.some(d=>d.a===a));
      const a=open[(t.count*3+1)%Math.max(1,open.length)],d=t.drops.find(d=>d.mode==='gone');
      if(a&&d){
        t.next=t.time+2.1;t.count++;
        Object.assign(d,{mode:'hang',age:0,a,r:R*(.94+.06*(t.count%3)),wobble:0,kick:0});
        d.p.set(a.p.x-t.dir*.24,l.y+.72,a.p.z);d.vel.set(0,0,0);s.emit('drip',d.p);
      }else t.next=t.time+.4;
    }
    for(const d of t.drops){
      if(d.mode==='gone')continue;
      d.age+=dt;d.kick*=Math.exp(-dt*2.2);d.wobble+=dt*(9+d.kick*9);
      const a=d.a;
      if(d.mode==='hang'){
        // It swells in the air first, and the one below looks up at it.
        if(a.mode!=='walk'){d.a=null;d.mode='drop';continue}
        t.watch=d.p;if(a.gag!=='duck'&&d.age>.35)react(a,'duck',s.clock,1.9);
        d.p.x+=(a.p.x-d.p.x)*Math.min(1,dt*9);d.p.z+=(a.p.z-d.p.z)*Math.min(1,dt*9);
        if(d.age>1.15){d.mode='drop';d.age=0}
        continue;
      }
      if(d.mode==='drop'){
        t.watch=d.p;d.vel.y=Math.max(-.95,d.vel.y-2.2*dt);d.p.addScaledVector(d.vel,dt);
        const roof=touch(s,d,d.r+.03)||roofed(s,at.copy(d.p).add(V(0,-.07,0)));
        if(roof&&roof.p.distanceTo(d.p)<d.r+.06){roof.buzz?.(.3,60);d.a=null;burst(s,t,d);if(a)a.cheerAt=s.clock+.25;continue}
        if(a&&a.mode==='walk'&&d.p.y<a.p.y+a.cap*.5+.02){
          leave(s,a,'taken');d.mode='carry';d.age=0;d.kick=1;d.vel.set(t.dir*.10,.30,.06*Math.sin(a.id*2));s.emit('gloop',d.p);
          d.goal.set(l.x+t.dir*(.16+.05*(a.id%3)),Math.min(l.y+.24,s.eye.y-.17)+.05*(a.id%2),clamp(a.p.z+.12*Math.sin(a.id*2.3),l.sill+.14,l.depth-l.sill-.14));
        }else if(d.p.y<(a?l.y-.05:l.floor+d.r)){d.a=null;burst(s,t,d)}
        continue;
      }
      // Adrift, with somebody turning slowly inside.
      if(a.mode!=='taken'){d.a=null;burst(s,t,d);continue}
      const home=d.age>13;
      to.copy(d.goal);to.x+=.05*Math.sin(d.age*.7+a.id);to.y+=.035*Math.sin(d.age*1.1+a.id);to.z+=.06*Math.sin(d.age*.5+a.id*2);
      if(home)to.set(l.x,l.y+.13,d.goal.z);
      to.sub(d.p).multiplyScalar(2).addScaledVector(d.vel,-1.8);
      for(const p of [s.eye,...t.drops.filter(b=>b!==d&&b.mode==='carry').map(b=>b.p)]){
        const r=p===s.eye?.5:.15,w=d.p.distanceTo(p);if(w<r&&w>1e-4)to.addScaledVector(q.subVectors(d.p,p),(r-w)*18/w);
      }
      d.vel.addScaledVector(to,dt).clampLength(0,.6);d.p.addScaledVector(d.vel,dt);
      if(!home)reachable(s,d.p,.56,Math.min(.105,d.age*.32));
      a.age+=dt;a.yaw+=dt*.9;a.roll=.5*Math.sin(d.age*1.3+a.id);a.p.copy(d.p);a.p.y-=a.cap*.5-.004*Math.sin(d.age*3);
      if(Math.floor(d.age/3.3)!==Math.floor((d.age-dt)/3.3)){a.wave=.9;s.emit('hello',a.p,a.type);d.kick=Math.max(d.kick,.35)}
      const h=d.age>.5&&touch(s,d,d.r+.016);
      if(h||home&&d.p.y<l.y+.15&&Math.abs(d.p.x-l.x)<.04||d.age>18){
        a.roll=0;burst(s,t,d);
        if(h){h.buzz?.(.3,50);a.helped=true}
      }
    }
  },
};

const water=(u,own,motion,blending=NormalBlending)=>new ShaderMaterial({uniforms:{...u,...own},vertexColors:true,transparent:true,depthWrite:false,side:FrontSide,blending,
  vertexShader:`attribute float part;uniform float clock,age,size,wet;uniform vec4 wobble[3];uniform vec4 room;varying vec3 nrm,see,at;varying float fade;
  float rnd(float a){return fract(sin(a*127.1)*43758.5);}
  void main(){
    vec3 p=position,n=normal;fade=1.;at=position;
    ${motion}
    #ifdef USE_INSTANCING
      p=(instanceMatrix*vec4(p,1.)).xyz;
    #endif
    vec4 mv=modelViewMatrix*vec4(p,1.);see=-mv.xyz;nrm=normalMatrix*n;gl_Position=projectionMatrix*mv;
  }`,
  fragmentShader:`precision highp float;uniform float night,clock;uniform vec4 sunPath;varying vec3 nrm,see,at;varying float fade;
  void main(){
    vec3 n=normalize(nrm),v=normalize(see);
    float facing=clamp(dot(n,v),0.,1.),rim=pow(1.-facing,2.4);
    vec3 w=(vec4(n,0.)*viewMatrix).xyz,r=(vec4(reflect(-v,n),0.)*viewMatrix).xyz,sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
    // Water is bright where the light leaves it, opposite the sun.
    float heart=pow(max(0.,dot(normalize(w*vec3(1.,1.,1.)),-sun)),3.)*smoothstep(.15,.7,facing);
    float window=smoothstep(.90,.93,dot(r,sun))*(.72+.28*step(.012,abs(r.x-sun.x))*step(.012,abs(r.y-sun.y)));
    float small=smoothstep(.985,.992,dot(r,normalize(sun*vec3(-1.,.25,1.))));
    vec3 sky=mix(vec3(.30,.55,.80),vec3(.82,.95,1.),smoothstep(-.5,.7,r.y));
    vec3 c=mix(vec3(.42,.74,.95),sky,rim)+heart*vec3(.55,.68,.60);
    float ring=smoothstep(.34,.10,facing)*smoothstep(.0,.10,facing);
    c=mix(c,vec3(.10,.30,.50),ring*.45)*mix(1.,.72,night)+(window+small*.7);
    gl_FragColor=vec4(c,clamp(.10+.66*rim+.34*heart+.20*ring+window*.95+small*.6,0.,.96)*fade);
    #include <colorspace_fragment>
  }`});
export function downpour(root,u){
  const ball=new Clay();ball.grid(32,21,(a,v)=>{const e=a*TAU,b=v*Math.PI;ball.vertex(Math.sin(b)*Math.sin(e),-Math.cos(b),Math.sin(b)*Math.cos(e),0xffffff,1)});
  const shape=`
    // A drop that quivers, longer when it falls.
    vec3 jig=wobble[gl_InstanceID].xyz;float wob=jig.x,kick=jig.y,tall=jig.z;
    float w=kick*.20+.035;
    vec3 k=vec3(1.+w*sin(wob),1.-w*sin(wob)+tall,1.+w*sin(wob+.6));
    float ripple=1.+w*.35*sin(p.y*5.+wob*1.7)*sin(atan(p.x,p.z)*3.+wob);
    p*=k*ripple;n=normalize(n/k);
    p.y+=tall*.55*smoothstep(.2,1.,position.y);p.xz*=1.-tall*.9*smoothstep(.2,1.,position.y);
  `;
  const wobble={value:Array.from({length:OUT},()=>new Vector4())},o=new Object3D();
  const drops=new InstancedMesh(ball.geometry(),water(u,{wobble},shape),OUT);
  drops.frustumCulled=false;drops.renderOrder=999;drops.visible=false;root.add(drops);
  // Splashes and the light rain are beads moved by the shader alone.
  const bead=(g,r)=>g.bean(0,0,0,r,r,r,0xffffff,8,6,0);
  const fling=new Clay();for(let i=0;i<30;i++){fling.tag=i;bead(fling,.0035+.0065*((i*.618)%1)**2)}
  const splash={age:{value:9},size:{value:1}},spray=fling.mesh(root,water(u,splash,`
    float a=rnd(part+1.)*6.2832,b=rnd(part+40.)*1.9-.35,f=.35+.45*rnd(part+80.);
    vec3 d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
    p*=smoothstep(.75,.15,age);p+=d*(.046*size+f*age*exp(-age*1.2));p.y-=1.9*age*age;
  `));
  const fine=new Clay();for(let i=0;i<46;i++){fine.tag=i;bead(fine,.0032+.0022*((i*.618)%1))}
  const fall={wet:{value:0},room:{value:new Vector4()}},drizzle=fine.mesh(root,water(u,fall,`
    // room: height of the bridge, drop above it, drop below it, length.
    float t=clock*(.95+.25*rnd(part+5.))+rnd(part)*9.,k=fract(t),turn=floor(t)+part*3.;
    p.y*=2.1;p*=step(rnd(part+70.),wet);
    p+=vec3((rnd(turn)-.5)*.62,room.y-(room.y+room.z)*k*(.35+.65*k),(rnd(turn+31.)-.5)*room.w);
    fade=smoothstep(0.,.08,k)*smoothstep(1.,.96,k);
  `));
  for(const o of [spray,drizzle]){o.frustumCulled=false;o.renderOrder=999;o.visible=false}
  const hide=()=>{drops.visible=false;spray.visible=drizzle.visible=false};
  return s=>{
    const t=s.trouble,l=s.layout;
    if(t?.kind!=='rain'||!t.drops||t.mode==='done'||s.phase==='celebrate')return hide();
    drizzle.visible=t.wet>.03;drizzle.position.set(l.x,l.y,l.depth/2);fall.wet.value=t.wet;
    fall.room.value.set(l.y,.85,l.y-l.floor,l.span*.9);
    spray.visible=t.splash.age<.75;spray.position.copy(t.splash.p);splash.age.value=t.splash.age;splash.size.value=t.splash.size;
    drops.count=0;
    for(const d of t.drops){
      if(d.mode==='gone')continue;
      o.position.copy(d.p);o.scale.setScalar(d.r*(d.mode==='hang'?ease(d.age/.9):1)||.001);
      d.tall=(d.tall??0)*.8+.2*(d.mode==='drop'?clamp(-d.vel.y*.34,0,.3):d.mode==='hang'?.16:0);
      wobble.value[drops.count].set(d.wobble,d.kick+(d.mode==='hang'?.3:0),d.tall,0);
      o.updateMatrix();drops.setMatrixAt(drops.count++,o.matrix);
    }
    drops.visible=drops.count>0;drops.instanceMatrix.needsUpdate=true;
  };
}
