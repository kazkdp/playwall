// Open-sheet procedural origami roster & instanced paper renderer for Throw!.
// Pure Three.js zero-thickness folded planes (DoubleSide, flatShading) with
// baked crease-AO vertex colors, procedural matte cardstock grain bump map,
// GPU vertex-shader animation, and radial paint-wash hit shader.
// One InstancedMesh per species keeps 100+ active creatures (including all 28
// segments of the Long Ribbon Dragon) down to 11 draw calls total.
import {
  InstancedMesh, BufferGeometry, BufferAttribute, InstancedBufferAttribute,
  MeshStandardMaterial, CanvasTexture, RepeatWrapping, DoubleSide,
  DynamicDrawUsage, Matrix4, Color,
} from '@iwsdk/core';

export const SPECIES = [
  'plane', 'butterfly', 'crane', 'manta', 'bat',
  'dragonfly', 'jellyfish', 'pterodactyl', 'shuriken',
];
export const ALL_MESH_KEYS = [...SPECIES, 'dragonHead', 'dragonSeg'];

// Max instances per species mesh (headroom for 100+ active creatures)
const CAPACITY = {
  plane: 32, butterfly: 32, crane: 24, manta: 16, bat: 24,
  dragonfly: 24, jellyfish: 20, pterodactyl: 16, shuriken: 24,
  dragonHead: 4, dragonSeg: 96,
};

// Base visual scale per species (metres radius for hit-testing & outline sizing)
export const BASE_RADIUS = {
  plane: 0.11, butterfly: 0.10, crane: 0.125, manta: 0.145, bat: 0.13,
  dragonfly: 0.12, jellyfish: 0.115, pterodactyl: 0.15, shuriken: 0.095,
  dragon: 0.14,
};

// ---- geometry helpers ----
// Vertex tuple: [x, y, z, ao (0=deep crease .. 1=outer tip), amp, side, lag, mode]
const pt = (x, y, z, ao = 1, amp = 0, side = 0, lag = 0, mode = 0) => [x, y, z, ao, amp, side, lag, mode];
const mir = v => [-v[0], v[1], v[2], v[3], v[4], -v[5], v[6], v[7]];
const mirTri = ([a, b, c]) => [mir(a), mir(c), mir(b)];

function buildSheet(tris) {
  const n = tris.length * 3;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const anim = new Float32Array(n * 4);
  let vi = 0;
  for (const tri of tris) {
    for (const v of tri) {
      const [x, y, z, ao = 1, amp = 0, side = 0, lag = 0, mode = 0] = v;
      pos[vi * 3] = x; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = z;
      // Cool-tinted fold valley darkening (~18-24%) -> crisp warm-white outer tips
      const t = Math.max(0, Math.min(1, ao));
      col[vi * 3] = 0.74 + t * 0.26;
      col[vi * 3 + 1] = 0.78 + t * 0.215;
      col[vi * 3 + 2] = 0.86 + t * 0.125;
      uv[vi * 2] = (x + y * 0.5) * 6.0;
      uv[vi * 2 + 1] = (z + y * 0.5) * 6.0;
      anim[vi * 4] = amp;
      anim[vi * 4 + 1] = side;
      anim[vi * 4 + 2] = lag;
      anim[vi * 4 + 3] = mode;
      vi++;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('aAnim', new BufferAttribute(anim, 4));
  g.computeVertexNormals();
  return g;
}

function addSym(tris, rightTris) {
  for (const t of rightTris) {
    tris.push(t);
    tris.push(mirTri(t));
  }
}

// ---- 10 open-sheet origami geometries (forward -z, up +y, right +x) ----
function makePlaneGeo() {
  const tris = [];
  const N = pt(0, 0, -0.125, 1.0);
  const C = pt(0, 0.008, 0.095, 0.15);
  const K = pt(0, -0.036, 0.088, 0.0);
  const Kr = pt(0.004, 0.004, 0.094, 0.05);
  const W = pt(0.086, 0.016, 0.092, 0.95);
  const Wt = pt(0.098, 0.036, 0.080, 1.0);
  const Fl = pt(0.044, -0.002, 0.092, 0.55);
  const Fm = pt(0.022, 0.004, -0.025, 0.4);
  addSym(tris, [
    [N, Kr, W],
    [N, W, Wt],
    [N, K, Kr],
    [N, Fl, Kr],
    [N, Fm, W],
  ]);
  // Center top crease highlight strip
  tris.push([N, mir(Kr), C], [N, C, Kr]);
  return buildSheet(tris);
}

function makeButterflyGeo() {
  const tris = [];
  // Open V-fold spine (hollow on top, sharp fold ridge at bottom)
  const Sf = pt(0, -0.012, -0.038, 0.0);
  const Sb = pt(0, -0.010, 0.042, 0.0);
  const Sm = pt(0, -0.014, 0.002, 0.0);
  const Srf = pt(0.008, 0.008, -0.030, 0.25, 0.15, 1, 0, 1);
  const Srm = pt(0.010, 0.008, 0.002, 0.20, 0.15, 1, 0, 1);
  const Srb = pt(0.007, 0.006, 0.034, 0.25, 0.15, 1, 0.2, 1);
  // Forewing: dramatic angled 2-panel folded sheet
  const F1 = pt(0.096, 0.022, -0.062, 1.0, 0.80, 1, 0, 1);
  const F2 = pt(0.084, 0.012, 0.008, 0.92, 0.78, 1, 0.08, 1);
  const Fm = pt(0.052, 0.024, -0.022, 0.60, 0.78, 1, 0.04, 1);
  // Hindwing: notched swallowtail fold slightly lower & phase-lagged
  const H1 = pt(0.072, 0.004, 0.024, 0.90, 0.68, 1, 0.30, 1);
  const H2 = pt(0.038, -0.004, 0.078, 1.0, 0.64, 1, 0.36, 1);
  const H3 = pt(0.016, 0.002, 0.052, 0.50, 0.45, 1, 0.32, 1);
  addSym(tris, [
    [Sf, Srf, Sm], [Sm, Srf, Srm], [Sm, Srm, Sb], [Sb, Srm, Srb],
    // Forewing creased across Fm
    [Srf, F1, Fm], [Srf, Fm, Srm], [Fm, F1, F2], [Fm, F2, Srm],
    // Hindwing
    [Srm, H1, Srb], [Srb, H1, H2], [Srb, H2, H3],
  ]);
  return buildSheet(tris);
}

function makeCraneGeo() {
  const tris = [];
  // Hollow inverted-V origami saddle core (completely open underneath)
  const Bf = pt(0, 0.026, -0.032, 0.75);
  const Bb = pt(0, 0.026, 0.032, 0.75);
  const Bt = pt(0, 0.034, 0.0, 1.0);
  const Sr = pt(0.024, -0.016, 0.0, 0.0);
  const Srf = pt(0.012, 0.002, -0.028, 0.10);
  const Srb = pt(0.012, 0.002, 0.028, 0.10);
  // Upturned V-folded neck + sharp bent head/beak
  const Nf = pt(0, 0.004, -0.030, 0.10);
  const Nt = pt(0, 0.086, -0.090, 0.95);
  const Ncr = pt(0.006, 0.044, -0.054, 0.40);
  const Beak = pt(0, 0.068, -0.128, 1.0);
  const Hc = pt(0.005, 0.076, -0.094, 0.55);
  // Upturned V-folded tail spike
  const Tb = pt(0, 0.004, 0.030, 0.10);
  const Tt = pt(0, 0.084, 0.102, 1.0);
  const Tcr = pt(0.006, 0.044, 0.058, 0.40);
  // Broad 2-panel pleated flapping wings
  const Wrf = pt(0.012, 0.022, -0.024, 0.15, 0.15, 1, 0, 1);
  const Wrb = pt(0.012, 0.022, 0.028, 0.15, 0.15, 1, 0, 1);
  const Wm = pt(0.066, 0.020, 0.016, 0.65, 0.56, 1, 0.06, 1);
  const Wmf = pt(0.058, 0.030, -0.022, 0.72, 0.56, 1, 0, 1);
  const Wt = pt(0.136, 0.040, -0.006, 1.0, 0.60, 1, 0.12, 1);
  addSym(tris, [
    // Hollow saddle body
    [Bf, Bt, Srf], [Bt, Sr, Srf], [Bt, Bb, Sr], [Bb, Srb, Sr],
    // Open V-fold neck & beak
    [Nf, Bf, Ncr], [Ncr, Bf, Nt], [Nf, Ncr, Nt],
    [Nt, Hc, Beak],
    // Open V-fold tail
    [Tb, Tcr, Bb], [Tcr, Tt, Bb], [Tb, Tt, Tcr],
    // Broad creased origami wings
    [Wrf, Wmf, Wm], [Wrf, Wm, Wrb], [Wmf, Wt, Wm],
  ]);
  return buildSheet(tris);
}

function makeMantaGeo() {
  const tris = [];
  // Wide sweeping open-sheet diamond wings with 4 longitudinal ripple panels
  // Center dorsal spine & keel
  const Sn = pt(0, 0.004, -0.082, 0.25);
  const Sm = pt(0, 0.028, -0.008, 1.0);
  const Sb = pt(0, 0.006, 0.072, 0.25);
  // Forward cephalic paper horn flaps framing notched mouth
  const H0 = pt(0.014, 0.002, -0.078, 0.20);
  const H1 = pt(0.032, 0.006, -0.114, 1.0);
  const H2 = pt(0.042, 0.002, -0.074, 0.65);
  // 3 outward stations along each wing (mode 2: smooth traveling sine wave!)
  // Station 1 (inner shoulder)
  const A1 = pt(0.048, 0.006, -0.068, 0.45, 0.008, 1, 0.35, 2);
  const B1 = pt(0.054, 0.014, 0.002, 0.70, 0.010, 1, 0.75, 2);
  const C1 = pt(0.040, -0.002, 0.056, 0.45, 0.008, 1, 1.15, 2);
  // Station 2 (mid wing)
  const A2 = pt(0.102, 0.010, -0.036, 0.78, 0.020, 1, 0.85, 2);
  const B2 = pt(0.108, 0.016, 0.012, 0.90, 0.022, 1, 1.25, 2);
  const C2 = pt(0.088, 0.002, 0.044, 0.75, 0.020, 1, 1.60, 2);
  // Station 3 (swept wingtip)
  const Tip = pt(0.158, 0.016, 0.008, 1.0, 0.036, 1, 1.75, 2);
  // Long slender folded V-whip tail
  const T1 = pt(0.006, 0.002, 0.105, 0.40, 0.008, 1, 1.6, 2);
  const T2 = pt(0, -0.004, 0.175, 0.95, 0.014, 0, 2.3, 2);
  addSym(tris, [
    // Cephalic horns
    [H0, H1, H2], [Sn, H0, H2],
    // Inner wing panels
    [Sn, H2, A1], [Sn, A1, Sm], [Sm, A1, B1], [Sm, B1, Sb], [Sb, B1, C1],
    // Mid wing panels
    [A1, A2, B1], [B1, A2, B2], [B1, B2, C1], [C1, B2, C2],
    // Outer swept diamond tip
    [A2, Tip, B2], [B2, Tip, C2],
    // Whip tail
    [Sb, C1, T1], [Sb, T1, T2],
  ]);
  return buildSheet(tris);
}

function makeBatGeo() {
  const tris = [];
  // Compact open V-core + upright sharp paper ears
  const Hn = pt(0, 0.008, -0.044, 0.65);
  const Bm = pt(0, 0.016, -0.004, 0.85);
  const Bb = pt(0, -0.004, 0.044, 0.30);
  const Sr = pt(0.015, -0.010, 0.0, 0.0);
  const Er0 = pt(0.007, 0.012, -0.038, 0.25);
  const Er1 = pt(0.016, 0.038, -0.030, 1.0);
  const Er2 = pt(0.014, 0.012, -0.016, 0.35);
  // Jagged 3-panel scalloped folded bat wings (mode 1: deep snappy V-flaps!)
  const W0 = pt(0.014, 0.008, -0.022, 0.10, 0.15, 1, 0, 1);
  const W0b = pt(0.012, 0.002, 0.026, 0.10, 0.15, 1, 0.1, 1);
  // Panel 1 + finger spar 1
  const L1 = pt(0.056, 0.020, -0.040, 0.72, 0.72, 1, 0, 1);
  const S1 = pt(0.042, -0.004, 0.048, 0.90, 0.70, 1, 0.12, 1);
  // Panel 2 + finger spar 2
  const L2 = pt(0.104, 0.028, -0.048, 0.88, 0.74, 1, 0.04, 1);
  const S2 = pt(0.082, 0.0, 0.032, 0.92, 0.72, 1, 0.16, 1);
  // Panel 3 outer swept bat wingtip
  const Tip = pt(0.148, 0.034, -0.014, 1.0, 0.76, 1, 0.08, 1);
  const S3 = pt(0.114, 0.008, 0.022, 0.85, 0.74, 1, 0.18, 1);
  addSym(tris, [
    // Body V-fold & upright ears
    [Hn, Bm, Sr], [Bm, Bb, Sr],
    [Er0, Er1, Er2], [Hn, Er0, Er1],
    // 3 jagged scalloped wing panels
    [W0, L1, W0b], [W0b, L1, S1],
    [L1, L2, S1], [S1, L2, S2],
    [L2, Tip, S2], [S2, Tip, S3],
  ]);
  return buildSheet(tris);
}

function makeDragonflyGeo() {
  const tris = [];
  // Ultra-slim open 4-fold pleated needle body (V-creased top & sides)
  const Hn = pt(0, 0.008, -0.080, 0.90);
  const Hw = pt(0.015, 0.012, -0.062, 0.85);
  const Th = pt(0, 0.018, -0.032, 1.0);
  const Tw = pt(0.013, -0.004, -0.028, 0.05);
  const Am = pt(0, 0.008, 0.038, 0.65);
  const Aw = pt(0.007, -0.003, 0.038, 0.05);
  const At = pt(0, 0.002, 0.142, 1.0);
  // 4 narrow flat diamond-blade paper wings (fore & hind out of phase!)
  const F0 = pt(0.010, 0.012, -0.036, 0.15, 0.15, 1, 0, 1);
  const F1 = pt(0.068, 0.018, -0.044, 0.75, 0.42, 1, 0, 1);
  const F2 = pt(0.128, 0.015, -0.030, 1.0, 0.44, 1, 0, 1);
  const F3 = pt(0.064, 0.010, -0.020, 0.60, 0.42, 1, 0, 1);

  const B0 = pt(0.009, 0.010, -0.008, 0.15, 0.15, 1, 1.55, 1);
  const B1 = pt(0.060, 0.014, 0.002, 0.72, 0.40, 1, 1.55, 1);
  const B2 = pt(0.114, 0.010, 0.022, 1.0, 0.42, 1, 1.55, 1);
  const B3 = pt(0.054, 0.006, 0.022, 0.58, 0.40, 1, 1.55, 1);
  addSym(tris, [
    // Pleated needle body
    [Hn, Th, Hw], [Hw, Th, Tw], [Th, Am, Tw], [Tw, Am, Aw], [Am, At, Aw],
    // Fore blade wing
    [F0, F1, F3], [F1, F2, F3],
    // Hind blade wing
    [B0, B1, B3], [B1, B2, B3],
  ]);
  return buildSheet(tris);
}

function makeJellyfishGeo() {
  const tris = [];
  // Hollow 8-pleat open paper lampshade cone (oriented upright: +y apex, -y ribbons)
  const pleats = 8;
  const apex = pt(0, 0.072, 0, 0.90, 0.04, 0, 0, 3);
  const rOut = 0.072, rIn = 0.046;
  const rMidOut = 0.044, rMidIn = 0.029;
  for (let i = 0; i < pleats; i++) {
    const a0 = (i / pleats) * Math.PI * 2;
    const a1 = ((i + 0.5) / pleats) * Math.PI * 2;
    const a2 = ((i + 1) / pleats) * Math.PI * 2;
    const m0 = pt(Math.cos(a0) * rMidOut, 0.036, Math.sin(a0) * rMidOut, 0.95, 0.09, a0, 0, 3);
    const m1 = pt(Math.cos(a1) * rMidIn, 0.034, Math.sin(a1) * rMidIn, 0.05, 0.08, a1, 0, 3);
    const m2 = pt(Math.cos(a2) * rMidOut, 0.036, Math.sin(a2) * rMidOut, 0.95, 0.09, a2, 0, 3);
    const e0 = pt(Math.cos(a0) * rOut, -0.004, Math.sin(a0) * rOut, 1.0, 0.22, a0, 0, 3);
    const e1 = pt(Math.cos(a1) * rIn, 0.004, Math.sin(a1) * rIn, 0.0, 0.18, a1, 0, 3);
    const e2 = pt(Math.cos(a2) * rOut, -0.004, Math.sin(a2) * rOut, 1.0, 0.22, a2, 0, 3);
    // Upper pleated crown + lower flared lampshade skirt
    tris.push([apex, m0, m1], [apex, m1, m2]);
    tris.push([m0, e0, m1], [m1, e0, e1], [m1, e1, e2], [m1, e2, m2]);
  }
  // 5 thin folded paper ribbons trailing underneath (mode 3, lag >= 0.8)
  const ribbons = 5;
  for (let r = 0; r < ribbons; r++) {
    const a = (r / ribbons) * Math.PI * 2 + 0.3;
    const rad = r === 0 ? 0.012 : 0.032;
    const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    const tx = -Math.sin(a), tz = Math.cos(a); // tangent for ribbon width
    const segs = 4, len = r % 2 === 0 ? 0.145 : 0.115;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const y0 = 0.006 - u0 * len, y1 = 0.006 - u1 * len;
      const w0 = 0.009 * (1 - u0 * 0.65), w1 = 0.009 * (1 - u1 * 0.65);
      const amp0 = 0.004 + u0 * 0.024, amp1 = 0.004 + u1 * 0.024;
      const lag0 = 0.8 + u0 * 2.4, lag1 = 0.8 + u1 * 2.4;
      const p0L = pt(bx - tx * w0, y0, bz - tz * w0, 0.95, amp0, a, lag0, 3);
      const p0C = pt(bx, y0, bz, 0.15, amp0, a, lag0, 3);
      const p0R = pt(bx + tx * w0, y0, bz + tz * w0, 0.95, amp0, a, lag0, 3);
      const p1L = pt(bx - tx * w1, y1, bz - tz * w1, 0.95, amp1, a, lag1, 3);
      const p1C = pt(bx, y1, bz, 0.15, amp1, a, lag1, 3);
      const p1R = pt(bx + tx * w1, y1, bz + tz * w1, 0.95, amp1, a, lag1, 3);
      tris.push([p0L, p1L, p0C], [p0C, p1L, p1C], [p0C, p1C, p0R], [p0R, p1C, p1R]);
    }
  }
  return buildSheet(tris);
}

function makePterodactylGeo() {
  const tris = [];
  // Iconic T-shaped folded head: razor beak forward + dramatic sharp crest backward
  const Beak = pt(0, 0.008, -0.145, 1.0);
  const Crest = pt(0, 0.052, -0.026, 1.0);
  const HeadR = pt(0.012, 0.018, -0.068, 0.35);
  const Jaw = pt(0, -0.004, -0.072, 0.05);
  // Lean open V-keel torso & sharp forked tail
  const Nk = pt(0, 0.014, -0.044, 0.30);
  const Bk = pt(0, 0.018, 0.028, 0.75);
  const Kl = pt(0, -0.016, 0.004, 0.0);
  const Tail = pt(0, 0.012, 0.088, 1.0);
  const TailW = pt(0.018, 0.008, 0.074, 0.85);
  // Wide angular folded glider wings (swept forward at wrist, razor tips)
  const W0 = pt(0.012, 0.014, -0.036, 0.15, 0.12, 1, 0, 1);
  const W0b = pt(0.010, 0.006, 0.032, 0.15, 0.12, 1, 0.08, 1);
  const Wrist = pt(0.068, 0.022, -0.062, 0.82, 0.45, 1, 0, 1);
  const MidB = pt(0.056, 0.004, 0.024, 0.45, 0.44, 1, 0.10, 1);
  const Tip = pt(0.172, 0.028, 0.014, 1.0, 0.48, 1, 0.14, 1);
  const MidF = pt(0.118, 0.026, -0.030, 0.85, 0.46, 1, 0.06, 1);
  addSym(tris, [
    // T-head (beak + crest)
    [Beak, Crest, HeadR], [Beak, HeadR, Jaw], [Crest, Nk, HeadR], [Jaw, HeadR, Nk],
    // V-keel torso & tail
    [Nk, Bk, Kl], [Bk, Tail, TailW], [Bk, TailW, Kl],
    // Wide glider wings
    [W0, Wrist, MidB], [W0, MidB, W0b],
    [Wrist, MidF, MidB], [MidF, Tip, MidB],
  ]);
  return buildSheet(tris);
}

function makeShurikenGeo() {
  const tris = [];
  // 4-blade interlocked origami pinwheel / ninja star (mode 4: flat spin around Y!)
  const top = pt(0, 0.018, 0, 1.0, 0, 0, 0, 4);
  const bot = pt(0, -0.016, 0, 0.20, 0, 0, 0, 4);
  const rInner = 0.026, rTip = 0.098, rShoulder = 0.052;
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2;
    const a1 = a0 + Math.PI / 2;
    const aMid = a0 + 0.34;
    const aTip = a0 + 0.72;
    const in0 = pt(Math.cos(a0) * rInner, 0.002, Math.sin(a0) * rInner, 0.05, 0, 0, 0, 4);
    const in1 = pt(Math.cos(a1) * rInner, 0.002, Math.sin(a1) * rInner, 0.05, 0, 0, 0, 4);
    const sh = pt(Math.cos(aMid) * rShoulder, 0.010, Math.sin(aMid) * rShoulder, 0.78, 0, 0, 0, 4);
    const tip = pt(Math.cos(aTip) * rTip, 0.004, Math.sin(aTip) * rTip, 1.0, 0, 0, 0, 4);
    const crease = pt(Math.cos(aTip - 0.14) * (rTip * 0.54), -0.006, Math.sin(aTip - 0.14) * (rTip * 0.54), 0.25, 0, 0, 0, 4);
    // Center pyramid facet + sharp folded star blade
    tris.push([top, in0, in1]);
    tris.push([in0, sh, tip], [in0, tip, crease], [crease, tip, in1], [in0, crease, in1]);
    // Lower tucked facet for double-sided depth
    tris.push([bot, in1, in0]);
  }
  return buildSheet(tris);
}

// Hero Long Ribbon Dragon: sharp horned folded wedge head + hollow V-chevron body segments
function makeDragonHeadGeo() {
  const tris = [];
  // Dramatic folded paper dragon head (~22 cm long, open jaw negative space!)
  const Snout = pt(0, 0.012, -0.128, 1.0);
  const Bridge = pt(0, 0.036, -0.044, 0.95);
  const Crown = pt(0, 0.044, 0.022, 0.85);
  const CheekF = pt(0.024, 0.006, -0.072, 0.45);
  const CheekB = pt(0.038, 0.018, -0.008, 0.55);
  const Brow = pt(0.028, 0.042, -0.036, 0.92);
  // Open lower jaw fold (negative space between upper & lower folds!)
  const JawTip = pt(0, -0.032, -0.098, 0.90);
  const JawMid = pt(0.020, -0.022, -0.036, 0.25);
  const Throat = pt(0, -0.020, 0.026, 0.0);
  // Twin dramatic swept-back origami horns
  const HornBase = pt(0.018, 0.036, -0.014, 0.15);
  const HornMid = pt(0.034, 0.066, 0.024, 0.72);
  const HornTip = pt(0.052, 0.094, 0.078, 1.0);
  const HornIn = pt(0.014, 0.042, 0.022, 0.30);
  // Swept side paper mane / whisker pleats
  const Mane0 = pt(0.032, 0.006, -0.018, 0.25);
  const Mane1 = pt(0.088, 0.012, 0.042, 1.0);
  const Mane2 = pt(0.062, -0.014, 0.054, 0.82);
  const Mane3 = pt(0.026, -0.012, 0.022, 0.20);
  addSym(tris, [
    // Upper faceted paper snout & brow
    [Snout, Bridge, CheekF], [CheekF, Bridge, Brow], [Bridge, Crown, Brow],
    [CheekF, Brow, CheekB], [Brow, Crown, CheekB],
    // Open lower jaw
    [JawTip, JawMid, Throat], [JawMid, CheekB, Throat],
    // Swept twin origami horns
    [HornBase, HornMid, HornIn], [HornMid, HornTip, HornIn], [HornBase, CheekB, HornMid],
    // Flowing paper whisker / mane pleats
    [Mane0, Mane1, Mane3], [Mane3, Mane1, Mane2],
  ]);
  return buildSheet(tris);
}

function makeDragonSegGeo() {
  const tris = [];
  // Hollow folded V-chevron paper collar (open arch underneath + sharp dorsal fin + side winglet pleats)
  const FrontTop = pt(0, 0.030, -0.034, 0.72);
  const BackTop = pt(0, 0.034, 0.032, 0.85);
  const FinPeak = pt(0, 0.070, 0.024, 1.0);
  const SideFront = pt(0.032, 0.002, -0.016, 0.35);
  const SideBack = pt(0.048, -0.014, 0.042, 0.75);
  const SkirtIn = pt(0.028, -0.024, 0.010, 0.0);
  // Swept sharp side fin pleat
  const WingTip = pt(0.074, 0.008, 0.046, 1.0);
  const WingFold = pt(0.038, 0.006, 0.016, 0.25);
  addSym(tris, [
    // Open V-chevron saddle shell
    [FrontTop, BackTop, SideFront],
    [SideFront, BackTop, SideBack],
    [SideFront, SideBack, SkirtIn],
    // Crisp paper dorsal ridge fin (double-sided vertical fold)
    [FrontTop, FinPeak, BackTop],
    // Side paper fin pleat
    [SideFront, WingTip, WingFold],
    [WingFold, WingTip, SideBack],
  ]);
  return buildSheet(tris);
}

const GEO_BUILDERS = {
  plane: makePlaneGeo,
  butterfly: makeButterflyGeo,
  crane: makeCraneGeo,
  manta: makeMantaGeo,
  bat: makeBatGeo,
  dragonfly: makeDragonflyGeo,
  jellyfish: makeJellyfishGeo,
  pterodactyl: makePterodactylGeo,
  shuriken: makeShurikenGeo,
  dragonHead: makeDragonHeadGeo,
  dragonSeg: makeDragonSegGeo,
};

// ---- subtle procedural cardstock paper grain bump map ----
function makeCardstockBump() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 128, 128);
  // Deterministic tiny pulp speckles & fibres
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1600; i++) {
    const v = Math.floor(110 + rnd() * 36);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(rnd() * 128, rnd() * 128, 1.5, 1.5);
  }
  for (let i = 0; i < 240; i++) {
    const x = rnd() * 128, y = rnd() * 128, a = rnd() * Math.PI, l = 4 + rnd() * 10;
    const v = rnd() < 0.5 ? 105 : 150;
    g.strokeStyle = `rgba(${v},${v},${v},0.35)`;
    g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

// ---- shared instanced origami paper material (MeshStandardMaterial + onBeforeCompile) ----
function makePaperMaterial(bumpMap) {
  const uniforms = { uTime: { value: 0 } };
  const mat = new MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    side: DoubleSide,
    flatShading: true,
    bumpMap,
    bumpScale: 0.0022,
  });
  mat.customProgramCacheKey = () => 'playwall-throw-origami-paper-v1';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = `
uniform float uTime;
attribute vec4 aAnim;
attribute vec4 aInstAnim;
attribute vec4 aPaint;
attribute vec4 aPaint2;
attribute vec3 aHitPos;
varying vec3 vLocalPos;
varying vec4 vPaint;
varying vec4 vPaint2;
varying vec3 vHitPos;
varying float vFlash;
` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vec3 _p = transformed;
  float _ph = uTime * aInstAnim.y + aInstAnim.x - aAnim.z;
  float _amp = aAnim.x * aInstAnim.z;
  float _mode = aAnim.w;
  if (_mode > 0.5 && _mode < 1.5) {
    float _ang = sin(_ph) * _amp;
    float _s = aAnim.y;
    float _c = cos(_ang), _sn = sin(_ang);
    float _rx = abs(_p.x);
    _p.x = _s * (_rx * _c - _p.y * _sn);
    _p.y = _rx * _sn + _p.y * _c;
  } else if (_mode >= 1.5 && _mode < 2.5) {
    _p.y += sin(_ph) * _amp;
  } else if (_mode >= 2.5 && _mode < 3.5) {
    if (aAnim.z < 0.5) {
      float _pulse = sin(_ph) * _amp;
      _p.x *= (1.0 + _pulse);
      _p.z *= (1.0 + _pulse);
      _p.y -= _pulse * 0.022;
    } else {
      _p.x += sin(_ph + aAnim.y) * _amp;
      _p.z += cos(_ph * 0.85 + aAnim.y) * _amp * 0.7;
    }
  } else if (_mode >= 3.5) {
    float _c = cos(_ph), _sn = sin(_ph);
    _p = vec3(_p.x * _c - _p.z * _sn, _p.y, _p.x * _sn + _p.z * _c);
  }
  transformed = _p;
  vLocalPos = _p;
  vPaint = aPaint;
  vPaint2 = aPaint2;
  vHitPos = aHitPos;
  vFlash = aInstAnim.w;`
    );

    sh.fragmentShader = `
varying vec3 vLocalPos;
varying vec4 vPaint;
varying vec4 vPaint2;
varying vec3 vHitPos;
varying float vFlash;
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 _basePaper = diffuseColor.rgb;
  float _sp = vPaint.w;
  float _wetEdge = 0.0;
  if (_sp > 0.001) {
    float _dist = length(vLocalPos - vHitPos);
    float _n = sin(vLocalPos.x * 65.0 + vLocalPos.z * 52.0) * 0.009
             + cos(vLocalPos.y * 70.0 - vLocalPos.x * 48.0) * 0.006;
    float _front = _sp * 0.36;
    float _mask = 1.0 - smoothstep(_front - 0.034, _front + 0.008, _dist + _n);
    _mask = max(_mask, smoothstep(0.95, 1.0, _sp));
    _wetEdge = (1.0 - abs(_mask * 2.0 - 1.0)) * step(0.01, _mask) * step(_mask, 0.99) * (1.0 - smoothstep(0.92, 1.0, _sp));
    vec3 _pCol = vPaint.rgb;
    if (vPaint2.w > 0.5) {
      float _band = fract(_dist * 7.5 + vHitPos.x * 2.0);
      vec3 _rb = clamp(abs(mod(_band * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
      _pCol = mix(vec3(1.0), _rb, 0.88);
    }
    vec3 _colored = _pCol * (0.26 + 0.74 * _basePaper);
    diffuseColor.rgb = mix(_basePaper, _colored, _mask);
  }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  // Subtle cool-sky ambient lift so pure-white folds read crisply in passthrough
  totalEmissiveRadiance += vec3(0.022, 0.032, 0.052) * (1.0 - min(1.0, vPaint.w) * 0.55);
  if (_wetEdge > 0.001) {
    vec3 _edgeCol = vPaint2.w > 0.5 ? vec3(1.0, 0.95, 0.85) : mix(vPaint.rgb, vec3(1.0), 0.55);
    totalEmissiveRadiance += _edgeCol * _wetEdge * 1.0;
  }
  if (vFlash > 0.001) {
    totalEmissiveRadiance += mix(vPaint.rgb, vec3(1.0), 0.65) * vFlash * 0.9;
  }`
      );
  };
  return { mat, uniforms };
}

// ---- instanced renderer: 1 InstancedMesh per species key (~11 draw calls total) ----
const _col = new Color();
const _zeroMat = new Matrix4().makeScale(0, 0, 0);

export function createPaperRenderer(parent) {
  const bump = makeCardstockBump();
  const { mat, uniforms } = makePaperMaterial(bump);
  const pools = {};

  for (const key of ALL_MESH_KEYS) {
    const cap = CAPACITY[key];
    const geo = GEO_BUILDERS[key]();
    const instAnim = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const paint = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const paint2 = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const hitPos = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    instAnim.setUsage(DynamicDrawUsage);
    paint.setUsage(DynamicDrawUsage);
    paint2.setUsage(DynamicDrawUsage);
    hitPos.setUsage(DynamicDrawUsage);
    geo.setAttribute('aInstAnim', instAnim);
    geo.setAttribute('aPaint', paint);
    geo.setAttribute('aPaint2', paint2);
    geo.setAttribute('aHitPos', hitPos);

    const mesh = new InstancedMesh(geo, mat, cap);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    for (let i = 0; i < cap; i++) mesh.setMatrixAt(i, _zeroMat);
    parent.add(mesh);
    pools[key] = { mesh, geo, cap, count: 0, instAnim, paint, paint2, hitPos };
  }

  function beginFrame(time) {
    uniforms.uTime.value = time;
    for (const key of ALL_MESH_KEYS) pools[key].count = 0;
  }

  function push(key, matrix, {
    phase = 0, freq = 5, amp = 1, flash = 0,
    paintColor = 0xffffff, spread = 0, rainbow = false,
    hitLocal = null,
  } = {}) {
    const P = pools[key];
    if (!P || P.count >= P.cap) return;
    const i = P.count++;
    P.mesh.setMatrixAt(i, matrix);
    P.instAnim.setXYZW(i, phase, freq, amp, flash);
    _col.set(paintColor);
    P.paint.setXYZW(i, _col.r, _col.g, _col.b, spread);
    P.paint2.setXYZW(i, 1, 1, 1, rainbow ? 1 : 0);
    if (hitLocal) P.hitPos.setXYZ(i, hitLocal.x, hitLocal.y, hitLocal.z);
    else P.hitPos.setXYZ(i, 0, 0, 0);
  }

  function endFrame() {
    for (const key of ALL_MESH_KEYS) {
      const P = pools[key];
      P.mesh.count = P.count;
      if (P.count > 0) {
        P.mesh.instanceMatrix.needsUpdate = true;
        P.instAnim.needsUpdate = true;
        P.paint.needsUpdate = true;
        P.paint2.needsUpdate = true;
        P.hitPos.needsUpdate = true;
      }
    }
  }

  function totalInstances() {
    let n = 0;
    for (const key of ALL_MESH_KEYS) n += pools[key].count;
    return n;
  }

  function dispose() {
    for (const key of ALL_MESH_KEYS) {
      const P = pools[key];
      P.mesh.removeFromParent();
      P.geo.dispose();
      P.mesh.dispose();
    }
    mat.dispose();
    bump.dispose();
  }

  return { beginFrame, push, endFrame, totalInstances, dispose, pools };
}

// ---- 2D sketchbook outline drawings for every species ----
// Normalized unit coordinates [-1..1] (x right, y up); `fill` polygons get watercolour
// fills when the creature returns, and `creases` are light internal origami fold lines.
export const OUTLINES = {
  plane: {
    fill: [[[-0.95, 0.34], [1.0, 0.02], [-0.90, -0.14], [-0.62, 0.08], [-0.95, 0.34]]],
    extra: [[[-0.58, -0.05], [-0.76, -0.42], [0.32, -0.02]]],
    creases: [[[-0.62, 0.08], [1.0, 0.02]], [[-0.58, -0.05], [0.85, 0.02]]],
  },
  butterfly: {
    fill: [
      [[0, 0.10], [-0.88, 0.78], [-0.78, 0.04], [0, -0.04], [-0.64, -0.62], [-0.22, -0.78], [0, -0.16], [0.22, -0.78], [0.64, -0.62], [0, -0.04], [0.78, 0.04], [0.88, 0.78], [0, 0.10]],
    ],
    creases: [[[0, 0.42], [0, -0.45]], [[0, 0.06], [-0.52, 0.36]], [[0, 0.06], [0.52, 0.36]]],
  },
  crane: {
    fill: [
      [[-0.36, -0.05], [0, 0.28], [0.36, -0.05], [0, -0.26], [-0.36, -0.05]],
      [[-0.16, 0.16], [0.06, 0.96], [0.26, 0.16], [-0.16, 0.16]],
    ],
    extra: [
      [[0.22, 0.04], [0.70, 0.72], [0.98, 0.56], [0.64, 0.56], [0.16, -0.08]],
      [[-0.24, 0.04], [-0.86, 0.68], [-0.32, -0.08]],
    ],
    creases: [[[-0.16, 0.16], [0.06, 0.52]], [[0.06, 0.52], [0.26, 0.16]]],
  },
  manta: {
    fill: [
      [[0, 0.54], [0.22, 0.78], [0.36, 0.44], [1.0, -0.02], [0.32, -0.34], [0, -0.96], [-0.32, -0.34], [-1.0, -0.02], [-0.36, 0.44], [-0.22, 0.78], [0, 0.54]],
    ],
    creases: [[[0, 0.54], [0, -0.46]], [[0, 0.16], [-0.66, 0.02]], [[0, 0.16], [0.66, 0.02]]],
  },
  bat: {
    fill: [
      [[0, 0.28], [0.16, 0.56], [0.22, 0.24], [0.62, 0.46], [1.0, 0.12], [0.72, -0.28], [0.46, -0.14], [0.26, -0.44], [0, -0.26], [-0.26, -0.44], [-0.46, -0.14], [-0.72, -0.28], [-1.0, 0.12], [-0.62, 0.46], [-0.22, 0.24], [-0.16, 0.56], [0, 0.28]],
    ],
    creases: [[[0, 0.26], [0, -0.26]], [[0.22, 0.24], [0.46, -0.14]], [[-0.22, 0.24], [-0.46, -0.14]], [[0.62, 0.46], [0.72, -0.28]], [[-0.62, 0.46], [-0.72, -0.28]]],
  },
  dragonfly: {
    fill: [
      [[-0.08, 0.68], [0.08, 0.68], [0.12, 0.22], [0.05, -0.95], [-0.05, -0.95], [-0.12, 0.22], [-0.08, 0.68]],
      [[0.08, 0.36], [0.98, 0.50], [0.96, 0.26], [0.08, 0.18]],
      [[-0.08, 0.36], [-0.98, 0.50], [-0.96, 0.26], [-0.08, 0.18]],
      [[0.08, 0.12], [0.88, 0.06], [0.84, -0.16], [0.06, -0.02]],
      [[-0.08, 0.12], [-0.88, 0.06], [-0.84, -0.16], [-0.06, -0.02]],
    ],
    creases: [[[0, 0.68], [0, -0.95]]],
  },
  jellyfish: {
    fill: [
      [[0, 0.88], [0.72, 0.16], [0.46, 0.24], [0.24, 0.12], [0, 0.24], [-0.24, 0.12], [-0.46, 0.24], [-0.72, 0.16], [0, 0.88]],
    ],
    creases: [
      [[0, 0.88], [-0.46, 0.24]], [[0, 0.88], [-0.24, 0.12]], [[0, 0.88], [0, 0.24]], [[0, 0.88], [0.24, 0.12]], [[0, 0.88], [0.46, 0.24]],
      [[-0.36, 0.16], [-0.44, -0.35], [-0.30, -0.84]],
      [[-0.12, 0.14], [-0.06, -0.42], [-0.16, -0.92]],
      [[0.12, 0.14], [0.20, -0.38], [0.08, -0.88]],
      [[0.36, 0.16], [0.42, -0.34], [0.32, -0.80]],
    ],
  },
  pterodactyl: {
    fill: [
      [[0, 0.62], [0.16, 0.22], [0.56, 0.46], [1.0, -0.04], [0.42, -0.18], [0.10, -0.56], [0, -0.40], [-0.10, -0.56], [-0.42, -0.18], [-1.0, -0.04], [-0.56, 0.46], [-0.16, 0.22], [0, 0.62]],
    ],
    creases: [[[0, 0.86], [0, -0.40]], [[0, 0.22], [-0.56, 0.46]], [[0, 0.22], [0.56, 0.46]], [[-0.56, 0.46], [-0.42, -0.18]], [[0.56, 0.46], [0.42, -0.18]]],
  },
  shuriken: {
    fill: [
      [[0, 0.26], [0.22, 0.96], [0.26, 0.26], [0.96, 0.22], [0.26, 0], [0.22, -0.26], [0.22, -0.96], [0, -0.26], [-0.26, -0.26], [-0.96, -0.22], [-0.26, 0], [-0.26, 0.26], [-0.22, 0.96], [0, 0.26]],
    ],
    creases: [[[-0.26, 0.26], [0.26, -0.26]], [[0.26, 0.26], [-0.26, -0.26]]],
  },
  // Long Ribbon Dragon: 4 distinct sinuous chevron sections + horned head so each hit section fills in its own colour!
  dragon: {
    sections: [
      // Section 0: horned wedge head + neck chevrons
      [[0.78, 0.34], [1.0, 0.24], [0.80, 0.10], [0.62, 0.46], [0.68, 0.26], [0.46, 0.34], [0.52, 0.14], [0.78, 0.34]],
      // Section 1: upper sweeping curve chevrons
      [[0.50, 0.30], [0.24, 0.36], [0.02, 0.20], [0.16, 0.04], [0.44, 0.16], [0.50, 0.30]],
      // Section 2: mid S-bend chevrons
      [[0.08, 0.18], [-0.20, 0.02], [-0.42, -0.18], [-0.26, -0.32], [0.0, -0.06], [0.08, 0.18]],
      // Section 3: lower tapering chevrons + forked ribbon tail
      [[-0.36, -0.14], [-0.68, -0.28], [-1.0, -0.14], [-0.84, -0.34], [-0.98, -0.48], [-0.62, -0.42], [-0.28, -0.28], [-0.36, -0.14]],
    ],
    creases: [
      [[0.82, 0.24], [0.50, 0.24], [0.14, 0.20], [-0.22, -0.10], [-0.64, -0.34], [-0.92, -0.32]],
      [[0.68, 0.36], [0.54, 0.56]], [[0.34, 0.34], [0.30, 0.48]], [[-0.08, 0.08], [-0.04, 0.24]], [[-0.48, -0.22], [-0.44, -0.08]],
    ],
  },
};
