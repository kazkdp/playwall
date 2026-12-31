import { Clay,group,paint,random } from './craft.js';
import { V,ease } from './layout.js';
import { gust } from './landscape.js';
import { doorway,BARK,OAK,PANE,STUCCO,TURF,BLADE,DEW,ROOF } from './acorn-village.js';
import { STEM,ARCH } from './giant-caps.js';
import { aperture,ground,sky,bracket,SKY,BED,SHELF,PORE } from './lantern-grove.js';
import { forebank,MOSS,STONE } from './grove-floor.js';
import { velvet } from './moss.js';
import { silk,sway } from './seed-silk.js';
import { flowers,foliage,STALK,RAY,HUSK,HEART } from './dandelions.js';
import { roost,post } from './seed-houses.js';

const common=`
  uniform float lift,veil;
  uniform vec3 foot;
`;
const movement=`
  if(part>=96.){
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
`;

// Local light is independent of the room rig. The same slanting bands of
// shade cross the living rock and both pieces of the moving shelf.
const light=`
  vec3 p=local;
  float tag=floor(id+.5);
  vec3 dir=normalize(p-vec3(0.,.41,.8));
  float glow=max(0.,dot(dir,normalize(vec3(-.55,.72,-1.))));
  float gold=glow*glow; gold*=gold; gold*=gold; gold*=gold;
  vec3 air=mix(vec3(.016,.116,.133),vec3(.19,.54,.49),smoothstep(-.4,3.25,p.y));
  vec3 amber=vec3(1.29,.899,.386);
  if(tag==${SKY}.){
    vec4 leaves=texture(growth,dir*.72);
    float gaps=.54*leaves.g+.46*texture(growth,dir*1.37).r;
    c=mix(vec3(.037,.245,.257),vec3(.278,.602,.559),smoothstep(.05,.77,dir.y));
    c+=vec3(.34,.26,.116)*smoothstep(.33,.83,gaps);
    c=mix(c,amber,.89*gold*gold);
    c+=vec3(1.,.97,.68)*smoothstep(.991,.999,glow);
  }else{
    vec2 a=p.xz+vec2(.81,-.47)*p.y;
    float sun=smoothstep(-.82,.73,sin(dot(a,vec2(5.8,3.76))
      +1.24*sin(9.1*a.y+2.9*a.x)+.42*sin(clock*.51+a.x*5.)));
    float beam=sun*(.29+.71*key);
    float dx=p.x-foot.x;
    vec3 shade=mix(vec3(.49,.678,.73),vec3(1.14,1.04,.79),.29+.71*sun);
    if(tag==${STONE}.){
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
    }else if(tag==${STEM}.){
      float flutes=.5+.5*sin(64.*p.x+63.*p.z+1.6*sin(p.y*8.));
      vec3 skin=mix(vec3(.041,.147,.084),vec3(.403,.508,.119),.42*flutes+.46*key);
      c=skin*(.77+.26*texture(growth,p*3.).r)*(.62+.38*sun);
      c+=vec3(.23,.133,.021)*rim;
    }else if(tag==${ARCH}.){
      c=mix(pigment,vec3(1.24,.55,.13),smoothstep(.062,.241,-p.z));
    }else if(tag==${PANE}.){
      c=pigment*vec3(2.18,1.27,.92)*(.97+.38*welcome+.066*sin(clock*1.9+p.x*6.));
    }else if(tag==${DEW}.){
      float glint=max(0.,dot(n,normalize(vec3(-.62,.71,.38))));
      c=vec3(.036,.176,.114)+vec3(.49,.82,.71)*rim+1.34*pow(glint,16.);
      c+=vec3(.41,.73,.28)*pow(max(0.,-n.y),5.);
    }else if(tag==${RAY}.){
      c=pigment*(.77+.39*abs(n.y)+.18*rim)+vec3(.24,.084,.002)*key;
    }else if(tag==${BLADE}. || tag==${STALK}. || tag==${HUSK}.){
      c*=shade;
      c+=pigment*(.24+.42*rim+.19*gold);
      c*=.7+.3*smoothstep(-.41,.16,p.y);
    }else if(tag==${BARK}. || tag==${OAK}. || tag==${PORE}. || tag==${ROOF}. || tag==${STUCCO}.){
      vec4 grain=texture(growth,p*vec3(2.73,1.2,2.41));
      c*=shade*(.79+.23*grain.g+.11*sin(97.*p.x+41.*p.z+4.*grain.r));
      if(tag==${BARK}. || tag==${PORE}.){
        c=mix(c,vec3(.051,.124,.033)*(.51+.47*grain.r),smoothstep(.5,.91,grain.g-p.y*.39));
        c*=.43+.57*smoothstep(-.28,.028,p.y);
      }
    }
    if(foot.y>.5){
      float door=1.-smoothstep(.05,.305,length(vec3(dx,p.y-.082,p.z+.06)));
      c+=vec3(.89,.328,.048)*door*door*(.68+welcome);
    }else{
      float counter=length(vec3(dx+.818,p.y-.146,p.z+.517)*vec3(.56,1.,1.));
      c+=vec3(.42,.149,.017)*(1.-smoothstep(.071,.329,counter));
    }
    float far=smoothstep(.63,6.5,length(p*vec3(.74,.54,1.)));
    c=mix(c,mix(air,amber,.63*gold),.92*far);
    c+=gold*vec3(.093,.064,.031)*smoothstep(.51,3.,-p.z);
  }
  c*=mix(vec3(1.),vec3(1.13,.889,.74),harvest);
  c*=mix(vec3(1.),vec3(.44,.64,.83),night);
  c=mix(c,vec3(.58,.69,.71),veil);
`;

// Fine descending taproots cross the joints of the ledges. The small
// rosettes sit on the room face, below the timber even in a short survey.
function verge(l,w,bed,home){
  const rand=random(home?389:101),g=forebank(l,w,bed,rand);
  const start=g.pos.length,depth=.192,floor=l.floor-l.y;
  for(const sign of [-1,1]){
    const x=w*sign*(home?.73:.64);
    const top=Math.max(floor+.09,bed(x,0));
    const at=(dx,t,z)=>V(x+sign*dx,top+(floor-top)*t,z*depth);
    g.tag=BARK;
    const path=[at(-.233,.07,.21),at(-.155,.17,.39),at(-.106,.31,.56),at(.03,.38,.61),
      at(.089,.56,.77),at(.063,.79,.76),at(.146,.96,.54)];
    g.cord(path,[.036,.036,.027,.021,.014,.009,.002],0x994c1a,6);
    g.cord([path[3],at(-.04,.52,.67),at(-.011,.67,.69),at(-.117,.73,.48)],
      [.019,.014,.01,.001],0x874222,5);
    for(let i=0;i<5;i++){
      const p=at((i-2)*.062,.14+.19*rand(),.43);
      g.tag=HUSK;
      for(let j=0;j<3;j++){
        g.leaf(p.x,p.y,p.z,j%2?1.4:-1.39,.049+.043*rand(),.017,.079*rand(),j?0x88c034:0x4f9633);
      }
      const h=.043+rand()*.055;
      g.cord([p,V(p.x,p.y+h,p.z+.01)],.003,0x7f9a34,4);
      g.tag=ROOF;
      g.lathe(p.x,p.y+h,p.z+.01,[[-.01,.004],[.002,.018],[.011,.014],[.015,0]],0xffb91a,7,.15);
    }
  }
  const scale=Math.min(1,.79*l.sill/depth);
  for(let i=start+2;i<g.pos.length;i+=3)g.pos[i]*=scale;
  return g;
}

export function dandelionMeadow(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front}=aperture(stage,interior,l,home,mask,true);
  const g=new Clay(),seeds=silk();
  const bed=ground(g,l,x,home,random(home?127:831),true);
  const origin=flowers(g,seeds,home,bed,x);
  const uniforms={...u,foot:{value:V(x,+home,l.sill)},launch:{value:origin},
    wind:{value:0},season:{value:0},lift:{value:0}};
  const surface=options=>paint(uniforms,common+sway,movement,light,options,common+velvet);
  const inner=surface(test),outer=surface({});

  let hinge;
  if(home){
    roost(g,x);
    const door=new Clay();
    doorway(door);
    hinge=group(bank,x-.081,0,-.071);
    door.mesh(hinge,inner).name='Seed door';
  }else post(g,seeds,x);
  seeds.mesh(bank,uniforms,test);
  // Flared taproot and two diagonal knees under the landing.
  g.tag=PORE;
  const d=home?.27:.695;
  g.lathe(x-.101,0,-d*.55,[[l.floor-l.y,.316,d*.43],[-.45,.218,d*.44],[-.267,.134,d*.37],
    [-.157,.191,d*.479],[-.054,.172,d*.47]],0xae612d,16,.064);
  for(const sign of [-1,1]){
    g.cord([V(x-.105,-.348,-.207),V(x-.11+sign*.14,-.189,-.106),
      V(x-.11+sign*.166,-.061,-.052)],[.079,.056,.044],0x925228,8);
  }
  sky(g);
  const essential=foliage(g,bed,x,home);
  const world=g.mesh(bank,inner);
  world.name=home?'Seed roost':'Pollen post';
  const back=new Clay(),lip=new Clay();
  bracket(back,x,home,home?-.284:-.816,0,l.sill);
  bracket(lip,x,home,0,l.sill,l.sill);
  verge(l,w,bed,home).mesh(front,outer).name='Meadow foothold';
  const base=back.mesh(bank,inner),tip=lip.mesh(front,outer);
  base.name='Meadow shelf';tip.name='Meadow lip';
  return (show,height,quality,door,time)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const season=time-(home?1.1:0);
    uniforms.season.value=season%18;
    uniforms.wind.value=gust(season);
    base.position.y=tip.position.y=uniforms.lift.value=height-l.y;
    if(hinge){
      hinge.position.y=height-l.y;
      hinge.rotation.y=1.54*ease(door*2);
    }
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
