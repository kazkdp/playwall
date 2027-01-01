import { CatmullRomCurve3 } from 'three';
import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { cushion } from './moss.js';
import { seat,blown } from './clocks.js';
import { PETAL,STALK,LEAF,MEAD,SPRIG,MOSS,BUD,HALL,DOOR,DECK,BLOOM,TUBE,HEART,THREAD,SHINE,DRIFT,LADY,PEBBLE,CROWN } from './meadow-light.js';

const {sin,cos,PI,abs,min,max,sqrt,tanh}=Math;
const fract=x=>x-Math.floor(x);
// Raw numbers for the shader, not a colour.
function raw(g,x,y,z,a,b,c){g.pos.push(x,y,z);g.colors.push(a,b,c);g.parts.push(g.tag)}
const curve=(points,n)=>new CatmullRomCurve3(points).getPoints(n);
const along=(list,t)=>{const s=t*(list.length-1),k=min(list.length-2,Math.floor(s));return list[k]+(list[k+1]-list[k])*(s-k)};
const frame=a=>{const e=V(abs(a.y)>.9?1:0,abs(a.y)>.9?0:1,0).cross(a).normalize();return [e,V().crossVectors(a,e)]};
// Colours of a shared shape, rewritten as numbers for the shader.
function numbers(g,from,fn){for(let c=from;c<g.colors.length;c+=3){const [a,b,d]=fn(g.colors[c],c/3);g.colors[c]=a;g.colors[c+1]=b;g.colors[c+2]=d}}
function tube(g,points,radii,sides,steps,tag,paint){
  g.tag=tag;
  const from=g.colors.length;
  g.cord(curve(points,steps),Array.from({length:steps+1},(_,i)=>along(radii,i/steps)),0xffffff,sides);
  const first=from/3;
  numbers(g,from,(_,k)=>paint(((k-first)%sides)/sides,Math.floor((k-first)/sides)/steps));
}
const stalk=(g,points,radii,sides,steps,seed)=>tube(g,points,radii,sides,steps,STALK,(u,t)=>[u,t,seed]);

// ------------------------------------------------------------ the one flower
// Strap petals in rings. Every ring stands steeper than the one outside it.
// `open` runs from a shaving brush to a full sun.
export function blossom(g,p,axis,size,{lod=0,seed=.5,open=1}={}){
  const a=axis.clone().normalize(),[e,f]=frame(a),q=V();
  const place=(r,h,b)=>q.copy(p).addScaledVector(a,h*size).addScaledVector(e,r*size*sin(b)).addScaledVector(f,r*size*cos(b));
  if(lod>1){
    // Far away a dome with a ragged rim is enough.
    g.tag=PETAL;
    const n=lod>2?8:12,rows=lod>2?[[1,.04],[.50,.52]]:[[.16,-.30],[.55,-.06],[1,.06],[.84,.38],[.46,.60],[0,.66]];
    g.grid(n,rows.length-1,(u,v,i,j)=>{
      // Every other point reaches out, and carries a lighter stripe.
      g.tag=PETAL+(i%2?.4:0);
      const [r,h]=rows[j],s=place(r*(r>.8?(i%2?1.14:.80):1),h,u*TAU+seed*9);
      raw(g,s.x,s.y,s.z,lod>2?[1,.62][j]:[-.4,.35,1,.9,.7,.5][j],lod>2?j:max(0,j-2)/3,seed);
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
        raw(g,o.x+(e.x*cos(b)-f.x*sin(b))*s*half*size,o.y+(e.y*cos(b)-f.y*sin(b))*s*half*size,o.z+(e.z*cos(b)-f.z*sin(b))*s*half*size,t,lay,seed);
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
// A lion's tooth leaf along a path. The teeth point back to the root, the
// last lobe is the largest.
export function toothed(g,points,width,seed,lod=0,tag=LEAF){
  const teeth=[11,8,5][lod],rows=teeth*2,cols=[6,4,2][lod],path=curve(points,rows*2),d=V(),up=V(),p=V();
  // Flat across its own course, with a little roll. It never flips over.
  const end=points[points.length-1],side=V(points[0].z-end.z,.25*sin(seed*20)*points[0].distanceTo(end),end.x-points[0].x).normalize();
  g.tag=tag;
  g.grid(cols,rows,(u,t,i,j)=>{
    if(!i){
      const k=j*2;
      d.subVectors(path[min(k+1,rows*2)],path[max(0,k-1)]).normalize();
      up.crossVectors(d,side).normalize();if(up.y<0)up.negate();
    }
    const s=2*u-1,tip=ease((t-.72)/.14),shape=(.34+.66*ease(t*1.35))*(1-ease((t-.88)/.12)**2)*(1-.25*fract(seed*9+j*.31));
    const tooth=j%2?1:.46+.46*tip,w=width*shape*tooth+.004;
    p.copy(path[j*2]).addScaledVector(d,j%2?-s*s*width*.38*(1-tip*.7):0);
    const fold=.34*w*abs(s)-.34*w*s*s;
    raw(g,p.x+side.x*w*s+up.x*fold,p.y+side.y*w*s+up.y*fold,p.z+side.z*w*s+up.z*fold,u,t,fract(seed));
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
  numbers(g,from,()=>[lamp,loss,spin]);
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
      for(const [t,m] of [[a,-1],[a,1],[b,1],[b,-1]])raw(g,p.x+(q.x*t+s.x*w*m)*R,p.y+q.y*t*R,p.z+(q.z*t+s.z*w*m)*R,t,lamp,0);
      g.index.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
}

// ----------------------------------------------------------- the lie of the land
// The meadow begins on the real floor and climbs slowly to the skyline, so
// the far side is always turned towards the player.
export const land=low=>(X,z)=>{
  const d=max(0,-z),wide=abs(X);
  const roll=.10*sin(X*.75+d*.5)+.06*sin(X*1.7-d*1.1)+.03*sin(X*3.1+d*2.3);
  return low+.035+(.16-low)*ease((d-2.6)/12)**.85+roll*ease(d/2.5)*(.6+ease((d-5)/8))
    +.45*ease((wide-1.5-d*.5)/4)*ease((d-1)/3);
};

const golds=[0xffb400,0xffc91a,0xffa600];
// A whole small dandelion, in flower or in seed.
function small(g,clocks,x,y,z,h,lod,seed){
  const r=h*(.12+.05*fract(seed*5)),a=seed*40,bow=h*.16,top=V(x+bow*sin(a),y+h,z+bow*cos(a));
  const white=fract(seed*11.3)<(lod>2?.20:.30);
  g.grid(3,lod>1?1:3,(u,t)=>{
    const k=h*(lod>1?.016:.012);g.tag=SPRIG+.36*t;
    g.vertex(x+bow*sin(a)*t*t+k*sin(u*TAU),y+h*t,z+bow*cos(a)*t*t+k*cos(u*TAU),lod>1?0x5d8f3a:0x86a850,.5+.5*t);
  });
  if(white){clocks.head(top,r*1.25,{n:lod>1?70:110,spin:a});return}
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
export function plants(g,clocks,home,x,low,hero,rand){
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
  const near=home?[[.98,-.62,.74,.155,0,'clock',{n:150,loss:.42}],[-1.06,-.78,.26,.17,0,'sun',{}],[1.13,-.50,.20,.13,1,'sun',{}],[-.46,-.62,-.16,.13,0,'sun',{leaves:4}],[-.50,-1.5,.18,.16,1,'sun',{}],[1.30,-1.5,1.22,.30,1,'clock',{n:190,lamp:4}]]:
    [[.66,-.78,.16,.155,0,'sun',{}],[1.05,-.95,.80,.20,0,'clock',{n:160,loss:.38}],[-.90,-.42,.02,.13,0,'sun',{}],[-.58,-.60,-.20,.12,1,'sun',{leaves:4}],[.62,-1.55,1.18,.25,1,'clock',{n:180,lamp:3}],[-1.15,-.62,.62,.07,1,'bud',{}]];
  for(const a of near)tree(...a);
  // House sized, then bigger than houses.
  const mid=home?[[.72,-3.2,1.25,.52,1,'clock',{n:210,lamp:2}],[-2.15,-3.5,1.55,.66,1,'clock',{n:210,lamp:5}],[2.35,-3.0,.72,.42,1,'sun',{head:1}],[-.28,-4.6,.72,.44,1,'clock',{n:190,loss:.3,lamp:7}],[-1.35,-3.0,.30,.30,1,'sun',{head:1}],[1.75,-4.4,1.9,.62,1,'clock',{n:200,lamp:9}]]:
    [[-.10,-3.4,.98,.50,1,'clock',{n:210,lamp:2}],[2.05,-3.1,1.50,.64,1,'clock',{n:210,lamp:5}],[-2.35,-3.2,.90,.40,1,'sun',{head:1}],[.95,-4.5,.60,.42,1,'clock',{n:190,loss:.35,lamp:8}],[1.15,-2.5,.25,.27,1,'sun',{head:1}],[-1.75,-4.6,1.75,.60,1,'clock',{n:200,lamp:4}]];
  for(const a of mid)tree(...a);
  const far=home?[[-1.35,-7.6,2.15,1.25],[2.9,-7.0,2.6,1.15],[.95,-9.4,1.45,.95],[-4.4,-7.4,2.9,1.35],[-3.1,-10.4,1.75,1.15],[3.6,-10.8,2.0,1.3],[-.3,-11.6,1.20,.85],[5.6,-8.2,2.2,1.2]]:
    [[1.75,-7.4,2.25,1.30],[-2.6,-7.2,2.45,1.15],[-.75,-9.6,1.50,1.0],[4.3,-7.6,2.8,1.3],[3.3,-10.6,1.7,1.15],[-4.1,-10.2,2.1,1.3],[.6,-11.8,1.15,.8],[-5.6,-8.0,2.2,1.2]];
  far.forEach(([X,z,top,r],i)=>tree(X,z,top,r,2,'clock',{n:170,lamp:i%3?0:3+i,loss:i===2?.3:0,leaves:2,spread:.22}));
  for(let i=0;i<14;i++){
    const s=i%2?1:-1,z=-5.4-i*.45,X=s*(.8+.55*i*rand()+rand()*2.2);
    tree(X,z,.55+rand()*.8,.30+.22*rand(),2,'sun',{head:1,leaves:2,spread:.3});
  }
  // Great leaves frame the sides and rise out of the shade.
  for(const [X,z,reach,top,w,s] of home?[[-1.30,-.55,.50,.52,.13,.2],[1.42,-.60,-.42,.42,.12,.6],[-.62,-1.0,-.42,.10,.11,.8],[1.05,-1.15,.5,.46,.13,.4],[.05,-1.2,-.34,-.05,.10,.3]]:
    [[1.35,-.62,-.44,.50,.13,.2],[-1.36,-.66,.34,.46,.12,.6],[.95,-1.2,.45,.36,.12,.8],[-.25,-1.3,-.4,.30,.12,.4],[.72,-.45,-.20,-.14,.09,.3]])
    toothed(g,[V(X,low-.02,z-.10),V(X+reach*.08,low+(top-low)*.62,z-.10),V(X+reach*.45,top,z-.02),V(X+reach,top-.16*abs(reach)-.05,z+.10)],w,s,0);
  // The ground, closed down to the floor where the glass cuts it.
  g.tag=MEAD;
  g.grid(54,36,(u,v,i,j)=>{
    const d=14.2*v**1.9,X=(2*u-1)*(3.6+d*1.9),z=-d;
    raw(g,X,j?ground(X,z):low-.01,z-.001,1,ease((Math.hypot(X-x,z+.45)-.15)/.5),0);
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
  scatter(34,.10,.95,1,.20,.42,1);
  scatter(80,.85,2.3,1,.26,.52,1);
  scatter(80,2.1,3.4,1,.30,.54,1);
  scatter(120,3.3,4.7,1,.30,.55,2);
  scatter(760,4.4,13.9,1.2,.34,.62,3);
  // The slopes to either side, for anyone leaning in from an angle.
  for(let i=0;i<170;i++){
    const d=.9+7*(i/170);
    list.push([(i%2?1:-1)*(1.3+d*.98+rand()*(1.2+d*.7)),-d,.34+.3*rand(),d<3.5?2:3]);
  }
  list.sort((a,b)=>b[1]-a[1]);
  for(const [X,z,h,lod] of list)small(g,clocks,X,ground(X,z)-.02,z,h,lod,rand());
  const essential=g.index.length;
  for(let i=0;i<460;i++){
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
  g.grid(30,40,(u,t,i,j)=>{const p=ring(j,u*TAU,R(t)*(1+.014*cos(u*TAU*10)));raw(g,p.x,p.y,p.z,u,.45+.5*t,.37)});
  g.tag=TUBE;
  g.grid(26,40,(u,t,i,j)=>{const p=ring(j,u*TAU,R(j/40)-.014);raw(g,p.x,p.y,p.z,u,t,0)});
  g.grid(30,2,(u,t)=>{const p=ring(0,u*TAU,R(0)-.014+.015*t);p.z+=.005*sin(t*PI);raw(g,p.x,p.y,p.z,u,0,1)});
  // Torn ribbons roll back on themselves, as dandelion stalks do in water.
  for(const [a0,w,turns,r0,len] of [[-2.05,.34,1.5,.060,.13],[-1.25,.30,1.9,.050,.10],[-.55,.26,1.4,.058,.13],[.20,.30,2.1,.046,.09],[.95,.30,1.5,.058,.14],[1.75,.34,1.8,.055,.11]]){
    g.grid(3,26,(u,t)=>{
      const a=a0+(2*u-1)*w*(1-.45*t),s=t*turns*TAU,r=r0*(1-.58*t);
      // Out along the stalk's own line, then round and back over the rim.
      const go=r0*sin(min(s,PI/2))*(s<PI/2?1:0)+(s>=PI/2?r0-(r0-r)+(-r+r*sin(s)):0);
      const up=s<PI/2?r0*(1-cos(s)):r0-r*cos(s);
      const p=ring(0,a+.55*t*(a0>0?1:-1),R(0)-.004+up*1.05);
      g.tag=TUBE;raw(g,p.x,p.y,min(p.z+go+.002,-.655),a/TAU,.1*t,1);
    },false);
  }
  // Leaves it came down on, and one that leans over the way out.
  toothed(g,[V(x+.50,low,-1.55),V(x+.40,low*.4,-1.42),V(x+.12,-.10,-1.25),V(x-.32,-.16,-1.10)],.13,.41,0);
  toothed(g,[V(x+.55,low,-1.35),V(x+.52,.10,-1.36),V(x+.36,.44,-1.20),V(x+.02,.43,-.98)],.105,.77,0);
  toothed(g,[V(x-.30,low,-1.45),V(x-.33,.0,-1.45),V(x-.28,.36,-1.34),V(x-.06,.50,-1.16)],.085,.13,0);
}

// The way home: one great bud on a short stalk. The travellers live between
// its scales, and every arrival lets the flower on top open a little more.
const shape=[[-.52,.045],[-.50,.085],[-.45,.165],[-.37,.245],[-.27,.310],[-.14,.358],[-.012,.376],[.10,.368],[.20,.338],[.30,.288],[.38,.232],[.45,.180]];
const girth=y=>{
  let i=0;while(i<shape.length-2&&shape[i+1][0]<y)i++;
  const [a,r0]=shape[i],[b,r1]=shape[i+1],t=min(1,max(0,(y-a)/(b-a))),w=b-a;
  const s0=i?(r1-shape[i-1][1])/(b-shape[i-1][0]):(r1-r0)/w,s1=i<shape.length-2?(shape[i+2][1]-r0)/(shape[i+2][0]-a):(r1-r0)/w;
  return (2*t**3-3*t*t+1)*r0+(t**3-2*t*t+t)*w*s0+(3*t*t-2*t**3)*r1+(t**3-t*t)*w*s1;
};
const ZC=-.462,TOP=.196;
// Half the width of the opening between the scales.
const gap=y=>y<-.012||y>=TOP?0:.094*max(0,1-(max(0,y)/TOP)**2.0)**.72;
const arch=Array.from({length:15},(_,i)=>{const t=i/14;return -.012+(TOP+.012)*(1-(1-t)**1.6)});
export function budHome(g,x,low){
  const rows=[-.52,-.50,-.45,-.37,-.27,-.14,-.05,-.013,...arch,.225,.26,.30,.34,.38,.42,.45];
  const skin=(a,y,out=0)=>{const R=girth(y)+out;return V(x+R*sin(a),y,ZC+R*cos(a))};
  g.tag=BUD;
  g.grid(64,rows.length-1,(u,v,i,j)=>{
    const y=rows[j],cut=Math.asin(min(.9,gap(y)*1.10/girth(y))),p=skin(cut+u*(TAU-2*cut),y);
    raw(g,p.x,p.y,p.z,u*.999,(y+.52)/.97,0);
  },false);
  // Loose scales stand off round the door and hold the petals at the top.
  const scale=(a,y0,y1,w,off,key)=>g.grid(4,9,(u,t)=>{
    const s=2*u-1,y=y0+(y1-y0)*t,half=w*max(0,1-t**2.2)**.7*(.75+.25*sin(PI*min(1,t*1.6)));
    const p=skin(a+s*half/max(.12,girth(min(y,.45))),min(y,.45),-.008+.014*ease(t*3)+off*t*t*(1+.5*t)-.010*s*s);p.y=y;
    if(p.z>-.006)p.z=-.006;
    raw(g,p.x,p.y,p.z,(key+.5+.48*s)/13,.40+.19*t,0);
  },false);
  for(let i=0;i<13;i++)scale((i+.5)*TAU/13,.26,.50+.03*sin(i*5),.066,.050,i);
  for(const s of [-1,1]){scale(s*.40,-.02,.30,.060,.022,3);scale(s*.68,-.10,.24,.080,.026,5)}
  // The outermost ones have let go and curl right down.
  for(let i=0;i<11;i++){
    const a=(i+.5)*TAU/11+.28,facing=cos(a)>.55;
    g.tag=LEAF;
    const c=V(sin(a),0,cos(a)),q=(r,y)=>{const p=V(x+c.x*r,y,ZC+c.z*r);p.z=min(p.z,-.012);return p};
    if(!facing)toothless(g,[q(.28,-.33),q(.46,-.30),q(.56,-.43),q(.53,-.60)],.062,i/11);
  }
  // The rolled lip of the door and the lamplit hall behind it.
  const ring=[V(x-gap(-.012),-.012,0),...arch.slice(1).map(y=>V(x-gap(y),y,0)),...arch.slice(1,-1).reverse().map(y=>V(x+gap(y),y,0)),V(x+gap(-.012),-.012,0)];
  for(const p of ring)p.z=-.086-.045*ease((p.y-.05)/.16);
  g.tag=LEAF;
  const from=g.colors.length,bead=ring.map(p=>V(x+(p.x-x)*1.07,p.y<0?p.y:p.y*1.03,p.z));
  g.cord(bead,bead.map((_,i)=>.0120+.002*sin(i*1.7)),0xffffff,8);
  numbers(g,from,()=>[.8,.5,.2]);
  g.tag=HALL;
  const k=[1.08,1.04,1.24,1.30,1.22,.52,0],d=[0,.03,.06,.13,.19,.205,.206];
  g.grid(ring.length,6,(u,v,i,j)=>{
    const p=ring[i],q=k[j],z=j<2?p.z-d[j]:-.086-d[j];
    raw(g,x+(p.x-x)*q,max(-.012,.08+(p.y-.08)*q),z,d[j],0,0);
  });
  // The flower. The shader arranges its petals, see CROWN in meadow-light.js.
  const layers=6;
  for(let j=0;j<layers;j++){
    const lay=j/(layers-1),n=Math.round(50*(1-.55*lay));
    for(let i=0;i<n;i++){
      const key=fract(j*.377+i*.618),b=TAU*(i+.5*(j%2)+.25*key)/n;
      g.grid(2,6,(u,t)=>{g.tag=BLOOM+.9*(lay-.5);raw(g,2*u-1,t,lay-40,b,key,t)},false);
    }
  }
  stalk(g,[V(x,-.48,ZC),V(x+.01,min(-.53,low*.6),ZC-.01),V(x+.04,low-.05,ZC-.04)],[.066,.050,.064],14,8,.3);
  for(const [points,w,s] of [
    [[V(x+.05,low,ZC),V(x+.28,low*.45,-.42),V(x+.58,low*.32,-.34),V(x+.86,low*.62,-.26)],.115,.13],
    [[V(x,low,ZC),V(x-.26,low*.50,-.46),V(x-.56,low*.38,-.40),V(x-.84,low*.70,-.30)],.115,.47],
    [[V(x+.02,low,ZC-.1),V(x+.22,low*.40,-.90),V(x+.52,low*.10,-1.15),V(x+.86,low*.30,-1.3)],.13,.69],
    [[V(x,low,ZC-.1),V(x-.20,low*.40,-.88),V(x-.46,low*.16,-1.10),V(x-.80,low*.35,-1.2)],.12,.88]])toothed(g,points,w,s,0);
}
// A plain pointed scale along a path.
function toothless(g,points,width,seed){
  const path=curve(points,10),d=V(),side=V();
  g.grid(4,10,(u,t,i,j)=>{
    if(!i){d.subVectors(path[min(j+1,10)],path[max(0,j-1)]).normalize();side.crossVectors(d,V(0,1,0)).normalize()}
    const s=2*u-1,w=width*max(0,1-t**1.8)**.8,p=path[j];
    raw(g,p.x+side.x*w*s,p.y-.18*w*s*s,p.z+side.z*w*s,u,t,seed);
  },false);
}
export function budDoor(g){
  // One more scale, hung on its left edge at the local origin.
  const half=.090;
  g.tag=DOOR;
  for(const back of [0,1])g.grid(14,16,(u,t)=>{
    const y=-.004+(TOP-.006)*t,w=max(.0015,gap(y)*.955),s=2*u-1;
    raw(g,half+w*s,y,back?-.004:.016*(1-s*s)*(1-t**3)-.0005,(6.5+.47*s)/13,.41+.16*t,0);
  },false);
  g.tag=SHINE;g.bean(half+.050,.072,.014,.0065,.0065,.0060,0xffc060,8,5);
}

// ------------------------------------------------------- life in the meadow
export function ladybird(g){
  // She faces +Y round the origin, her back is +Z.
  const from=g.colors.length;
  g.tag=LADY;
  g.grid(18,9,(u,v)=>{
    const a=u*TAU,r=sin(v*PI/2)**.8;
    raw(g,.0265*r*sin(a),.004+.034*r*cos(a)*(cos(a)>0?.92:1.05),.004+.0235*sqrt(max(0,1-r**2.4)),0,0,0);
  });
  numbers(g,from,()=>[0,0,0]);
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
// One leaf lies across as a gangway. Its walking line is exactly flat, the
// teeth hang off either side. Both halves share every point at the glass.
export function deck(g,x,start,end,sill){
  const top=[[-1.5,-.030],[-1.22,-.004],[-1.0,.012],[-.955,.008],[-.92,0],[-.6,0],[-.3,0],[0,0],[.3,0],[.6,0],[.92,0],[.955,.008],[1.0,.012],[1.22,-.004],[1.5,-.030]];
  const section=[...top,[1.0,-.014],[.5,-.018],[.16,-.030],[0,-.052],[-.16,-.030],[-.5,-.018],[-1.0,-.014]];
  const steps=max(8,Math.round((end-start)/.022)),nose=.004;
  const point=(z,[t,h])=>{
    const front=ease((z-.2*sill)/(.8*sill)),tail=ease((-z-.45)/.3);
    // Saw teeth, pointing back along the leaf.
    const saw=fract(z/.118+(t>0?.4:0)+20),tooth=(1-saw)**.8*(1-front);
    const body=.206-.020*tail,extra=abs(t)>1.01?(abs(t)-1)*2*.065*tooth:0,round=1-sqrt(max(0,1-min(1,max(0,(abs(t)*body-.120)/.13))**2));
    const span=min(abs(t),1)*body+extra;
    return V(x-.114+.02*tail+Math.sign(t)*span,h*(abs(t)>1.01?tooth+.15:1)*(h>0?1-front:1-.3*front),z-front*(nose+sill*.55*round));
  };
  g.tag=DECK;
  const across=t=>.5+.5*max(-1,min(1,t/1.3));
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*v,p=point(z,section[i]);
    raw(g,p.x,p.y,min(end,max(start,p.z)),across(section[i][0]),(z+.9)/1.1,.3);
  });
  if(end===sill)g.grid(top.length-1,4,(u,v,i,j)=>{
    const p=point(end,top[i]),low=point(end,section[section.length-1-Math.round(i*6/(top.length-1))]).y,a=PI*j/4;
    raw(g,p.x,p.y+(low-p.y)*(1-cos(a))/2,p.z+nose*sin(a),across(top[i][0]),1,.3);
  },false);
}

// ----------------------------------------------------------- the room's edge
// Real-size dandelions have come up along the foot of the glass.
export function foothold(g,l,w,home){
  const floor=l.floor-l.y,rand=random(home?511:247),depth=min(.185,l.sill*.86);
  const tall=X=>.050+.070*abs(X/w)**2+.024*sin(X*8+home*2)+.014*sin(X*19);
  g.tag=MOSS;
  g.grid(80,8,(u,v)=>{
    const X=(2*u-1)*w*.99,a=v*PI/2,bump=.74+.26*sin(X*11+home)*sin(X*4.3);
    raw(g,X,floor+.003+tall(X)*cos(a)**.8,.002+depth*.62*bump*sin(a),.35+.65*cos(a),0,0);
  },false);
  for(let i=0;i<20;i++){
    const X=(i/9.5-1)*w*.93+(rand()-.5)*.06,r=min(.05,depth*.30)*(.6+.7*rand());
    g.tag=i%4===2?PEBBLE:MOSS;
    if(i%4===2)g.bean(X,floor+r*.45,r+.035,r*1.3,r*.85,r,0x7d7668,10,6,.08);
    else{const from=g.colors.length;cushion(g,X,floor+.002,r*1.2+.02*rand(),r*1.5,r*1.3,r,rand()*TAU,11);numbers(g,from,a=>[min(1,a),0,0])}
  }
  for(let i=0;i<11;i++){
    const X=(i/5-1)*w*.88+(rand()-.5)*.09,z=min(depth*.5,.05+.04*rand()),h=.10+.12*rand()+.08*abs(X/w),s=rand();
    g.grid(5,3,(u,t)=>{g.tag=SPRIG+.3*t;g.vertex(X+.02*sin(s*40)*t*t+.0034*sin(u*TAU),floor+.02+h*t,z+.0034*cos(u*TAU),0x86a850,.5+.5*t)});
    blossom(g,V(X+.02*sin(s*40),floor+.02+h,z),V(.3*sin(s*50),1,.55),.036+.014*rand(),{lod:1,seed:s,open:.5+.5*rand()});
    for(let j=0;j<3;j++){
      const a=s*9+j*2.1,len=.09+.05*rand();
      toothed(g,[V(X,floor+.015,z),V(X+.35*len*sin(a),floor+.06,z+.1*len*cos(a)),V(X+.75*len*sin(a),floor+.07,z+.2*len*cos(a)),V(X+len*sin(a),floor+.04,z+.3*len*cos(a))],.016,rand(),2);
    }
  }
  for(let i=0;i<g.pos.length;i+=3){
    g.pos[i+1]=max(floor,g.pos[i+1]);
    g.pos[i+2]=.001+(depth-.001)*tanh(max(0,g.pos[i+2])/.15);
  }
}
// A daisy chain of dandelions: the children's wreath, two stalks wound
// together right round the opening with flowers knotted in.
export function rim(g,edge,floor,rand){
  const path=edge.map(p=>V(p.x,max(p.y,floor+.014),.002)),n=path.length;
  const normal=path.map((p,i)=>{const d=path[(i+1)%(n-1)].clone().sub(path[(i-1+n-1)%(n-1)]);return V(d.y,-d.x,0).normalize()});
  for(const k of [0,1]){
    g.tag=LEAF;
    const from=g.colors.length;
    const line=path.map((p,i)=>{const a=i*.62+k*PI;return p.clone().addScaledVector(normal[i],.010*sin(a)).add(V(0,0,.006+.006*cos(a)))});
    line[n-1].copy(line[0]);
    g.cord(line,line.map((_,i)=>.0115+.0025*sin((i%(n-1))*.9+k*2)),0xffffff,7);
    numbers(g,from,()=>[.82,.5,.3+.4*k]);
  }
  for(let i=1;i<n-1;i++){
    const p=path[i],out=normal[i];
    if(p.y<-.25)continue;
    if(i%6===0)blossom(g,V(p.x-out.x*.004,p.y-out.y*.004,.014),V(-out.x*.55,-out.y*.55+.1,1),.030+.014*rand(),{lod:1,seed:rand()});
    else if(i%2){
      const a=rand()*TAU,len=.06+.04*rand(),dx=-out.x*.4+.6*sin(a),dy=-out.y*.4+.6*cos(a);
      toothed(g,[V(p.x,p.y,.010),V(p.x+dx*len*.35,p.y+dy*len*.35,.022),V(p.x+dx*len*.7,p.y+dy*len*.7,.024),V(p.x+dx*len,p.y+dy*len-.01,.016)],.013,rand(),2);
    }
  }
}
