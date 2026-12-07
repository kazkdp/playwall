// Articulated 1,260-triangle Hero Origami Dragon loader & custom watercolour reveal shader.
// Loaded on the main thread via Three.js GLTFLoader (required for embedded WebP BaseColor).
// Renders in 1 draw call with 4 anatomical paint zones, GPU wing/tail/head flight motion,
// warm cream-ivory cardstock + sumi-ink edge contrast when unpainted, and wet watercolour reveal.
import {
  Mesh, MeshStandardMaterial, Vector3, Color, DoubleSide, SRGBColorSpace,
} from '@iwsdk/core';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import heroDragonUrl from './assets/hero_dragon.glb?url';

export const HERO_DRAGON_SCALE = 0.85;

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
    uZoneReveal: { value: [0, 0, 0, 0] },
    uZoneHitPos: { value: [new Vector3(), new Vector3(), new Vector3(), new Vector3()] },
    uZoneTint: { value: [new Color(0xffffff), new Color(0xffffff), new Color(0xffffff), new Color(0xffffff)] },
  };

  const mat = new MeshStandardMaterial({
    color: 0xffffff,
    map: baseColorTex ?? null,
    side: DoubleSide,
    flatShading: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  mat.customProgramCacheKey = () => 'playwall-throw-hero-dragon-v1';

  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uFlapPhase = uniforms.uFlapPhase;
    sh.uniforms.uWakeAmount = uniforms.uWakeAmount;
    sh.uniforms.uHitPulse = uniforms.uHitPulse;
    sh.uniforms.uZoneReveal = uniforms.uZoneReveal;
    sh.uniforms.uZoneHitPos = uniforms.uZoneHitPos;
    sh.uniforms.uZoneTint = uniforms.uZoneTint;

    sh.vertexShader = `
uniform float uTime;
uniform float uFlapPhase;
uniform float uWakeAmount;
uniform float uHitPulse;
varying vec3 vOrigPos;
varying vec3 vLocalPos;
` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vOrigPos = position;
  vec3 _p = transformed;
  float _ampScale = mix(0.72, 1.0, uWakeAmount) * (1.0 + uHitPulse * 0.45);

  // Wing flapping (abs(x) > 0.15) with tip lag & subtle inward pull so wings don't stretch
  if (abs(_p.x) > 0.15) {
    float _wingT = clamp((abs(_p.x) - 0.15) / 0.56, 0.0, 1.0);
    float _wPhase = uFlapPhase - _wingT * 0.75 + _p.z * 0.45;
    float _flap = sin(_wPhase) * pow(_wingT, 1.35) * 0.22 * _ampScale;
    _p.y += _flap;
    _p.x -= sign(_p.x) * (1.0 - cos(_flap * 1.1)) * _wingT * 0.14;
  }

  // Pleated tail & spine quadratic undulation (z < 0.08)
  if (_p.z < 0.08) {
    float _tailT = clamp((0.08 - _p.z) / 0.78, 0.0, 1.0);
    float _tWave = _tailT * _tailT;
    _p.y += sin(uFlapPhase * 1.1 - _tailT * 2.4) * _tWave * 0.085 * _ampScale;
    _p.x += cos(uFlapPhase * 0.65 - _tailT * 2.0) * _tWave * 0.045 * _ampScale;
  }

  // Subtle head stabilization counter-bob (z > 0.24)
  if (_p.z > 0.24) {
    float _headT = clamp((_p.z - 0.24) / 0.46, 0.0, 1.0);
    _p.y -= sin(uFlapPhase) * 0.018 * _headT * _ampScale;
  }

  // Elastic hit reaction swell (+7%)
  _p *= (1.0 + uHitPulse * 0.07);
  transformed = _p;
  vLocalPos = _p;`
    );

    sh.fragmentShader = `
uniform float uZoneReveal[4];
uniform vec3 uZoneHitPos[4];
uniform vec3 uZoneTint[4];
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
  if (vOrigPos.z > 0.16 && abs(vOrigPos.x) < 0.24) {
    _rev = uZoneReveal[0]; _hitP = uZoneHitPos[0]; _tint = uZoneTint[0];
  } else if (vOrigPos.x <= -0.16) {
    _rev = uZoneReveal[1]; _hitP = uZoneHitPos[1]; _tint = uZoneTint[1];
  } else if (vOrigPos.x >= 0.16) {
    _rev = uZoneReveal[2]; _hitP = uZoneHitPos[2]; _tint = uZoneTint[2];
  } else {
    _rev = uZoneReveal[3]; _hitP = uZoneHitPos[3]; _tint = uZoneTint[3];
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

  // Protect dark ink pixels (eye, darkest fold lines) from ball tinting
  float _luma = dot(_texCol, vec3(0.299, 0.587, 0.114));
  float _inkProtect = smoothstep(0.16, 0.28, _luma);
  vec3 _tinted = mix(_texCol, _texCol * 0.82 + _tint * 0.26, 0.15 * _inkProtect);
  vec3 _painted = _tinted
    * mix(vec3(0.76, 0.77, 0.82), vec3(1.06, 1.03, 0.98), smoothstep(0.10, 0.90, _key))
    * (1.0 - _inkEdge * 0.20) * (1.0 - _wetEdge * 0.18);

  diffuseColor.rgb = mix(_cardstock, _painted, _mask);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
  float _isGold = step(0.55, _texCol.r) * step(0.35, _texCol.g) * (1.0 - step(0.45, _texCol.b));
  roughnessFactor = mix(roughnessFactor, 0.76, _mask * _isGold);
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
    zoneReveal, zoneHitPos, zoneTint,
  }) {
    if (!mesh || !matObj) return;
    mesh.visible = visible;
    if (!visible) return;
    mesh.position.copy(pos);
    mesh.quaternion.copy(quat);
    mesh.scale.setScalar(scale);

    const u = matObj.uniforms;
    u.uTime.value = time;
    u.uFlapPhase.value = flapPhase;
    u.uWakeAmount.value = wakeAmount;
    u.uHitPulse.value = hitPulse;
    for (let i = 0; i < 4; i++) {
      u.uZoneReveal.value[i] = zoneReveal[i];
      u.uZoneHitPos.value[i].copy(zoneHitPos[i]);
      u.uZoneTint.value[i].setHex(zoneTint[i] ?? 0xffffff);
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
