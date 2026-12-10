// Pure layout & palette configuration for Slingshot Smash's world behind the wall.
// No browser / three.js / Vite dependencies, so node:test checks the numbers directly.
//
// The world (Kas 2026-12-10 21:51: "we don't want a void", a simple, elegant Studio Ghibli background
// with a floor): the fort stands on a procedural floating sky-plinth (plinth.js) high above a
// patchwork countryside (real 3D ground far below, true horizon at eye level), with soft cumulus
// clouds at many depths, a sun (or a dusk moon), far floating islets and rolling hills (sky-world.js).
// A world = a palette (WORLD_DEFS), one per fort.

export const FORTRESS_Z = -1.65;
export const DECK = Object.freeze({ w: 1.30, d: 0.60 }); // 1.50 x 0.70 before the 14% shrink
/** The fortress deck sits this far under the sling's rest height, so shots go straight or slightly up. */
export const SLING_TO_DECK = 0.14;
/** A typical fortress height kept inside the window from the eye. */
export const TOWER_VIEW = 0.62; // tallest fort (~0.6 m) stays inside the window
/** How far below the deck something that fell off is gone for good (counted as broken). */
export const VOID_DROP = 1.8;
/** The countryside floor lies this far under the deck (real geometry: stereo depth, horizon at eye level). */
export const GROUND_DROP = 9;
/** Default eye (wall-local) used when the head isn't known yet. */
export const EYE = Object.freeze({ x: 0, y: 0.2, z: 1.0 });

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Where everything sits for this player (wall-local metres, fixed when the game opens):
 *   deckY  = just under the sling's rest height (sling - 0.14), capped so a typical tower stays in the window,
 *   voidY  = below this, a fallen block / shot is gone (deckY - VOID_DROP),
 *   groundY = the countryside far below (deckY - GROUND_DROP),
 *   eye    = the world's centre (the real head when known),
 *   win    = the window as the player sees it (half-width, top and bottom angles).
 */
export function frameWorld({ PH, PW = PH * 1.6, slingY = null, eyeY = null, eyeZ = null }) {
  const sY = Number.isFinite(slingY) ? slingY : -PH * 0.14;
  const ey = Number.isFinite(eyeY) ? eyeY : sY + 0.34;
  const ez = clamp(Number.isFinite(eyeZ) ? eyeZ : EYE.z, 0.45, 2.2);
  // keep a typical tower (TOWER_VIEW tall) inside the window's top edge as seen from the eye,
  // but never put the deck lower than -0.42 PH
  const topVisible = ey + (PH * 0.5 - 0.04 - ey) * (ez - FORTRESS_Z) / ez;
  const cap = Math.max(-PH * 0.42, Math.min(PH * 0.5 - 0.12, topVisible - TOWER_VIEW));
  const deckY = Math.min(sY - SLING_TO_DECK, cap);
  const voidY = deckY - VOID_DROP;
  const groundY = deckY - GROUND_DROP;
  const win = Object.freeze({
    h: Math.atan((PW * 0.5) / ez),
    top: Math.atan((PH * 0.5 - ey) / ez),
    bot: Math.atan((-PH * 0.5 - ey) / ez),
  });
  return Object.freeze({
    deckY, voidY, groundY, win,
    eye: Object.freeze({ x: 0, y: ey, z: ez }),
  });
}

// Ghibli palettes, one per campaign world (ids match levels.js WORLD_ORDER).
// sky: dome colours; sun = sun (or dusk moon) colour, sunU = -1..1 across the window, sunV = 0..1 up the sky
// band above the horizon; stars = how much of the star field shows (dusk); clouds / mist = cumulus colours.
// ground: three field colours of the patchwork, the hedge/tree colour, lights = village windows at dusk.
// key = sunlight on the fort, hemi = sky fill.
export const WORLD_DEFS = Object.freeze([
  {
    id: 'valley', name: 'Sky Meadow',
    sky: {
      zenith: 0x2f6fc4, mid: 0x74abe2, horizon: 0xdbe9ee, cloudLit: 0xffffff, cloudDark: 0xa6b9d6,
      sun: 0xfff3d6, sunU: -0.7, sunV: 0.7, stars: 0, mistLit: 0xffffff, mistDark: 0xb2c4de,
    },
    ground: { a: 0x7cb25a, b: 0xa6c766, c: 0xd6be6e, hedge: 0x3d6a3a, lights: 0 },
    keyColor: 0xfff1d8, keyIntensity: 1.7, hemiSky: 0xa8ccf0, hemiGround: 0x6a7a4a, hemiIntensity: 1.05,
    particleColor: 0xfff6dc, particleMode: 'pollen', breezeFreq: 360,
  },
  {
    id: 'sunset', name: 'Golden Afternoon',
    sky: {
      zenith: 0x3a68b6, mid: 0x8db2da, horizon: 0xf3d3a2, cloudLit: 0xfff0d6, cloudDark: 0xc4a6a6,
      sun: 0xffe0a0, sunU: 0.68, sunV: 0.45, stars: 0, mistLit: 0xfff0dc, mistDark: 0xcdb2b0,
    },
    ground: { a: 0x8ab050, b: 0xc6b85e, c: 0xe2ae56, hedge: 0x48602f, lights: 0 },
    keyColor: 0xffe2b4, keyIntensity: 1.75, hemiSky: 0xc8c0d8, hemiGround: 0x7a6a44, hemiIntensity: 1.0,
    particleColor: 0xffeccc, particleMode: 'pollen', breezeFreq: 320,
  },
  {
    id: 'twilight', name: 'Lantern Dusk',
    sky: {
      zenith: 0x1b2152, mid: 0x4a4a88, horizon: 0xeea082, cloudLit: 0xffc6a6, cloudDark: 0x6a5a8a,
      sun: 0xfff0d0, sunU: -0.62, sunV: 0.75, stars: 0.7, mistLit: 0xf2b8a6, mistDark: 0x5a4c7a,
    },
    ground: { a: 0x3a5442, b: 0x4c6048, c: 0x5e5a42, hedge: 0x22322a, lights: 1 },
    keyColor: 0xffd8b8, keyIntensity: 1.4, hemiSky: 0x8a84c8, hemiGround: 0x3a3440, hemiIntensity: 0.95,
    particleColor: 0xffe07a, particleMode: 'fireflies', breezeFreq: 300,
  },
  {
    id: 'alpine', name: 'Frost Morning',
    sky: {
      zenith: 0x3a78c8, mid: 0x9cc4ea, horizon: 0xe8f2f8, cloudLit: 0xffffff, cloudDark: 0xaec4dc,
      sun: 0xfffaf0, sunU: 0.72, sunV: 0.65, stars: 0, mistLit: 0xffffff, mistDark: 0xbcd0e4,
    },
    ground: { a: 0xeef4fa, b: 0xd6e4f0, c: 0xc2d6e6, hedge: 0x4e6e7e, lights: 0 },
    keyColor: 0xf4f8ff, keyIntensity: 1.7, hemiSky: 0xb4d4f0, hemiGround: 0x8a98a8, hemiIntensity: 1.05,
    particleColor: 0xffffff, particleMode: 'pollen', breezeFreq: 460,
  },
  {
    id: 'citadel', name: 'Cloud Citadel',
    sky: {
      zenith: 0x2a62c0, mid: 0x7aaee6, horizon: 0xe2edf0, cloudLit: 0xffffff, cloudDark: 0x9eb4d6,
      sun: 0xfff6dc, sunU: -0.75, sunV: 0.85, stars: 0, mistLit: 0xffffff, mistDark: 0xaabedc,
    },
    ground: { a: 0x6aa85a, b: 0x94c070, c: 0xbcd080, hedge: 0x386438, lights: 0 },
    keyColor: 0xfff4de, keyIntensity: 1.7, hemiSky: 0xa4c8f0, hemiGround: 0x627a4a, hemiIntensity: 1.05,
    particleColor: 0xfff6dc, particleMode: 'pollen', breezeFreq: 420,
  },
]);

export const VALID_PARTICLE_STYLES = Object.freeze(['fireflies', 'pollen']);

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
    fogColor: hexIntToCss(d.sky.mistDark),
    ambientTint: hexIntToCss(d.hemiSky),
    particleStyle: d.particleMode,
    gorgeAudio: 'echo', // things tumble away into the clouds far below: a distant echo
  });
}
