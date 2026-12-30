// The glen's departure bank. X is reflected about the room centre by the
// survey. Distances along the limb always increase towards the brook.
import { BufferGeometry,Mesh } from 'three';
import { Clay,paint,random,TAU } from './craft.js';
import { V,ease } from './layout.js';
import { dapple } from './glen-light.js';

const {sin,cos,PI,abs}=Math;
const WOOD=1,MOSS=2,PLANK=3,VAULT=4,GLOW=5,GREEN=6,TWIG=7,GRASS=8;
const throat=-.706;
const terrace=l=>l.x-l.sign*.116;

// Material coordinates on the peeled limb, its tunnel and the boards.
// A single RGB stream carries UV and baked shade on these surfaces.
function sample(g,p,u,v,light){
  g.pos.push(p.x,p.y,p.z);
  g.colors.push(u,v,light);
  g.parts.push(g.tag);
}

function shamrock(g,p,size,a,tilt){
  g.tag=GREEN;
  for(let j=0;j<3;j++){
    const q=a+TAU*j/3;
    g.grid(4,6,(u,t)=>{
      const w=u*2-1,k=size*t*(1-.11*(1-abs(w)));
      const f=size*.48*w*sin(PI*t)**.61;
      const dx=k*cos(q)-f*sin(q),dz=k*sin(q)+f*cos(q);
      g.vertex(p.x+dx,p.y+.19*size*sin(t*PI)+abs(f)*.31-dz*tilt,p.z+.81*dz,
        j===0?0x94af32:0x759529,.45+.48*t+.34*(w===0)+.25*sin(t*PI*2-abs(w)));
    },false);
  }
}

function limb(g,l,rand){
  // A swept fluted section. The moss cap, bark flakes and bracket fungi
  // all take their roots directly from this same uneven surface.
  function point(d,a,offset=0){
    const bend=ease((d-.116)/.526);
    const y=.449+.017*cos(d*8+.2)+.012*cos(d*14)-.691*bend;
    const z=-.771+.066*sin(d*7+.32)-.087*bend;
    const w=.177-.028*bend+.012*cos(8*d-.2);
    const grain=.012*cos(8*a+sin(16*d))+.006*sin(15*a+13*d)+.004*cos(27*a-16*d);
    const r=(w+grain+offset)*ease((d+1.07)/.1)*ease((.65-d)/.062);
    return V(l.x-d*l.sign,y+r*cos(a),z+r*.93*sin(a));
  }
  g.tag=WOOD;
  g.grid(40,72,(u,v)=>{
    const d=-1.07+1.72*v,a=TAU*u;
    const t=1-abs(2*u-1);
    sample(g,point(d,a),v,.025+.29*t,.63+.41*cos(a)+.11*cos(8*a+sin(16*d)));
  });
  // These splinters rise away from the bark, then taper back into it.
  for(let j=0;j<13;j++){
    const q=-.66+rand()*1.03,arc=.86+rand()*1.28,len=.082+.21*rand();
    g.grid(3,9,(u,v)=>{
      const d=q+len*v,a=arc+.085*sin(v*5+j)+.13*u;
      const edge=sin(PI*v)**.6;
      const p=point(d,a,-.005+edge*(.011+.018*u));
      sample(g,p,(1.07+d)/1.72,.025+.29*a/PI,.56+.6*u);
    },false);
  }
  const twig=point(.041,1.02,-.053);
  g.tag=TWIG;
  const end=twig.clone().add(V(-l.sign*.234,.137,.072));
  const knee=twig.clone().lerp(end,.55).add(V(0,-.035,0));
  g.cord([twig,knee,end],[.071,.049,.024],0xd5a572,11);
  for(let i=0;i<3;i++){
    const tip=end.clone().add(V(-l.sign*(.03+.033*(i%2)),i*.023,.014*(i-1)));
    g.cord([end,tip],[.019,.002],0xf7c477,6);
  }
  g.tag=MOSS;
  g.grid(9,49,(u,v)=>{
    const d=-.91+1.516*v,a=-.49+u*(1.26+.21*sin(23*d)+.11*sin(42*d));
    const p=point(d,a,-.017+sin(u*PI)**.55*(.062+.018*cos(31*d+5*u)+.008*sin(92*d)));
    g.vertex(p.x,p.y,p.z,0xf1ffbd,.88+.2*sin(15*d));
  },false);
  for(let i=0;i<20;i++){
    const d=-.59+i*.058,a=.37+.33*rand(),p=point(d,a,.026);
    const r=.027+.044*rand();
    g.tag=MOSS;
    g.bean(p.x,p.y,p.z,r*1.26,r*.58,r,0xd7dd79,8,5,.17);
    if(i%3===1)shamrock(g,p.clone().add(V(0,r*.49,r*.33)),r*.7,i,.46);
  }
  for(let i=0;i<5;i++){
    const p=point(-.237+.041*i,1.45+.22*sin(i*4),.006);
    const w=[.051,.029,.045,.022,.035][i];
    g.tag=0;
    g.bean(p.x,p.y-.005,p.z,w,w*.19,w*.89,0xffde97,11,4,.13);
    g.bean(p.x,p.y+.003,p.z,w*1.02,w*.27,w*.93,0xb37335,11,4,.12);
  }
}

// A small cave with a warm turn at the back, closed below the boards
// and around both cheeks even when viewed across the landing.
function chamber(g,l){
  const x=l.x;
  g.tag=VAULT;
  g.grid(40,7,(u,v,i,j)=>{
    const a=u*TAU;
    const r=[0,.61,.84,.92,1,1.14,1.48,2.05][j];
    const z=[-.916,-.913,-.881,-.781,throat,-.663,-.676,-.829][j];
    const ripple=.009*sin(a*7+2*v)+.005*sin(a*11-v*6);
    const dx=r*cos(a)*(.184+ripple);
    const dy=r*sin(a)*(.205+ripple);
    sample(g,V(x+dx,.052+dy,z+r*ripple),u,v,[.2,.24,.19,.21,.31,.74,.84,.45][j]);
  },false);
  g.grid(1,1,(u,v)=>sample(g,V(x+(2*u-1)*.18,-.003,throat-v*.215),u,.5-.28*v,.32),false);
  // The bank continues out of sight under both ends of the branch.
  g.tag=MOSS;
  g.bean(x+l.sign*.62,-.095,-.92,.439,.475,.31,0xd4cb91,19,13,.095);
  g.bean(x-l.sign*.504,-.249,-.858,.176,.342,.234,0xe0d089,17,12,.136);
  // Asymmetric shoulders close off the underside of the limb.
  for(const dir of [-1,1]){
    const side=dir*l.sign;
    const p=V(x+side*.354,.016,-.758);
    g.tag=MOSS;
    g.bean(p.x,p.y,p.z,.183,.321,.175,0xdbcb93,15,12,.112);
    for(let i=0;i<5;i++){
      const r=.046+.023*cos(i*1.54);
      const a=V(x+side*(.256+.047*sin(i*12)),.044*i,-.584-.014*i);
      g.tag=MOSS;
      g.bean(a.x,a.y,a.z,r,r*.86,r*1.2,0xd6d98a,9,5,.21);
      if(i%2===0)shamrock(g,a.clone().add(V(0,r*.44,r*.7)),.041,i*.69,.81);
    }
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
    const flare=(1-ease(t))*.143+.027*sin(PI*t);
    const w=.293+.199*back+flare+wave;
    const d=.54+lip+.023*sin(7*a+t*5)-.087*(1-t);
    const X=centre+w*Math.sign(dx)*abs(dx)**.68;
    const Z=-.54+d*Math.sign(dz)*abs(dz)**.71;
    const y=floor+(-.043-floor)*t+(.031*sin(5*a+3*t)+wave)*sin(PI*t);
    return V(X,y,Math.min(Z,lip+.016));
  }
  g.tag=MOSS;
  g.grid(60,21,(u,v,i,j)=>{
    const t=Math.min(j/19,1);
    const p=slope(u*TAU,t);
    if(j===20)p.lerp(V(centre,-.037,-.54),.19);
    if(j===21)p.set(centre,-.041,-.54);
    g.vertex(p.x,p.y,p.z,0xfffbd6,.51+.34*t+.19*sin(29*u+6*t)+.13*sin(u*84-3*t));
  });
  const first=g.parts.length;
  for(let i=0;i<39;i++){
    const side=i%2?-1:1;
    const t=i<13?.93+.044*rand():.11+.82*rand();
    const a=(.045+rand()*2.37)*side,p=slope(a,t);
    const r=Math.min(.038+.086*rand(),(-.013-p.y)*1.36);
    g.tag=MOSS;
    g.bean(p.x,p.y,p.z,r,r*.75,r*.71,0xf7fab7,9,6,.17);
    if(i%3===0 && (p.y<-.165 || abs(p.x-centre)>.334)){
      const tip=p.clone().add(V(r*.65*sin(a),r*.56,r*.46*cos(a)));
      shamrock(g,tip,.039+.047*rand(),a,.72);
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
  const grain=[0,.006,.025,.03,.108,.113,.13,.135];
  for(let j=0;j<12;j++){
    const z=l.sill-j*.085-.043,w=.248+rand()*.01;
    g.tag=PLANK;
    const uv=.015+rand()*.36,t=.692+rand()*.145;
    // Separate worn edges, flat surface at exactly the simulation height.
    const base=g.parts.length;
    g.grid(8,8,(u,v,i,k)=>{
      const dx=(2*v-1)*(w-.003*cos(i+j))*(k===0||k===8?.982:1);
      sample(g,V(c+dx,heights[i],z+edges[i]+.0006*sin(11*v+j)),uv+.588*v,t+grain[i],.87+.14*rand());
    });
    for(const side of [-1,1]){
      const i=base+(side<0?0:8*8);
      const p=V().fromArray(g.pos,i*3);
      g.grid(8,1,(u,v,a)=>{
        const q=V().fromArray(g.pos,(i+a)*3);
        if(v)q.set(p.x,-.026,z);
        sample(g,q,.44+.12*(q.z-z)/.084,.89-q.y,.54);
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

// A few tall, pleated leaves stand between the silhouette and the sky.
// Leave the centre of the stream visible down the open side.
function blades(g,l){
  const h=l.eye.y-l.floor;
  const s=l.sign;
  g.tag=GRASS;
  for(const [x,z,height,lean,w] of [
    [1.04,-.57,1.16,-.33,.043],[1.42,-.83,1.57,-.24,.065],[1.57,-1.03,1.69,-.38,.092],
    [-1.12,-1.28,1.41,.74,.09],[-.51,-1.18,1.36,-.39,.061],[-.34,-1.26,1.02,-.43,.041]
  ]){
    g.grid(6,21,(u,t)=>{
      const k=2*u-1,width=w*k*(1-t**5),angle=1.3*t;
      const X=-s*x*l.radius+s*(lean*t*t+.085*sin(t*6+x*2)+width*cos(angle));
      const Y=l.floor-l.y+h*height*sin(1.68*t)+width*sin(angle)*Math.sign(lean);
      const Z=z+.16*t+.062*sin(3*t+x)+width*.8-.038*abs(k)*(1-t);
      sample(g,V(X,Y,Z),u,t,.78+.16*sin(z*13+6*t));
    },false);
  }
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

function finish(u,l,clip,test){
  const floor=l.floor-l.y;
  return paint(u,'uniform float lift,wind;',`
    // Lower bank vertices stay on the floor as the terrace rises.
    if(part==${MOSS}. || part==${GREEN}.){
      p.y-=lift*(1.-smoothstep(${floor.toFixed(6)},-.16,p.y));
    }
    if(part==${GRASS}.){
      p.x+=(.015+.04*wind)*color.y*color.y*sin(clock*1.1+p.z*5.+p.y);
    }
  `,`
    ${clip}
    // The interpolated material number can differ by an ulp at grazing angles.
    float tag=floor(id+.5);
    if(!gl_FrontFacing)n=-n;
    vec3 sunDir=normalize(vec3(${-l.sign}.,1.33,.58));
    float sun=max(dot(sunDir,n),0.);
    float glint=sunlight(local.xz+.15*local.yy,clock,wind);
    float wash=.75+.37*glint;
    float dx=(local.x-(${l.x.toFixed(6)}))*${l.sign}.;
    float path=local.z+.706;
    float sky=smoothstep(-.09,.42,path+.048*sin(14.*dx));
    float shade=1.-smoothstep(.09,.38,length(vec2(dx-.146,path-.116)));
    vec3 gold=vec3(1.,.55,.18);
    if(tag==${WOOD}.){
      vec3 flake=texture2D(atlas,vec2(pigment.x,1.-pigment.y)).rgb;
      c=flake*pigment.z*(.68+.58*sun)*wash;
      c+=gold*rim*(.011+.067*sun);
    }
    if(tag==${MOSS}.){
      // Project each texture on the dominant faces of the slope.
      // The three bands of the atlas are padded against mip bleed.
      vec3 p=local*vec3(.78,2.83,.92);
      p.x+=.039*sin(p.y*2.6+sin(p.z*13.));
      p.y+=.16*sin(p.x*9.+p.z*7.);
      vec3 blend=n*n;blend*=blend;blend/=max(.01,blend.x+blend.y+blend.z);
      vec3 grass=turf(p.zy)*blend.x+turf(vec2(p.x,abs(fract(p.z*1.41)*2.-1.)*.995))*blend.y+turf(p.xy)*blend.z;
      // Break up the joins with the same moss that grows along the floor.
      float fold=abs(fract(p.y+.5)-.5);
      float cover=.23+.77*(1.-smoothstep(.035,.23,fold))*(1.-blend.y);
      vec2 bed=local.xy+vec2(.61,-.5)*local.z;
      grass=mix(grass,texture2D(moss,bed*1.76).rgb*vec3(.97,.66,.49),cover);
      float lip=(1.-smoothstep(.21,.35,abs(dx+.116)))*smoothstep(-.23,-.043,local.y);
      c=grass*pigment*vec3(1.04,1.16,1.07)*(.66+sun*.8)*wash*(1.-.74*lip);
      c+=vec3(.018,.025,.004)*glint;
    }
    if(tag==${VAULT}.){
      float depth=pigment.y;
      float light=1.-smoothstep(.015,.48,depth);
      float pool=1.-smoothstep(.004,.109,length(vec2(dx-.044,local.y-.043)));
      vec3 rough=texture2D(atlas,vec2(pigment.x*.95,.975-.275*depth)).rgb;
      c=rough*pigment.z*(.39+.49*sun)*vec3(.75,.71,.58);
      c+=vec3(.27,.074,.006)*light*light*(.075+pool*pool);
      c+=gold*.028*shade;
    }
    if(tag==${PLANK}.){
      c=texture2D(atlas,vec2(pigment.x,1.-pigment.y)).rgb*pigment.z;
      c*=(.42+.56*max(n.y,0.))*(.14+.86*sky)*(.52+.61*glint);
      vec2 post=vec2(abs(dx+.116)-.221,mod(${(l.sill-.02).toFixed(6)}-local.z+.086,.172)-.086);
      c*=.5+.5*smoothstep(.016,.045,length(post));
      c*=.53+.47*smoothstep(-.009,0.,local.y);
      c+=gold*(.18*shade*shade+.032*glint);
    }
    if(tag==${TWIG}.){
      vec2 wood=vec2(.47+.43*local.y+.3*local.x,.81+.078*sin(local.z*27.+local.x*11.));
      c=texture2D(atlas,wood).rgb*(.67+sun*.55)*wash;
    }
    if(tag==${GREEN}.)c=pigment*(.51+.56*sun+.28*glint)+vec3(.075,.092,.009)*rim;
    if(tag==${GRASS}.){
      float fibre=pigment.x;
      float light=smoothstep(0.,.91,pigment.y);
      vec3 leaf=mix(vec3(.012,.083,.027),vec3(.43,.56,.044),light);
      float rib=1.-smoothstep(.016,.041,abs(fibre-.5));
      float edge=smoothstep(.39,.5,abs(fibre-.5));
      c=leaf*pigment.z*(.64+.32*fibre+.11*sin(fibre*94.+pigment.y*4.)+.06*sin(fibre*213.));
      c+=vec3(.56,.59,.13)*(.28*rib+.56*edge)*light;
    }
    if(tag==0.)c*=.69+.28*sun;
    c*=mix(vec3(1.),vec3(1.08,.89,.66),harvest);
    c*=mix(vec3(1.),vec3(.46,.62,.81),night);
    if(tag==${GLOW}.)c=vec3(1.25,.54,.066)+vec3(1.,.73,.21)*pow(1.-rim,5.);
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,`
    uniform float wind,veil;
    uniform sampler2D atlas,moss;
    vec3 turf(vec2 p){
      vec2 uv=vec2(abs(fract(p.x*.5)*2.-1.),fract(p.y));
      return texture2D(atlas,vec2(.023+.954*uv.x,.354+.286*uv.y)).rgb;
    }
    ${dapple}
  `);
}

export function fallenBranch(grove,recess,dock,l,u,art,test){
  const fixed=new Clay(),lift=new Clay(),rand=random(283);
  const uniforms={...u,lift:{value:0},atlas:art.bough,moss:art.moss};
  limb(fixed,l,rand);
  blades(fixed,l);
  const rear=finish(uniforms,l,'if(local.z>=0.)discard;',test);
  // The branch and tall grasses remain rooted while the empty ledge rises.
  fixed.mesh(grove,finish({...uniforms,lift:{value:0}},l,'',test)).name='Fallen branch';
  chamber(lift,l);
  knoll(lift,l,rand);
  landing(lift,l,rand);
  const geo=lift.geometry();
  const gate=new Mesh(split(geo,false),rear);
  const front=new Mesh(split(geo,true),finish(uniforms,l,'if(local.z<0.)discard;',{}));
  gate.name='Root hollow';front.name='Meadow ledge';
  recess.add(gate);dock.add(front);
  return {gate,branch(visible,rise){
    front.visible=visible;
    uniforms.lift.value=rise;
  }};
}
