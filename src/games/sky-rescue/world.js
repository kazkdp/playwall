// Pure Three.js Living Sky World & Flumpkin Home-World Meadow for Sky Rescue.
// - Self-owned portal stencil mask bit 0x80 (WORLD_BIT = 0x80, write mask 0x80, never 0x04)
//   so the recessed world stays strictly clipped behind the PlayWall window while the
//   slingshot frame and celebratory living-room fireworks cross cleanly into room space (z > 0).
// - Smooth 4-Act Time-of-Day cycle: Morning Breeze -> Midday Zeppelins -> Golden Hour Convoys
//   -> Starry Lantern Night -> Sunrise Loop.
// - Layered 3D Instanced Clouds (z = -13m to -34m), Distant Rolling Hills, Flumpkin Home-World
//   Meadow below (floorY, z = -5.2m to -9.5m), Instanced Flumpkin Home Pods with warm cozy
//   windows ported from fluffkin/soot-world.js, and drifting sunlit pollen / firefly motes.
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute, Points,
  SphereGeometry, PlaneGeometry, BufferGeometry, Float32BufferAttribute,
  Shape, ShapeGeometry,
  ShaderMaterial, PointsMaterial, MeshBasicMaterial,
  DirectionalLight, HemisphereLight,
  Vector3, Vector4, Quaternion, Matrix4, Color,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
  BackSide, AdditiveBlending,
} from '@iwsdk/core';
import { FLUFF_COLOURS } from './flumpkins.js';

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

// Four Time-of-Day palettes: 0 Morning Breeze, 1 Midday Zeppelins, 2 Golden Hour, 3 Starry Night
const ACT_PALETTES = [
  {
    name: 'Morning Breeze',
    zenith: new Color(0x3a9bff),
    horizon: new Color(0xc7eeff),
    sun: new Color(0xfff4cf),
    cloud: new Color(0xffffff),
    hill: new Color(0x5da77a),
    meadow: new Color(0x52b862),
    night: 0.0,
    sunDir: new Vector3(-0.45, 0.42, -0.78).normalize(),
  },
  {
    name: 'Midday Zeppelins',
    zenith: new Color(0x1f7be8),
    horizon: new Color(0x9be6ff),
    sun: new Color(0xfffbe6),
    cloud: new Color(0xf8fcff),
    hill: new Color(0x4a9b68),
    meadow: new Color(0x48b55a),
    night: 0.0,
    sunDir: new Vector3(0.12, 0.72, -0.68).normalize(),
  },
  {
    name: 'Golden Hour Convoys',
    zenith: new Color(0x4d3a8a),
    horizon: new Color(0xff9458),
    sun: new Color(0xffcf70),
    cloud: new Color(0xffdcc0),
    hill: new Color(0x6b5362),
    meadow: new Color(0x688c44),
    night: 0.28,
    sunDir: new Vector3(0.55, 0.24, -0.80).normalize(),
  },
  {
    name: 'Starry Lantern Night',
    zenith: new Color(0x0b0e2d),
    horizon: new Color(0x2b245c),
    sun: new Color(0xe8ecff),
    cloud: new Color(0x3f4378),
    hill: new Color(0x1d1f44),
    meadow: new Color(0x1f363d),
    night: 1.0,
    sunDir: new Vector3(-0.35, 0.56, -0.75).normalize(),
  },
];

const _pos = new Vector3();
const _quat = new Quaternion();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _colA = new Color();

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

const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */`
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunCol;
  uniform vec3 uSunDir;
  uniform float uNight;
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y * 1.35 + 0.12, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.72));

    // Soft sun / moon disc + halo
    float sDot = max(dot(d, normalize(uSunDir)), 0.0);
    float disc = smoothstep(0.994, 0.997, sDot);
    float halo = pow(sDot, 16.0) * 0.42 + pow(sDot, 4.0) * 0.16;
    col += uSunCol * (disc * 0.95 + halo);

    // Crisp twinkling stars at night
    if (uNight > 0.05 && d.y > -0.05) {
      vec2 sp = vec2(atan(d.x, -d.z) * 18.0, d.y * 28.0);
      vec2 g = floor(sp);
      vec2 f = fract(sp) - 0.5;
      float r = hash(g);
      float star = step(0.92, r) * smoothstep(0.14, 0.0, length(f));
      float tw = 0.55 + 0.45 * sin(uTime * (1.8 + r * 3.0) + r * 40.0);
      col += vec3(0.95, 0.96, 1.0) * star * tw * uNight * smoothstep(-0.02, 0.25, d.y);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CLOUD_VERT = /* glsl */`
  varying vec3 vN;
  varying float vY;
  void main() {
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vY = position.y;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const CLOUD_FRAG = /* glsl */`
  uniform vec3 uCloudCol;
  uniform vec3 uHorizon;
  uniform float uNight;
  varying vec3 vN;
  varying float vY;
  void main() {
    float ndl = dot(normalize(vN), normalize(vec3(0.25, 0.9, 0.35))) * 0.5 + 0.5;
    vec3 shade = mix(uHorizon * 0.85, uCloudCol, smoothstep(0.18, 0.88, ndl));
    shade += vec3(0.08, 0.06, 0.14) * uNight;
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
  uniform vec3 uMeadow;
  uniform vec3 uHorizon;
  uniform float uNight;
  uniform vec4 uPodLights[7];
  varying vec3 vP;
  varying vec3 vN;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  void main() {
    vec2 q = vP.xz;
    float blades = 0.88 + 0.24 * hash(floor(q * 18.0));
    float slope = clamp(vN.y, 0.0, 1.0);
    vec3 col = uMeadow * blades * (0.72 + 0.35 * slope);
    // Subtle sunlit meadow striping + tiny pastel wildflowers
    col *= 0.94 + 0.08 * sin(q.x * 1.4 + sin(q.y * 0.7));
    float fHash = hash(floor(q * 6.5));
    if (fHash > 0.925) {
      vec3 flowerCol = fHash > 0.975 ? vec3(1.0, 0.88, 0.35) : (fHash > 0.95 ? vec3(1.0, 0.65, 0.82) : vec3(0.95, 0.98, 1.0));
      col = mix(col, flowerCol * (1.0 - uNight * 0.5), 0.72);
    }

    // Warm glowing light pools around lit Flumpkin home pods!
    vec3 warmGlow = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      vec2 d = q - uPodLights[i].xy;
      float strength = uPodLights[i].z;
      warmGlow += vec3(1.0, 0.82, 0.48) * strength * exp(-dot(d, d) * 1.45);
    }
    col += warmGlow * (0.35 + uNight * 0.85);

    // Distance fog into horizon
    float fog = smoothstep(5.5, 13.5, -vP.z);
    col = mix(col, uHorizon, fog * 0.88);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Flumpkin Home Pod Dome Shader (instanced! aPod: x=lit, y=seed, z=trapped, w=unused)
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
  uniform vec3 uHorizon;
  varying vec3 vL;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vCol;
  varying vec4 vPod;

  void main() {
    vec3 d = normalize(vL);
    float rim = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0);
    float lit = max(vPod.x, uNight * 0.75);
    float seed = vPod.y;

    // Cozy rounded Flumpkin home mound (warm dusky-violet cottage shell with pastel rim)
    vec3 base = mix(vec3(0.24, 0.21, 0.34), vec3(0.11, 0.09, 0.20), uNight);
    base = mix(base, vCol * 0.45, 0.28);
    vec3 col = base + vCol * pow(rim, 2.2) * (0.45 + lit * 0.55);

    // Cozy arched door facing front (+z)
    vec3 doorDir = normalize(vec3(0.0, 0.28, 0.96));
    float da = acos(clamp(dot(d, doorDir), -1.0, 1.0));
    float door = smoothstep(0.42, 0.39, da);
    float frame = smoothstep(0.50, 0.47, da) - door;
    vec3 warm = mix(vCol, vec3(1.0, 0.84, 0.48), 0.65);
    vec3 inside = mix(vec3(0.05, 0.04, 0.08), warm * (1.15 + 0.14 * sin(uTime * 5.0 + seed)), lit);
    col = mix(col, inside, door);
    col = mix(col, vec3(0.42, 0.32, 0.26), frame * 0.85);

    // Cute round side window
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
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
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

  // ---- 2. Living Sky Dome (z = -12m to -45m) ----
  const skyMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uZenith: { value: ACT_PALETTES[0].zenith.clone() },
      uHorizon: { value: ACT_PALETTES[0].horizon.clone() },
      uSunCol: { value: ACT_PALETTES[0].sun.clone() },
      uSunDir: { value: ACT_PALETTES[0].sunDir.clone() },
      uNight: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: BackSide,
    depthWrite: false,
  })));
  const skyDome = new Mesh(regG(new SphereGeometry(44, 24, 14)), skyMat);
  skyDome.renderOrder = -50;
  worldGroup.add(skyDome);

  // ---- 3. Distant Rolling Hills Silhouette (1 draw call) ----
  const hillW = 46;
  const hillH = 7.5;
  const hillGeo = regG(new PlaneGeometry(hillW, hillH, 48, 4));
  {
    const P = hillGeo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      const y = P.getY(i);
      if (y > 0) {
        const ridge = Math.sin(x * 0.18 + 0.5) * 1.45 + Math.sin(x * 0.42 - 1.1) * 0.72 + Math.cos(x * 0.85) * 0.28;
        P.setY(i, y + ridge);
      }
    }
    hillGeo.computeVertexNormals();
  }
  const hillMat = clip(regM(new MeshBasicMaterial({ color: ACT_PALETTES[0].hill.clone() })));
  const hills = new Mesh(hillGeo, hillMat);
  hills.position.set(0, meadowY + 0.65, -19.5);
  hills.renderOrder = -40;
  worldGroup.add(hills);

  // ---- 4. Layered 3D Instanced Puffy Clouds (36 puffs = 12 clouds, 1 draw call) ----
  const CLOUD_COUNT = 12;
  const PUFFS_PER_CLOUD = 3;
  const cloudGeo = regG(new SphereGeometry(1, 10, 8));
  const cloudMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uCloudCol: { value: ACT_PALETTES[0].cloud.clone() },
      uHorizon: { value: ACT_PALETTES[0].horizon.clone() },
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
      y: meadowY + 3.2 + (i % 3) * 1.85 + Math.random() * 1.4,
      z,
      speed: 0.22 + (i % 3) * 0.12,
      scale: 0.95 + (i % 4) * 0.35,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // ---- 5. Flumpkin Home-World Meadow Ground (z = -4.2m to -14.0m) ----
  let currentMeadowY = meadowY;
  const meadowW = 22;
  const meadowD = 10.5;
  const meadowGeo = regG(new PlaneGeometry(meadowW, meadowD, 40, 20));
  meadowGeo.rotateX(-Math.PI * 0.5);
  function meadowOffset(x, z) {
    return Math.sin(x * 0.38 + 0.4) * 0.14 + Math.cos(z * 0.52) * 0.08;
  }
  {
    const P = meadowGeo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      const z = P.getZ(i) - 9.2;
      P.setZ(i, z);
      P.setY(i, meadowOffset(x, z));
    }
    meadowGeo.computeVertexNormals();
  }

  const POD_COUNT = 7;
  const AXIS_Z = new Vector3(0, 0, 1);
  const podLightUniform = Array.from({ length: POD_COUNT }, () => new Vector4(0, 0, 0, 0));
  const meadowMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uMeadow: { value: ACT_PALETTES[0].meadow.clone() },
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

  // ---- 6. Instanced Flumpkin Home Pods (7 pods on the meadow, 1 draw call!) ----
  const podGeo = regG(new SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const podAttrData = new Float32Array(POD_COUNT * 4);
  const podAttr = new InstancedBufferAttribute(podAttrData, 4);
  podGeo.setAttribute('aPod', podAttr);

  const podMat = clip(regM(new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uHorizon: { value: ACT_PALETTES[0].horizon.clone() },
    },
    vertexShader: POD_VERT,
    fragmentShader: POD_FRAG,
  })));
  const podInst = new InstancedMesh(podGeo, podMat, POD_COUNT);
  podInst.frustumCulled = false;
  worldGroup.add(podInst);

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
      lit: i === 3 ? 0.5 : 0.12, // center pod starts warmly awake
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

  // ---- 7. Drifting Sunlit Pollen Motes / Night Fireflies (1 draw call) ----
  const MOTE_COUNT = 120;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteSeeds = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    // 25% of motes float close behind the glass (-0.45m..-2.0m) for rich stereo parallax!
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

  // ---- 9. Near-Glass Festive Village Pennant Garland (1 draw call, rich stereo parallax!) ----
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
        float sway = sin(uTime * 3.4 + p.x * 6.0) * 0.018;
        p.z += sway;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uNight;
      varying vec3 vCol;
      void main() {
        vec3 col = vCol * (0.95 - uNight * 0.25) + vCol * uNight * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: 2, // DoubleSide
  })));
  const pennants = new Mesh(pennantGeo, pennantMat);
  pennants.renderOrder = 2;
  worldGroup.add(pennants);

  // ---- Time-of-Day Interpolation ----
  let actProgress = 0; // continuously advances: 0..4 wraps smoothly back to 0 (Sunrise!)
  let targetActProgress = 0;
  let nightFactor = 0;

  function setActProgress(val) {
    targetActProgress = val;
  }

  function setMeadowY(newY) {
    if (Math.abs(newY - currentMeadowY) < 0.005) return;
    currentMeadowY = newY;
    meadowMesh.position.y = currentMeadowY;
    hills.position.y = currentMeadowY + 0.65;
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
    // Smoothly blend time of day across acts
    actProgress += (targetActProgress - actProgress) * Math.min(1, dt * 0.75);
    const wrapped = ((actProgress % 4) + 4) % 4;
    const i0 = Math.floor(wrapped);
    const i1 = (i0 + 1) % 4;
    const f = wrapped - i0;
    const p0 = ACT_PALETTES[i0];
    const p1 = ACT_PALETTES[i1];

    skyMat.uniforms.uZenith.value.lerpColors(p0.zenith, p1.zenith, f);
    skyMat.uniforms.uHorizon.value.lerpColors(p0.horizon, p1.horizon, f);
    skyMat.uniforms.uSunCol.value.lerpColors(p0.sun, p1.sun, f);
    skyMat.uniforms.uSunDir.value.lerpVectors(p0.sunDir, p1.sunDir, f).normalize();
    nightFactor = p0.night + (p1.night - p0.night) * f;
    skyMat.uniforms.uNight.value = nightFactor;
    skyMat.uniforms.uTime.value = time;

    cloudMat.uniforms.uCloudCol.value.lerpColors(p0.cloud, p1.cloud, f);
    cloudMat.uniforms.uHorizon.value.copy(skyMat.uniforms.uHorizon.value);
    cloudMat.uniforms.uNight.value = nightFactor;

    hillMat.color.lerpColors(p0.hill, p1.hill, f);
    meadowMat.uniforms.uMeadow.value.lerpColors(p0.meadow, p1.meadow, f);
    meadowMat.uniforms.uHorizon.value.copy(skyMat.uniforms.uHorizon.value);
    meadowMat.uniforms.uNight.value = nightFactor;

    podMat.uniforms.uTime.value = time;
    podMat.uniforms.uNight.value = nightFactor;
    podMat.uniforms.uHorizon.value.copy(skyMat.uniforms.uHorizon.value);

    // Scene light tinting
    sunKey.color.copy(skyMat.uniforms.uSunCol.value);
    sunKey.intensity = 1.45 - nightFactor * 0.65;
    skyHemi.intensity = 0.95 - nightFactor * 0.42;

    // Update drifting 3D clouds
    _quat.identity();
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const c = clouds[i];
      c.x += c.speed * dt;
      if (c.x > 18) c.x = -18;
      const bob = Math.sin(time * 0.45 + c.phase) * 0.14;
      const baseIdx = i * PUFFS_PER_CLOUD;
      // 3 overlapping puffs per cloud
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

    // Update Flumpkin Home Pods (grounded or lifted!)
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

      podAttrData[i * 4 + 0] = p.lit;
      podAttrData[i * 4 + 1] = p.seed;
      podAttrData[i * 4 + 2] = p.trapped ? 1.0 : 0.0;
      podAttrData[i * 4 + 3] = 0;

      // Ground light pool
      podLightUniform[i].x = p.x;
      podLightUniform[i].y = p.z;
      podLightUniform[i].z = p.lifted ? 0.0 : p.lit;
      podLightUniform[i].w = 1.0;
    }
    podInst.instanceMatrix.needsUpdate = true;
    podAttr.needsUpdate = true;

    // Drift pollen / fireflies (including near-glass parallax motes!)
    const posArr = moteGeo.attributes.position.array;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const s = moteSeeds[i];
      posArr[i * 3] = s.x0 + Math.sin(time * s.speed + s.phase) * s.amp;
      posArr[i * 3 + 1] = s.y0 + Math.cos(time * s.speed * 0.8 + s.phase) * (s.amp * 0.72);
    }
    moteGeo.attributes.position.needsUpdate = true;
    moteMat.opacity = 0.42 + nightFactor * 0.48;

    rayMat.uniforms.uSunCol.value.copy(skyMat.uniforms.uSunCol.value);
    rayMat.uniforms.uTime.value = time;
    rayMat.uniforms.uNight.value = nightFactor;
    pennantMat.uniforms.uTime.value = time;
    pennantMat.uniforms.uNight.value = nightFactor;
  }

  function reapplyStencils() {
    if (!useStencil) return;
    stencilIn(skyMat);
    stencilIn(hillMat);
    stencilIn(cloudMat);
    stencilIn(meadowMat);
    stencilIn(podMat);
    stencilIn(moteMat);
    stencilIn(rayMat);
    stencilIn(pennantMat);
  }

  function dispose() {
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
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
    update,
    reapplyStencils,
    dispose,
  };
}
