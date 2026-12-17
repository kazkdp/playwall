// Window light is authored in wall metres. Use one field for the carved wood,
// foliage and airborne petals. Keep the SDK lights and environment on PBR materials.
import { heartSeat } from './room-garden.js';
import { Color, Vector2, Vector3, Vector4 } from '@iwsdk/core';

// Same wall-local direction for leaf faces, oak ridges, flowers and slate.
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
`;

export function createLighting(w,h,sunlight) {
  const shelves = Array.from({length:3},()=>new Vector4(0,-10,0,0));
  const params = {
    wallSize:{value:new Vector2(w,h)}, time:{value:0}, wind:{value:0}, sunlight,
    fireflyL:{value:new Vector3(0,0,10)}, fireflyR:{value:new Vector3(0,0,10)},
    heartCentre:{value:new Vector3(...heartSeat(w,h))},
    nectarLight:{value:new Vector3()},
    rackBands:{value:shelves}, jewelTint:{value:new Color(0)}, jewelCount:{value:0},
  };
  function layout(tiers) {
    shelves.forEach((band,i)=>{
      const tier=tiers[i];
      if (!tier) return band.set(0,-10,0,0);
      band.set((tier.xMax+tier.xMin)*.5, tier.y-.114*tier.scale-.028,
        (tier.xMax-tier.xMin)*.5+tier.pad, .43-.085*tier.tier);
    });
  }

  function wood(material, offset = new Vector3()) {
    material.customProgramCacheKey = ()=>'potions-window-light';
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms,params,{woodOffset:{value:offset}});
      shader.vertexShader = WINDOW_LIGHT + `
        uniform vec3 woodOffset;
        varying vec3 woodLight, woodPosition;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        woodPosition=position+woodOffset;
        woodLight=windowLight(woodPosition);
      `);
      shader.fragmentShader = `
        uniform vec4 rackBands[3];
        uniform vec2 wallSize;
        uniform vec3 jewelTint;
        uniform float jewelCount;
        varying vec3 woodLight, woodPosition;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 p=woodPosition;
        float shade=1.;
        vec3 bounce=vec3(0.);
        if (p.z<.06) {
          // Soft contact bands below the shelf anchors and under the crown.
          for (int i=0; i<3; ++i) {
            vec4 band=rackBands[i];
            vec2 delta=abs(p.xy-band.xy);
            shade*=1.-band.w*(1.-smoothstep(.0,.058,delta.y))*
              (1.-smoothstep(band.z*.72,band.z+.04,delta.x));
          }
          vec2 q=abs(p.xy/wallSize);
          shade*=1.-.32*smoothstep(.34,.49,q.y);
          shade*=1.-.22*smoothstep(.43,.50,q.x);
          float pitch=min(.035,wallSize.x*.028);
          float gem=floor(p.x/pitch+3.);
          if (gem>=0. && gem<jewelCount) {
            vec2 gap=vec2(p.x-(gem-2.5)*pitch,p.y-.477*wallSize.y+.06);
            gap/=vec2(pitch*.63,.041);
            bounce=jewelTint*max(0.,1.-dot(gap,gap))*.056;
          }
        }
        outgoingLight=outgoingLight*woodLight*shade+bounce;
        #include <opaque_fragment>
      `);
    };
  }
  return {params,layout,wood};
}
