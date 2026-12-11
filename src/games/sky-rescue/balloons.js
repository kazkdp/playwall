// Pixar "Up" Balloon Clusters & Luminous 3D White String Cones for Sky Rescue.
// - Smooth plump egg/oval LatheGeometry (14 radial x 9 profile rings = 252 tris, aspect ~1.13)
//   with a crisp rolled collar and pinched tie knot anchored at y = 0.
// - Tight shoulder-to-shoulder hollow-shell ODE packing on an inverted-teardrop canopy
//   (minDist = (rA + rB) * 1.01, guaranteed deep cobalt/indigo/violet anchor balloons).
// - Single pooled opaque MeshPhysicalMaterial (transmission: 0, roughness: 0.42,
//   clearcoat: 1.0, clearcoatRoughness: 0.29) sampling PlayWall's real IBLTexture + lean
//   branch-free onBeforeCompile shader for warm backlit subsurface scatter, Pixar frosted sky
//   Fresnel rim, deep saturated crevice AO (aClusterAO), thickened knot rubber, and GPU sway.
// - Single pooled InstancedMesh of ultra-thin 3-sided pale white-silver prisms (6 tris each)
//   forming Up's signature luminous converging white string cone.
import {
  LatheGeometry, CylinderGeometry,
  MeshPhysicalMaterial, MeshBasicMaterial,
  Vector2, Vector3, Quaternion, Color,
} from '@iwsdk/core';

export const MAX_BALLOONS = 180;
export const MAX_BOUQUETS = 7;

export const BALLOON_BASE_RADIUS = 0.152; // ~0.304 m width at scale 1.0 (~22% tighter for deeper -8.3 m lane)
export const BALLOON_BELLY_Y = 0.190;     // equator height above y = 0 tie knot
const BALLOON_HEIGHT = 0.344;             // apex height above y = 0 (aspect 0.344 / 0.304 = 1.13)

// Curated Pixar "Up" palette: luminous brights anchored by deep cobalt, royal indigo & deep violet
const BRIGHT_PALETTE = [
  0x4fc3ff, // luminous sky blue
  0x7dd8ff, // powder blue
  0xffd93d, // buttercup yellow
  0xffe869, // warm lemon
  0xf43f8e, // magenta-pink
  0xff6ba8, // rose pink
  0xff4b5c, // coral-red
  0xee3b4c, // cherry coral
  0xff8a2b, // tangerine
  0x72d83a, // crisp lime
  0x4cc759, // spring green
];

const DARK_ANCHOR_PALETTE = [
  0x1d4ed8, // deep cobalt blue
  0x3730a3, // royal indigo
  0x6d28d9, // deep violet
];

// Tier specs (Kas 2026-12-11: one hit pops small + medium, big bunches take 2; tight cohesive Up canopy proportions)
export const CLUSTER_TIERS = {
  small:  { id: 'small',  hitsRequired: 1, minCount: 9,  maxCount: 11, neckY: 0.34, topY: 0.72, maxRad: 0.24 },
  medium: { id: 'medium', hitsRequired: 1, minCount: 16, maxCount: 19, neckY: 0.36, topY: 0.90, maxRad: 0.33 },
  large:  { id: 'large',  hitsRequired: 2, minCount: 25, maxCount: 30, neckY: 0.38, topY: 1.12, maxRad: 0.43 },
};

const _colScratch = new Color();
const _hslScratch = { h: 0, s: 0, l: 0 };
const _upY = new Vector3(0, 1, 0);
const _dir = new Vector3();

/**
 * Smooth plump Pixar "Up" egg/oval balloon geometry:
 * 14 radial segments x 9 smoothly spaced profile rings (252 tris, aspect ~1.13),
 * crisp rolled latex collar and pinched knot centered at y = 0.
 */
export function createUpBalloonGeometry() {
  const pts = [
    new Vector2(0.000, -0.017), // knot underside pole
    new Vector2(0.021, -0.011), // flared tie-knot lip
    new Vector2(0.009,  0.000), // pinched knot pivot (y = 0)
    new Vector2(0.020,  0.011), // crisp rolled latex collar
    new Vector2(0.078,  0.056), // lower cheek
    new Vector2(0.132,  0.122), // lower-mid fullness
    new Vector2(0.152,  0.190), // widest plump equator (aspect 0.344 / 0.304 = 1.13)
    new Vector2(0.141,  0.262), // upper shoulder
    new Vector2(0.088,  0.320), // crown curve
    new Vector2(0.000,  0.344), // top apex
  ];
  const geo = new LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ultra-thin 3-sided open prism (6 triangles) anchored at y = 0 (tie-point) to y = 1 (balloon knot).
 */
export function createStringConeGeometry() {
  const geo = new CylinderGeometry(0.0052, 0.0036, 1.0, 3, 1, true);
  geo.translate(0, 0.5, 0);
  return geo;
}

/**
 * Opaque Pixar "Up" Powdery-Satin Latex PBR material sampling PlayWall's real IBLTexture
 * (transmission: 0, transparent: false) + branch-free onBeforeCompile extension.
 */
export function createUpBalloonMaterial(stencilIn) {
  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uSunDir: { value: new Vector3(-0.42, 0.36, -0.82).normalize() },
  };

  const mat = new MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.29,
    transmission: 0.0,
    transparent: false,
    envMapIntensity: 0.92,
  });

  mat.customProgramCacheKey = () => 'sky-rescue-up-balloon-v2';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uNight = uniforms.uNight;
    shader.uniforms.uSunDir = uniforms.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aClusterAO;
attribute vec4 aSway;
uniform float uTime;
varying float vLocalY;
varying float vClusterAO;
varying float vPopFlash;
varying vec3 vWorldNormalB;`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
#ifdef USE_INSTANCING
  vWorldNormalB = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
#else
  vWorldNormalB = normalize(mat3(modelMatrix) * objectNormal);
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLocalY = position.y;
vClusterAO = aClusterAO;
vPopFlash = aSway.z;
float hPivot = clamp(position.y / ${BALLOON_HEIGHT.toFixed(3)}, 0.0, 1.0);
float bend = hPivot * hPivot;
float swayX = sin(uTime * 2.5 + aSway.x) * 0.015
  + sin(uTime * 28.0 + aSway.x * 3.1) * aSway.y * 0.036;
float swayZ = cos(uTime * 2.1 + aSway.x * 1.3) * 0.012
  + cos(uTime * 24.0 + aSway.x * 2.7) * aSway.y * 0.032;
transformed.x += swayX * bend;
transformed.z += swayZ * bend;
transformed *= 1.0 + aSway.z * 0.26;`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNight;
uniform vec3 uSunDir;
varying float vLocalY;
varying float vClusterAO;
varying float vPopFlash;
varying vec3 vWorldNormalB;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // Deeper saturated cluster crevice AO + thick rubber at tie knot
  float knotThick = 1.0 - smoothstep(0.0, 0.12, vLocalY);
  vec3 baseAlb = diffuseColor.rgb;
  float luma = dot(baseAlb, vec3(0.299, 0.587, 0.114));
  float creviceDepth = (1.0 - vClusterAO) * 0.88 + knotThick * 0.52;
  vec3 satAlb = clamp(mix(vec3(luma), baseAlb, 1.0 + creviceDepth * 0.56), 0.0, 1.0);
  float aoLum = mix(1.0, 0.62, 1.0 - vClusterAO) * mix(1.0, 0.72, knotThick);
  diffuseColor.rgb = satAlb * aoLum;
}`)
      .replace('#include <opaque_fragment>', `{
  vec3 bN = normalize(normal);
  vec3 bV = normalize(vViewPosition);
  vec3 bWN = normalize(vWorldNormalB);
  vec3 sunD = normalize(uSunDir);
  float ndotV = saturate(dot(bN, bV));
  float knotMask = smoothstep(0.01, 0.13, vLocalY);

  // Warm backlit subsurface scatter (yellow -> honey-gold, pink -> ruby, sky -> cerulean)
  vec3 alb = diffuseColor.rgb;
  float aLum = dot(alb, vec3(0.299, 0.587, 0.114));
  vec3 richHue = clamp(mix(vec3(aLum), alb, 1.52), 0.0, 1.0);
  vec3 warmSSS = richHue * vec3(1.14, 1.02, 0.88);
  float wrapSun = saturate((dot(bWN, sunD) + 0.55) / 1.55);
  float backLit = pow(saturate(dot(-bWN, sunD) * 0.5 + 0.5), 1.8);
  float thinness = (0.35 + 0.65 * (1.0 - ndotV)) * knotMask;
  vec3 sssGlow = warmSSS * (wrapSun * 0.22 + backLit * thinness * 0.38) * (0.62 + 0.38 * vClusterAO);

  // Soft Pixar frosted sky Fresnel rim (~28% blended with balloon hue) for stereo separation
  float rimF = pow(1.0 - ndotV, 2.5);
  vec3 skyRimCol = mix(vec3(0.84, 0.94, 1.0), richHue, 0.28);
  vec3 rimGlow = skyRimCol * rimF * (0.36 + 0.20 * vClusterAO) * mix(1.0, 0.45, uNight);

  // Warm lantern glow during Starry Lantern Night act
  vec3 nightGlow = warmSSS * uNight * (0.46 + 0.26 * (1.0 - rimF)) * knotMask;

  outgoingLight += sssGlow + rimGlow + nightGlow;
  outgoingLight = mix(outgoingLight, vec3(1.0, 0.99, 0.92) * 1.35, vPopFlash);
}
#include <opaque_fragment>`);
  };

  mat.userData.upUniforms = uniforms;
  return stencilIn(mat);
}

/**
 * Luminous unlit pale white-silver material for the 3D converging string cone.
 */
export function createStringConeMaterial(stencilIn) {
  return stencilIn(new MeshBasicMaterial({
    color: 0xf4f8ff,
    toneMapped: false,
  }));
}

function pickUpBalloonColor(index, seedOffset) {
  // Guaranteed ~33% deep cobalt / royal indigo / deep violet anchors evenly distributed in every cluster
  const isAnchor = ((index + (seedOffset % 3)) % 3) === 0;
  const baseHex = isAnchor
    ? DARK_ANCHOR_PALETTE[(Math.floor(index / 3) + seedOffset) % DARK_ANCHOR_PALETTE.length]
    : BRIGHT_PALETTE[(index * 3 + seedOffset) % BRIGHT_PALETTE.length];

  _colScratch.setHex(baseHex);
  _colScratch.getHSL(_hslScratch);
  // Subtle +/-4% per-balloon lightness variation
  const lJitter = (Math.random() * 2 - 1) * 0.04;
  _colScratch.setHSL(
    _hslScratch.h,
    Math.min(1.0, _hslScratch.s),
    Math.max(0.14, Math.min(0.84, _hslScratch.l + lJitter)),
  );
  return _colScratch.getHex();
}

/**
 * Packs N balloons shoulder-to-shoulder onto a tight inverted-teardrop hollow outer shell
 * above the tie-point (0, 0, 0) using 10 fast ODE relaxation passes (minDist = (rA + rB) * 1.01)
 * so neighboring balloons kiss cleanly as one lush cohesive bunch without sky gaps or clipping.
 *
 * Returns { count, hitsRequired, canopyCenterY, hitRadius } and populates `outBalloons` in-place.
 */
export function packUpClusterBalloons(tierId, outBalloons) {
  const spec = CLUSTER_TIERS[tierId] ?? CLUSTER_TIERS.medium;
  const count = spec.minCount + Math.floor(Math.random() * (spec.maxCount - spec.minCount + 1));
  const seedOffset = Math.floor(Math.random() * 17);
  const goldenAngle = 2.39996323;
  const heightSpan = spec.topY - spec.neckY;

  outBalloons.length = 0;

  // 1. Place balloons along a Fibonacci spiral on a tight inverted-teardrop hollow shell
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count; // 0 = neck bottom, 1 = top crown
    const scale = 0.90 + Math.random() * 0.22; // [0.90, 1.12]
    const rad = BALLOON_BASE_RADIUS * scale;

    // Tight inverted-teardrop crown: narrow neck, lush rounded belly at u ~ 0.62, domed crown
    const shellProfile = Math.sin(Math.PI * Math.pow(u, 1.14)) * (0.68 + 0.34 * u);
    const rShell = Math.max(0.035, shellProfile * spec.maxRad);
    const theta = i * goldenAngle + (Math.random() - 0.5) * 0.22;

    const cx = Math.cos(theta) * rShell;
    const cy = spec.neckY + u * heightSpan;
    // Slight front-to-back fullness (~0.84x) for cohesive stereo bouquet silhouette
    const cz = Math.sin(theta) * rShell * 0.84;

    outBalloons.push({
      cx, cy, cz,
      kx: cx, ky: cy - BALLOON_BELLY_Y * scale, kz: cz,
      dirX: 0, dirY: 1, dirZ: 0,
      baseQ: new Quaternion(),
      rad,
      scale,
      targetU: u,
      targetRShell: rShell,
      colorHex: pickUpBalloonColor(i, seedOffset),
      clusterAO: 0.72,
      phase: Math.random() * Math.PI * 2,
      popped: false,
      popDelay: -1,
    });
  }

  // 2. Run 10 cohesive sphere-separation relaxation passes (minDist = (rA + rB) * 1.01)
  const PASSES = 10;
  const minNeckClearY = spec.neckY - 0.03;
  for (let pass = 0; pass < PASSES; pass++) {
    // Cohesive inward hollow-shell tether on early passes pulls balloons shoulder-to-shoulder
    if (pass > 0 && pass < PASSES - 3) {
      const tether = 0.24;
      for (let i = 0; i < count; i++) {
        const b = outBalloons[i];
        const horiz = Math.hypot(b.cx, b.cz);
        if (horiz > 1e-4) {
          const desiredH = b.targetRShell;
          const newH = horiz + (desiredH - horiz) * tether;
          const k = newH / horiz;
          b.cx *= k;
          b.cz *= k;
        }
        const targetY = spec.neckY + b.targetU * heightSpan;
        b.cy += (targetY - b.cy) * (tether * 0.75);
      }
    }

    // Keep balloons cleanly above the string cone neck before pair separation
    for (let i = 0; i < count; i++) {
      if (outBalloons[i].cy < minNeckClearY) {
        outBalloons[i].cy = minNeckClearY;
      }
    }

    const pushGain = pass >= PASSES - 3 ? 0.62 : 0.54;
    for (let i = 0; i < count; i++) {
      const a = outBalloons[i];
      for (let j = i + 1; j < count; j++) {
        const b = outBalloons[j];
        let dx = b.cx - a.cx;
        let dy = b.cy - a.cy;
        let dz = b.cz - a.cz;
        let d2 = dx * dx + dy * dy + dz * dz;
        const minDist = (a.rad + b.rad) * 1.01;
        if (d2 < minDist * minDist) {
          let dist = Math.sqrt(d2);
          if (dist < 1e-4) {
            dx = Math.cos(i + j * 1.7);
            dy = 0.25;
            dz = Math.sin(i + j * 1.7);
            dist = Math.hypot(dx, dy, dz);
          }
          const push = (minDist - dist) * pushGain / dist;
          a.cx -= dx * push;
          a.cy -= dy * push;
          a.cz -= dz * push;
          b.cx += dx * push;
          b.cy += dy * push;
          b.cz += dz * push;
        }
      }
    }
  }

  // 3. Orient each balloon outward from tie-point (0,0,0) blended 35% toward world +Y,
  //    compute exact knot offset, cluster crevice AO, and canopy bounds.
  let minY = Infinity;
  let maxY = -Infinity;
  let sumY = 0;
  let maxDistFromCenter = 0;

  for (let i = 0; i < count; i++) {
    const b = outBalloons[i];
    sumY += b.cy;
    if (b.cy < minY) minY = b.cy;
    if (b.cy > maxY) maxY = b.cy;

    const len = Math.hypot(b.cx, b.cy, b.cz) || 1;
    // Outward from tie-point blended 35% toward world +Y
    let ox = (b.cx / len) * 0.65;
    let oy = (b.cy / len) * 0.65 + 0.35;
    let oz = (b.cz / len) * 0.65;
    const oLen = Math.hypot(ox, oy, oz) || 1;
    ox /= oLen; oy /= oLen; oz /= oLen;

    b.dirX = ox;
    b.dirY = oy;
    b.dirZ = oz;
    _dir.set(ox, oy, oz);
    b.baseQ.setFromUnitVectors(_upY, _dir);

    // Pivot sits at tie knot y = 0, so place knot at center - dir * (bellyY * scale)
    const bellyOff = BALLOON_BELLY_Y * b.scale;
    b.kx = b.cx - ox * bellyOff;
    b.ky = b.cy - oy * bellyOff;
    b.kz = b.cz - oz * bellyOff;
  }

  const canopyCenterY = sumY / Math.max(1, count);
  const yRange = Math.max(0.22, maxY - minY);

  for (let i = 0; i < count; i++) {
    const a = outBalloons[i];
    const dCenter = Math.hypot(a.cx, a.cy - canopyCenterY, a.cz);
    if (dCenter + a.rad > maxDistFromCenter) {
      maxDistFromCenter = dCenter + a.rad;
    }

    // Count close neighbors to estimate crevice tucking for aClusterAO
    let neighbors = 0;
    for (let j = 0; j < count; j++) {
      if (i === j) continue;
      const b = outBalloons[j];
      const d = Math.hypot(b.cx - a.cx, b.cy - a.cy, b.cz - a.cz);
      if (d < (a.rad + b.rad) * 1.42) neighbors++;
    }
    const heightNorm = Math.max(0, Math.min(1, (a.cy - minY) / yRange));
    const crowdPen = Math.min(1, neighbors / 5.5);
    const outerExp = Math.min(1, Math.hypot(a.cx, a.cz) / Math.max(0.14, spec.maxRad));
    // Tucked lower/crowded balloons get deeper crevice AO (~0.18..0.48); exposed crown gets ~0.85..1.0
    a.clusterAO = Math.max(0.18, Math.min(1.0, 0.28 + heightNorm * 0.56 + outerExp * 0.26 - crowdPen * 0.22));
  }

  return {
    count,
    hitsRequired: spec.hitsRequired,
    canopyCenterY,
    hitRadius: Math.max(0.60, maxDistFromCenter * 0.96),
  };
}
