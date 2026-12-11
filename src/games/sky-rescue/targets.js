// Aerial & Meadow Targets in the Narrow Theatre Firing Lane (z = -5.6m to -6.8m):
// 1. Pixar-Style Balloon Bouquets: custom teardrop LatheGeometry with tied rubber neck knot,
//    fake Subsurface Scattering (SSS) backlit glow + dual studio speculars + procedural stripes
//    + 45 ms white inflation-bulge anticipation right before popping (strictly transmission: 0),
//    plus 3-segment breeze-curved taut strings (all in 2 draw calls!).
// 2. Stylized Multi-Part Procedural Jelly Airships (+ Giant Boss Blimp in Act 4):
//    Striped dirigible gasbag with tail fins, timber gondola with glowing portholes & brass
//    smokestack, spinning rear propeller, critical weak-spot amber jelly tank, progressive
//    1-HP listing + comic smoke puffs, and brass foghorn entry telegraph.
// 3. Falling Wobbling Amber/Coral Jelly Cubes & Comedic Pod-Encasement Jelly Traps.
// 4. Towed Bright Red Firework Crates (Act 3+) triggering mid-air blasts + living-room fireworks.
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute, LineSegments,
  SphereGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, LatheGeometry,
  BufferGeometry, Float32BufferAttribute,
  ShaderMaterial, MeshStandardMaterial, LineBasicMaterial,
  Vector2, Vector3, Quaternion, Euler, Matrix4, Color,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LANE_Z_MID, clamp } from './ballistics.js';
import { FLUFF_COLOURS } from './flumpkins.js';

const MAX_BALLOONS = 80;
const STRING_SEGS = 3; // 3-segment breeze-curved strings!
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

/**
 * Custom Pixar-style teardrop balloon silhouette with plump crown, tapered waist,
 * and cute tied rubber neck knot at y = -0.29 where the string attaches.
 */
function createTeardropBalloonGeometry() {
  const pts = [
    new Vector2(0.000, -0.31), // knot bottom
    new Vector2(0.036, -0.30), // knot flare
    new Vector2(0.016, -0.26), // pinched neck
    new Vector2(0.055, -0.22), // lower taper
    new Vector2(0.145, -0.14),
    new Vector2(0.225, -0.02),
    new Vector2(0.252,  0.10), // plump upper belly
    new Vector2(0.225,  0.22),
    new Vector2(0.140,  0.30),
    new Vector2(0.000,  0.33), // smooth crown
  ];
  return new LatheGeometry(pts, 14);
}

// Pixar-Style Glossy Latex Balloon Shader with Fake SSS Backlight, Dual Speculars,
// Procedural Stripes, Luminous Lantern Night Glow, and Pop-Anticipation White Flash!
// aBalloon: x = style (0 = glossy latex, 1 = striped carnival, 2 = gold foil), y = popFlash (0..1)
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

    // Optional carnival stripes on ~25% of balloons (zero extra draw calls!)
    vec3 baseCol = vCol;
    if (vMeta.x > 0.5 && vMeta.x < 1.5) {
      float ang = atan(vL.z, vL.x);
      float stripe = smoothstep(-0.08, 0.08, sin(ang * 4.0 + vL.y * 2.5));
      baseCol = mix(vCol, vec3(1.0, 0.98, 0.92), stripe * 0.62);
    } else if (vMeta.x >= 1.5) {
      // Shiny metallic gold foil star balloon
      baseCol = vec3(1.0, 0.84, 0.32);
    }

    // Wrapped diffuse + fake thin-latex Subsurface Scattering (SSS) backlit glow!
    float ndl = dot(N, L);
    float wrapDiff = clamp(ndl * 0.55 + 0.52, 0.0, 1.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);
    float sss = pow(clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0), 2.0) * (0.35 + 0.65 * fresnel);
    vec3 warmScatter = mix(baseCol, vec3(1.0, 0.92, 0.72), 0.32);

    // Dual studio speculars: crisp sun window glint + soft secondary sky bounce
    float specMain = pow(max(dot(N, H), 0.0), 54.0);
    vec3 H2 = normalize(normalize(vec3(-0.55, -0.35, 0.75)) + V);
    float specBounce = pow(max(dot(N, H2), 0.0), 14.0) * 0.24;

    vec3 col = baseCol * wrapDiff
      + warmScatter * sss * 0.58
      + vec3(1.0) * (specMain * 0.92 + specBounce)
      + baseCol * fresnel * 0.28;

    // Luminous paper-lantern glow during Starry Lantern Night!
    col += warmScatter * uNight * (0.62 + 0.35 * (1.0 - fresnel));

    // 45 ms white inflation flash right before popping!
    col = mix(col, vec3(1.0, 0.99, 0.92) * 1.25, vMeta.y);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Procedural Wobbling Amber/Coral Jelly Shader (STRICTLY transmission: 0, Fresnel rim glow + vertex wobble!)
const JELLY_VERT = /* glsl */`
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;
  void main() {
    vec3 p = position;
    float w1 = sin(uTime * 8.5 + p.y * 5.2 + p.x * 3.1) * 0.085;
    float w2 = cos(uTime * 7.2 + p.z * 4.8) * 0.065;
    p.x *= 1.0 + w1;
    p.y *= 1.0 - (w1 + w2) * 0.65;
    p.z *= 1.0 + w2;
    vL = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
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
  varying vec3 vL;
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

// Striped Dirigible Gasbag Shader (no textures needed, crisp stripes + specular + hit flash)
const GASBAG_VERT = /* glsl */`
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;
  void main() {
    vL = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const GASBAG_FRAG = /* glsl */`
  uniform vec3 uColA;
  uniform vec3 uColB;
  uniform float uNight;
  uniform float uFlash;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    vec3 L = normalize(vec3(0.3, 0.85, 0.5));
    float ndl = max(dot(N, L), 0.0);
    float stripe = step(0.0, sin(atan(vL.y, vL.z) * 6.0));
    vec3 base = mix(uColA, uColB, stripe);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
    vec3 col = base * (0.42 + 0.65 * ndl) + base * rim * (0.35 + uNight * 0.65);
    col = mix(col, vec3(1.0, 0.95, 0.8), uFlash * 0.75);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Timber Gondola Shader with Warm Glowing Portholes (0 extra draw calls!)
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
    // 3 glowing portholes along the gondola hull sides (y around -0.78)
    float portRow = smoothstep(0.11, 0.05, abs(vL.y + 0.77));
    float gx = fract((vL.x + 0.34) * 3.8) - 0.5;
    float port = portRow * smoothstep(0.24, 0.16, length(vec2(gx * 0.65, (vL.y + 0.77) * 2.4))) * step(0.14, abs(vL.z));
    vec3 glow = vec3(1.0, 0.88, 0.52) * (1.1 + uNight * 0.65);
    vec3 col = mix(wood, glow, port);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function buildAirshipVisual(regG, regM, stencilIn, isBoss = false) {
  const g = new Group();
  const scale = isBoss ? 1.55 : 1.0;

  // 1. Striped dirigible gasbag + tail fins merged into 1 mesh
  const bagGeo = new SphereGeometry(0.62, 18, 12);
  bagGeo.scale(1.65, 0.92, 0.92);
  const finTop = new BoxGeometry(0.45, 0.42, 0.06);
  finTop.translate(-0.78, 0.36, 0);
  const finBot = new BoxGeometry(0.45, 0.36, 0.06);
  finBot.translate(-0.78, -0.32, 0);
  const finSideL = new BoxGeometry(0.42, 0.06, 0.38);
  finSideL.translate(-0.78, 0, 0.34);
  const finSideR = new BoxGeometry(0.42, 0.06, 0.38);
  finSideR.translate(-0.78, 0, -0.34);
  const mergedHull = regG(mergeGeometries([bagGeo, finTop, finBot, finSideL, finSideR]));
  bagGeo.dispose(); finTop.dispose(); finBot.dispose(); finSideL.dispose(); finSideR.dispose();

  const gasbagMat = stencilIn(regM(new ShaderMaterial({
    uniforms: {
      uColA: { value: new Color(isBoss ? 0x9b5de5 : 0xff6b6b) },
      uColB: { value: new Color(isBoss ? 0xffd43b : 0xfff3d6) },
      uNight: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: GASBAG_VERT,
    fragmentShader: GASBAG_FRAG,
  })));
  g.add(new Mesh(mergedHull, gasbagMat));

  // 2. Chunky timber gondola + struts + smokestack merged into 1 mesh with glowing portholes!
  const boat = new BoxGeometry(0.80, 0.28, 0.40);
  boat.translate(0.05, -0.78, 0);
  const strutL = new CylinderGeometry(0.025, 0.025, 0.38, 6);
  strutL.translate(-0.22, -0.56, 0.14);
  const strutR = new CylinderGeometry(0.025, 0.025, 0.38, 6);
  strutR.translate(0.28, -0.56, -0.14);
  const stack = new CylinderGeometry(0.045, 0.055, 0.22, 8);
  stack.translate(-0.34, -0.56, 0);
  const mergedGondola = regG(mergeGeometries([boat, strutL, strutR, stack]));
  boat.dispose(); strutL.dispose(); strutR.dispose(); stack.dispose();

  const woodMat = stencilIn(regM(new ShaderMaterial({
    uniforms: { uNight: { value: 0 } },
    vertexShader: GONDOLA_VERT,
    fragmentShader: GONDOLA_FRAG,
  })));
  g.add(new Mesh(mergedGondola, woodMat));

  // 3. Glowing Amber/Coral Jelly Payload Tank (CRITICAL WEAK SPOT! transmission: 0)
  const tankMat = stencilIn(regM(new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uCoreCol: { value: new Color(isBoss ? 0xff4d6d : 0xff922b) },
      uRimCol: { value: new Color(isBoss ? 0xffd43b : 0xfff0a8) },
    },
    vertexShader: JELLY_VERT,
    fragmentShader: JELLY_FRAG,
    transparent: true,
    depthWrite: false,
  })));
  const tankMesh = new Mesh(regG(new BoxGeometry(0.46, 0.28, 0.34)), tankMat);
  tankMesh.position.set(0.05, -0.62, 0);
  g.add(tankMesh);

  // 4. Spinning Rear Propeller
  const propGroup = new Group();
  propGroup.position.set(-1.08, 0, 0);
  const bladeA = new BoxGeometry(0.04, 0.56, 0.11);
  const bladeB = new BoxGeometry(0.04, 0.11, 0.56);
  const propGeo = regG(mergeGeometries([bladeA, bladeB]));
  bladeA.dispose(); bladeB.dispose();
  const propMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xd4a448, roughness: 0.28, metalness: 0.82,
  })));
  propGroup.add(new Mesh(propGeo, propMat));
  g.add(propGroup);

  g.scale.setScalar(scale);
  return { group: g, gasbagMat, tankMat, woodMat, propMat, propGroup, scale };
}

export function createTargetSystem({
  worldParent, stencilIn, flumpkinSys, worldSys, vfx, audio,
}) {
  const root = new Group();
  worldParent.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };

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

  // ---- 2. Airship Pool (2 standard + 1 Boss Blimp) ----
  const airshipPool = [];
  for (let i = 0; i < MAX_AIRSHIPS + 1; i++) {
    const isBoss = i === MAX_AIRSHIPS;
    const vis = buildAirshipVisual(regG, regM, stencilIn, isBoss);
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
      hp: isBoss ? 5 : 3,
      maxHp: isBoss ? 5 : 3,
      radius: isBoss ? 1.25 : 0.82,
      dropTimer: 2.5,
      smokeTimer: 0.4,
      flashT: 0,
      deflateT: 0,
      crateIdx: -1,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // ---- 3. Falling & Pod-Encasing Wobbling Jelly Cubes ----
  const jellyGeo = regG(new BoxGeometry(1, 1, 1, 6, 6, 6));
  const jellyMat = stencilIn(regM(new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uCoreCol: { value: new Color(0xff7b38) },
      uRimCol: { value: new Color(0xffe066) },
    },
    vertexShader: JELLY_VERT,
    fragmentShader: JELLY_FRAG,
    transparent: true,
    depthWrite: false,
  })));

  const jellies = [];
  for (let i = 0; i < MAX_JELLIES; i++) {
    const m = new Mesh(jellyGeo, jellyMat);
    m.visible = false;
    m.renderOrder = 6;
    root.add(m);
    jellies.push({
      active: false,
      mesh: m,
      state: 'falling',
      x: 0, y: 0, z: LANE_Z_MID,
      vy: 0,
      radius: 0.42,
      podIdx: -1,
      trappedFlumpkin: null,
      boingT: 0,
    });
  }

  // ---- 4. Bright Red Towed Firework Crates (Act 3+) ----
  const crateGeo = (() => {
    const box = new BoxGeometry(0.46, 0.42, 0.46);
    const tip = new ConeGeometry(0.14, 0.24, 8);
    tip.translate(0, 0.30, 0);
    const merged = regG(mergeGeometries([box, tip]));
    box.dispose(); tip.dispose();
    return merged;
  })();
  const crateMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xff3b3b, emissive: 0x8a1010, emissiveIntensity: 0.48, roughness: 0.34, metalness: 0.18,
  })));
  const crates = [];
  for (let i = 0; i < MAX_CRATES; i++) {
    const m = new Mesh(crateGeo, crateMat);
    m.visible = false;
    root.add(m);
    crates.push({
      active: false,
      mesh: m,
      shipIdx: -1,
      x: 0, y: 0, z: LANE_Z_MID,
      radius: 0.38,
    });
  }

  // ---- 5. Balloon Bouquet State ----
  const bouquets = [];
  for (let i = 0; i < MAX_BOUQUETS; i++) {
    bouquets.push({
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
    });
  }

  // ---- Spawners (Supports Choreographed X/Speed Overrides!) ----
  function spawnBalloonBouquet(framing, opts = {}) {
    const slot = bouquets.find(b => !b.active);
    if (!slot) return null;

    const freePods = worldSys.pods.filter(p => !p.lifted && !p.trapped);
    let chosenPod = null;
    if (opts.preferredX != null && freePods.length > 0) {
      // Pick closest free pod to choreographed X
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
      // 25% carnival-striped, 10% metallic gold star foil, 65% glossy Pixar latex!
      const style = i % 9 === 0 ? 2 : (i % 4 === 0 ? 1 : 0);
      slot.balloons.push({
        ox: Math.cos(ang) * rad,
        oy,
        oz: Math.sin(ang) * rad * 0.55,
        colorHex: BALLOON_PALETTE[(i + Math.floor(Math.random() * 4)) % BALLOON_PALETTE.length],
        style,
        popped: false,
        popDelay: -1,
        swellT: 0, // 45 ms inflation bulge + white flash before burst!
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

    // Cheerful brass zeppelin foghorn entry telegraph!
    audio.playAirshipHorn({ x: slot.x * 0.4, y: slot.y, z: slot.z }, isBoss);

    if (withCrate) {
      const cIdx = crates.findIndex(c => !c.active);
      if (cIdx >= 0) {
        const c = crates[cIdx];
        c.active = true;
        c.shipIdx = airshipPool.indexOf(slot);
        c.mesh.visible = true;
        slot.crateIdx = cIdx;
      }
    }
    return slot;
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
    j.radius = 0.40;
    j.podIdx = -1;
    j.trappedFlumpkin = null;
    j.boingT = 0;
    j.mesh.visible = true;
    j.mesh.scale.setScalar(0.68);
  }

  // ---- Hit Handlers ----
  function popSingleBalloon(bouquet, b) {
    if (b.popped) return;
    b.popped = true;
    b.popDelay = -1;
    b.swellT = 0;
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
      // Queue with tiny 45 ms swell-before-pop anticipation!
      candidates[i].b.popDelay = 0.03 + i * 0.045;
      candidates[i].b.swellT = 1.0;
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

  function hitAirship(ship, damage = 1, onDefeat = null, hitY = null) {
    if (!ship.active || ship.state !== 'cruising') return false;

    // Critical Weak Spot check: hitting the glowing amber jelly tank underneath (y < ship.y - 0.35)!
    const isWeakSpot = hitY != null && hitY < (ship.y - 0.32 * ship.vis.scale);
    const totalDmg = isWeakSpot ? damage * 2 : damage;

    ship.hp -= totalDmg;
    ship.flashT = 0.24;

    if (isWeakSpot) {
      vfx.burstJelly(ship.x, ship.y - 0.6 * ship.vis.scale, ship.z, 26);
      vfx.spawnShockwave(ship.x, ship.y - 0.6 * ship.vis.scale, ship.z, 1.9);
      audio.playWeakSpotCrit({ x: ship.x, y: ship.y, z: ship.z });
      // Chain splash pops nearby balloons!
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
        crates[ship.crateIdx].mesh.visible = false;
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
    jelly.mesh.visible = false;
    return true;
  }

  function hitCrate(crate, onCrateBlast) {
    if (!crate.active) return false;
    const cx = crate.x;
    const cy = crate.y;
    const cz = crate.z;
    crate.active = false;
    crate.mesh.visible = false;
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

    let bInstIdx = 0;
    let sVertIdx = 0;

    // 1. Update Balloon Bouquets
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
        const targetVy = 0.44 * liftRatio;
        b.vy += (targetVy - b.vy) * Math.min(1, dt * 3.2);
        b.x += (b.vx + Math.sin(time * 1.4 + b.phase) * 0.16) * dt;
        b.x = clamp(b.x, -3.5, 3.5);
        b.y += b.vy * dt;

        if (b.y > framing.escapeY) {
          audio.playDriftAway({ x: b.x, y: b.y, z: b.z });
          if (b.podIdx >= 0 && worldSys.pods[b.podIdx]) {
            worldSys.pods[b.podIdx].lifted = false;
          }
          if (b.flumpkin) {
            flumpkinSys.release(b.flumpkin);
            b.flumpkin = null;
          }
          b.active = false;
          if (callbacks.onDriftEscape) callbacks.onDriftEscape();
          continue;
        }
      } else {
        const targetX = b.podIdx >= 0 ? worldSys.pods[b.podIdx].x : b.x;
        const targetY = b.podIdx >= 0 ? worldSys.pods[b.podIdx].y : framing.meadowY;
        b.x += (targetX - b.x) * Math.min(1, dt * 2.2) + Math.sin(time * 3.0 + b.phase) * 0.25 * dt;
        b.y += b.vy * dt;
        if (b.flumpkin) {
          b.flumpkin.chuteScale = Math.min(1, b.flumpkin.chuteScale + dt * 4.5);
        }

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

        // Swell-before-pop anticipation bulge (1.35x + white flash right before burst!)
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

        // 3-segment curved breeze-swaying string from anchor to balloon knot (y - 0.30*sc)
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
    while (sVertIdx < stringPositions.length) {
      stringPositions[sVertIdx++] = 0;
    }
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
        // Progressive damage: at 1 HP, airship lists sideways & chugs comic smoke puffs!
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
            crates[s.crateIdx].mesh.visible = false;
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
        if (Math.random() < 0.42) {
          vfx.burstConfetti(s.x, s.y, s.z, 2);
        }
        if (s.deflateT > 1.75) {
          s.active = false;
          s.vis.group.visible = false;
          s.vis.group.scale.setScalar(s.vis.scale);
        }
      }
    }

    // 3. Update Towed Firework Crates
    for (const c of crates) {
      if (!c.active) continue;
      const ship = airshipPool[c.shipIdx];
      if (!ship || !ship.active || ship.state !== 'cruising') {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.x = ship.x - ship.dir * 0.15 + Math.sin(time * 3.5) * 0.08;
      c.y = ship.vis.group.position.y - 1.28 * ship.vis.scale;
      c.z = ship.z;
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.y = time * 1.6;
      c.mesh.rotation.z = Math.sin(time * 3.5) * 0.14;
    }

    // 4. Update Falling & Pod-Encasing Jelly Cubes
    for (const j of jellies) {
      if (!j.active) continue;
      if (j.state === 'falling') {
        j.vy -= 2.4 * dt;
        j.y += j.vy * dt;
        j.mesh.position.set(j.x, j.y, j.z);
        j.mesh.rotation.y += dt * 1.8;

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
            j.mesh.position.set(j.x, j.y, j.z);
            j.mesh.rotation.set(0, 0, 0);
            j.mesh.scale.set(bestPod.radius * 2.4, bestPod.radius * 2.1, bestPod.radius * 2.4);
            audio.playJellyTrap({ x: j.x, y: j.y, z: j.z });

            const tf = flumpkinSys.allocate({
              x: j.x, y: j.y - 0.1, z: j.z + 0.12,
              radius: 0.22,
              colorHex: bestPod.colorHex,
              mood: 'panic',
              action: 'boing',
              homePodIdx: bestPod.index,
            });
            j.trappedFlumpkin = tf;
          } else {
            vfx.burstJelly(j.x, framing.meadowY + 0.2, j.z, 10);
            audio.playJellySplat({ x: j.x, y: framing.meadowY, z: j.z });
            j.active = false;
            j.mesh.visible = false;
          }
        }
      } else {
        j.boingT += dt;
        const pulse = 1 + Math.sin(j.boingT * 7.5) * 0.06;
        const r = worldSys.pods[j.podIdx]?.radius ?? 0.45;
        j.mesh.scale.set(r * 2.4 * pulse, r * 2.1 / pulse, r * 2.4 * pulse);
        if (j.trappedFlumpkin) {
          j.trappedFlumpkin.hopY = Math.abs(Math.sin(j.boingT * 6.5)) * 0.22;
        }
      }
    }
  }

  function reapplyStencils() {
    stencilIn(balloonMat);
    stencilIn(stringMat);
    stencilIn(jellyMat);
    stencilIn(crateMat);
    for (const s of airshipPool) {
      stencilIn(s.vis.gasbagMat);
      stencilIn(s.vis.tankMat);
      stencilIn(s.vis.woodMat);
      stencilIn(s.vis.propMat);
    }
  }

  function dispose() {
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  }

  return {
    root,
    bouquets,
    airshipPool,
    jellies,
    crates,
    spawnBalloonBouquet,
    spawnAirship,
    hitBouquet,
    hitAirship,
    hitJelly,
    hitCrate,
    getAimTargets,
    update,
    reapplyStencils,
    dispose,
  };
}
