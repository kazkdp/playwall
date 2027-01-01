import { V,ease } from './layout.js';
import { Clay,TAU,group,random,spline } from './craft.js';
import { BARK,BRASS,CAP,CUT,YARN,barkSkin,blend,finish,limb } from './joinery.js';
import { bender,outward,tag } from './linkage.js';
import { blade,button,moss,whipping } from './parts.js';
import { CRANK,KNOTS } from './winder.js';

// The mat of winder.js, bent along its live points, and the snail shell that
// winds it. Each little log stays straight while the two cords bend.
const CORD=5,LOG=9,MOSS=7,bump=(x,w)=>Math.exp(-x*x/w/w);
function mat(L){
  const g=new Clay(),rand=random(203),pitch=.0212,n=Math.floor((L-.006)/pitch),W=.056;
  outward(g,()=>{
    for(let j=0;j<n;j++){
      const s=.004+pitch*(j+.5),z=s-L/2,w=W*(.965+.07*rand()),tone=rand(),thick=j?1:1.22;
      const body=[0xd9964e,0xe8b168,0xc98443,0xf0c07c][j%7===3?3:Math.floor(tone*3)];
      g.tag=tag(LOG,s/L);
      // Flattened on top, round below, and sawn clean at the ends.
      g.grid(14,10,(u,v,i,k)=>{
        const a=-u*TAU,e=Math.min(1,Math.min(k,10-k)/1.5),x=(k<1?-w:k>9?w:-w+2*w*(k-.6)/8.8),r=(k===0||k===10)?0:k===1||k===9?1:.97+.05*Math.sin(x*130+j);
        const Y=Math.cos(a)*.0060*r*thick,Zr=Math.sin(a)*pitch*.475*r;
        g.vertex(k===1?-w:k===9?w:x,Math.min(.0052,Y),z+Zr,e<1?0xffdca4:body,(.70+.30*Math.cos(a*.5)**2)*(.95+.07*Math.sin(x*60+j*2)));
      });
    }
  });
  // Knots in the wood, and moss in the gaps near the ends.
  for(let j=0;j<n;j++){
    const s=.004+pitch*(j+.5),z=s-L/2,d=j%3-1;
    if(j%5===2){g.tag=tag(LOG,s/L);g.bean((rand()-.5)*.05,.0049,z,.0042,.0009,.0030,0x8a5229,9,5,.2)}
    if(j%4===1&&d){g.tag=tag(MOSS,s/L);g.bean(d*(W-.010*rand()),.0030,z+pitch*.5,.0062,.0036,.0046,[0x6f9a34,0x93b944,0x54822f][j%3],8,5,.15)}
  }
  // Cord goes over one and under the next, from both sides.
  for(const x of [-.037,.037])for(const phase of [0,1]){
    const rows=n*6;
    outward(g,()=>g.grid(7,rows,(u,v)=>{
      const s=.004+v*n*pitch,q=s/pitch*Math.PI+phase*Math.PI,a=u*TAU;
      g.tag=tag(CORD,s/L);g.vertex(x+(phase?.0022:-.0022)+.0026*Math.sin(a),.0084*Math.sin(q)+.0026*Math.cos(a),s-L/2,phase?0xd2402c:0xe9cf9a,.9);
    }));
  }
  return g;
}
// A shell wound in a flat spiral, modelled facing +x with its crank at +y.
function shell(){
  const g=new Clay(),turns=3.25;
  // Each whorl rides up on the one outside it, so the heart stands proud.
  const size=q=>.0385*Math.exp(-.172*q),out=q=>.0665*Math.exp(-.172*q),lift=q=>.019*(1-Math.exp(-.20*q));
  g.tag=CAP;const rows=230;
  const draw=()=>g.grid(26,rows,(u,v,i,j)=>{
    const q=v*turns*TAU,a=u*TAU,w=size(q)*(1+.020*Math.sin(q*21)*Math.exp(-q*.05))*(j===0?1.10:1),r=out(q),flat=Math.cos(a);
    const R=r+w*Math.sin(a),x=lift(q)+w*.86*flat;
    // Cream ribs, a russet band over the crown and rose inside the mouth.
    const near=a>Math.PI?a-TAU:a,band=bump(near-.55,.20)+.7*bump(near+.50,.14),rib=.5+.5*Math.sin(q*21);
    let col=blend(0xf7d9a0,0xd98a45,rib*.55);col=blend(col,0x8c3324,Math.min(1,band));
    if(v>.72)col=blend(col,0xc9466a,(v-.72)/.28);
    g.vertex(x,R*Math.cos(q+.9),-R*Math.sin(q+.9),col,(.80+.20*flat)*(.90+.10*rib));
  });
  draw();
  // The mouth has a thick pale lip.
  const lip=[];for(let i=0;i<=34;i++){const a=i/34*TAU,w=size(0)*1.10,R=out(0)+w*Math.sin(a);lip.push(V(w*.86*Math.cos(a),R*Math.cos(.9),-R*Math.sin(.9)))}
  g.cord(lip,.0052,0xfff0d0,9);
  g.grid(26,1,(u,v)=>{const a=u*TAU,w=size(0)*1.02*(1-v),R=out(0)+w*Math.sin(a);g.vertex(w*.86*Math.cos(a),R*Math.cos(.93),-R*Math.sin(.93),0xe88a90,1-.55*v)});
  // The axle cap in its heart, and the crank knob on a brass strap.
  const top=.0285;
  g.tag=BRASS;g.cord([V(-.045,0,0),V(top,0,0)],.0068,0xd79a45,14);g.bean(top+.003,0,0,.0050,.0125,.0125,0xf2bb55,20,9,0);
  const strap=spline([V(top+.003,.004,0),V(top+.008,CRANK*.4,0),V(top+.011,CRANK*.8,0),V(top+.010,CRANK,0)],6);
  g.cord(strap,strap.map((_,i)=>.0052-.0008*i/strap.length),0xe8ad48,10);
  for(const k of [.30,.62])g.bean(top+.012,CRANK*k,0,.0024,.0042,.0042,0xffe09a,10,6,0);
  g.tag=CAP;g.grid(28,8,(u,v,_,j)=>{const a=u*TAU,[x,w]=[[.000,.0075],[.004,.0125],[.010,.0165],[.019,.0195],[.028,.0170],[.033,.0115],[.0352,.0045],[.0356,0],[.0356,0]][j];g.vertex(top+.011+x,CRANK+w*Math.cos(a),w*Math.sin(a),j===3?0xffc247:0xd8301f,.86+.14*Math.cos(a))});
  g.tag=BRASS;for(const [x,w] of [[.0015,.0095],[.0145,.0186],[.0235,.0188]]){const c=[];for(let i=0;i<=26;i++)c.push(V(top+.011+x,CRANK+w*Math.cos(i/26*TAU),w*Math.sin(i/26*TAU)));g.cord(c,.0018,0xf2bb55,6)}
  return g;
}
// The roll's two cheeks and its axle, which turn together.
function drum(w){
  const g=new Clay(),R=w.radius+.004,skin=barkSkin(0x4f3020,0x9a6a42,5.3,.05);
  for(const d of [-1,1])for(const face of [0,1]){
    const x=d*(.0625+.010*face),draw=()=>g.grid(60,20,(u,v,_,j)=>{const a=u*TAU,k=R*skin(a,1)[0]*(1-v)*(1+.012*Math.sin(a*3+1)*Math.sin(v*3.14));g.vertex(x-d*(face?-1:1)*.0016*ease(v*7)*-1,k*Math.sin(a),k*Math.cos(a),j<2?0xf6d79c:j%3===0?0xb9793f:j%3===1?0xe2a964:0xd99c56,1)});
    g.tag=CUT;(d>0)===!!face?draw():outward(g,draw);
  }
  for(const d of [-1,1]){g.tag=BARK;g.grid(60,3,(u,v)=>{const a=u*TAU,[k,c,s]=skin(a,1);g.vertex(d*(.0625+.010*v),R*k*Math.sin(a),R*k*Math.cos(a),c,s)})}
  g.tag=BRASS;g.cord([V(-.094,0,0),V(.126,0,0)],.0058,0xd79a45,12);
  for(const d of [-1,1]){g.bean(d*.0745,0,0,.0034,.0150,.0150,0xf0b64e,20,8,0);for(let i=0;i<6;i++){const a=i/6*TAU;g.bean(d*.0735,R*.62*Math.sin(a),R*.62*Math.cos(a),.0026,.0042,.0042,0xf0b64e,9,6,0)}}
  // A grooved pulley for the cord that comes down from the shell.
  g.tag=CUT;g.grid(26,6,(u,v,_,j)=>{const a=u*TAU,[x,r]=[[.108,0],[.108,.0200],[.1105,.0205],[.1145,.0155],[.1185,.0205],[.121,.0200],[.121,0]][j];g.vertex(x,r*Math.sin(a),r*Math.cos(a),0xe0a661,j===3?.7:1)});
  return g;
}
function frame(w){
  const g=new Clay(),rand=random(281),{drum:c,lip,end,shell:h}=w,d0=w.inward,skin=barkSkin(0x4a2d1c,0x8f6240,6,.13);
  for(const d of [-1,1]){
    const x=c.x+d*.086,q=spline([V(c.x+d*.060,lip.y-.032,end.z+.045),V(x-d*.004,lip.y-.056,end.z-.010),V(x,c.y+(lip.y-c.y)*.42,end.z+(c.z-end.z)*.55),V(x,c.y,c.z)],10);
    g.tag=BARK;limb(g,q,q.map((_,i)=>.0165-.0080*i/q.length),18,skin);
    g.tag=BRASS;g.bean(x,c.y,c.z,.0085,.0115,.0115,0xf0b64e,18,9,0);
    for(let i=0;i<4;i++)blade(g,q[6+i*5],Math.PI+d*(1.2-.3*i)+(i%2?.8:0),.040+.014*rand(),.013,i%2?0x7fae37:0x5f9630);
    moss(g,8,i=>{const e=q[2+i];return V(e.x,e.y+.013,e.z+.01*(rand()-.5))},rand,.7);
  }
  // The roller the mat slides over on its way out.
  const y=lip.y-.0250,z=lip.z+.004;
  g.tag=CUT;g.cord([-1,-.9,-.5,0,.5,.9,1].map(k=>V(lip.x+k*.062,y,z)),[.0125,.0120,.0112,.0108,.0112,.0120,.0125],0xe8b26c,20);
  // A bough grows out of the bank behind the shell and carries its axle.
  const X=h.x-d0*.030,bough=spline([V(X-d0*.020,end.y-.020,end.z+.060),V(X-d0*.028,end.y+.035,end.z+.070),V(X-d0*.022,end.y+.085,end.z+.040),V(X-d0*.008,h.y,h.z)],10);
  g.tag=BARK;limb(g,bough,bough.map((_,i)=>.0215-.0095*i/bough.length),22,skin);
  g.tag=BRASS;g.bean(X-d0*.008,h.y,h.z,.0105,.0150,.0150,0xf0b64e,20,9,0);
  whipping(g,bough[18],bough[19].clone().sub(bough[18]).normalize(),.0168,6,0xd2402c,.0032);
  for(let i=0;i<5;i++)blade(g,bough[3+i*4],(i%2?1:-1)*1.1+.6,.046+.014*rand(),.014,i%2?0x7fae37:0x5f9630);
  moss(g,16,i=>V(X-d0*.02+.030*Math.sin(i*2.4),end.y+.004,end.z+.062+.026*Math.cos(i*2.4)),rand,.95);
  button(g,V(X+d0*.022,end.y,end.z+.076),.95,1);button(g,V(X-d0*.052,end.y,end.z+.070),.7,4);
  // Two runs of cord from the shell's pulley down to the drum.
  const px=c.x+d0*.1145,from=V(px,h.y,h.z),to=V(px,c.y,c.z),dir=to.clone().sub(from).normalize(),side=V(0,-dir.z,dir.y);
  g.tag=YARN;for(const k of [-1,1])g.cord([from.clone().addScaledVector(side,k*.0165),from.clone().lerp(to,.5).addScaledVector(side,k*.0162),to.clone().addScaledVector(side,k*.0165)],.0030,0xe9cf9a,7);
  g.tag=CUT;g.grid(26,6,(u,v,_,j)=>{const a=u*TAU,[q,r]=[[-.0065,0],[-.0065,.0200],[-.004,.0205],[0,.0155],[.004,.0205],[.0065,.0200],[.0065,0]][j];g.vertex(px+q,h.y+r*Math.sin(a),h.z+r*Math.cos(a),0xe0a661,j===3?.7:1)});
  g.tag=BRASS;g.cord([V(px-d0*.010,h.y,h.z),V(h.x,h.y,h.z)],.0062,0xd79a45,12);
  return g;
}
// Two carved claws on the near bank take hold of the first log.
function claws(w){
  const g=new Clay(),{x,y,z}=w.start;
  for(const d of [-1,1]){
    const q=spline([V(x+d*.068,y-.004,z-.040),V(x+d*.068,y+.012,z-.016),V(x+d*.067,y+.013,z+.006),V(x+d*.064,y+.001,z+.018)],7);
    g.tag=CUT;g.cord(q,q.map((_,i)=>.0092-.0042*i/q.length),0xe0a661,14);
    g.tag=BRASS;const e=q.at(-1);g.bean(e.x,e.y,e.z,.0052,.0052,.0052,0xf0b64e,12,8,0);
    whipping(g,q[7],q[8].clone().sub(q[7]).normalize(),.0088,5,0xd2402c,.0026);
  }
  return g;
}
export function snail(parent,s,u){
  const w=s.track.winder,root=group(parent),L=w.length,plain=finish(u),own=finish(u,1),grip=finish(u);
  const bend=bender(root,u,undefined,'',KNOTS),view={x:w.x,side:w.x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0};
  bend.view(mat(L),view);
  const home=shell().mesh(root,own.mat),roll=drum(w).mesh(root,plain.mat),still=frame(w).mesh(root,plain.mat),hold=claws(w).mesh(root,grip.mat);
  home.position.copy(w.shell);roll.position.copy(w.drum);
  return k=>{
    const grow=Math.max(.001,ease(k));root.visible=k>.001;bend.grow(grow);
    home.scale.setScalar(grow);roll.scale.setScalar(grow);still.position.y=-.04*(1-grow);hold.position.y=-.03*(1-grow);
    // Facing the other way, they have to turn the other way as well.
    const flip=w.inward<0;home.rotation.set(flip?-w.turn:w.turn,flip?Math.PI:0,0,'YXZ');
    roll.rotation.set(flip?w.roll:-w.roll,flip?Math.PI:0,0,'YXZ');
    const waits=s.phase==='crossing'&&!w.fixed;
    own.focus.value=Math.max(w.focus*.35,waits&&!w.held?.22+.22*Math.sin(s.clock*4.4):0);own.wave.value=w.wave;
    grip.focus.value=waits&&w.out>.9?.5+.4*Math.sin(s.clock*6):0;
    view.focus=w.out===1&&!w.fixed?.35+.3*Math.sin(s.clock*6):0;view.wave=w.fixed?w.wave:9;view.from=L/2;
  };
}
