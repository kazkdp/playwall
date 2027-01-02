import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { RIBS,unrolled } from './fern.js';
import { blend,carved,GREEN,BRASS } from './joinery.js';
import { moss } from './parts.js';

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
  g.grid(4,27,(u,v)=>{
    // Each leaflet is cut into small round lobes of its own, like a real fern.
    const cut=Math.abs(Math.sin(v*Math.PI*9)),lobes=.50+.50*cut**.6,w=wide*1.12*lobes*Math.sin(Math.PI*Math.min(1,v*.93+.07))**.55;
    const q=u*2-1,fold=Math.abs(q);
    const x=x0+side*(long*v),d=q*w+long*v*v*sweep;
    const y=-.002-.011*v+.026*v*v*-1+.0052*fold*(1-v)+.0030*(1-cut)*fold;
    const c=blend(0x3f7a26,0x6ea236,.25*Math.round(tone*4));
    g.vertex(x,y,z+d,blend(c,0xa8cc58,(v-.62)/.38),(.66+.34*v)*(u===.5?1.34:.80+.24*cut));
  },false);
}
function frondGeometry(L){
  const g=new Clay(),rand=random(417),rows=Math.max(72,Math.ceil(L*96)),n=18;
  g.grid(n,rows,(u,v)=>{
    // A grooved stalk with a level, walkable top.
    const a=u*TAU,w=width(v),top=Math.cos(a);
    const rib=1+.045*Math.cos(a*6);
    g.tag=tag(STEM,v);
    g.vertex(-w*Math.sin(a)*rib,top>0?-.0035+.0035*top-.0022*Math.exp(-((w*Math.sin(a)/.006)**2)):-.0035+top*w*.86*rib,(v-.5)*L,
      top>.1?blend(0x8fae48,0xa4c45a,Math.abs(Math.sin(a*3))):blend(0x8a5f34,0x6a8c36,v*3.2),.74+.26*top);
  });
  // Keep the spacing between shoots as the stalk gets shorter.
  const count=Math.max(14,Math.round(L*31));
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
  float kind=floor(id),at1=fract(id);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.){nv=-nv;n=-n;}
  vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.55+sunPath.y*.53,.38));
  float facing=clamp(dot(nv,v),0.,1.);
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  if(kind==2.){
    // Sun through thin leaf, with side veins and a waxy edge of light.
    float vein=pow(.5+.5*sin(abs(local.x)*430.-abs(local.y)*500.+local.z*90.),5.);
    c=pigment*(vec3(.46,.5,.44)+.52*max(0.,dot(n,sun)));
    c+=vec3(.42,.62,.08)*pigment.g*(.35+1.1*pow(max(0.,-dot(n,sun)),1.2))*(1.-.65*night);
    c*=.90+.15*vein+.05*sin(local.z*210.+local.x*60.);
    c*=mix(vec3(1.06,.98,.80),vec3(.92,1.,.96),.5+.5*sin(at1*37.+sign(local.x)*2.));
    c*=mix(vec3(1.),vec3(1.12,1.02,.7),furl*.7);
    c+=vec3(.8,.95,.75)*(.05*pow(1.-facing,3.)+.13*pow(max(0.,dot(r,sun)),22.))*(1.-.6*night);
  }else{
    // Fine ribs, a mottled skin and a pale bloom of down at the edge.
    float mottle=hash(floor(vec2(local.x*700.,local.z*260.)));
    c*=.88+.10*sin(local.x*900.)+.06*sin(local.z*61.+local.x*180.)+.10*mottle;
    c+=vec3(.55,.60,.34)*pow(1.-facing,2.2)*.34*(1.-.6*night);
  }
  float back=abs((.5*len-local.z)-wave*1.4);
  c+=(vec3(1.,.78,.25)+pigment*.6)*1.35*exp(-back*back*520.)*exp(-wave*1.1)*step(wave,3.);
  c+=vec3(.5,.42,.1)*shy*furl*(.5+.5*sin(clock*6.))*.35;
`;
export function acorn(){
  const g=new Clay();
  g.tag=1;
  g.grid(20,12,(u,v)=>{
    const a=u*TAU,t=v*Math.PI,k=Math.sin(t),tip=Math.exp(-((v-0)**2)*500);
    g.vertex(.0255*k*Math.sin(a),-.004-.034*Math.cos(t)-.006*tip,.0255*k*Math.cos(a),0xb9742f,.8+.2*Math.sin(a*2));
  });
  g.tag=2;
  g.grid(32,10,(u,v)=>{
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
  const g=new Clay(),p=f.hold,dish=carved(u),rand=random(88);
  g.tag=BRASS;
  g.lathe(p.x,p.y-.024,p.z,[[0,0],[0,.024],[.002,.031],[.007,.036],[.013,.0395],[.0150,.0400],[.0150,.0375],[.011,.034],[.006,.024],[.005,0]],0xe0a545,24);
  const bead=[];for(let i=0;i<=44;i++)bead.push(V(p.x+.0390*Math.sin(i/44*TAU),p.y-.0092,p.z+.0390*Math.cos(i/44*TAU)));g.cord(bead,.0022,0xf0b64e,8);
  moss(g,15,i=>V(p.x+.040*Math.sin(i*2.4),p.y-.022,p.z+.040*Math.cos(i*2.4)),rand,.7);
  g.mesh(root,dish.mat);
  // The leaf holds its acorn by a springy tendril.
  const coil=new Clay(),turns=[];
  for(let i=0;i<=65;i++){const t=i/65,q=t*TAU*5,r=.0085*Math.sin(Math.PI*t)**.5;turns.push(V(r*Math.sin(q),-t,r*Math.cos(q)))}
  coil.tag=GREEN;coil.cord(turns.map(v=>V(v.x,v.y*.05,v.z)),turns.map((_,i)=>.0030-.0014*i/65),0x8fbb3e,5);
  const tendril=coil.mesh(root,carved(u).mat),down=V(0,-1,0),d=V(),stem=V(),top=V(0,.040,0);
  return k=>{
    const grow=ease(k),c=f.acorn,tip=f.x[RIBS-1];
    own.grow.value=grow;root.visible=k>.001;
    own.front.value=unrolled(f);own.wave.value=f.wave;own.shy.value=f.shy;
    const waits=s.phase==='crossing'&&!f.pinned;
    focus.value=Math.max(f.focus,waits&&f.rest>1?.4+.35*Math.sin(s.clock*4.4):0);
    dish.focus.value=waits?f.near*(1+.6*Math.sin(s.clock*6)):0;
    nut.scale.setScalar(Math.max(.001,grow));nut.position.copy(c.pos);nut.rotation.set(c.swing*.8,0,0);
    stem.copy(top).applyEuler(nut.rotation).add(c.pos);
    d.subVectors(stem,tip);const far=d.length();tendril.position.copy(tip);
    tendril.quaternion.setFromUnitVectors(down,d.divideScalar(far||1));tendril.scale.set(grow,Math.max(.001,far/.05),grow);
  };
}
