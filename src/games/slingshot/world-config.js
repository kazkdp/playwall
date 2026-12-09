// Pure layout & palette configuration for Slingshot Smash's hand-painted meadow world.
// No browser / three.js / Vite dependencies, so node:test checks the numbers directly.
//
// The world behind the wall (Beach Catch recipe, docs/DEPTH-WINDOW.md "Painted backdrop + 3D foreground"):
//   - a painted sky + hills cyclorama on a cylinder arc around the nominal eye (far, still),
//   - a real 3D meadow below the fortress that takes the painting's own colour far away (no seam),
//   - the sculpted stone arch (GLB) under the exact 1.50 m x 0.70 m physics deck.
// A world = an art pack (2 opaque images in assets/worlds/<pack>/) + a small colour grade.

export const FORTRESS_Z = -1.65;
export const DECK = Object.freeze({ w: 1.50, d: 0.70 });
/** The meadow lies this far below the deck top (the arch's height). */
export const GROUND_DROP = 0.88;

/** Nominal eye (wall-local) the painted arc is centred on; the 3D meadow samples the painting from here. */
export const EYE = Object.freeze({ x: 0, y: 0, z: 1.5 });

/**
 * Painted backdrop arc: radius R around EYE, horizontal half-angle hA (rad), vertical view angles
 * [v0, v1] (rad, 0 = eye level) mapped linearly onto the image's v. The painting's hill line
 * (horizonV) sits just under eye level, where the 3D meadow's far edge converges.
 */
export function paintingArc(horizonV = 0.28, aspect = 2048 / 1152) {
  const hA = 1.0;
  const span = (2 * hA / aspect) * 1.1; // 10% vertical stretch keeps the sky tall enough
  const horizonAngle = -0.025;
  const v0 = horizonAngle - horizonV * span;
  return Object.freeze({ R: 22, hA, v0, v1: v0 + span, horizonAngle });
}

/** Meadow mesh extent (wall-local): from just behind the glass to far behind the painting. */
export const MEADOW = Object.freeze({
  zNear: -0.05,
  zFar: -70,
  halfWidthNear: 5,
  widenPerMetre: 1.3,
  tile: 1.4,             // metres per grass texture repeat
  blendNear: 6,          // the painting's own colour takes over between these distances (m)
  blendFar: 21,
});

/**
 * Meadow height above the base level at (x, z), wall-local metres. Dead flat around the arch and the
 * landing area (so the flat physics floor matches what you see), then gentle rolling swells.
 */
export function meadowHeight(x, z) {
  const depth = -z;
  const ramp = Math.min(1, Math.max(0, (depth - 5) / 9));
  const k = ramp * ramp * (3 - 2 * ramp);
  const swell = Math.sin(x * 0.21 + 1.3) * 0.55 + Math.sin(x * 0.53 - z * 0.17) * 0.25 + Math.sin(z * 0.11 + x * 0.07) * 0.35;
  return k * swell * 0.6;
}

// Colour grades over the shared meadow art, one per campaign world (ids match levels.js WORLD_ORDER).
// grade multiplies the painting/meadow, lift adds a little light; sky = dome fallback colours (sRGB).
export const WORLD_DEFS = Object.freeze([
  {
    id: 'valley', name: 'Sky Meadow', pack: 'meadow',
    grade: 0xffffff, lift: 0x000000,
    sky: { zenith: 0x88bfd9, mid: 0xbcd6d6, fog: 0xf2edd8 },
    sunColor: 0xfff0cc, hemiSky: 0xb4d8ee, hemiGround: 0x8a9a52,
    particleColor: 0xfff2c4, particleMode: 'pollen', breezeFreq: 390,
  },
  {
    id: 'sunset', name: 'Golden Meadow', pack: 'meadow',
    grade: 0xffd9b0, lift: 0x140600,
    sky: { zenith: 0x8aa0c8, mid: 0xe8c8a8, fog: 0xf6d6b0 },
    sunColor: 0xffd496, hemiSky: 0xe0c0b0, hemiGround: 0x8a6a3a,
    particleColor: 0xffc070, particleMode: 'dust', breezeFreq: 340,
  },
  {
    id: 'twilight', name: 'Lantern Dusk', pack: 'meadow',
    grade: 0xb4b0e0, lift: 0x0a0414,
    sky: { zenith: 0x4c5a90, mid: 0x9a94c0, fog: 0xc8b4c4 },
    sunColor: 0xffd0a8, hemiSky: 0x9a9ad0, hemiGround: 0x4a4a42,
    particleColor: 0xffe074, particleMode: 'fireflies', breezeFreq: 300,
  },
  {
    id: 'alpine', name: 'Frost Morning', pack: 'meadow',
    grade: 0xe0eeff, lift: 0x0c1014,
    sky: { zenith: 0x7cb4e0, mid: 0xc8e0ec, fog: 0xeef4f6 },
    sunColor: 0xfff6e4, hemiSky: 0xb0d8f6, hemiGround: 0x7a8a7a,
    particleColor: 0xf4fbff, particleMode: 'snow', breezeFreq: 480,
  },
  {
    id: 'citadel', name: 'Cloud Citadel', pack: 'meadow',
    grade: 0xfff6ea, lift: 0x0c0a04,
    sky: { zenith: 0x90c4e0, mid: 0xc8dcdc, fog: 0xf6f0dc },
    sunColor: 0xfff2c6, hemiSky: 0xb0d4f4, hemiGround: 0x8b9068,
    particleColor: 0xffe68a, particleMode: 'stardust', breezeFreq: 430,
  },
]);

export const VALID_PARTICLE_STYLES = Object.freeze(['pollen', 'dust', 'fireflies', 'snow', 'stardust']);

export function getWorldDef(worldId) {
  return WORLD_DEFS.find(w => w.id === worldId) ?? WORLD_DEFS[0];
}

function hexIntToCss(hex) {
  return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
}

/** Theme the rest of the game reads (trail haze colour, landing sound, particles). */
export function worldTheme(def) {
  const d = def ?? WORLD_DEFS[0];
  return Object.freeze({
    fogColor: hexIntToCss(d.sky.fog),
    ambientTint: hexIntToCss(d.hemiSky),
    particleStyle: VALID_PARTICLE_STYLES.includes(d.particleMode) ? d.particleMode : 'pollen',
    gorgeAudio: 'echo', // things now thud into the meadow: the rocky thump, never a water splash
  });
}

/**
 * Fit the stone arch model to the deck. bounds = { min:{x,y,z}, max:{x,y,z} } of the raw model,
 * topHalf = { x, z, cx, cz } half-extents and centre of its flat top (vertices near max.y).
 * The flat top is scaled to exactly the deck footprint, the height to exactly GROUND_DROP, and the
 * model is placed so its top is flush with deckY over the fortress centre and its feet stand on the meadow.
 */
export function fitArch(bounds, topHalf, deckY, fortressZ = FORTRESS_Z) {
  const h = Math.max(1e-6, bounds.max.y - bounds.min.y);
  const sx = (DECK.w / 2) / Math.max(1e-6, topHalf.x);
  const sz = (DECK.d / 2) / Math.max(1e-6, topHalf.z);
  const sy = GROUND_DROP / h;
  const cx = topHalf.cx ?? (bounds.min.x + bounds.max.x) / 2;
  const cz = topHalf.cz ?? (bounds.min.z + bounds.max.z) / 2;
  return Object.freeze({
    sx, sy, sz,
    px: -cx * sx,
    py: deckY - bounds.max.y * sy,
    pz: fortressZ - cz * sz,
  });
}

/** Flat-top half extents and centre from a flat xyz array (vertices within tol of the top). */
export function measureFlatTop(positions, tol = 0.01) {
  let maxY = -Infinity;
  for (let i = 1; i < positions.length; i += 3) maxY = Math.max(maxY, positions[i]);
  let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i + 1] < maxY - tol) continue;
    x0 = Math.min(x0, positions[i]); x1 = Math.max(x1, positions[i]);
    z0 = Math.min(z0, positions[i + 2]); z1 = Math.max(z1, positions[i + 2]);
  }
  return { x: (x1 - x0) / 2, z: (z1 - z0) / 2, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
}
