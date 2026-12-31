import { Clay,group,paint,random } from './craft.js';
import { V,ease } from './layout.js';
import { BARK,OAK,STUCCO,BLADE,PANE,DEW,doorway } from './acorn-village.js';
import { aperture,sky,SKY,SHELF } from './lantern-grove.js';
import { forebank,MOSS,STONE } from './grove-floor.js';
import { velvet } from './moss.js';
import { groveFlowers,highCanopy,lowFlowers,smallLights,COROLLA,POLLEN,FIREFLY } from './habitats.js';
import { water,pier,runnel,rimHeight,POOL,SPILL,FOAM,LILY } from './moon-pool.js';
import { settlement,waterwheel,BRASS,HAND,CLAPPER,SHINGLE,WINDOW } from './bell-village.js';

const shared=`
  uniform vec3 foot;
  uniform float veil,wind,progress,ring;
`;
const sway=`
  if(part==${BLADE}. || part==${COROLLA}. || part==${POLLEN}. || part==${DEW}.){
    float t=smoothstep(-.17,1.55,p.y);
    p.x+=t*(.016+.053*wind)*sin(1.72*clock+1.97*p.z+.67*p.x);
    p.y+=.014*t*cos(1.72*clock+2.*p.z);
  }else if(part==${CLAPPER}. || part==${HAND}.){
    bool bell=part==${CLAPPER}.;
    float theta=bell?ring*.53:-clock*.31;
    vec2 pivot=vec2(foot.x,bell?.796:.442);
    mat2 turn=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
    p.xy=pivot+turn*(p.xy-pivot);n.xy=turn*n.xy;
  }else if(part==${POOL}. || part==${LILY}. || part==${FOAM}.){
    float ripple=sin(3.*clock+9.*p.x+5.*p.z);
    p.y+=.004*ripple;
    if(part==${FOAM}.)p.y+=.026*abs(sin(6.*clock+p.x*47.+p.z*21.));
  }else if(part>=${FIREFLY}. && part<${FIREFLY+1}.){
    float a=fract(part)*71.;
    p+=vec3(.073*cos(clock*1.26+a),.093*sin(.83*clock+a*2.),.056*sin(clock+a));
    pigment*=.57+.43*sin(a+clock*2.94);
    id=${FIREFLY}.;
  }
`;
const lamps=`
  uniform sampler2D painting;
  uniform float painted;
  ${velvet}
`;
const surface=`
  vec3 p=local;
  float tag=floor(id+.5);
  float dusk=.38+.62*night;
  float magic=progress+.42*abs(ring);
  float dx=p.x-foot.x;
  vec3 mist=mix(vec3(.302,.438,.737),vec3(.093,.104,.352),night);
  vec3 flame=vec3(1.35,.392,.051);
  if(tag==${SKY}.){
    vec3 dir=normalize(p);
    vec2 uv=vec2(.51+.43*atan(dir.x,-dir.z),.46+.78*asin(clamp(dir.y,-1.,1.)));
    vec2 border=smoothstep(vec2(0.),vec2(.12),min(uv,1.-uv));
    vec3 art=texture2D(painting,clamp(uv,.001,.999)).rgb;
    c=mix(mist,vec3(.018,.034,.185),smoothstep(.04,.8,dir.y));
    c=mix(c,art*mix(vec3(.74,.93,1.13),vec3(.32,.395,.83),night),.78*painted*border.x*border.y);
    vec3 toMoon=dir-normalize(vec3(-.147,.333,-1.));
    float d=length(toMoon);
    c+=vec3(.43,.65,1.)*(.64*(1.-smoothstep(.056,.343,d))+.23*(1.-smoothstep(.09,.74,d)));
    c=mix(c,mix(vec3(1.45,1.12,.66),vec3(1.11,1.31,1.56),night),1.-smoothstep(.081,.085,d));
  }else{
    float dapple=.5+.5*sin(7.4*p.x+4.8*p.y+2.*p.z+1.35*sin(12.*p.z+4.*p.y+.42*clock));
    float pool=.36+.63*dapple;
    if(tag==${COROLLA}.){
      // A cool luminous rim and a warmer wash through the fabric.
      float veins=texture(growth,p*vec3(8.,.8,8.)).r;
      c=pigment*(.56+.32*key+.26*dapple+.21*veins+.33*rim);
      c+=vec3(.109,.156,.392)*(.24+.8*rim+.32*magic);
      c+=vec3(.126,.066,.034)*smoothstep(.18,.62,pigment.r);
    }else if(tag==${POLLEN}. || tag==${FIREFLY}.){
      c=pigment*(1.59+magic*1.1);
    }else if(tag==${DEW}.){
      c=pigment*(.72+1.76*rim)+vec3(.24,.54,.62)*pow(key,9.);
    }else if(tag==${BLADE}.){
      c*=.65+.53*pool;
      c+=pigment*vec3(.12,.39,.43)*(.51+rim);
    }else if(tag==${MOSS}.){
      c=turf(p,n,pool,rim)*vec3(.53,.93,1.12)*pigment.r;
      c*=mix(vec3(1.),vec3(.58,.67,.84),night);
      c+=vec3(.003,.019,.038)*dusk;
    }else if(tag==${STONE}.){
      c=granite(p,n,.15+.65*key,pool,pigment.g)*pigment.r*vec3(.55,.58,.87);
    }else if(tag==${POOL}.){
      // Ripple the reflection of each bank's main light across the pond.
      vec2 q=p.xz;
      float wave=sin(q.y*66.+2.1*clock+sin(q.x*18.+clock))+.64*sin(q.x*19.+q.y*113.-clock*2.7);
      float splash=length(q-vec2(-.81,foot.y>.5?-1.3:-.512));
      float ringlet=sin(92.*splash-6.*clock+wave);
      float glint=smoothstep(.66,1.56,wave+.49*ringlet);
      float gold=1.-smoothstep(.01,.26,abs(p.x+.067*wave-(foot.y>.5?foot.x:-.54)));
      c=mix(vec3(.014,.082,.18),vec3(.064,.318,.442),.49+.19*wave);
      c+=vec3(.167,.415,.56)*glint+gold*flame*(.11+.44*glint);
      c+=vec3(.088,.287,.32)*smoothstep(.83,1.,ringlet)*(1.-smoothstep(.18,.81,splash));
    }else if(tag==${SPILL}.||tag==${FOAM}.){
      float thread=sin(217.*p.x+8.*p.z+sin(49.*p.x+clock));
      float stream=sin(33.*p.y+6.9*clock+1.2*thread);
      c=pigment*(.76+.19*thread+.18*stream)+vec3(.116,.216,.319);
    }else if(tag==${LILY}.){
      c=pigment*(.81+.41*key);
    }else if(tag==${BRASS}.||tag==${CLAPPER}.){
      c=pigment*(.73+.55*key+.48*abs(ring))+.38*rim+vec3(.38,.26,.122)*pow(key,9.);
    }else if(tag==${WINDOW}.||tag==${PANE}.){
      float on=tag==${PANE}.?1.:smoothstep(.08,.32,progress+.21-.19*sin(p.x*18.+p.z*11.));
      c=pigment*(.35+1.79*on+.21*magic+.074*sin(clock*3.+6.*p.x));
    }else if(tag==${SHELF}.){
      float grain=texture(growth,p*vec3(.7,3.,9.)).r;
      c*=.71+.51*grain+.071*cos(390.*p.z+sin(18.*p.x));
      c*=.45+.55*smoothstep(-.056,0.,p.y);
      if(foot.y>.5){
        float visitor=clamp(floor((-dx-.093)/.076+.5),0.,2.);
        vec2 feet=vec2(dx+.093+.076*visitor,1.33*(p.z-foot.z+.097));
        c*=.49+.51*smoothstep(.008,.034,length(feet));
      }
    }else if(tag==${BARK}.||tag==${OAK}.||tag==${SHINGLE}.||tag==${STUCCO}.){
      float fleck=texture(growth,vec3(4.7,1.5,4.7)*p).r;
      c*=.73+.23*dapple+.34*fleck;
      if(tag==${BARK}.)c*=.74+.2*sin(81.*p.x+43.*p.z+7.*fleck);
      if(tag==${SHINGLE}.)c+=pigment*(.47+.56*rim);
      if(tag==${STUCCO}.)c+=vec3(.39,.178,.053)*(.74+.24*magic);
    }
    float door=1.-smoothstep(.05,.34,length(vec3(dx,p.y-.104,p.z+(foot.y>.5?.072:.756))));
    c+=flame*(.51+.74*welcome)*door*door;
    vec3 centre=foot.y>.5?vec3(foot.x,.637,-.218):vec3(-.51,.231,-.638);
    float hearth=1.-smoothstep(.06,.48,length(p-centre));
    c+=flame*(.26+.14*magic)*hearth*hearth;
    float shaft=1.-smoothstep(.01,.356,abs(p.x+.49*p.y+.136*sin(6.*p.z+.22*clock)));
    c+=vec3(.064,.119,.211)*shaft*smoothstep(.51,2.64,-p.z);
    c=mix(c,mist,.86*smoothstep(.74,5.7,-p.z));
    if(tag!=${WINDOW}. && tag!=${PANE}. && tag!=${POLLEN}. && tag!=${FIREFLY}.){
      c*=mix(vec3(1.14,1.06,.96),vec3(.78,.84,1.06),night);
    }
  }
  c=mix(c,vec3(.58,.69,.71),veil);
`;

export function bluebellHollow(stage,interior,l,home,u,mask,test){
  const {x,w,bank,front}=aperture(stage,interior,l,home,mask,'hollow');
  const uniforms={...u,foot:{value:V(x,+home,l.sill)},progress:{value:0},ring:{value:0}};
  const material=options=>paint(uniforms,shared,sway,surface,options,shared+lamps);
  const inner=material(test),outer=material({});
  const g=new Clay(),dock=new Clay(),lip=new Clay();
  const foot=forebank(l,w,rimHeight,random(home?237:45),true);
  runnel(foot,l,home);lowFlowers(foot,l,w);
  foot.mesh(front,outer).name='Hollow foothold';
  pier(lip,x,0,l.sill);pier(dock,x,home?-.263:-.818,0);
  lip.mesh(front,outer).name='Hollow lip';
  dock.mesh(bank,inner).name='Hollow shelf';
  water(g,x,home);
  settlement(g,x,home);
  groveFlowers(g,home,x);
  sky(g);
  const essential=g.index.length;
  highCanopy(g,home);
  smallLights(g,home);
  const world=g.mesh(bank,inner);
  world.name=home?'Bluebell belfry':'Moonwater mill';
  const moving=new Clay();
  if(home)doorway(moving);else waterwheel(moving);
  const hinge=home?group(bank,x-.081,0,-.071):group(bank,-.532,.067,-.519);
  moving.mesh(hinge,inner).name=home?'Hollow door':'Mill wheel';
  let last=0,chime=-5;
  return (show,quality,s)=>{
    bank.visible=front.visible=show;
    if(!show)return;
    const village=s.world.villages[2],now=s.world.time;
    if(village.count!==last){last=village.count;chime=now}
    const age=now-chime;
    uniforms.progress.value=s.arrived/s.folk.length;
    uniforms.ring.value=Math.sin(age*10.4)*(1-ease(age/(s.phase==='celebrate'?2.84:1.37)));
    if(home)hinge.rotation.y=1.54*ease(s.door*2);
    else hinge.rotation.z=.71*s.world.rotor;
    world.geometry.setDrawRange(0,quality>.51?world.geometry.index.count:essential);
  };
}
