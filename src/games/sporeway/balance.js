import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { ARM,HOOK,hintFor as hint } from './scales.js';
import { NODES } from './links.js';
import { acorn,varnish } from './frond.js';
import { surface } from './coracle.js';
import { bender,geometry,outward } from './linkage.js';

const CAP=6,BRASS=3,CORD=4,WOOD=5;
function cap(R){
  const g=new Clay(),D=R*.74;
  // An upturned acorn cap: overlapping scales outside, smooth wood inside.
  g.tag=CAP;
  outward(g,()=>g.grid(72,22,(u,v)=>{
    const q=u*TAU,p=v*Math.PI/2,row=v*8,k=Math.floor(row);
    const s=Math.abs(Math.sin(q*12+(k%2)*Math.PI/2)),f=row-k,bump=(.35+.65*s)*Math.sin(Math.PI*Math.min(1,f*1.1+.05))**.6;
    const r=(R+.0045*bump)*Math.cos(p)**.72;
    g.vertex(r*Math.sin(q),.014*(1-Math.sin(p))-(D+.003*bump)*Math.sin(p),r*Math.cos(q),0x94602f,.42+.68*bump);
  }));
  g.tag=WOOD;
  g.grid(48,10,(u,v)=>{
    const q=u*TAU,r=v<.4?R*(.975-.1*v/.4):R*.875*(1-(v-.4)/.6);
    g.vertex(r*Math.sin(q),v<.4?.014*(1-v/.4)-.001:-.001,r*Math.cos(q),0xe2b277,.84+.16*Math.sin(v*34)**2);
  });
  g.tag=BRASS;
  const rim=[];for(let i=0;i<=56;i++){const q=i/56*TAU;rim.push(V(R*Math.sin(q),.014,R*Math.cos(q)))}
  g.cord(rim,.0046,0xe3a23c,9);
  // Three cords rise from brass eyes to one ring.
  for(let k=0;k<3;k++){
    const q=k*TAU/3+TAU/6+.52,p=[];
    g.tag=BRASS;g.bean(R*Math.sin(q),.018,R*Math.cos(q),.007,.007,.007,0xf0b450,10,7,0);
    g.tag=CORD;
    for(let i=0;i<=14;i++){const t=i/14,r=R*(1-t)**1.1+.004*t;p.push(V(r*Math.sin(q),.018+(HOOK-.046)*t,r*Math.cos(q)))}
    g.cord(p,.0033,0xbd8848,8);
  }
  g.tag=BRASS;
  const ring=[];for(let i=0;i<=24;i++){const q=i/24*TAU;ring.push(V(0,HOOK-.016+.0135*Math.cos(q),.0135*Math.sin(q)))}
  g.cord(ring,.0036,0xf0b450,8);
  return g;
}
function tassel(g,w,D){
  // A carved bead to pull the passengers' cup down by.
  const x=w.inward*.03;
  g.tag=CORD;g.cord([V(x*.8,-D+.012,0),V(x,-D-.012,0),V(x,-.09,0)],.0036,0xbd8848,8);
  g.tag=WOOD;g.bean(x,-.106,0,.0185,.0205,.0185,0xcf4a2c,24,14,0);
  g.tag=BRASS;g.bean(x,-.0845,0,.0085,.005,.0085,0xf0b450,14,8,0);
}
function beam(w){
  const g=new Clay(),p=[],r=[];
  // Gently arched like a yoke, thick in the middle, curled at both tips.
  for(let i=0;i<=48;i++){
    const t=i/24-1;p.push(V(t*(ARM+.004),.03*(1-t*t)*(1-.35*t*t),0));r.push(.0165-.0082*Math.abs(t)**1.4+.0009*Math.sin(i*1.7));
  }
  g.tag=WOOD;g.cord(p,r,0xa8683a,14);
  for(const d of [-1,1]){
    const c=[];for(let i=0;i<=22;i++){const q=i/22*TAU*.92,k=.0145*(1-.45*i/22);c.push(V(d*(ARM+.004+k*Math.sin(q)),.0145-k*Math.cos(q)+.002,0))}
    g.cord(c,c.map((_,i)=>.0082*(1-.55*i/22)),0xa8683a,10);
  }
  g.tag=BRASS;
  g.bean(0,.03,0,.0225,.0225,.0215,0xe9ab46,24,14,0);
  // The needle shows which side is heavier, even from across the room.
  g.cord([V(0,.045,0),V(0,.085,0),V(0,.115,0)],[.0055,.0038,.0012],0xf0b450,9);
  g.bean(0,.118,0,.0062,.0062,.0062,0xcf4a2c,12,8,0);
  return g;
}
function post(w,floor){
  const g=new Clay(),{x,y,z}=w.pivot,rand=random(77),h=y+.03-floor;
  // A forked branch: two prongs hold the pin on either side of the beam.
  const trunk=[],r=[],split=h-.17;
  for(let i=0;i<=20;i++){const t=i/20;trunk.push(V(x+.014*Math.sin(t*4),floor+split*t,z+.01*Math.sin(t*3+1)));r.push(.031-.012*t+.0018*Math.sin(i*1.7))}
  g.tag=WOOD;g.cord(trunk,r,0x7f5130,16);
  const top=trunk.at(-1);
  for(const d of [-1,1]){
    const p=[];for(let i=0;i<=16;i++){const t=i/16;p.push(V(top.x+(x-top.x)*t,floor+split-.012+(h-split+.012)*t,top.z+(z-top.z)*t+d*.034*Math.sin(Math.min(1,t*1.5)*Math.PI/2)))}
    g.cord(p,p.map((_,i)=>.0185-.0075*i/16),0x8a5a34,12);
  }
  g.tag=BRASS;g.cord([V(x,y+.03,z-.047),V(x,y+.03,z),V(x,y+.03,z+.047)],.0062,0xf0b450,12);
  for(const d of [-1,1])g.bean(x,y+.03,z+d*.049,.0105,.0105,.0055,0xe9ab46,16,8,0);
  g.tag=0;
  for(let i=0;i<9;i++){const q=i*2.4,t=.08+.8*rand(),at=trunk[Math.floor(t*20)];g.leaf(at.x+.015*Math.sin(q),at.y,at.z+.015*Math.cos(q),q,.06+.03*rand(),.017,.02,i%2?0x7fae37:0x5e9a30)}
  g.bean(x,floor+.006,z,.07,.018,.064,0x7fae37,20,8,.1);
  return g;
}
export function balance(parent,s,u){
  const w=s.track.scales,root=group(parent),bend=bender(root,u),stairs=s.track.edges[1],D=w.radius*.74;
  const make=()=>{const o={focus:{value:0},glow:{value:0},wave:{value:9}};return {...o,mat:paint({...u,...o},'','',surface,{},'uniform float focus,glow,wave;')}};
  const plain=make(),red=make();
  // The way down is the same rope walk as before, with its joint at each end.
  const L=stairs.start.distanceTo(stairs.end),x=Array.from({length:NODES},(_,i)=>stairs.live(i/(NODES-1),V()));
  bend.view(geometry('rope',L),{x,side:x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0});
  const g=new Clay(),t=stairs.start,floor=s.layout.floor;
  // Two sticks hold up the top step.
  g.tag=WOOD;
  for(const d of [-1,1]){
    const p=[];for(let i=0;i<=14;i++){const k=i/14;p.push(V(t.x+d*(.056+.018*(1-k)),floor+(t.y+.035-floor)*k,t.z+.012+.01*Math.sin(k*5+d)))}
    g.cord(p,p.map((_,i)=>.0145-.0045*i/14),0x8a5a34,12);
    g.bean(p.at(-1).x,p.at(-1).y,p.at(-1).z,.0125,.0125,.0125,0xe2b277,14,9,0);
  }
  g.cord([V(t.x-.066,t.y-.032,t.z+.012),V(t.x,t.y-.034,t.z+.013),V(t.x+.066,t.y-.032,t.z+.012)],.0085,0x8a5a34,12);
  g.mesh(root,plain.mat);post(w,floor).mesh(root,plain.mat);
  const yoke=beam(w).mesh(root,plain.mat);yoke.position.copy(w.pivot);
  const cups=[0,1].map(i=>{
    const c=cap(w.radius);if(!i)tassel(c,w,D);
    return c.mesh(root,i?plain.mat:red.mat);
  });
  const nutMats=w.nuts.map(()=>({value:0}));
  const nuts=w.nuts.map((n,i)=>acorn().mesh(root,paint({...u,focus:nutMats[i]},'','',varnish,{},'uniform float focus;')));
  return k=>{
    const grow=ease(k);bend.grow(grow);root.visible=k>.001;
    yoke.rotation.z=-w.inward*w.tilt;
    const need=hint(s);
    cups.forEach((c,i)=>{c.position.copy(w.cups[i]);c.rotation.z=.05*w.speed*(i?-1:1);c.rotation.y=.05*Math.sin(s.clock*.9+i*2)});
    red.focus.value=Math.max(w.focus*.7,need==='cup'?.3+.3*Math.sin(s.clock*5):0);
    w.nuts.forEach((n,i)=>{
      nuts[i].position.copy(n.pos);nuts[i].scale.setScalar(Math.max(.001,grow));
      nuts[i].rotation.set(0,n.i*1.3+1.57*n.spin*n.spin*Math.cos((1-n.spin)*7),n.slot>=0?.2*Math.sin(n.i*2):n.home?.12:0);
      nutMats[i].value=Math.max(n.focus,n.home&&need==='nut'?.35+.35*Math.sin(s.clock*5+i):0);
    });
  };
}
