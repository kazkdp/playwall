// The dark hollow behind the hole (Kas, 2026-12-17). The middle stays dark
// so the bottles are always the brightest thing in view; far away on a
// hillside, lights glow where the orbs go. All in wall metres (+Y up,
// +Z toward the player, wall at z = 0). Nothing behind the wall may show
// outside the hole, so every fragment is tested against the arch per eye.
import { Vector3 } from 'three';
import { windowFit } from '../glassvine-fit.js';

export function hollowUniforms(w, h, magic) {
  const { span, rise, top } = windowFit(w, h);
  return {
    time: magic.time, wind: magic.wind, wallSize: magic.wallSize, junction: magic.junction,
    arch: { value: new Vector3(span, top, rise) },
    soil: { value: new Vector3() },
    village: { value: new Vector3() },   // azimuth, elevation, width (radians) of the far lights
  };
}

// Vertex: object space of every hollow mesh is wall space (identity under root).
export const EYE = 'vEye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;';

export const CLIP = /* glsl */ `
  uniform vec2 wallSize;
  uniform vec3 arch;
  varying vec3 vWorld, vEye;
  // True when this point can't be seen through the hole from this eye.
  bool hidden(vec3 p) {
    if(vEye.z<=.01 || p.z>-.001) return true;
    vec3 hit=mix(vEye,p,vEye.z/(vEye.z-p.z));
    float a=hit.x/arch.x;
    return abs(a)>1. || hit.y < -wallSize.y*.5 || hit.y > arch.y-arch.z*a*a;
  }
`;

export const NOISE = /* glsl */ `
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
`;

// The far hillside the lights sit on: ridge elevation (radians) by azimuth.
// Shared by the sky shader and the light layout so they always agree.
export const RIDGE = /* glsl */ `
  float ridge(float az) {
    return radians(3.2+2.4*sin(az*2.6+1.1)+1.1*sin(az*7.3)+.5*sin(az*17.));
  }
`;
export function ridge(az) {
  const r = Math.PI / 180;
  return r * (3.2 + 2.4 * Math.sin(az * 2.6 + 1.1) + 1.1 * Math.sin(az * 7.3) + .5 * Math.sin(az * 17));
}
