import { Group,Mesh } from 'three';
import { V,clamp,ease } from './layout.js';
import { Clay,TAU,group,random,spline } from './craft.js';
import { BARK,BRASS,CAP,CUT,DEW,GREEN,LAMP,PETAL,barkSkin,blend,carved,limb,ring } from './joinery.js';
import { bender,outward,ropeLay } from './linkage.js';
import { blade,button,moss,whipping } from './parts.js';
import { HANG,WHEEL } from './zip.js';

// The leaf lift of zip.js: two flower wheels on crooked boughs, the vine that
// runs round them, and the leaves that hang from it.
const POINTS=73,ARC=12,RUN=24;
const leaves=[[0x3f9a3c,0x9ad85a,0xf0f7b4],[0xd8572a,0xffb44a,0xfff0b0],[0xb92f5c,0xff8aa0,0xffe6c0]];
function glider(i,out){
  const g=new Clay(),[deep,light,vein]=leaves[i%3],R=.070,top=-.046;
  // A round leaf, held at its heart like a parasol, scalloped and drooping.
  g.grid(54,6,(u,v)=>{
    const a=u*TAU,n=Math.abs(Math.sin(a*4.5)),r=R*v*(.90+.13*n**.7),spoke=Math.sin(a*4.5+Math.PI/2)/.10,nerve=Math.exp(-spoke*spoke);
    const y=top+.012*(1-v*v)-.020*v**3+.0045*(1-n)*v*v*-1+.0028*Math.sin(a*9)*v*v;
    g.tag=GREEN;g.vertex(r*Math.sin(a),y+.0016*nerve*(1-v*.6),r*Math.cos(a),nerve>.45&&v>.05?vein:blend(light,deep,v*1.1-.1),(.80+.22*v));
  });
  g.tag=DEW;for(const [a,t,k] of [[.5,.6,.0042],[2.4,.45,.0030],[4.1,.7,.0036]])g.bean(R*t*Math.sin(a),top+.012*(1-t*t)-.020*t**3+k*.6,R*t*Math.cos(a),k,k*.8,k,0xcfeaf2,7,4,0);
  // A brass clip rolls on the vine and carries the stalk.
  g.tag=BRASS;
  for(const d of [-1,1])g.bean(d*.0068,.0060,0,.0022,.0118,.0118,0xf2bb55,12,5,0);
  const hook=spline([V(0,.0175,0),V(.0115,.010,0),V(.0118,-.004,0),V(.004,-.014,0),V(0,-.022,0)],6);g.cord(hook,.0026,0xe8ad48,5);
  g.tag=GREEN;g.cord([V(0,-.020,0),V(0,top+.012,0)],[.0042,.0055],0x8aa63c,10);
  whipping(g,V(0,-.030,0),V(0,1,0),.0056,4,0xd2402c,.0024);
  // Three vines down to a cup made from the cap of an acorn.
  const cup=.0385,y0=-HANG;
  for(let k=0;k<3;k++){
    const a=k/3*TAU+(out>0?Math.PI/2:-Math.PI/2)+Math.PI/3,p=[];
    for(let j=0;j<=20;j++){const t=j/20,r=.010+(cup-.008)*ease(t*1.15)+.0015*Math.sin(t*19+k);p.push(V(r*Math.sin(a),top+(y0+.006-top)*t,r*Math.cos(a)))}
    g.tag=GREEN;g.cord(p,p.map((_,j)=>.0022-.0005*Math.sin(j)),0x7fae37,5);
    for(let j=0;j<3;j++)g.leaf(p[6+j*5].x,p[6+j*5].y,p[6+j*5].z,a+(j%2?1:-1)*1.1,.017,.0055,-.003,j%2?light:deep);
    g.tag=BRASS;ring(g,V((cup-.002)*Math.sin(a),y0+.009,(cup-.002)*Math.cos(a)),.0052,.0015,0xf2bb55,14,false);
  }
  g.tag=BARK;g.grid(36,6,(u,v)=>{const a=u*TAU,b=v*Math.PI/2,s=Math.abs(Math.sin(a*9+v*8)*Math.sin(a*9-v*8))**.6,k=cup*(.95+.07*s);g.vertex(k*Math.cos(b)*Math.sin(a),y0+.004-k*.70*Math.sin(b),k*Math.cos(b)*Math.cos(a),0xa06c3c,.52+.62*s)});
  g.tag=CUT;const rim=[];for(let j=0;j<=36;j++)rim.push(V(cup*.965*Math.sin(j/36*TAU),y0+.0045,cup*.965*Math.cos(j/36*TAU)));g.cord(rim,.0036,0xe8b878,8);
  g.tag=GREEN;const rand=random(91+i);for(let j=0;j<30;j++){const q=j*2.4,r=.031*Math.sqrt((j+.5)/30),s=.0068+.003*rand();g.bean(r*Math.sin(q),y0-.0055+.002*(1-r/.03),r*Math.cos(q),s,s*.6,s,[0x7fa83a,0x9cc350,0x648f2e][j%3],5,3,.15)}
  // A bunch of berries to take hold of, on the side of the player.
  const x=-out;g.tag=GREEN;g.cord(spline([V(x*cup,y0+.004,0),V(x*(cup+.010),y0+.006,0),V(x*.0485,y0-.002,0)],5),.0026,0x7fae37,5);
  g.tag=CAP;for(const [dx,dy,dz,k] of [[.001,-.013,0,.0115],[-.002,-.010,.011,.0085],[-.002,-.011,-.0105,.0088],[.004,-.023,.005,.0075]]){g.bean(x*(.048+dx),y0+dy,dz,k,k,k,0xd8242a,10,6,0);g.bean(x*(.048+dx),y0+dy-k*.97,dz,k*.22,k*.14,k*.22,0x4a1512,7,4,0)}
  g.tag=GREEN;for(const d of [-1,1])g.leaf(x*.0485,y0-.001,0,x*Math.PI/2+d*1.0,.021,.0068,.004,d>0?light:deep);
  return g;
}
// A daisy that turns as a wheel: a grooved rim, and petals over and under it.
function wheel(seed){
  const g=new Clay(),R=WHEEL;
  g.tag=CUT;g.grid(36,6,(u,v,_,j)=>{const a=u*TAU,[r,y]=[[R*.62,.0062],[R*.97,.0068],[R*1.01,.0045],[R*.955,0],[R*1.01,-.0045],[R*.97,-.0068],[R*.62,-.0062]][j];g.vertex(r*Math.sin(a),y,r*Math.cos(a),j===3?0xa8703a:0xe8b26c,j===3?.7:1)});
  const col=seed?[0xff9ab8,0xffe3ec]:[0x8fa0ff,0xeaf0ff];
  for(let i=0;i<15;i++){const a=i/15*TAU;g.tag=PETAL;g.grid(4,5,(u,v)=>{const q=(u*2-1),w=.0118*Math.sin(Math.PI*Math.min(1,.10+.84*v))**.6*q,r=.012+.047*v,y=.0082+.0055*Math.sin(v*2.2)+.0025*q*q;g.vertex(r*Math.sin(a)+w*Math.cos(a),y+(i%2)*.0015,r*Math.cos(a)-w*Math.sin(a),blend(col[1],col[0],v*1.1-.1),.74+.28*v)},false)}
  g.tag=LAMP;g.bean(0,.0135,0,.0165,.0075,.0165,0xffc83e,22,9,0);
  g.tag=CAP;for(let i=0;i<34;i++){const a=i*2.4,r=.0150*Math.sqrt((i+.5)/34);g.bean(r*Math.sin(a),.0205-.0055*(r/.0155)**2,r*Math.cos(a),.0017,.0017,.0017,i%3?0xf09a22:0xffe08a,4,3,0)}
  return g;
}
function posts(z){
  const g=new Clay(),skin=barkSkin(0x46301f,0x93704a,7,.15),rand=random(437);
  for(const [hub,bank,dir] of [[z.near,z.start,-1],[z.home,z.end,1]]){
    const X=bank.x+z.out*.168,Z=bank.z+dir*.062,y=bank.y;
    // The wheel now stands alongside the narrow approach. Root it in
    // a branch under the beam, with a wide shoulder under the shoots.
    g.tag=BARK;g.cord([V(bank.x,y-.032,bank.z+dir*.03),V(X,y-.039,Z)],[.024,.037],0x825336,12);
    g.tag=CUT;g.lathe(X,y,Z,[[-.065,0],[-.05,.042],[-.008,.063],[0,.059],[0,0]],0xb5773b,18);
    const p=spline([V(X,y-.030,Z),V(X+z.out*.014,y+.075,Z+dir*.014),V(X+z.out*.006,hub.y-.035,Z+dir*.006),V(X-z.out*.022,hub.y+.048,Z-dir*.020),V(hub.x+z.out*.028,hub.y+.066,hub.z+dir*.016),V(hub.x,hub.y+.050,hub.z)],9);
    g.tag=BARK;limb(g,p,p.map((_,i)=>.0225-.0135*i/p.length+.010*(1-ease(i/6))),14,skin);
    // The pin, and a lantern flower that hangs from the crook.
    g.tag=BRASS;g.cord([V(hub.x,hub.y+.054,hub.z),V(hub.x,hub.y-.012,hub.z)],.0048,0xd79a45,12);g.bean(hub.x,hub.y-.012,hub.z,.0095,.0042,.0095,0xf2bb55,16,8,0);
    const c=p[27],l=V(c.x+z.out*.026,c.y-.045,c.z+dir*.012);
    g.tag=GREEN;g.cord(spline([c,V(c.x+z.out*.020,c.y+.012,c.z+dir*.008),V(l.x,l.y+.022,l.z)],6),.0022,0x7fae37,5);
    g.tag=PETAL;for(let i=0;i<6;i++)g.grid(4,7,(u,v)=>{const a=i/6*TAU+(u-.5)*1.15,w=.004+.0165*Math.sin(Math.min(1,v*1.25)*Math.PI*.55)+.006*Math.max(0,v-.75)*4;g.vertex(l.x+w*Math.sin(a),l.y+.022-.040*v-.004*Math.cos((u-.5)*3)*v,l.z+w*Math.cos(a),blend(0xff9a5c,0xffe0a0,v),.7+.3*v)},false);
    g.tag=LAMP;g.bean(l.x,l.y-.002,l.z,.0080,.0110,.0080,0xffe08a,14,9,0);
    g.tag=GREEN;g.bean(l.x,l.y+.022,l.z,.0070,.0045,.0070,0x6f9a34,12,6,0);
    for(let i=0;i<7;i++)blade(g,p[5+i*5],i*2.1+dir,.046+.018*rand(),.015,[0x7fae37,0x5f9630,0x93b944][i%3]);
    for(let i=0;i<5;i++){const a=i*1.257+.4,q=spline([V(X+.014*Math.sin(a),y+.030,Z+.014*Math.cos(a)),V(X+.036*Math.sin(a),y+.006,Z+.036*Math.cos(a)),V(X+.062*Math.sin(a+.2),y-.003,Z+.062*Math.cos(a+.2))],6);g.tag=BARK;limb(g,q,q.map((_,j)=>.0105-.0085*j/q.length),7,skin)}
    moss(g,14,i=>V(X+.034*Math.sin(i*2.4),y+.003,Z+.030*Math.cos(i*2.4)),rand,.9);
    button(g,V(X+z.out*.030,y,Z+dir*.026),.9,2);button(g,V(X+z.out*.006,y,Z+dir*.040),.62,5);
    whipping(g,p[40],p[41].clone().sub(p[40]).normalize(),.0122,5,0xd2402c,.0028);
  }
  return g;
}
export function lift(parent,s,u){
  const z=s.track.zip,root=group(parent),still=carved(u),L=z.total;
  // Points crowd round the wheels, where the vine bends.
  const at=[];for(let i=0;i<POINTS;i++)at.push(i<=RUN?i/RUN*z.line:i<=RUN+ARC?z.line+(i-RUN)/ARC*z.arc:i<=2*RUN+ARC?z.line+z.arc+(i-RUN-ARC)/RUN*z.line:2*z.line+z.arc+(i-2*RUN-ARC)/ARC*z.arc);
  const x=at.map(()=>V()),view={x,side:at.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0};
  // The cord is modelled one ring to a place on the loop, so it never stretches.
  const bend=bender(root,u,undefined,'',POINTS),g=new Clay();
  outward(g,()=>ropeLay(g,L,0,0,.0056,-L/2,L/2,Math.PI*Math.round(L*80)/L,6));bend.view(g,view);
  const wood=posts(z).mesh(root,still.mat),wheels=[z.near,z.home].map((p,i)=>{const m=wheel(i).mesh(root,still.mat);m.position.copy(p);return m});
  const views=z.list.map(f=>{const own=carved(u),hold=new Group(),m=new Mesh(glider(f.i,z.out).geometry(),own.mat);hold.add(m);root.add(hold);return {f,own,hold}});
  const a=V(),b=V();
  return k=>{
    const grow=Math.max(.001,ease(k*1.3-.15));root.visible=k>.001;bend.grow(grow);
    wood.scale.y=Math.max(.001,ease(k*1.3));wood.position.y=s.layout.y*(1-wood.scale.y);
    for(const m of wheels){m.scale.setScalar(grow);m.rotation.y=z.out*z.turn}
    for(let i=0;i<POINTS;i++){
      z.point(at[i],x[i]);
      // The side of the cord stays level, square to the way it runs.
      z.point(at[i]-.004,a);z.point(at[i]+.004,b);b.sub(a);view.side[i].set(b.z,0,-b.x).normalize();
    }
    for(const {f,own,hold} of views){
      hold.position.copy(f.p);hold.scale.setScalar(grow);hold.rotation.x=f.swing;
      hold.rotation.y=clamp(Math.sin(s.clock*1.3+f.i*2)*.05,-.1,.1);
      const calls=s.phase==='crossing'&&f.rest>.2&&!f.held;
      own.focus.value=Math.max(f.focus*.5,calls?.35+.35*Math.sin(s.clock*5):0);own.wave.value=f.wave;
    }
  };
}
