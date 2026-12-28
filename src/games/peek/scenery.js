import * as T from 'three';
import { WOOD, MOON, CLOUD, CORAL, HOLLOW, SNOW } from './hunt.js';
import { arrangements, floor, material } from './nooks.js';
import { planting } from './planting.js';
import { vista } from './vista.js';
import { landscapeKit, weatherMap } from './terrain.js';
import { mushroomValley } from './valley.js';
import { skyWorld } from './sky.js';
import { windowed } from './fracture.js';

export function scenery(id,layout=0){
  return planting(id,arrangements[id][layout],layout);
}
export function landscape(parent) {
  const time={value:0},surround={value:false},moves={value:new T.Vector3()};
  const centres={value:[new T.Vector3(),new T.Vector3(),new T.Vector3()]};
  const tint={value:new T.Vector3()};
  const cool={value:0},decoy={value:-1};
  const substances={value:new T.Vector3()},flex={value:new T.Vector3()};
  const weather=weatherMap(landscapeKit(1227).random);
  let active;
  const cache=new Map();
  function get(i,layout=0){
    if(!cache.has(i)){
      const back=i===WOOD?mushroomValley(parent,time,moves,surround)
        :i===CLOUD || i===MOON?skyWorld(parent,time,moves,surround,i)
        :vista(parent,time,moves,surround,i,weather);
      cache.set(i,{back});
    }
    const world=cache.get(i);
    if(world.layout!==layout){
      world.geometry?.dispose();
      world.geometry=scenery(i,layout);
      world.layout=layout;
      world.back.arrange(arrangements[i][layout]);
    }
    return world;
  }
  const props=new T.Mesh(get(0).geometry,windowed(new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms:{moves,centres,cool,tint,substances,flex,time,decoy,weather:{value:weather}},
    vertexShader:`
      varying vec3 ink,local;
      uniform vec3 moves,centres[3];
      uniform float cool;
      attribute float coverId;
      uniform vec3 substances,flex,tint;
      uniform float time,decoy;
      void main(){
        local=position;
        vec3 p=position;
        if(coverId>.5){
          int part=int(floor(coverId))-1;
          int i=part%3;
          vec3 anchor=centres[i];
          float raw=moves[i],u=smoothstep(0.,1.,raw),m=substances[i];
          float side=abs(anchor.x)<.07?0.:sign(anchor.x);
          float outward=side==0.?1.:side;
          p-=anchor;
          if(part>=3 && part<6){
            float seed=fract(coverId)*32.,flight=clamp((raw-.012*seed)*1.23,0.,1.);
            float turn=seed*2.4+flight*4.;
            vec3 origin=vec3(0.,.132,0.);
            vec3 chip=p-origin;
            chip.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*chip.xy;
            p=origin+chip*sin(flight*3.14159)*(m==2.?1.65:1.);
            p.x+=sin(seed*7.)*flight*.19;
            p.z+=.05*cos(seed*2.)*flight;
            p.y+=m==4.?flight*.32:(.12+.011*seed)*sin(flight*3.14)-flight*.15;
          }else{
            if(part>=6 && float(i)!=decoy)p=vec3(0.);
            float top=smoothstep(.0,.29,p.y);
            float force=max(u,flex[i]*(1.-u)*.11);
            float wind=.008*sin(time*1.43+position.x*8.+position.z*4.);
            if(m==0. || m==4.){
              // The upper blades travel furthest. Kelp has a delayed wave.
              float wave=m==4.?.021*sin(time*2.4-p.y*13.):wind;
              p.x+=top*(wave+outward*(m==4.?.16:.118)*force);
              p.y-=top*.058*force;
              p.z-=.06*force*top;
            }else if(m==1.){
              // Split the bank into curling wisps. The edges gather again,
              // leaving the high-five space open in the middle.
              float phase=time*.9+position.x*21.+p.y*9.;
              float split=sin(raw*3.14159);
              p.x+=outward*force*(.08+top*.072)+.051*split*sin(phase);
              p.y+=.009*sin(phase)+.072*split*cos(phase);
              p.z-=.07*force*top;
            }else if(m==2.){
              p.y*=1.-force*(.45+.16*sin(p.x*38.+p.z*17.));
              p.x+=.036*sign(p.x)*force;
            }
            float a=-outward*force*(m==3.?1.18:.64);
            if(m==3.)a-=outward*.11*sin(u*6.283);
            p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
            p+=force*vec3(.158*side,side==0.?-.18:-.009,-.078);
          }
          p+=anchor;
        }
        ink=color*tint*mix(vec3(1.06,1.,.94),vec3(.72,.86,1.18),cool);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 ink,local;
      uniform sampler2D weather;
      void main(){
        vec3 brush=texture2D(weather,local.xy*1.74+local.z*.74).rgb;
        vec3 paint=ink*(.78+.23*brush.r+.12*brush.g);
        gl_FragColor=vec4(paint,1.);
        #include <colorspace_fragment>
      }`
  })));
  props.frustumCulled=false;
  parent.add(props);
  function show(i,t,inside,visit){
    time.value=t;surround.value=inside;
    moves.value.fromArray(visit.moves);
    if(visit.flex)flex.value.fromArray(visit.flex);
    else flex.value.setScalar(0);
    decoy.value=visit.decoy??-1;
    const world=get(i,visit.layout);
    if(active!==world || props.geometry!==world.geometry){
      active?.back.show(false,inside);
      active=world;
      props.geometry=active.geometry;
      cool.value=i===HOLLOW?.86:i===CORAL || i===MOON || i===SNOW?.53:0;
      arrangements[i][world.layout].forEach((p,j)=>{
        centres.value[j].set(p.x,floor,p.z);
        substances.value.setComponent(j,material(p.style));
      });
    }
    const warmth=(visit.variant??1)-1;
    tint.value.set(1+.094*warmth,1+.025*warmth,1-.105*warmth);
    active.back.show(true,inside,tint.value);
    windowed(props.material,inside);
  }
  return {show,prepare:get,dispose(){
    for(const {geometry} of cache.values())if(geometry!==props.geometry)geometry.dispose();
    cache.clear();
  }};
}
