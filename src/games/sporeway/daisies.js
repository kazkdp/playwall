import { Mesh } from 'three';
import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';

const PETAL=1,PATH=2,SEED=3,GREEN=4,DEW=5;
// A petal with a rounded, notched tip, raised edges and a soft keel.
function petal(g,angle,from,to,wide,o){
  const c=Math.cos(angle),n=Math.sin(angle),{kind,col,tip,lift,droop,rand}=o,L=to-from,skew=(rand()-.5)*.012;
  g.tag=kind;
  g.grid(10,20,(u,v)=>{
    const q=u*2-1,shape=Math.min(1,Math.sqrt(Math.max(0,1-Math.max(0,(v-.8)/.2)**2.2)))*(.5+.5*ease(v/.42));
    const x=q*wide*Math.max(.03,shape)+skew*Math.sin(v*3),z=from+L*v;
    const y=lift*Math.sin(v*Math.PI*.55)-droop*v*v*v+o.edge*q*q*Math.sin(Math.PI*Math.min(1,v*.9+.1))-.0012*(1-Math.abs(q))+(o.kind===PATH?.0095*(1-v)+.0055*Math.sin(Math.PI*v)+.0016*q*ease(v*4-3):0);
    g.vertex(x*c+z*n,y,z*c-x*n,v>.72?tip:col,.74+.26*ease(v*1.6)-.05*Math.cos(q*9.4));
  },false);
}
function bloom(w){
  const g=new Clay(),rand=random(811),R=w.reach,bend=Math.atan2(w.bow,w.d);
  // The two long petals: one towards either neighbour.
  const arms=[-bend,Math.PI+bend];
  for(const k of arms)petal(g,k,.028,R+.014,.05,{kind:PATH,col:0xffc22e,tip:0xffa01f,lift:.0,droop:0,edge:.007,rand});
  // Short white ones fill both sides, in two layers.
  for(const layer of [0,1])for(const [a0,a1,n] of [[-bend,-Math.PI+bend,5],[-bend,Math.PI+bend,6]]){
    for(let i=0;i<n;i++){
      const t=(i+(layer?.72:1))/(n+(layer?.44:1)),angle=a0+(a1-a0)*t+(rand()-.5)*.05;
      petal(g,angle,.03,R*(layer?.6:.68)+rand()*.012,.034,{kind:PETAL,col:0xfff6ea,tip:layer?0xf6b9cf:0xf9cfdc,lift:layer?-.004:.004,droop:layer?.026:.014,edge:.007,rand});
    }
  }
  // Heart: seeds set in a sunflower spiral on a low cushion.
  g.tag=SEED;
  g.grid(34,7,(u,v)=>{const q=u*TAU,r=.0405*Math.sin(v*Math.PI/2+.0001);g.vertex(r*Math.sin(q),.0055*Math.cos(v*Math.PI/2)+.0005,r*Math.cos(q),0xb5651d,.6)});
  for(let i=0;i<120;i++){
    const r=.0036*Math.sqrt(i+.4)*1.05,q=i*2.39996,t=r/.044;
    g.bean(r*Math.sin(q),.0045*Math.sqrt(Math.max(0,1-t*t)),r*Math.cos(q),.0021,.0026+.0008*t,.0021,t>.72?0xffcf45:t>.4?0xf09a22:0xc76a1a,6,4,0);
  }
  // Dew on the short petals.
  g.tag=DEW;
  for(let i=0;i<9;i++){
    const q=(i<5?-1:1)*(.55+rand()*2),r=.075+rand()*.06,k=.0026+rand()*.0022;
    g.bean(r*Math.sin(q),.0085,r*Math.cos(q),k,k*.8,k,0xcfeaf2,10,7,0);
  }
  return g;
}
function stalk(f,floor,i){
  const g=new Clay(),h=f.c.y-floor,p=[],r=[];
  for(let k=0;k<=26;k++){
    const t=k/26,b=Math.sin(t*Math.PI)*.028;
    p.push(V(f.c.x+b*Math.sin(i*2.2+t*2),floor+(h-.014)*t,f.c.z+b*Math.cos(i*2.2+t)));r.push(.017-.0065*t);
  }
  g.tag=GREEN;g.cord(p,r,0x6f9f35,12);
  // Green sepals cup the flower from below.
  for(let k=0;k<9;k++){const q=k/9*TAU;g.leaf(f.c.x+.006*Math.sin(q),f.c.y-.019,f.c.z+.006*Math.cos(q),q,.062,.013,.008,k%2?0x7fae37:0x6c9a30)}
  g.bean(f.c.x,f.c.y-.016,f.c.z,.022,.009,.022,0x7fae37,16,8,0);
  for(const [t,q,len] of [[.12,.6,.2],[.2,3.4,.23],[.36,5,.17]]){
    const at=p[Math.round(t*26)];g.leaf(at.x,at.y,at.z,q+i*1.7,len,.036,.09,i%2?0x5e9430:0x6ea338);
  }
  return g;
}
const surface=`
  float kind=floor(id+.5);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.){nv=-nv;n=-n;}
  float facing=clamp(dot(nv,v),0.,1.);
  vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  float spark=max(0.,dot(r,sun)),out1=length(local.xz);
  if(kind<=2.){
    // Fine lines run along each petal, and light glows through from behind.
    float a=atan(local.x,local.z),line=pow(.5+.5*sin(a*(kind==2.?170.:120.)),3.);
    float fine=1.-smoothstep(.4,1.5,fwidth(a*(kind==2.?170.:120.)));
    c=pigment*(vec3(.62,.6,.62)+.46*max(0.,dot(n,sun)));
    c*=1.-.1*line*fine*smoothstep(.04,.09,out1);
    c+=pigment*vec3(.5,.36,.3)*(.25+.8*max(0.,-dot(n,sun)))*(1.-.6*night);
    c*=mix(.62,1.,smoothstep(.035,.085,out1));
    c*=mix(vec3(1.),vec3(.5,.62,.85),night*.6);
    c+=vec3(1.,.96,.9)*(.1*pow(1.-facing,3.)+.1*pow(spark,18.))*(1.-.6*night);
    if(kind==2.){
      // A deep orange throat, and a slow glow while the flower waits.
      c=mix(c,c*vec3(1.,.55,.3),smoothstep(.12,.05,out1)*.6);
      c+=vec3(.7,.38,.02)*(call*.5+focus*.35);
    }
  }
  if(kind==3.)c+=vec3(1.,.75,.35)*pow(spark,22.)*.35+pigment*.2*pow(1.-facing,2.);
  if(kind==4.)c+=vec3(.6,.75,.3)*pow(1.-facing,3.)*.22+vec3(1.,1.,.8)*pow(spark,26.)*.12;
  if(kind==5.)c=mix(c*.55,vec3(.8,.92,1.),.25+.6*pow(1.-facing,2.))*(1.-.5*night)+vec3(1.)*pow(spark,60.)*1.4;
  float front=abs(out1-wave*.62);
  c+=vec3(1.,.72,.2)*1.2*exp(-front*front*900.)*exp(-wave*1.9)*step(wave,3.)*step(kind,3.5);
`;
export const petals=(u,own)=>paint({...u,...own},'','',surface,{},'uniform float focus,call,wave;');
export function daisies(parent,s,u){
  const w=s.track.wheels,root=group(parent),shape=bloom(w).geometry();
  const views=w.list.map((f,i)=>{
    const own={focus:{value:0},call:{value:0},wave:{value:9}};
    const mat=petals(u,own);
    const stem=stalk(f,s.layout.floor,i).mesh(root,mat);
    const turn=group(root);turn.add(new Mesh(shape,mat));
    turn.position.copy(f.c);turn.rotation.order='YXZ';
    return {f,own,turn,stem};
  });
  return k=>{
    root.visible=k>.001;
    for(const {f,own,turn,stem} of views){
      const grow=ease(k*1.5-f.i*.2);
      stem.scale.y=Math.max(.001,grow);stem.position.y=s.layout.floor*(1-stem.scale.y)-f.dip;
      turn.scale.setScalar(Math.max(.001,grow));
      turn.position.y=s.layout.floor+(f.c.y-s.layout.floor)*Math.max(.001,grow)-f.dip;
      turn.rotation.y=f.angle;
      own.focus.value=f.focus;
      own.call.value=!f.fixed&&s.phase==='crossing'?.4+.4*Math.sin(s.clock*3.4-f.i*1.3):0;
      own.wave.value=w.closed?Math.max(0,w.wave-f.i*.16):f.wave;
      if(w.closed&&w.wave<f.i*.16)own.wave.value=9;
    }
  };
}
