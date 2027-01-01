import { V,clamp,ease } from './layout.js';
import { Clay,TAU,group,paint } from './craft.js';
import { GIRTH } from './snooze.js';
import { bender,ropework,tag } from './linkage.js';

const SKIN=1,BOOT=2,EYE=3,DARK=4,WOOD=5,CAP=6;
const rings=14,lime=[0x8fdc2a,0xffdc3a];
function body(L){
  const g=new Clay();
  // One stretchy skin. Every point rides on its own place along the chain,
  // so the folds open out as the caterpillar gets longer.
  g.grid(30,rings*10,(u,v)=>{
    const q=u*TAU,fold=Math.abs(Math.sin(v*Math.PI*rings))**.62,i=Math.min(rings-1,Math.floor(v*rings));
    const end=Math.min(1,Math.sqrt(Math.min(1,v*9+.02))),r=GIRTH*(.8+.2*fold)*(.5+.5*end);
    // A flatter back makes an easy path.
    const y=Math.cos(q)*r,flat=y>0?Math.min(y,GIRTH*.985*(.5+.5*end)):y*.94;
    g.tag=tag(SKIN,v);
    g.vertex(r*1.06*Math.sin(q),flat,(v-.5)*L,lime[i%2],.72+.28*fold);
  });
  for(let i=1;i<rings;i+=2)for(const d of [-1,1]){
    const at=(i+.5)/rings,z=(at-.5)*L;
    g.tag=tag(BOOT,at);
    g.bean(d*.03,-GIRTH*.9,z,.0135,.0155,.0145,0xff7d3a,14,9,0);
    g.bean(d*.031,-GIRTH*.9-.0105,z+.004,.0155,.0075,.0185,0xe55a22,14,7,0);
  }
  return g;
}
function face(){
  const g=new Clay();
  g.tag=SKIN;g.bean(0,.008,.012,.061,.056,.054,0xffd23c,38,24,0);
  // Cheeks, a button nose and a wide, sleepy smile.
  g.tag=BOOT;
  for(const d of [-1,1])g.bean(d*.036,-.006,.049,.0125,.009,.006,0xff8f8a,14,8,0);
  g.bean(0,.007,.067,.0085,.0068,.006,0xff7d3a,14,9,0);
  g.tag=DARK;
  const smile=[];for(let i=0;i<=16;i++){const t=i/8-1;smile.push(V(.021*t,-.0135+.0075*t*t,.0625-.006*t*t))}
  g.cord(smile,.0017,0x5a2a1c,6);
  return g;
}
function eye(){
  const g=new Clay();
  g.tag=EYE;g.bean(0,0,0,.0165,.0185,.0135,0xffffff,22,14,0);
  g.tag=DARK;g.bean(0,-.001,.0085,.0092,.0112,.0062,0x1c1420,18,11,0);
  g.tag=EYE;g.bean(.003,.0048,.0141,.0029,.0032,.0014,0xffffff,9,6,0);g.bean(-.003,-.0052,.0139,.0014,.0016,.001,0xffffff,8,5,0);
  return g;
}
function lid(){
  // A cap that rolls down over the eye, with a curved lash for a sleepy smile.
  const g=new Clay(),r=.0187,lash=[];g.tag=SKIN;
  g.grid(28,10,(u,v)=>{const q=-u*TAU,p=v*Math.PI*.53;g.vertex(r*Math.sin(p)*Math.sin(q),r*Math.sin(p)*Math.cos(q),r*Math.cos(p),0xffdc3a,.95)});
  for(let i=0;i<=14;i++){const t=i/7-1,x=.0125*t,y=-.0085+.0055*t*t;lash.push(V(x,y,Math.sqrt(r*r-x*x-y*y)+.0003))}
  g.tag=DARK;g.cord(lash,.0013,0x5a2a1c,6);
  return g;
}
function feeler(d){
  const g=new Clay(),p=[];
  for(let i=0;i<=14;i++){const t=i/14;p.push(V(d*(.006*t+.017*t*t),.052*t-.008*t*t*t,-.004+.016*t*t))}
  g.tag=BOOT;g.cord(p,p.map((_,i)=>.0036-.0012*i/14),0x3c8f7a,8);
  g.bean(p.at(-1).x,p.at(-1).y+.004,p.at(-1).z,.0082,.0082,.0082,0xff7d3a,14,9,0);
  return g;
}
function bed(c,floor){
  const g=new Clay(),{x,y,z}=c.bed,h=y-floor,R=c.ring+.066;
  // A broad toadstool, dimpled like a cushion.
  const rows=[[h-.055,.03],[h-.05,R*.72],[h-.046,R*.95],[h-.034,R*1.04],[h-.018,R],[h-.007,R*.84],[h-.004,R*.55],[h-.006,R*.2],[h-.006,0]];
  g.tag=WOOD;g.lathe(x,floor,z,[[0,.075],[.05,.05],[h*.5,.034],[h-.09,.034],[h-.055,.044]],0xf1dfc2,24,.02);
  g.tag=CAP;g.lathe(x,floor,z,rows,0xe0442f,44,0);
  g.tag=WOOD;
  for(let i=0;i<14;i++){const q=i*2.4,r=R*(.9+.1*Math.sin(i*5));g.bean(x+r*Math.sin(q),y-.013-.006*(i%2),z+r*Math.cos(q),.0095+.003*(i%3),.0035,.0095+.003*(i%3),0xfff1dc,10,6,0)}
  // Gills below the rim.
  for(let i=0;i<36;i++){const q=i/36*TAU;g.cord([V(x+.045*Math.sin(q),y-.058,z+.045*Math.cos(q)),V(x+R*.93*Math.sin(q),y-.05,z+R*.93*Math.cos(q))],.0016,0xe8cfae,4)}
  return g;
}
const surface=`
  float kind=floor(id+.0004);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.)nv=-nv;
  float facing=clamp(dot(nv,v),0.,1.);
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  float spark=max(0.,dot(r,normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38))));
  vec3 sky=mix(vec3(.3,.3,.16),vec3(.8,.9,.95),smoothstep(-.25,.45,r.y))*mix(1.,.45,night);
  if(kind==1.){
    // Soft and a little see-through, with turquoise spots on both sides.
    float cell=(local.z/len+.5)*14.,d=length(vec2((fract(cell)-.5)*.052,local.y-.006));
    float dot1=spots*smoothstep(.0105,.0092,d)*smoothstep(.02,.03,abs(local.x));
    c=mix(c,vec3(.1,.55,.5)*(.75+.35*key)*(1.-.45*night),dot1);
    c+=pigment*vec3(.3,.2,.06)*pow(1.-facing,2.)*(1.-.5*night)+pigment*.26;
    c+=sky*(.03+.28*pow(1.-facing,4.))+vec3(1.,1.,.88)*pow(spark,34.)*.34*(1.-.5*night);
    c+=vec3(.3,.18,.02)*glee*(.4+pow(1.-facing,2.));
  }else if(kind==2.)c+=sky*(.04+.3*pow(1.-facing,4.))+vec3(1.)*pow(spark,46.)*.45;
  else if(kind==3.||kind==4.)c=c*1.03+sky*(.03+.5*pow(1.-facing,4.))+vec3(1.)*pow(spark,120.)*1.2;
  else if(kind==6.)c=c*.95+pigment*.12+sky*.2*pow(1.-facing,4.)+vec3(1.,.95,.85)*pow(spark,40.)*.3;
  float band=abs((.5*len-local.z)-wave*1.3);
  c+=spots*vec3(1.,.72,.2)*.9*exp(-band*band*420.)*exp(-wave*1.1)*step(wave,3.);
`;
const furry=[surface,'uniform float glee,spots;'];
const skin=(u,own)=>paint({...u,...own},'','',surface,{},'uniform float glee,spots,len,wave;');
export const fur=u=>[ropework(u,{},...furry),skin(u)];
export function sleeper(parent,s,u){
  const c=s.track.sleeper,root=group(parent),L=1.5;
  const mood={glee:{value:0},spots:{value:1}},flat={glee:mood.glee,spots:{value:0},len:{value:1},wave:{value:9}};
  const bend=bender(root,{...u,...mood},...furry);
  const view={x:c.x,side:c.side,length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0};
  bend.view(body(L),view);
  const mat=skin(u,flat);
  bed(c,s.layout.floor).mesh(root,mat);
  const head=group(root);head.rotation.order='YXZ';face().mesh(head,mat);
  const lids=[],feelers=[];
  for(const d of [-1,1]){
    const e=group(head);e.position.set(d*.0235,.0275,.0475);e.rotation.y=d*.2;eye().mesh(e,mat);
    const cup=group(e);cup.scale.set(1,1.1,.93);const l=lid().mesh(cup,mat);lids.push(l);
    const f=feeler(d).mesh(head,mat);f.position.set(d*.021,.056,.004);feelers.push(f);
  }
  let open=0,yaw=null;const look=V();
  return k=>{
    const grow=ease(k);root.visible=k>.001;
    bend.grow(c.girth*Math.max(.001,grow));view.wave=c.wave;
    mood.glee.value=c.giggle*.6;
    // Eyes follow the player once it is awake.
    const wake=c.attached?clamp(c.awake*1.7+.12,0,1):clamp(c.joy*2.4+c.giggle*.5,0,1);
    const blink=Math.sin(s.clock*1.3)*Math.sin(s.clock*.47)>.93?1:0;
    open+=((blink?0:ease(wake))-open)*.16;
    const squeeze=c.giggle*.45;
    lids.forEach(l=>{l.rotation.x=.08-2.6*Math.max(0,open-squeeze)});
    look.copy(s.eye).sub(c.head);
    const goal=Math.atan2(look.x,look.z)*ease(c.stretch*1.5)+c.inward*1.25*(1-ease(c.stretch*1.5));
    if(yaw===null)yaw=goal;yaw+=Math.atan2(Math.sin(goal-yaw),Math.cos(goal-yaw))*.08;
    head.position.copy(c.head);head.position.y+=.014+.004*Math.sin(s.clock*1.7)*(1-open);
    head.scale.setScalar(Math.max(.001,grow));
    head.rotation.set((1-open)*.3-.12*open,yaw,.09*c.giggle*Math.sin(s.clock*17));
    feelers.forEach((f,i)=>{f.rotation.set(.5*(1-open)+.1*Math.sin(s.clock*2.3+i),0,(i?-1:1)*.3*(1-open)+.22*c.giggle*Math.sin(s.clock*21+i*2))});
  };
}
