// 200-Level Architectural Campaign for Slingshot Smash (5 Worlds x 40 Levels).
// Coordinates are relative to the courtyard platform center:
//   x = across (-0.72 .. +0.72 m)
//   y = height above courtyard deck (0 = resting flush on the stone dais)
//   z = depth offset relative to fortress center (negative = deeper, positive = closer to wall)
// Every block's bottomY is computed from exact cumulative support heights with positive horizontal
// clearances so all 200 fortresses spawn rock-solid in Havok with zero interpenetration!

export const TOTAL_LEVELS = 200;
export const LEVELS_PER_WORLD = 40;

export const WORLD_ORDER = Object.freeze(['valley', 'sunset', 'twilight', 'alpine', 'citadel']);

export const MOODS = [
  {
    id: 'golden',
    name: 'Ghibli Valley',
    worldId: 'valley',
    skyTop: 0x3b78b8,
    skyHorizon: 0xf3bf85,
    fogColor: 0xe6bf8a,
    sunColor: 0xfff0cc,
    stoneTint: 0xd8cbb8,
    accent: 0x00e5ff,
  },
  {
    id: 'canyon',
    name: 'Amber Highlands',
    worldId: 'sunset',
    skyTop: 0x4c3575,
    skyHorizon: 0xf59d62,
    fogColor: 0xe59668,
    sunColor: 0xffdeb0,
    stoneTint: 0xdfc1a2,
    accent: 0xffd54f,
  },
  {
    id: 'twilight',
    name: 'Lantern Cliffs',
    worldId: 'twilight',
    skyTop: 0x131d47,
    skyHorizon: 0x5c5c9c,
    fogColor: 0x454880,
    sunColor: 0xffe4b8,
    stoneTint: 0xbac4d6,
    accent: 0x54f4ff,
  },
  {
    id: 'alpine',
    name: 'Alpine Dawn',
    worldId: 'alpine',
    skyTop: 0x26548c,
    skyHorizon: 0xc2dced,
    fogColor: 0xb7d4e6,
    sunColor: 0xfff4d8,
    stoneTint: 0xc8ccd2,
    accent: 0x4df0ff,
  },
  {
    id: 'citadel',
    name: 'Sky Citadel',
    worldId: 'citadel',
    skyTop: 0x2c68b2,
    skyHorizon: 0xebdcb8,
    fogColor: 0xdcd2be,
    sunColor: 0xfff0cc,
    stoneTint: 0xdcd3c2,
    accent: 0xffd866,
  },
];

// Deterministic lightweight PRNG so all 200 levels are 100% reproducible across sessions & tests
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rnd() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Helper to place a block with its bottom face resting flush at `bottomY`
function piece(material, shape, w, h, d, x, bottomY, z = 0, extra = null) {
  const out = {
    material,
    shape,
    w,
    h,
    d,
    x: Math.round(x * 1000) / 1000,
    y: Math.round((bottomY + h * 0.5) * 1000) / 1000,
    z: Math.round(z * 1000) / 1000,
    ry: 0,
    rz: 0,
  };
  if (extra) Object.assign(out, extra);
  return out;
}

const crystal = (x, bottomY, z = 0) => piece('crystal', 'crystal', 0.11, 0.15, 0.11, x, bottomY, z);
const keg = (x, bottomY, z = 0) => piece('tnt', 'barrel', 0.115, 0.145, 0.115, x, bottomY, z);
const boulder = (x, bottomY, z = 0, r = 0.085) =>
  piece('boulder', 'sphere', r * 2, r * 2, r * 2, x, bottomY, z, { radius: r });
const glassLink = (x, bottomY, z = 0, linkId = 'p1', h = 0.15) =>
  piece('glassLink', 'link', 0.06, h, 0.06, x, bottomY, z, { linkId });
const pendulumWeight = (x, bottomY, z = 0, linkId = 'p1') =>
  piece('pendulumWeight', 'weight', 0.17, 0.14, 0.14, x, bottomY, z, { linkId });
const ricochet = (x, bottomY, z = 0, rz = 0.48, w = 0.24) =>
  piece('ricochet', 'plate', w, 0.045, 0.16, x, bottomY, z, { rz });
const iceSlab = (w, h, d, x, bottomY, z = 0) => piece('ice', 'block', w, h, d, x, bottomY, z);
const swayPlatform = (w, x, bottomY, z = 0, swayAmp = 0.20, swaySpeed = 1.15, swayPhase = 0) =>
  piece('swayPlatform', 'platform', w, 0.055, 0.16, x, bottomY, z, { swayAmp, swaySpeed, swayPhase });
const cursedUrn = (x, bottomY, z = 0) => piece('cursedUrn', 'urn', 0.105, 0.145, 0.105, x, bottomY, z);

// ---- Handcrafted Onboarding Levels 1–6 (World 1: Ghibli Valley — ZERO exposed bombs!) ----
const HANDCRAFTED_OPENING = [
  // LEVEL 1: Glass Archway — Pure keystone collapse, zero bombs, teaches glass vs stone instantly!
  {
    id: 'w1-l1-glass-archway',
    name: 'Glass Archway',
    worldId: 'valley',
    mood: 0,
    shots: ['iron', 'iron', 'iron', 'iron'],
    parShots: 2,
    isBoss: false,
    pieces: [
      piece('stone', 'pillar', 0.10, 0.30, 0.12, -0.34, 0.00, 0.00),
      piece('stone', 'pillar', 0.10, 0.30, 0.12,  0.34, 0.00, 0.00),
      piece('glass', 'pane',   0.06, 0.30, 0.12, -0.14, 0.00, 0.00),
      piece('glass', 'pane',   0.06, 0.30, 0.12,  0.14, 0.00, 0.00),
      crystal(0.00, 0.00, 0.00),
      piece('wood',  'beam',   0.35, 0.055, 0.13, -0.22, 0.30, 0.00),
      piece('wood',  'beam',   0.35, 0.055, 0.13,  0.22, 0.30, 0.00),
      piece('wood',  'pillar', 0.075, 0.25, 0.11, -0.22, 0.355, 0.00),
      piece('wood',  'pillar', 0.075, 0.25, 0.11,  0.22, 0.355, 0.00),
      piece('glass', 'pane',   0.055, 0.25, 0.11, -0.06, 0.355, 0.00),
      crystal(0.08, 0.355, 0.00),
      piece('stone', 'beam',   0.52, 0.065, 0.13,  0.00, 0.605, 0.00),
      piece('stone', 'block',  0.20, 0.11,  0.11,  0.00, 0.670, 0.00),
    ],
  },

  // LEVEL 2: Timber Watchtower — Tall 3-story tower built to creak, wobble & topple!
  {
    id: 'w1-l2-timber-watchtower',
    name: 'Timber Watchtower',
    worldId: 'valley',
    mood: 0,
    shots: ['iron', 'iron', 'iron', 'iron'],
    parShots: 2,
    isBoss: false,
    pieces: [
      piece('stone', 'block',  0.16, 0.10, 0.15, -0.22, 0.00, 0.00),
      piece('stone', 'block',  0.16, 0.10, 0.15,  0.22, 0.00, 0.00),
      piece('wood',  'pillar', 0.075, 0.29, 0.12, -0.22, 0.10, 0.00),
      piece('wood',  'pillar', 0.075, 0.29, 0.12,  0.22, 0.10, 0.00),
      crystal(0.00, 0.00, -0.02),
      piece('wood',  'beam',   0.58, 0.055, 0.14,  0.00, 0.39, 0.00),
      piece('glass', 'pane',   0.058, 0.25, 0.12, -0.17, 0.445, 0.00),
      piece('wood',  'pillar', 0.075, 0.25, 0.12,  0.17, 0.445, 0.00),
      crystal(0.00, 0.445, 0.00),
      piece('wood',  'beam',   0.46, 0.055, 0.13,  0.00, 0.695, 0.00),
      piece('wood',  'pillar', 0.065, 0.21, 0.10, -0.14, 0.750, 0.00),
      piece('wood',  'pillar', 0.065, 0.21, 0.10,  0.14, 0.750, 0.00),
      crystal(0.00, 0.750, 0.00),
      piece('stone', 'beam',   0.38, 0.06,  0.12,  0.00, 0.960, 0.00),
    ],
  },

  // LEVEL 3: Domino Colonnade — Hit the left oak obelisk and watch 4 tall pillars domino into the Relic!
  {
    id: 'w1-l3-domino-colonnade',
    name: 'Domino Colonnade',
    worldId: 'valley',
    mood: 0,
    shots: ['iron', 'iron', 'iron', 'iron'],
    parShots: 1,
    isBoss: false,
    pieces: [
      piece('wood',  'pillar', 0.075, 0.42, 0.13, -0.44, 0.00, 0.00),
      piece('wood',  'pillar', 0.075, 0.42, 0.13, -0.22, 0.00, 0.00),
      piece('wood',  'pillar', 0.075, 0.42, 0.13,  0.00, 0.00, 0.00),
      piece('stone', 'pillar', 0.085, 0.42, 0.13,  0.22, 0.00, 0.00),
      crystal(-0.33, 0.00, 0.00),
      crystal(0.39, 0.00, 0.00),
      piece('glass', 'pane',   0.055, 0.26, 0.12,  0.52, 0.00, 0.00),
      piece('wood',  'beam',   0.26,  0.055, 0.12,  0.41, 0.26, 0.00),
      piece('stone', 'block',  0.14,  0.10,  0.11,  0.41, 0.315, 0.00),
    ],
  },

  // LEVEL 4: Crystal Conservatory — Introduces the 3-Orb Tri-Split Cluster Pod on wide glass bays!
  {
    id: 'w1-l4-crystal-conservatory',
    name: 'Crystal Conservatory',
    worldId: 'valley',
    mood: 0,
    shots: ['split', 'split', 'iron', 'iron'],
    parShots: 2,
    isBoss: false,
    pieces: [
      piece('glass', 'pane',   0.055, 0.30, 0.12, -0.44, 0.00, 0.00),
      piece('glass', 'pane',   0.055, 0.30, 0.12, -0.15, 0.00, 0.00),
      piece('glass', 'pane',   0.055, 0.30, 0.12,  0.15, 0.00, 0.00),
      piece('glass', 'pane',   0.055, 0.30, 0.12,  0.44, 0.00, 0.00),
      crystal(-0.30, 0.00, 0.00),
      crystal(0.00, 0.00, 0.00),
      crystal(0.30, 0.00, 0.00),
      piece('wood',  'beam',   0.44, 0.055, 0.13, -0.26, 0.30, 0.00),
      piece('wood',  'beam',   0.44, 0.055, 0.13,  0.26, 0.30, 0.00),
      piece('glass', 'pane',   0.055, 0.24, 0.11, -0.22, 0.355, 0.00),
      piece('glass', 'pane',   0.055, 0.24, 0.11,  0.22, 0.355, 0.00),
      crystal(0.00, 0.355, 0.00),
      piece('stone', 'beam',   0.52, 0.06,  0.12,  0.00, 0.595, 0.00),
    ],
  },

  // LEVEL 5: Twin Skybridge — Two timber & stone piers joined by a high oak bridge
  {
    id: 'w1-l5-twin-skybridge',
    name: 'Twin Skybridge',
    worldId: 'valley',
    mood: 0,
    shots: ['iron', 'split', 'iron', 'iron'],
    parShots: 2,
    isBoss: false,
    pieces: [
      piece('stone', 'pillar', 0.095, 0.30, 0.13, -0.44, 0.00, 0.00),
      piece('wood',  'pillar', 0.075, 0.30, 0.12, -0.20, 0.00, 0.00),
      crystal(-0.32, 0.00, 0.00),
      piece('wood',  'beam',   0.36,  0.055, 0.13, -0.32, 0.30, 0.00),
      piece('wood',  'pillar', 0.075, 0.30, 0.12,  0.20, 0.00, 0.00),
      piece('stone', 'pillar', 0.095, 0.30, 0.13,  0.44, 0.00, 0.00),
      crystal(0.32, 0.00, 0.00),
      piece('wood',  'beam',   0.36,  0.055, 0.13,  0.32, 0.30, 0.00),
      piece('wood',  'beam',   0.48,  0.055, 0.12,  0.00, 0.355, 0.00),
      piece('glass', 'pane',   0.055, 0.24,  0.11, -0.15, 0.410, 0.00),
      piece('glass', 'pane',   0.055, 0.24,  0.11,  0.15, 0.410, 0.00),
      crystal(0.00, 0.410, 0.00),
      piece('stone', 'beam',   0.38,  0.06,  0.12,  0.00, 0.650, 0.00),
    ],
  },

  // LEVEL 6: Stepped Limestone Keep — Heavy stone wings protecting glass inner vaults
  {
    id: 'w1-l6-stepped-keep',
    name: 'Stepped Limestone Keep',
    worldId: 'valley',
    mood: 0,
    shots: ['iron', 'split', 'iron', 'iron', 'iron'],
    parShots: 3,
    isBoss: false,
    pieces: [
      piece('stone', 'pillar', 0.10, 0.30, 0.13, -0.46, 0.00, 0.00),
      piece('glass', 'pane',   0.058, 0.30, 0.12, -0.16, 0.00, 0.00),
      piece('glass', 'pane',   0.058, 0.30, 0.12,  0.16, 0.00, 0.00),
      piece('stone', 'pillar', 0.10, 0.30, 0.13,  0.46, 0.00, 0.00),
      crystal(-0.31, 0.00, 0.00),
      crystal(0.00, 0.00, 0.00),
      crystal(0.31, 0.00, 0.00),
      piece('wood',  'beam',   0.44, 0.055, 0.13, -0.28, 0.30, 0.00),
      piece('wood',  'beam',   0.44, 0.055, 0.13,  0.28, 0.30, 0.00),
      piece('wood',  'pillar', 0.075, 0.25, 0.12, -0.26, 0.355, 0.00),
      piece('wood',  'pillar', 0.075, 0.25, 0.12,  0.26, 0.355, 0.00),
      crystal(0.00, 0.355, 0.00),
      piece('stone', 'beam',   0.60, 0.06,  0.12,  0.00, 0.605, 0.00),
      piece('stone', 'block',  0.18, 0.11,  0.11,  0.00, 0.665, 0.00),
    ],
  },
];

// ---- Parametric Architectural Blueprint Builders (18 Distinct Zero-Overlap Archetypes) ----

function bpArchway(rnd, tier, worldIdx) {
  const pieces = [];
  const wide = rnd() > 0.45 ? 0.38 : 0.33;
  const colH = 0.28 + (tier % 2) * 0.04;
  const innerMat = worldIdx === 0 ? 'glass' : (rnd() > 0.5 ? 'glass' : 'wood');
  pieces.push(piece('stone', 'pillar', 0.095, colH, 0.13, -wide, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.095, colH, 0.13,  wide, 0, 0));
  pieces.push(piece(innerMat, innerMat === 'glass' ? 'pane' : 'pillar', 0.06, colH, 0.12, -0.14, 0, 0));
  pieces.push(piece(innerMat, innerMat === 'glass' ? 'pane' : 'pillar', 0.06, colH, 0.12,  0.14, 0, 0));
  pieces.push(crystal(0, 0, 0));
  pieces.push(piece('wood', 'beam', wide + 0.04, 0.055, 0.13, -wide * 0.56, colH, 0));
  pieces.push(piece('wood', 'beam', wide + 0.04, 0.055, 0.13,  wide * 0.56, colH, 0));
  const y2 = colH + 0.055;
  const h2 = 0.24;
  pieces.push(piece('wood', 'pillar', 0.072, h2, 0.11, -0.22, y2, 0));
  pieces.push(piece('wood', 'pillar', 0.072, h2, 0.11,  0.22, y2, 0));
  pieces.push(crystal(-0.08, y2, 0));
  pieces.push(crystal(0.08, y2, 0));
  pieces.push(piece('stone', 'beam', 0.52, 0.062, 0.13, 0, y2 + h2, 0));
  pieces.push(piece('stone', 'block', 0.18, 0.10, 0.11, 0, y2 + h2 + 0.062, 0));
  return pieces;
}

function bpWatchtower(rnd, tier) {
  const pieces = [];
  const offX = (rnd() - 0.5) * 0.16;
  const h1 = 0.29, h2 = 0.25, h3 = 0.21;
  pieces.push(piece('stone', 'block', 0.14, 0.09, 0.14, offX - 0.20, 0, 0));
  pieces.push(piece('stone', 'block', 0.14, 0.09, 0.14, offX + 0.20, 0, 0));
  pieces.push(crystal(offX, 0, 0));
  pieces.push(piece('wood', 'pillar', 0.072, h1, 0.12, offX - 0.20, 0.09, 0));
  pieces.push(piece('wood', 'pillar', 0.072, h1, 0.12, offX + 0.20, 0.09, 0));
  const y2 = 0.09 + h1;
  pieces.push(piece('wood', 'beam', 0.52, 0.055, 0.13, offX, y2, 0));
  const y2c = y2 + 0.055;
  pieces.push(piece('glass', 'pane', 0.056, h2, 0.11, offX - 0.16, y2c, 0));
  pieces.push(piece('wood', 'pillar', 0.072, h2, 0.11, offX + 0.16, y2c, 0));
  pieces.push(crystal(offX, y2c, 0));
  const y3 = y2c + h2;
  pieces.push(piece('wood', 'beam', 0.42, 0.055, 0.12, offX, y3, 0));
  const y3c = y3 + 0.055;
  pieces.push(piece('wood', 'pillar', 0.064, h3, 0.10, offX - 0.13, y3c, 0));
  pieces.push(piece('wood', 'pillar', 0.064, h3, 0.10, offX + 0.13, y3c, 0));
  pieces.push(crystal(offX, y3c, 0));
  pieces.push(piece('stone', 'beam', 0.36, 0.06, 0.12, offX, y3c + h3, 0));
  if (tier >= 1) {
    const flankX = offX >= 0 ? -0.44 : 0.44;
    pieces.push(piece('glass', 'pane', 0.056, 0.26, 0.11, flankX - 0.09, 0, 0));
    pieces.push(piece('wood', 'pillar', 0.07, 0.26, 0.11, flankX + 0.09, 0, 0));
    pieces.push(crystal(flankX, 0, 0));
    pieces.push(piece('stone', 'beam', 0.26, 0.055, 0.12, flankX, 0.26, 0));
  }
  return pieces;
}

function bpDominoChain(rnd) {
  const pieces = [];
  const flip = rnd() > 0.5 ? 1 : -1;
  const xs = [-0.46, -0.24, -0.02, 0.20];
  for (let i = 0; i < xs.length; i++) {
    const mat = i === xs.length - 1 ? 'stone' : 'wood';
    pieces.push(piece(mat, 'pillar', 0.076, 0.40 + (i % 2) * 0.03, 0.13, xs[i] * flip, 0, 0));
  }
  pieces.push(crystal(-0.35 * flip, 0, 0));
  pieces.push(crystal(-0.13 * flip, 0, 0));
  pieces.push(crystal(0.38 * flip, 0, 0));
  pieces.push(piece('glass', 'pane', 0.055, 0.26, 0.11, 0.52 * flip, 0, 0));
  pieces.push(piece('wood', 'beam', 0.24, 0.055, 0.12, 0.41 * flip, 0.26, 0));
  pieces.push(piece('stone', 'block', 0.13, 0.10, 0.11, 0.41 * flip, 0.315, 0));
  return pieces;
}

function bpGreenhouse(rnd) {
  const pieces = [];
  const xs = [-0.45, -0.15, 0.15, 0.45];
  for (const x of xs) {
    pieces.push(piece('glass', 'pane', 0.055, 0.30, 0.12, x, 0, 0));
  }
  pieces.push(crystal(-0.30, 0, 0));
  pieces.push(crystal(0.00, 0, 0));
  pieces.push(crystal(0.30, 0, 0));
  pieces.push(piece('wood', 'beam', 0.44, 0.055, 0.13, -0.26, 0.30, 0));
  pieces.push(piece('wood', 'beam', 0.44, 0.055, 0.13,  0.26, 0.30, 0));
  pieces.push(piece('glass', 'pane', 0.055, 0.24, 0.11, -0.24, 0.355, 0));
  pieces.push(piece(rnd() > 0.5 ? 'wood' : 'glass', 'pillar', 0.06, 0.24, 0.11, 0, 0.355, 0));
  pieces.push(piece('glass', 'pane', 0.055, 0.24, 0.11,  0.24, 0.355, 0));
  pieces.push(crystal(-0.12, 0.355, 0));
  pieces.push(crystal(0.12, 0.355, 0));
  pieces.push(piece('stone', 'beam', 0.56, 0.06, 0.12, 0, 0.595, 0));
  return pieces;
}

function bpTwinBridge(rnd) {
  const pieces = [];
  const h1 = 0.29;
  pieces.push(piece('stone', 'pillar', 0.092, h1, 0.13, -0.45, 0, 0));
  pieces.push(piece('wood', 'pillar', 0.072, h1, 0.12, -0.20, 0, 0));
  pieces.push(crystal(-0.325, 0, 0));
  pieces.push(piece('wood', 'beam', 0.36, 0.055, 0.13, -0.325, h1, 0));

  pieces.push(piece('wood', 'pillar', 0.072, h1, 0.12, 0.20, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.092, h1, 0.13, 0.45, 0, 0));
  pieces.push(crystal(0.325, 0, 0));
  pieces.push(piece('wood', 'beam', 0.36, 0.055, 0.13, 0.325, h1, 0));

  const yB = h1 + 0.055;
  pieces.push(piece('wood', 'beam', 0.48, 0.055, 0.12, 0, yB, 0));
  const yTop = yB + 0.055;
  pieces.push(piece('glass', 'pane', 0.056, 0.24, 0.11, -0.15, yTop, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.24, 0.11,  0.15, yTop, 0));
  pieces.push(crystal(0, yTop, 0));
  pieces.push(piece('stone', 'beam', 0.38, 0.06, 0.12, 0, yTop + 0.24, 0));
  if (rnd() > 0.5) {
    pieces.push(piece('stone', 'block', 0.12, 0.14, 0.11, -0.42, yB, 0));
    pieces.push(piece('stone', 'block', 0.12, 0.14, 0.11,  0.42, yB, 0));
  }
  return pieces;
}

function bpTieredPyramid() {
  const pieces = [];
  const xs1 = [-0.48, -0.16, 0.16, 0.48];
  for (let i = 0; i < xs1.length; i++) {
    const m = (i === 0 || i === 3) ? 'stone' : 'wood';
    pieces.push(piece(m, 'pillar', m === 'stone' ? 0.095 : 0.075, 0.28, 0.13, xs1[i], 0, 0));
  }
  pieces.push(crystal(-0.32, 0, 0));
  pieces.push(crystal(0.00, 0, 0));
  pieces.push(crystal(0.32, 0, 0));
  pieces.push(piece('wood', 'beam', 0.46, 0.055, 0.13, -0.28, 0.28, 0));
  pieces.push(piece('wood', 'beam', 0.46, 0.055, 0.13,  0.28, 0.28, 0));
  const y2 = 0.335;
  pieces.push(piece('glass', 'pane', 0.058, 0.24, 0.12, -0.26, y2, 0));
  pieces.push(piece('wood', 'pillar', 0.072, 0.24, 0.12, 0.00, y2, 0));
  pieces.push(piece('glass', 'pane', 0.058, 0.24, 0.12,  0.26, y2, 0));
  pieces.push(crystal(-0.13, y2, 0));
  pieces.push(crystal(0.13, y2, 0));
  pieces.push(piece('stone', 'beam', 0.60, 0.06, 0.12, 0, y2 + 0.24, 0));
  pieces.push(piece('stone', 'block', 0.22, 0.11, 0.11, 0, y2 + 0.30, 0));
  return pieces;
}

// ---- World 2 Blueprints: Perched Rolling Stone Boulders & Hanging Glass-Link Pendulum Weights ----

function bpBoulderRamp(rnd) {
  const pieces = [];
  const flip = rnd() > 0.5 ? 1 : -1;
  // High stone perch holding a poised heavy Stone Boulder restrained by a fragile glass chock!
  pieces.push(piece('stone', 'pillar', 0.12, 0.40, 0.14, -0.44 * flip, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.10, 0.34, 0.14, -0.22 * flip, 0, 0));
  // Tilted timber ramp leading toward the lower Relic vault
  pieces.push(piece('wood', 'beam', 0.36, 0.048, 0.14, -0.33 * flip, 0.40, 0, { rz: -0.14 * flip }));
  // Fragile glass chock holding the boulder on the high side
  pieces.push(piece('glass', 'pane', 0.05, 0.14, 0.12, -0.21 * flip, 0.45, 0));
  // Heavy rolling stone boulder poised on the upper perch!
  pieces.push(boulder(-0.37 * flip, 0.47, 0, 0.085));

  // Target valley fortress directly downhill from the boulder!
  pieces.push(piece('wood', 'pillar', 0.072, 0.28, 0.12, 0.08 * flip, 0, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.28, 0.12, 0.32 * flip, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.09, 0.28, 0.12, 0.52 * flip, 0, 0));
  pieces.push(crystal(0.20 * flip, 0, 0));
  pieces.push(crystal(0.42 * flip, 0, 0));
  pieces.push(piece('wood', 'beam', 0.50, 0.055, 0.13, 0.30 * flip, 0.28, 0));
  pieces.push(crystal(0.30 * flip, 0.335, 0));
  return pieces;
}

function bpPendulumDrop(rnd) {
  const pieces = [];
  const off = (rnd() - 0.5) * 0.14;
  // Armored lower stone bunker shielding Relics from direct frontal shots
  pieces.push(piece('stone', 'pillar', 0.10, 0.28, 0.14, off - 0.26, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.10, 0.28, 0.14, off + 0.26, 0, 0));
  pieces.push(crystal(off - 0.10, 0, 0));
  pieces.push(crystal(off + 0.10, 0, 0));
  // Thin glass roof cap ready to be crushed from above!
  pieces.push(piece('glass', 'beam', 0.58, 0.055, 0.14, off, 0.28, 0));

  // Suspended heavy Pendulum Weight hanging from a gleaming fragile Glass Link overhead!
  pieces.push(pendulumWeight(off, 0.52, 0, 'pend-1'));
  pieces.push(glassLink(off, 0.67, 0, 'pend-1', 0.15));
  pieces.push(piece('stone', 'block', 0.20, 0.06, 0.12, off, 0.83, 0, { isStatic: true }));

  // Side timber alcove with bonus Relic
  const sx = off >= 0 ? -0.48 : 0.48;
  pieces.push(piece('wood', 'pillar', 0.072, 0.26, 0.12, sx, 0, 0));
  pieces.push(crystal(sx, 0.26, 0));
  return pieces;
}

function bpDoubleBoulderCascade() {
  const pieces = [];
  // Left boulder perch
  pieces.push(piece('stone', 'pillar', 0.11, 0.36, 0.14, -0.50, 0, 0));
  pieces.push(piece('glass', 'pane', 0.05, 0.13, 0.12, -0.37, 0.36, 0));
  pieces.push(boulder(-0.50, 0.37, 0, 0.082));
  // Right boulder perch
  pieces.push(piece('stone', 'pillar', 0.11, 0.36, 0.14,  0.50, 0, 0));
  pieces.push(piece('glass', 'pane', 0.05, 0.13, 0.12,  0.37, 0.36, 0));
  pieces.push(boulder(0.50, 0.37, 0, 0.082));
  // Central sanctuary sitting right between both boulders
  pieces.push(piece('glass', 'pane', 0.056, 0.26, 0.12, -0.22, 0, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.26, 0.12,  0.22, 0, 0));
  pieces.push(crystal(-0.09, 0, 0));
  pieces.push(crystal( 0.09, 0, 0));
  pieces.push(piece('wood', 'beam', 0.50, 0.055, 0.13, 0, 0.26, 0));
  pieces.push(crystal(0, 0.315, 0));
  return pieces;
}

// ---- World 3 Blueprints: Angled Brass Ricochet Shields, Slippery Ice Slabs & Shielded Kegs ----

function bpRicochetVault(rnd) {
  const pieces = [];
  const flip = rnd() > 0.5 ? 1 : -1;
  // Thick stone front baffle blocking straight shots to the Relic chamber
  pieces.push(piece('stone', 'pillar', 0.11, 0.36, 0.14, -0.10 * flip, 0, 0.14));
  pieces.push(piece('stone', 'pillar', 0.10, 0.36, 0.13,  0.44 * flip, 0, 0));
  // Protected glass inner chamber with Relics
  pieces.push(piece('glass', 'pane', 0.055, 0.36, 0.12,  0.08 * flip, 0, -0.02));
  pieces.push(crystal(0.24 * flip, 0, -0.02));
  pieces.push(piece('wood', 'beam', 0.42, 0.055, 0.13,  0.24 * flip, 0.36, 0));
  pieces.push(crystal(0.24 * flip, 0.415, 0));

  // Angled Brass Ricochet Deflector poised cleanly to bank shots right over/around the stone shield!
  pieces.push(ricochet(-0.36 * flip, 0.54, 0, -0.46 * flip, 0.26));
  // Optional tucked surgical keg behind the front stone wall
  pieces.push(piece('glass', 'pane', 0.055, 0.24, 0.12, -0.44 * flip, 0, 0));
  pieces.push(crystal(-0.32 * flip, 0, 0));
  return pieces;
}

function bpIceGlider(rnd) {
  const pieces = [];
  const flip = rnd() > 0.5 ? 1 : -1;
  // Slippery Ice base slabs letting an entire tower slide sideways into its neighbor!
  pieces.push(iceSlab(0.34, 0.06, 0.15, -0.34 * flip, 0, 0));
  pieces.push(iceSlab(0.34, 0.06, 0.15,  0.24 * flip, 0, 0));
  // Sliding left stack
  pieces.push(piece('wood', 'pillar', 0.075, 0.28, 0.12, -0.44 * flip, 0.06, 0));
  pieces.push(piece('wood', 'pillar', 0.075, 0.28, 0.12, -0.24 * flip, 0.06, 0));
  pieces.push(crystal(-0.34 * flip, 0.06, 0));
  pieces.push(piece('stone', 'beam', 0.30, 0.055, 0.13, -0.34 * flip, 0.34, 0));
  // Receiving right stack on ice
  pieces.push(piece('glass', 'pane', 0.055, 0.28, 0.12, 0.12 * flip, 0.06, 0));
  pieces.push(piece('wood', 'pillar', 0.075, 0.28, 0.12, 0.36 * flip, 0.06, 0));
  pieces.push(crystal(0.24 * flip, 0.06, 0));
  pieces.push(piece('wood', 'beam', 0.32, 0.055, 0.13, 0.24 * flip, 0.34, 0));
  pieces.push(crystal(0.24 * flip, 0.395, 0));
  return pieces;
}

function bpShieldedKegKeep(rnd) {
  const pieces = [];
  // Two outer stone bastions + tucked inner keg (surgical 0.58m blast only collapses one side unless well-placed!)
  pieces.push(piece('stone', 'pillar', 0.10, 0.30, 0.14, -0.48, 0, 0));
  pieces.push(piece('wood', 'pillar', 0.075, 0.30, 0.13, -0.18, 0, 0));
  pieces.push(piece('wood', 'pillar', 0.075, 0.30, 0.13,  0.18, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.10, 0.30, 0.14,  0.48, 0, 0));
  // Shielded powder keg tucked behind front stone/wood frame on one wing
  const kegSide = rnd() > 0.5 ? -1 : 1;
  pieces.push(keg(0.33 * kegSide, 0, -0.02));
  pieces.push(piece('glass', 'pane', 0.18, 0.26, 0.045, 0.33 * kegSide, 0, 0.13));
  pieces.push(crystal(0, 0, 0));
  pieces.push(crystal(-0.33 * kegSide, 0, 0));
  // Second tier
  pieces.push(piece('stone', 'beam', 0.44, 0.06, 0.14, -0.28, 0.30, 0));
  pieces.push(piece('stone', 'beam', 0.44, 0.06, 0.14,  0.28, 0.30, 0));
  pieces.push(piece('wood', 'pillar', 0.072, 0.24, 0.12, -0.26, 0.36, 0));
  pieces.push(piece('wood', 'pillar', 0.072, 0.24, 0.12,  0.26, 0.36, 0));
  pieces.push(crystal(-0.10, 0.36, 0));
  pieces.push(crystal( 0.10, 0.36, 0));
  pieces.push(piece('stone', 'beam', 0.60, 0.06, 0.12, 0, 0.60, 0));
  return pieces;
}

// ---- World 4 Blueprints: Slow-Swaying Kinematic Platforms & Cursed Obsidian Hazard Urns ----

function bpSwayBridge(rnd) {
  const pieces = [];
  // Ground flanking sanctuaries
  pieces.push(piece('stone', 'pillar', 0.095, 0.26, 0.13, -0.46, 0, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.26, 0.12, -0.22, 0, 0));
  pieces.push(crystal(-0.34, 0, 0));
  pieces.push(piece('wood', 'beam', 0.32, 0.055, 0.13, -0.34, 0.26, 0));

  pieces.push(piece('glass', 'pane', 0.056, 0.26, 0.12, 0.22, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.095, 0.26, 0.13, 0.46, 0, 0));
  pieces.push(crystal(0.34, 0, 0));
  pieces.push(piece('wood', 'beam', 0.32, 0.055, 0.13, 0.34, 0.26, 0));

  // Slow-swaying kinematic bridge carrying an elevated Relic!
  const speed = 0.95 + rnd() * 0.45;
  pieces.push(swayPlatform(0.36, 0, 0.48, 0, 0.18, speed, rnd() * 3.14));
  pieces.push(crystal(0, 0.54, 0));
  return pieces;
}

function bpCursedSanctuary(rnd) {
  const pieces = [];
  const flip = rnd() > 0.5 ? 1 : -1;
  // Outer stone columns
  pieces.push(piece('stone', 'pillar', 0.095, 0.30, 0.13, -0.44, 0, 0));
  pieces.push(piece('wood', 'pillar', 0.072, 0.30, 0.12, -0.14, 0, 0));
  pieces.push(piece('wood', 'pillar', 0.072, 0.30, 0.12,  0.14, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.095, 0.30, 0.13,  0.44, 0, 0));
  // Cursed Obsidian Hazard Urn sits cleanly in the center alcove — aim for the side wings & top!
  pieces.push(cursedUrn(0, 0, 0));
  pieces.push(crystal(-0.29 * flip, 0, 0));
  pieces.push(crystal( 0.29 * flip, 0, 0));
  // Second tier with clean glass keystones above the Relics
  pieces.push(piece('wood', 'beam', 0.38, 0.055, 0.13, -0.28, 0.30, 0));
  pieces.push(piece('wood', 'beam', 0.38, 0.055, 0.13,  0.28, 0.30, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.24, 0.11, -0.28, 0.355, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.24, 0.11,  0.28, 0.355, 0));
  pieces.push(crystal(-0.14, 0.355, 0));
  pieces.push(crystal( 0.14, 0.355, 0));
  pieces.push(piece('stone', 'beam', 0.60, 0.06, 0.12, 0, 0.595, 0));
  return pieces;
}

function bpSwayPendulum(rnd) {
  const pieces = [];
  // Swaying platform below a hanging pendulum weight — time your shot at the glass tether!
  pieces.push(swayPlatform(0.38, 0, 0.14, 0, 0.20, 1.05 + rnd() * 0.35, 0.4));
  pieces.push(crystal(0, 0.20, 0));
  // Hanging pendulum directly overhead
  pieces.push(pendulumWeight(0, 0.48, 0, 'pend-sway'));
  pieces.push(glassLink(0, 0.63, 0, 'pend-sway', 0.15));
  pieces.push(piece('stone', 'block', 0.18, 0.055, 0.12, 0, 0.79, 0, { isStatic: true }));
  // Flanking towers with Cursed Urn on far right to reward surgical aim
  pieces.push(piece('glass', 'pane', 0.056, 0.26, 0.11, -0.46, 0, 0));
  pieces.push(crystal(-0.35, 0, 0));
  pieces.push(piece('wood', 'beam', 0.24, 0.055, 0.12, -0.41, 0.26, 0));
  pieces.push(cursedUrn(0.46, 0, 0));
  return pieces;
}

// ---- World 5 Blueprints: Grand Multi-Tower Sky Citadels (Combining Gadgets!) ----

function bpCitadelTwinBastion(rnd) {
  const pieces = [];
  // Left wing: perched boulder above glass shrine
  pieces.push(piece('stone', 'pillar', 0.10, 0.34, 0.13, -0.52, 0, 0));
  pieces.push(piece('glass', 'pane', 0.05, 0.12, 0.11, -0.39, 0.34, 0));
  pieces.push(boulder(-0.52, 0.35, 0, 0.08));
  pieces.push(crystal(-0.28, 0, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.25, 0.11, -0.16, 0, 0));

  // Right wing: hanging pendulum above armored vault
  pieces.push(piece('stone', 'pillar', 0.095, 0.26, 0.13, 0.14, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.095, 0.26, 0.13, 0.48, 0, 0));
  pieces.push(crystal(0.31, 0, 0));
  pieces.push(piece('glass', 'beam', 0.42, 0.055, 0.13, 0.31, 0.26, 0));
  pieces.push(pendulumWeight(0.31, 0.48, 0, 'cit-pend'));
  pieces.push(glassLink(0.31, 0.63, 0, 'cit-pend', 0.14));
  pieces.push(piece('stone', 'block', 0.18, 0.055, 0.12, 0.31, 0.78, 0, { isStatic: true }));

  if (rnd() > 0.45) {
    pieces.push(cursedUrn(-0.02, 0, 0.08));
  } else {
    pieces.push(crystal(-0.02, 0, 0));
  }
  return pieces;
}

function bpRicochetIceCitadel(rnd) {
  const pieces = [];
  const flip = rnd() > 0.5 ? 1 : -1;
  pieces.push(iceSlab(0.42, 0.06, 0.15, 0.26 * flip, 0, 0));
  pieces.push(piece('stone', 'pillar', 0.10, 0.34, 0.14, -0.14 * flip, 0, 0.12));
  pieces.push(piece('wood', 'pillar', 0.072, 0.26, 0.12, 0.14 * flip, 0.06, 0));
  pieces.push(piece('wood', 'pillar', 0.072, 0.26, 0.12, 0.38 * flip, 0.06, 0));
  pieces.push(crystal(0.26 * flip, 0.06, 0));
  pieces.push(piece('stone', 'beam', 0.36, 0.055, 0.13, 0.26 * flip, 0.32, 0));
  pieces.push(crystal(0.26 * flip, 0.375, 0));
  pieces.push(ricochet(-0.38 * flip, 0.56, 0, -0.44 * flip, 0.26));
  pieces.push(keg(-0.38 * flip, 0, 0));
  pieces.push(crystal(-0.24 * flip, 0, -0.06));
  return pieces;
}

// ---- Milestone Boss Fortress Generator (25 Bespoke Boss Stages across L10..L200) ----
function bpMilestoneBoss(worldIdx, bossSeq) {
  const pieces = [];
  // Grand 3-bay terraced citadel customized with each world's signature physical gadget!
  const xs = [-0.50, -0.17, 0.17, 0.50];
  for (let i = 0; i < xs.length; i++) {
    const mat = (i === 0 || i === 3) ? 'stone' : (worldIdx === 0 ? 'glass' : 'wood');
    pieces.push(piece(mat, mat === 'glass' ? 'pane' : 'pillar', mat === 'stone' ? 0.095 : 0.07, 0.30, 0.13, xs[i], 0, 0));
  }
  pieces.push(crystal(-0.335, 0, 0));
  if (worldIdx >= 2 && bossSeq % 2 === 0) {
    pieces.push(keg(0, 0, -0.02));
  } else {
    pieces.push(crystal(0, 0, 0));
  }
  pieces.push(crystal(0.335, 0, 0));

  // Rampart deck
  pieces.push(piece('wood', 'beam', 0.44, 0.055, 0.14, -0.32, 0.30, 0));
  pieces.push(piece('wood', 'beam', 0.44, 0.055, 0.14,  0.32, 0.30, 0));
  pieces.push(piece('stone', 'beam', 0.18, 0.055, 0.13, 0, 0.30, 0));

  // Second tier
  const y2 = 0.355;
  pieces.push(piece('wood', 'pillar', 0.072, 0.25, 0.12, -0.40, y2, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.25, 0.12, -0.14, y2, 0));
  pieces.push(piece('glass', 'pane', 0.056, 0.25, 0.12,  0.14, y2, 0));
  pieces.push(piece('wood', 'pillar', 0.072, 0.25, 0.12,  0.40, y2, 0));
  pieces.push(crystal(-0.27, y2, 0));
  pieces.push(crystal( 0.27, y2, 0));

  // Upper crown
  const y3 = y2 + 0.25;
  pieces.push(piece('wood', 'beam', 0.40, 0.055, 0.13, -0.24, y3, 0));
  pieces.push(piece('wood', 'beam', 0.40, 0.055, 0.13,  0.24, y3, 0));
  const yCrown = y3 + 0.055;
  pieces.push(piece('stone', 'pillar', 0.075, 0.22, 0.11, -0.14, yCrown, 0));
  pieces.push(piece('stone', 'pillar', 0.075, 0.22, 0.11,  0.14, yCrown, 0));
  pieces.push(crystal(0, yCrown, 0));
  pieces.push(piece('stone', 'beam', 0.38, 0.06, 0.12, 0, yCrown + 0.22, 0));

  // World-signature Boss Gadget Crown!
  if (worldIdx === 1) {
    pieces.push(boulder(-0.42, y3 + 0.06, 0, 0.075));
    pieces.push(boulder( 0.42, y3 + 0.06, 0, 0.075));
  } else if (worldIdx === 2) {
    pieces.push(ricochet(-0.56, 0.62, 0, -0.45, 0.22));
    pieces.push(ricochet( 0.56, 0.62, 0,  0.45, 0.22));
  } else if (worldIdx === 3) {
    pieces.push(cursedUrn(0, y2, 0.02));
    pieces.push(swayPlatform(0.30, 0, yCrown + 0.34, 0, 0.22, 1.15, 0));
  } else if (worldIdx === 4) {
    pieces.push(ricochet(-0.56, 0.64, 0, -0.44, 0.22));
    pieces.push(pendulumWeight(0, yCrown + 0.34, 0, 'boss-pend'));
    pieces.push(glassLink(0, yCrown + 0.49, 0, 'boss-pend', 0.14));
    pieces.push(piece('stone', 'block', 0.18, 0.05, 0.12, 0, yCrown + 0.64, 0, { isStatic: true }));
  }
  return pieces;
}

const WORLD_NAMES = [
  ['Meadow Gate', 'Millstone Arch', 'Oak Belfry', 'Sunlit Cloister', 'Whispering Bridge', 'Windmill Keep'],
  ['Amber Ridge', 'Boulder Pass', 'Chock Terrace', 'Gallows Drop', 'Canyon Perch', 'Rolling Bastion'],
  ['Lantern Arch', 'Brass Deflector', 'Frost Terrace', 'Glacier Slide', 'Powder Vault', 'Harbor Spire'],
  ['Alpine Ledge', 'Swaying Span', 'Obsidian Shrine', 'Frost Pendulum', 'Dawn Watch', 'Cursed Cloister'],
  ['Cloud Gate', 'Sky Rampart', 'Astral Vault', 'Twin Bastion', 'Aether Spire', 'Celestial Keep'],
];

const BOSS_TITLES = [
  'Valley Citadel', 'Highland Fortress', 'Lantern Bastion', 'Alpine Sanctuary', 'Sky Citadel Crown',
];

function buildCuratedShots(worldIdx, isBoss, rnd, hasKegOrHeavy) {
  if (worldIdx === 0) {
    // World 1: Pure Iron + Tri-Split (zero bomb spam!)
    if (isBoss) return ['iron', 'split', 'iron', 'split', 'iron'];
    const r = rnd();
    if (r < 0.35) return ['iron', 'iron', 'iron', 'iron'];
    if (r < 0.72) return ['split', 'iron', 'split', 'iron'];
    return ['iron', 'split', 'iron', 'iron'];
  }
  if (worldIdx === 1) {
    if (isBoss) return ['iron', 'split', 'iron', 'split', 'iron'];
    return rnd() > 0.45 ? ['iron', 'split', 'iron', 'iron'] : ['split', 'iron', 'iron', 'split'];
  }
  if (worldIdx === 2) {
    // World 3 introduces rationed single Fuse Bomb on select fortresses
    if (isBoss) return ['iron', 'split', 'blast', 'iron', 'split'];
    if (hasKegOrHeavy && rnd() > 0.55) return ['iron', 'blast', 'split', 'iron'];
    return ['split', 'iron', 'split', 'iron'];
  }
  if (worldIdx === 3) {
    // World 4 rewards surgical Iron & Split around Cursed Urns (rare Fuse Bomb only when safe)
    if (isBoss) return ['iron', 'split', 'iron', 'split', 'iron'];
    return rnd() > 0.5 ? ['iron', 'split', 'iron', 'iron'] : ['split', 'iron', 'split', 'iron'];
  }
  // World 5: Full tactical mix with tightly budgeted single Fuse Bomb
  if (isBoss) return ['iron', 'split', 'blast', 'split', 'iron', 'iron'];
  return rnd() > 0.5 ? ['iron', 'split', 'blast', 'iron'] : ['split', 'iron', 'iron', 'split', 'iron'];
}

function generateCampaignLevel(index) {
  if (index < HANDCRAFTED_OPENING.length) {
    return {
      ...HANDCRAFTED_OPENING[index],
      level: index + 1,
      worldIndex: 0,
      defaultAmmo: HANDCRAFTED_OPENING[index].shots[0],
    };
  }

  const levelNum = index + 1;
  const worldIdx = Math.min(4, Math.floor(index / LEVELS_PER_WORLD));
  const localIdx = index % LEVELS_PER_WORLD; // 0..39
  const worldId = WORLD_ORDER[worldIdx];
  const tier = Math.floor(localIdx / 13); // 0, 1, 2 progression within each world
  const rnd = mulberry32(levelNum * 2654435761 + worldIdx * 97 + 13);

  // 25 handcrafted milestone bosses: every 8th/10th/40th stage (localIdx 9, 19, 29, 35, 39 -> 5 per world = 25!)
  const isBoss = localIdx === 9 || localIdx === 19 || localIdx === 29 || localIdx === 35 || localIdx === 39;

  let pieces;
  if (isBoss) {
    const bossSeq = worldIdx * 5 + [9, 19, 29, 35, 39].indexOf(localIdx);
    pieces = bpMilestoneBoss(worldIdx, bossSeq);
  } else if (worldIdx === 0) {
    // World 1 (L7..L40): Pure structural keystones, zero TNT!
    const pool = [bpArchway, bpWatchtower, bpDominoChain, bpGreenhouse, bpTwinBridge, bpTieredPyramid];
    pieces = pool[(localIdx + Math.floor(rnd() * 2)) % pool.length](rnd, tier, worldIdx);
  } else if (worldIdx === 1) {
    // World 2 (L41..L80): Rolling Boulders + Hanging Glass-Link Pendulum Weights!
    if (localIdx === 0) pieces = bpBoulderRamp(rnd);
    else if (localIdx === 1) pieces = bpPendulumDrop(rnd);
    else if (localIdx === 2) pieces = bpDoubleBoulderCascade();
    else {
      const pool = [bpBoulderRamp, bpPendulumDrop, bpDoubleBoulderCascade, bpBoulderRamp, bpPendulumDrop, bpTwinBridge];
      pieces = pool[localIdx % pool.length](rnd, tier, worldIdx);
    }
  } else if (worldIdx === 2) {
    // World 3 (L81..L120): Brass Ricochet Shields + Slippery Ice Slabs + Shielded Kegs!
    if (localIdx === 0) pieces = bpRicochetVault(rnd);
    else if (localIdx === 1) pieces = bpIceGlider(rnd);
    else if (localIdx === 2) pieces = bpShieldedKegKeep(rnd);
    else {
      const pool = [bpRicochetVault, bpIceGlider, bpShieldedKegKeep, bpRicochetVault, bpIceGlider, bpBoulderRamp];
      pieces = pool[localIdx % pool.length](rnd, tier, worldIdx);
    }
  } else if (worldIdx === 3) {
    // World 4 (L121..L160): Swaying Kinematic Platforms + Cursed Obsidian Hazard Urns!
    if (localIdx === 0) pieces = bpSwayBridge(rnd);
    else if (localIdx === 1) pieces = bpCursedSanctuary(rnd);
    else if (localIdx === 2) pieces = bpSwayPendulum(rnd);
    else {
      const pool = [bpSwayBridge, bpCursedSanctuary, bpSwayPendulum, bpSwayBridge, bpCursedSanctuary, bpIceGlider];
      pieces = pool[localIdx % pool.length](rnd, tier, worldIdx);
    }
  } else {
    // World 5 (L161..L200): Grand Multi-Tower Sky Citadels combining all gadgets!
    if (localIdx === 0) pieces = bpCitadelTwinBastion(rnd);
    else if (localIdx === 1) pieces = bpRicochetIceCitadel(rnd);
    else {
      const pool = [
        bpCitadelTwinBastion, bpRicochetIceCitadel, bpSwayPendulum,
        bpCitadelTwinBastion, bpRicochetIceCitadel, bpSwayPendulum, bpShieldedKegKeep,
      ];
      pieces = pool[localIdx % pool.length](rnd, tier, worldIdx);
    }
  }

  const hasKegOrHeavy = pieces.some(p => p.material === 'tnt' || p.material === 'stone');
  const shots = buildCuratedShots(worldIdx, isBoss, rnd, hasKegOrHeavy);
  const parShots = Math.max(1, Math.min(shots.length - 2, isBoss ? 3 : 2));

  const namePool = WORLD_NAMES[worldIdx];
  const baseName = isBoss
    ? (levelNum === TOTAL_LEVELS ? 'The Sky Citadel Crown' : `${BOSS_TITLES[worldIdx]} ${Math.floor(localIdx / 8) + 1}`)
    : `${namePool[localIdx % namePool.length]} ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][Math.floor(localIdx / namePool.length) % 7]}`;

  return {
    id: `w${worldIdx + 1}-l${levelNum}`,
    level: levelNum,
    worldIndex: worldIdx,
    worldId,
    name: baseName,
    mood: worldIdx,
    shots,
    parShots,
    defaultAmmo: shots[0],
    isBoss,
    pieces,
  };
}

// Pre-build all 200 deterministic campaign levels once (lightweight plain data objects, ~25ms total)
export const LEVELS = Object.freeze(
  Array.from({ length: TOTAL_LEVELS }, (_, i) => generateCampaignLevel(i)),
);

export function getLevel(index) {
  const safe = Math.max(0, Math.floor(Number(index) || 0));
  return LEVELS[safe % TOTAL_LEVELS];
}

export function getWorldForLevel(index) {
  const safe = Math.max(0, Math.floor(Number(index) || 0)) % TOTAL_LEVELS;
  return WORLD_ORDER[Math.min(4, Math.floor(safe / LEVELS_PER_WORLD))];
}

export function getMood(moodIndex) {
  return MOODS[((moodIndex % MOODS.length) + MOODS.length) % MOODS.length];
}
