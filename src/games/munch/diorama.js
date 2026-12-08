// Deep 3.5-Meter Reactive 3D Stencil Window Worlds (`group`, MUNCH_PORTAL_REF = 128 / 0x80) for Monster Munch v2.
// Owns its own bitmask-safe portal stencil mask (128, (128 & 0x1f) === 0) so the 3.5m stereoscopic diorama
// stays permanently clipped inside the PlayWall frame even after PlaySystem.toPlaying() clears pwClip.
// Zero-text UI: replaces the 2D canvas HUD with a physical glowing segmented 3D sill energy bar embedded
// directly into the window sill casing (0 extra draw calls).
import {
  AlwaysStencilFunc,
  BackSide,
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  EqualStencilFunc,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  KeepStencilOp,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  ReplaceStencilOp,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES } from './themes.js';

// Bitmask-safe stencil reference in upper 3 bits: (128 & 0x1f) === 0 (never collides with PlayWall's 0x1f low bits or WINDOW_REF = 64).
export const MUNCH_PORTAL_REF = 128;

const FIREWORK_CAP = 96;
const FIREWORK_COLORS = [0xff4da6, 0x00f0ff, 0xffd633, 0x4cff72, 0xb85cff, 0xff8a33, 0xffffff];

const _mat = new Matrix4();
const _pos = new Vector3();
const _scl = new Vector3();
const _quat = new Quaternion();
const _col = new Color();

function enforcePortalMaskMaterial(mat) {
  mat.colorWrite = false;
  mat.depthWrite = false;
  mat.depthTest = false;
  mat.stencilWrite = true;
  mat.stencilRef = MUNCH_PORTAL_REF;
  mat.stencilWriteMask = 0xff;
  mat.stencilFuncMask = 0xff;
  mat.stencilFunc = AlwaysStencilFunc;
  mat.stencilFail = ReplaceStencilOp;
  mat.stencilZFail = ReplaceStencilOp;
  mat.stencilZPass = ReplaceStencilOp;
}

function applySelfOwnedPortalStencil(root) {
  root.traverse((o) => {
    if (!o.material) return;
    if (o.userData?.isMunchPortalMask) {
      for (const m of [].concat(o.material)) enforcePortalMaskMaterial(m);
      return;
    }
    for (const m of [].concat(o.material)) {
      m.stencilWrite = true;
      m.stencilRef = MUNCH_PORTAL_REF;
      m.stencilFuncMask = 0xff;
      m.stencilFunc = EqualStencilFunc;
      m.stencilFail = KeepStencilOp;
      m.stencilZFail = KeepStencilOp;
      m.stencilZPass = KeepStencilOp;
    }
  });
}

// animMode: 0 = static, 1 = windmill sail spin around (-0.98, 0.06, -1.30),
//           2 = drifting clouds, 3 = bobbing asteroids, 4 = falling snow flurry
function prepDioramaPart(geo, hex, glow = 0.0, animMode = 0.0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  const c = new Color(hex);
  const cols = new Float32Array(count * 3);
  const glows = new Float32Array(count);
  const anims = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
    glows[i] = glow;
    anims[i] = animMode;
  }
  g.setAttribute('color', new Float32BufferAttribute(cols, 3));
  g.setAttribute('aDioramaGlow', new Float32BufferAttribute(glows, 1));
  g.setAttribute('aAnimMode', new Float32BufferAttribute(anims, 1));
  geo.dispose();
  return g;
}

function mergeDioramaParts(parts) {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Monster Munch: failed to merge diorama parts');
  merged.computeBoundingSphere();
  return merged;
}

// Reactive landscape PBR material with GPU-driven micro-animation (sails, clouds, asteroids, snow)
// so each theme renders rich multi-layer motion in just 3 draw calls!
function createDioramaMaterial(uFillRef, uGoldRef, uTimeRef) {
  const mat = new MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.06,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFill = uFillRef;
    shader.uniforms.uGold = uGoldRef;
    shader.uniforms.uTime = uTimeRef;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aDioramaGlow;
attribute float aAnimMode;
uniform float uTime;
uniform float uFill;
varying float vDioramaGlow;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vDioramaGlow = aDioramaGlow;
if (aAnimMode > 0.5 && aAnimMode < 1.5) {
  // ToyTown windmill sails spinning smoothly around hub (-0.98, 0.06, -1.30)
  vec2 rel = transformed.xy - vec2(-0.98, 0.06);
  float ang = -uTime * (1.2 + uFill * 2.2);
  float ca = cos(ang);
  float sa = sin(ang);
  transformed.x = -0.98 + rel.x * ca - rel.y * sa;
  transformed.y = 0.06 + rel.x * sa + rel.y * ca;
} else if (aAnimMode > 1.5 && aAnimMode < 2.5) {
  // CandyLand drifting cotton-candy clouds
  transformed.x += sin(uTime * 0.32) * 0.26;
  transformed.y += sin(uTime * 0.85) * 0.03;
} else if (aAnimMode > 2.5 && aAnimMode < 3.5) {
  // NeonSpace bobbing crystal asteroids
  transformed.y += sin(uTime * 1.4 + transformed.x * 2.5) * 0.06;
} else if (aAnimMode > 3.5) {
  // IceKingdom gently drifting 3D snow flurry
  transformed.y += -mod(uTime * 0.16, 0.45) + 0.22;
  transformed.x += sin(uTime * 0.7 + transformed.z * 3.0) * 0.12;
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFill;\nuniform float uGold;\nvarying float vDioramaGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
#if defined( USE_COLOR )
  float lit = 0.18 + uFill * 0.62 + uGold * 0.34;
  totalEmissiveRadiance += vColor.rgb * (0.08 + vDioramaGlow * lit * 0.88);
#endif`,
      );
  };
  mat.customProgramCacheKey = () => 'munch_diorama_pbr_v2';
  return mat;
}

// ---------------------------------------------------------------------------
// 1. Curved 3D Sky & Horizon Dome (deep behind the wall, covers extreme viewing angles)
// ---------------------------------------------------------------------------
function createSkyDome(root, uFillRef, uGoldRef, uTimeRef) {
  const geo = new SphereGeometry(4.4, 24, 16, 0, Math.PI * 2, 0, Math.PI);
  const uniforms = {
    uTime: uTimeRef,
    uFill: uFillRef,
    uGold: uGoldRef,
    uMode: { value: 0 },
    uTop: { value: new Color(THEMES[0].skyTop) },
    uHorizon: { value: new Color(THEMES[0].skyHorizon) },
    uWarm: { value: new Color(THEMES[0].skyGold) },
  };

  const mat = new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      uniform float uGold;
      uniform float uMode;
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uWarm;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float h = clamp(vDir.y * 0.55 + 0.5, 0.0, 1.0);
        vec3 hor = mix(uHorizon, uWarm, clamp(uFill * 0.55 + uGold * 0.40, 0.0, 1.0));
        vec3 col = mix(hor, uTop, smoothstep(0.28, 0.92, h));

        vec3 sunDir = normalize(vec3(0.22, 0.28 + uFill * 0.08, -0.92));
        float sunDot = max(0.0, dot(normalize(vDir), sunDir));
        col += mix(uWarm, vec3(1.0, 0.98, 0.85), 0.6) * (pow(sunDot, 16.0) * 0.45 + pow(sunDot, 120.0) * 0.85);

        if (uMode > 1.5) {
          vec2 grid = floor(vec2(atan(vDir.x, -vDir.z) * 28.0, vDir.y * 42.0));
          float n = hash21(grid);
          if (n > 0.94 && vDir.y > -0.1) {
            float tw = 0.55 + 0.45 * sin(uTime * 3.5 + n * 40.0);
            col += vec3(0.92, 0.96, 1.0) * tw * (uMode < 2.5 ? 0.95 : 0.65);
          }
        }
        if (uMode > 1.5 && uMode < 2.5) {
          float neb = 0.5 + 0.5 * sin(vDir.x * 5.0 + uTime * 0.35 + sin(vDir.y * 4.0));
          col += vec3(0.32, 0.05, 0.45) * neb * (0.28 + uFill * 0.30);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new Mesh(geo, mat);
  mesh.position.set(0, 0, -0.35);
  mesh.renderOrder = -5;
  root.add(mesh);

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
// 2. Sculpted 3D Window Casing & Sill + Zero-Text Physical Glowing Sill Energy Bar (1 draw call!)
// ---------------------------------------------------------------------------
function prepSillPart(geo, isBar = 0.0, barMinX = -0.5, barMaxX = 0.5) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const count = pos.count;
  const barAttr = new Float32Array(count * 2);
  const invSpan = 1 / Math.max(0.001, barMaxX - barMinX);
  for (let i = 0; i < count; i++) {
    barAttr[i * 2] = Math.max(0, Math.min(1, (pos.getX(i) - barMinX) * invSpan));
    barAttr[i * 2 + 1] = isBar;
  }
  g.setAttribute('aSillBar', new Float32BufferAttribute(barAttr, 2));
  geo.dispose();
  return g;
}

function createWindowFrameAndSillBar(PW, PH, root, uFillRef, uGoldRef, uTimeRef) {
  const depth = 0.24;
  const thick = 0.055;
  const barW = PW * 0.84;
  const barMinX = -barW * 0.5;
  const barMaxX = barW * 0.5;
  const parts = [];

  // Bottom ledge (extended slightly deeper so monster paws sit naturally on it)
  const bot = new BoxGeometry(PW + 0.10, thick * 1.15, depth + 0.06);
  bot.translate(0, -PH * 0.5 + thick * 0.35, -depth * 0.5);
  parts.push(prepSillPart(bot, 0.0, barMinX, barMaxX));

  const top = new BoxGeometry(PW + 0.10, thick, depth);
  top.translate(0, PH * 0.5 - thick * 0.35, -depth * 0.5);
  parts.push(prepSillPart(top, 0.0, barMinX, barMaxX));

  const left = new BoxGeometry(thick, PH, depth);
  left.translate(-PW * 0.5 + thick * 0.35, 0, -depth * 0.5);
  parts.push(prepSillPart(left, 0.0, barMinX, barMaxX));

  const right = new BoxGeometry(thick, PH, depth);
  right.translate(PW * 0.5 - thick * 0.35, 0, -depth * 0.5);
  parts.push(prepSillPart(right, 0.0, barMinX, barMaxX));

  // Physical beveled 3D recessed channel + glowing segmented energy strip across the front face of the sill
  const bezel = new BoxGeometry(barW + 0.036, 0.036, 0.014);
  bezel.translate(0, -PH * 0.5 + thick * 0.36, -0.012);
  parts.push(prepSillPart(bezel, 0.5, barMinX, barMaxX));

  const barStrip = new BoxGeometry(barW, 0.022, 0.018);
  barStrip.translate(0, -PH * 0.5 + thick * 0.36, -0.008);
  parts.push(prepSillPart(barStrip, 1.0, barMinX, barMaxX));

  const sillGeo = mergeDioramaParts(parts);
  const uBarColor = { value: new Color(THEMES[0].ringColor) };
  const uBarGlow = { value: new Color(THEMES[0].ringGlow) };
  const uReadyPulse = { value: 0.0 };

  const sillMat = new MeshStandardMaterial({
    color: THEMES[0].sillColor,
    roughness: 0.52,
    metalness: 0.14,
  });
  sillMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFill = uFillRef;
    shader.uniforms.uGold = uGoldRef;
    shader.uniforms.uTime = uTimeRef;
    shader.uniforms.uBarColor = uBarColor;
    shader.uniforms.uBarGlow = uBarGlow;
    shader.uniforms.uReadyPulse = uReadyPulse;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSillBar;\nvarying vec2 vSillBar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSillBar = aSillBar;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uFill;
uniform float uGold;
uniform float uTime;
uniform vec3 uBarColor;
uniform vec3 uBarGlow;
uniform float uReadyPulse;
varying vec2 vSillBar;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (vSillBar.y > 0.25 && vSillBar.y < 0.75) {
  diffuseColor.rgb = vec3(0.08, 0.10, 0.14);
} else if (vSillBar.y >= 0.75) {
  diffuseColor.rgb = vec3(0.10, 0.12, 0.18);
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (vSillBar.y >= 0.75) {
  float segPos = fract(vSillBar.x * 10.0);
  float segMask = smoothstep(0.05, 0.13, segPos) * smoothstep(0.95, 0.87, segPos);
  float lit = smoothstep(vSillBar.x - 0.015, vSillBar.x + 0.015, max(0.02, uFill));
  float shimmer = 0.85 + 0.15 * sin(vSillBar.x * 14.0 - uTime * 4.5);
  vec3 goldCol = mix(vec3(1.0, 0.82, 0.16), vec3(1.0, 0.96, 0.62), 0.5 + 0.5 * sin(uTime * 7.0 + vSillBar.x * 8.0));
  vec3 fillCol = mix(mix(uBarColor, uBarGlow, vSillBar.x), goldCol, clamp(uGold, 0.0, 1.0));
  float boost = 1.0 + uReadyPulse * (0.35 + 0.25 * sin(uTime * 9.0));
  totalEmissiveRadiance += fillCol * lit * segMask * shimmer * 1.15 * boost;
  totalEmissiveRadiance += uBarColor * (1.0 - lit) * segMask * 0.06;
}`,
      );
  };
  sillMat.customProgramCacheKey = () => 'munch_sill_bar_v2';

  const sillMesh = new Mesh(sillGeo, sillMat);
  sillMesh.renderOrder = 2;
  root.add(sillMesh);

  return {
    sillMat,
    uBarColor,
    uBarGlow,
    uReadyPulse,
    dispose() {
      sillMesh.removeFromParent();
      sillGeo.dispose();
      sillMat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Theme-Specific 3.5-Meter 3D World Builders (3 draw calls each: landscape+GPU-anim, hero, landmark)
// ---------------------------------------------------------------------------
function buildToyTownWorld(landscapeMat) {
  const group = new Group();
  const disposables = [];
  const track = (d) => { disposables.push(d); return d; };

  // A. Static layered alpine valley, miniature cottages, windmill tower, bridge & GPU-spinning windmill sails (1 draw call!)
  const parts = [];
  const hillDefs = [
    [-1.15, -0.82, -0.95, 1.4, 0.46, 0.9, 0x45c458],
    [1.10, -0.86, -1.05, 1.45, 0.48, 0.95, 0x3db850],
    [0.0, -0.95, -1.55, 2.2, 0.42, 1.25, 0x32a846],
    [-1.45, -0.62, -2.25, 1.7, 0.85, 1.2, 0x2a9448],
    [1.42, -0.65, -2.35, 1.75, 0.88, 1.25, 0x268a44],
    [0.0, -0.58, -2.95, 2.8, 1.05, 1.3, 0x217a46],
  ];
  for (const [x, y, z, sx, sy, sz, hex] of hillDefs) {
    const h = new SphereGeometry(1, 12, 8);
    h.scale(sx, sy, sz);
    h.translate(x, y, z);
    parts.push(prepDioramaPart(h, hex, 0.0, 0));
  }

  const trackRing = new TorusGeometry(0.82, 0.045, 5, 24);
  trackRing.rotateX(Math.PI / 2);
  trackRing.scale(1.32, 0.45, 0.72);
  trackRing.translate(0, -0.50, -1.35);
  parts.push(prepDioramaPart(trackRing, 0x9c6638, 0.04, 0));

  const wmTower = new CylinderGeometry(0.11, 0.17, 0.56, 8);
  wmTower.translate(-0.98, -0.18, -1.45);
  parts.push(prepDioramaPart(wmTower, 0xfff3de, 0.08, 0));
  const wmRoof = new ConeGeometry(0.15, 0.18, 8);
  wmRoof.translate(-0.98, 0.19, -1.45);
  parts.push(prepDioramaPart(wmRoof, 0xe84a4a, 0.12, 0));

  // Windmill sails merged into landMesh with aAnimMode = 1 (GPU-rotated around hub!)
  for (let i = 0; i < 4; i++) {
    const blade = new BoxGeometry(0.055, 0.24, 0.014);
    blade.translate(0, 0.14, 0);
    blade.rotateZ((i / 4) * Math.PI * 2);
    blade.translate(-0.98, 0.06, -1.30);
    parts.push(prepDioramaPart(blade, 0xfff8e6, 0.22, 1));
  }
  const hub = new SphereGeometry(0.036, 8, 6);
  hub.translate(-0.98, 0.06, -1.30);
  parts.push(prepDioramaPart(hub, 0xffd43b, 0.35, 0));

  const housePos = [[-0.78, -0.44, -0.98, 0xff595e], [0.88, -0.46, -1.05, 0x3b8eff], [1.18, -0.32, -1.78, 0xffbe3b], [-1.22, -0.26, -1.92, 0x9b5de5]];
  for (const [hx, hy, hz, roofHex] of housePos) {
    const w = new BoxGeometry(0.22, 0.18, 0.20);
    w.translate(hx, hy, hz);
    const r = new ConeGeometry(0.19, 0.16, 4);
    r.rotateY(Math.PI / 4);
    r.translate(hx, hy + 0.16, hz);
    const win = new BoxGeometry(0.08, 0.07, 0.215);
    win.translate(hx, hy + 0.01, hz);
    parts.push(
      prepDioramaPart(w, 0xfff3de, 0.06, 0),
      prepDioramaPart(r, roofHex, 0.12, 0),
      prepDioramaPart(win, 0xffe85c, 1.0, 0),
    );
  }

  const trees = [[-0.55, -0.44, -1.15], [0.58, -0.46, -1.18], [-1.32, -0.30, -1.48], [1.34, -0.32, -1.52], [-0.42, -0.32, -2.15], [0.46, -0.34, -2.20]];
  for (const [tx, ty, tz] of trees) {
    const tr = new CylinderGeometry(0.024, 0.032, 0.12, 6);
    tr.translate(tx, ty, tz);
    const cn = new ConeGeometry(0.12, 0.30, 7);
    cn.translate(tx, ty + 0.18, tz);
    parts.push(prepDioramaPart(tr, 0x7a4924, 0.0, 0), prepDioramaPart(cn, 0x1ea84c, 0.06, 0));
  }

  const landMesh = new Mesh(track(mergeDioramaParts(parts)), landscapeMat);
  group.add(landMesh);

  // B. Animated Centerpiece: Chugging 3D Miniature Toy Train (1 draw call)
  const trainParts = [];
  const loco = new BoxGeometry(0.14, 0.10, 0.22);
  loco.translate(0, 0.07, 0.06);
  const stack = new CylinderGeometry(0.025, 0.032, 0.08, 7);
  stack.translate(0, 0.14, 0.12);
  const cab = new BoxGeometry(0.13, 0.13, 0.09);
  cab.translate(0, 0.10, -0.02);
  const car1 = new BoxGeometry(0.12, 0.09, 0.16);
  car1.translate(0, 0.065, -0.20);
  const car2 = new BoxGeometry(0.12, 0.09, 0.16);
  car2.translate(0, 0.065, -0.40);
  const lamp = new OctahedronGeometry(0.026, 0);
  lamp.translate(0, 0.09, 0.18);
  trainParts.push(
    prepDioramaPart(loco, 0xff3b4e, 0.18, 0),
    prepDioramaPart(stack, 0x262936, 0.06, 0),
    prepDioramaPart(cab, 0xffd43b, 0.22, 0),
    prepDioramaPart(car1, 0x2b95ff, 0.18, 0),
    prepDioramaPart(car2, 0x2ed573, 0.18, 0),
    prepDioramaPart(lamp, 0xfff07a, 1.0, 0),
  );
  const trainMesh = new Mesh(track(mergeDioramaParts(trainParts)), landscapeMat);
  group.add(trainMesh);

  // C. Evolving Milestone Landmark: Rising Golden Clocktower & Ferris Wheel (1 draw call)
  const lmParts = [];
  const tower = new BoxGeometry(0.26, 0.72, 0.26);
  tower.translate(0, 0.36, 0);
  const spire = new ConeGeometry(0.22, 0.32, 4);
  spire.rotateY(Math.PI / 4);
  spire.translate(0, 0.88, 0);
  const wheel = new TorusGeometry(0.28, 0.022, 5, 16);
  wheel.translate(0, 0.62, 0.16);
  const clockFace = new CylinderGeometry(0.09, 0.09, 0.02, 12);
  clockFace.rotateX(Math.PI / 2);
  clockFace.translate(0, 0.56, 0.14);
  lmParts.push(
    prepDioramaPart(tower, 0xffc857, 0.30, 0),
    prepDioramaPart(spire, 0xff4757, 0.35, 0),
    prepDioramaPart(wheel, 0x00f0ff, 0.95, 0),
    prepDioramaPart(clockFace, 0xfffbe0, 1.0, 0),
  );
  const landmarkMesh = new Mesh(track(mergeDioramaParts(lmParts)), landscapeMat);
  landmarkMesh.position.set(0, -0.78, -2.05);
  group.add(landmarkMesh);

  return {
    group,
    update(dt, time, fillRatio, isGold) {
      const speed = 0.55 + fillRatio * 0.75 + (isGold ? 0.45 : 0);
      const ang = time * speed;
      const rx = 1.06;
      const rz = 0.58;
      const tx = Math.cos(ang) * rx;
      const tz = -1.35 + Math.sin(ang) * rz;
      trainMesh.position.set(tx, -0.49 + Math.sin(time * 8) * 0.008, tz);
      trainMesh.rotation.y = Math.atan2(-Math.sin(ang) * rx, Math.cos(ang) * rz);

      const rise = Math.max(0.001, Math.min(1, (fillRatio - 0.08) / 0.72));
      landmarkMesh.scale.set(0.55 + rise * 0.45, Math.max(0.05, rise), 0.55 + rise * 0.45);
      landmarkMesh.position.y = -0.78 + rise * 0.14;
    },
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}

function buildCandyLandWorld(landscapeMat) {
  const group = new Group();
  const disposables = [];
  const track = (d) => { disposables.push(d); return d; };

  // A. Frosting hills, wafer arch bridge, candy forest, gumdrop castle & GPU-drifting clouds (1 draw call)
  const parts = [];
  const hills = [
    [-1.18, -0.82, -0.95, 1.4, 0.48, 0.9, 0xff9ad0],
    [1.16, -0.84, -1.02, 1.42, 0.46, 0.92, 0x8ef5dc],
    [-1.42, -0.62, -2.18, 1.65, 0.82, 1.15, 0xffb3e0],
    [1.44, -0.64, -2.28, 1.68, 0.85, 1.2, 0xc7a3ff],
    [0.0, -0.58, -2.95, 2.75, 0.98, 1.25, 0xffc6e8],
  ];
  for (const [x, y, z, sx, sy, sz, hex] of hills) {
    const h = new SphereGeometry(1, 12, 8);
    h.scale(sx, sy, sz);
    h.translate(x, y, z);
    parts.push(prepDioramaPart(h, hex, 0.10, 0));
  }

  const bridge = new TorusGeometry(0.46, 0.06, 5, 14, Math.PI);
  bridge.scale(1.15, 0.65, 1.8);
  bridge.translate(0, -0.56, -1.25);
  parts.push(prepDioramaPart(bridge, 0xf2b56b, 0.14, 0));

  const pops = [[-0.86, -0.42, -1.05, 0xff4da6], [0.88, -0.44, -1.10, 0x45f0d6], [-1.18, -0.26, -1.78, 0xffe066], [1.22, -0.28, -1.82, 0xc084fc], [-0.55, -0.34, -2.15, 0xff75b5], [0.60, -0.36, -2.18, 0x7ef5d8]];
  for (const [px, py, pz, col] of pops) {
    const st = new CylinderGeometry(0.022, 0.026, 0.34, 6);
    st.translate(px, py + 0.14, pz);
    const cd = new CylinderGeometry(0.14, 0.14, 0.045, 10);
    cd.rotateX(Math.PI / 2);
    cd.translate(px, py + 0.36, pz);
    const sw = new TorusGeometry(0.08, 0.022, 4, 10);
    sw.translate(px, py + 0.36, pz + 0.018);
    parts.push(
      prepDioramaPart(st, 0xfff8f2, 0.12, 0),
      prepDioramaPart(cd, col, 0.42, 0),
      prepDioramaPart(sw, 0xffffff, 0.65, 0),
    );
  }

  const castleTowers = [[-0.45, -0.18, -2.55, 0xff75b5], [0.45, -0.18, -2.55, 0x7ef5d8]];
  for (const [cx, cy, cz, capCol] of castleTowers) {
    const body = new CylinderGeometry(0.14, 0.16, 0.52, 9);
    body.translate(cx, cy, cz);
    const cone = new ConeGeometry(0.18, 0.30, 9);
    cone.translate(cx, cy + 0.40, cz);
    const win = new SphereGeometry(0.045, 6, 5);
    win.translate(cx, cy + 0.08, cz + 0.14);
    parts.push(prepDioramaPart(body, 0xfff5fa, 0.15, 0), prepDioramaPart(cone, capCol, 0.30, 0), prepDioramaPart(win, 0xffe866, 1.0, 0));
  }

  // Drifting Cotton-Candy Clouds merged with aAnimMode = 2
  const clPos = [[-0.85, 0.44, -2.0], [0.82, 0.50, -2.35], [0.05, 0.58, -2.65]];
  for (const [cx, cy, cz] of clPos) {
    for (let k = -1; k <= 1; k++) {
      const puff = new SphereGeometry(k === 0 ? 0.17 : 0.12, 8, 6);
      puff.scale(1.3, 0.72, 0.85);
      puff.translate(cx + k * 0.14, cy + (k === 0 ? 0.03 : 0), cz);
      parts.push(prepDioramaPart(puff, 0xffeef8, 0.35, 2));
    }
  }

  group.add(new Mesh(track(mergeDioramaParts(parts)), landscapeMat));

  // B. Animated Centerpiece: Shimmering Berry-Cream Candy River (ShaderMaterial, 1 draw call)
  const riverGeo = track(new PlaneGeometry(0.76, 2.75, 1, 1));
  riverGeo.rotateX(-Math.PI / 2);
  const riverUniforms = { uTime: { value: 0 }, uFill: { value: 0 } };
  const riverMat = track(new ShaderMaterial({
    uniforms: riverUniforms,
    transparent: true,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      varying vec2 vUv;
      void main() {
        float bank = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float w1 = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * (2.6 + uFill * 2.0) + sin(vUv.x * 10.0));
        float spark = pow(0.5 + 0.5 * sin(vUv.y * 45.0 - uTime * 4.5 + vUv.x * 18.0), 6.0);
        vec3 col = mix(vec3(1.0, 0.46, 0.76), vec3(0.55, 0.96, 0.90), w1 * 0.55);
        col += vec3(1.0, 0.96, 0.85) * spark * (0.45 + uFill * 0.45);
        gl_FragColor = vec4(col, bank * 0.94);
      }
    `,
  }));
  const riverMesh = new Mesh(riverGeo, riverMat);
  riverMesh.position.set(0, -0.56, -1.55);
  group.add(riverMesh);

  // C. Evolving Milestone Landmark: Rising Giant 3-Tier Gumdrop Birthday Spire (1 draw call)
  const lmParts = [];
  const c1 = new CylinderGeometry(0.28, 0.32, 0.24, 12);
  c1.translate(0, 0.12, 0);
  const c2 = new CylinderGeometry(0.21, 0.24, 0.22, 12);
  c2.translate(0, 0.34, 0);
  const c3 = new CylinderGeometry(0.14, 0.16, 0.20, 10);
  c3.translate(0, 0.54, 0);
  const spire = new OctahedronGeometry(0.12, 0);
  spire.scale(1, 1.5, 1);
  spire.translate(0, 0.76, 0);
  lmParts.push(
    prepDioramaPart(c1, 0xff75b5, 0.26, 0),
    prepDioramaPart(c2, 0x7ef5d8, 0.30, 0),
    prepDioramaPart(c3, 0xffe066, 0.38, 0),
    prepDioramaPart(spire, 0xfff59d, 1.0, 0),
  );
  const landmarkMesh = new Mesh(track(mergeDioramaParts(lmParts)), landscapeMat);
  landmarkMesh.position.set(0, -0.68, -2.15);
  group.add(landmarkMesh);

  return {
    group,
    update(dt, time, fillRatio) {
      riverUniforms.uTime.value = time;
      riverUniforms.uFill.value = fillRatio;

      const rise = Math.max(0.001, Math.min(1, (fillRatio - 0.08) / 0.72));
      landmarkMesh.scale.set(0.5 + rise * 0.5, Math.max(0.05, rise), 0.5 + rise * 0.5);
      landmarkMesh.rotation.y = time * 0.55;
    },
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}

function buildNeonSpaceWorld(landscapeMat) {
  const group = new Group();
  const disposables = [];
  const track = (d) => { disposables.push(d); return d; };

  // A. Cosmic launchpad bay, glowing neon mesas & GPU-bobbing crystal asteroids (1 draw call)
  const parts = [];
  const deck = new BoxGeometry(3.4, 0.14, 2.8);
  deck.translate(0, -0.66, -1.65);
  parts.push(prepDioramaPart(deck, 0x161b42, 0.12, 0));

  for (const sx of [-0.55, 0.55]) {
    const strip = new BoxGeometry(0.045, 0.02, 2.6);
    strip.translate(sx, -0.58, -1.55);
    parts.push(prepDioramaPart(strip, 0x00f5ff, 1.0, 0));
  }

  const mesas = [[-1.15, -0.35, -1.25, 0x00f5ff], [1.18, -0.35, -1.30, 0xff2ec7], [-1.38, -0.15, -2.25, 0x8a4fff], [1.36, -0.15, -2.20, 0x00ffa2]];
  for (const [mx, my, mz, glowCol] of mesas) {
    const rock = new ConeGeometry(0.42, 0.78, 6);
    rock.translate(mx, my, mz);
    const crys = new ConeGeometry(0.11, 0.44, 5);
    crys.rotateZ(mx < 0 ? -0.25 : 0.25);
    crys.translate(mx * 0.88, my + 0.36, mz + 0.1);
    parts.push(prepDioramaPart(rock, 0x201c58, 0.10, 0), prepDioramaPart(crys, glowCol, 0.92, 0));
  }

  // Floating Crystal Asteroids merged with aAnimMode = 3
  const astDefs = [[-0.86, 0.24, -1.75, 0.14], [-0.46, 0.46, -2.25, 0.10], [0.92, -0.05, -1.85, 0.12]];
  for (const [ax, ay, az, ar] of astDefs) {
    const rock = new OctahedronGeometry(ar, 0);
    rock.translate(ax, ay, az);
    parts.push(prepDioramaPart(rock, 0x00e5ff, 0.72, 3));
  }
  group.add(new Mesh(track(mergeDioramaParts(parts)), landscapeMat));

  // B. Animated Centerpiece: Giant Tilted Ringed Saturn Gas Planet (1 draw call)
  const planetParts = [];
  const sphere = new SphereGeometry(0.46, 16, 12);
  const ring1 = new TorusGeometry(0.76, 0.048, 4, 28);
  ring1.rotateX(Math.PI * 0.42);
  ring1.scale(1, 1, 0.32);
  const ring2 = new TorusGeometry(0.92, 0.024, 4, 28);
  ring2.rotateX(Math.PI * 0.42);
  ring2.scale(1, 1, 0.32);
  planetParts.push(
    prepDioramaPart(sphere, 0x7c3aed, 0.45, 0),
    prepDioramaPart(ring1, 0x00f5ff, 0.95, 0),
    prepDioramaPart(ring2, 0xff2ec7, 0.88, 0),
  );
  const planetMesh = new Mesh(track(mergeDioramaParts(planetParts)), landscapeMat);
  planetMesh.position.set(0.62, 0.26, -2.65);
  planetMesh.rotation.z = 0.34;
  group.add(planetMesh);

  // C. Evolving Milestone Landmark: Pulsing Cosmic Warp Stargate (1 draw call)
  const gateParts = [];
  const outer = new TorusGeometry(0.46, 0.045, 6, 20);
  const inner = new TorusGeometry(0.34, 0.022, 5, 20);
  gateParts.push(prepDioramaPart(outer, 0x00f5ff, 0.95, 0), prepDioramaPart(inner, 0xff2ec7, 1.0, 0));
  const landmarkMesh = new Mesh(track(mergeDioramaParts(gateParts)), landscapeMat);
  landmarkMesh.position.set(0, -0.04, -1.95);
  group.add(landmarkMesh);

  return {
    group,
    update(dt, time, fillRatio, isGold) {
      planetMesh.rotation.y = time * 0.22;

      const rise = Math.max(0.001, Math.min(1, (fillRatio - 0.06) / 0.74));
      const s = 0.25 + rise * 0.85;
      landmarkMesh.scale.setScalar(s);
      landmarkMesh.rotation.z = time * (0.9 + fillRatio * 2.2 + (isGold ? 1.2 : 0));
    },
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}

function buildIceKingdomWorld(landscapeMat) {
  const group = new Group();
  const disposables = [];
  const track = (d) => { disposables.push(d); return d; };

  // A. Sculpted glacier fjord, snow peaks, frosted pines, lanterns & GPU-drifting snow flurry (1 draw call)
  const parts = [];
  const floor = new BoxGeometry(3.8, 0.14, 3.0);
  floor.translate(0, -0.66, -1.75);
  parts.push(prepDioramaPart(floor, 0x4ca8e8, 0.20, 0));

  const peaks = [
    [-1.25, -0.25, -1.35, 0.62, 0.92, 0x8cd8ff],
    [1.22, -0.28, -1.38, 0.60, 0.88, 0x99e0ff],
    [-1.48, -0.05, -2.35, 0.85, 1.42, 0xc2f0ff],
    [1.46, -0.08, -2.40, 0.88, 1.38, 0xb8e8ff],
    [0.0, 0.02, -3.05, 1.25, 1.55, 0xdbf6ff],
  ];
  for (const [px, py, pz, r, h, col] of peaks) {
    const m = new ConeGeometry(r, h, 6);
    m.translate(px, py, pz);
    parts.push(prepDioramaPart(m, col, 0.22, 0));
  }

  const pines = [[-0.82, -0.46, -1.02], [0.85, -0.46, -1.06], [-0.55, -0.44, -1.78], [0.58, -0.44, -1.80]];
  for (const [tx, ty, tz] of pines) {
    const cn = new ConeGeometry(0.14, 0.36, 7);
    cn.translate(tx, ty + 0.16, tz);
    const lantern = new OctahedronGeometry(0.036, 0);
    lantern.translate(tx * 0.86, ty + 0.04, tz + 0.14);
    parts.push(prepDioramaPart(cn, 0x7dd3fc, 0.18, 0), prepDioramaPart(lantern, 0xffe47a, 1.0, 0));
  }

  // Gently Drifting 3D Snow Flurry merged with aAnimMode = 4
  for (let i = 0; i < 28; i++) {
    const fl = new OctahedronGeometry(0.022, 0);
    fl.translate(((i * 0.47) % 2.4) - 1.2, ((i * 0.31) % 1.1) - 0.45, -0.75 - ((i * 0.29) % 1.6));
    parts.push(prepDioramaPart(fl, 0xf2fbff, 0.85, 4));
  }
  group.add(new Mesh(track(mergeDioramaParts(parts)), landscapeMat));

  // B. Animated Centerpiece: Swaying Aurora Borealis Ribbon Curtain (ShaderMaterial, 1 draw call)
  const auroraGeo = track(new PlaneGeometry(3.6, 0.95, 18, 2));
  const auroraUniforms = { uTime: { value: 0 }, uFill: { value: 0 } };
  const auroraMat = track(new ShaderMaterial({
    uniforms: auroraUniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 2.2 + uTime * 1.1) * 0.22;
        p.y += cos(p.x * 1.7 - uTime * 0.8) * 0.08;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      varying vec2 vUv;
      void main() {
        float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.32, vUv.y);
        float hFade = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        float curtain = 0.55 + 0.45 * sin(vUv.x * 16.0 - uTime * 1.6 + sin(vUv.y * 5.0));
        vec3 col = mix(vec3(0.18, 0.96, 0.72), vec3(0.56, 0.38, 1.0), vUv.y * 0.75 + 0.15 * sin(uTime + vUv.x * 4.0));
        float alpha = vFade * hFade * curtain * (0.42 + uFill * 0.40);
        gl_FragColor = vec4(col * (1.2 + uFill * 0.5), alpha);
      }
    `,
  }));
  const auroraMesh = new Mesh(auroraGeo, auroraMat);
  auroraMesh.position.set(0, 0.38, -2.15);
  group.add(auroraMesh);

  // C. Evolving Milestone Landmark: Rising Crystalline Ice Palace Spire (1 draw call)
  const lmParts = [];
  const mainSpire = new ConeGeometry(0.24, 0.86, 6);
  mainSpire.translate(0, 0.43, 0);
  const subL = new ConeGeometry(0.14, 0.56, 6);
  subL.translate(-0.24, 0.28, 0.04);
  const subR = new ConeGeometry(0.14, 0.56, 6);
  subR.translate(0.24, 0.28, 0.04);
  const crown = new OctahedronGeometry(0.11, 0);
  crown.translate(0, 0.92, 0);
  lmParts.push(
    prepDioramaPart(mainSpire, 0x8ceeff, 0.52, 0),
    prepDioramaPart(subL, 0xb8a6ff, 0.45, 0),
    prepDioramaPart(subR, 0xb8a6ff, 0.45, 0),
    prepDioramaPart(crown, 0xfff5a8, 1.0, 0),
  );
  const landmarkMesh = new Mesh(track(mergeDioramaParts(lmParts)), landscapeMat);
  landmarkMesh.position.set(0, -0.68, -2.10);
  group.add(landmarkMesh);

  return {
    group,
    update(dt, time, fillRatio) {
      auroraUniforms.uTime.value = time;
      auroraUniforms.uFill.value = fillRatio;

      const rise = Math.max(0.001, Math.min(1, (fillRatio - 0.08) / 0.72));
      landmarkMesh.scale.set(0.5 + rise * 0.5, Math.max(0.05, rise), 0.5 + rise * 0.5);
    },
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Combined Deep-Window Diorama Controller
// ---------------------------------------------------------------------------
export function createDioramaWindow({ PW, PH, wallGroup }) {
  const root = new Group();
  wallGroup.add(root);

  // Self-owned rectangular stencil mask writing MUNCH_PORTAL_REF = 128 (0x80) at the PlayWall glass plane!
  const maskGeo = new PlaneGeometry(PW, PH);
  const maskMat = new MeshBasicMaterial({ color: 0x000000 });
  enforcePortalMaskMaterial(maskMat);
  const portalMask = new Mesh(maskGeo, maskMat);
  portalMask.position.set(0, 0, 0.002);
  portalMask.renderOrder = -80;
  portalMask.frustumCulled = false;
  portalMask.userData.isMunchPortalMask = true;
  root.add(portalMask);

  const uFill = { value: 0.0 };
  const uGold = { value: 0.0 };
  const uTime = { value: 0.0 };
  const landscapeMat = createDioramaMaterial(uFill, uGold, uTime);
  const sky = createSkyDome(root, uFill, uGold, uTime);
  const frame = createWindowFrameAndSillBar(PW, PH, root, uFill, uGold, uTime);

  // Synchronized 3D Window-Space Fireworks (hidden during collecting to save 1 draw call!)
  const fwGeo = new OctahedronGeometry(0.032, 0);
  const fwMat = new MeshBasicMaterial({ color: 0xffffff });
  const fwMesh = new InstancedMesh(fwGeo, fwMat, FIREWORK_CAP);
  fwMesh.frustumCulled = false;
  fwMesh.visible = false;
  root.add(fwMesh);

  const fireworks = [];
  for (let i = 0; i < FIREWORK_CAP; i++) {
    fireworks.push({ active: false, x: 0, y: 0, z: -1.8, vx: 0, vy: 0, vz: 0, age: 0, life: 1 });
    _mat.makeScale(0, 0, 0);
    fwMesh.setMatrixAt(i, _mat);
    fwMesh.setColorAt(i, _col.setHex(FIREWORK_COLORS[i % FIREWORK_COLORS.length]));
  }
  fwMesh.instanceMatrix.needsUpdate = true;
  if (fwMesh.instanceColor) fwMesh.instanceColor.needsUpdate = true;

  let activeWorld = null;
  let goldBlend = 0;
  let stencilDirty = true;

  function syncPortalStencil() {
    // While PlaySystem is actively running its 0.48s portal unfold, it sets pwClip = true on group materials.
    // Yield cleanly during unfold; the instant toPlaying() sets pwClip = false (or in standalone mode),
    // assert our own bitmask-safe MUNCH_PORTAL_REF = 128 portal mask so the 3.5m diorama NEVER unclips!
    const hubUnfolding = Boolean(sky.mesh.material.userData?.pwClip);
    if (hubUnfolding) {
      portalMask.visible = false;
      stencilDirty = true;
      return;
    }

    portalMask.visible = true;
    const needsReassert =
      stencilDirty ||
      !sky.mesh.material.stencilWrite ||
      sky.mesh.material.stencilRef !== MUNCH_PORTAL_REF ||
      !maskMat.stencilWrite ||
      maskMat.stencilRef !== MUNCH_PORTAL_REF ||
      maskMat.stencilFunc !== AlwaysStencilFunc;

    if (needsReassert) {
      applySelfOwnedPortalStencil(root);
      stencilDirty = false;
    }
  }

  function applyTheme(theme) {
    if (activeWorld) {
      activeWorld.dispose();
      activeWorld = null;
    }

    if (theme.id === 'candyland') {
      activeWorld = buildCandyLandWorld(landscapeMat);
      sky.uniforms.uMode.value = 1;
    } else if (theme.id === 'neonspace') {
      activeWorld = buildNeonSpaceWorld(landscapeMat);
      sky.uniforms.uMode.value = 2;
    } else if (theme.id === 'icekingdom') {
      activeWorld = buildIceKingdomWorld(landscapeMat);
      sky.uniforms.uMode.value = 3;
    } else {
      activeWorld = buildToyTownWorld(landscapeMat);
      sky.uniforms.uMode.value = 0;
    }

    root.add(activeWorld.group);
    sky.uniforms.uTop.value.setHex(theme.skyTop);
    sky.uniforms.uHorizon.value.setHex(theme.skyHorizon);
    sky.uniforms.uWarm.value.setHex(theme.skyGold);
    frame.sillMat.color.setHex(theme.sillColor);
    frame.uBarColor.value.set(theme.ringColor);
    frame.uBarGlow.value.set(theme.ringGlow);

    stencilDirty = true;
    syncPortalStencil();
  }

  function burstFireworks() {
    fwMesh.visible = true;
    const centers = [
      [-0.65, 0.28, -1.65],
      [0.65, 0.32, -1.75],
      [0.0, 0.42, -2.05],
    ];
    for (let i = 0; i < FIREWORK_CAP; i++) {
      const f = fireworks[i];
      const c = centers[i % centers.length];
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.35) * Math.PI;
      const spd = 0.55 + Math.random() * 1.15;
      f.active = true;
      f.x = c[0];
      f.y = c[1];
      f.z = c[2];
      f.vx = Math.cos(a) * Math.cos(el) * spd;
      f.vy = Math.sin(el) * spd + 0.45;
      f.vz = Math.sin(a) * Math.cos(el) * spd * 0.4;
      f.age = 0;
      f.life = 1.15 + Math.random() * 0.75;
    }
  }

  function update(dt, time, { fillRatio, phase }) {
    syncPortalStencil();

    const isGold = phase === 'feed_ready' || phase === 'feeding' || phase === 'burping' || phase === 'celebrating';
    goldBlend += ((isGold ? 1 : 0) - goldBlend) * (1 - Math.exp(-6.0 * dt));
    uFill.value += (fillRatio - uFill.value) * (1 - Math.exp(-5.0 * dt));
    uGold.value = goldBlend;
    uTime.value = time;
    frame.uReadyPulse.value = phase === 'feed_ready' ? 1.0 : 0.0;

    if (activeWorld) activeWorld.update(dt, time, uFill.value, isGold);

    if (!fwMesh.visible) return;

    let anyFw = false;
    for (let i = 0; i < FIREWORK_CAP; i++) {
      const f = fireworks[i];
      if (!f.active) continue;
      anyFw = true;
      f.age += dt;
      if (f.age >= f.life) {
        f.active = false;
        _mat.makeScale(0, 0, 0);
        fwMesh.setMatrixAt(i, _mat);
        continue;
      }
      f.vy -= 1.35 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      const u = f.age / f.life;
      const s = (1 - u * u) * 1.25;
      _pos.set(f.x, f.y, f.z);
      _quat.identity();
      _scl.setScalar(s);
      _mat.compose(_pos, _quat, _scl);
      fwMesh.setMatrixAt(i, _mat);
    }
    if (anyFw) {
      fwMesh.instanceMatrix.needsUpdate = true;
    } else {
      fwMesh.visible = false;
    }
  }

  function dispose() {
    if (activeWorld) {
      activeWorld.dispose();
      activeWorld = null;
    }
    sky.dispose();
    frame.dispose();
    portalMask.removeFromParent();
    maskGeo.dispose();
    maskMat.dispose();
    fwMesh.removeFromParent();
    fwMesh.dispose();
    fwGeo.dispose();
    fwMat.dispose();
    landscapeMat.dispose();
    root.removeFromParent();
  }

  return {
    root,
    portalMask,
    applyTheme,
    burstFireworks,
    update,
    dispose,
  };
}
