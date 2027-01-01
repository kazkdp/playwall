import { V,ease } from './layout.js';
import { Clay,TAU,group,paint } from './craft.js';
import { HANG } from './boat.js';
import { bender,outward,ropeLay } from './linkage.js';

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
  // Three-legged hangers fore and aft, tied to small brass eyes.
  for(const d of [-1,1]){
    g.tag=BRASS;g.bean(0,.039,d*(L+.004),.0085,.0085,.0085,0xf0b450,12,8,0);
    g.tag=CORD;
    const p=[];for(let i=0;i<=16;i++){const t=i/16;p.push(V(0,.039+(HANG-.052)*t,d*(L+.004)*(1-t)**1.12+d*.007*t))}
    g.cord(p,.0041,0xbd8848,9);
    const bind=[];for(let i=0;i<=40;i++){const q=i/40*TAU*4;bind.push(V(.0062*Math.sin(q),.05+i*.0004,d*(L-.001-i*.00035)+.0062*Math.cos(q)))}
    g.cord(bind,.0021,0xc4402f,6);
  }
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
function crook(f,at,dir){
  // A shepherd's crook grows from the back of each lip and holds the rope.
  const g=new Clay(),x=-f.inward*.1,p=[],r=[];
  const foot=at.y-HANG;
  const line=[V(at.x+x,foot-.05,at.z+dir*.012),V(at.x+x*1.04,foot+.1,at.z+dir*.016),V(at.x+x*1.02,foot+.24,at.z+dir*.012),
    V(at.x+x*.86,foot+.345,at.z+dir*.006),V(at.x+x*.48,foot+.39,at.z),V(at.x+x*.12,foot+.374,at.z),V(at.x,foot+HANG+.006,at.z)];
  for(let k=0;k<line.length-1;k++)for(let i=0;i<8;i++){
    const t=i/8,a=line[Math.max(0,k-1)],b=line[k],c=line[k+1],d=line[Math.min(line.length-1,k+2)];
    p.push(V(...['x','y','z'].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t))));
  }
  p.push(line.at(-1));
  p.forEach((_,i)=>r.push(.0165-.0095*i/p.length+.0013*Math.sin(i*1.9)));
  g.tag=WOOD;g.cord(p,r,0x8a5a34,14);
  g.tag=BRASS;g.bean(at.x,at.y,at.z,.0125,.0125,.0125,0xe9ab46,16,10,0);
  g.tag=0;
  for(let i=0;i<3;i++){const q=p[12+i*9];g.leaf(q.x,q.y,q.z,i*2.1+dir,.055,.018,.02,i%2?0x7fae37:0x5e9a30)}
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
  const make=(focus=0,glow=0)=>{const o={focus:{value:focus},glow:{value:glow},wave:{value:9}};
    return {...o,mat:paint({...u,...o},'','',surface,{},'uniform float focus,glow,wave;')}};
  const body=make(0,1),grip=make(),plain=make();
  const g=new Clay(),L=f.length;
  outward(g,()=>ropeLay(g,L,0,0,.0066,-L/2,L/2,Math.PI*Math.round(L*56)/L,6));
  bend.view(g,{x:f.rope,side:f.rope.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0});
  crook(f,f.from,-1).mesh(root,plain.mat);crook(f,f.to,1).mesh(root,plain.mat);
  const hang=group(root),shell=hull(f).mesh(hang,body.mat);shell.position.y=-HANG;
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
