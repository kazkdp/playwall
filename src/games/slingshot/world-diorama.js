// Slingshot Smash world behind the wall: ONE 360-degree painted panorama (equirectangular, 2:1) on a sphere
// that follows the eye, so it is infinitely far away: it turns with the head, never slides when you lean and
// looks the same in both eyes. Optionally (ENVIRONMENTS[].ground, Mode B) a real 3D meadow lies in front and
// fades into the panorama's own colour far away. Everything is drawn only inside the game's portal stencil.
//   1 draw call  panorama sphere (the picture; a soft gradient until it loads; blast wash)
//   1 draw call  meadow + knoll   (Mode B: tiled grass on the real room floor, wind bands, cloud shadows,
//                                  arch contact shadow; Mode A draws only the knoll the arch stands on)
//   1 draw call  motes           (pollen / dust / fireflies / snow / stardust)
//   1 draw call  birds           (4 tiny gliders far away; startled birds join after a blast)
// A small PMREM environment is rendered from the panorama (+ ground colour) once per world, for the blocks.
// World swaps change uniforms only (no shader compiles); a panorama loads once.
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  LinearFilter,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  ClampToEdgeWrapping,
} from '@iwsdk/core';

import {
  FORTRESS_Z,
  MEADOW,
  MOUND,
  WORLD_DEFS,
  frameWorld,
  meadowHeight,
  moundHeight,
  environmentFor,
  worldTheme,
} from './world-config.js';

// Panoramas: assets/sky360/<name>.webp; meadow grass: assets/worlds/<pack>/<groundTexture>.webp.
// Vite hashes the urls; an image downloads only when a world using it is shown.
const SKY_URLS = import.meta.glob('./assets/sky360/*.webp', { eager: true, query: '?url', import: 'default' });
const GROUND_URLS = import.meta.glob('./assets/worlds/*/ground_*.webp', { eager: true, query: '?url', import: 'default' });
function skyUrl(name) { return SKY_URLS[`./assets/sky360/${name}.webp`] ?? null; }
function groundUrl(pack, name) {
  return GROUND_URLS[`./assets/worlds/${pack}/${name}.webp`] ?? GROUND_URLS[`./assets/worlds/meadow/${name}.webp`] ?? null;
}

/** Quest test overrides from the page URL: ?ground=1|0 &yaw=0.25 &bright=1.1 &blend=5,16 (all optional). */
function readDevParams() {
  const out = { ground: undefined, yaw: undefined, bright: undefined, blend: undefined };
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? '');
    if (q.has('ground')) out.ground = q.get('ground') !== '0';
    const yaw = parseFloat(q.get('yaw'));
    if (Number.isFinite(yaw)) out.yaw = yaw;
    const bright = parseFloat(q.get('bright'));
    if (Number.isFinite(bright)) out.bright = Math.max(0.2, Math.min(3, bright));
    const bl = (q.get('blend') ?? '').split(',').map(parseFloat);
    if (bl.length === 2 && bl.every(Number.isFinite)) out.blend = bl;
  } catch { /* no URL (tests) */ }
  return out;
}

export const WORLD_CATALOG = Object.freeze(WORLD_DEFS.map(def => Object.freeze({ ...def, theme: worldTheme(def) })));

const _mat4 = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _tmpCol = new Color();

// ---------------------------------------------------------------- geometry

/**
 * Meadow grid on the room floor (rows packed densely near the fortress, sparser far away; CPU height from
 * meadowHeight()) with the grassy knoll under the arch merged into the same mesh when moundH > 0.
 * Vertex colour: 1 on the open meadow; on the knoll, shade under the arch and earthier steep slopes.
 */
const MEADOW_NX = 44;
const MEADOW_NZ = 44;
export function createMeadowGeometry(groundY, moundH = 0, NX = MEADOW_NX, NZ = MEADOW_NZ) {
  const pos = []; const col = []; const idx = [];
  for (let j = 0; j <= NZ; j++) {
    const t = j / NZ;
    const z = MEADOW.zNear + (MEADOW.zFar - MEADOW.zNear) * Math.pow(t, 2.1);
    const half = MEADOW.halfWidthNear + MEADOW.widenPerMetre * Math.max(0, -z);
    for (let i = 0; i <= NX; i++) {
      const s = i / NX * 2 - 1;
      const x = Math.sign(s) * Math.pow(Math.abs(s), 1.6) * half;
      pos.push(x, groundY + meadowHeight(x, z), z);
      col.push(1, 1, 1);
    }
  }
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i; const b = a + 1; const c = a + NX + 1; const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  if (moundH > 0.015) appendMound(pos, col, idx, groundY, moundH);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Knoll: a flat rounded-rectangle top at groundY + h (the arch's feet) easing down to the meadow. */
function appendMound(pos, col, idx, groundY, h, cz = FORTRESS_Z) {
  const NA = 40; const NR = 7;
  const run = MOUND.skirt + h * MOUND.slope;
  const base = pos.length / 3;
  pos.push(0, groundY + h, cz); col.push(0.74, 0.74, 0.7);
  for (let r = 0; r <= NR; r++) {
    const off = (r / NR) * run;
    for (let i = 0; i < NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const ca = Math.cos(a); const sa = Math.sin(a);
      // rounded rectangle: plateau edge (superellipse) pushed out by `off` along its outward direction
      const ex = Math.sign(ca) * Math.pow(Math.abs(ca), 0.35) * MOUND.rx;
      const ez = Math.sign(sa) * Math.pow(Math.abs(sa), 0.35) * MOUND.rz;
      const x = ex + ca * off; const z = cz + ez + sa * off;
      let y = groundY + moundHeight(x, z, h, cz);
      if (r === NR) y -= 0.012; // tuck the rim just under the meadow (no z-fight)
      pos.push(x, y, z);
      // shade: dark under the arch top, a lighter lip, earthier where the slope is steep
      const steep = r === 0 || r === NR ? 0 : Math.min(1, h / run * 1.6) * Math.sin(Math.PI * r / NR);
      const ao = r === 0 ? 0.78 : 0.9 + 0.1 * (r / NR);
      col.push(ao * (1 - 0.1 * steep), ao * (1 - 0.22 * steep), ao * (1 - 0.38 * steep));
    }
  }
  for (let i = 0; i < NA; i++) idx.push(base, base + 1 + i, base + 1 + ((i + 1) % NA));
  for (let r = 0; r < NR; r++) {
    for (let i = 0; i < NA; i++) {
      const a = base + 1 + r * NA + i; const b = base + 1 + r * NA + ((i + 1) % NA);
      const c = a + NA; const d = b + NA;
      idx.push(a, c, d, a, d, b);
    }
  }
}

function createBirdSilhouetteGeometry() {
  const shape = new Shape();
  shape.moveTo(0, 0.018);
  shape.quadraticCurveTo(0.052, 0.058, 0.115, 0.028);
  shape.quadraticCurveTo(0.058, 0.022, 0, -0.012);
  shape.quadraticCurveTo(-0.058, 0.022, -0.115, 0.028);
  shape.quadraticCurveTo(-0.052, 0.058, 0, 0.018);
  return new ShapeGeometry(shape, 5);
}

function createPollenSpriteTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.32, 'rgba(255, 250, 230, 0.78)');
  g.addColorStop(0.7, 'rgba(255, 240, 210, 0.18)');
  g.addColorStop(1.0, 'rgba(255, 235, 195, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- shaders

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// Equirectangular lookup by view direction (wall-local: -z = through the window = the picture's centre).
// panoramaUV() in world-config.js is the same mapping. No mipmaps on the panorama, so the atan seam
// (behind the player) can't draw a line; it is magnified on Quest anyway.
const PANO_GLSL = `
  vec3 pano(sampler2D map, vec3 d, float yaw) {
    d = normalize(d);
    float u = atan(d.x, -d.z) * 0.15915494 + 0.5 + yaw;
    float v = asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5;
    return texture2D(map, vec2(u, v)).rgb;
  }
`;
const SKY_FRAG = `
  uniform sampler2D map; uniform float uReady; uniform float uYaw; uniform float uIntensity;
  uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uFog; uniform vec3 uGround;
  uniform vec3 uGrade; uniform vec3 uLift; uniform vec3 uFlash;
  varying vec3 vDir;
  ${PANO_GLSL}
  void main() {
    float h = normalize(vDir).y;
    vec3 grad = mix(uGround, uFog, smoothstep(-0.12, -0.01, h));
    grad = mix(grad, uMid, smoothstep(0.0, 0.3, h));
    grad = mix(grad, uZenith, smoothstep(0.3, 0.85, h));
    vec3 col = uReady > 0.5 ? pano(map, vDir, uYaw) * uIntensity : grad;
    col = col * uGrade + uLift + uFlash * 0.12;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const MEADOW_VERT = `
  attribute vec3 color;
  varying vec3 vL; varying vec3 vShade;
  void main() { vL = position; vShade = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
// Grass tiled in metres (two scales to hide the repeat), two diagonal sunlit wind bands rolling over it,
// soft contact shadow under the arch, and far away exactly the painting's colour in that direction.
const MEADOW_FRAG = `
  uniform sampler2D map; uniform sampler2D skyMap; uniform float uReady; uniform float uSkyReady;
  uniform float uYaw; uniform float uIntensity;
  uniform vec3 uE; uniform float uTile; uniform vec2 uBlend; uniform float uT;
  uniform vec3 uGrade; uniform vec3 uLift; uniform vec3 uFlash; uniform vec3 uBase; uniform vec3 uFog;
  uniform vec4 uShadowA; uniform vec4 uShadowB; uniform vec4 uShadowC;
  varying vec3 vL; varying vec3 vShade;
  float blob(vec2 p, vec4 s) { vec2 d = (p - s.xy) / s.zw; return exp(-dot(d, d)); }
  ${PANO_GLSL}
  void main() {
    vec2 p = vL.xz;
    vec3 g1 = texture2D(map, p / uTile).rgb;
    vec3 g2 = texture2D(map, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / (uTile * 3.7)).rgb;
    vec3 grass = mix(g1, g2, 0.38);
    grass = mix(uBase, grass, uReady);
    // wind: two soft bands sweeping diagonally, brighter golden-green where they pass
    // one breeze (BREEZE_DIR, the same way the pollen drifts): two sunlit bands rolling with it ...
    float b1 = smoothstep(0.5, 1.0, sin(dot(p, vec2(0.66, 0.42)) - uT * 0.85));
    float b2 = smoothstep(0.62, 1.0, sin(dot(p, vec2(0.48, 0.71)) * 0.8 - uT * 1.25 + 1.7));
    float wind = b1 * 0.65 + b2 * 0.45;
    grass = mix(grass, grass * vec3(1.24, 1.22, 0.84) + vec3(0.045, 0.045, 0.0), wind * 0.6);
    // ... and broad soft cloud shadows gliding the same way, slower (sky-high clouds)
    vec2 q = p - vec2(0.84, 0.54) * uT * 0.55;
    float cl = sin(q.x * 0.21 + 0.4) * sin(q.y * 0.17 + 1.3) + 0.55 * sin(q.x * 0.37 + q.y * 0.11 + 2.1);
    grass *= 1.0 - 0.3 * smoothstep(0.25, 0.95, cl);
    // contact shadow: two arch feet + the arch's soft footprint
    float sh = blob(p, uShadowA) + blob(p, uShadowB) + 0.6 * blob(p, uShadowC);
    grass *= 1.0 - 0.5 * min(1.0, sh);
    grass *= vShade;
    // far: the panorama's own colour in this view direction (same lookup as the sky sphere)
    vec3 d = vL - uE;
    float hd = length(d.xz);
    vec3 paint = pano(skyMap, d, uYaw) * uIntensity;
    vec3 far = mix(uFog, paint, uSkyReady);
    float k = smoothstep(uBlend.x, uBlend.y, hd);
    vec3 col = mix(grass, far, k);
    col = col * uGrade + uLift + uFlash * 0.1;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ---------------------------------------------------------------- world

export function createWorldDiorama({
  PW,
  PH,
  parent,
  deckY,
  framing = null,
  clipMat,
  renderer = null,
  useDepthWindow = false,
}) {
  const root = new Group();
  parent.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
  const regT = t => { if (t) ownedTexs.push(t); return t; };

  const orderSky = useDepthWindow ? 2 : -16;
  const orderArc = useDepthWindow ? 2 : -15;
  const orderGround = useDepthWindow ? 3 : -12;
  const orderMotes = useDepthWindow ? 7 : 3;
  const orderBirds = useDepthWindow ? 4 : -7;

  const frame = framing ?? frameWorld({ PH, slingY: deckY + 0.14 });
  const groundY = frame.meadowY;
  const E = new Vector3(frame.eye.x, frame.eye.y, frame.eye.z); // follows the eye every frame (setEye)

  // Dev overrides for Quest tests (?ground=1 &yaw=0.1 &bright=1.1 &blend=5,16); the config stays the default.
  const dev = readDevParams();

  // Shared uniforms (one object per value so a world swap is a few setHex() calls)
  const U = {
    zenith: { value: new Color() },
    mid: { value: new Color() },
    fog: { value: new Color() },
    ground: { value: new Color(0x9aae5a) },
    grade: { value: new Color(1, 1, 1) },
    lift: { value: new Color(0, 0, 0) },
    flash: { value: new Color(0, 0, 0) },
    T: { value: 0 },
    ready: { value: 0 },      // meadow grass texture loaded
    skyReady: { value: 0 },   // panorama loaded
    yaw: { value: 0 },
    intensity: { value: 1 },
    skyMap: { value: null },
    groundMap: { value: null },
  };

  // ---- 360 panorama sphere (centred on the eye every frame = infinitely far) ----
  const skyGeo = regG(new SphereGeometry(30, 48, 24));
  const skyUniforms = {
    map: U.skyMap, uReady: U.skyReady, uYaw: U.yaw, uIntensity: U.intensity,
    uZenith: U.zenith, uMid: U.mid, uFog: U.fog, uGround: U.ground,
    uGrade: U.grade, uLift: U.lift, uFlash: U.flash,
  };
  const skyMat = clipMat(regM(new ShaderMaterial({
    uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    side: BackSide, depthWrite: false, depthTest: true,
  })));
  const sky = new Mesh(skyGeo, skyMat);
  sky.position.copy(E);
  sky.renderOrder = orderSky;
  sky.frustumCulled = false;
  root.add(sky);

  // ---- 3D meadow (Mode B) + the knoll under the arch (always) ----
  const meadowGeo = regG(createMeadowGeometry(groundY, frame.moundH));
  const meadowIndexCount = (MEADOW_NX * MEADOW_NZ) * 6; // the knoll's triangles follow the meadow's
  const shadowA = new Vector4(0, 0, 0.3, 0.3);
  const shadowB = new Vector4(0, 0, 0.3, 0.3);
  const shadowC = new Vector4(0, FORTRESS_Z, 1.0, 0.55);
  const blend = new Vector2(frame.blendNear, frame.blendFar);
  const meadowUniforms = {
    map: U.groundMap, skyMap: U.skyMap, uReady: U.ready, uSkyReady: U.skyReady, uYaw: U.yaw, uIntensity: U.intensity,
    uE: { value: E }, uTile: { value: MEADOW.tile }, uBlend: { value: blend }, uT: U.T,
    uGrade: U.grade, uLift: U.lift, uFlash: U.flash, uBase: U.ground, uFog: U.fog,
    uShadowA: { value: shadowA }, uShadowB: { value: shadowB }, uShadowC: { value: shadowC },
  };
  const meadowMat = clipMat(regM(new ShaderMaterial({
    uniforms: meadowUniforms, vertexShader: MEADOW_VERT, fragmentShader: MEADOW_FRAG,
  })));
  const meadow = new Mesh(meadowGeo, meadowMat);
  meadow.renderOrder = orderGround;
  meadow.frustumCulled = false;
  root.add(meadow);
  let groundOn = true;
  /** Mode A (false): only the knoll is drawn, the panorama's painted ground shows. Mode B (true): full meadow. */
  function setGround(on) {
    groundOn = !!on;
    const total = meadowGeo.index.count;
    if (groundOn) meadowGeo.setDrawRange(0, total);
    else meadowGeo.setDrawRange(meadowIndexCount, Math.max(0, total - meadowIndexCount));
    meadow.visible = groundOn || total > meadowIndexCount;
    if (envGround) envGround.visible = groundOn;
  }

  /** diorama.js tells us where the arch's feet stand once the model is fitted. */
  function setArchFootprint(feet) {
    if (feet?.left) shadowA.set(feet.left.x, feet.left.z, feet.left.rx, feet.left.rz);
    if (feet?.right) shadowB.set(feet.right.x, feet.right.z, feet.right.rx, feet.right.rz);
    if (feet?.whole) shadowC.set(feet.whole.x, feet.whole.z, feet.whole.rx, feet.whole.rz);
  }
  setArchFootprint({
    left: { x: -0.85, z: FORTRESS_Z, rx: 0.42, rz: 0.42 },
    right: { x: 0.85, z: FORTRESS_Z, rx: 0.42, rz: 0.42 },
  });

  // ---- Images (each loads once, kept until the game closes) ----
  const loader = new TextureLoader();
  const images = new Map(); // url -> { tex, loaded }
  let wantSky = null;
  let wantGround = null;
  function loadImage(url, isSky) {
    if (!url || typeof document === 'undefined') return null;
    let entry = images.get(url);
    if (entry) return entry;
    entry = { tex: null, loaded: false };
    images.set(url, entry);
    const tex = regT(loader.load(url, () => { entry.loaded = true; showImages(); }));
    tex.colorSpace = SRGBColorSpace;
    if (isSky) {
      // no mipmaps: the atan seam can't draw a line, and Quest magnifies the panorama anyway
      tex.generateMipmaps = false;
      tex.minFilter = LinearFilter;
      tex.magFilter = LinearFilter;
      tex.wrapS = RepeatWrapping;
      tex.wrapT = ClampToEdgeWrapping;
    } else {
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.anisotropy = 4;
    }
    entry.tex = tex;
    return entry;
  }
  function showImages() {
    const s = wantSky && images.get(wantSky);
    const g = wantGround && images.get(wantGround);
    const skyWas = U.skyReady.value;
    U.skyMap.value = s?.loaded ? s.tex : null;
    U.skyReady.value = s?.loaded ? 1 : 0;
    U.groundMap.value = g?.loaded ? g.tex : null;
    U.ready.value = g?.loaded ? 1 : 0;
    if (U.skyReady.value !== skyWas) rebuildEnvironment();
  }

  // ---- Motes ----
  const MOTE_COUNT = 34;
  const pollenTex = regT(createPollenSpriteTexture());
  const moteGeo = regG(new PlaneGeometry(0.028, 0.028));
  const moteUniforms = { uMap: { value: pollenTex }, uColor: { value: new Color(0xfff4cf) } };
  const moteMat = clipMat(regM(new ShaderMaterial({
    uniforms: moteUniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        gl_FragColor = vec4(uColor * t.rgb, t.a * 0.78);
      }
    `,
  })));
  const motesMesh = new InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  motesMesh.frustumCulled = false;
  motesMesh.renderOrder = orderMotes;
  root.add(motesMesh);
  const moteSeeds = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    const nearFortress = i < 10;
    const z = nearFortress ? -0.85 - ((i * 0.21) % 0.95) : -2.10 - ((i * 0.47) % 2.40);
    moteSeeds.push({
      bx: (((i * 0.6180339) % 1) - 0.5) * Math.max(2.6, PW * 1.85),
      by: deckY + 0.14 + (((i * 0.4142135) % 1) * (PH * 1.25)),
      bz: z,
      driftX: 0.048 + (i % 5) * 0.012,
      bobAmp: 0.04 + (i % 4) * 0.018,
      phase: i * 1.73,
      size: 0.65 + (i % 5) * 0.24,
    });
  }

  // ---- Birds startled by big blasts ----
  const BIRD_COUNT = 5;   // startled by big blasts, near the fortress
  const GLIDE_COUNT = 4;  // always there: small, far over the hills, slow wide arcs
  const birdGeo = regG(createBirdSilhouetteGeometry());
  const birdMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uColor: { value: new Color(0x3a4050) }, uOpacity: { value: 0.85 } },
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    vertexShader: `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() { gl_FragColor = vec4(uColor, uOpacity); }
    `,
  })));
  const birdsMesh = new InstancedMesh(birdGeo, birdMat, BIRD_COUNT + GLIDE_COUNT);
  birdsMesh.frustumCulled = false;
  birdsMesh.renderOrder = orderBirds;
  root.add(birdsMesh);
  _mat4.makeScale(0, 0, 0);
  for (let i = 0; i < BIRD_COUNT; i++) birdsMesh.setMatrixAt(i, _mat4); // startled birds hidden until a blast
  let birdsActive = false;
  const birds = [];
  for (let i = 0; i < BIRD_COUNT; i++) {
    birds.push({
      active: false, age: 0, life: 2.8, x: -2.2, y: deckY + 0.55, z: -5.80,
      vx: 0.85, vy: 0.45, flapPhase: i * 1.35, flapFreq: 13.5 + i * 1.4, scale: 0.85 + (i % 3) * 0.22,
    });
  }
  // gliders: centre, radius, height angle above the painted hill line, speed (rad/s), phase
  const gliders = [];
  for (let i = 0; i < GLIDE_COUNT; i++) {
    const z = -8 - i * 0.7; // in front of the nearest painted layer (12 m)
    const dist = E.z - z;
    gliders.push({
      cx: (i - 1.5) * 2.6, cz: z, r: 2.2 + (i % 2) * 1.4,
      y: E.y + dist * Math.tan(0.05 + (i % 3) * 0.04), // just over the panorama's horizon (eye level)
      speed: (0.06 + i * 0.012) * (i % 2 ? -1 : 1), phase: i * 1.9, scale: 2.4 + (i % 2) * 0.5,
    });
  }


  // ---- PMREM environment: the panorama (+ meadow colour in Mode B), rendered once per world ----
  const envScene = new Scene();
  const envSky = new Mesh(skyGeo, regM(new ShaderMaterial({
    uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: BackSide, depthWrite: false,
  })));
  envSky.renderOrder = 0;
  const envGroundMat = regM(new MeshBasicMaterial({ color: 0x8fa04c }));
  const envGround = new Mesh(regG(new CircleGeometry(25, 16)), envGroundMat);
  envGround.rotation.x = -Math.PI / 2;
  envGround.position.y = Math.min(-0.3, groundY - E.y);
  envGround.renderOrder = 2;
  envScene.add(envSky, envGround);
  let pmrem = null;
  let envTarget = null;
  const envListeners = [];
  function rebuildEnvironment() {
    if (!renderer) return;
    try {
      envGroundMat.color.copy(U.ground.value).multiply(U.grade.value);
      if (!pmrem) pmrem = new PMREMGenerator(renderer);
      const next = pmrem.fromScene(envScene, 0.02, 0.1, 100, { size: 64 });
      const old = envTarget;
      envTarget = next;
      for (let i = 0; i < envListeners.length; i++) envListeners[i](next.texture);
      if (old) old.dispose();
    } catch (err) {
      console.warn('Slingshot Smash: sky environment map skipped', err);
    }
  }
  function onEnvironment(fn) {
    envListeners.push(fn);
    if (envTarget) fn(envTarget.texture);
  }

  // ---- Blast flashes (sky, painting and meadow pick up a warm wash) ----
  const flashState = [
    { r: 0, g: 0, b: 0, intensity: 0 },
    { r: 0, g: 0, b: 0, intensity: 0 },
  ];
  let flashCursor = 0;
  let gustStrength = 0;

  function setProjectileLight() { /* kept for the game's API; the painted world needs nothing per shot */ }
  function clearProjectileLight() {}

  function triggerBounceFlash(x, y, z, colorHex = 0xff9a36, intensity = 2.4) {
    const f = flashState[flashCursor];
    flashCursor = (flashCursor + 1) % 2;
    _tmpCol.setHex(colorHex);
    f.r = _tmpCol.r; f.g = _tmpCol.g; f.b = _tmpCol.b;
    f.intensity = Math.max(f.intensity, intensity);
  }

  function triggerImpactGust(strength = 0.85) {
    const s = Math.max(0.25, Math.min(1.0, Number(strength) || 0.8));
    gustStrength = Math.max(gustStrength, s);
    let anyActive = false;
    for (let i = 0; i < BIRD_COUNT; i++) {
      const b = birds[i];
      if (b.active && b.age < 0.7) { anyActive = true; continue; }
      b.active = true;
      b.age = -i * 0.08;
      b.life = 2.6 + (i % 3) * 0.35;
      b.x = -2.10 - (i * 0.22) + (Math.random() - 0.5) * 0.16;
      b.y = deckY + 0.52 + (i % 3) * 0.14;
      b.z = -5.60 - (i % 3) * 0.24;
      b.vx = 0.88 + (i % 3) * 0.18 + Math.random() * 0.14;
      b.vy = 0.52 + (i % 2) * 0.14 + Math.random() * 0.10;
      b.flapPhase = i * 1.4;
      anyActive = true;
    }
    birdsActive = anyActive;
  }

  // ---- World switching: uniforms only (+ the art pack once) ----
  let activeWorld = WORLD_CATALOG[0];
  const worldListeners = [];
  let activeEnv = null;
  function applyWorldDef(def) {
    U.zenith.value.setHex(def.sky.zenith);
    U.mid.value.setHex(def.sky.mid);
    U.fog.value.setHex(def.sky.fog);
    U.grade.value.setHex(def.grade);
    U.lift.value.setHex(def.lift);
    moteUniforms.uColor.value.setHex(def.particleColor ?? 0xfff4cf);
    for (let i = 0; i < worldListeners.length; i++) worldListeners[i](def);
    applyEnvironment(environmentFor(def));
  }
  /** One environment from the config (plus the dev overrides): panorama, yaw, brightness, ground mode. */
  function applyEnvironment(env) {
    activeEnv = env;
    U.yaw.value = dev.yaw ?? env.yaw ?? 0;
    U.intensity.value = dev.bright ?? env.intensity ?? 1;
    U.ground.value.setHex(env.groundColor ?? 0x8fae4a);
    const bl = dev.blend ?? (env.blend ? [env.blend.near, env.blend.far] : null);
    if (bl) blend.set(bl[0], Math.max(bl[0] + 0.5, bl[1]));
    else blend.set(frame.blendNear, frame.blendFar);
    setGround(dev.ground ?? !!env.ground);
    wantSky = skyUrl(env.sky);
    wantGround = groundUrl(activeWorld.pack ?? 'meadow', env.groundTexture ?? 'ground_seamless');
    loadImage(wantSky, true);
    loadImage(wantGround, false);
    showImages();
    rebuildEnvironment();
  }
  applyWorldDef(activeWorld);

  function setWorld(worldId) {
    const target = WORLD_CATALOG.find(w => w.id === worldId);
    if (!target) return false;
    if (target !== activeWorld) {
      activeWorld = target;
      applyWorldDef(target);
    }
    return true;
  }
  function onWorldChange(fn) {
    worldListeners.push(fn);
    fn(activeWorld);
  }

  function applyMood() { /* the palette comes from the world's colour grade */ }

  /** Wall-local eye position: the panorama sphere stays centred on it (no allocation). */
  function setEye(p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return;
    E.set(p.x, p.y, p.z);
    sky.position.copy(E);
  }
  /** Dev / tuning: change the live environment without editing the config. */
  function tuneEnvironment(opts = {}) {
    if (opts.ground !== undefined) dev.ground = !!opts.ground;
    if (opts.yaw !== undefined) dev.yaw = Number(opts.yaw) || 0;
    if (opts.bright !== undefined) dev.bright = Math.max(0.2, Math.min(3, Number(opts.bright) || 1));
    if (Array.isArray(opts.blend)) dev.blend = opts.blend.map(Number);
    applyEnvironment(activeEnv);
    return { id: activeEnv.id, ground: groundOn, yaw: U.yaw.value, bright: U.intensity.value, blend: [blend.x, blend.y] };
  }

  // ---- Per-frame (no allocations) ----
  function update(dt, time) {
    if (gustStrength > 0) gustStrength = Math.max(0, gustStrength - dt / 0.8);
    const gustPulse = gustStrength * gustStrength;
    U.T.value = time + gustPulse * 0.6;

    const decay = Math.exp(-dt * 4.6);
    let fr = 0; let fg = 0; let fb = 0;
    for (let i = 0; i < 2; i++) {
      const f = flashState[i];
      if (f.intensity > 0.003) f.intensity *= decay; else f.intensity = 0;
      fr += f.r * f.intensity; fg += f.g * f.intensity; fb += f.b * f.intensity;
    }
    U.flash.value.setRGB(fr * 0.18, fg * 0.18, fb * 0.18);

    // motes
    const mode = activeWorld.theme.particleStyle;
    const spanX = Math.max(2.6, PW * 1.85);
    const halfSpanX = spanX * 0.5;
    const spanY = PH * 1.35;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const m = moteSeeds[i];
      let rawX = m.bx + time * m.driftX + gustPulse * 0.24;
      let y = m.by + Math.sin(time * 0.65 + m.phase) * m.bobAmp;
      let pulse = m.size * (0.82 + 0.26 * Math.sin(time * 1.9 + m.phase));
      if (mode === 'snow') {
        rawX = m.bx + Math.sin(time * 0.9 + m.phase) * 0.16;
        const fall = ((m.by - deckY - time * (0.09 + (i % 4) * 0.02)) % spanY + spanY) % spanY;
        y = deckY + 0.06 + fall;
      } else if (mode === 'fireflies') {
        rawX = m.bx + Math.sin(time * 0.45 + m.phase) * 0.24;
        const rise = ((m.by - deckY + time * (0.07 + (i % 3) * 0.02)) % spanY + spanY) % spanY;
        y = deckY + 0.08 + rise;
        pulse = m.size * (0.5 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.6 + m.phase * 2), 2));
      } else if (mode === 'dust') {
        rawX = m.bx + time * (m.driftX * 1.5) + gustPulse * 0.34;
        y = m.by + Math.sin(time * 0.4 + m.phase) * m.bobAmp * 1.6;
        pulse = m.size * 0.8;
      }
      const wrappedX = ((((rawX + halfSpanX) % spanX) + spanX) % spanX) - halfSpanX;
      const z = m.bz + Math.sin(time * 0.40 + m.phase * 0.7) * 0.04 + wrappedX * 0.08;
      _pos.set(wrappedX, y, z);
      _quat.identity();
      _scale.set(pulse, pulse, 1);
      _mat4.compose(_pos, _quat, _scale);
      motesMesh.setMatrixAt(i, _mat4);
    }
    motesMesh.instanceMatrix.needsUpdate = true;

    // birds
    // distant gliders: lazy circles, wings mostly still, a few slow flaps now and then
    for (let i = 0; i < GLIDE_COUNT; i++) {
      const g = gliders[i];
      const a = g.phase + time * g.speed;
      _pos.set(g.cx + Math.cos(a) * g.r, g.y + Math.sin(time * 0.31 + g.phase) * 0.25, g.cz + Math.sin(a) * g.r * 0.35);
      _euler.set(0, 0, Math.cos(a) * 0.18 * Math.sign(g.speed));
      _quat.setFromEuler(_euler);
      const flapping = Math.sin(time * 0.23 + g.phase * 2.1) > 0.82;
      const flapY = flapping ? 0.5 + Math.abs(Math.sin(time * 7.5 + g.phase)) * 0.8 : 0.72;
      _scale.set(g.scale, g.scale * flapY, 1);
      _mat4.compose(_pos, _quat, _scale);
      birdsMesh.setMatrixAt(BIRD_COUNT + i, _mat4);
    }
    birdsMesh.instanceMatrix.needsUpdate = true;
    if (birdsActive) {
      let aliveCount = 0;
      for (let i = 0; i < BIRD_COUNT; i++) {
        const b = birds[i];
        if (b.active) b.age += dt;
        if (b.active && b.age >= b.life) b.active = false;
        if (!b.active || b.age < 0) {
          if (b.active) aliveCount++;
          _pos.set(b.x, b.active ? b.y : -10, b.z); _quat.identity(); _scale.set(0.0001, 0.0001, 0.0001);
          _mat4.compose(_pos, _quat, _scale);
          birdsMesh.setMatrixAt(i, _mat4);
          continue;
        }
        aliveCount++;
        const progress = b.age / b.life;
        b.x += b.vx * dt;
        b.y += (b.vy + Math.sin(b.age * 3.2 + b.flapPhase) * 0.10) * dt;
        const flapY = 0.45 + Math.abs(Math.sin(b.age * b.flapFreq + b.flapPhase)) * 0.95;
        const fade = progress > 0.72 ? Math.max(0.001, (1 - progress) / 0.28) : 1.0;
        const sc = b.scale * fade;
        _pos.set(b.x, b.y, b.z);
        _euler.set(0, 0, -0.14 + Math.sin(b.age * 4.5 + b.flapPhase) * 0.12);
        _quat.setFromEuler(_euler);
        _scale.set(sc, sc * flapY, 1);
        _mat4.compose(_pos, _quat, _scale);
        birdsMesh.setMatrixAt(i, _mat4);
      }
      birdsMesh.instanceMatrix.needsUpdate = true;
      if (aliveCount === 0) birdsActive = false;
    }
  }


  function dispose() {
    root.removeFromParent();
    motesMesh.dispose();
    birdsMesh.dispose();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
    if (envTarget) envTarget.dispose();
    envTarget = null;
    if (pmrem) pmrem.dispose();
    pmrem = null;
    envListeners.length = 0;
    worldListeners.length = 0;
    images.clear();
  }

  const triCount = Math.round(skyGeo.index.count / 3 + meadowGeo.index.count / 3);

  return {
    root,
    worldIds: WORLD_CATALOG.map(w => w.id),
    triCount,
    groundY,
    framing: frame,
    get activeWorldId() { return activeWorld.id; },
    get activeWorldDef() { return activeWorld; },
    get activeTheme() { return activeWorld.theme; },
    get envMap() { return envTarget?.texture ?? null; },
    get artReady() { return U.skyReady.value === 1 && U.ready.value === 1; },
    get environment() { return { id: activeEnv?.id, ground: groundOn, yaw: U.yaw.value, bright: U.intensity.value, blend: [blend.x, blend.y], skyReady: U.skyReady.value === 1 }; },
    get gustStrength() { return gustStrength; },
    get birdsActive() { return birdsActive; },
    setWorld,
    setEye,
    tuneEnvironment,
    onWorldChange,
    onEnvironment,
    setArchFootprint,
    applyMood,
    setProjectileLight,
    clearProjectileLight,
    triggerBounceFlash,
    triggerImpactGust,
    update,
    dispose,
  };
}
