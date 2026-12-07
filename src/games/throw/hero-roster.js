// Config-driven GLB Origami Hero system (HERO_ROSTER) for Throw!.
// Loads verified flying & swimming .glb assets lazily on the main thread via Three.js GLTFLoader
// (required for embedded WebP BaseColor textures), caches geometries/textures per game session,
// normalizes bounds via uBBoxMin / uBBoxMax, drives GPU wing-flap & swim-undulation vertex rigs,
// and applies 100% thrown-ball 3-stop watercolour recolouring with dark sumi-ink eye/crease protection.
import {
  Mesh, MeshStandardMaterial, Vector3, Quaternion, Euler, Color, DoubleSide, SRGBColorSpace,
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

export const HERO_SEQUENCE = ['dragon', 'koi', 'phoenix', 'hammerhead', 'whale', 'owl', 'turtle'];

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

// Default bounding boxes & hit spheres (used briefly while async GLB loads, then replaced from geometry.boundingBox)
const DEFAULT_BBOX = {
  min: new Vector3(-0.75, -0.25, -0.75),
  max: new Vector3(0.75, 0.25, 0.75),
};

export function deriveHitSpheres(min, max, zoneMode) {
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;
  const hx = (max.x - min.x) * 0.5;
  const hy = (max.y - min.y) * 0.5;
  const hz = (max.z - min.z) * 0.5;
  const clampR = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  if (zoneMode === 'spine4') {
    return [
      { pos: new Vector3(cx, cy + hy * 0.06, max.z * 0.72), r: clampR(Math.max(hx * 0.52, hz * 0.30, 0.24), 0.24, 0.34), zone: 0 },
      { pos: new Vector3(cx, cy, cz + hz * 0.14), r: clampR(Math.max(hx * 0.52, hz * 0.32, 0.25), 0.25, 0.36), zone: 1 },
      { pos: new Vector3(min.x * 0.56, cy, cz + hz * 0.16), r: clampR(Math.max(hx * 0.42, 0.24), 0.22, 0.34), zone: 1 },
      { pos: new Vector3(max.x * 0.56, cy, cz - hz * 0.24), r: clampR(Math.max(hx * 0.42, 0.24), 0.22, 0.34), zone: 2 },
      { pos: new Vector3(cx, cy, min.z * 0.70), r: clampR(Math.max(hx * 0.45, hz * 0.30, 0.24), 0.24, 0.34), zone: 3 },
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
};
export const FALLBACK_ZONE_ORIGINS = {
  winged4: deriveZoneOrigins(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'winged4'),
  spine4: deriveZoneOrigins(DEFAULT_BBOX.min, DEFAULT_BBOX.max, 'spine4'),
};

// Shared cardstock & 100% ball-colour 3-stop watercolour material factory
export function createOrigamiHeroMaterial(baseColorTex, config, bboxMin = DEFAULT_BBOX.min, bboxMax = DEFAULT_BBOX.max) {
  const rigType = config.rig === 'swim'
    ? (config.swimAxis === 'vertical' ? 2.0 : 1.0)
    : 0.0;
  const zoneMode = config.zoneMode === 'spine4' ? 1.0 : 0.0;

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
  mat.customProgramCacheKey = () => 'playwall-throw-origami-hero-v1';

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
    // Torso counter-bob powered by wing downstroke
    _p.y -= 0.055 * sin(uAnimPhase);
    // Tail / royal plume wave behind z < 0.05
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
  } else {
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
  }

  // Live turn & pitch spine-curvature bend so every creature arcs organically into turns
  _p.x += clamp(uTurnRate, -1.2, 1.2) * position.z * position.z * 0.52;
  _p.y += clamp(uPitchRate, -0.8, 0.8) * position.z * position.z * 0.34;

  // Elastic hit reaction swell (+7%)
  _p *= (1.0 + uHitPulse * 0.07);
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

  // Normalized 4 anatomical zones (winged4 OR spine4 quarters nose -> tail)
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
  } else {
    if (vNormPos.z >= 0.75) {
      _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
    } else if (vNormPos.z >= 0.50) {
      _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
    } else if (vNormPos.z >= 0.25) {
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

// Lazy per-session GLB Hero pool ensuring strictly 1 active Hero draw call
export function createHeroPool(parent) {
  const entries = new Map();
  const loader = new GLTFLoader();
  const _rotQ = new Quaternion();
  const _eul = new Euler();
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
      hitSpheres: FALLBACK_HIT_SPHERES[cfg.zoneMode],
      zoneOrigins: FALLBACK_ZONE_ORIGINS[cfg.zoneMode],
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
      entry.hitSpheres = deriveHitSpheres(entry.bboxMin, entry.bboxMax, cfg.zoneMode);
      entry.zoneOrigins = deriveZoneOrigins(entry.bboxMin, entry.bboxMax, cfg.zoneMode);
      entry.ready = true;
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
      };
    }
    return {
      bboxMin: DEFAULT_BBOX.min,
      bboxMax: DEFAULT_BBOX.max,
      hitSpheres: FALLBACK_HIT_SPHERES[cfg.zoneMode],
      zoneOrigins: FALLBACK_ZONE_ORIGINS[cfg.zoneMode],
      rotQ: _rotQ.identity(),
    };
  }

  function dispose() {
    disposed = true;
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
    hideAll: () => hideAllExcept(null),
    getBounds,
    get entries() { return entries; },
    dispose,
  };
}
