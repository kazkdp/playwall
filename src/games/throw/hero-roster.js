// Config-driven GLB Origami Hero system (HERO_ROSTER) for Throw!.
// Loads verified flying, swimming & floor-walking .glb assets lazily on the main thread
// via Three.js GLTFLoader (required for embedded WebP BaseColor textures), caches
// geometries/textures per game session, aligns floor walkers flush to y = 0 via -bbox.min.y,
// drives GPU flap / swim / walk vertex rigs (zero bones), renders the 5-wolf pack in 1 single
// InstancedMesh draw call sharing hero_wolf.glb, and applies 100% thrown-ball 3-stop
// watercolour recolouring with dark sumi-ink eye/crease protection.
import {
  Mesh, InstancedMesh, InstancedBufferAttribute, DynamicDrawUsage, MeshStandardMaterial,
  Vector3, Quaternion, Matrix4, Euler, Color, DoubleSide, SRGBColorSpace,
} from '@iwsdk/core';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Detect .glb files actually present in src/games/throw/assets/ (Vite macro in browser; Node-safe fallback)
let GLB_URLS = {};
try {
  GLB_URLS = import.meta.glob('./assets/*.glb', { query: '?url', import: 'default', eager: true });
} catch {
  GLB_URLS = {};
}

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
    floorWalker: true,
    rig: 'walk_biped',
    zoneMode: 'vertical4',
    scale: 1.0,
    rotOffset: [0, 0, 0],
    flapHz: 1.18,
    tailAmp: 0.28,
    walkSpeed: 0.78,
    shadowR: 0.68,
    audioFreq: 165,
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
    floorWalker: true,
    rig: 'walk_stilt',
    zoneMode: 'vertical4',
    scale: 1.0,
    rotOffset: [0, 0, 0],
    flapHz: 1.20,
    tailAmp: 0.12,
    walkSpeed: 0.66,
    shadowR: 0.68,
    audioFreq: 290,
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
    floorWalker: true,
    rig: 'walk_quad',
    zoneMode: 'spine4',
    hasPack: true,
    packCount: 5,
    packScale: 0.36,
    scale: 1.0,
    rotOffset: [0, 0, 0],
    flapHz: 1.65,
    tailAmp: 0.42,
    walkSpeed: 1.16,
    shadowR: 0.48,
    audioFreq: 340,
    orbitPreset: 'floorProwl',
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
    floorWalker: true,
    rig: 'walk_tentacle',
    zoneMode: 'vertical4',
    zoneVariant: 'octopus',
    scale: 1.0,
    rotOffset: [0, 0, 0],
    flapHz: 1.05,
    tailAmp: 0.16,
    walkSpeed: 0.62,
    shadowR: 0.72,
    audioFreq: 230,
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

// Interleaved 11-Hero Chapter Progression (skips any .glb not present in assets/)
export const HERO_SEQUENCE = [
  'dragon', 'trex', 'koi', 'mantis', 'phoenix', 'wolf',
  'hammerhead', 'octopus', 'whale', 'owl', 'turtle',
];

export const WOLF_PACK_CAPACITY = 5;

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

export function isFloorWalkerHero(id) {
  return Boolean(HERO_ROSTER[id]?.floorWalker);
}

// Default bounding boxes & hit spheres (used briefly while async GLB loads, then replaced from geometry.boundingBox)
const DEFAULT_BBOX = {
  min: new Vector3(-0.75, -0.25, -0.75),
  max: new Vector3(0.75, 0.25, 0.75),
};
const DEFAULT_WALKER_BBOX = {
  min: new Vector3(-0.60, 0.0, -0.90),
  max: new Vector3(0.60, 1.65, 0.90),
};

export function deriveHitSpheres(min, max, zoneMode, zoneVariant = null, floorWalker = false) {
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;
  const hx = (max.x - min.x) * 0.5;
  const hy = (max.y - min.y) * 0.5;
  const hz = (max.z - min.z) * 0.5;
  const h = max.y - min.y;
  const clampR = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  if (zoneMode === 'vertical4') {
    if (zoneVariant === 'octopus') {
      // Octopus: Zone 0 Top Mantle Dome, Zone 1 Front Tentacles, Zone 2 Left Tentacles, Zone 3 Right/Rear Tentacles
      return [
        { pos: new Vector3(cx, min.y + h * 0.76, cz - hz * 0.12), r: clampR(Math.max(hx * 0.54, h * 0.24), 0.30, 0.38), zone: 0 },
        { pos: new Vector3(cx, min.y + h * 0.28, max.z * 0.56), r: clampR(Math.max(hx * 0.46, 0.30), 0.28, 0.38), zone: 1 },
        { pos: new Vector3(min.x * 0.56, min.y + h * 0.26, cz), r: clampR(Math.max(hx * 0.46, 0.30), 0.28, 0.38), zone: 2 },
        { pos: new Vector3(max.x * 0.56, min.y + h * 0.26, cz), r: clampR(Math.max(hx * 0.46, 0.30), 0.28, 0.38), zone: 3 },
        { pos: new Vector3(cx, min.y + h * 0.28, min.z * 0.56), r: clampR(Math.max(hx * 0.46, 0.30), 0.28, 0.38), zone: 3 },
      ];
    }
    // Mantis & T-Rex: Zone 0 Head/Jaw/Scythes, Zone 1 Upper Torso/Back, Zone 2 Left Legs/Tail, Zone 3 Right Legs/Lower Body
    return [
      { pos: new Vector3(cx, min.y + h * 0.80, cz + hz * 0.48), r: clampR(Math.max(hx * 0.52, h * 0.19), 0.28, 0.38), zone: 0 },
      { pos: new Vector3(cx, min.y + h * 0.56, cz + hz * 0.06), r: clampR(Math.max(hx * 0.56, h * 0.20), 0.30, 0.38), zone: 1 },
      { pos: new Vector3(min.x * 0.52, min.y + h * 0.26, cz + hz * 0.08), r: clampR(Math.max(hx * 0.48, h * 0.18), 0.28, 0.38), zone: 2 },
      { pos: new Vector3(max.x * 0.52, min.y + h * 0.26, cz + hz * 0.08), r: clampR(Math.max(hx * 0.48, h * 0.18), 0.28, 0.38), zone: 3 },
      { pos: new Vector3(cx, min.y + h * 0.34, min.z * 0.58), r: clampR(Math.max(hx * 0.48, hz * 0.24), 0.28, 0.38), zone: 2 },
    ];
  }

  if (zoneMode === 'spine4') {
    const lo = floorWalker ? 0.28 : 0.24;
    const hi = floorWalker ? 0.38 : 0.36;
    const yMid = floorWalker ? min.y + h * 0.54 : cy;
    return [
      { pos: new Vector3(cx, floorWalker ? min.y + h * 0.70 : cy + hy * 0.06, max.z * 0.72), r: clampR(Math.max(hx * 0.52, hz * 0.30, lo), lo, hi), zone: 0 },
      { pos: new Vector3(cx, yMid, cz + hz * 0.18), r: clampR(Math.max(hx * 0.52, hz * 0.32, lo), lo, hi), zone: 1 },
      { pos: new Vector3(min.x * 0.56, yMid, cz + hz * 0.14), r: clampR(Math.max(hx * 0.42, lo), floorWalker ? 0.28 : 0.22, hi), zone: 1 },
      { pos: new Vector3(max.x * 0.56, yMid, cz - hz * 0.24), r: clampR(Math.max(hx * 0.42, lo), floorWalker ? 0.28 : 0.22, hi), zone: 2 },
      { pos: new Vector3(cx, yMid, min.z * 0.70), r: clampR(Math.max(hx * 0.45, hz * 0.30, lo), lo, hi), zone: 3 },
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

export function deriveZoneOrigins(min, max, zoneMode, zoneVariant = null) {
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;
  const hz = (max.z - min.z) * 0.5;
  const h = max.y - min.y;

  if (zoneMode === 'vertical4') {
    if (zoneVariant === 'octopus') {
      return [
        new Vector3(cx, min.y + h * 0.78, cz),
        new Vector3(cx, min.y + h * 0.25, max.z * 0.55),
        new Vector3(min.x * 0.55, min.y + h * 0.25, cz),
        new Vector3(max.x * 0.55, min.y + h * 0.25, cz - hz * 0.20),
      ];
    }
    return [
      new Vector3(cx, min.y + h * 0.80, cz + hz * 0.45),
      new Vector3(cx, min.y + h * 0.55, cz),
      new Vector3(min.x * 0.45, min.y + h * 0.25, cz - hz * 0.15),
      new Vector3(max.x * 0.45, min.y + h * 0.25, cz + hz * 0.05),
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
  vertical4: deriveHitSpheres(DEFAULT_WALKER_BBOX.min, DEFAULT_WALKER_BBOX.max, 'vertical4'),
  octopus4: deriveHitSpheres(DEFAULT_WALKER_BBOX.min, DEFAULT_WALKER_BBOX.max, 'vertical4', 'octopus'),
};
export const FALLBACK_ZONE_ORIGINS = {
  winged4: deriveZoneOrigins(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'winged4'),
  spine4: deriveZoneOrigins(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'spine4'),
  vertical4: deriveZoneOrigins(DEFAULT_WALKER_BBOX.min, DEFAULT_WALKER_BBOX.max, 'vertical4'),
  octopus4: deriveZoneOrigins(DEFAULT_WALKER_BBOX.min, DEFAULT_WALKER_BBOX.max, 'vertical4', 'octopus'),
};

function rigTypeCode(config) {
  if (config.rig === 'swim') return config.swimAxis === 'vertical' ? 2.0 : 1.0;
  if (config.rig === 'walk_biped') return 3.0;
  if (config.rig === 'walk_stilt') return 4.0;
  if (config.rig === 'walk_tentacle') return 5.0;
  if (config.rig === 'walk_quad') return 6.0;
  return 0.0;
}

function zoneModeCode(config) {
  if (config.zoneMode === 'vertical4') return config.zoneVariant === 'octopus' ? 3.0 : 2.0;
  if (config.zoneMode === 'spine4') return 1.0;
  return 0.0;
}

// Shared cardstock & 100% ball-colour 3-stop watercolour material factory (flyers, swimmers, & floor walkers)
export function createOrigamiHeroMaterial(baseColorTex, config, bboxMin = DEFAULT_BBOX.min, bboxMax = DEFAULT_BBOX.max) {
  const rigType = rigTypeCode(config);
  const zoneMode = zoneModeCode(config);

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
  mat.customProgramCacheKey = () => 'playwall-throw-origami-hero-v2';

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
  float _walkFlurry = 1.0 + uHitPulse * 0.45;

  if (uRigType < 0.5) {
    // Rig A — FLAP (Dragon, Phoenix, Owl, Sea Turtle): true angular shoulder-hinge rotation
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
    // Rig B1 — SWIM HORIZONTAL (Koi, Hammerhead): fluid S-curve body/tail whip + subtle fin flutter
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
    // Rig B2 — SWIM VERTICAL (Humpback Whale): majestic vertical spine undulation + sweeping side-fin glide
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
    // Rig C1 — WALK_BIPED (Colossus T-Rex): alternating hip-hinge stride, heavy stomp-bob & counterbalance tail
    float _hipY = mix(uBBoxMin.y, uBBoxMax.y, 0.44);
    float _legMask = 1.0 - smoothstep(0.36, 0.46, _norm.y);
    if (_legMask > 0.001) {
      float _legSide = position.x < 0.0 ? 1.0 : -1.0;
      float _strideSin = sin(uAnimPhase) * _legSide;
      float _ang = _strideSin * 0.42 * _legMask * _walkFlurry;
      float _dy = _p.y - _hipY;
      float _c = cos(_ang), _s = sin(_ang);
      _p.z += -_dy * _s;
      _p.y = _hipY + _dy * _c;
      // Lift foot cleanly on forward swing, plant firmly on push-back
      float _footT = clamp((0.44 - _norm.y) / 0.44, 0.0, 1.0);
      _p.y += max(0.0, _strideSin) * _legMask * _footT * _span.y * 0.095 * _walkFlurry;
    }
    // Heavy stomp-bob & subtle forward torso lean
    float _torso = smoothstep(0.34, 0.56, _norm.y);
    _p.y += abs(sin(uAnimPhase)) * _span.y * 0.032 * _torso;
    _p.z += smoothstep(0.44, 0.92, _norm.y) * (0.04 + 0.025 * cos(uAnimPhase * 2.0)) * _span.y;
    // Sweeping horizontal counterbalance tail wave (zNorm < 0.35)
    if (_norm.z < 0.35) {
      float _tT = clamp((0.35 - _norm.z) / 0.35, 0.0, 1.0);
      _p.x += sin(uAnimPhase - _tT * 2.6) * _tT * _tT * _span.x * uTailAmp;
    }
  } else if (uRigType < 4.5) {
    // Rig C2 — WALK_STILT (Giant Stilt-Mantis): eerie diagonal-pair high stilt steps + thorax sway + scythe bob
    float _hipY = mix(uBBoxMin.y, uBBoxMax.y, 0.56);
    float _stiltMask = 1.0 - smoothstep(0.48, 0.58, _norm.y);
    if (_stiltMask > 0.001) {
      float _diag = (position.x >= 0.0 ? 1.0 : -1.0) * (position.z >= 0.0 ? 1.0 : -1.0);
      float _ph = uAnimPhase + (_diag > 0.0 ? 0.0 : 3.14159265);
      float _ang = sin(_ph) * 0.36 * _stiltMask * _walkFlurry;
      float _dy = _p.y - _hipY;
      _p.z += -_dy * sin(_ang);
      _p.y = _hipY + _dy * cos(_ang);
      float _footT = clamp((0.56 - _norm.y) / 0.56, 0.0, 1.0);
      _p.y += max(0.0, cos(_ph)) * _stiltMask * _footT * _span.y * 0.14 * _walkFlurry;
    }
    float _upper = smoothstep(0.50, 0.92, _norm.y);
    _p.x += sin(uAnimPhase * 0.5) * _upper * _span.x * 0.065;
    _p.y += sin(uAnimPhase * 2.0) * _upper * _span.y * 0.018;
    // Raised scythe forelimbs rhythmic bob (yNorm > 0.56 && zNorm > 0.5)
    float _scythe = smoothstep(0.54, 0.64, _norm.y) * smoothstep(0.46, 0.62, _norm.z);
    _p.y += sin(uAnimPhase * 1.5 + 0.6) * _scythe * _span.y * 0.055 * _walkFlurry;
    _p.z += cos(uAnimPhase * 1.5) * _scythe * _span.z * 0.035;
  } else if (uRigType < 5.5) {
    // Rig C3 — WALK_TENTACLE (Massive Walking Octopus): 8 radial out-of-phase crawling tentacles + breathing dome
    float _tentMask = 1.0 - smoothstep(0.46, 0.60, _norm.y);
    if (_tentMask > 0.001) {
      float _ang = atan(position.z, position.x);
      float _rad = length(position.xz);
      float _radNorm = clamp(_rad / max(_halfW, 0.05), 0.0, 1.0);
      float _rip = sin(uAnimPhase * 1.6 + _ang * 4.0 - _radNorm * 2.4);
      float _outCurl = cos(uAnimPhase * 1.6 + _ang * 4.0 - _radNorm * 1.8) * _tentMask * _radNorm * _halfW * 0.14 * _walkFlurry;
      vec2 _dirXZ = _rad > 0.001 ? (position.xz / _rad) : vec2(0.0);
      _p.xz += _dirXZ * _outCurl;
      _p.y += max(0.0, _rip) * _tentMask * _radNorm * _span.y * 0.14 * _walkFlurry;
    }
    float _dome = smoothstep(0.48, 0.68, _norm.y);
    float _breath = sin(uAnimPhase * 1.1) * 0.055 * _dome;
    _p.xz *= (1.0 + _breath);
    _p.y += sin(uAnimPhase * 1.6) * _span.y * 0.035 * _dome;
    _p.z += cos(uAnimPhase * 1.1) * _span.z * 0.025 * _dome;
  } else {
    // Rig C4 — WALK_QUAD (Timber Wolf Alpha): diagonal-trot loping stride, galloping spine flex & wagging tail
    float _hipY = mix(uBBoxMin.y, uBBoxMax.y, 0.50);
    float _legMask = 1.0 - smoothstep(0.42, 0.52, _norm.y);
    if (_legMask > 0.001) {
      float _diag = (position.x >= 0.0 ? 1.0 : -1.0) * (position.z >= 0.0 ? 1.0 : -1.0);
      float _ph = uAnimPhase + (_diag > 0.0 ? 0.0 : 3.14159265);
      float _ang = sin(_ph) * 0.54 * _legMask * _walkFlurry;
      float _dy = _p.y - _hipY;
      _p.z += -_dy * sin(_ang);
      _p.y = _hipY + _dy * cos(_ang);
      float _footT = clamp((0.50 - _norm.y) / 0.50, 0.0, 1.0);
      _p.y += max(0.0, cos(_ph)) * _legMask * _footT * _span.y * 0.12 * _walkFlurry;
    }
    float _spine = smoothstep(0.44, 0.72, _norm.y);
    _p.y += sin(uAnimPhase * 2.0 - _norm.z * 2.8) * _span.y * 0.045 * _spine;
    if (_norm.z < 0.25) {
      float _tailW = clamp((0.25 - _norm.z) / 0.25, 0.0, 1.0);
      _p.x += sin(uAnimPhase * 2.4 - _tailW * 2.2) * _tailW * _tailW * _span.x * uTailAmp;
      _p.y += abs(cos(uAnimPhase * 2.4)) * _tailW * _span.y * 0.05;
    }
  }

  // Live turn & pitch spine-curvature bend (gentler yaw bend for grounded walkers so feet stay planted)
  if (uRigType < 2.5) {
    _p.x += clamp(uTurnRate, -1.2, 1.2) * position.z * position.z * 0.52;
    _p.y += clamp(uPitchRate, -0.8, 0.8) * position.z * position.z * 0.34;
    // Elastic hit reaction swell (+7%)
    _p *= (1.0 + uHitPulse * 0.07);
  } else {
    _p.x += clamp(uTurnRate, -1.0, 1.0) * position.z * position.z * 0.14 * smoothstep(0.25, 0.65, _norm.y);
    // Startled hop/recoil + elastic swell (+8%) on paint hit
    _p.y += uHitPulse * _span.y * 0.14;
    _p.z -= uHitPulse * _norm.y * _span.z * 0.06;
    _p.xz *= (1.0 + uHitPulse * 0.08);
    _p.y *= (1.0 + uHitPulse * 0.08);
    _p.y = max(_p.y, 0.0);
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
varying vec3 vOrigPos;
varying vec3 vLocalPos;
varying vec3 vNormPos;
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 _texCol = diffuseColor.rgb;
  vec3 _fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  if (!gl_FrontFacing) _fn = -_fn;
  vec3 _vd = normalize(vViewPosition);
  float _key = clamp(dot(_fn, normalize(vec3(0.42, 0.78, 0.46))) * 0.5 + 0.5, 0.0, 1.0);
  float _inkEdge = pow(1.0 - clamp(abs(dot(_fn, _vd)), 0.0, 1.0), 2.5);
  float _grain = (sin(vOrigPos.x * 110.0 + vOrigPos.z * 95.0) + cos(vOrigPos.y * 120.0 - vOrigPos.x * 80.0)) * 0.012;

  // Luminance-only texture read: protects dark ink eyes & crease shading without leaking raw RGB
  float _luma = dot(_texCol, vec3(0.299, 0.587, 0.114));
  float _shade = clamp((_luma - 0.14) / 0.72, 0.0, 1.0);
  float _inkMask = smoothstep(0.10, 0.24, _luma);

  // Unpainted warm cream-ivory cardstock (#f4ede0) with graphite/sumi-ink grazing edge darkening
  vec3 _cardstock = vec3(0.957, 0.929, 0.878)
    * mix(vec3(0.58, 0.60, 0.68), vec3(1.04, 1.01, 0.96), smoothstep(0.10, 0.90, _key))
    * (1.0 - _inkEdge * 0.36) * (1.0 + _grain);
  _cardstock = mix(vec3(0.16, 0.13, 0.11), _cardstock, mix(0.32, 1.0, _inkMask));

  // Normalized 4 anatomical zones (winged4, spine4, vertical4 tall walker, or vertical4 octopus)
  float _rev = 0.0;
  vec3 _hitP = vec3(0.0);
  vec3 _tint = vec3(1.0);
  float _isRb = 0.0;
  if (uZoneMode < 0.5) {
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
    // vertical4 (T-Rex & Mantis): 0=Head/Jaw/Scythes, 1=Upper Torso/Back, 2=Left Legs/Tail, 3=Right Legs/Lower
    if (vNormPos.y >= 0.64 || (vNormPos.y >= 0.50 && vNormPos.z > 0.62)) {
      _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
    } else if (vNormPos.y >= 0.38) {
      _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
    } else if (vNormPos.x < 0.50 || vNormPos.z < 0.28) {
      _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2]; _isRb = uZoneRainbow[2];
    } else {
      _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3]; _isRb = uZoneRainbow[3];
    }
  } else {
    // vertical4 (Octopus): 0=Top Mantle Dome, 1=Front Tentacles, 2=Left Tentacles, 3=Right/Rear Tentacles
    if (vNormPos.y >= 0.54) {
      _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
    } else if (vNormPos.z >= 0.56) {
      _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
    } else if (vNormPos.x < 0.50) {
      _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2]; _isRb = uZoneRainbow[2];
    } else {
      _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3]; _isRb = uZoneRainbow[3];
    }
  }

  // Wet-ink expanding pigment reveal normalized to hero bounds
  float _mask = 0.0;
  float _wetEdge = 0.0;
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

  // 100% ball-colour 3-stop watercolour ramp (+ vivid iridescent Rainbow wildcard cycle)
  vec3 _zoneCol = _tint;
  if (_isRb > 0.5) {
    float _rbBand = fract(vLocalPos.x * 1.5 + vLocalPos.z * 1.3 + uTime * 0.45);
    _zoneCol = clamp(abs(mod(_rbBand * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  }
  vec3 _deepCol = _zoneCol * 0.40;
  vec3 _midCol = _zoneCol;
  vec3 _lightCol = mix(_zoneCol, vec3(1.0, 0.96, 0.88), 0.48);
  vec3 _wc = mix(_deepCol, _midCol, smoothstep(0.0, 0.55, _shade));
  _wc = mix(_wc, _lightCol, smoothstep(0.45, 1.0, _shade));
  _wc = mix(vec3(0.086, 0.071, 0.063), _wc, _inkMask);

  vec3 _painted = _wc
    * mix(vec3(0.76, 0.77, 0.82), vec3(1.06, 1.03, 0.98), smoothstep(0.10, 0.90, _key))
    * (1.0 - _inkEdge * 0.18) * (1.0 - _wetEdge * 0.18);

  diffuseColor.rgb = mix(_cardstock, _painted, _mask);`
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

// Single-draw-call InstancedMesh shader material for the 5 running Timber Wolf Pack members
// Shares the exact hero_wolf.glb geometry & texture with per-instance stride & 1-hit watercolour reveal!
export function createWolfPackMaterial(baseColorTex, bboxMin, bboxMax) {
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
  mat.customProgramCacheKey = () => 'playwall-throw-origami-wolf-pack-v1';

  mat.onBeforeCompile = sh => {
    for (const k of Object.keys(uniforms)) sh.uniforms[k] = uniforms[k];
    mat.userData.shader = sh;

    sh.vertexShader = `
uniform float uTime;
uniform vec3 uBBoxMin;
uniform vec3 uBBoxMax;
attribute float aInstPhase;
attribute float aInstReveal;
attribute vec4 aInstTint;
attribute vec4 aInstHitPos;
varying vec3 vOrigPos;
varying vec3 vLocalPos;
varying float vReveal;
varying vec4 vTint;
varying vec3 vHitPos;
` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vOrigPos = position;
  vec3 _span = max(uBBoxMax - uBBoxMin, vec3(0.001));
  vec3 _norm = clamp((position - uBBoxMin) / _span, 0.0, 1.0);
  vec3 _p = transformed;
  float _hitPulse = aInstHitPos.w;
  float _walkFlurry = 1.0 + _hitPulse * 0.55;

  // walk_quad stride per pack wolf via aInstPhase
  float _hipY = mix(uBBoxMin.y, uBBoxMax.y, 0.50);
  float _legMask = 1.0 - smoothstep(0.42, 0.52, _norm.y);
  if (_legMask > 0.001) {
    float _diag = (position.x >= 0.0 ? 1.0 : -1.0) * (position.z >= 0.0 ? 1.0 : -1.0);
    float _ph = aInstPhase + (_diag > 0.0 ? 0.0 : 3.14159265);
    float _ang = sin(_ph) * 0.56 * _legMask * _walkFlurry;
    float _dy = _p.y - _hipY;
    _p.z += -_dy * sin(_ang);
    _p.y = _hipY + _dy * cos(_ang);
    float _footT = clamp((0.50 - _norm.y) / 0.50, 0.0, 1.0);
    _p.y += max(0.0, cos(_ph)) * _legMask * _footT * _span.y * 0.13 * _walkFlurry;
  }
  float _spine = smoothstep(0.44, 0.72, _norm.y);
  _p.y += sin(aInstPhase * 2.0 - _norm.z * 2.8) * _span.y * 0.048 * _spine;
  if (_norm.z < 0.25) {
    float _tailW = clamp((0.25 - _norm.z) / 0.25, 0.0, 1.0);
    _p.x += sin(aInstPhase * 2.5 - _tailW * 2.2) * _tailW * _tailW * _span.x * 0.44;
    _p.y += abs(cos(aInstPhase * 2.5)) * _tailW * _span.y * 0.06;
  }

  // Joyful yip-hop elastic swell (+10%) on hit + flush floor clamp
  _p.y += _hitPulse * _span.y * 0.15;
  _p *= (1.0 + _hitPulse * 0.10);
  _p.y = max(_p.y, 0.0);

  transformed = _p;
  vLocalPos = _p;
  vReveal = aInstReveal;
  vTint = aInstTint;
  vHitPos = aInstHitPos.xyz;`
    );

    sh.fragmentShader = `
uniform float uTime;
uniform vec3 uBBoxMin;
uniform vec3 uBBoxMax;
varying vec3 vOrigPos;
varying vec3 vLocalPos;
varying float vReveal;
varying vec4 vTint;
varying vec3 vHitPos;
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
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

  vec3 _cardstock = vec3(0.957, 0.929, 0.878)
    * mix(vec3(0.58, 0.60, 0.68), vec3(1.04, 1.01, 0.96), smoothstep(0.10, 0.90, _key))
    * (1.0 - _inkEdge * 0.36) * (1.0 + _grain);
  _cardstock = mix(vec3(0.16, 0.13, 0.11), _cardstock, mix(0.32, 1.0, _inkMask));

  float _mask = 0.0;
  float _wetEdge = 0.0;
  if (vReveal > 0.001) {
    vec3 _bSpan = max(uBBoxMax - uBBoxMin, vec3(0.001));
    float _dist = length((vOrigPos - vHitPos) / _bSpan);
    float _n = sin(vOrigPos.x * 38.0 + vOrigPos.z * 31.0) * 0.038
             + cos(vOrigPos.y * 44.0 - vOrigPos.x * 29.0) * 0.028;
    float _front = vReveal * 1.45;
    _mask = 1.0 - smoothstep(_front - 0.12, _front + 0.04, _dist + _n);
    _mask = max(_mask, smoothstep(0.92, 1.0, vReveal));
    _wetEdge = (1.0 - abs(_mask * 2.0 - 1.0)) * step(0.01, _mask) * step(_mask, 0.99) * (1.0 - smoothstep(0.90, 1.0, vReveal));
  }

  vec3 _zoneCol = vTint.rgb;
  if (vTint.w > 0.5) {
    float _rbBand = fract(vLocalPos.x * 1.8 + vLocalPos.z * 1.5 + uTime * 0.50);
    _zoneCol = clamp(abs(mod(_rbBand * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  }
  vec3 _deepCol = _zoneCol * 0.40;
  vec3 _midCol = _zoneCol;
  vec3 _lightCol = mix(_zoneCol, vec3(1.0, 0.96, 0.88), 0.48);
  vec3 _wc = mix(_deepCol, _midCol, smoothstep(0.0, 0.55, _shade));
  _wc = mix(_wc, _lightCol, smoothstep(0.45, 1.0, _shade));
  _wc = mix(vec3(0.086, 0.071, 0.063), _wc, _inkMask);

  vec3 _painted = _wc
    * mix(vec3(0.76, 0.77, 0.82), vec3(1.06, 1.03, 0.98), smoothstep(0.10, 0.90, _key))
    * (1.0 - _inkEdge * 0.18) * (1.0 - _wetEdge * 0.18);

  diffuseColor.rgb = mix(_cardstock, _painted, _mask);`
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

// Lazy per-session GLB Hero pool ensuring strictly 1 active Hero draw call (+ 1 InstancedMesh draw call for the 5-wolf pack)
export function createHeroPool(parent) {
  const entries = new Map();
  const loader = new GLTFLoader();
  const _rotQ = new Quaternion();
  const _eul = new Euler();
  const _mat = new Matrix4();
  const _scl = new Vector3();
  const _col = new Color();
  const _zeroMat = new Matrix4().makeScale(0, 0, 0);
  let disposed = false;

  // Shared-geometry InstancedMesh for the 5 running pack wolves (created lazily when hero_wolf.glb loads)
  let wolfPack = null;

  function initWolfPack(wolfEntry) {
    if (wolfPack || disposed || !wolfEntry?.geo) return;
    const geo = wolfEntry.geo;
    const cap = WOLF_PACK_CAPACITY;
    const aInstPhase = new InstancedBufferAttribute(new Float32Array(cap), 1);
    const aInstReveal = new InstancedBufferAttribute(new Float32Array(cap), 1);
    const aInstTint = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const aInstHitPos = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    aInstPhase.setUsage(DynamicDrawUsage);
    aInstReveal.setUsage(DynamicDrawUsage);
    aInstTint.setUsage(DynamicDrawUsage);
    aInstHitPos.setUsage(DynamicDrawUsage);
    // Attached to exact shared hero_wolf.glb geometry (unused by Alpha Mesh, read per-instance by InstancedMesh)
    geo.setAttribute('aInstPhase', aInstPhase);
    geo.setAttribute('aInstReveal', aInstReveal);
    geo.setAttribute('aInstTint', aInstTint);
    geo.setAttribute('aInstHitPos', aInstHitPos);

    const matObj = createWolfPackMaterial(wolfEntry.mapTex, wolfEntry.bboxMin, wolfEntry.bboxMax);
    const mesh = new InstancedMesh(geo, matObj.mat, cap);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    for (let i = 0; i < cap; i++) mesh.setMatrixAt(i, _zeroMat);
    parent.add(mesh);
    wolfPack = { mesh, matObj, cap, aInstPhase, aInstReveal, aInstTint, aInstHitPos };
  }

  function loadHero(id) {
    if (entries.has(id) || disposed) return entries.get(id) ?? null;
    const url = getHeroUrl(id);
    if (!url) return null;
    const cfg = getHeroConfig(id);
    const [rx, ry, rz] = cfg.rotOffset ?? [0, 0, 0];
    const rotQ = new Quaternion().setFromEuler(_eul.set(rx, ry, rz));
    const fbKey = cfg.zoneVariant === 'octopus' ? 'octopus4' : cfg.zoneMode;
    const fbBox = cfg.floorWalker ? DEFAULT_WALKER_BBOX : DEFAULT_BBOX;
    const entry = {
      id,
      cfg,
      rotQ,
      ready: false,
      mesh: null,
      geo: null,
      mapTex: null,
      matObj: null,
      floorOffsetY: 0,
      bboxMin: fbBox.min.clone(),
      bboxMax: fbBox.max.clone(),
      hitSpheres: FALLBACK_HIT_SPHERES[fbKey] ?? FALLBACK_HIT_SPHERES.winged4,
      zoneOrigins: FALLBACK_ZONE_ORIGINS[fbKey] ?? FALLBACK_ZONE_ORIGINS.winged4,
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
      // Flush Ground Alignment for all floor-walking Heroes: lowest foot/tentacle strictly at y = 0.0
      if (cfg.floorWalker && geo.boundingBox) {
        const offsetY = -geo.boundingBox.min.y;
        entry.floorOffsetY = offsetY;
        if (Math.abs(offsetY) > 1e-6) {
          geo.translate(0, offsetY, 0);
          geo.computeBoundingBox();
        }
      }
      if (geo.boundingBox) {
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
      entry.hitSpheres = deriveHitSpheres(entry.bboxMin, entry.bboxMax, cfg.zoneMode, cfg.zoneVariant, cfg.floorWalker);
      entry.zoneOrigins = deriveZoneOrigins(entry.bboxMin, entry.bboxMax, cfg.zoneMode, cfg.zoneVariant);
      entry.ready = true;

      if (cfg.hasPack) initWolfPack(entry);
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

  function hideWolfPack() {
    if (!wolfPack) return;
    wolfPack.mesh.visible = false;
    wolfPack.mesh.count = 0;
  }

  function syncWolfPack(packItems, time = 0) {
    if (!packItems?.length) {
      hideWolfPack();
      return;
    }
    const wolfEntry = ensureLoaded('wolf');
    if (!wolfEntry?.ready) return;
    if (!wolfPack) initWolfPack(wolfEntry);
    if (!wolfPack) return;

    const u = wolfPack.matObj.mat.userData?.shader?.uniforms ?? wolfPack.matObj.uniforms;
    u.uTime.value = time;

    let count = 0;
    for (let i = 0; i < packItems.length && count < wolfPack.cap; i++) {
      const w = packItems[i];
      if (!w || w.scale <= 0.01) continue;
      _scl.setScalar(w.scale);
      _mat.compose(w.pos, w.quat, _scl);
      wolfPack.mesh.setMatrixAt(count, _mat);
      wolfPack.aInstPhase.setX(count, w.animPhase ?? 0);
      wolfPack.aInstReveal.setX(count, w.reveal ?? 0);
      _col.setHex(w.tint ?? 0xffffff);
      wolfPack.aInstTint.setXYZW(count, _col.r, _col.g, _col.b, w.rainbow ? 1 : 0);
      const hp = w.hitPos;
      wolfPack.aInstHitPos.setXYZW(count, hp?.x ?? 0, hp?.y ?? 0.45, hp?.z ?? 0, w.hitPulse ?? 0);
      count++;
    }

    wolfPack.mesh.count = count;
    wolfPack.mesh.visible = count > 0;
    if (count > 0) {
      wolfPack.mesh.instanceMatrix.needsUpdate = true;
      wolfPack.aInstPhase.needsUpdate = true;
      wolfPack.aInstReveal.needsUpdate = true;
      wolfPack.aInstTint.needsUpdate = true;
      wolfPack.aInstHitPos.needsUpdate = true;
    }
  }

  function sync(id, {
    visible = true, pos, quat, scale = 1, time = 0, animPhase = 0,
    wakeAmount = 0, hitPulse = 0, turnRate = 0, pitchRate = 0,
    zoneReveal, zoneHitPos, zoneTint, zoneRainbow,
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
        floorOffsetY: entry.floorOffsetY,
      };
    }
    const fbKey = cfg.zoneVariant === 'octopus' ? 'octopus4' : cfg.zoneMode;
    const fbBox = cfg.floorWalker ? DEFAULT_WALKER_BBOX : DEFAULT_BBOX;
    return {
      bboxMin: fbBox.min,
      bboxMax: fbBox.max,
      hitSpheres: FALLBACK_HIT_SPHERES[fbKey] ?? FALLBACK_HIT_SPHERES.winged4,
      zoneOrigins: FALLBACK_ZONE_ORIGINS[fbKey] ?? FALLBACK_ZONE_ORIGINS.winged4,
      rotQ: _rotQ.identity(),
      floorOffsetY: 0,
    };
  }

  function dispose() {
    disposed = true;
    if (wolfPack) {
      wolfPack.mesh.removeFromParent();
      wolfPack.matObj.mat.dispose();
      wolfPack.mesh.dispose();
      wolfPack = null;
    }
    for (const entry of entries.values()) {
      if (entry.mesh) {
        entry.mesh.removeFromParent();
        entry.mesh = null;
      }
      entry.geo?.dispose(); entry.geo = null;
      entry.mapTex?.dispose(); entry.mapTex = null;
      entry.matObj?.mat?.dispose(); entry.matObj = null;
    }
    entries.clear();
  }

  return {
    ensureLoaded,
    sync,
    syncWolfPack,
    hideWolfPack,
    hideAll: () => { hideAllExcept(null); hideWolfPack(); },
    getBounds,
    get entries() { return entries; },
    get wolfPackMesh() { return wolfPack?.mesh ?? null; },
    dispose,
  };
}

