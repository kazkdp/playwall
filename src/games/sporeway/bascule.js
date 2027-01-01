import { V,ease } from './layout.js';
import { Clay,TAU,group,random } from './craft.js';
import { BRASS,CUT,GREEN,finish } from './joinery.js';
import { bollard,whipping } from './parts.js';
import { RING } from './drawbridge.js';
import { bender,ends,lash,outward,ropeLay,twig,tag } from './linkage.js';

// Two decks of split twigs on green canes, their pull ropes and one stout peg.
const ROPE=6,CORD=5,CANE=7,RAIL=.041,SINK=-.021,GIRTH=.0088;
function beam(g,L,x){
  // Jointed cane, thickened at every node.
  g.grid(16,96,(u,v)=>{
    const q=u*TAU,z=(v-.5)*L,ring=Math.exp(-(((z+L/2)/.085-Math.round((z+L/2)/.085))**2)*420);
    const r=GIRTH*(.94+.2*ring);
    g.tag=tag(CANE,v);
    g.vertex(x+r*Math.sin(q),SINK+r*Math.cos(q),z,ring>.45?0xc9b35c:0x87a23f,.82+.2*Math.cos(q)-.18*ring);
  });
}
function deck(L,end){
  const g=new Clay(),rand=random(end?118:57);
  for(const x of [-RAIL,RAIL])outward(g,()=>beam(g,L,x));
  const n=Math.max(4,Math.round(L/.027));
  for(let i=0;i<n;i++){
    const z=-L/2+(i+.5)*L/n,r=.0088+rand()*.0012;
    twig(g,L,z,r,.055+rand()*.005,rand);
    for(const x of [-RAIL,RAIL])lash(g,L,x,z,r);
  }
  ends(g,L,[end]);
  return g;
}
function pull(L){
  const g=new Clay();
  outward(g,()=>ropeLay(g,L,0,0,.0068,-L/2,L/2,Math.PI*Math.round(L*56)/L,ROPE));
  // The knot at the beam, then a bound splice and a fat round loop.
  g.tag=tag(CORD,0);
  for(const [dx,dz,r] of [[0,.004,.0125],[.004,.011,.0105],[-.003,-.004,.0105]]){
    const k=[];for(let i=0;i<=18;i++){const q=i/18*TAU;k.push(V(dx+r*Math.sin(q),r*Math.cos(q),dz-L/2+.004*Math.sin(q*2)))}
    g.cord(k,.0052,0xc6924b,8);
  }
  g.tag=tag(CORD,1);
  for(let i=0;i<6;i++){
    const k=[];for(let j=0;j<=16;j++){const q=j/16*TAU;k.push(V(.0088*Math.sin(q),.0088*Math.cos(q),L/2-.021+i*.0042))}
    g.cord(k,.0024,i%2?0xc4402f:0xd9543c,6);
  }
  const ring=[];
  for(let i=0;i<=44;i++){const q=i/44*TAU;ring.push(V(RING*.86*Math.sin(q)*(1-.12*Math.cos(q)),0,L/2+RING-RING*Math.cos(q)))}
  g.cord(ring,.0064,0xd2a05a,10);
  return g;
}
function spring(g,x,y,z,side,dir){
  // A fiddlehead coil on both sides of the hinge.
  const p=[];
  for(let i=0;i<=52;i++){
    const t=i/52,q=t*TAU*2.4,r=.034*(1-.82*t);
    p.push(V(x+side*(.004+.006*t),y+r*Math.cos(q)-.012,z+dir*r*Math.sin(q)));
  }
  g.tag=GREEN;g.cord(p,p.map((_,i)=>.0072*(1-.45*i/52)),0x86ac3b,12);
  // Brown down on its back, like a real one.
  for(let i=3;i<48;i+=2){const e=p[i];g.bean(e.x+side*.0055,e.y,e.z,.0028,.0017,.0030,0xb9874a,6,4,.1)}
  g.bean(p.at(-1).x,p.at(-1).y,p.at(-1).z,.008,.008,.008,0xb5cf57,10,7,0);
}
export function bascule(parent,s,u){
  const d=s.track.draw,root=group(parent),bend=bender(root,u),L=d.length;
  const cross=V(1,0,0),decks=[],coils=[],still=finish(u);
  for(const leaf of d.leaves){
    // Both decks are drawn from the departure side, so the acorn halves meet.
    const x=leaf.i?[...leaf.x].reverse():leaf.x,none=[0,0];
    const p={x,side:x.map(()=>cross),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0,leaf,end:leaf.i?0:1};
    bend.view(deck(L,p.end),p);decks.push(p);
    const g=new Clay();
    for(const side of [-1,1])spring(g,side*.066,0,0,side,leaf.dir);
    const coil=g.mesh(root,still.mat);coil.position.copy(leaf.hinge);coils.push(coil);
    const R=leaf.reach-RING;
    const r={x:leaf.rope,side:leaf.rope.map(()=>V(.707,0,.707)),length:R,spin:none,open:none,focus:0,wave:9,from:-R/2,leaf};
    bend.view(pull(R),r);leaf.view=r;
  }
  // One stout post on the stump, with a wide head that keeps the loops on.
  const {x,y,z}=d.peg,own=finish(u),post=new Clay();
  bollard(post,V(x,y-.032,z),.082,.80,0xf0a02c);const pin=post.mesh(root,own.mat);
  // Each half turns on an axle let into its beam.
  const axles=new Clay();
  for(const leaf of d.leaves){
    const h=leaf.hinge,r=V(h.x,h.y-.012,h.z);
    axles.tag=CUT;axles.cord([-.079,-.06,0,.06,.079].map(q=>V(r.x+q,r.y,r.z)),.0078,0xe0a661,16);
    for(const q of [-1,1]){axles.tag=BRASS;axles.bean(r.x+q*.080,r.y,r.z,.0035,.0105,.0105,0xf0b64e,18,8,0);whipping(axles,V(r.x+q*.060,r.y,r.z),V(1,0,0),.0084,3,0xd2402c,.0030)}
  }
  axles.mesh(root,still.mat);
  return k=>{
    const grow=ease(k);bend.grow(grow);root.visible=k>.001;
    pin.position.y=-.05*(1-grow);
    own.focus.value=d.leaves.some(l=>l.held)&&!d.closed?.7+.6*Math.sin(s.clock*6):0;
    d.leaves.forEach((leaf,i)=>{
      const p=decks[i],r=leaf.view;
      coils[i].scale.setScalar(grow);coils[i].rotation.x=-leaf.dir*(leaf.angle-1.2)*.9;
      p.spin[p.end]=d.closed?Math.max(0,1-d.wave*2.4):0;
      p.open[p.end]=leaf.hooked&&!d.closed?.8:0;
      p.wave=d.closed?d.wave:9;p.from=(p.end?.5:-.5)*L;
      r.focus=Math.max(leaf.focus,!leaf.hooked&&!leaf.held&&s.phase==='crossing'?.3+.3*Math.sin(s.clock*4+i*2):0);
      r.wave=leaf.hooked?leaf.wave:9;r.from=r.length/2;
      // The loop turns flat as it slides over the peg.
      const flat=leaf.hooked?1:leaf.near;
      for(const v of r.side)v.set(.707*(1-flat),0,.707+.293*flat).normalize();
    });
  };
}
