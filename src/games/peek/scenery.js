import * as T from 'three';
import { WOOD, MOON, CLOUD, CORAL, HOLLOW, SNOW } from './hunt.js';
import { nooks, floor } from './nooks.js';
import { planting } from './planting.js';
import { vista } from './vista.js';
import { landscapeKit, weatherMap } from './terrain.js';
import { mushroomValley } from './valley.js';
import { skyWorld } from './sky.js';
import { windowed } from './fracture.js';

export function scenery(id){
  return planting(id,nooks[id]);
}
export function landscape(parent) {
  const time={value:0},surround={value:false},moves={value:new T.Vector3()};
  const centres={value:[new T.Vector3(),new T.Vector3(),new T.Vector3()]};
  const cool={value:0};
  const weather=weatherMap(landscapeKit(1227).random);
  let active;
  const cache=new Map();
  function get(i){
    if(!cache.has(i)){
      const back=i===WOOD?mushroomValley(parent,time,moves,surround)
        :i===CLOUD || i===MOON?skyWorld(parent,time,moves,surround,i)
        :vista(parent,time,moves,surround,i,weather);
      cache.set(i,{back,geometry:scenery(i)});
    }
    return cache.get(i);
  }
  const props=new T.Mesh(get(0).geometry,windowed(new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms:{moves,centres,cool,weather:{value:weather}},
    vertexShader:`
      varying vec3 ink,local;
      uniform vec3 moves,centres[3];
      uniform float cool;
      attribute float coverId;
      void main(){
        local=position;
        vec3 p=position;
        if(coverId>.5){
          int i=int(coverId)-1;
          vec3 anchor=centres[i];
          float u=smoothstep(0.,1.,moves[i]);
          // Part the foliage at the root. Bank the centre piece down out
          // of the way so a neighbouring hiding place stays reachable.
          float side=abs(anchor.x)<.07?0.:sign(anchor.x);
          float a=u*(side==0.?-.46:-side*.87);
          p-=anchor;
          p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
          p+=anchor+u*vec3(.165*side,-.206+.194*abs(side),-.075);
        }
        ink=color*mix(vec3(1.06,1.,.94),vec3(.72,.86,1.18),cool);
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
    const world=get(i);
    if(active!==world){
      active?.back.show(false,inside);
      active=world;
      props.geometry=active.geometry;
      cool.value=i===HOLLOW?.86:i===CORAL || i===MOON || i===SNOW?.53:0;
      nooks[i].forEach((p,j)=>centres.value[j].set(p.x,floor,p.z));
    }
    active.back.show(true,inside);
    windowed(props.material,inside);
  }
  return {show,prepare:get,dispose(){
    for(const {geometry} of cache.values())if(geometry!==props.geometry)geometry.dispose();
    cache.clear();
  }};
}
