// Pure layout & palette configuration for Slingshot Smash's world behind the wall.
// No browser / three.js / Vite dependencies, so node:test checks the numbers directly.
//
// The world (Kas 2026-12-10, after the meadow / arch / 360 rounds):
//   - FAR art only: a painted sky (L0) and painted far mountains with misty valley below (L1), on two
//     open cylinder arcs around the eye, fitted to the window like Beach Catch (mountains keep their size),
//     mirrored past the picture's sides so leaning never finds an edge. Nothing near is painted
//     (painted trees / foreground looked flat in the headset).
//   - The fortress stands on a FLOATING platform (one of 3 GLBs, 1.50 x 0.70 m flat top at y = 0) in
//     mid-air: no ground, no knoll, no arch. Things that fall off tumble into the misty void and are gone.
// A world = an art pack (assets/worlds/<pack>/) + a small colour grade.

export const FORTRESS_Z = -1.65;
export const DECK = Object.freeze({ w: 1.50, d: 0.70 });
/** The fortress deck sits this far under the sling's rest height, so shots go straight or slightly up. */
export const SLING_TO_DECK = 0.14;
/** A typical fortress height kept inside the window from the eye. */
export const TOWER_VIEW = 0.7; // tallest Fort Kit fort (spire tips ~0.69 m) stays inside the window
/** How far below the deck something that fell off is gone for good (counted as broken). */
export const VOID_DROP = 1.8;
/** Painted horizon (the mountains' misty feet) target: this fraction of the window's height from its bottom. */
export const HORIZON = Object.freeze({ target: 0.44, steepest: -0.30, flattest: -0.02 });

/** Default eye (wall-local) used when the head isn't known yet. */
export const EYE = Object.freeze({ x: 0, y: 0.2, z: 1.0 });

/**
 * Floating platforms (assets/platforms/<file>.glb). Each model is authored at real size: flat top exactly
 * DECK (1.50 x 0.70 m) at y = 0, centred on x/z, the rock / timber hanging below (depth = how far).
 * Level n uses PLATFORMS[n % 3], so the first three levels show all three (Kas asked, to test them).
 */
export const PLATFORMS = Object.freeze([
  Object.freeze({ id: 'basalt', file: 'platform_basalt', depth: 0.482 }),
  Object.freeze({ id: 'timber_fort', file: 'platform_timber_fort', depth: 0.606 }),
  Object.freeze({ id: 'mossy_islet', file: 'platform_mossy_islet', depth: 0.818 }),
]);
export function platformForLevel(levelIndex) {
  const i = Number.isFinite(levelIndex) ? Math.max(0, Math.floor(levelIndex)) : 0;
  return PLATFORMS[i % PLATFORMS.length];
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Where everything sits for this player (wall-local metres, fixed when the game opens):
 *   deckY  = just under the sling's rest height (sling - 0.14), capped so a typical tower stays in the window,
 *   voidY  = below this, a fallen block / shot is gone (deckY - VOID_DROP),
 *   eye    = the painting's centre (the real head when known),
 *   horizonAngle = view angle of the painted horizon, aimed at HORIZON.target of the window,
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
  const targetY = -PH * 0.5 + HORIZON.target * PH;
  const horizonAngle = clamp(Math.atan2(targetY - ey, ez), HORIZON.steepest, HORIZON.flattest);
  const windowHorizon = (ey + ez * Math.tan(horizonAngle) + PH * 0.5) / PH;
  const win = Object.freeze({
    h: Math.atan((PW * 0.5) / ez),
    top: Math.atan((PH * 0.5 - ey) / ez),
    bot: Math.atan((-PH * 0.5 - ey) / ez),
  });
  return Object.freeze({
    deckY, voidY, horizonAngle, windowHorizon, win,
    eye: Object.freeze({ x: 0, y: ey, z: ez }),
  });
}

/**
 * Painted backdrop: 16:9 layers on open cylinder arcs centred on the eye, FITTED TO THE WINDOW as the
 * player sees it (Beach Catch recipe; a wide panorama arc shrank the mountains). Both layers share one
 * framing: the horizon row (the mountains' misty feet) sits horizonV up from the bottom of the picture
 * and is placed at horizonAngle. Past the picture's left/right edges the art is MIRRORED (`mirror` x the
 * fitted width in total) so leaning sideways never finds an edge; below its bottom the bottom row (mist)
 * continues. Radii differ (sky farthest) so the layers slide a little when you lean.
 * To swap the art: replace these files in assets/worlds/<pack>/ (same names, same 16:9 framing).
 */
export const LAYERS = Object.freeze([
  Object.freeze({ id: 'sky', file: 'L0_sky', R: 20, mirror: 2.2, alpha: false }),
  Object.freeze({ id: 'mountains', file: 'L1_mountains', R: 15.5, mirror: 2.2, alpha: true }),
]);
export const LAYER_ASPECT = 2048 / 1152;
/** Row of the mountains' misty feet in L1_mountains (about row 740 of 1152 from the top). */
export const LAYER_HORIZON_V = 0.36;

/**
 * win = frame.win. The picture's top clears the window top by 20% of the gap above the horizon; the width
 * covers the window by 30% (Beach Catch numbers); 16:9 kept. vLow = how far down the arcs reach (the
 * window bottom and a margin), so the misty void fills the window under the platform.
 */
export function paintingArc(horizonAngle = -0.2, horizonV = LAYER_HORIZON_V, win = null) {
  const w = win ?? { h: 0.6, top: 0.15, bot: -0.6 };
  const above = Math.max(0.12, w.top - horizonAngle);
  let span = Math.max(0.5, (above * 1.2) / (1 - horizonV));
  const hA = Math.min(1.25, Math.max(w.h * 1.3, (span * LAYER_ASPECT) / 2));
  span = Math.max(span, (2 * hA) / LAYER_ASPECT); // keep the picture's 16:9 shape
  const v0 = horizonAngle - horizonV * span;
  const vLow = Math.max(-1.3, Math.min(v0, w.bot - 0.25));
  return Object.freeze({ hA, span, v0, v1: v0 + span, vLow, horizonAngle, horizonV });
}

// Colour grades over the shared art, one per campaign world (ids match levels.js WORLD_ORDER).
// grade multiplies the painting, lift adds a little light; sky = dome colours above the painted sky
// (zenith/mid sampled from the top of L0_sky.webp so it continues seamlessly; fog = the misty void under the
// mountains (bottom of L1_mountains.webp); the grade tints it per world).
export const WORLD_DEFS = Object.freeze([
  {
    id: 'valley', name: 'Sky Meadow', pack: 'meadow',
    grade: 0xffffff, lift: 0x000000,
    sky: { zenith: 0x1082c8, mid: 0x0f82c8, fog: 0xa8d0d0 },
    sunColor: 0xfff0cc, hemiSky: 0xb4d8ee, hemiGround: 0x8a9a52,
    particleColor: 0xfff2c4, particleMode: 'pollen', breezeFreq: 390,
  },
  {
    id: 'sunset', name: 'Golden Meadow', pack: 'meadow',
    grade: 0xffd9b0, lift: 0x140600,
    sky: { zenith: 0x1082c8, mid: 0x0f82c8, fog: 0xa8d0d0 },
    sunColor: 0xffd496, hemiSky: 0xe0c0b0, hemiGround: 0x8a6a3a,
    particleColor: 0xffc070, particleMode: 'dust', breezeFreq: 340,
  },
  {
    id: 'twilight', name: 'Lantern Dusk', pack: 'meadow',
    grade: 0xb4b0e0, lift: 0x0a0414,
    sky: { zenith: 0x1082c8, mid: 0x0f82c8, fog: 0xa8d0d0 },
    sunColor: 0xffd0a8, hemiSky: 0x9a9ad0, hemiGround: 0x4a4a42,
    particleColor: 0xffe074, particleMode: 'fireflies', breezeFreq: 300,
  },
  {
    id: 'alpine', name: 'Frost Morning', pack: 'meadow',
    grade: 0xe0eeff, lift: 0x0c1014,
    sky: { zenith: 0x1082c8, mid: 0x0f82c8, fog: 0xa8d0d0 },
    sunColor: 0xfff6e4, hemiSky: 0xb0d8f6, hemiGround: 0x7a8a7a,
    particleColor: 0xf4fbff, particleMode: 'snow', breezeFreq: 480,
  },
  {
    id: 'citadel', name: 'Cloud Citadel', pack: 'meadow',
    grade: 0xfff6ea, lift: 0x0c0a04,
    sky: { zenith: 0x1082c8, mid: 0x0f82c8, fog: 0xa8d0d0 },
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
    gorgeAudio: 'echo', // things fall into the misty void: a distant echo, never a water splash
  });
}
