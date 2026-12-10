// Slingshot Smash meadow world: a hand-painted sky + hills cyclorama far behind, merged with a real
// 3D wind-rippled meadow under the fortress (Beach Catch recipe, docs/DEPTH-WINDOW.md). Everything is
// drawn only inside the game's own portal stencil (see diorama.js).
//   1 draw call  sky dome      (gradient fallback beyond the painting's edges, blast wash)
//   3 draw calls painted layers (L0 sky / L1 mountains+hills / L2 flanking trees, 16:9, fitted to the window
//                               like Beach Catch, at 19 / 14.5 / 12 m: parallax when leaning)
//   1 draw call  meadow + knoll (ground_seamless.webp tiled in metres on the real room floor, wind bands, drifting cloud shadows,
//                               arch contact shadow, the grassy knoll under the arch merged in; far away
//                               the painting's own colour looked up along the view ray, so there is no seam)
//   1 draw call  motes         (pollen / dust / fireflies / snow / stardust)
//   1 draw call  birds         (4 tiny gliders far over the hills; startled birds join after a blast)
// The painting stays still (animated paintings looked fake to Kas in Beach Catch); life is on the
// 3D meadow. A small PMREM environment is rendered from the sky + painting + meadow once per world.
// World swaps change uniforms only (no shader compiles); a new art pack loads its 2 images once.
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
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
  LAYERS,
  paintingArc,
  worldTheme,
} from './world-config.js';

// Art packs: assets/worlds/<pack>/{L0_sky,L1_mountains_hills,L2_flanking_trees,ground_seamless}.webp (Vite hashes the urls;
// the images download only when a world using that pack is shown).
const ART_URLS = import.meta.glob('./assets/worlds/*/{L0_sky,L1_mountains_hills,L2_flanking_trees,ground_seamless}.webp', { eager: true, query: '?url', import: 'default' });
const PACK_FILES = [...LAYERS.map(l => l.file), 'ground_seamless'];
function packUrl(pack, file) {
  return ART_URLS[`./assets/worlds/${pack}/${file}.webp`] ?? ART_URLS[`./assets/worlds/meadow/${file}.webp`];
}

export const WORLD_CATALOG = Object.freeze(WORLD_DEFS.map(def => Object.freeze({ ...def, theme: worldTheme(def) })));

const _mat4 = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _tmpCol = new Color();

// ---------------------------------------------------------------- geometry

/** Open cylinder arc around E: radius R, half-angle hA (0 = straight ahead), view angles [v0, v1] linear in v. */
export function createArcGeometry(E, R, hA, v0, v1, NX = 40, NY = 12) {
  const pos = []; const uv = []; const idx = [];
  for (let j = 0; j <= NY; j++) {
    const v = j / NY; const th = v0 + (v1 - v0) * v;
    for (let i = 0; i <= NX; i++) {
      const u = i / NX; const ph = -hA + 2 * hA * u;
      pos.push(E.x + R * Math.sin(ph), E.y + R * Math.tan(th), E.z - R * Math.cos(ph));
      uv.push(u, v);
    }
  }
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i; const b = a + 1; const c = a + NX + 1; const d = c + 1;
      idx.push(a, d, b, a, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/**
 * Meadow grid on the room floor (rows packed densely near the fortress, sparser far away; CPU height from
 * meadowHeight()) with the grassy knoll under the arch merged into the same mesh when moundH > 0.
 * Vertex colour: 1 on the open meadow; on the knoll, shade under the arch and earthier steep slopes.
 */
export function createMeadowGeometry(groundY, moundH = 0, NX = 44, NZ = 44) {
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

const DOME_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const DOME_FRAG = `
  uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uFog; uniform vec3 uGround;
  uniform vec3 uGrade; uniform vec3 uLift; uniform vec3 uFlash;
  varying vec3 vDir;
  void main() {
    float h = normalize(vDir).y;
    vec3 col = mix(uGround, uFog, smoothstep(-0.12, -0.01, h));
    col = mix(col, uMid, smoothstep(0.0, 0.3, h));
    col = mix(col, uZenith, smoothstep(0.3, 0.85, h));
    col = col * uGrade + uLift + uFlash * 0.25;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ARC_VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
// One painted layer (alpha from the texture). Sides and top fade into the dome; a warm sunlit glow.
const ARC_FRAG = `
  uniform sampler2D map; uniform vec3 uGrade; uniform vec3 uLift; uniform vec3 uFlash; uniform float uReady;
  uniform vec3 uWarm;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(map, vUv);
    vec3 c = tex.rgb;
    vec2 w = vUv - vec2(0.86, 0.94);
    c += uWarm * exp(-dot(w, w) * 9.0) * 0.16;
    c = c * uGrade + uLift + uFlash * (0.08 + 0.2 * vUv.y);
    float ef = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x) * smoothstep(1.0, 0.96, vUv.y);
    gl_FragColor = vec4(c, tex.a * ef * uReady);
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
  uniform sampler2D map; uniform sampler2D skyMap; uniform sampler2D hillMap; uniform sampler2D treeMap; uniform float uReady;
  uniform float uTreeWiden;
  uniform vec3 uE; uniform vec3 uSky; uniform float uTile; uniform vec2 uBlend; uniform float uT;
  uniform vec3 uGrade; uniform vec3 uLift; uniform vec3 uFlash; uniform vec3 uBase; uniform vec3 uFog;
  uniform vec4 uShadowA; uniform vec4 uShadowB; uniform vec4 uShadowC;
  varying vec3 vL; varying vec3 vShade;
  float blob(vec2 p, vec4 s) { vec2 d = (p - s.xy) / s.zw; return exp(-dot(d, d)); }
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
    // far: the painting's own colour in this view direction (same mapping as the arc)
    vec3 d = vL - uE;
    float hd = length(d.xz);
    float ph = atan(d.x, -d.z); float th = atan(d.y, hd);
    float sv = clamp((th - uSky.y) / (uSky.z - uSky.y), 0.002, 0.998);
    vec2 suv = vec2(clamp((ph + uSky.x) / (2.0 * uSky.x), 0.002, 0.998), sv);
    vec3 paint = texture2D(skyMap, suv).rgb;
    vec4 hill = texture2D(hillMap, suv); paint = mix(paint, hill.rgb, hill.a);
    float tw = uSky.x * uTreeWiden;
    vec4 tree = texture2D(treeMap, vec2(clamp((ph + tw) / (2.0 * tw), 0.002, 0.998), sv)); paint = mix(paint, tree.rgb, tree.a);
    vec3 far = mix(uFog, paint, uReady);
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
  const arc = paintingArc(frame.horizonAngle, undefined, frame.win);
  const E = new Vector3(frame.eye.x, frame.eye.y, frame.eye.z);

  // Shared uniforms (one object per value so a world swap is a few setHex() calls)
  const U = {
    zenith: { value: new Color() },
    mid: { value: new Color() },
    fog: { value: new Color() },
    ground: { value: new Color(0x9aae5a) },
    grade: { value: new Color(1, 1, 1) },
    lift: { value: new Color(0, 0, 0) },
    flash: { value: new Color(0, 0, 0) },
    warm: { value: new Color(0xfff0cc) },
    T: { value: 0 },
    ready: { value: 0 },
    skyMap: { value: null },
    hillMap: { value: null },
    treeMap: { value: null },
    groundMap: { value: null },
  };

  // ---- Sky dome (fallback past the painting's edges) ----
  const domeGeo = regG(new SphereGeometry(30, 24, 12));
  const domeUniforms = {
    uZenith: U.zenith, uMid: U.mid, uFog: U.fog, uGround: U.ground,
    uGrade: U.grade, uLift: U.lift, uFlash: U.flash,
  };
  const domeMat = clipMat(regM(new ShaderMaterial({
    uniforms: domeUniforms, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG,
    side: BackSide, depthWrite: false, depthTest: true,
  })));
  const dome = new Mesh(domeGeo, domeMat);
  dome.position.copy(E);
  dome.renderOrder = orderSky;
  dome.frustumCulled = false;
  root.add(dome);

  // ---- Painted layers: sky (19 m), mountains + hills (14.5 m), flanking trees (12 m), back to front ----
  const layerMaps = { sky: U.skyMap, hills: U.hillMap, trees: U.treeMap };
  const arcGeos = [];
  let arcUniforms = null;
  LAYERS.forEach((layer, li) => {
    const geo = regG(createArcGeometry(E, layer.R, arc.hA * layer.widen, arc.v0, arc.v1));
    arcGeos.push(geo);
    const uniforms = {
      map: layerMaps[layer.id], uGrade: U.grade, uLift: U.lift, uFlash: U.flash, uReady: U.ready, uWarm: U.warm,
    };
    if (!arcUniforms) arcUniforms = uniforms;
    const mat = clipMat(regM(new ShaderMaterial({
      uniforms, vertexShader: ARC_VERT, fragmentShader: ARC_FRAG,
      side: DoubleSide, transparent: true, depthWrite: false, depthTest: true,
    })));
    const mesh = new Mesh(geo, mat);
    mesh.renderOrder = orderArc + li * 0.1;
    mesh.frustumCulled = false;
    root.add(mesh);
  });

  // ---- 3D meadow ----
  const meadowGeo = regG(createMeadowGeometry(groundY, frame.moundH));
  const shadowA = new Vector4(0, 0, 0.3, 0.3);
  const shadowB = new Vector4(0, 0, 0.3, 0.3);
  const shadowC = new Vector4(0, FORTRESS_Z, 1.0, 0.55);
  const meadowUniforms = {
    map: U.groundMap, skyMap: U.skyMap, hillMap: U.hillMap, treeMap: U.treeMap, uReady: U.ready,
    uTreeWiden: { value: LAYERS[2].widen },
    uE: { value: E }, uSky: { value: new Vector3(arc.hA, arc.v0, arc.v1) },
    uTile: { value: MEADOW.tile }, uBlend: { value: new Vector2(frame.blendNear, frame.blendFar) }, uT: U.T,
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

  // ---- Art packs (load once each) ----
  const loader = new TextureLoader();
  const packs = new Map();
  let activePack = null;
  function loadPack(pack) {
    if (packs.has(pack)) return packs.get(pack);
    const entry = { tex: {}, ready: 0 };
    packs.set(pack, entry);
    if (typeof document === 'undefined' || PACK_FILES.some(f => !packUrl(pack, f))) return entry;
    const done = () => {
      entry.ready++;
      if (entry.ready === PACK_FILES.length && activePack === pack) showPack(pack);
    };
    for (const f of PACK_FILES) {
      const t = regT(loader.load(packUrl(pack, f), done));
      t.colorSpace = SRGBColorSpace;
      if (f === 'ground_seamless') {
        t.wrapS = RepeatWrapping;
        t.wrapT = RepeatWrapping;
        t.anisotropy = 4;
      } else {
        t.wrapS = ClampToEdgeWrapping;
        t.wrapT = ClampToEdgeWrapping;
      }
      entry.tex[f] = t;
    }
    return entry;
  }
  function showPack(pack) {
    const entry = packs.get(pack);
    if (!entry || entry.ready < PACK_FILES.length) { U.ready.value = 0; return; }
    U.skyMap.value = entry.tex[LAYERS[0].file];
    U.hillMap.value = entry.tex[LAYERS[1].file];
    U.treeMap.value = entry.tex[LAYERS[2].file];
    U.groundMap.value = entry.tex.ground_seamless;
    U.ready.value = 1;
    rebuildEnvironment();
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
      y: E.y + dist * Math.tan(arc.horizonAngle + 0.13 + (i % 3) * 0.045),
      speed: (0.06 + i * 0.012) * (i % 2 ? -1 : 1), phase: i * 1.9, scale: 2.4 + (i % 2) * 0.5,
    });
  }


  // ---- PMREM environment: dome + painting + meadow colour, rendered once per world ----
  const envScene = new Scene();
  const envDome = new Mesh(domeGeo, regM(new ShaderMaterial({
    uniforms: domeUniforms, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: BackSide, depthWrite: false,
  })));
  envDome.renderOrder = 0;
  const envArcGeo = regG(createArcGeometry({ x: 0, y: 0, z: 0 }, 17, arc.hA, arc.v0, arc.v1, 24, 6));
  const envArc = new Mesh(envArcGeo, regM(new ShaderMaterial({
    uniforms: arcUniforms, vertexShader: ARC_VERT, fragmentShader: ARC_FRAG,
    side: DoubleSide, transparent: true, depthWrite: false,
  })));
  envArc.renderOrder = 1;
  const envGroundMat = regM(new MeshBasicMaterial({ color: 0x8fa04c }));
  const envGround = new Mesh(regG(new CircleGeometry(40, 16)), envGroundMat);
  envGround.rotation.x = -Math.PI / 2;
  envGround.position.y = Math.min(-0.3, groundY - E.y);
  envGround.renderOrder = 2;
  envScene.add(envDome, envArc, envGround);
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
  function applyWorldDef(def) {
    U.zenith.value.setHex(def.sky.zenith);
    U.mid.value.setHex(def.sky.mid);
    U.fog.value.setHex(def.sky.fog);
    U.grade.value.setHex(def.grade);
    U.lift.value.setHex(def.lift);
    U.warm.value.setHex(def.sunColor);
    moteUniforms.uColor.value.setHex(def.particleColor ?? 0xfff4cf);
    for (let i = 0; i < worldListeners.length; i++) worldListeners[i](def);
    activePack = def.pack;
    loadPack(def.pack);
    showPack(def.pack);
    if (U.ready.value === 0) rebuildEnvironment(); // dome-only env until the images arrive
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
    packs.clear();
  }

  const triCount = Math.round(domeGeo.index.count / 3 + arcGeos.reduce((n, g) => n + g.index.count / 3, 0) + meadowGeo.index.count / 3);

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
    get artReady() { return U.ready.value === 1; },
    get gustStrength() { return gustStrength; },
    get birdsActive() { return birdsActive; },
    setWorld,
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
