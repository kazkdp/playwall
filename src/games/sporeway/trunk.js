import { V,ease } from './layout.js';
import { Clay,TAU,group,random,spline } from './craft.js';
import { barkSkin,limb } from './joinery.js';
import { bender,outward,tag } from './linkage.js';
import { NODES } from './links.js';
import { blade,button,moss,retag } from './parts.js';
import { settle,tapDepth } from './track.js';

// The fallen log: one long trunk, split down the middle, with what grew on it.
const CORD=5,MOSS=7,BARK=8,PLANK=9,LEAF=11,HALF=.063,DEEP=.058,rest=.0015;
function timber(L){
  const g=new Clay(),rand=random(871),n=64,rows=Math.ceil(L*58),skin=barkSkin(0x472a1b,0x9c6a42,2.3,.17);
  const own=z=>z/L+.5,wander=v=>.0035*Math.sin(v*7+1);
  // Its ends are sawn a touch out of square, and it is thicker at the foot.
  const edge=(a,v)=>{const k=skin(a+.2*Math.sin(v*6),v*L*30)[0]*(1.03-.06*v);return [-HALF*Math.cos(a)*k+wander(v),-.004-DEEP*Math.sin(a)*k]};
  g.grid(n,rows,(u,v)=>{const a=u*Math.PI,z=(v-.5)*L,[x,y]=edge(a,v),s=skin(a+.2*Math.sin(v*6),v*L*30);g.tag=tag(BARK,own(z));g.vertex(x,y,z,s[1],s[2])},false);
  outward(g,()=>g.grid(20,rows,(u,v)=>{
    const e=Math.abs(u*2-1),z=(v-.5)*L,[x0]=edge(0,v),[x1]=edge(Math.PI,v);
    g.tag=tag(PLANK,own(z));
    g.vertex(x0+(x1-x0)*u,-.004+.004*Math.sqrt(Math.max(0,1-Math.max(0,(e-.88)/.12)**2))-rest*Math.exp(-(((u-.5)*6)**2)),z,e>.88?0xffe0a8:e>.74?0xd79a52:0xe9ad62,.93+.07*Math.sin(v*23+u*5));
  },false));
  for(const end of [0,1]){
    const draw=()=>g.grid(n,7,(u,v)=>{const a=u*Math.PI,[x,y]=edge(a,end);g.tag=tag(PLANK,end);g.vertex(x*(1-v),(y+.004)*(1-v)-.004-.006*(v===1?1:0),(end-.5)*L,v<.14?0x7d5233:v<.3?0xf6d292:0xf0bd76,v<.14?.8:1)},false);
    end?outward(g,draw):draw();
    // Bound in cord, red over straw, so that it never splits.
    for(let k=0;k<5;k++){
      const v=end?1-(.012+.0058*k)/L:(.012+.0058*k)/L,z=(v-.5)*L,p=[];
      for(let i=0;i<=30;i++){const [x,y]=edge(i/30*Math.PI,v);p.push(V(x*1.035,y*1.035-.0006,z))}
      for(let i=1;i<12;i++){const [x0]=edge(Math.PI,v),[x1]=edge(0,v);p.push(V(x0+(x1-x0)*i/12,-.0012,z))}p.push(p[0].clone());
      g.tag=tag(CORD,own(z));g.cord(p,.0031,k===0||k===4?0xd9b071:0xd2402c,7);
    }
  }
  // Snapped branches with pale broken ends and a few leaves still on them.
  for(const [v,d,a,len] of [[.20,1,.25,.060],[.47,-1,.35,.085],[.74,1,.20,.050],[.86,-1,.6,.035]]){
    const z=(v-.5)*L,at=tag(BARK,own(z)),c=V(d*HALF*.80,-.022-.03*a,z),dir=V(d*Math.cos(a),.25+.3*a,.55*d).normalize();
    const p=spline([c,c.clone().addScaledVector(dir,len*.5).add(V(0,-.004,0)),c.clone().addScaledVector(dir,len)],9);
    g.tag=at;limb(g,p,p.map((_,i)=>.0190-.0085*i/p.length+.008*(1-ease(i/5))),18,skin);
    const e=p.at(-1),from=g.parts.length;g.bean(e.x,e.y,e.z,.0102,.0102,.0102,0xf6d292,12,8,.18);retag(g,from,tag(PLANK,own(z)));
    for(let i=0;i<4;i++)blade(g,p[7+i*3],(d>0?0:Math.PI)+Math.PI/2*d*.0+i*1.7+.4,.046+.014*rand(),.0145,i%2?0x86b944:0x5e9430,{tag:tag(LEAF,own(z))});
  }
  // Colonies, with long quiet stretches of bark between them.
  for(const [v,d] of [[.12,-1],[.33,1],[.60,1],[.66,-1],[.90,1]]){
    const z=(v-.5)*L,t=tag(MOSS,own(z));
    moss(g,20,i=>{const a=(d>0?Math.PI-.10:.10)+(d>0?-1:1)*.7*rand()**1.4,[x,y]=edge(a,v);return V(x*.98,y,z+.085*(rand()-.5)*(1-i/40)*1.6)},rand,1,[0x6d9633,0x9cbd4a,0x54812e],t);
    for(let i=0;i<5;i++)blade(g,V(d*HALF*.96,-.010,z+.05*(rand()-.5)),d*Math.PI/2+1.4*(rand()-.5),.030+.02*rand(),.0085,i%2?0x8db443:0x5f9630,{rise:.9,tag:tag(LEAF,own(z))});
  }
  for(const [v,d,k] of [[.33,1,.9],[.345,1,.6],[.66,-1,1],[.645,-1,.62],[.675,-1,.5]]){const from=g.parts.length,z=(v-.5)*L;button(g,V(d*(HALF-.006),-.010,z),k,d*1.5);retag(g,from,tag(MOSS,own(z)))}
  for(const [v,d] of [[.52,1],[.27,-1]])for(let k=0;k<4;k++){
    const z=(v-.5)*L+.021*k,s=.024-.003*k,a=d>0?2.55:.6,[x,y]=edge(a,v),from=g.parts.length;
    g.lathe(x,y,z,[[-.0046,0],[-.0040,s*.5,undefined,0xe2bd8a],[-.0010,s,undefined,0xfff0cf],[.0010,s*.92,undefined,0xf6c47c],[.0026,s*.76,undefined,0xe0883a],[.0034,s*.58,undefined,0x9c4a20],[.0042,s*.4,undefined,0xc4662a],[.0046,0,undefined,0x8a3f1c]],0xe98d3c,24,.05);
    retag(g,from,tag(MOSS,own(z)));
  }
  return g;
}
export function trunk(parent,s,u){
  const root=group(parent),bend=bender(root,u);
  const views=s.track.pieces.map(p=>{
    const L=p.design.end.z-p.design.start.z,x=Array.from({length:NODES},()=>V());
    const v={x,side:x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:-L/2,p,at:-9};
    bend.view(timber(L),v);return v;
  });
  return k=>{
    const grow=ease(k);root.visible=k>.001;
    for(const v of views){
      const {p}=v,e=p.slot??p.design,load=e.piece||e.temporary?.008*e.load:0,size=grow*p.scale;
      if(!p.slot)v.at=-9;else if(v.at<0)v.at=s.clock;
      v.wave=p.slot?s.clock-v.at:9;v.focus=p.focus;bend.grow(size);
      const ct=Math.cos(p.tilt),st=Math.sin(p.tilt),cy=Math.cos(p.rotation),sy=Math.sin(p.rotation);
      for(let i=0;i<NODES;i++){
        const t=i/(NODES-1),z=(t-.5)*v.length*size;
        // It gives under weight, and dips where the first foot tests it.
        const y=settle(p)-load*Math.sin(Math.PI*t)-tapDepth*e.pulse*(1-ease((t*v.length-.021)/.055));
        const Y=y*ct-z*st,Z=y*st+z*ct;
        v.x[i].set(p.pos.x+Z*sy,p.pos.y+Y,p.pos.z+Z*cy);v.side[i].set(cy,0,-sy);
      }
    }
  };
}
