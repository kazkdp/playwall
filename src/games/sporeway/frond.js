import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { RIBS,unrolled } from './fern.js';

// One mesh, bent along the live curl. The tag keeps the surface kind and the
// point on the stem that carries a vertex, so leaflets open one after another.
const STEM=1,LEAF=2;
const tag=(kind,at)=>kind+.001+.998*Math.min(1,Math.max(0,at));
const width=t=>.031*(1-.62*t**1.5)+.003;

function leaflet(g,t,L,side,rand){
  // Long in the middle of the frond, tiny at both ends.
  const long=(.052+.115*Math.sin(Math.PI*Math.min(1,t*.86+.13))**1.3)*(1-.55*t*t),wide=.0205-.008*t;
  const z=(t-.5)*L,x0=side*width(t)*.72,sweep=.34+.3*t+rand()*.05,tone=rand();
  g.tag=tag(LEAF,t);
  g.grid(6,18,(u,v)=>{
    const lobes=.72+.28*Math.abs(Math.sin(v*Math.PI*6.5)),w=wide*lobes*Math.sin(Math.PI*Math.min(1,v*.93+.07))**.55;
    const q=u*2-1,fold=Math.abs(q);
    const x=x0+side*(long*v),d=q*w+long*v*v*sweep;
    const y=-.002-.011*v+.026*v*v*-1+.0052*fold*(1-v)+.0024*Math.cos(v*40.8)*fold;
    const c=tone>.5?0x5f9e2c:0x528f2f;
    g.vertex(x,y,z+d,v>.82?0x9cc84a:c,(.72+.34*v)*(u===.5?1.28:1-.12*fold));
  },false);
}
function frondGeometry(L){
  const g=new Clay(),rand=random(417),rows=150,n=18;
  g.grid(n,rows,(u,v)=>{
    // A grooved stalk with a level, walkable top.
    const a=u*TAU,w=width(v),top=Math.cos(a);
    const rib=1+.045*Math.cos(a*6);
    g.tag=tag(STEM,v);
    g.vertex(-w*Math.sin(a)*rib,top>0?-.0035+.0035*top-.0022*Math.exp(-((w*Math.sin(a)/.006)**2)):-.0035+top*w*.86*rib,(v-.5)*L,
      top>.1?0xa9c951:0x7ea23a,.8+.2*top);
  });
  const count=46;
  for(let i=1;i<count;i++)for(const side of [-1,1])leaflet(g,(i+(side>0?.0:.42))/count,L,side,rand);
  // The very tip is a soft round bud.
  g.tag=tag(STEM,1);g.bean(0,-.006,L/2,.0125,.0115,.013,0x9cc046,14,9,.02);
  return g;
}
const header=`uniform vec3 nodes[${RIBS}];uniform float grow,len,front;varying float furl;`;
const motion=`
  float at=(fract(part)-.001)/.998,f=clamp(at,0.,1.)*${(RIBS-1).toFixed(1)};
  int k=int(min(floor(f),${(RIBS-2).toFixed(1)}));f-=float(k);
  vec3 b=nodes[k],e=nodes[k+1];
  vec3 a=k>0?nodes[k-1]:2.*b-e,d=k<${RIBS-2}?nodes[k+2]:2.*e-b;
  vec3 m0=(e-a)*.5,m1=(d-b)*.5;float f2=f*f,f3=f2*f;
  vec3 mid=(2.*f3-3.*f2+1.)*b+(f3-2.*f2+f)*m0+(3.*f2-2.*f3)*e+(f3-f2)*m1;
  vec3 T=normalize((6.*f2-6.*f)*(b-e)+(3.*f2-4.*f+1.)*m0+(3.*f2-2.*f)*m1);
  vec3 S=vec3(1.,0.,0.),U=normalize(cross(T,S));
  float dz=p.z-(at-.5)*len;
  furl=1.-smoothstep(-.03,.15,front-at*len);
  if(floor(part)==2.){
    // Furled leaflets sit small and cupped over the coil, then open and settle.
    float side=sign(p.x),reach=abs(p.x),turn=furl*1.9*smoothstep(0.,.05,reach)+.05*sin(clock*1.7+at*21.+side)*(1.-furl)*reach*8.;
    float size=mix(1.,.3,furl),cs=cos(turn),sn=sin(turn);
    p.x=side*(reach*cs*size+.004);p.y=p.y*size+reach*sn*size*.85;dz*=size;
    n.xy=mat2(cs,side*sn,-side*sn,cs)*n.xy;
  }
  p=mid+grow*(S*p.x+U*p.y+T*dz);
  n=S*n.x+U*n.y+T*n.z;
`;
const surface=`
  float kind=floor(id);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.){nv=-nv;n=-n;}
  vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.55+sunPath.y*.53,.38));
  float facing=clamp(dot(nv,v),0.,1.);
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  if(kind==2.){
    // Sun through thin leaf, with side veins and a waxy edge of light.
    float vein=pow(.5+.5*sin(abs(local.x)*430.-abs(local.y)*500.+local.z*90.),5.);
    c=pigment*(vec3(.46,.5,.44)+.52*max(0.,dot(n,sun)));
    c+=vec3(.42,.62,.08)*pigment.g*(.35+1.1*pow(max(0.,-dot(n,sun)),1.2))*(1.-.65*night);
    c*=.93+.13*vein;
    c*=mix(vec3(1.),vec3(1.12,1.02,.7),furl*.7);
    c+=vec3(.8,.95,.75)*(.05*pow(1.-facing,3.)+.13*pow(max(0.,dot(r,sun)),22.))*(1.-.6*night);
  }else{
    c*=.95+.09*sin(local.x*900.)+.05*sin(local.z*260.+local.x*180.);
    c+=vec3(.5,.55,.2)*pow(1.-facing,3.)*.3;
  }
  float back=abs((.5*len-local.z)-wave*1.4);
  c+=(vec3(1.,.78,.25)+pigment*.6)*1.35*exp(-back*back*520.)*exp(-wave*1.1)*step(wave,3.);
  c+=vec3(.5,.42,.1)*shy*furl*(.5+.5*sin(clock*6.))*.35;
`;
export function acorn(){
  const g=new Clay();
  g.tag=1;
  g.grid(28,16,(u,v)=>{
    const a=u*TAU,t=v*Math.PI,k=Math.sin(t),tip=Math.exp(-((v-0)**2)*500);
    g.vertex(.0255*k*Math.sin(a),-.004-.034*Math.cos(t)-.006*tip,.0255*k*Math.cos(a),0xb9742f,.8+.2*Math.sin(a*2));
  });
  g.tag=2;
  g.grid(40,12,(u,v)=>{
    const a=u*TAU,t=Math.PI/2*(1-v),s=Math.abs(Math.sin(a*8+t*8)*Math.sin(a*8-t*8))**.55;
    const k=.0305*(.95+.1*s);
    g.vertex(k*Math.sin(t)*Math.sin(a),.008+k*.72*Math.cos(t),k*Math.sin(t)*Math.cos(a),0x8a5629,.45+.7*s);
  });
  const rim=[];for(let i=0;i<=24;i++)rim.push(V(.0295*Math.sin(i/24*TAU),.0075,.0295*Math.cos(i/24*TAU)));
  g.cord(rim,.0033,0xc08440,6);
  g.cord([V(0,.028,0),V(.002,.037,0),V(.006,.043,.002)],[.0045,.0036,.0042],0x6b4522,8);
  return g;
}
const polish=`
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.)nv=-nv;
  float facing=clamp(dot(nv,v),0.,1.);
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  float spark=max(0.,dot(r,normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38))));
  if(id<1.5){
    c*=.93+.1*sin(atan(local.x,local.z)*22.);
    c+=vec3(.95,.97,.9)*(.06+.5*pow(1.-facing,4.))*smoothstep(-.3,.6,r.y)*(1.-.6*night)+vec3(1.,.95,.8)*pow(spark,70.)*.9;
  }else c+=vec3(1.,.8,.5)*pow(spark,20.)*.16;
  c+=vec3(.55,.36,.08)*focus*(.35+pow(1.-facing,2.));
`;
export const varnish=(u,focus)=>paint({...u,focus},'','',polish,{},'uniform float focus;');
export const leafy=(u,own)=>paint({...u,...own},header,motion,surface,{},'uniform float len,wave,shy;varying float furl;');
export function frond(parent,s,u){
  const f=s.track.fern,root=group(parent),L=f.length;
  const own={nodes:{value:f.x},grow:{value:1},len:{value:L},front:{value:0},wave:{value:9},shy:{value:0}};
  const leaf=frondGeometry(L).mesh(root,leafy(u,own));
  leaf.frustumCulled=false;
  const focus={value:0},nut=acorn().mesh(root,varnish(u,focus));
  // A brass dish on the far lip shows where the acorn belongs.
  const g=new Clay(),p=f.hold;
  g.lathe(p.x,p.y-.02,p.z,[[0,.0],[0,.034],[.004,.039],[.009,.0385],[.008,.034],[.003,.02],[.003,0]],0xd79a45,28);
  g.mesh(root,paint(u));
  // Once it is weighed down, the tip throws a tendril round the acorn.
  const loop=new Clay(),turn=[];
  const side=Math.sign(p.x-f.end.x);
  turn.push(f.end.clone().add(V(0,-.004,-.012)),f.end.clone().add(V(side*.018,.004,-.006)));
  for(let i=0;i<=44;i++){
    const q=-Math.PI/2-i/44*TAU*1.45,r=.0285-.0025*i/44;
    turn.push(V(p.x+side*r*Math.sin(q),p.y-.006+.013*i/44,p.z+r*Math.cos(q)));
  }
  loop.cord(turn,turn.map((_,i)=>.0046*(1-.7*i/turn.length)),0x8fbb3e,8);
  const tendril=loop.mesh(root,paint(u));
  return k=>{
    own.grow.value=ease(k);root.visible=k>.001;
    own.front.value=unrolled(f);own.wave.value=f.wave;own.shy.value=f.shy;
    const c=f.acorn;
    focus.value=Math.max(c.focus,c.home&&f.ready?.35+.35*Math.sin(s.clock*6):0);
    nut.scale.setScalar(ease(k));nut.position.copy(c.pos);
    if(f.pinned)nut.position.y+=.006;
    const wrap=f.pinned?ease(f.wave*2.4):0;
    tendril.visible=wrap>0;tendril.geometry.setDrawRange(0,Math.floor(tendril.geometry.index.count/3*wrap)*3);
    nut.rotation.set(0,1.57*c.spin*c.spin*Math.cos((1-c.spin)*7),c.home?.16:0);
  };
}
