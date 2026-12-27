// Open-sheet procedural origami roster & instanced paper renderer for Throw!.
// Pure Three.js zero-thickness folded planes (DoubleSide, flatShading) with
// baked crease-AO vertex colors, procedural matte cardstock grain bump map,
// GPU vertex-shader animation, duo-tone procedural species patterns revealed by
// radial paint-wash hits, instanced ground contact shadows, and IWSDK
// DepthOccludable integration for real-hand / furniture passthrough occlusion.
import {
  Group, InstancedMesh, PlaneGeometry, BufferGeometry, BufferAttribute, InstancedBufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, RepeatWrapping, DoubleSide,
  DynamicDrawUsage, Matrix4, Color, Object3D, SRGBColorSpace,
} from '@iwsdk/core';

export const SPECIES = [
  'plane', 'butterfly', 'crane', 'manta', 'bat',
  'dragonfly', 'jellyfish', 'pterodactyl', 'shuriken',
  'hummingbird', 'bee', 'goldfish', 'flyingfish', 'tropicbird',
];
// The plane and shuriken keep their original two-colour ink treatment.
export const isPaperAnimal = kind => kind !== 'plane' && kind !== 'shuriken' && SPECIES.includes(kind);
export const HERO_SPECIES = ['dragon', 'koi', 'phoenix'];
export const GLB_HERO_SPECIES = [
  'dragon', 'trex', 'koi', 'phoenix', 'wolf', 'hammerhead', 'whale', 'owl', 'turtle',
];
export const isHero = kind => GLB_HERO_SPECIES.includes(kind);
export const ALL_MESH_KEYS = [
  ...SPECIES,
  'dragonHead', 'dragonSeg',
  'koiHead', 'koiSeg',
  'phoenixHead', 'phoenixSeg',
];

// Pattern ID per mesh key (drives matching 3D shader & 2D watercolour patterns)
export const SPECIES_PAT_ID = {
  plane: 0,
  butterfly: 1,
  crane: 2,
  manta: 3,
  bat: 4,
  dragonfly: 5,
  jellyfish: 6,
  pterodactyl: 7,
  shuriken: 8,
  dragonHead: 9,
  dragonSeg: 9,
  dragon: 9,
  koiHead: 10,
  koiSeg: 10,
  koi: 10,
  phoenixHead: 11,
  phoenixSeg: 11,
  phoenix: 11,
  hammerhead: 12,
  whale: 13,
  owl: 14,
  turtle: 15,
  trex: 16,
  wolf: 18,
  wolfPup: 20,
  hummingbird: 21,
  bee: 22,
  goldfish: 23, flyingfish: 24, tropicbird: 25,
};

// Vibrant random paint ball palette for Throw!
export const BALL_COLORS = [
  0xff3d8b, // hot magenta pink
  0x00e5ff, // electric cyan
  0xffc400, // sunlit gold
  0xff6d00, // bright tangerine
  0x76ff03, // vivid lime
  0xd500f9, // royal violet
];

// Harmonious duo-tone secondary accent colour for each primary paint ball colour
const ACCENT_MAP = new Map([
  [0xff3d8b, 0xffd54f], // hot magenta -> sunlit gold
  [0xff4081, 0xffd54f],
  [0x00e5ff, 0xff3d8b], // cyan -> magenta rose
  [0xffc400, 0xff3d00], // sunlit gold -> vermilion
  [0xff6d00, 0xfff176], // tangerine -> lemon cream
  [0x76ff03, 0x00b8d4], // lime -> deep turquoise
  [0xd500f9, 0x18ffff], // violet -> aqua
  [0xff7a1a, 0xfff176],
]);
const _tmpHsl = { h: 0, s: 0, l: 0 };
const _accCol = new Color();
export function accentColorFor(hex) {
  if (ACCENT_MAP.has(hex)) return ACCENT_MAP.get(hex);
  _accCol.set(hex).getHSL(_tmpHsl);
  _accCol.setHSL((_tmpHsl.h + 0.38) % 1, Math.min(1, _tmpHsl.s * 1.05), Math.min(0.72, _tmpHsl.l + 0.16));
  return _accCol.getHex();
}

// Max instances per species mesh (headroom for 100+ active creatures)
const CAPACITY = {
  plane: 32, butterfly: 32, crane: 24, manta: 16, bat: 24,
  dragonfly: 24, jellyfish: 20, pterodactyl: 16, shuriken: 24,
  hummingbird: 24, bee: 24, goldfish: 24, flyingfish: 24, tropicbird: 24,
  dragonHead: 4, dragonSeg: 96,
  koiHead: 4, koiSeg: 96,
  phoenixHead: 4, phoenixSeg: 96,
};
const MAX_SHADOWS = 140;

// Base visual scale per species (metres radius for hit-testing & outline sizing)
export const BASE_RADIUS = {
  plane: 0.11, butterfly: 0.10, crane: 0.125, manta: 0.145, bat: 0.13,
  dragonfly: 0.12, jellyfish: 0.115, pterodactyl: 0.15, shuriken: 0.095,
  hummingbird: 0.105, bee: 0.095, goldfish: 0.126, flyingfish: .148, tropicbird: .158,
  dragon: 0.14, koi: 0.14, phoenix: 0.145,
  hammerhead: 0.14, whale: 0.15, owl: 0.145, turtle: 0.14,
  trex: 0.15, wolf: 0.14,
  wolfPup: 0.14,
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
      // Rich sculptural fold-valley shadow (~55% darkening in deep creases) -> warm ivory cardstock tips
      const t = Math.pow(Math.max(0, Math.min(1, ao)), 0.85);
      col[vi * 3] = 0.42 + t * 0.53;
      col[vi * 3 + 1] = 0.41 + t * 0.51;
      col[vi * 3 + 2] = 0.46 + t * 0.39;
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
  tris.push([N, mir(Kr), C], [N, C, Kr]);
  return buildSheet(tris);
}

function makeButterflyGeo() {
  const tris = [];
  const Sf = pt(0, -0.012, -0.038, 0.0);
  const Sb = pt(0, -0.010, 0.042, 0.0);
  const Sm = pt(0, -0.014, 0.002, 0.0);
  const Srf = pt(0.008, 0.008, -0.030, 0.25, 0.15, 1, 0, 1);
  const Srm = pt(0.010, 0.008, 0.002, 0.20, 0.15, 1, 0, 1);
  const Srb = pt(0.007, 0.006, 0.034, 0.25, 0.15, 1, 0.2, 1);
  const F1 = pt(0.104, 0.036, -0.061, 1.0, 0.80, 1, 0, 1);
  const F2 = pt(0.077, 0.013, 0.006, 0.92, 0.78, 1, 0.08, 1);
  const Fm = pt(0.052, 0.034, -0.022, 0.60, 0.78, 1, 0.04, 1);
  const H1 = pt(0.072, 0.004, 0.024, 0.90, 0.68, 1, 0.30, 1);
  const H2 = pt(0.038, -0.004, 0.078, 1.0, 0.64, 1, 0.36, 1);
  const H3 = pt(0.016, 0.002, 0.052, 0.50, 0.45, 1, 0.32, 1);
  addSym(tris, [
    [Sf, Srf, Sm], [Sm, Srf, Srm], [Sm, Srm, Sb], [Sb, Srm, Srb],
    [Sf,pt(.024,.018,-.068),pt(.004,.002,-.032,.3)],
    [Srf,pt(.06,.018,-.068,.68,.75,1,0,1),F1],
    [F1,pt(.101,.014,-.019,1,.78,1,.07,1),F2],
    [H1,pt(.069,.016,.052,.85,.65,1,.34,1),H2],
    [H2,pt(.046,-.004,.104,1,.62,1,.44,1),H3],
    [Srf, F1, Fm], [Srf, Fm, Srm], [Fm, F1, F2], [Fm, F2, Srm],
    [Srm, H1, Srb], [Srb, H1, H2], [Srb, H2, H3],
  ]);
  return buildSheet(tris);
}

function makeCraneGeo() {
  const tris = [];
  const Bf = pt(0, 0.026, -0.032, 0.75);
  const Bb = pt(0, 0.026, 0.032, 0.75);
  const Bt = pt(0, 0.034, 0.0, 1.0);
  const Sr = pt(0.024, -0.016, 0.0, 0.0);
  const Srf = pt(0.012, 0.002, -0.028, 0.10);
  const Srb = pt(0.012, 0.002, 0.028, 0.10);
  const Nf = pt(0, 0.004, -0.030, 0.10);
  const Nt = pt(0, 0.093, -0.090, 0.95);
  const Ncr = pt(0.006, 0.044, -0.054, 0.40);
  const Beak = pt(0, 0.068, -0.128, 1.0);
  const Hc = pt(0.009, 0.073, -0.094, 0.55);
  const Tb = pt(0, 0.004, 0.030, 0.10);
  const Tt = pt(0, 0.084, 0.102, 1.0);
  const Tcr = pt(0.006, 0.044, 0.058, 0.40);
  const Wrf = pt(0.012, 0.022, -0.024, 0.15, 0.15, 1, 0, 1);
  const Wrb = pt(0.012, 0.022, 0.028, 0.15, 0.15, 1, 0, 1);
  const Wm = pt(0.066, 0.020, 0.016, 0.65, 0.56, 1, 0.06, 1);
  const Wmf = pt(0.058, 0.030, -0.022, 0.72, 0.56, 1, 0, 1);
  const Wt = pt(0.157, 0.055, -0.015, 1.0, 0.60, 1, 0.12, 1);
  addSym(tris, [
    [Bf, Bt, Srf], [Bt, Sr, Srf], [Bt, Bb, Sr], [Bb, Srb, Sr],
    [Nf, Bf, Ncr], [Ncr, Bf, Nt],
    [Nt, Hc, Beak], [Ncr,Hc,Nt], [Ncr,Nf,Hc],
    [Tb, Tcr, Bb], [Tcr, Tt, Bb], [Tb, Tt, Tcr],
    [Wrf, Wmf, Wm], [Wrf, Wm, Wrb], [Wmf, Wt, Wm],
    [Wmf,pt(.087,.046,-.036,1,.59,1,.08,1),Wt],
    [Wrb,pt(.081,.008,.032,.82,.56,1,.11,1),Wm],
    [Wm,pt(.081,.008,.032,.82,.56,1,.11,1),Wt],
  ]);
  return buildSheet(tris);
}

function makeMantaGeo() {
  const tris = [];
  const Sn = pt(0, 0.004, -0.082, 0.25);
  const Sm = pt(0, 0.028, -0.008, 1.0);
  const Sb = pt(0, 0.006, 0.072, 0.25);
  const H0 = pt(0.014, 0.002, -0.078, 0.20);
  const H1 = pt(0.032, 0.006, -0.114, 1.0);
  const H2 = pt(0.042, 0.002, -0.074, 0.65);
  const A1 = pt(0.048, 0.006, -0.068, 0.45, 0.008, 1, 0.35, 2);
  const B1 = pt(0.054, 0.014, 0.002, 0.70, 0.010, 1, 0.75, 2);
  const C1 = pt(0.040, -0.002, 0.056, 0.45, 0.008, 1, 1.15, 2);
  const A2 = pt(0.102, 0.010, -0.036, 0.78, 0.020, 1, 0.85, 2);
  const B2 = pt(0.108, 0.016, 0.012, 0.90, 0.022, 1, 1.25, 2);
  const C2 = pt(0.088, 0.002, 0.044, 0.75, 0.020, 1, 1.60, 2);
  const Tip = pt(0.158, 0.016, 0.008, 1.0, 0.036, 1, 1.75, 2);
  const T1 = pt(0.006, 0.002, 0.105, 0.40, 0.008, 1, 1.6, 2);
  const T2 = pt(0, -0.004, 0.175, 0.95, 0.014, 0, 2.3, 2);
  addSym(tris, [
    [H0, H1, H2], [Sn, H0, H2],
    [Sn, H2, A1], [Sn, A1, Sm], [Sm, A1, B1], [Sm, B1, Sb], [Sb, B1, C1],
    [A1, A2, B1], [B1, A2, B2], [B1, B2, C1], [C1, B2, C2],
    [A2, Tip, B2], [B2, Tip, C2],
    [Sb, C1, T1], [Sb, T1, T2],
  ]);
  return buildSheet(tris);
}

function makeBatGeo() {
  const tris = [];
  const Hn = pt(0, 0.008, -0.044, 0.65);
  const Bm = pt(0, 0.016, -0.004, 0.85);
  const Bb = pt(0, -0.004, 0.044, 0.30);
  const Sr = pt(0.015, -0.010, 0.0, 0.0);
  const Er0 = pt(0.007, 0.012, -0.038, 0.25);
  const Er1 = pt(0.022, 0.046, -0.034, 1.0);
  const Er2 = pt(0.014, 0.012, -0.016, 0.35);
  const W0 = pt(0.014, 0.008, -0.022, 0.10, 0.15, 1, 0, 1);
  const W0b = pt(0.012, 0.002, 0.026, 0.10, 0.15, 1, 0.1, 1);
  const L1 = pt(0.056, 0.020, -0.040, 0.72, 0.72, 1, 0, 1);
  const S1 = pt(0.042, -0.004, 0.048, 0.90, 0.70, 1, 0.12, 1);
  const L2 = pt(0.098, 0.041, -0.065, 0.88, 0.74, 1, 0.04, 1);
  const S2 = pt(0.082, 0.0, 0.032, 0.92, 0.72, 1, 0.16, 1);
  const Tip = pt(0.163, 0.025, 0.009, 1.0, 0.76, 1, 0.08, 1);
  addSym(tris, [
    [Hn, Bm, Sr], [Bm, Bb, Sr],
    [Er0, Er1, Er2], [Hn, Er0, Er1],
    [W0, L1, W0b], [W0b,L1,pt(.025,.008,.013,.38,.46,1,.13,1)], [pt(.025,.008,.013,.38,.46,1,.13,1),L1,S1],
    [L1, L2, S1], [S1,L2,pt(.063,.009,.009,.45,.72,1,.16,1)], [pt(.063,.009,.009,.45,.72,1,.16,1),L2,S2],
    [L2,Tip,pt(.117,.014,-.006,.42,.74,1,.13,1)],
    [L2,pt(.117,.014,-.006,.42,.74,1,.13,1),S2],
    [Bb,W0b,pt(0,-.006,.069)],
  ]);
  return buildSheet(tris);
}

function makeDragonflyGeo() {
  const tris = [];
  const Hn = pt(0, 0.008, -0.080, 0.90);
  const Hw = pt(0.015, 0.012, -0.062, 0.85);
  const Th = pt(0, 0.018, -0.032, 1.0);
  const Tw = pt(0.013, -0.004, -0.028, 0.05);
  const Am = pt(0, 0.008, 0.038, 0.65);
  const Aw = pt(0.007, -0.003, 0.038, 0.05);
  const At = pt(0, 0.002, 0.142, 1.0);
  const F0 = pt(0.010, 0.012, -0.036, 0.15, 0.15, 1, 0, 1);
  const F1 = pt(0.068, 0.018, -0.044, 0.75, 0.42, 1, 0, 1);
  const F2 = pt(0.142, 0.032, -0.054, 1.0, 0.44, 1, 0, 1);
  const F3 = pt(0.064, 0.010, -0.020, 0.60, 0.42, 1, 0, 1);
  const B0 = pt(0.009, 0.010, -0.008, 0.15, 0.15, 1, 1.55, 1);
  const B1 = pt(0.060, 0.014, 0.002, 0.72, 0.40, 1, 1.55, 1);
  const B2 = pt(0.12, 0.018, 0.049, 1.0, 0.42, 1, 1.55, 1);
  const B3 = pt(0.054, 0.006, 0.022, 0.58, 0.40, 1, 1.55, 1);
  addSym(tris, [
    [Hn, Th, Hw], [Hw, Th, Tw], [Th, Am, Tw], [Tw, Am, Aw], [Am, At, Aw],
    [F0,F1,F3], [F1,F2,F3],
    [F1,pt(.111,.027,-.065,1,.44,1,0,1),F2],
    [F2,pt(.117,.014,-.031,.78,.44,1,.08,1),F3],
    [B1,pt(.106,.028,.014,1,.4,1,1.55,1),B2],
    [B2,pt(.083,.009,.049,.76,.4,1,1.6,1),B3],
    [Hn,Hw,pt(.026,.004,-.069,.86)],
    [B0, B1, B3], [B1, B2, B3],
  ]);
  return buildSheet(tris);
}

function makeJellyfishGeo() {
  const tris = [];
  const pleats = 8;
  const apex = pt(0, 0.072, 0, 0.90, 0.04, 0, 0, 3);
  const rOut = .083, rIn = .055;
  const rMidOut = .071, rMidIn = .046;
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
    const lip = pt(.069*Math.cos(a1),-.023,.069*Math.sin(a1),.85,.17,a1,0,3);
    tris.push([e0,e1,lip],[e1,e2,lip]);
    tris.push([apex, m0, m1], [apex, m1, m2]);
    tris.push([m0, e0, m1], [m1, e0, e1], [m1, e1, e2], [m1, e2, m2]);
  }
  const ribbons = 5;
  for (let r = 0; r < ribbons; r++) {
    const a = (r / ribbons) * Math.PI * 2 + 0.3;
    const rad = r === 0 ? 0.012 : 0.032;
    const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    const tx = -Math.sin(a), tz = Math.cos(a);
    const segs = 7, len = .134 + .033*Math.cos(2.7*r);
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const y0 = 0.006 - u0 * len, y1 = 0.006 - u1 * len;
      const w0 = .012 * (1 - u0 * .87), w1 = .012 * (1 - u1 * .87);
      const amp0 = 0.004 + u0 * 0.024, amp1 = 0.004 + u1 * 0.024;
      const lag0 = 0.8 + u0 * 5.1, lag1 = 0.8 + u1 * 5.1;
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
  const Beak = pt(0, 0.008, -0.145, 1.0);
  const Crest = pt(0, 0.073, -0.012, 1.0);
  const HeadR = pt(0.012, 0.018, -0.068, 0.35);
  const Jaw = pt(0, -0.004, -0.072, 0.05);
  const Nk = pt(0, 0.014, -0.044, 0.30);
  const Bk = pt(0, 0.018, 0.028, 0.75);
  const Kl = pt(0, -0.016, 0.004, 0.0);
  const Tail = pt(0, 0.012, 0.088, 1.0);
  const TailW = pt(0.018, 0.008, 0.074, 0.85);
  const W0 = pt(0.012, 0.014, -0.036, 0.15, 0.12, 1, 0, 1);
  const W0b = pt(0.010, 0.006, 0.032, 0.15, 0.12, 1, 0.08, 1);
  const Wrist = pt(0.068, 0.037, -0.071, 0.82, 0.45, 1, 0, 1);
  const MidB = pt(0.056, 0.004, 0.024, 0.45, 0.44, 1, 0.10, 1);
  const Tip = pt(0.177, 0.004, 0.038, 1.0, 0.48, 1, 0.14, 1);
  const MidF = pt(0.124, 0.029, -0.021, 0.85, 0.46, 1, 0.06, 1);
  addSym(tris, [
    [Beak, Crest, HeadR], [Beak, HeadR, Jaw], [Crest, Nk, HeadR], [Jaw, HeadR, Nk],
    [Nk,Bk,pt(.017,.004,.002,.42)],[Nk,pt(.017,.004,.002,.42),Kl],
    [Bk,Kl,pt(.017,.004,.002,.42)],[Bk, Tail, TailW], [Bk, TailW, Kl],
    [W0, Wrist, MidB], [W0, MidB, W0b],
    [Wrist, MidF, MidB], [MidF, Tip, MidB],
    [Wrist,pt(.079,.056,-.084,1,.45,1,0,1),MidF],
    [W0b,MidB,pt(.032,-.01,.054,.62,.33,1,.17,1)],
  ]);
  return buildSheet(tris);
}

function makeShurikenGeo() {
  const tris = [];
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
    tris.push([top, in0, in1]);
    tris.push([in0, sh, tip], [in0, tip, crease], [crease, tip, in1], [in0, crease, in1]);
    tris.push([bot, in1, in0]);
  }
  return buildSheet(tris);
}

function makeDragonHeadGeo() {
  const tris = [];
  const Snout = pt(0, 0.012, -0.128, 1.0);
  const Bridge = pt(0, 0.036, -0.044, 0.95);
  const Crown = pt(0, 0.044, 0.022, 0.85);
  const CheekF = pt(0.024, 0.006, -0.072, 0.45);
  const CheekB = pt(0.038, 0.018, -0.008, 0.55);
  const Brow = pt(0.028, 0.042, -0.036, 0.92);
  const JawTip = pt(0, -0.032, -0.098, 0.90);
  const JawMid = pt(0.020, -0.022, -0.036, 0.25);
  const Throat = pt(0, -0.020, 0.026, 0.0);
  const HornBase = pt(0.018, 0.036, -0.014, 0.15);
  const HornMid = pt(0.034, 0.066, 0.024, 0.72);
  const HornTip = pt(0.052, 0.094, 0.078, 1.0);
  const HornIn = pt(0.014, 0.042, 0.022, 0.30);
  const Mane0 = pt(0.032, 0.006, -0.018, 0.25);
  const Mane1 = pt(0.088, 0.012, 0.042, 1.0);
  const Mane2 = pt(0.062, -0.014, 0.054, 0.82);
  const Mane3 = pt(0.026, -0.012, 0.022, 0.20);
  addSym(tris, [
    [Snout, Bridge, CheekF], [CheekF, Bridge, Brow], [Bridge, Crown, Brow],
    [CheekF, Brow, CheekB], [Brow, Crown, CheekB],
    [JawTip, JawMid, Throat], [JawMid, CheekB, Throat],
    [HornBase, HornMid, HornIn], [HornMid, HornTip, HornIn], [HornBase, CheekB, HornMid],
    [Mane0, Mane1, Mane3], [Mane3, Mane1, Mane2],
  ]);
  return buildSheet(tris);
}

function makeDragonSegGeo() {
  const tris = [];
  const FrontTop = pt(0, 0.030, -0.034, 0.72);
  const BackTop = pt(0, 0.034, 0.032, 0.85);
  const FinPeak = pt(0, 0.070, 0.024, 1.0);
  const SideFront = pt(0.032, 0.002, -0.016, 0.35);
  const SideBack = pt(0.048, -0.014, 0.042, 0.75);
  const SkirtIn = pt(0.028, -0.024, 0.010, 0.0);
  const WingTip = pt(0.074, 0.008, 0.046, 1.0);
  const WingFold = pt(0.038, 0.006, 0.016, 0.25);
  addSym(tris, [
    [FrontTop, BackTop, SideFront],
    [SideFront, BackTop, SideBack],
    [SideFront, SideBack, SkirtIn],
    [FrontTop, FinPeak, BackTop],
    [SideFront, WingTip, WingFold],
    [WingFold, WingTip, SideBack],
  ]);
  return buildSheet(tris);
}

function makeKoiHeadGeo() {
  const tris = [];
  const Nose = pt(0, 0.006, -0.118, 0.96);
  const Brow = pt(0, 0.036, -0.044, 0.92);
  const Crown = pt(0, 0.042, 0.026, 0.86);
  const Lip = pt(0, -0.024, -0.092, 0.85);
  const Chin = pt(0, -0.022, 0.024, 0.08);
  const CheekF = pt(0.034, 0.006, -0.072, 0.55);
  const Gill = pt(0.056, 0.014, 0.008, 0.88);
  const GillBack = pt(0.046, -0.014, 0.040, 0.62);
  const BarbBase = pt(0.026, -0.014, -0.078, 0.25);
  const BarbTip = pt(0.074, -0.034, -0.026, 1.0);
  const BarbIn = pt(0.034, -0.020, -0.034, 0.22);
  addSym(tris, [
    [Nose, Brow, CheekF], [CheekF, Brow, Gill], [Brow, Crown, Gill],
    [Nose, CheekF, Lip], [Lip, CheekF, Chin], [CheekF, Gill, GillBack],
    [CheekF, GillBack, Chin],
    [BarbBase, BarbTip, BarbIn],
  ]);
  return buildSheet(tris);
}

function makeKoiSegGeo() {
  const tris = [];
  const FrontTop = pt(0, 0.034, -0.034, 0.78);
  const BackTop = pt(0, 0.036, 0.032, 0.84);
  const DorsalPeak = pt(0, 0.068, 0.018, 1.0);
  const SideFront = pt(0.042, 0.004, -0.020, 0.42);
  const SideBack = pt(0.044, -0.006, 0.036, 0.62);
  const Belly = pt(0.022, -0.028, 0.008, 0.0);
  // Sweeping origami pectoral / ventral fin pleats
  const FinRoot = pt(0.038, -0.002, -0.006, 0.20, 0.14, 1, 0, 1);
  const FinTip = pt(0.104, -0.018, 0.046, 1.0, 0.44, 1, 0.15, 1);
  const FinBack = pt(0.068, -0.020, 0.054, 0.85, 0.36, 1, 0.22, 1);
  addSym(tris, [
    [FrontTop, BackTop, SideFront], [SideFront, BackTop, SideBack],
    [SideFront, SideBack, Belly], [FrontTop, DorsalPeak, BackTop],
    [FinRoot, FinTip, FinBack], [FinRoot, SideBack, FinBack],
  ]);
  return buildSheet(tris);
}

function makePhoenixHeadGeo() {
  const tris = [];
  const Beak = pt(0, -0.006, -0.142, 1.0);
  const Forehead = pt(0, 0.032, -0.056, 0.90);
  const Crown = pt(0, 0.046, 0.016, 0.85);
  const Cheek = pt(0.030, 0.008, -0.048, 0.48);
  const Jaw = pt(0.022, -0.022, -0.026, 0.22);
  const Throat = pt(0, -0.022, 0.026, 0.0);
  // Regal twin flame-crest plumes
  const CrestBase = pt(0.008, 0.038, -0.020, 0.25);
  const CrestMid = pt(0.022, 0.088, 0.034, 0.85);
  const CrestTip = pt(0.034, 0.118, 0.096, 1.0);
  // Sweeping collar wings
  const CollarRoot = pt(0.024, 0.012, -0.012, 0.24, 0.15, 1, 0, 1);
  const CollarTip = pt(0.112, 0.034, 0.044, 1.0, 0.50, 1, 0.08, 1);
  const CollarBack = pt(0.072, -0.012, 0.058, 0.82, 0.42, 1, 0.16, 1);
  addSym(tris, [
    [Beak, Forehead, Cheek], [Beak, Cheek, Jaw], [Forehead, Crown, Cheek],
    [Cheek, Jaw, Throat], [CrestBase, CrestMid, Crown], [CrestMid, CrestTip, Crown],
    [CollarRoot, CollarTip, CollarBack], [CollarRoot, Cheek, CollarTip],
  ]);
  return buildSheet(tris);
}

function makePhoenixSegGeo() {
  const tris = [];
  const SpineF = pt(0, 0.024, -0.038, 0.72);
  const SpineB = pt(0, 0.026, 0.036, 0.86);
  const Ridge = pt(0, 0.054, 0.006, 0.96);
  const Flank = pt(0.030, 0.002, 0.004, 0.22);
  const Keel = pt(0, -0.020, 0.010, 0.0);
  // Layered fanning origami tail-feather plumes
  const PlumeIn = pt(0.024, 0.008, -0.018, 0.25, 0.15, 1, 0, 1);
  const PlumeTip = pt(0.098, 0.024, 0.034, 1.0, 0.48, 1, 0.10, 1);
  const PlumeTail = pt(0.056, 0.002, 0.068, 0.92, 0.42, 1, 0.22, 1);
  addSym(tris, [
    [SpineF, Ridge, Flank], [Ridge, SpineB, Flank], [Flank, SpineB, Keel],
    [PlumeIn, PlumeTip, PlumeTail], [PlumeIn, PlumeTail, Flank],
  ]);
  return buildSheet(tris);
}

// ---- 2026-12-07 small-creature batch (Kas: "we nailed the smaller animals, more variety") ----
// Hummingbird: needle beak, fan tail, fast blurred wings (mode 1); hovers and darts.
function makeHummingbirdGeo() {
  const tris = [];
  const B = pt(0, 0.012, -0.122, 1.0);
  const Ht = pt(0, 0.034, -0.058, 0.9), Hs = pt(0.013, 0.010, -0.055, 0.45), Hc = pt(0, -0.005, -0.060, 0.3);
  const Bk = pt(0, 0.022, -0.010, 1.0), Bl = pt(0, -0.017, -0.005, 0.15), Sd = pt(0.017, 0.004, -0.012, 0.35);
  const Tr = pt(0, 0.006, 0.040, 0.4), Tt1 = pt(0.045, -0.021, 0.106, 1.0), Tt0 = pt(0, -0.003, 0.071, 0.8);
  const Wr0 = pt(0.012, 0.016, -0.026, 0.15, 0.15, 1, 0, 1), Wr1 = pt(0.012, 0.014, 0.002, 0.15, 0.15, 1, 0, 1);
  const Wm = pt(0.071, 0.058, -0.011, 0.8, 0.95, 1, 0.02, 1), Wt = pt(0.104, 0.074, 0.06, 1.0, 1.0, 1, 0.05, 1);
  addSym(tris, [
    [B,pt(.005,.017,-.064),pt(.005,.008,-.064)],
    [Ht,Hs,pt(0,.012,-.073)],[Hs,Hc,pt(0,.012,-.073)],
    [Ht, Hs, Bk], [Hs, Sd, Bk], [Hc, Bl, Hs], [Hs, Bl, Sd],
    [Bk, Sd, Tr], [Sd, Bl, Tr],
    [Tr, Tt1, Tt0],
    [Wr0, Wm, Wr1], [Wm, Wt, Wr1],
    [Wr1,Wt,pt(.054,.049,.04,.77,.84,1,.13,1)],
    [Wr1,pt(.054,.049,.04,.77,.84,1,.13,1),pt(.042,.027,.04,.43,.79,1,.15,1)],
  ]);
  return buildSheet(tris);
}

// Bumblebee: chunky faceted body (stripes from the pattern), antennae, small buzzing wings.
function makeBeeGeo() {
  const tris = [];
  const N = pt(0, 0.004, -0.052, 0.6);
  const Ht = pt(0, 0.026, -0.036, 0.9), Hs = pt(0.022, 0.006, -0.036, 0.5), Hc = pt(0, -0.016, -0.036, 0.3);
  const Mt = pt(0, 0.042, 0.006, 1.0), Ms = pt(0.037, 0.006, 0.006, 0.6), Mb = pt(0, -0.031, 0.006, 0.15);
  const Rt = pt(0, 0.027, 0.047, 0.85), Rs = pt(0.025, 0.004, 0.049, 0.5), Rb = pt(0, -0.018, 0.047, 0.2);
  const S = pt(0, 0.002, 0.076, 1.0);
  const A0 = pt(0.006, 0.024, -0.040, 0.5), A1 = pt(0.022, 0.060, -0.064, 1.0), A2 = pt(0.011, 0.026, -0.034, 0.5);
  const W0 = pt(0.010, 0.036, -0.012, 0.2, 0.2, 1, 0, 1), W1 = pt(0.010, 0.036, 0.016, 0.2, 0.2, 1, 0, 1);
  const Wm = pt(0.063, 0.061, -0.038, 0.9, 0.7, 1, 0.02, 1), Wt = pt(0.086, 0.058, -0.008, 1.0, 0.75, 1, 0.05, 1);
  addSym(tris, [
    [N, Hs, Ht], [N, Hc, Hs],
    [Ht, Hs, Mt], [Hs, Ms, Mt], [Hc, Mb, Hs], [Hs, Mb, Ms],
    [Mt, Ms, Rt], [Ms, Rs, Rt], [Mb, Rs, Ms], [Mb, Rb, Rs],
    [Rt, Rs, S], [Rs, Rb, S],
    [A0, A1, A2],
    [W0, Wm, W1], [Wm, Wt, W1],
    [W1,Wt,pt(.057,.043,.012,.55,.74,1,.09,1)],
    [W1,pt(.063,.039,.015,.85,.68,1,.22,1),pt(.058,.034,.045,1,.64,1,.26,1)],
  ]);
  return buildSheet(tris);
}

// Pinch the spine and belly of a folded sheet. Each row is a cross-fold
// [z, half width, ridge, chine, keel, sway, lag]. Both flanks share the folds.
function foldedBody(tris, rows) {
  let last;
  for (const [z,x,top,mid,base,sway=0,lag=0] of rows) {
    const point = (w,y,ao) => pt(w,y,z,ao,sway,0,lag,5);
    const a = point(0,top,1), b = point(x,mid,.53), c = point(0,base,.25);
    if (last) {
      const [d,e,f] = last;
      if (e[0]) addSym(tris, [[d,b,e],[e,b,f]]);
      if (x) addSym(tris, [[d,a,b],[b,c,f]]);
    }
    last = [a,b,c];
  }
}

// Two fluted, independently folded veils meet at the narrow tail root.
function makeGoldfishGeo() {
  const tris = [];
  foldedBody(tris, [
    [-.103,0,.002,.002,.002],
    [-.068,.024,.034,.004,-.025],
    [-.023,.033,.045,-.002,-.041,.002,.25],
    [.022,.019,.025,.001,-.022,.007,.56],
    [.049,0,.003,.003,.003,.014,.91],
  ]);
  const fan = (x,y,z,ao=1) => pt(x,y,z,ao,.014+(z-.049)*.35,0,.91+(z-.049)*12,5);
  const root = fan(0,.003,.049,.3);
  const edge = [fan(.033,.069,.129),fan(.036,.031,.116,.45),fan(.016,.005,.098),
    fan(.044,-.023,.118,.4),fan(.029,-.056,.138)];
  for (let i=1;i<edge.length;i++) addSym(tris,[[root,edge[i-1],edge[i]]]);
  const shoulder = pt(.025,.001,-.049,.4);
  const fin = pt(.064,-.024,.022,1,.01,0,1,5);
  const pleat = pt(.045,-.012,.006,.5,.006,0,.6,5);
  const crest = pt(0,.075,.018,1,.006,0,.62,5);
  const ridge = pt(.006,.043,.01,.55,.005,0,.48,5);
  const back = pt(0,.045,-.023,1,.002,0,.25,5);
  const rear = pt(0,.025,.022,1,.007,0,.56,5);
  addSym(tris,[
    [shoulder,fin,pleat],[shoulder,pleat,pt(.026,-.018,-.004,.2)],
    [back,crest,ridge],[ridge,crest,rear],[back,ridge,rear],
  ]);
  return buildSheet(tris);
}

// Long, low glider with accordion side fins and a scissor tail.
function makeFlyingFishGeo() {
  const tris = [];
  foldedBody(tris,[
    [-.134,0,0,0,0],[-.087,.02,.022,.004,-.018],[-.035,.026,.028,0,-.027],
    [.046,.013,.013,0,-.013,.006,.58],[.096,0,0,0,0,.013,1.18],
  ]);
  const root = pt(.018,.006,-.061,.23);
  const edges = [
    pt(.143,.039,.036,1,.29,1,.2,1),pt(.116,.017,.049,.38,.27,1,.23,1),
    pt(.099,.026,.07,1,.26,1,.26,1),pt(.065,.009,.066,.34,.21,1,.32,1),
    pt(.046,.016,.069,.86,.17,1,.36,1),pt(.014,.001,.03,.21),
  ];
  for (let i=1;i<edges.length;i++) addSym(tris,[[root,edges[i-1],edges[i]]]);
  const base = pt(0,0,.096,.25,.013,0,1.18,5);
  const centre = pt(.006,.003,.129,.45,.026,0,1.5,5);
  addSym(tris,[
    [base,pt(0,.042,.148,1,.031,0,1.68,5),centre],
    [base,centre,pt(0,-.059,.166,1,.039,0,1.86,5)],
  ]);
  return buildSheet(tris);
}

// A white-tailed tropicbird. The two paper streamers flex behind the wings.
function makeTropicbirdGeo() {
  const tris = [];
  foldedBody(tris,[
    [-.156,0,.012,.012,.012],[-.094,.014,.026,.018,.009],
    [-.074,.023,.047,.021,-.004],[-.04,.021,.031,0,-.026],
    [.008,.029,.024,-.004,-.032],[.079,0,.008,.008,.008],
  ]);
  const a = pt(.017,.017,-.036,.4), b = pt(.018,.008,.035,.3);
  const elbow = pt(.10,.05,-.065,1,.57,1,.12,1);
  const ridge = pt(.091,.035,-.016,.5,.53,1,.14,1);
  const wrist = pt(.092,.028,.026,.86,.54,1,.2,1);
  const knuckle = pt(.16,.039,-.029,.84,.66,1,.29,1);
  const tips = [pt(.224,.021,.036,1,.73,1,.45,1),pt(.169,.014,.018,.51,.7,1,.4,1),
    pt(.184,.013,.048,1,.71,1,.43,1),pt(.141,.015,.028,.45,.65,1,.4,1),pt(.135,.02,.048,.97,.63,1,.4,1)];
  addSym(tris,[[a,elbow,ridge],[a,ridge,b],[b,ridge,wrist],[elbow,knuckle,ridge],
    [ridge,knuckle,wrist],[knuckle,tips[0],tips[1]],[knuckle,tips[1],wrist],
    [wrist,tips[1],tips[2]],[wrist,tips[2],tips[3]],[wrist,tips[3],tips[4]]]);
  const quill=pt(.024,.014,.114,.9,.009,1,.58,2);
  const shaft=pt(.011,.004,.11,.35,.009,1,.58,2);
  addSym(tris,[[pt(.017,.006,.03,.4),pt(.045,.01,.094),quill],
    [pt(0,.008,.058,.5),quill,shaft],[shaft,quill,pt(.041,-.016,.225,1,.026,1,1.65,2)]]);
  return buildSheet(tris);
}

const GEO_BUILDERS = {
  hummingbird: makeHummingbirdGeo,
  bee: makeBeeGeo,
  goldfish: makeGoldfishGeo,
  flyingfish: makeFlyingFishGeo,
  tropicbird: makeTropicbirdGeo,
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
  koiHead: makeKoiHeadGeo,
  koiSeg: makeKoiSegGeo,
  phoenixHead: makePhoenixHeadGeo,
  phoenixSeg: makePhoenixSegGeo,
};

// ---- subtle procedural cardstock paper grain bump map ----
function makeCardstockBump() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 128, 128);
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

function makeShadowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  gr.addColorStop(0, 'rgba(18, 22, 32, 0.42)');
  gr.addColorStop(0.55, 'rgba(18, 22, 32, 0.16)');
  gr.addColorStop(1, 'rgba(18, 22, 32, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// ---- shared instanced origami paper material (MeshStandardMaterial + onBeforeCompile) ----
function makePaperMaterial(bumpMap, occludable = false) {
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
  mat.customProgramCacheKey = () => occludable ? 'playwall-throw-origami-paper-v3-occ' : 'playwall-throw-origami-paper-v3';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = `
uniform float uTime;
attribute vec4 aAnim;
attribute vec4 aInstAnim;
attribute vec4 aPaint;
attribute vec4 aPaint2;
attribute vec4 aHitPos;
varying vec3 vLocalPos;
varying vec3 vOrigPos;
varying vec4 vPaint;
varying vec4 vPaint2;
varying vec4 vHitPos;
varying float vFlash;
` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vOrigPos = position;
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
  } else if (_mode >= 3.5 && _mode < 4.5) {
    float _c = cos(_ph), _sn = sin(_ph);
    _p = vec3(_p.x * _c - _p.z * _sn, _p.y, _p.x * _sn + _p.z * _c);
  } else if (_mode >= 4.5) {
    // 5: fish swim: side-to-side wag, lagging (and growing) towards the tail
    _p.x += sin(_ph) * _amp;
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
varying vec3 vOrigPos;
varying vec4 vPaint;
varying vec4 vPaint2;
varying vec4 vHitPos;
varying float vFlash;

// Small side-printed eyes, in metres on the undeformed sheet. The ink
// remains above both the pigment and the momentary contact flash.
float paperEye(float id, vec3 p) {
  vec3 mark;
  if (id == 23.) mark = vec3(-.069,.012,.0058);
  else if (id == 24.) mark = vec3(-.093,.008,.0044);
  else if (id == 25.) mark = vec3(-.078,.026,.0045);
  else if (id == 21.) mark = vec3(-.057,.016,.0038);
  else if (id == 22.) mark = vec3(-.04,.01,.0037);
  else if (id == 7.) mark = vec3(-.079,.019,.0038);
  else if (id == 4.) mark = vec3(-.031,.009,.003);
  else if (id == 2.) mark = vec3(-.096,.082,.0027);
  else return 2.;
  return length(p.zy-mark.xy)/mark.z;
}

// travel is the order in which the folds catch the light, independent
// of the ink front. A negative value keeps the original prop treatment.
float origamiPattern(float patId, vec3 p, out float travel) {
  travel = -1.;
  float ax = abs(p.x);
  if (patId > 24.5) {
    travel = smoothstep(.01,.23, max(ax,p.z));
    float cuff = abs(ax+.32*p.z-.135);
    return max(1.-smoothstep(.005,.011,abs(cuff-.015)),smoothstep(.13,.19,p.z));
  } else if (patId > 23.5) {
    travel = smoothstep(-.05,.165,p.z+ax*.63);
    float rail = 1.-smoothstep(.002,.006,abs(p.y-.004));
    float sails = 1.-smoothstep(.004,.009,abs(ax-.082-.44*p.z));
    return mix(rail,sails,smoothstep(.023,.035,ax));
  } else if (patId > 22.5) {
    // 23: Goldfish — overlapping scale rows + striped fan-tail rays
    travel = smoothstep(-.096,.13,p.z+.23*abs(p.y));
    float band = abs(p.z+.022-.34*abs(p.y));
    float scales = 1.-smoothstep(.004,.009,abs(band-.02));
    float rays = abs(p.y-.003)-.47*(p.z-.049);
    float tail = max(1.-smoothstep(.003,.007,abs(rays)),smoothstep(.107,.129,p.z));
    return mix(scales,tail,smoothstep(.045,.055,p.z));
  } else if (patId > 21.5) {
    // 22: Bumblebee — bold body bands + bright wings
    travel = .22*floor(clamp((p.z+.075)*32.,0.,4.)) + .12*step(.04,ax);
    float bands = step(0.5, fract(p.z * 38.0 + 0.25)) * (1.0 - smoothstep(0.040, 0.052, ax));
    float wings = smoothstep(0.045, 0.052, p.y);
    return clamp(max(bands, wings * 0.7), 0.0, 1.0);
  } else if (patId > 20.5) {
    // 21: Hummingbird — shining throat gorget + crown + wingtip and tail-fan trim
    travel = smoothstep(.01,.16,length(vec3(ax,p.y,p.z+.06)));
    float gorget = (1.0 - smoothstep(-0.035, -0.028, p.z)) * smoothstep(-0.090, -0.080, p.z) * (1.0 - smoothstep(0.004, 0.012, p.y));
    float crown = smoothstep(0.018, 0.024, p.y) * (1.0 - smoothstep(-0.040, -0.030, p.z));
    float tips = max(smoothstep(0.090, 0.100, ax), smoothstep(0.072, 0.082, p.z));
    return clamp(max(gorget, max(crown, tips)), 0.0, 1.0);
  }
  if (patId < 0.5) {
    // 0: Paper Airplane — crisp nose dart + twin wingtip racing stripes
    float nose = 1.0 - smoothstep(-0.095, -0.072, p.z);
    float tip = smoothstep(0.060, 0.065, ax);
    float band = 1.0 - smoothstep(0.004, 0.008, abs(ax - 0.042));
    return clamp(max(nose, max(tip, band * 0.85)), 0.0, 1.0);
  } else if (patId < 1.5) {
    // 1: Butterfly — crescents open on both wings at once.
    travel = smoothstep(.01,.1,ax + .26*p.z);
    float dEye = length(vec2(ax - 0.055, p.z + 0.022));
    float eyeRing = (1.0 - smoothstep(0.017, 0.021, dEye)) * smoothstep(0.007, 0.010, dEye);
    float dHind = length(vec2(ax - 0.040, p.z - 0.040));
    float hindMoon = (1.-smoothstep(.014,.017,dHind))
                   * smoothstep(.009,.012,length(vec2(ax-.035,p.z-.036)));
    float trim = smoothstep(0.074, 0.080, ax);
    return clamp(max(eyeRing, max(hindMoon, trim)), 0.0, 1.0);
  } else if (patId < 2.5) {
    // 2: Paper Crane — chiyogami chevron wing bands + contrasting crown/beak & tail tip
    travel = smoothstep(.018,.17,ax + .3*p.z);
    float chev = step(0.56, fract((ax + p.z * 0.55) * 26.0)) * smoothstep(0.036, 0.045, ax);
    float crown = 1.0 - smoothstep(-0.085, -0.070, p.z);
    float tail = smoothstep(0.074, 0.085, p.z);
    return clamp(max(chev * 0.88, max(crown, tail)), 0.0, 1.0);
  } else if (patId < 3.5) {
    // 3: Manta — twin wave crests spread from the spine to the tips.
    float crest = p.z + .04 - ax*.31;
    float wave = 1.-smoothstep(.003,.008,abs(crest));
    float wake = 1.-smoothstep(.002,.005,abs(crest-.022));
    travel = smoothstep(.0,.16,ax+.26*p.z);
    return max(smoothstep(.119,.15,ax),max(wave,.68*wake));
  } else if (patId < 4.5) {
    // 4: Origami Bat — twilight scalloped wing ribs + bright folded ears
    travel = 1.-smoothstep(.004,.14,ax-p.z*.32);
    float ribs = (1.0 - smoothstep(0.13, 0.20, abs(fract(ax * 19.0 - p.z * 7.0) - 0.5))) * smoothstep(0.028, 0.036, ax);
    float ears = smoothstep(0.020, 0.026, p.y) * (1.0 - smoothstep(-0.022, -0.012, p.z));
    return clamp(max(ribs * 0.85, ears), 0.0, 1.0);
  } else if (patId < 5.5) {
    // 5: Dragonfly — iridescent ringed needle tail + banded stained-glass wingtips
    travel = ax > .017 ? .48*smoothstep(.01,.12,ax) : .45+.55*smoothstep(.0,.14,p.z);
    float rings = step(0.48, fract(p.z * 32.0)) * smoothstep(0.005, 0.018, p.z) * (1.0 - smoothstep(0.012, 0.018, ax));
    float wband = max(smoothstep(0.086, 0.092, ax), 1.0 - smoothstep(0.006, 0.010, abs(ax - 0.052)));
    return clamp(max(rings, wband * smoothstep(0.02, 0.03, ax)), 0.0, 1.0);
  } else if (patId < 6.5) {
    // 6: Jellyfish — alternating pleated lampshade stripes + ombre ribbon tips
    travel = smoothstep(-.072,.14,-p.y);
    float ang = atan(p.z, p.x) * 0.1591549 + 0.5;
    float pleats = step(0.5, fract(ang * 8.0)) * smoothstep(-0.005, 0.008, p.y);
    float ribbons = 1.-smoothstep(-.105,-.025,p.y);
    return clamp(max(pleats * 0.78, ribbons), 0.0, 1.0);
  } else if (patId < 7.5) {
    // 7: Pterodactyl — prehistoric crest blaze + double razor wingtip warpaint
    travel = smoothstep(-.06,.17,ax+p.z*.45);
    float crest = smoothstep(0.022, 0.030, p.y) * (1.0 - smoothstep(-0.020, -0.005, p.z));
    float w1 = smoothstep(0.125, 0.132, ax);
    float w2 = 1.0 - smoothstep(0.006, 0.010, abs(ax - 0.092));
    return clamp(max(crest, max(w1, w2 * 0.85)), 0.0, 1.0);
  } else if (patId < 8.5) {
    // 8: Shuriken — two-tone opposing pinwheel blades + bright center diamond
    float r = length(p.xz);
    float center = 1.0 - smoothstep(0.024, 0.028, r);
    float opp = (p.x * p.z > 0.0 ? 1.0 : 0.0) * smoothstep(0.028, 0.033, r);
    return clamp(max(center, opp * 0.9), 0.0, 1.0);
  } else if (patId < 9.5) {
    // 9: Long Ribbon Dragon — scale chevrons + contrasting dorsal spine, horns & winglet tips
    float spine = smoothstep(0.036, 0.044, p.y);
    float tips = smoothstep(0.050, 0.058, ax);
    float scales = step(0.64, fract(ax * 24.0 + p.z * 18.0)) * 0.65;
    return clamp(max(spine, max(tips, scales)), 0.0, 1.0);
  } else if (patId < 10.5) {
    // 10: Giant Origami Koi — Nishikigoi stepped calico patches + fin-ray pleats
    float dorsal = smoothstep(0.034, 0.044, p.y);
    float finRays = smoothstep(0.045, 0.055, ax) * step(0.50, fract(p.z * 32.0));
    float calico = step(0.35, sin(p.z * 28.0 + sin(ax * 18.0) * 1.4));
    return clamp(max(dorsal, max(finRays, calico * 0.85)), 0.0, 1.0);
  }
  // 11: Origami Royal Phoenix — solar tail-feather eyespots + sweeping flame-plume chevrons
  float plumeTips = smoothstep(0.056, 0.068, ax);
  float eye = (1.0 - smoothstep(0.016, 0.022, length(vec2(ax - 0.032, p.z - 0.012)))) * 0.95;
  float flame = step(0.58, fract((ax * 1.4 - p.z * 0.8) * 22.0));
  return clamp(max(plumeTips, max(eye, flame * 0.80)), 0.0, 1.0);
}
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  // Crisp per-facet origami fold shading + crease-valley ink contrast + grazing paper-edge catchlight
  vec3 _fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  if (!gl_FrontFacing) _fn = -_fn;
  vec3 _vd = normalize(vViewPosition);
  float _key = clamp(dot(_fn, normalize(vec3(0.42, 0.78, 0.46))) * 0.5 + 0.5, 0.0, 1.0);
  float _rim = pow(1.0 - clamp(abs(dot(_fn, _vd)), 0.0, 1.0), 2.2) * 0.14;
  float _creaseInk = mix(0.76, 1.0, smoothstep(0.42, 0.68, diffuseColor.r));
  vec3 _foldShade = mix(vec3(0.55, 0.58, 0.68), vec3(1.06, 1.02, 0.96), smoothstep(0.10, 0.90, _key)) * _creaseInk + vec3(_rim);
  vec3 _basePaper = diffuseColor.rgb * _foldShade;
  float eyeDist = paperEye(vHitPos.w,vOrigPos);
  float _sp = vPaint.w;
  float _wetEdge = 0.0;
  vec3 _paperLight = vec3(0.);
  if (_sp > 0.001) {
    float travel;
    float _pat = origamiPattern(vHitPos.w, vOrigPos, travel);
    if (travel >= 0.) {
      // Each animal's own clock starts on contact. Keep markings pinned
      // to the paper as the wings bend and the creature rolls home.
      float age = _sp;
      float d = length(vOrigPos-vHitPos.xyz);
      float front = age*.69 - d;
      float wet = max(smoothstep(-.022,.032,front),smoothstep(.46,.57,age));
      float edge = (1.-smoothstep(.003,.027,abs(front-.016)))*(1.-smoothstep(.45,.57,age));
      vec3 hue = vPaint.rgb;
      if (vPaint2.w > .5) {
        float band = dot(vOrigPos,vec3(2.9,2.1,3.1))+.5;
        hue = .52+.46*cos(6.2831853*(band+vec3(0.,.667,.333)));
      }
      float beat = age - (.23 + .52*travel);
      float gleam = smoothstep(-.09,.045,beat)*(1.-smoothstep(.05,.29,beat));
      float ink = smoothstep(-.1,.05,beat)*_pat;
      vec3 pearl = mix(hue,vec3(1.,.96,.85),.44);
      vec3 printed = mix(hue,pearl,ink)*(.25+.75*_basePaper);
      diffuseColor.rgb = mix(_basePaper,printed,wet);
      _paperLight = wet*(hue*(.31+.13*_key) + pearl*(.29*ink+gleam*(.28+.61*_pat)+.42*edge));
    } else {
      float _dist = length(vLocalPos - vHitPos.xyz);
      float _n = sin(vLocalPos.x * 65.0 + vLocalPos.z * 52.0) * 0.009
               + cos(vLocalPos.y * 70.0 - vLocalPos.x * 48.0) * 0.006;
      float _front = _sp * 0.42;
      float _mask = 1.0 - smoothstep(_front - 0.038, _front + 0.010, _dist + _n);
      _mask = max(_mask, smoothstep(0.94, 1.0, _sp));
      _wetEdge = (1.0 - abs(_mask * 2.0 - 1.0)) * step(0.01, _mask) * step(_mask, 0.99) * (1.0 - smoothstep(0.92, 1.0, _sp));
      vec3 _pCol = mix(vPaint.rgb, vPaint2.rgb, _pat * 0.88);
      if (vPaint2.w > 0.5) {
        float _band = fract(_dist * 7.5 + vHitPos.x * 2.0 + _pat * 0.28);
        vec3 _rb = clamp(abs(mod(_band * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        _pCol = mix(vec3(1.0), _rb, 0.90);
      }
      vec3 _colored = _pCol * (0.34 + 0.66 * _basePaper);
      diffuseColor.rgb = mix(_basePaper, _colored, _mask);
    }
  } else {
    diffuseColor.rgb = _basePaper;
  }
  vec3 eyeInk = mix(vec3(.009,.006,.019),vec3(.98,.91,.76),smoothstep(.68,.93,eyeDist));
  float eyeMask = 1.-smoothstep(.98,1.21,eyeDist);
  diffuseColor.rgb = mix(diffuseColor.rgb,eyeInk,eyeMask);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  totalEmissiveRadiance += _paperLight;
  if (_wetEdge > 0.001) {
    vec3 _edgeCol = vPaint2.w > 0.5 ? vec3(1.0, 0.95, 0.85) : mix(vPaint2.rgb, vec3(1.0), 0.45);
    totalEmissiveRadiance += _edgeCol * _wetEdge * 1.15;
  }
  if (vFlash > 0.001) {
    totalEmissiveRadiance += mix(vPaint.rgb, vec3(1.0), 0.65) * vFlash * 0.95;
  }
  totalEmissiveRadiance = mix(totalEmissiveRadiance,eyeInk*.22,eyeMask);`
      );
  };
  return { mat, uniforms };
}

// ---- instanced renderer: 11 origami pools + 1 contact-shadow pool (~12 draw calls total) ----
const _col = new Color(), _col2 = new Color();
const _zeroMat = new Matrix4().makeScale(0, 0, 0);
const _shDummy = new Object3D();

export function createPaperRenderer(parent) {
  const bump = makeCardstockBump();
  const { mat, uniforms } = makePaperMaterial(bump);
  const pools = {};

  const paperGroup = new Group();
  parent.add(paperGroup);

  for (const key of ALL_MESH_KEYS) {
    const cap = CAPACITY[key];
    const geo = GEO_BUILDERS[key]();
    const instAnim = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const paint = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const paint2 = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const hitPos = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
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
    paperGroup.add(mesh);
    pools[key] = { mesh, geo, cap, count: 0, instAnim, paint, paint2, hitPos, patId: SPECIES_PAT_ID[key] ?? 0 };
  }

  // Single-draw-call instanced floor contact shadows (grounds paper depth in passthrough!)
  const shadowTex = makeShadowTex();
  const shadowGeo = new PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    toneMapped: false,
  });
  const shadowMesh = new InstancedMesh(shadowGeo, shadowMat, MAX_SHADOWS);
  shadowMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  shadowMesh.frustumCulled = false;
  shadowMesh.renderOrder = 2;
  shadowMesh.count = 0;
  parent.add(shadowMesh);
  let shadowCount = 0;

  function beginFrame(time) {
    uniforms.uTime.value = time;
    for (const key of ALL_MESH_KEYS) pools[key].count = 0;
    shadowCount = 0;
  }

  function push(key, matrix, {
    phase = 0, freq = 5, amp = 1, flash = 0,
    paintColor = 0xffffff, accentColor = null, spread = 0, rainbow = false,
    hitLocal = null,
  } = {}) {
    const P = pools[key];
    if (!P || P.count >= P.cap) return;
    const i = P.count++;
    P.mesh.setMatrixAt(i, matrix);
    P.instAnim.setXYZW(i, phase, freq, amp, flash);
    _col.set(paintColor);
    P.paint.setXYZW(i, _col.r, _col.g, _col.b, spread);
    const acc = accentColor ?? (paintColor === 0xffffff ? 0xffffff : accentColorFor(paintColor));
    _col2.set(acc);
    P.paint2.setXYZW(i, _col2.r, _col2.g, _col2.b, rainbow ? 1 : 0);
    if (hitLocal) P.hitPos.setXYZW(i, hitLocal.x, hitLocal.y, hitLocal.z, P.patId);
    else P.hitPos.setXYZW(i, 0, 0, 0, P.patId);
  }

  function pushShadow(x, floorY, z, radius, heightAboveFloor, yaw = 0) {
    if (shadowCount >= MAX_SHADOWS || heightAboveFloor < -0.05) return;
    const fade = Math.max(0.18, 1 - Math.min(1, heightAboveFloor / 2.6) * 0.72);
    const spread = radius * (1 + Math.min(1.2, heightAboveFloor * 0.25)) * fade;
    if (spread < 0.02) return;
    const i = shadowCount++;
    _shDummy.position.set(x, floorY + 0.0025, z);
    _shDummy.rotation.set(0, yaw, 0);
    _shDummy.scale.set(spread * 2.2, 1, spread * 1.65);
    _shDummy.updateMatrix();
    shadowMesh.setMatrixAt(i, _shDummy.matrix);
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
    shadowMesh.count = shadowCount;
    if (shadowCount > 0) shadowMesh.instanceMatrix.needsUpdate = true;
  }

  function totalInstances() {
    let n = 0;
    for (const key of ALL_MESH_KEYS) n += pools[key].count;
    return n;
  }

  function dispose() {
    paperGroup.removeFromParent();
    for (const key of ALL_MESH_KEYS) {
      const P = pools[key];
      P.mesh.removeFromParent();
      P.geo.dispose();
      P.mesh.dispose();
    }
    shadowMesh.removeFromParent();
    shadowGeo.dispose();
    shadowMat.dispose();
    shadowTex.dispose();
    shadowMesh.dispose();
    mat.dispose();
    bump.dispose();
  }

  return { beginFrame, push, pushShadow, endFrame, totalInstances, dispose, pools, shadowMesh };
}

// ---- 2D sketchbook outline drawings for every species ----
export const OUTLINES = {
  flyingfish: {
    fill: [[[1,0],[.66,.16],[-.53,.1],[-.93,.36],[-.79,0],[-1,-.43],[-.52,-.1],[.64,-.16]]],
    extra: [[[.43,.07],[-.37,.86],[-.58,.56],[-.25,.07]],[[.43,-.07],[-.37,-.86],[-.58,-.56],[-.25,-.07]]],
    creases: [[[.42,.07],[-.52,.68]],[[.42,-.07],[-.52,-.68]]],
  },
  tropicbird: {
    fill: [[[0,.86],[.14,.5],[.12,.28],[.48,.48],[1,.02],[.81,.04],[.86,-.1],[.42,.08],[.1,.02],[.16,-.28],[.12,-.88],[0,-.28],[-.12,-.88],[-.16,-.28],[-.1,.02],[-.42,.08],[-.86,-.1],[-.81,.04],[-1,.02],[-.48,.48],[-.12,.28],[-.14,.5]]],
    creases: [[[-.92,0],[-.44,.28],[0,.13],[.44,.28],[.92,0]],[[0,.68],[0,-.28]]],
  },
  hummingbird: {
    fill: [
      [[1.0, 0.10], [0.46, 0.18], [0.30, 0.34], [0.10, 0.22], [-0.40, 0.08], [-0.92, 0.30], [-0.80, 0.02], [-0.96, -0.24], [-0.40, -0.08], [0.10, -0.12], [0.36, -0.06], [0.46, 0.04], [1.0, 0.10]],
    ],
    extra: [[[0.12, 0.18], [-0.30, 0.92], [-0.42, 0.78], [-0.16, 0.12]]],
    creases: [[[0.46, 0.12], [-0.40, 0.0]], [[0.14, 0.18], [-0.28, 0.80]]],
  },
  bee: {
    fill: [
      [[0.86, 0.04], [0.62, 0.36], [0.10, 0.46], [-0.46, 0.34], [-0.86, 0.02], [-0.46, -0.32], [0.10, -0.44], [0.62, -0.34], [0.86, 0.04]],
    ],
    extra: [
      [[0.10, 0.40], [-0.18, 0.96], [0.34, 0.86], [0.24, 0.40]],
      [[0.72, 0.24], [0.96, 0.62]], [[0.76, 0.16], [1.0, 0.44]],
    ],
    creases: [[[0.30, 0.42], [0.30, -0.40]], [[-0.04, 0.46], [-0.04, -0.44]], [[-0.36, 0.38], [-0.36, -0.36]]],
  },
  goldfish: {
    fill: [
      [[0.96, 0.02], [0.62, 0.36], [0.10, 0.44], [-0.36, 0.18], [-.94,.64],[-.89,.27],[-.65,0],[-.86,-.23],[-1,-.57], [-0.36, -0.18], [0.10, -0.40], [0.62, -0.30], [0.96, 0.02]],
    ],
    extra: [[[0.24, 0.42], [-0.04, 0.78], [-0.20, 0.32]]],
    creases: [[[0.56, 0.32], [0.56, -0.26]], [[-0.36, 0.18], [-0.36, -0.18]], [[-0.50, 0.04], [-0.86, 0.40]], [[-0.50, -0.04], [-0.86, -0.40]]],
  },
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
  dragon: {
    sections: [
      [[0.78, 0.34], [1.0, 0.24], [0.80, 0.10], [0.62, 0.46], [0.68, 0.26], [0.46, 0.34], [0.52, 0.14], [0.78, 0.34]],
      [[0.50, 0.30], [0.24, 0.36], [0.02, 0.20], [0.16, 0.04], [0.44, 0.16], [0.50, 0.30]],
      [[0.08, 0.18], [-0.20, 0.02], [-0.42, -0.18], [-0.26, -0.32], [0.0, -0.06], [0.08, 0.18]],
      [[-0.36, -0.14], [-0.68, -0.28], [-1.0, -0.14], [-0.84, -0.34], [-0.98, -0.48], [-0.62, -0.42], [-0.28, -0.28], [-0.36, -0.14]],
    ],
    creases: [
      [[0.82, 0.24], [0.50, 0.24], [0.14, 0.20], [-0.22, -0.10], [-0.64, -0.34], [-0.92, -0.32]],
      [[0.68, 0.36], [0.54, 0.56]], [[0.34, 0.34], [0.30, 0.48]], [[-0.08, 0.08], [-0.04, 0.24]], [[-0.48, -0.22], [-0.44, -0.08]],
    ],
  },
  koi: {
    sections: [
      [[0.82, 0.26], [1.0, 0.14], [0.80, 0.0], [0.56, 0.30], [0.54, 0.08], [0.82, 0.26]],
      [[0.56, 0.28], [0.24, 0.38], [0.06, 0.20], [0.18, 0.02], [0.52, 0.08], [0.56, 0.28]],
      [[0.08, 0.18], [-0.22, 0.06], [-0.42, -0.14], [-0.24, -0.28], [0.04, -0.02], [0.08, 0.18]],
      [[-0.38, -0.12], [-0.72, -0.22], [-1.0, -0.04], [-0.82, -0.28], [-0.96, -0.52], [-0.58, -0.36], [-0.32, -0.24], [-0.38, -0.12]],
    ],
    creases: [
      [[0.86, 0.14], [0.46, 0.18], [0.04, 0.10], [-0.36, -0.18], [-0.78, -0.26]],
      [[0.46, 0.24], [0.36, 0.48]], [[0.34, 0.06], [0.22, -0.16]], [[-0.14, -0.02], [-0.24, 0.16]],
    ],
  },
  phoenix: {
    sections: [
      [[0.84, 0.32], [1.0, 0.22], [0.82, 0.14], [0.64, 0.54], [0.66, 0.26], [0.48, 0.32], [0.56, 0.12], [0.84, 0.32]],
      [[0.52, 0.28], [0.26, 0.48], [0.04, 0.22], [0.20, 0.02], [0.48, 0.14], [0.52, 0.28]],
      [[0.08, 0.20], [-0.22, 0.04], [-0.44, -0.16], [-0.24, -0.32], [0.02, -0.04], [0.08, 0.20]],
      [[-0.38, -0.14], [-0.74, -0.06], [-1.0, -0.18], [-0.76, -0.28], [-0.98, -0.46], [-0.60, -0.38], [-0.32, -0.26], [-0.38, -0.14]],
    ],
    creases: [
      [[0.88, 0.22], [0.50, 0.24], [0.12, 0.16], [-0.26, -0.12], [-0.82, -0.26]],
      [[0.70, 0.34], [0.56, 0.56]], [[0.32, 0.32], [0.20, 0.52]], [[-0.58, -0.24], [-0.92, -0.18]], [[-0.58, -0.28], [-0.90, -0.42]],
    ],
  },
  hammerhead: {
    sections: [
      [[0.72, 0.46], [0.98, 0.36], [0.96, 0.10], [0.76, -0.02], [0.64, 0.14], [0.54, 0.24], [0.72, 0.46]],
      [[0.56, 0.26], [0.34, 0.54], [0.24, 0.26], [0.08, 0.20], [0.16, -0.08], [0.54, 0.08], [0.56, 0.26]],
      [[0.12, 0.18], [-0.24, 0.04], [-0.44, -0.16], [-0.26, -0.28], [0.08, -0.04], [0.12, 0.18]],
      [[-0.40, -0.14], [-0.78, -0.08], [-1.0, 0.14], [-0.80, -0.28], [-0.96, -0.54], [-0.56, -0.34], [-0.36, -0.24], [-0.40, -0.14]],
    ],
    creases: [
      [[0.96, 0.22], [0.68, 0.22]], [[0.64, 0.18], [0.22, 0.14], [-0.28, -0.14], [-0.82, -0.26]], [[0.30, 0.50], [0.22, 0.14]], [[0.38, 0.04], [0.14, -0.22]],
    ],
  },
  whale: {
    sections: [
      [[0.74, 0.32], [0.98, 0.18], [0.92, -0.04], [0.62, -0.08], [0.46, 0.10], [0.52, 0.30], [0.74, 0.32]],
      [[0.50, 0.30], [0.14, 0.34], [0.04, 0.02], [0.34, -0.28], [0.44, -0.08], [0.50, 0.30]],
      [[0.12, 0.30], [-0.32, 0.12], [-0.48, -0.14], [-0.28, -0.26], [0.06, -0.02], [0.12, 0.30]],
      [[-0.44, -0.12], [-0.74, -0.20], [-1.0, -0.04], [-0.82, -0.28], [-0.96, -0.52], [-0.62, -0.34], [-0.40, -0.22], [-0.44, -0.12]],
    ],
    creases: [
      [[0.94, 0.08], [0.50, 0.14], [0.08, 0.14], [-0.38, -0.16], [-0.82, -0.26]], [[0.40, 0.02], [0.30, -0.24]], [[-0.14, 0.20], [-0.24, 0.04]],
    ],
  },
  owl: {
    sections: [
      [[0, 0.66], [0.22, 0.84], [0.18, 0.42], [0.24, 0.18], [0, 0.08], [-0.24, 0.18], [-0.18, 0.42], [-0.22, 0.84], [0, 0.66]],
      [[-0.22, 0.38], [-0.74, 0.68], [-1.0, 0.18], [-0.76, -0.22], [-0.24, -0.06], [-0.22, 0.38]],
      [[0.22, 0.38], [0.74, 0.68], [1.0, 0.18], [0.76, -0.22], [0.24, -0.06], [0.22, 0.38]],
      [[-0.20, 0.10], [0.20, 0.10], [0.24, -0.34], [0.32, -0.78], [0, -0.64], [-0.32, -0.78], [-0.24, -0.34], [-0.20, 0.10]],
    ],
    creases: [
      [[0, 0.62], [0, -0.60]], [[-0.22, 0.24], [-0.78, 0.20]], [[0.22, 0.24], [0.78, 0.20]], [[-0.12, -0.36], [-0.22, -0.72]], [[0.12, -0.36], [0.22, -0.72]],
    ],
  },
  turtle: {
    sections: [
      [[0, 0.92], [0.16, 0.68], [0.14, 0.44], [-0.14, 0.44], [-0.16, 0.68], [0, 0.92]],
      [[-0.18, 0.42], [-0.62, 0.60], [-0.98, 0.24], [-0.68, 0.04], [-0.36, 0.16], [-0.18, 0.42]],
      [[0.18, 0.42], [0.62, 0.60], [0.98, 0.24], [0.68, 0.04], [0.36, 0.16], [0.18, 0.42]],
      [[-0.32, 0.34], [0, 0.46], [0.32, 0.34], [0.34, -0.30], [0.48, -0.74], [0.18, -0.58], [0, -0.86], [-0.18, -0.58], [-0.48, -0.74], [-0.34, -0.30], [-0.32, 0.34]],
    ],
    creases: [
      [[0, 0.88], [0, -0.78]], [[-0.26, 0.18], [0.26, 0.18]], [[-0.28, -0.14], [0.28, -0.14]], [[-0.30, 0.30], [-0.88, 0.24]], [[0.30, 0.30], [0.88, 0.24]],
    ],
  },
  trex: {
    sections: [
      [[0.40, 0.82], [0.96, 0.72], [0.94, 0.46], [0.54, 0.42], [0.24, 0.48], [0.40, 0.82]],
      [[0.34, 0.50], [0.44, 0.18], [0.02, -0.04], [-0.22, 0.22], [0.12, 0.52], [0.34, 0.50]],
      [[0.02, -0.02], [0.18, -0.56], [-0.04, -0.84], [-0.18, -0.84], [-0.12, -0.44], [-0.26, -0.84], [-0.42, -0.84], [-0.28, -0.10], [0.02, -0.02]],
      [[-0.18, 0.20], [-0.54, 0.04], [-0.98, 0.12], [-0.72, -0.12], [-0.26, -0.14], [-0.18, 0.20]],
    ],
    creases: [
      [[0.92, 0.58], [0.48, 0.58]], [[0.38, 0.62], [0.04, 0.24], [-0.34, 0.02], [-0.86, 0.06]], [[0.06, -0.16], [-0.04, -0.76]], [[-0.18, -0.16], [-0.32, -0.76]],
    ],
  },
  wolf: {
    sections: [
      [[0.52, 0.52], [0.72, 0.78], [0.76, 0.44], [1.0, 0.28], [0.66, 0.14], [0.42, 0.28], [0.52, 0.52]],
      [[0.46, 0.32], [0.42, -0.22], [0.30, -0.74], [0.14, -0.74], [0.18, -0.18], [0.02, -0.02], [0.10, 0.34], [0.46, 0.32]],
      [[0.08, 0.32], [-0.34, 0.22], [-0.36, -0.22], [-0.24, -0.74], [-0.44, -0.74], [-0.50, -0.04], [0.04, 0.02], [0.08, 0.32]],
      [[-0.36, 0.20], [-0.74, 0.34], [-1.0, 0.16], [-0.78, -0.06], [-0.44, 0.04], [-0.36, 0.20]],
    ],
    creases: [
      [[0.94, 0.30], [0.56, 0.34], [0.18, 0.24], [-0.34, 0.14], [-0.88, 0.18]], [[0.34, 0.12], [0.22, -0.68]], [[-0.36, 0.08], [-0.34, -0.68]],
    ],
  },
  wolfPup: {
    fill: [
      [[0.62, 0.62], [0.74, 0.86], [0.80, 0.48], [1.0, 0.28], [0.68, 0.12], [0.46, 0.22], [0.44, -0.72], [0.24, -0.72], [0.24, -0.10], [-0.24, -0.10], [-0.22, -0.72], [-0.44, -0.72], [-0.48, 0.04], [-0.78, 0.34], [-1.0, 0.14], [-0.74, -0.04], [-0.38, 0.18], [0.38, 0.30], [0.62, 0.62]],
    ],
    creases: [
      [[0.94, 0.28], [0.48, 0.34], [0, 0.24], [-0.42, 0.16], [-0.88, 0.16]],
      [[0.36, 0.16], [0.34, -0.64]], [[-0.34, 0.12], [-0.32, -0.64]],
    ],
  },
};
