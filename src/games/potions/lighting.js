// Window light is authored in wall metres. Use one field for the carved wood,
// foliage and airborne petals. Keep the SDK lights and environment on PBR materials.
import { HEART_LIGHT } from './heartwood.js';
import { heartSeat } from './room-garden.js';
import { Color, Vector2, Vector3, Vector4 } from '@iwsdk/core';

export const WINDOW_LIGHT = /* glsl */ `
  uniform vec2 wallSize;
  uniform float time, wind, sunlight;
  uniform vec3 fireflyL, fireflyR;
  vec3 windowLight(vec3 p) {
    vec2 q = p.xy / wallSize;
    float side = smoothstep(-.26,.26,q.x);
    float ripple = sin(26.*p.y + 12.*p.x - time*1.6) * sin(17.*p.x + time*.7);
    float leaf = sin(32.*p.x + 17.*p.y + wind*1.1) + cos(23.*p.y - 13.*p.x + time*.39);
    float dapple = smoothstep(.19,1.55,leaf+.32*ripple);
    vec3 gold = vec3(1.11,.91,.68) + vec3(.43,.30,.10)*(dapple+sunlight*.54);
    vec3 pool = vec3(.70,.95,1.08) + vec3(.02,.13,.19)*ripple;
    vec3 key = mix(gold,pool,side);
    vec3 d = p - (p.x<0. ? fireflyL : fireflyR);
    return key + vec3(.58,.35,.075)*max(0.,1.-dot(d,d)*42.);
  }
`;

// A shared, wall-anchored break in the light for the baked crowns,
// outer slate and moving leaves. Sample on vertices, never per eye.
export const CANOPY_LIGHT = /* glsl */ `
  float sunPatch(vec3 p,float wind) {
    vec2 q=p.xy+p.z*vec2(.47,-.71);
    float gap=sin(13.*q.x-8.*q.y+.63*wind)+.66*cos(26.*q.y+9.*q.x);
    return smoothstep(-.66,1.18,gap);
  }
`;

export function createLighting(w,h,sunlight,bark) {
  const shelves = Array.from({length:3},()=>new Vector4(0,-10,0,0));
  const params = {
    wallSize:{value:new Vector2(w,h)}, time:{value:0}, wind:{value:0}, sunlight,
    fireflyL:{value:new Vector3(0,0,10)}, fireflyR:{value:new Vector3(0,0,10)},
    heartCentre:{value:new Vector3(...heartSeat(w,h))},heartJoined:{value:0},
    nectarLight:{value:new Vector3()},veinLight:{value:new Vector3()},veinCentre:{value:new Vector3()},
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
      Object.assign(shader.uniforms,params,{woodOffset:{value:offset},rootBark:{value:bark}});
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
        #ifdef LIVING_BARK
          ${HEART_LIGHT}
          uniform vec3 heartCentre,nectarLight,veinLight,veinCentre;
        #endif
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
        #ifdef LIVING_BARK
          // Roll off lantern hot spots without crushing the grain or
          // changing the light on the shelf and the puzzle glass.
          vec3 sap=(p-veinCentre)/vec3(.097,.121,.083);
          float moving=max(0.,1.-dot(sap,sap));
          if(p.z>.067) outgoingLight=heartLight(outgoingLight,p-heartCentre,nectarLight,diffuseColor.rgb);
          outgoingLight+=veinLight*moving*moving;
          float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
          float shoulder=max(0.,peak-.13);
          outgoingLight*=(.13+shoulder/(1.+1.95*shoulder))/max(.13,peak);
        #endif
        #include <opaque_fragment>
      `);
    };
  }
  return {params,layout,wood};
}
