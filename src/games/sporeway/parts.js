import { V,ease } from './layout.js';
import { Clay,TAU,random,spline } from './craft.js';
import { BARK,BRASS,CAP,CUT,GREEN,RINGS,SEED,YARN,barkSkin,blend,limb } from './joinery.js';

// The base parts every crossing is built from: stumps, leaves, posts, cords
// and the things a hand locks a bridge with. They all wear `finish()`. Make a
// part better here and every bridge that uses it gets better.

// A smooth folded leaf that arches out and over.
export function blade(g,at,q,len,wide,col,{rise=.5,fall=.75,rib=0xb4d868,point=.62,tag=GREEN}={}){
  const s=Math.sin(q),c=Math.cos(q);g.tag=tag;
  g.grid(4,5,(u,t)=>{
    const e=u*2-1,w=e*Math.sin(Math.PI*Math.min(1,.04+.96*t**point))*wide,d=len*t;
    g.vertex(at.x+d*s+w*c,at.y+len*(rise*t-fall*t*t)+Math.abs(w)*.42+.0016*Math.sin(t*26)*Math.abs(e),at.z+d*c-w*s,Math.abs(e)<.2?rib:col,.62+.38*t-.08*Math.abs(e));
  },false);
}
// A cushion of moss lying on whatever `at(i)` finds.
export function moss(g,count,at,rand,size=1,greens=[0x6f9a34,0x93b944,0x54822f],tag=GREEN){
  g.tag=tag;
  for(let i=0;i<count;i++){const p=at(i),k=(.007+.009*rand())*size;g.bean(p.x,p.y,p.z,k*1.35,k*.62,k*1.35,greens[i%3],5,3,.18)}
}
// A small toadstool on a bent stalk.
export function button(g,at,k,lean,[deep,light]=[0xd8261c,0xf2492c]){
  const top=V(at.x+.02*k*Math.sin(lean),at.y+.045*k,at.z+.02*k*Math.cos(lean)),p=spline([at.clone(),V(at.x-.004*k,at.y+.022*k,at.z),top],5);
  g.tag=CAP;g.cord(p,p.map((_,i)=>(.0062-.0022*i/p.length)*k),0xfff0d4,6);
  g.grid(12,5,(u,v)=>{const q=u*TAU,b=v*Math.PI/2,r=.0185*k*Math.cos(b)*(1+.02*Math.sin(q*3));g.vertex(top.x+r*Math.sin(q),top.y-.003*k+.0155*k*Math.sin(b),top.z+r*Math.cos(q),blend(deep,light,v),.74+.26*v)});
  g.grid(12,2,(u,v)=>{const q=u*TAU,r=.0185*k*(1-v*.8);g.vertex(top.x+r*Math.sin(q),top.y-.003*k+.003*k*v,top.z+r*Math.cos(q),0xffedcb,.8-.25*v)});
  for(let i=0;i<8;i++){const q=i*2.4,b=.35+1.05*i/8,r=.0185*k*Math.cos(b);g.bean(top.x+r*Math.sin(q),top.y-.003*k+.0155*k*Math.sin(b),top.z+r*Math.cos(q),.0024*k,.0015*k,.0024*k,0xfff3d6,5,3,.1)}
}
// A tree stump to rest something on, `h` tall with a top `r` wide. It stands
// at the origin, so its rings run round its own heart.
export function stump(h,r,seed=0,small=false){
  const g=new Clay(),rand=random(907+seed*57),n=small?22:32,rows=small?12:18,p=[],w=[],skin=barkSkin(0x4a2e1e,0x9a6b45,seed*4.3+1,.17);
  for(let i=0;i<=rows;i++){
    const t=i/rows,b=.016*Math.sin(Math.PI*t);
    p.push(V(b*Math.sin(seed*2+1),h*t,b*Math.cos(seed*2+1)));
    w.push(r*(.70+.42*(1-ease(t*3.6))+.34*ease((t-.72)/.26)));
  }
  g.tag=BARK;limb(g,p,w,n,skin);
  // Pale new wood under the bark, then the rings.
  const edge=a=>w[rows]*skin(a,rows)[0];
  for(const [kind,rings] of [[CUT,[[1,0,0x8a5b38,.8],[.975,.0024,0xf3cf92,1],[.94,.0030,0xffe0a8,1]]],[RINGS,[[.94,.0030,0xe3ab68,1],[.7,.0026,0xdba05c,1],[.4,.0022,0xd1924e,1],[.12,.0020,0xb97840,1],[0,.0020,0xa86a38,1]]]]){
    g.tag=kind;g.grid(n,rings.length-1,(u,v)=>{const a=u*TAU,[k,y,col,shade]=rings[Math.round(v*(rings.length-1))];g.vertex(edge(a)*k*Math.sin(a),h+y,edge(a)*k*Math.cos(a),col,shade)});
  }
  g.tag=BARK;
  const roots=small?3:6;
  for(let i=0;i<roots;i++){
    const a=i/roots*TAU+.5*rand()+seed,d=r*(1.75+.8*rand()),q=spline([V(r*.5*Math.sin(a),.085+.03*rand(),r*.5*Math.cos(a)),V(r*.98*Math.sin(a),.034,r*.98*Math.cos(a)),V(r*1.4*Math.sin(a+.16),.012,r*1.4*Math.cos(a+.16)),V(d*Math.sin(a+.1),-.006,d*Math.cos(a+.1))],6);
    g.tag=BARK;limb(g,q,q.map((_,j)=>r*(.30-.24*j/q.length)),9,skin);
    if(i%2)moss(g,7,j=>{const e=q[2+j*2]??q.at(-1);return V(e.x+.012*(rand()-.5),e.y+r*.2*(1-j/9),e.z+.012*(rand()-.5))},rand,.9);
  }
  // Moss creeps up the damp side.
  const damp=seed*1.9+.6;
  moss(g,small?9:20,i=>{const t=.02+.34*(i/20)**1.4,a=damp+(rand()-.5)*(1.5-t),k=w[Math.round(t*rows)]*.97;return V(k*Math.sin(a),h*t+.01,k*Math.cos(a))},rand,1.1);
  moss(g,9,i=>{const a=damp+2.6+(i-4)*.13,k=r*.95;return V(k*Math.sin(a),h-.010-.008*rand(),k*Math.cos(a))},rand,.72);
  // Shelf fungi in a little flight of steps.
  g.tag=CAP;
  for(let k=0;k<(small?2:4);k++){
    const a=damp+3.4+.16*k,y=h*.52+.030*k,R=w[Math.round(.55*rows)]*.94,s=.030-.0045*k;
    // Banded like a real bracket, dark at the bark and pale at the lip.
    const X=R*Math.sin(a),Z=R*Math.cos(a);
    g.lathe(X,y,Z,[[-.0058,0,undefined,0xc99a68],[-.0052,s*.4,undefined,0xe2bd8a],[-.0030,s*.93,undefined,0xfbe3b8],[-.0010,s,undefined,0xfff0cf],[.0010,s*.93,undefined,0xf6c47c],[.0026,s*.78,undefined,0xe0883a],[.0036,s*.62,undefined,0x9c4a20],[.0042,s*.5,undefined,0xc4662a],[.0050,s*.34,undefined,0x8a3f1c],[.0052,0,undefined,0x8a3f1c]],0xe98d3c,14,.045);
  }
  // Shoots with broad leaves just under the rim, where it still lives.
  for(let k=0;k<3;k++){
    const a=damp+1.3+k*2.0+.3*rand(),R=w[Math.round(.84*rows)]*.9,o=V(R*Math.sin(a),h*.86,R*Math.cos(a)),q=spline([o,V(o.x*1.28,o.y+.006,o.z*1.28),V(o.x*1.5,o.y+.026,o.z*1.5)],6);
    g.tag=BARK;g.cord(q,q.map((_,i)=>.0052-.0030*i/q.length),0x7a5334,8);
    for(let i=0;i<6;i++)blade(g,q[Math.min(q.length-1,4+i*2)],a+(i%2?1:-1)*(1.15-.17*i)+.2*(rand()-.5),.050+.022*rand(),.0165,[0x6ea338,0x86b944,0x54882c][i%3]);
  }
  if(small)return g;
  for(let i=0;i<9;i++)blade(g,V(r*1.2*Math.sin(i*2.4+seed),0,r*1.2*Math.cos(i*2.4+seed)),i*2.4+seed,.075+.05*rand(),.010,[0x6f9a34,0x8fb544,0x54822f][i%3],{rise:1.25,fall:.8,rib:0x9cc350});
  for(const [a,d,k] of [[damp+4.6,1.5,1.25],[damp+5.0,1.72,.8],[damp+4.35,1.85,.95]])button(g,V(r*d*Math.sin(a),0,r*d*Math.cos(a)),k,a);
  return g;
}
// A cord of `plies` strands twisted round any line.
export function laid(g,points,r,col,plies=3,pitch=.02,n=8){
  const last=points.length-1,axis=V(),across=V(1,0,0),out=V();
  const at=[];let far=0;
  for(let j=0;j<=last;j++){
    axis.subVectors(points[Math.min(j+1,last)],points[Math.max(0,j-1)]).normalize();
    if(!j)across.set(Math.abs(axis.x)>.88?0:1,Math.abs(axis.x)>.88?1:0,0);else far+=points[j].distanceTo(points[j-1]);
    out.crossVectors(across,axis).normalize();across.crossVectors(axis,out);
    at.push([points[j],across.clone(),out.clone(),far]);
  }
  g.tag=YARN;
  for(let k=0;k<plies;k++)g.cord(at.map(([p,x,y,d])=>{const q=d/pitch*TAU+k*TAU/plies;return p.clone().addScaledVector(x,r*.5*Math.sin(q)).addScaledVector(y,r*.5*Math.cos(q))}),r*.56,k%2?blend(col,0x8a5a30,.25):col,n);
}
// Tight turns of thread round a line, to finish off an end.
export function whipping(g,p,dir,r,turns,col,step=.0030){
  const a=V(Math.abs(dir.y)>.9?1:0,Math.abs(dir.y)>.9?0:1,0).cross(dir).normalize(),b=dir.clone().cross(a),q=[];
  for(let i=0;i<=turns*10;i++){const t=i/10*TAU;q.push(p.clone().addScaledVector(dir,i/10*step).addScaledVector(a,r*Math.sin(t)).addScaledVector(b,r*Math.cos(t)))}
  g.tag=YARN;g.cord(q,step*.56,col,4);
}
// A turned post with a broad head that keeps a loop on. `p` is its foot.
export function bollard(g,p,h=.072,k=1,cap=0xd6402c){
  const {x,y,z}=p,row=(t,r,col,s)=>[h*t,r*k,undefined,col,s];
  g.tag=CUT;
  g.lathe(x,y-.006,z,[row(0,.027,0xc98f52),row(.06,.0285,0xe2a964),row(.13,.026,0xe2a964),row(.17,.019,0xb97b43),row(.24,.0168,0xe0a661),row(.5,.0162,0xe6ae69),row(.62,.0170,0xdfa25a),row(.70,.0245,0xe8b26c),row(.78,.0290,0xf0bd76),row(.90,.0285,0xf0bd76),row(.99,.0235,0xffd99a)],0xe2a964,16);
  g.tag=CAP;g.lathe(x,y-.006,z,[[h*.985,.0235*k],[h*1.05,.021*k],[h*1.13,.0135*k],[h*1.17,.005*k],[h*1.175,0]],cap,16);
  g.tag=BRASS;for(const [t,r] of [[.145,.0262],[.985,.0240]]){const q=[];for(let i=0;i<=24;i++)q.push(V(x+r*k*Math.sin(i/24*TAU),y-.006+h*t,z+r*k*Math.cos(i/24*TAU)));g.cord(q,.0021,0xe8ad48,6)}
  // Seated in a collar of moss and leaves.
  const rand=random(61);moss(g,9,i=>V(x+.031*k*Math.sin(i*2.4),y+.001,z+.031*k*Math.cos(i*2.4)),rand,.62);
  for(let i=0;i<6;i++)blade(g,V(x+.024*k*Math.sin(i*1.05),y+.001,z+.024*k*Math.cos(i*1.05)),i*1.05+.3,.034,.0095,i%2?0x7fae37:0x5f9630,{rise:.42,fall:.5});
}
// The button a finger pushes home to lock something. Its seat is the origin.
// A brass spring shows underneath while it stands proud.
const marks={gold:[0xf2a51e,0xffd257,0xfff3c4],red:[0xd8301f,0xf4563a,0xffe2a6],blue:[0x2f72d6,0x6fb2f6,0xfff0b8],rose:[0xe2528a,0xff9cc0,0xfff3c4],cream:[0xe9b45c,0xffe2a0,0xd8402c],wood:[0xb8402a,0xe2603c,0xffd996]};
export function pushpin(look='gold'){
  const [deep,light,star]=marks[look],g=new Clay(),R=.0190;
  g.tag=CAP;
  g.lathe(0,0,0,[[-.0012,0],[-.0012,R*.9],[0,R],[.0018,R*1.01,undefined,light],[.0036,R*.90,undefined,light],[.0044,R*.74,undefined,deep],[.0040,R*.66,undefined,deep],[.0046,R*.5,undefined,light],[.0054,R*.2,undefined,light],[.0055,0,undefined,light]],deep,40);
  g.tag=BRASS;const rim=[];for(let i=0;i<=40;i++)rim.push(V(R*1.01*Math.sin(i/40*TAU),.0004,R*1.01*Math.cos(i/40*TAU)));g.cord(rim,.0017,0xf0b64e,8);
  // A small flower pressed into the top.
  g.tag=SEED;for(let i=0;i<5;i++){const q=i/5*TAU;g.bean(.0052*Math.sin(q),.0052,.0052*Math.cos(q),.0030,.0010,.0030,star,10,5,0)}g.bean(0,.0060,0,.0022,.0011,.0022,deep,9,5,0);
  g.tag=BRASS;g.lathe(0,0,0,[[-.030,.0062],[-.001,.0062]],0xc98c42,16);
  const coil=[];for(let i=0;i<=150;i++){const t=i/150;coil.push(V(.0112*Math.sin(t*TAU*5),-.029+.028*t,.0112*Math.cos(t*TAU*5)))}g.cord(coil,.0015,0xf0b64e,7);
  return g;
}
// A wooden acorn on a tassel, to take hold of. It hangs from the origin.
export function toggle(){
  const g=new Clay(),h=-.050;
  laid(g,spline([V(0,.004,0),V(0,-.012,0),V(0,-.022,0)],6),.0052,0xd9b071);
  whipping(g,V(0,-.019,0),V(0,1,0),.0056,5,0xd2402c,.0026);
  g.tag=CAP;g.lathe(0,h,0,[[-.0215,0],[-.0212,.0016],[-.0190,.0042],[-.0155,.0098],[-.008,.0158],[.002,.0184],[.010,.0186]],0xe09a3e,30);
  g.tag=BARK;g.grid(34,12,(u,v)=>{const a=u*TAU,b=v*Math.PI/2,s=Math.abs(Math.sin(a*8+v*9)*Math.sin(a*8-v*9))**.6,k=.0212*(.95+.09*s);g.vertex(k*Math.cos(b)*Math.sin(a),h+.008+k*.86*Math.sin(b),k*Math.cos(b)*Math.cos(a),0x9a6638,.5+.66*s)});
  g.tag=BRASS;const rim=[];for(let i=0;i<=32;i++)rim.push(V(.0206*Math.sin(i/32*TAU),h+.0085,.0206*Math.cos(i/32*TAU)));g.cord(rim,.0022,0xf0b64e,8);
  // Loose threads under it.
  const rand=random(33);g.tag=YARN;
  for(let i=0;i<22;i++){const a=i*2.4,r=.0016*Math.sqrt(i),e=.006+.008*rand();g.cord([V(r*Math.sin(a),h-.020,r*Math.cos(a)),V((r+e*.5)*Math.sin(a),h-.032,(r+e*.5)*Math.cos(a)),V((r+e)*Math.sin(a),h-.046-.006*rand(),(r+e)*Math.cos(a))],[.0011,.0010,.0005],i%3?0xd2402c:0xf0b64e,4)}
  return g;
}
// A brass eye on a carved knee, where a cord leaves the bank. `out` points
// over the gap.
export function eyelet(g,p,out){
  const knee=spline([V(p.x,p.y-.004,p.z-out*.045),V(p.x,p.y+.012,p.z-out*.026),V(p.x,p.y+.013,p.z-out*.008),V(p.x,p.y+.011,p.z)],7);
  g.tag=CUT;g.cord(knee,knee.map((_,i)=>.0105-.0042*i/knee.length),0xe0a661,10);
  whipping(g,knee[9],knee[10].clone().sub(knee[9]).normalize(),.0102,5,0xd2402c,.0028);
  g.tag=BRASS;const q=[];for(let i=0;i<=26;i++){const a=i/26*TAU;q.push(V(p.x+.0085*Math.sin(a),p.y+.0085*Math.cos(a)-.001,p.z))}g.cord(q,.0024,0xf0b64e,8);
  const rand=random(19);moss(g,7,i=>V(p.x+.014*Math.sin(i*2.4),p.y-.002,p.z-out*(.044+.008*Math.cos(i*2.4))),rand,.6);
}
// The beam a bridge meets its bank on: a log laid along the lip, sawn flat on
// top for feet and flat in front for the bridge. Modelled lying along z, with
// its front at x=SEAT and its top at y=TREAD. Everything else is optional:
// `posts` stand at the ends, `ties` belay two ropes to them, `arms` reach out
// underneath to carry a weight.
export const SEAT=.026,TREAD=.027;
export function doorstep({half=.084,posts=[-1,1],ties=false,arms=false,cap=0xd6402c,seed=0}={}){
  const g=new Clay(),R=.040,n=28,rows=8,rand=random(313+seed),skin=barkSkin(0x4a2e1e,0x9a6b45,seed*3.1+2,.15);
  const edge=(a,j)=>{
    const [k,col,shade]=skin(a,j),r=R*k,x=r*Math.sin(a),y=r*Math.cos(a),top=y>TREAD-.001,front=x>SEAT-.001;
    return [Math.min(SEAT,x),Math.min(TREAD,y),top||front,col,shade];
  };
  for(const pass of [0,1]){
    // Bark first, then the two sawn faces with a pale worn corner.
    g.tag=pass?CUT:BARK;
    g.grid(n,rows,(u,v,_,j)=>{
      const a=u*TAU,[x,y,cut,col,shade]=edge(a,j),z=-half+2*half*v,worn=x>SEAT-.005&&y>TREAD-.006;
      // Whichever face the other pass draws is tucked away underneath.
      const k=cut===!!pass?1:.97;
      g.vertex(x*k,y*k,z,pass?worn?0xffe0a8:0xe6ad66:col,pass?1:shade);
    });
  }
  for(const end of [-1,1]){
    g.tag=CUT;g.grid(n,5,(u,v)=>{const a=u*TAU,[x,y]=edge(a,end<0?0:rows),k=1-v;g.vertex(x*k,y*k,end*(half+.0012*ease(v*9)),v<.1?0x8a5b38:v<.3?0xf6d292:0xe9b46d,1)});
    // Two turns of red cord keep the end from splitting.
    for(const back of [.010,.0158]){
      const p=[];for(let i=0;i<=36;i++){const a=i/36*TAU;p.push(V(Math.min(SEAT+.0016,R*1.04*Math.sin(a)),Math.min(TREAD+.0012,R*1.04*Math.cos(a)),end*(half-back)))}
      g.tag=YARN;g.cord(p,.0029,0xd2402c,5);
    }
  }
  for(const d of posts){
    bollard(g,V(-.006,TREAD,d*(half-.030)),.046,.60,cap);
    if(!ties)continue;
    // The rope comes up over the front edge and is made fast round the post.
    const z=d*(half-.030),p=[V(SEAT+.004,.0095,d*.041),V(SEAT+.0005,TREAD-.004,d*.043),V(SEAT-.010,TREAD+.0085,d*.047)];
    for(let i=0;i<=40;i++){const q=-.9*d+d*i/40*TAU*2.6;p.push(V(-.006+.0172*Math.cos(q),TREAD+.0125+.0105*i/40*2,z+.0172*Math.sin(q)))}
    laid(g,[...spline(p.slice(0,4),6),...p.slice(4)],.0052,0xcf9a58,3,.018,5);
    const e=p.at(-1);whipping(g,e.clone().add(V(.004,0,0)),V(1,0,0),.0055,4,0xd2402c,.0024);
  }
  if(arms)for(const d of [-1,1]){
    // A knee that grows out from under the beam and cups the log.
    const p=spline([V(-.018,-.030,d*.050),V(.006,-.064,d*.046),V(SEAT+.030,-.072,d*.041),V(SEAT+.062,-.058,d*.046),V(SEAT+.078,-.030,d*.062)],9);
    g.tag=BARK;limb(g,p,p.map((_,i)=>.0160-.0085*i/p.length),18,skin);
    const e=p.at(-1);g.tag=CUT;g.bean(e.x,e.y,e.z,.0072,.0030,.0072,0xf0bd76,12,6,0);
    for(let i=0;i<2;i++)blade(g,p[20+i*8],(d>0?0:Math.PI)+(i?.7:-.5),.040,.013,i?0x7fae37:0x5f9630);
  }
  // Moss and seedlings in the corner behind, never in the way of feet.
  moss(g,16,i=>{const d=i%2?1:-1;return V(-.030+.010*rand(),TREAD-.006-.006*rand(),d*(half-.004-.034*rand()))},rand,.72);
  for(let i=0;i<8;i++){const d=i%2?1:-1;blade(g,V(-.026,TREAD-.004,d*(half-.006-.006*i)),d*.4+(d>0?0:Math.PI)+.5*(rand()-.5)+(i>3?-1:0)*d,.030+.014*rand(),.0085,i%3?0x7fae37:0x5f9630,{rise:.75,fall:.6})}
  button(g,V(-.030,TREAD-.004,-(half-.014)),.62,2.4);button(g,V(-.034,TREAD-.006,-(half-.027)),.42,4);
  return g;
}
// Give everything added since `from` another material or carrier.
export function retag(g,from,tag){for(let i=from;i<g.parts.length;i++)g.parts[i]=tag}
// The root crown a leaf grows from, gripping the lip it stands on. The stem
// leaves towards +z at the origin, and its top stays level with y=0.
export function crown(seed=0){
  const g=new Clay(),rand=random(511+seed),skin=barkSkin(0x3c2a18,0x8a6238,seed+4,.2);
  g.tag=BARK;
  const body=spline([V(0,-.030,-.052),V(0,-.026,-.030),V(0,-.034,0),V(0,-.040,.030),V(0,-.036,.058)],8);
  limb(g,body,body.map((_,i)=>.012+.026*Math.sin(Math.PI*(.12+.76*i/body.length))),18,skin);
  // Papery brown scales lap over one another towards the stem.
  for(let row=0;row<5;row++)for(let i=0;i<13;i++){
    const a=(i+row*.5)/13*TAU,top=Math.cos(a),R=.040-.003*Math.abs(row-2),z=-.024+.017*row;
    if(top>.55)continue;
    blade(g,V(R*Math.sin(a),-.034+R*.92*top,z),Math.atan2(Math.sin(a)*.55,1)+.2*(rand()-.5),.036+.010*rand(),.0095,[0xa9763f,0x8b5a2e,0xc49456][(i+row)%3],{rise:.16*top+.10,fall:.20,rib:0xd9b277,tag:BARK});
  }
  // A green sheath carries feet from the bank onto the stem.
  g.tag=GREEN;
  g.grid(20,18,(u,v)=>{
    const e=u*2-1,z=-.062+.100*v,w=.050*Math.sqrt(Math.max(0,1-(1-Math.min(1,v*1.5))**2.4))*(1-.28*ease((v-.45)/.55));
    g.vertex(e*w,.0026-.0026*ease((v-.7)/.3)+.0016*Math.abs(Math.sin(e*9))*(1-v)-.020*Math.max(0,Math.abs(e)-.78)**1.5*4,z,Math.abs(Math.sin(e*12))>.9?0xb9d468:blend(0x6a9434,0x93b64a,v),.8+.2*v);
  },false);
  // Roots creep back over the bank and down its face.
  for(let i=0;i<8;i++){
    const d=i%2?1:-1,k=.6+.5*rand(),back=i<5;
    const p=back?spline([V(d*.026,-.016,-.014-.006*i),V(d*(.050+.010*k),-.002,-.030-.010*i),V(d*(.072+.030*k),.002,-.040-.014*i*k),V(d*(.095+.045*k),-.005,-.052-.020*i*k)],7):
      spline([V(d*.022,-.042,.010),V(d*(.040+.012*k),-.060,.014),V(d*(.046+.020*k),-.100*k-.02,.012),V(d*(.040+.030*k),-.150*k-.02,.008)],7);
    g.tag=BARK;limb(g,p,p.map((_,j)=>.0092-.0078*j/p.length),8,skin);
  }
  moss(g,18,i=>{const d=i%2?1:-1;return V(d*(.050+.030*rand()),.001,-.060+.050*rand())},rand,.8);
  // Two young croziers, still curled.
  for(const [d,h,z] of [[-1,.085,-.034],[1,.060,-.046]]){
    const p=[];for(let i=0;i<=56;i++){const t=i/56;if(t<.5)p.push(V(d*(.056+.010*t*2),h*t*2,z));else{const q=(t-.5)*2,r=.016*(1-.86*q),a=q*TAU*1.45;p.push(V(d*.066,h+r*Math.sin(a),z+.016-r*Math.cos(a)))}}
    g.tag=GREEN;g.cord(p,p.map((_,i)=>.0062-.0036*i/57),0x86ab40,6);
    for(let i=8;i<54;i+=3){const e=p[i];g.bean(e.x+d*.004,e.y,e.z,.0030,.0016,.0030,0xb9874a,6,4,.1)}
  }
  return g;
}
