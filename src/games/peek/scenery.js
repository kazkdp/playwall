import * as T from 'three';
import { HILL, MESA, KEEP, PALM, CORAL, SNOW, HOLLOW, WOOD, MOON, CLOUD } from './hunt.js';
import { spots } from './search.js';
import { shapes } from './shapes.js';
import { palmCay } from './palm.js';
import { coralGarden } from './coral.js';
import { vista } from './vista.js';
import { landscapeKit, weatherMap } from './terrain.js';
import { fireflyHollow } from './hollow.js';
import { toadstoolWood } from './wood.js';
import { mushroomValley } from './valley.js';
import { hillCovers, mesaCovers, keepCovers } from './treasures.js';
import { moonrise } from './moon.js';
import { cloudSea } from './cloud.js';
import { skyWorld } from './sky.js';
import { snow } from './snow.js';
import { windowed } from './fracture.js';

// Only these three handles and the little ear share the reach shader.
const covers=[palmCay,fireflyHollow,moonrise,hillCovers,cloudSea,snow,toadstoolWood,mesaCovers,coralGarden,keepCovers];
export function scenery(id) {
  const art=shapes(),{part,lathe,geometry}=art;
  covers[id](art,spots);
  // Only the very end of one folded ear can be seen, even from behind.
  part(6);
  lathe(0xcb794a,0,0,0,.026,.05,.013,-.38);
  lathe(0xffce92,0,.002,.003,.024,.048,.013,-.38);
  lathe(0xf39087,0,0,.009,.016,.042,.01,-.38);
  return geometry();
}

export function landscape(parent) {
  const u={time:{value:0},theme:{value:0}};
  const surround={value:false},moves={value:new T.Vector3()};
  const backdrops=new Map();
  const weather=weatherMap(landscapeKit(1227).random);
  let active;
  const cache=new Map();
  function get(i){
    if(!cache.has(i)){
      cache.set(i,scenery(i));
      if(i===WOOD)backdrops.set(i,mushroomValley(parent,u.time,moves,surround));
      else if(i===CLOUD || i===MOON)backdrops.set(i,skyWorld(parent,u.time,moves,surround,i));
      else backdrops.set(i,vista(parent,u.time,moves,surround,i,weather));
    }
    return cache.get(i);
  }
  const ear={value:new T.Vector3()};
  const props=new T.Mesh(get(0),windowed(new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms:{surround,moves,ear,time:u.time,theme:u.theme},
    vertexShader:`
      varying vec3 ink;
      varying float z;
      uniform float theme,time;
      uniform vec3 moves,ear;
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
          if(theme!=6.){
            float light=smoothstep(-.135,.14,pivot.x-p.x+.62*(p.y-pivot.y));
            vec3 sun=(theme==2. || theme==8. || theme==1. || theme==5.)?vec3(.96,1.18,1.49):vec3(1.36,1.15,.95);
            ink*=mix(vec3(.56,.53,.81),sun,light);
            ink+=vec3(.046,.04,.071)*smoothstep(.064,.102,pivot.x-p.x);
          }
          p-=pivot;
          p.xy=turn(u*(s==0.?.29:-s*1.56))*p.xy;
          p*=1.-smoothstep(.44,1.,u);
          p+=pivot+vec3(s*.29*u,(s==0.?.34*u:0.)+.07*sin(u*3.14159),-.14*u);
        }else if(coverId==6.){
          p=ear.y< -1.?vec3(0.):p+ear;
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
  props.frustumCulled=false;
  parent.add(props);
  let current=-1;
  function show(i,t,inside,visit,hidden){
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
      // Keep the tapered nose and the balloon crown clear of the clue.
      else if(i===MOON && hidden===1)ear.value.set(p.x-.02,-.034,p.z-.016);
      else if(i===CLOUD && hidden===0)ear.value.set(p.x+.02,-.034,p.z-.016);
      else if(i===SNOW && hidden===0)ear.value.set(p.x+.01,-.022,p.z-.016);
      else if(i===HILL && hidden===2)ear.value.set(p.x-.023,-.066,p.z-.005);
      else if(i===MESA && hidden===0)ear.value.set(p.x+.016,-.065,p.z-.013);
      else if(i===KEEP && hidden===2)ear.value.set(p.x+.019,-.079,p.z-.02);
      else if(i===SNOW && hidden===1)ear.value.set(p.x-.01,-.036,p.z-.016);
      else if(i===HILL && hidden===1)ear.value.set(p.x+.028,-.031,p.z-.02);
      else if(i===MESA && hidden===1)ear.value.set(p.x-.039,-.038,p.z-.02);
      else if(i===KEEP && hidden===1)ear.value.set(p.x+.021,-.028,p.z-.02);
      else ear.value.set(p.x+.019,p.y+(high?.182:.147),p.z-.022);
    }
    if(i!==current){
      current=i;props.geometry=get(i);u.theme.value=i;
      active?.show(false,inside);
      active=backdrops.get(i);
    }
    active?.show(true,inside);
    windowed(props.material,inside);
  }
  return {show,prepare:get,dispose(){
    for(const g of cache.values())if(g!==props.geometry)g.dispose();
    cache.clear();
  }};
}
