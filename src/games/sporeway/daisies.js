import { Mesh } from 'three';
import { V,ease } from './layout.js';
import { Clay,TAU,group,random,spline } from './craft.js';
import { LOG,PROUD,WIDE,crest } from './wheels.js';
import { pushpin } from './parts.js';
import { bodies,pillar } from './turners.js';
import { PETAL,PATH,SEED,GREEN,DEW,BARK,CAP,CUT,LIFT,finish,carved,ribbon,landing,limb,barkSkin,tuft,blend } from './joinery.js';

// Four flowers and a log for wheels.js to turn. Each is one draw, plus its
// stalk, and every one of them carries the same path with the same joints.
const gold={col:0xffc636,tip:0xffb01f,rim:0xffe28a},cream={col:0xf6dfae,tip:0xf0c987,rim:0xfff6dc},wood={col:0xeab064,tip:0xe2a152,rim:0xffd696,kind:CUT};
const skins={daisy:gold,lily:{col:0xffcf4a,tip:0xffb52e,rim:0xfff0ae},toadstool:cream,poppy:gold,log:wood,
  starfish:{col:0xffe2a8,tip:0xf6c987,rim:0xfff6e0},moth:{col:0xffd768,tip:0xffb938,rim:0xfff3c4},cone:cream,
  comb:{col:0xfff0b4,tip:0xffe08a,rim:0xfffbe6},geode:{col:0xf4ecff,tip:0xd8c8fa,rim:0xffffff}};

// One petal: `shape(v)` is its outline, 0 to 1, and `lift(v,q)` its height.
// Wherever it meets the path it tucks itself underneath.
function petal(g,f,angle,from,to,wide,{shape,lift,col,base,tip,lean=0,n=8,m=16,kind=PETAL}){
  const c=Math.cos(angle),s=Math.sin(angle),L=to-from,exit=-f.bend*f.side,entry=Math.PI-exit;
  g.tag=kind;
  g.grid(n,m,(u,w)=>{
    const v=1-(1-w)**1.5,q=u*2-1,x=q*wide*Math.max(.02,shape(v))+lean*v*v,z=from+L*v;
    const X=x*c+z*s,Z=z*c-x*s;let y=lift(v,q);
    for(const a of [exit,entry]){
      const along=X*Math.sin(a)+Z*Math.cos(a),off=Math.abs(X*Math.cos(a)-Z*Math.sin(a));
      if(along>0)y+=(Math.min(y,crest(f.look,Math.min(1,along/f.reach))-.007)-y)*(1-ease((off-WIDE*.95)/.022));
    }
    g.vertex(X,y,Z,v<.3?blend(base,col,v/.3):blend(col,tip,(v-.52)/.44),(.66+.34*ease(v*2.2))*(1-.13*(1-Math.abs(q))**6));
  },false);
}
// Directions that leave room for the path, spread over both sides of it.
function* between(f,n,inset){
  const exit=-f.bend*f.side,entry=Math.PI+f.bend*f.side;
  for(const [a,b] of [[exit,entry],[entry,exit+TAU]])for(let i=0;i<n;i++)yield a+inset+(b-a-2*inset)*(n>1?i/(n-1):.5);
}
function path(g,f){
  const skin={...skins[f.look],look:f.look};
  ribbon(g,{angle:-f.bend*f.side,to:f.reach,tongue:true,...skin});
  ribbon(g,{angle:Math.PI+f.bend*f.side,to:f.reach,tongue:false,...skin});
  // A stud marks the middle of the ball, where two paths pivot.
  const a=-f.bend*f.side;g.tag=SEED;
  for(let i=0;i<9;i++){const q=i/8*TAU,r=i<8?.013:0;g.bean(f.reach*Math.sin(a)+r*Math.sin(q),LIFT,f.reach*Math.cos(a)+r*Math.cos(q),i<8?.0022:.005,.0018,i<8?.0022:.005,0xfff1c4,8,4,0)}
}
function dew(g,f,rand,count,height){
  g.tag=DEW;
  for(const a of between(f,count,.5)){
    const r=f.reach*(.42+.3*rand()),k=.0024+rand()*.0024;
    g.bean(r*Math.sin(a),height(r/f.reach)+k*.6,r*Math.cos(a),k,k*.8,k,0xcfeaf2,9,6,0);
  }
}
function daisy(f,rand){
  const g=new Clay(),R=f.reach,k=Math.min(1,R/.25),white=0xfff8ee;
  const blade=v=>Math.sqrt(Math.max(0,1-Math.max(0,(v-.86)/.14)**2))*(.55+.45*ease(v/.5));
  for(const [layer,n,len,droop] of [[0,9,.93,.030],[1,8,.84,.014],[2,7,.62,-.004]])for(const a of between(f,n,.30+.05*layer)){
    const twist=(rand()-.5)*.004,far=len*R*(.95+.07*rand()),sink=droop*(.8+.5*rand());
    petal(g,f,a+(rand()-.5)*.06,.028,far,.0185*k,{shape:blade,base:0xe9e3b0,col:white,tip:layer?0xffe9ee:0xffd4e0,lean:(rand()-.5)*.012,
      lift:(v,q)=>.002+.004*layer+.011*Math.sin(v*1.9)-sink*v*v*v+.0032*q*q*Math.sin(Math.PI*v)+twist*q*v+.0011*Math.cos(q*9.4)*v});
  }
  path(g,f);
  // Seeds set in a sunflower spiral on a low cushion.
  g.tag=SEED;
  const H=.0118;
  g.grid(30,6,(u,v)=>{const q=u*TAU,r=.037*Math.sin(v*Math.PI/2+.0001);g.vertex(r*Math.sin(q),H+.0045*Math.cos(v*Math.PI/2),r*Math.cos(q),0xb5651d,.6)});
  for(let i=0;i<110;i++){
    const r=.0036*Math.sqrt(i+.4),q=i*2.39996,t=r/.04;
    g.bean(r*Math.sin(q),H+.0045*Math.sqrt(Math.max(0,1-t*t)),r*Math.cos(q),.0021,.0024+.001*t,.0021,t>.72?0xffcf45:t>.4?0xf09a22:0xc76a1a,6,4,0);
  }
  dew(g,f,rand,4,t=>.012);
  return g;
}
function lily(f,rand){
  const g=new Clay(),R=f.reach,pad=R*.97;
  // The pad below: a notched round leaf with an upturned, wine-red edge.
  g.tag=GREEN;
  g.grid(64,12,(u,v)=>{
    const a=u*TAU,r=pad*v*(1+.012*Math.sin(a*7)),rib=Math.abs(Math.sin(a*9))**.3;
    g.vertex(r*Math.sin(a),-.021+.013*ease((v-.86)/.14)+.0016*Math.sin(a*5)*v-.0016*(1-rib)*v,r*Math.cos(a),v>.95?0xc8685a:blend(0x8ccc68,0x4aa858,v*1.6),(.72+.32*rib)*(.85+.2*v));
  });
  const shape=v=>Math.sin(Math.PI*Math.min(1,.1+.9*v**.8))**.62*(v>.97?.25:1);
  for(const [layer,n,len,high] of [[0,6,.86,.012],[1,5,.72,.036],[2,4,.50,.046]])for(const a of between(f,n,.47+.06*layer)){
    const up=high*(.9+.25*rand());
    petal(g,f,a+(rand()-.5)*.05,.03,R*len,.034*Math.min(1,R/.2),{shape,base:0xfff3c9,col:layer?0xffe4ec:0xffc2d6,tip:layer?0xff8fb6:0xee5f97,n:10,
      lift:(v,q)=>-.006+.004*layer+up*v**1.7+.016*q*q*Math.sin(Math.PI*Math.min(1,v*.9+.12))});
  }
  path(g,f);
  // A seed pod like a shower rose, in a low fringe of stamens.
  g.tag=SEED;
  g.grid(30,5,(u,v)=>{const q=u*TAU,r=.032*Math.min(1,v*1.3);g.vertex(r*Math.sin(q),.0165-.012*ease((v-.74)/.26),r*Math.cos(q),v>.7?0xd9a63a:0xf3d467,.9)});
  for(let i=0;i<13;i++){const r=i?i<6?.013:.024:0,q=i*(i<6?TAU/5:TAU/7);g.bean(r*Math.sin(q),.0168,r*Math.cos(q),.0031,.0014,.0031,0x8a9a3a,8,4,0)}
  for(const a of between(f,17,.6)){const r=.036+.016*rand(),q=a+rand()*.1;g.cord([V(.03*Math.sin(q),.006,.03*Math.cos(q)),V(r*Math.sin(q),.02+.008*rand(),r*Math.cos(q))],[.0011,.0022],0xffc23c,5)}
  dew(g,f,rand,2,()=>-.008);
  return g;
}
function poppy(f,rand){
  const g=new Clay(),R=f.reach;
  // Four or six great crumpled petals, thin as silk.
  const shape=v=>Math.sin(Math.PI*(.12+.62*v))**.8*Math.sqrt(Math.max(0,1-Math.max(0,(v-.84)/.16)**2));
  for(const [layer,n,len] of [[0,3,.93],[1,2,.80]])for(const a of between(f,n,layer?.95:.62)){
    const s=rand()*9;
    petal(g,f,a,.016,R*len,R*.40,{shape,base:0xe9f2ff,col:0x58a4ee,tip:layer?0x7cc1fb:0x3d7fe0,n:22,m:20,
      lift:(v,q)=>-.006+.015*layer*ease(v*2)+.020*v**1.5+.022*q*q*v+v*(.0032*Math.sin(q*17+s)+.0022*Math.sin(q*29+v*9+s)+.0026*Math.sin(v*16+q*5+s))});
  }
  path(g,f);
  g.tag=SEED;
  g.bean(0,.0125,0,.014,.007,.014,0x9cb850,16,8,0);
  for(let i=0;i<8;i++){const q=i/8*TAU;g.cord([V(0,.0198,0),V(.0125*Math.sin(q),.0152,.0125*Math.cos(q))],.0011,0xeedf8a,5)}
  // A thick ring of stamens either side of the path, lower where feet pass.
  for(let i=0;i<120;i++){
    const q=i*2.39996,r=.019+.026*((i*.618)%1);
    const near=Math.min(Math.abs(Math.sin(q+f.bend*f.side)),Math.abs(Math.sin(q-f.bend*f.side))),h=.0145+.013*ease((near-.45)/.3)*(.6+.5*rand());
    g.cord([V(.012*Math.sin(q),.009,.012*Math.cos(q)),V(r*.72*Math.sin(q),h*.94,r*.72*Math.cos(q)),V(r*Math.sin(q),h,r*Math.cos(q))],.0006,0xfff0b8,3);
    g.bean(r*Math.sin(q),h+.0008,r*Math.cos(q),.0025,.0016,.0025,i%3?0xffb327:0xffd257,6,4,0);
  }
  return g;
}
const caps=[[0xd8261c,0xf2492c],[0xe98a1e,0xffb23e],[0x8d3fb4,0xb466d6],[0xd8261c,0xf2492c]];
function toadstool(f,rand){
  const g=new Clay(),R=f.reach*.93,[deep,light]=caps[f.i%4];
  const top=t=>.0015+.021*(1-t*t)-.030*Math.max(0,(t-.72)/.28)**2.4;
  g.tag=CAP;
  g.grid(72,16,(u,v)=>{
    const a=u*TAU,t=Math.sin(v*Math.PI/2),r=R*t*(1+.012*Math.sin(a*5+f.i)+.008*Math.sin(a*11));
    g.vertex(r*Math.sin(a),top(t),r*Math.cos(a),blend(light,deep,(t-.25)/.6),(.97-.2*t*t)*(1-.05*Math.abs(Math.sin(a*26))*t));
  });
  // The skin folds over a rounded edge onto deep cream gills.
  g.tag=GREEN;
  g.grid(144,7,(u,v,i)=>{
    const a=u*TAU,edge=1+.012*Math.sin(a*5+f.i)+.008*Math.sin(a*11),r=R*(edge-.9*v**1.1+.004*Math.sin(v*9));
    const fold=i%2?1:0;
    g.vertex(r*Math.sin(a),top(1)-.003*ease(v*9)+.018*Math.sin(v*Math.PI*.55)-fold*.011*Math.sin(Math.PI*Math.min(1,v*1.05))**.6,r*Math.cos(a),v<.1?deep:0xffedcb,v<.1?.8:(fold?1.02:.52)*(1-.4*v));
  });
  // Warts left from its veil, thickest near the crown, clear of the path.
  g.tag=CAP;
  const exit=-f.bend*f.side,entry=Math.PI+f.bend*f.side;
  for(let i=0;i<58;i++){
    const q=i*2.39996,t=.24+.68*Math.sqrt((i+.5)/58),r=R*t,k=(.0105-.0055*t)*(.65+.7*rand());
    let clear=1;for(const a of [exit,entry])if(Math.cos(q-a)>0)clear=Math.min(clear,Math.abs(Math.sin(q-a))*r-k);
    if(clear<WIDE+.003)continue;
    g.bean(r*Math.sin(q),top(t)+.0006,r*Math.cos(q),k,k*.42,k*(.8+.35*rand()),0xfff3d6,11,7,.12);
  }
  path(g,f);
  // The path meets at a low crown in the same cream.
  g.tag=CAP;g.lathe(0,0,0,[[.019,.034],[.0262,.031],[.0268,.027],[.0262,.014],[.0266,0]],0xfff0cf,26,.02);
  dew(g,f,rand,3,t=>top(t));
  return g;
}
// A barrel sawn flat along one side. The flat is the path.
function barrel(f,rand){
  const g=new Clay(),{r,axis}=LOG,L=f.d-.0025,n=64,lip=Math.acos(axis/r);
  const skin=barkSkin(0x4f3020,0x9a6a42,f.i*3.1,.12);
  const at=(a,i,k=1)=>{const w=r*skin(a+.6*Math.sin(i*.15),i*2)[0]*k,y=Math.cos(a)*w;return [Math.sin(a)*w,Math.min(axis,y)]};
  g.grid(n,34,(u,v,i,j)=>{
    const a=u*TAU,near=Math.min(a,TAU-a),cut=near<lip*1.02,[x,y]=at(a,j),z=-L+2*L*v;
    const s=skin(a+.6*Math.sin(j*.15),j*2);
    g.tag=cut?CUT:BARK;
    g.vertex(x,cut?axis:y,z,cut?near>lip*.86?0xffdca0:0xe9ad62:s[1],cut?.95:s[2]*(j<1||j>33?.7:1));
  });
  for(const end of [-1,1]){
    g.tag=CUT;
    g.grid(n,7,(u,v)=>{const a=u*TAU,[x,y]=at(a,end<0?0:34,1);g.vertex(x*(1-v),y*(1-v),end*(L+.0004),v<.13?0x7d5233:0xf0bd76,v<.13?.8:1)});
    // Two turns of cord keep the bark from splitting.
    for(const back of [.012,.019]){
      const p=[];for(let i=0;i<=48;i++){const a=i/48*TAU,cut=Math.min(a,TAU-a)<lip,w=r*1.005;p.push(V(Math.sin(a)*w,Math.min(axis+(cut?-.0012:0),Math.cos(a)*w),end*(L-back)))}
      g.tag=GREEN;g.cord(p,.0036,0xd9b071,7);
    }
  }
  // Moss, shelf fungi and little sprouts, to look at while it rolls.
  for(let i=0;i<46;i++){
    const a=Math.PI*(.5+.9*rand())*(rand()<.5?-1:1)+(rand()<.5?0:.4),z=(rand()*1.6-.8)*L,k=.007+.012*rand();
    if(Math.cos(a)>.35)continue;
    g.tag=GREEN;g.bean(r*.97*Math.sin(a),r*.97*Math.cos(a),z,k,k*.62,k*1.5,[0x6d9633,0x8db443,0x54812e][i%3],9,6,.2);
    if(i%3===0)g.leaf(r*Math.sin(a),r*Math.cos(a),z,Math.sign(Math.sin(a))*Math.PI/2+rand()-.5,.022+.02*rand(),.005,.01*rand(),0xa9c94e);
  }
  for(const [a,z] of [[1.9,-.4],[-2.3,.25],[2.8,.5]])for(let k=0;k<4;k++){
    const q=a+k*.13,w=.021-.003*k;
    g.tag=CAP;g.bean(r*1.02*Math.sin(q),r*1.02*Math.cos(q),z*L+k*.017,w,.0042,w*.9,k%2?0xf29a3c:0xffb95e,14,6,.06);
    g.bean(r*1.02*Math.sin(q),r*1.02*Math.cos(q)-.0024,z*L+k*.017,w*.9,.003,w*.8,0xfff0cf,12,5,.05);
  }
  return g;
}
// A round landing in the middle, where the two halves of a path meet.
function hub(g,f){
  const {col,tip,rim}=skins[f.look],y=crest(f.look,0)+LIFT;
  g.tag=PATH;g.lathe(0,0,0,[[y-.012,.030,undefined,rim],[y-.001,.0345,undefined,rim],[y+.0016,.0330,undefined,rim],[y+.0018,.0300,undefined,rim],[y+.0006,.0275,undefined,tip],[y+.0004,0,undefined,col]],col,36);
}
const blooms={daisy,lily,poppy,toadstool,log:barrel};
// The rest share one recipe: a body of their own under the same path.
for(const [look,body] of Object.entries(bodies))blooms[look]=(f,rand)=>{const g=new Clay();body(g,f,rand);path(g,f);hub(g,f);return g};

// Stalks, each after its own kind, rooted in a tuft on the floor.
function stalk(f,floor){
  if(bodies[f.look])return pillar(f,floor);
  const g=new Clay(),rand=random(77+f.i*31),h=f.c.y-floor,{x,z}=f.c,thick=f.look==='toadstool',p=[],r=[];
  const sway=thick?.016:.03,under=thick?.004:.018;
  for(let k=0;k<=34;k++){
    const t=k/34,b=Math.sin(t*Math.PI)*sway;
    p.push(V(x+b*Math.sin(f.i*2.2+t*2),floor+(h-under)*t,z+b*Math.cos(f.i*2.2+t)));
    r.push(thick?.030+.020*(1-ease(t*5))-.006*t+.007*ease((t-.9)/.1):(f.look==='poppy'?.0085:.0115)+.007*(1-ease(t*4)));
  }
  g.tag=thick?CAP:GREEN;
  if(thick){
    limb(g,p,r,28,(a,i)=>{const k=Math.abs(Math.sin(a*9+Math.sin(i*.4)))**.5;return [.97+.04*k,0xfff0d4,(.72+.28*k)*(.8+.2*Math.min(1,i/8))]});
    // A torn skirt, and scales round the swollen foot.
    const at=p[27];
    g.grid(52,7,(u,v)=>{const a=u*TAU,w=.024+.034*v**1.3+.003*Math.sin(a*9)*v;g.vertex(at.x+w*Math.sin(a),at.y-.034*v*v-.006*Math.abs(Math.sin(a*6.5))*v*v,at.z+w*Math.cos(a),v>.84?0xffd9a0:0xfff4df,.72+.28*Math.abs(Math.sin(a*13)))});
    for(let i=0;i<22;i++){const a=i*2.4,t=i/22,q=p[1+Math.floor(t*4)],w=r[1+Math.floor(t*4)];g.bean(q.x+w*Math.sin(a),q.y+.012*rand(),q.z+w*Math.cos(a),.008,.005,.008,i%2?0xe8b98a:caps[f.i%4][1],8,5,.1)}
    // A young one, still a button, beside it.
    for(const [a,d,s] of [[.9,.10,1],[2.3,.125,.66]]){
      const X=x+d*Math.sin(a+f.i),Z=z+d*Math.cos(a+f.i);
      g.lathe(X,floor,Z,[[0,.020*s],[.03*s,.016*s],[.085*s,.013*s]],0xfff0d4,14,.03);
      g.grid(26,9,(u,v)=>{const q=u*TAU,b=v*Math.PI/2,w=.036*s*Math.cos(b);g.vertex(X+w*Math.sin(q),floor+.076*s+.034*s*Math.sin(b),Z+w*Math.cos(q),v>.5?caps[f.i%4][1]:caps[f.i%4][0],.8+.2*v)});
      for(let i=0;i<11;i++){const q=i*2.4,b=.3+1.1*i/11,w=.036*s*Math.cos(b);g.bean(X+w*Math.sin(q),floor+.076*s+.034*s*Math.sin(b),Z+w*Math.cos(q),.0045*s,.003*s,.0045*s,0xfff3d6,8,5,.1)}
    }
  }else{
    const green=f.look==='lily'?[0x8a7a3e,0x6e8f3c]:[0x5f8f30,0x86b040];
    limb(g,p,r,16,(a,i)=>{const k=Math.abs(Math.sin(a*4+i*.05))**.6;return [.93+.08*k,k>.5?green[1]:green[0],.74+.28*k]});
    // Sepals cup the flower from below.
    for(let k=0;k<11;k++){const q=k/11*TAU;g.leaf(x+.007*Math.sin(q),f.c.y-.024,z+.007*Math.cos(q),q,Math.min(.07,f.reach*.36),.011,-.020,k%2?0x7fae37:0x6c9a30)}
    g.lathe(x,f.c.y-.032,z,[[0,.011],[.008,.021],[.015,.026],[.019,.012]],0x7fae37,18,.03);
    if(f.look==='poppy'){
      // Fine hairs catch the light, and a bud nods on its own stem.
      g.tag=GREEN;for(let i=0;i<90;i++){const q=i*2.4,at=p[2+Math.floor(i/90*31)];g.cord([at,V(at.x+.019*Math.sin(q),at.y+.004,at.z+.019*Math.cos(q))],[.0008,.0002],0xd6dfa0,3)}
    }
    for(const [t,q,len] of [[.34,1+f.i,.15],[.5,3.6+f.i,.11]]){
      const at=p[Math.round(t*34)],s=spline([at,V(at.x+len*.5*Math.sin(q),at.y+len*.75,at.z+len*.5*Math.cos(q)),V(at.x+len*.95*Math.sin(q),at.y+len*1.05,at.z+len*.95*Math.cos(q)),V(at.x+len*1.12*Math.sin(q),at.y+len*.9,at.z+len*1.12*Math.cos(q))],7);
      g.tag=GREEN;g.cord(s,s.map((_,i)=>.0062-.0028*i/s.length),green[1],8);
      const e=s.at(-1),tint={daisy:0xfff3ea,lily:0xf27fae,poppy:0x4d97ea}[f.look];
      for(let k=0;k<6;k++){g.tag=PETAL;const a=k/6*TAU;g.grid(4,8,(u,v)=>{const b=a+(u-.5)*1.5+v*.5,w=.016*Math.sin(Math.PI*(.1+.86*v))**.8;g.vertex(e.x+w*Math.sin(b),e.y-.012+.044*v,e.z+w*Math.cos(b),tint,.62+.38*v)},false);g.tag=GREEN;g.leaf(e.x+.008*Math.sin(a),e.y-.012,e.z+.008*Math.cos(a),a,.012,.007,.022,green[0])}
    }
    // Long leaves with a folded rib, arching out and over.
    for(let i=0;i<6;i++){
      const at=p[2+i*2],q=i*2.4+f.i,len=(f.look==='daisy'?.17:.14)*(1.15-.08*i),wide=f.look==='poppy'?.016:.026;
      g.tag=GREEN;
      g.grid(8,16,(u,v)=>{
        const e=u*2-1,w=wide*Math.sin(Math.PI*Math.min(1,.06+.94*v**.85))*(1+(f.look==='poppy'?.35:.12)*Math.sin(v*34))*e,d=len*v;
        g.vertex(at.x+(r[2+i*2]*.6+d)*Math.sin(q)+w*Math.cos(q),at.y+len*(.62*v-.82*v*v)+Math.abs(e)*.008,at.z+(r[2+i*2]*.6+d)*Math.cos(q)-w*Math.sin(q),Math.abs(e)<.2?0xa6c95a:i%2?0x5e9430:0x6ea338,.68+.3*v);
      },false);
    }
  }
  tuft(g,x,floor,z,rand,thick?1.1:.85);
  return g;
}
// Forked posts that the logs roll in.
function cradles(w,floor){
  const g=new Clay(),rand=random(417),spots=[];
  for(const part of w.parts){
    const last=part.list.length;
    for(let i=0;i<=last;i++)spots.push(part.start.z+2*part.d*i+(i?i===last?-.055:0:.055));
  }
  const {x}=w.list[0].c,y=w.list[0].c.y;
  spots.forEach((z,k)=>{
    const split=y-.15,bend=.02*Math.sin(k*2.3),skin=barkSkin(0x4a2d1c,0x8f6240,k*5);
    const trunk=spline([V(x+bend*2,floor,z),V(x-bend,floor+(split-floor)*.4,z+bend*.5),V(x+bend*.5,floor+(split-floor)*.8,z),V(x,split+.02,z)],9);
    g.tag=BARK;limb(g,trunk,trunk.map((_,i)=>.021+.020*(1-ease(i/7))+.006*ease((i-20)/8)),22,skin);
    for(const d of [-1,1]){
      const arm=spline([V(x,split-.01,z),V(x+d*.045,split+.045,z),V(x+d*.083,y-.045,z),V(x+d*.085,y+.006,z),V(x+d*.092,y+.05,z+.006*d)],7);
      limb(g,arm,arm.map((_,i)=>.017-.007*i/arm.length),16,skin);
      const top=arm.at(-1);g.tag=CUT;g.bean(top.x,top.y,top.z,.0098,.0025,.0098,0xf0bd76,12,5,0);
      g.tag=GREEN;for(let i=0;i<4;i++)g.leaf(top.x-d*.002,top.y-.014-.02*i,top.z,d*(1.1+i*.6)+i,.034,.010,.012,i%2?0x7fae37:0x5f9630);
      g.tag=BARK;
    }
    tuft(g,x+bend*2,floor,z,rand);
  });
  return g;
}
// How high the lock button sits in each heart, and what it looks like.
const seats={daisy:[.0160,'red'],lily:[.0172,'rose'],poppy:[.0200,'gold'],toadstool:[.0266,'red'],log:[LOG.axis-.001,'wood'],
  starfish:[.0160,'blue'],moth:[.0160,'rose'],cone:[.0160,'red'],comb:[.0160,'wood'],geode:[.0160,'blue']};
export function daisies(parent,s,u){
  const w=s.track.wheels,root=group(parent),{floor}=s.layout;
  // A single poppy fills much more of the view than the geared flowers.
  // Light the overlapping petals and the stalk on their existing vertices.
  const large=!!s.def.parts&&w.list[0].look==='poppy',still=large?carved(u):finish(u);
  const shapes=new Map(),pins=new Map();
  const views=w.list.map(f=>{
    const own=large?carved(u):finish(u,1),key=[f.look,f.side,f.reach.toFixed(4),f.look==='toadstool'||bodies[f.look]||w.roll?f.i:0].join();
    if(!shapes.has(key))shapes.set(key,blooms[f.look](f,random(811+f.i)).geometry());
    const stem=w.roll?null:stalk(f,floor).mesh(root,still.mat);
    const turn=group(root);turn.add(new Mesh(shapes.get(key),own.mat));
    const [seat,look]=seats[f.look],press=finish(u);
    if(!pins.has(look))pins.set(look,pushpin(look).geometry());
    const pin=new Mesh(pins.get(look),press.mat);turn.add(pin);
    return {f,own,turn,stem,pin,press,seat};
  });
  if(w.roll)views.push({stem:cradles(w,floor).mesh(root,still.mat)});
  // The same joint is laid into both banks.
  const docks=new Clay(),start=s.track.nodes[0],end=s.track.nodes.at(-1);
  landing(docks,start,-1,skins[w.list[0].look]);landing(docks,end,1,skins[w.list.at(-1).look]);
  const plates=docks.mesh(root,still.mat);
  return k=>{
    root.visible=k>.001;
    plates.position.y=-.02*(1-ease(k));
    for(const {f,own,turn,stem,pin,press,seat} of views){
      const grow=Math.max(.001,ease(k*1.5-(f?.i??0)*.12));
      if(stem){stem.scale.y=grow;stem.position.y=floor*(1-grow)-(f?.dip??0)}
      if(!f)continue;
      turn.scale.setScalar(grow);
      turn.position.set(f.c.x,floor+(f.c.y-floor)*grow-f.dip+(w.roll?LIFT:0)+(w.roll?.003:.009)*f.up,f.c.z);
      if(w.roll)turn.rotation.z=-f.angle;else turn.rotation.y=f.angle;
      pin.position.y=seat-.0015+PROUD*f.rise*(1-f.pin);
      press.focus.value=f.ready?1+.8*Math.sin(s.clock*6):0;
      const {closed,wave}=f.part,late=f.at*.16;
      const pulse=!f.fixed&&s.phase==='crossing'?.4+.4*Math.sin(s.clock*3.4-f.i*1.3):0;
      own.focus.value=f.focus+(large?pulse*.6:0);
      if(own.call)own.call.value=pulse;
      own.wave.value=closed?wave<late?9:wave-late:f.wave;
    }
  };
}
