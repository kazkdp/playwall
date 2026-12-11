// Pure Three.js Living Sky World & Flumpkin Home-World Meadow for Sky Rescue.
// - Self-owned portal stencil mask bit 0x80 (WORLD_BIT = 0x80, write mask 0x80, never 0x04).
// - Studio Ghibli Sky Dome with painterly horizon cumulus band, sunlit focus, and night stars.
// - Smooth 4-Act Time-of-Day cycle: Morning Breeze -> Midday Zeppelins -> Golden Hour Convoys
//   -> Starry Lantern Night -> Sunrise Loop.
// - Sealed Foreground-to-Horizon Meadow (z = -0.05m to -16.5m, zero peek-angle gaps!) with
//   hand-painted Ghibli grass & wildflowers texture (meadow_grass.webp) + warm pod light pools.
// - Multi-layered foggy mountain ridges + floating sky-islets, 3D instanced clouds, instanced
//   Flumpkin home pods, soft instanced contact shadows, sunbeams, and near-glass parallax pennants.
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute, Points,
  SphereGeometry, PlaneGeometry, CircleGeometry, BufferGeometry, Float32BufferAttribute,
  Shape, ShapeGeometry, TextureLoader, SRGBColorSpace, RepeatWrapping, DataTexture, RGBAFormat,
  ShaderMaterial, PointsMaterial, MeshBasicMaterial,
  DirectionalLight, HemisphereLight,
  Vector3, Vector4, Quaternion, Matrix4, Color,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
  BackSide, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { FLUFF_COLOURS } from './flumpkins.js';
import meadowGrassUrl from './assets/meadow_grass.webp?url';

export const WORLD_BIT = 0x80;
const MASK_ORDER = -60;

export function stencilIn(objOrMat) {
  if (!objOrMat) return objOrMat;
  const apply = (m) => {
    if (!m) return;
    m.stencilWrite = true;
    m.stencilRef = WORLD_BIT;
    m.stencilFunc = EqualStencilFunc;
    m.stencilFuncMask = WORLD_BIT;
    m.stencilWriteMask = 0;
    m.stencilFail = KeepStencilOp;
    m.stencilZFail = KeepStencilOp;
    m.stencilZPass = KeepStencilOp;
  };
  if (objOrMat.isMaterial) {
    apply(objOrMat);
  } else if (typeof objOrMat.traverse === 'function') {
    objOrMat.traverse(o => {
      for (const m of [].concat(o.material || [])) apply(m);
    });
  }
  return objOrMat;
}

const ACT_PALETTES = [
  {
    name: 'Morning Breeze',
    zenith: new Color(0x2888f0),
    mid: new Color(0x6fc2ff),
    horizon: new Color(0xd6f4ff),
    sun: new Color(0xfff5d4),
    cloud: new Color(0xffffff),
    cloudShadow: new Color(0x9ac6e8),
    hillFar: new Color(0x6ea89c),
    hillNear: new Color(0x4d9468),
    meadow: new Color(0x88d474),
    night: 0.0,
    sunDir: new Vector3(-0.42, 0.36, -0.82).normalize(),
  },
  {
    name: 'Midday Zeppelins',
    zenith: new Color(0x1668d6),
    mid: new Color(0x4fb4ff),
    horizon: new Color(0xb5ecff),
    sun: new Color(0xfffbe6),
    cloud: new Color(0xfafdff),
    cloudShadow: new Color(0x82b4df),
    hillFar: new Color(0x5b9694),
    hillNear: new Color(0x3f8a5c),
    meadow: new Color(0x7cc96b),
    night: 0.0,
    sunDir: new Vector3(0.12, 0.68, -0.72).normalize(),
  },
  {
    name: 'Golden Hour Convoys',
    zenith: new Color(0x3d2e7c),
    mid: new Color(0xb55d7c),
    horizon: new Color(0xff9c5e),
    sun: new Color(0xffd275),
    cloud: new Color(0xffe0c4),
    cloudShadow: new Color(0x8a5b76),
    hillFar: new Color(0x7a556e),
    hillNear: new Color(0x5d4a52),
    meadow: new Color(0xb8a85c),
    night: 0.28,
    sunDir: new Vector3(0.52, 0.22, -0.82).normalize(),
  },
  {
    name: 'Starry Lantern Night',
    zenith: new Color(0x090c26),
    mid: new Color(0x191a45),
    horizon: new Color(0x332968),
    sun: new Color(0xe8ecff),
    cloud: new Color(0x454980),
    cloudShadow: new Color(0x1e2046),
    hillFar: new Color(0x21234d),
    hillNear: new Color(0x181c3a),
    meadow: new Color(0x365259),
    night: 1.0,
    sunDir: new Vector3(-0.35, 0.52, -0.78).normalize(),
  },
];

const _pos = new Vector3();
const _quat = new Quaternion();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _colA = new Color();
const _zero = new Vector3(0, 0, 0);
const AXIS_Z = new Vector3(0, 0, 1);

function roundedRectShape(w, h, r) {
  const s = new Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.35, hh * 0.35);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

// Studio Ghibli Sky Dome: 3-stop sky gradient + sunlit focus + painterly horizon cumulus band + stars!
const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */`
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunCol;
  uniform vec3 uSunDir;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudDark;
  uniform float uNight;
  uniform float uTime;
  uniform float uFlash;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.04 + vec2(1.7, 9.2); a *= 0.5; }
    return s;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.16, h));
    col = mix(col, uZenith, smoothstep(0.14, 0.58, h));

    // Sun / Moon disc + soft atmospheric halo
    float sDot = max(dot(d, normalize(uSunDir)), 0.0);
    float disc = smoothstep(0.995, 0.9975, sDot);
    float halo = pow(sDot, 18.0) * 0.45 + pow(sDot, 4.0) * 0.18;
    col += uSunCol * halo * smoothstep(-0.08, 0.06, h);

    // Painterly Ghibli horizon cumulus cloud band
    float az = atan(d.x, -d.z);
    vec2 cu = vec2(az * 2.3 + uTime * 0.004, h * 6.8);
    float n = fbm(cu);
    float nTop = fbm(cu + vec2(0.0, 0.14));
    float band = smoothstep(0.54, 0.72, n) * smoothstep(-0.03, 0.06, h) * exp(-h * h * 15.0) * 0.85;
    float lit = clamp((n - nTop) * 4.5 + 0.55, 0.0, 1.0);
    vec3 cc = mix(uCloudDark, uCloudLit, lit) + uSunCol * pow(sDot, 6.0) * 0.25;
    col = mix(col, cc, band * (1.0 - uNight * 0.45));
    col = mix(col, uSunCol, disc * (1.0 - band * 0.8));

    // Twinkling stars at night
    if (uNight > 0.05 && h > -0.02) {
      vec2 sp = vec2(az * 20.0, h * 30.0);
      vec2 g = floor(sp);
      vec2 f = fract(sp) - 0.5;
      float r = hash(g);
      float star = step(0.92, r) * smoothstep(0.14, 0.0, length(f));
      float tw = 0.55 + 0.45 * sin(uTime * (1.8 + r * 3.0) + r * 40.0);
      col += vec3(0.95, 0.96, 1.0) * star * tw * uNight * smoothstep(0.0, 0.24, h) * (1.0 - band);
    }

    col += uSunCol * uFlash * 0.42;
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Multi-layered misty Ghibli mountain ridges + floating sky-islets shader (1 draw call!)
const HILLS_VERT = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HILLS_FRAG = /* glsl */`
  uniform vec3 uHillFar;
  uniform vec3 uHillNear;
  uniform vec3 uHorizon;
  varying vec2 vUv;
  void main() {
    float x = (vUv.x - 0.5) * 28.0;
    float y = vUv.y;
    // Far misty ridge
    float rFar = 0.44 + 0.14 * sin(x * 0.26 + 0.7) + 0.07 * sin(x * 0.62 - 1.3) + 0.03 * cos(x * 1.4);
    // Near sunlit ridge
    float rNear = 0.26 + 0.10 * sin(x * 0.35 + 2.1) + 0.05 * cos(x * 0.85 + 0.4);

    if (y > max(rFar, rNear)) discard;

    vec3 col;
    if (y <= rNear) {
      float shade = smoothstep(0.0, rNear, y);
      col = mix(uHillNear * 0.78, uHillNear * 1.08, shade);
      col = mix(col, uHorizon, 0.24);
    } else {
      float shade = smoothstep(rNear, rFar, y);
      col = mix(uHillFar * 0.88, uHillFar * 1.08, shade);
      col = mix(col, uHorizon, 0.52);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const CLOUD_VERT = /* glsl */`
  varying vec3 vN;
  void main() {
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const CLOUD_FRAG = /* glsl */`
  uniform vec3 uCloudCol;
  uniform vec3 uCloudDark;
  uniform float uNight;
  varying vec3 vN;
  void main() {
    float ndl = dot(normalize(vN), normalize(vec3(0.25, 0.9, 0.35))) * 0.5 + 0.5;
    vec3 shade = mix(uCloudDark, uCloudCol, smoothstep(0.18, 0.85, ndl));
    shade += vec3(0.06, 0.05, 0.12) * uNight;
    gl_FragColor = vec4(shade, 1.0);
  }
`;

const MEADOW_VERT = /* glsl */`
  varying vec3 vP;
  varying vec3 vN;
  void main() {
    vP = position;
    vN = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MEADOW_FRAG = /* glsl */`
  uniform sampler2D uGrassMap;
  uniform vec3 uMeadowTint;
  uniform vec3 uHorizon;
  uniform float uNight;
  uniform vec4 uPodLights[7];
  varying vec3 vP;
  varying vec3 vN;

  void main() {
    vec2 q = vP.xz;
    vec3 tex = texture2D(uGrassMap, q * 0.42).rgb;
    float slope = clamp(vN.y, 0.0, 1.0);
    // Blend hand-painted Ghibli grass & wildflowers with time-of-day atmospheric tint!
    vec3 col = tex * uMeadowTint * (0.78 + 0.32 * slope);
    col *= 0.95 + 0.07 * sin(q.x * 1.2 + sin(q.y * 0.6));

    // Warm glowing light pools around lit Flumpkin home pods!
    vec3 warmGlow = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      vec2 d = q - uPodLights[i].xy;
      float strength = uPodLights[i].z;
      warmGlow += vec3(1.0, 0.82, 0.48) * strength * exp(-dot(d, d) * 1.45);
    }
    col += warmGlow * (0.35 + uNight * 0.92);

    // Seamless distance fog into horizon
    float fog = smoothstep(6.5, 16.0, -vP.z);
    col = mix(col, uHorizon, fog * 0.90);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const POD_VERT = /* glsl */`
  attribute vec4 aPod;
  varying vec3 vL;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vCol;
  varying vec4 vPod;
  void main() {
    vL = position;
    vPod = aPod;
    #ifdef USE_INSTANCING_COLOR
      vCol = instanceColor;
    #else
      vCol = vec3(0.8, 0.6, 1.0);
    #endif
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const POD_FRAG = /* glsl */`
  uniform float uTime;
  uniform float uNight;
  varying vec3 vL;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vCol;
  varying vec4 vPod;

  void main() {
    vec3 d = normalize(vL);
    float rim = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0);
    float lit = max(vPod.x, uNight * 0.78);
    float seed = vPod.y;

    vec3 base = mix(vec3(0.24, 0.21, 0.34), vec3(0.11, 0.09, 0.20), uNight);
    base = mix(base, vCol * 0.45, 0.28);
    vec3 col = base + vCol * pow(rim, 2.2) * (0.45 + lit * 0.55);

    vec3 doorDir = normalize(vec3(0.0, 0.28, 0.96));
    float da = acos(clamp(dot(d, doorDir), -1.0, 1.0));
    float door = smoothstep(0.42, 0.39, da);
    float frame = smoothstep(0.50, 0.47, da) - door;
    vec3 warm = mix(vCol, vec3(1.0, 0.84, 0.48), 0.65);
    vec3 inside = mix(vec3(0.05, 0.04, 0.08), warm * (1.15 + 0.14 * sin(uTime * 5.0 + seed)), lit);
    col = mix(col, inside, door);
    col = mix(col, vec3(0.42, 0.32, 0.26), frame * 0.85);

    vec3 winDir = normalize(vec3(0.55, 0.58, 0.60));
    float wa = acos(clamp(dot(d, winDir), -1.0, 1.0));
    float win = smoothstep(0.17, 0.14, wa);
    float wframe = smoothstep(0.21, 0.18, wa) - win;
    col = mix(col, mix(vec3(0.06, 0.05, 0.10), vec3(1.0, 0.90, 0.58) * 1.25, lit), win);
    col = mix(col, vec3(0.38, 0.28, 0.22), wframe * 0.85);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSkyWorld({ PW, PH, freeGroup, meadowY = -1.6, useStencil = true }) {
  const root = new Group();
  freeGroup.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
  const regT = t => { if (t) ownedTexs.push(t); return t; };
  const clip = m => (useStencil ? stencilIn(m) : m);

  // ---- 0. Scene Lighting ----
  const sunKey = new DirectionalLight(0xfff6e0, 1.45);
  sunKey.position.set(1.5, 3.2, 2.2);
  root.add(sunKey);
  const skyHemi = new HemisphereLight(0x9cd6ff, 0x4b7a52, 0.95);
  root.add(skyHemi);

  // ---- 1. Self-Owned Stencil Mask (bit 0x80) ----
  let maskMesh = null;
  if (useStencil) {
    const maskShape = roundedRectShape(PW - 0.008, PH - 0.008, Math.min(PW, PH) * 0.08);
    const maskGeo = regG(new ShapeGeometry(maskShape, 8));
    const maskMat = regM(new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilRef: WORLD_BIT,
      stencilWriteMask: WORLD_BIT,
      stencilFuncMask: WORLD_BIT,
      stencilFunc: AlwaysStencilFunc,
      stencilFail: ReplaceStencilOp,
      stencilZFail: ReplaceStencilOp,
      stencilZPass: ReplaceStencilOp,
    }));
    maskMesh = new Mesh(maskGeo, maskMat);
    maskMesh.position.z = 0.002;
    maskMesh.renderOrder = MASK_ORDER;
    root.add(maskMesh);
  }

  const worldGroup = new Group();
  root.add(worldGroup);

  // ---- 2. Studio Ghibli Living Sky Dome ----
  const skyMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uZenith: { value: ACT_PALETTES[0].zenith.clone() },
      uMid: { value: ACT_PALETTES[0].mid.clone() },
      uHorizon: { value: ACT_PALETTES[0].horizon.clone() },
      uSunCol: { value: ACT_PALETTES[0].sun.clone() },
      uSunDir: { value: ACT_PALETTES[0].sunDir.clone() },
      uCloudLit: { value: ACT_PALETTES[0].cloud.clone() },
      uCloudDark: { value: ACT_PALETTES[0].cloudShadow.clone() },
      uNight: { value: 0 },
      uTime: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: BackSide,
    depthWrite: false,
  })));
  const skyDome = new Mesh(regG(new SphereGeometry(44, 24, 14)), skyMat);
  skyDome.renderOrder = -50;
  worldGroup.add(skyDome);

  // ---- 3. Multi-Layered Misty Mountain Ridges (1 draw call) ----
  const hillMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uHillFar: { value: ACT_PALETTES[0].hillFar.clone() },
      uHillNear: { value: ACT_PALETTES[0].hillNear.clone() },
      uHorizon: { value: ACT_PALETTES[0].horizon.clone() },
    },
    vertexShader: HILLS_VERT,
    fragmentShader: HILLS_FRAG,
  })));
  const hills = new Mesh(regG(new PlaneGeometry(48, 10, 1, 1)), hillMat);
  hills.position.set(0, meadowY + 2.4, -20.0);
  hills.renderOrder = -42;
  worldGroup.add(hills);

  // ---- 4. Layered 3D Instanced Puffy Clouds (36 puffs = 12 clouds, 1 draw call) ----
  const CLOUD_COUNT = 12;
  const PUFFS_PER_CLOUD = 3;
  const cloudGeo = regG(new SphereGeometry(1, 10, 8));
  const cloudMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uCloudCol: { value: ACT_PALETTES[0].cloud.clone() },
      uCloudDark: { value: ACT_PALETTES[0].cloudShadow.clone() },
      uNight: { value: 0 },
    },
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
  })));
  const cloudInst = new InstancedMesh(cloudGeo, cloudMat, CLOUD_COUNT * PUFFS_PER_CLOUD);
  cloudInst.frustumCulled = false;
  cloudInst.renderOrder = -35;
  worldGroup.add(cloudInst);

  const clouds = [];
  for (let i = 0; i < CLOUD_COUNT; i++) {
    const z = -13.5 - (i % 4) * 5.2 - Math.random() * 2.5;
    clouds.push({
      x: -16 + (i / CLOUD_COUNT) * 32 + (Math.random() - 0.5) * 2.4,
      y: meadowY + 3.4 + (i % 3) * 1.85 + Math.random() * 1.4,
      z,
      speed: 0.22 + (i % 3) * 0.12,
      scale: 0.95 + (i % 4) * 0.35,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // ---- 5. Sealed Foreground-to-Horizon Meadow (z = -0.05m to -16.5m, zero peek-angle gaps!) ----
  let currentMeadowY = meadowY;
  const meadowW = 28;
  const meadowD = 16.5;
  const meadowGeo = regG(new PlaneGeometry(meadowW, meadowD, 44, 28));
  meadowGeo.rotateX(-Math.PI * 0.5);
  function meadowOffset(x, z) {
    // Gentle valley roll; rises softly near the far edges for cosy enclosure
    const edgeRise = Math.max(0, Math.abs(x) - 5.2) * 0.16;
    return Math.sin(x * 0.36 + 0.4) * 0.13 + Math.cos(z * 0.48) * 0.08 + edgeRise;
  }
  {
    const P = meadowGeo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      const z = P.getZ(i) - meadowD * 0.5 - 0.04; // runs from z = -0.04 m to -16.54 m!
      P.setZ(i, z);
      P.setY(i, meadowOffset(x, z));
    }
    meadowGeo.computeVertexNormals();
  }

  // Fallback 1x1 green texture while WebP loads (prevents black frame)
  const fallbackGrass = regT(new DataTexture(new Uint8Array([115, 178, 92, 255]), 1, 1, RGBAFormat));
  fallbackGrass.colorSpace = SRGBColorSpace;
  fallbackGrass.needsUpdate = true;

  const POD_COUNT = 7;
  const podLightUniform = Array.from({ length: POD_COUNT }, () => new Vector4(0, 0, 0, 0));
  const meadowMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uGrassMap: { value: fallbackGrass },
      uMeadowTint: { value: ACT_PALETTES[0].meadow.clone() },
      uHorizon: { value: ACT_PALETTES[0].horizon.clone() },
      uNight: { value: 0 },
      uPodLights: { value: podLightUniform },
    },
    vertexShader: MEADOW_VERT,
    fragmentShader: MEADOW_FRAG,
  })));
  const meadowMesh = new Mesh(meadowGeo, meadowMat);
  meadowMesh.position.y = currentMeadowY;
  meadowMesh.renderOrder = -20;
  worldGroup.add(meadowMesh);

  let worldDisposed = false;
  let skyFlashVal = 0;
  // Load hand-painted Ghibli meadow grass texture asynchronously (non-blocking)
  try {
    const loader = new TextureLoader();
    loader.load(meadowGrassUrl, (tex) => {
      if (worldDisposed) { tex.dispose(); return; }
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.anisotropy = 4;
      regT(tex);
      meadowMat.uniforms.uGrassMap.value = tex;
    });
  } catch { /* fallback texture stays active */ }

  // ---- 6. Instanced Flumpkin Home Pods (7 pods, 1 draw call) + Soft Contact Shadows (1 draw call) ----
  const podGeo = regG(new SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const podAttrData = new Float32Array(POD_COUNT * 4);
  const podAttr = new InstancedBufferAttribute(podAttrData, 4);
  podGeo.setAttribute('aPod', podAttr);

  const podMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
    },
    vertexShader: POD_VERT,
    fragmentShader: POD_FRAG,
  })));
  const podInst = new InstancedMesh(podGeo, podMat, POD_COUNT);
  podInst.frustumCulled = false;
  worldGroup.add(podInst);

  // Soft instanced ground contact shadows under grounded pods (1 draw call!)
  const shadowGeo = regG(new CircleGeometry(1, 14));
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = clip(regM(new ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.15, d) * 0.38;
        if (a < 0.01) discard;
        gl_FragColor = vec4(0.06, 0.12, 0.08, a);
      }`,
    transparent: true,
    depthWrite: false,
  })));
  const shadowInst = new InstancedMesh(shadowGeo, shadowMat, POD_COUNT);
  shadowInst.frustumCulled = false;
  shadowInst.renderOrder = -15;
  worldGroup.add(shadowInst);

  const pods = [];
  for (let i = 0; i < POD_COUNT; i++) {
    const t = i / (POD_COUNT - 1);
    const x = -3.3 + t * 6.6 + ((i % 2) * 0.25 - 0.12);
    const z = -6.15 - (i % 2) * 1.15;
    const r = 0.44 + (i % 3) * 0.05;
    const colHex = FLUFF_COLOURS[i % FLUFF_COLOURS.length];
    _colA.setHex(colHex);
    podInst.setColorAt(i, _colA);
    pods.push({
      index: i,
      x,
      z,
      y: currentMeadowY + meadowOffset(x, z),
      radius: r,
      colorHex: colHex,
      lit: i === 3 ? 0.5 : 0.12,
      litTarget: i === 3 ? 0.5 : 0.12,
      seed: i * 11.7 + 3.1,
      trapped: false,
      lifted: false,
      liftY: 0,
      liftX: x,
      liftTilt: 0,
      bounce: 0,
      bounceV: 0,
    });
  }
  if (podInst.instanceColor) podInst.instanceColor.needsUpdate = true;

  // ---- 7. Drifting Sunlit Pollen Motes / Near-Glass Stereo Motes / Night Fireflies ----
  const MOTE_COUNT = 120;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteSeeds = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    const near = i < 30;
    const z = near ? (-0.45 - Math.random() * 1.65) : (-2.2 - Math.random() * 8.5);
    const x = near ? ((Math.random() - 0.5) * (PW * 1.4)) : ((Math.random() - 0.5) * 9.5);
    const y = near ? ((Math.random() - 0.5) * (PH * 1.3)) : (currentMeadowY + 0.3 + Math.random() * 5.2);
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;
    moteSeeds.push({ x0: x, y0: y, phase: Math.random() * Math.PI * 2, speed: 0.4 + Math.random() * 0.7, amp: near ? 0.14 : 0.45 });
  }
  const moteGeo = regG(new BufferGeometry());
  moteGeo.setAttribute('position', new Float32BufferAttribute(motePos, 3));
  const moteMat = clip(regM(new PointsMaterial({
    color: 0xfff3b0,
    size: 0.052,
    transparent: true,
    opacity: 0.72,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })));
  const motes = new Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  worldGroup.add(motes);

  // ---- 8. Soft Slanted Sunbeams / God-Rays (1 draw call) ----
  const rayGeo = regG(new PlaneGeometry(18, 13, 1, 1));
  const rayMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uSunCol: { value: ACT_PALETTES[0].sun.clone() },
      uTime: { value: 0 },
      uNight: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uSunCol; uniform float uTime, uNight; varying vec2 vUv;
      void main() {
        float x = vUv.x + vUv.y * 0.36;
        float b1 = smoothstep(0.18, 0.0, abs(x - 0.36)) * (0.75 + 0.25 * sin(uTime * 0.5));
        float b2 = smoothstep(0.22, 0.0, abs(x - 0.68)) * (0.75 + 0.25 * cos(uTime * 0.4 + 1.2));
        float b3 = smoothstep(0.14, 0.0, abs(x - 0.96)) * (0.75 + 0.25 * sin(uTime * 0.6 + 2.4));
        float vertFade = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float alpha = (b1 * 0.11 + b2 * 0.13 + b3 * 0.09) * vertFade * (1.0 - uNight * 0.58);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(uSunCol, alpha);
      }`,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  })));
  const sunbeams = new Mesh(rayGeo, rayMat);
  sunbeams.position.set(0, currentMeadowY + 5.2, -16.5);
  sunbeams.renderOrder = -38;
  worldGroup.add(sunbeams);

  // ---- 9. Near-Glass Festive Village Pennant Garland (1 draw call) ----
  const flagCount = 12;
  const flagPos = [];
  const flagCol = [];
  const flagColors = [0xff4d6d, 0xffd43b, 0x38bdf8, 0x51cf66, 0xb197fc, 0xff922b];
  const spanW = PW * 1.18;
  const topY = PH * 0.50;
  for (let i = 0; i < flagCount; i++) {
    const u0 = i / flagCount;
    const u1 = (i + 0.85) / flagCount;
    const x0 = -spanW * 0.5 + u0 * spanW;
    const x1 = -spanW * 0.5 + u1 * spanW;
    const sag0 = Math.sin(u0 * Math.PI) * 0.085;
    const sag1 = Math.sin(u1 * Math.PI) * 0.085;
    const xm = (x0 + x1) * 0.5;
    const ym = topY - (sag0 + sag1) * 0.5 - 0.082;
    flagPos.push(x0, topY - sag0, -0.34, x1, topY - sag1, -0.34, xm, ym, -0.34);
    _colA.setHex(flagColors[i % flagColors.length]);
    for (let v = 0; v < 3; v++) flagCol.push(_colA.r, _colA.g, _colA.b);
  }
  const pennantGeo = regG(new BufferGeometry());
  pennantGeo.setAttribute('position', new Float32BufferAttribute(flagPos, 3));
  pennantGeo.setAttribute('color', new Float32BufferAttribute(flagCol, 3));
  const pennantMat = clip(regM(new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
    vertexShader: `
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vCol;
      void main() {
        vCol = color;
        vec3 p = position;
        p.z += sin(uTime * 3.4 + p.x * 6.0) * 0.018;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uNight;
      varying vec3 vCol;
      void main() {
        vec3 col = vCol * (0.95 - uNight * 0.25) + vCol * uNight * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: DoubleSide,
  })));
  const pennants = new Mesh(pennantGeo, pennantMat);
  pennants.renderOrder = 2;
  worldGroup.add(pennants);

  // ---- Time-of-Day Interpolation ----
  let actProgress = 0;
  let targetActProgress = 0;
  let nightFactor = 0;

  function setActProgress(val) {
    targetActProgress = val;
  }

  function setMeadowY(newY) {
    if (Math.abs(newY - currentMeadowY) < 0.005) return;
    currentMeadowY = newY;
    meadowMesh.position.y = currentMeadowY;
    hills.position.y = currentMeadowY + 2.4;
    sunbeams.position.y = currentMeadowY + 5.2;
    for (const p of pods) {
      p.y = currentMeadowY + meadowOffset(p.x, p.z);
    }
  }

  function lightUpPod(idx) {
    const p = pods[idx % pods.length];
    if (!p) return;
    p.litTarget = 1.0;
    p.bounceV += 3.8;
  }

  function update(dt, time) {
    actProgress += (targetActProgress - actProgress) * Math.min(1, dt * 0.75);
    const wrapped = ((actProgress % 4) + 4) % 4;
    const i0 = Math.floor(wrapped);
    const i1 = (i0 + 1) % 4;
    const f = wrapped - i0;
    const p0 = ACT_PALETTES[i0];
    const p1 = ACT_PALETTES[i1];

    skyMat.uniforms.uZenith.value.lerpColors(p0.zenith, p1.zenith, f);
    skyMat.uniforms.uMid.value.lerpColors(p0.mid, p1.mid, f);
    skyMat.uniforms.uHorizon.value.lerpColors(p0.horizon, p1.horizon, f);
    skyMat.uniforms.uSunCol.value.lerpColors(p0.sun, p1.sun, f);
    skyMat.uniforms.uSunDir.value.lerpVectors(p0.sunDir, p1.sunDir, f).normalize();
    skyMat.uniforms.uCloudLit.value.lerpColors(p0.cloud, p1.cloud, f);
    skyMat.uniforms.uCloudDark.value.lerpColors(p0.cloudShadow, p1.cloudShadow, f);
    nightFactor = p0.night + (p1.night - p0.night) * f;
    skyMat.uniforms.uNight.value = nightFactor;
    skyMat.uniforms.uTime.value = time;

    cloudMat.uniforms.uCloudCol.value.copy(skyMat.uniforms.uCloudLit.value);
    cloudMat.uniforms.uCloudDark.value.copy(skyMat.uniforms.uCloudDark.value);
    cloudMat.uniforms.uNight.value = nightFactor;

    hillMat.uniforms.uHillFar.value.lerpColors(p0.hillFar, p1.hillFar, f);
    hillMat.uniforms.uHillNear.value.lerpColors(p0.hillNear, p1.hillNear, f);
    hillMat.uniforms.uHorizon.value.copy(skyMat.uniforms.uHorizon.value);

    meadowMat.uniforms.uMeadowTint.value.lerpColors(p0.meadow, p1.meadow, f);
    meadowMat.uniforms.uHorizon.value.copy(skyMat.uniforms.uHorizon.value);
    meadowMat.uniforms.uNight.value = nightFactor;

    podMat.uniforms.uTime.value = time;
    podMat.uniforms.uNight.value = nightFactor;

    sunKey.color.copy(skyMat.uniforms.uSunCol.value);
    sunKey.intensity = 1.45 - nightFactor * 0.65;
    skyHemi.intensity = 0.95 - nightFactor * 0.42;

    // Clouds
    _quat.identity();
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const c = clouds[i];
      c.x += c.speed * dt;
      if (c.x > 18) c.x = -18;
      const bob = Math.sin(time * 0.45 + c.phase) * 0.14;
      const baseIdx = i * PUFFS_PER_CLOUD;
      _pos.set(c.x, c.y + bob, c.z);
      _scale.set(c.scale * 1.45, c.scale * 0.78, c.scale * 0.92);
      _mat4.compose(_pos, _quat, _scale);
      cloudInst.setMatrixAt(baseIdx, _mat4);

      _pos.set(c.x - c.scale * 1.05, c.y + bob - c.scale * 0.16, c.z + 0.08);
      _scale.set(c.scale * 0.95, c.scale * 0.62, c.scale * 0.75);
      _mat4.compose(_pos, _quat, _scale);
      cloudInst.setMatrixAt(baseIdx + 1, _mat4);

      _pos.set(c.x + c.scale * 1.02, c.y + bob - c.scale * 0.12, c.z - 0.06);
      _scale.set(c.scale * 1.05, c.scale * 0.66, c.scale * 0.78);
      _mat4.compose(_pos, _quat, _scale);
      cloudInst.setMatrixAt(baseIdx + 2, _mat4);
    }
    cloudInst.instanceMatrix.needsUpdate = true;

    // Home Pods + Soft Ground Contact Shadows
    for (let i = 0; i < POD_COUNT; i++) {
      const p = pods[i];
      p.lit += (p.litTarget - p.lit) * Math.min(1, dt * 3.0);
      p.bounceV += (-p.bounce * 110 - p.bounceV * 9.0) * dt;
      p.bounce += p.bounceV * dt;

      const px = p.lifted ? p.liftX : p.x;
      const py = p.lifted ? p.liftY : (p.y - p.radius * 0.08);
      const sx = p.radius * (1 - p.bounce * 0.35);
      const sy = p.radius * 0.86 * (1 + p.bounce * 0.55);
      const sz = p.radius * (1 - p.bounce * 0.35);

      _pos.set(px, py, p.z);
      _quat.setFromAxisAngle(AXIS_Z, p.lifted ? p.liftTilt : 0);
      _scale.set(sx, sy, sz);
      _mat4.compose(_pos, _quat, _scale);
      podInst.setMatrixAt(i, _mat4);

      // Soft contact shadow shrinks gracefully as a pod gets lifted higher!
      const hAbove = p.lifted ? Math.max(0, p.liftY - p.y) : 0;
      const shScale = Math.max(0, p.radius * 1.38 * Math.exp(-hAbove * 0.45));
      _quat.identity();
      if (shScale > 0.05) {
        _pos.set(px, p.y + 0.015, p.z);
        _scale.set(shScale, 1, shScale);
        _mat4.compose(_pos, _quat, _scale);
      } else {
        _mat4.compose(_pos.set(0, -50, 0), _quat, _zero);
      }
      shadowInst.setMatrixAt(i, _mat4);

      podAttrData[i * 4 + 0] = p.lit;
      podAttrData[i * 4 + 1] = p.seed;
      podAttrData[i * 4 + 2] = p.trapped ? 1.0 : 0.0;
      podAttrData[i * 4 + 3] = 0;

      podLightUniform[i].set(p.x, p.z, p.lifted ? 0.0 : p.lit, 1.0);
    }
    podInst.instanceMatrix.needsUpdate = true;
    shadowInst.instanceMatrix.needsUpdate = true;
    podAttr.needsUpdate = true;

    const posArr = moteGeo.attributes.position.array;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const s = moteSeeds[i];
      posArr[i * 3] = s.x0 + Math.sin(time * s.speed + s.phase) * s.amp;
      posArr[i * 3 + 1] = s.y0 + Math.cos(time * s.speed * 0.8 + s.phase) * (s.amp * 0.72);
    }
    moteGeo.attributes.position.needsUpdate = true;
    moteMat.opacity = 0.42 + nightFactor * 0.48;

    if (skyFlashVal > 0) {
      skyFlashVal = Math.max(0, skyFlashVal - dt * 2.8);
    }
    skyMat.uniforms.uFlash.value = skyFlashVal;

    rayMat.uniforms.uSunCol.value.copy(skyMat.uniforms.uSunCol.value);
    rayMat.uniforms.uTime.value = time;
    rayMat.uniforms.uNight.value = nightFactor;
    pennantMat.uniforms.uTime.value = time;
    pennantMat.uniforms.uNight.value = nightFactor;
  }

  function flashSky(intensity = 0.85) {
    skyFlashVal = Math.max(skyFlashVal, intensity);
  }

  function needsStencilRepair() {
    return useStencil && (skyMat.stencilRef !== WORLD_BIT || skyMat.stencilFunc !== EqualStencilFunc);
  }

  function reapplyStencils() {
    if (!useStencil) return;
    stencilIn(skyMat);
    stencilIn(hillMat);
    stencilIn(cloudMat);
    stencilIn(meadowMat);
    stencilIn(podMat);
    stencilIn(shadowMat);
    stencilIn(moteMat);
    stencilIn(rayMat);
    stencilIn(pennantMat);
  }

  function dispose() {
    worldDisposed = true;
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
  }

  return {
    root,
    worldGroup,
    pods,
    get nightFactor() { return nightFactor; },
    get meadowY() { return currentMeadowY; },
    get actIndex() { return Math.floor(((actProgress % 4) + 4) % 4); },
    setActProgress,
    setMeadowY,
    lightUpPod,
    flashSky,
    needsStencilRepair,
    update,
    reapplyStencils,
    dispose,
  };
}
