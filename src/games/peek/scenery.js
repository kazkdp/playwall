import * as T from 'three';
import { PALM, WOOD, MOON, CLOUD, CORAL, HOLLOW, SNOW } from './themes.js';
import { arrangements, floor, material } from './nooks.js';
import { terrain, foreground, jobs } from './prepare.js';
import { vista } from './vista.js';
import { geometry, landscapeKit, weatherMap, weatherPixels } from './terrain.js';
import { mushroomValley } from './valley.js';
import { skyWorld } from './sky.js';
import { windowed } from './fracture.js';

export function scenery(id,layout=0){
  return geometry(foreground(id,layout),'coverId');
}
export function landscape(parent) {
  const time={value:0},surround={value:false},moves={value:new T.Vector3()};
  const centres={value:[new T.Vector3(),new T.Vector3(),new T.Vector3()]};
  const tint={value:new T.Vector3()};
  const cool={value:0},decoy={value:-1};
  const substances={value:new T.Vector3()},flex={value:new T.Vector3()};
  const weather=weatherMap(weatherPixels(landscapeKit(1227).random));
  const worlds=arrangements.map(()=>({layouts:[]}));
  let active,worker,pending,started=false,disposed=false;
  function backdrop(i,data){
    return i===WOOD?mushroomValley(parent,time,moves,surround,data)
      :i===CLOUD || i===MOON?skyWorld(parent,time,moves,surround,data,i)
      :vista(parent,time,moves,surround,data,i,weather);
  }
  function prepare(i,layout,data){
    const world=worlds[i];
    if(layout===undefined)world.back??=backdrop(i,data??terrain(i));
    else world.layouts[layout]??=data?geometry(data,'coverId'):scenery(i,layout);
  }
  function stop(){
    worker?.terminate();
    worker=null;
  }
  // PlayWall polls ready during its first shader pass. The second pass
  // then sees all three environment systems and their actual textures.
  function warm(layouts){
    if(!started && !disposed){
      started=true;
      const first=layouts.slice();
      pending=jobs(first);
      try{
        worker=new Worker(new URL('./scenery.worker.js',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>{
          if(!worker || disposed)return;
          if(!data){stop();pending=null;return;}
          prepare(data.id,data.layout,data.data);
        };
        worker.onerror=worker.onmessageerror=stop;
        worker.postMessage(first);
      }catch{stop();}
    }
    if(!worker && pending){
      // A restricted browser can still warm one piece per loading frame.
      const {value,done}=pending.next();
      if(done)pending=null;
      else prepare(value.id,value.layout);
    }
    // Later layouts need no new shaders. Let the worker finish those while
    // Pip says hello. The synchronous fallback completes during prewarm.
    return !pending || (!!worker && worlds.every((w,i)=>w.back && w.layouts[layouts[i]]));
  }
  // Three includes the presence of position in the program key, even
  // before a real layout is attached to this hidden foreground mesh.
  const empty=new T.BufferGeometry();
  empty.setAttribute('position',new T.BufferAttribute(new Float32Array(0),3));
  const props=new T.Mesh(empty,windowed(new T.ShaderMaterial({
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
  props.visible=props.frustumCulled=false;
  parent.add(props);
  function show(i,t,inside,visit){
    time.value=t;surround.value=inside;
    moves.value.fromArray(visit.moves);
    if(visit.flex)flex.value.fromArray(visit.flex);
    else flex.value.setScalar(0);
    decoy.value=visit.decoy??-1;
    const world=worlds[i],layout=visit.layout??0;
    // Also works if the host timed out during loading or skipped prewarm.
    if(!world.back)prepare(i);
    if(!world.layouts[layout])prepare(i,layout);
    if(active!==world || props.geometry!==world.layouts[layout]){
      active?.back.show(false,inside);
      active=world;
      props.geometry=world.layouts[layout];
      props.visible=true;
      // Palm Cay's shoreline and foreground share depth along the waterline.
      // Keep the previous terrain-first order independent of worker timing.
      props.renderOrder=i===PALM?.5:0;
      world.back.arrange(arrangements[i][layout]);
      cool.value=i===HOLLOW?.86:i===CORAL || i===MOON || i===SNOW?.53:0;
      arrangements[i][layout].forEach((p,j)=>{
        centres.value[j].set(p.x,floor,p.z);
        substances.value.setComponent(j,material(p.style));
      });
    }
    const warmth=(visit.variant??1)-1;
    tint.value.set(1+.094*warmth,1+.025*warmth,1-.105*warmth);
    active.back.show(true,inside,tint.value);
    windowed(props.material,inside);
  }
  return {show,warm,dispose(){
    disposed=true;
    stop();
    pending=null;
    // The host disposes the currently mounted geometry with its mesh.
    for(const world of worlds){
      for(const g of world.layouts)if(g && g!==props.geometry)g.dispose();
      world.layouts.length=0;
    }
  }};
}
