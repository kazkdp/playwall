// The giant tree crown behind the hole (Kas picked it 2026-12-17). Every
// part shares these uniforms and GLSL: one sun, one sky, one fog, one wind,
// all in wall metres (+Y up, +Z toward the player, the wall at z = 0).
// Nothing behind the wall may show outside the hole, so each fragment is
// tested against the arch from the eye that draws it.
import { Color, Vector3, Vector4 } from 'three';
import { windowFit } from '../glassvine-fit.js';

export const LANTERN_TREES = 8;

// Morning on level 1, golden dusk by the tenth clear.
export const DAY = {
  morning: {
    sun: new Vector3(-.42, .62, .66).normalize(),
    sunCol: new Color(1.0, .95, .84), top: new Color(.36, .60, .92), horizon: new Color(.80, .89, .97),
    ambient: new Color(.42, .50, .55),
  },
  dusk: {
    sun: new Vector3(-.30, .07, -1).normalize(),
    sunCol: new Color(1.0, .58, .27), top: new Color(.20, .22, .46), horizon: new Color(1.0, .62, .40),
    ambient: new Color(.30, .26, .36),
  },
};

export function worldUniforms(w, h, magic) {
  const { span, rise, top } = windowFit(w, h);
  return {
    time: magic.time, wind: magic.wind, lean: magic.lean, wallSize: magic.wallSize, junction: magic.junction,
    arch: { value: new Vector3(span, top, rise) },
    sunDir: { value: DAY.morning.sun.clone() },
    sunCol: { value: DAY.morning.sunCol.clone() },
    skyTop: { value: DAY.morning.top.clone() },
    skyHorizon: { value: DAY.morning.horizon.clone() },
    ambient: { value: DAY.morning.ambient.clone() },
    dusk: { value: 0 },
    glow: { value: Array.from({ length: LANTERN_TREES }, () => new Vector4()) },
    lantern: { value: Array.from({ length: LANTERN_TREES }, () => new Vector3(0, -999, 0)) },
    soil: { value: new Vector3() },
  };
}

// Smooth day change; `k` is the garden's season (0 first level .. 1).
export function setDaylight(u, k) {
  const t = k * k * (3 - 2 * k);
  u.dusk.value = t;
  u.sunDir.value.copy(DAY.morning.sun).lerp(DAY.dusk.sun, t).normalize();
  for (const [key, name] of [['sunCol', 'sunCol'], ['skyTop', 'top'], ['skyHorizon', 'horizon'], ['ambient', 'ambient']]) {
    u[key].value.copy(DAY.morning[name]).lerp(DAY.dusk[name], t);
  }
}

// Vertex: object space of every world mesh is wall space (identity under root).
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

export const SKY = /* glsl */ `
  uniform vec3 sunDir, sunCol, skyTop, skyHorizon, ambient;
  uniform float dusk, time;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  vec3 skyAt(vec3 d) {
    float up=d.y;
    vec3 c=mix(skyHorizon,skyTop,smoothstep(-.02,.5,up));
    float s=max(dot(d,sunDir),0.);
    c+=sunCol*(pow(s,8.)*(.18+.35*dusk)+pow(s,90.)*.6);
    c=mix(c,skyHorizon*.82,smoothstep(.0,-.08,up));
    return c;
  }
  // Haze toward the horizon, warmer toward the sun.
  vec3 hazed(vec3 c, vec3 p) {
    vec3 v=p-vEye;
    float dist=length(v);
    vec3 d=v/dist;
    float k=1.-exp(-dist*.016);
    vec3 haze=skyHorizon+sunCol*pow(max(dot(d,sunDir),0.),6.)*.25;
    return mix(c,haze,k*k*(3.-2.*k));
  }
`;
