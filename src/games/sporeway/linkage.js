import { V,clamp,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { NODES,HEAD,CUP as DROP,shells,shellSpan } from './links.js';

// Procedural rope, twigs, shells and acorn cups, all bent along the live
// chain in the vertex shader. A tag stores the surface kind plus the point
// on the chain that carries it, so twigs and shells stay rigid.
const ROPE=1,TWIG=2,SHELL=3,CUP=4,CORD=5;
export const tag=(kind,at)=>kind+.001+.998*clamp(at,0,1);
const honey=0xf2bd72;
const jewels=[0x0a8a55,0x6a2bb8,0xd02a1c,0x0b7fa3];

// Turn the faces of everything `draw` adds so their normals point outwards.
export function outward(g,draw){
  const from=g.index.length;draw();
  for(let i=from;i<g.index.length;i+=3)[g.index[i+1],g.index[i+2]]=[g.index[i+2],g.index[i+1]];
}
export function ropeLay(g,L,x,y,r,z0,z1,turn,kind=ROPE){
  const rows=Math.ceil((z1-z0)/.0038);
  g.grid(18,rows,(u,v)=>{
    const z=z0+(z1-z0)*v,q=u*TAU,lobe=Math.abs(Math.cos(1.5*q-z*turn));
    const k=r*(.7+.34*Math.sqrt(lobe));
    g.tag=tag(kind,z/L+.5);
    g.vertex(x+k*Math.sin(q),y+k*Math.cos(q),z,0xb98344,.3+.72*lobe**1.4);
  });
}
export function twig(g,L,z,r,half,rand,cane=false){
  const lean=(rand()-.5)*.006,bend=rand()*3,tone=rand(),n=11;
  g.tag=tag(TWIG,z/L+.5);
  const skin=cane?[0x7f9c3a,0x93ab45,0x6d8c35][Math.floor(tone*3)]:[0x8a5230,0x9b6238,0x6f4327][Math.floor(tone*3)];
  g.grid(n,13,(u,v,i,j)=>{
    const q=u*TAU,cut=j<2||j>11,s=j<=1?-half:j>=12?half:-half+(j-1.5)/10*2*half;
    const cap=j===0||j===13?0:1;
    const knot=cane?1+.13*Math.exp(-((Math.abs(s)-.021)**2)*90000):1+.15*Math.exp(-((s-(tone-.5)*.07)**2)*9000);
    const k=cap*r*(.91+.09*Math.sin(q*3+bend+s*50))*knot;
    g.vertex(s,-r+k*Math.cos(q),z+k*Math.sin(q)+lean*s/half+.0014*Math.sin(s*70+bend),
      cut?honey:skin,cut?1.02:.78+.22*Math.cos(q)+(rand()-.5)*.12);
  });
  // Honey-coloured faces with their own rim, so the ends read as cut wood.
  for(const side of [-1,1])g.grid(n,2,(u,v)=>{
    const q=side*u*TAU,k=r*.93*(1-v);
    g.vertex(side*(half+.0003),-r+k*Math.cos(q),z+k*Math.sin(q)+lean*side,v>.4?honey:0x9c6233,1.05-.2*v);
  });
}
export function lash(g,L,x,z,r){
  g.tag=tag(CORD,z/L+.5);
  for(const d of [-.0029,.0029]){
    const ring=[];
    for(let i=0;i<=14;i++){
      const q=i/14*TAU;
      ring.push(V(x+d+.0022*Math.sin(q),-r-.0068+(r+.0081)*Math.cos(q),z+(r+.0014+.0025*Math.max(0,-Math.cos(q)))*Math.sin(q)));
    }
    g.cord(ring,.0025,0xc39a5a,5);
  }
}
// Half a chunky acorn. Two of them close into a ball under the treads.
function cup(g,L,end){
  const dir=end?1:-1,z=dir*L/2,y=-DROP;
  g.tag=tag(CUP,end);
  g.grid(32,14,(u,v)=>{
    const q=u*TAU,p=v*Math.PI/2;
    const scale=Math.abs(Math.sin(q*8+p*7)*Math.sin(q*8-p*7))**.55;
    const k=HEAD*(.93+.105*scale*Math.sin(p*.5+.75));
    g.vertex(k*Math.sin(p)*Math.sin(q),y+k*Math.sin(p)*Math.cos(q),z-dir*k*Math.cos(p),
      v>.9?0xc98d45:0x9a6232,.4+.74*scale);
  });
  const rim=[];
  for(let i=0;i<=26;i++)rim.push(V(HEAD*.97*Math.sin(i/26*TAU),y+HEAD*.97*Math.cos(i/26*TAU),z-dir*.0028));
  g.cord(rim,.0029,0xffc65e,6);
  g.grid(26,5,(u,v)=>{
    const k=HEAD*.92*(1-v),q=u*TAU;
    g.vertex(k*Math.sin(q),y+k*Math.cos(q),z-dir*(.0032*(1-v)),v>.7?0xfff0b8:0xf5b14c,.75+.35*v);
  });
}
function shell(g,L,i){
  const w=shellSpan(L)/shells,z=(i+.5-shells/2)*w,rz=w*.56,rx=.058,hue=jewels[i%jewels.length];
  g.tag=tag(SHELL,z/L+.5);
  g.grid(36,13,(u,v)=>{
    const q=u*TAU,p=v*Math.PI/2,k=Math.cos(p);
    const x=rx*k*Math.sin(q),d=rz*k*Math.cos(q);
    g.vertex(x,-.014+.03*Math.sin(p),z+d,hue,.6+.4*v);
  });
  outward(g,()=>g.grid(36,3,(u,v)=>{
    const q=u*TAU,k=1.02-.99*v;
    g.vertex(rx*k*Math.sin(q),-.014-.006*Math.sin(v*Math.PI),z+rz*k*Math.cos(q),0x2b1a33,.8);
  }));
}
// Both ropes are laid the same way, with whole turns per piece, so strands
// carry on through a joint even after a piece has been turned end for end.
const RAIL=.041,SINK=-.021,GIRTH=.0088;
export function ends(g,L,which=[0,1]){
  for(const end of which){
    const dir=end?1:-1,z=dir*L/2;
    end?outward(g,()=>cup(g,L,end)):cup(g,L,end);
    for(const x of [-RAIL,RAIL]){
      // Half a brass collar. The next piece brings the other half.
      const draw=()=>{
        g.tag=tag(CORD,end);
        g.grid(20,6,(u,v)=>{
          const [d,k]=[[0,.0],[0,GIRTH*1.02],[0,GIRTH*1.3],[.003,GIRTH*1.38],[.0068,GIRTH*1.36],[.0088,GIRTH*1.2],[.0088,GIRTH*.8]][Math.round(v*6)],a=u*TAU;
          g.vertex(x+k*Math.sin(a),SINK+k*Math.cos(a),z-dir*d,v<.3?0xc98c42:0xe0a03c,v<.3?.9:1.05);
        });
      };
      end?outward(g,draw):draw();
      g.tag=tag(CORD,end);
      g.cord([V(x,SINK-.004,z-dir*.012),V(x*.72,-.031,z-dir*.013),V(x*.4,-DROP,z-dir*.012)],.0042,0xa8743a,7);
    }
  }
}
export function geometry(kind,L){
  const g=new Clay(),rand=random(kind==='rope'?71:93);
  const turn=Math.PI*Math.round(L*50)/L;
  for(const x of [-RAIL,RAIL])outward(g,()=>ropeLay(g,L,x,SINK,GIRTH,-L/2,L/2,turn));
  if(kind==='shell')for(let i=0;i<shells;i++)shell(g,L,i);
  else{
    // Half a gap at each end keeps the treads evenly spaced across a joint.
    const cane=kind==='cane',n=Math.max(4,Math.round(L/(cane?.0265:.0325)));
    for(let i=0;i<n;i++){
      const z=-L/2+(i+.5)*L/n,r=cane?.0078+rand()*.0008:.0076+rand()*.0019;
      twig(g,L,z,r,.053+rand()*.007,rand,cane);
      for(const x of [-RAIL,RAIL])lash(g,L,x,z,r);
    }
  }
  ends(g,L);
  return g;
}
const header=`uniform vec3 nodes[${NODES}],sides[${NODES}];
uniform float grow,len;uniform vec2 spin;`;
const motion=`
  float at=(fract(part)-.001)/.998,f=clamp(at,0.,1.)*${(NODES-1).toFixed(1)};
  int k=int(min(floor(f),${(NODES-2).toFixed(1)}));f-=float(k);
  if(part>=4.&&part<5.){
    float r=at>.5?spin.y:spin.x,s=sin(r),c0=cos(r);
    p.y+=${DROP};p.xy=mat2(c0,s,-s,c0)*p.xy;p.y-=${DROP};n.xy=mat2(c0,s,-s,c0)*n.xy;
  }
  vec3 b=nodes[k],e=nodes[k+1];
  vec3 a=k>0?nodes[k-1]:2.*b-e,d=k<${NODES-2}?nodes[k+2]:2.*e-b;
  vec3 m0=(e-a)*.5,m1=(d-b)*.5;
  float f2=f*f,f3=f2*f;
  vec3 mid=(2.*f3-3.*f2+1.)*b+(f3-2.*f2+f)*m0+(3.*f2-2.*f3)*e+(f3-f2)*m1;
  vec3 T=normalize((6.*f2-6.*f)*(b-e)+(3.*f2-4.*f+1.)*m0+(3.*f2-2.*f)*m1);
  vec3 S=mix(sides[k],sides[k+1],f);S=normalize(S-T*dot(S,T));
  vec3 U=cross(T,S);
  float dz=p.z-(at-.5)*len;
  p=mid+grow*(S*p.x+U*p.y+T*dz);
  n=S*n.x+U*n.y+T*n.z;
`;
const uniforms='uniform float focus,wave,from,len;uniform vec2 open;';
const surface=`
  float kind=floor(id);
  vec3 r=(vec4(reflect(-v,normalize(mat3(viewMatrix)*n)),0.)*viewMatrix).xyz;
  float facing=clamp(dot(normalize(mat3(viewMatrix)*n),v),0.,1.);
  float spark=max(0.,dot(r,normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38))));
  vec3 sky=mix(vec3(.16,.2,.1),mix(vec3(.62,.79,.86),vec3(1.,.94,.72),pow(spark,3.)),smoothstep(-.25,.45,r.y));
  sky*=mix(1.,.45,night);
  if(kind==1.||kind==5.||kind==6.){
    // Fine yarn laid against the strands, and a pale halo of loose fibres.
    float q=kind==6.?atan(local.x,local.y):atan(abs(local.x)-.041,local.y+.021);
    float yarn=kind!=5.?sin(q*13.+local.z*1050.):sin((local.y+local.z+local.x)*3400.);
    float fine=1.-smoothstep(.35,1.4,fwidth(q*13.+local.z*1050.));
    c*=1.+.17*yarn*(kind!=5.?fine:.5)+.09*(hash(floor(local.zy*2100.))-.5);
    c+=vec3(.26,.18,.08)*pow(1.-facing,3.)*(1.-.6*night);
  }
  if(kind==2.){
    float grain=sin(local.z*1500.+4.*sin(local.x*61.)+3.*sin(local.y*700.));
    c*=.94+.13*grain+.1*(hash(floor(vec2(local.x*420.,local.z*1700.)))-.5);
    c+=sky*.05*pow(1.-facing,2.);
  }
  if(kind==3.){
    // The crease between two wing cases, and spots on the ladybird red one.
    float w=(len-.02)*.25,cell=clamp(floor(local.z/w+2.),0.,3.),top=smoothstep(-.013,-.008,local.y);
    vec2 q=vec2(abs(local.x),local.z-(cell-1.5)*w);
    float seam=exp(-q.x*q.x*380000.)*top;
    float dots=cell==2.?min(min(length(q-vec2(.027,-.02)),length(q-vec2(.029,.022))),length(q-vec2(.013,.002))):1.;
    float mask=max(seam*.75,1.-smoothstep(.0068,.0077,dots));
    vec3 film=.5+.5*cos(6.2832*(facing*.95+vec3(.0,.33,.67)+local.x*2.2)+3.);
    float gloss=(.13+.87*pow(1.-facing,4.))*mix(.12,1.,smoothstep(-.014,.0,local.y));
    float window=smoothstep(.45,.7,r.y)*smoothstep(.97,.8,r.y)*smoothstep(.25,-.3,r.x);
    c=mix(c*.82+pigment*film*sky*.95,vec3(.03,.02,.04),mask)+sky*gloss*.62+vec3(1.,.96,.86)*(pow(spark,90.)*1.25+window*.17)*(1.-.6*night);
  }
  if(kind==7.)c*=.97+.05*sin(local.x*2100.);
  if(kind==7.)c+=sky*(.05+.4*pow(1.-facing,3.))+vec3(1.,.96,.8)*pow(spark,40.)*.35;
  if(kind==4.){
    c+=sky*vec3(1.,.8,.55)*(.03+.13*pow(1.-facing,3.))+vec3(1.,.85,.6)*pow(spark,24.)*.2;
    float lit=local.z>0.?open.y:open.x;
    float edge=smoothstep(.012,0.,abs(abs(local.z)-.5*len));
    c+=vec3(1.,.62,.12)*lit*edge*(.95+.35*sin(clock*7.));
  }
  c+=pigment*focus*.2+vec3(.16,.09,.02)*focus*pow(1.-facing,2.);
  float front=abs(local.z-from)-wave*1.25;
  c+=(vec3(1.,.72,.2)+pigment*.6)*1.5*exp(-front*front*620.)*exp(-wave*1.25)*step(wave,3.);
`;

export const ropework=(u,own,skin=surface,extra='')=>paint({...u,...own},header,motion,skin,{},uniforms+extra);
// Draw any number of models, each bent along its own live nodes.
export function bender(root,u,skin=surface,extra=''){
  const rest=Array.from({length:NODES},()=>V());
  const own={nodes:{value:rest},sides:{value:rest},grow:{value:1},len:{value:1},
    spin:{value:[0,0]},open:{value:[0,0]},focus:{value:0},wave:{value:9},from:{value:0}};
  const mat=ropework(u,own,skin,extra);
  let grow=1;
  const view=(clay,p)=>{
    const m=clay.mesh(root,mat);m.frustumCulled=false;
    m.onBeforeRender=()=>{
      own.nodes.value=p.x;own.len.value=p.length;own.sides.value=p.side;own.grow.value=grow;
      // The cup overshoots a quarter turn and settles against its stop.
      own.spin.value=p.spin.map(k=>1.57*k*k*Math.cos((1-k)*7));
      own.open.value=p.open;own.focus.value=p.focus;own.wave.value=p.wave;own.from.value=p.from;
      mat.uniformsNeedUpdate=true;
    };
  };
  return {view,grow:k=>{grow=k}};
}
export function linkage(parent,s,u){
  const c=s.track.chain,L=c.pieces[0].length,root=group(parent),{view,grow}=bender(root,u);
  const shared={};
  for(const p of c.pieces)view(shared[p.kind+p.size]??=geometry(p.kind,p.length),p);
  // Matching cups wait in both banks.
  const pegs=[c.near,c.far].map((peg,i)=>{
    const dir=i?1:-1,end=i?0:1;
    const x=Array.from({length:NODES},(_,j)=>peg.p.clone().add(V(0,0,dir*L*(i?j:NODES-1-j)/(NODES-1))));
    const p={x,side:x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0,peg};
    const g=new Clay();ends(g,L,[end]);view(g,p);p.end=end;return p;
  });
  return k=>{
    grow(ease(k));root.visible=k>.001;
    for(const p of pegs){
      const waiting=!p.peg.link&&s.phase==='crossing';
      const near=c.lean?.to===p.peg?c.hum:0;
      p.open[p.end]=waiting?Math.max(.3,near):0;
      const from=p.peg.link?.p;
      p.wave=from&&from.wave<.8?from.wave:9;p.from=(p.end?1:-1)*L/2;
    }
  };
}
