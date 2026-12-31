import { skyLight,groundMist } from './daylight.js';
import { Mesh,Shape,ShapeGeometry } from 'three';
import { Clay,group,paint,random,TAU } from './craft.js';
import { treeVillage,doorway,villageLight,wisps,OAK,PANE,TURF } from './acorn-village.js';
import { V,ease } from './layout.js';
import { station,stationOffset } from './gathering-station.js';
import { forebank,MOSS,STONE } from './grove-floor.js';
import { cushion,velvet } from './moss.js';
import { STEM,GILLS,CAP,FLECK,ARCH,LIGHT,REMOTE,sanctuary,sentinel,towers } from './giant-caps.js';

const {sin,cos,abs,PI}=Math;
export const SKY=8,BED=9,SHELF=13,PORE=15;
const LEAF=11,BUTTON=12,SPORE=14;

// A fan-shaped bracket fungus is the last step. The two meshes have the
// same contour at the glass. The top stays flat through the full footpath.
export function bracket(g,x,home,start,end,sill){
  const section=[[-1,-.028],[-.97,-.009],[-.89,0],[-.6,0],[0,0],[.6,0],[.89,0],[.97,-.009],
    [1,-.028],[.99,-.044],[.88,-.057],[.6,-.092],[0,-.155],[-.6,-.092],[-.88,-.057],[-.99,-.044]];
  const steps=16;
  function point(z,i){
    const [t,h]=section[i],front=ease((z-.5*sill)/(.5*sill));
    const tail=home?ease(-z/.097):0;
    const span=.244-.019*front-.148*tail+.008*sin(43*z)+.007*cos(19*z);
    const cx=x-.114*(1-tail);
    const offset=cx+t*span-x;
    const turn=front*Math.min(.055,sill*.6)*ease((abs(offset)-.064)/.233);
    return V(x+offset,h*(1+.63*ease(-z/.2)-.54*front),z-turn);
  }
  g.tag=SHELF;
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*v,p=point(z,i);
    const hue=i===0||i===8?0xad5524:i>8?0xc58047:i===1||i===7?0xffce78:0xeba963;
    g.vertex(p.x,p.y,p.z,hue,i>8?.59:.83+.09*sin(21*z));
  });
  const close=z=>g.grid(section.length,1,(u,v,i)=>{
    const p=point(z,i),c=point(z,4);
    g.vertex(v?c.x:p.x,v?-.024:p.y,v?c.z-(z>0?.029:0):p.z,0xfcbd64,v?.42:.93);
  });
  if(end===sill)close(end);
  if(start<0)close(start);
  // Rolled lips carry a few soft moss pads, outside the footpath.
  for(const i of [0,8]){
    const count=start<-.5?7:start<0?2:3;
    for(let j=0;j<count;j++){
      const z=start+(end-start)*(j+.5)/count;
      const p=point(z,i);
      if(abs(p.x-x)<.119 || (i===0 && z<-.21 && z>-.43))continue;
      g.tag=MOSS;
      const size=Math.min(.048,abs(p.z)*.79,abs(end-p.z)*.8,(end-start)*.43/count);
      cushion(g,p.x+(i?-.011:.011),p.y+.003,p.z,.026,.024+.008*cos(45*z),size,z*9+i,7);
    }
  }
}

// The bank is solid down to the physical floor. The path has a permanent
// channel below the lowest destination, including the 11 cm drop at 9.
export function ground(g,l,x,home,rand,field=false){
  const bottom=l.floor-l.y;
  function height(X,z){
    const d=Math.hypot(X-x+.11,Math.max(0,-z-(home?.51:1)));
    const y=-.404+.169*sin(2.07*X+z)+.115*cos(4*z-X)+.26*sin(z*.76+X*1.76)
      +.05*sin(X*5-z*3)+.053*cos(7*X+9*z);
    // At the glass the soil must stay below the capped rock courses.
    // Let the taller hillside resume behind the first row of leaves.
    const rim=field?-.341+.638*ease(-z/.53):Infinity;
    return Math.max(bottom+.088,Math.min(y,rim,-.388+.65*ease((d-.365)/.59)));
  }
  g.tag=BED;
  // Quadratic spacing keeps the detail at the sill. The near face runs
  // right up to the mask, including at child height in a short room.
  const X=u=>9*(u-.5)*(1+5*(u-.5)**2);
  const columns=field?46:70;
  g.grid(columns,field?16:home?22:28,(u,v)=>{
    const a=X(u),z=-v*(2.41+12*v);
    g.vertex(a,height(a,z),z,0x648944,.51+.42*rand());
  },false);
  g.grid(columns,field?1:3,(u,v)=>{
    const a=X(u);
    g.vertex(a,bottom*v+(1-v)*height(a,0),0,0x5c4634,.59-.47*v);
  },false);
  const lip=field?10:16;
  for(let i=0;i<=2*lip;i++){
    const X=(i-lip)*(field?.117:.081),z=-.128-.074*rand(),r=.096+.087*rand();
    const Y=height(X,z),base=bottom-Y;
    g.tag=BED;
    g.lathe(X,Y,z,[[base,r*.89,.112],[-.11,r,.114],[0,r*.88,.107],[.04,0]],0x736049,field?7:9,.063);
    g.tag=MOSS;
    cushion(g,X,Y-.008,z,r,.059+.092*rand(),.093,rand()*TAU,field?7:10);
  }
  for(let i=0;i<(field?18:home?48:59);i++){
    const X=(rand()-.5)*6,z=-.23-rand()**2*4.4,r=.064+rand()*.25;
    const lane=abs(X-x+.11)<.38+r&&z>-(home?.45:1.04)-r;
    if(lane||home&&X<-.49&&z< -1.23)continue;
    const y=height(X,z),d=Math.min(-z*.77,r*.91);
    g.tag=MOSS;
    cushion(g,X,y-.038,z,r,r*.65,d,rand()*6,9);
  }
  return height;
}

function undergrowth(g,x,home,rand,bed){
  // Broad folded leaves growing away from the lane. Leave negative space
  // between the fronds. A scattering of tiny caps repeats the big forms.
  let essential;
  for(let i=0;i<(home?12:18);i++){
    if(i===(home?5:7))essential=g.index.length;
    const X=i<2?x+(i?.258:-.514):rand()*4.1-2.05;
    const z=i<2?-.344:-.364-rand()**2*3.28;
    if(abs(X-x+.11)<.59 && z>-(home?.85:1.63) && i>1)continue;
    const y=bed(X,z)-.025;
    g.tag=LEAF;
    for(let j=0;j<6;j++){
      const angle=j*2.4+i,r=.071+.14*rand(),h=.12+.25*rand();
      const w=.025+.029*rand();
      g.grid(home?2:4,5,(u,t)=>{
        const k=sin(PI*t)**.62,b=(u-.5)*2;
        const side=b*k*w,forward=t*t*r;
        const dx=forward*sin(angle)+side*cos(angle);
        const dy=h*t+.38*h*sin(t*PI)-abs(side)*.51;
        g.vertex(X+dx,y+dy,z+forward*cos(angle)-side*sin(angle),u===.5?0xc8da44:j%2?0x81b338:0x28a375,
          (.38+.53*t+.16*abs(b))*(u===.5?1.12:1));
      },false);
    }
    if(i%3===2||z< -2.)continue;
    for(let j=0;j<3;j++){
      const a=X+.079*sin(j*2.4),d=z+.101+.052*cos(j*2.4),h=.098+.172*rand(),r=h*.189;
      g.tag=FLECK;
      g.cord([V(a,y,d),V(a-.021,y+.63*h,d),V(a,y+h,d)],[r*.32,r*.16,r*.23],0xffedbb,6);
      g.tag=BUTTON;
      g.lathe(a,y+h,d,[[-r*.09,0],[0,r,r,0xffed7b],[r*.36,r*.91],[r*.72,r*.52],[r*.89,0]],0xff8324,7,.034);
    }
  }
  return essential;
}

export function sky(g){
  // A hemisphere closes over the distant silhouettes at grazing angles.
  g.tag=SKY;
  g.grid(28,16,(u,v)=>{
    const a=(u-.5)*PI,t=(v-.5)*PI,r=16*cos(t);
    g.vertex(sin(a)*r,16*sin(t),-cos(a)*r,0xffffff);
  },false);
}

const shared=`
  uniform float veil,wind,lift;
  uniform vec3 foot;
`;
const motion=`
  if(part>32.){
    id=part-32.;
    float root=smoothstep(foot.x-.794,foot.x-.34,p.x);
    p.y+=lift*root*(1.-smoothstep(.2,.59,p.y));
  }
  if(part>=28.&&part<=29.){
    id=${OAK}.;
    p.y+=lift*(part-28.);
  }
  if(foot.y>0.&&(part==${STEM}.||part==${ARCH}.)){
    // Move the doorway with the bracket. The top and roots stay planted.
    p.y+=lift*smoothstep(-.54,-.048,p.y)*(1.-smoothstep(.2,.59,p.y));
  }
  if(part==${PORE}.)p.y+=lift*smoothstep(-.505,-.057,p.y);
  if(part==${LEAF}.)p.x+=.018*sin(p.y*5.+p.z*3.+clock*1.37)*(.57+wind)*smoothstep(-.29,.4,p.y);
  if(part==${SPORE}.){
    p.x+=.107*sin(1.31*p.z+clock*.52)+wind*.074;
    pigment*=.73+night*(.62+.57*sin(clock*2.6+31.*p.x));
    p.y+=.191*sin(clock*.61+p.z*12.);
  }
`;
const shade=`
  float tag=floor(id+.5);
  vec3 dusk=mix(vec3(1.),vec3(.38,.57,.89),night);
  vec3 p=local;
  vec3 direction=normalize(p-vec3(0.,.41,.8));
  float moon=smoothstep(.48,.93,sunPath.w);
  vec3 source=normalize(vec3(sunPath.x-.19*moon,mix(sunPath.y,.32,moon),-1.));
  float sun=max(0.,dot(direction,source));
  float gold=sun*sun;gold*=gold;gold*=gold;gold*=gold;
  float depth=max(0.,-p.z);
  vec3 haze=mix(vec3(.023,.142,.147),vec3(.224,.562,.52),smoothstep(-.62,3.15,p.y));
  haze=mix(haze,vec3(1.16,.788,.394),gold*.93);
  if(tag==${SKY}.){
    vec3 sky=mix(vec3(.045,.238,.246),vec3(.55,.759,.568),smoothstep(-.16,.31,direction.y));
    c=mix(sky,vec3(.086,.53,.71),smoothstep(.1,.74,direction.y));
    c=mix(c,vec3(1.48,1.08,.54),gold);
    c*=dusk;
  }else{
    // Project the same moving gaps in the canopy across the moss,
    // faces and both halves of the landing. No shadow maps or lights.
    vec2 canopy=p.xz+p.y*vec2(.52-sunPath.x,-.82+sunPath.y);
    float sunPatch=smoothstep(-.52,.85,sin(dot(canopy,vec2(6.3,4.7))
      +1.35*sin(9.1*canopy.y+3.1*canopy.x)+.38*sin(clock*.38+canopy.x*5.)));
    float sunlit=sunPatch*(.29+.71*key);
    if(tag==${STEM}.||tag==${FLECK}.||tag==${CAP}.){
      vec4 coat=texture(growth,p*.71);
      vec4 nap=texture(growth,p*3.17+.057*coat.aar);
      float fibre=sin(151.*p.x+81.*p.z+3.*sin(p.y*13.+p.x*7.)+nap.g*3.);
      c*=.815+.155*coat.g+.079*nap.r+.049*nap.a+.033*fibre;
      if(tag==${CAP}.){
        float sheen=max(0.,dot(n,normalize(vec3(-.59,.74,.28))));
        c+=vec3(.24,.129,.078)*(pow(sheen,19.)+.57*rim)*dusk;
        c+=vec3(.17,.036,.004)*(coat.a*.45+nap.g*.24);
      }else{
        c*=.79+.21*sunPatch;
        c+=vec3(.14,.07,.025)*rim;
        if(tag==${STEM}.&&foot.y>0.){
          vec2 opening=vec2(p.x-foot.x,p.y-.078);
          c*=.62+.38*smoothstep(-.27,.02,p.y);
          c+=vec3(.42,.117,.012)*(1.-smoothstep(.066,.29,length(opening)))*(.49+welcome);
        }
      }
    }else if(tag==${GILLS}.){
      c=pigment*vec3(1.06,.82,.75)*(.72+.39*sunPatch)*dusk;
    }else if(tag==${ARCH}.){
      float inward=smoothstep(.086,.262,depth);
      float light=1.-smoothstep(.025,.151,length(vec2(p.x-foot.x,p.y-.059)));
      c=mix(pigment*(.77+.52*welcome),vec3(1.05,.42,.079)+light*vec3(.26,.28,.17),inward);
    }else if(tag==${STONE}.){
      c=granite(p,n,.19+.61*key,sunlit,pigment.g)*pigment.r*vec3(.86,.77,.63)*dusk;
    }else if(tag==${PORE}.){
      vec4 bark=texture(growth,p*vec3(2.91,.53,3.14));
      float fold=.5+.5*cos(164.*p.x+sin(12.*p.y)+27.*p.z+3.*bark.r);
      c*=vec3(.69,.61,.47)*(.52+.29*fold+.25*bark.g)*(.54+.44*sunlit)*dusk;
      float mossLine=1.-smoothstep(-.57,-.26,p.y-.164*bark.g-.083*fold);
      c=mix(c,vec3(.075,.13,.021)*(.24+.65*bark.a),mossLine);
      c*=.45+.55*smoothstep(.086,.24,-p.y);
    }else if(tag==${LIGHT}.){
      c=pigment*(1.27+.57*welcome);
    }else if(tag==${MOSS}.||tag==${BED}.){
      vec3 moss=turf(p,n,sunlit,rim)*(.54+.62*sunlit);
      float turfLine=tag==${MOSS}.?1.:smoothstep(.16,.64,n.y);
      c=mix(c*(.67+.4*sunPatch),moss*pigment.r,turfLine)*dusk;
      c*=mix(vec3(.52,.66,.74),vec3(1.17,1.11,.85),smoothstep(-.93,.07,p.y));
      vec2 below=vec2(p.x-foot.x+.09,max(p.z-.054,0.));
      c*=.58+.42*smoothstep(.08,.39,length(below));
    }else if(tag==${LEAF}.){
      c*=.61+.52*sunPatch;
      c+=pigment*(.14+.35*rim)*dusk;
    }else if(tag==${BUTTON}.||tag==${SPORE}.){
      c=pigment*(1.32+.33*sin(clock*1.1+p.z*38.));
    }else if(tag==${SHELF}.){
      float axis=p.x-foot.x;
      vec4 fibre=texture(growth,p*vec3(3.1,2.,.92));
      float ring=sin(94.*axis+7.*sin(4.*p.z)+3.*fibre.g+1.7*sin(43.*axis-17.*p.z));
      c*=.59+.041*ring+.19*sunlit+.14*fibre.r+.12*fibre.a;
      // Keep the route picked out in warm light, with darker deck margins.
      c*=.74+.26*(1.-smoothstep(.048,.264,abs(axis+.04)));
      c*=mix(vec3(.55,.48,.43),vec3(1.),smoothstep(-.061,-.006,p.y));
      if(foot.y<.5){
        c*=.6+.4*smoothstep(-.83,-.34,p.z);
        c+=vec3(.31,.122,.016)*(1.-smoothstep(.036,.289,length(vec2(axis+.311,p.z+.46))));
      }
      if(foot.y>0.){
        float guest=clamp(floor((-axis-.093)/.076+.5),0.,2.);
        float feet=length(vec2(axis+.093+guest*.076,1.31*(p.z-foot.z+.097)));
        c*=.46+.54*smoothstep(.006,.032,feet);
        c*=.41+.59*smoothstep(-.156,.068,p.z);
        c=mix(c,vec3(1.01,.47,.115),smoothstep(.11,.247,depth));
      }
      c+=vec3(.58,.176,.021)*(.54+welcome)*(1.-smoothstep(.03,.258,length(vec2(axis,p.z+.081))))*foot.y;
      c*=.66+.34*smoothstep(-.048,.0,p.y);
    }
    float fog=smoothstep(.62,10.,length(vec3(p.x*.62,p.y*.38,p.z)));
    if(tag==${REMOTE}.){
      float pool=.5+.5*sin(4.1*p.z+3.5*p.x+.86*sin(p.y*9.));
      c*=.73+.24*pool;
      c+=vec3(.081,.062,.031)*rim;
      fog+=.24*(1.-fog);
      c*=mix(vec3(.32,.58,.61),vec3(1.),smoothstep(-.33,1.87,p.y));
    }
    c=mix(c,haze*dusk,fog*.89);
    c+=gold*vec3(.139,.086,.026)*smoothstep(.48,4.,depth);
  }
  ${villageLight}
  if(tag==${SKY}.)c=skyColour(c,direction,source,moon);
  else{
    if(tag!=${PANE}. && tag!=${LIGHT}. && tag!=${SPORE}. && tag!=${ARCH}.){
      float door=1.-smoothstep(.07,.36,length(p-vec3(foot.x,.11,-.07)));
      float shelter=foot.y>.5?door:1.-smoothstep(.23,.76,length(p-vec3(foot.x-${stationOffset},.23,-.54)));
      float cool=moon*(tag==${SHELF}.?.21:1.-.79*shelter);
      c*=mix(vec3(1.),vec3(.165,.32,.76),cool);
      c+=vec3(.024,.029,.072)*cool*rim;
    }
    c=lowMist(c,p,-.24);
  }
  if(tag==${GILLS}.)c+=vec3(.054,.52,.39)*pigment.r*moon*(.85+.15*sin(clock*1.3+p.x*5.));
  if(tag==${SHELF}. && foot.y>.5){
    float spill=1.-smoothstep(.02,.31,length(vec2(p.x-foot.x,p.z+.051)));
    c+=vec3(.88,.31,.046)*spill*spill*welcome;
  }
  // Amber pools stay local to the shelter, clock and village stair.
  if(tag!=${SKY}. && depth<1.75 && tag!=${SPORE}.){
    vec3 q=p-vec3(foot.x,0.,0.);
    float lamp;
    if(foot.y<.5){
      q.x+=${stationOffset};
      if(tag==${TURF}. && p.y>.021 && p.y<.07){
        float bench=length((q.xz-vec2(.059,-.569))*vec2(.55,1.));
        float bags=length((q.xz-vec2(.296,-.477))*vec2(.66,1.));
        c*=.25+.75*smoothstep(.03,.102,min(bench,bags));
      }
      q.x=abs(q.x-.111)-.284;
      lamp=1.-smoothstep(.028,.31,length(q-vec3(0.,.222,-.451)));
      lamp+=.32*(1.-smoothstep(.09,.258,length(p-vec3(foot.x-${stationOffset},.551,-.824))));
    }else{
      lamp=.57*(1.-smoothstep(.04,.293,length(q-vec3(.283,.434,-.278))));
    }
    c+=vec3(.49,.155,.021)*lamp*lamp;
  }
  c*=mix(vec3(1.),vec3(1.12,.915,.79),harvest*.65);
  c=mix(c,vec3(.58,.69,.71),veil);
`;

export function aperture(stage,interior,l,home,mask,field=false){
  const x=abs(l.x),side=home?-l.sign:l.sign;
  const bank=group(interior,0,l.y,0),front=group(stage,0,l.y,0);
  bank.scale.x=front.scale.x=side;
  const hollow=field==='hollow',ocean=field==='ocean';
  const edge=[],w=home?Math.max(1.016,l.radius+.19):Math.max(hollow||ocean?.89:.74,l.radius+.115);
  const top=Math.max(field?1.49:1.34,l.height-l.y+.16);
  for(let i=0;i<=72;i++){
    const a=TAU*i/72,t=cos(a);
    const X=Math.sign(sin(a))*abs(sin(a))**.53*w*(1+(ocean?.006:.018)*sin(7*a));
    const y=t>0?top*t**.49*(1+(ocean?.008:.023)*sin(a*6)):Math.max(l.floor-l.y,-2.9*abs(t)**.55);
    edge.push(V(X,y,0));
  }
  const opening=new Mesh(new ShapeGeometry(new Shape(edge)),mask);
  opening.name=ocean?'Ocean opening':hollow?'Hollow opening':field?'Dandelion opening':'Grove opening';opening.renderOrder=-90;
  bank.add(opening);
  return {x,w,bank,front,edge};
}

export function lanternGrove(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front}=aperture(stage,interior,l,home,mask);
  const uniforms={...u,foot:{value:V(x,+home,l.sill)},lift:{value:0}};
  const surface=options=>paint(uniforms,shared,motion,shade,options,shared+velvet+skyLight+groundMist);
  const inner=surface(test),g=new Clay(),rand=random(home?793:99);
  if(home)sanctuary(g,x);
  else sentinel(g,x-stationOffset);
  // The underside broadens into the bank. Especially on the departure
  // side the entire shelf must have a visible support from a low angle.
  g.tag=PORE;
  const length=home?.256:.689;
  g.lathe(x-.096,0,-length*.58,[
    [l.floor-l.y,.24,length*.54],[-.37,.155,length*.42],[-.289,.156,length*.413],
    [-.211,.172,length*.44],[-.057,.16,length*.44]
  ],0xbe783f,19,.032);
  const bed=ground(g,l,x,home,rand);
  let hinge,smoke;
  if(home){
    treeVillage(g,x);
    // Keep a sparse cloud of glowworms around the rope walk on low.
    g.tag=SPORE;
    for(let i=0;i<27;i++){
      const t=i/26;
      g.bean(x-.21-t*(x+.45),.27+.13*Math.sin(17*i),-.38-.52*t,.004,.004,.004,0xf6ff86,5,3);
    }
    smoke=wisps(bank,x,uniforms,test);
    const door=new Clay();
    doorway(door);
    hinge=group(bank,x-.081,0,-.071);
    door.mesh(hinge,inner).name='Grove door';
  }else{
    station(g,x);
    towers(g);
  }
  sky(g);
  const essential=undergrowth(g,x,home,rand,bed);
  g.tag=SPORE;
  for(let i=0;i<81;i++){
    const r=.002+rand()*.005;
    g.bean(rand()*4-2,.02+rand()*1.64,-.32-rand()*3.5,r,r,r,0xffe179,4,2);
  }
  const total=g.index.length,world=g.mesh(bank,inner);
  world.name=home?'Mushroom sanctuary':'Mushroom avenue';
  const back=new Clay(),lip=new Clay();
  bracket(back,x,home,home?-.284:-.816,0,l.sill);
  bracket(lip,x,home,0,l.sill,l.sill);
  const room=surface({});
  forebank(l,w,bed,random(home?947:103)).mesh(front,room).name='Grove foothold';
  const base=back.mesh(bank,inner),tip=lip.mesh(front,room);
  base.name='Grove shelf';tip.name='Grove lip';
  return (show,height,quality,door)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    base.position.y=tip.position.y=uniforms.lift.value=height-l.y;
    if(hinge){
      smoke.visible=quality>.51 && uniforms.weather?.value.z>4;
      hinge.position.y=height-l.y;
      hinge.rotation.y=1.54*ease(door*2);
    }
    world.geometry.setDrawRange(0,quality>.51?total:essential);
  };
}
