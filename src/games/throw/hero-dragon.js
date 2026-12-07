// Articulated 1,260-triangle Hero Origami Dragon loader & custom watercolour reveal shader.
// Loaded on the main thread via Three.js GLTFLoader (required for embedded WebP BaseColor).
// Renders in 1 draw call with 4 anatomical paint zones, true shoulder-hinged wing flapping,
// live spine-curvature bending, luminance-preserving player-colour watercolour recolouring,
// and warm cream-ivory cardstock + sumi-ink edge contrast when unpainted.
import {
  Mesh, MeshStandardMaterial, Vector3, Color, DoubleSide, SRGBColorSpace,
} from '@iwsdk/core';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import heroDragonUrl from './assets/hero_dragon.glb?url';

export const HERO_DRAGON_SCALE = 1.40;

// 5 world-space hit spheres in local hero_dragon.glb coordinates (+Z nose, +Y horns, ±X wings)
// Mapped to the 4 anatomical paint zones: 0=Head/Neck, 1=Left Wing, 2=Right Wing, 3=Torso/Tail
export const DRAGON_HIT_SPHERES = [
  { pos: new Vector3(0, 0.04, 0.52), r: 0.26, zone: 0 },     // Head
  { pos: new Vector3(0, 0.0, 0.08), r: 0.28, zone: 3 },      // Chest -> Torso/Tail
  { pos: new Vector3(-0.44, 0.0, -0.02), r: 0.32, zone: 1 }, // Left Wing
  { pos: new Vector3(0.44, 0.0, -0.02), r: 0.32, zone: 2 },  // Right Wing
  { pos: new Vector3(0, 0.0, -0.46), r: 0.26, zone: 3 },     // Tail -> Torso/Tail
];

// Fallback reveal origins when cascading a repeat hit into an unpainted zone
export const ZONE_FALLBACK_ORIGINS = [
  new Vector3(0, 0.04, 0.22),   // 0: Head & Neck base
  new Vector3(-0.20, 0, 0.02),  // 1: Left Wing root
  new Vector3(0.20, 0, 0.02),   // 2: Right Wing root
  new Vector3(0, 0, 0.05),      // 3: Torso & Tail root
];

function makeHeroDragonMaterial(baseColorTex) {
  const uniforms = {
    uTime: { value: 0 },
    uFlapPhase: { value: 0 },
    uWakeAmount: { value: 0 },
    uHitPulse: { value: 0 },
    uTurnRate: { value: 0 },
    uPitchRate: { value: 0 },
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
  mat.customProgramCacheKey = () => 'playwall-throw-hero-dragon-v2';

  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uFlapPhase = uniforms.uFlapPhase;
    sh.uniforms.uWakeAmount = uniforms.uWakeAmount;
    sh.uniforms.uHitPulse = uniforms.uHitPulse;
    sh.uniforms.uTurnRate = uniforms.uTurnRate;
    sh.uniforms.uPitchRate = uniforms.uPitchRate;
    sh.uniforms.uZoneReveal = uniforms.uZoneReveal;
    sh.uniforms.uZoneHitPos = uniforms.uZoneHitPos;
    sh.uniforms.uZoneTint = uniforms.uZoneTint;
    sh.uniforms.uZoneRainbow = uniforms.uZoneRainbow;
    mat.userData.shader = sh;

    sh.vertexShader = `
uniform float uTime;
uniform float uFlapPhase;
uniform float uWakeAmount;
uniform float uHitPulse;
uniform float uTurnRate;
uniform float uPitchRate;
varying vec3 vOrigPos;
varying vec3 vLocalPos;
` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vOrigPos = position;
  vec3 _p = transformed;

  // 1. True angular shoulder-hinge wing flapping (abs(x) > 0.14)
  if (abs(position.x) > 0.14) {
    float _side = sign(position.x);
    float _rx = abs(position.x) - 0.14;
    float _ry = position.y;
    float _wingT = clamp(_rx / 0.57, 0.0, 1.0);
    float _maxAng = mix(0.65, 0.82, max(uHitPulse, uWakeAmount * 0.45));
    float _wPhase = uFlapPhase - _wingT * 0.65 - position.z * 0.45;
    float _ang = 0.12 + sin(_wPhase) * _maxAng;
    float _c = cos(_ang), _s = sin(_ang);
    _p.x = _side * (0.14 + _rx * _c - _ry * _s);
    _p.y = _rx * _s + _ry * _c;
  }

  // 2. Torso counter-bob powered by wing downstroke
  _p.y -= 0.06 * sin(uFlapPhase);

  // 3. Big pleated tail & spine whip behind z < 0.05 (+/-0.16m at tail tip)
  if (position.z < 0.05) {
    float _tailT = clamp((0.05 - position.z) / 0.75, 0.0, 1.0);
    float _tw = _tailT * _tailT;
    float _tAmp = mix(0.11, 0.16, max(uWakeAmount, uHitPulse));
    _p.y += sin(uFlapPhase * 1.08 - _tailT * 2.6) * _tw * _tAmp;
    _p.x += cos(uFlapPhase * 0.72 - _tailT * 2.2) * _tw * (_tAmp * 0.78);
  }

  // 4. Live turn-curvature spine bending (flexes into tight swirling arcs!)
  _p.x += clamp(uTurnRate, -1.2, 1.2) * position.z * position.z * 0.55;
  _p.y += clamp(uPitchRate, -0.8, 0.8) * position.z * position.z * 0.35;

  // 5. Elastic hit reaction swell (+7%)
  _p *= (1.0 + uHitPulse * 0.07);
  transformed = _p;
  vLocalPos = _p;`
    );

    sh.fragmentShader = `
uniform float uTime;
uniform float uZoneReveal[4];
uniform vec3 uZoneHitPos[4];
uniform vec3 uZoneTint[4];
uniform float uZoneRainbow[4];
varying vec3 vOrigPos;
varying vec3 vLocalPos;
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

  // Unpainted warm cream-ivory cardstock (#f4ede0) with sumi-ink grazing edge contrast
  vec3 _cardstock = vec3(0.957, 0.929, 0.878)
    * mix(vec3(0.58, 0.60, 0.68), vec3(1.04, 1.01, 0.96), smoothstep(0.10, 0.90, _key))
    * (1.0 - _inkEdge * 0.36) * (1.0 + _grain);

  // 4 anatomical zones in local space
  float _rev = 0.0;
  vec3 _hitP = vec3(0.0);
  vec3 _tint = vec3(1.0);
  float _isRb = 0.0;
  if (vOrigPos.z > 0.16 && abs(vOrigPos.x) < 0.24) {
    _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0]; _isRb = uZoneRainbow[0];
  } else if (vOrigPos.x <= -0.16) {
    _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1]; _isRb = uZoneRainbow[1];
  } else if (vOrigPos.x >= 0.16) {
    _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2]; _isRb = uZoneRainbow[2];
  } else {
    _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3]; _isRb = uZoneRainbow[3];
  }

  float _mask = 0.0;
  float _wetEdge = 0.0;
  if (_rev > 0.001) {
    float _dist = length(vOrigPos - _hitP);
    float _n = sin(vOrigPos.x * 38.0 + vOrigPos.z * 31.0) * 0.045
             + cos(vOrigPos.y * 44.0 - vOrigPos.x * 29.0) * 0.032;
    float _front = _rev * 1.15;
    _mask = 1.0 - smoothstep(_front - 0.11, _front + 0.03, _dist + _n);
    _mask = max(_mask, smoothstep(0.92, 1.0, _rev));
    _wetEdge = (1.0 - abs(_mask * 2.0 - 1.0)) * step(0.01, _mask) * step(_mask, 0.99) * (1.0 - smoothstep(0.90, 1.0, _rev));
  }

  // Luminance-preserving 3-stop watercolour recolouring driven 100% by uZoneTint (or Rainbow hue cycle)
  float _luma = dot(_texCol, vec3(0.299, 0.587, 0.114));
  float _shade = clamp((_luma - 0.14) / 0.72, 0.0, 1.0);
  float _inkMask = smoothstep(0.10, 0.24, _luma);
  vec3 _zoneCol = _tint;
  if (_isRb > 0.5) {
    float _rbBand = fract(vLocalPos.x * 1.6 + vLocalPos.z * 1.4 + uTime * 0.45);
    _zoneCol = clamp(abs(mod(_rbBand * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  }
  vec3 _deepCol = _zoneCol * 0.42;
  vec3 _midCol = _zoneCol;
  vec3 _lightCol = mix(_zoneCol, vec3(1.0, 0.96, 0.88), 0.48);
  vec3 _wc = mix(_deepCol, _midCol, smoothstep(0.0, 0.55, _shade));
  _wc = mix(_wc, _lightCol, smoothstep(0.45, 1.0, _shade));
  _wc = mix(vec3(0.09, 0.07, 0.06), _wc, _inkMask);

  vec3 _painted = _wc
    * mix(vec3(0.76, 0.77, 0.82), vec3(1.06, 1.03, 0.98), smoothstep(0.10, 0.90, _key))
    * (1.0 - _inkEdge * 0.18) * (1.0 - _wetEdge * 0.18);

  diffuseColor.rgb = mix(_cardstock, _painted, _mask);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.78, _mask * smoothstep(0.45, 0.95, _shade));
  roughnessFactor = mix(roughnessFactor, 0.35, _wetEdge);`
      );
  };

  return { mat, uniforms };
}

export function createHeroDragon(parent) {
  let mesh = null;
  let geo = null;
  let mapTex = null;
  let matObj = null;
  let disposed = false;

  const loader = new GLTFLoader();
  loader.load(heroDragonUrl, gltf => {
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

    geo = srcMesh.geometry;
    mapTex = srcMesh.material?.map ?? null;
    if (mapTex) {
      mapTex.colorSpace = SRGBColorSpace;
      mapTex.flipY = false;
      mapTex.needsUpdate = true;
    }
    // Dispose unused wrapper materials/meshes while keeping extracted geo & mapTex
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

    matObj = makeHeroDragonMaterial(mapTex);
    mesh = new Mesh(geo, matObj.mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    parent.add(mesh);
  });

  function sync({
    visible, pos, quat, scale, time, flapPhase, wakeAmount, hitPulse,
    turnRate = 0, pitchRate = 0, zoneReveal, zoneHitPos, zoneTint, zoneRainbow,
  }) {
    if (!mesh || !matObj) return;
    mesh.visible = visible;
    if (!visible) return;
    mesh.position.copy(pos);
    mesh.quaternion.copy(quat);
    mesh.scale.setScalar(scale);

    const u = matObj.mat.userData?.shader?.uniforms ?? matObj.uniforms;
    u.uTime.value = time;
    u.uFlapPhase.value = flapPhase;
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

  function dispose() {
    disposed = true;
    if (mesh) {
      mesh.removeFromParent();
      mesh = null;
    }
    geo?.dispose(); geo = null;
    mapTex?.dispose(); mapTex = null;
    matObj?.mat?.dispose(); matObj = null;
  }

  return {
    get ready() { return Boolean(mesh); },
    get mesh() { return mesh; },
    sync,
    dispose,
  };
}
