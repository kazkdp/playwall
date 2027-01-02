import { V,clamp,ease } from './layout.js';
import { Clay,TAU,group,random,spline,paint as material } from './craft.js';
import { RIBS,mid,turnOf } from './fan.js';
import { BARK,BRASS,CAP,CUT,GREEN,PETAL,YARN,barkSkin,blend,finish,limb,tuft } from './joinery.js';
import { blade,moss,whipping } from './parts.js';

// The peacock fan of fan.js, one mesh. Every point belongs to a rib, or lies
// on the silk between two, and is turned about the hub in the shader. It is
// modelled as (across, out from the hub, along the turn).
const tag=(kind,i)=>kind+.001+.998*clamp(i/(RIBS-1),0,1);
const header=`uniform float turns[${RIBS}],dips[${RIBS}];uniform float sway,fold;`;
const motion=`
  float f=(fract(part)-.001)/.998*${(RIBS-1).toFixed(1)};
  int i=int(clamp(floor(f+.02),0.,${(RIBS-2).toFixed(1)}));f-=float(i);
  float a=mix(turns[i],turns[i+1],f),far=p.y-mix(dips[i],dips[i+1],f),off=p.z;id=floor(part);
  if(id==1.){
    off=0.;a+=sway*smoothstep(.1,.7,p.y)*sin(f*3.14159);
    p.x*=fold;p.x+=.004*sin(clock*1.3+p.y*9.+float(i))*sin(f*3.14159);
    local=pigment;
  }else local=p.zxy;
  float c=cos(a),s=sin(a);
  p=vec3(p.x,far*c-off*s,far*s+off*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);
`;
// Painted silk: fine barbs, and an eye to every fold with more further in.
const paint=`
  if(kind==1.){
    float x=local.x,y=local.y,t=local.z,soft=fwidth(y)+fwidth(x)+.0004;
    float barb=.5+.5*sin(y*900.+abs(x)*700.);barb=mix(.5,barb,1.-smoothstep(.5,2.,fwidth(y*900.+abs(x)*700.)));
    vec3 q=mix(mix(vec3(.004,.07,.10),vec3(.01,.36,.22),smoothstep(0.,.7,t)),vec3(.36,.56,.05),smoothstep(.62,1.,t));
    #define DISC(d,r,col) q=mix(q,col,1.-smoothstep(r-soft,r+soft,d))
    float a=length(vec2(x*1.18,(y-.062)*.78)),h=length(vec2(x*1.25,(y-.055)*.9))+.0035*smoothstep(.006,.0,abs(x))*step(y,.055);
    DISC(a,.0440,vec3(.70,.36,.03));DISC(a,.0395,vec3(.10,.42,.08));DISC(a,.0340,vec3(.78,.44,.05));
    DISC(a,.0270,vec3(.01,.50,.50));DISC(h,.0150,vec3(.012,.03,.34));
    for(int k=1;k<4;k++){
      float s=1.-.2*float(k),b=length(vec2(x*1.3,y-.085-.095*float(k)))/s;
      DISC(b,.0185,vec3(.62,.34,.04));DISC(b,.0135,vec3(.01,.44,.45));DISC(b,.0068,vec3(.012,.03,.32));
    }
    DISC(y,.0045,vec3(.95,.66,.22));
    float lit=.52+.48*abs(dot(n,sun));
    // Shot silk: the sheen runs from green to violet as it turns.
    vec3 film=.5+.5*cos(6.2832*(facing*.8+vec3(.55,.25,.0)));
    c=q*(.84+.28*barb)*(lit+.35)*mix(vec3(1.),vec3(.55,.66,.9),night*.6)+film*q*.55*pow(1.-facing,1.5)+vec3(1.,.9,.7)*pow(spark,14.)*.10*day;
    c+=q*focus*.5;
  }
`;
// In a shared span the ribs close almost on top of one another. Shade
// those layers once per vertex. Keep the fine silk eyes sharp at arm's
// length by evaluating only the nearest band on the folded fabric.
const light=`
  vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
  vec3 eye=normalize(viewDir),normalEye=mat3(viewMatrix)*norm;
  float edge=1.-min(1.,abs(dot(normalEye,eye)));
  float spec=max(0.,dot(reflect(-eye,normalEye),mat3(viewMatrix)*sun));
  vec3 hue=mix(vec3(1.),vec3(.47,.64,.86),night);
  if(id==1.){
    vec3 film=.5+.5*cos(6.2832*((1.-edge)*.8+vec3(.55,.25,.0)));
    pigment=(.87+.48*abs(dot(norm,sun)))*hue+film*(.55*edge*edge)+.5*focus;
  }else{
    pigment*=hue*(.58+.16*norm.y+.55*max(0.,dot(norm,sun))+.24*focus);
    if(id==7.||id==12.)pigment+=vec3(1.,.9,.7)*(.72*pow(spec,30.)+.18*edge*edge);
    pigment+=vec3(1.,.8,.56)*(.08+.3*focus)*edge*edge;
  }
`;
const pattern=`
  if(floor(id+.5)==1.){
    float x=local.x,y=local.y,t=local.z,soft=fwidth(y)+fwidth(x)+.0004;
    float vein=y*900.+abs(x)*700.;
    vec3 q=mix(mix(vec3(.004,.07,.10),vec3(.01,.36,.22),smoothstep(0.,.7,t)),vec3(.36,.56,.05),smoothstep(.62,1.,t));
    float band=clamp(floor((y-.085)/.095+.5),0.,3.);
    float scale=band<.5?1.:.42*(1.-.2*band);
    float d=length(vec2(x*1.18,(y-(band<.5?.062:.085+.095*band))*.78));
    q=mix(q,vec3(.78,.44,.05),1.-smoothstep(.044*scale-soft,.044*scale+soft,d));
    q=mix(q,vec3(.01,.50,.50),1.-smoothstep(.029*scale-soft,.029*scale+soft,d));
    q=mix(q,vec3(.012,.03,.34),1.-smoothstep(.015*scale-soft,.015*scale+soft,d));
    q=mix(q,vec3(.95,.66,.22),1.-smoothstep(.0045-soft,.0045+soft,y));
    c*=q*(.98+.14*sin(vein)*(1.-smoothstep(.5,2.,fwidth(vein))));
  }
`;
export function feather(u,paired=false){
  const own={turns:{value:new Float32Array(RIBS)},dips:{value:new Float32Array(RIBS)},sway:{value:0},fold:{value:1}};
  if(paired){
    const focus={value:0};
    return {own,focus,mat:material({...u,...own,focus},header+'uniform float focus;',motion,pattern,{},'',light)};
  }
  return {own,...finish({...u,...own},0,header,motion,paint)};
}
const over=i=>(i-mid)*.0042;
function silk(g,f){
  for(let i=0;i<RIBS-1;i++){
    const step=f.angle[i+1]-f.angle[i],from=.24*f.deep;
    g.grid(10,26,(u,v)=>{
      const long=f.long[i]+(f.long[i+1]-f.long[i])*u-.030,r=from+(long-from)*v;
      const x=over(i)*(1-u)+over(i+1)*u,pleat=.030*Math.sin(Math.PI*u)*(.35+.65*v)*(i%2?1:-1);
      // For the painter: how far across the fold, below the rim, and along.
      g.tag=tag(PETAL,i+u);g.raw(x+pleat,r,r*step*u,(u-.5)*r*step,long-r,v);
    },false);
  }
}
function slat(g,i,r0,r1,wide,thick,x,col,kind=CUT){
  // A flat stick with rounded edges, waisted near the hub.
  g.tag=tag(kind,i);
  g.grid(16,26,(u,v)=>{
    const a=u*TAU,c=Math.cos(a),s=Math.sin(a),w=wide*(.62+.38*ease(Math.abs(v-.12)*3)+.10*Math.sin(v*TAU*3)*ease(1-v)*.5),end=Math.sqrt(Math.max(0,1-Math.max(0,(.04-v)/.04)**2));
    g.vertex(x+thick*Math.sign(s)*Math.abs(s)**.5,r0+(r1-r0)*v,w*end*Math.sign(c)*Math.abs(c)**.6,col,.72+.28*Math.abs(c)+.08*v);
  });
}
function tread(g,f,i){
  const q=f.tilt[i]+f.angle[i],c=Math.cos(q),s=Math.sin(q),L=f.half/RIBS*.945,W=.060,at=(x,h,l)=>[x,f.long[i]+l*s+h*c,l*c-h*s];
  const put=(x,h,l,col,k)=>g.vertex(...at(x,h,l),col,k);
  // A soft-cornered plank with a worn hollow where feet go.
  for(const [kind,rows] of [[CUT,[[0,.0026],[.45,.0027],[.80,.0036],[.90,.0038]]],[CAP,[[.90,.0038],[.965,.0032],[1,.0006],[1,-.0062],[.965,-.0088],[.6,-.0098],[0,-.0098]]]]){
    g.tag=tag(kind,i);
    g.grid(36,rows.length-1,(u,v)=>{
      const a=u*TAU,[k,h]=rows[Math.round(v*(rows.length-1))],cx=Math.sin(a),cz=Math.cos(a),e=.34,X=Math.sign(cx)*Math.abs(cx)**e,Z=Math.sign(cz)*Math.abs(cz)**e;
      const x=X*W*(kind===CUT||k<.9?k:1-(1-k)*.5),l=Z*L*(kind===CUT||k<.9?k:1-(1-k)*.9);
      put(x,h,l,kind===CUT?blend(0xe8b168,0xffdca4,k*.9):0x0f8f86,kind===CUT?.94+.06*k:h<0?.66:1);
    });
  }
  // Four brass pins, and a little painted eye in the middle.
  g.tag=tag(BRASS,i);for(const x of [-1,1])for(const z of [-1,1]){const [X,Y,Z]=at(x*W*.80,.0040,z*L*.74);g.bean(X,Y,Z,.0026,.0016,.0026,0xf2bb55,9,5,0)}
  for(const [k,col,h] of [[.0185,0xd99a2e,.00285],[.0140,0x19b9b4,.0031],[.0070,0x1b2f9e,.00335]]){
    g.tag=tag(CAP,i);g.grid(26,1,(u,v)=>put(k*1.15*v*Math.sin(u*TAU),h,k*v*Math.cos(u*TAU),col,1));
  }
}
function model(f,paired){
  const g=new Clay(),d=f.inward;
  // Put the cover facing the player first so it hides the ribs behind.
  for(let j=0;j<RIBS;j++){
    const i=paired&&d>0?RIBS-1-j:j;
    const guard=i===0||i===RIBS-1;
    slat(g,i,-.060,f.long[i]-.010,guard?.0125:.0078,guard?.0052:.0024,over(i)*(guard?1.35:1),guard?0x9c2f22:0xc98a4a,guard?CAP:CUT);
    tread(g,f,i);
    if(!guard)continue;
    // Inlaid gold runs up the two covers, and each ends in a handle.
    const x=over(i)*1.35;g.tag=tag(BRASS,i);
    for(let k=0;k<11;k++)for(const side of [-1,1])g.bean(x+side*.0048,.10+(f.long[i]-.18)*k/10,0,.0016,.0085-.0004*k,.0046,0xf2bb55,10,6,0);
    const r=f.long[i]-.005,arm=spline([V(x,r-.034,0),V(d*.030,r-.030,0),V(d*.062,r-.012,0),V(d*.072,r,0)],6);
    g.tag=tag(CUT,i);g.cord(arm,arm.map((_,j)=>.0078-.0022*j/arm.length),0xd89a52,12);
    // A turned grip, lying across.
    g.tag=tag(CAP,i);const rows=[[.064,.0060],[.066,.0120],[.072,.0165],[.084,.0195],[.096,.0165],[.102,.0110],[.1045,.0040],[.105,0]];
    g.grid(28,rows.length-1,(u,v,_,j)=>{const a=u*TAU,[X,w]=rows[j];g.vertex(d*X,r+w*Math.cos(a),w*Math.sin(a),j===3?0xffc247:0xd8301f,.86+.14*Math.cos(a))});
    g.tag=tag(BRASS,i);for(const X of [.065,.0785,.0895]){const p=[],w=X<.07?.0125:.0188;for(let j=0;j<=26;j++)p.push(V(d*X,r+w*Math.cos(j/26*TAU),w*Math.sin(j/26*TAU)));g.cord(p,.0018,0xf2bb55,6)}
  }
  silk(g,f);
  // The pin they all turn on, and a silk knot with a tassel behind.
  g.tag=tag(BRASS,mid);
  for(const side of [-1,1])for(const [x,w,t] of [[.0385,.0145,.0040],[.0420,.0090,.0030]])g.bean(side*x,0,0,t,w,w,0xf2bb55,20,10,0);
  g.cord([V(-.040,0,0),V(.040,0,0)],.0052,0xd79a45,12);
  return g;
}
// A crooked trunk that forks to hold the pin.
function stand(f,floor){
  const g=new Clay(),rand=random(619),{x,y,z}=f.hub,skin=barkSkin(0x3f2a20,0x8c6246,4,.15),h=y-floor;
  const trunk=spline([V(x+.020,floor-.004,z-.012),V(x-.014,floor+h*.30,z+.010),V(x+.006,floor+h*.55,z),V(x,y-.085,z)],9);
  g.tag=BARK;limb(g,trunk,trunk.map((_,i)=>.026+.030*(1-ease(i/8))+.006*ease((i-20)/7)),30,skin);
  for(const d of [-1,1]){
    const arm=spline([V(x,y-.100,z),V(x+d*.040,y-.060,z),V(x+d*.052,y-.020,z),V(x+d*.049,y+.018,z),V(x+d*.060,y+.060,z+d*.012)],7);
    g.tag=BARK;limb(g,arm,arm.map((_,i)=>.0185-.0120*i/arm.length),18,skin);
    for(let i=0;i<5;i++)blade(g,arm[10+i*4],d*(1.2+.4*i)+(i%2?.9:-.3),.048+.016*rand(),.015,i%2?0x7fae37:0x5f9630);
  }
  for(let i=0;i<7;i++){const a=i*.9,q=spline([V(x+.030*Math.sin(a),floor+.075,z+.030*Math.cos(a)),V(x+.066*Math.sin(a),floor+.020,z+.066*Math.cos(a)),V(x+(.12+.05*rand())*Math.sin(a+.2),floor-.005,z+(.12+.05*rand())*Math.cos(a+.2))],7);g.tag=BARK;limb(g,q,q.map((_,j)=>.0165-.0135*j/q.length),14,skin)}
  moss(g,26,i=>{const p=trunk[Math.min(trunk.length-1,i>>1)],a=2.2+rand()*1.8;return V(p.x+.044*Math.sin(a),p.y+.012,p.z+.044*Math.cos(a))},rand,1);
  tuft(g,x,floor,z,rand,1.1);
  return g;
}
// A forked rest on either bank takes the handle when it comes home.
function rests(f){
  const g=new Clay();
  for(const k of [0,1]){
    const i=k?RIBS-1:0,out=k?1:-1,r=f.long[i]-.005,q=f.angle[i],x=f.hub.x+f.inward*.0845,y=f.hub.y+r*Math.cos(q)-.0215,z=f.hub.z+r*Math.sin(q);
    const foot=V(x,f.start.y-.012,z+out*.064),neck=spline([foot,V(x,y+.004,z+out*.046),V(x,y-.014,z+out*.016),V(x,y-.006,z)],8);
    g.tag=CUT;g.cord(neck,neck.map((_,j)=>.0115-.0040*j/neck.length),0xe0a661,14);
    whipping(g,neck[10],neck[11].clone().sub(neck[10]).normalize(),.0105,5,0xd2402c,.0028);
    g.tag=BRASS;const p=[];for(let j=0;j<=22;j++){const a=(j/22-.5)*Math.PI*1.25;p.push(V(x,y+.0215-.0235*Math.cos(a),z+.0235*Math.sin(a)))}
    g.cord(p,p.map((_,j)=>.0036+.0016*Math.abs(j/11-1)),0xf0b64e,10);
    const rand=random(41+k);moss(g,8,j=>V(foot.x+.014*Math.sin(j*2.4),foot.y+.013,foot.z+.012*Math.cos(j*2.4)),rand,.7);
  }
  return g;
}
export function plume(parent,s,u){
  const f=s.track.fan,root=group(parent),{floor}=s.layout,paired=!!s.def.parts,{own,focus,mat}=feather(u,paired),still=finish(u),hook=finish(u);
  const sail=model(f,paired).mesh(root,mat);sail.position.copy(f.hub);sail.frustumCulled=false;
  const post=stand(f,floor).mesh(root,still.mat),hooks=rests(f).mesh(root,hook.mat);
  return k=>{
    const grow=Math.max(.001,ease(k*1.3));root.visible=k>.001;
    post.scale.y=grow;post.position.y=floor*(1-grow);hooks.position.y=-.04*(1-grow);
    sail.scale.setScalar(Math.max(.001,ease(k*1.4-.4)));
    const shake=s.phase==='crossing'&&!f.fixed&&!f.held?.006*Math.sin(s.clock*2.1):0;
    for(let i=0;i<RIBS;i++){own.turns.value[i]=turnOf(f,i)+shake*(i-mid)/mid;own.dips.value[i]=f.dip[i]}
    own.sway.value=f.sway+.006*Math.sin(s.clock*1.1);own.fold.value=1.15-.72*f.open;
    const waits=s.phase==='crossing'&&!f.fixed;
    focus.value=Math.max(f.focus*.35,waits&&!f.held?.16+.16*Math.sin(s.clock*4.2):0,f.fixed?.9*Math.exp(-f.wave*3):0);
    hook.focus.value=waits&&f.held?.5+.4*Math.sin(s.clock*6):0;
  };
}
