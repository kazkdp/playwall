// Slingshot Smash world behind the wall (Kas 2026-12-10: no painted backgrounds; a dark, massive depth
// like Flumpkin's soot world, with stars in the depth, Studio Ghibli feel). 100% procedural, everything
// inside the game's own portal stencil (ref 160, diorama.js). Wall-local metres, eye = frame.eye.
//   1 draw call  night dome     gradient, painterly moonlit clouds near the horizon, milky way, far stars,
//                               a big soft moon with halo, optional aurora ribbons, blast wash
//   1 draw call  star field     ~700 stars at 3.5-30 m (real stereo depth and parallax), twinkling,
//                               the brightest with a little four-point sparkle; warm window lights on the islets
//   1 draw call  cloud puffs    16 soft moonlit clouds at 4.5-22 m, above and below the fort ("castle in the
//                               sky" depth); the void below glows with mist, nothing to land on
//   1 draw call  far islets     3 small floating islands with towers, dark against the sky, moon rim
//   1 draw call  fireflies      drifting warm motes round the fort (animated on the GPU)
//   1 draw call  shooting star  now and then, far away
// World swaps change uniforms only (no shader compiles). A 64 px PMREM of the dome lights the fort.
import {
  AdditiveBlending, BackSide, BufferGeometry, Color, ConeGeometry, BoxGeometry, Float32BufferAttribute, Group,
  InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PMREMGenerator, PlaneGeometry, Points, Quaternion, Scene,
  ShaderMaterial, SphereGeometry,
  Vector3,
} from '@iwsdk/core';
import { WORLD_DEFS, frameWorld, worldTheme } from './world-config.js';

export const WORLD_CATALOG = Object.freeze(WORLD_DEFS.map(def => Object.freeze({ ...def, theme: worldTheme(def) })));


const NOISE = `
  float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
`;

const DOME_VERT = `
  varying vec3 vDir;
  void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const DOME_FRAG = `
  uniform vec3 uZenith, uMid, uHorizon, uAbyss, uCloudLit, uCloudDark, uBand, uMoon, uMoonDir, uFlash;
  uniform float uT, uHorEl, uAurora, uAurEl;
  varying vec3 vDir;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y - uHorEl;
    float az = atan(d.x, -d.z);
    // deep zenith -> dusky middle -> a glowing band of mist in the void below the fort -> deep abyss
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.3, h));
    col = mix(col, uZenith, smoothstep(0.25, 0.9, h));
    col = mix(col, uAbyss, smoothstep(0.0, -0.4, h));
    col += uHorizon * 0.3 * exp(-h * h * 40.0);
    // milky way: a soft band of dust and light across the sky, with dark lanes
    vec3 nB = normalize(vec3(0.42, 0.5, 0.76));
    float b = dot(d, nB);
    vec2 bp = vec2(az * 2.2, d.y * 3.0);
    float mw = exp(-b * b * 26.0) * (0.35 + 0.65 * fbm(bp * 2.0));
    mw *= 1.0 - 0.7 * smoothstep(0.5, 0.72, fbm(bp * 3.3 + 4.0)) * exp(-b * b * 90.0);
    float skyMask = 0.55 + 0.45 * smoothstep(-0.3, 0.1, h);
    col += uBand * mw * 0.32 * skyMask;
    // far stars (the 3D star field adds the near ones)
    vec3 sp = d * 210.0;
    vec3 cell = floor(sp);
    float hs = hash13(cell);
    vec3 cp = cell + 0.5 + (vec3(hash13(cell + 1.3), hash13(cell + 2.7), hash13(cell + 5.1)) - 0.5) * 0.7;
    float sd = length(sp - cp);
    float star = step(0.955 - mw * 0.04, hs) * smoothstep(0.38, 0.0, sd) * (0.55 + 0.45 * sin(uT * (1.3 + hs * 3.0) + hs * 70.0));
    // painterly clouds near the horizon: moonlit tops, dusky bellies
    vec2 cu = vec2(az * 2.6 + uT * 0.004, h * 8.5);
    float n = fbm(cu);
    float top = fbm(cu + vec2(0.0, 0.18));
    float cloud = smoothstep(0.52, 0.7, n) * exp(-h * h * 18.0);
    float lit = clamp((n - top) * 5.0 + 0.45, 0.0, 1.0);
    vec3 cc = mix(uCloudDark, uCloudLit, lit);
    // moon: big soft disc with a painterly face, halo and a faint ring
    float md = acos(clamp(dot(d, normalize(uMoonDir)), -1.0, 1.0));
    float disc = smoothstep(0.046, 0.041, md);
    vec3 mp = d - normalize(uMoonDir);
    float face = 0.72 + 0.28 * smoothstep(0.35, 0.65, fbm(mp.xy * 70.0 + 3.0)) - 0.12 * smoothstep(0.02, 0.046, md);
    vec3 moon = uMoon * disc * face * 0.92;
    vec3 halo = uMoon * (exp(-md * md * 90.0) * 0.45 + exp(-md * md * 7.0) * 0.12 + smoothstep(0.03, 0.0, abs(md - 0.2)) * 0.03);
    // clouds near the moon catch its light
    cc += uMoon * exp(-md * md * 10.0) * 0.35 * lit;
    col += vec3(0.95, 0.93, 1.0) * star * skyMask * (1.0 - cloud);
    col += halo * skyMask;
    col = mix(col, cc, cloud * 0.9);
    col = mix(col, moon, disc * (1.0 - cloud * 0.8));
    // aurora (frosty worlds): slow green-teal ribbons
    if (uAurora > 0.0) {
      float wav = d.y - uAurEl - 0.07 * sin(az * 3.0 + uT * 0.07) - 0.05 * fbm(vec2(az * 4.0 + uT * 0.03, 1.0));
      float rib = exp(-wav * wav * 260.0) * (0.4 + 0.6 * fbm(vec2(az * 12.0 - uT * 0.05, h * 4.0)));
      float curtain = smoothstep(0.0, 0.16, -wav) * smoothstep(-0.3, -0.02, wav) * 0.35 * fbm(vec2(az * 20.0, uT * 0.05));
      col += vec3(0.25, 1.0, 0.65) * (rib + curtain) * uAurora * 0.45;
    }
    col += uFlash * (0.4 + 0.6 * skyMask);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERT = `
  attribute float aSize; attribute float aPhase; attribute vec3 aCol;
  uniform float uT, uScale;
  varying vec3 vCol; varying float vA; varying float vSpark;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float px = uScale * aSize / max(0.5, -mv.z);
    float tw = 0.6 + 0.4 * sin(uT * (0.8 + fract(aPhase * 7.3) * 2.6) + aPhase * 40.0);
    vA = tw * clamp(px / 1.6, 0.0, 1.0);
    vSpark = smoothstep(4.0, 9.0, px);
    vCol = aCol;
    gl_PointSize = max(px, 1.6) * (1.0 + vSpark * 1.6);
    gl_Position = projectionMatrix * mv;
  }
`;
const STAR_FRAG = `
  varying vec3 vCol; varying float vA; varying float vSpark;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    float core = exp(-r * r * mix(9.0, 28.0, vSpark));
    // a little four-point sparkle on the brightest, nearest stars (Ghibli twinkle)
    float cross = vSpark * (exp(-abs(p.x) * 26.0) + exp(-abs(p.y) * 26.0)) * (1.0 - r) * 0.6;
    float a = (core + max(cross, 0.0)) * vA;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vCol * a, 1.0);
  }
`;

const PUFF_VERT = `
  attribute vec4 aSeed; varying vec2 vUv; varying vec4 vSeed; varying float vD;
  void main() {
    vUv = uv; vSeed = aSeed;
    #ifdef USE_INSTANCING
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    #else
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
    #endif
    vD = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const PUFF_FRAG = `
  uniform vec3 uLit, uDark, uHorizon, uMoon, uFlash; uniform float uT;
  varying vec2 vUv; varying vec4 vSeed; varying float vD;
  ${NOISE}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    // a cumulus: lumpy round top, flatter belly
    vec2 q = p * vec2(1.0, 1.6) + vec2(0.0, 0.25);
    float n = fbm(vUv * 3.2 + vSeed.xy * 17.0 + vec2(uT * 0.01, 0.0));
    float shape = 1.0 - length(q) + (n - 0.5) * 0.9;
    float a = smoothstep(0.0, 0.32, shape) * smoothstep(-0.85, -0.45, p.y + (n - 0.5) * 0.3);
    if (a < 0.01) discard;
    float lit = clamp(p.y * 0.9 + 0.35 + (n - 0.5) * 0.8, 0.0, 1.0);
    vec3 col = mix(uDark, uLit, lit) + uMoon * 0.12 * smoothstep(0.1, 0.0, shape) * step(0.0, p.y);
    col = mix(col, uHorizon, smoothstep(6.0, 24.0, vD) * 0.5);
    col += uFlash * 0.3;
    gl_FragColor = vec4(col, a * vSeed.z);
  }
`;

const ISLE_VERT = `
  attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vC = color; vN = normalize(normalMatrix * normal); vV = -mv.xyz; vD = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const ISLE_FRAG = `
  uniform vec3 uMoon, uHorizon, uZenith; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() {
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
    vec3 col = mix(uZenith * 0.9, vC, 0.5) + uMoon * rim * 0.35;
    col = mix(col, uHorizon * 0.9, smoothstep(10.0, 40.0, vD) * 0.55);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const FLY_VERT = `
  attribute vec4 aSeed; uniform float uT, uScale, uSpanY;
  varying float vA;
  void main() {
    vec3 p = position;
    float t = uT * (0.05 + aSeed.y * 0.06);
    p.y += mod(aSeed.x * uSpanY + t, uSpanY);
    p.x += sin(uT * (0.3 + aSeed.z * 0.4) + aSeed.w * 6.28) * 0.09;
    p.z += cos(uT * (0.25 + aSeed.y * 0.3) + aSeed.w * 4.0) * 0.06;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float k = mod(aSeed.x * uSpanY + t, uSpanY) / uSpanY;
    vA = pow(0.5 + 0.5 * sin(uT * (2.0 + aSeed.z * 2.0) + aSeed.w * 30.0), 2.0) * smoothstep(0.0, 0.15, k) * smoothstep(1.0, 0.8, k);
    gl_PointSize = uScale * (0.006 + aSeed.y * 0.006) / max(0.3, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const FLY_FRAG = `
  uniform vec3 uColor; varying float vA;
  void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float a = exp(-dot(p, p) * 5.0) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uColor * a * 1.4, 1.0); }
`;

const SHOOT_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SHOOT_FRAG = `
  uniform float uK; varying vec2 vUv;
  void main() {
    float head = smoothstep(0.0, 1.0, vUv.x);
    float w = exp(-pow((vUv.y - 0.5) * 2.0, 2.0) * 6.0);
    float a = head * head * w * sin(3.14159 * uK);
    gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * a, 1.0);
  }
`;

const _c = new Color();

/** Three small floating islands with a tower or two (merged, vertex-coloured, flat-ish). */
function createIsletsGeometry(E, win) {
  const parts = [];
  // placed by view angle from the eye so they always show in the window (u across, v up, 0..1)
  const isles = [
    { u: 0.1, v: 0.48, dist: 22, s: 0.7 },
    { u: 0.78, v: 0.66, dist: 30, s: 0.9 },
    { u: 0.93, v: 0.3, dist: 18, s: 0.45 },
  ];
  const m = new Matrix4(); const q = new Quaternion(); const v = new Vector3(); const sc = new Vector3();
  const add = (g, x, y, z, s, hex) => {
    m.compose(v.set(x, y, z), q.identity(), sc.set(s, s, s));
    const ng = g.toNonIndexed(); g.dispose();
    ng.applyMatrix4(m);
    ng.computeVertexNormals();
    const c = new Float32Array(ng.attributes.position.count * 3);
    _c.setHex(hex);
    for (let i = 0; i < c.length; i += 3) { c[i] = _c.r; c[i + 1] = _c.g; c[i + 2] = _c.b; }
    ng.setAttribute('color', new Float32BufferAttribute(c, 3));
    parts.push(ng);
  };
  const lights = [];
  for (const it of isles) {
    const el = win.bot + it.v * (win.top - win.bot);
    const az = (it.u * 2 - 1) * win.h * 0.92;
    it.az = az;
    const x = E.x + Math.sin(it.az) * Math.cos(el) * it.dist;
    const y = E.y + Math.sin(el) * it.dist;
    const z = E.z - Math.cos(it.az) * Math.cos(el) * it.dist;
    const s = it.s;
    add(new ConeGeometry(0.9, 1.6, 7, 1).rotateX(Math.PI), x, y - 0.8 * s, z, s, 0x2a3046);   // rock under
    add(new ConeGeometry(1.0, 0.22, 9, 1), x, y + 0.06 * s, z, s, 0x3a5a4a);               // grassy cap
    add(new BoxGeometry(0.26, 0.9, 0.26), x + 0.3 * s, y + 0.5 * s, z, s, 0x8a8494);         // tower
    add(new ConeGeometry(0.24, 0.38, 6, 1), x + 0.3 * s, y + 1.14 * s, z, s, 0x4a5a8a);    // slate cap
    if (s > 0.9) add(new BoxGeometry(0.18, 0.5, 0.18), x - 0.35 * s, y + 0.3 * s, z + 0.1, s, 0x8a8494);
    lights.push([x + 0.3 * s, y + 0.62 * s, z + 0.14 * s], [x - 0.35 * s, y + 0.38 * s, z + 0.2 * s]);
  }
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3); const nor = new Float32Array(n * 3); const col = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count; g.dispose();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  return { geo, lights };
}

/** Star positions: a wide cone in front of the eye, 3.5-30 m away, more of them far. Deterministic. */
export function makeStarField(E, win, count = 700, lights = []) {
  let seed = 9173;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const n = count + lights.length;
  const pos = new Float32Array(n * 3); const size = new Float32Array(n); const ph = new Float32Array(n); const col = new Float32Array(n * 3);
  const tints = [0xffffff, 0xcfe0ff, 0xfff0d0, 0xd8d0ff, 0xbfe8ff];
  for (let i = 0; i < count; i++) {
    // the window as seen from the eye, with room to lean
    const az = (rnd() * 2 - 1) * (win.h + 0.5);
    const el = win.bot - 0.3 + rnd() * (win.top - win.bot + 0.7);
    const r = 3.5 + 26.5 * Math.pow(rnd(), 0.65);
    pos[i * 3] = E.x + Math.sin(az) * Math.cos(el) * r;
    pos[i * 3 + 1] = E.y + Math.sin(el) * r;
    pos[i * 3 + 2] = E.z - Math.cos(az) * Math.cos(el) * r;
    const bright = rnd() < 0.06;
    size[i] = (bright ? 0.05 : 0.012 + rnd() * 0.02) * (0.6 + r / 30);
    ph[i] = rnd();
    _c.setHex(tints[Math.floor(rnd() * tints.length)]).multiplyScalar(bright ? 1.3 : 0.8 + rnd() * 0.4);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  // warm window lights on the far islets
  lights.forEach((p, k) => {
    const i = count + k;
    pos.set(p, i * 3);
    size[i] = 0.07; ph[i] = 0.1 + k * 0.13;
    _c.setHex(0xffb24a).multiplyScalar(1.4);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  });
  return { pos, size, ph, col, count: n };
}

export function createSkyWorld({ PW, PH, parent, deckY, framing = null, clipMat, renderer = null, useDepthWindow = false }) {
  const root = new Group();
  parent.add(root);
  const geos = []; const mats = [];
  const regG = (g) => { geos.push(g); return g; };
  const regM = (m) => { mats.push(m); return m; };

  const order = { dome: useDepthWindow ? 2 : -16, far: useDepthWindow ? 2.5 : -15, fly: useDepthWindow ? 7 : 3 };
  const frame = framing ?? frameWorld({ PW, PH, slingY: deckY + 0.14 });
  const E = new Vector3(frame.eye.x, frame.eye.y, frame.eye.z);
  const win = frame.win;
  // the glowing band of mist in the void sits in the lower part of the window, under the plinth
  const horEl = win.bot + (win.top - win.bot) * 0.3;

  const U = {
    uZenith: { value: new Color() }, uMid: { value: new Color() }, uHorizon: { value: new Color() },
    uAbyss: { value: new Color() }, uCloudLit: { value: new Color() }, uCloudDark: { value: new Color() },
    uBand: { value: new Color() }, uMoon: { value: new Color() }, uMoonDir: { value: new Vector3() },
    uFlash: { value: new Color(0, 0, 0) }, uT: { value: 0 }, uHorEl: { value: horEl }, uAurora: { value: 0 },
    uAurEl: { value: win.top - 0.04 },
  };

  // ---- night dome ----
  const domeGeo = regG(new SphereGeometry(45, 40, 20));
  const domeMat = clipMat(regM(new ShaderMaterial({ uniforms: U, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: BackSide, depthWrite: false })));
  const dome = new Mesh(domeGeo, domeMat);
  dome.position.copy(E);
  dome.renderOrder = order.dome;
  dome.frustumCulled = false;
  root.add(dome);

  // ---- far islets (and their window lights, which join the star field) ----
  const isl = createIsletsGeometry(E, win);
  regG(isl.geo);
  const isleMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uMoon: U.uMoon, uHorizon: U.uHorizon, uZenith: U.uZenith }, vertexShader: ISLE_VERT, fragmentShader: ISLE_FRAG,
  })));
  const isles = new Mesh(isl.geo, isleMat);
  isles.renderOrder = order.far;
  isles.frustumCulled = false;
  root.add(isles);

  // ---- star field in real depth ----
  const sf = makeStarField(E, win, 900, isl.lights);
  const starGeo = regG(new BufferGeometry());
  starGeo.setAttribute('position', new Float32BufferAttribute(sf.pos, 3));
  starGeo.setAttribute('aSize', new Float32BufferAttribute(sf.size, 1));
  starGeo.setAttribute('aPhase', new Float32BufferAttribute(sf.ph, 1));
  starGeo.setAttribute('aCol', new Float32BufferAttribute(sf.col, 3));
  const starMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uT: U.uT, uScale: { value: 900 } }, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  })));
  const stars = new Points(starGeo, starMat);
  stars.renderOrder = order.far + 0.1;
  stars.frustumCulled = false;
  root.add(stars);

  // ---- cloud puffs at many depths (above and below the fort), facing the eye ----
  const PUFFS = 16;
  const puffGeo = regG(new PlaneGeometry(1, 1));
  const puffSeed = new Float32Array(PUFFS * 4);
  const puffLit = new Color(); const puffDark = new Color();
  const puffMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uLit: { value: puffLit }, uDark: { value: puffDark }, uHorizon: U.uHorizon, uMoon: U.uMoon, uFlash: U.uFlash, uT: U.uT },
    vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, transparent: true, depthWrite: false,
  })));
  const puffs = new InstancedMesh(puffGeo, puffMat, PUFFS);
  puffs.frustumCulled = false;
  puffs.renderOrder = order.far + 0.05;
  const puffState = [];
  {
    let ps = 4242;
    const pr = () => { ps = (ps * 16807) % 2147483647; return ps / 2147483647; };
    for (let i = 0; i < PUFFS; i++) {
      const dist = 22 - (i / PUFFS) * 17.5 + pr() * 1.5; // far first: drawn back to front
      const az = (pr() * 2 - 1) * (win.h + 0.35);
      const el = win.bot - 0.15 + pr() * (win.top - win.bot + 0.15);
      puffState.push({
        base: new Vector3(E.x + Math.sin(az) * Math.cos(el) * dist, E.y + Math.sin(el) * dist, E.z - Math.cos(az) * Math.cos(el) * dist),
        w: dist * (0.14 + pr() * 0.12), ph: pr() * 6.28,
      });
      puffSeed.set([pr(), pr(), 0.55 + pr() * 0.4, 0], i * 4);
    }
  }
  puffGeo.setAttribute('aSeed', new InstancedBufferAttribute(puffSeed, 4));
  root.add(puffs);

  // ---- fireflies round the fort (GPU-animated) ----
  const FLIES = 36;
  const flyPos = new Float32Array(FLIES * 3); const flySeed = new Float32Array(FLIES * 4);
  let s = 77;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < FLIES; i++) {
    flyPos[i * 3] = (rnd() - 0.5) * Math.max(1.8, PW * 1.6);
    flyPos[i * 3 + 1] = deckY - 0.25;
    flyPos[i * 3 + 2] = -1.65 + (rnd() - 0.5) * 1.2;
    flySeed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  const flyGeo = regG(new BufferGeometry());
  flyGeo.setAttribute('position', new Float32BufferAttribute(flyPos, 3));
  flyGeo.setAttribute('aSeed', new Float32BufferAttribute(flySeed, 4));
  const flyMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uT: U.uT, uScale: { value: 900 }, uSpanY: { value: 1.3 }, uColor: { value: new Color(0xffd27a) } },
    vertexShader: FLY_VERT, fragmentShader: FLY_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending,
  })));
  const flies = new Points(flyGeo, flyMat);
  flies.renderOrder = order.fly;
  flies.frustumCulled = false;
  root.add(flies);

  // ---- shooting star ----
  const shootGeo = regG(new PlaneGeometry(1, 1));
  const shootMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uK: { value: 0 } }, vertexShader: SHOOT_VERT, fragmentShader: SHOOT_FRAG,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  })));
  const shoot = new Mesh(shootGeo, shootMat);
  shoot.renderOrder = order.far + 0.2;
  shoot.frustumCulled = false;
  shoot.visible = false;
  root.add(shoot);
  const shootState = { wait: 4 + rnd() * 6, t: 0, dur: 0.9, from: new Vector3(), dir: new Vector3() };

  // ---- environment for the fort's materials (dome only) ----
  const envScene = new Scene();
  const envMat = regM(new ShaderMaterial({ uniforms: U, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: BackSide, depthWrite: false }));
  envScene.add(new Mesh(domeGeo, envMat));
  let pmrem = null; let envTarget = null;
  const envListeners = [];
  function rebuildEnvironment() {
    if (!renderer) return;
    try {
      if (!pmrem) pmrem = new PMREMGenerator(renderer);
      const next = pmrem.fromScene(envScene, 0.02, 0.1, 100, { size: 64 });
      const old = envTarget;
      envTarget = next;
      for (const fn of envListeners) fn(next.texture);
      if (old) old.dispose();
    } catch (err) {
      console.warn('Slingshot Smash: sky environment map skipped', err);
    }
  }
  function onEnvironment(fn) { envListeners.push(fn); if (envTarget) fn(envTarget.texture); }

  // ---- blast flashes ----
  const flash = { r: 0, g: 0, b: 0, k: 0 };
  let gust = 0;
  function triggerBounceFlash(x, y, z, colorHex = 0xff9a36, intensity = 2.4) {
    _c.setHex(colorHex);
    flash.r = _c.r; flash.g = _c.g; flash.b = _c.b;
    flash.k = Math.max(flash.k, intensity);
  }
  function triggerImpactGust(strength = 0.85) { gust = Math.max(gust, Math.min(1, Number(strength) || 0.8)); }

  // ---- worlds: uniforms only ----
  let activeWorld = WORLD_CATALOG[0];
  const worldListeners = [];
  function applyWorldDef(def) {
    const k = def.sky;
    U.uZenith.value.setHex(k.zenith); U.uMid.value.setHex(k.mid); U.uHorizon.value.setHex(k.horizon);
    U.uAbyss.value.setHex(k.abyss); U.uCloudLit.value.setHex(k.cloudLit); U.uCloudDark.value.setHex(k.cloudDark);
    U.uBand.value.setHex(k.band); U.uMoon.value.setHex(k.moon);
    const mAz = k.moonU * win.h * 0.92; const mEl = win.bot + k.moonV * (win.top - win.bot);
    U.uMoonDir.value.set(Math.sin(mAz) * Math.cos(mEl), Math.sin(mEl), -Math.cos(mAz) * Math.cos(mEl));
    U.uAurora.value = k.aurora ?? 0;
    puffLit.setHex(k.mistLit); puffDark.setHex(k.mistDark);
    flyMat.uniforms.uColor.value.setHex(def.particleColor ?? 0xffd27a);
    for (const fn of worldListeners) fn(def);
    rebuildEnvironment();
  }
  applyWorldDef(activeWorld);
  function setWorld(worldId) {
    const target = WORLD_CATALOG.find(w => w.id === worldId);
    if (!target) return false;
    if (target !== activeWorld) { activeWorld = target; applyWorldDef(target); }
    return true;
  }
  function onWorldChange(fn) { worldListeners.push(fn); fn(activeWorld); }

  const _v = new Vector3(); const _x = new Vector3(); const _y = new Vector3(); const _z = new Vector3(); const _s = new Vector3();
  const _m4 = new Matrix4();
  function update(dt, time) {
    U.uT.value = time;
    flash.k *= Math.exp(-dt * 4.6);
    if (flash.k < 0.003) flash.k = 0;
    U.uFlash.value.setRGB(flash.r * flash.k * 0.12, flash.g * flash.k * 0.12, flash.b * flash.k * 0.12);
    if (gust > 0) gust = Math.max(0, gust - dt / 0.8);
    // cloud puffs drift slowly sideways and always face the eye
    for (let i = 0; i < PUFFS; i++) {
      const p = puffState[i];
      _v.copy(p.base);
      _v.x += Math.sin(time * 0.02 + p.ph) * 1.2 + Math.sin(time * 0.05 + p.ph) * gust * 0.2;
      _z.copy(E).sub(_v).normalize();
      _x.set(0, 1, 0).cross(_z).normalize();
      _y.crossVectors(_z, _x);
      _m4.makeBasis(_x, _y, _z).scale(_s.set(p.w, p.w * 0.62, 1)).setPosition(_v);
      puffs.setMatrixAt(i, _m4);
    }
    puffs.instanceMatrix.needsUpdate = true;
    // shooting star now and then
    const st = shootState;
    if (!shoot.visible) {
      st.wait -= dt;
      if (st.wait <= 0) {
        const az = (rnd() - 0.5) * 1.6; const el = horEl + 0.25 + rnd() * 0.45; const r = 28;
        st.from.set(E.x + Math.sin(az) * Math.cos(el) * r, E.y + Math.sin(el) * r, E.z - Math.cos(az) * Math.cos(el) * r);
        st.dir.set(rnd() < 0.5 ? -1 : 1, -0.45 - rnd() * 0.3, 0).normalize();
        st.t = 0; st.dur = 0.7 + rnd() * 0.5;
        shoot.visible = true;
      }
    } else {
      st.t += dt;
      const k = st.t / st.dur;
      if (k >= 1) { shoot.visible = false; st.wait = 6 + rnd() * 10; } else {
        const len = 3.2;
        _v.copy(st.from).addScaledVector(st.dir, k * 9);
        shoot.position.copy(_v).addScaledVector(st.dir, -len * 0.5);
        // lie along dir, face the eye
        _z.copy(E).sub(shoot.position).normalize();
        _x.copy(st.dir).addScaledVector(_z, -st.dir.dot(_z)).normalize();
        _y.crossVectors(_z, _x);
        shoot.quaternion.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z));
        shoot.scale.set(len, 0.05, 1);
        shootMat.uniforms.uK.value = k;
      }
    }
  }
  function dispose() {
    root.removeFromParent();
    puffs.dispose();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    if (envTarget) envTarget.dispose();
    envTarget = null;
    if (pmrem) pmrem.dispose();
    pmrem = null;
    envListeners.length = 0;
    worldListeners.length = 0;
  }

  return {
    root,
    worldIds: WORLD_CATALOG.map(w => w.id),
    framing: frame,
    horizonElevation: horEl,
    triCount: Math.round(domeGeo.index.count / 3 + isl.geo.attributes.position.count / 3 + 4),
    get activeWorldId() { return activeWorld.id; },
    get activeWorldDef() { return activeWorld; },
    get activeTheme() { return activeWorld.theme; },
    get envMap() { return envTarget?.texture ?? null; },
    get artReady() { return true; },
    setWorld, onWorldChange, onEnvironment,
    triggerBounceFlash, triggerImpactGust,
    update, dispose,
    materials: mats,
  };
}
