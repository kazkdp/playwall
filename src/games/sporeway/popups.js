import { V,ease } from './layout.js';
import { Clay,TAU,group,random } from './craft.js';
import { WIDE } from './wheels.js';
import { spread,sunk } from './stones.js';
import { BRASS,CAP,DEW,GREEN,PATH,blend,finish,limb,tuft } from './joinery.js';
import { blade,button,moss } from './parts.js';

// The toadstools of stones.js. A cap is one model that unfolds as it rises,
// and its stem grows with it out of a torn cup.
const looks=[[0x5b2fa8,0xa678ee,0xf3e6ff],[0xd8502a,0xff9a4c,0xfff0c8],[0x0f7f86,0x4fd0c0,0xe4fff2],[0xc22f6a,0xff86ac,0xfff0f2]];
const DOME=.014;
function cap(f,rand){
  const g=new Clay(),R=f.r,[deep,light,pale]=looks[f.i%4],wave=a=>1+.010*Math.sin(a*5+f.i)+.006*Math.sin(a*11+2);
  // Level with the path across the middle, then it rolls over its edge.
  const top=t=>t<1?DOME*(1-t*t)-.004*ease((t-.8)/.2):0;
  g.tag=CAP;
  g.grid(84,26,(u,v)=>{
    const a=u*TAU,t=Math.min(1,v*1.28),q=Math.max(0,v*1.28-1)/.28;
    const r=R*wave(a)*(t*.965+.035*Math.sin(Math.min(1,q*1.5)*Math.PI/2)*(t===1?1:0))-(q>.6?.010*(q-.6):0),y=top(t)-(q?.004+.030*q**1.3:0);
    const streak=.5+.5*Math.sin(a*34+3*Math.sin(a*7));
    g.vertex(r*Math.sin(a),y,r*Math.cos(a),blend(light,deep,ease((t-.15)/.75)*(.8+.2*streak)+.2*q),(1.02-.10*t-.10*q)*(1-.07*streak*t));
  });
  // Deep gills, two lengths of them, running in to the stem.
  g.tag=GREEN;
  g.grid(168,8,(u,v,i)=>{
    const a=u*TAU,r=R*(.965-.80*v**1.05)*(1+(wave(a)-1)*(1-v)),long=i%2,short=i%4===1?ease((.55-v)/.1):1;
    g.vertex(r*Math.sin(a),-.034+.022*Math.sin(Math.min(1,v*1.25)*Math.PI/2)-long*short*.013*Math.sin(Math.PI*Math.min(1,v*1.02+.03))**.55,r*Math.cos(a),long?pale:blend(pale,deep,.35),(long?1.0:.55)*(1-.35*v));
  });
  // The pale band: the way across once it points at both banks.
  g.tag=PATH;const W=WIDE*.92;
  for(const side of [1,0])g.grid(20,34,(u,v)=>{
    const q=u*2-1,z=(v*2-1)*R*.985*(1-.035*q*q),t=Math.min(1,Math.hypot(q*W,z)/R),e=Math.abs(q);
    const lip=.0026*ease((e-.74)/.14)*ease((1.01-e)/.08),end=ease((1-Math.abs(v*2-1))*14);
    g.vertex(q*W*(.90+.10*Math.cos(v*TAU*3)),top(t)+(side?.0024*end+lip*end:-.002),z,e>.78?pale:blend(0xffd98a,0xffc25a,Math.abs(v*2-1)),side?.97+.03*Math.cos(z*260):.6);
  },false);
  // Warts either side of it, biggest near the middle.
  g.tag=CAP;
  for(let i=0;i<74;i++){
    const q=i*2.39996,t=.20+.76*Math.sqrt((i+.5)/74),r=R*t,k=(.0115-.0062*t)*(.6+.75*rand()),x=r*Math.sin(q),z=r*Math.cos(q);
    if(Math.abs(x)<WIDE+k+.002)continue;
    g.bean(x,top(t)+.0004,z,k,k*.46,k*(.8+.35*rand()),pale,12,8,.07);
  }
  g.tag=DEW;for(let i=0;i<7;i++){const a=(i%2?1:-1)*(.75+.5*rand())+(i%3?0:Math.PI),r=R*(.55+.35*rand()),k=.0022+.0026*rand();g.bean(r*Math.sin(a),top(r/R)+k*.6,r*Math.cos(a),k,k*.8,k,0xcfeaf2,9,6,0)}
  // A collar under the cap, with the two brass lugs that lock it.
  g.tag=BRASS;const p=[];for(let i=0;i<=36;i++)p.push(V(.0345*Math.sin(i/36*TAU),-.046,.0345*Math.cos(i/36*TAU)));g.cord(p,.0030,0xe8ad48,8);
  for(const d of [-1,1])g.cord([V(0,-.046,d*.033),V(0,-.047,d*.046)],[.0046,.0038],0xf0b64e,10);
  return g;
}
function stem(f,h,rand){
  const g=new Clay(),[deep,light,pale]=looks[f.i%4],p=[],r=[],lean=.012;
  for(let k=0;k<=40;k++){const t=k/40;p.push(V(lean*Math.sin(Math.PI*t)*Math.sin(f.i*2),h*t,lean*Math.sin(Math.PI*t)*Math.cos(f.i*2)));r.push(.0265+.016*(1-ease(t*3.4))+.006*ease((t-.88)/.12))}
  g.tag=CAP;limb(g,p,r,36,(a,i)=>{const k=Math.abs(Math.sin(a*11+Math.sin(i*.3)*1.2))**.5;return [.965+.045*k,blend(pale,light,.30*(1-i/40)),(.70+.30*k)*(.82+.18*Math.min(1,i/7))]});
  // A lacy skirt two thirds of the way up, striped by the gills above.
  const at=p[29];
  g.grid(72,9,(u,v)=>{const a=u*TAU,w=.026+.036*v**1.25+.0035*Math.sin(a*12)*v,tear=.004*Math.abs(Math.sin(a*9+f.i))*v*v;g.vertex(at.x+w*Math.sin(a),at.y-.030*v*v-tear,at.z+w*Math.cos(a),v>.86?light:pale,(.74+.26*Math.abs(Math.sin(a*18)))*(1-.08*v))});
  return g;
}
// The cup it broke out of, with roots, moss and a few that are still small.
function cup(f,rand){
  const g=new Clay(),[deep,light,pale]=looks[f.i%4];
  g.tag=CAP;
  for(const inner of [0,1])g.grid(54,12,(u,v)=>{
    const a=u*TAU,tear=.55+.45*Math.abs(Math.sin(a*2.5+f.i))**.7,y=.100*v*(v>.5?.5+(v-.5)*2*tear*.5+.0:1)/(v>.5?v:1)*(v>.5?1:1);
    const w=(.046+.020*Math.sin(Math.min(1,v*1.25)*Math.PI*.62)+.012*Math.max(0,v-.7)/.3)*(1+.03*Math.sin(a*7))-(inner?.0035:0);
    g.vertex(w*Math.sin(a),y-.004,w*Math.cos(a),inner?pale:v>.9?light:blend(0xd9c7a4,0xfff6e2,v),inner?.45+.4*v:(.70+.3*v)*(.93+.07*Math.sin(a*21)));
  });
  for(let i=0;i<5;i++){
    const a=i*1.257+f.i,q=[V(.045*Math.sin(a),.022,.045*Math.cos(a)),V(.075*Math.sin(a+.15),.008,.075*Math.cos(a+.15)),V((.115+.03*rand())*Math.sin(a+.1),-.004,(.115+.03*rand())*Math.cos(a+.1))];
    g.tag=CAP;g.cord(q,[.010,.0065,.002],0xe9d9b8,9);
  }
  const look=[deep,light];
  button(g,V(.088*Math.sin(f.i+1),0,.088*Math.cos(f.i+1)),1.25,f.i+1,look);button(g,V(.108*Math.sin(f.i+1.5),0,.108*Math.cos(f.i+1.5)),.8,f.i+2,look);button(g,V(.092*Math.sin(f.i+4),0,.092*Math.cos(f.i+4)),.95,f.i+4,look);
  moss(g,22,i=>{const a=i*2.4,r=.058+.05*rand();return V(r*Math.sin(a),.003,r*Math.cos(a))},rand,1.1);
  for(let i=0;i<9;i++)blade(g,V(.07*Math.sin(i*2.4),0,.07*Math.cos(i*2.4)),i*2.4,.07+.05*rand(),.010,[0x6f9a34,0x8fb544,0x54822f][i%3],{rise:1.2,fall:.8});
  tuft(g,0,0,0,rand,.8);
  return g;
}
export function popups(parent,s,u){
  const t=s.track.stones,root=group(parent),{floor}=s.layout,still=finish(u),h=t.start.y-floor-.040;
  const views=t.list.map(f=>{
    const rand=random(733+f.i*17),own=finish(u,1),base=group(root,f.c.x,floor,f.c.z);
    cup(f,rand).mesh(base,still.mat);const stalk=stem(f,h,rand).mesh(base,still.mat),hat=cap(f,rand).mesh(root,own.mat);
    return {f,own,base,stalk,hat};
  });
  return k=>{
    root.visible=k>.001;
    for(const {f,own,base,stalk,hat} of views){
      const grow=Math.max(.001,ease(k*1.5-f.i*.12)),wide=spread(f),fold=1-(wide-.56)/.44,low=sunk(f);
      base.scale.setScalar(grow);
      stalk.scale.y=Math.max(.05,(h-low+.006*fold)/h);
      hat.position.set(f.c.x,floor+(f.c.y-low-floor)*grow-.0024,f.c.z);
      // Folded, the cap is a tall egg. It lets go of its stem as it opens.
      hat.scale.set(wide*grow,(1+1.5*fold)*grow,wide*grow);
      hat.rotation.y=f.angle;
      const idle=s.phase==='crossing'&&!f.fixed;
      hat.rotation.z=idle&&!f.held?.022*Math.sin(s.clock*2.2+f.i*1.7)*(1-f.up):0;
      own.focus.value=f.focus*.7;
      own.call.value=idle?f.ready?.7+.5*Math.sin(s.clock*6):.25+.25*Math.sin(s.clock*3.4-f.i*1.3):0;
      const late=f.i*.16;own.wave.value=t.closed?t.wave<late?9:t.wave-late:f.wave;
    }
  };
}
