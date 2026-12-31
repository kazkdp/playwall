// The settlement on the arrival bank. Model coordinates face out from
// the mushroom stem, mirrored with the arrival lane. No scene lights.
import { promenade,passage } from './homeward.js';
import { ShaderMaterial } from 'three';
import { Clay,TAU,random } from './craft.js';
import { V } from './layout.js';
import { wallPoint } from './giant-caps.js';

const {sin,cos,PI,abs}=Math;
export const BARK=17,OAK=18,PANE=19,STUCCO=20,ROOF=21,TURF=22,BLADE=23,SEED=24,SCALE=25,DEW=26;
const flues=[[-.243,1.135,-.616,.94],[.42,1.172,-.658,1.04]];
const walnut=0x6a361b,rail=0x97512b,sap=0xd99247,bone=0xffe2a6;

// A tangent frame on the main mushroom keeps the circular sash and
// awning flush with the compound curve instead of hovering out in front.
export function porthole(g,point,r,large=false){
  const n=large?20:8;
  const rings=[[1.22,-.28],[1.14,.12],[.98,.26],[.86,.18],[.8,.06]];
  g.tag=OAK;
  g.grid(n,4,(u,v,i,j)=>{
    const [k,t]=rings[j],p=point(r*k*cos(u*TAU),r*k*1.15*sin(u*TAU),r*t);
    g.vertex(p.x,p.y,p.z,j===2?rail:walnut);
  });
  g.tag=PANE;
  g.grid(n,2,(u,v)=>{
    const p=point(r*.83*v*cos(u*TAU),r*.96*v*sin(u*TAU),r*(.21-.15*v*v));
    g.vertex(p.x,p.y,p.z,0xffb73e,1.6-.89*v);
  });
  g.tag=OAK;
  for(const s of [0,1]){
    const a=[-1,0,1].map(t=>point(r*.91*t*s,r*1.03*t*(1-s),r*(.247-.083*abs(t))));
    g.cord(a,r*.092,walnut,large?6:4);
  }
  if(large)g.bean(...point(0,0,r*.27).toArray(),r*.18,r*.18,r*.15,sap,7,3);
}
function awning(g,x,y,z,w){
  g.tag=BLADE;
  for(let j=-1;j<=1;j++){
    g.grid(6,6,(u,v)=>{
      const side=(u*2-1)*sin(PI*v)**.63;
      const X=w*(j*.739*v+.458*side);
      const py=.18*sin(v*PI)-.19*abs(j)*v-.089*abs(side)+.037*sin(14*v)*abs(side);
      g.vertex(x+X,y+w*py,z+w*(.78-.29*abs(j))*v,u===.5?0xe4ca61:0x82972a,.57+.47*v);
    },false);
  }
}
export function lantern(g,p,r){
  const {x,y,z}=p;
  g.tag=OAK;
  g.lathe(x,y,z,[[-1.37*r,0],[-1.11*r,r*.96],[-.86*r,.71*r],[.94*r,r],
    [1.09*r,1.29*r],[1.86*r,.3*r],[2*r,0]],walnut,6);
  g.tag=PANE;
  g.lathe(x,y,z,[[-r,.73*r],[.83*r,1.07*r]],0xffba42,6);
  g.tag=OAK;
  for(let j=0;j<5;j++){
    const t=j*TAU/5;
    g.cord([V(x+r*.79*sin(t),y-r,z+r*.79*cos(t)),V(x+r*1.1*sin(t),y+r,z+r*1.1*cos(t))],.082*r,walnut,3);
  }
  g.cord([V(x,y+1.6*r,z),V(x,y+3.2*r,z)],r*.14,walnut,4);
}

function chimney(g,x,y,z,k){
  g.tag=OAK;
  g.lathe(x,y,z,[[-.17,.044],[.015,.047],[.076,.041],[.093,.062],[.117,.062],
    [.149,.031],[.151,0]].map(([h,r])=>[h*k,r*k,r*k,h>.076?walnut:0xb57141,h*.18*k]),rail,12,.04);
  for(let i=0;i<2;i++)for(let j=0;j<11;j++){
    const a=(j+i*.5)*TAU/11,r=(.057-i*.008)*k;
    g.bean(x+r*sin(a),y+(.105+i*.019)*k,z+r*cos(a)+.016*k,.017*k,.012*k,.016*k,j%2?0x8b4a23:0x784023,4,2);
  }
  g.cord([V(x,y+.136*k,z),V(x+.023*k,y+.186*k,z)],.008*k,walnut,5);
}

// One indexed strip per plank. Ropes share the exact trunk, stair and
// bridge endpoints. All the walkways are outside the gameplay route.
export function walk(g,points,width,railHeight,{steps=false,braces=false,cross=false,far=false}={}){
  const last=points.length-1;
  const paths=[[],[]];
  g.tag=OAK;
  for(let i=0;i<=last;i++){
    const d=points[Math.min(i+1,last)].clone().sub(points[Math.max(i-1,0)]);
    const side=V(-d.z,0,d.x).normalize();
    for(let j=0;j<2;j++){
      const p=points[i].clone().addScaledVector(side,width*(j-.5));
      paths[j].push(p);
      if(i%2===0||i===last){
        g.cord([p.clone().add(V(0,-.017,0)),p.clone().add(V(0,railHeight+.004,0))],far?.005:.0064,walnut,5);
      }
    }
  }
  const [a,b]=paths;
  for(let i=0;i<last;i++){
    const start=[a[i],b[i]],end=[a[i+1],b[i+1]];
    g.grid(4,1,(u,v,j,k)=>{
      const t=j===1||j===2?.984:.014;
      const p=start[k].clone().lerp(end[k],t);
      if(steps)p.y=start[k].y;
      const base=j>=2;
      g.vertex(p.x,p.y-(base?.016:0),p.z,base?walnut:i%2?0xc77b40:0xb8733b);
    });
    for(const edge of [a,b]){
      const y=edge[i].y;
      g.grid(1,1,(u,v,j,k)=>{
        const p=edge[i+j];
        g.vertex(p.x,(steps?y:p.y)-v*.016,p.z,rail);
      },false);
    }
    if(braces&&i%3===0){
      const high=b[i].clone(),low=a[i].clone();low.y-=.064;
      g.cord([high,low],.009,walnut,5);
    }
  }
  for(const line of paths){
    const top=line.map(p=>p.clone().add(V(0,railHeight,0)));
    g.cord(top,far?.0038:.0052,braces?rail:0xc28c51,5);
    g.cord(line,.006,walnut,4);
    if(cross)for(let i=0;i<last-1;i+=2){
      g.cord([line[i],top[i+2]],.0031,rail,4);
      g.cord([top[i],line[i+2]],.0031,rail,4);
    }
  }
}
function crossing(g,a,b,sag,far=false){
  const points=[],count=far?12:22;
  for(let i=0;i<=count;i++){
    const t=i/count,p=a.clone().lerp(b,t);
    p.y-=sin(t*PI)*sag;
    points.push(p);
  }
  walk(g,points,far?.084:.119,far?.055:.067,{far,cross:!far});
}
function gallery(g,x){
  const points=[];
  for(let i=0;i<=24;i++){
    const a=-.84+i*.108;
    points.push(wallPoint(x,.32+.072*i/24,a,.05));
  }
  walk(g,points,.126,.071,{braces:true,cross:true});
  const stair=[];
  for(let i=0;i<=18;i++){
    const t=i/18,y=-.049+.441*t;
    stair.push(wallPoint(x,y,.81+.942*t,.082));
  }
  walk(g,stair,.117,.062,{steps:true,braces:true});
  for(const p of [points[0],points[19]]){
    const tip=p.clone().add(V(-.041,.138,.021));
    g.tag=OAK;
    g.cord([p,p.clone().add(V(0,.122,0)),p.clone().add(V(-.014,.142,0)),tip],.006,walnut,6);
    lantern(g,tip.clone().add(V(0,-.052,0)),.016);
  }
}

export function doorway(g){
  // Hinge at the left jamb. The blank top corners of a rectangle would
  // hit the arch, so each board follows the curved cutout.
  g.tag=OAK;
  for(let i=0;i<9;i++){
    const x=.009+.018*i,h=.067+.098*Math.sqrt(1-((i-4)/4.55)**2);
    g.grid(4,1,(u,v,j)=>{
      const s=j<2?1:-1;
      g.vertex(x+s*.00881,h*v,j%3?-.008:.008,i%3?0x935022:0xac6533);
    });
    g.grid(1,1,(u,v)=>g.vertex(x-.009+.018*u,h,.008-.016*v,walnut),false);
  }
  porthole(g,(a,b,c)=>V(.081+a,.107+b,.012+c),.022,true);
  g.tag=OAK;
  const ring=[];
  for(let j=0;j<=12;j++)ring.push(V(.135+.01*cos(TAU*j/12),.054+.012*sin(TAU*j/12),.019));
  g.cord(ring,.0023,0xffb43c,5);
  g.bean(.135,.065,.017,.005,.006,.006,sap,8,4);
  for(const y of [.028,.105])g.cord([V(.002,y,.014),V(.046,y,.014)],[.006,.003],walnut,5);
}

function facade(g,x){
  const start=g.parts.length;
  const jamb=[V(x+.103,-.016,-.039)];
  for(let j=0;j<=22;j++){
    const a=j*PI/22;
    jamb.push(V(x+.103*cos(a),.078+.122*sin(a),-.039));
  }
  jamb.push(V(x-.103,-.016,-.039));
  g.tag=OAK;g.cord(jamb,.015,walnut,8);
  for(const [a,y,r] of [[.751,.122,.056],[-.84,.532,.041],[.238,.553,.052]]){
    porthole(g,(dx,dy,d)=>wallPoint(x,y+dy,a+dx/(y>.28?.252:.34),.009+d),r,true);
  }
  awning(g,x,.21,-.116,.136);
  const p=wallPoint(x,.12,.434,.034);
  lantern(g,p,.016);
  g.cord([p.clone().add(V(0,.051,0)),wallPoint(x,.171,.41)],.006,walnut,5);
  const balcony=[];
  for(let i=0;i<=6;i++)balcony.push(wallPoint(x,.479,-.057+i*.1,.046));
  walk(g,balcony,.093,.047,{braces:true});
  // A short root anchors the foot of the side stair to the same lift
  // as the threshold without bringing any step onto the travel lane.
  const foot=wallPoint(x,-.049,.81,.082);
  g.tag=OAK;
  g.cord([foot.clone().add(V(0,-.012,0)),V(x+.255,-.16,-.24),V(x+.167,-.31,-.338)],
    [.044,.053,.105],walnut,8);
  gallery(g,x);
  const path=promenade(1,x);
  walk(g,path,.119,.033,{cross:true});
  passage(g,path,OAK,0xb23821);
  for(let i=0;i<6;i++){
    const j=i*3+4;
    const p=path[j],edge=path[j+1].clone().sub(path[j-1]);
    const pin=V(edge.z,0,-edge.x).normalize().multiplyScalar(.06).add(p);
    g.tag=OAK;g.cord([pin,pin.clone().add(V(0,.139,0))],.004,walnut,5);
    const start=g.parts.length;
    lantern(g,pin.clone().add(V(0,.096,0)),.014);
    for(let k=start;k<g.parts.length;k++)if(g.parts[k]===PANE)g.parts[k]=PANE+.25+i*.02;
  }
  // Only the near end of the suspension bridge follows the sill.
  for(let i=start;i<g.parts.length;i++)g.parts[i]+=32;
  for(const [dx,y,z,k] of flues)chimney(g,x+dx,y,z,k);
}

function cottage(g,x,y,z,k,seed){
  const root=g.parts.length;
  const rand=random(seed+137);
  const distant=k<.76,n=distant?12:18;
  const brick=seed%3?0xb54821:0xd17628;
  const base=.137;
  g.tag=STUCCO;
  g.lathe(0,0,0,[[-.045,.129],[0,.148],[.047,.145],[.176,.112],[.219,.132],[.251,.122]],0xffe2ad,n,.018);
  g.tag=ROOF;
  g.grid(n,7,(u,v,i,j)=>{
    const a=TAU*u;
    const r=[.09,.172,.224,.24,.235,.181,.096,0][j]*(1+.056*sin(a*3+seed));
    const h=[.216,.227,.222,.233,.255,.312,.37,.391][j]+r*(.052*sin(4*a)+.091*sin(a));
    g.vertex(r*sin(a),h,r*cos(a),j<=2?0xebad69:j===3?0x954025:j===7?0xffb255:brick,
      j<3?(i%2?.51:.85):.81+.26*v);
  });
  if(!distant){
    g.tag=SCALE;
    for(let i=0;i<9;i++){
      const a=i*2.4,q=.092+rand()*.079;
      const r=q*(1+.056*sin(3*a+seed));
      const h=.37-.681*(q-.096)+r*(.052*sin(4*a)+.091*sin(a));
      g.bean(r*sin(a),h-.001,r*cos(a),.015,.009,.015,bone,5,2);
    }
  }
  const facing=(seed%4-1)*.19+.26;
  for(const a of [facing-.85,facing+.85]){
    porthole(g,(dx,dy,d)=>{
      const r=base+.004-.24*dy+d,t=a+dx/base;
      return V(r*sin(t),.109+dy,r*cos(t));
    },.026);
  }
  g.tag=OAK;
  for(const j of [0,1]){
    const width=j?.044:.052;
    g.grid(8,3,(u,v)=>{
      const a=facing+(u-.5)*width*2/.141,h=v*(.094+width*(sin(u*PI)-.53))-.004;
      const r=.155+.003*j-.175*Math.max(0,h-.039);
      g.vertex(r*sin(a),h,r*cos(a),j?0x995025:0x4d281a,(.76+.18*v)*(j?.87+.13*cos(u*PI*8):1));
    },false);
  }
  g.bean(.157*sin(facing+.155),.042,.157*cos(facing+.155),.006,.006,.006,0xffb53b,5,2);
  if(!distant && seed%2)chimney(g,-.116,.359,0,.39);
  for(let i=root*3;i<g.pos.length;i+=3){
    if(g.parts[i/3]===PANE)g.parts[i/3]+=(seed+1)*.018;
    // Bake the ambient shade where the foot meets the ledge and
    // under the lip of each cap. Keep the lit panes untouched.
    if(g.parts[i/3]===STUCCO){
      const h=g.pos[i+1],shade=h<.02?.46:h>.21?.54:1;
      g.colors[i]*=shade;g.colors[i+1]*=shade;g.colors[i+2]*=shade;
    }
    g.pos[i]=x+k*g.pos[i];g.pos[i+1]=y+k*g.pos[i+1];g.pos[i+2]=z+k*g.pos[i+2];
  }
}

function villageTree(g){
  const rand=random(1103);
  g.tag=BARK;
  g.grid(44,14,(u,v)=>{
    const a=u*TAU,r=.77+.75*(1-v)**5+.11*sin(12*a+v*4)+.049*sin(21*a-v*7);
    g.vertex(-1.43+r*sin(a)+.57*sin(v*5)*v,v*5.8-1.16,-2.92+r*cos(a),0x905c32,
      .64+.16*sin(9*a)+.13*cos(22*a-4*v));
  });
  for(let j=0;j<9;j++){
    const a=j*TAU/9;
    const at=(h,r)=>V(-1.43+r*sin(a),h,-2.92+r*cos(a));
    g.cord([at(2.4,.43),at(.85,.83),at(.07,1.31),at(-.49,2.31)],[.28,.28,.224,.041],0x7b502a,9);
  }
  // Each living terrace returns deep into the trunk. The moss overhangs
  // the upper lip, hiding the meeting line between two shelves.
  function ledge(x,y,z,w,d){
    g.tag=BARK;
    g.cord([V(x,y-.064,z),V(x-.08,y-.41,z-.23),V(x-.28,y-.74,z-.46),
      V(-1.41,Math.max(-1.17,y-1.15),-2.73)],[w*.54,w*.36,w*.53,w*.68],0x693e1e,11);
    const rings=[[.49,-.63,-.34],[.81,-.37,-.19],[.925,-.194,-.06],[.98,-.088,0],
      [1,-.042,0],[.99,-.016,0],[.87,0,0],[.48,.012,0],[0,0,0]];
    for(const j0 of [0,3]){
      g.tag=j0?TURF:BARK;
      g.grid(28,j0?5:3,(u,v,i,j)=>{
        const a=u*TAU,[s,h,k]=rings[j+j0];
        const r=s*(1+.058*sin(5*a+y)+.043*sin(9*a+z));
        g.vertex(x+w*r*sin(a),y+h+.019*s*sin(4*a),z+d*r*cos(a)+k,
          j0?0xb6c74a:0x80502b,(.52+.56*v)*(.91+.18*rand()));
      });
    }
    // Soft, broken edges gather on the front of each shelf.
    for(let i=0;i<13;i++){
      const a=(i/12-.5)*3.3,k=.92+rand()*.097;
      const sx=x+w*sin(a)*k,sz=z+d*cos(a)*k;
      g.tag=TURF;
      g.bean(sx,y-.071+rand()*.026,sz,.097+rand()*.056,.041+rand()*.049,.061,0xd4d560,6,3,.19);
      if(i%4===1){
        g.tag=BLADE;
        for(let j=0;j<3;j++)g.leaf(sx,y-.04,sz,2.1*j+i,.07,.019,.093*rand()+.039,0x92b037);
      }
    }
  }
  ledge(-.798,.229,-1.262,.692,.431);
  ledge(-1.467,.649,-1.728,.804,.608);
  ledge(-.618,.814,-1.99,.613,.506);
  ledge(-1.107,1.287,-2.343,.951,.668);
  ledge(-1.742,1.694,-2.577,.939,.541);
  ledge(-.701,-.094,-.601,.461,.347);
  const homes=[[-.853,.238,-1.198,1.21],[-.327,.229,-1.314,.78],[-1.27,.233,-1.298,.84],
    [-1.493,.655,-1.537,1.02],[-1.917,.65,-1.628,.81],[-.491,.823,-1.741,.99],
    [-1.03,.824,-1.688,.841],[-1.033,1.302,-1.872,.968],[-.531,1.291,-2.147,.638],
    [-1.744,1.696,-2.151,.706],[-1.263,1.711,-2.425,.531],[-.679,-.086,-.55,1.013]];
  homes.forEach(([x,y,z,k],i)=>cottage(g,x,y,z,k,i));
  crossing(g,V(-1.46,.663,-1.157),V(-.624,.817,-1.553),.128,true);
  crossing(g,V(-.885,.248,-.947),V(-1.302,.66,-1.234),.064,true);
  crossing(g,V(-1.24,1.312,-1.794),V(-.42,.824,-1.563),.084,true);
  crossing(g,V(-.363,.243,-1.05),V(-.478,-.092,-.44),.074,true);
  for(const [x,y,z] of [[-.497,.271,-1.064],[-1.248,.722,-1.195],[-.79,.876,-1.564]]){
    g.tag=OAK;g.cord([V(x,y-.114,z),V(x,y+.053,z)],.007,walnut,5);
    lantern(g,V(x,y+.063,z),.016);
  }
}

function grass(g,rand){
  // Stiff folded blades and the illuminated ribs on the far side of the
  // village. The tips lean inwards from beyond the sides of the aperture.
  for(let j=0;j<49;j++){
    const side=j%2?1:-1,far=j>12;
    const x=far?(rand()-.5)*12:side*((side<0?1.91:1.18)+rand()*.71),z=far?-4.6-rand()*4:-.42-rand()*2.7;
    const h=far?2.39+rand()*3.1:1.4+rand()*1.48;
    const lean=far?(rand()-.5)*2.3:-side*(.145+rand()*.48);
    const w=far?.164+rand()*.211:.069+rand()*.074;
    const p=t=>V(x+lean*t*t,-.58+h*t,z+t*.28);
    g.tag=BLADE;
    g.grid(far?2:4,8,(u,v)=>{
      const b=u*2-1,q=p(v),k=(1-v**3)*w;
      g.vertex(q.x+b*k,q.y,q.z-abs(b)*k*.67,(j%3?0x739f2c:0x32773d),
        (.36+.87*v)*(b===0?1.24:.87));
    },false);
    if(!far){
      g.tag=DEW;
      for(let i=0;i<3;i++){
        const q=p(.36+rand()*.47),r=.011+rand()*.017;
        g.bean(q.x,q.y,q.z,r,r*1.34,r,0xb1efaf,6,3);
      }
    }
  }
}

export function dandelion(g,x,y,z,r,rand){
  g.tag=BLADE;
  g.cord([V(x+.12,-.58,z-.18),V(x+.25,y*.49,z),V(x,y,z)],[.022,.017,.009],0x74942a,7);
  g.tag=OAK;g.bean(x,y,z,r*.237,r*.237,r*.237,0xaf752c,9,5);
  g.tag=SEED;
  for(let j=0;j<64;j++){
    const a=j*2.4,dy=(j+.5)/32-1,b=Math.sqrt(1-dy*dy);
    const dir=V(b*cos(a),dy,b*sin(a)),p=V(x,y,z).addScaledVector(dir,r*(.93+rand()*.074));
    const u=V(sin(a),0,-cos(a)),v=V().crossVectors(dir,u);
    g.cord([V(x,y,z),p],.00124,bone,3);
    for(let i=0;i<7;i++){
      const q=p.clone().addScaledVector(u,r*.16*cos(i*.898)).addScaledVector(v,r*.16*sin(i*.898)).addScaledVector(dir,r*.098);
      const first=g.parts.length;
      for(const a of [p,q.clone().addScaledVector(u,.00196),q.clone().addScaledVector(u,-.00196)])
        g.vertex(a.x,a.y,a.z,0xfff5cf);
      g.index.push(first,first+1,first+2);
    }
  }
}

export function treeVillage(g,x){
  const rand=random(398);
  facade(g,x);
  villageTree(g);
  grass(g,rand);
  dandelion(g,1.425,1.426,-1.109,.221,rand);
  dandelion(g,-.086,1.19,-2.01,.167,rand);
}

// Warm reflected light under the cap and small emissive panes. Use the
// existing mipmapped moss noise at several scales, including in the sky.
export const villageLight=`
  float shaft=smoothstep(.18,.96,sin(p.x*5.7+p.y*2.7+p.z*2.9+.22*sin(clock*.33)));
  float sideLight=max(0.,dot(n,normalize(vec3(-.69,.68,.31))));
  // Tags 1–16 belong to the shared grove material.
  if(tag==8.&&foot.y>0.){
    vec4 skyLeaf=texture(growth,direction*.54);
    float luster=.5*skyLeaf.r+.5*texture(growth,direction*1.55).g;
    vec3 sky=mix(vec3(.019,.119,.127),vec3(.195,.404,.236),luster);
    float gap=smoothstep(.38,.96,luster+.38*gold);
    c=mix(sky,vec3(.95,.897,.44),gap*.69);
    c=mix(c,vec3(1.3,1.16,.62),gold*.88)*dusk;
  }else if(tag==${BARK}.||tag==${OAK}.||tag==${STUCCO}.||tag==${ROOF}.){
    vec4 grit=texture(growth,p*1.48);
    float rings=sin(93.*p.x+37.*p.z+4.5*grit.r+2.3*sin(p.y*10.+p.x*6.));
    float k=.735+.19*grit.g+.116*rings+.13*grit.a;
    if(tag==${BARK}.){
      vec4 moss=texture(growth,p*.684);
      c=mix(c,vec3(.124,.221,.031),smoothstep(.34,.87,moss.g+.17*grit.a));
    }
    if(tag==${STUCCO}.)c*=.89+.36*shaft;
    if(tag==${OAK}. && p.y<.41 && foot.y>.5){
      float pool=.5+.5*cos(39.*p.x+5.*p.z);
      c+=vec3(.57,.19,.03)*pool*pool*night*night*(1.-smoothstep(.27,.85,abs(p.x+.24)));
    }
    if(tag==${ROOF}.)c+=vec3(.23,.123,.057)*pow(sideLight,8.);
    c*=k*(.76+.32*sideLight+.12*shaft);
  }else if(tag==${PANE}.){
    float group=id-tag;
    float lit=1.;
    if(group>.24){
      float turn=.17+(group-.25)*3.8;
      lit=.22+.78*smoothstep(turn,turn+.067,sunPath.w);
    }else if(group>.009){
      float gate=floor(group/.018+.5);
      lit=.09+.91*max(weather.w,smoothstep(gate-.78,gate,weather.z));
    }
    c=mix(vec3(.042,.063,.099),pigment*vec3(1.91,1.23,.93)*(.96+.24*welcome+
      .055*sin(clock*2.+p.x*5.)+.32*night),lit);
  }else if(tag==${TURF}.){
    c=turf(p,n,shaft,rim)*(.65+.38*shaft+.51*n.y)*pigment.r*dusk;
    c+=vec3(.19,.161,.012)*rim;
  }else if(tag==${BLADE}.){
    c*=.63+.42*shaft;
    c+=pigment*vec3(.91,.93,.52)*rim;
  }else if(tag==${SCALE}.||tag==4.&&p.y>.7){
    c=pigment*(.93+.22*sideLight)*dusk;
  }else if(tag==${DEW}.){
    c=vec3(.072,.19,.043)+vec3(.72,.9,.56)*rim+.84*pow(sideLight,12.);
  }else if(tag==${SEED}.){
    c=pigment*vec3(.96,1.,.88)*dusk;
  }else if(tag==1.){
    float shadow=smoothstep(.32,.71,p.y);
    c*=mix(vec3(.91,.83,.77),vec3(.51,.31,.21),shadow);
    c*=.71+.26*sideLight+.22*shaft;
    float shelter=foot.y>0.?.289:.271;
    c*=.61+.39*smoothstep(.0,.132,abs(p.y-shelter));
    c*=.81+.19*texture(growth,vec3(p.x*5.,p.y*.8,p.z*5.)).r;
    c+=vec3(.23,.15,.05)*shaft*sideLight;
  }else if(tag==3.){
    vec4 grain=texture(growth,p*vec3(3.6,.72,4.1));
    c*=.65+.21*shaft+.16*sideLight+.103*grain.g;
    c+=vec3(.23,.106,.041)*sideLight*sideLight;
  }
  if(tag!=8.){
    float fog=smoothstep(.86,6.9,depth);
    vec3 airLight=mix(vec3(.027,.193,.173),vec3(.981,.865,.374),gold);
    c=mix(c,airLight*dusk,.71*fog*foot.y);
    float sunbeam=gold*(.38+.69*shaft);
    c+=vec3(.29,.204,.059)*sunbeam*smoothstep(.12,3.2,depth)*(1.-moon);
    c*=.93+.094*shaft;
  }
`;

// Two wisps share a single draw. Each is a swept volume that thins out
// toward the edge in each eye. Only the central curl needs to move.
export function roofVents(g,vents){
  for(const [x,y,z,k] of vents)chimney(g,x,y,z,k);
}

export function wisps(bank,x,u,test,chimneys=flues){
  const g=new Clay();
  for(const [dx,y,z,k] of chimneys){
    g.grid(8,14,(a,t)=>{
      const r=(.014+.062*t)*k;
      g.tag=t;
      g.vertex(x+dx+r*sin(a*TAU),y+.14*k+.418*t,z+r*cos(a*TAU),0xffffff);
    });
  }
  const shader=new ShaderMaterial({
    uniforms:u,...test,depthWrite:false,transparent:true,
    vertexShader:`
      uniform float clock,wind;
      attribute float part;
      varying float mist;
      void main(){
        float t=part,flow=t*11.-clock*1.53;
        vec3 p=position;
        p.x+=t*(.064*sin(flow+position.z*8.)-.052-.144*wind);
        p.z+=t*.046*cos(flow);
        vec4 v=modelViewMatrix*vec4(p,1.);
        float edge=abs(dot(normalMatrix*normal,normalize(-v.xyz)));
        mist=edge*edge*smoothstep(0.,.14,t)*(1.-t)*(.105+.062*cos(flow*.73));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying float mist;
      uniform float veil;
      uniform vec4 weather;
      void main(){
        gl_FragColor=vec4(1.,.88,.69,mist*(1.-veil)*smoothstep(4.,5.,weather.z));
        #include <colorspace_fragment>
      }`
  });
  return g.mesh(bank,shader);
}
