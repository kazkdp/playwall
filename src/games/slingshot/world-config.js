// Pure layout & palette configuration for Slingshot Smash's 3D floating-island sky world.
// No browser / three.js / Vite dependencies, so node:test checks the numbers directly.
//
// The world behind the wall is all real 3D (no painted images):
//   - a sky dome (gradient + sun disc) far behind everything,
//   - chunky low-poly clouds in two depth bands (high sky, and the abyss below the island),
//   - a few small floating islets in the far outer thirds,
//   - the floating bastion island the fortress stands on (deck = exact 1.50 m x 0.70 m physics collider).
// Each world is a code-only palette preset; the world ids match levels.js WORLD_ORDER.

export const FORTRESS_Z = -1.65;
export const DECK = Object.freeze({ w: 1.50, d: 0.70 });

export const SKY_LAYOUT = Object.freeze({
  domeRadius: 28,
  // Assumed viewer distance in front of the wall, used to keep far props out of the aiming lane.
  eyeZ: 1.5,
  upperClouds: 8,
  lowerClouds: 6,
  islets: 5,
  upperZ: [-12, -22],
  lowerZ: [-6, -17],
  lowerDrop: [1.7, 3.6], // metres below the deck
  isletZ: [-13, -21],
  islandDepth: 1.0,       // rock mass below the deck top
});

export const VALID_PARTICLE_STYLES = Object.freeze(['pollen', 'dust', 'embers', 'snow', 'stardust']);
export const VALID_GORGE_AUDIO = Object.freeze(['splash', 'echo']);

// Colours are sRGB hex ints. sky: zenith / mid (behind the fortress) / fog (horizon haze + chasm mist).
// cloud: under / mid / top. rock: dark / light / cap (grass, snow, sand...). sunDir is wall-local
// (x right, y up, z out of the wall), so a negative z puts the sun behind the wall.
export const WORLD_DEFS = Object.freeze([
  {
    id: 'valley',
    name: 'Sky Meadow',
    sky: { zenith: 0x2f86e0, mid: 0xa6d8f6, fog: 0xe4f1f6 },
    sun: { dir: [0.34, 0.30, -0.89], color: 0xfff3d2, size: 1.0 },
    cloud: { under: 0xb9cde3, mid: 0xf3f6f8, top: 0xfff8e6 },
    rock: { dark: 0x9c8a72, light: 0xe2d4b6, cap: 0x5cbf4a },
    sunColor: 0xfff0cc,
    hemiSky: 0xa8d4f6,
    hemiGround: 0x7d8c5a,
    particleColor: 0xfff4cf,
    particleMode: 'pollen',
    gorgeAudio: 'echo',
    breezeFreq: 390,
  },
  {
    id: 'sunset',
    name: 'Golden Canyon',
    sky: { zenith: 0x4a3a8c, mid: 0xffc98a, fog: 0xf6c9a4 },
    sun: { dir: [-0.38, 0.16, -0.91], color: 0xffd08a, size: 1.35 },
    cloud: { under: 0xb68aa4, mid: 0xf8c8a8, top: 0xffe6c2 },
    rock: { dark: 0x8a4e34, light: 0xd99a66, cap: 0xe0a64a },
    sunColor: 0xffd496,
    hemiSky: 0xd4b0d0,
    hemiGround: 0x8a5a3a,
    particleColor: 0xffc070,
    particleMode: 'dust',
    gorgeAudio: 'echo',
    breezeFreq: 340,
  },
  {
    id: 'twilight',
    name: 'Ember Caldera',
    sky: { zenith: 0x2e2458, mid: 0xe8889a, fog: 0xc98a96 },
    sun: { dir: [0.40, 0.12, -0.91], color: 0xffb27a, size: 1.5 },
    cloud: { under: 0x7a5a78, mid: 0xb7a0b4, top: 0xf2b8a2 },
    rock: { dark: 0x3a3440, light: 0x6c6070, cap: 0xd2643c },
    sunColor: 0xffc49a,
    hemiSky: 0x9a88c8,
    hemiGround: 0x4a3236,
    particleColor: 0xff9a4a,
    particleMode: 'embers',
    gorgeAudio: 'echo',
    breezeFreq: 300,
  },
  {
    id: 'alpine',
    name: 'Frozen Peaks',
    sky: { zenith: 0x2e6cc4, mid: 0xb4e6f6, fog: 0xe6f4fa },
    sun: { dir: [0.30, 0.36, -0.88], color: 0xfffaf0, size: 0.9 },
    cloud: { under: 0xb4c8de, mid: 0xf2f8fc, top: 0xffffff },
    rock: { dark: 0x4a5a74, light: 0x94a6bc, cap: 0xf4f8fc },
    sunColor: 0xfff6e4,
    hemiSky: 0xa4d6fa,
    hemiGround: 0x6b8492,
    particleColor: 0xf4fbff,
    particleMode: 'snow',
    gorgeAudio: 'echo',
    breezeFreq: 480,
  },
  {
    id: 'citadel',
    name: 'Cloud Citadel',
    sky: { zenith: 0x3a7ad8, mid: 0xbcdffc, fog: 0xf2f0ea },
    sun: { dir: [-0.30, 0.34, -0.89], color: 0xfff0c0, size: 1.1 },
    cloud: { under: 0xc4cce6, mid: 0xf8f8fa, top: 0xfff4da },
    rock: { dark: 0x8e8070, light: 0xf0e6d2, cap: 0x88d06a },
    sunColor: 0xfff2c6,
    hemiSky: 0xa0ccf8,
    hemiGround: 0x8b9068,
    particleColor: 0xffe68a,
    particleMode: 'stardust',
    gorgeAudio: 'echo',
    breezeFreq: 430,
  },
]);

export function getWorldDef(worldId) {
  return WORLD_DEFS.find(w => w.id === worldId) ?? WORLD_DEFS[0];
}

function hexIntToCss(hex) {
  return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
}

/** Theme the rest of the game reads (trail haze colour, gorge sound, particles). */
export function worldTheme(def) {
  const d = def ?? WORLD_DEFS[0];
  return Object.freeze({
    fogColor: hexIntToCss(d.sky.fog),
    ambientTint: hexIntToCss(d.hemiSky),
    particleStyle: VALID_PARTICLE_STYLES.includes(d.particleMode) ? d.particleMode : 'pollen',
    gorgeAudio: VALID_GORGE_AUDIO.includes(d.gorgeAudio) ? d.gorgeAudio : 'echo',
  });
}

// Deterministic PRNG so layouts are identical every run (and testable).
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Half-width of the aiming lane at depth z: the fortress (|x| <= 0.85 at z = -1.65) projected
 * from a viewer at eyeZ. Far props stay outside this so they never sit behind the towers.
 */
export function laneHalfWidth(z, eyeZ = SKY_LAYOUT.eyeZ) {
  return 0.85 * (eyeZ - z) / (eyeZ - FORTRESS_Z);
}

/** Half-width of the world visible through a PW-wide window at depth z (viewer straight in front). */
export function viewHalfWidth(z, PW, eyeZ = SKY_LAYOUT.eyeZ) {
  return (PW * 0.5) * (eyeZ - z) / eyeZ;
}

/**
 * Cloud placements: { band: 'upper'|'lower', x, y, z, scale, speed, phase }.
 * Upper band sits high or wide of the towers; lower band drifts in the abyss under the island.
 */
export function computeCloudLayout(PW, PH, deckY) {
  const r = rng(7331);
  const out = [];
  const L = SKY_LAYOUT;
  for (let i = 0; i < L.upperClouds; i++) {
    const z = L.upperZ[0] + (L.upperZ[1] - L.upperZ[0]) * ((i + r() * 0.8) / L.upperClouds);
    const side = i % 2 === 0 ? -1 : 1;
    const lane = laneHalfWidth(z);
    const view = Math.max(lane * 1.6, viewHalfWidth(z, PW));
    const high = i % 3 === 2; // every third cloud floats high over the middle
    const x = high ? (r() - 0.5) * lane * 1.4 : side * (lane * 1.15 + r() * (view - lane * 0.9));
    const y = high
      ? deckY + 2.6 + (-z) * 0.16 + r() * 1.2
      : deckY + 0.9 + r() * (1.0 + (-z) * 0.12);
    out.push({ band: 'upper', x, y, z, scale: 1.6 + r() * 1.4, speed: 0.10 + r() * 0.10, phase: r() * 100 });
  }
  for (let i = 0; i < L.lowerClouds; i++) {
    const z = L.lowerZ[0] + (L.lowerZ[1] - L.lowerZ[0]) * ((i + r() * 0.8) / L.lowerClouds);
    const drop = L.lowerDrop[0] + (L.lowerDrop[1] - L.lowerDrop[0]) * r() + (-z - 6) * 0.08;
    const view = viewHalfWidth(z, PW);
    const x = (r() * 2 - 1) * view * 0.8;
    out.push({ band: 'lower', x, y: deckY - drop, z, scale: 1.3 + r() * 1.3, speed: 0.06 + r() * 0.08, phase: r() * 100 });
  }
  return out;
}

/** Islet placements, tucked into the outer thirds far behind the fortress. */
export function computeIsletLayout(PW, PH, deckY) {
  const r = rng(4242);
  const out = [];
  const L = SKY_LAYOUT;
  for (let i = 0; i < L.islets; i++) {
    const z = L.isletZ[0] + (L.isletZ[1] - L.isletZ[0]) * (i / Math.max(1, L.islets - 1));
    const side = i % 2 === 0 ? -1 : 1;
    const lane = laneHalfWidth(z);
    const x = side * (lane * 1.3 + 0.6 + r() * Math.max(1, viewHalfWidth(z, PW) - lane * 1.3));
    const y = deckY - 1.2 + r() * 2.4;
    out.push({ x, y, z, scale: 0.9 + r() * 0.9, spin: r() * Math.PI * 2, phase: r() * 10, bob: 0.08 + r() * 0.08 });
  }
  return out;
}

/**
 * Island underside profile: rings from the deck down to the tip. inset = how far the ring sits
 * inside (negative = outside) the deck rectangle; y is relative to the deck top.
 */
export function islandProfile(depth = SKY_LAYOUT.islandDepth) {
  return Object.freeze([
    { y: -0.03, inset: 0.0, tone: 1.0, p: 10 },               // meets the deck slab's side
    { y: -0.06, inset: -0.045, tone: 1.0, p: 8 },             // grass lip, overhangs a little
    { y: -0.14, inset: -0.03, tone: 0.62, p: 8, drip: true }, // ragged bottom of the grass skirt
    { y: -0.18, inset: 0.0, tone: 0.62, p: 6 },
    { y: -depth * 0.36, inset: 0.12, tone: 0.48, p: 4 },
    { y: -depth * 0.62, inset: 0.30, tone: 0.32, p: 2.6 },
    { y: -depth * 0.86, inset: 0.50, tone: 0.18, p: 2.4 },
  ]);
}

/**
 * Faceted floating rock (used for the bastion island and the distant islets).
 * rings: [{ y, inset, tone }] from the top down; tip below the last ring.
 * Each band of faces takes the tone of its upper ring (crisp grass / rock bands),
 * with a little per-face strata jitter and darker crevices under the lip and towards the tip.
 * Returns { pos, tone, ao } flat arrays (per vertex).
 */
export function buildRockMass({ hx, hz, rings, tipY, sides = 22, top = null, seed = 1 }) {
  const pos = [];
  const tone = [];
  const ao = [];
  const ringPts = rings.map((ring, ri) => {
    const pts = [];
    const p = ring.p ?? (ri < 2 ? 8 : (ri < 3 ? 5 : 2.6)); // boxy near the deck, rounder below
    const a = Math.max(0.06, hx - ring.inset);
    const b = Math.max(0.05, hz - ring.inset * 0.55);
    for (let k = 0; k < sides; k++) {
      const th = (k / sides) * Math.PI * 2;
      const c = Math.cos(th); const s = Math.sin(th);
      const jit = ring.tone >= 0.9 || ring.drip ? 1 : 1 + 0.07 * Math.sin(k * 2.9 + ri * 4.1 + seed * 1.7);
      const dripY = ring.drip ? 0.025 * Math.sin(k * 2.2 + seed) : 0; // ragged grass skirt edge
      pts.push([
        a * Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * jit,
        ring.y + dripY,
        b * Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * jit,
      ]);
    }
    return pts;
  });
  const push = (v, t, o) => { pos.push(v[0], v[1], v[2]); tone.push(t); ao.push(o); };
  const nR = rings.length;
  for (let ri = 0; ri < nR - 1; ri++) {
    const A = ringPts[ri]; const B = ringPts[ri + 1];
    const depthAo = 1 - 0.28 * (ri / (nR - 1));
    const lipAo = rings[ri].tone >= 0.9 || rings[ri - 1]?.tone < 0.9 ? 1 : 0.8; // crevice right under the lip
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      const jitter = rings[ri].tone >= 0.9 ? 0 : 0.07 * Math.sin(k * 5.3 + ri * 2.1 + seed);
      const t = Math.min(1, Math.max(0, rings[ri].tone + jitter));
      const o = depthAo * lipAo;
      // winding: outward facing (seen from outside)
      push(A[k], t, o); push(B[k], t, o); push(A[k2], t, o);
      push(A[k2], t, o); push(B[k], t, o); push(B[k2], t, o);
    }
  }
  // tip cone
  const last = ringPts[nR - 1];
  const tip = [0.04 * Math.sin(seed), tipY, 0.03 * Math.cos(seed)];
  for (let k = 0; k < sides; k++) {
    const k2 = (k + 1) % sides;
    const t = Math.max(0, rings[nR - 1].tone - 0.08 + 0.06 * Math.sin(k * 3.7 + seed));
    push(last[k], t, 0.66); push(tip, t, 0.66); push(last[k2], t, 0.66);
  }
  // optional flat top cap (islets): fan over ring 0
  if (top) {
    const R = ringPts[0];
    const c = [0, top.y, 0];
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      push(c, top.tone, 1); push(R[k], top.tone, 1); push(R[k2], top.tone, 1);
    }
  }
  // Fix winding so faces point outwards (three's computeVertexNormals uses CCW).
  // Rings run CCW seen from above (+y); A(top)->B(bottom)->A(next) is CW from outside, so swap.
  for (let i = 0; i < pos.length; i += 9) {
    for (let c = 0; c < 3; c++) {
      const t1 = pos[i + 3 + c]; pos[i + 3 + c] = pos[i + 6 + c]; pos[i + 6 + c] = t1;
    }
  }
  for (let i = 0; i < tone.length; i += 3) {
    let t1 = tone[i + 1]; tone[i + 1] = tone[i + 2]; tone[i + 2] = t1;
    t1 = ao[i + 1]; ao[i + 1] = ao[i + 2]; ao[i + 2] = t1;
  }
  return { pos, tone, ao };
}
