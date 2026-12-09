// Pure geometry & catalog configuration for Slingshot Smash's deep-stereo multi-world shadowbox.
// Zero browser/Three.js/Vite-asset dependencies so node:test verifies layout math deterministically.

export const WORLD_LAYER_DEPTHS = Object.freeze({
  layer2FrameZ: -1.15, // Upper-corner canopy foliage cleanly above the projectile lane
  layer1MidZ: -8.00,   // Deep midground valley gorge (>6 m open airspace behind z = -1.65 m fortress)
  layer0SkyZ: -20.00,  // Distant painted sky, clouds & alpine horizon shell
});

export const DEFAULT_WORLD_THEME = Object.freeze({
  fogColor: '#e7eadf',
  ambientTint: '#c2c1ae',
  showFramingRocks: true,
  particleStyle: 'pollen',
  gorgeAudio: 'splash',
});

export const VALID_PARTICLE_STYLES = Object.freeze(['pollen', 'leaves', 'fireflies', 'snow', 'stardust']);
export const VALID_GORGE_AUDIO = Object.freeze(['splash', 'echo']);

function isHexColor(v) {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function hexIntToCss(hex) {
  if (typeof hex !== 'number' || !Number.isFinite(hex)) return null;
  return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
}

export function normalizeWorldTheme(rawTheme, worldDef = null) {
  const src = rawTheme && typeof rawTheme === 'object' ? rawTheme : {};
  const fallbackFog = hexIntToCss(worldDef?.horizonTint) ?? DEFAULT_WORLD_THEME.fogColor;
  const fallbackAmbient = hexIntToCss(worldDef?.hemiSky) ?? DEFAULT_WORLD_THEME.ambientTint;
  const fallbackParticle = worldDef?.particleMode ?? DEFAULT_WORLD_THEME.particleStyle;
  const fallbackAudio = worldDef?.gorgeAudio ?? DEFAULT_WORLD_THEME.gorgeAudio;

  return Object.freeze({
    fogColor: isHexColor(src.fogColor) ? src.fogColor : fallbackFog,
    ambientTint: isHexColor(src.ambientTint) ? src.ambientTint : fallbackAmbient,
    showFramingRocks: typeof src.showFramingRocks === 'boolean'
      ? src.showFramingRocks
      : (worldDef?.showFramingRocks ?? DEFAULT_WORLD_THEME.showFramingRocks),
    particleStyle: VALID_PARTICLE_STYLES.includes(src.particleStyle)
      ? src.particleStyle
      : (VALID_PARTICLE_STYLES.includes(fallbackParticle) ? fallbackParticle : DEFAULT_WORLD_THEME.particleStyle),
    gorgeAudio: VALID_GORGE_AUDIO.includes(src.gorgeAudio)
      ? src.gorgeAudio
      : (VALID_GORGE_AUDIO.includes(fallbackAudio) ? fallbackAudio : DEFAULT_WORLD_THEME.gorgeAudio),
  });
}

export const WORLD_DEFS = Object.freeze([
  {
    id: 'valley',
    name: 'Ghibli Valley',
    tint: 0xffffff,
    horizonTint: 0xe7eadf,
    sunbeamColor: 0xfff0c8,
    sunColor: 0xfff0cc,
    hemiSky: 0x9cc8f0,
    hemiGround: 0x6f844c,
    particleColor: 0xfff4cf,
    particleMode: 'pollen',
    showFramingRocks: true,
    gorgeAudio: 'splash',
    breezeFreq: 390,
  },
  {
    id: 'sunset',
    name: 'Amber Highlands',
    tint: 0xffd2a4,
    horizonTint: 0xf4b278,
    sunbeamColor: 0xffc66e,
    sunColor: 0xffd496,
    hemiSky: 0xbfa8d8,
    hemiGround: 0x82623a,
    particleColor: 0xffa852,
    particleMode: 'leaves',
    showFramingRocks: true,
    gorgeAudio: 'echo',
    breezeFreq: 340,
  },
  {
    id: 'twilight',
    name: 'Lantern Cliffs',
    tint: 0xaab4e8,
    horizonTint: 0x8c8ec4,
    sunbeamColor: 0xffd280,
    sunColor: 0xffe0a6,
    hemiSky: 0x6f92d6,
    hemiGround: 0x3b4d52,
    particleColor: 0xffe074,
    particleMode: 'fireflies',
    showFramingRocks: true,
    gorgeAudio: 'splash',
    breezeFreq: 300,
  },
  {
    id: 'alpine',
    name: 'Alpine Dawn',
    tint: 0xdceeff,
    horizonTint: 0xd0e6fa,
    sunbeamColor: 0xfff0e6,
    sunColor: 0xfff2dc,
    hemiSky: 0x9ad0fa,
    hemiGround: 0x6b8492,
    particleColor: 0xf4fbff,
    particleMode: 'snow',
    showFramingRocks: true,
    gorgeAudio: 'echo',
    breezeFreq: 480,
  },
  {
    id: 'citadel',
    name: 'Sky Citadel',
    tint: 0xfff4de,
    horizonTint: 0xf0e4c8,
    sunbeamColor: 0xffe9a6,
    sunColor: 0xfff2c6,
    hemiSky: 0x90c6f8,
    hemiGround: 0x7b8858,
    particleColor: 0xffe68a,
    particleMode: 'stardust',
    showFramingRocks: false,
    gorgeAudio: 'echo',
    breezeFreq: 430,
  },
]);

export function getWorldDef(worldId) {
  return WORLD_DEFS.find(w => w.id === worldId) ?? WORLD_DEFS[0];
}

/**
 * Compute concentric inward-facing cylindrical arc parameters for any PlayWall portal size.
 * Radii & heights scale proportionally with deep stereo depths (-1.15 m, -8.00 m, -20.00 m)
 * so eye-height framing through the portal stays identical while creating true deep valley parallax.
 */
export function computeShadowboxArcLayout(PW, PH) {
  const safeW = Math.max(0.8, Number(PW) || 1.6);
  const safeH = Math.max(0.55, Number(PH) || 1.0);
  const viewD = Math.max(1.45, safeW * 1.15);

  const makeSpec = (zCenter, radius, arcRad, heightMul, widthCoverMul) => {
    const depth = Math.abs(zCenter);
    const persp = (viewD + depth) / viewD;
    const visW = safeW * persp;
    const visH = safeH * persp;
    const height = visH * heightMul;
    const arcLen = radius * arcRad;
    // Match 16:9 painting aspect ratio & cover wide off-axis 3/4 AR angles without edge clamping
    const paintArcW = Math.max(visW * widthCoverMul, height * 1.78);
    const paintSpan = Math.max(0.48, Math.min(0.98, paintArcW / arcLen));
    const zWing = zCenter + radius * (1 - Math.cos(arcRad * 0.5));
    return {
      zCenter,
      radius,
      centerZ: zCenter + radius,
      thetaLength: arcRad,
      thetaStart: Math.PI - arcRad * 0.5,
      height,
      paintSpan,
      zWing,
    };
  };

  return {
    layer2: makeSpec(WORLD_LAYER_DEPTHS.layer2FrameZ, 2.40, 1.82, 1.32, 1.48),
    layer1: makeSpec(WORLD_LAYER_DEPTHS.layer1MidZ, 10.50, 1.98, 1.42, 2.25),
    layer0: makeSpec(WORLD_LAYER_DEPTHS.layer0SkyZ, 23.00, 2.12, 1.52, 2.35),
  };
}
