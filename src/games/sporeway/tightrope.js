import { Matrix4 } from 'three';
import { V,ease } from './layout.js';
import { Clay,TAU,group,random,spline } from './craft.js';
import { BARK,BRASS,CUT,YARN,barkSkin,finish,limb } from './joinery.js';
import { bender,outward,ropeLay } from './linkage.js';
import { blade,bollard,moss,whipping } from './parts.js';
import { KNOTS,LOOP,THICK } from './rope.js';

// The reel it comes off, the rope itself, its loop and the bollard.
const HUB=.033;
function eye(){
  const g=new Clay(),ring=[];
  // Spliced back into itself, and bound in red.
  for(let i=0;i<=52;i++){const q=i/52*TAU;ring.push(V(LOOP*.9*Math.sin(q)*(1-.16*Math.cos(q)),0,-LOOP*Math.cos(q)))}
  const strand=(r,k)=>ring.map((p,i)=>{const q=i/52*TAU*7+k,o=V(p.x,0,p.z).normalize();return p.clone().addScaledVector(o,r*Math.sin(q)).add(V(0,r*Math.cos(q),0))});
  g.tag=YARN;for(let k=0;k<3;k++)g.cord(strand(.0048,k*TAU/3),.0054,k%2?0xb98345:0xcf9a58,8);
  whipping(g,V(0,0,-LOOP-.030),V(0,0,1),THICK*.98,9,0xd2402c,.0031);
  g.tag=BRASS;const band=[];for(let i=0;i<=24;i++)band.push(V(THICK*1.02*Math.sin(i/24*TAU),THICK*1.02*Math.cos(i/24*TAU),-LOOP-.001));g.cord(band,.0024,0xf0b64e,8);
  return g;
}
function reel(l){
  // A slice of a log behind, and a round knob in front, so the coil shows.
  const g=new Clay(),R=l.radius+.006,x0=-THICK-.003,skin=barkSkin(0x4f3020,0x9a6a42,3.1,.05);
  const disc=(x,r,thick,dir)=>{
    g.tag=BARK;g.grid(72,4,(u,v)=>{const a=u*TAU,[k,c,s]=skin(a,Math.round(v*4));g.vertex(x-thick*v,r*k*Math.sin(a),r*k*Math.cos(a),c,s)});
    for(const side of [0,1]){
      // The years of the slice, closer together towards the bark.
      const draw=()=>g.grid(72,30,(u,v,_,j)=>{const a=u*TAU,k=r*skin(a,side*4)[0]*(1-v)*(1+.012*Math.sin(a*3+1)*Math.sin(v*3.14));g.vertex(x-thick*side+(side?-1:1)*.0016*ease(v*7),k*Math.sin(a),k*Math.cos(a),j<2?0xf6d79c:j%3===0?0xb9793f:j%3===1?0xe2a964:0xd99c56,1)});
      g.tag=CUT;side?draw():outward(g,draw);
    }
  };
  disc(x0,R,.014);
  g.tag=CUT;
  const knob=()=>g.grid(36,9,(u,v)=>{const a=u*TAU,[x,r]=[[-THICK-.004,HUB],[THICK+.001,HUB],[THICK+.002,HUB*1.5],[THICK+.006,HUB*1.58],[THICK+.011,HUB*1.5],[THICK+.013,HUB*1.2],[THICK+.0125,HUB*1.05],[THICK+.015,HUB*.9],[THICK+.017,HUB*.5],[THICK+.0175,0]][Math.round(v*9)];g.vertex(x,r*Math.sin(a),r*Math.cos(a),v>.6&&v<.72?0xb9783c:0xe8b26c,1)});
  knob();
  g.tag=BRASS;const rim=[];for(let i=0;i<=40;i++)rim.push(V(THICK+.0125,HUB*1.3*Math.sin(i/40*TAU),HUB*1.3*Math.cos(i/40*TAU)));g.cord(rim,.0022,0xf0b64e,8);
  for(let i=0;i<5;i++){const a=i/5*TAU;g.bean(THICK+.0165,HUB*.55*Math.sin(a),HUB*.55*Math.cos(a),.0022,.0032,.0032,0xf0b64e,9,6,0)}
  return g;
}
function frame(l,floor){
  const g=new Clay(),rand=random(271),{reel:c,lip,start}=l,skin=barkSkin(0x4a2d1c,0x8f6240,2,.13),back=start.z;
  // Two crooked boughs grow out of the bank and hold the axle.
  for(const d of [-1,1]){
    const x=c.x+d*(d*l.inward>0?THICK+.030:THICK+.034);
    const q=spline([V(c.x+d*.058,lip.y-.030,back-.045),V(x+d*.012,lip.y-.052,back+.008),V(x+d*.004,c.y+(lip.y-c.y)*.42,back+(c.z-back)*.52),V(x,c.y,c.z)],10);
    g.tag=BARK;limb(g,q,q.map((_,i)=>.0165-.0085*i/q.length),18,skin);
    g.tag=BRASS;g.bean(x,c.y,c.z,.0085,.0115,.0115,0xf0b64e,18,10,0);
    for(let i=0;i<4;i++)blade(g,q[6+i*5],d*(1.2+.3*i)+(i%2?.8:0),.040+.014*rand(),.013,i%2?0x7fae37:0x5f9630);
    moss(g,8,i=>{const e=q[2+i];return V(e.x,e.y+.013,e.z+.01*(rand()-.5))},rand,.7);
  }
  g.tag=BRASS;g.cord([V(c.x-THICK-.03,c.y,c.z),V(c.x+THICK+.03,c.y,c.z)],.0055,0xd79a45,12);
  // The roller on the lip, between two cheeks.
  const y=lip.y+THICK*.2-.0215,z=lip.z-.006;
  g.tag=CUT;g.cord([-1,-.82,-.5,0,.5,.82,1].map(k=>V(lip.x+k*.032,y,z)),[.0125,.0120,.0092,.0082,.0092,.0120,.0125],0xe8b26c,20);
  g.tag=BRASS;for(const d of [-1,1])g.bean(lip.x+d*.034,y,z,.0035,.0065,.0065,0xf0b64e,14,8,0);
  return g;
}
export function tightrope(parent,s,u){
  const l=s.track.rope,root=group(parent),plain=finish(u),own=finish(u),L=l.length,{floor}=s.layout;
  const bend=bender(root,u,undefined,'',KNOTS),g=new Clay();
  outward(g,()=>ropeLay(g,L,0,0,THICK,-L/2,L/2,Math.PI*Math.round(L*36)/L,6));
  const view={x:l.x,side:l.x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0};
  bend.view(g,view);
  const loop=eye().mesh(root,own.mat),wheel=reel(l).mesh(root,plain.mat),still=frame(l,floor);
  // The saddle where the rope crosses the far lip, and the bollard.
  const foot=V(l.post.x,l.end.y,l.post.z),to=finish(u),post=new Clay();
  still.tag=CUT;still.cord([V(l.far.x-.030,l.far.y-.008,l.far.z+.004),V(l.far.x,l.far.y-.0125,l.far.z+.004),V(l.far.x+.030,l.far.y-.008,l.far.z+.004)],[.0095,.0085,.0095],0xe0a661,14);
  still.tag=CUT;still.cord([V(l.end.x,l.end.y-.016,l.end.z+.03),foot.clone().setY(l.end.y-.018)],.022,0xd69752,10);
  bollard(post,foot);const peg=post.mesh(root,to.mat),rest=still.mesh(root,plain.mat);
  const axes=new Matrix4(),x=V(),y=V(),z=V();
  return k=>{
    const grow=Math.max(.001,ease(k));root.visible=k>.001;bend.grow(grow);
    wheel.position.copy(l.reel);wheel.scale.setScalar(grow);if(l.inward<0)wheel.rotation.y=Math.PI;
    wheel.rotation.x=(l.inward<0?1:-1)*-l.spin;
    rest.position.y=-.03*(1-grow);peg.scale.y=grow;peg.position.y=l.end.y*(1-grow);
    z.copy(l.lay);x.set(1,0,0).addScaledVector(z,-z.x).normalize();y.crossVectors(z,x);
    loop.quaternion.setFromRotationMatrix(axes.makeBasis(x,y,z));loop.position.copy(l.ring);loop.scale.setScalar(grow);
    const waits=s.phase==='crossing'&&!l.hooked;
    own.focus.value=Math.max(l.focus*.6,waits&&!l.held?.35+.35*Math.sin(s.clock*4.4):0);
    to.focus.value=waits&&l.held?.45+.35*Math.sin(s.clock*6):0;
    view.wave=l.hooked?l.wave:9;view.from=L/2;
  };
}
