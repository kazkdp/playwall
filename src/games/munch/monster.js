// Recessed 3D Stencil Floor Pit (`free`, MUNCH_PIT_REF = 192 / 0xc0), Pulsing Golden Floor Arrow,
// Diegetic Craving Beacon, and Expressive 6-Draw-Call "Leaning-Over-the-Sill" 3D Monster (`free`).
// Draw-call budget for this module: 3 Pit meshes (disc + recessed well + outer rim) + 6 Monster meshes
// + 1 active guide (cravingBeacon OR floorArrow, mutually exclusive) = 10 draw calls max!
import {
  AlwaysStencilFunc,
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  EqualStencilFunc,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  KeepStencilOp,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ReplaceStencilOp,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES } from './themes.js';

// Bitmask-safe stencil reference in upper 3 bits: (192 & 0x1f) === 0 (distinct from PlayWall 0x1f, WINDOW_REF 64, and MUNCH_PORTAL_REF 128).
export const MUNCH_PIT_REF = 192;

const _vA = new Vector3();
const _mat = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scl = new Vector3(1, 1, 1);

function prepMonsterPart(geo, partTag = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  const tags = new Float32Array(count);
  tags.fill(partTag);
  g.setAttribute('aPartTag', new Float32BufferAttribute(tags, 1));
  geo.dispose();
  return g;
}

function mergeMonsterParts(parts) {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Monster Munch: failed to merge monster parts');
  merged.computeBoundingSphere();
  return merged;
}

// Calibrated passthrough vinyl/plush PBR material supporting up to 5 live themeable sub-part colours in 1 draw call
function createMonsterMaterial({
  baseHex = 0x7b4dff,
  accentAHex = 0xffd43b,
  accentBHex = 0xff82b2,
  accentCHex = 0xffffff,
  accentDHex = 0x26061b,
  roughness = 0.38,
  metalness = 0.05,
  fresnelStrength = 0.24,
  emissiveBoost = 0.04,
  cacheKey = 'munch_mon_fresnel_v4',
}) {
  const uAccentA = { value: new Color(accentAHex) };
  const uAccentB = { value: new Color(accentBHex) };
  const uAccentC = { value: new Color(accentCHex) };
  const uAccentD = { value: new Color(accentDHex) };
  const uFlash = { value: 0.0 };

  const mat = new MeshStandardMaterial({
    color: baseHex,
    roughness,
    metalness,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAccentA = uAccentA;
    shader.uniforms.uAccentB = uAccentB;
    shader.uniforms.uAccentC = uAccentC;
    shader.uniforms.uAccentD = uAccentD;
    shader.uniforms.uFlash = uFlash;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aPartTag;
varying float vPartTag;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vPartTag = aPartTag;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uAccentA;
uniform vec3 uAccentB;
uniform vec3 uAccentC;
uniform vec3 uAccentD;
uniform float uFlash;
varying float vPartTag;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (vPartTag > 3.5) {
  diffuseColor.rgb = uAccentD;
} else if (vPartTag > 2.5) {
  diffuseColor.rgb = uAccentC;
} else if (vPartTag > 1.5) {
  diffuseColor.rgb = uAccentB;
} else if (vPartTag > 0.5) {
  diffuseColor.rgb = uAccentA;
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float monFres = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
totalEmissiveRadiance += diffuseColor.rgb * (${emissiveBoost.toFixed(3)} + uFlash * 0.45);
totalEmissiveRadiance += vec3(1.0, 0.95, 0.88) * (monFres * monFres * monFres) * ${fresnelStrength.toFixed(3)};`,
      );
  };
  mat.customProgramCacheKey = () => cacheKey;
  mat.userData.uAccentA = uAccentA;
  mat.userData.uAccentB = uAccentB;
  mat.userData.uAccentC = uAccentC;
  mat.userData.uAccentD = uAccentD;
  mat.userData.uFlash = uFlash;
  return mat;
}

// ---------------------------------------------------------------------------
// 1. True Recessed 3D Stencil Floor Pit (`free`, MUNCH_PIT_REF = 192 / 0xc0, 3 draw calls)
//   - Disc mask writes 192 where no closer toy occludes it (`depthTest: true`, `renderOrder: 3`)
//   - Real 3D recessed cylinder cavern extends 0.78m below the floor strictly inside stencil 192 (`renderOrder: 4`)
//   - Glowing outer portal rim hugs the floor edge (`renderOrder: 5`)
// ---------------------------------------------------------------------------
function createFloorPit(freeGroup) {
  const pitRoot = new Group();
  freeGroup.add(pitRoot);

  // A. Invisible Stencil Writer Disc (writes MUNCH_PIT_REF = 192)
  const discGeo = new CircleGeometry(0.95, 28);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new MeshBasicMaterial({
    color: 0x000000,
    colorWrite: false,
    depthWrite: false,
    depthTest: true,
    stencilWrite: true,
    stencilRef: MUNCH_PIT_REF,
    stencilWriteMask: 0xff,
    stencilFuncMask: 0xff,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: ReplaceStencilOp,
  });
  const discMesh = new Mesh(discGeo, discMat);
  discMesh.position.y = 0.003;
  discMesh.frustumCulled = false;
  discMesh.renderOrder = 3;
  pitRoot.add(discMesh);

  // B. Real 3D Recessed Stereoscopic Cavern Cylinder + Dark Abyss Floor Cap (draws ONLY inside ref 192!)
  const wellDepth = 0.78;
  const wallGeo = new CylinderGeometry(0.95, 0.70, wellDepth, 24, 1, true);
  wallGeo.translate(0, -wellDepth * 0.5, 0);
  // Flip cylinder faces inward so BackSide isn't needed on the floor cap
  const wallNI = wallGeo.index ? wallGeo.toNonIndexed() : wallGeo;
  const wPos = wallNI.attributes.position;
  for (let i = 0; i < wPos.count; i += 3) {
    const x1 = wPos.getX(i + 1), y1 = wPos.getY(i + 1), z1 = wPos.getZ(i + 1);
    const x2 = wPos.getX(i + 2), y2 = wPos.getY(i + 2), z2 = wPos.getZ(i + 2);
    wPos.setXYZ(i + 1, x2, y2, z2);
    wPos.setXYZ(i + 2, x1, y1, z1);
  }
  wallNI.computeVertexNormals();
  if (wallNI.attributes.uv) wallNI.deleteAttribute('uv');
  if (wallNI !== wallGeo) wallGeo.dispose();

  const floorCap = new CircleGeometry(0.71, 24);
  floorCap.rotateX(-Math.PI / 2);
  floorCap.translate(0, -wellDepth, 0);
  const floorNI = floorCap.index ? floorCap.toNonIndexed() : floorCap;
  if (floorNI.attributes.uv) floorNI.deleteAttribute('uv');
  if (floorNI !== floorCap) floorCap.dispose();

  const wellGeo = mergeGeometries([wallNI, floorNI], false);
  wallNI.dispose();
  floorNI.dispose();

  const uniforms = {
    uTime: { value: 0 },
    uGold: { value: 0 },
    uPulse: { value: 0 },
    uMagnet: { value: 0 },
    uColorA: { value: new Color(THEMES[0].vortexA) },
    uColorB: { value: new Color(THEMES[0].vortexB) },
  };

  const wellMat = new ShaderMaterial({
    uniforms,
    depthTest: true,
    depthWrite: true,
    stencilWrite: true,
    stencilRef: MUNCH_PIT_REF,
    stencilFuncMask: 0xff,
    stencilFunc: EqualStencilFunc,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: KeepStencilOp,
    vertexShader: `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uGold;
      uniform float uPulse;
      uniform float uMagnet;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vLocal;

      void main() {
        float depthFrac = clamp(-vLocal.y / 0.78, 0.0, 1.0);
        float angle = atan(vLocal.z, vLocal.x);
        float r = length(vLocal.xz);

        vec3 baseA = mix(uColorA, vec3(1.0, 0.86, 0.18), uGold);
        vec3 baseB = mix(uColorB, vec3(1.0, 0.56, 0.10), uGold);
        baseA = mix(baseA, vec3(1.0, 0.72, 0.94), uMagnet * 0.45);

        // Deep velvet cavern interior with glowing stereoscopic depth rings along the real 3D cylinder walls!
        vec3 col = mix(vec3(0.032, 0.028, 0.072), vec3(0.008, 0.006, 0.018), depthFrac);
        float ribWave = pow(0.5 + 0.5 * sin(depthFrac * 26.0 - uTime * (4.2 + uGold * 1.8 + uMagnet * 2.0)), 4.0);
        float spiral = 0.55 + 0.45 * sin(angle * 6.0 - uTime * (2.6 + uMagnet * 1.6) + depthFrac * 9.0);
        float wallGlow = (1.0 - depthFrac * 0.72) * smoothstep(0.02, 0.12, depthFrac) * (1.0 - smoothstep(0.92, 0.99, depthFrac));
        col += mix(baseA, baseB, spiral) * ribWave * spiral * wallGlow * (0.62 + uPulse * 0.35 + uGold * 0.25);

        // Crisp subtle top lip rim highlight right under the carpet edge
        float lipShade = smoothstep(0.14, 0.0, depthFrac) * 0.55;
        col += mix(baseA, baseB, 0.5 + 0.5 * sin(angle * 4.0 - uTime * 3.0)) * lipShade * (0.45 + uPulse * 0.30);

        // Faint mystical glow right at the bottom abyss floor
        if (depthFrac > 0.96) {
          float centerGlow = exp(-r * r * 5.0);
          col += mix(baseA, baseB, 0.5) * centerGlow * (0.14 + uGold * 0.18 + uPulse * 0.14);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const wellMesh = new Mesh(wellGeo, wellMat);
  wellMesh.position.y = 0.002;
  wellMesh.frustumCulled = false;
  wellMesh.renderOrder = 4;
  pitRoot.add(wellMesh);

  // C. Glowing Outer Portal Rim Ring hugging the floor carpet around the recessed opening
  const rimGeo = new RingGeometry(0.84, 1.24, 32);
  rimGeo.rotateX(-Math.PI / 2);
  const rimMat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uGold;
      uniform float uPulse;
      uniform float uMagnet;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vLocal;

      void main() {
        float r = length(vLocal);
        if (r > 1.24 || r < 0.84) discard;
        float angle = atan(vLocal.y, vLocal.x);
        float spin = angle - uTime * (2.6 + uGold * 1.4 + uMagnet * 1.8) + r * 4.2;
        float swirl = 0.5 + 0.5 * sin(spin * 4.0);
        float wave = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 3.8 - r * 5.0);

        vec3 baseA = mix(uColorA, vec3(1.0, 0.86, 0.18), uGold);
        vec3 baseB = mix(uColorB, vec3(1.0, 0.56, 0.10), uGold);
        baseA = mix(baseA, vec3(1.0, 0.72, 0.94), uMagnet * 0.45);

        vec3 rimCol = mix(baseA, baseB, swirl) + vec3(0.24, 0.20, 0.28) * wave * 0.42;
        float rimCenter = 0.96 + uPulse * 0.032;
        float rimBand = exp(-pow((r - rimCenter) / 0.095, 2.0));
        float outerGlow = smoothstep(1.24, 0.95, r) * smoothstep(0.84, 0.94, r) * 0.56;
        float alpha = clamp(rimBand * 0.96 + outerGlow * 0.65, 0.0, 1.0);
        gl_FragColor = vec4(rimCol * (1.22 + uPulse * 0.50 + uMagnet * 0.35), alpha);
      }
    `,
  });

  const rimMesh = new Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.005;
  rimMesh.frustumCulled = false;
  rimMesh.renderOrder = 5;
  pitRoot.add(rimMesh);

  return {
    root: pitRoot,
    discMesh,
    wellMesh,
    rimMesh,
    uniforms,
    dispose() {
      pitRoot.removeFromParent();
      discGeo.dispose();
      discMat.dispose();
      wellGeo.dispose();
      wellMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Pulsing Golden Floor Arrow (`free`, 1 draw call — only visible in feed_ready)
// ---------------------------------------------------------------------------
function createFloorArrow(freeGroup) {
  const geo = new PlaneGeometry(0.42, 0.72);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
  };

  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;

      void main() {
        if (uAlpha < 0.01) discard;
        vec2 p = vUv;
        float x = abs(p.x - 0.5) * 2.0;
        float chevron = fract(p.y * 3.0 - uTime * 2.3 + x * 0.82);
        float band = smoothstep(0.08, 0.28, chevron) * smoothstep(0.68, 0.42, chevron);
        float edge = smoothstep(1.0, 0.65, x) * smoothstep(0.0, 0.14, p.y) * smoothstep(1.0, 0.84, p.y);
        float glow = band * edge;
        if (glow < 0.02) discard;
        vec3 col = mix(vec3(1.0, 0.68, 0.08), vec3(1.0, 0.97, 0.58), glow);
        gl_FragColor = vec4(col, glow * uAlpha);
      }
    `,
  });

  const mesh = new Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  freeGroup.add(mesh);

  return {
    mesh,
    uniforms,
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 2b. Diegetic Golden Craving Beacon (`free`, 1 draw call — only visible in collecting)
// ---------------------------------------------------------------------------
function createCravingBeacon(freeGroup) {
  const geo = new CylinderGeometry(0.085, 0.145, 0.56, 12, 1, true);
  geo.translate(0, 0.28, 0);

  const uniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
  };

  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;

      void main() {
        if (uAlpha < 0.01) discard;
        float baseRing = smoothstep(0.22, 0.0, vUv.y) * 0.85;
        float topFade = smoothstep(1.0, 0.15, vUv.y);
        float ribbon = 0.5 + 0.5 * sin(vUv.x * 18.85 - uTime * 4.5 + vUv.y * 8.0);
        float rise = 0.55 + 0.45 * sin(vUv.y * 14.0 - uTime * 6.0);
        float glow = (baseRing + topFade * ribbon * rise * 0.55);
        vec3 col = mix(vec3(1.0, 0.72, 0.10), vec3(1.0, 0.98, 0.65), baseRing + ribbon * 0.4);
        gl_FragColor = vec4(col, clamp(glow * uAlpha, 0.0, 0.88));
      }
    `,
  });

  const mesh = new Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  freeGroup.add(mesh);

  return {
    mesh,
    uniforms,
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Sculpted "Leaning-Over-the-Sill" 3D Monster (`free`, strictly 6 draw calls!)
//    (1) head+ears+horns+cheeks+sclera+mouthCavity+upperTeeth
//    (2) boopable nose
//    (3) expressive brows + blinking eyelids
//    (4) 2-instance InstancedMesh tracking pupils/irises/catchlights
//    (5) hinged lower jaw + lower teeth + pink tongue
//    (6) 2-instance InstancedMesh plush sill-drumming paws
// ---------------------------------------------------------------------------
function createMonsterFace(PW, PH, freeGroup) {
  const root = new Group();
  const faceScale = Math.min(0.86, Math.max(0.56, Math.min(PW, PH) * 0.62));
  const baseY = -PH * 0.14;
  root.scale.setScalar(faceScale);
  root.position.set(0, baseY, 0.05);
  freeGroup.add(root);

  const disposables = [];
  const track = (obj) => { disposables.push(obj); return obj; };

  const eyeOffsetX = 0.116;
  const eyeY = 0.118;
  const eyeZ = 0.165;
  const eyeR = 0.084;

  // 1. Head + ears + horns + cheeks + sclera eyeballs + mouth cavity + upper teeth (1 draw call!)
  const headBase = new SphereGeometry(0.285, 18, 14);
  headBase.scale(1.12, 0.98, 0.76);

  const earL = new SphereGeometry(0.068, 8, 6);
  earL.scale(0.9, 1.1, 0.65);
  earL.translate(-0.29, 0.10, -0.02);

  const earR = new SphereGeometry(0.068, 8, 6);
  earR.scale(0.9, 1.1, 0.65);
  earR.translate(0.29, 0.10, -0.02);

  const hornL = new ConeGeometry(0.058, 0.165, 8);
  hornL.rotateZ(0.42);
  hornL.rotateX(0.18);
  hornL.translate(-0.185, 0.28, 0.03);

  const hornR = new ConeGeometry(0.058, 0.165, 8);
  hornR.rotateZ(-0.42);
  hornR.rotateX(0.18);
  hornR.translate(0.185, 0.28, 0.03);

  const cheekL = new SphereGeometry(0.066, 10, 8);
  cheekL.scale(1.18, 0.78, 0.55);
  cheekL.translate(-0.195, -0.015, 0.178);

  const cheekR = new SphereGeometry(0.066, 10, 8);
  cheekR.scale(1.18, 0.78, 0.55);
  cheekR.translate(0.195, -0.015, 0.178);

  const sclL = new SphereGeometry(eyeR, 14, 10);
  sclL.translate(-eyeOffsetX, eyeY, eyeZ);
  const sclR = new SphereGeometry(eyeR, 14, 10);
  sclR.translate(eyeOffsetX, eyeY, eyeZ);

  const cavityPart = new SphereGeometry(0.158, 12, 10);
  cavityPart.scale(1.18, 0.72, 0.56);
  cavityPart.translate(0, -0.102, 0.146);

  const headParts = [
    prepMonsterPart(headBase, 0),
    prepMonsterPart(earL, 0),
    prepMonsterPart(earR, 0),
    prepMonsterPart(hornL, 1),
    prepMonsterPart(hornR, 1),
    prepMonsterPart(cheekL, 2),
    prepMonsterPart(cheekR, 2),
    prepMonsterPart(sclL, 3),
    prepMonsterPart(sclR, 3),
    prepMonsterPart(cavityPart, 4),
  ];
  for (let i = 0; i < 4; i++) {
    const t = new ConeGeometry(0.022, 0.046, 6);
    t.rotateX(Math.PI);
    t.translate(-0.084 + i * 0.056, -0.054, 0.214);
    headParts.push(prepMonsterPart(t, 3));
  }

  const headGeo = track(mergeMonsterParts(headParts));
  const headMat = track(createMonsterMaterial({
    baseHex: THEMES[0].monster.body,
    accentAHex: THEMES[0].monster.horns,
    accentBHex: THEMES[0].monster.cheeks,
    accentCHex: 0xfefeff,
    accentDHex: 0x26061b,
    roughness: 0.38,
    fresnelStrength: 0.24,
    emissiveBoost: 0.04,
    cacheKey: 'munch_mon_head_v4',
  }));
  root.add(new Mesh(headGeo, headMat));

  // 2. Boopable Glossy Nose Button (1 draw call)
  const noseGeo = track(prepMonsterPart(new SphereGeometry(0.050, 12, 10), 0));
  noseGeo.scale(1.26, 0.88, 0.96);
  const noseMat = track(createMonsterMaterial({
    baseHex: THEMES[0].monster.nose,
    roughness: 0.14,
    metalness: 0.06,
    fresnelStrength: 0.36,
    emissiveBoost: 0.09,
    cacheKey: 'munch_mon_nose_v4',
  }));
  const noseMesh = new Mesh(noseGeo, noseMat);
  noseMesh.position.set(0, 0.015, 0.232);
  root.add(noseMesh);

  // 3. Expressive Brows & Blinking Eyelids (1 draw call)
  const browGroup = new Group();
  browGroup.position.set(0, eyeY, eyeZ);
  root.add(browGroup);

  const lidL = new SphereGeometry(eyeR * 1.045, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44);
  lidL.translate(-eyeOffsetX, 0.008, 0.003);
  const lidR = new SphereGeometry(eyeR * 1.045, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44);
  lidR.translate(eyeOffsetX, 0.008, 0.003);

  const brL = new BoxGeometry(0.140, 0.030, 0.044);
  brL.rotateZ(0.16);
  brL.translate(-eyeOffsetX, 0.088, 0.042);
  const brR = new BoxGeometry(0.140, 0.030, 0.044);
  brR.rotateZ(-0.16);
  brR.translate(eyeOffsetX, 0.088, 0.042);

  const browsLidsGeo = track(mergeMonsterParts([
    prepMonsterPart(lidL, 1),
    prepMonsterPart(lidR, 1),
    prepMonsterPart(brL, 0),
    prepMonsterPart(brR, 0),
  ]));
  const browsMat = track(createMonsterMaterial({
    baseHex: THEMES[0].monster.brows,
    accentAHex: THEMES[0].monster.body,
    roughness: 0.44,
    fresnelStrength: 0.22,
    emissiveBoost: 0.04,
    cacheKey: 'munch_mon_brows_v4',
  }));
  browGroup.add(new Mesh(browsLidsGeo, browsMat));

  // 4. Both Independently Tracking Glossy Pupils + Irises + Catchlights in 1 InstancedMesh! (1 draw call)
  const irisGeo = new SphereGeometry(0.046, 10, 8);
  irisGeo.scale(1, 1, 0.46);
  const pupilCoreGeo = new SphereGeometry(0.028, 10, 8);
  pupilCoreGeo.scale(1, 1, 0.50);
  pupilCoreGeo.translate(0, 0, 0.015);
  const catchGeo = new SphereGeometry(0.012, 6, 5);
  catchGeo.translate(0.016, 0.016, 0.025);

  const pupilGeo = track(mergeMonsterParts([
    prepMonsterPart(irisGeo, 1),
    prepMonsterPart(pupilCoreGeo, 2),
    prepMonsterPart(catchGeo, 3),
  ]));
  const pupilMat = track(createMonsterMaterial({
    baseHex: 0x0b0b16,
    accentAHex: THEMES[0].monster.iris,
    accentBHex: 0x0a0a14,
    accentCHex: 0xffffff,
    roughness: 0.08,
    fresnelStrength: 0.16,
    emissiveBoost: 0.12,
    cacheKey: 'munch_mon_pupil_v4',
  }));

  const pupilsMesh = new InstancedMesh(pupilGeo, pupilMat, 2);
  pupilsMesh.frustumCulled = false;
  root.add(pupilsMesh);
  disposables.push(pupilsMesh);

  // 5. Hinged Lower Jaw + Lower Teeth + Sculpted Pink Tongue (1 draw call!)
  const jawPivot = new Group();
  jawPivot.position.set(0, -0.112, 0.092);
  root.add(jawPivot);

  const jawBody = new SphereGeometry(0.186, 14, 10);
  jawBody.scale(1.15, 0.56, 0.86);
  jawBody.translate(0, -0.056, 0.062);

  const tonguePart = new SphereGeometry(0.072, 10, 8);
  tonguePart.scale(1.16, 0.34, 1.38);
  tonguePart.translate(0, -0.012, 0.108);

  const jawParts = [
    prepMonsterPart(jawBody, 0),
    prepMonsterPart(tonguePart, 2),
  ];
  for (let i = 0; i < 4; i++) {
    const t = new ConeGeometry(0.020, 0.038, 6);
    t.translate(-0.072 + i * 0.048, 0.008, 0.130);
    jawParts.push(prepMonsterPart(t, 1));
  }
  const jawGeo = track(mergeMonsterParts(jawParts));
  const jawMat = track(createMonsterMaterial({
    baseHex: THEMES[0].monster.body,
    accentAHex: 0xfffef5,
    accentBHex: 0xff5a8a,
    roughness: 0.36,
    fresnelStrength: 0.24,
    emissiveBoost: 0.04,
    cacheKey: 'munch_mon_jaw_v4',
  }));
  jawPivot.add(new Mesh(jawGeo, jawMat));

  // 6. Both 3D Plush Sill Paws in 1 InstancedMesh! (1 draw call)
  function buildSillPawGeo() {
    const palm = new SphereGeometry(0.095, 10, 8);
    palm.scale(1.18, 0.72, 1.05);
    const pad = new SphereGeometry(0.048, 8, 6);
    pad.scale(1.1, 0.5, 0.85);
    pad.translate(0, -0.035, 0.030);
    const parts = [prepMonsterPart(palm, 0), prepMonsterPart(pad, 1)];
    for (let f = -1; f <= 1; f++) {
      const finger = new SphereGeometry(0.034, 8, 6);
      finger.scale(0.92, 0.92, 1.45);
      finger.translate(f * 0.052, -0.015, 0.078);
      parts.push(prepMonsterPart(finger, 0));
    }
    return mergeMonsterParts(parts);
  }

  const pawMat = track(createMonsterMaterial({
    baseHex: THEMES[0].monster.paws,
    accentAHex: THEMES[0].monster.belly,
    roughness: 0.40,
    fresnelStrength: 0.26,
    emissiveBoost: 0.04,
    cacheKey: 'munch_mon_paw_v4',
  }));

  const pawRestX = Math.max(0.42, (PW * 0.28) / faceScale);
  const sillRestY = ((-PH * 0.5 + 0.06) - baseY) / faceScale;
  const pawGeo = track(buildSillPawGeo());
  const pawsMesh = new InstancedMesh(pawGeo, pawMat, 2);
  pawsMesh.frustumCulled = false;
  root.add(pawsMesh);
  disposables.push(pawsMesh);

  const lPawCur = { x: -pawRestX, y: sillRestY, z: 0.07, rz: 0 };
  const rPawCur = { x: pawRestX, y: sillRestY, z: 0.07, rz: 0 };

  function syncPupils(lx, rx, py, lEdgeZ, rEdgeZ) {
    _quat.identity();
    _scl.set(1, 1, 1);
    _pos.set(-eyeOffsetX + lx, eyeY + py, eyeZ + lEdgeZ * 0.92);
    _mat.compose(_pos, _quat, _scl);
    pupilsMesh.setMatrixAt(0, _mat);

    _pos.set(eyeOffsetX + rx, eyeY + py, eyeZ + rEdgeZ * 0.92);
    _mat.compose(_pos, _quat, _scl);
    pupilsMesh.setMatrixAt(1, _mat);
    pupilsMesh.instanceMatrix.needsUpdate = true;
  }

  function syncPaws() {
    _scl.set(1, 1, 1);
    _pos.set(lPawCur.x, lPawCur.y, lPawCur.z);
    _euler.set(0, 0, lPawCur.rz);
    _quat.setFromEuler(_euler);
    _mat.compose(_pos, _quat, _scl);
    pawsMesh.setMatrixAt(0, _mat);

    _pos.set(rPawCur.x, rPawCur.y, rPawCur.z);
    _euler.set(0, 0, rPawCur.rz);
    _quat.setFromEuler(_euler);
    _mat.compose(_pos, _quat, _scl);
    pawsMesh.setMatrixAt(1, _mat);
    pawsMesh.instanceMatrix.needsUpdate = true;
  }

  syncPupils(0, 0, 0, eyeR, eyeR);
  syncPaws();

  let gulpPulse = 0;
  let chompAnim = 0;
  let puffLevel = 0;
  let jawOpen = 0.06;
  let boopAnim = 0;
  let aweAnim = 0;
  let tossAnim = 0;
  let burpProgress = 0;
  let blinkTimer = 2.6;
  let blinkPhase = 0;

  function applyTheme(theme) {
    headMat.color.setHex(theme.monster.body);
    headMat.userData.uAccentA.value.setHex(theme.monster.horns);
    headMat.userData.uAccentB.value.setHex(theme.monster.cheeks);
    noseMat.color.setHex(theme.monster.nose);
    browsMat.color.setHex(theme.monster.brows);
    browsMat.userData.uAccentA.value.setHex(theme.monster.body);
    pupilMat.userData.uAccentA.value.setHex(theme.monster.iris);
    jawMat.color.setHex(theme.monster.body);
    pawMat.color.setHex(theme.monster.paws);
    pawMat.userData.uAccentA.value.setHex(theme.monster.belly);
  }

  function triggerGulpPulse(strength = 1.0) {
    gulpPulse = Math.min(1.5, Math.max(gulpPulse, strength));
  }

  function triggerAwe() {
    aweAnim = 0.65;
  }

  function triggerSillToss() {
    tossAnim = 1.0;
    aweAnim = Math.max(aweAnim, 0.75);
    gulpPulse = Math.max(gulpPulse, 0.9);
  }

  function triggerNoseBoop() {
    boopAnim = 1.0;
    gulpPulse = Math.max(gulpPulse, 0.75);
  }

  function triggerChomp(progress) {
    chompAnim = 1.0;
    puffLevel = Math.min(1.0, Math.max(puffLevel, progress));
  }

  function setBurping(t) {
    burpProgress = Math.max(0, Math.min(1, t));
  }

  function resetPuff() {
    puffLevel = 0;
    chompAnim = 0;
    burpProgress = 0;
  }

  function getMouthTarget(out) {
    return out.set(
      root.position.x,
      root.position.y - 0.105 * faceScale,
      root.position.z + 0.18 * faceScale,
    );
  }

  function getNoseTarget(out) {
    return out.set(
      root.position.x,
      root.position.y + 0.015 * faceScale,
      root.position.z + 0.235 * faceScale,
    );
  }

  function update(dt, time, { vortexX, vortexZ, wallFloorY, phase, lookTarget = null, catchReady = false }) {
    gulpPulse *= Math.exp(-5.5 * dt);
    chompAnim *= Math.exp(-11.0 * dt);
    boopAnim = Math.max(0, boopAnim - dt * 1.45);
    aweAnim = Math.max(0, aweAnim - dt * 1.35);
    tossAnim = Math.max(0, tossAnim - dt * 1.85);

    if (phase === 'collecting') {
      puffLevel *= Math.exp(-2.8 * dt);
      burpProgress = 0;
    }

    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkPhase += dt * 7.5;
      if (blinkPhase >= Math.PI) {
        blinkPhase = 0;
        blinkTimer = 2.4 + Math.random() * 2.6;
      }
    }
    const blinkAmount = blinkPhase > 0 ? Math.sin(blinkPhase) : 0;

    // Eagerly open mouth wide whenever the player holds or throws a toy toward the PlayWall!
    let targetJaw = 0.08 + gulpPulse * 0.22;
    if (catchReady && phase === 'collecting') {
      targetJaw = Math.max(targetJaw, 0.78 - chompAnim * 0.54 + Math.sin(time * 6.5) * 0.06);
    }
    if (phase === 'feed_ready') targetJaw = 0.80 + Math.sin(time * 5.2) * 0.12;
    else if (phase === 'feeding') targetJaw = 0.84 - chompAnim * 0.56;
    else if (phase === 'burping') targetJaw = 0.04;
    else if (phase === 'celebrating') targetJaw = 0.72 + Math.sin(time * 9.5) * 0.14;
    jawOpen += (targetJaw - jawOpen) * (1 - Math.exp(-14.0 * dt));
    jawPivot.rotation.x = jawOpen;

    const burpSwell = phase === 'burping' ? Math.sin(burpProgress * Math.PI * 0.5) * 0.24 : 0;
    const puff = 1 + puffLevel * 0.24 + gulpPulse * 0.06 + burpSwell;
    const breathe = 1 + Math.sin(time * 2.8) * 0.022;
    const celebBounce = phase === 'celebrating' ? Math.abs(Math.sin(time * 7.5)) * 0.075 : 0;
    const burpShake = phase === 'burping' ? Math.sin(time * 48) * 0.012 : 0;

    root.position.x = burpShake;
    root.position.y = baseY + celebBounce;
    root.scale.set(
      faceScale * puff * (1 + Math.sin(time * 10) * (phase === 'feeding' ? 0.03 : 0) + burpSwell * 0.45),
      faceScale * puff * breathe * (1 - burpSwell * 0.18),
      faceScale * (1 + puffLevel * 0.20 + burpSwell * 0.55),
    );

    const boopSquash = Math.sin(boopAnim * Math.PI);
    noseMesh.scale.set(1 + boopSquash * 0.36, 1 - boopSquash * 0.26, 1 - boopSquash * 0.30);
    noseMat.userData.uFlash.value = boopSquash;

    const tx = lookTarget ? lookTarget.x : vortexX;
    const ty = lookTarget ? lookTarget.y : wallFloorY;
    const tz = lookTarget ? lookTarget.z : vortexZ;
    _vA.set(tx - root.position.x, ty - root.position.y, Math.max(0.18, tz - root.position.z));
    const horizDist = Math.hypot(_vA.x, _vA.z) || 1;
    const lookX = Math.max(-1, Math.min(1, _vA.x / Math.max(0.55, horizDist)));
    const lookY = Math.max(-1, Math.min(0.65, _vA.y / Math.max(0.75, horizDist)));
    const crossEye = boopSquash * 0.032;

    const maxSlide = eyeR * 0.44;
    const lx = lookX * maxSlide + crossEye;
    const rx = lookX * maxSlide - crossEye;
    const py = lookY * maxSlide * 0.85;
    const lEdgeZ = Math.sqrt(Math.max(0.001, eyeR * eyeR - lx * lx - py * py));
    const rEdgeZ = Math.sqrt(Math.max(0.001, eyeR * eyeR - rx * rx - py * py));
    syncPupils(lx, rx, py, lEdgeZ, rEdgeZ);

    const lidClose = Math.max(blinkAmount * 0.55, boopSquash * 0.38, phase === 'burping' ? 0.42 : 0);
    browGroup.rotation.x = lidClose * 0.95 - (aweAnim > 0 ? aweAnim * 0.32 : 0) - (catchReady ? 0.18 : 0);
    browGroup.position.y = eyeY + (phase === 'feed_ready' || phase === 'celebrating' || catchReady ? 0.024 : 0) + aweAnim * 0.028 - lidClose * 0.012;

    root.rotation.y = lookX * 0.22;
    root.rotation.x = -lookY * 0.14 + (phase === 'burping' ? -0.14 : 0);

    let lPawX = -pawRestX;
    let rPawX = pawRestX;
    let lPawY = sillRestY + Math.sin(time * 2.4) * 0.010;
    let rPawY = sillRestY + Math.sin(time * 2.4 + 0.6) * 0.010;
    let lPawZ = 0.07;
    let rPawZ = 0.07;
    let lPawRotZ = 0;
    let rPawRotZ = 0;

    if (phase === 'feed_ready') {
      lPawY += Math.max(0, Math.sin(time * 13.0)) * 0.085;
      rPawY += Math.max(0, Math.sin(time * 13.0 + Math.PI)) * 0.085;
      lPawZ += 0.05;
      rPawZ += 0.05;
    } else if (phase === 'feeding') {
      lPawY += Math.sin(time * 9.0) * 0.055;
      rPawY += Math.cos(time * 9.0) * 0.055;
    } else if (phase === 'burping') {
      lPawX = -0.32;
      rPawX = 0.32;
      lPawY = 0.02;
      rPawY = 0.02;
      lPawZ = 0.18;
      rPawZ = 0.18;
    } else if (phase === 'celebrating') {
      lPawY = 0.20 + Math.sin(time * 11.0) * 0.07;
      rPawY = 0.20 + Math.cos(time * 11.0) * 0.07;
      lPawZ = 0.12;
      rPawZ = 0.12;
      lPawRotZ = 0.45 + Math.sin(time * 11.0) * 0.25;
      rPawRotZ = -0.45 - Math.cos(time * 11.0) * 0.25;
    } else if (tossAnim > 0.05) {
      const flick = Math.sin(tossAnim * Math.PI);
      lPawY += flick * 0.14;
      rPawY += flick * 0.14;
      lPawZ += flick * 0.18;
      rPawZ += flick * 0.18;
      lPawRotZ = flick * 0.42;
      rPawRotZ = -flick * 0.42;
    } else if (catchReady) {
      // Excited anticipation drumming while player prepares to toss a toy!
      lPawY += Math.max(0, Math.sin(time * 10.0)) * 0.048;
      rPawY += Math.max(0, Math.sin(time * 10.0 + Math.PI)) * 0.048;
      lPawZ += 0.035;
      rPawZ += 0.035;
    } else if (boopSquash > 0.05) {
      lPawY += boopSquash * 0.08;
      rPawY += boopSquash * 0.08;
    }

    const pawLerp = 1 - Math.exp(-12 * dt);
    lPawCur.x += (lPawX - lPawCur.x) * pawLerp;
    lPawCur.y += (lPawY - lPawCur.y) * pawLerp;
    lPawCur.z += (lPawZ - lPawCur.z) * pawLerp;
    lPawCur.rz += (lPawRotZ - lPawCur.rz) * pawLerp;

    rPawCur.x += (rPawX - rPawCur.x) * pawLerp;
    rPawCur.y += (rPawY - rPawCur.y) * pawLerp;
    rPawCur.z += (rPawZ - rPawCur.z) * pawLerp;
    rPawCur.rz += (rPawRotZ - rPawCur.rz) * pawLerp;
    syncPaws();
  }

  function dispose() {
    root.removeFromParent();
    for (const d of disposables) d.dispose();
  }

  return {
    root,
    applyTheme,
    triggerGulpPulse,
    triggerAwe,
    triggerSillToss,
    triggerNoseBoop,
    triggerChomp,
    setBurping,
    resetPuff,
    getMouthTarget,
    getNoseTarget,
    update,
    dispose,
  };
}

// ---------------------------------------------------------------------------
// 5. Direct Hand-to-Pit Energy Tether (1 InstancedMesh draw call, zero alloc)
// ---------------------------------------------------------------------------
function createTether(freeGroup) {
  const NODES = 12;
  const geo = new SphereGeometry(0.012, 10, 8);
  const mat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const mesh = new InstancedMesh(geo, mat, NODES);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  freeGroup.add(mesh);

  const cSlack = new Color(0x00f0ff);
  const cTaut = new Color(0xffb830);
  const cNode = new Color();

  return {
    mesh,
    update(time, handPos, pitX, floorY, pitZ, pitR, taut = 0) {
      if (!handPos) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const dx = pitX - handPos.x;
      const dz = pitZ - handPos.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const rimPull = Math.min(d * 0.45, pitR * 0.85);
      const ex = pitX - (dx / d) * rimPull;
      const ez = pitZ - (dz / d) * rimPull;
      const ey = floorY + 0.016;

      cNode.copy(cSlack).lerp(cTaut, taut);
      for (let i = 0; i < NODES; i++) {
        const u = i / (NODES - 1);
        const px = handPos.x + (ex - handPos.x) * u;
        const pz = handPos.z + (ez - handPos.z) * u;
        const sag = Math.sin(u * Math.PI) * 0.08 * (1 - taut * 0.75);
        const py = handPos.y + (ey - handPos.y) * u - sag;
        const pulse = 0.75 + 0.35 * Math.sin(u * 10 - time * 9.0);
        const s = (i === 0 ? 1.35 : (i === NODES - 1 ? 1.2 : 0.75)) * pulse;
        _pos.set(px, py, pz);
        _quat.identity();
        _scl.setScalar(s);
        _mat.compose(_pos, _quat, _scl);
        mesh.setMatrixAt(i, _mat);
        mesh.setColorAt(i, cNode);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    setColor(hex) {
      cSlack.setHex(hex);
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Combined Controller exported to game.js
// ---------------------------------------------------------------------------
export function createMonsterAndVortex({ PW, PH, freeGroup }) {
  const pit = createFloorPit(freeGroup);
  const arrow = createFloorArrow(freeGroup);
  const cravingBeacon = createCravingBeacon(freeGroup);
  const face = createMonsterFace(PW, PH, freeGroup);
  const tether = createTether(freeGroup);

  let goldBlend = 0;
  let magnetBlend = 0;
  let vortexPulse = 0;

  function applyTheme(theme) {
    pit.uniforms.uColorA.value.setHex(theme.vortexA);
    pit.uniforms.uColorB.value.setHex(theme.vortexB);
    tether.setColor(theme.vortexA);
    face.applyTheme(theme);
  }

  function triggerGulpPulse(strength = 1.0) {
    vortexPulse = Math.min(1.4, Math.max(vortexPulse, strength));
    face.triggerGulpPulse(strength);
  }

  function update(dt, time, state) {
    const {
      vortexX,
      vortexZ,
      vortexR,
      wallFloorY,
      phase,
      magnetActive = false,
      cravingPos = null,
      cravingGlance = false,
      catchReady = false,
      catchLookPos = null,
      tetherHand = null,
    } = state;

    const isGold = phase === 'feed_ready' || phase === 'feeding' || phase === 'burping' || phase === 'celebrating';
    const damp = 1 - Math.exp(-7.5 * dt);
    goldBlend += ((isGold ? 1 : 0) - goldBlend) * (1 - Math.exp(-6.5 * dt));
    magnetBlend += ((magnetActive ? 1 : 0) - magnetBlend) * damp;
    vortexPulse *= Math.exp(-6.0 * dt);

    pit.root.position.set(vortexX, wallFloorY, vortexZ);
    const pulseScale = vortexR * (1 + vortexPulse * 0.085);
    pit.root.scale.set(pulseScale, 1, pulseScale);
    pit.uniforms.uTime.value = time;
    pit.uniforms.uGold.value = goldBlend;
    pit.uniforms.uPulse.value = vortexPulse;
    pit.uniforms.uMagnet.value = magnetBlend;

    // Defensive O(1) guard: keep recessed pit stencil (192 / 0xc0) intact even if external traversal touches standalone group
    const dMat = pit.discMesh.material;
    if (!dMat.stencilWrite || dMat.stencilRef !== MUNCH_PIT_REF) {
      dMat.stencilWrite = true;
      dMat.stencilRef = MUNCH_PIT_REF;
      dMat.stencilWriteMask = 0xff;
      dMat.stencilFuncMask = 0xff;
      dMat.stencilFunc = AlwaysStencilFunc;
      dMat.stencilFail = KeepStencilOp;
      dMat.stencilZFail = KeepStencilOp;
      dMat.stencilZPass = ReplaceStencilOp;
    }
    const wMat = pit.wellMesh.material;
    if (!wMat.stencilWrite || wMat.stencilRef !== MUNCH_PIT_REF) {
      wMat.stencilWrite = true;
      wMat.stencilRef = MUNCH_PIT_REF;
      wMat.stencilFuncMask = 0xff;
      wMat.stencilFunc = EqualStencilFunc;
      wMat.stencilFail = KeepStencilOp;
      wMat.stencilZFail = KeepStencilOp;
      wMat.stencilZPass = KeepStencilOp;
    }

    const showArrow = phase === 'feed_ready';
    arrow.mesh.visible = showArrow;
    if (showArrow) {
      const distToWall = Math.max(0.28, vortexZ - 0.16);
      arrow.mesh.position.set(vortexX * 0.55, wallFloorY + 0.008, Math.max(0.32, vortexZ - Math.min(0.62, distToWall * 0.5)));
      arrow.mesh.rotation.y = Math.atan2(-vortexX, Math.max(0.35, vortexZ));
      arrow.uniforms.uTime.value = time;
      arrow.uniforms.uAlpha.value = 0.72 + Math.sin(time * 6.0) * 0.25;
    } else {
      arrow.uniforms.uAlpha.value = 0;
    }

    const showCraving = !!cravingPos && phase === 'collecting';
    cravingBeacon.mesh.visible = showCraving;
    if (showCraving) {
      cravingBeacon.mesh.position.set(cravingPos.x, cravingPos.y + 0.004, cravingPos.z);
      cravingBeacon.uniforms.uTime.value = time;
      cravingBeacon.uniforms.uAlpha.value = 0.72 + Math.sin(time * 5.2) * 0.20;
    } else {
      cravingBeacon.uniforms.uAlpha.value = 0;
    }

    tether.update(time, tetherHand, vortexX, wallFloorY, vortexZ, vortexR, tetherHand?.taut ?? 0);

    let lookTarget = null;
    if (catchReady && catchLookPos) lookTarget = catchLookPos;
    else if (showCraving && cravingGlance) lookTarget = cravingPos;

    face.update(dt, time, {
      vortexX,
      vortexZ,
      wallFloorY,
      phase,
      lookTarget,
      catchReady,
    });
  }

  function dispose() {
    pit.dispose();
    arrow.dispose();
    cravingBeacon.dispose();
    tether.dispose();
    face.dispose();
  }

  return {
    applyTheme,
    triggerGulpPulse,
    triggerAwe: face.triggerAwe,
    triggerSillToss: face.triggerSillToss,
    triggerNoseBoop: face.triggerNoseBoop,
    triggerChomp: face.triggerChomp,
    setBurping: face.setBurping,
    resetPuff: face.resetPuff,
    getMouthTarget: face.getMouthTarget,
    getNoseTarget: face.getNoseTarget,
    update,
    dispose,
    pitRoot: pit.root,
    pitDiscMesh: pit.discMesh,
    pitWellMesh: pit.wellMesh,
    pitRimMesh: pit.rimMesh,
    vortexMesh: pit.rimMesh,
    arrowMesh: arrow.mesh,
    cravingBeaconMesh: cravingBeacon.mesh,
    faceRoot: face.root,
  };
}
