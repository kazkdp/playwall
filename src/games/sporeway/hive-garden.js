import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { cushion } from './moss.js';
import { NOSE,along,corner,curve,fract,reach,settle } from './garden.js';
import { COMB,WAX,HONEY,BARK,MOSS,LEAF,DECK,HALL,DOOR,PEARL,DRIFT,DROP,SWARM } from './hive-light.js';

const {sin,cos,PI,abs,min,max,sqrt}=Math;
const umber=0x6a4430,clay=0x80553a;
// One whole number for each comb. The part after the point is its shade.
const comb=seed=>1+Math.floor(97*fract(abs(seed)*.618));

// ------------------------------------------------------------- honeycomb
// Wild comb grows in rounded tongues. Only the outline is modelled, the
// cells are cut into it by the shader. `r` is half the width of a cell.
// `top` gives the height of the bough at any x, so the root follows it.
function tongue(g,{x,y,z,w,h,r,seed=0,turn=0,top=()=>y,n=14,m=10}){
  const th=min(.10,w*.12),c=cos(turn),s=sin(turn);
  g.tag=COMB;
  g.grid(n,m,(u,v)=>{
    const a=sin((u-.5)*PI),t=sin(v*PI/2);
    const half=w/2*(t<.3?.90+.10*ease(t/.3):max(0,1-((t-.3)/.7)**2.3)**.55)*(1+.05*sin(t*9+seed*7));
    const X=half*a+.07*w*sin(t*2.6+seed*5)*t,Y=-h*t*(1+.03*sin(u*9+seed*3)*(1-t**6));
    const Z=th*(sqrt(max(0,1-a**4))*sqrt(max(0,1-t**8))-1)+.035*w*sin(u*5+t*3+seed*11);
    const at=x+X*c+Z*s;
    g.raw(at,y+Y+(top(at)-y)*(1-t),z-X*s+Z*c,r,comb(seed)+.02+.95*t,turn);
  },false);
}
// The middle of a bough at any x, its thickness and how it runs there.
function inWood(limb,X){
  let k=1;while(k<limb.length-1&&limb[k].x<X)k++;
  const a=limb[k-1],b=limb[k],t=max(0,min(1,(X-a.x)/max(1e-4,b.x-a.x)));
  return {y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,r:limb.r(min(limb.length-1,k-1+t)/(limb.length-1)),slope:(b.z-a.z)/max(1e-4,b.x-a.x)};
}
// Combs hang from a bough, never from the air. Each root sits inside the wood,
// follows its slope and runs along it. A second tongue may grow behind the
// first, as bees really build them. Returns where the front one ends.
function hang(g,limb,x,o,rand,layers=2){
  const at=X=>inWood(limb,X);
  let end;
  for(let i=layers-1;i>=0;i--){
    const w=o.w*(i?.66+.2*rand():1),X=x+(i?(rand()<.5?-1:1)*o.w*(.20+.16*rand()):0),p=at(X);
    const h=o.h*(i?.55+.55*rand():1),z=p.z+p.r*(i?-.42:.30);
    const root=X1=>{const q=at(X1);return q.y-q.r*.45};
    tongue(g,{...o,x:X,y:root(X),z,w,h,top:root,seed:o.seed+i*3.7,turn:-Math.atan(p.slope)+(rand()-.5)*.14});
    end=V(X,root(X)-h,z);
  }
  return end;
}
// The outline of a hexagon on its flat side, with corners worn round.
const hex=a=>{const s=sin(a)*.8660254,c=cos(a)*.5;return (abs(2*c)**16+abs(s+c)**16+abs(s-c)**16)**(-1/16)};
const A=.088;
// A great comb with one cell big enough to walk into. The cell is the door.
// It is as round as a gourd and closes behind itself. Its cells are laid out
// along the curve, so they never stretch where it turns away.
const ROUND=.25;
export function threshold(g,x,z,o,seed){
  const ring=(a,k)=>V(x+A*k*hex(a)*sin(a),A-.002+A*k*hex(a)*cos(a),0);
  g.tag=COMB+.25;
  const first=.25,last=2.55,rows=26,walked=[];
  g.grid(72,rows,(u,v,i,j)=>{
    const a=u*TAU,p=ring(a,1.05),f=first+(last-first)*v;
    const up=max(0,cos(a)),down=max(0,-cos(a)),S=abs(sin(a))**.8*(sin(a)<0?-o.left:o.right);
    const X=S*(1+.05*sin(a*5+seed))+x-p.x,Y=A+(up**.8*o.top-down**.8*o.bottom)*(1+.03*sin(a*7))-p.y;
    const out=(sin(f)-sin(first))/(1-sin(first)),back=ROUND*(cos(first)-cos(f)),E=Math.hypot(X,Y);
    // How far the skin has run from the door to here.
    const step=(last-first)/rows,at=f-step/2;
    walked[i]=j?walked[i]+step*Math.hypot(E*cos(at)/(1-sin(first)),ROUND*sin(at)):0;
    const soft=min(1,v*4),y=p.y+Y*out;
    g.raw(p.x+X*out,y,z+.012-back+soft*.010*sin(a*3+f*3+seed),
      p.x+X/E*walked[i],comb(seed)+.02+.95*min(1,max(0,(1.2-y)/1.3)),p.y+Y/E*walked[i]);
  });
  // The frame: a fat roll of wax, a string of honey pearls that light up, a
  // thin inner lip. Then the hall behind it, widening out of sight.
  const roll=(k,out,r,n,col)=>{
    g.tag=WAX;
    const line=Array.from({length:n+1},(_,i)=>{const p=ring(i*TAU/n,k);p.z=z+out;return p});
    g.cord(line,line.map((_,i)=>r*(1+.07*sin(i*TAU/n*7)+.05*sin(i*TAU/n*11+1))),col,8);
  };
  roll(1.235,.010,.0112,60,0xd98a2c);roll(1.005,.020,.0052,60,0xf0b458);
  for(let i=0;i<24;i++){
    const p=ring((i+.5)*TAU/24,1.088),r=.0070*(1+.14*sin(i*2.4));
    if(p.y<.004)continue;
    g.tag=PEARL;
    const from=g.colors.length;
    g.bean(p.x,p.y,z+.024,r,r,r,0xffffff,8,5,0);
    g.numbers(from,()=>[i/24,0,0]);
  }
  g.tag=HALL;
  const k=[1.03,1.04,1.30,1.34,1.30,.55,0],d=[.016,-.012,-.050,-.15,-.208,-.218,-.219];
  g.grid(48,6,(u,v,i,j)=>{
    const p=ring(u*TAU,1),q=k[j];
    g.raw(x+(p.x-x)*q,max(-.012,A+(p.y-A)*q),z+d[j],-d[j],u*48,j>3?1:0);
  });
}
export function capDoor(g){
  // Hung on its left corner at the local origin. Just a sealed cell.
  g.tag=DOOR;
  for(const side of [1,0])g.grid(48,9,(u,v)=>{
    const a=u*TAU,k=.985*v,h=hex(a)*A*k,X=h*sin(a),Y=h*cos(a);
    const bulge=.016*(1-v**4)+.006*ease((v-.74)/.10)*ease((1-v)/.10);
    g.raw(A*1.1547+X,A-.002+Y,side?bulge:-.006,X/A,Y/A,1-v);
  });
  g.tag=HONEY;
  const from=g.colors.length;
  g.bean(A*1.1547+.050,A-.010,.021,.010,.012,.009,0xffffff,10,6);
  g.numbers(from,()=>[.25,.3,.1]);
}

// ----------------------------------------------------------------- honey
// A thread that hangs and ends in a round drop.
function strand(g,x,y,z,len,r,seed,sides=7){
  g.tag=HONEY;
  const rows=[[0,1.7],[.10,.95],[.35,.55],[.62,.48],[.80,.85],[.91,1.25],[.97,1.0],[1,0]];
  g.grid(sides,rows.length-1,(u,v,i,j)=>{
    const [t,k]=rows[j],a=u*TAU;
    g.raw(x+r*k*sin(a),y-len*t,z+r*k*cos(a),.35+.4*k*.5,t*len*6+seed,.15);
  });
}
// Honey wells out under a bough and draws down into a few long ropes, each
// with a round shoulder and a slow swell in it. It never starts in the air.
function honeyfall(g,limb,x,w,bottom,seed,speed=1,ropes=3,m=24){
  g.tag=HONEY;
  for(let k=0;k<ropes;k++){
    const q=ropes>1?k/(ropes-1)*2-1:0,pick=fract(k*.618+seed*.37),r=w*(.11+.09*pick),X=x+q*w*.42,p=inWood(limb,X);
    const top=p.y-p.r*.2,z=p.z+p.r*(.35+.3*pick),end=k===1?bottom:top+(bottom-top)*(.35+.5*pick);
    g.grid(12,m,(u,v)=>{
      const a=u*TAU,t=v**2.1,y=(top-end)*t;
      const R=r*(.34+1.5/(1+(y/r*.55)**1.5)+.09*sin(y/w*2.1+k*2))*(v<1?1:.2);
      g.raw(X-q*w*.10*ease(t*5)+R*sin(a)+.05*w*sin(y/w*.6+k*2.3)*ease(t*4),top-y,z+R*.8*cos(a),
        .15+.8*abs(cos(a)),y/w*1.1+k*.37,speed*(1+.25*sin(k*5)));
    });
  }
}

// ------------------------------------------------------------ great trees
// Trunks too wide to see round, folded like cloth, lost in mist below.
function trunk(g,x,z,r,y0,y1,seed,n=22,m=10,col=umber){
  g.tag=BARK;
  g.grid(n,m,(u,v)=>{
    const a=u*TAU,y=y0+(y1-y0)*v,lean=r*(.10*sin(y*.5+seed*4)+.07*sin(y*1.9+seed*7));
    const k=r*(1+.10*sin(a*5+seed*9+y*.16)+.055*sin(a*11-y*.3+seed)+.05*sin(y*2.7+a*2+seed)+.25*ease((-1.5-y)/4)+.22*ease((y-3)/4));
    g.vertex(x+lean+k*sin(a),y,z+k*cos(a),col,.86+.2*sin(a*5+seed*9));
  });
}
// With `flare` its ends swell where they grow out of a trunk.
function bough(g,points,radii,sides=14,steps=28,col=umber,flare=0){
  const path=curve(points,steps);
  g.tag=BARK;
  g.cord(path,path.map((_,i)=>along(radii,i/steps)*(1+.025*sin(i*1.9)+.05*sin(i*.7))+flare*max(0,1-min(i,steps-i)/steps/.10)**2),col,sides);
  path.r=t=>along(radii,t);
  return path;
}
function mossy(g,path,r,rand,step,skip=()=>false){
  g.tag=MOSS;
  for(let i=1;i<path.length-1;i+=step){
    const p=path[i],q=r*(.30+.75*rand()**1.6),near=rand();
    if(abs(p.x)>2.6||rand()<.38||skip(p,q))continue;
    cushion(g,p.x+(rand()-.5)*.1,p.y+r*(1.02-.38*near),p.z+r*(1.15*near-.1),q*1.25,q*(.62+.3*rand()),q,rand()*TAU,11);
  }
}
// A broad heart of a leaf, hanging from its stalk.
function leaf(g,p,len,yaw,lift,seed,n=6,m=8){
  g.tag=LEAF;
  const c=cos(yaw),s=sin(yaw);
  g.grid(n,m,(u,t)=>{
    const a=2*u-1,w=len*.46*sin(PI*min(1,.06+.94*t)**.62)**.8*(1-.18*t);
    const X=a*w,out=len*(lift*t-.30*lift*t*t)+.10*len*a*a-.05*len*sin(t*PI)+.02*len*sin(t*14+abs(a)*6);
    const Y=-len*t*(1-.35*lift)+.10*len*abs(a)*(1-t)*(t<.3?1:.5);
    g.raw(p.x+X*c+out*s,p.y+Y,p.z-X*s+out*c,u,t,seed);
  },false);
}
function spray(g,p,len,count,rand,spread=1,n=6,m=8){
  for(let i=0;i<count;i++){
    const a=(i-(count-1)/2)/max(1,count-1)*2.2+(rand()-.5)*.4;
    leaf(g,V(p.x+spread*len*.55*sin(a)+(rand()-.5)*len*.3,p.y+(rand()-.3)*len*.35,p.z+(rand()-.5)*len*.5),
      len*(.72+.5*rand()),a*.8+(rand()-.5)*.5,.25+.6*rand(),rand(),n,m);
  }
}

// A thin vine with small leaves, let down from a bough.
function vine(g,limb,t,len,seed){
  const k=Math.round(t*(limb.length-1)),p=limb[k],q=limb.r(t),y=p.y-q*.5,z=p.z+q*.5;
  const at=u=>V(p.x+.05*len*sin(u*5+seed*9)*u,y-len*u,z+.03*len*sin(u*4+seed*5)*u);
  g.tag=MOSS;
  g.cord(Array.from({length:13},(_,i)=>at(i/12)),.0035+.002*-z*.3,0x53632a,5);
  const n=Math.round(5+len*5);
  for(let i=1;i<=n;i++)leaf(g,at(i/n),(.055+.05*fract(seed*7+i*.618))*(1-.35*i/n)*(1+.22*max(0,-z-1)),i*2.4+seed*6,.55,fract(seed+i*.37),3,4);
}

// --------------------------------------------------------------- the view
// From the horizon to the glass. Everything big is real size and far off.
export function* heights(g,home,rand){
  const side=home?1:-1;
  // Giants in the haze. To either side the limbs run on to trees of their own.
  for(const s of [-1,1])trunk(g,s*(s<0?7.2:6.2),s<0?-3.5:-2.0,.85,-9,14,s+5,20,14,clay);
  const giants=home?[[-7.5,-12,1.9],[5.8,-12.5,2.0],[-1.0,-13,1.5],[-4.1,-7.6,1.05],[3.3,-8.2,1.2]]:
    [[7.8,-12,2.0],[-7.9,-11.5,1.9],[1.5,-13,1.6],[3.7,-7.4,1.15],[-4.6,-7.8,1.2]];
  for(const [X,z,r] of giants)trunk(g,X,z,r,-9,20,X,z<-10?18:26,z<-10?12:16,clay);
  yield;
  const [back,left,right]=[[-9,8,4.3,-11,.55],[-6,1,2.9,-7.5,.34],[0,7,3.6,-8,.38]].map(([a,b,y,z,r])=>
    bough(g,[V(a,y+.6,z-.5),V(a+(b-a)*.35,y,z),V(a+(b-a)*.7,y+.25,z+.2),V(b,y+.9,z-.3)],[r*1.1,r*.85,r*.8,r],9,18,clay));
  // A few great combs with air between them, no two the same length.
  for(const [i,[X,w,h]] of [[-5.9,1.5,3.6],[-2.6,1.2,2.2],[.9,1.7,4.3],[4.6,1.4,2.7]].entries())
    hang(g,back,side*X,{w,h,r:.13,seed:i+20,n:12,m:10},rand,i%2?1:2);
  yield;
  for(const [i,[limb,X,w,h]] of [[left,-4.3,.95,2.3],[left,-1.9,.75,1.35],[right,2.3,1.0,2.7],[right,5.1,.85,1.6]].entries())
    hang(g,limb,X,{w,h,r:.085,seed:i+40,n:12,m:10},rand,i%2?1:2);
  yield;
  // The middle distance frames an open well of air.
  const middle=bough(g,[V(-5,2.9,-5),V(-2.2,2.15,-4),V(.6,2.45,-4.4),V(2.3,2.1,-3.7),V(5,2.8,-4.5)],[.34,.25,.22,.25,.34],12,26);
  for(const [i,[X,w,h]] of (home?[[-2.5,.92,2.2],[-.75,.60,1.1],[2.2,.95,2.5]]:[[2.35,.95,2.5],[.35,.62,1.15],[-3.9,.95,2.3]]).entries())
    hang(g,middle,X,{w,h,r:.058,seed:i+60,n:20,m:16},rand,i===1?1:2);
  yield;
  for(const [i,t] of [.30,.43,.52,.63].entries())vine(g,middle,t,.9+.9*fract(i*.618+home*.3),i*.37+home*.2);
  for(let i=0;i<9;i++)spray(g,V(-4+i+rand()*.5,2.5,-3.9-rand()*.6),.42,4,rand,1.3,3,5);
  yield;
  if(home){
    honeyfall(g,left,-3.1,1.1,-7,2,.8,3,20);
  }else{
    trunk(g,-2.25,-4.15,.92,-9,12,1.7,40,24);yield;
    // A limb of the nearest tree, where the great fall wells out beside one old comb.
    const stub=bough(g,[V(-2.75,1.86,-3.55),V(-2.1,1.80,-3.05),V(-1.5,1.90,-2.92),V(-.85,2.12,-3.02)],[.20,.15,.11,.05],12,18);
    hang(g,stub,-2.26,{w:.58,h:.60,r:.058,seed:71,n:20,m:14},rand,1);
    yield;honeyfall(g,stub,-1.50,.56,-6,1,1,4,34);
    spray(g,V(-.88,2.12,-2.98),.24,4,rand,1,4,5);
    honeyfall(g,right,3.7,1.1,-7,6,.8,3,20);
  }
  for(let i=0;i<46;i++){
    g.tag=SWARM+(i*.618%1)*.48;
    const near=i<12,z=near?-1.9-rand():-2.8-rand()*4,X=(rand()*2-1.1)*(.7-z*.5),r=(near?.0055:.011);
    g.bean(X,.25+rand()*1.5,z,r*1.5,r,r,i%3?0xffb437:0x6b3b12,5,3);
  }
}
// The bough that carries the ledge, and the combs below and above it.
export function* nearby(g,home,x,l,rand){
  const bottom=l.floor-l.y;
  const under=home?[V(-7,-.9,-3.2),V(-2.6,-.55,-1.25),V(-1.1,-.36,-.78),V(x-.2,-.25,-.42),V(x+.5,-.24,-.42),V(2.3,-.05,-.8),V(6,.5,-2)]:
    [V(-7,-1.1,-3.4),V(-2.6,-.62,-1.5),V(-1.0,-.42,-.92),V(x-.25,-.26,-.52),V(x+.5,-.25,-.50),V(2.3,-.02,-.8),V(6,.5,-2)];
  const limb=bough(g,under,[.40,.24,.18,.19,.21,.32,.4],20,64,umber,.75);
  mossy(g,limb,.15,rand,1,p=>abs(p.x-x+.1)<.36);
  yield;
  // Deep combs hang below the ledge, with open air between them.
  const row=home?[[-.80,.38,.62],[-.22,.34,.95],[1.02,.36,.66]]:[[-.84,.36,.90],[-.30,.40,.58],[.98,.36,.80]];
  for(const [i,[X,w,h]] of row.entries()){
    const end=hang(g,limb,X,{w,h,r:.0265,seed:i+home*30,n:24,m:22},rand,i===1?1:2);
    strand(g,end.x,end.y+.02,end.z-.03,.07+.10*rand(),.0065,i);
    g.tag=DROP+(i*.29%1)*.45;
    const from=g.colors.length;
    g.bean(end.x,end.y-.05,end.z-.03,.008,.012,.008,0xffffff,7,5);
    g.numbers(from,()=>[.3,0,.1]);
    yield;
  }
  for(const [i,t] of (home?[.34,.46,.70]:[.33,.44,.69]).entries())vine(g,limb,t,.34+.30*fract(i*.618+.3),i*.43+home*.3);
  // A comb right under the deck turns the ledge into a balcony.
  tongue(g,{x:x-.10,y:-.030,z:-.075,w:.44,h:.44,r:.0265,seed:home?8.3:5.1,n:26,m:18});
  for(let j=0;j<3;j++)strand(g,x-.25+j*.15,-.05,-.040,.07+.10*fract(j*.618+.2),.006+.002*(j%2),j);
  // Overhead, a second limb closes the top of the window.
  const over=bough(g,home?[V(-7,2.6,-3.6),V(-2.8,1.85,-2.0),V(-1.0,1.46,-1.15),V(.3,1.36,-.50),V(1.1,1.38,-.54),V(2.4,1.7,-1.0),V(6,2.4,-1.8)]:
    [V(-7,3.1,-3.6),V(-2.8,2.15,-1.9),V(-1.1,1.66,-1.35),V(-.1,1.47,-1.02),V(.8,1.25,-.90),V(1.7,.72,-1.25),V(2.4,.3,-1.6)],[.40,.30,.20,.17,.20,.28,.32],18,58,umber,.75);
  mossy(g,over,.13,rand,1);
  yield;
  const top=home?[[-.92,.36,.46],[1.26,.44,.95]]:[[-.66,.34,.50],[1.24,.40,.80]];
  for(const [i,[X,w,h]] of top.entries()){
    const end=hang(g,over,X,{w,h,r:.0285,seed:i+80+home*9,n:24,m:20},rand,2);
    strand(g,end.x,end.y+.02,end.z-.03,.08+.14*rand(),.0065,X);
  }
  for(const [i,t] of (home?[.36,.47]:[.37,.50]).entries())vine(g,over,t,.42+.34*i,i*.51+home*.2);
  yield;
  // The tree both limbs grow from stands at the edge of the view.
  const [tx,tz,tr]=home?[-1.95,-2.25,.46]:[1.62,-1.30,.50];
  trunk(g,tx,tz,tr,-4,6,home?4.4:3.1,44,26);
  for(const [a,b,r] of home?[[.3,-.22,.05],[-.5,-.05,.06]]:[[-.45,-.02,.05],[-.62,-.30,.06]]){
    // Loose twigs arch out with a last few leaves.
    const p=V(tx+tr*.35*(home?1:-1),.42+a,tz+.12),q=V(tx+(home?.80:-.80),.72+a+b,tz+.62);
    bough(g,[p,p.clone().lerp(q,.62).add(V(0,.13,.06)),q],[r*1.9,r*.62,r*.2],9,16);
    spray(g,q,.20,4,rand,1,5,6);
  }
  // Leaves as large as sails lean in from the corners.
  for(const [X,y,z,len,count] of home?[[-.98,1.30,-.72,.34,5],[.30,1.44,-.50,.26,5],[1.02,1.40,-.42,.30,4],[-1.05,-.04,-.42,.26,4],[-.45,1.50,-1.0,.30,5]]:
    [[-1.02,1.34,-.70,.36,5],[-.30,1.52,-.85,.30,6],[.52,1.46,-.80,.28,5],[1.05,1.36,-.48,.32,5],[-1.02,-.08,-.48,.28,4]])
    spray(g,V(X,y,z),len,count,rand);
}
export function motes(g,rand){
  for(let i=0;i<64;i++){
    g.tag=DRIFT+(i*.618%1)*.47;
    const z=-.2-rand()*2.6,r=(.0016+.0026*rand())*(1-.25*z);
    g.bean(rand()*2.6-1.3,-.5+rand()*1.9,z,r,r,r,i%3?0xffc862:0xfff0bd,4,2);
  }
}

// ---------------------------------------------------------------- the path
// The ledge is a thin shelf of comb: capped cells under the feet, open ones
// full of honey beside them, a rolled wax rim on both sides and empty cells
// underneath. Flat along the walking lane. Room and recess halves share every
// point where they meet at the glass.
export function deck(g,x,start,end,sill){
  const belly=t=>-.030+.012*t*t;
  const half=[[0,0],[.25,0],[.5,0],[.66,0],[.78,0],[.86,0],[.905,.001],[.930,.007],[.955,.0125],[.985,.0145],[1.015,.0115],[1.034,.003],[1.038,-.006]];
  const under=[[1.028,-.014],[1.0,-.018],[.95,belly(.95)],[.8,belly(.8)],[.55,belly(.55)],[.28,belly(.28)],[0,belly(0)]];
  const flip=list=>list.map(([t,h])=>[-t,h]).reverse();
  const top=[...flip(half),...half.slice(1)],section=[...top,...under,...flip(under).slice(1)];
  const steps=max(8,Math.round((end-start)/.016)),low=top.length+2,high=section.length-3;
  const point=(z,[t,h])=>{
    const front=ease((z-.2*sill)/(.8*sill));
    const span=.246+(.010*sin(z*11+t)+.003*sin(z*31))*(1-front),round=corner(abs(t)*span,.150,.112);
    // The rim lies down at the lip, where the bridge begins.
    const y=h>0?h*(1-.55*front)*(1+.16*sin(z*23+t*2)):h*(1-.25*front);
    return V(x-.114+t*span,y,z-front*(NOSE+sill*.58*round));
  };
  g.tag=DECK;
  // Red: 0 on top, 1 along the rim, 2 underneath. Green: how far across.
  const side=(s,i)=>i<top.length?ease((abs(s[0])-.87)/.05):i<low||i>=high?1:2;
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*v,s=section[i],p=point(z,s);
    g.raw(p.x,p.y,min(end,max(start,p.z)),side(s,i),abs(s[0]),0);
  });
  // A soft nose closes the front.
  if(end===sill)g.grid(top.length-1,6,(u,v,i,j)=>{
    const t=top[i][0],p=point(end,top[i]),y=point(end,[t,abs(t)>.97?-.014:belly(t)]).y,a=PI*j/6;
    g.raw(p.x,p.y+(y-p.y)*(1-cos(a))/2,p.z+NOSE*1.6*sin(a),j?1:side(top[i],i),abs(t),0);
  },false);
}

// ----------------------------------------------------------- the room's edge
// Comb has grown down to the real floor and honey has pooled round it.
export function foothold(g,l,w,home){
  const floor=l.floor-l.y,rand=random(home?613:291),depth=reach(l);
  const tall=X=>.10+.10*abs(X/w)**2+.045*sin(X*9+home*2)+.025*sin(X*21);
  g.tag=COMB;
  g.grid(70,9,(u,v)=>{
    const X=(2*u-1)*w*1.0,a=v*PI/2,bump=.82+.18*sin(X*13+home);
    g.raw(X,floor+.004+tall(X)*cos(a),.002+depth*.62*bump*sin(a),.0235,3.55+home+.3*cos(a),0);
  },false);
  // One flat skin of honey in front, with a soft bank.
  g.tag=HONEY;
  g.grid(64,5,(u,v)=>{
    const X=(2*u-1)*w*.87,reach=depth*(.80+.19*sin(X*7+2+home)+.01*sin(X*19));
    g.raw(X,floor+.002+.014*sqrt(max(0,1-v**4)),depth*.34+(reach-depth*.34)*v,.35+.3*sin(X*5),X*2,.08);
  },false);
  for(let i=0;i<17;i++){
    const X=(i/8-1)*w*.94+(rand()-.5)*.05;
    strand(g,X,floor+tall(X)*(.80+.1*rand()),min(depth*.6,.050+.02*rand()),tall(X)*(.35+.4*rand()),.005+.004*rand(),i);
  }
  for(let i=0;i<9;i++){
    const X=(i/4-1)*w*.9+(rand()-.5)*.1,r=min(.05,depth*.30)*(.7+.5*rand());
    g.tag=MOSS;cushion(g,X,floor-.004,r*1.02+.004,r*1.3,r*.9,r,rand()*TAU,8);
    if(i%2)for(let j=0;j<3;j++)leaf(g,V(X+(j-1)*.022,floor+.115+.02*j,r+.012),.055+.02*rand(),(j-1)*.8,.3,rand(),4,5);
  }
  settle(g,floor,depth);
}
// The cut edge of the window is a bead of honey, heavy enough to drip.
export function rim(g,edge,floor){
  g.tag=HONEY;
  const from=g.colors.length,path=edge.map(p=>V(p.x,max(p.y,floor+.012),.002));
  g.cord(path,path.map((p,i)=>.015+.005*sin(i*.9)+.003*sin(i*2.3)),0xffffff,9);
  g.numbers(from,(_,k)=>[.45+.2*sin(k*.3),k*.02,.2]);
  for(let i=0;i<path.length-1;i++){
    const p=path[i];
    if(p.y<.5||fract(i*.618)>.62)continue;
    const high=ease((p.y-.6)/.8);
    strand(g,p.x,p.y-.006,.006,(.035+.13*fract(i*.377))*(.3+.7*high),.0055+.0045*fract(i*.23),i);
  }
}
