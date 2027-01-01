import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { CORE,NOSE,TOP,arch,corner,curve,hall,hoop,fract,girth as profile,mossBank,opening,reach,settle,stalk as cord,twine } from './garden.js';
import { seat,blown } from './clocks.js';
import { PETAL,STALK,LEAF,MEAD,SPRIG,MOSS,BUD,HALL,DOOR,DECK,BLOOM,TUBE,HEART,THREAD,SHINE,DRIFT,LADY,PEBBLE } from './meadow-light.js';

const {sin,cos,PI,abs,min,max,sqrt}=Math;
const frame=a=>{const e=V(abs(a.y)>.9?1:0,abs(a.y)>.9?0:1,0).cross(a).normalize();return [e,V().crossVectors(a,e)]};
// How far round a tube, there and back again, so no pattern shows a seam.
const round=u=>1-abs(2*(u-Math.floor(u))-1);
// A stalk whose colours say how far round, how far up, and which one.
function stalk(g,points,radii,sides,steps,seed){
  const from=g.colors.length,first=from/3;
  cord(g,points,radii,sides,steps,STALK);
  g.numbers(from,(_,k)=>[round((k-first)%sides/sides),Math.floor((k-first)/sides)/steps,seed]);
}

// ------------------------------------------------------------ the one flower
// Strap petals in rings. Every ring stands steeper than the one outside it.
// `open` runs from a shaving brush to a full sun.
function blossom(g,p,axis,size,{lod=0,seed=.5,open=1}={}){
  const a=axis.clone().normalize(),[e,f]=frame(a),q=V();
  const place=(r,h,b)=>q.copy(p).addScaledVector(a,h*size).addScaledVector(e,r*size*sin(b)).addScaledVector(f,r*size*cos(b));
  if(lod>1){
    // Far away a dome with a ragged rim is enough.
    g.tag=PETAL;
    const n=lod>2?12:16,rows=lod>2?[[.42,-.20],[1,.06],[.66,.42],[0,.56]]:[[.16,-.30],[.55,-.06],[1,.06],[.84,.38],[.46,.60],[0,.66]];
    g.grid(n,rows.length-1,(u,v,i,j)=>{
      // Every other point reaches out, and carries a lighter stripe.
      g.tag=PETAL+(i%2?.4:0);
      const [r,h]=rows[j],s=place(r*(r>.8?(i%2?1.07:.91):1),h,u*TAU+seed*9);
      g.raw(s.x,s.y,s.z,lod>2?[.1,1,.72,.5][j]:[-.4,.35,1,.9,.7,.5][j],lod>2?max(0,j-1)/2:max(0,j-2)/3,seed);
    });
    return;
  }
  const layers=lod?4:6;
  for(let j=0;j<layers;j++){
    const lay=j/(layers-1),n=Math.round((lod?17:38)*(1-.62*lay));
    for(let k=0;k<n;k++){
      const key=fract(seed*13+j*.377+k*.618),b=TAU*(k+.5*(j%2)+.25*key)/n;
      const A=.05+(1.36-1.26*lay)*open,B=.06+(.52-.25*lay)*open+.16*(key-.5),len=(.86-.40*lay)*(.90+.16*key),r0=.15*(1-.85*lay),w=(lod?.085:.050)*(1-.25*lay);
      g.grid(lod?1:2,lod?2:4,(u,t)=>{
        const s=2*u-1,half=w*max(.05,sin(PI*min(1,.20+.74*t)))**.5,h=(sin(A+B*t)-sin(A))/B*len,r=(cos(A)-cos(A+B*t))/B*len+r0;
        const o=place(r,h-.022*s*s+.02,b);
        g.tag=PETAL+.48*s;
        g.raw(o.x+(e.x*cos(b)-f.x*sin(b))*s*half*size,o.y+(e.y*cos(b)-f.y*sin(b))*s*half*size,o.z+(e.z*cos(b)-f.z*sin(b))*s*half*size,t,lay,seed);
      },false);
    }
  }
  // A green cup holds them, its outer scales curled down.
  g.tag=SPRIG+.45;
  g.grid(lod?7:12,3,(u,v,i,j)=>{const [r,h]=[[.05,-.34],[.17,-.26],[.215,-.08],[.17,.05]][j],o=place(r,h,u*TAU);g.vertex(o.x,o.y,o.z,0x5f9a35,.55+.4*v)});
  scales(g,p,a,size,lod?6:11,seed);
}
function scales(g,p,a,size,n,seed){
  const [e,f]=frame(a);
  for(let i=0;i<n;i++){
    const b=(i+.3*fract(seed*7+i*.6))*TAU/n,c=e.clone().multiplyScalar(sin(b)).addScaledVector(f,cos(b)),s=V().crossVectors(a,c);
    g.grid(2,3,(u,t)=>{
      const k=2*u-1,w=.060*(1-t)**.7*k,r=.16+.20*sin(t*2.2),h=-.24-.02*t-.34*t*t;
      g.tag=SPRIG+.45;
      g.vertex(p.x+(c.x*r+s.x*w+a.x*h)*size,p.y+(c.y*r+s.y*w+a.y*h)*size,p.z+(c.z*r+s.z*w+a.z*h)*size,0x6da63a,.5+.5*t+(k?0:.12));
    },false);
  }
}
// A lion's tooth leaf along a path. Every tooth swells slowly towards the
// root, ends in a point that hangs back and is cut in sharply behind it.
const TEETH=[[0,.36,0],[.07,1,.62],[.34,.82,.30],[.66,.56,.08]];
function toothed(g,points,width,seed,lod=0,tag=LEAF){
  const teeth=lod>1?5:8,bites=lod?lod>1?TEETH.slice(0,2):TEETH.slice(0,3):TEETH,rows=teeth*bites.length,cols=[6,4,2][lod],fine=48;
  const path=curve(points,fine),d=V(),up=V(),p=V(),reach=points[0].distanceTo(points[points.length-1]);
  // Flat across its own course, with a little roll. It never flips over.
  const end=points[points.length-1],side=V(points[0].z-end.z,.25*sin(seed*20)*reach,end.x-points[0].x).normalize();
  let w=0,back=0,t=0;
  g.tag=tag;
  g.grid(cols,rows,(u,_,i,j)=>{
    if(!i){
      const n=min(teeth-1,Math.floor(j/bites.length)),[phase,wide,hang]=j===rows?[1,.02,0]:bites[j%bites.length];
      t=(n+phase)/teeth;
      const k=min(fine-1,Math.floor(t*fine));
      d.subVectors(path[min(k+1,fine)],path[max(0,k-1)]).normalize();
      p.copy(path[k]).lerp(path[k+1],t*fine-k);
      up.crossVectors(d,side).normalize();if(up.y<0)up.negate();
      // Small teeth on the stem, the largest lobe just before the tip.
      const last=ease((t-.70)/.10),size=(.30+.70*ease(t*1.25))*(.86+.28*fract(seed*9+n*.37))*(1-.62*ease((t-.86)/.14));
      w=width*size*(wide+(1-wide)*.45*last)+.003;back=width*size*hang*(1-.5*last);
    }
    const s=2*u-1,a=abs(s);
    // The blade rises off its midrib, and its rim falls in soft waves.
    const fold=w*(.36*a-.52*s*s)+width*.10*s*s*sin(t*21+seed*9+s);
    g.raw(p.x+side.x*w*s+up.x*fold-d.x*back*a**1.6,p.y+side.y*w*s+up.y*fold-d.y*back*a**1.6,p.z+side.z*w*s+up.z*fold-d.z*back*a**1.6,u,t,fract(seed));
  },false);
}

// ------------------------------------------------------------- great clocks
// The sphere of down is drawn by clocks.js. Close heads get a real heart and
// real stalks inside, standing on the same spiral.
function clock(g,clocks,p,R,opt={}){
  const {n=190,loss=0,lamp=0,spin=0,near=false}=opt;
  clocks.head(p,R,opt);
  const core=R*.17,from=g.colors.length;
  g.tag=HEART;g.bean(p.x,p.y,p.z,core,core*.92,core,0xffffff,near?14:7,near?8:4,0);
  g.numbers(from,()=>[lamp,loss,spin]);
  if(R>.1)scales(g,p.clone().add(V(0,core*.35,0)),V(0,1,0),R*.72,near?12:7,spin);
  if(!near)return;
  const q=V(),s=V();
  g.tag=THREAD;
  for(let i=0;i<n;i++){
    // The shader works out what the wind took before it turns the head.
    if(blown(seat(i,n,0,q),loss)||q.y<-.90)continue;
    seat(i,n,spin,q);
    s.set(-q.z,0,q.x).normalize();
    for(const [a,b,w] of [[.15,.30,.0100],[.28,.985,.0034]]){
      const k=g.parts.length;
      for(const [t,m] of [[a,-1],[a,1],[b,1],[b,-1]])g.raw(p.x+(q.x*t+s.x*w*m)*R,p.y+q.y*t*R,p.z+(q.z*t+s.z*w*m)*R,t,lamp,0);
      g.index.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
}

// ----------------------------------------------------------- the lie of the land
// The meadow begins on the real floor and climbs slowly to the skyline, so
// the far side is always turned towards the player.
const land=low=>(X,z)=>{
  const d=max(0,-z),wide=abs(X);
  const roll=.10*sin(X*.75+d*.5)+.06*sin(X*1.7-d*1.1)+.03*sin(X*3.1+d*2.3);
  return low+.035+(.16-low)*ease((d-2.6)/12)**.85+roll*ease(d/2.5)*(.6+ease((d-5)/8))
    +.45*ease((wide-1.5-d*.5)/4)*ease((d-1)/3);
};

// A whole small dandelion, in flower or in seed.
function small(g,clocks,x,y,z,h,lod,seed){
  const r=h*(.12+.05*fract(seed*5)),a=seed*40,bow=h*.16,top=V(x+bow*sin(a),y+h,z+bow*cos(a));
  // Most have turned to down. The last yellow ones are the accent.
  const white=fract(seed*11.3)<(lod>2?.90:.84);
  g.grid(3,lod>1?1:3,(u,t)=>{
    const k=h*(lod>1?.016:.012);g.tag=SPRIG+.36*t;
    g.vertex(x+bow*sin(a)*t*t+k*sin(u*TAU),y+h*t,z+bow*cos(a)*t*t+k*cos(u*TAU),lod>1?0x5d8f3a:0x86a850,.5+.5*t);
  });
  if(white){clocks.head(top,r*(1.15+.45*fract(seed*23)),{n:lod>1?70:110,spin:a});return}
  // They turn their faces up, and a little towards the player.
  blossom(g,top,V(.3*sin(a*3),1,.50+.3*cos(a)),r*1.15,{lod,seed,open:.55+.45*fract(seed*17)});
}
function tuft(g,x,y,z,h,seed){
  for(let i=0;i<5;i++){
    const a=seed*9+i*2.4,len=h*(.6+.5*fract(seed*7+i*.37)),w=h*.020,c=sin(a),s=cos(a),base=g.parts.length,tint=.26+.25*fract(seed*5+i*.6);
    for(const [t,k] of [[0,-1],[0,1],[.55,-.8],[.55,.8],[1,0]]){
      g.tag=SPRIG+.40*t;
      g.vertex(x+c*(len*.5*t*t+.01*i*h)+s*w*k,y+len*(t-.25*t*t),z+s*(len*.5*t*t+.01*i*h)-c*w*k,0x7fb83c,tint+.6*t);
    }
    g.index.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
  }
}

// The nearest upright stalk, where the ladybird lives.
export const perch=home=>home?{x:-.80,z:-.34,r:.019}:{x:.86,z:-.40,r:.019};
export function* plants(g,clocks,home,x,low,hero,rand){
  const ground=land(low);
  // A dandelion tree: a tall stalk, a head and a rosette at its foot.
  const tree=(X,z,top,r,lod,kind,opt={})=>{
    const seed=rand(),bow=opt.bow??(rand()-.5)*.5,bx=X-bow*.9,y=ground(bx,z)-.05,tip=V(X,top,z);
    const H=top-y,thick=opt.thick??r*.055+.006;
    stalk(g,[V(bx,y,z-.04*H),V(bx+bow*.10,y+H*.40,z-.03*H),V(bx+bow*.5,y+H*.78,z),tip],[thick*1.35,thick*1.1,thick,thick*.82],[11,7,4][lod],[22,10,5][lod],seed);
    if(kind==='clock')clock(g,clocks,tip,r,{spin:seed*6,near:lod<1,...opt});
    else if(kind==='sun')blossom(g,tip,opt.axis??V(.25*sin(seed*30),1,.62),r,{lod:opt.head??lod,seed,open:opt.open??1});
    else blossom(g,tip.clone().add(V(0,r*.3,0)),V(0,1,.1),r,{lod,seed,open:.06});
    const leaves=opt.leaves??[6,5,3][lod];
    for(let i=0;i<leaves;i++){
      const a=seed*9+i*TAU/leaves,len=(opt.spread??.34)*H*(.8+.5*rand()),s=sin(a),c=cos(a),rise=len*(.55+.4*rand());
      const end=z+c*len,keep=min(1,(-.05-z)/max(.001,c*len));
      const k=c>0?min(1,keep):1;
      toothed(g,[V(bx,y+.02,z),V(bx+s*len*.35*k,y+rise,z+c*len*.35*k),V(bx+s*len*.75*k,y+rise*1.05,z+c*len*.75*k),V(bx+s*len*k,y+rise*.55,min(end,z+c*len*k))],len*.17,rand(),max(1,lod));
    }
    return tip;
  };
  // The great clock of each bank, then its younger neighbours.
  tree(hero.x,hero.z,hero.y,hero.w,0,'clock',{n:250,loss:home?0:.16,bow:-.35,thick:.030});
  const at=perch(home);
  tree(at.x,at.z,.60,.135,0,'sun',{bow:0,thick:at.r/1.05,axis:V(home?.35:-.35,1,.45),leaves:5,spread:.26});
  const near=home?[[.98,-.62,.74,.155,0,'clock',{n:150,loss:.42}],[-1.06,-.78,.30,.19,0,'clock',{n:150,loss:.12}],[1.13,-.50,.20,.12,1,'clock',{n:130}],[-.46,-.62,-.16,.13,0,'sun',{leaves:4}],[-.50,-1.5,.24,.19,1,'clock',{n:150,loss:.25}],[1.30,-1.5,1.22,.30,1,'clock',{n:190,lamp:4}]]:
    [[.80,-.98,.34,.125,0,'sun',{bow:.10}],[1.05,-.95,.80,.20,0,'clock',{n:160,loss:.38}],[-.90,-.42,.04,.14,0,'clock',{n:140,loss:.1}],[-.58,-.60,-.20,.12,1,'clock',{n:130,leaves:4}],[.62,-1.55,1.18,.25,1,'clock',{n:180,lamp:3}],[-1.15,-.62,.62,.07,1,'bud',{}]];
  yield;
  for(const a of near){tree(...a);yield}
  // House sized, then bigger than houses.
  const mid=home?[[.72,-3.2,1.25,.52,1,'clock',{n:210,lamp:2}],[-2.15,-3.5,1.55,.66,1,'clock',{n:210,lamp:5}],[2.35,-3.0,.80,.46,1,'clock',{n:200}],[-.28,-4.6,.72,.44,1,'clock',{n:190,loss:.3,lamp:7}],[-1.35,-3.0,.36,.33,1,'clock',{n:180,loss:.2}],[1.75,-4.4,1.9,.62,1,'clock',{n:200,lamp:9}]]:
    [[-.10,-3.4,.98,.50,1,'clock',{n:210,lamp:2}],[2.05,-3.1,1.50,.64,1,'clock',{n:210,lamp:5}],[-2.35,-3.2,.95,.46,1,'clock',{n:200,loss:.15}],[.95,-4.5,.60,.42,1,'clock',{n:190,loss:.35,lamp:8}],[1.35,-2.5,.35,.24,1,'clock',{n:180,loss:.2}],[-1.75,-4.6,1.75,.60,1,'clock',{n:200,lamp:4}]];
  for(const [i,a] of mid.entries()){tree(...a);if(i%3===2)yield}
  const far=home?[[-1.35,-7.6,2.15,1.25],[2.9,-7.0,2.6,1.15],[.95,-9.4,1.45,.95],[-4.4,-7.4,2.9,1.35],[-3.1,-10.4,1.75,1.15],[3.6,-10.8,2.0,1.3],[-.3,-11.6,1.20,.85],[5.6,-8.2,2.2,1.2]]:
    [[1.75,-7.4,2.25,1.30],[-2.6,-7.2,2.45,1.15],[-.75,-9.6,1.50,1.0],[4.3,-7.6,2.8,1.3],[3.3,-10.6,1.7,1.15],[-4.1,-10.2,2.1,1.3],[.6,-11.8,1.15,.8],[-5.6,-8.0,2.2,1.2]];
  far.forEach(([X,z,top,r],i)=>tree(X,z,top,r,2,'clock',{n:170,lamp:i%3?0:3+i,loss:i===2?.3:0,leaves:2,spread:.22}));
  for(let i=0;i<14;i++){
    const s=i%2?1:-1,z=-5.4-i*.45,X=s*(.8+.55*i*rand()+rand()*2.2);
    tree(X,z,.55+rand()*.9,.30+.26*rand(),2,i%5===2?'sun':'clock',{head:1,n:170,loss:i%4===1?.3:0,leaves:2,spread:.3});
  }
  yield;
  // Great leaves frame the sides and rise out of the shade.
  for(const [X,z,reach,top,w,s] of home?[[-1.30,-.55,.50,.52,.13,.2],[1.42,-.60,-.42,.42,.12,.6],[-.62,-1.0,-.42,.10,.11,.8],[1.05,-1.15,.5,.46,.13,.4],[.05,-1.2,-.34,-.05,.10,.3]]:
    [[1.35,-.62,-.44,.50,.13,.2],[-1.36,-.66,.34,.46,.12,.6],[.95,-1.2,.45,.36,.12,.8],[-.25,-1.3,-.4,.30,.12,.4],[.72,-.45,-.20,-.14,.09,.3]])
    toothed(g,[V(X,low-.02,z-.10),V(X+reach*.08,low+(top-low)*.62,z-.10),V(X+reach*.45,top,z-.02),V(X+reach,top-.16*abs(reach)-.05,z+.10)],w,s,0);
  // The ground, closed down to the floor where the glass cuts it.
  g.tag=MEAD;
  g.grid(60,36,(u,v,i,j)=>{
    // Fine in the middle, and far out to both sides: nobody sees it end.
    const d=14.2*v**1.9,s=2*u-1,X=s*(2.6+d*1.5)+s**3*(5+d*.9),z=-d;
    g.raw(X,j?ground(X,z):low-.01,z-.001,1,ease((Math.hypot(X-x,z+.45)-.15)/.5),0);
  },false);
  const list=[];
  const scatter=(count,d0,d1,power,h0,h1,lod)=>{
    for(let i=0;i<count;i++){
      const d=d0+(d1-d0)*((i+rand())/count)**power,X=(rand()*2-1)*(1.25+d*.98);
      const drift=sin(X*1.9+d*1.3)+sin(X*.8-d*2.1+2)+.8*sin(X*4.1+d*3.3);
      if(drift<-1.6+rand()*.8&&d<5)continue;
      // Nothing small may grow up through the path or the house.
      if(abs(X-x+.08)<.36&&d<1.0)continue;
      list.push([X,-d,(h0+(h1-h0)*rand())*(1+.06*drift),lod]);
    }
  };
  scatter(30,.10,.95,1,.20,.42,1);
  scatter(66,.85,2.3,1,.26,.52,1);
  scatter(70,2.1,3.4,1,.30,.54,1);
  scatter(105,3.3,4.7,1,.30,.55,2);
  scatter(560,4.4,13.9,1.2,.34,.62,3);
  // The slopes to either side, for anyone leaning in from an angle.
  for(let i=0;i<170;i++){
    const d=.9+7*(i/170);
    list.push([(i%2?1:-1)*(1.3+d*.98+rand()*(1.2+d*.7)),-d,.34+.3*rand(),d<3.5?2:3]);
  }
  for(let i=0;i<64;i++)list.push([(i%2?1:-1)*(2.6+3.6*rand()+i*.03),-.5-4.5*i/64,.36+.34*rand(),3]);
  list.sort((a,b)=>b[1]-a[1]);
  for(const [i,[X,z,h,lod]] of list.entries()){
    if(i%90===89)yield;
    small(g,clocks,X,ground(X,z)-.02,z,h,lod,rand());
  }
  const essential=g.index.length;
  for(let i=0;i<460;i++){
    if(i%230===0)yield;
    const d=.04+3.6*(i/460)**1.15,X=(rand()*2-1)*(1.15+d*.9);
    tuft(g,X,ground(X,-d)-.01,-d,.09+.20*rand()**1.4,rand());
  }
  return essential;
}

// ------------------------------------------------------------ the two homes
// The way out: an old flower stalk has keeled over and lies across the
// leaves, as hollow as they all are. Its torn end has curled into ribbons.
export function hollowStalk(g,x,low){
  const line=curve([V(x,.112,-.728),V(x+.005,.112,-1.00),V(x+.05,.105,-1.35),V(x+.20,.06,-1.85),V(x+.48,-.06,-2.45),V(x+.85,-.28,-3.05)],40);
  const R=t=>.136+.012*ease(1-t*9)-.02*t;
  const ring=(k,a,r)=>{
    const d=line[min(40,k+1)].clone().sub(line[max(0,k-1)]).normalize(),s=V(-d.z,0,d.x).normalize(),u=V().crossVectors(s,d).normalize();
    if(u.y<0)u.negate();
    return line[k].clone().addScaledVector(s,r*sin(a)).addScaledVector(u,r*cos(a));
  };
  g.tag=STALK;
  g.grid(30,40,(u,t,i,j)=>{const p=ring(j,u*TAU,R(t)*(1+.014*cos(u*TAU*10)));g.raw(p.x,p.y,p.z,round(u),.45+.5*t,.37)});
  g.tag=TUBE;
  g.grid(26,40,(u,t,i,j)=>{const p=ring(j,u*TAU,R(j/40)-.014);g.raw(p.x,p.y,p.z,round(u),t,0)});
  g.grid(30,2,(u,t)=>{const p=ring(0,u*TAU,R(0)-.014+.015*t);p.z+=.005*sin(t*PI);g.raw(p.x,p.y,p.z,round(u),0,1)});
  // Torn ribbons roll back on themselves, as dandelion stalks do in water.
  for(const [a0,w,turns,r0] of [[-2.15,.24,1.9,.034],[-1.62,.25,2.3,.042],[-1.08,.24,1.8,.050],[-.55,.25,2.4,.040],[-.03,.24,2.0,.052],[.50,.25,2.5,.038],[1.04,.25,1.9,.048],[1.58,.24,2.3,.040],[2.12,.24,1.8,.034]]){
    g.grid(4,38,(u,t)=>{
      const a=a0+(2*u-1)*w*(1-.80*t**1.4),s=t*turns*TAU,r=r0*(1-.70*t);
      // Out along the stalk's own line, then round and back over the rim.
      const go=r0*sin(min(s,PI/2))*(s<PI/2?1:0)+(s>=PI/2?r0-(r0-r)+(-r+r*sin(s)):0);
      const up=s<PI/2?r0*(1-cos(s)):r0-r*cos(s);
      const p=ring(0,a+.55*t*(a0>0?1:-1),R(0)-.004+up*1.05);
      g.tag=TUBE;g.raw(p.x,p.y,min(p.z+go+.002,-.655),abs(a)/PI,t,2);
    },false);
  }
  // Leaves it came down on, and one that leans over the way out.
  rest(g,x-.10,-.30,low,.17);
  toothed(g,[V(x+.50,low,-1.55),V(x+.40,low*.4,-1.42),V(x+.12,-.10,-1.25),V(x-.32,-.16,-1.10)],.13,.41,0);
  toothed(g,[V(x+.55,low,-1.35),V(x+.52,.10,-1.36),V(x+.36,.44,-1.20),V(x+.02,.43,-.98)],.105,.77,0);
  toothed(g,[V(x-.30,low,-1.45),V(x-.33,.0,-1.45),V(x-.28,.36,-1.34),V(x-.06,.50,-1.16)],.085,.13,0);
}

// The way home: one great bud on a short stalk. The travellers live between
// its scales, and every arrival lets the flower on top open a little more.
const shape=[[-.52,.045],[-.50,.085],[-.45,.165],[-.37,.245],[-.27,.310],[-.14,.358],[-.012,.376],[.10,.368],[.20,.338],[.30,.288],[.38,.232],[.45,.180]];
const girth=profile(shape),gap=opening(2.0,.72);
export function budHome(g,clocks,x,low){
  const rows=[-.52,-.50,-.45,-.37,-.27,-.14,-.05,-.013,...arch,.225,.26,.30,.34,.38,.42,.45];
  const skin=(a,y,out=0)=>{const R=girth(y)+out;return V(x+R*sin(a),y,CORE+R*cos(a))};
  g.tag=BUD;
  g.grid(64,rows.length-1,(u,v,i,j)=>{
    const y=rows[j],cut=Math.asin(min(.9,gap(y)*1.10/girth(y))),p=skin(cut+u*(TAU-2*cut),y);
    g.raw(p.x,p.y,p.z,u*.999,(y+.52)/.97,0);
  },false);
  // Loose scales stand off round the door and hold the petals at the top.
  const scale=(a,y0,y1,w,off,key)=>g.grid(4,9,(u,t)=>{
    const s=2*u-1,y=y0+(y1-y0)*t,half=w*max(0,1-t**2.2)**.7*(.75+.25*sin(PI*min(1,t*1.6)));
    const p=skin(a+s*half/max(.12,girth(min(y,.45))),min(y,.45),-.008+.014*ease(t*3)+off*t*t*(1+.5*t)-.010*s*s);p.y=y;
    if(p.z>-.006)p.z=-.006;
    g.raw(p.x,p.y,p.z,(key+.5+.48*s)/13,.40+.19*t,0);
  },false);
  for(let i=0;i<13;i++)scale((i+.5)*TAU/13,.26,.50+.03*sin(i*5),.066,.050,i);
  for(const s of [-1,1]){scale(s*.40,-.02,.30,.060,.022,3);scale(s*.68,-.10,.24,.080,.026,5)}
  // The outermost ones have let go and curl right down.
  for(let i=0;i<11;i++){
    const a=(i+.5)*TAU/11+.28,facing=cos(a)>.55;
    g.tag=LEAF;
    const c=V(sin(a),0,cos(a)),q=(r,y)=>{const p=V(x+c.x*r,y,CORE+c.z*r);p.z=min(p.z,-.012);return p};
    if(!facing)toothless(g,[q(.28,-.33),q(.46,-.30),q(.56,-.43),q(.53,-.60)],.062,i/11);
  }
  porch(g,clocks,x);
  // The flower. The shader arranges its petals, see CROWN in meadow-light.js.
  const layers=6;
  for(let j=0;j<layers;j++){
    const lay=j/(layers-1),n=Math.round(60*(1-.55*lay));
    for(let i=0;i<n;i++){
      const key=fract(j*.377+i*.618),b=TAU*(i+.5*(j%2)+.25*key)/n;
      g.grid(2,6,(u,t)=>{g.tag=BLOOM+.9*(lay-.5);g.raw(2*u-1,t,lay-40,b,key,t)},false);
    }
  }
  rest(g,x-.20,-.17,low,.61);
  stalk(g,[V(x,-.48,CORE),V(x+.01,min(-.53,low*.6),CORE-.01),V(x+.04,low-.05,CORE-.04)],[.066,.050,.064],14,8,.3);
  for(const [points,w,s] of [
    [[V(x+.05,low,CORE),V(x+.28,low*.45,-.42),V(x+.58,low*.32,-.34),V(x+.86,low*.62,-.26)],.115,.13],
    [[V(x,low,CORE),V(x-.26,low*.50,-.46),V(x-.56,low*.38,-.40),V(x-.84,low*.70,-.30)],.115,.47],
    [[V(x+.02,low,CORE-.1),V(x+.22,low*.40,-.90),V(x+.52,low*.10,-1.15),V(x+.86,low*.30,-1.3)],.13,.69],
    [[V(x,low,CORE-.1),V(x-.20,low*.40,-.88),V(x-.46,low*.16,-1.10),V(x-.80,low*.35,-1.2)],.12,.88]])toothed(g,points,w,s,0);
}
// A plain pointed scale along a path.
function toothless(g,points,width,seed){
  const path=curve(points,10),d=V(),side=V();
  g.grid(4,10,(u,t,i,j)=>{
    if(!i){d.subVectors(path[min(j+1,10)],path[max(0,j-1)]).normalize();side.crossVectors(d,V(0,1,0)).normalize()}
    const s=2*u-1,w=width*max(0,1-t**1.8)**.8,p=path[j];
    g.raw(p.x+side.x*w*s,p.y-.18*w*s*s,p.z+side.z*w*s,u,t,seed);
  },false);
}
// Round the door: two young stalks wound together, and a thin lip inside them.
// Tiny clocks stand along the top, and one more lights up for each arrival.
function porch(g,clocks,x){
  const line=hoop(x,1.13,.010);
  for(const k of [0,1]){
    const from=g.colors.length,n=line.length;
    g.tag=STALK;
    g.cord(line.map((p,i)=>{
      const a=i*.50+k*PI,out=V(p.x-x,max(0,p.y-.05),0).normalize();
      return p.clone().addScaledVector(out,.0062*sin(a)).add(V(0,0,.0062*cos(a)));
    }),line.map(()=>.0088),0xffffff,8);
    g.numbers(from,(_,q)=>{const s=q-from/3;return [round(s%8/8),.60-.5*abs(Math.floor(s/8)/n-.5)*2,.2+.5*k]});
  }
  const lip=hoop(x,1.01,.008),from=g.colors.length;
  g.cord(lip,lip.map(()=>.0042),0xffffff,7);
  g.numbers(from,()=>[.2,.9,.4]);
  const row=hoop(x,1.36,.034);
  for(let i=0;i<9;i++){
    const k=6+i*4,foot=line[k],p=row[k].clone().add(V(0,.006*sin(i*2.1),.004*cos(i*1.7))),r=.0150+.0025*sin(i*2.6);
    stalk(g,[foot,foot.clone().lerp(p,.5).add(V(0,0,.006)),p],[.0022,.0017,.0013],5,5,.3+.05*i);
    g.tag=HEART;const at=g.colors.length;
    g.bean(p.x,p.y,p.z,r*.2,r*.2,r*.2,0xffffff,6,4,0);g.numbers(at,()=>[1+(i*5)%9,0,i]);
    clocks.head(p,r,{n:52,lamp:1+(i*5)%9,spin:i*1.7});
  }
  hall(g,x,HALL);
}
export function budDoor(g){
  // One pale petal, hung on its left edge at the local origin. Red: across,
  // green: how high, blue: 1 on the inside.
  const half=.090;
  g.tag=DOOR;
  for(const back of [0,1])g.grid(18,24,(u,t)=>{
    const y=-.004+(TOP+.0035)*(1-(1-t)**1.9),w=max(.0010,gap(max(0,y))*.965),s=2*u-1;
    g.raw(half+w*s,y,back?-.004:.017*(1-s*s)*(1-t**3)-.0005,s*w/.094,y/TOP,back);
  },false);
  g.tag=SHINE;g.bean(half+.060,.066,.012,.0052,.0052,.0050,0xffc060,9,6);
}

// ------------------------------------------------------- life in the meadow
export function ladybird(g){
  // She faces +Y round the origin, her back is +Z.
  const from=g.colors.length;
  g.tag=LADY;
  g.grid(18,9,(u,v)=>{
    const a=u*TAU,r=sin(v*PI/2)**.8;
    g.raw(.0265*r*sin(a),.004+.034*r*cos(a)*(cos(a)>0?.92:1.05),.004+.0235*sqrt(max(0,1-r**2.4)),0,0,0);
  });
  g.numbers(from,()=>[0,0,0]);
  g.tag=SHINE+.3;
  g.bean(0,.036,.011,.0125,.0085,.0085,0x0c080c,9,6,0);
  for(const s of [-1,1]){
    g.cord([V(s*.004,.042,.014),V(s*.010,.053,.017),V(s*.015,.058,.016)],[.0010,.0008,.0012],0x0c080c,4);
    for(let i=0;i<3;i++)g.cord([V(s*.018,.020-.018*i,.007),V(s*.031,.023-.021*i,.008),V(s*.036,.024-.024*i,-.001)],[.0019,.0015,.0009],0x0c080c,4);
  }
}
export function pollen(g,rand){
  for(let i=0;i<90;i++){
    const d=.3+3.8*rand()**1.4,X=(rand()*2-1)*(1+d*.55),y=-.55+1.7*rand()**1.2,r=(.0022+.0024*rand())*(1+.30*d);
    g.tag=DRIFT+fract(i*.618)*.97-.485;g.bean(X,y,-d,r,r,r,i%3?0xffcf58:0xfff2c8,5,3);
  }
}

// ---------------------------------------------------------------- the path
// A flower stalk, split down its length and unrolled. Inside it is smooth and
// pale, and both edges have curled up as dandelion stalks do. Every point of
// the upper side has its partner underneath, so the cut front shows the curl.
const HALF=.246;
const split=(()=>{
  const top=[],under=[];
  const belly=t=>-.0095-.0135*Math.exp(-t*t*26)-.006*(1-t*t);
  for(const t of [0,.12,.28,.46,.64,.78,.890]){top.push([t,0,0]);under.push([t,belly(t),2])}
  // The curl winds outwards, up and over, then down into itself.
  const X=.2355,turns=1.32,n=13;
  for(let i=1;i<=n;i++){
    const k=i/n,a=-PI/2+k*turns*TAU,r=.0165-.0085*k,out=r+.0034-.0012*k;
    top.push([(X+r*cos(a))/HALF,.0165+r*sin(a),.25+.75*k]);
    under.push([(X+out*cos(a))/HALF,.0165+out*sin(a),1+.5*(1-k)**3]);
  }
  const flip=list=>list.slice(1).map(([t,h,c])=>[-t,h,c]).reverse();
  return {top:[...flip(top),...top],under:[...flip(under),...under]};
})();
export function deck(g,x,start,end,sill){
  const home=start>-.5;
  const {top,under}=split,section=[...top,...[...under].reverse()],n=top.length;
  const point=(z,[t0,h])=>{
    // Indoors the curls shrink away, so nothing stands in the hall.
    const up=home?ease((z+.135)/.06):1,t=Math.sign(t0)*(min(abs(t0),.890)+max(0,abs(t0)-.890)*up);
    const front=ease((z-.2*sill)/(.8*sill)),tail=ease((-z-.45)/.3),a=abs(t);
    // The edges were torn by hand: no two places are quite as wide.
    const wave=(.0065*sin(z*13+t*2)+.003*sin(z*37+t))*(1-front)*ease((a-.86)/.06);
    const span=HALF-.020*tail,round=corner(a*span,.150,.112);
    return V(x-.114+.02*tail+t*span+Math.sign(t)*wave,h>0?h*up*(1-.62*front)*(1+.14*sin(z*23+t*2)):h*(1-.25*front),z-front*(NOSE+sill*.58*round));
  };
  const steps=max(8,Math.round((end-start)/.022));
  // Red: 0 on top, 1 along the curl, 2 underneath. Green: how far across.
  g.tag=DECK;
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*v,s=section[i],p=point(z,s);
    g.raw(p.x,p.y,min(end,max(start,p.z)),s[2],s[0],0);
  });
  if(end===sill)g.grid(n-1,4,(u,v,i,j)=>{
    const a=PI*j/4,p=point(end,top[i]),q=point(end,under[i]),k=(1-cos(a))/2;
    g.raw(p.x+(q.x-p.x)*k,p.y+(q.y-p.y)*k,min(end,p.z+(q.z-p.z)*k+NOSE*sin(a)),top[i][2]*(1-k)+under[i][2]*k,top[i][0],sin(a));
  },false);
}
// Something has to hold it up: a young stalk with its green cup spread wide.
function rest(g,x,z,low,seed){
  const p=V(x,-.030,z);
  stalk(g,[V(x+.07,low-.03,z-.10),V(x+.05,low*.62,z-.05),V(x-.01,low*.25,z),p.clone().add(V(0,-.05,0))],[.020,.016,.014,.017],10,12,seed);
  for(let i=0;i<9;i++){
    const a=i*TAU/9+seed,c=V(sin(a),0,cos(a)),q=(r,y)=>V(x+c.x*r,y,min(-.012,z+c.z*r));
    g.tag=LEAF;
    toothless(g,[q(.012,-.088),q(.040,-.062),q(.078,-.036),q(.112,-.052)],.024,seed+i/9);
  }
}

// ----------------------------------------------------------- the room's edge
// Real-size dandelions have come up along the foot of the glass.
export function foothold(g,l,w,home){
  const floor=l.floor-l.y,rand=random(home?511:247),depth=reach(l);
  const tall=X=>.050+.070*abs(X/w)**2+.024*sin(X*8+home*2)+.014*sin(X*19);
  mossBank(g,w,floor,depth,home,rand,{tall,count:20,moss:MOSS,pebble:PEBBLE,stone:0x7d7668,paint:a=>[min(1,a),0,0]});
  for(let i=0;i<11;i++){
    const X=(i/5-1)*w*.88+.10*sin(i*2.4)+(rand()-.5)*.09,z=min(depth*.5,.05+.04*rand()),h=.07+.19*rand()**1.5+.08*abs(X/w),s=rand();
    g.grid(5,3,(u,t)=>{g.tag=SPRIG+.3*t;g.vertex(X+.02*sin(s*40)*t*t+.0034*sin(u*TAU),floor+.02+h*t,z+.0034*cos(u*TAU),0x86a850,.5+.5*t)});
    // Two in flower, the others still closed.
    blossom(g,V(X+.02*sin(s*40),floor+.02+h,z),V(.3*sin(s*50),1,.55),.030+.014*rand(),{lod:1,seed:s,open:i%5===2?.9:.06});
    for(let j=0;j<3;j++){
      const a=s*9+j*2.1,len=.09+.05*rand();
      toothed(g,[V(X,floor+.015,z),V(X+.35*len*sin(a),floor+.06,z+.1*len*cos(a)),V(X+.75*len*sin(a),floor+.07,z+.2*len*cos(a)),V(X+len*sin(a),floor+.04,z+.3*len*cos(a))],.016,rand(),2);
    }
  }
  settle(g,floor,depth);
}
// A daisy chain of dandelions: the children's wreath, two stalks wound
// together right round the opening with flowers knotted in.
export function rim(g,edge,floor,rand){
  const {path,normal,strands}=twine(edge,floor),n=path.length;
  for(const [k,line] of strands.entries()){
    g.tag=LEAF;
    const from=g.colors.length;
    g.cord(line,line.map((_,i)=>.0115+.0025*sin((i%(n-1))*.9+k*2)),0xffffff,7);
    g.numbers(from,()=>[.82,.5,.3+.4*k]);
  }
  for(let i=1;i<n-1;i++){
    const p=path[i],out=normal[i];
    if(p.y<-.25)continue;
    if(i%12===6)blossom(g,V(p.x-out.x*.004,p.y-out.y*.004,.014),V(-out.x*.55,-out.y*.55+.1,1),.030+.014*rand(),{lod:1,seed:rand()});
    else if(i%2){
      const a=rand()*TAU,len=.06+.04*rand(),dx=-out.x*.4+.6*sin(a),dy=-out.y*.4+.6*cos(a);
      toothed(g,[V(p.x,p.y,.010),V(p.x+dx*len*.35,p.y+dy*len*.35,.022),V(p.x+dx*len*.7,p.y+dy*len*.7,.024),V(p.x+dx*len,p.y+dy*len-.01,.016)],.013,rand(),2);
    }
  }
}
