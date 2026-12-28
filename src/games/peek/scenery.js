import * as T from 'three';
import { ease, PALM, CORAL, SNOW, HOLLOW, WOOD, MOON, CLOUD } from './hunt.js';
import { spots } from './search.js';
import { shapes } from './shapes.js';
import { palmCay } from './palm.js';
import { coralGarden } from './coral.js';
import { seaVisitor, seaMotion } from './tide.js';
import { fireflyHollow } from './hollow.js';
import { toadstoolWood } from './wood.js';
import { mushroomValley } from './valley.js';
import { woodlandVisitor, woodlandMotion } from './woodland.js';
import { moonrise } from './moon.js';
import { cloudSea } from './cloud.js';
import { skyVisitor, skyMotion } from './sky.js';
import { snow } from './snow.js';
import { windowed } from './fracture.js';

// Rim, zenith, horizon, ground, shade, distant hills, sun.
export const paints=[
  [0x39ffe3,0x067bcf,0xfff1be,0xffd597,0xca834b,0x087c83,0xffef92],
  [0xa795ff,0x101054,0x763a87,0x154267,0x10183d,0x201548,0xadeeff],
  [0x8abfff,0x080b36,0x614891,0xafaac8,0x66608c,0x474472,0x46d7ef],
  [0xffdd45,0x319ddb,0xfff6cf,0x9ad55a,0x3c914f,0x338868,0xffec84],
  [0xff99da,0x755bd0,0xffaf99,0xffdde5,0xe68ebc,0xbc79b8,0xffea94],
  [0xaeedff,0x3986b9,0xffe1d0,0xe5faff,0x8abed6,0x557891,0xfffbda],
  [0xc0ff68,0x185782,0xffc792,0x72b562,0x2f7048,0x134961,0xffecaa],
  [0xff924b,0xb63877,0xffcd75,0xf99947,0xb9473c,0xa53750,0xfff59a],
  [0x28dcff,0x35e9ef,0x05599c,0x21afbf,0x105c9a,0x073673,0xaaffff],
  [0xffc270,0x4238ae,0xffb982,0x6cb193,0x386480,0x3b5283,0xffec97]
];
const Y=-.345;
const tau=2*Math.PI;

// Build small, immutable sheets of vertex-colour geometry. No loaders or
// per-prop uniforms. Only the selected sheet is attached to the draw mesh.
export function scenery(id) {
  const art=shapes(),{lathe,post,ball,box,part,geometry}=art,palette=paints[id];
  let seed=711+id*173;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const spot=(x,z,w,d)=>lathe(palette[4],x,Y+.002,z,w,.002,d,0,[[0,1],[1,0]],16);
  function cloud(x,y,z,s){
    for(let j=-2;j<=2;j++)lathe(id===CLOUD?0xe0b4e0:0xfff8e8,x+j*s*.45,y,z,
      s*.73,s*(.78-.17*Math.abs(j)),s*.74);
  }
  function pine(x,y,z,s){
    post(0x70423c,x,y,z,.06*s,s*.68);
    const leaves=id===HOLLOW?[0x131446,0x173869,0x21528a]:[0x103e52,0x096262,0x189279];
    for(let i=0;i<3;i++){
      const r=(.34-i*.066)*s;
      post(leaves[i],x,y+s*(.21+.23*i),z,r,.54*s,0);
      if(id===5)post(0xeaffff,x,y+s*(.32+.23*i),z,r*.86,.44*s,0);
    }
  }
  function tower(x,y,z,s){
    post(0xeec6a1,x,y,z,.115*s,.49*s,.1*s,12);
    post(0x634faf,x,y+.46*s,z,.16*s,.32*s,0,12);
    post(0xffb22e,x,y+.73*s,z,.012*s,.12*s);
    ball(0xffdd69,x,y+.85*s,z,.027*s);
    for(const i of [0,1,2])lathe(0xffcf5c,x,y+(.1+i*.13)*s,z+.107*s,.021*s,.048*s,.01*s);
  }
  function blossom(x,y,z,s){
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      lathe(j%2?0xffc21a:0xffe347,x-s*.118*Math.sin(a),y+s*.118*Math.cos(a),z,
        .038*s,.079*s,.022*s,a);
    }
    lathe(0x8c4721,x,y,z+.021*s,.089*s,.089*s,.038*s);
    for(let i=0;i<9;i++)ball(0xe59732,x+.057*s*Math.sin(i*.698),y+.057*s*Math.cos(i*.698),z+.05*s,.008*s);
  }

  // Turn around inside and there is still scenery all the way to the skyline.
  for(let i=0;id!==WOOD && i<19;i++){
    const a=i*tau/19,d=2+random()*3.8,x=Math.sin(a)*d,z=Math.cos(a)*d,s=.45+random()*1.24;
    if(id===PALM)cloud(x,1.35+random()*1.6,z,s*.32);
    if(id===CLOUD){
      // Keep the drifting fleece silhouetted against clear sky.
      const height=Y+random()*1.9;
      if(z>0 || Math.abs(x)>s+.36*d)cloud(x,height,z,s*.53);
    }
    if(id===MOON || id===7)post(palette[4],x,Y,z,.48*s,s*(id===7?1.1:.25),.19*s,7);
    if(id===HOLLOW || id===SNOW)pine(x,Y,z,1.2*s);
    if(id===3)blossom(x,Y+.1,z,.92*s);
    if(id===9 && i%2)pine(x,Y,z,s);
  }
  if(id===9){
    for(let j=-4;j<=4;j++) tower(j*.72-1.1,Y,-5.1+Math.cos(j),3.2-Math.abs(j)*.46);
  }
  const scatter=id===HOLLOW || id===CLOUD || id===WOOD?0:45;
  for(let i=0;i<scatter;i++){
    const a=random()*tau,d=.43+random()*1.55,x=d*Math.sin(a),z=d*Math.cos(a);
    if(id===0 && d>1.03)continue;
    const r=.009+random()*.027;
    if(id===CORAL)ball(0x96fcff,x,Y+random()*1.55,z,r*.36);
    else lathe(i%3?palette[4]:0xffefc3,x,Y+r*.3,z,r*1.6,r*.75,r);
    if(id===3){
      ball(i%2?0xff95ba:0xfffbdf,x,Y+r*1.7,z,r);
      ball(0xffc639,x,Y+r*2.3,z+.008,r*.54);
    }
  }
  // Former hiding props are landmarks behind the play area.
  const z=-1.52;
  const temporary=id===3 || id===7 || id===9;
  if(temporary || id===SNOW)spot(.01,z,.24,.126);
  if(id===PALM){
    palmCay(art,spots,spot);
  } else if(id===HOLLOW){
    fireflyHollow(art,spots);
  } else if(id===MOON){
    moonrise(art,spots,spot);
  } else if(id===3){
    post(0x42933b,0,Y,z,.049,.51,.027);
    for(const s of [-1,1])lathe(0x379644,s*.048,Y+.17,z,.055,.13,.047,-s*.51);
    blossom(0,Y+.5,z,1);
  } else if(id===CLOUD){
    cloudSea(art,spots,cloud);
  } else if(id===SNOW){
    snow({lathe,ball,post,box,part,spot,pine},spots);
  } else if(id===WOOD){
    toadstoolWood(art,spots);
  } else if(id===7){
    lathe(0x2d9772,0,Y+.178,z,.104,.27,.079);
    for(const s of [-1,1]){
      lathe(0x218462,.105*s,Y+.184,z,.094,.041,.051,s*.45);
      lathe(0x309b69,.161*s,Y+.259+.04*s,z,.043,.11,.042);
      ball(0xfd7181,s*.161,Y+.372+.04*s,z,.036);
    }
    for(let j=0;j<7;j++)ball(0xffdf97,.036*Math.sin(j*2),Y+.055*j,z+.076,.006);
  } else if(id===CORAL){
    coralGarden(art,spots);
  } else tower(0,Y,z,.91);
  if(id!==WOOD)for(const {x,z} of spots)spot(x,z,.11,.097);
  if(temporary){
    // Simple, shared search props for the remaining worlds.
    spots.forEach(({x,z},i)=>{
      part(i+1);
      if(i===0){
        for(let j=-3;j<=3;j++){
          const a=j*.265;
          lathe(j%2?0xfa7254:0xffb479,x+.057*Math.sin(a),Y+.068+.11*Math.cos(a),z,
            .026,.118,.043,-a*.68);
        }
        ball(0xffefd1,x,Y+.044,z+.041,.041);
      }else if(i===1){
        post(0xb16437,x,Y,z,.086,.284,.086,13);
        for(const y of [.038,.241])post(0x544665,x,Y+y,z,.092,.027);
        post(0xffb35d,x,Y+.282,z,.091,.014);
      }else{
        for(let j=-1;j<=1;j++)lathe(j?palette[5]:palette[4],x+.05*j,Y+.125,z,
          .057,j?.132:.177,.08,-.17*j);
      }
    });
    // A round visiting bird somersaults past.
    part(4);
    ball(0xffcd46,0,0,0,.128);
    lathe(0xfff2ce,0,-.042,.067,.096,.079,.062);
    for(const s of [-1,1]){
      lathe(0xe55936,s*.134,.012,0,.045,.084,.04,-s*.63);
      ball(0x211634,s*.046,.025,.116,.017);
      ball(0xffffff,s*.046-.004,.03,.13,.005);
    }
    lathe(0xff693f,0,-.009,.142,.037,.019,.027);
  }
  // Only the very end of one folded ear can be seen, even from behind.
  part(6);
  lathe(0xcb794a,0,0,0,.026,.05,.013,-.38);
  lathe(0xffce92,0,.002,.003,.024,.048,.013,-.38);
  lathe(0xf39087,0,0,.009,.016,.042,.01,-.38);
  return geometry();
}

// A single painted panorama shader, with the ground projected onto a
// horizontal plane. Parallax belongs to the island, props and near ripples.
export function landscape(parent) {
  const u={time:{value:0},theme:{value:0}};
  for(const key of ['topSky','horizon','sand','shade','hill','sun'])u[key]={value:new T.Color()};
  const dome=new T.Mesh(new T.SphereGeometry(14,36,24),windowed(new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 p,eye;
      void main(){
        eye=transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p,eye;
      uniform vec3 topSky,horizon,sand,shade,hill,sun;
      uniform float theme,time;
      float grain(vec2 xy){return fract(52.982*fract(dot(xy,vec2(.06711,.00584))));}
      void main(){
        vec3 dir=normalize(p-eye);
        float y=dir.y;
        float x=atan(dir.x,-dir.z);
        vec3 col=mix(horizon,topSky,smoothstep(-.08,.83,y));
        float disc=length(dir-normalize(vec3(-.55,.37,-1.)));
        col+=sun*.26*pow(max(0.,1.-disc),6.);
        if(theme!=8.)col=mix(col,sun,1.-smoothstep(.117,.121,disc));
        if(theme==2. && disc<.114){
          float land=sin(x*63.+y*44.)+.57*sin(81.*y-24.*x);
          col=mix(vec3(.025,.39,1.),vec3(.18,.85,.49),smoothstep(.08,.21,land));
          float clouds=sin(107.*y+sin(24.*x)+.8*sin(67.*x+time*.31));
          col=mix(col,vec3(.93,1.,1.),.81*smoothstep(.62,.96,clouds));
          col=mix(col,sun,smoothstep(.093,.114,disc));
        }
        if(theme==1. || theme==2. || theme==9.){
          vec2 st=vec2(x,y)*68.;
          float k=grain(floor(st));
          if(k>.91 && disc>.125) col+=vec3(.86,.91,1.)*(1.-smoothstep(.025,.098,length(fract(st)-.5)))*(.7+.3*sin(k*68.+time*2.));
        }
        for(int i=0;i<3;i++){
          float f=float(i);
          float ridges=.074*sin(7.*x+theme+f*3.)+.034*sin(x*22.-f*5.)+.019*cos(x*43.+theme);
          float band=(.124-.047*f+ridges)*(theme==0. ? .52 : 1.);
          if(y<band)col=mix(horizon,hill,.25+.26*f);
        }
        if(y<0. && eye.y>-.345){
          vec2 q=eye.xz+dir.xz*((-.345-eye.y)/y);
          float r=length(q);
          float stripe=sin(q.y*11.+2.4*sin(3.*q.x))*.5+.5;
          vec3 ground=mix(sand,shade,.11*stripe+.19*smoothstep(.4,3.,r));
          float coast=1.17+.042*sin(8.*q.x+2.*q.y)+.029*sin(14.*q.y+time);
          if(theme==0. && r>coast){
            float ripple=sin(26.*q.y+2.*sin(6.*q.x+time)+time*1.7);
            ground=mix(vec3(.019,.84,.68),vec3(.015,.25,.68),smoothstep(1.,7.,r));
            ground+=.36*smoothstep(.93,1.,ripple)*max(0.,sin(q.x*14.-time));
            float foam=1.-smoothstep(.01,.08+.022*ripple,r-coast);
            ground=mix(ground,vec3(.93,1.,.94),foam*.91);
          }
          if(theme==1.){
            // Moonlight on the pond fades onto the near bank.
            float ripple=sin(37.*q.y+sin(15.*q.x+time)+time*1.7);
            float band=1.-smoothstep(.0,.74,abs(q.x-.55*q.y+.074*ripple));
            vec3 water=mix(vec3(.014,.024,.112),vec3(.033,.24,.31),.47+.18*ripple);
            water+=vec3(.23,.58,.75)*band*smoothstep(.79,1.,ripple);
            ground=mix(ground,water,smoothstep(.44,.61,r));
          }
          if(theme==8.)ground+=.14*pow(stripe,3.);
          col=mix(ground,col,smoothstep(6.,16.,r));
        }
        if(theme==8.){
          float ray=dir.x-.36*y;
          float shafts=.5+.5*cos(ray*25.+sin(9.*ray+time*.51));
          col+=vec3(.07,.26,.22)*pow(shafts,5.)*smoothstep(-.28,.7,y);
          col+=vec3(.16,.32,.24)*smoothstep(.74,1.,y);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })));
  dome.renderOrder=-50;
  const surround={value:false},moves={value:new T.Vector3()};
  let valley;
  const cache=new Map();
  function get(i){
    if(!cache.has(i)){
      cache.set(i,scenery(i));
      if(i===WOOD)valley=mushroomValley(parent,u.time,moves,surround);
    }
    return cache.get(i);
  }
  const ear={value:new T.Vector3()},visitor={value:new T.Vector4()},trick={value:new T.Vector4()};
  const props=new T.Mesh(get(0),windowed(new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms:{surround,moves,ear,visitor,trick,time:u.time,theme:u.theme},
    vertexShader:`
      varying vec3 ink;
      varying float z;
      uniform float theme,time;
      uniform vec3 moves,ear;
      uniform vec4 visitor,trick;
      mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      attribute float coverId;
      void main(){
        vec3 p=position;
        ink=color;
        if(coverId>=1. && coverId<=3.){
          float s=coverId-2.,u=moves[int(coverId)-1];
          vec3 pivot=vec3(s*.225,-.195,-.215);
          if(theme==6.){
            // The light on the lip comes from the upper right. Let moss
            // bounce cool light into the bases of the three covers.
            vec3 v=p-pivot;
            float sun=smoothstep(-.13,.135,v.x+.54*v.y-.43*v.z);
            ink*=mix(vec3(.58,.62,.78),vec3(1.43,1.23,1.),sun);
            ink*=.69+.31*smoothstep(-.15,-.02,v.y);
            ink+=vec3(.08,.044,.009)*smoothstep(.077,.108,v.x);
          }
          p-=pivot;
          p.xy=turn(u*(s==0.?.29:-s*1.56))*p.xy;
          p*=1.-smoothstep(.44,1.,u);
          p+=pivot+vec3(s*.29*u,(s==0.?.34*u:0.)+.07*sin(u*3.14159),-.14*u);
        }else if(coverId==6.){
          p=ear.y< -1.?vec3(0.):p+ear;
        }else if(theme==0. || theme==8.){
          ${seaMotion}
        }else if(theme==1.){
          ${woodlandMotion}
        }else if(theme==2. || theme==4.){
          ${skyMotion}
        }else if(coverId==4.){
          p.xy=turn(visitor.w)*p.xy;
          p+=visitor.xyz;
        }else if(coverId==5.){
          vec3 centre=vec3(0.,.338,-1.37);
          p-=centre;
          p.xy=turn(visitor.w)*p.xy;
          p+=centre+visitor.xyz;
        }
        if(theme==8.){
          if(coverId==1.)p.x+=.008*sin(3.*time+31.*p.z)*smoothstep(-.24,-.06,p.y);
          ink*=.94+.12*sin(14.*p.x+6.*p.z+time)*sin(11.*p.z-time);
        }
        z=p.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform bool surround;
      varying vec3 ink;
      varying float z;
      void main(){
        if(!surround && z>0.)discard;
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`
  })));
  parent.add(dome,props);
  let current=-1;
  function show(i,t,inside,visit,age,hidden){
    u.time.value=t;surround.value=inside;
    moves.value.fromArray(visit.moves);
    if(hidden<0)ear.value.set(0,-20,0);
    else {
      const p=spots[hidden];
      // Clear the pineapple leaves and the highest anemone tentacle.
      const high=(i===PALM && hidden===2) || (i===CORAL && hidden===0);
      // The taller fiddlehead curls to the left of the push target.
      if(i===HOLLOW && hidden===2)ear.value.set(p.x-.055,-.066,p.z-.022);
      // Nest the ear between the berries and the arch, or beside the acorn stem.
      else if(i===WOOD && hidden===2)ear.value.set(p.x,-.095,p.z+.012);
      else if(i===WOOD && hidden===0)ear.value.set(p.x-.032,-.05,p.z-.022);
      else ear.value.set(p.x+.019,p.y+(high?.182:.147),p.z-.022);
    }
    const v=visit.variant,sign=v===1?-1:1;
    if(i===PALM || i===CORAL){
      seaVisitor(i,age,v,visitor.value,trick.value);
    }else if(i===HOLLOW){
      woodlandVisitor(age,v,visitor.value,trick.value);
    }else if(i===MOON || i===CLOUD){
      skyVisitor(i,age,v,visitor.value,trick.value);
    }else if(i===SNOW){
      // A shudder, a sneeze, then a soft bouncing landing. Sometimes
      // the head makes a complete turn, sometimes a little double hop.
      const beat=age%5.4-.83;
      const jump=ease(beat/.91),arc=4*jump*(1-jump);
      const bounce=Math.sin(Math.PI*ease((beat-.91)/.36));
      const wind=ease((beat+.56)/.46)*(1-ease(beat/.11));
      visitor.value.set(sign*.116*arc+.017*wind*Math.sin(32*age),
        (.29+v*.078)*arc-.047*wind+.066*bounce,0,
        sign*((v===2?tau*jump:.57*arc)+.12*wind+.09*bounce));
    }else if(i!==WOOD){
      const k=(age%4.2)/4.2;
      visitor.value.set(sign*1.1*Math.sin(tau*k),.22+.11*Math.sin(tau*k*(2+v)),-.93,sign*tau*ease((k-.26)/.42));
    }
    if(i!==current){
      current=i;props.geometry=get(i);u.theme.value=i;
      // Wood has no distant props in this batch to bound the cover animation.
      props.frustumCulled=i!==WOOD;
      ['topSky','horizon','sand','shade','hill','sun'].forEach((k,j)=>u[k].value.setHex(paints[i][j+1]));
    }
    dome.visible=i!==WOOD;
    valley?.show(i===WOOD,inside);
    windowed(dome.material,inside);windowed(props.material,inside);
  }
  return {show,prepare:get,dispose(){
    for(const g of cache.values())if(g!==props.geometry)g.dispose();
    cache.clear();
  }};
}
