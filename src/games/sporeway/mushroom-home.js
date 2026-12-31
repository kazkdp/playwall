// The departure is drawn entirely with coloured surfaces. The home and
// landing share a local origin at the walking surface, in metres.
import { BufferGeometry,Mesh } from 'three';
import { Clay,paint,random,TAU } from './craft.js';
import { V,ease } from './layout.js';
import { dapple } from './glen-light.js';
import { trefoil } from './giant-meadow.js';
import { BARK,MOSS,BLADE,CLOVER } from './forest.js';

const {sin,cos,PI,abs}=Math;
const STEM=8,GILL=9,CAP=10,SPOT=11,VAULT=12,TWIG=13,PLANK=14,GLOW=15,GREEN=16,STONE=17;
const terrace=l=>l.x-l.sign*.116;
const core=-1.04;

// The same scalloped contour supports the gills, cream piping and
// crown. The sunward side curls up like a brim.
function bonnet(g,l,rand){
  const cx=l.x-l.sign*.035;
  function point(a,t,h){
    const w=1+.064*sin(3*a+.7)+.027*sin(7*a)+.013*cos(11*a);
    const lip=-l.sign*.062*sin(a)+.022*sin(4*a+.72)+.031*cos(a);
    return V(cx+.579*w*t*sin(a),h+lip*t*t,core+.532*w*t*cos(a));
  }
  const rings=[
    [.33,.456],[.42,.464],[.63,.495],[.82,.526],[.96,.557],[1,.577]
  ];
  g.tag=GILL;
  g.grid(216,rings.length-1,(u,v,i,j)=>{
    const [t,h]=rings[j],ridge=(1-cos(i*PI*.5))*.5;
    const a=u*TAU+.046*sin(PI*v);
    const p=point(a,t,h-.026*ridge*sin(PI*v));
    g.vertex(p.x,p.y,p.z,0xffd792,(.48+.47*v)*(.54+.53*ridge));
  });
  const roof=[[1,.577],[1.021,.592],[1.019,.611],[1.004,.626],[.981,.64],
    [.934,.668],[.849,.731],[.751,.792],[.64,.846],[.512,.883],[.36,.91],[.19,.925],[0,.931]];
  g.tag=CAP;
  g.grid(72,roof.length-1,(u,v,i,j)=>{
    const [t,h]=roof[j],p=point(u*TAU,t,h);
    const col=[0xffd382,0xffde93,0xffac42,0xb85515,0xc96313,0xdb7418,0xe68120,0xe68821,
      0xe9982c,0xedaa3a,0xf3b54b,0xf6b949,0xfcc656][j];
    g.vertex(p.x,p.y,p.z,col,1+.054*sin(u*TAU*17)*t);
  });
  function height(t){
    let j=3;
    while(j<roof.length-1 && t<roof[j][0])j++;
    const [a,h]=roof[j-1],[b,k]=roof[j];
    return h+(k-h)*(a-t)/(a-b);
  }
  // Each ivory scale follows the local slope, including the asymmetric
  // roll at the front. Slightly bury its edge into the skin.
  g.tag=SPOT;
  for(const [r,count] of [[.912,19],[.77,12],[.56,9],[.31,5]]){
    for(let i=0;i<count;i++){
      const theta=TAU*(i+rand()*.38)/count+4*r,t=r+.056*(rand()-.5);
      const size=(r>.86?.019:.029)+rand()*.033;
      g.grid(9,3,(u,v)=>{
        const a=TAU*u,k=size*v*(1+.14*sin(3*a+theta));
        const q=t+cos(a)*k*.82;
        const p=point(theta+sin(a)*k/t,q,height(q)+.009*(1-v*v)-.002*v);
        g.vertex(p.x,p.y,p.z,0xffebae,1-.3*v**4);
      });
    }
  }
}

function stipe(g,l){
  const x=l.x;
  const radius=y=>.239+.13*(1-ease((y+.12)/.53))+.036*ease((y-.34)/.18);
  const bend=y=>-l.sign*.035*ease((y-.18)/.3);
  const rows=[[-.23,0],[-.06,0],[-.028,.135],[.039,.135],[.096,.135]];
  for(let j=1;j<=12;j++){
    const a=j*PI/24;
    rows.push([.096+.145*sin(a),.135*cos(a)]);
  }
  for(const y of [.28,.32,.36,.4,.425,.448,.466,.491,.53])rows.push([y,0]);
  function surface(y,a){
    const r=radius(y)+(.008*sin(11*a+y*9)+.004*sin(24*a-y*8))*ease(abs(sin(a))/.63);
    return V(x+bend(y)+r*sin(a),y,core+r*cos(a));
  }
  g.tag=STEM;
  g.grid(60,rows.length-1,(u,v,i,j)=>{
    const [y,gap]=rows[j],cut=Math.asin(gap/radius(y));
    const a=cut+u*(TAU-2*cut),p=surface(y,a);
    g.vertex(p.x,p.y,p.z,0xffe8b2,.68+.24*ease((y+.012)/.09)+.065*cos(19*a-3*y));
  },false);
  const right=[],left=[];
  for(let j=2;j<17;j++){
    const [y,gap]=rows[j];
    const angle=Math.asin(gap/radius(y));
    right.push(surface(y,angle));
    if(j<16)left.push(surface(y,-angle));
  }
  const arch=right.concat(left.reverse());
  const rim=arch.map(p=>V(x+.985*(p.x-x),p.y,-.686));
  g.tag=VAULT;
  g.grid(arch.length,5,(u,v,i,j)=>{
    const p=rim[i];
    const r=[1,1,.93,.87,.65,0][j];
    const q=j===0?arch[i]:V(x+(p.x-x)*r,j===4&&p.y<0?p.y:.065+(p.y-.065)*r,[-.686,-.686,-.747,-.814,-.91,-.916][j]);
    g.vertex(q.x,q.y,q.z,0x8c411c,[.53,.46,.19,.1,.085,.18][j]);
  });
  g.grid(1,1,(u,v)=>g.vertex(x+(u-.5)*.26,-.002,-.686-.24*v,0x62351b,.52-.36*v),false);
  g.tag=TWIG;
  g.cord(rim,.019,0xa5521e,10);
  g.cord(rim.map(p=>V(x+.87*(p.x-x),p.y*.924,p.z+.005)),.007,0xfbb343,7);
  // Round leaded windows set into the curved stem at tangent angles.
  for(const side of [-1,1]){
    const a=side*.893,y=.258-.029*side*l.sign;
    // Seat the sill and frame against the flare at their own height.
    const at=(dx,dy,z)=>surface(y+dy,a+dx/radius(y+dy)).add(V(z*sin(a),0,z*cos(a)));
    const r=.062;
    g.tag=TWIG;
    const hoop=[];
    for(let j=0;j<=24;j++)hoop.push(at(r*cos(TAU*j/24),r*sin(TAU*j/24),.009));
    g.cord(hoop,.012,0x8b441c,8);
    g.tag=GLOW;
    g.grid(24,3,(u,t)=>{
      const p=at(t*r*cos(u*TAU),t*r*sin(u*TAU),.011+.008*(1-t*t));
      g.vertex(p.x,p.y,p.z,0xffab27);
    });
    g.tag=TWIG;
    for(const axis of [0,1]){
      const rail=[-r,-r*.5,0,r*.5,r].map(t=>at(t*axis,t*(1-axis),.022));
      g.cord(rail,.004,0x7c3e1c,7);
    }
    g.cord([at(-.076,-r,.017),at(0,-r,.018),at(.076,-r,.017)],.009,0xb0652c,8);
    const top=at(0,.062,.009);
    g.tag=GREEN;
    for(let j=-1;j<=1;j++)g.leaf(top.x,top.y,top.z,a+j*.85,.078,.025,.012,0x83a331);
  }
}

// The leading edge is rounded into a bank instead of standing on posts.
// A short overhang in front of the stencil leaves the log socket clear.
function knoll(g,l,rand){
  const floor=l.floor-l.y;
  const lip=l.sill*.43;
  const centre=terrace(l);
  function slope(a,t){
    const dx=sin(a),dz=cos(a),back=ease((-dz+.32)/1.15);
    const wave=sin(6*a+3*t)*.031+.018*cos(12*a-4*t)+.012*sin(19*a+7*t);
    const flare=(1-ease(t))*.223+.045*sin(PI*t);
    const w=.293+.199*back+flare+wave;
    const d=.77+lip+.023*sin(7*a+t*5)-.087*(1-t);
    const X=centre+w*Math.sign(dx)*abs(dx)**.68;
    const Z=-.77+d*Math.sign(dz)*abs(dz)**.71;
    const y=floor+(-.043-floor)*t+(.031*sin(5*a+3*t)+wave)*sin(PI*t);
    return V(X,y,Math.min(Z,lip+.016));
  }
  g.tag=MOSS;
  g.grid(60,21,(u,v,i,j)=>{
    const t=Math.min(j/19,1);
    const p=slope(u*TAU,t);
    if(j===20)p.lerp(V(centre,-.037,-.77),.19);
    if(j===21)p.set(centre,-.041,-.77);
    g.vertex(p.x,p.y,p.z,0xbfe566,.51+.34*t+.19*sin(29*u+6*t)+.13*sin(u*84-3*t));
  });

  const first=g.parts.length;
  // Clusters grow from the slope, leaving an overhang clear for the log.
  for(let i=0;i<39;i++){
    const a=(i%2?1:-1)*(.04+rand()*2.66),t=.15+.79*rand();
    const p=slope(a,t);
    if(i%3===0){
      const r=.041+.073*rand();
      g.tag=STONE;
      g.bean(p.x,p.y,p.z,r,r*.71,r*.81,i%2?0xa58864:0x887560,9,5,.11);
    }else if(i%3===1){
      const r=.051+.048*rand();
      const tip=p.clone().add(V(r*.68*sin(a),r*.42,r*.68*cos(a)));
      g.tag=GREEN;g.cord([p,tip],.004,0x598b2c,5);
      trefoil(g,tip,r,a,.76,GREEN);
    }else{
      g.tag=GREEN;
      for(let j=-3;j<=3;j++){
        const k=.071+.082*rand();
        g.leaf(p.x,p.y,p.z,a+j*.4,k,.125*k,.92*k,j%2?0x549c2b:0x95c72e);
      }
    }
  }
  // Keep the small plants outside the planks and away from staged wood
  // on the shortest survey too. Never let a hummock undercut the floor.
  for(let i=first*3;i<g.pos.length;i+=3){
    g.pos[i+1]=Math.max(floor,g.pos[i+1]);
    if(abs(g.pos[i]-centre)<.27)g.pos[i+1]=Math.min(-.019,g.pos[i+1]);
    g.pos[i+2]=Math.min(g.pos[i+2],.73*l.sill);
  }
}

function acorn(g,p,k){
  const {x,y,z}=p;
  g.tag=GLOW;
  g.bean(x,y,z,.019*k,.026*k,.019*k,0xffc557,12,8);
  g.tag=0;
  g.lathe(x,y,z,[[.01*k,.022*k],[.014*k,.024*k],[.023*k,.018*k],[.028*k,0]],0x764328,12,.09);
  g.cord([V(x,y+.023*k,z),V(x+.005*k,y+.038*k,z+.006*k)],[.004*k,.002*k],0x754328,6);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    g.bean(x+sin(a)*.02*k,y+.016*k,z+cos(a)*.02*k,.004*k,.005*k,.004*k,0xaf7334,5,3);
  }
}

function landing(g,l,rand){
  const c=terrace(l);
  const edges=[-.039,-.042,-.042,-.038,.038,.042,.042,.039];
  const heights=[-.053,-.048,-.006,0,0,-.006,-.048,-.053];

  for(let j=0;j<12;j++){
    const z=l.sill-j*.085-.043,w=.248+rand()*.01;
    g.tag=PLANK;
    const hue=.79+rand()*.21;
    // Separate worn edges, flat surface at exactly the simulation height.
    const base=g.parts.length;
    g.grid(8,8,(u,v,i,k)=>{
      const dx=(2*v-1)*(w-.003*cos(i+j))*(k===0||k===8?.982:1);
      g.vertex(c+dx,heights[i],z+edges[i]+.0006*sin(11*v+j),0xdb8e45,hue*(.87+.14*rand()));
    });
    for(const side of [-1,1]){
      const i=base+(side<0?0:8*8);
      const p=V().fromArray(g.pos,i*3);
      g.grid(8,1,(u,v,a)=>{
        const q=V().fromArray(g.pos,(i+a)*3);
        if(v)q.set(p.x,-.026,z);
        g.vertex(q.x,q.y,q.z,0xa66030,.84);
      });
    }
  }
  for(const dir of [-1,1]){
    const x=c+dir*.221;
    for(let j=0;j<=4;j++){
      const z=l.sill-.02-.172*j;
      g.tag=TWIG;
      g.cord([V(x,-.062,z),V(x,.058,z),V(x,.096,z)],[.017,.013,.014],0xe7b772,8);
      g.tag=0;
      g.cord([V(x,.096,z),V(x,.097,z)],[.014,0],0xffd180,8);
      for(const y of [.074,.08])g.cord([V(x,y,z),V(x,y+.005,z)],.016,0xc99251,9);
      if(!j)acorn(g,V(x,.119,z),1);
      if(j===4)continue;
      const cord=[];
      for(let k=0;k<=8;k++)cord.push(V(x,.077-.027*sin(PI*k/8),z-.172*k/8));
      g.cord(cord,.0044,0xe6bd82,6);
    }
  }
  const p=V(l.x+l.sign*.146,.093,-.59);
  g.tag=TWIG;
  g.cord([V(p.x,.01,-.69),V(p.x,.126,-.663),V(p.x,.152,-.617),
    V(p.x,.14,p.z),V(p.x,.118,p.z)],.005,0xeebb78,7);
  acorn(g,p,1.2);
}

// Split by triangle as well as by fragment. Only faces straddling the
// aperture are submitted to both draws. The rear is stencil tested.
function split(geometry,room){
  const out=new BufferGeometry(),indices=[];
  for(const [name,a] of Object.entries(geometry.attributes))out.setAttribute(name,a);
  const {position}=geometry.attributes,index=geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    const za=position.getZ(a),zb=position.getZ(b),zc=position.getZ(c);
    if(room?Math.max(za,zb,zc)>=0:Math.min(za,zb,zc)<0)indices.push(a,b,c);
  }
  out.setIndex(indices);
  return out;
}

// The room's clover, moving terrace and fixed turf use the same palette.
// Model-space coordinates keep every fibre glued to its surface.
const meadowLight=`
  uniform float wind,veil;
  ${dapple}
  float hash(vec2 p);
  vec3 turf(vec3 p,vec3 n,float patchLight){
    float crest=sin(9.*p.x+sin(13.*p.y)+6.*p.z)+.58*sin(20.*p.z+9.*p.y-18.*p.x);
    // Quantize in 3D so the fine grain cannot stretch on a steep face.
    vec3 cell=floor(p*197.);
    float seed=hash(cell.xy+cell.z*vec2(.62,-.87));
    float tint=clamp(.47+.24*crest+.074*seed+.24*n.y,0.,1.);
    vec3 bed=mix(vec3(.012,.089,.036),vec3(.27,.54,.043),tint);
    return bed*(.68+.36*patchLight+.112*seed);
  }
`;

export function groundMaterial(u,l,test){
  return paint(u,'uniform float wind; uniform vec3 nod;',`
    if(part>=${CLOVER}.)p+=nod*((part-${CLOVER}.)*2.5);
    if(part==${BLADE}.){
      float a=clock*1.2+p.x*2.3+p.z;
      p.x+=(.003+.009*wind)*sin(a);
      p.y+=.003*cos(a*.72);
    }
  `,`
    if(!gl_FrontFacing)n=-n;
    float tag=floor(id+.5);
    float pool=sunlight(local.xz+.11*local.yy,clock,wind);
    float exposure=.48+.53*max(0.,dot(n,normalize(vec3(${-l.sign}.,1.6,.48))));
    if(tag==${MOSS}.)c=turf(local,n,pool)*pigment*(.53+.61*exposure);
    if(tag==${BARK}.)c=pigment*vec3(.35,.19,.083)*exposure;
    if(tag>=${BLADE}.)c=pigment*(.45+.62*exposure+.17*pool);
    if(tag==${CLOVER}.){
      vec2 q=(local.xz-leaf.xz)*vec2(29.,44.);
      c*=1.-.53*rest*(1.-smoothstep(.03,1.,dot(q,q)));
    }
    c*=mix(vec3(1.),vec3(1.12,.79,.54),harvest);
    c*=mix(vec3(1.),vec3(.46,.62,.81),night);
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,meadowLight+'uniform float rest; uniform vec3 leaf;');
}

function finish(u,l,clip,test){
  const floor=l.floor-l.y;
  return paint(u,'uniform float lift;',`
    if(part==${MOSS}. || part==${GREEN}. || part==${STONE}.){
      p.y-=lift*(1.-smoothstep(${floor.toFixed(6)},-.16,p.y));
    }
  `,`
    ${clip}
    float tag=floor(id+.5);
    if(!gl_FrontFacing)n=-n;
    vec3 sunDir=normalize(vec3(${-l.sign}.,1.33,.58));
    float sun=max(dot(sunDir,n),0.);
    float glint=sunlight(local.xz+.15*local.yy,clock,wind);
    float dx=(local.x-(${l.x.toFixed(6)}))*${l.sign}.;
    float path=local.z+.706;
    float sky=smoothstep(-.09,.42,path+.042*sin(14.*dx));
    vec3 gold=vec3(1.,.56,.18);
    if(tag==${MOSS}.){
      float lip=(1.-smoothstep(.2,.36,abs(dx+.116)))*smoothstep(-.32,-.043,local.y);
      c=turf(local,n,glint)*(.52+.54*sun)*(.49+.77*pigment.g)*(1.-.74*lip);
    }
    if(tag==${STEM}.){
      float strand=local.x*151.+local.z*87.+2.8*sin(local.y*6.+dx*5.);
      float silk=.048*sin(strand)+.027*cos(3.5*strand+sin(local.y*14.));
      float under=1.-smoothstep(.14,.5,local.y);
      float arch=length(vec2(dx,max(0.,local.y-.096)));
      float seat=smoothstep(.12,.197,arch);
      c=pigment*mix(vec3(.51,.31,.24),vec3(1.,.92,.76),under)*(.71+.36*sun+silk)*(.68+.32*under);
      c*=mix(.58,1.,seat);
      c+=gold*(.07+.13*welcome)*(1.-smoothstep(.02,.22,abs(arch-.153)));
    }
    if(tag==${GILL}.)c=pigment*vec3(.96,.82,.64)*(.79+.31*sun)+gold*.072;
    if(tag==${CAP}. || tag==${SPOT}.){
      float fibre=sin(105.*local.x+41.*local.z+5.*sin(16.*local.y));
      float gloss=max(0.,dot(n,normalize(vec3(${-l.sign*.48},.77,.62))));
      c=pigment*(.49+.7*sun+.13*glint+.028*fibre);
      c+=vec3(1.,.69,.29)*(.19*pow(gloss,27.)+.13*rim);
    }
    if(tag==${VAULT}.){
      float lamp=length(vec2(dx+.093,local.y+.019));
      c=pigment+gold*.31*(1.-smoothstep(.003,.196,lamp))*smoothstep(.13,.21,-path);
    }
    if(tag==${PLANK}.){
      float plank=(${l.sill.toFixed(6)}-local.z)/.085;
      float seam=abs(fract(plank)-.5);
      float grain=local.z*265.+3.8*sin(dx*8.+local.z*32.)+local.y*192.;
      float ring=.085*sin(grain)+.072*sin(2.7*grain+sin(47.*dx))+.041*cos(7.2*grain);
      c=pigment*(.82+ring+.12*hash(floor(local.xz*378.)));
      c*=(.47+.53*max(n.y,0.))*(.29+.71*sky)*(.67+.54*glint);
      vec2 post=vec2(abs(dx+.116)-.221,mod(${(l.sill-.02).toFixed(6)}-local.z+.086,.172)-.086);
      c*=.48+.52*smoothstep(.016,.053,length(post));
      c*=.41+.59*smoothstep(.34,.47,length(vec2(dx,local.z+1.04)));
      c*=1.-.43*smoothstep(.396,.5,seam);
      c+=gold*.093*(1.-smoothstep(.02,.26,length(vec2(dx,path))));
    }
    if(tag==${TWIG}.)c=pigment*vec3(.72,.54,.39)*(.57+.45*sun+.09*sin(local.x*264.+local.z*73.));
    if(tag==${GREEN}.)c=pigment*(.61+.53*sun+.18*glint)+vec3(.075,.092,.009)*rim;
    if(tag==${STONE}.)c=pigment*(.41+.67*sun)*(.64+.35*glint);
    c*=mix(vec3(1.),vec3(1.08,.89,.66),harvest);
    c*=mix(vec3(1.),vec3(.46,.62,.81),night);
    if(tag==${GLOW}.)c=vec3(1.27,.43,.046)+vec3(1.,.58,.16)*pow(1.-rim,6.);
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,meadowLight);
}

export function mushroomHome(recess,dock,l,u,test){
  const lift=new Clay(),rand=random(283);
  const uniforms={...u,lift:{value:0}};
  stipe(lift,l);
  bonnet(lift,l,rand);
  knoll(lift,l,rand);
  landing(lift,l,rand);
  const geo=lift.geometry();
  const gate=new Mesh(split(geo,false),finish(uniforms,l,'if(local.z>=0.)discard;',test));
  const front=new Mesh(split(geo,true),finish(uniforms,l,'if(local.z<0.)discard;',{}));
  gate.name='Mushroom home';front.name='Meadow ledge';
  recess.add(gate);dock.add(front);
  return {gate,ledge(visible,rise){
    front.visible=visible;
    uniforms.lift.value=rise;
  }};
}
