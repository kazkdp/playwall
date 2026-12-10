// Pure layout & palette configuration for Slingshot Smash's hand-painted meadow world.
// No browser / three.js / Vite dependencies, so node:test checks the numbers directly.
//
// The world behind the wall (Beach Catch recipe, docs/DEPTH-WINDOW.md "Painted backdrop + 3D foreground"):
//   - a 360-degree painted panorama on a sphere that follows the eye (infinitely far, see ENVIRONMENTS),
//   - optionally a real 3D meadow below the fortress that fades into the panorama far away (no seam),
//   - the sculpted stone arch (GLB) under the exact 1.50 m x 0.70 m physics deck.
// A world = a 360 environment (ENVIRONMENTS: one panorama) + block textures (assets/worlds/<pack>/) + a colour grade.

export const FORTRESS_Z = -1.65;
export const DECK = Object.freeze({ w: 1.50, d: 0.70 });
/** The stone arch's own height (never stretched): deck top to the arch's feet. */
export const ARCH_HEIGHT = 0.88;
/** Older name kept for callers that only need the arch height. */
export const GROUND_DROP = ARCH_HEIGHT;
/** The fortress deck sits this far under the sling's rest height, so shots go straight or slightly up. */
export const SLING_TO_DECK = 0.14;
/** A typical fortress height kept inside the window from the eye. */
export const TOWER_VIEW = 0.6;
/** Tallest grassy knoll we build under the arch's feet (the rest is clamped). */
export const MOUND_MAX = 1.3;
/** Painted hill line target: this fraction of the window's height from its bottom, with angle limits (rad). */
export const HORIZON = Object.freeze({ target: 0.45, steepest: -0.30, flattest: -0.02 });

/** Default eye (wall-local) used when the head isn't known yet. */
export const EYE = Object.freeze({ x: 0, y: 0.2, z: 1.0 });

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Where everything sits for this player and room (wall-local metres, all fixed when the game opens):
 *   meadowY  = the real room floor (things that fall off land where the child's own floor is),
 *   deckY    = just under the sling's rest height (sling - 0.14), but never so low that the arch
 *              (ARCH_HEIGHT tall) would sink into the floor, and never above the window,
 *   moundH   = the grassy knoll that lifts the arch's feet from the floor up to deckY - ARCH_HEIGHT,
 *   eye      = the painting's centre (the real head when known),
 *   horizonAngle = view angle of the painted hill line, aimed at HORIZON.target of the window,
 *   blendNear/Far = where the 3D meadow hands over to the painting's own colour.
 */
export function frameWorld({ PH, PW = PH * 1.6, slingY = null, floorY = null, eyeY = null, eyeZ = null }) {
  const sY = Number.isFinite(slingY) ? slingY : -PH * 0.14;
  const fl = Number.isFinite(floorY) ? floorY : sY - SLING_TO_DECK - ARCH_HEIGHT - 0.25;
  const ey = Number.isFinite(eyeY) ? eyeY : sY + 0.34;
  const ez = clamp(Number.isFinite(eyeZ) ? eyeZ : EYE.z, 0.45, 2.2);
  // keep a typical tower (TOWER_VIEW tall) inside the window's top edge as seen from the eye,
  // but never put the deck lower than the old layout (-0.42 PH); the floor rule wins over both
  const topVisible = ey + (PH * 0.5 - 0.04 - ey) * (ez - FORTRESS_Z) / ez;
  const cap = Math.max(-PH * 0.42, Math.min(PH * 0.5 - 0.12, topVisible - TOWER_VIEW));
  const deckY = Math.max(Math.min(sY - SLING_TO_DECK, cap), fl + ARCH_HEIGHT);
  const meadowY = clamp(fl, deckY - ARCH_HEIGHT - MOUND_MAX, deckY - ARCH_HEIGHT);
  const moundH = deckY - ARCH_HEIGHT - meadowY;
  const targetY = -PH * 0.5 + HORIZON.target * PH;
  const horizonAngle = clamp(Math.atan2(targetY - ey, ez), HORIZON.steepest, HORIZON.flattest);
  const windowHorizon = (ey + ez * Math.tan(horizonAngle) + PH * 0.5) / PH;
  const eyeAbove = Math.max(0.3, ey - meadowY);
  const groundReach = eyeAbove / Math.tan(-horizonAngle + 0.015); // floor distance seen at the hill line
  const blendFar = clamp(groundReach * 0.92, 4.5, 11); // fully painted before the nearest layer (12 m)
  const blendNear = clamp(blendFar * 0.32, 2.0, 6);
  // the window as the player sees it (radians): half-width, top and bottom edge angles
  const win = Object.freeze({
    h: Math.atan((PW * 0.5) / ez),
    top: Math.atan((PH * 0.5 - ey) / ez),
    bot: Math.atan((-PH * 0.5 - ey) / ez),
  });
  return Object.freeze({
    deckY, meadowY, moundH, horizonAngle, windowHorizon, blendNear, blendFar, win,
    eye: Object.freeze({ x: 0, y: ey, z: ez }),
  });
}

/**
 * 360-degree environments. Each is ONE equirectangular panorama (2:1, horizon on the middle row, the
 * picture's centre straight through the window) drawn on a sphere that follows the eye, so it reads as
 * infinitely far away: it turns with your head and never slides when you lean (same picture in both eyes).
 * A new world = drop a 2:1 WebP in assets/sky360/ and add a line here. No world-specific code.
 *   sky        file name in assets/sky360/ (no extension)
 *   yaw        turns the panorama (fraction of a full turn, + = the picture moves left)
 *   intensity  brightness of the panorama (1 = as painted)
 *   ground     false = Mode A (the painted ground only); true = Mode B (real 3D meadow in front, fading
 *              into the panorama between blend.near and blend.far metres from the eye)
 *   groundTexture / groundColor  the 3D meadow's tiled texture (assets/worlds/<pack>/) and its fallback colour
 * The knoll under the stone arch is always real 3D (the arch needs something to stand on).
 */
export const ENVIRONMENTS = Object.freeze([
  Object.freeze({
    id: 'woodland', name: 'Enchanted Woodland', sky: 'woodland',
    yaw: 0, intensity: 1, ground: false,
    groundTexture: 'ground_seamless', groundColor: 0x8fae4a,
    blend: Object.freeze({ near: 5, far: 16 }),
  }),
]);

/** The environment a world uses (its `env` id), or the first one. */
export function environmentFor(def) {
  return ENVIRONMENTS.find(e => e.id === def?.env) ?? ENVIRONMENTS[0];
}

/** Direction (wall-local, unit or not) -> panorama uv. Matches the sky shader exactly. */
export function panoramaUV(dx, dy, dz, yaw = 0) {
  const len = Math.hypot(dx, dy, dz) || 1;
  const u = Math.atan2(dx, -dz) / (2 * Math.PI) + 0.5 + yaw;
  const v = Math.asin(Math.max(-1, Math.min(1, dy / len))) / Math.PI + 0.5;
  return { u: u - Math.floor(u), v };
}

/** Meadow mesh extent (wall-local): from just in front of the glass to far behind the painting, 36 m+ wide. */
export const MEADOW = Object.freeze({
  zNear: 0.4,
  zFar: -70,
  halfWidthNear: 18,
  widenPerMetre: 1.3,
  tile: 1.4,             // metres per grass texture repeat
});

/** Knoll under the arch: flat top (rx x rz half sizes) at the arch's feet, grassy slopes down to the floor. */
export const MOUND = Object.freeze({ rx: 1.28, rz: 0.62, slope: 0.9, skirt: 0.5 });

/** Height of the knoll above the meadow at (x, z), for a knoll of height h centred on (0, cz). */
export function moundHeight(x, z, h, cz = FORTRESS_Z) {
  if (h <= 0) return 0;
  const run = MOUND.skirt + h * MOUND.slope;
  const ex = Math.max(0, Math.abs(x) - MOUND.rx);
  const ez = Math.max(0, Math.abs(z - cz) - MOUND.rz);
  const d = Math.hypot(ex, ez) / run;
  if (d >= 1) return 0;
  const k = 1 - d;
  return h * k * k * (3 - 2 * k);
}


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
// grade multiplies the painting/meadow, lift adds a little light; sky = dome colours above the painted sky
// (zenith/mid sampled from the top of L0_sky.webp so it continues seamlessly; the grade tints it per world).
export const WORLD_DEFS = Object.freeze([
  {
    id: 'valley', name: 'Sky Meadow', pack: 'meadow', env: 'woodland',
    grade: 0xffffff, lift: 0x000000,
    sky: { zenith: 0x0f72bb, mid: 0x1a7fc4, fog: 0xf2edd8 },
    sunColor: 0xfff0cc, hemiSky: 0xb4d8ee, hemiGround: 0x8a9a52,
    particleColor: 0xfff2c4, particleMode: 'pollen', breezeFreq: 390,
  },
  {
    id: 'sunset', name: 'Golden Meadow', pack: 'meadow', env: 'woodland',
    grade: 0xffd9b0, lift: 0x140600,
    sky: { zenith: 0x0f72bb, mid: 0x1a7fc4, fog: 0xf6d6b0 },
    sunColor: 0xffd496, hemiSky: 0xe0c0b0, hemiGround: 0x8a6a3a,
    particleColor: 0xffc070, particleMode: 'dust', breezeFreq: 340,
  },
  {
    id: 'twilight', name: 'Lantern Dusk', pack: 'meadow', env: 'woodland',
    grade: 0xb4b0e0, lift: 0x0a0414,
    sky: { zenith: 0x0f72bb, mid: 0x1a7fc4, fog: 0xc8b4c4 },
    sunColor: 0xffd0a8, hemiSky: 0x9a9ad0, hemiGround: 0x4a4a42,
    particleColor: 0xffe074, particleMode: 'fireflies', breezeFreq: 300,
  },
  {
    id: 'alpine', name: 'Frost Morning', pack: 'meadow', env: 'woodland',
    grade: 0xe0eeff, lift: 0x0c1014,
    sky: { zenith: 0x0f72bb, mid: 0x1a7fc4, fog: 0xeef4f6 },
    sunColor: 0xfff6e4, hemiSky: 0xb0d8f6, hemiGround: 0x7a8a7a,
    particleColor: 0xf4fbff, particleMode: 'snow', breezeFreq: 480,
  },
  {
    id: 'citadel', name: 'Cloud Citadel', pack: 'meadow', env: 'woodland',
    grade: 0xfff6ea, lift: 0x0c0a04,
    sky: { zenith: 0x0f72bb, mid: 0x1a7fc4, fog: 0xf6f0dc },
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
 * The flat top is scaled to exactly the deck footprint, the height to exactly ARCH_HEIGHT, and the
 * model is placed so its top is flush with deckY over the fortress centre and its feet stand on the meadow.
 */
export function fitArch(bounds, topHalf, deckY, fortressZ = FORTRESS_Z) {
  const h = Math.max(1e-6, bounds.max.y - bounds.min.y);
  const sx = (DECK.w / 2) / Math.max(1e-6, topHalf.x);
  const sz = (DECK.d / 2) / Math.max(1e-6, topHalf.z);
  const sy = ARCH_HEIGHT / h;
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

/**
 * The arch model has a triangle on its flat top wound the wrong way (normal pointing down), so it was
 * culled and showed as a pitch-black hole beside the blocks. Re-wind every flat-top triangle so it faces
 * up, and lift top vertex normals that point sideways. Works in place on flat arrays; returns the count.
 */
export function repairFlatTop(positions, normals, index, tol = 0.004) {
  let maxY = -Infinity;
  for (let i = 1; i < positions.length; i += 3) maxY = Math.max(maxY, positions[i]);
  const onTop = v => positions[v * 3 + 1] >= maxY - tol;
  let fixed = 0;
  const count = index ? index.length : positions.length / 3;
  const at = i => (index ? index[i] : i);
  for (let t = 0; t + 2 < count; t += 3) {
    const a = at(t); const b = at(t + 1); const c = at(t + 2);
    if (!onTop(a) || !onTop(b) || !onTop(c)) continue;
    const ux = positions[b * 3] - positions[a * 3]; const uz = positions[b * 3 + 2] - positions[a * 3 + 2];
    const vx = positions[c * 3] - positions[a * 3]; const vz = positions[c * 3 + 2] - positions[a * 3 + 2];
    const ny = uz * vx - ux * vz;
    if (ny < 0 && index) { index[t + 1] = c; index[t + 2] = b; fixed++; }
    if (normals) {
      for (const v of [a, b, c]) {
        if (normals[v * 3 + 1] >= 0.5) continue;
        const x = normals[v * 3] * 0.3; const z = normals[v * 3 + 2] * 0.3;
        const l = Math.hypot(x, 1, z);
        normals[v * 3] = x / l; normals[v * 3 + 1] = 1 / l; normals[v * 3 + 2] = z / l;
      }
    }
  }
  return fixed;
}

