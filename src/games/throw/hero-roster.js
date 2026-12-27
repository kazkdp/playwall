// Config-driven GLB Origami Hero system (HERO_ROSTER) for Throw!.
// Supports all 11 flying, swimming & floor-walking GLB Heroes plus the instanced Pack Wolf system:
// - Lazy main-thread Three.js GLTFLoader (required for embedded WebP BaseColor textures)
// - Auto-bounds normalization (uBBoxMin / uBBoxMax) + flush ground alignment (-bbox.min.y for walkers)
// - Dual flying/swimming GPU vertex rigs + 4 tailored GPU walking rigs (walk_biped, walk_stilt, walk_tentacle, walk_quad)
// - Shared 100% thrown-ball 3-stop watercolour shader with warm #f4ede0 cardstock & dark sumi-ink eye protection
// - 5-wolf InstancedMesh pack sharing the single loaded hero_wolf.glb geometry & WebP texture (1 draw call!)
import {
  Mesh, InstancedMesh, InstancedBufferAttribute, MeshStandardMaterial,
  Vector3, Quaternion, Euler, Color, Object3D, DoubleSide, SRGBColorSpace, DynamicDrawUsage,
} from '@iwsdk/core';
import { makeRexMask, REX_UNIFORMS, REX_WASH } from './trex-wash.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Detect .glb files actually present in src/games/throw/assets/ (Vite macro in browser; Node-safe fallback)
let GLB_URLS = {};
try {
  GLB_URLS = import.meta.glob('./assets/*.glb', { query: '?url', import: 'default', eager: true });
} catch {
  GLB_URLS = {};
}

export const PACK_MAX = 5;
// Kas (2026-12-07, twice: 0.8 then 0.6): heroes (flyers/swimmers) and super-heroes (floor walkers)
// were a bit too big. One shared size knob shrinks every GLB Hero's model, hit
// spheres and floor shadow together; the wolf pack shrinks with its alpha.
export const HERO_SIZE = 0.6;
export const PACK_WOLF_SCALE = 0.36 * HERO_SIZE;

export const HERO_ROSTER = {
  dragon: {
    id: 'dragon',
    file: 'hero_dragon.glb',
    title: 'Winged Dragon',
    rig: 'flap',
    swimAxis: 'horizontal',
    zoneMode: 'winged4',
    scale: 1.38,
    rotOffset: [0, 0, 0],
    shoulderX: 0.14,
    flapAmp: 0.65,
    flapHitAmp: 0.88,
    flapHz: 1.35,
    wingZMin: -0.45,
    tailAmp: 0.16,
    shadowR: 0.70,
    audioFreq: 420,
    orbitPreset: 'skySwirl',
  },
  trex: {
    id: 'trex',
    file: 'hero_trex.glb',
    title: 'Colossus T-Rex',
    rig: 'walk_biped',
    zoneMode: 'vertical4',
    isWalker: true,
    scale: 0.96,
    rotOffset: [0, 0, 0],
    flapHz: 1.15,
    shadowR: 0.68,
    audioFreq: 165,
    walkSpeed: 0.82,
    orbitPreset: 'floorStomp',
  },
  koi: {
    id: 'koi',
    file: 'hero_koi.glb',
    title: 'Giant Origami Koi',
    rig: 'swim',
    swimAxis: 'horizontal',
    zoneMode: 'spine4',
    scale: 1.05,
    rotOffset: [0, 0, 0],
    shoulderX: 0.12,
    flapAmp: 0.16,
    flapHitAmp: 0.24,
    flapHz: 1.45,
    wingZMin: -0.25,
    tailAmp: 0.18,
    shadowR: 0.42,
    audioFreq: 360,
    orbitPreset: 'eyeCruise',
  },
  mantis: {
    id: 'mantis',
    file: 'hero_mantis.glb',
    title: 'Giant Stilt-Mantis',
    rig: 'walk_stilt',
    zoneMode: 'vertical4',
    isWalker: true,
    scale: 0.98,
    rotOffset: [0, 0, 0],
    flapHz: 1.20,
    shadowR: 0.68,
    audioFreq: 260,
    walkSpeed: 0.76,
    orbitPreset: 'floorStalk',
  },
  phoenix: {
    id: 'phoenix',
    file: 'hero_phoenix.glb',
    title: 'Royal Phoenix',
    rig: 'flap',
    swimAxis: 'horizontal',
    zoneMode: 'winged4',
    scale: 1.15,
    rotOffset: [0, 0, 0],
    shoulderX: 0.12,
    flapAmp: 0.65,
    flapHitAmp: 0.88,
    flapHz: 1.42,
    wingZMin: -0.22,
    tailAmp: 0.18,
    shadowR: 0.62,
    audioFreq: 520,
    orbitPreset: 'highSoar',
  },
  wolf: {
    id: 'wolf',
    file: 'hero_wolf.glb',
    title: 'Timber Wolf Alpha',
    rig: 'walk_quad',
    zoneMode: 'spine4',
    isWalker: true,
    hasPack: true,
    scale: 1.00,
    rotOffset: [0, 0, 0],
    flapHz: 1.80,
    shadowR: 0.48,
    audioFreq: 240,
    walkSpeed: 1.12,
    orbitPreset: 'floorPack',
  },
  hammerhead: {
    id: 'hammerhead',
    file: 'hero_hammerhead.glb',
    title: 'Hammerhead Shark',
    rig: 'swim',
    swimAxis: 'horizontal',
    zoneMode: 'spine4',
    scale: 1.05,
    rotOffset: [0, 0, 0],
    shoulderX: 0.14,
    flapAmp: 0.10,
    flapHitAmp: 0.16,
    flapHz: 1.75,
    wingZMin: -0.25,
    tailAmp: 0.21,
    shadowR: 0.44,
    audioFreq: 310,
    orbitPreset: 'prowl',
  },
  octopus: {
    id: 'octopus',
    file: 'hero_octopus.glb',
    title: 'Massive Walking Octopus',
    rig: 'walk_tentacle',
    zoneMode: 'tentacle4',
    isWalker: true,
    scale: 0.96,
    rotOffset: [0, 0, 0],
    flapHz: 1.10,
    shadowR: 0.68,
    audioFreq: 195,
    walkSpeed: 0.72,
    orbitPreset: 'floorKraken',
  },
  whale: {
    id: 'whale',
    file: 'hero_whale.glb',
    title: 'Humpback Whale',
    rig: 'swim',
    swimAxis: 'vertical',
    zoneMode: 'spine4',
    scale: 1.10,
    rotOffset: [0, 0, 0],
    shoulderX: 0.22,
    flapAmp: 0.28,
    flapHitAmp: 0.38,
    flapHz: 0.78,
    wingZMin: -0.20,
    tailAmp: 0.20,
    shadowR: 0.65,
    audioFreq: 210,
    orbitPreset: 'breach',
  },
  owl: {
    id: 'owl',
    file: 'hero_owl.glb',
    title: 'Great Horned Owl',
    rig: 'flap',
    swimAxis: 'horizontal',
    zoneMode: 'winged4',
    scale: 1.15,
    rotOffset: [0, 0, 0],
    shoulderX: 0.14,
    flapAmp: 0.65,
    flapHitAmp: 0.88,
    flapHz: 1.28,
    wingZMin: -0.35,
    tailAmp: 0.08,
    shadowR: 0.66,
    audioFreq: 390,
    orbitPreset: 'swoopDive',
  },
  turtle: {
    id: 'turtle',
    file: 'hero_turtle.glb',
    title: 'Giant Sea Turtle',
    rig: 'flap',
    swimAxis: 'horizontal',
    zoneMode: 'winged4',
    scale: 1.05,
    rotOffset: [0, 0, 0],
    shoulderX: 0.22,
    flapAmp: 0.52,
    flapHitAmp: 0.70,
    flapHz: 0.85,
    wingZMin: -0.25,
    tailAmp: 0.05,
    shadowR: 0.56,
    audioFreq: 280,
    orbitPreset: 'seaGlide',
  },
};

for (const cfg of Object.values(HERO_ROSTER)) {
  cfg.scale *= HERO_SIZE;
  cfg.shadowR *= HERO_SIZE;
}

export const HERO_SEQUENCE = [
  'dragon',
  'trex',
  'koi',
  'phoenix',
  'wolf',
  'hammerhead',
  'octopus',
  'whale',
  'owl',
  'turtle',
];

export function getHeroUrl(id) {
  const cfg = HERO_ROSTER[id];
  if (!cfg) return null;
  return GLB_URLS[`./assets/${cfg.file}`] ?? null;
}

export function getAvailableHeroIds() {
  const found = HERO_SEQUENCE.filter(id => Boolean(getHeroUrl(id)));
  return found.length ? found : ['dragon'];
}

export function getHeroConfig(id) {
  return HERO_ROSTER[id] ?? HERO_ROSTER.dragon;
}

const DEFAULT_BBOX = {
  min: new Vector3(-0.75, -0.25, -0.75),
  max: new Vector3(0.75, 0.25, 0.75),
};

export function deriveHitSpheres(min, max, zoneMode, isWalker = false) {
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;
  const hx = (max.x - min.x) * 0.5;
  const hy = (max.y - min.y) * 0.5;
  const hz = (max.z - min.z) * 0.5;
  const height = max.y - min.y;
  const clampR = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  if (zoneMode === 'vertical4') {
    return [
      { pos: new Vector3(cx, min.y + height * 0.80, max.z * 0.58), r: clampR(Math.max(hx * 0.45, 0.34), 0.28, 0.38), zone: 0 },
      { pos: new Vector3(cx, min.y + height * 0.58, cz + hz * 0.08), r: clampR(Math.max(hx * 0.50, 0.36), 0.30, 0.38), zone: 1 },
      { pos: new Vector3(min.x * 0.48, min.y + height * 0.26, cz), r: clampR(Math.max(hx * 0.48, 0.32), 0.28, 0.38), zone: 2 },
      { pos: new Vector3(max.x * 0.48, min.y + height * 0.26, cz), r: clampR(Math.max(hx * 0.48, 0.32), 0.28, 0.38), zone: 3 },
      { pos: new Vector3(cx, min.y + height * 0.38, min.z * 0.56), r: clampR(Math.max(hz * 0.24, 0.32), 0.28, 0.38), zone: 2 },
    ];
  }

  if (zoneMode === 'tentacle4') {
    return [
      { pos: new Vector3(cx, min.y + height * 0.78, cz - hz * 0.06), r: clampR(0.36, 0.30, 0.38), zone: 0 },
      { pos: new Vector3(cx, min.y + height * 0.28, max.z * 0.60), r: clampR(0.34, 0.28, 0.38), zone: 1 },
      { pos: new Vector3(min.x * 0.60, min.y + height * 0.26, cz), r: clampR(0.32, 0.28, 0.38), zone: 2 },
      { pos: new Vector3(max.x * 0.60, min.y + height * 0.26, cz), r: clampR(0.32, 0.28, 0.38), zone: 3 },
      { pos: new Vector3(cx, min.y + height * 0.28, min.z * 0.58), r: clampR(0.32, 0.28, 0.38), zone: 3 },
    ];
  }

  if (zoneMode === 'spine4') {
    const lo = isWalker ? 0.28 : 0.24;
    const hi = isWalker ? 0.36 : 0.34;
    return [
      { pos: new Vector3(cx, cy + hy * 0.14, max.z * 0.70), r: clampR(Math.max(hx * 0.65, hz * 0.32, lo), lo, hi), zone: 0 },
      { pos: new Vector3(cx, cy + hy * 0.08, cz + hz * 0.16), r: clampR(Math.max(hx * 0.65, hz * 0.34, lo), lo, hi), zone: 1 },
      { pos: new Vector3(min.x * 0.56, cy, cz + hz * 0.14), r: clampR(Math.max(hx * 0.50, lo), lo, hi), zone: 1 },
      { pos: new Vector3(max.x * 0.56, cy, cz - hz * 0.22), r: clampR(Math.max(hx * 0.50, lo), lo, hi), zone: 2 },
      { pos: new Vector3(cx, cy, min.z * 0.68), r: clampR(Math.max(hx * 0.55, hz * 0.32, lo), lo, hi), zone: 3 },
    ];
  }

  return [
    { pos: new Vector3(cx, cy + hy * 0.16, max.z * 0.72), r: clampR(Math.max(hz * 0.38, 0.26), 0.24, 0.32), zone: 0 },
    { pos: new Vector3(cx, cy, cz + hz * 0.10), r: clampR(Math.max(hz * 0.40, 0.28), 0.26, 0.34), zone: 3 },
    { pos: new Vector3(min.x * 0.62, cy, cz - hz * 0.04), r: clampR(Math.max(hx * 0.42, 0.28), 0.26, 0.42), zone: 1 },
    { pos: new Vector3(max.x * 0.62, cy, cz - hz * 0.04), r: clampR(Math.max(hx * 0.42, 0.28), 0.26, 0.42), zone: 2 },
    { pos: new Vector3(cx, cy, min.z * 0.66), r: clampR(Math.max(hz * 0.38, 0.26), 0.24, 0.32), zone: 3 },
  ];
}

export function deriveZoneOrigins(min, max, zoneMode) {
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;
  const hz = (max.z - min.z) * 0.5;
  const height = max.y - min.y;

  if (zoneMode === 'vertical4') {
    return [
      new Vector3(cx, min.y + height * 0.80, max.z * 0.55),
      new Vector3(cx, min.y + height * 0.58, cz),
      new Vector3(min.x * 0.42, min.y + height * 0.26, cz),
      new Vector3(max.x * 0.42, min.y + height * 0.26, cz),
    ];
  }
  if (zoneMode === 'tentacle4') {
    return [
      new Vector3(cx, min.y + height * 0.78, cz),
      new Vector3(cx, min.y + height * 0.28, max.z * 0.55),
      new Vector3(min.x * 0.52, min.y + height * 0.24, cz),
      new Vector3(max.x * 0.52, min.y + height * 0.24, cz),
    ];
  }
  if (zoneMode === 'spine4') {
    return [
      new Vector3(cx, cy, max.z * 0.75),
      new Vector3(cx, cy, cz + hz * 0.25),
      new Vector3(cx, cy, cz - hz * 0.25),
      new Vector3(cx, cy, min.z * 0.75),
    ];
  }
  return [
    new Vector3(cx, cy + 0.03, max.z * 0.35),
    new Vector3(min.x * 0.30, cy, cz + 0.02),
    new Vector3(max.x * 0.30, cy, cz + 0.02),
    new Vector3(cx, cy, cz),
  ];
}

export const FALLBACK_HIT_SPHERES = {
  winged4: deriveHitSpheres(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'winged4'),
  spine4: deriveHitSpheres(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'spine4'),
  vertical4: deriveHitSpheres(new Vector3(-0.65, 0, -1.0), new Vector3(0.65, 1.8, 1.0), 'vertical4', true),
  tentacle4: deriveHitSpheres(new Vector3(-0.75, 0, -0.8), new Vector3(0.75, 1.5, 0.8), 'tentacle4', true),
};
export const FALLBACK_ZONE_ORIGINS = {
  winged4: deriveZoneOrigins(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'winged4'),
  spine4: deriveZoneOrigins(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'spine4'),
  vertical4: deriveZoneOrigins(new Vector3(-0.65, 0, -1.0), new Vector3(0.65, 1.8, 1.0), 'vertical4'),
  tentacle4: deriveZoneOrigins(new Vector3(-0.75, 0, -0.8), new Vector3(0.75, 1.5, 0.8), 'tentacle4'),
};

function rigCodeFor(config) {
  if (config.rig === 'walk_biped') return 3.0;
  if (config.rig === 'walk_stilt') return 4.0;
  if (config.rig === 'walk_tentacle') return 5.0;
  if (config.rig === 'walk_quad') return 6.0;
  if (config.rig === 'swim') return config.swimAxis === 'vertical' ? 2.0 : 1.0;
  return 0.0;
}

function zoneCodeFor(zoneMode) {
  if (zoneMode === 'spine4') return 1.0;
  if (zoneMode === 'vertical4') return 2.0;
  if (zoneMode === 'tentacle4') return 3.0;
  return 0.0;
}

// Shared shader snippet for unpainted #f4ede0 cardstock + 100% ball-colour 3-stop watercolour ramp
const FRAG_WATERCOLOUR_BODY = `
  vec3 _texCol = diffuseColor.rgb;
  vec3 _fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  if (!gl_FrontFacing) _fn = -_fn;
  vec3 _vd = normalize(vViewPosition);
  float _key = clamp(dot(_fn, normalize(vec3(0.42, 0.78, 0.46))) * 0.5 + 0.5, 0.0, 1.0);
  float _inkEdge = pow(1.0 - clamp(abs(dot(_fn, _vd)), 0.0, 1.0), 2.5);
  float _grain = (sin(vOrigPos.x * 110.0 + vOrigPos.z * 95.0) + cos(vOrigPos.y * 120.0 - vOrigPos.x * 80.0)) * 0.012;

  float _luma = dot(_texCol, vec3(0.299, 0.587, 0.114));
  float _shade = clamp((_luma - 0.14) / 0.72, 0.0, 1.0);
  float _inkMask = smoothstep(0.10, 0.24, _luma);

  // Deeper form shading (Kas 2026-12-07: the big animals looked too light/flat
  // in passthrough): cooler, darker shadow side and stronger inked fold edges,
  // closer to the small origami's baked crease shading.
  vec3 _cardstock = vec3(0.93, 0.90, 0.85)
    * mix(vec3(0.40, 0.42, 0.52), vec3(1.02, 0.99, 0.94), smoothstep(0.05, 0.95, _key))
    * (1.0 - _inkEdge * 0.55) * (1.0 + _grain);
  _cardstock = mix(vec3(0.16, 0.13, 0.11), _cardstock, mix(0.32, 1.0, _inkMask));
`;

const FRAG_PAINT_MIX = `
  if (_rev > 0.001) {
    vec3 _bSpan = max(uBBoxMax - uBBoxMin, vec3(0.001));
    float _dist = length((vOrigPos - _hitP) / _bSpan);
    float _n = sin(vOrigPos.x * 38.0 + vOrigPos.z * 31.0) * 0.038
             + cos(vOrigPos.y * 44.0 - vOrigPos.x * 29.0) * 0.028;
    float _front = _rev * 1.42;
    _mask = 1.0 - smoothstep(_front - 0.12, _front + 0.04, _dist + _n);
    _mask = max(_mask, smoothstep(0.92, 1.0, _rev));
    _wetEdge = (1.0 - abs(_mask * 2.0 - 1.0)) * step(0.01, _mask) * step(_mask, 0.99) * (1.0 - smoothstep(0.90, 1.0, _rev));
  }

  vec3 _zoneCol = _tint;
  if (_isRb > 0.5) {
    float _rbBand = fract(vLocalPos.x * 1.5 + vLocalPos.z * 1.3 + vLocalPos.y * 0.9 + uTime * 0.45);
    _zoneCol = clamp(abs(mod(_rbBand * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  }
  vec3 _deepCol = _zoneCol * 0.40;
  vec3 _midCol = _zoneCol;
  vec3 _lightCol = mix(_zoneCol, vec3(1.0, 0.96, 0.88), 0.48);
  vec3 _wc = mix(_deepCol, _midCol, smoothstep(0.0, 0.55, _shade));
  _wc = mix(_wc, _lightCol, smoothstep(0.45, 1.0, _shade));
  _wc = mix(vec3(0.086, 0.071, 0.063), _wc, _inkMask);

  vec3 _painted = _wc
    * mix(vec3(0.60, 0.62, 0.70), vec3(1.06, 1.03, 0.98), smoothstep(0.05, 0.95, _key))
    * (1.0 - _inkEdge * 0.32) * (1.0 - _wetEdge * 0.18);

  diffuseColor.rgb = mix(_cardstock, _painted, _mask);
`;

// Shared cardstock & 100% ball-colour 3-stop watercolour material factory for all 11 GLB Heroes
export function createOrigamiHeroMaterial(baseColorTex, config, bboxMin = DEFAULT_BBOX.min, bboxMax = DEFAULT_BBOX.max) {
  const rigType = rigCodeFor(config);
  const zoneMode = zoneCodeFor(config.zoneMode);

  const uniforms = {
    uTime: { value: 0 },
    uAnimPhase: { value: 0 },
    uWakeAmount: { value: 0 },
    uHitPulse: { value: 0 },
    uTurnRate: { value: 0 },
    uPitchRate: { value: 0 },
    uBBoxMin: { value: bboxMin.clone() },
    uBBoxMax: { value: bboxMax.clone() },
    uRigType: { value: rigType },
    uZoneMode: { value: zoneMode },
    uShoulderX: { value: config.shoulderX ?? 0.14 },
    uFlapAmp: { value: config.flapAmp ?? 0.65 },
    uFlapHitAmp: { value: config.flapHitAmp ?? 0.88 },
    uWingZMin: { value: config.wingZMin ?? -0.35 },
    uTailAmp: { value: config.tailAmp ?? 0.16 },
    uZoneReveal: { value: [0, 0, 0, 0] },
    uZoneHitPos: { value: [new Vector3(), new Vector3(), new Vector3(), new Vector3()] },
    uZoneTint: { value: [new Color(0xffffff), new Color(0xffffff), new Color(0xffffff), new Color(0xffffff)] },
    uZoneRainbow: { value: [0, 0, 0, 0] },
  };

  const mat = new MeshStandardMaterial({
    color: 0xffffff,
    map: baseColorTex ?? null,
    side: DoubleSide,
    flatShading: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  const trex = config.id === 'trex';
  if (trex) {
    uniforms.uTrialWash = { value: false };
    uniforms.uRexMask = { value: null };
  }
  mat.customProgramCacheKey = () => trex ? 'throw-trex-wash-v1' : 'playwall-throw-origami-hero-v3';

  mat.onBeforeCompile = sh => {
    for (const k of Object.keys(uniforms)) sh.uniforms[k] = uniforms[k];
    mat.userData.shader = sh;

    sh.vertexShader = `
uniform float uTime;
uniform float uAnimPhase;
uniform float uWakeAmount;
uniform float uHitPulse;
uniform float uTurnRate;
uniform float uPitchRate;
uniform vec3 uBBoxMin;
uniform vec3 uBBoxMax;
uniform float uRigType;
uniform float uShoulderX;
uniform float uFlapAmp;
uniform float uFlapHitAmp;
uniform float uWingZMin;
uniform float uTailAmp;
varying vec3 vOrigPos;
varying vec3 vLocalPos;
varying vec3 vNormPos;
` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vOrigPos = position;
  vec3 _span = max(uBBoxMax - uBBoxMin, vec3(0.001));
  vec3 _norm = clamp((position - uBBoxMin) / _span, 0.0, 1.0);
  vNormPos = _norm;
  vec3 _p = transformed;
  float _halfW = max(abs(uBBoxMin.x), abs(uBBoxMax.x));

  if (uRigType < 0.5) {
    // Rig 0: FLAP (Dragon, Phoenix, Owl, Turtle)
    if (abs(position.x) > uShoulderX) {
      float _side = sign(position.x);
      float _rx = abs(position.x) - uShoulderX;
      float _ry = position.y;
      float _wingT = clamp(_rx / max(_halfW - uShoulderX, 0.02), 0.0, 1.0);
      float _wingMask = smoothstep(uWingZMin - 0.14, uWingZMin + 0.14, position.z);
      float _maxAng = mix(uFlapAmp, uFlapHitAmp, max(uHitPulse, uWakeAmount * 0.45));
      float _wPhase = uAnimPhase - _wingT * 0.65 - position.z * 0.45;
      float _ang = (0.10 + sin(_wPhase) * _maxAng) * _wingMask;
      float _c = cos(_ang), _s = sin(_ang);
      _p.x = _side * (uShoulderX + _rx * _c - _ry * _s);
      _p.y = _rx * _s + _ry * _c;
    }
    _p.y -= 0.055 * sin(uAnimPhase);
    if (position.z < 0.05) {
      float _tSpan = max(0.05 - uBBoxMin.z, 0.02);
      float _tailT = clamp((0.05 - position.z) / _tSpan, 0.0, 1.0);
      float _tw = _tailT * _tailT;
      float _tAmp = mix(uTailAmp * 0.72, uTailAmp, max(uWakeAmount, uHitPulse));
      _p.y += sin(uAnimPhase * 1.12 - _tailT * 2.8) * _tw * _tAmp;
      _p.x += cos(uAnimPhase * 0.76 - _tailT * 2.3) * _tw * (_tAmp * 0.65);
    }
  } else if (uRigType < 1.5) {
    // Rig 1: SWIM HORIZONTAL (Koi, Hammerhead)
    float _tailT = clamp(1.0 - _norm.z, 0.0, 1.0);
    float _boost = mix(1.0, 1.38, max(uHitPulse, uWakeAmount * 0.35));
    float _wave = sin(uAnimPhase - _tailT * 4.2) * pow(_tailT, 1.55) * uTailAmp * _boost;
    float _headC = cos(uAnimPhase) * (1.0 - smoothstep(0.0, 0.28, _tailT)) * (uTailAmp * 0.16);
    _p.x += _wave - _headC;
    if (abs(position.x) > uShoulderX) {
      float _side = sign(position.x);
      float _rx = abs(position.x) - uShoulderX;
      float _ry = position.y;
      float _finMask = smoothstep(0.32, 0.50, _norm.z) * (1.0 - smoothstep(0.72, 0.88, _norm.z));
      float _finAng = sin(uAnimPhase * 1.25 - _rx * 2.2) * mix(uFlapAmp, uFlapHitAmp, uHitPulse) * _finMask;
      float _c = cos(_finAng), _s = sin(_finAng);
      _p.x = _side * (uShoulderX + _rx * _c - _ry * _s) + _wave - _headC;
      _p.y = _rx * _s + _ry * _c;
    }
  } else if (uRigType < 2.5) {
    // Rig 2: SWIM VERTICAL (Humpback Whale)
    float _tailT = clamp(1.0 - _norm.z, 0.0, 1.0);
    float _boost = mix(1.0, 1.35, max(uHitPulse, uWakeAmount * 0.35));
    float _waveY = sin(uAnimPhase - _tailT * 3.6) * pow(_tailT, 1.45) * uTailAmp * _boost;
    _p.y += _waveY;
    if (abs(position.x) > uShoulderX && _norm.z > 0.34) {
      float _side = sign(position.x);
      float _rx = abs(position.x) - uShoulderX;
      float _ry = position.y;
      float _finMask = smoothstep(0.34, 0.50, _norm.z);
      float _finAng = (0.06 + sin(uAnimPhase * 0.9 - _rx * 1.4) * mix(uFlapAmp, uFlapHitAmp, uHitPulse)) * _finMask;
      float _c = cos(_finAng), _s = sin(_finAng);
      _p.x = _side * (uShoulderX + _rx * _c - _ry * _s);
      _p.y = _rx * _s + _ry * _c + _waveY;
    }
  } else if (uRigType < 3.5) {
    // Rig 3: WALK_BIPED (T-Rex): alternating hip-pivoted stomp + torso lean + counterbalance tail wave
    float _legT = clamp((0.44 - _norm.y) / 0.44, 0.0, 1.0);
    float _lPh = uAnimPhase + (position.x < 0.0 ? 0.0 : 3.14159);
    float _hb = 1.0 + uHitPulse * 0.65;
    _p.z += sin(_lPh) * (_legT * 0.34) * _hb;
    _p.y += max(0.0, cos(_lPh)) * (_legT * 0.20) * _hb;
    _p.y += abs(sin(uAnimPhase)) * 0.055 * smoothstep(0.32, 0.56, _norm.y);
    _p.z += max(0.0, _norm.y - 0.44) * 0.14;
    if (_norm.z < 0.35) {
      float _tT = clamp((0.35 - _norm.z) / 0.35, 0.0, 1.0);
      _p.x += sin(uAnimPhase) * (_tT * _tT) * 0.24;
    }
  } else if (uRigType < 4.5) {
    // Rig 4: WALK_STILT (Stilt-Mantis): eerie diagonal stilt pairs + thorax sway + scythe forelimb bob
    float _diag = (position.x * position.z >= 0.0) ? 0.0 : 3.14159;
    float _legT = clamp((0.56 - _norm.y) / 0.56, 0.0, 1.0);
    float _stPh = uAnimPhase + _diag;
    float _hb = 1.0 + uHitPulse * 0.65;
    _p.z += sin(_stPh) * (_legT * 0.36) * _hb;
    _p.y += max(0.0, cos(_stPh)) * (_legT * 0.28) * _hb;
    _p.x += sin(uAnimPhase * 0.5) * smoothstep(0.45, 0.90, _norm.y) * 0.085;
    float _armMask = smoothstep(0.54, 0.68, _norm.y) * smoothstep(0.48, 0.64, _norm.z);
    _p.y += sin(uAnimPhase * 2.0) * 0.07 * _armMask;
    _p.z += cos(uAnimPhase * 2.0) * 0.05 * _armMask;
  } else if (uRigType < 5.5) {
    // Rig 5: WALK_TENTACLE (Octopus): radial 8-tentacle creeping ripple + dome breathing pulse
    float _tentT = clamp((0.58 - _norm.y) / 0.58, 0.0, 1.0);
    float _ang = atan(position.z, position.x);
    float _ph = uAnimPhase * 1.6 + _ang * 4.0;
    float _hb = 1.0 + uHitPulse * 0.65;
    _p.x += cos(_ang) * cos(_ph) * (_tentT * 0.14) * _hb;
    _p.z += sin(_ang) * cos(_ph) * (_tentT * 0.14) * _hb;
    _p.y += max(0.0, sin(_ph)) * (_tentT * 0.16) * _hb;
    float _domeMask = smoothstep(0.54, 0.72, _norm.y);
    float _breath = sin(uAnimPhase * 1.1) * 0.055 * _domeMask;
    _p.x *= (1.0 + _breath);
    _p.z *= (1.0 + _breath);
    _p.y += sin(uAnimPhase * 1.6) * 0.045 * _domeMask;
  } else {
    // Rig 6: WALK_QUAD (Wolf): athletic diagonal trot + galloping spine flex + wagging tail
    float _diag = (position.x * position.z >= 0.0) ? 0.0 : 3.14159;
    float _legT = clamp((0.50 - _norm.y) / 0.50, 0.0, 1.0);
    float _wPh = uAnimPhase + _diag;
    float _hb = 1.0 + uHitPulse * 0.65;
    _p.z += sin(_wPh) * (_legT * 0.24) * _hb;
    _p.y += max(0.0, cos(_wPh)) * (_legT * 0.15) * _hb;
    _p.y += sin(uAnimPhase * 2.0 - _norm.z * 2.4) * smoothstep(0.38, 0.62, _norm.y) * 0.045;
    if (_norm.z < 0.25) {
      float _tT = clamp((0.25 - _norm.z) / 0.25, 0.0, 1.0);
      _p.x += sin(uAnimPhase * 2.8) * (_tT * _tT) * 0.14;
    }
  }

  // Turn/pitch curvature bend + startled hop/elastic swell on hit
  if (uRigType < 2.5) {
    _p.x += clamp(uTurnRate, -1.2, 1.2) * position.z * position.z * 0.52;
    _p.y += clamp(uPitchRate, -0.8, 0.8) * position.z * position.z * 0.34;
    _p *= (1.0 + uHitPulse * 0.07);
  } else {
    _p.x += clamp(uTurnRate, -1.2, 1.2) * position.z * position.z * 0.20 * smoothstep(0.18, 0.55, _norm.y);
    _p *= (1.0 + uHitPulse * 0.08);
    _p.y = max(_p.y, 0.0) + uHitPulse * 0.18 * (1.0 - _norm.y * 0.25);
  }

  transformed = _p;
  vLocalPos = _p;`
    );

    sh.fragmentShader = `
uniform float uTime;
uniform vec3 uBBoxMin;
uniform vec3 uBBoxMax;
uniform float uZoneMode;
uniform float uZoneReveal[4];
uniform vec3 uZoneHitPos[4];
uniform vec3 uZoneTint[4];
uniform float uZoneRainbow[4];
${trex ? REX_UNIFORMS : ''}
varying vec3 vOrigPos;
varying vec3 vLocalPos;
varying vec3 vNormPos;
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
${FRAG_WATERCOLOUR_BODY}
  float _rev = 0.0;
  vec3 _hitP = vec3(0.0);
  vec3 _tint = vec3(1.0);
  float _isRb = 0.0;
  if (uZoneMode < 0.5) {
    // winged4: Head/Front, Left Wing, Right Wing, Torso/Tail
    if (vNormPos.z > 0.62 && abs(vNormPos.x - 0.5) < 0.16) {
      _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
    } else if (vNormPos.x < 0.38) {
      _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
    } else if (vNormPos.x > 0.62) {
      _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2]; _isRb = uZoneRainbow[2];
    } else {
      _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3]; _isRb = uZoneRainbow[3];
    }
  } else if (uZoneMode < 1.5) {
    // spine4: 4 equal quarters nose (zNorm=1) -> tail (zNorm=0)
    if (vNormPos.z >= 0.75) {
      _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
    } else if (vNormPos.z >= 0.50) {
      _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
    } else if (vNormPos.z >= 0.25) {
      _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2]; _isRb = uZoneRainbow[2];
    } else {
      _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3]; _isRb = uZoneRainbow[3];
    }
  } else if (uZoneMode < 2.5) {
    // vertical4 (T-Rex, Mantis): Head/Jaw/Scythes, Upper Torso/Back, Left Legs/Tail, Right Legs/Lower
    if (vNormPos.y > 0.64 && vNormPos.z > 0.50) {
      _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
    } else if (vNormPos.y > 0.46) {
      _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
    } else if (vNormPos.x < 0.50) {
      _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2]; _isRb = uZoneRainbow[2];
    } else {
      _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3]; _isRb = uZoneRainbow[3];
    }
  } else {
    // tentacle4 (Octopus): Top Mantle Dome, Front Tentacles, Left Tentacles, Right/Rear Tentacles
    if (vNormPos.y >= 0.58) {
      _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
    } else if (vNormPos.z >= 0.58) {
      _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
    } else if (vNormPos.x < 0.50) {
      _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2]; _isRb = uZoneRainbow[2];
    } else {
      _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3]; _isRb = uZoneRainbow[3];
    }
  }
  float _mask = 0.0;
  float _wetEdge = 0.0;
${trex ? REX_WASH + ' else {' : ''}
${FRAG_PAINT_MIX}
${trex ? '}' : ''}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  ${trex ? 'totalEmissiveRadiance += rexLight;' : ''}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
  ${trex ? 'if (uTrialWash) roughnessFactor = mix(roughnessFactor, .62, _wetEdge); else {' : ''}
  roughnessFactor = mix(roughnessFactor, 0.76, _mask * smoothstep(0.45, 0.95, _shade));
  roughnessFactor = mix(roughnessFactor, 0.35, _wetEdge);
  ${trex ? '}' : ''}`
      );
  };

  return { mat, uniforms };
}

// InstancedMesh material for the 5-wolf Pack sharing the loaded hero_wolf.glb geometry & WebP texture
function createPackWolfMaterial(baseColorTex, bboxMin, bboxMax) {
  const uniforms = {
    uTime: { value: 0 },
    uBBoxMin: { value: bboxMin.clone() },
    uBBoxMax: { value: bboxMax.clone() },
  };
  const mat = new MeshStandardMaterial({
    color: 0xffffff,
    map: baseColorTex ?? null,
    side: DoubleSide,
    flatShading: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  mat.customProgramCacheKey = () => 'playwall-throw-pack-wolf-v1';

  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uBBoxMin = uniforms.uBBoxMin;
    sh.uniforms.uBBoxMax = uniforms.uBBoxMax;
    mat.userData.shader = sh;

    sh.vertexShader = `
attribute float aInstPhase;
attribute float aInstReveal;
attribute vec4 aInstTint;
attribute vec4 aInstHitPos;
uniform vec3 uBBoxMin;
uniform vec3 uBBoxMax;
varying vec3 vOrigPos;
varying vec3 vLocalPos;
varying float vInstReveal;
varying vec4 vInstTint;
varying vec3 vInstHitPos;
` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vOrigPos = position;
  vec3 _span = max(uBBoxMax - uBBoxMin, vec3(0.001));
  vec3 _norm = clamp((position - uBBoxMin) / _span, 0.0, 1.0);
  vec3 _p = transformed;
  float _hitP = aInstHitPos.w;

  // walk_quad stride shared with Alpha Wolf
  float _diag = (position.x * position.z >= 0.0) ? 0.0 : 3.14159;
  float _legT = clamp((0.50 - _norm.y) / 0.50, 0.0, 1.0);
  float _wPh = aInstPhase + _diag;
  float _hb = 1.0 + _hitP * 0.65;
  _p.z += sin(_wPh) * (_legT * 0.24) * _hb;
  _p.y += max(0.0, cos(_wPh)) * (_legT * 0.15) * _hb;
  _p.y += sin(aInstPhase * 2.0 - _norm.z * 2.4) * smoothstep(0.38, 0.62, _norm.y) * 0.045;
  if (_norm.z < 0.25) {
    float _tT = clamp((0.25 - _norm.z) / 0.25, 0.0, 1.0);
    _p.x += sin(aInstPhase * 2.8) * (_tT * _tT) * 0.14;
  }
  _p *= (1.0 + _hitP * 0.08);
  _p.y = max(_p.y, 0.0) + _hitP * 0.16;

  transformed = _p;
  vLocalPos = _p;
  vInstReveal = aInstReveal;
  vInstTint = aInstTint;
  vInstHitPos = aInstHitPos.xyz;`
    );

    sh.fragmentShader = `
uniform float uTime;
uniform vec3 uBBoxMin;
uniform vec3 uBBoxMax;
varying vec3 vOrigPos;
varying vec3 vLocalPos;
varying float vInstReveal;
varying vec4 vInstTint;
varying vec3 vInstHitPos;
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
${FRAG_WATERCOLOUR_BODY}
  float _rev = vInstReveal;
  vec3 _hitP = vInstHitPos;
  vec3 _tint = vInstTint.rgb;
  float _isRb = vInstTint.w;
  float _mask = 0.0;
  float _wetEdge = 0.0;
${FRAG_PAINT_MIX}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.76, _mask * smoothstep(0.45, 0.95, _shade));
  roughnessFactor = mix(roughnessFactor, 0.35, _wetEdge);`
      );
  };

  return { mat, uniforms };
}

// Lazy per-session GLB Hero pool ensuring strictly 1 active Hero draw call + 1 Pack InstancedMesh draw call
export function createHeroPool(parent) {
  const entries = new Map();
  const loader = new GLTFLoader();
  const _rotQ = new Quaternion();
  const _eul = new Euler();
  const _dummy = new Object3D();
  const _col = new Color();
  let packObj = null; // { mesh, matObj, phaseAttr, revealAttr, tintAttr, hitPosAttr }
  let disposed = false;

  function loadHero(id) {
    if (entries.has(id) || disposed) return entries.get(id) ?? null;
    const url = getHeroUrl(id);
    if (!url) return null;
    const cfg = getHeroConfig(id);
    const [rx, ry, rz] = cfg.rotOffset ?? [0, 0, 0];
    const rotQ = new Quaternion().setFromEuler(_eul.set(rx, ry, rz));
    const entry = {
      id,
      cfg,
      rotQ,
      ready: false,
      mesh: null,
      geo: null,
      mapTex: null,
      matObj: null,
      bboxMin: DEFAULT_BBOX.min.clone(),
      bboxMax: DEFAULT_BBOX.max.clone(),
      hitSpheres: FALLBACK_HIT_SPHERES[cfg.zoneMode] ?? FALLBACK_HIT_SPHERES.spine4,
      zoneOrigins: FALLBACK_ZONE_ORIGINS[cfg.zoneMode] ?? FALLBACK_ZONE_ORIGINS.spine4,
    };
    entries.set(id, entry);

    loader.load(url, gltf => {
      if (disposed) {
        gltf.scene.traverse(o => {
          o.geometry?.dispose();
          if (o.material) {
            o.material.map?.dispose();
            o.material.dispose();
          }
        });
        return;
      }
      let srcMesh = null;
      gltf.scene.traverse(o => { if (!srcMesh && o.isMesh) srcMesh = o; });
      if (!srcMesh) return;

      const geo = srcMesh.geometry;
      geo.computeBoundingBox();
      if (geo.boundingBox) {
        // Flush floor alignment: ensure walking meshes sit strictly on y = 0.0
        if (cfg.isWalker && Math.abs(geo.boundingBox.min.y) > 1e-4) {
          geo.translate(0, -geo.boundingBox.min.y, 0);
          geo.computeBoundingBox();
        }
        entry.bboxMin.copy(geo.boundingBox.min);
        entry.bboxMax.copy(geo.boundingBox.max);
      }
      const mapTex = srcMesh.material?.map ?? null;
      if (mapTex) {
        mapTex.colorSpace = SRGBColorSpace;
        mapTex.flipY = false;
        mapTex.needsUpdate = true;
      }
      // Dispose wrapper nodes/unused materials while preserving extracted geo & mapTex
      gltf.scene.traverse(o => {
        if (o.geometry && o.geometry !== geo) o.geometry.dispose();
        if (o.material) {
          for (const k of Object.keys(o.material)) {
            const v = o.material[k];
            if (v && v.isTexture && v !== mapTex) v.dispose();
          }
          o.material.dispose();
        }
      });

      const matObj = createOrigamiHeroMaterial(mapTex, cfg, entry.bboxMin, entry.bboxMax);
      const mesh = new Mesh(geo, matObj.mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      parent.add(mesh);

      entry.geo = geo;
      entry.mapTex = mapTex;
      entry.matObj = matObj;
      entry.mesh = mesh;
      entry.hitSpheres = deriveHitSpheres(entry.bboxMin, entry.bboxMax, cfg.zoneMode, cfg.isWalker);
      entry.zoneOrigins = deriveZoneOrigins(entry.bboxMin, entry.bboxMax, cfg.zoneMode);
      entry.ready = true;

      // Also build the 1-draw-call Pack InstancedMesh sharing hero_wolf.glb geo & WebP texture!
      if (id === 'wolf' && !packObj) {
        const packGeo = geo.clone();
        const phaseAttr = new InstancedBufferAttribute(new Float32Array(PACK_MAX), 1).setUsage(DynamicDrawUsage);
        const revealAttr = new InstancedBufferAttribute(new Float32Array(PACK_MAX), 1).setUsage(DynamicDrawUsage);
        const tintAttr = new InstancedBufferAttribute(new Float32Array(PACK_MAX * 4), 4).setUsage(DynamicDrawUsage);
        const hitPosAttr = new InstancedBufferAttribute(new Float32Array(PACK_MAX * 4), 4).setUsage(DynamicDrawUsage);
        packGeo.setAttribute('aInstPhase', phaseAttr);
        packGeo.setAttribute('aInstReveal', revealAttr);
        packGeo.setAttribute('aInstTint', tintAttr);
        packGeo.setAttribute('aInstHitPos', hitPosAttr);
        const pMatObj = createPackWolfMaterial(mapTex, entry.bboxMin, entry.bboxMax);
        const pMesh = new InstancedMesh(packGeo, pMatObj.mat, PACK_MAX);
        pMesh.visible = false;
        pMesh.frustumCulled = false;
        pMesh.count = 0;
        parent.add(pMesh);
        packObj = { mesh: pMesh, geo: packGeo, matObj: pMatObj, phaseAttr, revealAttr, tintAttr, hitPosAttr };
      }
    });

    return entry;
  }

  function ensureLoaded(id) {
    return entries.get(id) ?? loadHero(id);
  }

  function hideAllExcept(activeId = null) {
    for (const [id, entry] of entries) {
      if (entry.mesh && id !== activeId) entry.mesh.visible = false;
    }
  }

  function sync(id, {
    visible = true, pos, quat, scale = 1, time = 0, animPhase = 0,
    wakeAmount = 0, hitPulse = 0, turnRate = 0, pitchRate = 0,
    zoneReveal, zoneHitPos, zoneTint, zoneRainbow, trialWash = false,
  } = {}) {
    hideAllExcept(visible ? id : null);
    if (!id || !visible) return;
    const entry = ensureLoaded(id);
    if (!entry?.ready || !entry.mesh || !entry.matObj) return;

    const { mesh, matObj, rotQ } = entry;
    mesh.visible = true;
    mesh.position.copy(pos);
    mesh.quaternion.copy(quat).multiply(rotQ);
    mesh.scale.setScalar(scale);

    const u = matObj.mat.userData?.shader?.uniforms ?? matObj.uniforms;
    u.uTime.value = time;
    u.uAnimPhase.value = animPhase;
    if (u.uTrialWash) {
      u.uTrialWash.value = trialWash;
      if (trialWash) u.uRexMask.value ??= makeRexMask();
    }
    u.uWakeAmount.value = wakeAmount;
    u.uHitPulse.value = hitPulse;
    u.uTurnRate.value = turnRate;
    u.uPitchRate.value = pitchRate;
    for (let i = 0; i < 4; i++) {
      u.uZoneReveal.value[i] = zoneReveal[i];
      u.uZoneHitPos.value[i].copy(zoneHitPos[i]);
      u.uZoneTint.value[i].setHex(zoneTint[i] ?? 0xffffff);
      u.uZoneRainbow.value[i] = zoneRainbow?.[i] ? 1 : 0;
    }
  }

  // Sync the 5 running Pack Wolves in a single InstancedMesh draw call
  function syncPack(pups, time = 0) {
    if (!packObj) return;
    if (!pups || pups.length === 0) {
      packObj.mesh.visible = false;
      packObj.mesh.count = 0;
      return;
    }
    const { mesh, matObj, phaseAttr, revealAttr, tintAttr, hitPosAttr } = packObj;
    const n = Math.min(PACK_MAX, pups.length);
    for (let i = 0; i < n; i++) {
      const p = pups[i];
      _dummy.position.copy(p.pos);
      _dummy.quaternion.copy(p.quat);
      _dummy.scale.setScalar(p.renderScale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      phaseAttr.array[i] = p.animPhase;
      revealAttr.array[i] = p.reveal;
      _col.setHex(p.paintColor ?? 0xffffff);
      tintAttr.array[i * 4] = _col.r;
      tintAttr.array[i * 4 + 1] = _col.g;
      tintAttr.array[i * 4 + 2] = _col.b;
      tintAttr.array[i * 4 + 3] = p.rainbow ? 1 : 0;
      hitPosAttr.array[i * 4] = p.hitLocal?.x ?? 0;
      hitPosAttr.array[i * 4 + 1] = p.hitLocal?.y ?? 0;
      hitPosAttr.array[i * 4 + 2] = p.hitLocal?.z ?? 0;
      hitPosAttr.array[i * 4 + 3] = p.hitPulse ?? 0;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    phaseAttr.needsUpdate = true;
    revealAttr.needsUpdate = true;
    tintAttr.needsUpdate = true;
    hitPosAttr.needsUpdate = true;
    const u = matObj.mat.userData?.shader?.uniforms ?? matObj.uniforms;
    u.uTime.value = time;
  }

  function getBounds(id) {
    const entry = entries.get(id);
    const cfg = getHeroConfig(id);
    if (entry?.ready) {
      return {
        bboxMin: entry.bboxMin,
        bboxMax: entry.bboxMax,
        hitSpheres: entry.hitSpheres,
        zoneOrigins: entry.zoneOrigins,
        rotQ: entry.rotQ,
      };
    }
    return {
      bboxMin: DEFAULT_BBOX.min,
      bboxMax: DEFAULT_BBOX.max,
      hitSpheres: FALLBACK_HIT_SPHERES[cfg.zoneMode] ?? FALLBACK_HIT_SPHERES.spine4,
      zoneOrigins: FALLBACK_ZONE_ORIGINS[cfg.zoneMode] ?? FALLBACK_ZONE_ORIGINS.spine4,
      rotQ: _rotQ.identity(),
    };
  }

  function dispose() {
    disposed = true;
    if (packObj) {
      packObj.mesh.removeFromParent();
      packObj.geo.dispose();
      packObj.matObj.mat.dispose();
      packObj.mesh.dispose();
      packObj = null;
    }
    for (const entry of entries.values()) {
      if (entry.mesh) {
        entry.mesh.removeFromParent();
        entry.mesh = null;
      }
      entry.geo?.dispose(); entry.geo = null;
      entry.mapTex?.dispose(); entry.mapTex = null;
      entry.matObj?.uniforms.uRexMask?.value?.dispose();
      entry.matObj?.mat?.dispose(); entry.matObj = null;
    }
    entries.clear();
  }

  return {
    ensureLoaded,
    sync,
    syncPack,
    hideAll: () => { hideAllExcept(null); if (packObj) { packObj.mesh.visible = false; packObj.mesh.count = 0; } },
    getBounds,
    get entries() { return entries; },
    dispose,
  };
}
