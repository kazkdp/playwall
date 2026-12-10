// Pure layout & palette configuration for Slingshot Smash's world behind the wall.
// No browser / three.js / Vite dependencies, so node:test checks the numbers directly.
//
// The world (Kas 2026-12-10 evening): no painted art at all. The fort stands on a procedural floating
// sky-plinth (plinth.js) in a deep Ghibli night: a night dome with moon, clouds and milky way, a star
// field in real depth, glowing mist and moonlit cloud puffs at many depths (above and below the fort) and a few far floating islands (sky-world.js).
// A world = a night palette (WORLD_DEFS), one per fort.

export const FORTRESS_Z = -1.65;
export const DECK = Object.freeze({ w: 1.50, d: 0.70 });
/** The fortress deck sits this far under the sling's rest height, so shots go straight or slightly up. */
export const SLING_TO_DECK = 0.14;
/** A typical fortress height kept inside the window from the eye. */
export const TOWER_VIEW = 0.7; // tallest Fort Kit fort (spire tips ~0.69 m) stays inside the window
/** How far below the deck something that fell off is gone for good (counted as broken). */
export const VOID_DROP = 1.8;
/** Default eye (wall-local) used when the head isn't known yet. */
export const EYE = Object.freeze({ x: 0, y: 0.2, z: 1.0 });

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Where everything sits for this player (wall-local metres, fixed when the game opens):
 *   deckY  = just under the sling's rest height (sling - 0.14), capped so a typical tower stays in the window,
 *   voidY  = below this, a fallen block / shot is gone (deckY - VOID_DROP),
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
  const win = Object.freeze({
    h: Math.atan((PW * 0.5) / ez),
    top: Math.atan((PH * 0.5 - ey) / ez),
    bot: Math.atan((-PH * 0.5 - ey) / ez),
  });
  return Object.freeze({
    deckY, voidY, win,
    eye: Object.freeze({ x: 0, y: ey, z: ez }),
  });
}

// Night palettes, one per campaign world (ids match levels.js WORLD_ORDER). sky = dome / cloud / sea colours
// (moonU = -1..1 across the window as the player sees it, moonV = 0..1 up it; mist = the glowing void and cloud puffs), key = moonlight on the fort, hemi = sky fill.
export const WORLD_DEFS = Object.freeze([
  {
    id: 'valley', name: 'Blue Moon Night',
    sky: {
      zenith: 0x050a22, mid: 0x14275a, horizon: 0x5a6ea8, abyss: 0x080c20, cloudLit: 0x9fb2e0, cloudDark: 0x2a3462,
      band: 0x8a86d8, moon: 0xfff2d6, moonU: -0.7, moonV: 0.8, mistLit: 0xa6b6e2, mistDark: 0x2c3868, aurora: 0,
    },
    keyColor: 0xe8ecff, keyIntensity: 1.45, hemiSky: 0x8a9ad8, hemiGround: 0x3a3a52, hemiIntensity: 0.95,
    particleColor: 0xffd27a, particleMode: 'fireflies', breezeFreq: 360,
  },
  {
    id: 'sunset', name: 'Ember Dusk',
    sky: {
      zenith: 0x0a0a26, mid: 0x3a2456, horizon: 0xd88a6a, abyss: 0x140c22, cloudLit: 0xf2b894, cloudDark: 0x4a2c52,
      band: 0xb08ad0, moon: 0xffe2b4, moonU: 0.68, moonV: 0.8, mistLit: 0xf0b49a, mistDark: 0x46305a, aurora: 0,
    },
    keyColor: 0xffe4cc, keyIntensity: 1.5, hemiSky: 0xb898c8, hemiGround: 0x4a3444, hemiIntensity: 0.95,
    particleColor: 0xffb86a, particleMode: 'fireflies', breezeFreq: 320,
  },
  {
    id: 'twilight', name: 'Lantern Night',
    sky: {
      zenith: 0x04051a, mid: 0x1c1842, horizon: 0x6a4e86, abyss: 0x06061a, cloudLit: 0xb49ad6, cloudDark: 0x2a2250,
      band: 0x9c84e0, moon: 0xffe9bc, moonU: -0.62, moonV: 0.8, mistLit: 0xa898d0, mistDark: 0x272250, aurora: 0,
    },
    keyColor: 0xf0e6ff, keyIntensity: 1.35, hemiSky: 0x8a80c8, hemiGround: 0x30283e, hemiIntensity: 0.9,
    particleColor: 0xffe07a, particleMode: 'fireflies', breezeFreq: 300,
  },
  {
    id: 'alpine', name: 'Aurora Frost',
    sky: {
      zenith: 0x031222, mid: 0x0d3150, horizon: 0x4a90a6, abyss: 0x04101e, cloudLit: 0xc2e4f2, cloudDark: 0x23465e,
      band: 0x80c0e0, moon: 0xf4fbff, moonU: 0.72, moonV: 0.8, mistLit: 0xc4e2f0, mistDark: 0x264a64, aurora: 1,
    },
    keyColor: 0xe6f6ff, keyIntensity: 1.45, hemiSky: 0x88c0dc, hemiGround: 0x2e3e4a, hemiIntensity: 0.95,
    particleColor: 0xc8fff0, particleMode: 'fireflies', breezeFreq: 460,
  },
  {
    id: 'citadel', name: 'Starlit Citadel',
    sky: {
      zenith: 0x06081e, mid: 0x20306c, horizon: 0x8c7cbc, abyss: 0x0a0a22, cloudLit: 0xccc2f2, cloudDark: 0x34307a,
      band: 0xb4a0ff, moon: 0xffe6a0, moonU: -0.75, moonV: 0.8, mistLit: 0xc8c0f0, mistDark: 0x342e6c, aurora: 0.35,
    },
    keyColor: 0xfff0dc, keyIntensity: 1.5, hemiSky: 0x9a94d8, hemiGround: 0x3a3450, hemiIntensity: 0.95,
    particleColor: 0xffe68a, particleMode: 'fireflies', breezeFreq: 420,
  },
]);

export const VALID_PARTICLE_STYLES = Object.freeze(['fireflies']);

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
    particleStyle: 'fireflies',
    gorgeAudio: 'echo', // things tumble away into the misty void: a distant echo
  });
}
