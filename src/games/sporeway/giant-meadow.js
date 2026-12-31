import { skyLight,groundMist } from './daylight.js';
import { Clay,paint,random,TAU } from './craft.js';
import { ease,V } from './layout.js';

const {sin,cos,PI,abs}=Math;
const BLADE=1,LEAF=2,PETAL=3,POLLEN=4,EARTH=5,DROP=6,BEETLE=7;

// Keep the sun in the same clearing even if the survey mirrors the lane.
// The sky is the final opaque layer behind the blades, including side views.
function morning(parent,l,u,test){
  const sky=new Clay();
  sky.grid(36,18,(a,b)=>{
    const angle=(a-.5)*PI,tilt=(b-.5)*PI,r=16*cos(tilt);
    sky.vertex(r*sin(angle),16*sin(tilt),-.001-r*cos(angle),0xffffff);
  },false);
  const dome=sky.mesh(parent,paint(u,'','',`
    vec3 d=normalize(local);
    vec3 lightDir=normalize(vec3((sunPath.x+.04)*${l.sign}.,sunPath.y*.68-.06,-1.));
    float glow=max(0.,dot(lightDir,d));
    float noon=smoothstep(-.115,.44,d.y);
    vec3 horizon=mix(vec3(.24,.49,.25),vec3(.86,.845,.50),smoothstep(-.34,.04,d.y));
    c=mix(horizon,vec3(.106,.47,.88),noon);
    c+=vec3(.33,.15,.046)*pow(glow,43.);
    c=skyColour(c,d,lightDir,0.);
    c*=mix(vec3(1.),vec3(.34,.52,.78),night);
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,'uniform float veil;'+skyLight));
  dome.name='Grass valley';
  dome.position.y=l.eye.y;
  dome.renderOrder=5;
}

// A tapered, creased ribbon. The root, point of greatest bend and the
// drooping tip can have different bearings. Encode rib position and
// distance along the blade for the fibres and the wind response.
function blade(g,root,h,w,lean,tip,azimuth,twist,seed,segments){
  g.tag=BLADE;
  g.grid(segments>10?4:2,segments,(u,t)=>{
    const a=azimuth+t*twist,k=u*2-1;
    const width=w*(.69+.38*sin(t*PI))*(1-t**4);
    const b=(lean*t*t+tip*t**4+.038*h*sin(t*PI*1.5));
    const x=root.x+b*cos(azimuth)+width*(k*cos(a)-.36*abs(k)*sin(a));
    const z=root.z+b*sin(azimuth)+width*(k*sin(a)+.36*abs(k)*cos(a));
    const y=root.y+h*(t*1.38-t*t*.38-.12*t**6)+k*width*sin(t*2.3)*.51;
    g.vertex(x,y,Math.min(-.01,z),0xffffff);
    const n=g.colors.length;
    g.colors[n-3]=u;g.colors[n-2]=t;g.colors[n-1]=seed;
  },false);
}

// The leaves share a single folded, heart-shaped profile at different
// scales. Let them overlap slightly at the base of the three leaflets.
export function trefoil(g,p,r,angle,slope,tag=LEAF){
  g.tag=tag;
  for(let i=0;i<3;i++){
    const a=angle+i*TAU/3;
    g.grid(6,7,(s,t)=>{
      const k=2*s-1;
      const length=r*t*(1-.18*Math.exp(-k*k*18));
      const span=r*.53*k*sin(t*PI)**.58;
      const x=length*cos(a)+span*sin(a),z=length*sin(a)-span*cos(a);
      const fold=r*(.16*sin(t*PI)+.13*abs(k)*sin(t*PI)+.064*i*t);
      const vein=1-.36*Math.exp(-(((t-.62+.22*abs(k))/.105)**2));
      const tint=.58+.51*t+.27*(k===0)+.12*abs(k);
      g.vertex(p.x+x,p.y+fold-slope*z,p.z+.86*z,
        [0x82bd38,0x56a031,0x99cb38][i],tint*(2-vein));
    },false);
  }
}

function clover(g,a,h,r,lean,angle){
  const top=a.clone().add(V(lean,h,0));
  g.tag=LEAF;
  g.cord([a,a.clone().add(V(lean*.18,h*.45,-.09)),top],[r*.09,r*.061,r*.046],0x69ac33,7);
  trefoil(g,top,r,angle,.32);
  return top;
}

function daisy(g,base,h,r,lean,detail){
  const p=base.clone().add(V(lean,h,0));
  g.tag=LEAF;
  g.cord([base,base.clone().add(V(-lean*.12,h*.34,.038)),
    base.clone().add(V(lean*.26,h*.76,.009)),p],[r*.086,r*.072,r*.049,r*.041],0x8cb635,8);
  g.leaf(base.x,base.y+h*.32,base.z,lean>0?-1.4:1.4,r*1.09,r*.17,r*.42,0x72af25);
  const count=detail?24:14;
  g.tag=PETAL;
  for(let i=0;i<count;i++){
    const a=TAU*i/count,back=i%2;
    g.grid(detail?4:2,detail?7:5,(u,t)=>{
      const w=2*u-1;
      const d=r*(.154+(.83-.085*back+.058*cos(i*4.3))*t);
      const spread=r*(detail?.161:.233)*w*sin(PI*t)**.44;
      const x=d*cos(a)+spread*sin(a),y=d*sin(a)-spread*cos(a);
      const curl=r*(.078*abs(w)+.084*sin(PI*t)+.124*t*t*sin(i*3.8)-back*.068);
      g.vertex(p.x+x,p.y+y*.88-.27*curl,p.z+y*.36+curl,back?0xffefd3:0xfffbee,
        .57+.58*t+.15*(w===0)+.16*abs(w));
    },false);
  }
  g.tag=POLLEN;
  g.bean(p.x,p.y,p.z+.06*r,.303*r,.276*r,.208*r,0xffab0a,16,8);
  if(detail)for(let j=0;j<55;j++){
    const a=2.4*j,k=Math.sqrt(j/55);
    g.bean(p.x+.278*r*k*cos(a),p.y+.26*r*k*sin(a),p.z+(.061+.21*Math.sqrt(1-k*k))*r,
      r*.041,r*.041,r*.04,j%3?0xffc51d:0xffe254,5,2);
  }
}

// A rolling carpet and several rings of real plants, from the near wall
// out to the haze. The central gap in each ring looks into the next.
function field(g,l){
  const rand=random(8703),s=l.sign;
  const floor=l.floor-l.y;
  const bed=(x,d)=>floor+ease((d-.31)/3.75)*(-floor-.16+.19*sin(x*1.5+d)+.128*cos(3.1*d-x));
  g.tag=EARTH;
  g.grid(38,28,(u,v)=>{
    const d=.34+13.5*v*v,x=(2*u-1)*(2.8+d*.87);
    g.vertex(x,bed(x,d)-.045,-d,0x91bb33,.85+.14*cos(6*x+d*4));
  },false);
  for(const [x,d,h,w,lean,curl] of [
    [.94,.38,1.54,.078,-.15,-.24],[1.12,.51,1.9,.095,-.03,-.24],
    [1.43,.94,2.03,.13,.16,.49],[1.6,1.18,1.7,.114,.07,.23],
    [-1.49,.89,1.87,.098,.25,.23],[-1.34,1.22,2.15,.156,-.11,.51],
    [-.82,1.86,2.62,.128,.36,.59],[-.39,1.85,1.55,.091,-.06,.48]
  ]){
    const X=-s*x*l.radius;
    blade(g,V(X,floor-.03,-d),h-floor-.52,w,s*lean,s*curl,.08,.79,rand(),20);
  }
  const flower=V(-s*l.radius*1.34,bed(-s*l.radius*1.34,1.19)-.17,-1.19);
  daisy(g,flower,.68-flower.y,.238,s*.222,true);
  const dew=clover(g,V(-s*l.radius*1.06,floor,-.527),.08-floor,.213,s*.166,.74);
  g.tag=DROP;
  g.bean(dew.x,dew.y+.024,dew.z,.028,.024,.028,0x94eff9,10,7);
  clover(g,V(-s*1.23,floor,-1.5),.32-floor,.37,s*.09,.48);
  clover(g,V(s*1.16,floor,-.61),.02-floor,.245,-s*.21,.68);
  for(const [d,x,y,r] of [[2.2,1.45,.94,.183],[3.6,.48,.49,.184],[4.2,1.36,1.13,.234],[5.7,-.66,1.81,.26]]){
    const a=V(-s*x,bed(-s*x,d)-.2,-d);
    daisy(g,a,y-a.y,r,s*.22,false);
  }
  // Two ladybirds, just 13 mm long, stay on their own upright stems.
  for(let j=0;j<2;j++){
    const x=-s*l.radius*(.7+.21*j),z=-.39-.29*j;
    g.tag=LEAF;
    g.cord([V(x,floor,z),V(x,.26+.13*j,z)],.005,0x79912d,6);
    g.leaf(x,.24+.13*j,z,s*1.42,.119,.029,.072,0xb5d548);
    g.tag=BEETLE+j;
    const y=.065+.13*j;
    g.bean(x,y,z+.006,.0054,.0065,.004,0xdf3114,9,6);
    g.bean(x,y+.0056,z+.007,.0037,.003,.003,0x221623,7,4);
    for(const side of [-1,1])for(const h of [-.0024,.0017])
      g.bean(x+side*.0024,y+h,z+.0093,.001,.001,.0008,0x171629,5,3);
  }
  let essential;
  for(let ring=0;ring<5;ring++){
    const d=[1.94,3.12,4.65,7.28,10.92][ring];
    const count=ring<3?23:31;
    for(let j=0;j<count;j++){
      const a=(j+rand()*.8)/count*PI-.5*PI;
      const R=d*(.87+.25*rand());
      const x=sin(a)*R,z=cos(a)*R;
      const gap=abs(x/(z+1)+s*.19);
      const h=(.8+rand()*2.1+.18*d)*(.25+.75*ease((gap-.06)/.24));
      const width=(.049+.123*rand())*(1+.081*d);
      // Leave gaps in the canopy instead of filling them with short blades.
      // Consume the full seed sequence so the tall silhouettes stay put.
      const lean=h*(rand()-.5)*.7,curl=h*(rand()-.5)*.66;
      const angle=a*.76+.57*rand(),twist=rand()*1.6-.8,seed=rand();
      if(h>1.24)blade(g,V(x,bed(x,z)-.43,-z),h,width,lean,curl,angle,twist,seed,ring<2?13:8);
    }
    if(ring===2)essential=g.index.length;
  }
  return essential;
}

function sunlight(u,test){
  return paint(u,'uniform float wind;',`
    if(part>=${BEETLE}.)p.y+=.116*sin(.36*clock+3.*part);
    float pulse=clock*.93+p.x*1.8+p.z;
    float reach=part==${BLADE}.?color.y*color.y:smoothstep(-.42,.88,p.y)*.21;
    if(part!=${EARTH}.)p.x+=reach*(.044+.105*wind)*sin(pulse);
  `,`
    float tag=floor(id+.5);
    float sun=.55+.45*abs(dot(n,normalize(vec3(-.4,.67,.51))));
    if(tag==${BLADE}.){
      float a=pigment.x,t=pigment.y,seed=pigment.z;
      float vein=abs(a-.5);
      float fibre=.06*sin(a*118.+sin(16.*t))+.04*sin(a*216.+t*38.);
      float pooling=.5+.5*sin(16.*t+seed*31.+sin(6.*a)+.33*clock);
      vec3 grass=mix(vec3(.009,.094,.037),vec3(.35,.64,.047),smoothstep(.06,.95,t+.26*seed));
      grass=mix(grass,vec3(.055,.342,.104),seed*.52);
      c=grass*(.69+.33*a+fibre+.31*pooling)*sun;
      c+=vec3(.58,.57,.091)*(.47*smoothstep(.435,.5,vein)+.27*(1.-smoothstep(.004,.036,vein)))*(.23+t);
    }
    if(tag==${EARTH}.){
      float mottling=sin(8.*local.x+3.*local.z)+.44*cos(14.*local.z-9.*local.x);
      c=pigment*vec3(.65,.81,.94)*(.59+.23*mottling+.16*sun);
    }
    if(tag==${LEAF}.)c=pigment*(sun+.23*rim);
    if(tag==${PETAL}.)c=pigment*(.75+.17*sun)+vec3(.07,.043,.024)*rim;
    if(tag==${POLLEN}.)c=pigment*(.69+.51*sun);
    if(tag==${DROP}.){
      float glint=max(0.,dot(n,normalize(vec3(sunPath.x,.29+sunPath.y,.74))));
      c=mix(vec3(.036,.26,.16),vec3(.51,.91,1.),rim)+vec3(1.5)*pow(glint,22.);
    }
    float far=length(local.xz);
    float fog=1.-exp(-.165*max(0.,far-1.4));
    vec3 haze=mix(vec3(.43,.65,.29),vec3(1.,.94,.57),smoothstep(-.29,1.43,local.y));
    c=mix(c,haze,fog);
    float sunbeam=.5+.5*sin(8.*local.x+3.*local.z-5.*local.y+.32*clock);
    c+=vec3(.47,.29,.082)*harvest*sunbeam*sunbeam*smoothstep(.5,4.,far);
    c=lowMist(c,local,-.12);
    c*=mix(vec3(1.),vec3(1.12,.83,.56),harvest);
    c*=mix(vec3(1.),vec3(.43,.58,.84),night);
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,'uniform float veil;'+groundMist);
}

export function giantMeadow(parent,l,u,test){
  morning(parent,l,u,test);
  const g=new Clay(),essential=field(g,l);
  const meadow=g.mesh(parent,sunlight(u,test));
  meadow.name='Giant grass';
  meadow.position.y=l.y;
  const count=meadow.geometry.index.count;
  return quality=>meadow.geometry.setDrawRange(0,quality>.51?count:essential);
}
