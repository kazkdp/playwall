import { CatmullRomCurve3 } from 'three';
import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { cushion } from './moss.js';
import { COMB,WAX,HONEY,BARK,MOSS,LEAF,DECK,HALL,DOOR,FUR,WING,SHINE,DRIFT,DROP,SWARM } from './hive-light.js';

const {sin,cos,PI,abs,min,max,sqrt,tanh}=Math;
const umber=0x6a4430,clay=0x80553a;
const fract=x=>x-Math.floor(x);
// One whole number for each comb. The part after the point is its shade.
const comb=seed=>1+Math.floor(97*fract(abs(seed)*.618));
// Raw numbers for the shader, not a colour.
function raw(g,x,y,z,a,b,c){g.pos.push(x,y,z);g.colors.push(a,b,c);g.parts.push(g.tag)}
const curve=(points,n)=>new CatmullRomCurve3(points).getPoints(n);

// ------------------------------------------------------------- honeycomb
// Wild comb grows in rounded tongues. Only the outline is modelled, the
// cells are cut into it by the shader. `r` is half the width of a cell.
export function tongue(g,{x,y,z,w,h,r,seed=0,turn=0,n=14,m=10}){
  const th=min(.10,w*.12),c=cos(turn),s=sin(turn);
  g.tag=COMB;
  g.grid(n,m,(u,v)=>{
    const a=sin((u-.5)*PI),t=sin(v*PI/2);
    const half=w/2*(t<.3?.90+.10*ease(t/.3):max(0,1-((t-.3)/.7)**2.6)**.5)*(1+.05*sin(t*9+seed*7));
    const X=half*a+.07*w*sin(t*2.6+seed*5)*t,Y=-h*t*(1+.03*sin(u*9+seed*3));
    const Z=th*(sqrt(max(0,1-a**4))*sqrt(max(0,1-t**8))-1)+.035*w*sin(u*5+t*3+seed*11);
    raw(g,x+X*c+Z*s,y+Y,z-X*s+Z*c,r,comb(seed)+.02+.95*t,turn);
  },false);
}
// Two or three tongues, one behind the other, as bees really build them.
function cluster(g,o,rand,layers=3){
  for(let i=layers-1;i>=0;i--){
    const k=1-.10*i,side=(i%2?1:-1)*o.w*(.16+.16*rand())*(i?1:0);
    tongue(g,{...o,x:o.x+side,z:o.z-i*(.10+.16*o.w),w:o.w*k*(.9+.2*rand()),h:o.h*(i?.72+.6*rand():1),
      seed:o.seed+i*3.7,turn:(o.turn??0)+(rand()-.5)*.35});
  }
}
// The outline of a hexagon standing on its flat side.
const hex=a=>{const s=abs(sin(a)),c=abs(cos(a));return 1/max(c,s*.8660254+c*.5)};
const A=.088;
// A great comb with one cell big enough to walk into. The cell is the door.
export function threshold(g,x,z,o,seed){
  const ring=(a,k)=>V(x+A*k*hex(a)*sin(a),A-.002+A*k*hex(a)*cos(a),0);
  g.tag=COMB;
  g.grid(60,13,(u,v)=>{
    const a=u*TAU,p=ring(a,1.05);
    const up=max(0,cos(a)),down=max(0,-cos(a)),S=abs(sin(a))**.8*(sin(a)<0?-o.left:o.right);
    const X=x+S*(1+.05*sin(a*5+seed)),Y=A+(up**.8*o.top-down**.8*o.bottom)*(1+.03*sin(a*7));
    const t=v**1.25;
    raw(g,p.x+(X-p.x)*t,p.y+(Y-p.y)*t,z+.012-o.roll*t**3.2+.030*sin(PI*min(1,t*1.5))+.014*sin(a*3+t*6+seed)*t,
      o.r,comb(seed)+.02+.95*min(1,max(0,(1.2-Y)/1.3)),0);
  });
  // A rolled wax frame, then the hall behind it, widening out of sight.
  g.tag=WAX;
  const frame=Array.from({length:37},(_,i)=>{const p=ring(i*TAU/36,1.10);p.z=z+.016;return p});
  g.cord(frame,.013,0xf0b052,7);
  g.tag=HALL;
  const k=[1.10,1.06,1.30,1.34,1.30,.55,0],d=[.016,-.012,-.050,-.15,-.208,-.218,-.219];
  g.grid(36,6,(u,v,i,j)=>{
    const p=ring(u*TAU,1),q=k[j];
    raw(g,x+(p.x-x)*q,max(-.012,A+(p.y-A)*q),z+d[j],-d[j],0,0);
  });
  // Honey has run over the lintel and set there.
  for(const [t,len,r] of [[-.72,.050,.0065],[-.5,.085,.0085],[.55,.040,.0060],[.78,.070,.0075]])
    strand(g,x+t*A*1.1,A+A*1.13*(abs(t)>.58?.62:1.02),z+.030,len*.6,r,seed+t);
}
export function capDoor(g){
  // Hung on its left corner at the local origin. Just a sealed cell.
  g.tag=DOOR;
  for(const side of [1,0])g.grid(36,7,(u,v)=>{
    const a=u*TAU,k=.985*v,h=hex(a)*A*k,X=h*sin(a),Y=h*cos(a);
    const bulge=.020*(1-v**4)+.0022*cos(v*26)*(1-v);
    raw(g,A*1.1547+X,A-.002+Y,side?bulge:-.006,.86,.50+.1*v,.17+.5*(1-v));
  });
  g.tag=HONEY;
  const from=g.colors.length;
  g.bean(A*1.1547+.050,A-.010,.021,.010,.012,.009,0xffffff,10,6);
  for(let c=from;c<g.colors.length;c+=3){g.colors[c]=.25;g.colors[c+1]=.3;g.colors[c+2]=.1}
}

// ----------------------------------------------------------------- honey
// A thread that hangs and ends in a round drop.
export function strand(g,x,y,z,len,r,seed,sides=7){
  g.tag=HONEY;
  const rows=[[0,1.7],[.10,.95],[.35,.55],[.62,.48],[.80,.85],[.91,1.25],[.97,1.0],[1,0]];
  g.grid(sides,rows.length-1,(u,v,i,j)=>{
    const [t,k]=rows[j],a=u*TAU;
    raw(g,x+r*k*sin(a),y-len*t,z+r*k*cos(a),.35+.4*k*.5,t*len*6+seed,.15);
  });
}
// A wide, slow fall: a back sheet and thick ropes in front that wander,
// merge and part again on the way down.
export function honeyfall(g,x,z,w,top,bottom,seed,speed=1,ropes=5,m=20){
  g.tag=HONEY;
  const H=top-bottom;
  const sheet=(X0,wide,depth,out,k,n)=>g.grid(n,m,(u,v)=>{
    const s=2*u-1,t=v**1.7,y=H*t,over=ease(v/.14);
    const wander=w*(.10*sin(y/w*.9+k*2.1)+.05*sin(y/w*2.3+k*4))*ease(t*3);
    const half=wide/2*(1+.22*sin(y/w*1.5+k*3)+.5*(1-over));
    raw(g,x+X0*(1-.18*ease(t*2))+s*half+wander,top-y+.16*w*sin(PI*min(1,over))*(1-over),
      z-.60*w*(1-over)+out+depth*sqrt(max(0,1-s*s)),.12+.85*(1-s*s),y/w*1.6+k*.37,speed*(1+.25*sin(k*5)));
  },false);
  sheet(0,w,.16*w,0,seed,14);
  for(let i=0;i<ropes;i++){
    const q=(i+.5)/ropes*2-1;
    sheet(q*w*.44,w*(.20+.13*fract(i*.618+seed*.3)),w*(.13+.06*(i%2)),w*.10,seed+i*1.3,10);
  }
}

// ------------------------------------------------------------ great trees
// Trunks too wide to see round, folded like cloth, lost in mist below.
export function trunk(g,x,z,r,y0,y1,seed,n=22,m=10,col=umber){
  g.tag=BARK;
  g.grid(n,m,(u,v)=>{
    const a=u*TAU,y=y0+(y1-y0)*v,lean=r*(.10*sin(y*.5+seed*4)+.07*sin(y*1.9+seed*7));
    const k=r*(1+.10*sin(a*5+seed*9+y*.16)+.055*sin(a*11-y*.3+seed)+.05*sin(y*2.7+a*2+seed)+.25*ease((-1.5-y)/4)+.22*ease((y-3)/4));
    g.vertex(x+lean+k*sin(a),y,z+k*cos(a),col,.86+.2*sin(a*5+seed*9));
  });
}
export function bough(g,points,radii,sides=14,steps=28,col=umber){
  const path=curve(points,steps),last=radii.length-1;
  g.tag=BARK;
  g.cord(path,path.map((_,i)=>{
    const t=i/steps*last,k=min(last-1,Math.floor(t));
    return (radii[k]+(radii[k+1]-radii[k])*(t-k))*(1+.07*sin(i*1.9)+.04*sin(i*.7));
  }),col,sides);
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
export function leaf(g,p,len,yaw,lift,seed,n=6,m=8){
  g.tag=LEAF;
  const c=cos(yaw),s=sin(yaw);
  g.grid(n,m,(u,t)=>{
    const a=2*u-1,w=len*.46*sin(PI*min(1,.06+.94*t)**.62)**.8*(1-.18*t);
    const X=a*w,out=len*(lift*t-.30*lift*t*t)+.10*len*a*a-.05*len*sin(t*PI)+.02*len*sin(t*14+abs(a)*6);
    const Y=-len*t*(1-.35*lift)+.10*len*abs(a)*(1-t)*(t<.3?1:.5);
    raw(g,p.x+X*c+out*s,p.y+Y,p.z-X*s+out*c,u,t,seed);
  },false);
}
function spray(g,p,len,count,rand,spread=1,n=6,m=8){
  for(let i=0;i<count;i++){
    const a=(i-(count-1)/2)/max(1,count-1)*2.2+(rand()-.5)*.4;
    leaf(g,V(p.x+spread*len*.55*sin(a)+(rand()-.5)*len*.3,p.y+(rand()-.3)*len*.35,p.z+(rand()-.5)*len*.5),
      len*(.72+.5*rand()),a*.8+(rand()-.5)*.5,.25+.6*rand(),rand(),n,m);
  }
}

// --------------------------------------------------------------- the view
// From the horizon to the glass. Everything big is real size and far off.
export function heights(g,home,x,l,rand){
  const side=home?1:-1;
  // Giants in the haze, each carrying curtains of comb between them.
  // To either side the limbs run on to trees of their own.
  for(const s of [-1,1]){
    trunk(g,s*(s<0?7.2:6.2),s<0?-3.5:-2.0,.85,-9,14,s+5,20,14,clay);
    for(let i=0;i<3;i++){
      const t=i/2,X=s*(3.3+1.25*i);
      cluster(g,{x:X,y:(home?1.95:2.2)+.35*t,z:s<0?-2.35-.85*t:-1.3-.5*t,w:.72+.3*rand(),h:1.0+1.1*rand(),r:.045,seed:i+s*4+95,turn:-s*.6,n:16,m:12},rand,2);
    }
  }
  const giants=home?[[-7.5,-12,1.9],[5.8,-12.5,2.0],[-1.0,-13,1.5],[-4.1,-7.6,1.05],[3.3,-8.2,1.2]]:
    [[7.8,-12,2.0],[-7.9,-11.5,1.9],[1.5,-13,1.6],[3.7,-7.4,1.15],[-4.6,-7.8,1.2]];
  for(const [X,z,r] of giants)trunk(g,X,z,r,-9,20,X,z<-10?18:26,z<-10?12:16,clay);
  for(const [a,b,y,z,r] of [[-9,8,4.3,-11,.55],[-6,1,2.9,-7.5,.34],[0,7,3.6,-8,.38]])
    bough(g,[V(a,y+.6,z-.5),V(a+(b-a)*.35,y,z),V(a+(b-a)*.7,y+.25,z+.2),V(b,y+.9,z-.3)],[r*1.1,r*.85,r*.8,r],9,18,clay);
  for(let i=0;i<11;i++){
    const X=-8.2+i*1.62+rand()*.6,z=-10.3+rand()*.9;
    cluster(g,{x:X,y:4.5,z,w:1.25+.8*rand(),h:2.1+3.3*rand(),r:.13,seed:i+20,n:10,m:8},rand,2);
  }
  for(let i=0;i<9;i++){
    const X=-5.0+i*1.28+rand()*.4,z=-7.2+rand()*.5;
    if(abs(X-side*.5)<.6)continue;
    cluster(g,{x:X,y:3.15,z,w:.82+.5*rand(),h:1.3+2.1*rand(),r:.085,seed:i+40,n:10,m:8},rand,3);
  }
  // The middle distance frames an open well of air where the bee flies.
  const mid=home?[[-2.35,1.95,-3.5,.95,2.5],[-1.30,2.2,-4.3,.80,1.9],[1.9,2.1,-3.6,1.0,2.6],[.55,2.4,-4.6,.75,1.7],[-3.3,2.3,-4.8,1.1,3.3]]:
    [[2.1,2.1,-3.5,1.0,2.7],[1.0,2.3,-4.4,.80,1.9],[-3.2,2.2,-4.4,1.1,2.9],[.05,2.5,-4.8,.70,1.5]];
  bough(g,[V(-5,2.9,-5),V(-2.2,2.15,-4),V(.6,2.45,-4.4),V(2.3,2.1,-3.7),V(5,2.8,-4.5)],[.34,.25,.22,.25,.34],12,26);
  for(const [i,[X,y,z,w,h]] of mid.entries())cluster(g,{x:X,y,z,w,h,r:.058,seed:i+60,n:18,m:14},rand,3);
  for(let i=0;i<9;i++)spray(g,V(-4+i+rand()*.5,2.5,-3.9-rand()*.6),.42,4,rand,1.3,3,5);
  if(home){
    honeyfall(g,-3.05,-6.4,1.0,2.6,-7,2,.8,4,16);
  }else{
    // The great fall leaves a cleft in the nearest tree.
    trunk(g,-2.25,-4.15,.92,-9,12,1.7,40,24);
    honeyfall(g,-1.66,-3.20,.86,1.42,-6,1,1,6,26);
    honeyfall(g,-2.52,-3.16,.36,.86,-6,4,.8,3,22);
    // Old comb overhangs both springs.
    cluster(g,{x:-1.66,y:2.15,z:-2.98,w:1.25,h:.88,r:.058,seed:71,n:20,m:14},rand,2);
    cluster(g,{x:-2.55,y:1.45,z:-3.02,w:.60,h:.68,r:.058,seed:73,n:16,m:12},rand,2);
    honeyfall(g,2.9,-6.3,.9,2.3,-7,6,.8,4,16);
  }
  for(let i=0;i<46;i++){
    g.tag=SWARM+(i*.618%1)*.48;
    const near=i<12,z=near?-1.9-rand():-2.8-rand()*4,X=(rand()*2-1.1)*(.7-z*.5),r=(near?.0055:.011);
    g.bean(X,.25+rand()*1.5,z,r*1.5,r,r,i%3?0xffb437:0x6b3b12,5,3);
  }
}
// The bough that carries the ledge, and the combs below and above it.
export function nearby(g,home,x,l,rand){
  const bottom=l.floor-l.y;
  const under=home?[V(-7,-.9,-3.2),V(-2.6,-.55,-1.25),V(-1.1,-.36,-.78),V(x-.2,-.25,-.42),V(x+.5,-.24,-.42),V(2.3,-.05,-.8),V(6,.5,-2)]:
    [V(-7,-1.1,-3.4),V(-2.6,-.62,-1.5),V(-1.0,-.42,-.92),V(x-.25,-.26,-.52),V(x+.5,-.25,-.50),V(2.3,-.02,-.8),V(6,.5,-2)];
  const limb=bough(g,under,[.40,.24,.18,.19,.21,.32,.4],20,64);
  mossy(g,limb,.15,rand,1,p=>abs(p.x-x+.1)<.36);
  // Deep combs hang below the ledge, right down past the floor.
  const row=[[-.84,-.50,.40,.62],[-.44,-.42,.36,.92],[-.06,-.40,.40,.70],[.34,-.33,.44,1.05],[.74,-.36,.38,.78],[1.08,-.30,.34,.60]];
  for(const [i,[X,y,w,h]] of row.entries()){
    const z=-.34-.13*(i%2)-.18*ease((.1-X)/.9);
    cluster(g,{x:X,y:y+.10,z,w,h:max(h,-bottom-.25+.25*(i%2)),r:.0265,seed:i+home*30,n:22,m:20},rand,2);
    for(let j=0;j<3;j++)strand(g,X+(j-1)*.09+.03*sin(i+j),max(bottom+.1,y-.18-rand()*.5),z+.018,.06+.14*rand(),.0055+.004*rand(),i+j);
    g.tag=DROP+(i*.29%1)*.45;
    const from=g.colors.length;
    g.bean(X+.02,y-.35,z+.05,.008,.012,.008,0xffffff,7,5);
    for(let c=from;c<g.colors.length;c+=3){g.colors[c]=.3;g.colors[c+1]=0;g.colors[c+2]=.1}
  }
  // A comb right under the deck turns the ledge into a balcony.
  tongue(g,{x:x-.10,y:-.030,z:-.075,w:.44,h:.44,r:.0265,seed:home?8.3:5.1,n:26,m:18});
  for(let j=0;j<5;j++)strand(g,x-.27+j*.085,-.05,-.040,.07+.10*fract(j*.618+.2),.006+.002*(j%2),j);
  // Overhead, a second limb closes the top of the window.
  const over=bough(g,home?[V(-7,2.6,-3.6),V(-2.8,1.85,-2.0),V(-1.0,1.42,-1.35),V(.3,1.30,-.72),V(1.1,1.34,-.62),V(2.4,1.7,-1.0),V(6,2.4,-1.8)]:
    [V(-7,3.1,-3.6),V(-2.8,2.15,-1.9),V(-1.1,1.66,-1.35),V(-.1,1.47,-1.14),V(.8,1.20,-1.02),V(1.7,.72,-1.25),V(2.4,.3,-1.6)],[.40,.30,.20,.17,.20,.28,.32],18,58);
  mossy(g,over,.13,rand,1);
  const top=home?[[-1.28,1.42,-1.45,.42,.50],[-.72,1.34,-1.25,.36,.40],[1.22,1.30,-.72,.50,1.15]]:
    [[-1.20,1.50,-1.35,.46,.46],[-.64,1.44,-1.25,.34,.58],[1.18,1.30,-1.05,.48,1.30],[-.16,1.40,-1.2,.30,.34]];
  for(const [i,[X,y,z,w,h]] of top.entries())cluster(g,{x:X,y,z,w,h,r:.0285,seed:i+80+home*9,n:22,m:18},rand,3);
  for(const [X,y,z,w,h] of top)for(let j=0;j<3;j++)strand(g,X+(j-1)*w*.22,y-h*(j===1?.96:.82),z+.02,.07+.16*rand(),.0055+.003*rand(),X+j);
  // The tree both limbs grow from stands at the edge of the view.
  const [tx,tz,tr]=home?[-1.95,-2.25,.46]:[1.62,-1.30,.50];
  trunk(g,tx,tz,tr,-4,6,home?4.4:3.1,44,26);
  for(const [a,b,r] of home?[[.3,-.22,.05],[-.5,-.05,.06]]:[[-.45,-.02,.05],[-.62,-.30,.06]]){
    // Loose twigs arch out with a last few leaves.
    const p=V(tx+tr*.8*(home?1:-1),.55+a,tz+.35),q=V(tx+(home?.72:-.72),.75+a+b,tz+.55);
    bough(g,[p,p.clone().lerp(q,.5).add(V(0,.12,.05)),q],[r,r*.6,r*.25],8,12);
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
// The ledge is one poured shelf of wax, exactly flat along the walking lane.
// Room and recess halves share every point where they meet at the glass.
export function deck(g,x,start,end,sill){
  const top=[[-1.04,-.016],[-1.0,-.004],[-.95,0],[-.6,0],[-.3,0],[0,0],[.3,0],[.6,0],[.95,0],[1.0,-.004],[1.04,-.016]];
  const section=[...top,[1.03,-.036],[.92,-.052],[.5,-.060],[0,-.064],[-.5,-.060],[-.92,-.052],[-1.03,-.036]];
  const steps=max(6,Math.round((end-start)/.03)),nose=.004;
  const point=(z,[t,h])=>{
    const front=ease((z-.2*sill)/(.8*sill));
    const span=.250+(.013*sin(z*11+t)+.004*sin(z*31))*(1-front),round=1-sqrt(max(0,1-min(1,max(0,(abs(t)*span-.150)/.115))**2));
    return V(x-.114+t*span,h*(1-.35*front),z-front*(nose+sill*.55*round));
  };
  g.tag=DECK;
  g.grid(section.length,steps,(u,v,i)=>{
    const p=point(end+(start-end)*v,section[i]);raw(g,p.x,p.y,p.z,0,0,0);
  });
  if(end===sill)g.grid(top.length-1,4,(u,v,i,j)=>{
    const p=point(end,top[i]),low=point(end,section[section.length-1-Math.round(i*6/(top.length-1))]).y,a=PI*j/4;
    raw(g,p.x,p.y+(low-p.y)*(1-cos(a))/2,p.z+nose*sin(a),0,0,0);
  },false);
}

// ----------------------------------------------------------- the room's edge
// Comb has grown down to the real floor and honey has pooled round it.
export function foothold(g,l,w,home){
  const floor=l.floor-l.y,rand=random(home?613:291),depth=min(.185,l.sill*.86);
  const tall=X=>.10+.10*abs(X/w)**2+.045*sin(X*9+home*2)+.025*sin(X*21);
  g.tag=COMB;
  g.grid(70,9,(u,v)=>{
    const X=(2*u-1)*w*1.0,a=v*PI/2,bump=.82+.18*sin(X*13+home);
    raw(g,X,floor+.004+tall(X)*cos(a),.002+depth*.62*bump*sin(a),.0235,3.55+home+.3*cos(a),0);
  },false);
  // One flat skin of honey in front, with a soft bank.
  g.tag=HONEY;
  g.grid(64,5,(u,v)=>{
    const X=(2*u-1)*w*.87,reach=depth*(.80+.19*sin(X*7+2+home)+.01*sin(X*19));
    raw(g,X,floor+.002+.014*sqrt(max(0,1-v**4)),depth*.34+(reach-depth*.34)*v,.35+.3*sin(X*5),X*2,.08);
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
  for(let i=0;i<g.pos.length;i+=3){
    g.pos[i+1]=max(floor,g.pos[i+1]);
    g.pos[i+2]=.001+(depth-.001)*tanh(max(0,g.pos[i+2])/.15);
  }
}
// The cut edge of the window is a bead of honey, heavy enough to drip.
export function rim(g,edge,floor){
  g.tag=HONEY;
  const from=g.colors.length,path=edge.map(p=>V(p.x,max(p.y,floor+.012),.002));
  g.cord(path,path.map((p,i)=>.015+.005*sin(i*.9)+.003*sin(i*2.3)),0xffffff,9);
  for(let i=from,k=0;i<g.colors.length;i+=3,k++){g.colors[i]=.45+.2*sin(k*.3);g.colors[i+1]=k*.02;g.colors[i+2]=.2}
  for(let i=0;i<path.length-1;i++){
    const p=path[i];
    if(p.y<.5||fract(i*.618)>.62)continue;
    const high=ease((p.y-.6)/.8);
    strand(g,p.x,p.y-.006,.006,(.035+.13*fract(i*.377))*(.3+.7*high),.0055+.0045*fract(i*.23),i);
  }
}

// ----------------------------------------------------------- the bumblebee
// Faces +Z around the origin. Three travellers fit along its back.
export function bumblebee(g,rand){
  const parts=[[0,0,-.085,.083,.080,.112,.52,.92],[0,.006,.055,.076,.074,.072,.16,.40],[0,-.010,.142,.050,.048,.040,0,.06]];
  for(const [k,[X,y,z,a,b,c,s0,s1]] of parts.entries()){
    g.tag=FUR;
    const at=(u,v)=>{
      // Poles lie along the body so the stripes wrap round it.
      const q=v*PI,r=sin(q);return V(X+a*r*sin(u*TAU),y+b*r*cos(u*TAU),z+c*cos(q));
    };
    const s=v=>s0+(s1-s0)*v;
    g.grid(22,14,(u,v)=>{const p=at(u,v);raw(g,p.x,p.y,p.z,s(v),.2,k)});
    for(let i=0;i<[900,680,160][k];i++){
      const u=rand(),v=.04+.92*rand(),p=at(u,v),o=V(X,y,z),out=p.clone().sub(o);
      out.set(out.x/a/a,out.y/b/b,out.z/c/c).normalize();
      const side=V().crossVectors(out,V(rand()-.5,rand()-.5,rand()-.5)).normalize(),len=.0065+.005*rand();
      const base=g.parts.length;
      for(const [dx,h,tip] of [[-1,-.003,.2],[1,-.003,.2],[0,len,1]]){
        const q=p.clone().addScaledVector(side,dx*.0019).addScaledVector(out,h);q.z-=tip>.5?len*.5:0;
        raw(g,q.x,q.y,q.z,s(v),tip,k);
      }
      g.index.push(base,base+1,base+2);
    }
  }
  g.tag=SHINE;
  for(const s of [-1,1]){
    g.bean(s*.035,.004,.160,.018,.025,.020,0x1c0d12,12,8,0);
    g.cord([V(s*.016,.022,.172),V(s*.030,.062,.196),V(s*.046,.064,.226)],[.0040,.0032,.0042],0x24120e,5);
    for(const [z,f] of [[.095,.05],[.055,0],[.01,-.05]]){
      g.cord([V(s*.045,-.050,z),V(s*.082,-.066,z+f*.5),V(s*.078,-.112,z+f)],[.0075,.0065,.0042],0x24120e,6);
    }
    // Saddlebags of pollen.
    g.bean(s*.084,-.092,.000,.016,.022,.018,0xffa51e,9,6);
  }
  g.tag=WING;
  for(const s of [-1,1])for(const [len,wide,z,a] of [[.175,.060,.075,.20],[.115,.042,.020,-.30]])g.grid(8,8,(u,v)=>{
    const r=v*len,half=wide*sin(PI*min(1,.12+.88*v)**.75)**.7*(u*2-1);
    raw(g,s*(.050+r*cos(a)-half*sin(a)*.5),.062+.004*cos(u*PI*2),z+r*sin(a)+half,v,u,a);
  },false);
}
