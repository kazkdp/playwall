import { TAU,random } from './craft.js';
import { V } from './layout.js';
import { BLADE,DEW } from './acorn-village.js';

const {sin,cos,PI,abs}=Math;
export const STALK=40,RAY=41,HUSK=42,HEART=43;

// Each side folds down from the rib. The teeth point back towards the
// root, with the last three merging into a much larger terminal lobe.
export function leaf(g,root,angle,length,rise,w,arch,near,tag=BLADE){
  const skew=.16*sin(angle*13);
  function point(t,b,tooth=0){
    const s=sin(PI*t),width=w*(.81+.39*t)*s**.61;
    const side=b*width*(1+.079*sin(17*t+angle));
    const d=t*length-tooth*width*.52;
    const h=t*rise+arch*s-abs(side)*(.43+.25*sin(t*12+angle))-rise*.07*tooth;
    return V(root.x+sin(angle)*d+cos(angle)*side+skew*length*s,root.y+h,
      root.z+cos(angle)*d-sin(angle)*side);
  }
  g.tag=tag;
  const rows=near?20:7;
  g.grid(near?4:2,rows,(u,t,i,j)=>{
    const edge=abs(2*u-1),tooth=j%3===1 && t<.81?edge**3:0;
    const b=(u*2-1)*(.59+.56*tooth+.4*t**5);
    const p=point(t,b,tooth);
    g.vertex(p.x,p.y,p.z,!edge?0xb3d34a:angle>0?0x3ea247:0x349656,
      (.32+.66*t+.23*edge)*(.88+.13*cos(8*t)));
  },false);
  if(!near)return;
  const rib=[];
  for(let j=0;j<=10;j++)rib.push(point(j/10,0));
  g.cord(rib,rib.map((_,j)=>.003+w*.052*(1-j/10)),0xcadd57,3);
  for(const j of [4,10,16]){
    const t=j/rows;
    for(const sign of [-1,1]){
      g.cord([point(t+.011,0),point(t,.34*sign),point(t,.96*sign,.87)],[.0036,.0024,.0008],0xadd451,3);
    }
  }
  if(tag===BLADE){
    g.tag=DEW;
    for(const [t,r] of [[.346,.11],[.409,.051],[.77,.078]]){
      const p=point(t,0),s=r*w;
      g.bean(p.x,p.y+s*.84,p.z,s,s*1.13,s,0xd6fff7,6,3);
    }
  }
}

// A curved scape ends in a ring of recurved green bracts. Even the
// underside of the blossom has a silhouette from below the landing.
function stalk(g,base,tip,r,bow,near){
  const path=[],radii=[],n=near?12:6;
  for(let i=0;i<=n;i++){
    const t=i/n,s=sin(t*PI),p=base.clone().lerp(tip,t);
    p.x+=bow*s;p.z-=abs(bow)*.68*s;
    path.push(p);radii.push(r*(1.28-.54*t+.24*t**9));
  }
  g.tag=STALK;
  g.cord(path,radii,0x89aa38,near?10:5);
}
function bracts(g,p,r,n){
  g.tag=STALK;
  for(let j=0;j<n;j++){
    const a=TAU*j/n;
    g.grid(2,3,(u,t)=>{
      const d=r*(.17+.94*t),k=a+(u-.5)*(.67-.67*t*t);
      g.vertex(p.x+d*sin(k),p.y-r*(.89-.91*sin(t*2.6)+.12*abs(u-.5)),p.z+d*cos(k),
        j%2?0x619039:0x7da533,u===.5?1.15:.7);
    },false);
  }
}
function bloom(g,p,r,tilt,near,rand){
  bracts(g,p,.44*r,near?16:7);
  g.tag=RAY;
  // Tilt the whole receptacle toward the clearing, then curl the tips
  // of individual strap-shaped florets back out of the bowl.
  const start=g.pos.length;
  g.bean(0,0,0,r*.47,.19*r,.47*r,0xe68008,near?24:10,5);
  const layers=near?6:3;
  for(let j=0;j<layers;j++){
    const v=j/layers,n=near?44-j*5:22-j*5;
    for(let k=0;k<n;k++){
      const a=TAU*(k+.35*rand())/n+j*2.4;
      const len=(.91+.14*rand())*(1-.85*v),h=.05+.42*v+.093*rand();
      const curl=.18*rand(),base=.24*(1-v);
      g.grid(2,near?5:2,(u,t)=>{
        const b=2*u-1,w=(.018+.056*t)*(.97-.24*v)*b;
        const d=base+(len-base)*t+.046*sin(PI*t)-(u===.5?.02:0)*t**12;
        const y=h*t+.095+.049*abs(b)*t+curl*t**4-.096*sin(PI*t)*(1-v);
        const col=t<.4?0xdf6905:t<.81?0xffae04:j%2?0xffdc19:0xffeb48;
        g.vertex(r*(d*sin(a)+w*cos(a)),r*y,r*(d*cos(a)-w*sin(a)),col,
          (.46+.77*t)*(.8+.21*abs(b)));
      },false);
    }
  }
  if(near)for(let j=0;j<81;j++){
    const a=j*2.4,d=.236*Math.sqrt(j/81),h=.48+rand()*.096-.14*d;
    const at=(t,s)=>V(r*d*sin(a)*t,r*s,r*d*cos(a)*t);
    g.cord([at(.54,.23),at(1,h),at(1.11,h+.018)],[r*.013,r*.022,r*.008],j%2?0xffca13:0xffe749,3);
  }
  for(let i=start;i<g.pos.length;i+=3){
    const y=g.pos[i+1],z=g.pos[i+2];
    g.pos[i]+=p.x;g.pos[i+1]=p.y+y*cos(tilt)-z*sin(tilt);
    g.pos[i+2]=p.z+y*sin(tilt)+z*cos(tilt);
  }
}
function bud(g,p,r){
  bracts(g,p,r,9);
  g.tag=STALK;
  g.grid(16,6,(u,t,i,j)=>{
    const a=u*TAU,w=r*[.28,.81,1,.91,.66,.55,0][j]*(i%2?1:.91);
    g.vertex(p.x+sin(a)*w,p.y+r*(2.41*t-.45),p.z+cos(a)*w,
      j>4?0xffbe13:i%2?0x9cba38:0x548132,.54+.45*t);
  });
}

// Use a sunflower spiral for the seed sockets, with the windward rim
// torn away in small scallops. Larger empty cells expose amber lips and
// dark recessed centres instead of a collection of sawn-off shafts.
function clockHead(g,silk,p,r,count,loss,rand,hero){
  const near=count>100,core=.209*r;
  bracts(g,p,core*1.82,near?12:5);
  g.tag=HEART;
  g.bean(p.x,p.y,p.z,core,core,core,0xcb8435,near?17:8,near?9:4);
  const fixed=[],loose=[];
  for(let j=0;j<count;j++){
    const a=j*2.39996,y=(j+.5)*2/count-1,w=Math.sqrt(1-y*y);
    const dir=V(w*cos(a),y,w*sin(a)),base=p.clone().addScaledVector(dir,core*.976);
    if(y<-.94)continue;
    const bare=dir.x*.69+dir.z*.64+dir.y*.32+.119*sin(5*a)+.05*cos(21*y)>1-loss;
    if(bare&&near){
      const across=V(sin(a),0,-cos(a)),out=V().crossVectors(dir,across),q=V();
      g.grid(5,2,(u,v,i,k)=>{
        const angle=u*TAU+a,d=r*[.034,.026,.012][k];
        q.copy(base).addScaledVector(dir,r*[0,.021,.008][k])
          .addScaledVector(across,d*sin(angle)).addScaledVector(out,d*cos(angle));
        g.vertex(q.x,q.y,q.z,[0xbd6a22,0xffcf72,0x64331d][k]);
      });
    }
    if(bare)continue;
    const length=r*(.566+.146*rand()+.028*sin(a*3)),radius=r*(near?.144:.276)*(.84+.41*rand());
    const seed=[base,dir,length,radius,near?8:6,.62+.265*y+.22*rand()];
    if(hero&&dir.z>.23&&dir.y>-.12&&loose.length<12)loose.push(seed);
    else {
      fixed.push(seed);
      if(near){
        const q=base.clone().addScaledVector(dir,r*(.083+.042*rand()));
        const k=r*.033;
        g.cord([base,q],[k,k*.31],j%3?0x914217:0xe5922c,3);
      }
    }
  }
  // Keep the room subset first in the index buffer. Choose facing seeds
  // from different latitudes so a release leaves distinct small gaps.
  for(const seed of loose)silk.parachute(...seed,true);
  for(const seed of fixed)silk.parachute(...seed);
}
export function flowers(g,silk,home,bed,x){
  const rand=random(home?684:106);
  function grow(X,y,z,r,bow,style,near=false,loss=0){
    const p=V(X,y,z),bx=X+bow*.49;
    stalk(g,V(bx,bed(bx,z)-.24,z-.08),p,r*(style==='bud'?.35:.102),bow,near);
    if(style==='sun')bloom(g,p,r,near?.84:.54,near,rand);
    else if(style==='bud')bud(g,p,r);
    else clockHead(g,silk,p,r,near?(loss>.7?114:213):47,loss,rand,near&&loss<.7);
    return p;
  }

  if(home){
    grow(-.487,1.15,-1.20,.646,-.244,'seed',true,.235);
    grow(1.056,1.122,-1.68,.407,.242,'seed',true,.85);
    grow(-1.38,.69,-.84,.301,-.18,'sun');
    grow(.99,.41,-.762,.089,.153,'bud');
  }else{
    grow(x-.861,.827,-1.06,.554,-.249,'sun',true);
    grow(.664,1.054,-1.46,.464,.219,'seed',true,.355);
    grow(1.12,.432,-1.15,.331,.18,'sun');
    grow(-1.24,.54,-.754,.112,-.114,'bud');
  }
  grow(-1.91,1.51,-2.36,.384,-.32,'seed',false,.49);
  grow(.088,1.52,-3.68,.418,-.31,home?'sun':'seed');
  grow(1.89,1.46,-.963,.41,.26,'seed',false,.29);
  grow(-2.42,.73,-2.91,.47,.38,'sun');
  grow(-.86,1.66,-4.05,.123,-.21,'bud');
  grow(1.72,1.5,-3.64,.534,.4,home?'seed':'sun');
}

export function foliage(g,bed,x,home){
  const rand=random(home?714:298);
  // A second meadow wraps the sides of the window. Stagger the skyline,
  // keeping open air above the clearings, even at child height.
  for(let i=0;i<40;i++){
    const a=PI*((i+rand())/40-.5),d=4.2+rand()*6.7;
    const X=d*sin(a),z=-1.31-d*cos(a),h=(1.1+rand()*3.6)*(.76+.46*abs(sin(a*3)));
    leaf(g,V(X,-.91,z),-a,.44+rand(),h,.124+rand()*.42,.26,false);
  }
  for(const sign of [-1,1]){
    for(let j=0;j<5;j++){
      const X=sign*(1.18+rand()*.46),z=-.49-.29*j;
      leaf(g,V(X,bed(X,z)-.21,z),-sign*1.67,.24+rand()*.41,
        1.03+rand()*1.52,.138+rand()*.17,.41,j<2);
    }
    const X=x+(sign<0?-1.26:.674),z=-.41;
    for(const [a,len,rise,w,arch] of [[1.01,.384,.21,.169,.28],[1.83,.45,.64,.14,.18],[2.64,.603,.334,.155,.29]]){
      leaf(g,V(X,bed(X,z)-.076,z),-sign*a,len,rise,w,arch,true);
    }
  }
  // Three overlapping ridges beyond the roost. Only the top vertices
  // catch the breeze. Keep them in the main opaque scenery draw.
  for(let layer=0;layer<3;layer++){
    const z=-4.6-2.7*layer;
    g.tag=52+layer;
    g.grid(144,1,(u,v,i)=>{
      const X=(u-.5)*(-z)*2.74;
      const top=.27+.26*layer+.17*sin(1.64*X+layer)+.14*cos(.91*X-2*layer);
      g.vertex(X,v?top+(i%2?.153:.023)*(.71+.29*sin(171*u)):-1.63,z+.32*sin(2.*X),
        [0x478148,0x92a85c,0xbab268][layer]);
    },false);
  }
  const essential=g.index.length;
  for(let i=0;i<17;i++){
    const X=rand()*5-2.5,z=-.55-rand()*3.36;
    if(abs(X-x+.1)<.56 && z> -1.24)continue;
    const base=V(X,bed(X,z)-.065,z);
    for(let j=0;j<4;j++)leaf(g,base,j*1.71,.18+rand()*.336,rand()*.46,.094,.12,false);
  }
  return essential;
}
