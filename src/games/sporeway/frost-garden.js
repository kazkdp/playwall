import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { CORE,NOSE,TOP,arch,corner,curve,fract,ledge,opening,reach,settle } from './garden.js';
import { ICE,SLAB,SNOW,SPIRE,GLASS,FERN,DECK,HALL,DOOR,PEAK,WHALE,MARIMO,FLAKE,BUBBLE,CUT,BLOCK,TUNNEL } from './frost-light.js';
import { track } from './homeward.js';

const {sin,cos,PI,abs,min,max,sqrt,exp}=Math;

// ------------------------------------------------------------- what it is made of
// One ice crystal: six uneven facets and a slanted point. `lamp` 0 is dark,
// 1 always lit, n waits for n-1 arrivals.
function spire(g,x,y,z,h,r,seed,{tx=0,tz=0,lamp=0,rows=4,sides=6}={}){
  g.tag=SPIRE;
  const turn=seed*TAU,shade=.05+.9*fract(seed*7.3),axis=V(tx,1,tz).normalize();
  const e=V(1,-axis.x/axis.y,0).normalize(),f=V().crossVectors(e,axis);
  const ring=[[0,.86],[.45,1],[.76,.90],[1,0]],use=rows<4?[ring[0],ring[2],ring[3]]:ring;
  const wide=Array.from({length:sides},(_,i)=>.78+.40*fract(seed*13.7+i*.618));
  const cut=Array.from({length:sides},(_,i)=>.10*(fract(seed*5.1+i*.38)-.5));
  g.grid(sides,use.length-1,(u,v,i,j)=>{
    const k=i%sides,a=turn+k*TAU/sides,[t,q]=use[j],R=r*q*wide[k],H=h*(t+(t>.7&&t<1?cut[k]:0));
    const off=t===1?.22*r:0;
    g.raw(x+axis.x*H+e.x*(R*sin(a)+off)+f.x*R*cos(a),y+axis.y*H+e.y*(R*sin(a)+off)+f.y*R*cos(a),
      z+axis.z*H+e.z*(R*sin(a)+off)+f.z*R*cos(a),i,t,lamp+shade);
  },false);
}
// Crystals that grew from one root, the tallest in the middle.
function geode(g,x,y,z,h,r,count,rand,{lamp=0,rows=4,fan=.55,lean=0}={}){
  for(let i=count-1;i>=0;i--){
    const a=i*2.4+rand()*.5,q=i?sqrt(i/count):0,k=i?(1-.62*q)*(.75+.45*rand()):1;
    spire(g,x+r*1.9*q*sin(a),y,z+r*1.5*q*cos(a),h*k,r*(i?.50+.35*rand():1),rand(),
      {tx:lean+fan*q*sin(a),tz:fan*q*cos(a),lamp:i<3?lamp:0,rows:i>3?3:rows});
  }
}
// A feather of hoarfrost that arches like a young fern. `n` pairs of barbs,
// each one a serrated blade.
function feather(g,p,h,yaw,bow,seed,n=12,teeth=5){
  g.tag=FERN;
  const c=cos(yaw),s=sin(yaw),at=t=>{
    const out=h*bow*(t*t*.9),y=h*(t-.34*bow*t**3);
    return V(p.x+out*s,p.y+y,p.z+out*c);
  };
  const path=Array.from({length:9},(_,i)=>at(i/8)),from=g.colors.length;
  g.cord(path,path.map((_,i)=>h*.016*(1-.85*i/8)+.0006),0xffffff,n>9?5:3);
  g.numbers(from,(_,k)=>[.4,.2,seed]);
  for(let i=1;i<=n;i++){
    const t=(i+.3)/(n+1),q=at(t),d=at(min(1,t+.05)).sub(q).normalize();
    const len=h*.40*sin(PI*min(1,.16+.86*t)**.75)**.9*(1-.25*t);
    for(const side of [-1,1]){
      const o=V(side*c,0,-side*s).multiplyScalar(.80).addScaledVector(d,.60).add(V(0,-.10,0)).normalize();
      const up=V().crossVectors(o,d).normalize(),w=V().crossVectors(up,o);
      g.grid(1,teeth,(u,v,k,j)=>{
        const saw=j%2?1:.45,half=(j===teeth?0:len*.13*(1-.75*v)*saw)*(u*2-1);
        const x=len*v,sag=-.16*len*v*v;
        g.raw(q.x+o.x*x+w.x*half+up.x*abs(half)*.4,q.y+o.y*x+w.y*half+sag,q.z+o.z*x+w.z*half+up.z*abs(half)*.4,abs(u*2-1)*.8+.2*v,.25+.75*v,seed);
      },false);
    }
  }
}
// Feathers that grew from one spot, leaning apart.
function plume(g,x,z,h,count,rand,n=10,teeth=5,y=ICE){
  for(let i=0;i<count;i++){
    const a=i*2.4+rand()*.8,k=i?.50+.4*rand():1;
    feather(g,V(x+.07*h*sin(a),y-.01,z+.07*h*cos(a)),h*k,a,.40+.45*rand(),rand(),n,teeth);
  }
}
// Frost flowers open on clear ice on still nights.
function frostFlower(g,x,z,r,rand,petals=9,near=false){
  const turn=rand()*TAU;
  for(let i=0;i<petals;i++){
    const a=turn+i*TAU/petals+(rand()-.5)*.3,len=r*(.75+.5*rand()),lift=.35+.5*rand(),seed=rand(),m=near?6:3;
    g.tag=FERN;
    g.grid(2,m,(u,t,k,j)=>{
      const w=len*(near?.17:.19)*sin(PI*min(1,.12+.88*t))*(near&&j%2?1:.62)*(u*2-1);
      g.raw(x+len*t*sin(a)+w*cos(a),ICE+.003+len*lift*(t-.45*t*t)+abs(w)*.5,z+len*t*cos(a)-w*sin(a),abs(u*2-1),.2+.8*t,seed);
    },false);
  }
}
// A drift of snow with a steep side and a soft back. Sits on the ice.
function drift(g,x,z,rx,rz,h,seed,n=22,m=8){
  g.tag=SNOW;
  g.grid(n,m,(u,v)=>{
    const a=u*TAU,k=v,w=1+.10*sin(a*3+seed*9)+.05*sin(a*7+seed*5);
    const y=h*(1-k**2.3)**.95*(1+.16*sin(a*2+seed*3)*k);
    g.raw(x+rx*k*w*sin(a)-.22*rx*(1-k)*sin(seed*7),ICE-.004+y,z+rz*k*w*cos(a),1-.35*k**6,0,0);
  });
}
// A wave that froze as it broke: a thin sheet that climbs, curls over and
// ends in a lip. Its barrel runs back along `aim`.
function wave(g,x,z,size,length,{flip=1,aim=V(0,0,-1),n=44,m=14,lamp=0,seed=.3,taper=.35,close=false}){
  // Out along the back of the wave, then home along the inside of the barrel.
  // Further in the lip has come all the way down and the barrel is a tunnel.
  const shape=(out,home)=>[...curve(out.map(([a,b])=>V(a,b,0)),30),...curve(home.map(([a,b])=>V(a,b,0)),30).slice(1)];
  const open=shape([[2.35,-.02],[1.55,.20],[1.02,.78],[.50,1.52],[-.22,1.86],[-.84,1.58],[-1.06,1.08]],[[-1.06,1.08],[-.80,1.24],[-.34,1.40],[.20,1.26],[.66,.84],[.82,.36],[.86,-.02]]);
  const shut=shape([[2.35,-.02],[1.60,.24],[1.08,.86],[.46,1.50],[-.36,1.56],[-1.00,.98],[-1.16,-.02]],[[-1.16,-.02],[-.90,.74],[-.34,1.16],[.20,1.14],[.64,.80],[.82,.36],[.86,-.02]]);
  const side=V(-aim.z,0,aim.x),loop=open;
  const at=(p,v,i)=>{
    if(i!==undefined&&close)p=V().lerpVectors(p,shut[i],ease((v-.12)/.5));
    const k=size*(1-taper*v)*(1+.05*sin(v*7+seed*9)),crest=ease(p.y/1.4);
    // The lip runs ahead in long fingers.
    const out=-length*v+size*crest*(.16*sin(p.x*3+seed*5)+.05*sin(p.x*9));
    return V(x+side.x*-flip*(p.x*k+.35*size*v*v),ICE+p.y*k,z-aim.z*out);
  };
  g.tag=GLASS;
  g.grid(loop.length-1,m,(u,v,i)=>{
    const p=loop[i],q=at(p,v,i),t=i<=30?i/30:(60-i)/30;
    q.y+=size*.030*sin(i*.9+v*15)*ease(p.y*2);
    g.raw(q.x,q.y,q.z,1-.85*t,t,(i>30?lamp:0)+.3);
  },false);
  // The sawn front between both faces, rolled like the edge of a bowl.
  g.grid(30,4,(u,v,i,j)=>{
    const a=open[i],b=open[60-i],q=at(V().lerpVectors(a,b,j/4),0);
    g.raw(q.x,q.y,q.z+size*.10*sin(PI*j/4),1-.85*i/30,i/30,.3);
  },false);
  // Icicles along the lip.
  for(let i=0;i<9;i++){
    const v=.02+i*.085,q=at(V(-1.03,1.10,0),v),len=size*(.16+.30*fract(seed+i*.618));
    icicle(g,q.x,q.y+size*.05,q.z,len,size*.045,i*.37+seed,lamp);
  }
  return at;
}
function icicle(g,x,y,z,len,r,seed,lamp=0,sides=6){
  g.tag=GLASS;
  const rows=[[0,1],[.12,.80],[.35,.56],[.6,.36],[.85,.17],[1,0]];
  g.grid(sides,5,(u,v,i,j)=>{const [t,k]=rows[j],a=u*TAU;g.raw(x+r*k*(1+.2*sin(j*3+seed*9))*sin(a),y-len*t,z+r*k*cos(a),.12+.2*k,.9,lamp+fract(seed))});
}

// --------------------------------------------------------------- the two doors
const gap=opening(2.6,.5);
const dome=y=>.415*sqrt(max(0,1-(max(0,y+.05)/.475)**2));
// The outline of the door, `k` times its size.
const hoop=(x,k,a,z=0)=>{
  const t=max(0,cos(a))**.80,y=max(-.012,TOP*k*t);
  return V(x+.094*k*Math.sign(a)*sqrt(max(0,1-t**2.6)),y,-.086-.045*ease((y-.05)/.16)+z);
};
const hooped=(x,k,z,n=44)=>Array.from({length:n+1},(_,i)=>hoop(x,k,PI*(i/n-.5),z));
// An arch of thick clear ice blocks stands round it.
function porch(g,x,rand){
  const n=11,face=[[1.07,-.026],[1.07,.014],[1.13,.030],[1.34,.032],[1.44,.016],[1.45,-.060]];
  g.tag=SNOW;
  const from=g.colors.length,bed=hooped(x,1.24,-.004);
  g.cord(bed,bed.map(()=>.016),0xffffff,6);g.numbers(from,()=>[.75,0,0]);
  for(let b=0;b<n;b++){
    const a0=PI*(b/n-.5),push=.005*(rand()-.5),seed=.1+.8*rand(),big=1+.05*(rand()-.5);
    g.tag=GLASS;
    g.grid(6,5,(u,v,i,j)=>{
      const end=i===0||i===6,[k,z]=face[j],w=[.012,.06,.28,.5,.72,.94,.988][i];
      const p=hoop(x,1.26+(k-1.26)*(end?.93:1)*(k>1.26?big:1),a0+w*PI/n,(j&&j<5?z+push:z)-(end&&j?.011:0));
      g.raw(p.x,p.y,p.z,.28,.5,seed*.9);
    },false);
  }
  // A thin dark lip inside the blocks keeps the door apart from them.
  g.tag=GLASS;
  const lip=hooped(x,1.045,.020),start=g.colors.length;
  g.cord(lip,lip.map(()=>.0052),0xffffff,6);g.numbers(start,()=>[.9,.5,.3]);
}
// Home is a round hall of ice with a crown of crystals growing out of it.
// Its lamp lights the crown from the roots up.
export function iceHome(g,x,rand){
  // The crown, tallest behind, opening like a hand.
  const crown=[];
  for(let i=0;i<17;i++){
    const a=PI*(.50+1.0*(i+.5)/17)+(rand()-.5)*.1,back=-cos(a);
    crown.push([a,.33+.05*(i%2),(.46+1.12*back**1.5)*(i%2?.72:1)*(.85+.3*rand()),.052+.045*back,1+i%2*2]);
  }
  for(let i=0;i<9;i++){const a=PI*(.56+.88*(i+.5)/9);crown.push([a,.56+.05*(i%2),.20+.42*rand(),.045+.02*rand(),i%3?0:3+i%5])}
  for(const [a,d,h,r,lamp] of crown)
    spire(g,x+d*sin(a),-.08,CORE+d*cos(a),h,r,rand(),{tx:.34*sin(a),tz:.22*cos(a),lamp});
  const mirrored=g.index.length;
  const ys=[-.075,...arch,...Array.from({length:10},(_,i)=>.196+.229*(1-(1-(i+1)/10)**1.7))];
  g.tag=BLOCK;
  g.grid(56,ys.length-1,(u,v,i,j)=>{
    const y=ys[j],r=max(0,dome(min(.425,y))),hole=y<0?gap(-.012):gap(y),a0=r>hole?Math.asin(hole/r):0;
    const a=a0+u*(TAU-2*a0),k=r*(1+.018*sin(a*5+y*9)*ease((y-.2)*6+.2));
    g.raw(x+(u===0||u===1?r:k)*sin(a),y,CORE+(u===0||u===1?r:k)*cos(a),.55+.3*sin(a*3),.5,1.4);
  },false);
  porch(g,x,rand);
  g.tag=HALL;
  hallway(g,x);
  drift(g,x-.52,-.50,.34,.26,.10,.3);drift(g,x+.50,-.44,.32,.24,.12,.7);drift(g,x,-.98,.70,.28,.13,.5);
  for(const [dx,dz,h] of [[-.43,-.28,.20],[.40,-.24,.24],[-.62,-.44,.30],[.60,-.50,.34]])plume(g,x+dx,dz,h,4,rand,11,5,-.03);
  return mirrored;
}
function hallway(g,x){
  const ring=hooped(x,1,0),k=[1.03,1.04,1.22,1.28,1.22,.52,0],d=[0,.03,.06,.13,.19,.205,.206];
  g.grid(ring.length,6,(u,v,i,j)=>{
    const p=ring[i],q=k[j],z=j<2?p.z-d[j]:-.086-d[j];
    g.raw(x+(p.x-x)*q,max(-.012,.08+(p.y-.08)*q),z,d[j],0,0);
  });
}
export function iceDoor(g){
  // A round-topped pane of frosted ice, hinged on its left edge.
  g.tag=DOOR;
  for(const side of [1,0])g.grid(10,14,(u,v,i,j)=>{
    const y=arch[j],half=gap(y)*.985,X=(u*2-1)*half;
    g.raw(.090+X,max(-.008,y),side?.014*sin(PI*min(1,max(.02,u)))+.004:-.004,.55,.5,1.4);
  },false);
  g.tag=GLASS;g.bean(.090+.055,.072,.022,.008,.011,.008,0xffffff,10,6);
  const from=g.colors.length-3*11*7;
  g.numbers(from,()=>[.4,.5,1.3]);
}
// They set out through the barrel of a wave that froze as it broke.
export function frozenWave(g,x,rand){
  const S=.290;
  wave(g,x+.02,-.62,S,1.25,{lamp:1,n:60,m:24,seed:.3,taper:.25,close:true});
  const mirrored=g.index.length;
  // Past the bend the shader follows it a long way further, lantern by lantern.
  g.tag=TUNNEL;
  g.grid(20,1,(u,v)=>{const a=u*TAU,r=S*.76*(1-v);g.raw(x-.02+r*1.08*sin(a),max(ICE,ICE+S*.42+r*cos(a)),-1.36,0,0,0)});
  // Trodden snow all the way in, banked against the ice on both sides.
  g.tag=SNOW;
  g.grid(12,12,(u,v)=>{const a=u*2-1;g.raw(x-.02-.094*(1-v)**2+a*(.205+.045*v),.0015-.060*a**8-.004*(1-v)**4,-.72-.045*(1-v)*sin(a*5+1)-.66*v,.62,0,0)},false);
  drift(g,x+.74,-.96,.40,.40,.15,.2);drift(g,x-.58,-1.15,.34,.42,.11,.6);drift(g,x+.06,-2.05,.78,.46,.40,.8);
  for(const [dx,dz,h] of [[.72,-.60,.30],[-.50,-.92,.21],[.88,-.96,.42],[-.66,-1.24,.34]])plume(g,x+dx,dz,h,4,rand,11,5,-.02);
  return mirrored;
}

// ------------------------------------------------------------------ the view
const clear=(path,x,z,r)=>!path.some(p=>Math.hypot(p.x-x,p.z-z)<r);
// From the far shore to the glass. Everything big is real size and far off.
export function* lake(g,home,x,rand){
  const s=home?1:-1,path=track();
  // Two ranges. The nearer one leaves a wide bay for the lights.
  for(const [z,tall,n,seed] of [[-14.6,3.9,64,1.3],[-12.4,2.3,56,4.1]]){
    g.tag=PEAK;
    const noise=(a,b)=>abs(sin(a*1.31+seed+.7*sin(b*.9+a*.5)))*.55+abs(sin(a*2.83+seed*3+b*1.3))*.28+abs(sin(a*6.1+seed*5+b*3.1))*.13+abs(sin(a*13.3+b*5.7))*.055;
    g.grid(n,9,(u,v)=>{
      const X=(u*2-1)*13,open=.34+.66*ease((abs(X+s*1.4)-1.6)/5.2),t=sin(v*PI/2);
      const ridge=1-noise(X*.52,0),y=tall*open*(.30+.95*ridge),slope=noise(X*.9+2,v*4);
      g.raw(X+.25*sin(v*5+X*2)*(1-v),ICE-.05+y*t*(1-.34*slope*(1-v)*v*4),z+3.1*(1-t)+.55*slope*(1-v),1,t,0);
    },false);
  }
  yield;
  // Crystal hills stand in the haze on both sides of the bay.
  const hills=home?[[-6.4,-10.2,4.3,.62],[-3.6,-9.6,2.1,.36],[5.2,-9.4,4.9,.72],[7.9,-10.4,3.2,.6],[2.9,-10.3,1.8,.34]]:
    [[6.2,-10.0,4.5,.66],[3.4,-9.5,2.3,.38],[-5.3,-9.2,4.8,.70],[-8.0,-10.4,3.3,.6],[-2.6,-10.2,1.7,.32]];
  for(const [i,[X,z,h,r]] of hills.entries()){
    drift(g,X,z+.1,r*4.4,r*2.6,r*.9,i*.3,18,5);
    geode(g,X,ICE,z,h,r,9,rand,{lamp:i%2?3+i:0,rows:3,fan:.50});
  }
  yield;
  const haze=g.index.length;
  const mid=home?[[-3.9,-6.3,2.9,.36,10,4],[3.9,-5.6,3.3,.42,11,0],[-2.35,-4.1,1.55,.20,9,6],[2.25,-3.5,2.15,.25,10,2],[-1.72,-2.55,.86,.105,8,0],[1.45,-1.95,1.36,.15,9,5]]:
    [[4.2,-6.1,3.2,.40,10,4],[-3.7,-5.4,2.9,.38,11,0],[2.5,-3.9,1.9,.23,9,6],[-2.15,-3.3,1.55,.20,10,2],[1.55,-2.15,1.30,.15,8,5],[-1.45,-2.0,.74,.09,8,0]];
  for(const [i,[X,z,h,r,count,lamp]] of mid.entries()){
    drift(g,X,z+r*.4,r*5.2,r*3.4,r*1.15,i*.37+.1,24,7);
    geode(g,X,ICE,z,h,r,count,rand,{lamp,lean:-.10*Math.sign(X)});
    yield;
  }
  // Waves that broke along the shore and never fell.
  for(const [X,z,size,len,flip] of home?[[-3.15,-5.1,.62,1.9,-1],[3.1,-7.2,.95,2.4,1]]:[[3.0,-5.0,.64,1.9,1],[-3.3,-7.3,.95,2.4,-1]]){
    wave(g,X,z,size,len,{flip,n:30,m:9,seed:fract(X)});
    drift(g,X+flip*size*1.6,z-len*.4,size*1.7,len*.6,size*.55,.4,18,5);
  }
  yield;
  // Feathers of hoarfrost, from tall as trees to small as a hand.
  const big=home?[[-2.75,-3.25,1.75,6],[2.75,-2.75,1.9,6],[-4.6,-5.6,2.4,5],[4.9,-4.6,2.6,5],[-1.28,-1.62,.66,7],[1.10,-1.28,.92,6],[-3.3,-7.8,2.2,4],[1.75,-6.4,1.5,5]]:
    [[2.85,-3.0,1.85,6],[-2.6,-2.6,1.45,6],[4.8,-5.2,2.5,5],[-4.7,-4.9,2.4,5],[1.12,-1.25,.98,6],[-1.16,-1.42,.60,7],[3.2,-7.6,2.2,4],[-1.7,-6.3,1.4,5]];
  for(const [i,[X,z,h,count]] of big.entries()){
    const near=z>-3.4;
    drift(g,X,z,h*.36,h*.26,h*.07,i*.2,16,5);
    plume(g,X,z,h,count,rand,near?15:10,near?5:2);
    if(i%2)yield;
  }
  for(let i=0;i<20;i++){
    const z=-1.5-rand()**1.3*7,side=rand()<.5?-1:1,X=side*(.75-z*.36+rand()*(.6-z*.35)),h=(.16+.34*rand())*(1-.14*z);
    if(!clear(path,X,z,h*.6+.15))continue;
    plume(g,X,z,h,3,rand,z>-3?10:6,z>-3?4:2);
  }
  yield;
  // Frost flowers in loose meadows, with clear dark ice between them.
  const kept=[];
  for(let i=0;i<190;i++){
    const meadow=i%6,mx=[-.9,1.6,-2.4,.4,3.2,-3.9][meadow]*(home?1:-1),mz=[-1.05,-2.6,-3.4,-4.6,-5.4,-6.4][meadow];
    const a=rand()*TAU,q=sqrt(rand())*(.55-.16*mz),X=mx+q*1.5*sin(a),z=mz+q*cos(a),r=(.030+.055*rand()**1.5)*(1-.20*z);
    if(z>-.16||X+r>x-.44&&X-r<x+.5&&z>(home?-1.1:-1.9)||!clear(path,X,z,r+.13))continue;
    if(kept.some(([b,c,d])=>Math.hypot(b-X,c-z)<(d+r)*.72))continue;
    kept.push([X,z,r]);frostFlower(g,X,z,r,rand,z>-1.8?13:7,z>-1.8);
    if(i%60===59)yield;
  }
  // A handful right behind the glass, where one can lean in.
  for(const [X,z,r] of home?[[-.78,-.26,.085],[-.60,-.17,.050],[-.90,-.48,.070],[-.52,-.42,.060],[.93,-.20,.055]]:[[-.74,-.26,.090],[-.55,-.16,.052],[-.84,-.55,.075],[-.36,-.38,.055],[.86,-.22,.060]])
    frostFlower(g,X,z,r,rand,17,true);
  return haze;
}

// ------------------------------------------------------------- under the ice
export function* below(g,l,w,home,rand){
  const floor=l.floor-l.y,span=ICE-SLAB-floor;
  // The sawn edge of the slab.
  g.tag=CUT;
  g.grid(60,2,(u,v)=>g.raw((u*2-1)*w*1.02,ICE-SLAB*v*(1+(v===1?.16*sin(u*40)+.08*sin(u*97):0)),-.004,0,v,0),false);
  const bed=(X,z)=>max(floor+.01,floor+.03+.16*ease((-z-.2)/1.8)+.05*sin(X*2.6+z*1.7)*ease(-z/.3)+.25*ease((abs(X)-.6)/.8)*ease(-z/.5));
  g.tag=SNOW;
  // Darker where the moss balls lie.
  const nests=[[-.62,-.26],[.30,-.34],[.78,-.55],[-.18,-.78]];
  g.grid(44,18,(u,v)=>{const z=-6*v*v,X=(2*u-1)*(1.4+5*v);const near=(r,dx,dz)=>max(...nests.map(([a,b])=>exp(-((X-a-dx)**2+(z-b-dz)**2)/r)));g.raw(X,bed(X,z),z,.60-.38*near(.02,0,0),near(.022,.10,-.08),0)},false);
  // Each nest has a lit crystal beside it.
  for(const [a,b] of nests)geode(g,a+.10,bed(a+.10,b-.08)-.02,b-.08,.17*span,.022,6,rand,{rows:3,fan:.8,lamp:1});
  // Crystals grow down as well as up.
  for(let i=0;i<20;i++){
    const X=(i/19*2-1)*(1.1+.8*rand()),z=-.22-rand()**1.3*2.3,len=(.08+(abs(X)>.75?.40:.17)*rand())*span;
    spire(g,X,ICE-SLAB*.5,z,-len,.018+.05*rand()*(1-.2*z),rand(),{tx:(rand()-.5)*.3,tz:(rand()-.5)*.3,lamp:i%5?0:2+i%7,rows:3});
  }
  for(let i=0;i<11;i++){
    const X=(i/10*2-1)*1.25+(rand()-.5)*.2,z=-.38-rand()*1.6;
    geode(g,X,bed(X,z)-.03,z,(.16+.28*rand())*span,.022+.022*rand(),5,rand,{rows:3,fan:.8,lamp:i%3?0:4+i%4});
  }
  yield;
  // Round green moss balls, rolled together by the current.
  for(let i=0;i<30;i++){
    const nest=nests[i%4],a=i*2.4,q=.02+.030*sqrt(i);
    const X=nest[0]+q*1.5*sin(a),z=min(-.07,nest[1]+q*cos(a)),r=(.046-.0011*i)*(.75+.5*rand());
    g.tag=MARIMO;
    g.grid(14,8,(u,v)=>{const b=u*TAU,k=sin(v*PI)*(1+.03*sin(b*9+v*20));g.raw(X+r*k*sin(b),bed(X,z)+r*(.86-cos(v*PI)),z+r*k*cos(b),u+i*.3,v+i*.2,max(0,.55+.45*(sin(b)*(nest[0]+.10-X)+cos(b)*(nest[1]-.08-z))/.15)*exp(-((X-nest[0]-.1)**2+(z-nest[1]+.08)**2)/.03))});
  }
  for(let i=0;i<46;i++){
    g.tag=BUBBLE+(i*.618%1)*.47;
    const X=[-.66,.42,.10][i%3]+(rand()-.5)*.12,z=-.16-rand()*.9,r=.0025+.005*rand();
    g.bean(X,bed(X,z)+.02,z,r,r,r,0xffffff,6,4,0);
  }
  narwhal(g);
  yield;
}
// Modelled along +Z around the origin, just under a metre of it. The shader
// bends the body and sends it round below the ice.
function narwhal(g){
  g.tag=WHALE;
  const spine=[[.50,0],[.485,.030],[.45,.056],[.38,.084],[.26,.108],[.10,.116],[-.08,.104],[-.25,.076],[-.38,.046],[-.47,.022],[-.52,.008]];
  g.grid(22,spine.length-1,(u,v,i,j)=>{
    const [z,r]=spine[j],a=u*TAU,brow=.018*ease((z-.30)/.12)*max(0,cos(a));
    g.raw(r*1.02*sin(a),r*.98*cos(a)+brow-.02*ease((-z)/.5),z,u,v,0);
  });
  // Flippers, flukes and a low ridge in place of a fin.
  const blade=(root,tip,chord,sweep)=>g.grid(6,6,(u,v)=>{
    const a=u*TAU,p=V().lerpVectors(root,tip,v),c=chord*(1-.62*v*v);
    g.raw(p.x,p.y+.10*c*cos(a)*(1-v),p.z+c*.5*sin(a)-sweep*v*v,u*.2,v,0);
  });
  for(const s of [-1,1]){
    blade(V(s*.085,-.050,.24),V(s*.205,-.100,.17),.085,.03);
    blade(V(0,-.018,-.50),V(s*.165,-.012,-.50),.100,.075);
    g.bean(s*.066,.006,.400,.007,.008,.008,0xffffff,8,6,0);
    g.numbers(g.colors.length-3*8*7,()=>[0,0,2]);
  }
  // The long tusk, twisted like a rope.
  g.grid(8,26,(u,v)=>{const a=u*TAU,r=.0095*(1-.86*v)*(1+.16*sin(a+v*64));g.raw(.014+r*sin(a),.004+r*cos(a)+.03*v,.47+.42*v,u,v,1)});
}
export function flakes(g,rand){
  for(let i=0;i<120;i++){
    g.tag=FLAKE+(i*.618%1)*.47;
    const z=-.14-rand()**1.3*3.6,r=(.0014+.0022*rand())*(1-.32*z);
    const x=(rand()*2-1)*(1-z*.5),y=rand()*1.5;
    g.grid(12,1,(u,v,k)=>{const a=u*TAU,q=r*v*(k%2?.45:1);g.raw(x+q*sin(a),y+q*cos(a),z,1,1,1)});
  }
}

// ---------------------------------------------------------------- the path
// The ledge is a pane of clear lake ice, exactly flat wherever anyone may
// land (22.5 cm either side), with a low roll of snow along both sides.
export function deck(g,x,start,end,sill){
  const top=[[-1.06,-.008],[-1.05,.003],[-1.01,.011],[-.965,.011],[-.92,.004],[-.90,0],[-.68,0],[-.45,0],[-.22,0],[0,0],[.22,0],[.45,0],[.68,0],[.90,0],[.92,.004],[.965,.011],[1.01,.011],[1.05,.003],[1.06,-.008]];
  const section=[...top,[1.045,-.022],[.94,-.034],[.62,-.042],[.3,-.046],[0,-.048],[-.3,-.046],[-.62,-.042],[-.94,-.034],[-1.045,-.022]];
  const steps=max(6,Math.round((end-start)/.03));
  const point=(z,[t,h])=>{
    const front=ease((z-.2*sill)/(.8*sill));
    const span=.250+(.011*sin(z*13+t*2)+.005*sin(z*29+t))*(1-front),round=corner(abs(t)*span,.150,.115);
    // Behind the glass it rests on the lake. In front the snow thins out.
    const y=h>0?h*(1-front)*(.8+.3*sin(z*41+t*3)):h<-.01?h+(min(h,-.060)-h)*ease(-z/.10):h;
    return V(x-.114+t*span,y,z-front*(NOSE+sill*.55*round));
  };
  g.tag=DECK;
  ledge(g,{top,section,steps,point,start,end,sill,paint:([,h])=>[h<-.005?min(1,-h/.044):0,h>0?h/.011:0,0]});
  // Icicles hang under the front, out of the way of the hands.
  if(end===sill)for(let i=0;i<7;i++){
    const t=-.84+i*.28,p=point(sill*.45,[t,-.05]);
    icicle(g,p.x,p.y+.006,p.z,.030+.045*fract(i*.618+.2),.006,i*.31);
  }
}

// ----------------------------------------------------------- the room's edge
// Snow has blown out of the window and settled on the real floor.
export function foothold(g,l,w,home){
  const floor=l.floor-l.y,rand=random(home?617:293),depth=reach(l);
  const tall=X=>.060+.09*abs(X/w)**2+.030*sin(X*6+home*2)+.014*sin(X*15);
  g.tag=SNOW;
  g.grid(76,9,(u,v)=>{
    const X=(2*u-1)*w*.99,a=v*PI/2,bump=.80+.20*sin(X*9+home*3)*sin(X*3.7);
    g.raw(X,floor+.002+tall(X)*cos(a)**.9,.002+depth*.66*bump*sin(a),.70+.30*cos(a),0,0);
  },false);
  // Small crystals have taken root in it, a few with a light inside.
  for(let i=0;i<9;i++){
    const X=(i/4-1)*w*.84+(rand()-.5)*.09;
    geode(g,X,floor+.02,.045,(.07+.10*rand())*(.7+.6*abs(X/w)),.012+.007*rand(),5,rand,{fan:.7,lamp:i%2?2+i%6:0});
  }
  settle(g,floor,depth);
}
// The cut edge of the window is clear ice. Icicles hang from the top of it.
export function rim(g,edge,floor){
  g.tag=GLASS;
  const from=g.colors.length,path=edge.map(p=>V(p.x,max(p.y,floor+.012),.002));
  g.cord(path,path.map((p,i)=>.013+.004*sin(i*.9)+.003*sin(i*2.3)),0xffffff,8);
  g.numbers(from,(_,k)=>[.35+.2*sin(k*.3),.5,.2]);
  for(let i=0;i<path.length-1;i++){
    const p=path[i],q=path[i+1],high=ease((p.y-.75)/.6);
    if(high<.05){
      // Crystals line the sides, pointing in and up.
      if(p.y>floor+.10&&abs(p.x)>.5)for(let k=0;k<2;k++){
        const r=fract(i*.618+k*.37),t=(k+.5)/2;
        spire(g,p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t,.004,.028+.085*r*r,.0065+.0070*r,fract(i*.31+k*.17),{tx:-Math.sign(p.x)*(.5+.9*fract(r*7)),tz:.3*(r-.5),lamp:(i*3+k)%7?0:2+i%8,rows:3});
      }
      continue;
    }
    for(const t of [.1,.6]){
      const k=fract(i*.618+t*3.1);
      if(k>.80)continue;
      icicle(g,p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t-.004,.004,(.022+.15*k*k)*(.35+.75*high),.0050+.0045*k,k*9);
    }
  }
}
