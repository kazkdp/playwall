// Sky Rescue targets (story, Kas 2026-12-11: a sky pirate wrecked the festival), lane z -7.6..-9.1 m:
// 1. Balloon bunches (balloons.js): Flumpkins float away; pop them and they parachute home.
// 2. Pirate cage blimps (jelly_blimp.glb): a cage of captured Flumpkins hangs below; shoot the
//    glowing padlock (or down the blimp) and they parachute home. The Boss is the pirate's big blimp.
// 3. Snatching biplane (windup_biplane.glb): grabs a Flumpkin off a bunch; hit it and it lets go.
//    Now and then it swoops into the room, where a palm swat volleys it back into the sky.
// 4. Hijacked festival balloons (hijack.js): a pirate in a hat holds a Flumpkin; one hit frees it.
// 5. screenClear(): the ally balloon's firebox barrage knocks out every active target.
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute,
  BufferGeometry, SphereGeometry, BoxGeometry, CylinderGeometry,
  TorusGeometry,
  ShaderMaterial, MeshStandardMaterial,
  SRGBColorSpace, DataTexture, RGBAFormat,
  Vector3, Quaternion, Matrix4, Color,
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
import { fluffkinKit } from './fluffkin-model.js';
import { createHijackSystem } from './hijack.js';

const MAX_AIRSHIPS = 2;
const CAPTIVES = 2;
const LINE_GAP = 0.4;     // spacing of the extra Flumpkins hanging on a bunch's drop line
const MAX_ESCORTS = 2;
const MAX_RINGS = 14;
/** Mixed Flumpkin sizes (Kas 2026-12-11: smaller is fine, never bigger). */
const rndR = () => 0.13 + Math.random() * 0.055;
const BOSS_CAPTIVES = 3;

const _pos = new Vector3();
const _quat = new Quaternion();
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

// (Pixar "Up" balloon geometry, packing & PBR satin-latex shader live in ./balloons.js)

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
    vec3 base = texture2D(uMap, vUv).rgb * uTint;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    vec3 col = base * (0.48 + 0.62 * ndl) + base * rim * (0.35 + uNight * 0.65);
    col = mix(col, vec3(1.0, 0.96, 0.82), uFlash * 0.78);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const RAM_Z = -1.45; // finale: boss centre; its nose (~1.6 m half-length) pokes ~0.15 m into the room
const CAGE_W = 0.66;
const CAGE_H = 0.44;
const CAGE_D = 0.40;
const CAGE_Y = -0.80; // cage centre below the hull (hull bottom ~ -0.48)

/** Brass bird-cage bars, rims and two hanging chains, merged into one geometry. */
function createCageGeometry() {
  const parts = [];
  const bar = (x, z) => { const c = new CylinderGeometry(0.013, 0.013, CAGE_H, 5); c.translate(x, 0, z); parts.push(c); };
  for (let i = 0; i <= 6; i++) { const x = -CAGE_W / 2 + (i / 6) * CAGE_W; bar(x, CAGE_D / 2); bar(x, -CAGE_D / 2); }
  for (let i = 1; i < 3; i++) { const z = -CAGE_D / 2 + (i / 3) * CAGE_D; bar(CAGE_W / 2, z); bar(-CAGE_W / 2, z); }
  for (const y of [CAGE_H / 2, -CAGE_H / 2]) {
    const plate = new BoxGeometry(CAGE_W + 0.05, 0.035, CAGE_D + 0.05); plate.translate(0, y, 0); parts.push(plate);
  }
  const dome = new SphereGeometry(0.2, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
  dome.scale(1.6, 0.55, 1.05); dome.translate(0, CAGE_H / 2, 0); parts.push(dome);
  for (const x of [-0.2, 0.2]) {
    const ch = new CylinderGeometry(0.012, 0.012, 0.28, 5); ch.translate(x, CAGE_H / 2 + 0.14, 0); parts.push(ch);
  }
  const m = mergeSafe(parts);
  for (const q of parts) q.dispose();
  return m;
}

/** Chunky padlock: body + shackle. */
function createLockGeometry() {
  const body = new BoxGeometry(0.12, 0.11, 0.045);
  const shackle = new TorusGeometry(0.038, 0.012, 6, 12, Math.PI);
  shackle.translate(0, 0.055, 0);
  const m = mergeSafe([body, shackle]);
  body.dispose(); shackle.dispose();
  return m;
}
const PROP_X = -1.08;
const PROP_Y = -0.02;

function buildAirshipVisual(regG, regM, stencilIn, canvasTex, kit, cageGeo, lockGeo, isBoss = false) {
  const g = new Group();
  const scale = isBoss ? 1.52 : 1.0;

  // 1. Jelly blimp hull (jelly_blimp.glb geometry + texture, set when models load)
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
  const hullMesh = new Mesh(new BufferGeometry(), gasbagMat);
  g.add(hullMesh);

  // 3. The pirate's cage hanging under the blimp; the glowing padlock on its door is the weak spot
  const cageMat = stencilIn(regM(new MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.8 })));
  const lockMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xffd43b, emissive: 0xffa41b, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4,
  })));
  const cage = new Group();
  cage.position.set(0, CAGE_Y, 0);
  cage.add(new Mesh(cageGeo, cageMat));
  const locks = [];
  for (const side of [-1, 1]) { // a lock on both faces: blimps fly either way round
    const lk = new Mesh(lockGeo, lockMat);
    lk.position.set(0, -0.04, side * (CAGE_D * 0.5 + 0.035));
    cage.add(lk);
    locks.push(lk);
  }
  g.add(cage);
  // captured Flumpkins (their own StarSoots from the stencilled pool), flailing behind the bars
  const captives = [];
  const nCap = isBoss ? BOSS_CAPTIVES : CAPTIVES;
  for (let i = 0; i < nCap; i++) {
    const f = kit.makeFluffkin(i, 0.12);
    f.soot.setDetailLevel(5);
    f.root.position.set((i - (nCap - 1) * 0.5) * 0.19, -CAGE_H * 0.5 + 0.02, 0);
    stencilIn(f.root);
    cage.add(f.root);
    captives.push({ f, free: false, colorHex: 0xffffff });
  }

  // 4. Spinning rear propeller at the tail tip
  const propGroup = new Group();
  propGroup.position.set(PROP_X, PROP_Y, 0);
  propGroup.scale.setScalar(0.62);
  const bladeA = new BoxGeometry(0.04, 0.56, 0.11);
  const bladeB = new BoxGeometry(0.04, 0.11, 0.56);
  const propGeo = regG(mergeSafe([bladeA, bladeB]));
  bladeA.dispose(); bladeB.dispose();
  const propMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xd9aa4c, roughness: 0.26, metalness: 0.85,
  })));
  propGroup.add(new Mesh(propGeo, propMat));
  g.add(propGroup);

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
  return { group: g, gasbagMat, cageMat, lockMat, propMat, propGroup, turbines, scale, hullMesh, cage, locks, captives };
}

export function createTargetSystem({
  worldParent, roomParent = null, stencilIn, flumpkinSys, worldSys, vfx, audio, models = null, feel = null,
}) {
  const root = new Group();
  worldParent.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
  const regT = t => { if (t) ownedTexs.push(t); return t; };

  // 1x1 placeholder until the blimp texture loads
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
  const capKit = fluffkinKit({ pool: 'sky-rescue' }); // shares the stencilled StarSoot pool
  const cageGeo = regG(createCageGeometry());
  const lockGeo = regG(createLockGeometry());
  const airshipPool = [];
  for (let i = 0; i < MAX_AIRSHIPS + 1; i++) {
    const isBoss = i === MAX_AIRSHIPS;
    const vis = buildAirshipVisual(regG, regM, stencilIn, fallbackCanvas, capKit, cageGeo, lockGeo, isBoss);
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
      caged: 0,           // Flumpkins still locked in the cage
      cageY: 0,           // world y of the cage centre (hit test), set every frame
      cageR: 0.42 * (isBoss ? 1.52 : 1.0),
      phase: Math.random() * Math.PI * 2,
    });
  }

  let targetsDisposed = false;

  // ---- 5. Wind-Up Biplane (code name copter) ----
  const copterGroup = new Group();
  copterGroup.visible = false;
  root.add(copterGroup);
  const copterBodyMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xd9a03b, roughness: 0.30, metalness: 0.78,
  })));
  const copterBodyGeo = new BufferGeometry(); // windup_biplane.glb geometry arrives on load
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

  // Unclipped living-room toy copy of the biplane (hidden until it crosses z = 0!)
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

  // ---- Finale: room copy of the boss hull, cut at the glass in its fragment shader ----
  const roomBoss = new Group();
  roomBoss.visible = false;
  roomBoss.matrixAutoUpdate = false;
  (roomParent ?? root).add(roomBoss);
  const roomBossMat = regM(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, emissive: 0xffe0b0, emissiveIntensity: 0.18 }));
  roomBossMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWallM = { value: roomBoss.matrix };
    shader.vertexShader = 'uniform mat4 uWallM;\nvarying float vWallZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n  vWallZ = (uWallM * vec4(transformed, 1.0)).z;');
    shader.fragmentShader = 'varying float vWallZ;\n' + shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (vWallZ < 0.0) discard;');
  };
  const roomBossHull = new Mesh(new BufferGeometry(), roomBossMat);
  roomBossHull.frustumCulled = false;
  roomBoss.add(roomBossHull);

  // ---- Meshy GLB swap-in: jelly blimp hulls + wind-up biplane (procedural stand-ins until loaded) ----
  let blimpReady = false;
  let planeReady = false;
  models?.ready.then((m) => {
    if (targetsDisposed) return;
    if (m.blimp) {
      // GLB nose is +Z, 1.6 m long; airships fly nose-first along +X at ~2.1 m long
      const geo = regG(m.blimp.geometry.clone());
      geo.rotateY(Math.PI * 0.5);
      geo.scale(1.31, 1.31, 1.31);
      roomBossHull.geometry = geo;
      if (m.blimp.map) { roomBossMat.map = m.blimp.map; roomBossMat.needsUpdate = true; }
      for (const s of airshipPool) {
        s.vis.hullMesh.geometry = geo;
        if (m.blimp.map) s.vis.gasbagMat.uniforms.uMap.value = m.blimp.map;
      }
      blimpReady = true;
    }
    if (m.biplane) {
      // GLB nose is +Z (0.95 m wingspan); the plane flies nose-first along +X
      const geo = regG(m.biplane.geometry.clone());
      geo.rotateY(Math.PI * 0.5);
      geo.scale(1.15, 1.15, 1.15);
      copterBodyMesh.geometry = geo;
      roomCopterBody.geometry = geo;
      for (const eb of escortBodies) eb.geometry = geo;
      planeReady = true;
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
    carry: null,  // a snatched Flumpkin dangling under the plane
    clingers: [], // wing-clinger jackpot: Flumpkins hanging on to the wings, tail and cockpit
    baseY: 0,
  };
  // plane-local spots for the wing-clingers (nose +X, wings along Z)
  const CLING_SPOTS = [
    [0.04, -0.13, 0.46], [0.04, -0.13, -0.46], [-0.40, -0.06, 0], [0.06, 0.08, 0],
  ];

  // ---- Blimp escorts: stubby biplanes orbiting a cage blimp in figure-8s, puffing smoke rings ----
  const escortBodies = [];
  const escorts = [];
  for (let i = 0; i < MAX_ESCORTS; i++) {
    const g = new Group();
    g.visible = false;
    g.scale.setScalar(0.8);
    const body = new Mesh(new BufferGeometry(), copterBodyMat);
    const prop = new Mesh(rotorGeo, planePropMat);
    prop.position.set(PLANE_PROP_X, PLANE_PROP_Y, 0);
    g.add(body, prop);
    root.add(g);
    escortBodies.push(body);
    escorts.push({ active: false, state: 'orbit', ship: null, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ringCd: 0, radius: 0.42, group: g, prop, phase: 0 });
  }
  const ringGeo = regG(new TorusGeometry(1, 0.32, 6, 14));
  const ringMat = stencilIn(regM(new MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9, metalness: 0 })));
  const ringInst = new InstancedMesh(ringGeo, ringMat, MAX_RINGS);
  ringInst.frustumCulled = false;
  root.add(ringInst);
  const rings = Array.from({ length: MAX_RINGS }, () => ({ t: -1, x: 0, y: 0, z: 0 }));
  let ringCursor = 0;
  function puffRing(x, y, z) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % MAX_RINGS;
    r.t = 0; r.x = x; r.y = y; r.z = z;
  }

  let callbacks0 = {};
  const _capOpts = { lookAt: null, flail: true, kick: true };

  // ---- Hijacked festival balloons (hijack.js): pirate + captive in the basket ----
  const hijack = createHijackSystem({ parent: root, stencilIn, models, vfx, audio });
  function hitHijack(h) {
    const fr = hijack.hit(h);
    if (!fr) return false;
    spawnParachuter(fr.colorHex, fr.x, fr.y, fr.z);
    if (callbacks0.onScore) callbacks0.onScore('hijack', h.x, h.y, h.z);
    if (callbacks0.onHijackFreed) callbacks0.onHijackFreed(fr);
    return true;
  }

  /** The biplane grabs the Flumpkin off a bunch; the balloons get away. */
  function snatch(b) {
    const f = b.flumpkin;
    if (!f) return;
    b.flumpkin = null;
    const tieY = b.y + b.tieOffsetY - b.sagOffset;
    let escapes = 0;
    for (const bl of b.balloons) {
      if (bl.popped) continue;
      const bx = b.x + bl.cx, by = tieY + bl.cy, bz = b.z + bl.cz;
      if (feel && escapes < 2 && feel.escape(bx, by, bz, bl.colorHex, false)) escapes++;
      else vfx.burstConfetti(bx, by, bz, 3, bl.colorHex);
      bl.popped = true;
      bl.popDelay = -1;
    }
    dropExtras(b);
    b.active = false;
    copter.carry = f;
    f.action = 'flail';
    f.mood = 'panic';
    flumpkinSys.bounce(f, 5.0);
    audio.playFlumpkinChirp('panic', { x: copter.x, y: copter.y, z: copter.z });
  }

  // ---- 8. Balloon Bouquet State (up to 7 simultaneous clusters, 180 pooled balloons) ----
  // (extra slots carry the parachuters freed from cages, planes and hijacked balloons)
  const bouquets = Array.from({ length: MAX_BOUQUETS + 8 }, () => ({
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
    hangT: 0,
    fallT: 0,
    lateChute: false,
    extras: [],       // more Flumpkins hanging below on the drop line
    phase: Math.random() * Math.PI * 2,
  }));

  // Drop lines: one thin cord per bunch from its Flumpkin down past the extras (1 draw call)
  const lineGeo = regG(new CylinderGeometry(0.008, 0.008, 1, 4));
  lineGeo.translate(0, -0.5, 0);
  const lineMat = stencilIn(regM(new MeshStandardMaterial({ color: 0xf8f1e0, roughness: 0.7 })));
  const lineInst = new InstancedMesh(lineGeo, lineMat, bouquets.length);
  lineInst.frustumCulled = false;
  root.add(lineInst);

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
    let rising = 0;
    for (const b of bouquets) if (b.active && b.state === 'rising') rising++;
    if (rising >= MAX_BOUQUETS) return null;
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
    const homePod = null; // its house is picked when it parachutes (worldSys.claimPod)

    const flumpkin = flumpkinSys.allocate({
      x,
      y,
      z: z + 0.08,
      radius: rndR(),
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
    // bigger bunches carry a drop line with more Flumpkins hanging on (Kas 2026-12-11)
    slot.extras.length = 0;
    const nExtra = tier === 'large' ? 2 : (tier === 'medium' && Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < nExtra; i++) {
      const ef = flumpkinSys.allocate({
        x, y: y - LINE_GAP * (i + 1), z: z + 0.08, radius: 0.12 + Math.random() * 0.04,
        colorHex: FLUFF_COLOURS[Math.floor(Math.random() * FLUFF_COLOURS.length)],
        mood: 'panic', action: 'flail', role: 'airborne',
      });
      if (ef) slot.extras.push(ef);
    }

    audio.playFlumpkinChirp('panic', { x, y: y + 0.4, z });
    return slot;
  }

  function spawnAirship(framing, { isBoss = false, dir = null, hp = null, escortCount = 0 } = {}) {
    const slot = isBoss
      ? airshipPool[MAX_AIRSHIPS]
      : airshipPool.find((a, idx) => idx < MAX_AIRSHIPS && !a.active);
    if (!slot || slot.active || !blimpReady) return null;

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
    slot.hp = hp ?? slot.maxHp;
    slot.ramming = false;
    slot.ramT = 0;
    slot.dropTimer = 1.9 + Math.random() * 1.3;
    slot.smokeTimer = 0.35;
    slot.flashT = 0;
    slot.deflateT = 0;
    slot.caged = slot.vis.captives.length;
    slot.cageY = slot.y + CAGE_Y * slot.vis.scale;
    for (const c of slot.vis.captives) {
      c.free = false;
      c.colorHex = FLUFF_COLOURS[Math.floor(Math.random() * FLUFF_COLOURS.length)];
      c.f.soot.setColor(c.colorHex);
      c.f.glow.setHex(c.colorHex);
      c.f.glowK = 1.6;
      c.f.mood = 'oh';
      c.f.root.visible = true;
    }
    for (const lk of slot.vis.locks) lk.visible = true;
    slot.vis.lockMat.emissiveIntensity = 0.9;
    slot.vis.group.visible = true;
    slot.vis.group.scale.setScalar(slot.vis.scale);
    slot.vis.group.rotation.set(0, d > 0 ? 0 : Math.PI, 0);
    slot.vis.propGroup.position.set(PROP_X, PROP_Y, 0);
    for (const tb of slot.vis.turbines) {
      tb.alive = true;
      tb.mesh.visible = true;
    }

    audio.playAirshipHorn({ x: slot.x * 0.4, y: slot.y, z: slot.z }, isBoss);
    if (escortCount > 0) attachEscorts(slot, escortCount);

    return slot;
  }

  function attachEscorts(ship, n) {
    let k = 0;
    for (const e of escorts) {
      if (k >= n || e.active || !planeReady) continue;
      e.active = true;
      e.state = 'orbit';
      e.ship = ship;
      e.t = 0;
      e.phase = k * Math.PI;
      e.ringCd = 0.3 + k * 0.35;
      e.x = ship.x; e.y = ship.y; e.z = ship.z;
      e.group.visible = true;
      k++;
    }
    return k;
  }
  /** Shot: the toy plane sputters and crashes sideways into its blimp, shaking the cage loose. */
  function hitEscort(e) {
    if (!e.active || e.state !== 'orbit') return false;
    e.state = 'crash';
    e.t = 0;
    vfx.burstConfetti(e.x, e.y, e.z, 14, 0xffd43b);
    audio.playCopterSpin({ x: e.x, y: e.y, z: e.z });
    if (callbacks0.onScore) callbacks0.onScore('escort', e.x, e.y, e.z);
    return true;
  }

  /** Finale: the boss (if out) turns and pushes into the room. */
  function bossRam() {
    const b = airshipPool[MAX_AIRSHIPS];
    if (!b.active || b.state !== 'cruising') return false;
    b.ramming = true;
    b.ramT = 0;
    return true;
  }
  /** Run over: the boss sails away (no defeat). */
  function bossLeave() {
    const b = airshipPool[MAX_AIRSHIPS];
    roomBoss.visible = false;
    if (!b.active) return;
    b.ramming = false;
    b.active = false;
    b.vis.group.visible = false;
  }

  function spawnCopter(framing, { clinger = false } = {}) {
    if (copter.active || !planeReady) return false;
    const d = Math.random() < 0.5 ? 1 : -1;
    copter.active = true;
    copter.state = 'scouting';
    copter.dir = d;
    copter.x = -d * 7.4;
    copter.y = framing.centerY + 0.25; // swoops down onto a bunch to snatch its Flumpkin
    copter.z = LANE_Z_MID + 0.30;
    copter.vx = d * 1.95;
    copter.vy = 0;
    copter.spinT = 0;
    copter.phase = Math.random() * Math.PI * 2;
    copter.carry = null;
    copter.clingers.length = 0;
    if (clinger) {
      // the high-score jackpot: fast and high, Flumpkins clinging on, one hiding in the cockpit
      copter.y = framing.airshipMaxY + 0.15;
      copter.vx = d * 2.9;
      for (let i = 0; i < CLING_SPOTS.length; i++) {
        const f = flumpkinSys.allocate({
          x: copter.x, y: copter.y, z: copter.z, radius: i === 3 ? 0.12 : 0.13 + Math.random() * 0.03,
          colorHex: FLUFF_COLOURS[Math.floor(Math.random() * FLUFF_COLOURS.length)],
          mood: 'panic', action: 'flail', role: 'airborne',
        });
        if (f) copter.clingers.push(f); else break;
      }
    }
    copter.baseY = copter.y;
    copterGroup.visible = true;
    copterGroup.scale.setScalar(1);
    copterGroup.rotation.set(0, d > 0 ? 0 : Math.PI, 0);
    return true;
  }

  /** The Flumpkins on a bunch's drop line let go and parachute home too. */
  function dropExtras(b) {
    for (let i = 0; i < b.extras.length; i++) {
      const ef = b.extras[i];
      if (!spawnParachuter(ef.colorHex, ef.x + (i % 2 ? 0.25 : -0.25), ef.y, b.z, ef)) flumpkinSys.release(ef);
    }
    b.extras.length = 0;
  }

  /**
   * A freed Flumpkin (from a cage, a plane or a hijacked balloon) parachutes to its house,
   * through the same bouquet 'parachute' path as a popped balloon bunch. Returns true if it went.
   */
  function spawnParachuter(colorHex, x, y, z, existing = null) {
    const slot = bouquets.find(b => !b.active);
    const f = existing ?? (slot ? flumpkinSys.allocate({
      x, y, z: z + 0.08, radius: rndR(), colorHex, mood: 'panic', action: 'flail', role: 'airborne',
    }) : null);
    if (!slot || !f) { if (f) flumpkinSys.release(f); return false; }
    for (const bl of slot.balloons) { bl.popped = true; bl.popDelay = -1; }
    slot.active = true;
    slot.state = 'parachute';
    slot.tier = 'small';
    slot.hitsRequired = 1;
    slot.hitsTaken = 0;
    slot.clearing = false;
    slot.recoil = 0;
    slot.sagOffset = 0;
    slot.tieOffsetY = 0.34;
    slot.canopyCenterY = 0.34;
    slot.hitRadius = 0.5;
    slot.x = x; slot.y = y; slot.z = z;
    slot.vx = 0; slot.vy = 0;
    slot.tilt = 0;
    slot.tiltV = (Math.random() - 0.5) * 6;
    slot.flumpkin = f;
    f.mood = 'panic';
    f.action = 'flail';
    f.chuteScale = 0;
    slot.totalBalloons = 0;
    slot.poppedCount = 0;
    slot.chainCounter = 0;
    slot.podIdx = worldSys.claimPod(x, colorHex);
    slot.hangT = 0.12 + Math.random() * 0.5; // staggered, so a group falling together never merges
    slot.x += (Math.random() - 0.5) * 0.45;
    slot.z += (Math.random() - 0.5) * 0.3;
    slot.fallT = 0;
    slot.lateChute = Math.random() < 0.15;
    audio.playFlumpkinChirp('panic', { x, y, z });
    return true;
  }

  /** Lock shot (or blimp downed): the cage door flies open and every captive parachutes home. */
  function freeCaptives(ship) {
    if (ship.caged <= 0) return 0;
    const sc = ship.vis.scale;
    const gy = ship.vis.group.position.y;
    const sgn = ship.vis.group.rotation.y === 0 ? 1 : -1;
    let n = 0;
    for (const c of ship.vis.captives) {
      if (c.free) continue;
      c.free = true;
      c.f.root.visible = false;
      const x = ship.x + sgn * c.f.root.position.x * sc;
      const y = gy + (CAGE_Y - CAGE_H * 0.5 + 0.15) * sc;
      if (spawnParachuter(c.colorHex, x, y, ship.z + 0.1)) n++;
    }
    ship.caged = 0;
    for (const lk of ship.vis.locks) lk.visible = false;
    vfx.spawnShockwave(ship.x, gy + CAGE_Y * sc, ship.z, 1.6);
    vfx.burstConfetti(ship.x, gy + CAGE_Y * sc, ship.z, 26, 0xffd43b);
    audio.playWeakSpotCrit({ x: ship.x, y: gy, z: ship.z });
    return n;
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
    feel?.scraps(bx, by, bz, b.colorHex, 3);
    audio.playBalloonPop(bouquet.chainCounter++, { x: bx, y: by, z: bz });

    const allDone = bouquet.poppedCount >= bouquet.totalBalloons;
    const clearThreshold = bouquet.clearing && bouquet.poppedCount >= Math.ceil(bouquet.totalBalloons * 0.78);
    if (bouquet.state === 'rising' && (allDone || clearThreshold)) {
      // one or two spare balloons break free and zip off deflating (sometimes out into the room)
      let escapes = 0;
      for (const rem of bouquet.balloons) {
        if (!feel || escapes >= 2 || rem.popped) continue;
        const toRoom = escapes === 0 && Math.random() < 0.5;
        if (feel.escape(bouquet.x + rem.cx, tieY + rem.cy, bouquet.z + rem.cz, rem.colorHex, toRoom)) {
          rem.popped = true;
          rem.popDelay = -1;
          bouquet.poppedCount++;
          escapes++;
        }
      }
      // a big bunch also blows a puff of rubber scraps out through the window
      if (feel && (bouquet.tier === 'large' || Math.random() < 0.3)) {
        feel.roomPuff(bouquet.x, tieY + bouquet.canopyCenterY * 0.5, bouquet.z, FLUFF_COLOURS, bouquet.tier === 'large' ? 14 : 8);
      }
      for (const rem of bouquet.balloons) {
        if (!rem.popped) {
          rem.popped = true;
          rem.popDelay = -1;
          bouquet.poppedCount++;
          vfx.burstConfetti(bouquet.x + rem.cx, tieY + rem.cy, bouquet.z + rem.cz, 5, rem.colorHex);
        }
      }
      // cartoon hang time: the Flumpkin hangs in mid-air for a beat, looks at you, drops...
      // then the parachute opens (now and then late, with a boing)
      if (callbacks0.onScore) callbacks0.onScore('bunch', bouquet.x, tieY + bouquet.canopyCenterY * 0.5, bouquet.z);
      dropExtras(bouquet);
      bouquet.state = 'parachute';
      bouquet.podIdx = worldSys.claimPod(bouquet.x, bouquet.flumpkin?.colorHex); // its house
      bouquet.vy = 0;
      bouquet.hangT = 0.5;
      bouquet.fallT = 0;
      bouquet.lateChute = Math.random() < 0.22;
      if (bouquet.flumpkin) {
        bouquet.flumpkin.mood = 'panic';
        bouquet.flumpkin.action = 'idle';
      }
      audio.playFlumpkinChirp('panic', { x: bouquet.x, y: bouquet.y, z: bouquet.z });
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
    if (!isFinalHit) audio.playRubberSqueak?.({ x: hitX, y: hitY, z: hitZ });
    if (bouquet.flumpkin) {
      bouquet.flumpkin.mood = 'panic';
      bouquet.flumpkin.action = 'flail';
      flumpkinSys.bounce(bouquet.flumpkin, 5.2);
    }
    return true;
  }

  function hitAirship(ship, damage = 1, onDefeat = null, hitY = null, onTurbineBreak = null) {
    if (!ship.active || ship.state !== 'cruising') return false;

    const isWeakSpot = hitY != null && hitY < ship.cageY + CAGE_H * 0.5 * ship.vis.scale + 0.05;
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

    if (isWeakSpot && ship.caged > 0) {
      // the padlock bursts open: everyone in the cage parachutes home, and the pirate flees
      freeCaptives(ship);
      if (callbacks0.onScore) callbacks0.onScore('lock', ship.x, ship.cageY, ship.z);
      if (!ship.ramming) ship.vx *= 1.6;
      if (callbacks0.onCageOpen) callbacks0.onCageOpen(ship);
    } else {
      vfx.burstConfetti(ship.x, ship.y, ship.z, 12);
    }

    if (ship.hp <= 0) {
      ship.state = 'deflating';
      if (callbacks0.onScore) callbacks0.onScore(ship.isBoss ? 'boss' : 'ship', ship.x, ship.y, ship.z);
      if (ship.ramming) {
        ship.ramming = false;
        roomBoss.visible = false;
        vfx.burstConfetti(ship.x, ship.y, ship.z + 1.2, 40, 0xffd43b);
      }
      ship.deflateT = 0;
      ship.vy = 1.4;
      ship.vz = -3.8;
      freeCaptives(ship);
      audio.playAirshipDeflate({ x: ship.x, y: ship.y, z: ship.z });
      vfx.burstConfetti(ship.x, ship.y, ship.z, 28);
      if (onDefeat) onDefeat(ship);
    } else if (!isWeakSpot || ship.caged > 0) {
      audio.playAirshipHit({ x: ship.x, y: ship.y, z: ship.z });
    }
    return true;
  }

  function hitCopter(onReward) {
    if (!copter.active || copter.state !== 'scouting') return false;
    copter.state = 'spinning';
    copter.spinT = 0;
    copter.vy = 1.8;
    if (callbacks0.onScore) callbacks0.onScore(copter.clingers.length ? 'clinger' : 'plane', copter.x, copter.y, copter.z);
    for (let i = 0; i < copter.clingers.length; i++) {
      const f = copter.clingers[i];
      spawnParachuter(f.colorHex, f.x, f.y, f.z, f);
    }
    copter.clingers.length = 0;
    if (copter.carry) {
      const f = copter.carry;
      copter.carry = null;
      spawnParachuter(f.colorHex, copter.x, f.y, copter.z, f);
    }
    vfx.burstConfetti(copter.x, copter.y, copter.z, 20, 0xffd43b);
    audio.playCopterSpin({ x: copter.x, y: copter.y, z: copter.z });
    if (onReward) onReward({ x: copter.x, y: copter.y, z: copter.z });
    return true;
  }

  /**
   * Gentle open-palm swat or finger boop on a living-room toy biplane!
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

  // ---- Ally firebox screen-clear: staggered chain-pop of every active sky target ----
  const clearQueue = Array.from({ length: MAX_BOUQUETS + MAX_AIRSHIPS + MAX_ESCORTS + 6 }, () => ({ at: 0, kind: '', ref: null }));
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
    for (const h of hijack.pool) if (h.active && h.state === 'drift') queueClear('hijack', h);
    for (const e of escorts) if (e.active && e.state === 'orbit') queueClear('escort', e);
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
      } else if (q.kind === 'hijack') {
        hitHijack(r);
      } else if (q.kind === 'escort') {
        hitEscort(r);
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
    for (const e of escorts) {
      if (e.active && e.state === 'orbit') aimTargets.push({ x: e.x, y: e.y, z: e.z, radius: e.radius, kind: 'airship' });
    }
    for (const h of hijack.pool) {
      if (h.active && h.state === 'drift') {
        aimTargets.push({ x: h.x, y: h.y - 0.2, z: h.z, radius: h.radius, kind: 'airship' });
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
    callbacks0 = callbacks;

    let bInstIdx = 0;

    tickScreenClear(dt, callbacks);

    // 1. Update Balloon Bouquets (and parachuters)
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
        const targetVy = 0.28 * liftRatio;
        b.vy += (targetVy - b.vy) * Math.min(1, dt * 3.2);
        b.x += (b.vx + Math.sin(time * 1.4 + b.phase) * 0.12) * dt;
        // keep bunches from drifting over each other (Kas: things overlapped)
        for (const o of bouquets) {
          if (o === b || !o.active || o.state !== 'rising') continue;
          const dx = b.x - o.x;
          const dy = (b.y + b.canopyCenterY) - (o.y + o.canopyCenterY);
          const minX = (b.hitRadius + o.hitRadius) * 0.9;
          if (Math.abs(dx) < minX && Math.abs(dy) < 1.6) b.x += Math.sign(dx || (b.phase - o.phase)) * (minX - Math.abs(dx)) * Math.min(1, dt * 2.5);
        }
        b.x = clamp(b.x, -maxX, maxX);
        b.y += b.vy * dt;

        if (b.y > framing.escapeY) {
          audio.playDriftAway({ x: b.x, y: b.y, z: b.z });
          if (b.flumpkin) { flumpkinSys.release(b.flumpkin); b.flumpkin = null; }
          for (const ef of b.extras) flumpkinSys.release(ef);
          b.extras.length = 0;
          b.active = false;
          if (callbacks.onDriftEscape) callbacks.onDriftEscape();
          continue;
        }
      } else {
        const homePod = b.podIdx >= 0 ? worldSys.pods[b.podIdx] : null;
        const targetX = homePod ? homePod.x : b.x;
        const targetY = homePod ? homePod.y : framing.meadowY;
        const targetZ = homePod ? (homePod.z + homePod.radius + 0.22) : b.z;
        if (b.hangT > 0) {
          b.hangT -= dt;
          b.vy = 0;
          if (b.hangT <= 0) {
            b.fallT = b.lateChute ? 0.55 : 0.2;
            if (b.flumpkin) { b.flumpkin.action = 'flail'; flumpkinSys.bounce(b.flumpkin, 3.5); }
          }
        } else if (b.fallT > 0) {
          b.fallT -= dt;
          b.vy = Math.max(-3.4, b.vy - 9.5 * dt);
          if (b.fallT <= 0) {
            if (b.flumpkin) {
              b.flumpkin.mood = 'happy';
              b.flumpkin.action = 'parachute';
              if (b.lateChute) flumpkinSys.bounce(b.flumpkin, 7.0);
            }
            if (b.lateChute) audio.playBoing?.({ x: b.x, y: b.y, z: b.z });
            audio.playParachuteDeploy({ x: b.x, y: b.y + 0.8, z: b.z });
            audio.playWheee?.({ x: b.x, y: b.y, z: b.z });
          }
        } else {
          b.vy += (-1.15 - b.vy) * Math.min(1, dt * 3);
          b.x += (targetX - b.x) * Math.min(1, dt * 2.2) + Math.sin(time * 3.0 + b.phase) * 0.22 * dt;
          b.z += (targetZ - b.z) * Math.min(1, dt * 1.8);
          if (b.flumpkin) b.flumpkin.chuteScale = Math.min(1, b.flumpkin.chuteScale + dt * 4.5);
        }
        b.y += b.vy * dt;

        if (b.y <= targetY) {
          b.y = targetY;
          if (homePod) homePod.bounceV += 5.5; // the light comes on when it walks in (game.js)
          if (b.flumpkin) {
            b.flumpkin.chuteScale = 0;
            b.flumpkin.mood = 'happy';
            b.flumpkin.action = 'cheer';
            flumpkinSys.bounce(b.flumpkin, 8.5); // big squashy landing bounce on the dome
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
      for (let ei = 0; ei < b.extras.length; ei++) {
        const ef = b.extras[ei];
        const sway = Math.sin(time * 2.1 + b.phase + ei) * 0.06 * (ei + 1);
        ef.x = b.x + sway - b.tilt * 0.25 * (ei + 1);
        ef.y = b.y - LINE_GAP * (ei + 1);
        ef.z = b.z + 0.10;
        ef.tilt = b.tilt + sway;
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
    for (let li = 0; li < bouquets.length; li++) {
      const b = bouquets[li];
      if (b.active && b.extras.length > 0 && b.flumpkin) {
        _pos.set(b.x, b.y + 0.05, b.z + 0.09);
        _quat.setFromAxisAngle(_axisZ, b.tilt * 0.25);
        _scale.set(1, LINE_GAP * b.extras.length + 0.05, 1);
      } else {
        _pos.set(0, -60, 0); _quat.identity(); _scale.set(0, 0, 0);
      }
      _mat4.compose(_pos, _quat, _scale);
      lineInst.setMatrixAt(li, _mat4);
    }
    lineInst.instanceMatrix.needsUpdate = true;

    // 2. Update Airships & Boss Blimp
    for (let sIdx = 0; sIdx < airshipPool.length; sIdx++) {
      const s = airshipPool[sIdx];
      if (!s.active) continue;
      s.vis.gasbagMat.uniforms.uNight.value = nightFactor;

      if (s.flashT > 0) {
        s.flashT = Math.max(0, s.flashT - dt);
        s.vis.gasbagMat.uniforms.uFlash.value = s.flashT / 0.24;
      } else {
        s.vis.gasbagMat.uniforms.uFlash.value = 0;
      }

      if (s.state === 'cruising' && s.ramming) {
        // FINALE: the pirate's big blimp turns to face you and pushes its nose through the window
        s.ramT += dt;
        const k = Math.min(1, dt * 0.9);
        s.x += (0 - s.x) * k;
        s.y += (framing.centerY - 0.05 - s.y) * k;
        const rz = RAM_Z + Math.sin(s.ramT * 1.4) * 0.07 + (s.flashT > 0 ? -0.08 : 0);
        s.z += (rz - s.z) * Math.min(1, dt * (s.z < RAM_Z - 1 ? 0.7 : 2.5));
        s.vis.group.rotation.y += (-Math.PI * 0.5 - s.vis.group.rotation.y) * Math.min(1, dt * 1.5);
        s.vis.group.rotation.z = Math.sin(s.ramT * 1.1) * 0.05;
        const hy = s.y + Math.sin(s.ramT * 1.7) * 0.06;
        s.vis.group.position.set(s.x, hy, s.z);
        s.vis.propGroup.rotation.x += dt * 17;
        s.vis.cage.rotation.z = Math.sin(time * 2.3) * 0.08;
        s.cageY = hy + CAGE_Y * s.vis.scale;
        if (s.caged > 0) {
          s.vis.lockMat.emissiveIntensity = 0.7 + 0.5 * Math.abs(Math.sin(time * 4));
          for (const c of s.vis.captives) {
            if (c.free) continue;
            _capOpts.lookAt = callbacks.viewerWorld ?? null;
            capKit.animateFluffkin(c.f, dt, _zero, _capOpts);
          }
        }
        // the unclipped room copy of the hull shows whatever is in front of the glass
        const inRoom = s.z > -1.9;
        if (inRoom && !roomBoss.visible) {
          roomBoss.visible = true;
          if (callbacks.onRamBump) callbacks.onRamBump(s);
        }
        roomBoss.position.copy(s.vis.group.position);
        roomBoss.rotation.copy(s.vis.group.rotation);
        roomBoss.scale.copy(s.vis.group.scale);
        roomBoss.updateMatrix();
        roomBossMat.emissiveIntensity = s.flashT > 0 ? 0.9 : 0.18;
      } else if (s.state === 'cruising') {
        s.x += s.vx * dt;
        const damaged = s.hp <= 1;
        const hoverY = s.y + Math.sin(time * (damaged ? 4.2 : 1.9) + s.phase) * (damaged ? 0.22 : 0.14);
        s.vis.group.position.set(s.x, hoverY, s.z);
        s.vis.group.rotation.z = damaged ? (0.18 + Math.sin(time * 6.0) * 0.08) : Math.sin(time * 1.4 + s.phase) * 0.04;
        s.vis.propGroup.rotation.x += dt * (damaged ? (Math.sin(time * 11) > 0 ? 3 : 14) : 17);
        // the cage swings under the hull; the captives flail and the padlock glows
        s.vis.cage.rotation.z = Math.sin(time * 2.3 + s.phase) * 0.1;
        s.cageY = hoverY + CAGE_Y * s.vis.scale;
        if (s.caged > 0) {
          s.vis.lockMat.emissiveIntensity = 0.7 + 0.5 * Math.abs(Math.sin(time * 4));
          for (const c of s.vis.captives) {
            if (c.free) continue;
            _capOpts.lookAt = callbacks.viewerWorld ?? null;
            capKit.animateFluffkin(c.f, dt, _zero, _capOpts);
          }
        }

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


        if (s.isBoss) {
          if (s.caged <= 0) { if (Math.abs(s.x) > 8.8) { s.active = false; s.vis.group.visible = false; } }
          else if (s.x > 3.8 && s.vx > 0) { s.vx = -Math.abs(s.vx); s.vis.group.rotation.y = Math.PI; }
          else if (s.x < -3.8 && s.vx < 0) { s.vx = Math.abs(s.vx); s.vis.group.rotation.y = 0; }
        } else if (Math.abs(s.x) > 8.8) {
          s.active = false;
          s.vis.group.visible = false; // any Flumpkins still caged are carried off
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

    // 3. Update Wind-Up Biplane (scouting -> crossing -> safe roomHover -> swat volleyBack!)
    if (roomEscapeCd > 0) roomEscapeCd = Math.max(0, roomEscapeCd - dt);
    if (copter.active) {
      copterRotor.rotation.x += dt * 34;
      roomCopterRotor.rotation.x += dt * 38;
      if (copter.state === 'scouting') {
        copter.x += copter.vx * dt;
        if (copter.clingers.length) {
          // a fast banking swoop across the upper sky, Flumpkins streaming off the wings
          copter.y = copter.baseY + Math.sin(time * 1.7 + copter.phase) * 0.4;
          copterGroup.position.set(copter.x, copter.y, copter.z);
          copterGroup.rotation.set(Math.cos(time * 1.7 + copter.phase) * 0.55, copter.dir > 0 ? 0 : Math.PI, -0.1 + Math.cos(time * 1.7 + copter.phase) * 0.18);
          copterGroup.updateMatrix();
          for (let i = 0; i < copter.clingers.length; i++) {
            const sp = CLING_SPOTS[i];
            _pos.set(sp[0], sp[1], sp[2]).applyMatrix4(copterGroup.matrix);
            const f = copter.clingers[i];
            f.x = _pos.x; f.y = _pos.y - (i === 3 ? 0 : 0.08); f.z = _pos.z;
            f.tilt = copter.dir * (i === 3 ? 0.2 : 1.1); // streaming sideways like flags
            f.action = i === 3 ? 'boing' : 'flail';
          }
          if (Math.abs(copter.x) > 8.2) {
            copter.active = false;
            copterGroup.visible = false;
            for (const f of copter.clingers) flumpkinSys.release(f);
            copter.clingers.length = 0;
            if (callbacks.onDriftEscape) callbacks.onDriftEscape();
          }
        } else {
        // hunting: swoop down onto the nearest bunch ahead and snatch its Flumpkin
        if (!copter.carry) {
          let best = null;
          let bestAhead = 5.0;
          for (const b of bouquets) {
            if (!b.active || b.state !== 'rising' || !b.flumpkin) continue;
            const ahead = (b.x - copter.x) * copter.dir;
            if (ahead > -0.2 && ahead < bestAhead) { bestAhead = ahead; best = b; }
          }
          if (best) {
            const wantY = best.y + 0.45;
            copter.y += (wantY - copter.y) * Math.min(1, dt * 1.8);
            if (Math.abs(best.x - copter.x) < 0.38 && Math.abs(wantY - copter.y) < 0.3) snatch(best);
          }
        }
        const bobY = copter.y + Math.sin(time * 4.5 + copter.phase) * (copter.carry ? 0.12 : 0.18);
        if (copter.carry) {
          const f = copter.carry;
          f.x = copter.x - copter.dir * 0.05;
          f.y = bobY - 0.5;
          f.z = copter.z + 0.06;
          f.tilt = Math.sin(time * 3.4) * 0.3;
        }
        copterGroup.position.set(copter.x, bobY, copter.z);
        copterGroup.scale.setScalar(1.0);
        copterGroup.rotation.z = -0.12 + Math.sin(time * 3.1 + copter.phase) * 0.14; // nose pitch with the bob
        copterGroup.rotation.x = Math.sin(time * 2.3 + copter.phase) * 0.32; // wing-bob roll

        // Occasionally pops through the PlayWall glass into your living room as a cute 25 cm toy!
        if (roomParent && !copter.carry && roomEscapeCd <= 0 && Math.abs(copter.x) < 1.25) {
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
          if (copter.carry) { // flown off with it
            flumpkinSys.release(copter.carry);
            copter.carry = null;
            if (callbacks.onDriftEscape) callbacks.onDriftEscape();
          }
        }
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

    // 3b. Blimp escorts + their smoke rings
    for (const e of escorts) {
      if (!e.active) continue;
      e.t += dt;
      e.prop.rotation.x += dt * 30;
      const sh = e.ship;
      const shipOk = sh && sh.active && sh.state === 'cruising';
      const px = e.x, pz = e.z;
      if (e.state === 'orbit') {
        if (!shipOk) { e.state = 'leave'; e.vx = (e.x >= 0 ? 1 : -1) * 3; e.vy = 0.6; }
        else {
          const sc = sh.vis.scale;
          const a = e.t * 1.25 + e.phase;
          const sy = sh.vis.group.position.y;
          e.x = sh.x + Math.sin(a) * 1.75 * sc;
          e.y = sy + 0.1 + Math.sin(a * 2) * 0.42 * sc;
          e.z = sh.z + Math.cos(a) * 0.75;
          e.ringCd -= dt;
          if (e.ringCd <= 0) { e.ringCd = 0.75; puffRing(e.x, e.y, e.z); }
        }
      } else if (e.state === 'crash') {
        if (!shipOk) { e.state = 'fall'; e.vy = 0; }
        else {
          const tx = sh.x, ty = sh.vis.group.position.y - 0.1, tz = sh.z;
          const dx = tx - e.x, dy = ty - e.y, dz = tz - e.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          const sp = 5.5 * dt;
          e.x += dx / d * sp; e.y += dy / d * sp + Math.sin(e.t * 25) * 0.01; e.z += dz / d * sp;
          if (Math.random() < 0.5) vfx.burstConfetti(e.x, e.y, e.z, 1, 0x4b5563);
          if (d < 0.5 * sh.vis.scale + 0.2) {
            // KABOOM into the hull: the cage shakes loose (style bonus)
            vfx.spawnShockwave(e.x, e.y, e.z, 1.8);
            vfx.burstConfetti(e.x, e.y, e.z, 26, 0xff922b);
            audio.playWeakSpotCrit({ x: e.x, y: e.y, z: e.z });
            if (callbacks0.onScore) callbacks0.onScore('style', e.x, e.y + 0.4, e.z);
            hitAirship(sh, 2, callbacks0.onShipDefeat ?? null, sh.cageY);
            e.active = false;
            e.group.visible = false;
            continue;
          }
        }
      }
      if (e.state === 'fall') {
        e.vy -= 6 * dt; e.y += e.vy * dt; e.z -= 1.5 * dt;
        if (e.t > 3 || e.y < framing.meadowY) { e.active = false; e.group.visible = false; continue; }
      } else if (e.state === 'leave') {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (Math.abs(e.x) > 8.5) { e.active = false; e.group.visible = false; continue; }
      }
      const vx = e.x - px, vz = e.z - pz;
      e.group.position.set(e.x, e.y, e.z);
      if (e.state === 'crash' || e.state === 'fall') { e.group.rotation.z += dt * 14; e.group.rotation.x += dt * 9; }
      else if (Math.abs(vx) + Math.abs(vz) > 1e-5) e.group.rotation.set(Math.sin(e.t * 2.5) * 0.4, Math.atan2(-vz, vx), 0);
    }
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = rings[i];
      if (r.t >= 0) {
        r.t += dt;
        const k = r.t / 1.8;
        if (k >= 1) r.t = -1;
        else {
          r.z += 0.35 * dt; r.y += 0.12 * dt;
          _pos.set(r.x, r.y, r.z); _quat.identity();
          _scale.setScalar(0.07 + k * 0.28).multiplyScalar(k > 0.75 ? (1 - k) / 0.25 : 1);
          _mat4.compose(_pos, _quat, _scale);
          ringInst.setMatrixAt(i, _mat4);
          continue;
        }
      }
      _mat4.compose(_pos.set(0, -60, 0), _quat.identity(), _zero);
      ringInst.setMatrixAt(i, _mat4);
    }
    ringInst.instanceMatrix.needsUpdate = true;

    // 4. Hijacked festival balloons
    hijack.update(dt, time, callbacks.viewerWorld ?? null);
  }

  function reapplyStencils() {
    stencilIn(balloonMat);
    stencilIn(stringMat);
    stencilIn(lineMat);
    stencilIn(ringMat);
    stencilIn(copterBodyMat);
    stencilIn(planePropMat);
    hijack.reapplyStencils();
    for (const s of airshipPool) {
      stencilIn(s.vis.gasbagMat);
      stencilIn(s.vis.cageMat);
      stencilIn(s.vis.lockMat);
      for (const c of s.vis.captives) stencilIn(c.f.root);
      stencilIn(s.vis.propMat);
    }
  }

  function dispose() {
    targetsDisposed = true;
    hijack.dispose();
    for (const s of airshipPool) for (const c of s.vis.captives) c.f.dispose();
    root.removeFromParent();
    roomCopterGroup.removeFromParent();
    roomBoss.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
  }

  return {
    screenClear,
    root,
    bouquets,
    airshipPool,
    copter,
    hijacks: hijack.pool,
    spawnBalloonBouquet,
    spawnAirship,
    spawnCopter,
    spawnHijack: framing => hijack.spawn(framing),
    spawnParachuter,
    bossRam,
    bossLeave,
    escorts,
    attachEscorts,
    hitEscort,
    hitBouquet,
    hitAirship,
    hitCopter,
    hitHijack,
    swatRoomCopter,
    getAimTargets,
    update,
    reapplyStencils,
    dispose,
  };
}
