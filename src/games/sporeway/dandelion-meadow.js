import { skyLight,groundMist } from './daylight.js';
import { Clay,group,paint,random } from './craft.js';
import { V,ease } from './layout.js';
import { meadowLife } from './meadow-life.js';
import { roofVents,wisps,doorway,BARK,OAK,PANE,STUCCO,TURF,BLADE,DEW,ROOF } from './acorn-village.js';
import { STEM,ARCH } from './giant-caps.js';
import { aperture,ground,sky,bracket,SKY,BED,SHELF,PORE } from './lantern-grove.js';
import { forebank,MOSS,STONE } from './grove-floor.js';
import { velvet } from './moss.js';
import { silk,sway } from './seed-silk.js';
import { flowers,foliage,STALK,RAY,HUSK,HEART } from './dandelions.js';
import { dockLight,cascade,GEAR,CABIN,GLASS,RESIDENT,PORTER,PULLEY,CORD,LAUNDRY } from './seed-trade.js';
import { roost,post } from './seed-houses.js';

const common=`
  uniform float lift,veil,neighbours,beacon,parade,hoist;
  uniform vec3 foot;
  varying vec3 eyeLocal;
`;
const movement=`
  if(part>=52. && part<=54.){
    float run=sin(clock*1.74+p.x*2.11+p.z*1.35);
    p.x+=smoothstep(-1.,.14,p.y)*run*(.052+.27*breeze.z);
    pigment*=.89+.18*run;
  }else if(part==${GEAR}.){
    float theta=clock*.421+.66*breeze.y;
    vec2 axis=vec2(foot.x-.818,.16);
    mat2 rotation=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
    p.xy=axis+rotation*(p.xy-axis);
    n.xy=rotation*n.xy;
    id=${OAK}.;
  }else if(part==${RESIDENT}.||part==${PORTER}.){
    float visible=part==${PORTER}.?1.-alarm:neighbours;
    p.z-=.128*(1.-visible);
    p.y-=.031*(1.-visible);
    p.y+=.004*visible*sin(5.*clock+9.*p.x);
    if(visible<.01)p=vec3(0.);
  }else if(part==${PULLEY}. || part>=${CORD}.&&part<${LAUNDRY}.){
    float weight=part==${PULLEY}.?1.:(part-${CORD}.)*2.;
    p.y+=weight*hoist*.232;
    id=${OAK}.;
  }else if(part>=${LAUNDRY}. && part<${RESIDENT}.){
    float loose=(part-${LAUNDRY}.)*2.;
    p.z+=loose*(.022*sin(clock*3.4+position.x*8.)+.047*breeze.y);
    p.x+=loose*.031*breeze.y;
    id=${HUSK}.;
  }else if(part>=96.){
    id-=96.;
    p.y+=lift*(1.-smoothstep(foot.x+.367,1.04,p.x))*(1.-smoothstep(.237,.667,p.y));
  }else if(part>=64.){
    id-=64.;
    p.y+=lift*smoothstep(-.414,foot.x-.324,p.x)*(1.-smoothstep(.237,.667,p.y));
  }else if(part>=28. && part<=29.){
    id=${OAK}.;
    p.y+=lift*(part-28.);
  }else if(part==${STEM}. || part==${ARCH}.){
    p.y+=lift*smoothstep(-.54,-.048,p.y)*(1.-smoothstep(.237,.667,p.y));
  }else if(part==${PORE}.){
    p.y+=lift*smoothstep(-.505,-.057,p.y);
  }else if(part==${BLADE}. || part==${DEW}. || part==${STALK}. || part==${RAY}. || part==${HEART}.){
    p+=bend(p);
  }
  eyeLocal=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-p;
`;

// Local light is independent of the room rig. The same slanting bands of
// shade cross the living rock and both pieces of the moving shelf.
const light=`
  vec3 p=local;
  float tag=floor(id+.5);
  vec3 dir=normalize(p-vec3(0.,.41,.8));
  vec3 source=normalize(vec3(sunPath.xy,-1.));
  float glow=max(0.,dot(dir,source));
  float gold=glow*glow; gold*=gold; gold*=gold; gold*=gold;
  vec3 air=mix(vec3(.016,.116,.133),vec3(.19,.54,.49),smoothstep(-.4,3.25,p.y));
  vec3 amber=vec3(1.29,.899,.386);
  if(tag==${SKY}.){
    vec4 leaves=texture(growth,dir*.72);
    float gaps=.54*leaves.g+.46*texture(growth,dir*1.37).r;
    c=mix(vec3(.037,.245,.257),vec3(.278,.602,.559),smoothstep(.05,.77,dir.y));
    c+=vec3(.34,.26,.116)*smoothstep(.33,.83,gaps);
    c=mix(c,amber,.89*gold*gold);
    c=skyColour(c,dir,source,0.);
  }else{
    vec2 a=p.xz+vec2(.47-sunPath.x,-.52-.92*harvest)*p.y;
    a.x+=.063*clock;
    float sun=smoothstep(-.82,.73,sin(dot(a,vec2(5.8,3.76))
      +1.24*sin(9.1*a.y+2.9*a.x)+.42*sin(clock*.51+a.x*5.)));
    float beam=sun*(.29+.71*key);
    float dx=p.x-foot.x;
    vec3 shade=mix(vec3(.49,.678,.73),vec3(1.14,1.04,.79),.29+.71*sun);
    if(tag>=52. && tag<=54.){
      c=pigment*(.53+.51*sun)+vec3(.53,.19,.048)*gold*harvest;
    }else if(tag==${RESIDENT}.||tag==${PORTER}.){
      c=pigment*(.89+.42*key);
    }else if(tag==${STONE}.){
      c=granite(p,n,.17+.64*key,beam,pigment.g)*pigment.r*vec3(.78,.78,.69);
    }else if(tag==${MOSS}. || tag==${BED}. || tag==${TURF}.){
      vec3 moss=turf(p,n,beam,rim)*(.57+.57*beam)*pigment.r;
      c=mix(c,moss,tag==${BED}.?smoothstep(.12,.63,n.y):1.);
      c*=mix(vec3(.47,.71,.76),vec3(1.18,1.12,.89),smoothstep(-.83,.12,p.y));
      c*=.46+.54*smoothstep(.1,.42,length(vec2(dx+.097,max(0.,-p.z-.52))));
    }else if(tag==${SHELF}.){
      float grain=texture(growth,p*vec3(4.2,1.8,1.1)).g;
      float ring=sin(77.*dx+grain*4.+6.*sin(p.z*4.3)+2.*sin(33.*dx));
      c*=shade*(.65+.065*ring+.21*grain)*(.48+.52*smoothstep(-.071,0.,p.y));
      c*=.68+.32*(1.-smoothstep(.06,.27,abs(dx+.039)));
      if(foot.y>.5){
        float guest=clamp(floor((-dx-.093)/.076+.5),0.,2.);
        float feet=length(vec2(dx+.093+guest*.076,1.31*(p.z-foot.z+.097)));
        c*=.46+.54*smoothstep(.006,.032,feet);
      }
    }else if(tag==${STEM}.||tag==${CABIN}.){
      float flutes=.5+.5*sin(64.*p.x+63.*p.z+1.6*sin(p.y*8.));
      vec3 skin=mix(vec3(.041,.147,.084),vec3(.403,.508,.119),.42*flutes+.46*key);
      c=skin*(.77+.26*texture(growth,p*3.).r)*(.62+.38*sun);
      c+=vec3(.23,.133,.021)*rim;
    }else if(tag==${ARCH}.){
      c=mix(pigment,vec3(1.24,.55,.13),smoothstep(.062,.241,-p.z));
    }else if(tag==${GLASS}.){
      float house=floor((id-tag)*32.+.5);
      float lit=house<.5?beacon:max(weather.w,smoothstep(house-.87,house,weather.z));
      c=mix(vec3(.026,.049,.049),pigment*vec3(2.1,1.5,1.),lit);
    }else if(tag==${PANE}.){
      c=pigment*vec3(2.18,1.27,.92)*(.97+.38*welcome+.066*sin(clock*1.9+p.x*6.));
    }else if(tag==${DEW}.){
      vec3 halfSun=normalize(vec3(-.62,.71,.38)+.44*normalize(eyeLocal));
      float glint=max(0.,dot(n,halfSun));
      c=vec3(.036,.176,.114)+vec3(.49,.82,.71)*rim+1.34*pow(glint,16.)+vec3(.66,.58,.43)*pow(glint,52.);
      c+=vec3(.41,.73,.28)*pow(max(0.,-n.y),5.);
    }else if(tag==${RAY}.){
      c=pigment*(.77+.39*abs(n.y)+.18*rim)+vec3(.24,.084,.002)*key;
    }else if(tag==${BLADE}. || tag==${STALK}. || tag==${HUSK}.){
      c*=shade;
      float back=max(0.,dot(-n,normalize(vec3(-.55,.72,-1.))));
      c+=pigment*(.19+.42*rim+.19*gold)+pigment*vec3(.87,.68,.18)*back*sun;
      c*=.7+.3*smoothstep(-.41,.16,p.y);
    }else if(tag==${BARK}. || tag==${OAK}. || tag==${PORE}. || tag==${ROOF}. || tag==${STUCCO}.){
      vec4 grain=texture(growth,p*vec3(2.73,1.2,2.41));
      c*=shade*(.79+.23*grain.g+.11*sin(97.*p.x+41.*p.z+4.*grain.r));
      if(tag==${BARK}. || tag==${PORE}.){
        c=mix(c,vec3(.051,.124,.033)*(.51+.47*grain.r),smoothstep(.5,.91,grain.g-p.y*.39));
        c*=.43+.57*smoothstep(-.28,.028,p.y);
        float cavity=1.-smoothstep(.07,.298,length(vec2(dx+.11,p.y+.131)));
        c*=1.-.71*cavity;
      }
    }
    if(foot.y>.5){
      vec3 terrace=p-vec3(-.729,.262,-.688);
      float hearth=1.-smoothstep(.06,.38,length(terrace));
      c+=vec3(.34,.122,.012)*beacon*hearth*hearth;
      float door=1.-smoothstep(.05,.305,length(vec3(dx,p.y-.082,p.z+.06)));
      c+=vec3(.89,.328,.048)*door*door*(.68+welcome);
    }else{
      float counter=length(vec3(dx+.818,p.y-.146,p.z+.517)*vec3(.56,1.,1.));
      c+=vec3(.272,.098,.013)*(1.-smoothstep(.071,.329,counter));
    }
    c=lowMist(c,p,-.19);
    float far=smoothstep(.63,6.5,length(p*vec3(.74,.54,1.)));
    c=mix(c,mix(air,amber,.63*gold),.92*far);
    // The shafts are painted onto distant surfaces only. The bright
    // band travels across the clearing as the last traveller steps in.
    float shaft=smoothstep(.42,.93,sin(7.8*dir.x+5.2*dir.y+.64*sin(.47*clock)));
    c+=gold*vec3(.226,.166,.067)*(.36+.64*shaft)*smoothstep(.44,3.,-p.z);
    if(parade>-.8){
      float wave=1.-smoothstep(.02,.44,abs(.49-.54*p.x-.13*p.z-parade));
      c+=wave*(.28+.54*key)*vec3(.93,.501,.065);
      c+=vec3(.52,.193,.014)*gold*harvest*sin(clamp(parade,0.,1.)*3.14159);
    }
  }
  c*=mix(vec3(1.),vec3(1.13,.889,.74),harvest);
  c*=mix(vec3(1.),vec3(.44,.64,.83),night);
  c=mix(c,vec3(.58,.69,.71),veil);
`;

// Fine descending taproots cross the joints of the ledges. The small
// rosettes sit on the room face, below the timber even in a short survey.
function verge(l,w,bed,home){
  const rand=random(home?389:101),g=forebank(l,w,bed,rand,true);
  const start=g.pos.length,depth=.192,floor=l.floor-l.y;
  for(const sign of [-1,1]){
    const x=w*sign*(sign>0?.56:home?.49:.39);
    const top=Math.max(floor+.09,bed(x,0));
    const at=(dx,t,z)=>V(x+sign*dx,top+(floor-top)*t,z*depth);
    const path=[at(-.219,-.032,.29),at(-.197,.108,.61),at(-.127,.263,.73),at(.043,.352,.74),
      at(.093,.51,.81),at(.06,.756,.84),at(.213,.92,.72),at(.263,1,.55)];
    g.tag=BARK;
    g.cord(path,[.048,.079,.061,.047,.044,.033,.017,.002],0x9f5122,9);
    g.cord([path[2],at(-.227,.36,.771),at(-.271,.61,.79),at(-.482,.72,.78),at(-.59,.872,.42)],
      [.044,.039,.028,.019,.003],0x753520,7);
    g.cord([path[4],at(.16,.65,.79),at(.204,.77,.47)],[.032,.021,.004],0xb06533,6);
    g.cord([path[5],at(-.044,.88,.85),at(-.19,.98,.77)],[.018,.011,.002],0x854325,5);
    cascade(g,at(.05,.348,.788),Math.min(.397,.56*(top-floor)),sign);
    cascade(g,at(-.236,.386,.81),Math.min(.196,.51*(top-floor)),-sign);
    for(let i=0;i<5;i++){
      const p=at((i-2)*.062,.27+.104*rand(),.756);
      g.tag=HUSK;
      for(let j=0;j<3;j++){
        g.leaf(p.x,p.y,p.z,j%2?1.49:-1.54,.049+.043*rand(),.017,.079*rand(),j?0x88c034:0x4f9633);
      }
      const h=.043+rand()*.055;
      g.cord([p,V(p.x,p.y+h,p.z+.01)],.003,0x7f9a34,4);
      g.tag=ROOF;
      g.lathe(p.x,p.y+h,p.z+.01,[[-.01,.004],[.002,.018],[.011,.014],[.015,0]],0xffb91a,7,.15);
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3;
        g.grid(2,2,(u,t)=>{
          const d=.006+.024*t,b=.021*(u-.5)*Math.sin(Math.PI*t);
          g.vertex(p.x+d*Math.cos(a)-b*Math.sin(a),p.y+h+d*Math.sin(a)+b*Math.cos(a),
            p.z+.014+.009*t,i%2?0xffe294:0xfff2ce,.67+.4*t);
        },false);
      }
    }
  }
  const scale=Math.min(1,.79*l.sill/depth);
  for(let i=start;i<g.pos.length;i+=3){
    const h=g.pos[i+1]=Math.max(floor,Math.min(-.205,g.pos[i+1]));
    g.pos[i+2]=Math.max(.002,Math.min(depth*.99,g.pos[i+2]))*scale;
    const shade=.29+.71*ease((h-floor)/.116);
    for(let j=0;j<3;j++)g.colors[i+j]*=shade;
  }
  return g;
}

export function dandelionMeadow(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front}=aperture(stage,interior,l,home,mask,true);
  const g=new Clay(),seeds=silk();
  const bed=ground(g,l,x,home,random(home?127:831),true);
  flowers(g,seeds,home,bed,x);
  const life=meadowLife(l,home);
  const uniforms={...u,...life.uniforms,foot:{value:V(x,+home,l.sill)},lift:{value:0}};
  const surface=options=>paint(uniforms,common+sway,movement,light,options,common+velvet+skyLight+groundMist);
  const inner=surface(test),outer=surface({});

  let hinge;
  if(home){
    roost(g,x);
    const door=new Clay();
    doorway(door);
    hinge=group(bank,x-.081,0,-.071);
    door.mesh(hinge,inner).name='Seed door';
  }else post(g,seeds,x);
  const drift=seeds.mesh(bank,front,l,home,uniforms,test);
  // Flared taproot and two diagonal knees under the landing.
  g.tag=PORE;
  const d=home?.27:.695;
  g.lathe(x-.101,0,-d*.55,[[l.floor-l.y,.316,d*.43],[-.45,.218,d*.44],[-.267,.134,d*.37],
    [-.157,.191,d*.479],[-.054,.172,d*.47]],0xae612d,16,.064);
  for(const sign of [-1,1]){
    g.cord([V(x-.105,-.348,-.207),V(x-.11+sign*.14,-.189,-.106),
      V(x-.11+sign*.166,-.061,-.052)],[.079,.056,.044],0x925228,8);
  }
  const vents=[[-.836,.497,-.827,.55],[1.154,.389,-1.245,.55]];
  if(home)roofVents(g,vents);
  const smoke=home?wisps(bank,0,uniforms,test,vents):null;
  sky(g);
  const essential=foliage(g,bed,x,home);
  const world=g.mesh(bank,inner);
  world.name=home?'Seed roost':'Pollen post';
  const back=new Clay(),lip=new Clay();
  bracket(back,x,home,home?-.284:-.816,0,l.sill);
  bracket(lip,x,home,0,l.sill,l.sill);
  dockLight(lip,x,l.sill);
  verge(l,w,bed,home).mesh(front,outer).name='Meadow foothold';
  const base=back.mesh(bank,inner),tip=lip.mesh(front,outer);
  base.name='Meadow shelf';tip.name='Meadow lip';
  return (show,height,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    if(smoke)smoke.visible=quality>.51 && s.world.light.homes>4;
    life.update(s,drift);
    base.position.y=tip.position.y=uniforms.lift.value=height-l.y;
    if(hinge){
      hinge.position.y=height-l.y;
      hinge.rotation.y=1.54*ease(s.door*2);
    }
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
