import { V,ease } from './layout.js';
import { Clay,TAU,group,random,responsive,spline } from './craft.js';
import { HANG } from './boat.js';
import { bender,outward,ropeLay } from './linkage.js';
import { BARK,BRASS as METAL,CAP,barkSkin,finish,limb } from './joinery.js';
import { blade,laid,moss,whipping } from './parts.js';

// One polished beetle shell, lined with mother-of-pearl, under a rope pulley.
const SHELL=1,PEARL=2,BRASS=3,CORD=4,WOOD=5;
function hull(f){
  const g=new Clay(),L=f.half,W=.064;
  // The gunwale sweeps up towards bow and stern like a real little boat.
  const rim=q=>.013+.024*Math.abs(Math.cos(q))**3;
  const wide=q=>W*Math.sin(q),long=q=>(L+.004)*Math.cos(q);
  g.tag=SHELL;
  outward(g,()=>g.grid(56,16,(u,v)=>{
    const q=u*TAU,p=v*Math.PI/2,k=Math.cos(p)**.8;
    g.vertex(wide(q)*k*(1+.06*Math.sin(v*Math.PI)),rim(q)*(1-Math.sin(p))-.052*Math.sin(p),long(q)*k,0x0a8a62,.72+.28*Math.cos(p));
  }));
  g.tag=PEARL;
  g.grid(56,10,(u,v)=>{
    const q=u*TAU,k=v<.45?.965-.1*v/.45:.87*(1-(v-.45)/.55);
    const y=v<.45?rim(q)*(1-v/.45)-.001*v:-.001;
    g.vertex(wide(q)*k,y,long(q)*k,0xf0d9c4,.86+.14*v);
  });
  // Pale floor slats keep the feet level.
  g.tag=WOOD;
  for(let i=-3;i<=3;i++){
    const z=i*L*.245,x=.05*Math.sqrt(Math.max(.05,1-(z/L)**2));
    g.cord([V(-x,-.002,z),V(0,-.0012,z),V(x,-.002,z)],.0036,i%2?0xc98a4b:0xd9a05e,8);
  }
  g.tag=BRASS;
  const edge=[];for(let i=0;i<=64;i++){const q=i/64*TAU;edge.push(V(wide(q),rim(q),long(q)))}
  g.cord(edge,.0046,0xe3a23c,9);
  // A carved knob on a short cord, towards the player's side.
  g.tag=CORD;const s=f.inward;
  g.cord([V(s*W,.011,0),V(s*.078,.015,0),V(s*.09,.008,0)],.0042,0xbd8848,8);
  return g;
}
function knob(){
  const g=new Clay();
  g.tag=WOOD;g.bean(0,-.012,0,.0205,.0225,.0205,0xc77f35,26,16,0);
  g.tag=CORD;
  g.grid(34,9,(u,v)=>{
    const a=u*TAU,t=Math.PI/2*(1-v),s=Math.abs(Math.sin(a*7+t*7)*Math.sin(a*7-t*7))**.55,k=.0245*(.95+.1*s);
    g.vertex(k*Math.sin(t)*Math.sin(a),-.006+k*.72*Math.cos(t),k*Math.sin(t)*Math.cos(a),0x8a5629,.45+.7*s);
  });
  g.cord([V(0,.009,0),V(0,.018,0)],.004,0x6b4522,8);
  return g;
}
function wheel(){
  const g=new Clay();
  // A grooved wheel with four holes, so its rolling is easy to see.
  g.tag=WOOD;
  g.grid(40,12,(u,v)=>{
    const [x,r]=[[-.009,.004],[-.0095,.012],[-.0095,.019],[-.0085,.0245],[-.006,.0255],[-.0035,.0215],[0,.0195],[.0035,.0215],[.006,.0255],[.0085,.0245],[.0095,.019],[.0095,.012],[.009,.004]][Math.round(v*12)],q=u*TAU;
    g.vertex(x,r*Math.cos(q),r*Math.sin(q),0xd79b56,.86+.16*Math.sin(q*4));
  });
  for(const x of [-.0098,.0098])for(let i=0;i<4;i++){const q=i/4*TAU;g.bean(x,.0135*Math.cos(q),.0135*Math.sin(q),.0009,.0036,.0036,0x5b3520,10,6,0)}
  g.tag=BRASS;g.bean(-.011,0,0,.004,.0052,.0052,0xf0b450,12,8,0);g.bean(.011,0,0,.004,.0052,.0052,0xf0b450,12,8,0);
  return g;
}
// Cords from bow and stern up to the pulley, tied to brass eyes.
function rigging(f){
  const g=new Clay(),L=f.half;
  for(const d of [-1,1]){
    const p=[];for(let i=0;i<=26;i++){const t=i/26;p.push(V(0,.041+(HANG-.054)*t,d*(L+.004)*(1-t)**1.12+d*.007*t))}
    laid(g,p,.0046,0xcf9a58,3,.017,6);
    whipping(g,p[1],p[2].clone().sub(p[1]).normalize(),.0052,7,0xd2402c,.0024);
    g.tag=METAL;const eye=[];for(let i=0;i<=20;i++){const q=i/20*TAU;eye.push(V(0,.037+.0078*Math.sin(q),d*(L+.004)+.0078*Math.cos(q)))}
    g.cord(eye,.0024,0xf0b64e,8);
  }
  return g;
}
function crook(f,at,dir){
  // A shepherd's crook grows from the back of each lip and holds the rope.
  const g=new Clay(),x=-f.inward*.1,foot=at.y-HANG,rand=random(dir+37),skin=barkSkin(0x4a2d1c,0x9a6b45,dir*3+5,.14);
  const p=spline([V(at.x+x,foot-.05,at.z+dir*.012),V(at.x+x*1.04,foot+.1,at.z+dir*.016),V(at.x+x*1.02,foot+.24,at.z+dir*.012),
    V(at.x+x*.86,foot+.345,at.z+dir*.006),V(at.x+x*.48,foot+.39,at.z),V(at.x+x*.12,foot+.374,at.z),V(at.x,foot+HANG+.006,at.z)],12),r=p.map((_,i)=>.0185-.0108*i/p.length+.006*(1-ease(i/9)));
  g.tag=BARK;limb(g,p,r,22,skin);
  g.cord([V(at.x,foot-.025,at.z),p[0]],[.021,.025],0x925938,10);
  // The rope is made fast round its tip and runs down to a cleat.
  whipping(g,p.at(-7),p.at(-5).clone().sub(p.at(-7)).normalize(),r.at(-6)+.001,9,0xcf9a58,.0044);
  whipping(g,p[30],p[31].clone().sub(p[30]).normalize(),r[30]+.0016,6,0xd2402c,.0040);
  g.tag=METAL;g.bean(at.x,at.y,at.z,.0125,.0125,.0125,0xf0b64e,18,12,0);
  for(const i of [14,26,40,50])for(let k=0;k<2;k++)blade(g,p[i],i*.9+k*2.2+dir,.056-.008*k,.0165,k?0x7fae37:0x5e9a30);
  moss(g,20,i=>{const e=p[42+i%20];return V(e.x+.008*(rand()-.5),e.y+r[45]*.8,e.z+.012*(rand()-.5))},rand,.66);
  moss(g,12,i=>V(p[4].x+.026*Math.sin(i*2.4),foot+.002,p[4].z+.026*Math.cos(i*2.4)),rand,.9);
  for(let i=0;i<5;i++)blade(g,V(p[4].x+.02*Math.sin(i*1.3),foot,p[4].z+.02*Math.cos(i*1.3)),i*1.3,.050,.011,i%2?0x7fae37:0x5f9630,{rise:.9,fall:.7});
  g.tag=CAP;for(let k=0;k<3;k++)g.bean(p[22+k*3].x-f.inward*.014,p[22+k*3].y,p[22+k*3].z,.018-.003*k,.0042,.020-.003*k,k%2?0xf29a3c:0xffb95e,16,6,.06);
  return g;
}
export const surface=`
  float kind=floor(id+.5);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.)nv=-nv;
  float facing=clamp(dot(nv,v),0.,1.);
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  float spark=max(0.,dot(r,normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38))));
  vec3 sky=mix(vec3(.16,.2,.1),mix(vec3(.62,.79,.86),vec3(1.,.94,.72),pow(spark,3.)),smoothstep(-.25,.45,r.y))*mix(1.,.45,night);
  if(kind==1.){
    // Deep green lacquer that turns violet and gold at the edges.
    float seam=exp(-local.x*local.x*160000.)*smoothstep(-.03,-.046,local.y);
    float groove=pow(.5+.5*sin(abs(local.x)*620.),10.)*.22;
    vec3 film=.5+.5*cos(6.2832*(facing*.9+vec3(0.,.33,.67)+local.z*1.6)+3.4);
    float gloss=.13+.87*pow(1.-facing,4.);
    float window=smoothstep(.35,.6,r.y)*smoothstep(.95,.75,r.y)*smoothstep(.25,-.3,r.x);
    c=mix(c*(.85-groove)+(pigment*.8+.06)*film*sky,vec3(.02,.05,.04),seam*.8)+sky*gloss*.6;
    c+=vec3(1.,.96,.86)*(pow(spark,80.)*1.2+window*.16)*(1.-.6*night);
  }else if(kind==2.){
    vec3 film=.5+.5*cos(6.2832*(facing*1.1+vec3(0.,.33,.67)+local.x*4.+local.z*2.));
    c=c*(.86+.2*film)+sky*.12*pow(1.-facing,2.)+vec3(1.)*pow(spark,30.)*.18;
  }else if(kind==3.){
    c=c*.75+pigment*sky*.7+vec3(1.,.9,.6)*pow(spark,40.)*.9;
  }else if(kind==6.){
    c+=sky*vec3(1.,.8,.55)*(.04+.16*pow(1.-facing,3.))+vec3(1.,.85,.6)*pow(spark,24.)*.22;
  }else if(kind==4.){
    c*=1.+.16*sin((local.y+local.z*.6+local.x)*2100.);
  }else if(kind==5.){
    c*=.95+.07*sin(local.y*420.+4.*sin(local.x*90.))+.05*sin(local.z*600.);
    c+=sky*.05*pow(1.-facing,2.)+vec3(1.,.9,.7)*pow(spark,30.)*.14;
  }
  c+=vec3(.6,.4,.08)*focus*(.3+pow(1.-facing,2.));
  float front=abs(length(local.xz)-wave*.5);
  c+=vec3(1.,.74,.24)*exp(-front*front*1800.)*exp(-wave*2.2)*step(wave,3.)*glow;
`;
export function coracle(parent,s,u){
  const f=s.track.boat,root=group(parent),bend=bender(root,u);
  const body=responsive(u,surface,1),grip=responsive(u,surface),plain=responsive(u,surface);
  const g=new Clay(),L=f.length;
  outward(g,()=>ropeLay(g,L,0,0,.0066,-L/2,L/2,Math.PI*Math.round(L*56)/L,6));
  bend.view(g,{x:f.rope,side:f.rope.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0});
  const wood=finish(u).mat;crook(f,f.from,-1).mesh(root,wood);crook(f,f.to,1).mesh(root,wood);
  const hang=group(root),shell=hull(f).mesh(hang,body.mat);shell.position.y=-HANG;
  rigging(f).mesh(shell,wood);
  const nut=knob().mesh(hang,grip.mat);nut.position.set(f.inward*.098,-HANG+.004,0);
  // Two cheeks hold the wheel, which rides on top of the rope.
  const block=new Clay();
  block.tag=WOOD;
  for(const x of [-.0155,.0155])block.bean(x,.002,0,.0032,.034,.0155,0x9a6232,16,10,0);
  block.tag=BRASS;block.bean(0,-.026,0,.0175,.005,.007,0xe9ab46,14,8,0);
  block.mesh(hang,plain.mat);
  const roller=wheel().mesh(hang,plain.mat);roller.position.y=.024;
  return k=>{
    const grow=ease(k);bend.grow(grow);root.visible=k>.001;
    hang.position.copy(f.pulley);hang.rotation.x=f.swing*-1;hang.scale.setScalar(grow);
    roller.rotation.x=f.turn;
    body.wave.value=f.wave;
    grip.focus.value=Math.max(f.focus,f.rest>.6&&s.phase==='crossing'?.35+.35*Math.sin(s.clock*5):0);
    nut.rotation.z=.12*Math.sin(s.clock*2.1)-f.inward*f.swing;
  };
}
