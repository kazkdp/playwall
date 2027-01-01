import { V,ease } from './layout.js';
import { Mesh } from 'three';
import { Clay,TAU,group,random,spline } from './craft.js';
import { ARM,HOOK,hintFor as hint } from './scales.js';
import { NODES } from './links.js';
import { acorn,varnish } from './frond.js';
import { BARK,BRASS,CAP,CUT,barkSkin,blend,finish,limb,tuft } from './joinery.js';
import { blade,laid,moss,toggle,whipping } from './parts.js';
import { bender,geometry,outward } from './linkage.js';

// A point on the outside of a cup: q round it, p down from the rim.
const skinAt=(R,q,p,out=0)=>{const D=R*.74,c=Math.cos(p)**.72;return [(R*c+out*Math.cos(p))*Math.sin(q),.014*(1-Math.sin(p))-D*Math.sin(p)-out*Math.sin(p),(R*c+out*Math.cos(p))*Math.cos(q)]};
function cap(R){
  const g=new Clay(),rand=random(29);
  // An upturned acorn cap. Every scale is its own shingle, lying over the one
  // below it, outside a bowl turned smooth for passengers.
  g.tag=BARK;
  outward(g,()=>g.grid(56,16,(u,v)=>{const p=v*Math.PI/2*.995,[x,y,z]=skinAt(R,u*TAU,p);g.vertex(x,y,z,0x5a3419,.7)}));
  const rows=9;
  for(let k=rows-1;k>=0;k--){
    const p0=(k+1.05)/rows*Math.PI/2*.97,dp=Math.PI/2/rows*1.72,n=Math.max(7,Math.round(36*Math.cos(Math.max(0,p0-dp*.5))**.72)),w=TAU/n*1.16;
    for(let i=0;i<n;i++){
      const q=(i+k%2*.5)/n*TAU+.03*(rand()-.5),tone=.86+.24*rand(),far=dp*(.92+.14*rand());
      outward(g,()=>g.grid(4,5,(u,v)=>{
        const e=u*2-1,wide=Math.sqrt(Math.max(0,1-v**2.6))*(1-.12*v)*w/2,out=.0008+.0062*v**1.3*(1-.5*e*e)+.0012*(1-Math.abs(e))*(1-v);
        const [x,y,z]=skinAt(R,q+e*wide,Math.max(.03,p0-far*v),out);
        g.vertex(x,y,z,blend(blend(0x6b3f1e,0xb07a44,v*1.5),0xe0b176,(v-.72)/.28),tone*(.60+.44*v));
      },false));
    }
  }
  g.tag=BARK;g.cord([V(0,-R*.74+.004,0),V(.002,-R*.74-.008,0),V(.006,-R*.74-.018,.002)],[.011,.0075,.0085],0x8a5a30,12);
  g.tag=CUT;
  g.grid(56,18,(u,v)=>{
    const q=u*TAU,wall=v<.34,r=wall?R*(.975-.1*v/.34):R*.875*(1-(v-.34)/.66),j=Math.round(v*18);
    g.vertex(r*Math.sin(q),wall?.014*(1-v/.34)-.001:-.001,r*Math.cos(q),wall?0xf0c98e:j%3===0?0xc98c4c:0xe6b374,wall?1-.3*v/.34:1);
  });
  g.tag=BRASS;
  const rim=[];for(let i=0;i<=72;i++){const q=i/72*TAU;rim.push(V(R*1.004*Math.sin(q),.014,R*1.004*Math.cos(q)))}
  g.cord(rim,.0050,0xe8ad48,12);
  for(let i=0;i<24;i++){const q=i/24*TAU;g.bean(R*1.045*Math.sin(q),.0135,R*1.045*Math.cos(q),.0026,.0026,.0026,0xffd787,8,6,0)}
  // Three laid cords rise from brass eyes to one ring.
  for(let k=0;k<3;k++){
    const q=k*TAU/3+TAU/6+.52,p=[];
    g.tag=BRASS;g.bean(R*Math.sin(q),.019,R*Math.cos(q),.0074,.0074,.0074,0xf0b64e,14,9,0);
    for(let i=0;i<=24;i++){const t=i/24,r=R*(1-t)**1.1+.004*t;p.push(V(r*Math.sin(q),.020+(HOOK-.048)*t,r*Math.cos(q)))}
    laid(g,p,.0036,0xcf9a58,3,.014,5);
    whipping(g,p[1],p[2].clone().sub(p[1]).normalize(),.0042,6,0xd2402c,.0022);
  }
  g.tag=BRASS;
  const ring=[];for(let i=0;i<=30;i++){const q=i/30*TAU;ring.push(V(0,HOOK-.016+.0135*Math.cos(q),.0135*Math.sin(q)))}
  g.cord(ring,.0034,0xf0b64e,10);
  return g;
}
// The carved acorn that pulls the passengers' cup down.
function tassel(parent,w,D,mat){
  const m=toggle().mesh(parent,mat);m.position.set(w.inward*.03,-D-.030,0);m.scale.setScalar(.95);
  const g=new Clay();laid(g,[V(w.inward*.022,-D+.014,0),V(w.inward*.03,-D-.008,0),V(w.inward*.03,-D-.032,0)],.0042,0xd9b071);g.mesh(parent,mat);
}
function beam(w){
  const g=new Clay(),p=[],r=[];
  // A yoke: arched, thick in the middle, curled at both tips.
  for(let i=0;i<=60;i++){const t=i/30-1;p.push(V(t*(ARM+.004),.03*(1-t*t)*(1-.35*t*t),0));r.push(.0170-.0085*Math.abs(t)**1.4)}
  g.tag=CUT;limb(g,p,r,22,(a,i)=>[1,Math.abs(Math.sin(a*2))>.93?0xf6cf8e:0xd4924e,.9+.1*Math.cos(a)]);
  for(const d of [-1,1]){
    const c=[];for(let i=0;i<=34;i++){const q=i/34*TAU*1.2,k=.0150*(1-.62*i/34);c.push(V(d*(ARM+.004+k*Math.sin(q)),.0150-k*Math.cos(q)+.002,0))}
    g.tag=CUT;g.cord(c,c.map((_,i)=>.0085*(1-.55*i/34)),0xd4924e,14);
    for(const at of [7,16]){const j=d>0?60-at:at;whipping(g,p[j],p[j+1].clone().sub(p[j]).normalize(),r[j]+.0008,at<10?6:4,at<10?0xd2402c:0xf0d49a,.0032)}
    // Leaves carved along the arms.
    for(let i=0;i<3;i++){const e=p[30+d*(8+i*5)];blade(g,V(e.x,e.y+.012,0),d*Math.PI/2+(i%2?.5:-.5),.030,.008,i%2?0x7fae37:0x5f9630,{rise:.3,fall:.5})}
  }
  g.tag=BRASS;
  g.bean(0,.03,0,.0232,.0232,.0215,0xe8ad48,30,18,0);
  // The needle shows which side is heavier, even from across the room.
  g.cord([V(0,.045,0),V(0,.085,0),V(0,.115,0)],[.0055,.0038,.0014],0xf0b64e,12);
  g.tag=CAP;g.bean(0,.119,0,.0070,.0070,.0070,0xd6402c,16,11,0);
  return g;
}
function post(w,floor){
  const g=new Clay(),{x,y,z}=w.pivot,rand=random(77),h=y+.03-floor,split=h-.17,skin=barkSkin(0x482b1b,0x9a6b45,6.1,.15);
  // A forked branch: two prongs hold the pin on either side of the beam.
  const trunk=spline([V(x+.012,floor,z),V(x-.012,floor+split*.35,z+.010),V(x+.014,floor+split*.72,z-.006),V(x,floor+split,z)],12);
  g.tag=BARK;limb(g,trunk,trunk.map((_,i)=>.022+.026*(1-ease(i/9))+.007*ease((i-28)/8)),26,skin);
  for(const d of [-1,1]){
    const p=spline([V(x,floor+split-.018,z),V(x,floor+split+.040,z+d*.024),V(x,floor+split+.105,z+d*.035),V(x,y+.030,z+d*.034),V(x+d*.004,y+.072,z+d*.041)],8);
    g.tag=BARK;limb(g,p,p.map((_,i)=>.0185-.0095*i/p.length),18,skin);
    const e=p.at(-1);g.tag=CUT;g.bean(e.x,e.y,e.z,.0098,.0026,.0098,0xf6d292,16,6,0);
    for(let i=0;i<3;i++)blade(g,p[14+i*5],i*2.3+d,.044,.014,i%2?0x86b944:0x5e9430);
  }
  whipping(g,trunk.at(-4),V(0,1,0),.0315,8,0xcf9a58,.0052);whipping(g,trunk.at(-4).clone().add(V(0,.041,0)),V(0,1,0),.0300,3,0xd2402c,.0046);
  g.tag=BRASS;g.cord([V(x,y+.03,z-.050),V(x,y+.03,z),V(x,y+.03,z+.050)],.0062,0xf0b64e,14);
  for(const d of [-1,1])g.bean(x,y+.03,z+d*.052,.0108,.0108,.0052,0xe8ad48,18,10,0);
  for(const i of [10,19,27])for(let k=0;k<3;k++)blade(g,trunk[i],i+k*1.9,.062-.008*k,.0175,k%2?0x86b944:0x5e9430);
  g.tag=CAP;for(let k=0;k<4;k++)g.bean(x-.026*Math.sin(1+k*.12),floor+h*.30+k*.026,z+.026*Math.cos(1+k*.12),.026-.0035*k,.0050,.024-.003*k,k%2?0xf29a3c:0xffb95e,18,7,.06);
  moss(g,24,i=>{const e=trunk[1+i%9];return V(e.x+.036*Math.sin(2+i*.35)*(1-i%9*.06),e.y,e.z+.036*Math.cos(2+i*.35)*(1-i%9*.06))},rand,.95);
  tuft(g,x+.012,floor,z,rand,1.15);
  return g;
}
// The two sticks that hold up the top step.
function trestle(t,floor){
  const g=new Clay(),rand=random(41),skin=barkSkin(0x482b1b,0x9a6b45,9.4,.14);
  for(const d of [-1,1]){
    const p=spline([V(t.x+d*.076,floor,t.z+.014),V(t.x+d*.064,floor+(t.y-floor)*.4,t.z+.006),V(t.x+d*.064,floor+(t.y-floor)*.8,t.z+.020),V(t.x+d*.059,t.y+.040,t.z+.012)],11),r=p.map((_,i)=>.0118+.010*(1-ease(i/7)));
    g.tag=BARK;limb(g,p,r,18,skin);
    const e=p.at(-1);g.tag=CAP;g.lathe(e.x,e.y,e.z,[[-.003,.0155],[.001,.0165],[.006,.0135],[.010,.006],[.011,0]],0xd6402c,20);
    const at=p.find(q=>q.y>t.y-.046)??p.at(-3);whipping(g,at,V(0,1,0),.0138,7,0xcf9a58,.0036);
    for(let i=0;i<2;i++)blade(g,p[12+i*9],d+i*2.2,.050,.015,i%2?0x86b944:0x5e9430);
    tuft(g,t.x+d*.076,floor,t.z+.014,rand,.7);
  }
  g.tag=CUT;g.cord([V(t.x-.082,t.y-.034,t.z+.012),V(t.x,t.y-.036,t.z+.013),V(t.x+.082,t.y-.034,t.z+.012)],.0098,0xe0a661,16);
  return g;
}
export function balance(parent,s,u){
  const w=s.track.scales,root=group(parent),bend=bender(root,u),stairs=s.track.edges[1],D=w.radius*.74;
  const plain=finish(u),red=finish(u);
  // The way down is the same rope walk as before, with its joint at each end.
  const L=stairs.start.distanceTo(stairs.end),x=Array.from({length:NODES},(_,i)=>stairs.live(i/(NODES-1),V()));
  bend.view(geometry('rope',L),{x,side:x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0});
  const {floor}=s.layout;
  trestle(stairs.start,floor).mesh(root,plain.mat);post(w,floor).mesh(root,plain.mat);
  const yoke=beam(w).mesh(root,plain.mat);yoke.position.copy(w.pivot);
  const cup=cap(w.radius).geometry(),cups=[0,1].map(i=>{
    const m=new Mesh(cup,i?plain.mat:red.mat);root.add(m);if(!i)tassel(m,w,D,red.mat);
    return m;
  });
  const nutMats=w.nuts.map(()=>({value:0}));
  const nuts=w.nuts.map((n,i)=>acorn().mesh(root,varnish(u,nutMats[i])));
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
