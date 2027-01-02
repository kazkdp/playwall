import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { course } from './homeward.js';
import { NOSE,corner,curve,fract,reach,stalk } from './garden.js';
import { WATER,PAD,PETAL,LEAF,STEM,GLOW,SHELL,PEARL,DECK,SAND,CORAL,JELLY,FISH,BOAT,DRIFT,LAMP,ROCK,MANTA,HALL,PORT } from './ocean-light.js';

const {sin,cos,PI,abs,min,max,exp}=Math;
const green=0x2f7d5c,plum=0x7c2b3c,gold=0xffc04d;

// A water lily pad with the tall upturned rim of the giant ones.
function pad(g,x,z,r,seed,near=true){
  g.tag=PAD;
  const n=near?z>-.95?60:32:20,rise=min(.075,.030+r*.055);
  const rows=near?[[.02,0],[.9,.0],[.97,.12],[1.0,.62],[1.03,1],[1.04,.9],[1.015,.2],[.97,-.6],[.97,-.6],[.03,-.9]]:
    [[.02,0],[.93,0],[1.01,.75],[1.03,1],[1.0,-.5]];
  // Beyond 1 marks the outside of the rim, beyond 2 the ribbed belly.
  const top=near?4:3,turn=seed*TAU;
  g.grid(n,rows.length-1,(u,v,i,j)=>{
    const [k,h]=rows[j],a=turn+.045+u*(TAU-.09);
    const wave=1+.018*sin(5*a+seed*9)+.011*sin(9*a);
    const lift=h*rise*(1+.11*sin(5*a+seed*20)+.04*sin(8*a));
    g.raw(x-r*k*wave*sin(a),WATER+.012+lift+.004*sin(3*a+seed*7)*k,z+r*k*wave*cos(a),
      u,j>top?(j>top+3&&near?2+k:1.7):k,seed);
  },false);
}

// Lotus leaves stand clear of the water like parasols on tall stalks.
function parasol(g,x,z,h,r,seed,near=true,tip=.32){
  const lean=V((seed-.5)*.24*h,0,(fract(seed*7)-.5)*.2*h),y=WATER+h;
  const top=V(x+lean.x,y,z+lean.z),low=max(-1.15,WATER-.8);
  stalk(g,[V(x-lean.x*1.1,low,z-.05),V(x-lean.x*.5,WATER,z),V(x+lean.x*.1,WATER+h*.55,z+lean.z*.3),top],
    [.040*r+.007,.036*r+.007,.028*r+.006,.040*r+.006],near?7:5,near?12:8,STEM,green);
  g.tag=LEAF;
  const n=near?46:28,m=near?6:4,axis=V(sin(seed*40)*tip,1,cos(seed*31)*tip*.6+tip*.8).normalize();
  const right=V(axis.y,-axis.x,0).normalize(),front=V().crossVectors(right,axis);
  // A round shield, dished in the middle, its margin rolling in slow waves.
  g.grid(n,m,(u,v)=>{
    const a=u*TAU,k=max(.015,v**.85),wave=sin(3*a+seed*30)*.55+sin(5*a-seed*17)*.45+.16*sin(11*a+seed*9);
    const w=r*k*(1+.045*sin(2*a+seed*50)*k+.02*wave*k),up=r*(.20*k*k-.11*exp(-k*k*40)+.085*wave*k**3-.13*k**7);
    const p=top.clone().addScaledVector(right,w*sin(a)).addScaledVector(front,w*cos(a)).addScaledVector(axis,up);
    g.raw(p.x,p.y,p.z,u,k,seed);
  },false);
}

// One petal as a cupped blade. `spine` gives [radius, height] from root to
// tip, so the same surface makes a closed bud, a bloom or a fallen petal.
function petal(g,at,angle,spine,width,rosy,cols=6,rows=9,cup=1){
  g.tag=PETAL;
  g.grid(cols,rows,(u,t)=>{
    const s=2*u-1,[r,h]=spine(t);
    const w=width*sin(PI*min(1,.10+.90*t)**.78)**.82*(1-.10*t);
    // The edges wrap round the flower and curl up a little.
    const bend=s*w/max(.09,r)*cup,flat=s*w*(1-cup);
    const R=r-abs(s)**2*w*.10*cup;
    g.raw(at.x+R*sin(angle+bend)+flat*cos(angle),at.y+h+w*.16*s*s*(1-t*.4),
      at.z+R*cos(angle+bend)-flat*sin(angle),u,t,rosy);
  },false);
}
function bloom(g,p,r,open,seed,near=true){
  // Heart first, then rings of petals from the far side to the near.
  g.tag=GLOW;
  g.lathe(p.x,p.y,p.z,[[.02*r,.08*r],[.20*r,.17*r],[.25*r,.17*r],[.26*r,0]],0xffb63e,near?14:8);
  for(let i=0;i<(near?18:7);i++){
    const a=i*2.4,q=.20*r+.05*r*sin(i*7),h=.24*r+.05*r*cos(i*5);
    g.bean(p.x+q*sin(a),p.y+h,p.z+q*cos(a),.016*r,.045*r,.016*r,0xffe08a,4,2);
  }
  const rings=near?[[6,.20],[8,.52],[9,.86]]:[[5,.30],[7,.80]];
  for(const [k,[count,out]] of rings.entries()){
    const order=Array.from({length:count},(_,i)=>(i+.5*k)/count*TAU+seed*6).sort((a,b)=>cos(a)-cos(b));
    for(const a of order){
      const o=min(1.15,out*(.35+open)),len=r*(1-.05*k+.05*sin(a*3+seed));
      petal(g,p,a+.05*sin(a*5),t=>[r*.10+len*(sin(o*1.25)*t+.30*sin(PI*t)*(1-.6*o)),
        len*(cos(o*1.25)*t+.10*sin(PI*t)+.10*o*t*t*t)],r*(near?.34:.42),fract(seed*3+k*.13),near?5:3,near?6:4);
    }
  }
}
// A closed bud on a thin stalk, for the crowd between the big leaves.
function bud(g,x,z,h,r,seed){
  const p=V(x+(seed-.5)*.15*h,WATER+h,z);
  stalk(g,[V(x,min(-1.15,WATER-.5),z),V(x-(seed-.5)*.05*h,WATER+h*.5,z),V(p.x,p.y+.06*r,p.z)],[.07*r+.004,.06*r+.003,.12*r],4,5,STEM,green);
  for(let i=0;i<5;i++)petal(g,p,(i+seed)*TAU/5,t=>[r*(.10+.95*sin(PI*min(1,t*.92+.06))*.42),r*1.25*t],r*.52,.5+.5*seed,2,5);
}
function lily(g,x,z,r,seed,near=true){
  bloom(g,V(x,WATER+.02,z),r,.55+.4*fract(seed*5),seed,near);
}
function tallBloom(g,x,z,h,r,open,seed,near=true){
  const p=V(x+(seed-.5)*.15*h,WATER+h,z);
  stalk(g,[V(x-(seed-.5)*.1*h,-1.15,z),V(x,WATER,z),V(x+(seed-.5)*.02*h,WATER+h*.6,z),V(p.x,p.y+.04*r,p.z)],
    [.05*r+.004,.045*r+.004,.04*r+.003,.07*r],near?7:4,near?12:6,STEM,green);
  bloom(g,p,r,open,seed,near);
}

// ---------------------------------------------------------------- the path
// The travellers' ledge is itself a pad. Its walking line is exactly flat.
// Room and recess halves share every point where they meet at the glass.
const belly=t=>-.034+.024*min(1,abs(t))**4;
export function deck(g,x,start,end,sill){
  // A thin blade with a rolled rim. [across, height] from edge to edge.
  const half=[[0,0],[.30,0],[.58,0],[.70,0],[.79,0],[.86,0],[.91,0],[.945,.005],[.966,.018],[.982,.034],[1.002,.046],[1.026,.050],[1.046,.044]];
  const under=[[1.050,.034],[1.030,.020],[1.006,.002],[.975,belly(.97)],[.88,belly(.88)],[.70,belly(.70)],[.44,belly(.44)],[0,belly(0)]];
  const flip=list=>list.map(([t,h])=>[-t,h]).reverse();
  const tops=[...flip(half),...half.slice(1)],section=[...tops,...under,...flip(under).slice(1)];
  const steps=max(8,Math.round((end-start)/.022));
  function point(z,[t,h]){
    const front=ease((z-.2*sill)/(.8*sill)),back=ease(-z/.34);
    // Towards the shell the leaf closes in a round tip, under the flower it
    // lies down. Nothing ends in a cut.
    const tip=max(0,-z-.60)/.225,close=.40+.60*Math.sqrt(1-min(1,tip)**2);
    const lie=start<0?ease((z-start)/.13):1;
    const span=(.258+.060*back*(1-.6*ease((-z-.45)/.3)))*close*(1+.016*sin(z*27+t)*ease((abs(t)-.6)/.4)),cx=x-.114-.02*back;
    // The leaf ends in a round tip. Only the walking lane reaches the sill.
    const round=corner(abs(t)*span,.150,.121);
    // The rim lies down at the front lip, where the bridge begins.
    return V(cx+t*span,h>0?h*(1-.72*front)*lie*(1+.10*sin(z*19+t*4)):h*(1-.44*front),z-front*(NOSE+sill*.62*round));
  }
  g.tag=DECK;
  // Red is 1 on the outside of the rim and underneath.
  g.grid(section.length,steps,(u,v,i)=>{
    const p=point(end+(start-end)*v,section[i]),t=abs(section[i][0]);
    g.raw(p.x,p.y,p.z,i>=tops.length?1:0,t,.4);
  });
  // A soft nose closes the tip from the walking face to the belly.
  if(end===sill)g.grid(tops.length-1,4,(u,v,i,j)=>{
    const t=tops[i][0],p=point(end,tops[i]),low=point(end,[t,belly(t)]).y,a=PI*j/4;
    g.raw(p.x,p.y+(low-p.y)*(1-cos(a))/2,p.z+NOSE*sin(a),j>2?1:0,1,.4);
  },false);
}

// ------------------------------------------------------------ the two homes
// A turban shell, standing on its base with the mouth turned to the room.
// One tube winds round a tapering spire. The door is simply where it ends.
export function turban(g,x,z){
  const R=.215,H=.60,turns=6.4,mouth=.158;
  const axis=x-R,base=.118;
  const at=(s,a,k=1)=>{
    // s runs back from the lip in radians. Smaller and higher each turn.
    const f=exp(-.43*s/TAU),y=base+H*(1-f),r=mouth*f*k*(1+.16*ease(1-s/.8));
    // Folds run round the whorl and swell into knuckles on its shoulder.
    const fold=.5+.5*sin(s*9+.5*cos(a)),worn=ease(s*1.4)*ease((3.6*TAU-s)/TAU);
    const ribs=1+worn*(.040*fold+.085*fold*fold*exp(-((a-.85)**2)*5));
    const rr=(R*f)+r*ribs*cos(a),yy=y+r*ribs*sin(a)*1.02;
    return V(axis+rr*cos(s),yy,z-rr*sin(s));
  };
  g.tag=SHELL;
  // Close steps where the folds are, wide ones up the spire. The seam lies on
  // the inside of the turn, where nobody sees it.
  const fine=132,rough=48,big=3*TAU,whole=turns*TAU;
  g.grid(20,fine+rough,(u,v,i,j)=>{
    const s=j<=fine?big*j/fine:big+(whole-big)*(j-fine)/rough,p=at(s,(u*2-1)*PI);
    g.raw(p.x,p.y,p.z,s/TAU,u,1-exp(-.43*s/TAU));
  },false);
  // A flared lip rolls out of the mouth like porcelain.
  g.tag=PEARL;
  g.grid(56,7,(u,v,i,j)=>{
    const a=(u*2-1)*PI,wave=1+.012*sin(a*7)*[0,.5,1,1,1,.5,.2,0][j];
    const k=[1,1.08,1.155,1.185,1.17,1.10,1.01,.94][j]*wave,d=[-.01,.008,.022,.036,.046,.050,.040,.020][j];
    const p=at(0,a,k);
    g.raw(p.x,max(p.y,-.05),z+d,0,u*2+v*.3,0);
  },false);
  // The hollow turns away into the lamplight, following the outer whorl.
  g.grid(36,16,(u,v)=>{
    const p=at(v*1.9,(u*2-1)*PI,.94-.05*v);
    g.raw(p.x,max(p.y,-.004*(1-v)),p.z+.020*(1-ease(v*5)),v,u*2+.3,0);
  },false);
  // Round windows along the shoulder, with somebody at home behind them.
  for(let i=0;i<9;i++){
    const s=PI*1.12+i*.66,a=.42,p=at(s,a,1.005),q=at(s,a,1.12);
    const r=.027*exp(-.62*s/TAU);
    const n=q.clone().sub(p).normalize(),e=V(0,1,0).cross(n).normalize(),f=V().crossVectors(n,e);
    const on=(c,k,d)=>p.clone().addScaledVector(e,k*r*sin(c)).addScaledVector(f,-k*r*cos(c)).addScaledVector(n,d*r);
    g.tag=PEARL;
    g.cord(Array.from({length:21},(_,j)=>on(j*TAU/20,1.06,.22)),r*.14,0xffffff,7);
    g.tag=PORT;
    g.grid(20,4,(u,v)=>{const w=on(u*TAU,1.02*v,.30*(1-v*v));g.raw(w.x,w.y,w.z,.5+.5*v*sin(u*TAU),.5-.5*v*cos(u*TAU),fract(i*.382+.1))},false);
  }
}

// The lotus the travellers live in. Petals stand round a golden hall and the
// two in front part like curtains. Their hinges are drawn separately.
export function lotusHome(g,x){
  const at=V(x,-.075,-.62);
  // The hall: a glowing throat with a solid back.
  const arc=[V(x-.084,-.012,0)];
  for(let j=0;j<=20;j++)arc.push(V(x-.084*cos(j*PI/20),.082+.080*sin(j*PI/20),0));
  arc.push(V(x+.084,-.012,0));
  g.tag=HALL;
  g.grid(arc.length-1,6,(u,v,i,j)=>{
    const p=arc[i],z=[-.085,-.115,-.155,-.195,-.222,-.236,-.238][j],k=[1,1.04,1.08,1.05,.96,.80,0][j];
    g.raw(x+(p.x-x)*k,j===6?-.012:max(-.012,.07+(p.y-.07)*k),z,u,(-.085-z)/.153,0);
  },false);
  // Small inner petals frame the way in and hide the back of the hall.
  const round=(a,k)=>V(x+.084*k*sin(a),.080+.083*k*cos(a),0);
  for(const [count,turn,long,wide,depth,rosy] of [[9,0,.100,.046,-.150,.30],[8,.5,.066,.040,-.118,.05]])for(let i=0;i<count;i++){
    const a=(i+turn-(count-1)/2)/(count-1+2*turn)*(PI*1.06),out=V(sin(a),cos(a),0),side=V(cos(a),-sin(a),0);
    g.tag=PETAL;
    g.grid(6,8,(u,t)=>{
      const s=2*u-1,w=wide*sin(PI*min(1,.14+.86*t)**.80)**.8,root=round(a,1.14);
      const p=root.addScaledVector(out,long*t).addScaledVector(side,w*s);
      g.raw(p.x,max(-.006,p.y),depth+.052*t*t+.020*s*s*(1-t*.5),u,.12+.88*t,rosy);
    },false);
  }
  // A gold bead runs round the arch.
  g.tag=GLOW;
  g.cord(arc.map(p=>V(x+(p.x-x)*1.03,.07+(p.y-.07)*1.03,-.087)),.0042,0xd99236,8);
  // Stamens crowd round the way in and bow towards whoever comes home.
  for(let i=0;i<31;i++){
    const a=(i/30-.5)*PI*1.04,ring=i%3,k=1.18+.13*ring+.03*sin(i*5),q=round(a,k),root=round(a,1.10),out=V(sin(a),cos(a),0);
    q.z=-.070+.010*ring+.006*sin(i*3);root.z=-.116;
    const mid=root.clone().lerp(q,.55).add(V(0,0,-.012));
    g.tag=PETAL;
    const from=g.colors.length;g.cord(curve([root,mid,q],5),.0021,0xffffff,5);
    g.numbers(from,()=>[.5,.22,0]);
    g.tag=GLOW;
    const way=out.multiplyScalar(.55).add(V(0,0,.83)),tip=t=>q.clone().addScaledVector(way,t);
    g.cord([tip(-.003),tip(0),tip(.007),tip(.014),tip(.017)],[.0012,.0044,.0050,.0038,.0006],i%2?0xcf8420:0xe9b766,8);
  }
  const rows=[
    // count, turn, root radius, belly, tip radius, height, width, rosiness, gap at the front
    [7,.0,.17,.30,.13,.86,.215,.15,.50],
    [8,.4,.20,.41,.33,.74,.235,.40,.42],
    [9,.1,.22,.44,.60,.50,.235,.62,.62],
    [10,.5,.22,.42,.80,.23,.225,.85,.74]];
  for(const [count,turn,root,belly,tip,height,width,rosy,gap] of rows){
    const order=Array.from({length:count},(_,i)=>{
      let a=(i+turn)/count*TAU;if(a>PI)a-=TAU;
      // Slide petals aside until the path between them is clear.
      if(abs(a)<gap)a=(a<0?-1:1)*(gap+.10*abs(a));
      // Fan the two longest skirts behind the village shelf. The tips
      // otherwise run through the swing and washing at eye height.
      if(a<0&&tip>.5)a-=.61*(PI+a)/(PI-gap);
      return a;
    }).sort((a,b)=>cos(a)-cos(b));
    for(const a of order){
      const k=1+.06*sin(a*4+count),droop=height<.3?.05:0;
      petal(g,at,a,t=>{
        const m=(1-t)*(1-t)*root+2*t*(1-t)*belly*1.25+t*t*tip;
        return [m*k,.02+height*k*(t*(1.28-.28*t))-droop*t*t+(tip>.5?.05*t**6:0)];
      },width,rosy+.12*sin(a*3),8,11);
    }
  }
}
export function lotusDoor(g,side){
  // A curved half bud, hinged on its outer edge at the local origin. Two
  // shorter petals wrap its foot. The fraction gilds their veins and edges.
  g.tag=PETAL+.3;
  for(const [tall,out,from,rosy] of [[.228,0,0,.62],[.150,.0055,.10,.40],[.088,.0100,.34,.20]])g.grid(10,14,(u,t)=>{
    const edge=k=>.086*max(0,(k-.36)/.64)**2.1,T=t*tall/.228,X=edge(t)+u*((.103-.116*edge(t))*(1-from*.4)-edge(t));
    // All three follow the same curve, so the short ones never cut through.
    const U=min(1,max(0,(X-edge(T))/(.103-1.116*edge(T))));
    const bulge=.046*sin(PI*min(1,U*.60+.08))*(1-.55*T*T);
    g.raw(-side*X,-.004+tall*t+.012*u*(1-u),bulge+out+.006*U,.5+.5*u,.08+.92*t,rosy);
  },false);
  // A dewdrop to push it by.
  g.tag=GLOW;
  g.bean(-side*.078,.088,.0535,.0042,.0055,.0042,0xffd48a,10,7,0);
}

// ------------------------------------------------------- the far lotus forest
// Real distance, real size. The largest leaves are five metres across.
export function* forest(g,home,rand){
  const parts=[];
  // Every big leaf has younger ones and a bud growing from the same root.
  const put=(x,z,h,r,near,kin=2)=>parts.push(()=>{
    for(let i=kin;i>0;i--){
      const a=rand()*TAU,d=r*(.75+.5*rand()),k=.42+.25*rand();
      if(i%2)parasol(g,x+d*sin(a),z-.25*r+.3*d*cos(a),h*(.34+.28*rand()),r*k,rand(),false,.30);
      else bud(g,x+.7*d*sin(a),z+.1*r*cos(a),h*(.62+.25*rand()),r*.20,rand());
    }
    parasol(g,x,z,h,r,rand(),near,.36);
  });
  const flower=(x,z,h,r,open,near)=>parts.push(()=>tallBloom(g,x,z,h,r,open,rand(),near));
  const lamp=(x,z,h,r,k)=>parts.push(()=>{
    tallBloom(g,x,z,h,r,.05,rand(),false);
    g.tag=LAMP+k/16;g.bean(x,WATER+h+.42*r,z,.20*r,.30*r,.20*r,0xffa246,8,5);
  });
  // Sorted from the horizon forwards, which also layers the reflections.
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const d=12.6-i*.9,x=side*(7.6-i*.55+rand()*2.2);
    put(x,-d,2.0+rand()*2.6,1.5+rand()*1.1,false,i%2?2:1);
  }
  for(const [x,z,h,r,k] of [[-3.7,-11.6,.55,1.0,2],[1.6,-10.8,.45,.92,5],[4.4,-10.2,.8,1.25,1],[-6.3,-9.8,.9,1.2,7]])lamp(x,z,h,r,k);
  if(home){
    flower(3.4,-7.4,2.2,1.05,.75,false);put(-5.2,-7.6,3.1,1.7,false);
    put(5.3,-6.4,2.5,1.45,false);put(-3.6,-5.3,1.62,.82,false);
    lamp(-3.1,-6.9,.32,.56,3);put(2.45,-4.6,2.15,1.02,true);
    flower(-2.72,-3.9,1.26,.44,.45,false);put(1.62,-2.95,1.42,.62,true);
    put(-1.95,-2.75,1.02,.47,true);flower(1.36,-1.9,1.34,.27,.7,true);
    put(-1.36,-1.72,.72,.30,true);put(1.04,-.98,1.16,.44,true,0);
  }else{
    put(5.7,-7.5,3.3,1.8,false);flower(-5.4,-7.0,1.9,.95,.8,false);
    put(3.4,-6.2,2.3,1.2,false);lamp(-2.7,-7.8,.34,.62,3);
    put(-3.7,-5.0,1.5,.80,false);flower(2.35,-4.4,1.75,.52,.62,true);
    put(1.72,-3.3,1.64,.74,true);put(-2.3,-3.1,1.12,.50,true);
    flower(-1.52,-2.1,.80,.24,.6,true);put(1.42,-2.0,1.12,.42,true);
    put(-1.24,-1.30,.50,.23,true);put(1.02,-.95,1.12,.44,true,0);
  }
  // The last row stands in the haze, where its reflection never shows.
  let haze=0;
  for(const [i,build] of parts.entries()){
    build();if(i===9)haze=g.index.length;
    if(i%4===3)yield;
  }
  return haze;
}
// Pads from the horizon to the glass. Leave dark water between groups so
// the rings and the giant have somewhere to be reflected.
export function raft(g,home,x,rand){
  const list=[],lane=course(home);
  for(let i=0;i<84;i++){
    const z=-1.0-rand()**1.5*9,s=rand()<.5?-1:1;
    const X=s*(.28+.12*-z+rand()*(.7-z*.62)),r=(.05+.24*rand()**1.5)*(1+.16*-z);
    list.push([X,z,r]);
  }
  list.push(...(home?[[-.98,-.36,.20],[-.62,-.30,.115],[-.84,-.74,.105],[-.36,-.13,.085],[1.10,-.30,.17]]:
    [[-.74,-.42,.235],[-.28,-.30,.10],[-.42,-.86,.15],[-1.02,-.98,.17],[-.90,-.10,.08],[1.02,-.34,.17]]));
  list.sort((a,b)=>a[1]-b[1]);
  const kept=[];
  for(const [X,z,r] of list){
    if(kept.some(([a,b,q])=>Math.hypot(a-X,b-z)<(q+r)*1.02))continue;
    if(z>-1.45&&X+r>x-.44&&X-r<x+.42&&z<-.0&&X<1)continue;
    if(home&&z>-2.0&&z<-.95&&X>-1&&X<.5)continue;
    if(lane.some(p=>Math.hypot(p.x-X,p.z-z)<r*1.05+.17))continue;
    kept.push([X,z,r]);
  }
  for(const [i,[X,z,r]] of kept.entries()){
    pad(g,X,z,r,fract(i*.618+.2),z>-1.7);
    if(i%3===0&&r>.12&&z>-5||z>-.5&&r>.18)lily(g,X+r*.12,z-r*.1,min(.30,r*.62),fract(i*.37),z>-1.15);
  }
}

// ----------------------------------------------------------------- the deep
export function* abyss(g,l,home,x,rand){
  const floor=l.floor-l.y;
  const deep=min(1,(WATER-floor)/.95);
  const bed=(X,z)=>max(floor+.02,floor+deep*(.05+.10*ease((-z-.2)/1.6)+.055*sin(X*2.6+z*1.7)*ease(-z/.3)+.022*sin(X*7-z*5)*ease(-z/.2)
    +.26*ease((abs(X)-.62)/.7)*ease(-z/.5)));
  g.tag=SAND;
  g.grid(34,14,(u,v)=>{
    const z=-7*v*v,X=(2*u-1)*(1.5+2.2*v*3);
    g.vertex(X,bed(X,z),z,0xffffff);
  },false);
  // Thick stalks climb from the sand to everything that floats above.
  for(let i=0;i<26;i++){
    const z=-.16-rand()**1.4*3.4,X=(rand()*2-1)*(1.05-z*.55);
    const X2=X+(rand()-.5)*.35,z2=min(-.1,z+(rand()-.5)*.3),r=.007+.017*rand();
    const y=bed(X,z);
    stalk(g,[V(X,y-.16,z),V(X+.10*sin(i*3),y+(WATER-y)*.36,z-.03),V(X2-.08*cos(i*2),y+(WATER-y)*.72,z2),V(X2,WATER,z2)],
      [r*3.2,r,r*.9,r*1.2],near(z)?6:4,near(z)?12:7,STEM,i%3?0x397a5d:plum);
    // Sand has drifted up round its foot.
    g.tag=SAND;g.bean(X,y-.004,z,r*7,r*2.4,r*6,0xffffff,8,4,.10);
  }
  // The home's own root: a braid of stalks, wide enough to hold it up.
  for(let i=0;i<9;i++){
    const a=i*TAU/9,r=home?.17:.20,zc=home?-.55:-.80,xc=home?x:x-.15;
    const p=(k,t,y)=>V(xc+k*r*sin(a+t),y,min(-.03,zc+k*r*cos(a+t)));
    const y=bed(xc,zc);
    stalk(g,[p(2.3,2.9,y-.14),p(1.05,1.9,y+(WATER-y)*.25),p(.55,.9,y+(WATER-y)*.6),p(home?1.15:.52,0,-.030)],[.040,.030,.024,.044],10,16,STEM,[0x2f6f55,0x5d9a5a,0x6b3547][i%3]);
  }
  manta(g,.17,.3);manta(g,.42,0);
  yield;
  // A coral garden along the foot of the glass, thinning into the blue.
  // It grows in thickets with bare, rippled sand between them.
  const thickets=[[-.80,-.34],[.62,-.30],[.12,-.52],[-.34,-.16],[.95,-.95],[-.62,-1.25],[.34,-1.5]];
  for(let i=0;i<63;i++){
    const [cx,cz]=thickets[i%7],a=i*2.4,q=(.05+.30*rand())*(1-.25*cz);
    const z=min(-.055,cz+q*.8*cos(a)),X=cx+q*sin(a),k=(.75+.85*rand())*(1-.18*z)*(1.25-q)*(.35+.65*deep);
    coral(g,V(X,bed(X,z)-.014,z),k,i+(i/7|0),rand,z>-.5);
    if(i%16===15)yield;
  }
  for(let i=0;i<7;i++){
    const z=-.45-rand()*2.1,X=(rand()*2-1)*(.85-z*.3),y=floor+.38+rand()*.42;
    jelly(g,X,min(y,-.30),z,(.045+.045*rand())*(1-.12*z),i);
  }
  for(let i=0;i<34;i++){
    const a=i*2.4,r=.30+.42*rand(),y=-.30-.42*rand()*min(1,-floor),s=.7+.7*rand();
    fish(g,-.32+r*cos(a),y,-1.02+r*sin(a),a,s,i);
  }
}
const near=z=>z>-1.1;
// Two great wings, a pair of horns and a whip of a tail, facing +Z. Parked
// 60 cm down, out of the walking lane, until the shader sends it swimming.
function manta(g,half,tag){
  g.tag=MANTA+tag;
  g.grid(26,12,(u,v)=>{
    const s=2*u-1,a=abs(s),k=(1-a),loop=v*TAU;
    const lead=half*(.50*k**1.15-.30*a*a),trail=half*(-.52*k**1.7-.38*a*a-.02);
    const c=.5-.5*cos(loop),th=half*.125*k**1.5*sin(loop);
    g.raw(s*half,th*(1.15-.5*c)-.6,trail+(lead-trail)*(1-c),a,c,0);
  });
  for(const s of [-1,1])g.cord([V(s*.10*half,-.6,.44*half),V(s*.13*half,-.01*half-.6,.60*half),V(s*.085*half,-.05*half-.6,.72*half)],[.040*half,.030*half,.008*half],0xffffff,5);
  g.cord([V(0,.01*half-.6,-.45*half),V(0,-.6,-.9*half),V(0,-.02*half-.6,-1.55*half)],[.028*half,.012*half,.003*half],0xffffff,4);
}
function coral(g,p,k,i,rand,detail){
  const hue=[0xff7d6b,0xf6a24d,0xd65a9a,0x8f7be8,0x46c0a8,0xffc7a0][i%6];
  const pale=[0xffb9a0,0xffd79a,0xf2a6cf,0xbfb2ff,0x9ae6d2,0xffe6c8][i%6];
  g.tag=CORAL;
  const kind=i%4;
  if(kind===0){
    // A branching fan. Tips stay pale, like living coral.
    const grow=(a,ang,len,r,depth)=>{
      const b=a.clone().add(V(sin(ang)*len,cos(ang)*len,(rand()-.5)*len*.5));
      g.cord([a,b],[r,r*.74],hue,depth>1&&detail?6:4);
      if(!depth){g.bean(b.x,b.y,b.z,r*.95,r*1.25,r*.95,pale,detail?6:4,detail?4:3);return}
      for(const s of [-1,1])grow(b,ang+s*(.30+.22*rand()),len*(.74+.12*rand()),r*.74,depth-1);
    };
    grow(p,(rand()-.5)*.3,.046*k,.0115*k,detail?3:2);
  }else if(kind===1){
    // An anemone: a stout foot and a crown of lit, drifting fingers.
    const h=.045*k,fingers=detail?13:8;
    g.lathe(p.x,p.y,p.z,[[0,.030*k],[h*.6,.021*k],[h,.030*k],[h*1.02,0]],hue,detail?9:6);
    for(let j=0;j<fingers;j++){
      const a=j*2.4,q=.027*k*Math.sqrt((j+.5)/fingers),out=(.030+.030*rand())*k,up=(.060+.035*rand())*k;
      g.cord([V(p.x+q*sin(a),p.y+h,p.z+q*cos(a)),V(p.x+(q+out*.55)*sin(a),p.y+h+up*.65,p.z+(q+out*.55)*cos(a)),
        V(p.x+(q+out*.7)*sin(a+.3),p.y+h+up,p.z+(q+out*.7)*cos(a+.3))],[.0062*k,.0050*k,.0042*k],hue,detail?4:3);
      const e=V(p.x+(q+out*.7)*sin(a+.3),p.y+h+up,p.z+(q+out*.7)*cos(a+.3));
      g.bean(e.x,e.y,e.z,.0062*k,.0072*k,.0062*k,pale,detail?6:4,detail?4:3);
    }
  }else if(kind===2){
    // Grooved domes.
    const r=.052*k;
    g.grid(detail?20:11,detail?6:4,(u,v)=>{
      const a=u*TAU,t=v*PI*.56,f=1+.055*sin(a*9+3*sin(t*5))*sin(t);
      g.vertex(p.x+r*f*sin(t)*sin(a),p.y+r*.9*f*cos(t),p.z+r*f*sin(t)*cos(a),hue,.72+.32*sin(a*9+3*sin(t*5)));
    });
  }else{
    // Sea grass and a stone.
    g.tag=ROCK;g.bean(p.x,p.y+.006,p.z,.046*k,.036*k,.040*k,0x5a6675,8,5,.16);
    g.tag=STEM;
    for(let j=0;j<6;j++)g.leaf(p.x+.02*sin(j*5),p.y,p.z+.015*cos(j*3),j*2.4,.03*k,.009*k,(.13+.13*rand())*k,j%2?0x3fae6b:0x1f8f7c);
  }
}
function jelly(g,x,y,z,r,i){
  g.tag=JELLY+(i+.5)/16;
  const hue=[[.95,.42,.62],[.55,.75,1],[1,.62,.40]][i%3];
  const v=(X,Y,Z,k,f)=>g.raw(X,Y,Z,hue[0]*k,hue[1]*k,f);
  g.grid(18,7,(u,t)=>{
    const a=u*TAU,k=t*1.85,s=sin(k)*(1+.05*cos(8*a)*t);
    v(x+r*s*sin(a),y+r*.86*cos(k),z+r*s*cos(a),.55+.5*t,0);
  });
  for(let j=0;j<8;j++){
    const a=j*TAU/8,q=j%2?.72:.32,len=r*(j%2?3.4:2.3);
    g.grid(1,7,(u,t)=>{
      const w=r*(j%2?.035:.11)*(1-t*.8)*(u*2-1);
      v(x+r*q*sin(a)*(1-.35*t)+w*cos(a),y-.12*r-len*t,z+r*q*cos(a)*(1-.35*t)-w*sin(a),.8-.35*t,t);
    },false);
  }
}
function fish(g,x,y,z,a,s,i){
  g.tag=FISH;
  const f=V(-sin(a),0,cos(a)),o=V(cos(a),0,sin(a)),len=.030*s;
  const p=(d,h,w)=>V(x,y,z).addScaledVector(f,d*len).addScaledVector(o,w*len).add(V(0,h*len,0));
  const put=(q,tone,tail)=>g.raw(q.x,q.y,q.z,1,tone,tail);
  g.grid(5,4,(u,t,k,j)=>{
    const r=[0,.30,.34,.16,.05][j],b=u*TAU;
    put(p(1-1.7*t,r*cos(b),r*.5*sin(b)),i%3?.15+.6*(j%2):.9,t*t);
  });
  g.grid(1,1,(u,t)=>put(p(-.68-.55*t,(u*2-1)*(.06+.34*t),0),.8,1),false);
}

// ------------------------------------------------------------ life above water
// A dugout with two tall, curling ends. Its own axis is +Z.
// A little clinker boat with a lotus petal for a sail. Its bow points to +Z
// around the origin. The tag's fraction picks wood, sail (.15) or lamp (.3).
export function petalBoat(g,crew,ferry=false){
  const L=.30,keel=s=>WATER-.016+.050*abs(s)**3,rail=s=>WATER+.046+.060*abs(s)**2.6;
  const wide=s=>.090*max(0,1-abs(s)**2.5)**.72+.002;
  const side=(s,t,out=0)=>{
    const w=(wide(s)+out)*sin(PI/2*min(1,.10+.92*t))**.85;
    return [w,keel(s)+(rail(s)-keel(s))*t**1.55];
  };
  g.tag=BOAT;
  // Overlapping planks, each standing a little proud of the one below.
  const planks=6,tone=[0x6d4128,0x7f4f30,0x74462b,0x8a5835,0x7b4b2e,0xa06a3f];
  for(const d of [-1,1])for(let k=0;k<planks;k++)g.grid(30,3,(u,v,i,j)=>{
    const s=u*2-1,t=(k+[0,.04,.96,1][j])/planks,[w,y]=side(s,t,[.0005,.0062,.0022,.0005][j]);
    g.vertex(d*w,y,s*L,tone[k],[.45,1.05,.96,.60][j]);
  },false);
  // Pale inside, with ribs, a floor to stand on and three benches.
  for(const d of [-1,1])g.grid(24,5,(u,v)=>{const s=(u*2-1)*.985,[w,y]=side(s,.16+.84*v,-.004);g.vertex(d*w,y,s*L,0xc08a55,.55+.45*v)},false);
  for(let i=-4;i<=4;i++){
    const s=i/5.2,rib=[];
    for(let j=-6;j<=6;j++){const [w,y]=side(s,abs(j)/6,-.006);rib.push(V(Math.sign(j)*w,max(y,keel(s)+.006),s*L))}
    g.cord(rib,.0034,0x93602f,5);
  }
  g.grid(4,12,(u,v)=>{const s=(v*2-1)*.80;g.vertex((u*2-1)*wide(s)*.66,WATER+.008,s*L,0xa8743f,.72+.16*(Math.floor(u*4)%2))},false);
  if(!ferry)for(const z of [.118,.020,-.170]){
    const s=z/L,w=wide(s)*.97;
    g.grid(3,7,(u,v,i,j)=>{const a=j*TAU/7;g.vertex((u*2-1)*w,WATER+.030+.0035*cos(a),z+.013*sin(a),0xc9935a,.8+.2*cos(a))},false);
  }
  // A rounded rail with a twist of gold rope along it.
  for(const d of [-1,1]){
    const line=[],rope=[];
    for(let i=0;i<=40;i++){
      const s=i/20-1,x=d*(wide(s)+.002),y=rail(s)+.002;
      line.push(V(x,y,s*L));rope.push(V(x+d*(.0058+.0016*sin(i*2.1)),y-.006+.0016*cos(i*2.1),s*L));
    }
    g.cord(line,.0062,0xd7a468,7);g.cord(rope,.0026,0xffd37a,5);
  }
  // Stem and stern grow on and curl up like young ferns.
  for(const d of [-1,1]){
    const size=d>0?1:.86,path=[V(0,keel(.8)-.004,d*L*.80),V(0,keel(.95)+.012,d*L*.965),V(0,rail(1)+.004,d*(L+.014)),V(0,rail(1)+.052*size,d*(L+.040*size))];
    const c=V(0,rail(1)+.100*size,d*(L+.016*size));
    for(let i=0;i<=15;i++){const a=-.35+i*.50,r=.040*size*(1-i/17.5);path.push(V(0,c.y+r*sin(a)*1.05,c.z+d*r*cos(a)))}
    const bent=curve(path,64);
    g.cord(bent,bent.map((_,i)=>{const t=i/64;return .0125*(1-.62*t)*(t<.05?.6+8*t:1)+.0006}),0xa86f40,9);
    const tip=path.at(-1);g.bean(0,tip.y,tip.z,.0085*size,.0085*size,.0085*size,0xffc96b,10,7,0);
  }
  // Mast, with the yard the petal hangs from.
  const mz=.158;
  g.cord(curve([V(0,WATER+.006,mz),V(0,WATER+.22,mz+.004),V(0,WATER+.475,mz-.004)],10),[.0068,.0066,.0064,.0062,.006,.0057,.0053,.005,.0046,.0042,.0036],0xb07a48,8);
  g.bean(0,WATER+.480,mz-.004,.0085,.0095,.0085,0xffc96b,10,7,0);
  // One big petal, cupped by a following wind. Two stays hold its corners.
  const sail=(u,t)=>{
    const a=u*2-1,w=.152*sin(PI*min(1,.16+.84*t)**.80)**.72*(1-.10*t);
    const belly=.090*sin(PI*min(1,.08+.86*t))*(1-.55*a*a);
    return V(a*w,WATER+.135+.345*t-.030*a*a*(1-t)+.010*a*a,mz+.010+belly);
  };
  g.tag=BOAT+.15;
  g.grid(16,18,(u,t)=>{const p=sail(u,t);g.raw(p.x,p.y,p.z,u,t,0)},false);
  g.tag=BOAT;
  for(const d of [0,1]){
    const p=sail(d,.05),s=.02,q=V((d*2-1)*wide(s),rail(s)+.004,s*L);
    g.cord(curve([p,p.clone().lerp(q,.5).add(V(0,-.012,0)),q],6),.0015,0xffe0a0,4);
  }
  // A paper lantern swings from the stern.
  const lz=-L-.046,ly=rail(1)+.052;
  g.cord([V(0,ly+.085,-L-.030),V(0,ly+.028,lz)],.0014,0xffe0a0,4);
  for(const h of [-.024,.024])g.lathe(0,ly+h,lz,[[-.004,.006],[0,.013],[.004,.006]],0xd7a468,10);
  g.tag=BOAT+.3;g.bean(0,ly,lz,.021,.025,.021,0xffb04a,14,10,0);
  if(!crew)return;
  // Three of them under way, backs to us. One steers.
  g.tag=BOAT;
  for(const [z,k,cap,lean] of [[-.118,1.06,0xd9432f,-.010],[-.022,.90,0x4f9fd0,.014],[.074,1,0xe06a3a,-.004]]){
    const y=WATER+.008,X=lean;
    g.lathe(X,y,z,[[0,.017*k],[.016*k,.021*k],[.034*k,.017*k],[.046*k,.014*k]],0xf3dfc2,14);
    g.lathe(X,y+.042*k,z,[[0,.012*k],[-.003*k,.033*k],[.004*k,.039*k],[.016*k,.034*k],[.027*k,.021*k],[.033*k,.007*k],[.034*k,0]],cap,20);
    for(let i=0;i<7;i++){const a=i*2.4,r=(i?.026:.004)*k;g.bean(X+r*sin(a),y+(.042+(i?.021:.033))*k,z+r*cos(a),.0048*k,.0026*k,.0048*k,0xfff3dc,8,5,0)}
    // A rolled blanket on the back.
    g.cord([V(X-.016*k,y+.030*k,z-.021*k),V(X+.016*k,y+.030*k,z-.021*k)],.0075*k,0x8a6a9a,9);
  }
  g.cord([V(.020,WATER+.085,-.128),V(.050,WATER+.045,-.215),V(.066,WATER-.030,-.315)],.0032,0xb07a48,6);
}
export function motes(g,rand){
  // Lit seeds and loose petals on the evening air.
  for(let i=0;i<54;i++){
    g.tag=DRIFT+(i*.618%1)*.47;
    const x=rand()*3-.7,y=.02+rand()**1.4*1.25,z=-.22-rand()*2.6,r=(.0018+.003*rand())*(1-.2*z);
    if(i%5)g.bean(x,y,z,r,r,r,i%2?0xffc978:0xffe9b8,4,2);
    else g.leaf(x,y,z,i,r*8,r*2.6,r*2,0xff9fb0);
  }
}

// ----------------------------------------------------------- the room's edge
// A low reef at the foot of the glass, grown onto the real floor. It stays
// under the ledge and leaves the pick-up side of the lane thin.
export function reef(g,l,w,home){
  const floor=l.floor-l.y,rand=random(home?611:287),depth=reach(l);
  for(let i=0;i<30;i++){
    const t=(i+.5)/30*2-1,X=t*w*.97,tall=.45+.55*abs(t)**1.5;
    const r=(.042+.045*rand())*(.75+.5*abs(t));
    g.tag=ROCK;
    g.bean(X,floor+r*.25,.03+.05*rand(),r*1.3,r*(.7+.7*tall*rand()),r*.8,[0x4d5b6b,0x5d6472,0x46616a][i%3],9,5,.17);
    if(i%3===2)continue;
    coral(g,V(X+.02*sin(i*7),floor+r*.55,.045+.06*rand()),(.55+.75*tall)*(.8+.4*rand()),i,rand,true);
  }
  // Starfish and little cockles left by the tide.
  for(const [t,z,k] of [[-.62,.80,1],[.18,.72,.8],[.80,.78,.9]]){
    const X=t*w,Z=depth*z;
    g.tag=CORAL;
    for(let a=0;a<5;a++){
      const b=a*TAU/5+t*9;
      g.cord([V(X,floor+.008,Z),V(X+.030*k*sin(b),floor+.004,Z+.026*k*cos(b))],[.009*k,.003],0xff8a4a,6);
    }
  }
  for(let i=0;i<g.pos.length;i+=3){
    g.pos[i+1]=max(floor,min(-.13,g.pos[i+1]));
    const z=g.pos[i+2];
    g.pos[i+2]=.001+(depth-.001)*Math.tanh(max(0,z)/.15);
    const shade=.42+.58*ease((g.pos[i+1]-floor)/.09);
    for(let c=0;c<3;c++)g.colors[i+c]*=shade;
  }
}
