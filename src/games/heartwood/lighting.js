// Window light is authored in wall metres. Use one field for the receiving leaf,
// foliage and airborne petals. Keep the SDK lights and environment on PBR materials.
import { Vector2, Vector3 } from 'three';

// Same wall-local direction for leaf faces, reeds and flowers.
export const SUN_DIRECTION='vec3(-.58,.716,.388)';

// A slow moving gap in the upper foliage. Sample on vertices, never per eye.
export const CANOPY_LIGHT = /* glsl */ `
  float sunPatch(vec3 p,float wind) {
    vec2 q=p.xy+p.z*vec2(.47,-.71);
    float gap=sin(11.*q.x-8.*q.y+.58*wind)+.66*cos(23.*q.y+9.*q.x);
    return smoothstep(-.82,1.16,gap);
  }
`;

export const WINDOW_LIGHT = /* glsl */ `
  ${CANOPY_LIGHT}
  uniform vec2 wallSize;
  uniform float time, wind, sunlight;
  uniform vec3 fireflyL, fireflyR;
  vec3 windowLight(vec3 p) {
    float side=smoothstep(-.32,.34,p.x/wallSize.x);
    float patchLight=sunPatch(p,wind);
    vec3 gold=vec3(1.03,.87,.59)+vec3(.59,.42,.15)*(patchLight+sunlight*.46);
    vec3 pool=vec3(.63,.84,1.08)+vec3(.34,.27,.12)*patchLight;
    vec3 d=p-(p.x<0. ? fireflyL : fireflyR);
    return mix(gold,pool,side)+vec3(.58,.35,.075)*max(0.,1.-dot(d,d)*42.);
  }
  // Heartwood: the tree's own light. Its slow breath near the trunk, and each
  // burst as a shell of light racing out from the heart through the leaves
  // (tree/pulse.js keeps WAVE_SPEED and BURST_LIFE in step).
  uniform vec3 treeHeart, afterglow;
  uniform vec4 bursts[3];
  vec3 treeLight(vec3 p) {
    float r=distance(p,treeHeart);
    vec3 l=afterglow*.22*exp(-r*.9);
    for(int i=0;i<3;i++) {
      float age=time-bursts[i].w;
      if(age<0. || age>7.) continue;
      float front=age*1.7;
      float band=exp(-pow((r-front)/.38,2.));
      float wake=step(r,front)*exp(-(front-r)*1.1)*.3;
      l+=bursts[i].rgb*(band*1.25+wake)*exp(-age*.42)*min(1.,age*5.);
    }
    return l;
  }
  // Leaves glow when the light is behind them: the tree's light, and the
  // bright room above when the player looks up into the canopy.
  vec3 throughLeaf(vec3 p, vec3 eye, vec3 lit) {
    vec3 look=normalize(p-eye);
    float behind=max(0.,dot(look,normalize(treeHeart-p)));
    float up=max(0.,look.y);
    return lit*behind*behind*.9+vec3(.30,.52,.09)*up*up*.55;
  }
`;

export function createLighting(w,h,sunlight,plant) {
  const params = {
    wallSize:{value:new Vector2(w,h)}, time:{value:0}, wind:{value:0}, sunlight,
    fireflyL:{value:new Vector3(0,0,10)}, fireflyR:{value:new Vector3(0,0,10)},
    heartCentre:{value:plant.heart}, leafScale:{value:plant.scale}, impactAge:{value:-1},
    nectarLight:{value:new Vector3()},
  };
  return {params};
}

// Two neighbouring arrivals may overlap. Keep the roaming light on
// vertices. The eight individual paths still shade their own fine cores.
export const ORCHARD_SPILL = /* glsl */ `
  uniform vec3 glowA,glowB,sourceA,sourceB,heartCentre,nectarLight;
  vec3 reflectedSap(vec3 p) {
    vec3 a=p-sourceA,b=p-sourceB,h=p-heartCentre;
    vec3 fall=max(vec3(0.),1.-vec3(dot(a,a),dot(b,b),dot(h,h))*vec3(45.,45.,17.));
    fall*=fall;
    return glowA*fall.x+glowB*fall.y+nectarLight*fall.z*.43;
  }
`;
