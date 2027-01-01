import { Mesh } from 'three';
import { V,ease } from './layout.js';
import { Clay,TAU,group,random,spline } from './craft.js';
import { KNOT,RING,lean } from './vine.js';
import { bender,ropeLay,outward,tag } from './linkage.js';
import { PETAL,SEED,GREEN,BARK,CAP,CUT,HULL,LAMP,SILK,BRASS,LIFT,finish,landing,limb,barkSkin,tuft,ring,winding } from './joinery.js';

// Four little boats for vine.js to swing. Each has its own hull, rope, post
// and handle, and all of them carry the same four rings for the same hooks.
const looks={
  pod:{wide:.047,deep:.053,cord:0x7fae37,rim:0xb4dc5c,out:0x6fb52c,inn:0xc9e58a,hook:0x86b03a,metal:GREEN,path:{col:0x9ccb4a,tip:0xb9dd6a,rim:0xdcf09c}},
  walnut:{wide:.055,deep:.056,cord:0xc79a55,rim:0xe0b578,out:0xa97443,inn:0x8a5632,hook:0xe2a63f,metal:BRASS,path:{col:0xd9a25e,tip:0xe9ba78,rim:0xffdca0}},
  bell:{wide:.050,deep:.054,cord:0x6f9a58,rim:0xc9b4ff,out:0x6a55d8,inn:0xa994f6,hook:0x7c69d6,metal:GREEN,path:{col:0x9c86ee,tip:0xb8a6fa,rim:0xe2d8ff}},
  puff:{wide:.053,deep:.050,cord:0xd8c487,rim:0xf0dc9c,out:0xd3b25f,inn:0xa98442,hook:0xd9bd6e,metal:GREEN,path:{col:0xe0c476,tip:0xeed694,rim:0xfff0bf}},
};
const sheer=t=>.013+.021*Math.abs(t)**3;
function hull(w,look){
  const g=new Clay(),k=looks[look],L=w.half+.008,W=k.wide,rand=random(61);
  const wide=t=>W*(1-.60*Math.abs(t)**2.7);
  const rise=t=>sheer(t)+(look==='bell'?.0045*Math.cos(t*Math.PI*5):0);
  const keel=t=>k.deep*(1-Math.abs(t)**3.4)**.62;
  const skin=(inner)=>g.grid(inner?30:56,72,(u,v)=>{
    const t=v*2-1,q=(u-.5)*Math.PI,side=Math.sin(q),down=Math.cos(q),e=Math.abs(side);
    let r=wide(t)*(inner?.9:1),d=(rise(t)+keel(t))*(inner?.9:1),col=inner?k.inn:k.out,shade=inner?.5+.5*e:.66+.34*e,out=0;
    g.tag=inner?HULL:look==='walnut'?BARK:HULL;
    if(!inner&&look==='pod'){out=.0026*Math.cos(t*Math.PI*w.seats)*(1-t*t);shade*=.95+.08*Math.cos(t*Math.PI*w.seats);if(e<.1)col=0x97cf4a}
    if(!inner&&look==='walnut'){
      // Deep wrinkles that branch, and a thick seam along the rim.
      const a=Math.abs(Math.sin(t*9+3*Math.sin(q*2.1)+1.4*Math.sin(t*23+q*3)))**.5,b=Math.abs(Math.sin(q*7+2.2*Math.sin(t*7)+Math.sin(t*19)))**.5;
      const m=Math.min(a,b);out=-.0052*(1-m)*(1-ease((e-.9)/.08))+.0022*ease((e-.9)/.08);shade=.46+.56*m;if(m<.35)col=0x6b4123;
    }
    if(!inner&&look==='bell'){const m=Math.abs(Math.cos(q*3))**4;out=.0022*m;shade*=.84+.24*m;if(m>.6)col=0x8d78ee}
    if(look==='puff'){
      // Woven straw: over one rib, under the next.
      const rib=Math.round((t+1)*17),weft=Math.round(u*20),over=Math.sin((t+1)*17*Math.PI)*Math.sin(u*20*Math.PI)*((rib+weft)%2?1:-1);
      out=(inner?.0008:.0020)*over;shade*=.80+.26*over;
    }
    const s=1+out/W;g.vertex(r*side*s,rise(t)-d*down*s,t*L*(1+out*.5),col,shade);
  },false);
  skin(false);skin(true);
  // The two skins meet under a rounded rim.
  const thick=look==='walnut'?.0046:look==='puff'?.005:.0036;
  for(const d of [-1,1]){
    const p=[];for(let i=0;i<=72;i++){const t=i/36-1;p.push(V(d*wide(t)*.96,rise(t),t*L))}
    if(look==='puff'){
      for(const ply of [0,1,2]){g.tag=GREEN;g.cord(p.map((v,i)=>V(v.x+.0032*Math.sin(i*.9+ply*2.09),v.y+.0032*Math.cos(i*.9+ply*2.09),v.z)),.0027,ply?k.rim:0xc9a85a,6)}
    }else{g.tag=look==='walnut'?CUT:GREEN;g.cord(p,thick,k.rim,9)}
  }
  for(const end of [-1,1]){
    const p=[];for(let i=0;i<=14;i++){const q=(i/14-.5)*Math.PI;p.push(V(wide(1)*.96*Math.sin(q),rise(1)-(rise(1)+keel(1))*.9*Math.cos(q)*.4,end*L))}
    g.tag=GREEN;g.cord(p,thick*.9,k.rim,8);
  }
  if(look==='bell')for(const d of [-1,1])for(let i=0;i<5;i++){
    // The tips of the flower curl back over the rim.
    const t=(i+.5)/5*2-1,x=d*wide(t),y=rise(t);g.tag=PETAL;
    g.grid(8,10,(u,v)=>{const e=(u*2-1)*(1-v**1.6),q=v*2.7;g.vertex(x+d*(.004+.014*Math.sin(q)),y-.002+.013*(1-Math.cos(q))*.55,t*L+e*.021,v>.6?0xd6c8ff:0x8f7bf0,.8+.25*v)},false);
  }
  seats(g,w,look,rand);
  harness(g,w,look,L,wide,rise,rand);
  return g;
}
// Somewhere soft to stand, level with the banks.
function seats(g,w,look,rand){
  for(let i=0;i<w.seats;i++){
    const z=((w.seats-1)/2-i)*.079;
    if(look==='pod'){g.tag=CAP;g.grid(30,16,(u,v)=>{const q=u*TAU,p=v*Math.PI,y=.022*Math.cos(p);g.vertex(.030*Math.sin(p)*Math.sin(q),Math.min(0,y-.0185),z+.030*Math.sin(p)*Math.cos(q),0x8fd43a,.8+.2*Math.cos(p*.5))})}
    else if(look==='walnut'){
      g.tag=GREEN;
      for(let j=0;j<26;j++){const q=j*2.4,r=.030*Math.sqrt((j+.5)/26),s=.0078+.003*rand();g.bean(r*Math.sin(q),-.0075+.004*(1-r/.03),z+r*Math.cos(q)*1.2,s,s*.62,s,[0x7fa83a,0x9cc350,0x648f2e][j%3],8,5,.15)}
    }else if(look==='bell'){
      g.tag=LAMP;g.bean(0,-.013,z,.027,.0125,.032,0xffd071,22,10,.02);
      g.tag=SEED;for(let j=0;j<34;j++){const q=j*2.4,r=.024*Math.sqrt((j+.5)/34);g.bean(r*Math.sin(q),-.0022-.004*(r/.024)**2,z+1.15*r*Math.cos(q),.0024,.0018,.0024,j%3?0xffbf3a:0xfff0ae,6,4,0)}
    }else{
      g.tag=SILK;g.bean(0,-.012,z,.030,.0115,.034,0xfff8ea,20,9,.05);
      for(let j=0;j<46;j++){const q=j*2.4,r=.030*Math.sqrt((j+.5)/46);g.leaf(r*Math.sin(q),-.007,z+1.1*r*Math.cos(q),q,.015,.0022,.003,j%2?0xffffff:0xf3e6c8)}
    }
  }
}
// Handles rise straight from either end, clear of every hat, and meet at the
// knot. Each has a horn on both sides with a ring for the hooks.
function harness(g,w,look,L,wide,rise,rand){
  const k=looks[look],brass=look==='walnut';
  for(const end of [-1,1])for(const d of [-1,1]){
    const p=[];for(let i=0;i<=30;i++){const t=i/30,x=d*wide(.97)*(1-t)**.9,y=rise(1)+(KNOT-rise(1))*t;p.push(V(x+.0016*Math.sin(t*22)*(1-t),y,end*(L-.005)*(1-t**1.9)))}
    g.tag=GREEN;g.cord(p,p.map((_,i)=>.0046-.0010*i/30),k.cord,9);
    // The horn: out from the corner, then level, ending in the eye.
    const eye=V(d*RING.x,RING.y,end*(w.half+RING.z)),root=V(d*wide(.9)*.9,rise(.9)-.002,end*L*.9);
    const horn=spline([root,V(d*(wide(1)+.011),rise(1)+.001,end*(L-.008)),V(eye.x,eye.y-.001,eye.z-end*.0125)],8);
    g.tag=k.metal;g.cord(horn,horn.map((_,i)=>.0062-.0026*i/horn.length),k.hook,10);
    ring(g,eye,.0112,.0030,brass?0xf3bd52:k.rim,22);
    // A few turns of cord where handle and horn are bound to the rim.
    const bind=[];for(let i=0;i<=44;i++){const q=i/44*TAU*4;bind.push(V(d*wide(.95)*.97+.0075*Math.sin(q),rise(.95)+.0075*Math.cos(q),end*(L*.93+.012*(i/44-.5))))}
    g.tag=GREEN;g.cord(bind,.0021,brass?0xf0d49a:k.rim,6);
  }
  g.tag=k.metal;ring(g,V(0,KNOT+.008,0),.0118,.0032,brass?0xf3bd52:k.hook,22,false);
  const wrap=[];for(let i=0;i<=66;i++){const q=i/66*TAU*5;wrap.push(V(.0092*Math.sin(q),KNOT-.026+i*.00036,.0092*Math.cos(q)))}
  g.tag=GREEN;g.cord(wrap,.0030,k.rim,7);
  const s=w.inward,x=wide(0);g.tag=GREEN;
  g.cord(spline([V(s*x*.96,.012,0),V(s*(x+.016),.014,0),V(s*.085,.006,0),V(s*.088,-.012,0)],5),.0036,k.cord,8);
  if(look==='pod')for(const end of [-1,1]){
    // Tendrils left over from climbing.
    const c=[];for(let i=0;i<=40;i++){const t=i/40,q=t*TAU*2.2,r=.011*(1-.6*t);c.push(V(s*(.02+.02*t+r*Math.sin(q)),.10-.035*t+r*Math.cos(q),end*(L*.80+.01*t)))}
    g.cord(c,c.map((_,i)=>.0021-.0012*i/40),0xa6d052,6);
  }
}
// Something worth reaching for, on the player's side.
function handle(look){
  const g=new Clay();
  if(look==='walnut'){
    // An acorn.
    g.tag=CAP;g.lathe(0,-.046,0,[[0,0],[.002,.004],[.006,.011],[.018,.0155],[.030,.0155]],0xd99543,20);
    g.tag=BARK;g.grid(24,9,(u,v)=>{const q=u*TAU,p=v*Math.PI/2,k=.0185*(1+.05*Math.abs(Math.sin(q*8+v*9)*Math.sin(q*8-v*9)));g.vertex(k*Math.cos(p)*Math.sin(q),-.019+.016*Math.sin(p),k*Math.cos(p)*Math.cos(q),0x8f5c34,.55+.6*Math.abs(Math.sin(q*8+v*9)*Math.sin(q*8-v*9)))});
    g.cord([V(0,-.006,0),V(0,.006,0)],.0035,0x6f4327,8);
  }else if(look==='bell'){
    g.tag=PETAL;for(let k=0;k<6;k++)g.grid(8,12,(u,v)=>{const q=k/6*TAU+(u-.5)*1.25*(1-v**5),r=.0045+.0125*ease(v*1.5)+.010*Math.max(0,v-.72)**1.2*3;g.vertex(r*Math.sin(q),.004-.044*v+.02*Math.max(0,v-.8)**1.1,r*Math.cos(q),v>.8?0xcdbdff:0x6f5ae0,.72+.35*v)},false);
    g.tag=LAMP;g.cord([V(0,-.006,0),V(0,-.042,0)],.0016,0xffe7a0,6);g.bean(0,-.046,0,.0046,.0046,.0046,0xffcb52,10,7,0);
    g.tag=GREEN;g.bean(0,.004,0,.007,.006,.007,0x6f9a58,12,7,0);
  }else if(look==='puff'){
    // A ladybird holding on.
    g.tag=CAP;g.grid(26,12,(u,v)=>{const q=u*TAU,p=v*Math.PI/2,r=.0195*Math.cos(p),seam=Math.abs(Math.sin(q))<.1&&v<.97;const spot=[[.9,.5],[2.2,.5],[4.1,.5],[5.4,.5],[1.5,1.0],[4.7,1.0]].some(([a,b])=>Math.hypot(Math.atan2(Math.sin(q-a),Math.cos(q-a))*Math.cos(p),p-b)<.23);g.vertex(r*Math.sin(q),-.034+.020*Math.sin(p),r*1.15*Math.cos(q),seam||spot?0x2a1a1c:0xe2311f,.8+.2*v)});
    g.bean(0,-.036,0,.0185,.006,.021,0x2a1a1c,18,7,0);g.bean(0,-.029,.021,.0105,.0095,.008,0x2a1a1c,14,8,0);
    for(const d of [-1,1]){g.bean(d*.0052,-.026,.0275,.0030,.0034,.0022,0xffffff,9,6,0);g.cord([V(d*.004,-.022,.026),V(d*.009,-.012,.031)],[.0009,.0015],0x2a1a1c,5)}
    g.tag=GREEN;g.cord([V(0,-.016,0),V(0,.006,0)],.0032,0xd8c487,8);
  }else{
    // A bud: five petals folded round each other.
    g.tag=PETAL;for(let k=0;k<5;k++)g.grid(10,16,(u,v)=>{const q=k/5*TAU+(u-.5)*1.75+v*.9,r=.0215*Math.sin(Math.PI*(.06+.9*v))**.8*(1+.08*(u-.5));g.vertex(r*Math.sin(q),-.05*v+.004,r*Math.cos(q),v>.7?0xffb3d0:0xe8447f,.66+.36*u)},false);
    g.tag=GREEN;for(let k=0;k<6;k++)g.leaf(.008*Math.sin(k*1.05),.004,.008*Math.cos(k*1.05),k*1.05,.026,.008,-.02,0x7fae37);
    g.bean(0,.004,0,.0115,.008,.0115,0x7fae37,14,8,0);
  }
  return g;
}
// The hanging line, bent along its live points in the shader. Rope kinds of
// linkage.js: 6 is a laid rope round its own middle, 11 is stem and leaf.
function line(L,look){
  const g=new Clay(),rand=random(314);
  if(look==='walnut'){
    outward(g,()=>ropeLay(g,L,0,0,.0092,-L/2,L/2,Math.PI*Math.round(L*50)/L,6));
    return g;
  }
  const plies=look==='puff'?3:2,own=looks[look].cord,tints=look==='pod'?[0x8bb443,0x6f9f35]:look==='bell'?[0x7ba864,0x5f8a4c]:[0xf0e2b2,0xd8c487,0xc4ab66];
  for(let k=0;k<plies;k++)g.grid(12,150,(u,v)=>{
    const turn=v*L*(plies>2?60:34)+k*TAU/plies,q=u*TAU,r=(plies>2?.0050:.0072-.0012*v),o=plies>2?.0052:.0062;
    g.tag=tag(11,v);
    g.vertex(o*Math.sin(turn)+r*Math.sin(q),o*Math.cos(turn)+r*Math.cos(q),(v-.5)*L,tints[k]??own,.80+.22*Math.cos(q-turn));
  });
  const many=look==='puff'?14:13;
  for(let i=1;i<many;i++){
    const v=i/(many+.5),q=i*2.4,z=(v-.5)*L,len=(look==='pod'?.045:.032)+.026*rand();
    g.tag=tag(11,v);
    if(look==='puff'){for(let j=0;j<6;j++){const a=q+j*1.05;g.grid(1,2,(u,t)=>g.vertex((.006+.024*t)*Math.sin(a)+(u-.5)*.0022*Math.cos(a),(.006+.024*t)*Math.cos(a)-(u-.5)*.0022*Math.sin(a),z+.006*t,0xfffaf0,1),false)}continue}
    g.grid(6,12,(u,t)=>{
      // Heart-shaped leaves with a folded rib.
      const e=u*2-1,w=e*Math.sin(Math.PI*Math.min(1,.05+.95*t**.62))*len*.42,x=.009+len*t;
      g.vertex(x*Math.sin(q)+w*Math.cos(q),x*Math.cos(q)-w*Math.sin(q),z+len*.62*t*t+Math.abs(w)*.5,Math.abs(e)<.2?0xa9cf57:i%2?0x7fbf3c:0x5f9e30,.68+.34*t);
    },false);
    if(look==='bell'&&i%3===0)for(let k=0;k<5;k++){const a=k/5*TAU,X=.02*Math.sin(q+2),Y=.02*Math.cos(q+2);g.grid(3,5,(u,t)=>{const b=a+(u-.5)*1.3,r=.003+.008*t;g.vertex(X+r*Math.sin(b),Y+r*Math.cos(b),z+.018*t,t>.7?0xcdbdff:0x6f5ae0,.8+.3*t)},false)}
  }
  return g;
}
// What it all hangs from. It grows from the floor behind the line of travel
// and leans over the middle of the gap.
function post(w,floor,look){
  const g=new Clay(),rand=random(205+w.i),{x,y,z}=w.pivot,side=-w.inward*.2,h=y-floor,small=w.length<.5?.72:1;
  const pts=look==='puff'||look==='bell'
    ?[V(x+side*1.25,floor,z),V(x+side*1.45,floor+h*.4,z+.06),V(x+side*1.22,floor+h*.78,z-.03),V(x+side*.86,y+.055,z),V(x+side*.34,y+.085,z),V(x,y+.045,z),V(x,y+.006,z)]
    :[V(x+side*1.2,floor,z),V(x+side*1.46,floor+h*.24,z+.075),V(x+side*1.06,floor+h*.5,z-.065),V(x+side*1.34,floor+h*.77,z+.045),V(x+side*.98,y+.005,z),V(x+side*.46,y+.058,z-.006),V(x+side*.08,y+.034,z),V(x-side*.20,y+.052,z+.012)];
  const p=spline(pts,18),n=p.length,at=k=>Math.round(k*1.5),r=[];
  if(look==='bell'||look==='puff'){
    p.forEach((_,i)=>{const t=i/n;r.push(((look==='bell'?.021:.019)-.012*t+.010*(1-ease(t*6)))*small)});
    g.tag=GREEN;
    const [a0,a1]=look==='bell'?[0x3f7446,0x6fa560]:[0x8d9a4a,0xc2c27a];
    limb(g,p,r,20,(a,i)=>{const k=Math.abs(Math.sin(a*5+i*.02))**.6;return [.94+.07*k,k>.5?a1:a0,.70+.32*k]});
    if(look==='bell'){
      // Bells nod from the arch, and strap leaves fountain from the root.
      for(const [i,len,size] of [[40,.05,1],[49,.062,1.15],[56,.05,.95],[31,.045,.8]])bluebell(g,p[at(i)],len,size*small,w.inward*(i%2?.6:-1));
      for(let i=0;i<8;i++)strap(g,V(pts[0].x,floor,z),i*2.4,.26+.16*rand(),.017,i%2?0x3f8a52:0x2f7446);
      tuft(g,pts[0].x,floor,z,rand,.9,[0x3f7a4a,0x5b9a58,0x2f6440]);
    }else{
      clock(g,V(x+side*.55,y+.175,z),.115*small,p[Math.round(n*.66)],rand);
      for(let i=0;i<9;i++)lionLeaf(g,V(pts[0].x,floor,z),i*2.4,.2+.08*rand(),i%2?0x5f9630:0x7bae3e);
      tuft(g,pts[0].x,floor,z,rand,.9);
    }
  }else{
    p.forEach((_,i)=>{const t=i/n;r.push((.036-.021*t+.034*(1-ease(t*7))+.0055*Math.sin(t*23)**4)*small)});
    const [dark,light]=look==='pod'?[0x4f3321,0xa27650]:[0x3f2a20,0x8a6b52],skin=barkSkin(dark,light,w.i*3,.17);
    g.tag=BARK;limb(g,p,r,34,skin);
    const tip=p.at(-1);g.tag=CUT;g.bean(tip.x,tip.y,tip.z,.010,.004,.010,0xf0bd76,14,6,0);
    // Roots grip the floor.
    g.tag=BARK;
    for(let i=0;i<6;i++){
      const a=i/6*TAU+.4*rand(),d=.15+.07*rand(),q=spline([V(pts[0].x+.02*Math.sin(a),floor+.075,z+.02*Math.cos(a)),V(pts[0].x+.055*Math.sin(a),floor+.028,z+.055*Math.cos(a)),V(pts[0].x+.1*Math.sin(a+.2),floor+.010,z+.1*Math.cos(a+.2)),V(pts[0].x+d*Math.sin(a+.1),floor-.004,z+d*Math.cos(a+.1))],6);
      limb(g,q,q.map((_,j)=>.023-.018*j/q.length),14,skin);
    }
    // Side shoots, each with a spray of leaves.
    for(const [i,a,len] of [[26,1,.13],[41,-1,.16],[52,.6,.12],[64,-1,.11],[73,1,.09]]){
      const o=p[at(i)],e=V(o.x+side*.55*Math.abs(a)+.02*a,o.y+len*.75,o.z+len*a*.8),q=spline([o,V((o.x+e.x)/2,o.y+len*.28,(o.z+e.z)/2+.012*a),e],8);
      g.tag=BARK;limb(g,q,q.map((_,j)=>.0105-.0078*j/q.length),12,skin);
      for(let j=0;j<7;j++)(look==='walnut'?oakLeaf:heart)(g,q[Math.min(q.length-1,4+j*2)],j*2.4+i,.052+.026*rand(),[0x6ea338,0x86b944,0x54882c][j%3]);
    }
    if(look==='pod'){
      // The plant itself climbs the post, in leaf and in flower.
      for(const [phase,lift,col] of [[0,.004,0x7fae37],[2.4,.005,0x93bf45]]){const q=winding(p,r,2,n-8,7.5,lift,260,phase);g.tag=GREEN;g.cord(q,q.map((_,i)=>.0058-.0028*i/260),col,8);
        for(let i=8;i<250;i+=13)heart(g,q[i],i*.9+phase,.036+.022*rand(),i%2?0x7fbf3c:0x5f9e30);
        for(const i of phase?[90,172,236]:[60,140,205])blossom(g,q[i],i,1.15)}
    }else{
      // A coil of the same rope holds the line, with moss along the top.
      const q=winding(p,r,n-33,n-21,5,.005,150);g.tag=GREEN;g.cord(q,.0062,0xc79a55,9);
      for(let i=0;i<34;i++){const o=p[27+Math.floor(i/34*(n-66))],k=.008+.008*rand();g.bean(o.x+.02*(rand()-.5),o.y+r[45]*.72,o.z+.03*(rand()-.5),k*1.3,k*.6,k*1.2,[0x7fa83a,0x9cc350,0x648f2e][i%3],8,5,.15)}
      for(const i of [22,44])for(let k=0;k<4;k++){const o=p[at(i)+k];g.tag=CAP;g.bean(o.x+w.inward*(r[at(i)]+.004),o.y+.012*k,o.z,.020-.003*k,.0045,.024-.003*k,k%2?0xf29a3c:0xffb95e,14,6,.06)}
      g.tag=GREEN;
    }
    // The line is tied on, two turns and a hitch.
    const knot=winding(p,r,n-23,n-15,3.5,.0045,80);g.tag=GREEN;g.cord(knot,.0056,looks[look].cord,8);
    tuft(g,pts[0].x,floor,z,rand,1.05);
  }
  return g;
}
function heart(g,at,q,len,col){
  g.tag=GREEN;
  g.grid(6,10,(u,t)=>{const e=u*2-1,w=e*Math.sin(Math.PI*Math.min(1,.05+.95*t**.6))*len*.46,d=.004+len*t;g.vertex(at.x+d*Math.sin(q)+w*Math.cos(q),at.y+.006+len*(.5*t-.75*t*t)+Math.abs(w)*.45,at.z+d*Math.cos(q)-w*Math.sin(q),Math.abs(e)<.2?0xb4d868:col,.66+.36*t)},false);
}
function oakLeaf(g,at,q,len,col){
  g.tag=GREEN;
  g.grid(6,18,(u,t)=>{const e=u*2-1,lobe=.62+.38*Math.abs(Math.sin(t*Math.PI*3.6)),w=e*Math.sin(Math.PI*Math.min(1,.05+.95*t**1.25))**.7*lobe*len*.36,d=.004+len*1.25*t;g.vertex(at.x+d*Math.sin(q)+w*Math.cos(q),at.y+.004+len*(.45*t-.6*t*t)+Math.abs(w)*.4,at.z+d*Math.cos(q)-w*Math.sin(q),Math.abs(e)<.2?0xc4dc78:col,.66+.36*t)},false);
}
function strap(g,at,q,len,wide,col){
  g.tag=GREEN;
  g.grid(4,18,(u,t)=>{const e=u*2-1,w=e*wide*Math.sin(Math.PI*Math.min(1,.18+.82*t))**.7,d=.012+len*.62*t**1.3;g.vertex(at.x+d*Math.sin(q)+w*Math.cos(q),at.y+len*(1.25*t-.85*t*t*t)+Math.abs(e)*.006,at.z+d*Math.cos(q)-w*Math.sin(q),Math.abs(e)<.3?0x7fc08a:col,.55+.5*t)},false);
}
function lionLeaf(g,at,q,len,col){
  g.tag=GREEN;
  g.grid(4,30,(u,t)=>{const e=u*2-1,tooth=.45+.55*((t*7)%1),w=e*len*.2*Math.sin(Math.PI*Math.min(1,.1+.9*t))*tooth,d=.01+len*t;g.vertex(at.x+d*Math.sin(q)+w*Math.cos(q),at.y+.01+len*(.85*t-.85*t*t)+Math.abs(w)*.3,at.z+d*Math.cos(q)-w*Math.sin(q),Math.abs(e)<.3?0xc8d98a:col,.62+.4*t)},false);
}
// A pea flower: a broad standard, two wings and a keel.
function blossom(g,at,q,k){
  const c=Math.cos(q),s=Math.sin(q),put=(a,b,d,col,shade)=>g.vertex(at.x+k*(a*c+d*s),at.y+k*b,at.z+k*(d*c-a*s),col,shade);
  g.tag=PETAL;
  g.grid(10,8,(u,v)=>{const e=(u-.5)*2.7,r=.021*v;put(r*Math.sin(e),.004+r*Math.cos(e)*.95,.010-.006*v*v,v>.6?0xffd3e4:0xf58ab4,.7+.3*v)},false);
  for(const d of [-1,1])g.grid(4,7,(u,v)=>put(d*(.002+.010*Math.sin(v*2.6)),.005+(u-.5)*.013*Math.sin(Math.PI*Math.min(1,.15+.85*v)),.010+.016*v,0xe0497f,.75+.25*v),false);
  g.tag=GREEN;g.bean(at.x+.008*s*k,at.y+.003,at.z+.008*c*k,.005,.005,.005,0x86b040,9,6,0);
}
function bluebell(g,at,len,k,side){
  const s=spline([at,V(at.x+side*len*.5,at.y+.010,at.z+.01),V(at.x+side*len*.9,at.y-.018*k,at.z+.012)],6),e=s.at(-1);
  g.tag=GREEN;g.cord(s,.0034,0x6fa560,7);g.bean(e.x,e.y-.002,e.z,.008*k,.007*k,.008*k,0x5f8a4c,11,7,0);
  g.tag=PETAL;
  for(let i=0;i<6;i++)g.grid(7,16,(u,v)=>{const q=i/6*TAU+(u-.5)*1.16*(1-v**6),r=k*(.006+.023*ease(v*1.7)+.022*Math.max(0,(v-.74)/.26)**1.5);g.vertex(e.x+r*Math.sin(q),e.y-k*(.066*v-.014*Math.max(0,(v-.82)/.18)**1.3),e.z+r*Math.cos(q),v>.85?0xcdbdff:u>.35&&u<.65?0x8672ea:0x6550d4,(.66+.36*v)*(i%2?1:.92))},false);
  g.tag=LAMP;g.cord([e,V(e.x,e.y-.056*k,e.z)],.0014,0xffe7a0,5);g.bean(e.x,e.y-.060*k,e.z,.0055*k,.0055*k,.0055*k,0xffcb52,10,7,0);
}
// A dandelion clock, every seed on its own stalk under a star of hairs.
function clock(g,c,R,foot,rand){
  const stem=spline([foot,V((foot.x+c.x)/2+.008,(foot.y+c.y)/2-.012,c.z),V(c.x,c.y-.018,c.z)],8);
  g.tag=GREEN;g.cord(stem,stem.map((_,i)=>.0095-.003*i/stem.length),0xb3b86a,10);
  g.tag=SEED;g.bean(c.x,c.y,c.z,.018,.016,.018,0xa67c44,16,10,.06);
  const n=150,out=V(),a=V(),b=V();
  for(let i=0;i<n;i++){
    const h=1-2*(i+.5)/n,q=i*2.39996,f=Math.sqrt(1-h*h);out.set(f*Math.sin(q),h,f*Math.cos(q));
    a.crossVectors(out,Math.abs(h)>.9?V(1,0,0):V(0,1,0)).normalize();b.crossVectors(out,a);
    const p=c.clone().addScaledVector(out,.017),e=c.clone().addScaledVector(out,R*(.90+.05*rand()));
    g.tag=SEED;g.cord([p,p.clone().addScaledVector(out,.010)],[.0019,.0007],0x8a5f30,4);
    g.tag=SILK;g.cord([p.clone().addScaledVector(out,.009),e],.00045,0xf1ead2,3);
    for(let j=0;j<13;j++){
      const t=j/13*TAU+i,d=a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b,Math.sin(t)),s=a.clone().multiplyScalar(-Math.sin(t)).addScaledVector(b,Math.cos(t));
      g.grid(1,2,(u,v)=>{const m=e.clone().addScaledVector(d,R*.20*v).addScaledVector(out,R*.085*v*(2-v)).addScaledVector(s,(u-.5)*.0013*(1-.7*v));g.vertex(m.x,m.y,m.z,0xffffff,.92+.08*v)},false);
    }
  }
}
// A pair of hooks on one bank, built round the place where the rings stop.
function hooks(w,bank,look){
  const g=new Clay(),k=looks[look],at=w.moorings[bank<0?0:1],y0=w.start.y,dir=-bank;
  // dir points from this bank out over the gap.
  const base=V(w.start.x,y0,at[0].z-dir*.034);
  for(const m of at){
    const x=m.x-base.x,y=m.y-base.y,d=Math.sign(x),z=dir*.034;
    const p=spline([V(x,-.006,0),V(x+d*.004,y*.55,-dir*.007),V(x+d*.003,y+.022,-dir*.001),V(x+d*.001,y+.040,z*.52),V(x,y+.028,z*.98),V(x,y+.004,z*1.02),V(x,y-.014,z*.86),V(x,y-.013,z*.56)],9);
    g.tag=k.metal;g.cord(p,p.map((_,i)=>.0068-.0042*i/p.length),k.hook,12);
    const tip=p.at(-1);g.bean(tip.x,tip.y,tip.z,.0042,.0042,.0042,k.rim,10,7,0);
    // Bound to the bank with cord, in a collar of leaves.
    const turns=[];for(let i=0;i<=54;i++){const q=i/54*TAU*4;turns.push(V(x+.0088*Math.sin(q),.003+i*.00030,.0088*Math.cos(q)))}
    g.tag=GREEN;g.cord(turns,.0026,look==='walnut'?0xf0d49a:k.rim,7);
    for(let i=0;i<7;i++){const q=i/7*TAU+d;g.leaf(x+.005*Math.sin(q),.0012,.005*Math.cos(q),q,.027,.0085,.004,i%2?0x7fae37:0x5f9630)}
  }
  return {g,base,dir};
}
// A wide toadstool between two swings, flat enough for a queue.
function ledge(e,floor){
  const g=new Clay(),c=e.center,R=e.length/2+.012,rand=random(93),top=t=>LIFT-.002-.034*Math.max(0,(t-.80)/.20)**2;
  g.tag=CAP;
  g.grid(60,16,(u,v)=>{const a=u*TAU,t=Math.sin(v*Math.PI/2),r=R*t;g.vertex(c.x+r*.82*Math.sin(a),c.y+top(t),c.z+r*Math.cos(a),t>.7?0x5d48c4:0x8f7bf0,1-.12*t)});
  g.tag=GREEN;
  g.grid(120,6,(u,v,i)=>{const a=u*TAU,r=R*(1-.86*v);g.vertex(c.x+r*.82*Math.sin(a),c.y+top(1)+.016*Math.sin(v*2)-(i%2)*.010*Math.sin(Math.PI*v),c.z+r*Math.cos(a),0xe9ddff,(i%2?1:.5)*(1-.3*v))});
  g.tag=CAP;
  for(let i=0;i<34;i++){const q=i*2.4,t=.45+.48*Math.sqrt((i+.5)/34),x=R*.82*t*Math.sin(q);if(Math.abs(x)<.045)continue;const k=.004+.005*rand();g.bean(c.x+x,c.y+top(t),c.z+R*t*Math.cos(q),k,k*.4,k,0xf3ecff,9,5,.1)}
  const p=spline([V(c.x-.03,floor,c.z),V(c.x+.015,floor+(c.y-floor)*.45,c.z+.01),V(c.x,c.y-.016,c.z)],14);
  limb(g,p,p.map((_,i)=>.026+.020*(1-ease(i/8))),24,(a,i)=>{const k=Math.abs(Math.sin(a*8+Math.sin(i*.4)))**.5;return [.96+.05*k,0xe6dcf6,.66+.34*k]});
  tuft(g,c.x-.03,floor,c.z,rand,1,[0x3f7a4a,0x5b9a58,0x2f6440]);
  return g;
}
export function peapod(parent,s,u){
  const {list,look}=s.track.vine,root=group(parent),plain=finish(u),{floor}=s.layout;
  const shape=hull(list[0],look).geometry(),nut=handle(look).geometry();
  const views=list.map(w=>{
    const bend=bender(root,u),L=w.pivot.distanceTo(w.knot),body=finish(u,1),grip=finish(u);
    bend.view(line(L,look),{x:w.rope,side:w.rope.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0});
    const stand=post(w,floor,look).mesh(root,plain.mat),hang=group(root);hang.add(new Mesh(shape,body.mat));
    const knob=new Mesh(nut,grip.mat);hang.add(knob);knob.position.set(w.inward*.088,-.014,0);
    const pairs=[-1,1].map(bank=>{const {g,base,dir}=hooks(w,bank,look),m=g.mesh(root,plain.mat);m.position.copy(base);return {m,dir,base}});
    return {w,bend,body,grip,stand,hang,knob,pairs};
  });
  const docks=new Clay();
  landing(docks,s.track.nodes[0],-1,looks[look].path);landing(docks,s.track.nodes.at(-1),1,looks[look].path);
  const plates=docks.mesh(root,plain.mat),shelf=s.track.edges.find(e=>e.kind==='ledge');
  const middle=shelf&&ledge(shelf,floor).mesh(root,plain.mat);
  return k=>{
    const grow=Math.max(.001,ease(k));root.visible=k>.001;
    plates.position.y=-.02*(1-grow);
    if(middle){middle.scale.y=grow;middle.position.y=floor*(1-grow)}
    for(const {w,bend,body,grip,stand,hang,knob,pairs} of views){
      bend.grow(grow);stand.scale.y=grow;stand.position.y=floor*(1-grow);
      hang.position.copy(w.p);hang.rotation.x=-lean(w);hang.scale.setScalar(grow);
      body.wave.value=w.wave;
      grip.focus.value=Math.max(w.focus*.6,w.rest>.6&&s.phase==='crossing'?.35+.35*Math.sin(s.clock*5):0);
      knob.rotation.set(-w.speed*.25,look==='puff'?w.inward*.5:0,.1*Math.sin(s.clock*2));
      pairs.forEach(({m,dir},i)=>{
        // Open, they lean back and sway. They snap shut on the rings.
        m.scale.setScalar(grow);m.rotation.x=-dir*(.62+.05*Math.sin(s.clock*1.6+i*2))*(1-w.grip[i]);
      });
    }
  };
}
