// Slingshot Smash world behind the wall (Kas 2026-12-10 21:51: no void, "simple, minimal and elegant",
// Studio Ghibli, a floor). 100% procedural, everything inside the game's own portal stencil (ref 160,
// diorama.js). Wall-local metres, eye = frame.eye. The fort's floating plinth hangs high above a
// patchwork countryside:
//   1 draw call  sky dome       gradient, sun with a soft glow, painterly cumulus band, (dusk) far stars
//   1 draw call  countryside    a real meadow disc 1.7 m under the deck: grass near, patchwork fields,
//                               tree clumps, drifting cloud shadows, aerial haze (true stereo depth;
//                               its horizon sits at eye level like a real floor), village lights at dusk
//   1 draw call  hills + islets rolling hills round the horizon and 3 small floating islands, sunlit
//   1 draw call  cloud puffs    16 soft cumulus at 4.5-22 m, above and below the fort
//   1 draw call  motes          pollen by day, fireflies at dusk (animated on the GPU)
//   (dusk only)  star field     real-depth stars above the horizon + a shooting star now and then
// World swaps change uniforms only (no shader compiles). A 64 px PMREM of the dome lights the fort.
import {
  AdditiveBlending, BackSide, BufferGeometry, CircleGeometry, Color,
  Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PMREMGenerator,
  PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, SphereGeometry, Vector3,
} from '@iwsdk/core';
import { WORLD_DEFS, FORTRESS_Z, frameWorld, worldTheme } from './world-config.js';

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
  uniform vec3 uZenith, uMid, uHorizon, uCloudLit, uCloudDark, uSun, uSunDir, uFlash;
  uniform float uT, uStars;
  uniform vec3 uFocus; uniform float uFocusW;
  varying vec3 vDir;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    float az = atan(d.x, -d.z);
    // the real horizon is at eye level (the countryside is a real floor): sky above, haze below
    // Ghibli sky: a pale band at the horizon, deep saturated blue soon above it
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.12, h));
    col = mix(col, uZenith, smoothstep(0.1, 0.55, h));
    col = mix(col, uHorizon * 0.92, smoothstep(0.0, -0.3, h));
    // sun: small bright disc, warm glow round it
    float sd = acos(clamp(dot(d, normalize(uSunDir)), -1.0, 1.0));
    float disc = smoothstep(0.034, 0.028, sd);
    vec3 glow = uSun * (exp(-sd * sd * 60.0) * 0.55 + exp(-sd * sd * 4.0) * 0.18);
    col += glow * smoothstep(-0.05, 0.05, h);
    // painterly cumulus band above the horizon: lit tops, soft blue bellies
    vec2 cu = vec2(az * 2.4 + uT * 0.003, h * 7.0);
    float n = fbm(cu);
    float top = fbm(cu + vec2(0.0, 0.16));
    float cloud = smoothstep(0.56, 0.7, n) * smoothstep(-0.02, 0.05, h) * exp(-h * h * 14.0) * 0.8;
    float lit = clamp((n - top) * 5.0 + 0.5, 0.0, 1.0);
    vec3 cc = mix(uCloudDark, uCloudLit, lit) + uSun * exp(-sd * sd * 8.0) * 0.25 * lit;
    // far stars at dusk
    vec3 sp = d * 210.0;
    vec3 cell = floor(sp);
    float hs = hash13(cell);
    vec3 cp = cell + 0.5 + (vec3(hash13(cell + 1.3), hash13(cell + 2.7), hash13(cell + 5.1)) - 0.5) * 0.7;
    float star = step(0.965, hs) * smoothstep(0.38, 0.0, length(sp - cp)) * (0.55 + 0.45 * sin(uT * (1.3 + hs * 3.0) + hs * 70.0));
    col += vec3(0.95, 0.93, 1.0) * star * uStars * smoothstep(0.08, 0.3, h) * (1.0 - cloud);
    col = mix(col, cc, cloud * 0.92);
    col = mix(col, uSun, disc * (1.0 - cloud * 0.85));
    // focus: the sky right behind the fort is a touch brighter and warmer, the window edges a touch
    // deeper and cooler, so the eye settles on the fort
    float fa = acos(clamp(dot(d, normalize(uFocus)), -1.0, 1.0)) / uFocusW;
    col = mix(col * vec3(1.03, 1.02, 0.98) + uSun * 0.05, col * vec3(0.86, 0.9, 1.0), smoothstep(0.35, 1.05, fa));
    col += uFlash;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const GROUND_VERT = `
  varying vec3 vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const GROUND_FRAG = `
  uniform vec3 uA, uB, uC, uHedge, uHaze, uEye, uFlash, uShadow;
  uniform float uT, uLights;
  varying vec3 vW;
  ${NOISE}
  float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.07 + vec2(3.1, 7.7); a *= 0.5; } return s; }
  void main() {
    vec2 p = vW.xz;
    float dist = length(vW - uEye);
    // patchwork fields in softly warped cells (3-5 m)
    vec2 q = p * 0.24 + (vec2(fbm3(p * 0.05), fbm3(p * 0.05 + 7.0)) - 0.5) * 2.4;
    vec2 cell = floor(q); vec2 f = fract(q);
    float h = hash12(cell);
    vec3 col = h < 0.42 ? uA : (h < 0.78 ? uB : uC);
    col *= 0.93 + 0.12 * vnoise(p * 0.9 + h * 13.0);
    col = mix(col, (uA + uB + uC) / 3.0, 0.18); // calm: the fields stay quiet, the fort is the star
    // hedgerows along the field edges (wider with distance, so they never shimmer)
    float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float hw = 0.03 + dist * 0.001;
    col = mix(col, uHedge, (1.0 - smoothstep(hw * 0.45, hw, edge)) * 0.5);
    // tree clumps
    vec2 tq = p * 0.7; vec2 tc = floor(tq);
    vec2 to = fract(tq) - 0.5 - (vec2(hash12(tc + 3.0), hash12(tc + 9.0)) - 0.5) * 0.5;
    float tree = step(0.84, hash12(tc + 31.0)) * smoothstep(0.32, 0.18, length(to));
    col = mix(col, uHedge * 0.85, tree * smoothstep(5.0, 10.0, dist) * (1.0 - smoothstep(18.0, 40.0, dist)));
    // near the platform: one calm meadow (the patchwork fields start further out)
    float nearK = 1.0 - smoothstep(2.5, 9.0, dist);
    vec3 meadow = mix(uA, uB, 0.35) * (0.94 + 0.12 * vnoise(p * 0.6));
    col = mix(meadow, col, smoothstep(5.0, 16.0, dist));
    float blades = vnoise(p * vec2(38.0, 9.0) + vec2(uT * 0.15, 0.0)) * 0.6 + vnoise(p * 14.0) * 0.4;
    col *= 1.0 + (blades - 0.5) * 0.28 * nearK;
    // the floating platform's soft shadow on the grass (sun high, so nearly straight below)
    float sh = length((p - uShadow.xy) / vec2(0.95, 0.62) * (1.0 / uShadow.z));
    col *= 1.0 - 0.35 * (1.0 - smoothstep(0.35, 1.0, sh));
    // drifting cloud shadows
    float cs = smoothstep(0.55, 0.72, fbm3(p * 0.035 + vec2(uT * 0.006, uT * 0.0025)));
    col *= 1.0 - 0.26 * cs;
    // village windows at dusk
    vec2 lq = p * 1.1; vec2 lc = floor(lq);
    float lamp = step(0.988, hash12(lc + 71.0)) * smoothstep(0.2, 0.0, length(fract(lq) - 0.5));
    col += vec3(1.0, 0.7, 0.32) * lamp * uLights * 1.6;
    // aerial haze into the horizon colour
    col = mix(col, uHaze, smoothstep(10.0, 56.0, dist) * 0.9);
    col += uFlash * 0.5;
    gl_FragColor = vec4(col, 1.0);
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
  uniform vec3 uLit, uDark, uHorizon, uSun, uFlash; uniform float uT;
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
    vec3 col = mix(uDark, uLit, lit) + uSun * 0.1 * smoothstep(0.1, 0.0, shape) * step(0.0, p.y);
    col = mix(col, uHorizon, smoothstep(8.0, 26.0, vD) * 0.4);
    col += uFlash * 0.3;
    gl_FragColor = vec4(col, a * vSeed.z);
  }
`;

// Towering Ghibli cumulus ("castle clouds"): stacked billows on a flat base, sunlit on the sun's side with a
// silver lining, cool blue in shadow, hazed by distance. Billboards facing the eye, framing the fort.
const TOWER_ASPECT = 0.78;
const TOWER_VERT = `
  attribute vec4 aSeed; varying vec2 vUv; varying vec4 vSeed; varying float vD; varying vec3 vRight;
  void main() {
    vUv = uv; vSeed = aSeed;
    mat4 im = mat4(1.0);
    #ifdef USE_INSTANCING
      im = instanceMatrix;
    #endif
    vec4 w = modelMatrix * im * vec4(position, 1.0);
    vRight = normalize(mat3(modelMatrix) * mat3(im) * vec3(1.0, 0.0, 0.0));
    vec4 mv = viewMatrix * w;
    vD = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const TOWER_FRAG = `
  uniform vec3 uLit, uDark, uHorizon, uSun, uSunDir, uFlash; uniform float uT;
  varying vec2 vUv; varying vec4 vSeed; varying float vD; varying vec3 vRight;
  ${NOISE}
  void main() {
    // square-ish metres: the billboard is ASPECT wide per 1 high
    vec2 p = vec2((vUv.x - 0.5) * ${TOWER_ASPECT.toFixed(2)}, vUv.y);
    float sunSide = sign(dot(normalize(vec3(uSunDir.x, 0.0, uSunDir.z)), vRight) + 1e-4);
    float F = 0.0; vec2 G = vec2(0.0);
    // 12 round billows (a soft metaball field, so they melt into one cloud) in 4 rows: a wide base, narrowing as it climbs
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float row = fi < 4.0 ? 0.0 : (fi < 7.0 ? 1.0 : (fi < 10.0 ? 2.0 : 3.0));
      float first = row == 0.0 ? 0.0 : (row == 1.0 ? 4.0 : (row == 2.0 ? 7.0 : 10.0));
      float cnt = row == 0.0 ? 4.0 : (row == 3.0 ? 2.0 : 3.0);
      float k = fi - first;
      float hx = hash12(vSeed.xy * 31.0 + fi * 7.13);
      float hy = hash12(vSeed.yx * 17.0 + fi * 3.71);
      float wr = 0.3 - row * 0.06;
      vec2 c = vec2(-wr + (k + 0.5) / cnt * 2.0 * wr + (hx - 0.5) * 0.08, 0.13 + row * 0.19 + (hy - 0.5) * 0.06);
      float r = 0.15 - row * 0.016 + hx * 0.035;
      vec2 d = (p - c) / r;
      float g = exp(-dot(d, d) * 2.0);
      F += g;
      G += -4.0 * d / r * g;
    }
    vec3 nrm = normalize(vec3(-G * 0.03, 1.0));
    float n = fbm(p * 10.0 + vSeed.zw * 9.0 + vec2(uT * 0.004, 0.0));
    float edge = F - 0.42 + (n - 0.5) * 0.3;
    float a = smoothstep(0.0, 0.16, edge) * smoothstep(0.02, 0.1, p.y + (n - 0.5) * 0.04);
    if (a < 0.01) discard;
    // light: sun from one side and above; flat darker base; silver lining on the sunlit silhouette
    vec3 L = normalize(vec3(sunSide * 0.7, 0.65, 0.3));
    float ndl = clamp(dot(nrm, L) * 0.6 + 0.45, 0.0, 1.0);
    ndl = mix(ndl, 1.0, smoothstep(0.5, 1.3, F) * 0.25); // thick middles glow a little
    float base = smoothstep(0.04, 0.3, p.y);
    vec3 col = mix(uDark, uLit, ndl * (0.55 + 0.45 * base));
    col += uSun * pow(1.0 - smoothstep(0.0, 0.22, edge), 2.0) * smoothstep(0.0, 0.6, ndl) * 0.35;
    col = mix(col, uHorizon, smoothstep(14.0, 44.0, vD) * 0.6);
    gl_FragColor = vec4(col + uFlash * 0.3, a * vSeed.w);
  }
`;

const ISLE_VERT = `
  attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * w;
    vC = color; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; vD = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const ISLE_FRAG = `
  uniform vec3 uSun, uSunDir, uHorizon, uMid, uFlash; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() {
    vec3 n = normalize(vN);
    float ndl = max(0.0, dot(n, normalize(uSunDir)));
    float rim = pow(1.0 - abs(dot(n, normalize(vV))), 3.0);
    vec3 col = vC * (0.55 + 0.6 * ndl) * mix(vec3(1.0), uSun, 0.3) + uMid * 0.12 + uSun * rim * 0.2;
    col = mix(col, uHorizon, smoothstep(10.0, 62.0, vD) * 0.75);
    gl_FragColor = vec4(col + uFlash * 0.4, 1.0);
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
// by day the motes are dandelion fluff drifting past the fort (a soft core and fine filaments); at dusk fireflies
const FLY_FRAG = `
  uniform vec3 uColor; uniform float uGain, uFluff; varying float vA;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    float glow = exp(-dot(p, p) * 5.0);
    float ang = atan(p.y, p.x);
    float fil = pow(abs(cos(ang * 6.0)), 18.0) * smoothstep(1.0, 0.25, r) * smoothstep(0.05, 0.2, r);
    float fluff = exp(-r * r * 60.0) + fil * 0.55 + exp(-r * r * 3.0) * 0.12;
    float a = mix(glow, fluff, uFluff) * vA * uGain;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor * a, 1.0);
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

/** Rolling hills round the horizon (merged, vertex-coloured). The floating islets are gone: they pulled the eye off the fort. */
function createHillsGeometry(E, groundY) {
  const parts = [];
  const m = new Matrix4(); const q = new Quaternion(); const v = new Vector3(); const sc = new Vector3();
  const add = (g, x, y, z, s, hex) => {
    m.compose(v.set(x, y, z), q.identity(), sc.set(s, s, s));
    const ng = g.index ? g.toNonIndexed() : g;
    if (ng !== g) g.dispose();
    ng.applyMatrix4(m);
    ng.computeVertexNormals();
    const c = new Float32Array(ng.attributes.position.count * 3);
    _c.setHex(hex);
    for (let i = 0; i < c.length; i += 3) { c[i] = _c.r; c[i + 1] = _c.g; c[i + 2] = _c.b; }
    ng.setAttribute('color', new Float32BufferAttribute(c, 3));
    parts.push(ng);
  };
  // hills: a ring of soft rises at 46-58 m, lower in front so the countryside stays open
  const N = 72;
  const ring = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const R = 52 + Math.sin(a * 3.0 + 1.1) * 4;
    const hgt = 2.2 + 2.6 * (0.5 + 0.5 * Math.sin(a * 5.0 + 0.4)) + 1.6 * (0.5 + 0.5 * Math.sin(a * 11.0 + 2.2));
    ring.push([E.x + Math.sin(a) * R, groundY + hgt, E.z - Math.cos(a) * R, E.x + Math.sin(a) * (R + 10), E.z - Math.cos(a) * (R + 10)]);
  }
  const hp = [];
  for (let i = 0; i < N; i++) {
    const [ax, ay, az, abx, abz] = ring[i]; const [bx, by, bz, bbx, bbz] = ring[i + 1];
    // front slope (towards the eye) down to the floor, back slope away
    const fa = [E.x + (ax - E.x) * 0.84, groundY - 0.2, E.z + (az - E.z) * 0.84];
    const fb = [E.x + (bx - E.x) * 0.84, groundY - 0.2, E.z + (bz - E.z) * 0.84];
    hp.push(...fa, ax, ay, az, bx, by, bz, ...fa, bx, by, bz, ...fb);
    hp.push(ax, ay, az, abx, groundY - 0.2, abz, bbx, groundY - 0.2, bbz, ax, ay, az, bbx, groundY - 0.2, bbz, bx, by, bz);
  }
  const hills = new BufferGeometry();
  hills.setAttribute('position', new Float32BufferAttribute(hp, 3));
  add(hills, 0, 0, 0, 1, 0x5e8a5a);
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
  return geo;
}

/** Star positions (dusk): a wide cone above the horizon in front of the eye, 6-30 m away. Deterministic. */
export function makeStarField(E, win, count = 500) {
  let seed = 9173;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pos = new Float32Array(count * 3); const size = new Float32Array(count); const ph = new Float32Array(count); const col = new Float32Array(count * 3);
  const tints = [0xffffff, 0xcfe0ff, 0xfff0d0, 0xd8d0ff, 0xbfe8ff];
  for (let i = 0; i < count; i++) {
    const az = (rnd() * 2 - 1) * (win.h + 0.5);
    const el = 0.04 + rnd() * Math.max(0.3, win.top + 0.4);
    const r = 6 + 24 * Math.pow(rnd(), 0.65);
    pos[i * 3] = E.x + Math.sin(az) * Math.cos(el) * r;
    pos[i * 3 + 1] = E.y + Math.sin(el) * r;
    pos[i * 3 + 2] = E.z - Math.cos(az) * Math.cos(el) * r;
    const bright = rnd() < 0.06;
    size[i] = (bright ? 0.05 : 0.012 + rnd() * 0.02) * (0.6 + r / 30);
    ph[i] = rnd();
    _c.setHex(tints[Math.floor(rnd() * tints.length)]).multiplyScalar(bright ? 1.3 : 0.8 + rnd() * 0.4);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  return { pos, size, ph, col, count };
}

export function createSkyWorld({ PW, PH, parent, deckY, framing = null, clipMat, renderer = null }) {
  const root = new Group();
  parent.add(root);
  const geos = []; const mats = [];
  const regG = (g) => { geos.push(g); return g; };
  const regM = (m) => { mats.push(m); return m; };

  const order = { dome: -16, ground: -15.5, far: -15, fly: 3 };
  const frame = framing ?? frameWorld({ PW, PH, slingY: deckY + 0.14 });
  const E = new Vector3(frame.eye.x, frame.eye.y, frame.eye.z);
  const win = frame.win;
  const groundY = frame.groundY ?? deckY - 9;

  const U = {
    uZenith: { value: new Color() }, uMid: { value: new Color() }, uHorizon: { value: new Color() },
    uCloudLit: { value: new Color() }, uCloudDark: { value: new Color() }, uSun: { value: new Color() },
    uSunDir: { value: new Vector3(0, 0.2, -1) }, uFlash: { value: new Color(0, 0, 0) }, uT: { value: 0 },
    uStars: { value: 0 },
    // the fort's direction from the eye and the window's half-width angle (the dome's vignette)
    uFocus: { value: new Vector3(0, deckY + 0.25 - frame.eye.y, FORTRESS_Z - frame.eye.z).normalize() },
    uFocusW: { value: Math.max(0.35, win.h) },
  };

  // ---- sky dome ----
  const domeGeo = regG(new SphereGeometry(45, 40, 20));
  const domeMat = clipMat(regM(new ShaderMaterial({ uniforms: U, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: BackSide, depthWrite: false })));
  const dome = new Mesh(domeGeo, domeMat);
  dome.position.copy(E);
  dome.renderOrder = order.dome;
  dome.frustumCulled = false;
  root.add(dome);

  // ---- the meadow under the floating platform ----
  const G = {
    uA: { value: new Color() }, uB: { value: new Color() }, uC: { value: new Color() }, uHedge: { value: new Color() },
    uHaze: U.uHorizon, uEye: { value: E.clone() }, uFlash: U.uFlash, uT: U.uT, uLights: { value: 0 },
    uShadow: { value: new Vector3(0, FORTRESS_Z, 1) }, // platform centre (x, z) and size
  };
  const groundGeo = regG(new CircleGeometry(72, 48).rotateX(-Math.PI / 2));
  const groundMat = clipMat(regM(new ShaderMaterial({ uniforms: G, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG })));
  const ground = new Mesh(groundGeo, groundMat);
  ground.position.set(E.x, groundY, E.z);
  ground.renderOrder = order.ground;
  ground.frustumCulled = false;
  root.add(ground);

  // ---- hills round the horizon ----
  const islGeo = regG(createHillsGeometry(E, groundY));
  const isleMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uSun: U.uSun, uSunDir: U.uSunDir, uHorizon: U.uHorizon, uMid: U.uMid, uFlash: U.uFlash },
    vertexShader: ISLE_VERT, fragmentShader: ISLE_FRAG,
  })));
  const isles = new Mesh(islGeo, isleMat);
  isles.renderOrder = order.far;
  isles.frustumCulled = false;
  root.add(isles);

  // ---- star field (dusk only) ----
  const sf = makeStarField(E, win, 500);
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

  // ---- cumulus puffs at many depths (above and below the fort), facing the eye ----
  const PUFFS = 16;
  const puffGeo = regG(new PlaneGeometry(1, 1));
  const puffSeed = new Float32Array(PUFFS * 4);
  const puffLit = new Color(); const puffDark = new Color();
  const puffMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uLit: { value: puffLit }, uDark: { value: puffDark }, uHorizon: U.uHorizon, uSun: U.uSun, uFlash: U.uFlash, uT: U.uT },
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
      const el = win.bot - 0.1 + pr() * (win.top - win.bot + 0.2);
      const y = Math.max(E.y + 0.8, E.y + Math.sin(el) * dist); // sky puffs only: low ones read as dark smudges over the meadow
      puffState.push({
        base: new Vector3(E.x + Math.sin(az) * Math.cos(el) * dist, y, E.z - Math.cos(az) * Math.cos(el) * dist),
        w: dist * (0.14 + pr() * 0.12), ph: pr() * 6.28,
      });
      puffSeed.set([pr(), pr(), 0.6 + pr() * 0.35, 0], i * 4);
    }
  }
  puffGeo.setAttribute('aSeed', new InstancedBufferAttribute(puffSeed, 4));
  root.add(puffs);

  // ---- castle clouds: tall sunlit cumulus at the window's sides, framing the fort ----
  const TOWERS = 6;
  const towerGeo = regG(new PlaneGeometry(1, 1).translate(0, 0.5, 0));
  const towerSeed = new Float32Array(TOWERS * 4);
  const towerMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uLit: { value: puffLit }, uDark: { value: puffDark }, uHorizon: U.uHorizon, uSun: U.uSun, uSunDir: U.uSunDir, uFlash: U.uFlash, uT: U.uT },
    vertexShader: TOWER_VERT, fragmentShader: TOWER_FRAG, transparent: true, depthWrite: false,
  })));
  const towers = new InstancedMesh(towerGeo, towerMat, TOWERS);
  towers.frustumCulled = false;
  towers.renderOrder = order.far + 0.02;
  {
    let ts = 9157;
    const tr = () => { ts = (ts * 16807) % 2147483647; return ts / 2147483647; };
    const m4 = new Matrix4(); const vx = new Vector3(); const vy = new Vector3(); const vz = new Vector3(); const pos = new Vector3();
    for (let i = 0; i < TOWERS; i++) {
      const side = i % 2 ? 1 : -1;
      const far = i < 2 ? 0 : 1;
      const dist = 26 + far * 8 + tr() * 6;
      const az = side * win.h * (0.38 + tr() * 0.32 + far * 0.12);
      const H = 8 + tr() * 4 - far * 1.5;
      pos.set(E.x + Math.sin(az) * dist, groundY - 0.5 - tr() * 1.5, E.z - Math.cos(az) * dist);
      vz.copy(E).sub(pos).setY(0).normalize();
      vx.set(0, 1, 0).cross(vz).normalize();
      vy.set(0, 1, 0);
      m4.makeBasis(vx, vy, vz).scale(new Vector3(H * TOWER_ASPECT, H, 1)).setPosition(pos);
      towers.setMatrixAt(i, m4);
      towerSeed.set([tr(), tr(), tr(), 0.88], i * 4);
    }
  }
  towerGeo.setAttribute('aSeed', new InstancedBufferAttribute(towerSeed, 4));
  towers.instanceMatrix.needsUpdate = true;
  root.add(towers);

  // ---- motes round the fort: pollen by day, fireflies at dusk (GPU-animated) ----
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
    uniforms: { uT: U.uT, uScale: { value: 900 }, uSpanY: { value: 1.3 }, uColor: { value: new Color(0xffd27a) }, uGain: { value: 1.4 }, uFluff: { value: 0 } },
    vertexShader: FLY_VERT, fragmentShader: FLY_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending,
  })));
  const flies = new Points(flyGeo, flyMat);
  flies.renderOrder = order.fly;
  flies.frustumCulled = false;
  root.add(flies);

  // ---- shooting star (dusk) ----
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
  let starAmount = 0;
  function applyWorldDef(def) {
    const k = def.sky;
    U.uZenith.value.setHex(k.zenith); U.uMid.value.setHex(k.mid); U.uHorizon.value.setHex(k.horizon);
    U.uCloudLit.value.setHex(k.cloudLit); U.uCloudDark.value.setHex(k.cloudDark); U.uSun.value.setHex(k.sun);
    // the sun sits in the sky band above the horizon (eye level), inside the window's width
    const sAz = k.sunU * win.h * 0.9; const sEl = 0.05 + k.sunV * Math.max(0.12, win.top);
    U.uSunDir.value.set(Math.sin(sAz) * Math.cos(sEl), Math.sin(sEl), -Math.cos(sAz) * Math.cos(sEl));
    starAmount = k.stars ?? 0;
    U.uStars.value = starAmount;
    stars.visible = starAmount > 0;
    const g = def.ground;
    G.uA.value.setHex(g.a); G.uB.value.setHex(g.b); G.uC.value.setHex(g.c); G.uHedge.value.setHex(g.hedge);
    G.uLights.value = g.lights ?? 0;
    puffLit.setHex(k.mistLit); puffDark.setHex(k.mistDark);
    const dusk = def.particleMode === 'fireflies';
    flyMat.uniforms.uColor.value.setHex(def.particleColor ?? 0xffd27a);
    flyMat.uniforms.uGain.value = dusk ? 1.4 : 0.8;
    flyMat.uniforms.uFluff.value = dusk ? 0 : 1;
    flyMat.uniforms.uScale.value = dusk ? 900 : 2400; // fluff is bigger than a firefly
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
    U.uFlash.value.setRGB(flash.r * flash.k * 0.06, flash.g * flash.k * 0.06, flash.b * flash.k * 0.06);
    if (gust > 0) gust = Math.max(0, gust - dt / 0.8);
    // cumulus drift slowly sideways and always face the eye (a few cm a second: 10 updates a second is plenty)
    puffT -= dt;
    if (puffT <= 0 || gust > 0) {
      puffT = 0.1;
      updatePuffs(time);
    }
    shootingStar(dt);
  }

  let puffT = 0;
  function updatePuffs(time) {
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
  }

  // a shooting star now and then at dusk
  function shootingStar(dt) {
    const st = shootState;
    if (!shoot.visible) {
      if (starAmount <= 0) return;
      st.wait -= dt;
      if (st.wait <= 0) {
        const az = (rnd() - 0.5) * 1.6; const el = 0.12 + rnd() * 0.35; const r = 28;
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
    groundY,
    triCount: Math.round(domeGeo.index.count / 3 + groundGeo.index.count / 3 + islGeo.attributes.position.count / 3 + 4),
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
