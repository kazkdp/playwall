// Aerial & Meadow Targets in the Narrow Theatre Firing Lane (z = -5.6m to -6.8m):
// 1. Pixar-Style Balloon Bouquets: custom teardrop LatheGeometry with tied neck knot,
//    fake SSS backlit glow, carnival stripes & gold foil, 45ms swell-before-pop flash,
//    and 3-segment breeze-curved strings (2 draw calls total).
// 2. Sculpted Ghibli Jelly Zeppelins + Multi-Part Boss Blimp (Act 4):
//    LatheGeometry dirigible hull mapped with hand-painted airship_canvas.webp, brass nose cap,
//    walnut gondola with glowing portholes, critical amber jelly tank weak spot, and (on Boss)
//    2 destructible side brass turbine engines!
// 3. Clockwork Jelly-Copter (Act 1+): nimble brass-and-wood gyrocopter that zips in lower;
//    one hit snaps its rotor and sends it whirling away like a maple seed!
// 4. Grumpy Storm-Puff Cloud (Act 2+): dark-indigo 3D cartoon cloud with glowing SDF angry eyes;
//    gusts speed up balloons; shooting it pops it into a pastel rainbow burst!
// 5. Sky-Post Treasure Piñata (All Acts): golden star-piñata drifting high across the upper lane;
//    shooting it showers confetti, launches living-room fireworks, and lobs Special Ammo!
// 6. Batched InstancedMesh Jelly Cubes & Hand-Painted Firework Crates (2 draw calls total!).
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute, LineSegments,
  SphereGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, LatheGeometry,
  OctahedronGeometry, PlaneGeometry, TorusGeometry,
  BufferGeometry, Float32BufferAttribute,
  ShaderMaterial, MeshStandardMaterial, LineBasicMaterial,
  TextureLoader, SRGBColorSpace, RepeatWrapping, DataTexture, RGBAFormat,
  Vector2, Vector3, Quaternion, Euler, Matrix4, Color,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Mixed indexed/non-indexed parts can't merge; flatten all when any lacks an index.
const mergeSafe = gs => mergeGeometries(gs.some(g => !g.index) ? gs.map(g => (g.index ? g.toNonIndexed() : g)) : gs);
import { LANE_Z_MID, clamp } from './ballistics.js';
import { FLUFF_COLOURS } from './flumpkins.js';
import airshipCanvasUrl from './assets/airship_canvas.webp?url';
import fireworkCrateUrl from './assets/firework_crate.webp?url';

const MAX_BALLOONS = 80;
const STRING_SEGS = 3;
const MAX_BOUQUETS = 4;
const MAX_AIRSHIPS = 2;
const MAX_JELLIES = 5;
const MAX_CRATES = 2;

const BALLOON_PALETTE = [
  0xff4d6d, 0xff922b, 0xffd43b, 0x51cf66, 0x339af0, 0xb197fc, 0xf783ac, 0x22d3ee,
];

const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _col = new Color();
const _zero = new Vector3(0, 0, 0);

function createTeardropBalloonGeometry() {
  const pts = [
    new Vector2(0.000, -0.31),
    new Vector2(0.036, -0.30),
    new Vector2(0.016, -0.26),
    new Vector2(0.055, -0.22),
    new Vector2(0.145, -0.14),
    new Vector2(0.225, -0.02),
    new Vector2(0.252,  0.10),
    new Vector2(0.225,  0.22),
    new Vector2(0.140,  0.30),
    new Vector2(0.000,  0.33),
  ];
  return new LatheGeometry(pts, 14);
}

/** Sculpted classic Ghibli dirigible hull oriented along +X (nose at +1.05, tail at -1.05). */
function createSculptedDirigibleGeometry() {
  const pts = [
    new Vector2(0.00, -1.06), // tail tip
    new Vector2(0.16, -0.94),
    new Vector2(0.38, -0.68),
    new Vector2(0.55, -0.32),
    new Vector2(0.62,  0.10), // full forward belly
    new Vector2(0.56,  0.50),
    new Vector2(0.38,  0.82),
    new Vector2(0.16,  0.98),
    new Vector2(0.00,  1.05), // brass nose tip
  ];
  const lathe = new LatheGeometry(pts, 18);
  lathe.rotateZ(-Math.PI * 0.5); // align nose along +X
  return lathe;
}

const BALLOON_VERT = /* glsl */`
  attribute vec2 aBalloon;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;
  varying vec3 vCol;
  varying vec2 vMeta;
  void main() {
    #ifdef USE_INSTANCING_COLOR
      vCol = instanceColor;
    #else
      vCol = vec3(1.0, 0.4, 0.5);
    #endif
    vL = position;
    vMeta = aBalloon;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const BALLOON_FRAG = /* glsl */`
  uniform float uNight;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;
  varying vec3 vCol;
  varying vec2 vMeta;

  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    vec3 L = normalize(vec3(0.32, 0.86, 0.48));
    vec3 H = normalize(L + V);

    vec3 baseCol = vCol;
    if (vMeta.x > 0.5 && vMeta.x < 1.5) {
      float ang = atan(vL.z, vL.x);
      float stripe = smoothstep(-0.08, 0.08, sin(ang * 4.0 + vL.y * 2.5));
      baseCol = mix(vCol, vec3(1.0, 0.98, 0.92), stripe * 0.62);
    } else if (vMeta.x >= 1.5) {
      baseCol = vec3(1.0, 0.84, 0.32);
    }

    float ndl = dot(N, L);
    float wrapDiff = clamp(ndl * 0.55 + 0.52, 0.0, 1.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);
    float sss = pow(clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0), 2.0) * (0.35 + 0.65 * fresnel);
    vec3 warmScatter = mix(baseCol, vec3(1.0, 0.92, 0.72), 0.32);

    float specMain = pow(max(dot(N, H), 0.0), 54.0);
    vec3 H2 = normalize(normalize(vec3(-0.55, -0.35, 0.75)) + V);
    float specBounce = pow(max(dot(N, H2), 0.0), 14.0) * 0.24;

    vec3 col = baseCol * wrapDiff
      + warmScatter * sss * 0.58
      + vec3(1.0) * (specMain * 0.92 + specBounce)
      + baseCol * fresnel * 0.28;

    col += warmScatter * uNight * (0.62 + 0.35 * (1.0 - fresnel));
    col = mix(col, vec3(1.0, 0.99, 0.92) * 1.25, vMeta.y);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Batched Instanced Jelly Shader (STRICTLY transmission: 0!)
const JELLY_INST_VERT = /* glsl */`
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 p = position;
    float w1 = sin(uTime * 8.5 + p.y * 5.2 + p.x * 3.1) * 0.085;
    float w2 = cos(uTime * 7.2 + p.z * 4.8) * 0.065;
    p.x *= 1.0 + w1;
    p.y *= 1.0 - (w1 + w2) * 0.65;
    p.z *= 1.0 + w2;
    #ifdef USE_INSTANCING
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    #else
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * normal);
    #endif
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const JELLY_FRAG = /* glsl */`
  uniform float uNight;
  uniform vec3 uCoreCol;
  uniform vec3 uRimCol;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    vec3 L = normalize(vec3(0.4, 0.9, 0.5));
    vec3 H = normalize(L + V);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);
    float spec = pow(max(dot(N, H), 0.0), 36.0);
    vec3 col = mix(uCoreCol, uRimCol, fresnel * 0.85) + vec3(1.0, 0.95, 0.85) * spec * 0.85;
    col += uRimCol * uNight * 0.55;
    float alpha = clamp(0.62 + fresnel * 0.34 + spec * 0.25, 0.55, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

// Sculpted Dirigible Canvas Shader (mapped with hand-painted airship_canvas.webp!)
const GASBAG_VERT = /* glsl */`
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const GASBAG_FRAG = /* glsl */`
  uniform sampler2D uMap;
  uniform vec3 uTint;
  uniform float uNight;
  uniform float uFlash;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    vec3 L = normalize(vec3(0.3, 0.85, 0.5));
    float ndl = max(dot(N, L), 0.0);
    vec3 base = texture2D(uMap, vUv * vec2(2.0, 1.0)).rgb * uTint;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    vec3 col = base * (0.48 + 0.62 * ndl) + base * rim * (0.35 + uNight * 0.65);
    col = mix(col, vec3(1.0, 0.96, 0.82), uFlash * 0.78);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const GONDOLA_VERT = /* glsl */`
  varying vec3 vN;
  varying vec3 vL;
  void main() {
    vL = position;
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GONDOLA_FRAG = /* glsl */`
  uniform float uNight;
  varying vec3 vN;
  varying vec3 vL;
  void main() {
    float ndl = max(dot(normalize(vN), normalize(vec3(0.3, 0.85, 0.5))), 0.0);
    vec3 wood = vec3(0.46, 0.27, 0.14) * (0.55 + 0.55 * ndl);
    float portRow = smoothstep(0.11, 0.05, abs(vL.y + 0.77));
    float gx = fract((vL.x + 0.34) * 3.8) - 0.5;
    float port = portRow * smoothstep(0.24, 0.16, length(vec2(gx * 0.65, (vL.y + 0.77) * 2.4))) * step(0.14, abs(vL.z));
    vec3 glow = vec3(1.0, 0.88, 0.52) * (1.1 + uNight * 0.65);
    vec3 col = mix(wood, glow, port);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Expressive Angry Cloud SDF Eyes Shader (> < grumpy eyebrows + yellow electric glow!)
const STORM_FACE_FRAG = /* glsl */`
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.9, 1.0);
    vec2 pl = p - vec2(-0.34, 0.0);
    vec2 pr = p - vec2(0.34, 0.0);
    float dl = max(length(pl) - 0.19, pl.y - 0.02 + pl.x * 0.65);
    float dr = max(length(pr) - 0.19, pr.y - 0.02 - pr.x * 0.65);
    float d = min(dl, dr);
    float body = 1.0 - smoothstep(-0.02, 0.02, d);
    float glow = exp(-max(d, 0.0) * 14.0) * 0.5;
    float a = clamp(body + glow, 0.0, 1.0);
    if (a < 0.05) discard;
    vec3 col = mix(vec3(1.0, 0.72, 0.15), vec3(1.0, 0.98, 0.72), body);
    gl_FragColor = vec4(col, a);
  }
`;

function buildAirshipVisual(regG, regM, stencilIn, canvasTex, isBoss = false) {
  const g = new Group();
  const scale = isBoss ? 1.52 : 1.0;

  // 1. Sculpted Lathe dirigible hull + curved tail fins
  const hullGeo = regG(createSculptedDirigibleGeometry());
  const gasbagMat = stencilIn(regM(new ShaderMaterial({
    uniforms: {
      uMap: { value: canvasTex },
      uTint: { value: new Color(isBoss ? 0xd9b8ff : 0xffffff) },
      uNight: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: GASBAG_VERT,
    fragmentShader: GASBAG_FRAG,
  })));
  g.add(new Mesh(hullGeo, gasbagMat));

  // 2. Chunky timber gondola + struts + smokestack + tail fins merged into 1 mesh
  const boat = new BoxGeometry(0.82, 0.28, 0.42);
  boat.translate(0.05, -0.78, 0);
  const strutL = new CylinderGeometry(0.025, 0.025, 0.38, 6);
  strutL.translate(-0.22, -0.56, 0.14);
  const strutR = new CylinderGeometry(0.025, 0.025, 0.38, 6);
  strutR.translate(0.28, -0.56, -0.14);
  const stack = new CylinderGeometry(0.045, 0.055, 0.24, 8);
  stack.translate(-0.34, -0.56, 0);
  const finTop = new BoxGeometry(0.42, 0.36, 0.05);
  finTop.translate(-0.82, 0.32, 0);
  const finBot = new BoxGeometry(0.42, 0.32, 0.05);
  finBot.translate(-0.82, -0.28, 0);
  const mergedGondola = regG(mergeSafe([boat, strutL, strutR, stack, finTop, finBot]));
  boat.dispose(); strutL.dispose(); strutR.dispose(); stack.dispose(); finTop.dispose(); finBot.dispose();

  const woodMat = stencilIn(regM(new ShaderMaterial({
    uniforms: { uNight: { value: 0 } },
    vertexShader: GONDOLA_VERT,
    fragmentShader: GONDOLA_FRAG,
  })));
  g.add(new Mesh(mergedGondola, woodMat));

  // 3. Glowing Amber/Coral Jelly Payload Tank (CRITICAL WEAK SPOT!)
  const tankMat = stencilIn(regM(new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uCoreCol: { value: new Color(isBoss ? 0xff4d6d : 0xff922b) },
      uRimCol: { value: new Color(isBoss ? 0xffd43b : 0xfff0a8) },
    },
    vertexShader: JELLY_INST_VERT,
    fragmentShader: JELLY_FRAG,
    transparent: true,
    depthWrite: false,
  })));
  const tankMesh = new Mesh(regG(new BoxGeometry(0.46, 0.28, 0.34)), tankMat);
  tankMesh.position.set(0.05, -0.62, 0);
  g.add(tankMesh);

  // 4. Spinning Rear Propeller + Brass Nose Cap
  const propGroup = new Group();
  propGroup.position.set(-1.10, 0, 0);
  const bladeA = new BoxGeometry(0.04, 0.56, 0.11);
  const bladeB = new BoxGeometry(0.04, 0.11, 0.56);
  const propGeo = regG(mergeSafe([bladeA, bladeB]));
  bladeA.dispose(); bladeB.dispose();
  const propMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xd9aa4c, roughness: 0.26, metalness: 0.85,
  })));
  propGroup.add(new Mesh(propGeo, propMat));
  g.add(propGroup);

  // Gleaming spun-brass nose cap at +X tip
  const noseGeo = regG(new ConeGeometry(0.16, 0.20, 12));
  noseGeo.rotateZ(-Math.PI * 0.5);
  const noseMesh = new Mesh(noseGeo, propMat);
  noseMesh.position.set(1.04, 0, 0);
  g.add(noseMesh);

  // 5. Boss Blimp Exclusive: 2 Destructible Side Brass Turbine Engines!
  const turbines = [];
  if (isBoss) {
    const turbGeo = regG(new CylinderGeometry(0.18, 0.14, 0.52, 10));
    turbGeo.rotateZ(Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const tm = new Mesh(turbGeo, propMat);
      tm.position.set(0.05, -0.18, side * 0.72);
      g.add(tm);
      turbines.push({ side, mesh: tm, alive: true });
    }
  }

  g.scale.setScalar(scale);
  return { group: g, gasbagMat, tankMat, woodMat, propMat, propGroup, turbines, scale };
}

export function createTargetSystem({
  worldParent, roomParent = null, stencilIn, flumpkinSys, worldSys, vfx, audio,
}) {
  const root = new Group();
  worldParent.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
  const regT = t => { if (t) ownedTexs.push(t); return t; };

  // Fallback textures while WebP loads
  const fallbackCanvas = regT(new DataTexture(new Uint8Array([220, 88, 72, 255]), 1, 1, RGBAFormat));
  fallbackCanvas.colorSpace = SRGBColorSpace;
  fallbackCanvas.needsUpdate = true;

  // ---- 1. Instanced Pixar Teardrop Balloons (1 draw call) + Curved Strings (1 draw call) ----
  const balloonGeo = regG(createTeardropBalloonGeometry());
  const balloonMetaData = new Float32Array(MAX_BALLOONS * 2);
  const balloonMetaAttr = new InstancedBufferAttribute(balloonMetaData, 2);
  balloonGeo.setAttribute('aBalloon', balloonMetaAttr);

  const balloonMat = stencilIn(regM(new ShaderMaterial({
    uniforms: { uNight: { value: 0 } },
    vertexShader: BALLOON_VERT,
    fragmentShader: BALLOON_FRAG,
  })));
  const balloonInst = new InstancedMesh(balloonGeo, balloonMat, MAX_BALLOONS);
  balloonInst.frustumCulled = false;
  root.add(balloonInst);

  const stringPositions = new Float32Array(MAX_BALLOONS * STRING_SEGS * 2 * 3);
  const stringGeo = regG(new BufferGeometry());
  stringGeo.setAttribute('position', new Float32BufferAttribute(stringPositions, 3));
  const stringMat = stencilIn(regM(new LineBasicMaterial({
    color: 0xf8f4e8, transparent: true, opacity: 0.65,
  })));
  const stringLines = new LineSegments(stringGeo, stringMat);
  stringLines.frustumCulled = false;
  root.add(stringLines);

  // ---- 2. Airship Pool (2 standard Zeppelins + 1 Multi-Part Boss Blimp) ----
  const airshipPool = [];
  for (let i = 0; i < MAX_AIRSHIPS + 1; i++) {
    const isBoss = i === MAX_AIRSHIPS;
    const vis = buildAirshipVisual(regG, regM, stencilIn, fallbackCanvas, isBoss);
    vis.group.visible = false;
    root.add(vis.group);
    airshipPool.push({
      active: false,
      isBoss,
      vis,
      state: 'cruising',
      x: 0, y: 0, z: LANE_Z_MID,
      vx: 0, vy: 0, vz: 0,
      dir: 1,
      hp: isBoss ? 6 : 3,
      maxHp: isBoss ? 6 : 3,
      radius: isBoss ? 1.28 : 0.84,
      dropTimer: 2.5,
      smokeTimer: 0.4,
      flashT: 0,
      deflateT: 0,
      crateIdx: -1,
      phase: Math.random() * Math.PI * 2,
    });
  }

  let targetsDisposed = false;
  // Load hand-painted dirigible canvas texture
  try {
    new TextureLoader().load(airshipCanvasUrl, (tex) => {
      if (targetsDisposed) { tex.dispose(); return; }
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      regT(tex);
      for (const s of airshipPool) s.vis.gasbagMat.uniforms.uMap.value = tex;
    });
  } catch { /* fallback stays active */ }

  // ---- 3. Batched Instanced Jelly Cubes (1 draw call for all 5!) ----
  const jellyGeo = regG(new BoxGeometry(1, 1, 1, 5, 5, 5));
  const jellyMat = stencilIn(regM(new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uCoreCol: { value: new Color(0xff7b38) },
      uRimCol: { value: new Color(0xffe066) },
    },
    vertexShader: JELLY_INST_VERT,
    fragmentShader: JELLY_FRAG,
    transparent: true,
    depthWrite: false,
  })));
  const jellyInst = new InstancedMesh(jellyGeo, jellyMat, MAX_JELLIES);
  jellyInst.frustumCulled = false;
  jellyInst.renderOrder = 6;
  root.add(jellyInst);

  const jellies = Array.from({ length: MAX_JELLIES }, () => ({
    active: false,
    state: 'falling',
    x: 0, y: 0, z: LANE_Z_MID,
    vy: 0,
    rotY: 0,
    radius: 0.42,
    podIdx: -1,
    trappedFlumpkin: null,
    boingT: 0,
  }));

  // ---- 4. Batched Instanced Hand-Painted Firework Crates (1 draw call!) ----
  const crateGeo = regG(new BoxGeometry(0.48, 0.48, 0.48));
  const crateMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xffffff, emissive: 0x3b0808, emissiveIntensity: 0.35, roughness: 0.38, metalness: 0.15,
  })));
  try {
    new TextureLoader().load(fireworkCrateUrl, (tex) => {
      if (targetsDisposed) { tex.dispose(); return; }
      tex.colorSpace = SRGBColorSpace;
      regT(tex);
      crateMat.map = tex;
      crateMat.needsUpdate = true;
    });
  } catch { crateMat.color.setHex(0xff3b3b); }

  const crateInst = new InstancedMesh(crateGeo, crateMat, MAX_CRATES);
  crateInst.frustumCulled = false;
  root.add(crateInst);

  const crates = Array.from({ length: MAX_CRATES }, () => ({
    active: false,
    shipIdx: -1,
    x: 0, y: 0, z: LANE_Z_MID,
    radius: 0.40,
  }));

  // ---- 5. NEW Enemy: Clockwork Jelly-Copter (Act 1+, nimble scouter!) ----
  const copterGroup = new Group();
  copterGroup.visible = false;
  root.add(copterGroup);
  const copterBodyMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xd9a03b, roughness: 0.30, metalness: 0.78,
  })));
  const copterBodyGeo = (() => {
    const pod = new SphereGeometry(0.32, 12, 10);
    pod.scale(1.25, 0.85, 0.85);
    const tail = new CylinderGeometry(0.04, 0.07, 0.55, 6);
    tail.rotateZ(Math.PI * 0.5);
    tail.translate(-0.55, 0.04, 0);
    const keyRing = new TorusGeometry(0.12, 0.025, 6, 12);
    keyRing.translate(-0.84, 0.06, 0);
    const mast = new CylinderGeometry(0.035, 0.035, 0.28, 6);
    mast.translate(0, 0.34, 0);
    const m = regG(mergeSafe([pod, tail, keyRing, mast]));
    pod.dispose(); tail.dispose(); keyRing.dispose(); mast.dispose();
    return m;
  })();
  copterGroup.add(new Mesh(copterBodyGeo, copterBodyMat));
  const rotorGeo = (() => {
    const b1 = new BoxGeometry(1.15, 0.03, 0.12);
    const b2 = new BoxGeometry(0.12, 0.03, 1.15);
    const m = regG(mergeSafe([b1, b2]));
    b1.dispose(); b2.dispose();
    return m;
  })();
  const copterRotor = new Mesh(rotorGeo, copterBodyMat);
  copterRotor.position.y = 0.48;
  copterGroup.add(copterRotor);

  // Unclipped living-room toy copy of the Jelly-Copter (hidden until it crosses z = 0!)
  const roomCopterGroup = new Group();
  roomCopterGroup.visible = false;
  (roomParent ?? root).add(roomCopterGroup);
  const roomCopterMat = regM(new MeshStandardMaterial({
    color: 0xf0b84a, emissive: 0x5c3400, emissiveIntensity: 0.35, roughness: 0.24, metalness: 0.82,
  }));
  roomCopterGroup.add(new Mesh(copterBodyGeo, roomCopterMat));
  const roomCopterRotor = new Mesh(rotorGeo, roomCopterMat);
  roomCopterRotor.position.y = 0.48;
  roomCopterGroup.add(roomCopterRotor);

  let roomEscapeCd = 16.0; // rare & joyful surprise, never spammy!
  const copter = {
    active: false,
    state: 'scouting', // 'scouting' | 'crossing' | 'roomHover' | 'volleyBack' | 'retreating' | 'spinning'
    x: 0, y: 0, z: LANE_Z_MID,
    vx: 0, vy: 0, vz: 0,
    dir: 1,
    radius: 0.56,
    spinT: 0,
    hoverT: 0,
    hoverSide: 1,
    targetX: 0, targetY: 0, targetZ: LANE_Z_MID,
    phase: 0,
  };

  // ---- 6. NEW Enemy: Grumpy Storm-Puff Cloud (Act 2+, angry SDF eyes!) ----
  const stormGroup = new Group();
  stormGroup.visible = false;
  root.add(stormGroup);
  const stormCloudGeo = (() => {
    const c0 = new SphereGeometry(0.46, 12, 9);
    const c1 = new SphereGeometry(0.36, 10, 8); c1.translate(-0.42, -0.08, 0.04);
    const c2 = new SphereGeometry(0.38, 10, 8); c2.translate(0.42, -0.06, -0.04);
    const c3 = new SphereGeometry(0.32, 10, 8); c3.translate(0, 0.28, -0.02);
    const m = regG(mergeSafe([c0, c1, c2, c3]));
    c0.dispose(); c1.dispose(); c2.dispose(); c3.dispose();
    return m;
  })();
  const stormCloudMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0x3b3561, emissive: 0x1e1640, emissiveIntensity: 0.45, roughness: 0.85,
  })));
  stormGroup.add(new Mesh(stormCloudGeo, stormCloudMat));

  const stormFaceMat = stencilIn(regM(new ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: STORM_FACE_FRAG,
    transparent: true,
    depthWrite: false,
  })));
  const stormFace = new Mesh(regG(new PlaneGeometry(0.68, 0.34)), stormFaceMat);
  stormFace.position.set(0, 0.04, 0.46);
  stormGroup.add(stormFace);

  const stormPuff = {
    active: false,
    x: 0, y: 0, z: LANE_Z_MID,
    vx: 0,
    radius: 0.68,
    phase: 0,
  };

  // ---- 7. NEW Bonus Target: Sky-Post Treasure Piñata (All Acts, skill shot!) ----
  const pinataMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xffd43b, emissive: 0xff922b, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.55,
  })));
  const pinataGeo = (() => {
    const star = new OctahedronGeometry(0.42, 0);
    const ring = new TorusGeometry(0.48, 0.045, 6, 18);
    const m = regG(mergeSafe([star, ring]));
    star.dispose(); ring.dispose();
    return m;
  })();
  const pinataMesh = new Mesh(pinataGeo, pinataMat);
  pinataMesh.visible = false;
  root.add(pinataMesh);

  const pinata = {
    active: false,
    x: 0, y: 0, z: LANE_Z_MID - 0.2,
    vx: 0,
    radius: 0.54,
    phase: 0,
  };

  // ---- 8. Balloon Bouquet State ----
  const bouquets = Array.from({ length: MAX_BOUQUETS }, () => ({
    active: false,
    state: 'rising',
    x: 0, y: 0, z: LANE_Z_MID,
    vx: 0, vy: 0,
    tilt: 0, tiltV: 0,
    podIdx: -1,
    flumpkin: null,
    balloons: [],
    totalBalloons: 0,
    poppedCount: 0,
    chainCounter: 0,
    phase: Math.random() * Math.PI * 2,
  }));

  // ---- Spawners ----
  function spawnBalloonBouquet(framing, opts = {}) {
    const slot = bouquets.find(b => !b.active);
    if (!slot) return null;

    const freePods = worldSys.pods.filter(p => !p.lifted && !p.trapped);
    let chosenPod = null;
    if (opts.preferredX != null && freePods.length > 0) {
      let bestD = Infinity;
      for (const p of freePods) {
        const d = Math.abs(p.x - opts.preferredX);
        if (d < bestD) { bestD = d; chosenPod = p; }
      }
    } else if (freePods.length > 0 && Math.random() < 0.74) {
      chosenPod = freePods[Math.floor(Math.random() * freePods.length)];
    }

    const z = chosenPod ? clamp(chosenPod.z, -6.7, -5.75) : (LANE_Z_MID + (Math.random() - 0.5) * 0.65);
    const x = chosenPod ? chosenPod.x : (opts.preferredX ?? ((Math.random() - 0.5) * 4.6));
    const y = chosenPod ? chosenPod.y : framing.meadowY;

    const flumpkin = flumpkinSys.allocate({
      x,
      y: y + (chosenPod ? chosenPod.radius * 0.82 : 0.0),
      z: z + 0.08,
      radius: 0.25,
      colorHex: chosenPod ? chosenPod.colorHex : FLUFF_COLOURS[Math.floor(Math.random() * FLUFF_COLOURS.length)],
      mood: 'panic',
      action: 'flail',
      homePodIdx: chosenPod ? chosenPod.index : -1,
    });
    if (!flumpkin) return null;

    if (chosenPod) {
      chosenPod.lifted = true;
      chosenPod.liftX = x;
      chosenPod.liftY = y;
      chosenPod.liftTilt = 0;
    }

    const count = 12 + Math.floor(Math.random() * 5);
    slot.balloons.length = 0;
    for (let i = 0; i < count; i++) {
      const ring = i < 5 ? 0 : (i < 11 ? 1 : 2);
      const ang = (i * 2.39996) + Math.random() * 0.35;
      const rad = ring === 0 ? 0.24 : (ring === 1 ? 0.52 : 0.70);
      const oy = 1.05 + ring * 0.26 + Math.random() * 0.22;
      const style = i % 9 === 0 ? 2 : (i % 4 === 0 ? 1 : 0);
      slot.balloons.push({
        ox: Math.cos(ang) * rad,
        oy,
        oz: Math.sin(ang) * rad * 0.55,
        colorHex: BALLOON_PALETTE[(i + Math.floor(Math.random() * 4)) % BALLOON_PALETTE.length],
        style,
        popped: false,
        popDelay: -1,
        scale: 0.90 + Math.random() * 0.24,
      });
    }

    slot.active = true;
    slot.state = 'rising';
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = opts.vx ?? ((Math.random() - 0.5) * 0.24);
    slot.vy = opts.vy ?? (0.48 + Math.random() * 0.14);
    slot.tilt = 0;
    slot.tiltV = 0;
    slot.podIdx = chosenPod ? chosenPod.index : -1;
    slot.flumpkin = flumpkin;
    slot.totalBalloons = count;
    slot.poppedCount = 0;
    slot.chainCounter = 0;

    audio.playFlumpkinChirp('panic', { x, y: y + 0.5, z });
    return slot;
  }

  function spawnAirship(framing, { isBoss = false, withCrate = false, dir = null } = {}) {
    const slot = isBoss
      ? airshipPool[MAX_AIRSHIPS]
      : airshipPool.find((a, idx) => idx < MAX_AIRSHIPS && !a.active);
    if (!slot || slot.active) return null;

    const d = dir ?? (Math.random() < 0.5 ? 1 : -1);
    slot.active = true;
    slot.state = 'cruising';
    slot.dir = d;
    slot.x = -d * 6.8;
    slot.y = isBoss
      ? (framing.airshipMinY + framing.airshipMaxY) * 0.5 + 0.15
      : framing.airshipMinY + Math.random() * (framing.airshipMaxY - framing.airshipMinY);
    slot.z = LANE_Z_MID + (Math.random() - 0.5) * 0.40;
    slot.vx = d * (isBoss ? 0.72 : (1.02 + Math.random() * 0.30));
    slot.vy = 0;
    slot.vz = 0;
    slot.hp = slot.maxHp;
    slot.dropTimer = 1.9 + Math.random() * 1.3;
    slot.smokeTimer = 0.35;
    slot.flashT = 0;
    slot.deflateT = 0;
    slot.crateIdx = -1;
    slot.vis.group.visible = true;
    slot.vis.group.scale.setScalar(slot.vis.scale);
    slot.vis.group.rotation.set(0, d > 0 ? 0 : Math.PI, 0);
    for (const tb of slot.vis.turbines) {
      tb.alive = true;
      tb.mesh.visible = true;
    }

    audio.playAirshipHorn({ x: slot.x * 0.4, y: slot.y, z: slot.z }, isBoss);

    if (withCrate) {
      const cIdx = crates.findIndex(c => !c.active);
      if (cIdx >= 0) {
        const c = crates[cIdx];
        c.active = true;
        c.shipIdx = airshipPool.indexOf(slot);
        slot.crateIdx = cIdx;
      }
    }
    return slot;
  }

  function spawnCopter(framing) {
    if (copter.active) return false;
    const d = Math.random() < 0.5 ? 1 : -1;
    copter.active = true;
    copter.state = 'scouting';
    copter.dir = d;
    copter.x = -d * 6.2;
    copter.y = framing.centerY - 0.15;
    copter.z = LANE_Z_MID + 0.25;
    copter.vx = d * 1.75;
    copter.vy = 0;
    copter.spinT = 0;
    copter.phase = Math.random() * Math.PI * 2;
    copterGroup.visible = true;
    copterGroup.rotation.set(0, d > 0 ? 0 : Math.PI, 0);
    return true;
  }

  function spawnStormPuff(framing) {
    if (stormPuff.active) return false;
    const d = Math.random() < 0.5 ? 1 : -1;
    stormPuff.active = true;
    stormPuff.x = -d * 6.2;
    stormPuff.y = framing.centerY + 0.25;
    stormPuff.z = LANE_Z_MID - 0.1;
    stormPuff.vx = d * 0.85;
    stormPuff.phase = Math.random() * Math.PI * 2;
    stormGroup.visible = true;
    return true;
  }

  function spawnPinata(framing) {
    if (pinata.active) return false;
    const d = Math.random() < 0.5 ? 1 : -1;
    pinata.active = true;
    pinata.x = -d * 6.2;
    pinata.y = framing.airshipMaxY + 0.18;
    pinata.z = LANE_Z_MID - 0.2;
    pinata.vx = d * 1.35;
    pinata.phase = Math.random() * Math.PI * 2;
    pinataMesh.visible = true;
    return true;
  }

  function spawnJellyDrop(ship) {
    const j = jellies.find(el => !el.active);
    if (!j) return;
    j.active = true;
    j.state = 'falling';
    j.x = ship.x;
    j.y = ship.y - 0.75 * ship.vis.scale;
    j.z = ship.z;
    j.vy = -0.6;
    j.rotY = 0;
    j.radius = 0.40;
    j.podIdx = -1;
    j.trappedFlumpkin = null;
    j.boingT = 0;
  }

  // ---- Hit Handlers ----
  function popSingleBalloon(bouquet, b) {
    if (b.popped) return;
    b.popped = true;
    b.popDelay = -1;
    bouquet.poppedCount++;
    const bx = bouquet.x + b.ox;
    const by = bouquet.y + b.oy;
    const bz = bouquet.z + b.oz;
    vfx.burstConfetti(bx, by, bz, b.style === 2 ? 14 : 8, b.style === 2 ? 0xffd43b : b.colorHex);
    audio.playBalloonPop(bouquet.chainCounter++, { x: bx, y: by, z: bz });

    if (bouquet.state === 'rising' && bouquet.poppedCount >= Math.ceil(bouquet.totalBalloons * 0.7)) {
      for (const rem of bouquet.balloons) {
        if (!rem.popped) {
          rem.popped = true;
          vfx.burstConfetti(bouquet.x + rem.ox, bouquet.y + rem.oy, bouquet.z + rem.oz, 5, rem.colorHex);
        }
      }
      bouquet.state = 'parachute';
      bouquet.vy = -1.15;
      if (bouquet.flumpkin) {
        bouquet.flumpkin.mood = 'happy';
        bouquet.flumpkin.action = 'parachute';
      }
      audio.playParachuteDeploy({ x: bouquet.x, y: bouquet.y + 0.8, z: bouquet.z });
      audio.playFlumpkinChirp('happy', { x: bouquet.x, y: bouquet.y, z: bouquet.z });
    }
  }

  function hitBouquet(bouquet, hitX, hitY, hitZ, popBudget = 5) {
    if (!bouquet.active || bouquet.state !== 'rising') return false;
    const candidates = [];
    for (let i = 0; i < bouquet.balloons.length; i++) {
      const b = bouquet.balloons[i];
      if (b.popped || b.popDelay >= 0) continue;
      const dx = (bouquet.x + b.ox) - hitX;
      const dy = (bouquet.y + b.oy) - hitY;
      const dz = (bouquet.z + b.oz) - hitZ;
      candidates.push({ b, d2: dx * dx + dy * dy + dz * dz });
    }
    if (candidates.length === 0) return false;
    candidates.sort((a, b) => a.d2 - b.d2);

    const n = Math.min(popBudget, candidates.length);
    for (let i = 0; i < n; i++) {
      candidates[i].b.popDelay = 0.03 + i * 0.045;
    }

    bouquet.tiltV += (hitX >= bouquet.x ? -1 : 1) * 3.8;
    bouquet.vy = Math.max(-0.5, bouquet.vy - 0.55);
    if (bouquet.flumpkin) {
      bouquet.flumpkin.mood = 'panic';
      bouquet.flumpkin.action = 'flail';
      flumpkinSys.bounce(bouquet.flumpkin, 5.2);
    }
    return true;
  }

  function hitAirship(ship, damage = 1, onDefeat = null, hitY = null, onTurbineBreak = null) {
    if (!ship.active || ship.state !== 'cruising') return false;

    const isWeakSpot = hitY != null && hitY < (ship.y - 0.32 * ship.vis.scale);
    const totalDmg = isWeakSpot ? damage * 2 : damage;

    // Multi-Part Boss Blimp: knock off a side brass turbine engine on hit!
    if (ship.isBoss && ship.vis.turbines.length > 0) {
      const aliveTurb = ship.vis.turbines.find(t => t.alive);
      if (aliveTurb && ship.hp <= ship.maxHp - 1) {
        aliveTurb.alive = false;
        aliveTurb.mesh.visible = false;
        vfx.spawnShockwave(ship.x, ship.y - 0.2, ship.z, 1.8);
        vfx.burstConfetti(ship.x, ship.y - 0.2, ship.z, 24, 0xffd43b);
        audio.playWeakSpotCrit({ x: ship.x, y: ship.y, z: ship.z });
        if (onTurbineBreak) onTurbineBreak(ship);
      }
    }

    ship.hp -= totalDmg;
    ship.flashT = 0.24;

    if (isWeakSpot) {
      vfx.burstJelly(ship.x, ship.y - 0.6 * ship.vis.scale, ship.z, 26);
      vfx.spawnShockwave(ship.x, ship.y - 0.6 * ship.vis.scale, ship.z, 1.9);
      audio.playWeakSpotCrit({ x: ship.x, y: ship.y, z: ship.z });
      for (const b of bouquets) {
        if (b.active && b.state === 'rising') {
          if (Math.hypot(b.x - ship.x, (b.y + 1.1) - ship.y) < 2.6) {
            hitBouquet(b, ship.x, ship.y, ship.z, 8);
          }
        }
      }
    } else {
      vfx.burstConfetti(ship.x, ship.y, ship.z, 12);
    }

    if (ship.hp <= 0) {
      ship.state = 'deflating';
      ship.deflateT = 0;
      ship.vy = 1.4;
      ship.vz = -3.8;
      if (ship.crateIdx >= 0) {
        crates[ship.crateIdx].active = false;
        ship.crateIdx = -1;
      }
      audio.playAirshipDeflate({ x: ship.x, y: ship.y, z: ship.z });
      vfx.burstConfetti(ship.x, ship.y, ship.z, 28);
      if (onDefeat) onDefeat(ship);
    } else if (!isWeakSpot) {
      audio.playAirshipHit({ x: ship.x, y: ship.y, z: ship.z });
    }
    return true;
  }

  function hitCopter(onReward) {
    if (!copter.active || copter.state !== 'scouting') return false;
    copter.state = 'spinning';
    copter.spinT = 0;
    copter.vy = 1.8;
    vfx.burstConfetti(copter.x, copter.y, copter.z, 20, 0xffd43b);
    audio.playCopterSpin({ x: copter.x, y: copter.y, z: copter.z });
    if (onReward) onReward({ x: copter.x, y: copter.y, z: copter.z });
    return true;
  }

  /**
   * Gentle open-palm swat or finger boop on a living-room toy Jelly-Copter!
   * Rockets it straight back through the PlayWall window into an active sky target!
   */
  function swatRoomCopter() {
    if (!copter.active || copter.state !== 'roomHover') return false;
    copter.state = 'volleyBack';

    // Auto-home onto the best active target in the z = -6.2m firing lane!
    let tx = 0;
    let ty = 0.25;
    let tz = LANE_Z_MID;
    const ship = airshipPool.find(s => s.active && s.state === 'cruising');
    const bq = bouquets.find(b => b.active && b.state === 'rising');
    if (ship) {
      tx = ship.x; ty = ship.y; tz = ship.z;
    } else if (bq) {
      tx = bq.x; ty = bq.y + 1.2; tz = bq.z;
    } else if (stormPuff.active) {
      tx = stormPuff.x; ty = stormPuff.y; tz = stormPuff.z;
    }
    copter.targetX = tx;
    copter.targetY = ty;
    copter.targetZ = tz;

    const dx = tx - copter.x;
    const dy = ty - copter.y;
    const dz = tz - copter.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const spd = 14.5;
    copter.vx = (dx / len) * spd;
    copter.vy = (dy / len) * spd;
    copter.vz = (dz / len) * spd;

    vfx.emitTrailSpark(copter.x, copter.y, copter.z, 0xffe066, true);
    audio.playCopterVolley({ x: copter.x, y: copter.y, z: copter.z });
    return true;
  }

  function hitStormPuff(onClearTraps) {
    if (!stormPuff.active) return false;
    const sx = stormPuff.x;
    const sy = stormPuff.y;
    const sz = stormPuff.z;
    stormPuff.active = false;
    stormGroup.visible = false;
    vfx.spawnShockwave(sx, sy, sz, 2.2);
    vfx.burstConfetti(sx, sy, sz, 32); // pastel rainbow burst!
    audio.playStormPop({ x: sx, y: sy, z: sz });
    // Clears any active jelly traps on the meadow!
    for (const j of jellies) {
      if (j.active) hitJelly(j, onClearTraps);
    }
    return true;
  }

  function hitPinata(onJackpot) {
    if (!pinata.active) return false;
    const px = pinata.x;
    const py = pinata.y;
    const pz = pinata.z;
    pinata.active = false;
    pinataMesh.visible = false;
    vfx.spawnShockwave(px, py, pz, 2.0);
    vfx.burstConfetti(px, py, pz, 34, 0xffd43b);
    audio.playPinataBurst({ x: px, y: py, z: pz });
    if (onJackpot) onJackpot({ x: px, y: py, z: pz });
    return true;
  }

  function hitJelly(jelly, onRescueFromTrap = null) {
    if (!jelly.active) return false;
    vfx.burstJelly(jelly.x, jelly.y, jelly.z, 20);
    audio.playJellySplat({ x: jelly.x, y: jelly.y, z: jelly.z });

    if (jelly.state === 'trapping') {
      if (jelly.podIdx >= 0 && worldSys.pods[jelly.podIdx]) {
        const pod = worldSys.pods[jelly.podIdx];
        pod.trapped = false;
        pod.bounceV += 5.0;
      }
      if (jelly.trappedFlumpkin) {
        jelly.trappedFlumpkin.mood = 'happy';
        jelly.trappedFlumpkin.action = 'cheer';
        flumpkinSys.bounce(jelly.trappedFlumpkin, 6.0);
        jelly.trappedFlumpkin = null;
      }
      if (onRescueFromTrap) onRescueFromTrap(jelly);
    }
    jelly.active = false;
    return true;
  }

  function hitCrate(crate, onCrateBlast) {
    if (!crate.active) return false;
    const cx = crate.x;
    const cy = crate.y;
    const cz = crate.z;
    crate.active = false;
    if (crate.shipIdx >= 0 && airshipPool[crate.shipIdx]) {
      airshipPool[crate.shipIdx].crateIdx = -1;
    }
    vfx.spawnShockwave(cx, cy, cz, 2.3);
    vfx.burstConfetti(cx, cy, cz, 28);
    audio.playFireworkLaunch({ x: cx, y: cy, z: cz });

    for (const b of bouquets) {
      if (b.active && b.state === 'rising') {
        const d = Math.hypot(b.x - cx, (b.y + 1.1) - cy);
        if (d < 3.0) hitBouquet(b, cx, cy, cz, 16);
      }
    }
    for (const s of airshipPool) {
      if (s.active && s.state === 'cruising') {
        const d = Math.hypot(s.x - cx, s.y - cy);
        if (d < 2.8) hitAirship(s, 3, onCrateBlast?.onShipDefeat, cy);
      }
    }
    if (onCrateBlast?.onFireworks) onCrateBlast.onFireworks(cx, cy, cz);
    return true;
  }

  const aimTargets = [];
  function getAimTargets() {
    aimTargets.length = 0;
    for (const b of bouquets) {
      if (b.active && b.state === 'rising') {
        aimTargets.push({ x: b.x, y: b.y + 1.25, z: b.z, radius: 0.78, kind: 'balloon' });
      }
    }
    for (const s of airshipPool) {
      if (s.active && s.state === 'cruising') {
        aimTargets.push({ x: s.x, y: s.y, z: s.z, radius: s.radius, kind: 'airship' });
      }
    }
    if (copter.active && copter.state === 'scouting') {
      aimTargets.push({ x: copter.x, y: copter.y, z: copter.z, radius: copter.radius + 0.12, kind: 'airship' });
    }
    if (stormPuff.active) {
      aimTargets.push({ x: stormPuff.x, y: stormPuff.y, z: stormPuff.z, radius: stormPuff.radius + 0.12, kind: 'jelly' });
    }
    if (pinata.active) {
      aimTargets.push({ x: pinata.x, y: pinata.y, z: pinata.z, radius: pinata.radius + 0.15, kind: 'crate' });
    }
    for (const j of jellies) {
      if (j.active) {
        aimTargets.push({ x: j.x, y: j.y, z: j.z, radius: j.radius + 0.14, kind: 'jelly' });
      }
    }
    for (const c of crates) {
      if (c.active) {
        aimTargets.push({ x: c.x, y: c.y, z: c.z, radius: c.radius + 0.12, kind: 'crate' });
      }
    }
    return aimTargets;
  }

  // ---- Per-Frame Update ----
  function update(dt, time, framing, nightFactor, callbacks = {}) {
    balloonMat.uniforms.uNight.value = nightFactor;
    jellyMat.uniforms.uTime.value = time;
    jellyMat.uniforms.uNight.value = nightFactor;
    stormFaceMat.uniforms.uTime.value = time;

    let bInstIdx = 0;
    let sVertIdx = 0;

    // 1. Update Balloon Bouquets (Storm-Puff gusts slightly speed up rising balloons!)
    const gustBoost = stormPuff.active ? 1.22 : 1.0;
    for (const b of bouquets) {
      if (!b.active) continue;

      for (const bl of b.balloons) {
        if (!bl.popped && bl.popDelay >= 0) {
          bl.popDelay -= dt;
          if (bl.popDelay <= 0) popSingleBalloon(b, bl);
        }
      }

      b.tiltV += (-b.tilt * 28 - b.tiltV * 4.5) * dt;
      b.tilt += b.tiltV * dt;

      if (b.state === 'rising') {
        const liftRatio = Math.max(0.15, 1 - (b.poppedCount / Math.max(1, b.totalBalloons)));
        const targetVy = 0.44 * liftRatio * gustBoost;
        b.vy += (targetVy - b.vy) * Math.min(1, dt * 3.2);
        b.x += (b.vx + Math.sin(time * 1.4 + b.phase) * 0.16) * dt;
        b.x = clamp(b.x, -3.5, 3.5);
        b.y += b.vy * dt;

        if (b.y > framing.escapeY) {
          audio.playDriftAway({ x: b.x, y: b.y, z: b.z });
          if (b.podIdx >= 0 && worldSys.pods[b.podIdx]) worldSys.pods[b.podIdx].lifted = false;
          if (b.flumpkin) { flumpkinSys.release(b.flumpkin); b.flumpkin = null; }
          b.active = false;
          if (callbacks.onDriftEscape) callbacks.onDriftEscape();
          continue;
        }
      } else {
        const targetX = b.podIdx >= 0 ? worldSys.pods[b.podIdx].x : b.x;
        const targetY = b.podIdx >= 0 ? worldSys.pods[b.podIdx].y : framing.meadowY;
        b.x += (targetX - b.x) * Math.min(1, dt * 2.2) + Math.sin(time * 3.0 + b.phase) * 0.25 * dt;
        b.y += b.vy * dt;
        if (b.flumpkin) b.flumpkin.chuteScale = Math.min(1, b.flumpkin.chuteScale + dt * 4.5);

        if (b.y <= targetY) {
          b.y = targetY;
          if (b.podIdx >= 0 && worldSys.pods[b.podIdx]) {
            const pod = worldSys.pods[b.podIdx];
            pod.lifted = false;
            pod.bounceV += 5.5;
            worldSys.lightUpPod(b.podIdx);
          }
          if (b.flumpkin) {
            b.flumpkin.chuteScale = 0;
            b.flumpkin.mood = 'happy';
            b.flumpkin.action = 'cheer';
            flumpkinSys.bounce(b.flumpkin, 6.0);
          }
          const landedF = b.flumpkin;
          b.flumpkin = null;
          b.active = false;
          if (callbacks.onRescue) callbacks.onRescue({ x: b.x, y: b.y, z: b.z, flumpkin: landedF, podIdx: b.podIdx });
          continue;
        }
      }

      if (b.podIdx >= 0 && worldSys.pods[b.podIdx]) {
        const pod = worldSys.pods[b.podIdx];
        pod.liftX = b.x;
        pod.liftY = b.y;
        pod.liftTilt = b.tilt;
      }
      if (b.flumpkin) {
        const podOff = b.podIdx >= 0 ? worldSys.pods[b.podIdx].radius * 0.78 : 0.0;
        b.flumpkin.x = b.x;
        b.flumpkin.y = b.y + podOff;
        b.flumpkin.z = b.z + 0.14;
        b.flumpkin.tilt = b.tilt;
      }

      const anchorY = b.y + (b.podIdx >= 0 ? 0.55 : 0.35);
      for (const bl of b.balloons) {
        if (bl.popped || bInstIdx >= MAX_BALLOONS) continue;
        const bobX = Math.sin(time * 2.6 + b.phase + bl.ox * 4) * 0.045;
        const bobY = Math.cos(time * 2.1 + b.phase + bl.oy * 3) * 0.032;
        const bx = b.x + bl.ox + bobX;
        const by = b.y + bl.oy + bobY;
        const bz = b.z + bl.oz;

        const aboutToPop = bl.popDelay >= 0 && bl.popDelay < 0.055;
        const popFlash = aboutToPop ? (1 - bl.popDelay / 0.055) : 0;
        const sc = bl.scale * (1 + popFlash * 0.36);

        _pos.set(bx, by, bz);
        _euler.set(0, 0, b.tilt * 0.5 + bobX * 1.4);
        _quat.setFromEuler(_euler);
        _scale.setScalar(sc);
        _mat4.compose(_pos, _quat, _scale);
        balloonInst.setMatrixAt(bInstIdx, _mat4);
        _col.setHex(bl.colorHex);
        balloonInst.setColorAt(bInstIdx, _col);
        balloonMetaData[bInstIdx * 2 + 0] = bl.style;
        balloonMetaData[bInstIdx * 2 + 1] = popFlash;
        bInstIdx++;

        const knotY = by - 0.30 * sc;
        const breeze = Math.sin(time * 2.4 + b.phase + bl.ox * 2.5) * 0.06;
        for (let seg = 0; seg < STRING_SEGS; seg++) {
          const t0 = seg / STRING_SEGS;
          const t1 = (seg + 1) / STRING_SEGS;
          const bow0 = Math.sin(t0 * Math.PI) * breeze;
          const bow1 = Math.sin(t1 * Math.PI) * breeze;
          stringPositions[sVertIdx++] = b.x + (bx - b.x) * t0 + bow0;
          stringPositions[sVertIdx++] = anchorY + (knotY - anchorY) * t0;
          stringPositions[sVertIdx++] = b.z + (bz - b.z) * t0;
          stringPositions[sVertIdx++] = b.x + (bx - b.x) * t1 + bow1;
          stringPositions[sVertIdx++] = anchorY + (knotY - anchorY) * t1;
          stringPositions[sVertIdx++] = b.z + (bz - b.z) * t1;
        }
      }
    }

    _quat.identity();
    for (let i = bInstIdx; i < MAX_BALLOONS; i++) {
      _mat4.compose(_pos.set(0, -60, 0), _quat, _zero);
      balloonInst.setMatrixAt(i, _mat4);
    }
    while (sVertIdx < stringPositions.length) stringPositions[sVertIdx++] = 0;
    balloonInst.instanceMatrix.needsUpdate = true;
    if (balloonInst.instanceColor) balloonInst.instanceColor.needsUpdate = true;
    balloonMetaAttr.needsUpdate = true;
    stringGeo.attributes.position.needsUpdate = true;

    // 2. Update Airships & Boss Blimp
    for (let sIdx = 0; sIdx < airshipPool.length; sIdx++) {
      const s = airshipPool[sIdx];
      if (!s.active) continue;
      s.vis.gasbagMat.uniforms.uNight.value = nightFactor;
      s.vis.woodMat.uniforms.uNight.value = nightFactor;
      s.vis.tankMat.uniforms.uTime.value = time;
      s.vis.tankMat.uniforms.uNight.value = nightFactor;

      if (s.flashT > 0) {
        s.flashT = Math.max(0, s.flashT - dt);
        s.vis.gasbagMat.uniforms.uFlash.value = s.flashT / 0.24;
      } else {
        s.vis.gasbagMat.uniforms.uFlash.value = 0;
      }

      if (s.state === 'cruising') {
        s.x += s.vx * dt;
        const damaged = s.hp <= 1;
        const hoverY = s.y + Math.sin(time * (damaged ? 4.2 : 1.9) + s.phase) * (damaged ? 0.22 : 0.14);
        s.vis.group.position.set(s.x, hoverY, s.z);
        s.vis.group.rotation.z = damaged ? (0.18 + Math.sin(time * 6.0) * 0.08) : Math.sin(time * 1.4 + s.phase) * 0.04;
        s.vis.propGroup.rotation.x += dt * (damaged ? 9 : 17);

        s.smokeTimer -= dt;
        if (s.smokeTimer <= 0) {
          s.smokeTimer = damaged ? 0.16 : 0.55;
          vfx.burstConfetti(
            s.x - s.dir * 0.34 * s.vis.scale,
            hoverY - 0.42 * s.vis.scale,
            s.z,
            damaged ? 3 : 1,
            damaged ? 0x4b5563 : 0xf1f5f9,
          );
        }

        s.dropTimer -= dt;
        if (s.dropTimer <= 0 && Math.abs(s.x) < 3.4) {
          s.dropTimer = s.isBoss ? 2.4 : (3.4 + Math.random() * 1.6);
          spawnJellyDrop(s);
        }

        if (s.isBoss) {
          if (s.x > 3.6 && s.vx > 0) { s.vx = -Math.abs(s.vx); s.vis.group.rotation.y = Math.PI; }
          else if (s.x < -3.6 && s.vx < 0) { s.vx = Math.abs(s.vx); s.vis.group.rotation.y = 0; }
        } else if (Math.abs(s.x) > 7.6) {
          s.active = false;
          s.vis.group.visible = false;
          if (s.crateIdx >= 0) {
            crates[s.crateIdx].active = false;
            s.crateIdx = -1;
          }
        }
      } else {
        s.deflateT += dt;
        s.x += Math.sin(s.deflateT * 14) * 2.8 * dt;
        s.y += (s.vy + Math.cos(s.deflateT * 11) * 1.8) * dt;
        s.z += s.vz * dt;
        s.vis.group.position.set(s.x, s.y, s.z);
        s.vis.group.rotation.z += dt * 11;
        s.vis.group.rotation.x += dt * 7;
        const shrink = Math.max(0.05, 1 - s.deflateT * 0.52);
        s.vis.group.scale.setScalar(s.vis.scale * shrink);
        if (Math.random() < 0.42) vfx.burstConfetti(s.x, s.y, s.z, 2);
        if (s.deflateT > 1.75) {
          s.active = false;
          s.vis.group.visible = false;
          s.vis.group.scale.setScalar(s.vis.scale);
        }
      }
    }

    // 3. Update Clockwork Jelly-Copter (scouting -> crossing -> safe roomHover -> swat volleyBack!)
    if (roomEscapeCd > 0) roomEscapeCd = Math.max(0, roomEscapeCd - dt);
    if (copter.active) {
      copterRotor.rotation.y += dt * 26;
      roomCopterRotor.rotation.y += dt * 30;
      if (copter.state === 'scouting') {
        copter.x += copter.vx * dt;
        const bobY = copter.y + Math.sin(time * 4.5 + copter.phase) * 0.32;
        copterGroup.position.set(copter.x, bobY, copter.z);
        copterGroup.scale.setScalar(1.0);
        copterGroup.rotation.z = -copter.dir * 0.16;

        // Occasionally pops through the PlayWall glass into your living room as a cute 25 cm toy!
        if (roomParent && roomEscapeCd <= 0 && Math.abs(copter.x) < 1.25) {
          roomEscapeCd = 26.0;
          copter.state = 'crossing';
          copter.hoverSide = Math.random() < 0.5 ? -1 : 1;
          copter.hoverT = 0;
          const destX = copter.hoverSide * 0.28;
          const destY = (callbacks.railY ?? -0.1) + 0.14;
          copter.targetX = destX;
          copter.targetY = destY;
          copter.targetZ = 0.34;
        } else if (Math.abs(copter.x) > 7.0) {
          copter.active = false;
          copterGroup.visible = false;
        }
      } else if (copter.state === 'crossing') {
        // Dive smoothly from sky lane toward PlayWall glass, shrinking to cute 25 cm toy scale!
        const k = Math.min(1, dt * 2.6);
        copter.x += (copter.targetX - copter.x) * k;
        copter.y += (copter.targetY - copter.y) * k;
        copter.z += 5.2 * dt;
        const tScale = clamp(0.32 + (-copter.z / 6.2) * 0.68, 0.32, 1.0);
        copterGroup.position.set(copter.x, copter.y, copter.z);
        copterGroup.scale.setScalar(tScale);
        copterGroup.rotation.y = Math.PI * 0.5;
        copterGroup.rotation.z = Math.sin(time * 9) * 0.12;

        if (copter.z >= -0.02) {
          // Crossed the glass! Swap from stenciled world mesh -> unclipped room-space toy mesh!
          copterGroup.visible = false;
          roomCopterGroup.visible = true;
          roomCopterGroup.scale.setScalar(0.30);
          copter.z = 0.04;
          copter.state = 'roomHover';
          vfx.emitTrailSpark(copter.x, copter.y, 0.06, 0xffe066, true);
          audio.playPortalPop({ x: copter.x, y: copter.y, z: 0.05 });
        }
      } else if (copter.state === 'roomHover') {
        copter.hoverT += dt;
        // Hover cheekily beside the slingshot pouch, strictly honoring >= 0.62 m head clearance!
        let desiredX = copter.hoverSide * 0.28 + Math.sin(time * 2.6 + copter.phase) * 0.09;
        let desiredY = (callbacks.railY ?? -0.1) + 0.14 + Math.cos(time * 3.4 + copter.phase) * 0.05;
        let desiredZ = 0.34 + Math.sin(time * 2.0) * 0.05;

        const hl = callbacks.headLocal;
        if (hl) {
          const dx = desiredX - hl.x;
          const dy = desiredY - hl.y;
          const dz = desiredZ - hl.z;
          const d = Math.hypot(dx, dy, dz);
          if (d < 0.62) {
            desiredZ = Math.max(0.16, desiredZ - (0.62 - d));
          }
        }

        copter.x += (desiredX - copter.x) * Math.min(1, dt * 6.0);
        copter.y += (desiredY - copter.y) * Math.min(1, dt * 6.0);
        copter.z += (desiredZ - copter.z) * Math.min(1, dt * 6.0);
        roomCopterGroup.position.set(copter.x, copter.y, copter.z);
        roomCopterGroup.rotation.set(0, Math.sin(time * 1.8) * 0.45 + Math.PI * 0.5, Math.sin(time * 5) * 0.10);

        // Zero-punishment timeout: if ignored for 8.5 s, zips harmlessly back out!
        if (copter.hoverT > 8.5) {
          copter.state = 'retreating';
        }
      } else if (copter.state === 'retreating') {
        copter.z -= 4.2 * dt;
        copter.y += 0.6 * dt;
        roomCopterGroup.position.set(copter.x, copter.y, copter.z);
        if (copter.z <= 0.0) {
          roomCopterGroup.visible = false;
          copter.active = false;
          audio.playPortalPop({ x: copter.x, y: copter.y, z: 0.02 });
        }
      } else if (copter.state === 'volleyBack') {
        // Swatted! Rockets back through the window into the sky lane as a chain-reaction missile!
        copter.x += copter.vx * dt;
        copter.y += copter.vy * dt;
        copter.z += copter.vz * dt;
        vfx.emitTrailSpark(copter.x, copter.y, copter.z, 0xffe066, true);

        if (copter.z > 0) {
          roomCopterGroup.position.set(copter.x, copter.y, copter.z);
          roomCopterGroup.rotation.z += dt * 16;
        } else {
          if (roomCopterGroup.visible) {
            roomCopterGroup.visible = false;
            copterGroup.visible = true;
            audio.playPortalPop({ x: copter.x, y: copter.y, z: 0.0 });
          }
          const tScale = clamp(0.32 + (-copter.z / 6.2) * 0.72, 0.32, 1.05);
          copterGroup.position.set(copter.x, copter.y, copter.z);
          copterGroup.scale.setScalar(tScale);
          copterGroup.rotation.z += dt * 16;
        }

        // Detonate upon reaching the firing lane!
        if (copter.z <= copter.targetZ + 0.35) {
          copterGroup.visible = false;
          roomCopterGroup.visible = false;
          copter.active = false;
          const bx = copter.x;
          const by = copter.y;
          const bz = copter.z;
          vfx.spawnShockwave(bx, by, bz, 2.5);
          vfx.burstConfetti(bx, by, bz, 36, 0xffd43b);
          audio.playWeakSpotCrit({ x: bx, y: by, z: bz });

          // Chain-blast nearby balloon bouquets, airships, and storm-puff!
          for (const b of bouquets) {
            if (b.active && b.state === 'rising' && Math.hypot(b.x - bx, (b.y + 1.1) - by) < 3.0) {
              hitBouquet(b, bx, by, bz, 16);
            }
          }
          for (const s of airshipPool) {
            if (s.active && s.state === 'cruising' && Math.hypot(s.x - bx, s.y - by) < 2.8) {
              hitAirship(s, 3, callbacks.onShipDefeat, by);
            }
          }
          if (stormPuff.active && Math.hypot(stormPuff.x - bx, stormPuff.y - by) < 2.8) {
            hitStormPuff(callbacks.onRescue);
          }
          if (callbacks.onVolleyImpact) callbacks.onVolleyImpact({ x: bx, y: by, z: bz });
        }
      } else {
        copter.spinT += dt;
        copter.vy -= 4.2 * dt;
        copter.x += copter.vx * 0.4 * dt;
        copter.y += copter.vy * dt;
        copter.z -= 2.2 * dt;
        copterGroup.position.set(copter.x, copter.y, copter.z);
        copterGroup.rotation.y += dt * 18;
        copterGroup.rotation.z += dt * 8;
        if (copter.spinT > 1.4) {
          copter.active = false;
          copterGroup.visible = false;
        }
      }
    }

    // 4. Update Grumpy Storm-Puff Cloud
    if (stormPuff.active) {
      stormPuff.x += stormPuff.vx * dt;
      const sy = stormPuff.y + Math.sin(time * 2.8 + stormPuff.phase) * 0.22;
      stormGroup.position.set(stormPuff.x, sy, stormPuff.z);
      stormGroup.rotation.z = Math.sin(time * 5.0) * 0.08;
      if (Math.abs(stormPuff.x) > 7.0) {
        stormPuff.active = false;
        stormGroup.visible = false;
      }
    }

    // 5. Update Sky-Post Treasure Piñata
    if (pinata.active) {
      pinata.x += pinata.vx * dt;
      const py = pinata.y + Math.sin(time * 3.2 + pinata.phase) * 0.26;
      pinataMesh.position.set(pinata.x, py, pinata.z);
      pinataMesh.rotation.y = time * 2.2;
      pinataMesh.rotation.z = Math.sin(time * 3.0) * 0.22;
      if (Math.abs(pinata.x) > 7.0) {
        pinata.active = false;
        pinataMesh.visible = false;
      }
    }

    // 6. Update Batched Instanced Firework Crates
    for (let i = 0; i < MAX_CRATES; i++) {
      const c = crates[i];
      if (!c.active) {
        _mat4.compose(_pos.set(0, -60, 0), _quat.identity(), _zero);
        crateInst.setMatrixAt(i, _mat4);
        continue;
      }
      const ship = airshipPool[c.shipIdx];
      if (!ship || !ship.active || ship.state !== 'cruising') {
        c.active = false;
        _mat4.compose(_pos.set(0, -60, 0), _quat.identity(), _zero);
        crateInst.setMatrixAt(i, _mat4);
        continue;
      }
      c.x = ship.x - ship.dir * 0.15 + Math.sin(time * 3.5) * 0.08;
      c.y = ship.vis.group.position.y - 1.28 * ship.vis.scale;
      c.z = ship.z;
      _pos.set(c.x, c.y, c.z);
      _euler.set(0, time * 1.5, Math.sin(time * 3.5) * 0.14);
      _quat.setFromEuler(_euler);
      _scale.setScalar(1);
      _mat4.compose(_pos, _quat, _scale);
      crateInst.setMatrixAt(i, _mat4);
    }
    crateInst.instanceMatrix.needsUpdate = true;

    // 7. Update Batched Instanced Jelly Cubes
    for (let i = 0; i < MAX_JELLIES; i++) {
      const j = jellies[i];
      if (!j.active) {
        _mat4.compose(_pos.set(0, -60, 0), _quat.identity(), _zero);
        jellyInst.setMatrixAt(i, _mat4);
        continue;
      }
      if (j.state === 'falling') {
        j.vy -= 2.4 * dt;
        j.y += j.vy * dt;
        j.rotY += dt * 1.8;

        if (j.y <= framing.meadowY + 0.35) {
          let bestPod = null;
          let bestD = 1.6;
          for (const p of worldSys.pods) {
            if (p.trapped || p.lifted) continue;
            const d = Math.abs(p.x - j.x);
            if (d < bestD) { bestD = d; bestPod = p; }
          }
          if (bestPod) {
            bestPod.trapped = true;
            j.state = 'trapping';
            j.podIdx = bestPod.index;
            j.x = bestPod.x;
            j.y = bestPod.y + bestPod.radius * 0.45;
            j.z = bestPod.z;
            j.radius = bestPod.radius * 1.45;
            audio.playJellyTrap({ x: j.x, y: j.y, z: j.z });
            j.trappedFlumpkin = flumpkinSys.allocate({
              x: j.x, y: j.y - 0.1, z: j.z + 0.12,
              radius: 0.22,
              colorHex: bestPod.colorHex,
              mood: 'panic',
              action: 'boing',
              homePodIdx: bestPod.index,
            });
          } else {
            vfx.burstJelly(j.x, framing.meadowY + 0.2, j.z, 10);
            audio.playJellySplat({ x: j.x, y: framing.meadowY, z: j.z });
            j.active = false;
            _mat4.compose(_pos.set(0, -60, 0), _quat.identity(), _zero);
            jellyInst.setMatrixAt(i, _mat4);
            continue;
          }
        }
        _pos.set(j.x, j.y, j.z);
        _euler.set(0, j.rotY, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(0.68);
        _mat4.compose(_pos, _quat, _scale);
        jellyInst.setMatrixAt(i, _mat4);
      } else {
        j.boingT += dt;
        const pulse = 1 + Math.sin(j.boingT * 7.5) * 0.06;
        const r = worldSys.pods[j.podIdx]?.radius ?? 0.45;
        if (j.trappedFlumpkin) {
          j.trappedFlumpkin.hopY = Math.abs(Math.sin(j.boingT * 6.5)) * 0.22;
        }
        _pos.set(j.x, j.y, j.z);
        _quat.identity();
        _scale.set(r * 2.4 * pulse, r * 2.1 / pulse, r * 2.4 * pulse);
        _mat4.compose(_pos, _quat, _scale);
        jellyInst.setMatrixAt(i, _mat4);
      }
    }
    jellyInst.instanceMatrix.needsUpdate = true;
  }

  function reapplyStencils() {
    stencilIn(balloonMat);
    stencilIn(stringMat);
    stencilIn(jellyMat);
    stencilIn(crateMat);
    stencilIn(copterBodyMat);
    stencilIn(stormCloudMat);
    stencilIn(stormFaceMat);
    stencilIn(pinataMat);
    for (const s of airshipPool) {
      stencilIn(s.vis.gasbagMat);
      stencilIn(s.vis.tankMat);
      stencilIn(s.vis.woodMat);
      stencilIn(s.vis.propMat);
    }
  }

  function dispose() {
    targetsDisposed = true;
    root.removeFromParent();
    roomCopterGroup.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
  }

  return {
    root,
    bouquets,
    airshipPool,
    jellies,
    crates,
    copter,
    stormPuff,
    pinata,
    spawnBalloonBouquet,
    spawnAirship,
    spawnCopter,
    spawnStormPuff,
    spawnPinata,
    hitBouquet,
    hitAirship,
    hitCopter,
    swatRoomCopter,
    hitStormPuff,
    hitPinata,
    hitJelly,
    hitCrate,
    getAimTargets,
    update,
    reapplyStencils,
    dispose,
  };
}
