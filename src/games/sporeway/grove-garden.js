import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { cushion } from './moss.js';
import { curve,CORE,NOSE,TOP,arch,corner,fract,girth as profile,hall,hoop,mossBank,opening,reach,settle,twine } from './garden.js';
import { path as bridgePath } from './homeward.js';
import { STEM,CAP,GILLS,PANE,HATCH,LAND,CUT,FERN,MOSS,SHELF,DECK,HALL,LIP,LANTERN,ROPE,DRIFT,BUTTON,ROOT,PEBBLE,DOOR,BEACON,POSTS,DUSK } from './grove-light.js';

const {sin,cos,PI,abs,min,max,sqrt,hypot,floor,atan2}=Math;
// A seed that stays well inside the fraction of a shader number.
const inner=s=>(3+Math.round(56*fract(s)))/64;
const dim=a=>[min(1,a),a,a];
// Cap colours, in the order of capTone() in the shader.
const RED=0,ORANGE=1,HONEY=2,ROSE=3,BROWN=4,BLUE=5;

// ----------------------------------------------------------- one mushroom
// Everybody here lives in the same plant, from 2 cm to taller than the sky.
// `h` is the height of the lip, `r` the radius of the cap, `w` of the stem.
// `tall` is how high the cap is domed, `peak` draws it up into a hat.
const sides=[72,34,18,11],domes=[14,8,5,4],turns=[40,18,10,6],lifts=[16,8,5,3];
function mushroom(g,{x,y,z,h,r,w=r*.3,tall=.55,peak=0,kind=RED,seed=.5,lod=1,bend=0,tilt=0,foot=1.5,dent=.13,stem=true,gills}){
  const n=sides[lod],phase=seed*40,drop=.10+.05*sin(phase);
  const axis=t=>[x+bend*ease(t)*h,z-.25*bend*ease(t)*h];
  const thick=t=>w*(1+(foot-1)*(1-ease(t/.55))**1.5+.34*ease((t-.72)/.28));
  const at=(a,t,out=0)=>{
    const [X,Z]=axis(t),R=thick(t)*(1+.030*sin(a*3+phase)+.014*cos(a*7-t*3))+out;
    return V(X+R*sin(a),y+h*t,Z+R*cos(a));
  };
  if(stem){
    const m=turns[lod],fibres=max(6,min(40,Math.round(w*140)));
    g.grid(m,lifts[lod],(u,v)=>{const p=at(PI+u*TAU,v*1.02);g.tag=STEM+.4*v;g.raw(p.x,p.y,p.z,u,v*h,fibres+inner(seed))},false);
  }
  const [X0,Z0]=axis(1),Y0=y+h;
  const point=(a,q,up)=>{
    const wave=1+.030*sin(a*3+phase)+.018*cos(a*5-phase)+.010*sin(a*9+phase*2);
    const R=r*q*wave,lean=r*q*(tilt*sin(a)+.05*cos(a+phase)+.030*q*q*sin(a*4+phase));
    return V(X0+R*sin(a),Y0+up*r+lean,Z0+R*cos(a));
  };
  // The skin, from the crown over the shoulder to a rolled lip.
  g.tag=CAP;
  const code=kind+inner(seed),rows=domes[lod];
  g.grid(n,rows,(u,v)=>{
    const t=v<1-1/rows?v/(1-1/rows)*.96:1,f=t*PI/2,q=sin(f)**.92;
    const up=tall*cos(f)**.86*(1-dent*sin(PI*min(1,t*1.1)))+peak*(1-t)**2.6;
    const p=t<1?point(PI+u*TAU,q,up):point(PI+u*TAU,.985,-.045);
    g.raw(p.x,p.y,p.z,u,t,code);
  },false);
  // Gills run from the stem out to that lip and arch up in between.
  const own=gills??(lod===0?0:lod===1?64:lod===2?36:22),near=w/r*1.25,depth=lod?[1,3,2,1][lod]:6;
  g.tag=GILLS;
  const real=own?0:96,m=real?real*2:n;
  g.grid(m,depth,(u,v,i)=>{
    const t=1-v,q=near+(.985-near)*t,hollow=(drop+.05*tall)*sin(PI*min(1,t*.98+.02))**.8;
    const blade=real&&i%2?.052*sin(PI*min(1,t*1.02))**.6*(.72+.28*sin(i*1.7)):0;
    const p=point(PI+u*TAU,q,-.045*t-.02*(1-t)+hollow-blade);
    g.raw(p.x,p.y,p.z,real?(floor(i/2)+(i%2?.5:0))/real:u,t,(real||own)+inner(seed));
  },false);
  return {at,thick,top:V(X0,Y0,Z0),point};
}
// The torn veil that hangs round the stem of a wild toadstool.
function skirt(g,m,t,wide,drop,seed,n=40){
  const fold=Math.round(7+6*fract(seed*3.1));
  g.grid(n,4,(u,v)=>{
    const a=PI+u*TAU,ruff=1+.16*v*sin(a*fold+seed*9)+.07*v*sin(a*3+seed);
    const p=m.at(a,t,.002+wide*v**1.3*ruff);
    p.y-=drop*v*v*(1+.22*sin(a*fold*.5+seed*5))-.006*sin(a*fold)*v;
    g.tag=STEM+.10*(1-v);g.raw(p.x,p.y,p.z,u,.5+.1*v,30+inner(seed));
  },false);
}
// A round window laid on the curve of a stem. Azimuth 0 faces the room.
function pane(g,m,a,y,s,code,n=12){
  const t=(y-m.y)/m.h,R=m.at(a,t),base=m.thick(t);
  g.tag=PANE;
  const mid=g.parts.length,c=m.at(a,t,s*.20);
  g.raw(c.x,c.y,c.z,0,0,code);
  for(let i=0;i<n;i++){
    const b=i*TAU/n,p=m.at(a+s*sin(b)/base,t+s*1.08*cos(b)/m.h,s*.16);
    g.raw(p.x,p.y,p.z,sin(b),cos(b),code);
    g.index.push(mid,mid+1+(i+1)%n,mid+1+i);
  }
  return R;
}
// An arched door, `s` is half its width.
function hatch(g,m,a,s,code,n=10){
  const base=m.thick(.1);
  g.tag=HATCH;
  const point=(u,v,out)=>m.at(a+s*u/base,(v*s-.01)/m.h,s*out);
  const mid=g.parts.length,c=point(0,.8,.22);
  g.raw(c.x,c.y,c.z,0,.8,code);
  const ring=[[-1,0],...Array.from({length:n+1},(_,i)=>[-cos(i*PI/n),.95+sin(i*PI/n)]),[1,0]];
  for(const [u,v] of ring){const p=point(u,v,.12);g.raw(p.x,p.y,p.z,u,v,code)}
  for(let i=0;i<ring.length;i++)g.index.push(mid,mid+1+(i+1)%ring.length,mid+1+i);
}
const place=(g,o)=>Object.assign(o,mushroom(g,o));
// A home: fat stem, a door that looks at the room and a few round windows.
function cottage(g,x,y,z,k,seed,{lod=1,lamp=DUSK,turn=0,kind=[RED,ORANGE,RED,HONEY,ROSE,BROWN][floor(seed*97)%6],upper=seed>.6}={}){
  const h=k*(.84+.34*fract(seed*5.3)),r=k*(.66+.16*fract(seed*3.7)),w=k*(.30+.05*fract(seed*9.1));
  const face=atan2(-x*.45,1.4-z)+turn+(fract(seed*7.7)-.5)*.9;
  const o=place(g,{x,y:y-k*.05,z,h,r,w,tall:.58+.34*fract(seed*2.9),peak:fract(seed*4.1)>.55?.30:0,kind,seed,lod,bend:(fract(seed*6.3)-.5)*.22,tilt:(fract(seed*8.9)-.5)*.16,foot:1.32,dent:.10});
  const code=lamp+inner(seed),n=lod>1?8:12;
  hatch(g,o,face,k*.155,code,lod>1?5:9);
  for(const [a,t,s] of [[-1.05,.46,.078],[1.05,.50,.078],...(upper?[[.1,.80,.060]]:[])])
    pane(g,o,face+a*(.9+.2*fract(seed*3.3)),o.y+h*t,k*s,code,n);
  return o;
}

// ----------------------------------------------------------- the lie of the land
// From the floor of the valley a hillside climbs on the left in broad mossy
// steps, with a home on every one. Behind the last step the forest goes on.
const STEP=.27;
function slope(X,z,home){
  const d=max(0,-z),left=max(0,(home?-.06:-.22)-X);
  const wander=.10*sin(X*2.3+z*1.7)+.07*sin(X*4.9-z*3.1+1);
  const s=(left*(home?1.0:.72)+ease(left/.55)*max(0,d-.20)*(home?.60:.34))*(1+wander);
  return min(s,(home?2.15:1.45)+.06*s)*(1-.80*ease((d-2.7)/2.6));
}
const tread=s=>{const k=floor(s/STEP),f=s/STEP-k;return STEP*(k+ease((f-.54)/.46))};
export function land(X,z,low,home){
  const d=max(0,-z),right=max(0,X-.95);
  const roll=.030*sin(X*5.1+z*3.7)+.022*sin(X*9.3-z*6.1);
  return low+.030+roll+tread(slope(X,z,home))+.40*ease(right/1.3)*ease(d/1.0)
    +1.55*ease((d-4.2)/7.5)+.10*sin(X*.9+d*.7)*ease((d-1.8)/2)+.35*ease((d-3)/4)*sin(X*.55+1);
}
// The middle of the nearest step, going back from a wanted spot.
function level(X,z,home){
  let best=z,score=9;
  for(let i=-7;i<=7;i++){
    const Z=min(-.08,z+i*.03),f=fract(slope(X,Z,home)/STEP),q=abs(f-.30)+abs(i)*.012;
    if(q<score){score=q;best=Z}
  }
  return best;
}
export function* hillside(g,{low,home,x,doors}){
  // Darker under the great caps, trodden where somebody comes and goes.
  const wear=(X,z)=>{let k=0;for(const [a,b,r] of doors)k=max(k,1-ease((hypot(X-a,z-b)-r*.35)/r));return k};
  const shade=(X,z)=>1-.55*(1-ease((hypot(X-x,(z-(home?CORE-.1:CORE-.76))*.9)-.28)/.55));
  g.tag=LAND;
  const near=[104,76];
  g.grid(...near,(u,v)=>{
    const k=2*u-1,d=3.9*v**1.35,X=k*(1.35+d*.80)+k**7*(1.7+d*.9),z=-d;
    g.raw(X,land(X,z,low,home),z-.001,shade(X,z),wear(X,z),0);
  },false);
  yield;
  g.grid(40,18,(u,v)=>{
    const k=2*u-1,d=3.55+11.35*v**1.3,X=k*(1.35+d*.80)+k**7*(1.7+d*.9);
    // It starts under the last rows of the finer one, so no gap can show.
    g.raw(X,land(X,-d,low,home)-.05*(1-ease((d-3.8)/.6)),-d,1,0,0);
  },false);
  // The glass cuts through the hill and shows what it is made of.
  g.tag=CUT;
  g.grid(110,6,(u,v)=>{const X=(2*u-1)*1.45,top=land(X,0,low,home);g.raw(X,top+(low-.01-top)*v,-.010,(top-low)*v,0,0)},false);
  burrow(g,low,home);
}

// Somebody lives inside the hill as well. Their windows look out of the cut,
// between roots that hang from the turf.
function burrow(g,low,home){
  const flat={x:0,h:1,y:0,thick:()=>1};
  for(const [X,y,s,k] of home?[[-.93,.30,.050,1],[-.76,.16,.040,3],[-1.10,.13,.044,DUSK],[-.60,.08,.030,5],[-.98,.52,.036,DUSK]]:[[-1.02,.15,.036,1],[-.90,.07,.028,DUSK]]){
    if(land(X,0,low,home)-low<y+s*1.5)continue;
    flat.at=(a,t,out=0)=>V(X+a,t,-.009+.12*out);
    pane(g,flat,0,low+y,s,k+inner(X*3.3+y),16);
  }
  g.tag=ROOT;
  for(let i=0;i<34;i++){
    const X=-1.30+2.6*i/33,top=land(X,0,low,home)-.034,len=min(top-low,.34)*(.35+.6*fract(i*.618)),bend=.06*sin(i*2.3);
    if(len<.03)continue;
    g.cord([0,.35,.7,1].map(t=>V(X+bend*t*t+.008*sin(t*7+i),top-len*t,-.007)),[.0014,.0042,.0026,.0008].map(w=>w*(.6+.8*fract(i*.37))),i%3?0x93683f:0xb98a58,5);
  }
  // Stones, half buried, and a few caps that grow in the dark.
  for(let i=0;i<30;i++){
    const X=-1.28+2.56*fract(i*.618),top=land(X,0,low,home)-low,y=(top-.05)*fract(i*.377+.2),r=.010+.020*fract(i*.29);
    if(top<.10||y<.02)continue;
    g.tag=PEBBLE;g.bean(X,low+y,-.012,r*1.35,r*.9,r*.55,[0x8a8672,0x9a7f5c,0x6f7d74][i%3],9,5,.09);
    if(i%4===1)for(let j=0;j<3;j++)button(g,V(X+.03*j,low+y+r*.4-.01*j,-.004),.040-.008*j,.016-.003*j,2,.35*(j-1),8);
  }
}

// ------------------------------------------------------------- the two homes
// Both are hollow stems on the same plan. The ledge of the travellers grows
// out of them, far above the valley floor.
const shape=[[-1.2,.60],[-1.0,.53],[-.8,.455],[-.55,.400],[-.3,.376],[-.14,.370],[-.012,.366],[.10,.352],[.20,.328],[.32,.290],[.46,.256],[.60,.246],[.74,.268],[.86,.330],[.90,.36]];
const girth=profile(shape),gap=opening(2.3,.52);
const BACK=-.66;
export function homeStem(g,x,low,home){
  const shift=home?0:BACK,lamp=1;
  const rows=[low-.03,-.95,-.84,-.72,-.60,-.48,-.36,-.25,-.15,-.06,-.013,...arch,.235,.29,.35,.42,.50,.58,.66,.74,.80,.86,.90];
  const axis=y=>[x+.05*ease((y-.24)/.6),CORE+shift-(home?.36:.20)*ease((y-.22)/.62)];
  const skin=(a,y,out=0)=>{
    a-=TAU*Math.round(a/TAU);
    const [X,Z]=axis(y),calm=.30+.70*ease(abs(a)/.9-.15);
    const R=girth(y)*(1+calm*(.016*cos(a*13+y*3)+.024*sin(a*3+1.3+y)+.05*max(0,-y-.45)*cos(a*5+1)))+out;
    return V(X+R*sin(a),y,Z+R*cos(a));
  };
  const seed=home?.37:.71;
  g.grid(72,rows.length-1,(u,v,i,j)=>{
    g.tag=STEM+.4*ease((rows[j]-.05)/.85);
    const y=rows[j],cut=Math.asin(min(.9,gap(y)*1.10/girth(y)));
    // Only the flesh beside the door makes room for it, so that the fibres
    // further round run straight up.
    const a=(u<.5?u:u-1)*TAU,A=a+(u<.5?cut:-cut)*(1-ease(abs(a)/1.1)),p=skin(A,y);
    g.raw(p.x,p.y,p.z,A/TAU+(u<.5?0:1),y-low,40+seed);
  },false);
  porch(g,x,shift,home);
  // Windows follow the rooms up and down the stem.
  const m={y:low,h:1-low,at:(a,t,out)=>skin(a,low+(1-low)*t,out),thick:t=>girth(low+(1-low)*t)};
  for(const [a,y,s,k] of home?[[-.62,.40,.052,1],[.42,.47,.046,1],[-.86,.08,.046,2],[-.50,-.34,.050,3],[.55,-.42,.042,DUSK],[-1.02,-.62,.046,DUSK],[.95,.15,.044,4]]:
    [[-.55,.42,.050,1],[.55,.36,.046,1],[-.95,.12,.044,DUSK],[.90,.06,.044,2],[-.62,-.42,.050,DUSK],[.48,-.50,.044,3]])
{
    pane(g,m,a,y,s,k+inner(y*3.1+.3),22);
    hood(g,skin(a,y+s*1.06,-.006),a,s*1.42,y+k*.1);
  }
  // Smaller brackets grow in tiers under the ledge, and on up the back.
  for(const [a,y,r] of home?[[-.85,-.22,.15],[-1.15,-.40,.20],[.75,-.30,.16],[-.40,-.66,.17]]:
    [[-.95,-.20,.16],[.85,-.26,.18],[-.55,-.62,.18],[1.1,-.52,.15]])bracket(g,skin(a,y),a,r,y,0,girth(y));
  skirt(g,m,.925,.075,.080,seed,72);
  const [X,Z]=axis(.86);
  const cap=mushroom(g,{x:X,y:.86,z:Z,h:0,r:home?.74:.86,w:.30,tall:home?.50:.58,kind:home?ORANGE:RED,seed,lod:0,tilt:home?-.03:.05,stem:false});
  // Warts that stand up from the skin near the eye.
  return {skin,cap,axis};
}
export function homeDoor(g){
  // Hung on its left edge at the local origin. One thick slab: both faces
  // share the outline, and a band runs round the edge between them.
  const half=.090,at=(u,t,z)=>{
    const y=-.003+(TOP+.001)*(1-(1-t)**1.9),s=2*u-1;
    return [half+s*max(.002,gap(max(0,y))*.995),y,z];
  };
  const put=(u,t,z)=>{const [X,y]=at(u,t);g.raw(X,y,z,(X-half)/half,y/half,1+inner(.3))};
  g.tag=DOOR;
  g.grid(12,18,(u,t)=>put(u,t,.0075*(1-(2*u-1)**4)*(1-t**6)),false);
  g.grid(12,18,(u,t)=>put(u,t,-.007),false);
  for(const u of [0,1])g.grid(1,18,(v,t)=>put(u,t,-.007*v),false);
}
// Round the way in: a fold of the stem, a carved arch, a thin lip and a
// lamplit hall. Tiny mushrooms grow out of the fold, and one more of them
// lights up for everybody who gets here.
function porch(g,x,shift,home){
  const from=g.pos.length;
  const roll=(k,z,r,tag,paint,n=9)=>{
    const line=hoop(x,k,z),c=g.colors.length;
    g.tag=tag;g.cord(line,line.map((_,i)=>r*(1+.07*sin(i*.9))),0xffffff,n);
    g.numbers(c,(_,q)=>paint(floor((q-c/3)/n)/44,((q-c/3)%n)/n));
  };
  roll(1.25,.000,.0165,STEM+.1,(t,u)=>[u,.5+t,30+inner(.4)],10);
  roll(1.10,.013,.0105,LIP,(t,u)=>[t,u,0]);
  roll(1.005,.010,.0045,LIP,(t,u)=>[t,u,1],7);
  hall(g,x,HALL);
  const foot=hoop(x,1.30,.012),tip=hoop(x,1.56,.030);
  for(let i=0;i<9;i++){
    const k=6+i*4,p=tip[k].clone().add(V(0,.008*sin(i*2.1),.006*cos(i*1.7))),r=.0165+.003*sin(i*2.6);
    beacon(g,foot[k],p,r,1+(i*5)%9+inner(i*.37+.1));
  }
  for(let i=from+2;i<g.pos.length;i+=3)g.pos[i]+=shift;
}
// A small lamp of a mushroom, leaning whichever way it grew.
function beacon(g,a,b,r,code){
  const d=b.clone().sub(a).normalize(),up=d.clone().lerp(V(0,1,0),.55).normalize(),e=V(0,0,1).cross(up).normalize(),f=V().crossVectors(up,e);
  const mid=a.clone().lerp(b,.5).add(V(0,-.003,.004)),from=g.colors.length;
  g.tag=BEACON;
  g.cord([a,mid,b],[r*.34,r*.24,r*.28],0xffffff,6);
  g.numbers(from,(_,q)=>[.25*floor((q-from/3)/6)/2,0,code]);
  const rows=[[-.02,.22,.30],[-.20,.80,.34],[-.16,1,.45],[.20,.94,.62],[.56,.66,.82],[.78,.34,.94],[.84,0,1]];
  g.grid(12,rows.length-1,(u,v,i,j)=>{
    const [h,q,t]=rows[j],o=u*TAU,p=b.clone().addScaledVector(up,h*r).addScaledVector(e,q*r*sin(o)).addScaledVector(f,q*r*cos(o));
    g.raw(p.x,p.y,p.z,t,u,code);
  });
}
// Half a red cap over a window, growing out of the stem.
function hood(g,p,a,r,seed){
  const c=sin(a),s=cos(a),code=RED+inner(seed);
  const at=(b,q,y)=>{const side=r*q*sin(b),out=r*q*cos(b)*.80;return [p.x+c*out+s*side,p.y+y*r-.10*r*q*q*sin(b)**2,p.z+s*out-c*side]};
  g.tag=CAP;
  g.grid(14,6,(u,v)=>{const f=v*PI/2,b=(u-.5)*PI*1.1;g.raw(...at(b,sin(f)**.9*(1+.04*sin(b*5+seed*9)),.56*cos(f)**.85),.5*u+.25,v,code)},false);
  g.tag=GILLS;
  g.grid(14,2,(u,v)=>{const q=1-.9*v;g.raw(...at((u-.5)*PI*1.1,q,.16*sin(PI*min(1,v*.9))),.5*u+.25,1-v,40+inner(seed))},false);
}
// A half disc on a stem, thin at the rim and thick where it grows.
// `R` is the radius of the stem it wraps round.
function bracket(g,p,a,r,seed,lod=0,R=9){
  const n=lod?9:16,m=lod?3:6,c=sin(a),s=cos(a);
  const sheet=(under)=>g.grid(n,m,(u,v)=>{
    const b=(u-.5)*PI*1.06,q=.12+.88*v,k=1+.06*sin(b*5+seed*9)+.03*sin(b*11),f=r*q*k;
    const side=f*sin(b),out=f*cos(b)*.92-.06*r-R+sqrt(max(0,R*R-side*side));
    const y=under?-.34*r*(1-v**2.2)-.004:.10*r*(1-v)+.03*r*sin(b*4+seed*7)*v;
    g.raw(p.x+c*out+s*side,p.y+y,p.z+s*out-c*side,v,inner(seed),0);
  },false);
  g.tag=SHELF;sheet(false);sheet(true);
}

// ----------------------------------------------------------- the village
// [across, back, size, lamp]. Each one moves to the middle of its step.
const homes=[
  // Departure: a few homes among wild toadstools.
  [[-.60,-.36,.25,2],[-.92,-.78,.30,1],[-.50,-1.16,.24,4],[-1.30,-1.30,.36,3],[-.84,-1.86,.34,6],[-1.70,-1.9,.42,5],[-1.25,-2.6,.42,7],[-.42,-2.35,.32,9],[-2.3,-2.7,.50,8]],
  // Arrival: the whole village on its hill.
  [[-.52,-.34,.27,1],[-.90,-.26,.25,3],[-.30,-.84,.24,4],[-.74,-.80,.31,2],[-1.20,-.72,.32,5],[-.40,-1.42,.29,7],[-.88,-1.36,.33,1],[-1.48,-1.28,.38,6],
   [-.62,-2.02,.34,8],[-1.16,-1.96,.37,3],[-1.84,-1.86,.44,9],[-.30,-2.55,.34,10],[-.92,-2.66,.40,4],[-1.60,-2.66,.46,11],[-2.35,-2.5,.52,12]],
];
export const plan=home=>homes[+home].map(([X,z,k,lamp],i)=>{const Z=level(X,z,+home);return {X,z:Z,k,lamp,seed:fract(i*.618+(home?.13:.47))}});
export function* village(g,{low,home,houses}){
  for(const [i,{X,z,k,lamp,seed}] of houses.entries()){
    cottage(g,X,land(X,z,low,home),z,k,seed,{lod:z>-1.7?1:2,lamp});
    if(i%2)yield;
  }
}
// The forest beyond: taller than the window, full of lit rooms.
export function* forest(g,{low,home,rand}){
  const giant=(X,z,h,r,kind,lod,rooms)=>{
    // Nothing tall stands in the gap where the sun goes down.
    const open=ease((abs(X/(1-z)+.13)-.13)/.10);
    if(z<-4.6){h*=.26+.74*open;r*=.40+.60*open}
    const seed=rand(),y=land(X,z,low,home)-.1,w=r*(.17+.06*rand());
    const o=place(g,{x:X,y,z,h,r,w,tall:.42+.3*rand(),peak:rand()>.7?.2:0,kind,seed,lod,bend:(rand()-.5)*.20,tilt:(rand()-.5)*.14,foot:1.8});
    const face=atan2(-X*.5,1-z);
    for(let i=0;i<rooms;i++){
      const t=.20+.62*(i+.4*rand())/rooms;
      pane(g,o,face+(rand()-.5)*1.3,y+h*t,min(.10,w*.30)*(.8+.4*rand()),(i?DUSK:DUSK+1)+inner(rand()),lod>1?7:11);
    }
    if(lod<2)for(let i=0;i<4;i++){const a=face+(rand()-.5)*2.4,t=.06+.34*rand();bracket(g,o.at(a,t),a,w*(.7+.5*rand()),rand(),1,o.thick(t))}
    return o;
  };
  const near=home?[[1.42,-1.70,2.15,.72,RED,1,4],[.72,-3.2,2.5,.90,RED,1,5],[1.75,-4.3,3.4,1.25,HONEY,1,6],[-3.1,-3.6,2.6,1.2,ROSE,1,4]]:
    [[1.52,-2.05,2.5,.85,ORANGE,1,4],[.62,-3.5,2.15,.85,HONEY,1,4],[1.35,-4.6,3.5,1.30,RED,1,6],[-2.9,-3.8,3.1,1.25,ORANGE,1,5]];
  for(const a of near){giant(...a);yield}
  // Two families of wild toadstools stand close to the glass.
  const wild=home?[[1.02,-.62,.62,.17,RED],[1.20,-.80,.86,.24,RED],[.93,-.90,.42,.12,ORANGE]]:
    [[-.66,-.66,.74,.21,RED],[-.47,-.78,.50,.15,RED],[-.86,-.50,.36,.11,ORANGE],[1.02,-.66,.90,.26,RED],[1.20,-.95,1.25,.34,RED],[.90,-.92,.52,.15,ORANGE],[-1.28,-.72,1.02,.28,RED]];
  for(const [X,z,h,r,kind] of wild){const o=place(g,{x:X,y:land(X,z,low,home)-.03,z,h,r,w:r*.20,tall:.62,kind,seed:rand(),lod:1,bend:(rand()-.5)*.24,tilt:(rand()-.5)*.24,foot:1.9});skirt(g,o,.70,r*.26,r*.24,rand(),44)}
  yield;
  for(let i=0;i<15;i++){
    const s=i%2?1:-1,d=4.8+i*.33,X=s*(.5+rand()*1.0+i*.30);
    giant(X,-d,1.6+rand()*2.6,.62+rand()*.66,[RED,ORANGE,HONEY,ROSE,BROWN][floor(rand()*5)],2,3);
    if(i%4===3)yield;
  }
  for(let i=0;i<24;i++){
    const d=8.4+rand()*5,X=(rand()*2-1)*(2+d*.85);
    giant(X,-d,2.4+rand()*3.6,1.0+rand()*1.1,[RED,ORANGE,HONEY,BROWN][floor(rand()*4)],3,2);
    if(i%8===7)yield;
  }
  // Seen from the side the forest still has no end.
  for(let i=0;i<14;i++){
    const d=2.6+i*.55;
    giant((i%2?1:-1)*(1.5+d*(1.05+.75*rand())),-d,1.9+rand()*2.8,.8+rand()*.8,[RED,ORANGE,BROWN,ROSE][i%4],3,2);
    if(i%7===6)yield;
  }
  // Small homes all over the valley, down to specks of light.
  for(let i=0;i<64;i++){
    const d=2.5+6.8*((i+rand())/64)**1.1,X=(rand()*2-1)*(.45+d*.62)+.25,z=-d;
    if(!home&&abs(X-.43)<.5&&d<2.9)continue;
    cottage(g,X,land(X,z,low,home)-.01,z,.24+.07*d*(.6+.6*rand()),rand(),{lod:d<4?2:3,lamp:i%5?DUSK:1,upper:false});
    if(i%8===7)yield;
  }
}

// -------------------------------------------------------------- what grows
// One arching frond with leaflets down both sides.
function frond(g,p,a,len,rise,col,n=9){
  const c=sin(a),s=cos(a),at=t=>V(p.x+c*len*t,p.y+rise*(t*1.55-t*t*.95),p.z+s*len*t);
  for(let i=0;i<n;i++){
    const t=(i+.6)/n,q=at(t),next=at(min(1,t+.9/n)),w=len*.30*sin(PI*(.10+.86*t))**.8*(1-.35*t),base=g.parts.length,sway=min(.47,.06+.40*t);
    const shade=.55+.55*t;
    for(const [k,f] of [[-1,.45],[0,0],[1,.45]]){
      g.tag=FERN+sway;
      const m=k?q.clone().lerp(next,1.1):q;
      g.vertex(m.x+s*w*k,m.y-abs(k)*w*.30,m.z-c*w*k,col,shade*(k?1.05:.72));
    }
    g.tag=FERN+sway;g.vertex(next.x,next.y,next.z,col,shade*.9);
    g.index.push(base,base+1,base+3,base+1,base+2,base+3);
  }
}
function fern(g,p,size,rand,n=7,leaves=9){
  const from=rand()*TAU,col=[0x4f9a2c,0x77ac30,0x2f8a48][floor(rand()*3)];
  for(let i=0;i<n;i++)frond(g,p,from+i*TAU/n+.3*rand(),size*(.8+.4*rand()),size*(.75+.5*rand()),col,leaves);
}
function tuft(g,p,h,seed,n=6){
  for(let i=0;i<n;i++){
    const a=seed*9+i*2.4,len=h*(.6+.5*fract(seed*7+i*.37)),w=h*.030,c=sin(a),s=cos(a),base=g.parts.length,tint=.42+.28*fract(seed*5+i*.6);
    for(const [t,k] of [[0,-1],[0,1],[.55,-.8],[.55,.8],[1,0]]){
      g.tag=FERN+.06+.38*t;
      g.vertex(p.x+c*len*.55*t*t+s*w*k,p.y+len*(t-.30*t*t),p.z+s*len*.55*t*t-c*w*k,0x86b53a,tint+.55*t);
    }
    g.index.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
  }
}
// A family of small mushrooms on one spot of ground.
const tints=[[0xffe3b0,0xe2521c],[0xffe3b0,0xf09a2c],[0xa9d8cb,0x2f9f96],[0xffe3b0,0xd23a22]];
function button(g,p,h,r,kind,lean=0,n=8){
  const [stem,cap]=tints[kind],X=p.x+lean*h;
  g.tag=BUTTON;
  g.cord([p,V(p.x+lean*h*.3,p.y+h*.55,p.z),V(X,p.y+h,p.z)],[r*.30,r*.20,r*.24],stem,4);
  g.lathe(X,p.y+h,p.z,[[r*.06,r*.15,r*.15,stem],[-.10*r,r,r,cap],[.34*r,r*.90],[.74*r,r*.52],[.92*r,0]],cap,n);
}
export function* undergrowth(g,{low,home,x,rand,houses}){
  const blocked=(X,z,pad=0)=>{
    if(hypot(X-x,z-(home?CORE:CORE+BACK))<.50+pad)return true;
    for(const o of houses)if(hypot(X-o.X,z-o.z)<o.k*.42+pad)return true;
    return false;
  };
  const ground=(X,z)=>V(X,land(X,z,low,home)-.008,z);
  const steep=(X,z)=>abs(land(X-.04,z,low,home)-land(X+.04,z,low,home))+abs(land(X,z-.04,low,home)-land(X,z+.04,low,home))>.085;
  // Under the ledge and along the glass it grows thickest.
  for(let i=0;i<46;i++){
    const d=.16+2.3*(i/46)**1.2,X=(rand()*2-1)*(1.05+d*.7);
    if(blocked(X,-d,.05))continue;
    fern(g,ground(X,-d),.13+.13*rand()+.03*d,rand,d<1.2?7:5,d<1.2?9:6);
    if(i%12===11)yield;
  }
  for(let i=0;i<520;i++){
    const d=.04+2.5*(i/520)**1.15,X=(rand()*2-1)*(1.10+d*.8);
    if(blocked(X,-d,-.06))continue;
    tuft(g,ground(X,-d),(.045+.07*rand())*(1+.35*d),rand());
    if(i%130===129)yield;
  }
  for(let i=0;i<66;i++){
    const d=.10+2.6*(i/66)**1.25,X0=(rand()*2-1)*(1.02+d*.75),kind=i%3===1?2:floor(rand()*4),m=3+floor(rand()*4);
    if(blocked(X0,-d)||steep(X0,-d))continue;
    for(let j=0;j<m;j++){
      const a=j*2.4+i,q=.040*sqrt(j)*(1+.3*d),X=X0+q*sin(a),z=min(-.03,-d+q*cos(a)),h=(.10-.013*j)*(.6+.7*rand())*(1+.25*d);
      button(g,ground(X,z),h,h*(.30+.12*rand()),kind,(X-X0)*2.5,d<1?9:6);
    }
    if(i%16===15)yield;
  }
  for(let i=0;i<30;i++){
    const X=(rand()*2-1)*1.5,z=-.06-1.5*rand()**1.3,r=.02+.06*rand()**2,p=ground(X,z);
    if(blocked(X,z)||steep(X,z))continue;
    g.tag=PEBBLE;g.bean(X,p.y+r*.3,z-r*.3,r*1.3,r*.8,r,[0x6c6a58,0x7c6a50,0x57645a][i%3],9,5,.09);
  }
  // Moss cushions round off the edge where the hill is cut.
  for(let i=0;i<40;i++){
    const X=-1.25+2.5*i/39+(rand()-.5)*.05,from=(g.tag=MOSS,g.colors.length);
    cushion(g,X,land(X,-.03,low,home)-.012,-.036-.02*rand(),.060+.03*rand(),.026+.020*rand(),.030,rand()*TAU,10);
    g.numbers(from,dim);
  }
}
export function spores(g,{low,home,rand}){
  for(let i=0;i<90;i++){
    const d=.3+3.6*rand()**1.4,X=(rand()*2-1)*(1+d*.55),r=(.0026+.003*rand())*(1+.3*d);
    g.tag=DRIFT+fract(i*.618)*.97-.485;
    g.bean(X,max(land(X,-d,low,home),-.75)+.05+rand()**1.4*1.5,-d,r,r,r,i%4?0xffc95a:0x8ff5e2,4,2);
  }
}

// -------------------------------------------------------------- strung lamps
// Paper husks hang on cords between the caps, each with a light inside.
function husk(g,p,s,code,free,n=10,m=7){
  const rows=[[0,.05],[.10,.42],[.30,.86],[.52,1],[.74,.80],[.92,.34],[1.06,0]];
  g.tag=LANTERN+free;
  g.grid(n,m-1,(u,v,i,j)=>{
    const [y,r]=rows[Math.round(j*6/(m-1))],a=u*TAU,k=r*(1+.10*cos(a*5));
    g.raw(p.x+s*k*sin(a),p.y-s*(.35+y*2.1),p.z+s*k*cos(a),u,y/1.06,code);
  },false);
}
function garland(g,a,b,sag,count,size,lamp,seed){
  const line=Array.from({length:25},(_,i)=>{const t=i/24,p=a.clone().lerp(b,t);p.y-=sag*4*t*(1-t);return p});
  const from=g.parts.length;
  g.tag=ROPE;g.cord(line,.0022+size*.03,0x6b4526,4);
  for(let i=from;i<g.parts.length;i++){const t=floor((i-from)/4)/24;g.parts[i]+=.02+.44*4*t*(1-t)}
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,p=a.clone().lerp(b,t),free=.02+.44*4*t*(1-t),s=size*(.8+.4*fract(seed*7+i*.618));
    p.y-=sag*4*t*(1-t);
    husk(g,p,s,(typeof lamp==='number'?lamp:lamp[i%lamp.length])+inner(seed+i*.377),free);
  }
}
export function lanterns(g,{home,x}){
  const list=home?[
    [V(x-.56,.84,-.55),V(-1.32,.92,-.95),.16,7,.026,[1,2,3,4,5,6,7]],
    [V(x-.62,.90,-.9),V(-.75,1.42,-1.75),.20,6,.032,[DUSK]],
    [V(-1.5,1.45,-1.5),V(-.2,1.62,-2.9),.26,8,.040,[DUSK]],
    [V(-.60,1.20,-2.5),V(.50,1.05,-3.0),.22,9,.036,[DUSK]],
    [V(x+.30,.78,-.35),V(1.35,.40,-1.1),.10,4,.026,[1,DUSK]]]:
    [[V(x-.72,.92,-1.05),V(-1.24,.52,-.80),.14,8,.027,[1,DUSK,2,DUSK,3]],
    [V(-.95,.55,-2.2),V(.45,.85,-3.2),.20,10,.036,[DUSK]],
    [V(x-.50,1.02,-1.6),V(-1.3,1.20,-2.4),.22,7,.038,[DUSK]],
    [V(x+.55,.86,-.85),V(1.5,1.05,-1.5),.10,4,.028,[1,DUSK]]];
  for(const [i,[a,b,sag,n,s,lamp]] of list.entries())garland(g,a,b,sag,n,s,lamp,i*.31+.17);
}
// Rope walks of round sticks. The long one is where the settlers stroll.
function walkway(g,line,half,{rail=.062,stick=.0058,every=1}={}){
  const a=[],b=[],d=V();
  for(const [i,p] of line.entries()){
    d.subVectors(line[min(i+1,line.length-1)],line[max(0,i-1)]).setY(0).normalize();
    a.push(p.clone().add(V(-d.z*half,0,d.x*half)));b.push(p.clone().add(V(d.z*half,0,-d.x*half)));
  }
  g.tag=ROPE;
  for(let i=0;i<line.length;i+=every){
    const out=V().subVectors(b[i],a[i]).multiplyScalar(.10);
    g.cord([a[i].clone().sub(out).add(V(0,-stick,0)),b[i].clone().add(out).add(V(0,-stick,0))],stick*(.9+.2*fract(i*.618)),[0x9a6236,0xb77b42,0x85502c][i%3],6);
  }
  for(const s of [a,b]){
    g.cord(s.map(p=>p.clone().add(V(0,-stick*2,0))),.0042,0x7a5230,5);
    const top=s.map((p,i)=>p.clone().add(V(0,rail+.006*cos(i*PI/3),0)));
    g.cord(top,.0038,0xb58a52,5);
    for(let i=0;i<s.length;i+=6)g.cord([s[i].clone().add(V(0,-stick*2,0)),top[i].clone().add(V(0,.006,0))],.0042,0x6b4526,5);
  }
}
const sagging=(a,b,sag,n)=>Array.from({length:n+1},(_,i)=>{const t=i/n,p=a.clone().lerp(b,t);p.y-=sag*4*t*(1-t);return p});
export function bridges(g,{low,home,houses}){
  if(home)walkway(g,bridgePath(),.050);
  const at=i=>{const o=houses[i],X=o.X+.0,z=o.z+o.k*.44;return V(X,land(X,z,low,home)+.02,z)};
  // A second one crosses to the nearest of the great stems.
  const a=at(home?12:6),b=home?V(.52,a.y+.10,-3.05):V(.42,a.y+.12,-3.3);
  walkway(g,sagging(a,b,.10,Math.round(a.distanceTo(b)/.032)),.045,{rail:.065,stick:.0075});
}

// ---------------------------------------------------------------- the path
// The ledge is one great bracket fungus: velvet on top, flat along the walking
// lane, with a thick pale lip where it still grows and gills underneath. Room
// and recess halves share every point where they meet at the glass.
// Each row: how far across (1 is where the lip begins), metres from there.
const flat=[0,.14,.28,.42,.56,.70,.84,1],ROLL=.020;
const upper=[...flat.map(t=>[t,0,0,0]),[1,.005,.0026,.3],[1,.010,.0062,.6],[1,.0155,.0058,.8],[1,.0190,.0016,1],[1,ROLL,-.0040,1]];
const lower=[...flat.map(t=>[t,0,-.0155-.034*(1-t*t)**1.3,2]),[1,.005,-.0150,1.9],[1,.010,-.0138,1.7],[1,.0150,-.0118,1.5],[1,.0185,-.0088,1.2],[1,ROLL,-.0055,1]];
// It grew in lobes, one behind the other.
const lobe=(z,side)=>.006+.022*((sin(PI*(z/.27+(side>0?.30:.78)))**2+.02)**.30-.5);
const reachOf=(z,side,sill)=>.246+lobe(z,side)*(1-ease(z/(.55*sill)));
export function deck(g,x,start,end,sill){
  const mirror=list=>[...list.slice(1).map(([t,m,h,c])=>[-t,-m,h,c]).reverse(),...list],top=mirror(upper),under=mirror(lower);
  const section=[...top,...[...under].reverse()],n=top.length;
  const point=(z,[t,m,h,c])=>{
    const front=ease((z-.2*sill)/(.8*sill)),side=Math.sign(t),X=t*(reachOf(z,side,sill)-ROLL)+m;
    const round=corner(abs(X),.150,.115),near=max(0,1-abs(sill-z-.010)/.012);
    // Towards the stem it gets thicker, at the front it is thin.
    const y=c>1?h*(.55+.45*(1-front)+1.1*ease((-z-.05)/.7)*(c-1)):h*(1-front)+.0062*near*ease(round*9);
    return V(x-.114+X,c>1?min(y,-.0055):y,z-front*(NOSE+sill*.55*round));
  };
  // Red: metres to the side, green: to the front, blue: 0 top, 1 lip, 2 below.
  const paint=(z,[t,m,,c])=>[abs(t)===1?ROLL-abs(m):reachOf(z,Math.sign(t),sill)-abs(t)*(reachOf(z,Math.sign(t),sill)-ROLL),sill-z,c];
  const steps=end===sill?18:max(10,Math.round((end-start)/.020));
  g.tag=DECK;
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*(end===sill?v**1.7:v),p=point(z,section[i]);
    g.raw(p.x,p.y,min(end,max(start,p.z)),...paint(z,section[i]));
  });
  if(end===sill)g.grid(n-1,5,(u,v,i,j)=>{
    const a=PI*j/5,p=point(end,top[i]),q=point(end,under[i]),k=(1-cos(a))/2;
    g.raw(p.x+(q.x-p.x)*k,p.y+(q.y-p.y)*k,min(end,p.z+NOSE*sin(a)),ROLL*.3,0,top[i][3]*(1-k)+2*k);
  },false);
  // Where two lobes meet, moss and small mushrooms have moved in.
  for(const side of [-1,1])for(let i=-5;i<2;i++){
    const z=(i-(side>0?.30:.78))*.27;
    if(z<start+.02||z>end-.03||z>.10)continue;
    const X=x-.114+side*(reachOf(z,side,sill)+.004);
    const from=(g.tag=MOSS,g.colors.length);
    cushion(g,X,-.012,z,.020,.018,.030,i*2.1+side,10);g.numbers(from,dim);
    for(let j=0;j<3;j++){const h=.034-.008*j;button(g,V(X+side*(.004+.006*j),-.006,z+(j-1)*.017),h,h*.42,(i+j+8)%4,side*.25,10)}
  }
}
// Lamps on bent stalks stand along both edges.
export function posts(g,x,home){
  for(const [side,Z,h] of POSTS[+home]){
    const X=x-.114+side*.247,line=[V(X-side*.006,-.008,Z-.004),V(X+side*.010,.06,Z),V(X+side*.004,.135*h,Z),V(X-side*.018,.170*h,Z+.004),V(X-side*.040,.158*h,Z+.008)];
    const from=g.colors.length;
    g.tag=STEM+.1;g.cord(curve(line,16),Array.from({length:17},(_,i)=>.0062-.0042*i/16),0xffffff,7);
    g.numbers(from,(_,q)=>[((q-from/3)%7)/7,.3+.01*q%.2,16+inner(Z*3+.5)]);
    husk(g,V(X-side*.040,.158*h,Z+.008),.0185,1+inner(Z*5+h),.03,12,9);
  }
}

// ----------------------------------------------------------- the room's edge
export function foothold(g,l,w,home){
  const floorY=l.floor-l.y,rand=random(home?947:103),depth=reach(l);
  const tall=X=>.070+.085*abs(X/w)**2+.026*sin(X*8+home*2)+.016*sin(X*19);
  mossBank(g,w,floorY,depth,home,rand,{tall,count:24,moss:MOSS,pebble:PEBBLE,stone:0x6c6a58,paint:dim});
  for(let i=0;i<15;i++){
    const X=(i/7-1)*w*.90+(rand()-.5)*.08,kind=[0,2,1,2,3][i%5];
    for(let j=0;j<3+i%3;j++){
      const q=.030*sqrt(j),a=j*2.4+i,h=(.085-.012*j)*(.7+.6*rand());
      button(g,V(X+q*sin(a),floorY+tall(X)*.55,min(depth*.5,.045)+q*cos(a)*.6),h,h*(.32+.1*rand()),kind,q*sin(a)*3,9);
    }
    if(i%2)fern(g,V(X+.06,floorY+tall(X)*.5,min(depth*.4,.04)),.11+.05*rand(),rand,6,8);
  }
  settle(g,floorY,depth);
}
// Two old roots twist right round the opening, soft with moss.
export function rim(g,edge,floorY,rand){
  const {path,normal,strands}=twine(edge,floorY),n=path.length;
  for(const [k,line] of strands.entries()){
    g.tag=ROOT;
    g.cord(line,line.map((_,i)=>.0130+.003*sin((i%(n-1))*.9+k*2)),k?0x5f3a22:0x8a5c36,7);
  }
  for(let i=0;i<n-1;i++){
    const p=path[i],out=normal[i];
    if(rand()<.55){
      g.tag=MOSS;const from=g.colors.length;cushion(g,p.x-out.x*.004,p.y-out.y*.004,.014,.026+.014*rand(),.018+.008*rand(),.010,rand()*TAU,8);
      g.numbers(from,dim);
    }
    // Small brackets climb the frame, and ferns hang in from the top.
    if(p.y<.95&&p.y>-.85&&i%4===1)for(let j=0;j<2;j++){const s=p.x>0?-1:1;bracket(g,V(p.x-out.x*.002,p.y-.03*j,.010),s*(.75+.2*j),.030-.007*j,fract(i*.37+j*.2),1)}
    if(p.y>.95&&i%3===0)frond(g,V(p.x,p.y-.004,.010),i,.02+.01*rand(),-(.10+.09*rand()),0x5f9a30,8);
  }
}
