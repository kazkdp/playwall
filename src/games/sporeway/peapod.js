import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { NODES } from './links.js';
import { KNOT,lean } from './vine.js';
import { bender,outward,tag } from './linkage.js';

const POD=1,INSIDE=2,PEA=3,STEM=4,PETAL=5,WOOD=6;
function pod(w){
  const g=new Clay(),L=w.half+.012,W=.047;
  const wide=t=>W*Math.max(.02,1-Math.abs(t)**2.3)**.75,rise=t=>.013+.03*Math.abs(t)**3;
  // Two fat halves, open along the top and pulled to a point at each end.
  const skin=(k,kind,col)=>g.grid(18,48,(u,v)=>{
    const t=v*2-1,q=(u-.5)*Math.PI*.98,r=wide(t)*k;
    const bulge=1+.05*Math.cos(t*Math.PI*w.seats)*(1-t*t);
    g.tag=kind;
    g.vertex(r*Math.sin(q)*bulge,rise(t)-(rise(t)+.053)*(1-Math.abs(t)**4)**.6*Math.cos(q)*k*bulge,t*L,col,.74+.26*Math.abs(Math.sin(q)));
  },false);
  skin(1,POD,0x6fb52c);skin(.93,INSIDE,0xc9e58a);
  for(const d of [-1,1]){
    const p=[];for(let i=0;i<=48;i++){const t=i/24-1;p.push(V(d*wide(t),rise(t),t*L))}
    g.tag=STEM;g.cord(p,.0036,0xa8d352,8);
  }
  // Peas, flattened a touch on top for standing on.
  for(let i=0;i<w.seats;i++){
    const z=((w.seats-1)/2-i)*.079;
    g.tag=PEA;
    g.grid(30,16,(u,v)=>{const q=u*TAU,p=v*Math.PI,y=.022*Math.cos(p);g.vertex(.029*Math.sin(p)*Math.sin(q),Math.min(0,y-.0185),z+.029*Math.sin(p)*Math.cos(q),0x8fd43a,.8+.2*Math.cos(p*.5))});
  }
  // Tendrils rise from both tips and wind together at the knot.
  for(const d of [-1,1]){
    const p=[];
    for(let i=0;i<=26;i++){const t=i/26,k=(1-t)**1.25;p.push(V(.006*Math.sin(t*9)*t,rise(1)+(KNOT-rise(1))*t,d*(L-.004)*k+.006*Math.cos(t*9)*t*d))}
    g.tag=STEM;g.cord(p,p.map((_,i)=>.0052+.0018*i/26),0x7fae37,9);
    // A spare curl at each tip.
    const c=[];for(let i=0;i<=30;i++){const t=i/30,q=t*TAU*1.6,r=.017*(1-.75*t);c.push(V(.004*t,rise(1)+.012+r*Math.sin(q)-.004,d*(L+.014+r*(1-Math.cos(q))*.8)))}
    g.cord([V(0,rise(1),d*(L-.004)),...c],[.0046,...c.map((_,i)=>.0042*(1-.7*i/30))],0x93bf45,7);
  }
  const wrap=[];for(let i=0;i<=60;i++){const q=i/60*TAU*4;wrap.push(V(.0105*Math.sin(q),KNOT-.022+i*.0006,.0105*Math.cos(q)))}
  g.cord(wrap,.0034,0x9cc84a,7);
  // The bud to hold hangs on the player's side.
  const s=w.inward;g.cord([V(s*W,.01,0),V(s*.066,.012,0),V(s*.083,.002,0),V(s*.088,-.012,0)],.0038,0x7fae37,8);
  return g;
}
function bud(){
  const g=new Clay();
  // Five petals folded round each other.
  g.tag=PETAL;
  for(let k=0;k<5;k++)g.grid(8,14,(u,v)=>{
    const q=k/5*TAU+(u-.5)*1.75+v*.9,r=.0215*Math.sin(Math.PI*(.06+.9*v))**.8*(1+.06*(u-.5));
    g.vertex(r*Math.sin(q),-.05*v+.004,r*Math.cos(q),v>.7?0xff9ec4:0xe8447f,.66+.34*u);
  },false);
  g.tag=STEM;
  for(let k=0;k<5;k++)g.leaf(.008*Math.sin(k*1.26),.004,.008*Math.cos(k*1.26),k*1.26,.026,.008,-.02,0x7fae37);
  g.bean(0,.004,0,.0115,.008,.0115,0x7fae37,14,8,0);
  return g;
}
function stem(L){
  const g=new Clay(),rand=random(314),n=150;
  // Two stems twined round each other, with leaves where they part.
  for(const k of [0,1])g.grid(12,n,(u,v)=>{
    const turn=v*L*34+k*Math.PI,q=u*TAU,r=.0072-.0012*v,o=.0062;
    g.tag=tag(STEM,v);
    g.vertex(o*Math.sin(turn)+r*Math.sin(q),o*Math.cos(turn)+r*Math.cos(q),(v-.5)*L,k?0x6f9f35:0x8bb443,.82+.18*Math.cos(q-turn));
  });
  for(let i=1;i<11;i++){
    const v=i/11.5,q=i*2.4,z=(v-.5)*L,len=.05+.028*rand();
    g.tag=tag(STEM,v);
    g.grid(4,8,(u,t)=>{
      const e=(u*2-1)*Math.sin(Math.PI*t**.75)*.021,x=.009+len*t;
      g.vertex(x*Math.sin(q)+e*Math.cos(q),x*Math.cos(q)-e*Math.sin(q),z+len*.55*t*t+Math.abs(e)*.4,i%2?0x7fbf3c:0x5f9e30,.7+.3*t);
    },false);
  }
  return g;
}
function branch(w,floor){
  const g=new Clay(),{x,y,z}=w.pivot,side=-w.inward*.2,p=[],r=[];
  const pts=[V(x+side*1.15,floor,z),V(x+side*1.3,floor+(y-floor)*.35,z+.02),V(x+side*1.15,floor+(y-floor)*.72,z-.01),V(x+side*.72,y+.02,z),V(x+side*.2,y+.055,z),V(x,y+.012,z)];
  for(let k=0;k<pts.length-1;k++)for(let i=0;i<10;i++){
    const t=i/10,a=pts[Math.max(0,k-1)],b=pts[k],c=pts[k+1],d=pts[Math.min(pts.length-1,k+2)];
    p.push(V(...['x','y','z'].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t))));
  }
  p.push(pts.at(-1));p.forEach((_,i)=>r.push(.036-.024*i/p.length+.0022*Math.sin(i*1.3)));
  g.tag=WOOD;g.cord(p,r,0x7f5130,18);
  g.bean(pts[0].x,floor+.008,z,.085,.022,.075,0x7a4c2d,20,8,.08);
  g.tag=STEM;
  // The vine is wound round the branch it hangs from.
  const wind=[];for(let i=0;i<=90;i++){const t=i/90,q=t*TAU*4.5,at=p[Math.round(30+20*t)];wind.push(V(at.x+.012*Math.sin(q)*.2,at.y+(.0205-.004*t)*Math.cos(q),at.z+(.0205-.004*t)*Math.sin(q)))}
  g.cord(wind,.0056,0x7fae37,8);
  for(let i=0;i<13;i++){const at=p[6+i*3],q=i*2.4;g.leaf(at.x,at.y+.012,at.z,q,.07+.02*Math.sin(i),.021,.03,i%2?0x7fae37:0x5e9a30)}
  return g;
}
const surface=`
  float kind=floor(id+.02);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.){nv=-nv;n=-n;}
  float facing=clamp(dot(nv,v),0.,1.);
  vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  float spark=max(0.,dot(r,sun));
  vec3 sky=mix(vec3(.2,.27,.1),vec3(.75,.88,.9),smoothstep(-.25,.45,r.y))*mix(1.,.45,night);
  if(kind==1.){
    float vein=pow(.5+.5*sin(local.z*150.+abs(local.y)*160.),7.);
    c=c*(.93+.12*vein)+pigment*.16*(1.-facing)*(1.-.5*night)+sky*(.05+.45*pow(1.-facing,4.))+vec3(1.,1.,.85)*pow(spark,46.)*.5*(1.-.5*night);
  }else if(kind==2.)c=c*.92+pigment*.12*(1.-.6*night);
  else if(kind==3.){
    // Peas glow a little, as if the light went right into them.
    c=c*.86+pigment*vec3(.2,.24,.1)*(1.-.4*night)+sky*(.05+.5*pow(1.-facing,4.))+vec3(1.)*pow(spark,70.)*.9;
  }else if(kind==4.)c+=vec3(.6,.75,.3)*pow(1.-facing,3.)*.24+vec3(1.,1.,.8)*pow(spark,26.)*.14;
  else if(kind==5.)c=c*.9+pigment*(.2+.3*max(0.,-dot(n,sun)))*(1.-.5*night)+vec3(1.,.8,.88)*pow(1.-facing,3.)*.25;
  else if(kind==6.)c*=.93+.08*sin(local.y*310.+4.*sin(local.x*70.+local.z*60.));
  c+=vec3(.7,.42,.12)*focus*(.3+pow(1.-facing,2.));
  float front=abs(abs(local.z)-wave*.4);
  c+=vec3(1.,.8,.25)*exp(-front*front*2600.)*exp(-wave*2.4)*step(wave,3.)*glow;
`;
export function peapod(parent,s,u){
  const w=s.track.vine,root=group(parent),bend=bender(root,u),L=w.pivot.distanceTo(w.knot);
  const make=glow=>{const o={focus:{value:0},wave:{value:9},glow:{value:glow}};return {...o,mat:paint({...u,...o},'','',surface,{},'uniform float focus,wave,glow;')}};
  const body=make(1),grip=make(0),plain=make(0);
  // Linkage tags start at one, and its plain shading suits stems.
  const g=stem(L);bend.view(g,{x:w.rope,side:w.rope.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0});
  branch(w,s.layout.floor).mesh(root,plain.mat);
  const hang=group(root);pod(w).mesh(hang,body.mat);
  const nut=bud().mesh(hang,grip.mat);nut.position.set(w.inward*.088,-.014,0);
  // The tendril that catches the pod grows from the far lip.
  const hook=new Clay(),c=[],e=w.end;
  for(let i=0;i<=40;i++){const t=i/40,q=t*TAU*1.15,k=.034*(1-.55*t);c.push(V(w.inward*(-.062)+.004*t,.03*Math.min(1,t*5)+k*Math.sin(q),-.012-k*(1-Math.cos(q))))}
  hook.tag=STEM;hook.cord([V(-w.inward*.062,-.03,.03),V(-w.inward*.062,0,.005),...c],[.0085,.008,...c.map((_,i)=>.0072*(1-.6*i/40))],0x86ac3b,10);
  const hold=hook.mesh(root,plain.mat);hold.position.copy(e);
  let curl=0;
  return k=>{
    const grow=ease(k);bend.grow(grow);root.visible=k>.001;
    hang.position.copy(w.p);hang.rotation.x=-lean(w);hang.scale.setScalar(Math.max(.001,grow));
    body.wave.value=w.wave;
    grip.focus.value=Math.max(w.focus*.6,w.rest>.6&&s.phase==='crossing'?.35+.35*Math.sin(s.clock*5):0);
    nut.rotation.set(-w.speed*.25,0,.1*Math.sin(s.clock*2));
    curl+=((w.caught?1:0)-curl)*.16;hold.rotation.x=-.35*curl+.05*Math.sin(s.clock*1.6);
  };
}
