// Aerial & Meadow Targets in the Narrow Theatre Firing Lane (z = -5.6m to -6.8m):
// 1. Pixar "Up" Balloon Clusters: smooth plump egg/oval LatheGeometry (20x12, knot at y=0),
//    hollow-shell ODE packing (Small 1-hit, Medium 2-hit, Large 3-hit), opaque IBL satin-latex
//    PBR + backlit SSS + frosted sky rim + crevice AO + GPU sway, and luminous white 3D prism
//    string cones (2 draw calls total for up to 180 balloons across 6-7 active clusters).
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
  Group, Mesh, InstancedMesh, InstancedBufferAttribute,
  SphereGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, LatheGeometry,
  OctahedronGeometry, PlaneGeometry, TorusGeometry,
  ShaderMaterial, MeshStandardMaterial,
  TextureLoader, SRGBColorSpace, RepeatWrapping, DataTexture, RGBAFormat,
  Vector2, Vector3, Quaternion, Euler, Matrix4, Color,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Mixed indexed/non-indexed parts can't merge; flatten all when any lacks an index.
const mergeSafe = gs => mergeGeometries(gs.some(g => !g.index) ? gs.map(g => (g.index ? g.toNonIndexed() : g)) : gs);
import { LANE_Z_NEAR, LANE_Z_MID, LANE_Z_FAR, clamp } from './ballistics.js';
import { FLUFF_COLOURS } from './flumpkins.js';
import {
  MAX_BALLOONS, MAX_BOUQUETS, CLUSTER_TIERS,
  createUpBalloonGeometry, createStringConeGeometry,
  createUpBalloonMaterial, createStringConeMaterial,
  packUpClusterBalloons,
} from './balloons.js';
import airshipCanvasUrl from './assets/airship_canvas.webp?url';
import fireworkCrateUrl from './assets/firework_crate.webp?url';

const MAX_AIRSHIPS = 2;
const MAX_JELLIES = 5;
const MAX_CRATES = 2;

const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _col = new Color();
const _zero = new Vector3(0, 0, 0);
const _upY = new Vector3(0, 1, 0);
const _axisZ = new Vector3(0, 0, 1);
const _tiePos = new Vector3();
const _knotPos = new Vector3();
const _delta = new Vector3();
const _dir = new Vector3();
const _clusterQ = new Quaternion();
const _instQ = new Quaternion();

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

// (Pixar "Up" balloon geometry, packing & PBR satin-latex shader live in ./balloons.js)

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
  uniform vec2 uUvRep;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    vec3 L = normalize(vec3(0.3, 0.85, 0.5));
    float ndl = max(dot(N, L), 0.0);
    vec3 base = texture2D(uMap, vUv * uUvRep).rgb * uTint;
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
      uUvRep: { value: new Vector2(2, 1) },
    },
    vertexShader: GASBAG_VERT,
    fragmentShader: GASBAG_FRAG,
  })));
  const hullMesh = new Mesh(hullGeo, gasbagMat);
  g.add(hullMesh);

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
  const gondolaMesh = new Mesh(mergedGondola, woodMat);
  g.add(gondolaMesh);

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
  return { group: g, gasbagMat, tankMat, woodMat, propMat, propGroup, turbines, scale, hullMesh, gondolaMesh, noseMesh, tankMesh };
}

export function createTargetSystem({
  worldParent, roomParent = null, stencilIn, flumpkinSys, worldSys, vfx, audio, models = null,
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

  // ---- 1. Instanced Pixar "Up" Balloons (1 draw call) + Luminous 3D Prism String Cones (1 draw call) ----
  const balloonGeo = regG(createUpBalloonGeometry());
  const clusterAOData = new Float32Array(MAX_BALLOONS);
  const clusterAOAttr = new InstancedBufferAttribute(clusterAOData, 1);
  balloonGeo.setAttribute('aClusterAO', clusterAOAttr);

  const balloonSwayData = new Float32Array(MAX_BALLOONS * 4);
  const balloonSwayAttr = new InstancedBufferAttribute(balloonSwayData, 4);
  balloonGeo.setAttribute('aSway', balloonSwayAttr);

  const balloonMat = regM(createUpBalloonMaterial(stencilIn));
  const balloonInst = new InstancedMesh(balloonGeo, balloonMat, MAX_BALLOONS);
  balloonInst.frustumCulled = false;
  // Seed instanceColor buffer once so Three.js compiles USE_INSTANCING_COLOR on first frame
  _col.setHex(0xffffff);
  for (let i = 0; i < MAX_BALLOONS; i++) {
    balloonInst.setColorAt(i, _col);
    clusterAOData[i] = 0.85;
  }
  if (balloonInst.instanceColor) balloonInst.instanceColor.needsUpdate = true;
  root.add(balloonInst);

  const stringGeo = regG(createStringConeGeometry());
  const stringMat = regM(createStringConeMaterial(stencilIn));
  const stringInst = new InstancedMesh(stringGeo, stringMat, MAX_BALLOONS);
  stringInst.frustumCulled = false;
  root.add(stringInst);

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
      for (const s of airshipPool) if (s.vis.tankBaseY === undefined) s.vis.gasbagMat.uniforms.uMap.value = tex;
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
  // Wind-up biplane's chunky 2-blade nose propeller (spins about +X, the flight direction)
  const rotorGeo = (() => {
    const b1 = new BoxGeometry(0.03, 0.46, 0.07);
    const hub = new CylinderGeometry(0.04, 0.04, 0.05, 8);
    hub.rotateZ(Math.PI * 0.5);
    const m = regG(mergeSafe([b1, hub]));
    b1.dispose(); hub.dispose();
    return m;
  })();
  const PLANE_PROP_X = 0.54;
  const PLANE_PROP_Y = 0.05;
  const planePropMat = stencilIn(regM(new MeshStandardMaterial({ color: 0xd9aa4c, roughness: 0.3, metalness: 0.6 })));
  const copterRotor = new Mesh(rotorGeo, planePropMat);
  copterRotor.position.set(PLANE_PROP_X, PLANE_PROP_Y, 0);
  copterGroup.add(copterRotor);

  // Unclipped living-room toy copy of the Jelly-Copter (hidden until it crosses z = 0!)
  const roomCopterGroup = new Group();
  roomCopterGroup.visible = false;
  (roomParent ?? root).add(roomCopterGroup);
  const roomCopterMat = regM(new MeshStandardMaterial({
    color: 0xf0b84a, emissive: 0x5c3400, emissiveIntensity: 0.35, roughness: 0.24, metalness: 0.82,
  }));
  const copterBodyMesh = copterGroup.children[0];
  const roomCopterBody = new Mesh(copterBodyGeo, roomCopterMat);
  roomCopterGroup.add(roomCopterBody);
  const roomPropMat = regM(new MeshStandardMaterial({ color: 0xe8b85a, roughness: 0.3, metalness: 0.5 }));
  const roomCopterRotor = new Mesh(rotorGeo, roomPropMat);
  roomCopterRotor.position.set(PLANE_PROP_X, PLANE_PROP_Y, 0);
  roomCopterGroup.add(roomCopterRotor);

  // ---- Meshy GLB swap-in: jelly blimp hulls + wind-up biplane (procedural stand-ins until loaded) ----
  models?.ready.then((m) => {
    if (targetsDisposed) return;
    if (m.blimp) {
      // GLB nose is +Z, 1.6 m long; airships fly nose-first along +X at ~2.1 m long
      const geo = regG(m.blimp.geometry.clone());
      geo.rotateY(Math.PI * 0.5);
      geo.scale(1.31, 1.31, 1.31);
      for (const s of airshipPool) {
        const v = s.vis;
        v.hullMesh.geometry = geo;
        if (m.blimp.map) v.gasbagMat.uniforms.uMap.value = m.blimp.map;
        v.gasbagMat.uniforms.uUvRep.value.set(1, 1);
        v.gondolaMesh.visible = false; // the model has its own wooden belly cradle
        v.noseMesh.visible = false;
        // live jelly cargo sits in the open cradle under the hull
        v.tankMesh.geometry = regG(new BoxGeometry(0.42, 0.24, 0.32));
        v.tankMesh.position.set(0.08, -0.44, 0);
        v.propGroup.position.set(-1.08, -0.02, 0);
        v.propGroup.scale.setScalar(0.62);
        v.tankBaseY = -0.44;
      }
    }
    if (m.biplane) {
      // GLB nose is +Z (0.95 m wingspan); the plane flies nose-first along +X
      const geo = regG(m.biplane.geometry.clone());
      geo.rotateY(Math.PI * 0.5);
      geo.scale(1.15, 1.15, 1.15);
      copterBodyMesh.geometry = geo;
      roomCopterBody.geometry = geo;
      for (const mat of [copterBodyMat, roomCopterMat]) {
        mat.map = m.biplane.map;
        mat.color.set(0xffffff);
        mat.metalness = 0;
        mat.roughness = 0.55;
        mat.emissive.set(mat === roomCopterMat ? 0x222222 : 0x000000);
        mat.needsUpdate = true;
      }
    }
  });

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

  // ---- 8. Balloon Bouquet State (up to 7 simultaneous clusters, 180 pooled balloons) ----
  const bouquets = Array.from({ length: MAX_BOUQUETS }, () => ({
    active: false,
    state: 'rising',
    tier: 'medium',
    hitsRequired: 2,
    hitsTaken: 0,
    clearing: false,
    recoil: 0,
    sagOffset: 0,
    tieOffsetY: 0.68,
    canopyCenterY: 1.55,
    hitRadius: 0.90,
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

  function countActiveBalloons() {
    let used = 0;
    for (let i = 0; i < bouquets.length; i++) {
      const b = bouquets[i];
      if (!b.active || b.state !== 'rising') continue;
      used += (b.totalBalloons - b.poppedCount);
    }
    return used;
  }

  function pickClusterTier(preferredTier = null) {
    const remaining = MAX_BALLOONS - countActiveBalloons();
    if (remaining < CLUSTER_TIERS.small.minCount) return null;
    if (preferredTier && CLUSTER_TIERS[preferredTier]) {
      const spec = CLUSTER_TIERS[preferredTier];
      if (remaining >= spec.maxCount) return preferredTier;
    }
    const roll = Math.random();
    let tier = roll < 0.30 ? 'small' : (roll < 0.68 ? 'medium' : 'large');
    if (tier === 'large' && remaining < CLUSTER_TIERS.large.maxCount) tier = 'medium';
    if (tier === 'medium' && remaining < CLUSTER_TIERS.medium.maxCount) tier = 'small';
    return tier;
  }

  // ---- Spawners ----
  function pickSpacedClusterX(maxX, preferredX = null) {
    if (preferredX != null) return clamp(preferredX, -maxX, maxX);
    // Evaluate staggered slots across [-maxX, +maxX] and pick the roomiest open sky lane
    // so 6-7 simultaneous clusters sit comfortably inside the window without crowding or edge clipping.
    const SLOTS = 7;
    let bestX = 0;
    let bestScore = -Infinity;
    for (let s = 0; s < SLOTS; s++) {
      const frac = SLOTS > 1 ? (s / (SLOTS - 1)) * 2 - 1 : 0;
      const candX = clamp(frac * maxX + (Math.random() - 0.5) * 0.26, -maxX, maxX);
      let minDist = Infinity;
      for (let i = 0; i < bouquets.length; i++) {
        const b = bouquets[i];
        if (!b.active || b.state !== 'rising') continue;
        const d = Math.abs(b.x - candX);
        if (d < minDist) minDist = d;
      }
      const score = (minDist === Infinity ? 10 : minDist) + Math.random() * 0.22;
      if (score > bestScore) {
        bestScore = score;
        bestX = candX;
      }
    }
    return bestX;
  }

  function spawnBalloonBouquet(framing, opts = {}) {
    const slot = bouquets.find(b => !b.active);
    if (!slot) return null;

    const tier = pickClusterTier(opts.tier ?? null);
    if (!tier) return null;

    const maxX = framing.maxClusterX ?? 2.35;
    const x = pickSpacedClusterX(maxX, opts.preferredX ?? null);
    // Deeper aerial firing lane (z = -7.6 m to -9.1 m) so clusters frame cleanly with breathing room
    const z = opts.z != null
      ? clamp(opts.z, LANE_Z_FAR, LANE_Z_NEAR)
      : (LANE_Z_FAR + Math.random() * (LANE_Z_NEAR - LANE_Z_FAR));
    const y = opts.y ?? (framing.bandMinY + Math.random() * 0.34);

    // Village domes stay strictly grounded on the meadow — choose a nearby pod only for color & parachute landing
    let homePod = null;
    if (worldSys.pods.length > 0) {
      let bestD = Infinity;
      for (let i = 0; i < worldSys.pods.length; i++) {
        const p = worldSys.pods[i];
        const d = Math.abs(p.x - x);
        if (d < bestD) { bestD = d; homePod = p; }
      }
    }

    const flumpkin = flumpkinSys.allocate({
      x,
      y,
      z: z + 0.08,
      radius: 0.185, // ~0.37 m real StarSoot diameter (readable at z = -8.3 m)
      colorHex: homePod ? homePod.colorHex : FLUFF_COLOURS[Math.floor(Math.random() * FLUFF_COLOURS.length)],
      mood: 'panic',
      action: 'flail',
      role: 'airborne',
      homePodIdx: homePod ? homePod.index : -1,
    });
    if (!flumpkin) return null;

    const tieOffsetY = 0.34;
    const packed = packUpClusterBalloons(tier, slot.balloons);

    slot.active = true;
    slot.state = 'rising';
    slot.tier = tier;
    slot.hitsRequired = packed.hitsRequired;
    slot.hitsTaken = 0;
    slot.clearing = false;
    slot.recoil = 0;
    slot.sagOffset = 0;
    slot.tieOffsetY = tieOffsetY;
    slot.canopyCenterY = tieOffsetY + packed.canopyCenterY;
    slot.hitRadius = packed.hitRadius;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = opts.vx ?? ((Math.random() - 0.5) * 0.18);
    slot.vy = opts.vy ?? (tier === 'large' ? 0.30 : (tier === 'medium' ? 0.27 : 0.24)) + Math.random() * 0.06;
    slot.tilt = 0;
    slot.tiltV = 0;
    slot.podIdx = homePod ? homePod.index : -1;
    slot.flumpkin = flumpkin;
    slot.totalBalloons = packed.count;
    slot.poppedCount = 0;
    slot.chainCounter = 0;

    audio.playFlumpkinChirp('panic', { x, y: y + 0.4, z });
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
    slot.x = -d * 8.0;
    slot.y = isBoss
      ? (framing.airshipMinY + framing.airshipMaxY) * 0.5 + 0.10
      : framing.airshipMinY + Math.random() * (framing.airshipMaxY - framing.airshipMinY);
    slot.z = LANE_Z_MID + (Math.random() - 0.5) * 0.45;
    slot.vx = d * (isBoss ? 0.78 : (1.12 + Math.random() * 0.32));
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
    if (slot.vis.tankBaseY !== undefined) slot.vis.propGroup.position.set(-1.08, -0.02, 0);
    else slot.vis.propGroup.position.set(-1.10, 0, 0);
    slot.vis.tankMesh.scale.setScalar(1);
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
    copter.x = -d * 7.4;
    copter.y = framing.centerY - 0.15;
    copter.z = LANE_Z_MID + 0.30;
    copter.vx = d * 1.95;
    copter.vy = 0;
    copter.spinT = 0;
    copter.phase = Math.random() * Math.PI * 2;
    copterGroup.visible = true;
    copterGroup.scale.setScalar(1);
    copterGroup.rotation.set(0, d > 0 ? 0 : Math.PI, 0);
    return true;
  }

  function spawnStormPuff(framing) {
    if (stormPuff.active) return false;
    const d = Math.random() < 0.5 ? 1 : -1;
    stormPuff.active = true;
    stormPuff.x = -d * 7.4;
    stormPuff.y = framing.centerY + 0.25;
    stormPuff.z = LANE_Z_MID - 0.1;
    stormPuff.vx = d * 0.95;
    stormPuff.phase = Math.random() * Math.PI * 2;
    stormGroup.visible = true;
    return true;
  }

  function spawnPinata(framing) {
    if (pinata.active) return false;
    const d = Math.random() < 0.5 ? 1 : -1;
    pinata.active = true;
    pinata.x = -d * 7.4;
    pinata.y = framing.airshipMaxY + 0.12;
    pinata.z = LANE_Z_MID - 0.2;
    pinata.vx = d * 1.48;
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
    j.y = ship.y + (ship.vis.tankBaseY ?? -0.75) * ship.vis.scale;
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
    const tieY = bouquet.y + bouquet.tieOffsetY - bouquet.sagOffset;
    const bx = bouquet.x + b.cx;
    const by = tieY + b.cy;
    const bz = bouquet.z + b.cz;
    vfx.burstConfetti(bx, by, bz, 7, b.colorHex);
    audio.playBalloonPop(bouquet.chainCounter++, { x: bx, y: by, z: bz });

    const allDone = bouquet.poppedCount >= bouquet.totalBalloons;
    const clearThreshold = bouquet.clearing && bouquet.poppedCount >= Math.ceil(bouquet.totalBalloons * 0.78);
    if (bouquet.state === 'rising' && (allDone || clearThreshold)) {
      for (const rem of bouquet.balloons) {
        if (!rem.popped) {
          rem.popped = true;
          rem.popDelay = -1;
          bouquet.poppedCount++;
          vfx.burstConfetti(bouquet.x + rem.cx, tieY + rem.cy, bouquet.z + rem.cz, 5, rem.colorHex);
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
    const tieY = bouquet.y + bouquet.tieOffsetY - bouquet.sagOffset;
    const candidates = [];
    for (let i = 0; i < bouquet.balloons.length; i++) {
      const b = bouquet.balloons[i];
      if (b.popped || b.popDelay >= 0) continue;
      const dx = (bouquet.x + b.cx) - hitX;
      const dy = (tieY + b.cy) - hitY;
      const dz = (bouquet.z + b.cz) - hitZ;
      candidates.push({ b, d2: dx * dx + dy * dy + dz * dz });
    }
    if (candidates.length === 0) return false;
    candidates.sort((a, b) => a.d2 - b.d2);

    // Strict 1 / 2 / 3-hit cap per cluster tier (Overcharged = 2 hits, Star-Bomb/Crate = 3 hits)
    const hitPower = popBudget >= 14 ? 3 : (popBudget >= 8 ? 2 : 1);
    bouquet.hitsTaken += hitPower;
    const isFinalHit = bouquet.hitsTaken >= bouquet.hitsRequired;

    let shearCount;
    if (isFinalHit) {
      bouquet.clearing = true;
      shearCount = candidates.length;
    } else {
      const hitsLeftAfter = bouquet.hitsRequired - bouquet.hitsTaken;
      // Medium Hit 1 shears ~half; Large Hit 1 shears ~1/3, Hit 2 shears ~half of remaining
      const frac = hitsLeftAfter === 1 ? 0.52 : 0.36;
      shearCount = Math.max(3, Math.min(candidates.length - 3, Math.ceil(candidates.length * frac)));
    }

    const stepDelay = isFinalHit ? Math.min(0.014, 0.16 / Math.max(1, shearCount)) : 0.020;
    for (let i = 0; i < shearCount; i++) {
      candidates[i].b.popDelay = 0.018 + i * stepDelay;
    }

    // Dramatic tilt, sag, and GPU hit-recoil shudder impulse on impact
    bouquet.recoil = 1.0;
    bouquet.sagOffset = Math.min(0.26, bouquet.sagOffset + (isFinalHit ? 0.14 : 0.11));
    bouquet.tiltV += (hitX >= bouquet.x ? -1 : 1) * (isFinalHit ? 4.8 : 4.2);
    bouquet.vy = Math.max(-0.55, bouquet.vy - 0.58);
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

  // ---- Ally firebox screen-clear: staggered chain-pop of every active sky target ----
  const clearQueue = Array.from({ length: MAX_BOUQUETS * 1 + MAX_AIRSHIPS + 1 + MAX_JELLIES + 4 }, () => ({ at: 0, kind: '', ref: null }));
  let clearCount = 0;
  let clearIdx = 0;
  let clearT = 0;
  function queueClear(kind, ref) {
    if (clearCount >= clearQueue.length) return;
    const q = clearQueue[clearCount++];
    q.kind = kind; q.ref = ref;
  }
  /** Firework barrage: knocks out ALL active targets over ~0.6-0.9 s. Returns how many were queued. */
  function screenClear() {
    clearCount = 0; clearIdx = 0; clearT = 0;
    for (const b of bouquets) if (b.active && b.state === 'rising') queueClear('bouquet', b);
    for (const sh of airshipPool) if (sh.active && sh.state === 'cruising') queueClear('ship', sh);
    if (copter.active && (copter.state === 'scouting' || copter.state === 'crossing')) queueClear('copter', copter);
    if (stormPuff.active) queueClear('storm', stormPuff);
    for (const j of jellies) if (j.active) queueClear('jelly', j);
    const step = clearCount > 1 ? Math.min(0.12, 0.85 / (clearCount - 1)) : 0;
    for (let i = 0; i < clearCount; i++) clearQueue[i].at = 0.05 + i * step;
    return clearCount;
  }
  function tickScreenClear(dt, callbacks) {
    if (clearIdx >= clearCount) return;
    clearT += dt;
    while (clearIdx < clearCount && clearQueue[clearIdx].at <= clearT) {
      const q = clearQueue[clearIdx];
      const r = q.ref;
      let x = r.x, y = r.y, z = r.z;
      if (q.kind === 'bouquet') {
        y = r.y + r.canopyCenterY - r.sagOffset;
        hitBouquet(r, x, y, z, 99);
      } else if (q.kind === 'ship') {
        hitAirship(r, 99, callbacks.onShipDefeat ?? null, null);
      } else if (q.kind === 'copter') {
        if (copter.state === 'scouting') hitCopter(callbacks.onBonus ?? null);
      } else if (q.kind === 'storm') {
        hitStormPuff(callbacks.onRescue ?? null);
      } else if (q.kind === 'jelly') {
        hitJelly(r, callbacks.onRescue ?? null);
      }
      vfx.burstConfetti(x, y, z, 18, FLUFF_COLOURS[clearIdx % FLUFF_COLOURS.length]);
      vfx.spawnShockwave(x, y, z, 1.2);
      audio.playBalloonPop(clearIdx, { x, y, z });
      if (clearIdx % 2 === 0) audio.playFireworkBurst({ x, y, z });
      q.ref = null;
      clearIdx++;
    }
  }

  const aimTargets = [];
  function getAimTargets() {
    aimTargets.length = 0;
    for (const b of bouquets) {
      if (b.active && b.state === 'rising') {
        aimTargets.push({
          x: b.x,
          y: b.y + b.canopyCenterY - b.sagOffset,
          z: b.z,
          radius: b.hitRadius,
          kind: 'balloon',
        });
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
    const upU = balloonMat.userData.upUniforms;
    upU.uTime.value = time;
    upU.uNight.value = nightFactor;
    if (worldSys?.sunDir) upU.uSunDir.value.copy(worldSys.sunDir);
    jellyMat.uniforms.uTime.value = time;
    jellyMat.uniforms.uNight.value = nightFactor;
    stormFaceMat.uniforms.uTime.value = time;

    let bInstIdx = 0;

    tickScreenClear(dt, callbacks);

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

      b.tiltV += (-b.tilt * 26 - b.tiltV * 4.4) * dt;
      b.tilt += b.tiltV * dt;
      if (b.recoil > 0) b.recoil = Math.max(0, b.recoil - dt * 2.8);
      if (b.sagOffset > 0.001) b.sagOffset *= Math.exp(-dt * 2.2);

      if (b.state === 'rising') {
        const maxX = framing.maxClusterX ?? 2.35;
        const liftRatio = Math.max(0.18, 1 - (b.poppedCount / Math.max(1, b.totalBalloons)));
        const targetVy = 0.28 * liftRatio * gustBoost;
        b.vy += (targetVy - b.vy) * Math.min(1, dt * 3.2);
        b.x += (b.vx + Math.sin(time * 1.4 + b.phase) * 0.12) * dt;
        b.x = clamp(b.x, -maxX, maxX);
        b.y += b.vy * dt;

        if (b.y > framing.escapeY) {
          audio.playDriftAway({ x: b.x, y: b.y, z: b.z });
          if (b.flumpkin) { flumpkinSys.release(b.flumpkin); b.flumpkin = null; }
          b.active = false;
          if (callbacks.onDriftEscape) callbacks.onDriftEscape();
          continue;
        }
      } else {
        const homePod = b.podIdx >= 0 ? worldSys.pods[b.podIdx] : null;
        const targetX = homePod ? homePod.x : b.x;
        const targetY = homePod ? homePod.y : framing.meadowY;
        const targetZ = homePod ? (homePod.z + homePod.radius + 0.22) : b.z;
        b.x += (targetX - b.x) * Math.min(1, dt * 2.2) + Math.sin(time * 3.0 + b.phase) * 0.22 * dt;
        b.z += (targetZ - b.z) * Math.min(1, dt * 1.8);
        b.y += b.vy * dt;
        if (b.flumpkin) b.flumpkin.chuteScale = Math.min(1, b.flumpkin.chuteScale + dt * 4.5);

        if (b.y <= targetY) {
          b.y = targetY;
          if (homePod) {
            homePod.bounceV += 5.5;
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

      if (b.flumpkin) {
        b.flumpkin.x = b.x;
        b.flumpkin.y = b.y;
        b.flumpkin.z = b.z + 0.10;
        b.flumpkin.tilt = b.tilt;
      }

      // Single shared cluster tie-point right above the hanging Flumpkin/pod
      _tiePos.set(b.x, b.y + b.tieOffsetY - b.sagOffset, b.z);
      _clusterQ.setFromAxisAngle(_axisZ, b.tilt * 0.65);

      for (let bi = 0; bi < b.balloons.length; bi++) {
        const bl = b.balloons[bi];
        if (bl.popped || bInstIdx >= MAX_BALLOONS) continue;

        // Place balloon pivot (tie knot y = 0) in cluster-tilted world space
        _knotPos.set(bl.kx, bl.ky, bl.kz).applyQuaternion(_clusterQ).add(_tiePos);
        _knotPos.x += Math.sin(time * 2.2 + bl.phase) * 0.016;
        _knotPos.y += Math.cos(time * 1.9 + bl.phase) * 0.012;

        const aboutToPop = bl.popDelay >= 0 && bl.popDelay < 0.055;
        const popFlash = aboutToPop ? (1 - bl.popDelay / 0.055) : 0;

        _instQ.copy(_clusterQ).multiply(bl.baseQ);
        _scale.setScalar(bl.scale);
        _mat4.compose(_knotPos, _instQ, _scale);
        balloonInst.setMatrixAt(bInstIdx, _mat4);

        _col.setHex(bl.colorHex);
        balloonInst.setColorAt(bInstIdx, _col);

        clusterAOData[bInstIdx] = bl.clusterAO;
        const swOff = bInstIdx * 4;
        balloonSwayData[swOff + 0] = bl.phase;
        balloonSwayData[swOff + 1] = b.recoil;
        balloonSwayData[swOff + 2] = popFlash;
        balloonSwayData[swOff + 3] = 0;

        // Luminous 3D prism string from shared tie-point straight to this balloon's knot (y = 0)
        _delta.subVectors(_knotPos, _tiePos);
        const sLen = _delta.length();
        if (sLen > 1e-4) {
          _dir.copy(_delta).multiplyScalar(1 / sLen);
          _instQ.setFromUnitVectors(_upY, _dir);
          _scale.set(1, sLen, 1);
          _mat4.compose(_tiePos, _instQ, _scale);
          stringInst.setMatrixAt(bInstIdx, _mat4);
        } else {
          _mat4.compose(_pos.set(0, -60, 0), _quat.identity(), _zero);
          stringInst.setMatrixAt(bInstIdx, _mat4);
        }

        bInstIdx++;
      }
    }

    _quat.identity();
    for (let i = bInstIdx; i < MAX_BALLOONS; i++) {
      _mat4.compose(_pos.set(0, -60, 0), _quat, _zero);
      balloonInst.setMatrixAt(i, _mat4);
      stringInst.setMatrixAt(i, _mat4);
    }
    balloonInst.instanceMatrix.needsUpdate = true;
    if (balloonInst.instanceColor) balloonInst.instanceColor.needsUpdate = true;
    clusterAOAttr.needsUpdate = true;
    balloonSwayAttr.needsUpdate = true;
    stringInst.instanceMatrix.needsUpdate = true;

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
        s.vis.propGroup.rotation.x += dt * (damaged ? (Math.sin(time * 11) > 0 ? 3 : 14) : 17);
        // zero-text bomb telegraph: the jelly cargo swells and wobbles before it drops
        const tk = s.vis.tankMesh;
        const sw = Math.abs(s.x) < 3.4 ? clamp(1 - s.dropTimer / 0.9, 0, 1) : 0;
        const wob = Math.sin(time * 22) * 0.08 * sw;
        tk.scale.set(1 + sw * 0.32 + wob, 1 + sw * 0.40 - wob, 1 + sw * 0.32 + wob);
        if (s.vis.tankBaseY !== undefined) tk.position.y = s.vis.tankBaseY - sw * 0.05;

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
          if (s.x > 3.8 && s.vx > 0) { s.vx = -Math.abs(s.vx); s.vis.group.rotation.y = Math.PI; }
          else if (s.x < -3.8 && s.vx < 0) { s.vx = Math.abs(s.vx); s.vis.group.rotation.y = 0; }
        } else if (Math.abs(s.x) > 8.8) {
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
        // the tail propeller breaks off and spins away
        s.vis.propGroup.position.x -= dt * 1.6;
        s.vis.propGroup.position.y -= dt * 1.1;
        s.vis.propGroup.rotation.x += dt * 30;
        s.vis.tankMesh.scale.setScalar(1);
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
      copterRotor.rotation.x += dt * 34;
      roomCopterRotor.rotation.x += dt * 38;
      if (copter.state === 'scouting') {
        copter.x += copter.vx * dt;
        const bobY = copter.y + Math.sin(time * 4.5 + copter.phase) * 0.32;
        copterGroup.position.set(copter.x, bobY, copter.z);
        copterGroup.scale.setScalar(1.0);
        copterGroup.rotation.z = -0.12 + Math.sin(time * 3.1 + copter.phase) * 0.14; // nose pitch with the bob
        copterGroup.rotation.x = Math.sin(time * 2.3 + copter.phase) * 0.32; // wing-bob roll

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
        } else if (Math.abs(copter.x) > 8.2) {
          copter.active = false;
          copterGroup.visible = false;
        }
      } else if (copter.state === 'crossing') {
        // Dive smoothly from sky lane toward PlayWall glass, shrinking to cute 25 cm toy scale!
        const k = Math.min(1, dt * 2.6);
        copter.x += (copter.targetX - copter.x) * k;
        copter.y += (copter.targetY - copter.y) * k;
        copter.z += 5.8 * dt;
        const tScale = clamp(0.32 + (-copter.z / 8.3) * 0.68, 0.32, 1.0);
        copterGroup.position.set(copter.x, copter.y, copter.z);
        copterGroup.scale.setScalar(tScale);
        copterGroup.rotation.set(Math.sin(time * 9) * 0.12, -Math.PI * 0.5, 0);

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
        roomCopterGroup.rotation.set(Math.sin(time * 5) * 0.18, Math.sin(time * 1.8) * 0.45 - Math.PI * 0.5, 0);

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
          const tScale = clamp(0.32 + (-copter.z / 8.3) * 0.72, 0.32, 1.05);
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
      if (Math.abs(stormPuff.x) > 8.2) {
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
      if (Math.abs(pinata.x) > 8.2) {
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
              radius: 0.17,
              colorHex: bestPod.colorHex,
              mood: 'panic',
              action: 'boing',
              role: 'airborne',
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
    stencilIn(planePropMat);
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
    screenClear,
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
