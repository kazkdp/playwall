// Beach Catch: the sunlit cove behind the wall, and the driftwood window frame in the room.
//
// Behind the wall (all in `root`, a child of the game group, z < 0):
// - A self-owned stencil window (the DEPTH-WINDOW recipe, docs/DEPTH-WINDOW.md): an invisible
//   mask over the wall's opening writes the game's own stencil bit (WORLD_BIT 0x80, write mask
//   0x80, so the hub's portal bits 0x01..0x1f and the unfold window 0x40 are never touched) and
//   every cove material draws only where that bit is set. The core's unfold clip
//   (clipToWindow, userData.pwClip) overwrites game materials while the game opens; applyStencil()
//   puts ours back once it lets go.
// - A curved 3D sand floor from the wall to 4.8 m deep (tiled sand albedo + normal map, lit
//   by a fixed sun), its far edge rolling down over a soft lip to hide the join.
// - The beach hut (GLB) on the left with a catenary string of 8 lantern bulbs (rally tracker),
//   coastal rocks (one InstancedMesh) along the far flanks.
// - Four concentric curved shells (cylinder arcs centred on the player's eye when the game
//   opened): L3 canopy fronds 5.8 m, L2 cliffs 10 m (7% wider so its cliff edges overlap L1's
//   cutouts from anywhere in the room), L1 bay 12.5 m, L0 sky 24 m. L2 and L3 use a small
//   normal-mapped shader that adds coloured bounce light from the flying beach ball.
// The whole wall is the open window (Kas 2026-12-09: no fake frame); the ball flies between the
// worlds through open air. The bay and the sea in the sky painting move: a soft swell, sun
// glints and waves rolling in to the shore (WATER_FRAG).
// Nothing here allocates per frame.
import {
  Group, Mesh, InstancedMesh, Object3D, PlaneGeometry, BufferGeometry, Float32BufferAttribute,
  SphereGeometry, TubeGeometry, CatmullRomCurve3, Vector3, Color,
  MeshBasicMaterial, ShaderMaterial, TextureLoader, SRGBColorSpace, RepeatWrapping, ClampToEdgeWrapping,
  Shape, ShapeGeometry, AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp, FrontSide, DoubleSide,
  CustomBlending, OneFactor, AddEquation, LinearMipmapLinearFilter, DataTexture,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';

import skyUrl from './assets/cove_l0_sky.webp?url';
import bayUrl from './assets/cove_l1_bay.webp?url';
import cliffsUrl from './assets/cove_l2_cliffs.webp?url';
import cliffsNUrl from './assets/cove_l2_cliffs_normal.webp?url';
import canopyUrl from './assets/cove_l3_canopy.webp?url';
import canopyNUrl from './assets/cove_l3_canopy_normal.webp?url';
import sandUrl from './assets/sand_albedo.webp?url';
import sandNUrl from './assets/sand_normal.webp?url';

export const WORLD_BIT = 0x80;
export const SAND_DEPTH = 4.8;      // the 3D sand runs this far back
const HUT_X = -2.35;
// Round 6 (Kas: "this place is high above and the sea is down below, like a cliff edge"): the
// sea is a real 3D plane at sand level now, and the sand's back edge (the lip where it dips
// under the water) wanders in and out along a noise line, held back around the hut.
export const SEA_DROP = 0.04;       // sea surface below the sand's base height (m)
const h1 = n => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
const vn = x => { const i = Math.floor(x); let f = x - i; f = f * f * (3 - 2 * f); return h1(i) + (h1(i + 1) - h1(i)) * f; };
export const lipDepth = x => SAND_DEPTH - 0.35 + (vn(x * 0.35 + 2.0) - 0.5) * 0.8 + 0.5 * Math.exp(-(((x - HUT_X) / 1.5) ** 2));
const LIP_GLSL = /* glsl */`
  float lh1(float n) { return fract(sin(n) * 43758.5453); }
  float lvn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(lh1(i), lh1(i + 1.0), f); }
  float lipDepth(float x) { float hx = (x - (${HUT_X.toFixed(3)})) / 1.5; return ${(SAND_DEPTH - 0.35).toFixed(3)} + (lvn(x * 0.35 + 2.0) - 0.5) * 0.8 + 0.5 * exp(-hx * hx); }
`;
export const HUT = { x: HUT_X, z: -4.1, rot: 0.55, scale: 0.85 };
export const BULBS = 8;
const MASK_ORDER = -60;

// ---------- stencil ----------
export function stencilIn(m) {
  m.stencilWrite = true; m.stencilRef = WORLD_BIT; m.stencilFunc = EqualStencilFunc;
  m.stencilFuncMask = WORLD_BIT; m.stencilWriteMask = 0;
  m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
}

// ---------- shared light: a warm late-morning sun, sky ambient and the ball's bounce ----------
// One uniforms object feeds every lit cove material.
export function createLight() {
  return {
    uSun: { value: new Vector3(0.35, 0.85, 0.4).normalize() }, // world space, set each frame
    uSunCol: { value: new Color(1.0, 0.92, 0.78) },
    uAmb: { value: new Color(0.52, 0.6, 0.72) },
    uBall: { value: new Vector3(0, -100, 0) },                 // world position of the ball
    uBallCol: { value: new Color(1, 0.5, 0.3) },
    uBallK: { value: 0 },
    uDusk: { value: 0 },                                       // 0 day .. 1 golden sunset
  };
}

const LIT_VERT = /* glsl */`
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main() {
    vUv = uv;
    vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    vec4 w = modelMatrix * p;
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const LIT_FRAG = /* glsl */`
  uniform sampler2D map; uniform vec3 uTint; uniform float uEmis;
  uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb;
  uniform vec3 uBall; uniform vec3 uBallCol; uniform float uBallK;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main() {
    vec3 alb = texture2D(map, vUv).rgb * uTint;
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    float d = dot(N, uSun);
    vec3 light = uAmb + uSunCol * smoothstep(-0.25, 0.85, d) * 0.95;
    vec3 tb = uBall - vW; float dist = length(tb);
    light += uBallCol * uBallK * max(dot(N, tb / max(dist, 1e-3)), 0.0) / (1.0 + dist * dist * 3.0);
    gl_FragColor = vec4(alb * light + alb * uEmis, 1.0);
    #include <colorspace_fragment>
  }
`;
// A lit, stencilled material for the hut, rocks and the companion.
let white = null;
export function litMaterial(light, map, tint = 0xffffff, emis = 0) {
  if (!map) { white ??= new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; map = white; }
  const m = new ShaderMaterial({
    vertexShader: LIT_VERT, fragmentShader: LIT_FRAG,
    uniforms: { ...light, map: { value: map }, uTint: { value: new Color(tint) }, uEmis: { value: emis } },
  });
  return m;
}

// L2 / L3: albedo + camera-facing 3D normal map, lit by the sun and the flying ball.
const SHELL_FRAG = /* glsl */`
  uniform sampler2D map; uniform sampler2D nmap; uniform float uLift;
  uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb;
  uniform vec3 uBall; uniform vec3 uBallCol; uniform float uBallK;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vT;
  void main() {
    vec4 a = texture2D(map, vUv);
    if (a.a < 0.02) discard;
    vec3 n = normalize(texture2D(nmap, vUv).rgb * 2.0 - 1.0);
    vec3 Nf = normalize(vN), T = normalize(vT), B = cross(Nf, T);
    vec3 N = normalize(T * n.x + B * n.y + Nf * n.z);
    vec3 light = uAmb * 0.8 + uSunCol * max(dot(N, uSun), 0.0) * 0.55 + uLift;
    vec3 tb = uBall - vW; float dist = length(tb);
    light += uBallCol * uBallK * 1.6 * max(dot(N, tb / max(dist, 1e-3)), 0.0) * smoothstep(9.0, 0.0, dist);
    // soft edges, so a painting never ends in a hard line when you look in from the side (round 7)
    float ef = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
    gl_FragColor = vec4(a.rgb * light, a.a * ef);
    #include <colorspace_fragment>
  }
`;
const SHELL_VERT = /* glsl */`
  attribute vec3 tangent3;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vT;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vT = normalize(mat3(modelMatrix) * tangent3);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// L0 / L1: the painted sea moves. Water is found by colour (blue-green, below the painting's
// horizon at v = 0.5); there the texture is gently displaced by a swell, sun glints twinkle,
// and soft bright bands roll in toward the shore. Everything else is the painting as it is.
const WATER_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const WATER_FRAG = /* glsl */`
  uniform sampler2D map; uniform float uT; uniform float uShore; uniform float uDusk; uniform float uCut;
  varying vec2 vUv;
  float waterAt(vec4 c, float v) {
    return smoothstep(0.06, 0.2, c.b - c.r) * smoothstep(0.505, 0.485, v);
  }
  void main() {
    if (vUv.y < uCut) discard;
    vec4 c0 = texture2D(map, vUv);
    float w = waterAt(c0, vUv.y);
    // depth into the sea: 0 at the horizon, 1 near the shore
    float d = clamp((0.5 - vUv.y) * 4.0, 0.0, 1.0);
    // Round 3 (Kas: the moving bands looked fake and uniform): the painted sea stays still
    // apart from a few faint, slow sun glints far out; the real waves are 3D, on the sand.
    vec4 c = c0;
    float g = sin(vUv.x * 900.0 + uT * 0.9) * sin(vUv.y * 1500.0 - uT * 0.7) * sin(vUv.x * 410.0 - vUv.y * 620.0 + uT * 1.3);
    c.rgb += vec3(1.0, 0.97, 0.85) * pow(max(g, 0.0), 22.0) * 0.35 * w * (1.0 - d) * uShore;
    // Round 5 (Kas: the sky slowly turns to sunset as the run grows): warm the sky toward
    // orange at the horizon and rose-violet above, a low sun glow, and a gold path on the sea
    if (uDusk > 0.001) {
      float above = smoothstep(0.47, 0.53, vUv.y);
      vec3 skyT = mix(vec3(1.35, 0.72, 0.45), vec3(0.95, 0.6, 0.88), smoothstep(0.52, 0.9, vUv.y));
      vec3 seaT = vec3(0.92, 0.7, 0.72);
      vec3 tint = mix(seaT, skyT, above);
      c.rgb = mix(c.rgb, c.rgb * tint, uDusk);
      float sx = vUv.x - 0.62;
      float glow = exp(-sx * sx * 30.0 - pow((vUv.y - 0.52) * 9.0, 2.0));
      c.rgb += vec3(1.0, 0.55, 0.25) * glow * 0.55 * uDusk * above;
      float path = exp(-sx * sx * 260.0) * smoothstep(0.2, 0.49, vUv.y) * (1.0 - above);
      c.rgb += vec3(1.0, 0.7, 0.35) * path * 0.4 * uDusk * w;
    }
    gl_FragColor = c;
    #include <colorspace_fragment>
  }
`;

// A cylinder arc centred on the eye E: radius R, horizontal half-angle hA, vertical angles
// [vA0, vA1] (radians, 0 = eye level). Normals face the eye; tangent3 runs along +u.
function arcGeometry(E, R, hA, vA0, vA1, NX = 24, NY = 8) {
  const pos = [], nor = [], uv = [], tan = [], idx = [];
  for (let j = 0; j <= NY; j++) {
    const v = j / NY, th = vA0 + (vA1 - vA0) * v;
    for (let i = 0; i <= NX; i++) {
      const u = i / NX, ph = -hA + 2 * hA * u;
      const s = Math.sin(ph), c = Math.cos(ph);
      pos.push(E.x + R * s, E.y + R * Math.tan(th), E.z - R * c);
      nor.push(-s, 0, c);
      tan.push(c, 0, s);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, cc = a + NX + 1, d = cc + 1;
    idx.push(a, d, b, a, cc, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('tangent3', new Float32BufferAttribute(tan, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// A soft round shadow texture (shared by every contact shadow).
export function shadowTexture() {
  return canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(60,35,10,0.55)'); gr.addColorStop(0.55, 'rgba(60,35,10,0.28)'); gr.addColorStop(1, 'rgba(60,35,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

// seeded random (build time)
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// ---------- the cove ----------
// PW, PH: wall size; sandY: sand height (wall-local); eye: {x,y,z} nominal eye; win: the opening
// {x0,x1,y0,y1}. Returns the pieces the game moves, plus update/dispose.
export function createCove({ PW, PH, sandY, eye, opening, light, renderer = null }) {
  const root = new Group();
  const own = [], mats = [];
  const keep = x => { own.push(x); return x; };
  const wmat = m => { mats.push(m); own.push(m); return m; };
  const loader = new TextureLoader();
  const aniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  const tex = (url, srgb = true, repeat = false) => {
    const t = keep(loader.load(url));
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
    t.anisotropy = aniso;
    t.minFilter = LinearMipmapLinearFilter;
    return t;
  };

  // ---- the mask: the opening (the whole wall) writes WORLD_BIT ----
  const ow = opening.x1 - opening.x0, oh = opening.y1 - opening.y0;
  const maskMat = keep(new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: FrontSide }));
  // rounded corners that follow the wall's own outline (round 7, Kas: "the wall edge and the
  // game edge are two different things"); same radius rule as the hub outline, minus the inset
  const rc = Math.max(0.005, Math.min(0.05, Math.min(PW, PH) * 0.08));
  const rr = new Shape();
  rr.moveTo(-ow / 2 + rc, -oh / 2); rr.lineTo(ow / 2 - rc, -oh / 2); rr.quadraticCurveTo(ow / 2, -oh / 2, ow / 2, -oh / 2 + rc);
  rr.lineTo(ow / 2, oh / 2 - rc); rr.quadraticCurveTo(ow / 2, oh / 2, ow / 2 - rc, oh / 2); rr.lineTo(-ow / 2 + rc, oh / 2);
  rr.quadraticCurveTo(-ow / 2, oh / 2, -ow / 2, oh / 2 - rc); rr.lineTo(-ow / 2, -oh / 2 + rc); rr.quadraticCurveTo(-ow / 2, -oh / 2, -ow / 2 + rc, -oh / 2);
  const mask = new Mesh(keep(new ShapeGeometry(rr, 8)), maskMat);
  // on the wall outline's own plane (the game group sits 18 mm in front of the glass; the
  // outline is 4 mm in front), so from an angle the window's edge and the wall's edge are one
  mask.position.set((opening.x0 + opening.x1) / 2, (opening.y0 + opening.y1) / 2, -0.014);
  mask.renderOrder = MASK_ORDER;
  root.add(mask);
  function applyStencil() {
    if (!maskMat.userData.pwClip) {
      maskMat.stencilWrite = true; maskMat.stencilRef = WORLD_BIT; maskMat.stencilFunc = AlwaysStencilFunc;
      maskMat.stencilWriteMask = WORLD_BIT; maskMat.stencilFuncMask = 0xff;
      maskMat.stencilFail = maskMat.stencilZFail = maskMat.stencilZPass = ReplaceStencilOp;
    }
    for (const m of mats) if (!m.userData.pwClip) stencilIn(m);
  }

  // ---- angles of the window as the player sees it (for the shells' frustum fit) ----
  const ez = Math.max(0.8, eye.z);
  const winH = Math.atan(Math.max(Math.abs(opening.x0 - eye.x), Math.abs(opening.x1 - eye.x)) / ez);
  const winTop = Math.atan((opening.y1 - eye.y) / ez), winBot = Math.atan((opening.y0 - eye.y) / ez);
  // the sand's far lip as seen from the eye: the bay's own sand must start below it
  const lipA = Math.atan((sandY - 0.25 - eye.y) / (ez + SAND_DEPTH));
  const E = { x: eye.x * 0.5, y: eye.y, z: ez };
  // bay and cliffs: the painting's horizon (v = 0.5) at eye level
  const vHalf = Math.max(Math.abs(winBot) * 1.25, Math.abs(winTop) * 1.25, -lipA + 0.07, 0.2);
  const hHalf = Math.min(1.25, Math.max(winH * 1.3, vHalf * 1.55));

  // L0 sky: opaque, far, wide
  const waterT = { value: 0 };
  const waterMat = (map, opts) => wmat(new ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, side: DoubleSide,
    uniforms: { map: { value: map }, uT: waterT, uShore: { value: opts.shore }, uDusk: light.uDusk, uCut: { value: opts.cut } }, ...opts.mat,
  }));
  const skyTex = tex(skyUrl);
  const skyMat = waterMat(skyTex, { shore: 0.6, cut: -1, mat: { depthWrite: true } });
  const sky = new Mesh(keep(arcGeometry(E, ez + 24, 1.35, -0.75, 0.75, 32, 10)), skyMat);
  sky.renderOrder = -20;
  // L1 bay
  // the bay painting keeps only what stands above its horizon (the islands); its painted
  // water and beach are replaced by the 3D sea and sand (round 6)
  const bayMat = waterMat(tex(bayUrl), { shore: 1, cut: 0.497, mat: { transparent: true, depthWrite: false } });
  const bay = new Mesh(keep(arcGeometry(E, ez + 12.5, hHalf, -vHalf, vHalf)), bayMat);
  bay.renderOrder = 1;
  // L2 cliffs (7% wider than the bay's fit) and L3 canopy (fitted to the window's top corners)
  const shellMat = (map, nmap, lift) => wmat(new ShaderMaterial({
    vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { ...light, map: { value: map }, nmap: { value: nmap }, uLift: { value: lift } },
  }));
  const cliffs = new Mesh(keep(arcGeometry(E, ez + 10, hHalf * 1.07, -vHalf, vHalf)), shellMat(tex(cliffsUrl), tex(cliffsNUrl, false), 0.28));
  cliffs.renderOrder = 2;
  const cA0 = Math.min(winBot, -0.1) * 1.15, cA1 = Math.max(winTop, 0.12) * 1.15;
  const canopy = new Mesh(keep(arcGeometry(E, ez + 5.8, winH * 1.22, cA0, cA1, 16, 6)), shellMat(tex(canopyUrl), tex(canopyNUrl, false), 0.22));
  canopy.renderOrder = 3;
  root.add(sky, bay, cliffs, canopy);

  // ---- 3D sand: x widens with depth, far edge rolls down over a soft lip ----
  {
    const NX = 72, NZ = 24, pos = [], nor = [], uv = [], idx = [], bank = [];
    const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const bankStart = d => Math.min(2.0, Math.max(0.4, PW * 0.5 * (1 + d / 1.7) * 0.82)) + 0.9;
    const rnd = seeded(7);
    const bumps = Array.from({ length: 6 }, () => [rnd() * 6 - 3, -rnd() * 4.2 - 0.4, 0.4 + rnd() * 0.8, (rnd() - 0.3) * 0.09]);
    const hAt = (x, z) => {
      let h = 0;
      for (const [bx, bz, r, a] of bumps) h += a * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (r * r));
      const d = -z;
      const lip = lipDepth(x);
      if (d > lip) { const k = (d - lip) / 0.9; h -= 0.55 * k * k; }
      h *= Math.min(1, d / 0.5);
      // round 7 (Kas: peeking left and right showed the sand's side edge): past the play area
      // the sand climbs into dune banks on both sides, so the cove is closed in, and the banks
      // sink back down to the waterline at the back
      const s = Math.abs(x) - bankStart(d);
      if (s > 0) {
        const fade = 1 - smoothstep(lip - 1.4, lip + 0.2, d);
        const rise = 1.5 * smoothstep(0, 2.4, s) + 0.5 * smoothstep(1.8, 6, s);
        h += (rise + 0.28 * (vn(x * 0.9 + d * 0.7 + 11) - 0.5) * smoothstep(0, 1.2, s)) * fade;
      }
      return h;
    };
    for (let j = 0; j <= NZ; j++) {
      const v = j / NZ, z = -(v * (SAND_DEPTH + 0.8));
      // wide enough that its side edges never show, even looking in from the side
      const half = 7 + -z * 1.7;
      for (let i = 0; i <= NX; i++) {
        // denser near the middle, where the play is
        const u = 2 * (i / NX) - 1, x = half * Math.sign(u) * Math.abs(u) ** 1.6;
        const y = sandY + hAt(x, z);
        pos.push(x, y, z);
        bank.push(Math.min(1, Math.max(0, (Math.abs(x) - bankStart(-z)) / 1.6)) * (1 - smoothstep(lipDepth(x) - 1.4, lipDepth(x) + 0.2, -z)));
        const e = 0.05, nx = hAt(x - e, z) - hAt(x + e, z), nz = hAt(x, z - e) - hAt(x, z + e);
        const l = Math.hypot(nx, 2 * e, nz);
        nor.push(nx / l, 2 * e / l, nz / l);
        uv.push(x / 1.3, -z / 1.3);
      }
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = keep(new BufferGeometry());
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('bank', new Float32BufferAttribute(bank, 1));
    g.setIndex(idx);
    const sandMat = wmat(new ShaderMaterial({
      vertexShader: LIT_VERT.replace('varying vec2 vUv;', 'attribute float bank; varying float vBank; varying vec2 vUv;').replace('vUv = uv;', 'vUv = uv; vBank = bank;'),
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform sampler2D nmap;
        uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb;
        uniform vec3 uBall; uniform vec3 uBallCol; uniform float uBallK;
        uniform vec3 uFar; uniform vec3 uX; uniform vec3 uZ; uniform float uWallZ;
        varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vBank;
        float hb(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float nb(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hb(i), hb(i + vec2(1, 0)), f.x), mix(hb(i + vec2(0, 1)), hb(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec3 alb = texture2D(map, vUv).rgb * vec3(1.06, 1.0, 0.9);
          // the side dunes: warmer, darker sand with patches of dune grass
          float grass = smoothstep(0.45, 0.75, nb(vUv * 2.3) * 0.7 + nb(vUv * 7.0) * 0.3 + vBank * 0.35) * vBank;
          alb = mix(alb, alb * vec3(0.92, 0.86, 0.76), vBank * 0.6);
          alb = mix(alb, vec3(0.42, 0.55, 0.24) * (0.8 + 0.4 * nb(vUv * 19.0)), grass * 0.85);
          vec3 n = texture2D(nmap, vUv).rgb * 2.0 - 1.0;
          vec3 Nf = normalize(vN);
          vec3 N = normalize(uX * n.x - uZ * n.y + Nf * n.z * 1.4);
          vec3 light = uAmb + uSunCol * max(dot(N, uSun), 0.0) * 0.9;
          vec3 tb = uBall - vW; float dist = length(tb);
          light += uBallCol * uBallK * max(dot(N, tb / max(dist, 1e-3)), 0.0) / (1.0 + dist * dist * 3.0);
          vec3 col = alb * light;
          // distance haze toward the painted bay's sand
          float far = smoothstep(2.2, 5.2, length(vW - cameraPosition) - uWallZ);
          gl_FragColor = vec4(mix(col, uFar, far * 0.4), 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: {
        ...light, map: { value: tex(sandUrl, true, true) }, nmap: { value: tex(sandNUrl, false, true) },
        uFar: { value: new Color(0.93, 0.83, 0.64) }, uX: { value: new Vector3(1, 0, 0) }, uZ: { value: new Vector3(0, 0, 1) },
        uWallZ: { value: ez },
      },
    }));
    const sand = new Mesh(g, sandMat);
    sand.renderOrder = -10;
    root.add(sand);
    root.userData.sandMat = sandMat;
    root.userData.sandHeight = hAt;
  }

  // ---- the swash: real waves washing up the back of the sand (round 3) ----
  // Each wave has its own size, speed and ragged edge (value noise along x, re-seeded per
  // wave); every few waves a bigger set wave; the water leaves dark wet sand as it drains.
  // zSea: the waterline just behind the sand's crest; waves run forward from it
  const SW = { zBack: -(SAND_DEPTH + 0.8), zFront: -3.2, zSea: -(SAND_DEPTH - 0.1) };
  const swU = { uReach: { value: 0 }, uWet: { value: 0 }, uWetK: { value: 0 }, uSeed: { value: 0 }, uT: { value: 0 }, uBack: { value: SW.zSea }, uFlow: { value: 0 } };
  {
    const hAt = root.userData.sandHeight;
    const NX = 48, NZ = 14, pos = [], idx = [];
    for (let j = 0; j <= NZ; j++) {
      const z = SW.zFront + (SW.zBack - SW.zFront) * (j / NZ);
      const half = 3.2 + -z * 1.7;
      for (let i = 0; i <= NX; i++) { const x = -half + 2 * half * (i / NX); pos.push(x, sandY + hAt(x, z) + 0.008, z); }
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = keep(new BufferGeometry());
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const swMat = wmat(new ShaderMaterial({
      vertexShader: /* glsl */`
        varying vec3 vL; varying vec3 vW;
        void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
      `,
      fragmentShader: /* glsl */`
        uniform float uReach; uniform float uWet; uniform float uWetK; uniform float uSeed; uniform float uT;
        uniform float uBack; uniform float uFlow;
        varying vec3 vL; varying vec3 vW;
        ${LIP_GLSL}
        float h1(float n) { return fract(sin(n) * 43758.5453); }
        float vnoise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float x = vL.x, z = vL.z;
          // ragged edge: two octaves of noise along the shore, fresh for every wave
          float rag = (vnoise(x * 1.3 + uSeed) - 0.5) * 0.55 + (vnoise(x * 4.1 + uSeed * 1.7) - 0.5) * 0.18;
          // waves run up from the real waterline (where the lip dips under the sea)
          float back = -(lipDepth(x) + 0.24);
          float edge = back + uReach * (1.0 + rag);
          float wet = back + uWet * (1.0 + rag * 0.8);
          float d = edge - z;                       // > 0: under water (water comes from the back)
          // foam: a bright ragged line at the edge, broken lace behind it, drifting with the flow
          vec2 q = vec2(x * 3.2, z * 3.2 + uFlow);
          float lace = n2(q) * 0.65 + n2(q * 2.7 + 3.1) * 0.35;
          float line = smoothstep(0.0, 0.03, d) * (1.0 - smoothstep(0.05, 0.16 + lace * 0.12, d));
          float laceK = smoothstep(0.55, 0.75, lace) * smoothstep(0.08, 0.3, d) * (1.0 - smoothstep(0.6, 1.4, d));
          float foam = clamp(line * (0.6 + lace * 0.6) + laceK * 0.55, 0.0, 1.0);
          // thin clear water over the sand, deepening toward the back
          float water = smoothstep(0.0, 0.05, d) * (0.22 + 0.4 * smoothstep(0.1, 1.2, d));
          vec3 wc = mix(vec3(0.42, 0.74, 0.72), vec3(0.18, 0.5, 0.58), smoothstep(0.2, 1.4, d));
          // wet sand left behind as it drains
          float wk = uWetK * smoothstep(-0.02, 0.06, wet - z) * (1.0 - smoothstep(0.0, 0.05, d));
          vec3 col = mix(vec3(0.36, 0.27, 0.17), wc, smoothstep(0.0, 0.05, d));
          float a = max(wk * 0.32, water);
          col = mix(col, vec3(1.0, 0.99, 0.95), foam); a = max(a, foam * 0.92);
          if (a < 0.004) discard;
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }
      `,
      uniforms: swU, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
    const swash = new Mesh(g, swMat);
    swash.renderOrder = 1.6;
    swash.frustumCulled = false;
    root.add(swash);
  }
  // wave driver: surge (ease out) -> backwash (ease in) -> a pause; sizes vary, every 4-6th is big
  const wave = { ph: 'pause', t: 0, dur: 1.5, A: 0.8, n: 0, big: 4, back: 3, event: 0 };
  let swReach = 0, swWet = 0, swWetK = 0;
  function stepWaves(dt) {
    wave.t += dt;
    if (wave.ph === 'pause' && wave.t >= wave.dur) {
      wave.n++;
      const big = wave.n % wave.big === 0;
      if (big) wave.big = 4 + Math.floor(Math.random() * 3);
      wave.A = big ? 1.2 + Math.random() * 0.3 : 0.4 + Math.random() * 0.5;
      wave.dur = 1.2 + wave.A * 0.8 + Math.random() * 0.4;
      wave.from = swReach;
      wave.ph = 'surge'; wave.t = 0;
      swU.uSeed.value = Math.random() * 100;
      wave.event = wave.A;
    } else if (wave.ph === 'surge') {
      const u = Math.min(1, wave.t / wave.dur);
      swReach = wave.from + (wave.A - wave.from) * (1 - (1 - u) * (1 - u));
      if (u >= 1) { wave.ph = 'back'; wave.t = 0; wave.back = 2.4 + Math.random() * 1.4; }
    } else if (wave.ph === 'back') {
      const u = Math.min(1, wave.t / wave.back);
      swReach = wave.A * (1 - u * u) - 0.25 * u * u;
      // the next wave may roll in before this one has fully drained
      if (u >= 1 || (u > 0.55 && Math.random() < dt * 0.8)) { wave.ph = 'pause'; wave.t = 0; wave.dur = u >= 1 ? 0.2 + Math.random() * 2.2 : 0; }
    }
    if (swReach > swWet) { swWet = swReach; swWetK = 1; }
    else { swWetK = Math.max(0, swWetK - dt * 0.12); if (swWetK <= 0) swWet = swReach; }
    swU.uReach.value = swReach; swU.uWet.value = swWet; swU.uWetK.value = swWetK;
    // foam drifts in with the surge, out with the backwash
    swU.uFlow.value += dt * (wave.ph === 'surge' ? 0.9 : -0.35);
  }

  // ---- the sea: a real water plane at sand level out to the horizon (round 6) ----
  // Shallow turquoise at the waterline, deeper blue further out, and far away it takes the
  // painted sky's own sea colour in exactly that direction, so it meets the painted horizon
  // without a seam. Slow, irregular two-octave ripples and sparse sun glints (no bands).
  const seaU = {
    skyMap: { value: skyTex }, uE: { value: new Vector3(E.x, E.y, E.z) }, uSky: { value: new Vector3(1.35, -0.75, 0.75) },
    uT: waterT, uDusk: light.uDusk,
  };
  {
    const y = sandY - SEA_DROP, z0 = -3.4, z1 = -160, X = 160;
    const g = keep(new BufferGeometry());
    g.setAttribute('position', new Float32BufferAttribute([-X, y, z0, X, y, z0, -X, y, z1, X, y, z1], 3));
    g.setIndex([0, 1, 3, 0, 3, 2]);
    const seaMat = wmat(new ShaderMaterial({
      vertexShader: /* glsl */`
        varying vec3 vL;
        void main() { vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D skyMap; uniform vec3 uE; uniform vec3 uSky; uniform float uT; uniform float uDusk;
        varying vec3 vL;
        ${LIP_GLSL}
        float sh2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float sn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(sh2(i), sh2(i + vec2(1, 0)), f.x), mix(sh2(i + vec2(0, 1)), sh2(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec3 d = vL - uE;
          float hd = length(d.xz);
          // the painted sky's sea in this direction (the far colour)
          float ph = atan(d.x, -d.z), th = atan(d.y, hd);
          vec2 suv = vec2((ph + uSky.x) / (2.0 * uSky.x), (th - uSky.y) / (uSky.z - uSky.y));
          vec3 far = texture2D(skyMap, clamp(suv, 0.001, 0.999)).rgb;
          // near: shallow over sand at the waterline, deeper further out
          float ds = max(0.0, -vL.z - lipDepth(vL.x) - 0.2);
          vec3 col = mix(vec3(0.3, 0.78, 0.76), vec3(0.07, 0.42, 0.58), 1.0 - exp(-ds / 1.6));
          vec2 q = vL.xz;
          float n = sn2(q * 0.7 + vec2(uT * 0.05, uT * 0.11)) * 0.6 + sn2(q * 2.1 - vec2(uT * 0.17, uT * 0.07)) * 0.4;
          col *= 0.92 + 0.16 * n;
          float gl = pow(sn2(q * 6.0 + vec2(uT * 0.4, -uT * 0.3)) * sn2(q * 4.3 - uT * 0.25), 7.0);
          col += vec3(1.0, 0.97, 0.88) * gl * 1.6 * (1.0 - smoothstep(4.0, 25.0, hd));
          col = mix(col, far, smoothstep(5.0, 40.0, hd));
          // sunset: warmer water, a soft gold path toward the low sun
          col = mix(col, col * vec3(0.95, 0.72, 0.72), uDusk);
          float sunPh = (0.62 * 2.0 - 1.0) * uSky.x;
          float path = exp(-pow((ph - sunPh) * 7.0, 2.0)) * smoothstep(3.0, 30.0, hd);
          col += vec3(1.0, 0.66, 0.32) * path * (0.25 + 0.5 * n) * uDusk * 0.6;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: seaU,
    }));
    const sea = new Mesh(g, seaMat);
    sea.renderOrder = -12;
    sea.frustumCulled = false;
    root.add(sea);
  }

  // ---- hut lanterns: a catenary wire and 8 bulbs (unlit until the rally lights them) ----
  const hutGroup = new Group();
  hutGroup.position.set(HUT.x, sandY, HUT.z);
  hutGroup.rotation.y = HUT.rot;
  hutGroup.scale.setScalar(HUT.scale);
  root.add(hutGroup);
  // the string follows the hut's front gable trim (measured from beach_hut.glb: eaves at
  // x = +-1.45, y 1.42, the ridge at y 2.28, front face z ~1.55), sagging a little between
  const wirePts = [];
  const EAVE = [1.42, 1.42], RIDGE = 2.24, GZ = 1.6, GX = 1.42;
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, x = -GX + 2 * GX * u;
    const line = EAVE[0] + (RIDGE - EAVE[0]) * (1 - Math.abs(x) / GX);
    const seg = (u * 2) % 1;                       // 0..1 along each side of the gable
    wirePts.push(new Vector3(x, line - 0.07 - Math.sin(seg * Math.PI) * 0.07, GZ));
  }
  const wireCurve = new CatmullRomCurve3(wirePts);
  const wireMat = wmat(new MeshBasicMaterial({ color: 0x3a2a1c }));
  const wire = new Mesh(keep(new TubeGeometry(wireCurve, 32, 0.006, 4, false)), wireMat);
  hutGroup.add(wire);
  const bulbMat = wmat(new MeshBasicMaterial({ color: 0xffffff }));
  const bulbs = new InstancedMesh(keep(new SphereGeometry(0.038, 10, 8)), bulbMat, BULBS);
  const glowMat = wmat(new ShaderMaterial({
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vCol;
      void main() {
        vUv = uv; vCol = instanceColor;
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float s = length(instanceMatrix[0].xyz);
        c.xy += position.xy * s;
        gl_Position = projectionMatrix * c;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vCol;
      void main() { float d = length(vUv - 0.5) * 2.0; float k = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(vCol * k, 1.0); }
    `,
    transparent: true, depthWrite: false, blending: CustomBlending,
    blendSrc: OneFactor, blendDst: OneFactor, blendEquation: AddEquation,
  }));
  const glows = new InstancedMesh(keep(new PlaneGeometry(1, 1)), glowMat, BULBS);
  glows.renderOrder = 6;
  const bulbPos = [];
  const tmpO = new Object3D(), tmpC = new Color();
  for (let i = 0; i < BULBS; i++) {
    const p = wireCurve.getPointAt((i + 0.5) / BULBS);
    p.y -= 0.045;
    bulbPos.push(p);
    tmpO.position.copy(p); tmpO.scale.setScalar(1); tmpO.updateMatrix();
    bulbs.setMatrixAt(i, tmpO.matrix);
    tmpO.scale.setScalar(0.32); tmpO.updateMatrix();
    glows.setMatrixAt(i, tmpO.matrix);
    bulbs.setColorAt(i, tmpC.set(0x5a4632));
    glows.setColorAt(i, tmpC.set(0x000000));
  }
  bulbs.frustumCulled = glows.frustumCulled = false;
  hutGroup.add(bulbs, glows);
  const lit = new Float32Array(BULBS);   // 0..1 per bulb (eases in)
  let litN = 0, party = 0;

  // ---- contact shadows: companion and ball on the sand (one InstancedMesh of 2) ----
  const shTex = keep(shadowTexture());
  const shMat = wmat(new MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const shGeo = keep(new PlaneGeometry(1, 1)); shGeo.rotateX(-Math.PI / 2);
  const shadows = new InstancedMesh(shGeo, shMat, 2);
  shadows.frustumCulled = false; shadows.renderOrder = 4;
  root.add(shadows);
  function setShadow(i, x, z, size, k) {
    const hAt = root.userData.sandHeight;
    tmpO.position.set(x, sandY + hAt(x, z) + 0.002, z);
    tmpO.rotation.set(0, 0, 0);
    tmpO.scale.set(size * k + 1e-4, 1, size * k + 1e-4); tmpO.updateMatrix();
    shadows.setMatrixAt(i, tmpO.matrix);
    shadows.instanceMatrix.needsUpdate = true;
  }

  // ---- sand puffs (pooled, stencilled) ----
  const PUFFS = 28;
  const puffMat = wmat(new MeshBasicMaterial({ color: 0xf2d79b, transparent: true, opacity: 0.85, depthWrite: false }));
  const puffs = new InstancedMesh(keep(new SphereGeometry(1, 7, 5)), puffMat, PUFFS);
  puffs.frustumCulled = false; puffs.renderOrder = 5;
  const puffState = Array.from({ length: PUFFS }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.03 }));
  let puffNext = 0;
  tmpO.scale.setScalar(0); tmpO.updateMatrix();
  for (let i = 0; i < PUFFS; i++) puffs.setMatrixAt(i, tmpO.matrix);
  root.add(puffs);
  function puff(x, z, n = 4, spread = 0.6, dirX = 0, dirZ = 0) {
    const hAt = root.userData.sandHeight;
    for (let k = 0; k < n; k++) {
      const p = puffState[puffNext]; puffNext = (puffNext + 1) % PUFFS;
      p.life = p.max = 0.45 + Math.random() * 0.35;
      p.x = x + (Math.random() - 0.5) * 0.12; p.z = z + (Math.random() - 0.5) * 0.12; p.y = sandY + hAt(x, z) + 0.03;
      p.vx = (Math.random() - 0.5) * spread + dirX; p.vz = (Math.random() - 0.5) * spread + dirZ; p.vy = 0.5 + Math.random() * 0.7;
      p.s = 0.025 + Math.random() * 0.03;
    }
  }

  return {
    root, applyStencil, bulbPos, hutGroup, setShadow, puff, materials: mats,
    // a new wave started this frame: its size (0 otherwise), and where it breaks (wall-local)
    takeWave() { const k = wave.event; wave.event = 0; return k; },
    shoreZ: SW.zSea,
    sandHeight: (x, z) => root.userData.sandHeight(x, z),
    // the rally tracker: n bulbs lit (0..8); party: all twinkle
    setBulbs(n, isParty = false) { litN = n; if (isParty) party = 3.5; },
    update(dt, time) {
      waterT.value = time;
      swU.uT.value = time;
      stepWaves(dt);
      // bulbs ease on, flicker warmly; in a party they chase
      if (party > 0) party -= dt;
      for (let i = 0; i < BULBS; i++) {
        const want = i < litN ? 1 : 0;
        lit[i] += (want - lit[i]) * Math.min(1, dt * 4);
        let k = lit[i] * (0.9 + 0.1 * Math.sin(time * 7 + i * 2.1));
        if (party > 0) k = 0.5 + 0.5 * Math.max(0, Math.sin(time * 9 - i * 0.9));
        bulbs.setColorAt(i, tmpC.setRGB(0.35 + 0.65 * k, 0.27 + 0.55 * k, 0.2 + 0.18 * k));
        glows.setColorAt(i, tmpC.setRGB(1.0 * k, 0.72 * k, 0.32 * k));
      }
      bulbs.instanceColor.needsUpdate = glows.instanceColor.needsUpdate = true;
      // puffs
      let any = false;
      for (let i = 0; i < PUFFS; i++) {
        const p = puffState[i];
        if (p.life <= 0) continue;
        any = true;
        p.life -= dt;
        p.vy -= 2.2 * dt; p.vx *= 0.93; p.vz *= 0.93;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const a = Math.max(0, p.life / p.max);
        tmpO.position.set(p.x, p.y, p.z);
        tmpO.rotation.set(0, 0, 0);
        tmpO.scale.setScalar(p.life > 0 ? p.s * (0.6 + (1 - a) * 1.2) * Math.min(1, a * 3) : 0);
        tmpO.updateMatrix();
        puffs.setMatrixAt(i, tmpO.matrix);
      }
      if (any) puffs.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const o of own) o.dispose?.(); },
  };
}
