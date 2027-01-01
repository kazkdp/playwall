import { V,clamp,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { NODES,HEAD,CUP as DROP,shells,shellSpan } from './links.js';
import { barkSkin,blend,finish } from './joinery.js';
import { eyelet,toggle } from './parts.js';

// Procedural rope, twigs, shells and acorn cups, all bent along the live
// chain in the vertex shader. A tag stores the surface kind plus the point
// on the chain that carries it, so twigs and shells stay rigid.
const ROPE=1,TWIG=2,SHELL=3,CUP=4,CORD=5,BARK=8,PLANK=9,PETAL=10;
export const tag=(kind,at)=>kind+.001+.998*clamp(at,0,1);
const honey=0xf2bd72;
const jewels=[0x0a8a55,0x6a2bb8,0xd02a1c,0x0b7fa3];

// Turn the faces of everything `draw` adds so their normals point outwards.
export function outward(g,draw){
  const from=g.index.length;draw();
  for(let i=from;i<g.index.length;i+=3)[g.index[i+1],g.index[i+2]]=[g.index[i+2],g.index[i+1]];
}
export function ropeLay(g,L,x,y,r,z0,z1,turn,kind=ROPE,sag=()=>0){
  const rows=Math.ceil((z1-z0)/.0038);
  g.grid(18,rows,(u,v)=>{
    const z=z0+(z1-z0)*v,q=u*TAU,lobe=Math.abs(Math.cos(1.5*q-z*turn));
    const k=r*(.7+.34*Math.sqrt(lobe));
    g.tag=tag(kind,z/L+.5);
    g.vertex(x+k*Math.sin(q),y+sag(z)+k*Math.cos(q),z,0xb98344,.3+.72*lobe**1.4);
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
// Split logs, sawn flat on top, with posts and a slack rope to hold. Every
// log is stiff. The ropes between them do the bending.
function logs(g,L,rand){
  const w=shellSpan(L)/shells,half=.054,deep=.040,n=52;
  for(let i=0;i<shells;i++){
    const c=(i+.5-shells/2)*w,h=w/2-.0018,own=c/L+.5,skin=barkSkin(0x4f3020,0x9a6a42,i*3.7+L*9,.16);
    const edge=(a,j)=>{const k=skin(a,j*3);return [-half*Math.cos(a)*k[0],-.004-deep*Math.sin(a)*k[0],k]};
    // A plank face with softened edges over an unsawn half round of bark.
    g.tag=tag(BARK,own);
    g.grid(n,12,(u,v,_,j)=>{const a=u*Math.PI,[x,y,k]=edge(a,j);g.vertex(x,y,c-h+2*h*v,k[1],k[2])},false);
    g.tag=tag(PLANK,own);
    outward(g,()=>g.grid(14,8,(u,v,_,j)=>{
      const q=u*2-1,e=Math.abs(q),[x0]=edge(0,j),[x1]=edge(Math.PI,j);
      g.vertex(x0+(x1-x0)*u,-.004+.004*Math.sqrt(Math.max(0,1-Math.max(0,(e-.86)/.14)**2)),c-h+2*h*v,e>.84?0xffdca0:0xe9ad62,.94+.06*rand());
    },false));
    for(const end of [-1,1]){
      const draw=()=>g.grid(n,5,(u,v)=>{const a=u*Math.PI,[x,y]=edge(a,end<0?0:12);g.vertex(x*(1-v),(y+.004)*(1-v)-.004+.004*(v>0?1:0),c+end*h,v<.12?0x7d5233:0xf0bd76,v<.12?.8:1)},false);
      end<0?draw():outward(g,draw);
    }
    // Moss where the bark has split.
    g.tag=tag(CORD+2,own);
    for(let k=0;k<9;k++){const a=(.12+.76*rand())*Math.PI,[x,y]=edge(a,4),s=.005+.006*rand();g.bean(x,y,c+(rand()*1.7-.85)*h,s,s*.7,s*1.6,[0x6d9633,0x8db443,0x54812e][k%3],8,5,.2)}
    for(const d of [-1,1])for(const at of i?[1]:[-1,1]){
      const x=d*.0585,z=c+at*(h-.007);g.tag=tag(BARK,own);
      g.lathe(x,0,z,[[-.030,.004],[-.026,.0068],[0,.0066],[.046,.0060]],0x8f6240,12,.05);
      g.tag=tag(PLANK,own);g.bean(x,.0465,z,.0062,.0022,.0062,0xffd99a,12,5,0);
      g.tag=tag(CORD,own);
      for(const y of [.033,.0375,-.012]){const p=[];for(let k=0;k<=14;k++){const q=k/14*TAU;p.push(V(x+.0078*Math.sin(q),y+.0008*Math.sin(q),z+.0078*Math.cos(q)))}g.cord(p,.0023,0xd9b071,6)}
    }
  }
  // Each rope hangs a little between its posts.
  const z0=(-shells/2)*w+.0088,z1=(shells/2)*w-.0088;
  const sag=z=>{const k=((z+shellSpan(L)/2)/w)%1;return -.011*Math.sin(Math.PI*Math.min(1,Math.max(0,k)))};
  for(const x of [-.0585,.0585])outward(g,()=>ropeLay(g,L,x,.0355,.0038,z0,z1,Math.PI*Math.round(L*110)/L,6,sag));
}
// A run of wide blue blossoms, tied to the ropes by their sepals.
function blossoms(g,L,rand){
  const w=shellSpan(L)/shells;
  for(let i=0;i<shells;i++){
    const c=(i+.5-shells/2)*w,own=c/L+.5,rx=.066,rz=w*.60;
    for(const [layer,n,len,high] of [[0,11,1,-.0125],[1,11,.82,-.0065],[2,8,.58,-.0025]]){
      g.tag=tag(PETAL,own);
      for(let k=0;k<n;k++){
        const a=(k+layer*.5)/n*TAU+.06*(rand()-.5),s=Math.sin(a),o=Math.cos(a),far=len*(.96+.07*rand()),wide=.0165*(1.1-.12*layer);
        g.grid(8,12,(u,t)=>{
          const v=1-(1-t)**1.5,q=u*2-1,x=q*wide*Math.sqrt(Math.max(0,1-Math.max(0,(v-.72)/.28)**2))*(.45+.55*ease(v*1.7)),d=.008+v;
          const X=d*far*rx*s+x*o,Z=d*far*rz*o-x*s;
          g.vertex(X,high+.0035*Math.sin(v*2.4)-.010*v**4*(layer?.5:1)+.0026*q*q*Math.sin(Math.PI*v),c+Z,blend(blend(0xd8f4ff,layer?0x6fc8f2:0x3f9fe0,v*2.4),layer?0xb7ecff:0x7fd0f5,(v-.7)/.3),(.62+.4*ease(v*2))*(1-.16*(1-Math.abs(q))**6));
        },false);
      }
    }
    g.tag=tag(CORD+2,own);
    g.bean(0,-.0042,c,.0165,.0052,.0165,0xd98a1e,20,8,0);
    for(let k=0;k<44;k++){const r=.0158*Math.sqrt((k+.5)/44),q=k*2.39996;g.bean(r*Math.sin(q),.0006-.0022*(r/.0158)**2,c+r*Math.cos(q),.0017,.0012,.0017,k<14?0xc76a1a:k%3?0xffc53a:0xffe08a,6,4,0)}
    for(let k=0;k<9;k++){const a=k/9*TAU;g.leaf(.008*Math.sin(a),-.019,c+.008*Math.cos(a),a,.046,.011,.004,k%2?0x6c9a30:0x86b440)}
    g.bean(0,-.021,c,.017,.008,.017,0x7fae37,14,7,0);
    // A twig underneath carries each one from rope to rope.
    g.cord([V(-.05,-.030,c),V(0,-.027,c),V(.05,-.030,c)],.0052,0x6c9a30,9);
    for(const x of [-RAIL,RAIL]){const p=[];for(let k=0;k<=30;k++){const q=k/30*TAU*3;p.push(V(x+.0112*Math.sin(q),SINK-.003+.0112*Math.cos(q),c+(k/30-.5)*.011))}g.cord(p,.0022,0xa9cf57,6)}
  }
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
  if(kind==='log')logs(g,L,rand);
  else if(kind==='bloom')blossoms(g,L,rand);
  else if(kind==='shell')for(let i=0;i<shells;i++)shell(g,L,i);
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
// Bends whatever it is given along `count` live points.
const header=count=>`uniform vec3 nodes[${count}],sides[${count}];
uniform float grow,len;uniform vec2 spin;`;
const motion=count=>`
  float at=(fract(part)-.001)/.998,f=clamp(at,0.,1.)*${(count-1).toFixed(1)};
  int k=int(min(floor(f),${(count-2).toFixed(1)}));f-=float(k);
  if(part>=4.&&part<5.){
    float r=at>.5?spin.y:spin.x,s=sin(r),c0=cos(r);
    p.y+=${DROP};p.xy=mat2(c0,s,-s,c0)*p.xy;p.y-=${DROP};n.xy=mat2(c0,s,-s,c0)*n.xy;
  }
  vec3 b=nodes[k],e=nodes[k+1];
  vec3 a=k>0?nodes[k-1]:2.*b-e,d=k<${count-2}?nodes[k+2]:2.*e-b;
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
  if(kind==8.)c*=.9+.16*hash(floor(local.xz*vec2(900.,300.)))+.1*sin(local.x*420.+4.*sin(local.z*37.));
  if(kind==9.){
    // Long grain on the sawn face, rings on the ends.
    float end=step(local.y,-.0045),ring=length(local.xy+vec2(.003,.0));
    c*=mix(.96+.09*sin(local.x*640.+2.6*sin(local.z*19.)+1.7*sin(local.z*47.+local.x*90.)),.9-.16*sin(ring*1050.+2.*sin(atan(local.y,local.x)*3.)),end);
    c+=pigment*.1+sky*.05*pow(1.-facing,2.);
  }
  if(kind==11.){
    // Stems and leaves, lit the same from either side.
    float side=abs(dot(normalize(mat3(viewMatrix)*n),v));
    c=c*.9+pigment*.16*(1.-.5*night)+vec3(.6,.75,.3)*pow(1.-side,3.)*.2;
  }
  if(kind==10.)c=c*.86+pigment*(.24+.12*pow(1.-facing,2.))*(1.-.4*night)+vec3(1.)*pow(spark,18.)*.08;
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

export const ropework=(u,own,skin=surface,extra='',count=NODES)=>paint({...u,...own},header(count),motion(count),skin,{},uniforms+extra);
// Draw any number of models, each bent along its own live nodes.
export function bender(root,u,skin=surface,extra='',count=NODES){
  const rest=Array.from({length:count},()=>V());
  const own={nodes:{value:rest},sides:{value:rest},grow:{value:1},len:{value:1},
    spin:{value:[0,0]},open:{value:[0,0]},focus:{value:0},wave:{value:9},from:{value:0}};
  const mat=ropework(u,own,skin,extra,count);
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
// The cord that draws a whole span tight. It runs out through its eyelet, and
// the rest of it waits inside the bank.
function pullcord(root,s,u,view){
  const c=s.track.chain,{eyelet:e,out}=c.cord,L=.30,down=V(0,-1,0),dir=V();
  const x=Array.from({length:NODES},()=>V()),cord={x,side:x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0};
  const g=new Clay();outward(g,()=>ropeLay(g,L,0,0,.0056,-L/2,L/2,Math.PI*Math.round(L*92)/L,6));view(g,cord);
  const fixed=new Clay();eyelet(fixed,e,out);const still=finish(u),own=finish(u),eye=fixed.mesh(root,still.mat),grip=toggle().mesh(root,own.mat);
  return k=>{
    const {pos}=c.cord,hang=pos.distanceTo(e),calls=s.phase==='crossing'&&c.joined&&!c.closed;
    for(let i=0;i<NODES;i++){
      const d=(1-i/(NODES-1))*L;
      if(d<hang)x[i].lerpVectors(pos,e,d/hang);
      else x[i].set(e.x,e.y-.35*Math.max(0,d-hang-.03),e.z-out*Math.min(.05,d-hang));
    }
    dir.subVectors(pos,e).normalize();grip.quaternion.setFromUnitVectors(down,dir);grip.position.copy(pos);
    grip.scale.setScalar(Math.max(.001,k));eye.position.y=-.03*(1-k);
    own.focus.value=Math.max(c.cord.focus,calls?.9+.7*Math.sin(s.clock*5):0);cord.focus=own.focus.value*.4;
  };
}
export function linkage(parent,s,u){
  const c=s.track.chain,L=c.pieces[0].length,root=group(parent),{view,grow}=bender(root,u);
  const shared={};
  for(const p of c.pieces)view(shared[p.kind+p.size]??=geometry(p.kind,p.length),p);
  // Matching cups wait in both banks.
  const pegs=[c.near,c.far].map((peg,i)=>{
    const dir=i?1:-1,end=i?0:1;
    const x=Array.from({length:NODES},(_,j)=>peg.p.clone().add(V(0,0,dir*L*(i?j:NODES-1-j)/(NODES-1))));
    const p={x,side:x.map(()=>V(1,0,0)),length:L,spin:[0,0],open:[0,0],focus:0,wave:9,from:0,peg,rest:x.map(v=>v.z),dir,out:1};
    const g=new Clay();ends(g,L,[end]);view(g,p);p.end=end;return p;
  });
  const pull=pullcord(root,s,u,view);
  return k=>{
    grow(ease(k));root.visible=k>.001;pull(ease(k));
    for(const p of pegs){
      const waiting=!p.peg.link&&s.phase==='crossing';
      // An empty socket stands out from its beam, a used one sits flush.
      p.out+=((p.peg.link?0:1)-p.out)*.2;p.x.forEach((v,i)=>{v.z=p.rest[i]-p.dir*.0062*p.out});
      const near=c.lean?.to===p.peg?c.hum:0;
      p.open[p.end]=waiting?Math.max(.3,near):0;
      const from=p.peg.link?.p;
      p.wave=from&&from.wave<.8?from.wave:9;p.from=(p.end?1:-1)*L/2;
    }
  };
}
