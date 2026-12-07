// Sand Carve: 20 curated zero-text levels with rotating strata palettes, then endless ones.
// All coordinates are normalized board coordinates:
//   u in [0, 1] (left -> right)
//   v in [0, 1] (top  -> bottom; chute exit sits centered at u = 0.50, v = 0.97)

export const MARBLE_COLORS = [
  0xff3366, // vivid ruby coral
  0x00d9ff, // electric lagoon cyan
  0xffca28, // sunlit marigold
  0x2ee67a, // bright emerald mint
  0x3d7eff, // cobalt sapphire
  0xb266ff, // royal amethyst
];

export const DORMANT_COLOR = 0x7b8594;
export const GOLDEN_COLOR = 0xffd54f;

// 8 curated realistic kinetic-sand mineral palettes (Earth & Ocean geological strata)
export const PALETTES = [
  // 1: Sahara Gold & Terracotta
  { name: 'Sahara Terracotta', stops: ['#f0d39a', '#dda35e', '#c66b3d', '#9e472d', '#e4b876'], crumb: 0xd58a4c, dust: 0xf0d0a0, accent: 0xffb74d },
  // 2: Coastal Tide & Sea-Glass
  { name: 'Coastal Tide', stops: ['#ece1c4', '#a8d5cf', '#4fa8ad', '#2b7a88', '#d9c59a'], crumb: 0x6eb6b5, dust: 0xd9ece6, accent: 0x26c6da },
  // 3: Sedona Red Canyon
  { name: 'Sedona Canyon', stops: ['#efd7b4', '#d88c5a', '#bd563c', '#8f3a32', '#df9f6c'], crumb: 0xc96c48, dust: 0xebc29d, accent: 0xff7043 },
  // 4: Pacific Cove
  { name: 'Pacific Cove', stops: ['#e8dec8', '#9ec5bf', '#5f8f9b', '#3b6475', '#cfc1a3'], crumb: 0x78a3aa, dust: 0xd5e3e0, accent: 0x4dd0e1 },
  // 5: Amber & Basalt
  { name: 'Amber Basalt', stops: ['#e9c47c', '#c88c48', '#7d6b66', '#4c464a', '#d7a55e'], crumb: 0xc48c4d, dust: 0xe3cca0, accent: 0xffca28 },
  // 6: Oasis Moss & Sandstone
  { name: 'Oasis Sandstone', stops: ['#ebe0be', '#9fb886', '#c99e67', '#678c6c', '#d8c292'], crumb: 0x9ab07e, dust: 0xdfd9be, accent: 0x9ccc65 },
  // 7: Mediterranean Clay & Azure
  { name: 'Aegean Clay', stops: ['#f1e3c6', '#d9845b', '#4d98b5', '#b85c45', '#e4c291'], crumb: 0xcc7f5b, dust: 0xead6b8, accent: 0x40c4ff },
  // 8: Grand Mineral Strata
  { name: 'Grand Strata', stops: ['#edd39c', '#58b3b0', '#cf6e4e', '#7484a6', '#e2b270'], crumb: 0xd1945c, dust: 0xe8d9bc, accent: 0xffb74d },
];

// 20 hand-made levels (Kas 2026-12-07: "quite easy and straightforward, so any child can do it").
// One new idea at a time, never more than one new thing per level, quotas well under the marbles
// available. `paths` is one way to finish each level (polylines of [u, v]); the unit tests carve
// them and play every level to the end, so every level is proven finishable.
// Order: 1-5 just dig · 6-7 sleeping marbles · 8-10 rocks · 11-12 spinning wheel ·
//        13-15 bonus gates · 16-17 holes to avoid · 18-20 a bit of everything.
// Rock bars always slope (Kas 2026-12-07: marbles sat still on flat or nearly flat bars).
// A bar flatter than ROCK_MIN_SLOPE (v per u) is turned about its middle to that slope;
// it keeps the way it already leant, and a flat bar leans down towards the board's middle.
export const ROCK_MIN_SLOPE = 0.3;
export function slantRock(r, flip = false) {
  const du = r.u1 - r.u0, dv = r.v1 - r.v0;
  if (Math.abs(du) < 1e-6 || Math.abs(dv / du) >= ROCK_MIN_SLOPE) return r;
  const cu = (r.u0 + r.u1) / 2, cv = (r.v0 + r.v1) / 2;
  let sign = Math.abs(dv) > 1e-4 ? Math.sign(dv / du) : (cu < 0.5 ? 1 : -1);
  if (Math.abs(cu - 0.5) < 0.02 && Math.abs(dv) <= 1e-4 && flip) sign = -sign;
  const half = (ROCK_MIN_SLOPE * du) / 2 * sign;
  return { ...r, v0: cv - half, v1: cv + half };
}

const L = (id, palette, quota, parts, paths) => ({
  id, palette, quota,
  spawns: parts.spawns || [], pockets: parts.pockets || [], rocks: (parts.rocks || []).map(r => slantRock(r, id % 2 === 0)),
  pinwheels: parts.pinwheels || [], gates: parts.gates || [], voids: parts.voids || [],
  bumpers: parts.bumpers || [], paints: parts.paints || [], gems: parts.gems || [],
  paths,
});
const DOWN = [[0.50, 0.13], [0.50, 0.97]];

export const LEVELS = [
  // 1-5: just dig a path to the chute
  L(1, 0, 5, { spawns: [{ u: 0.50, v: 0.14, count: 8, r: 0.11 }] }, [DOWN]),
  L(2, 1, 5, { spawns: [{ u: 0.30, v: 0.14, count: 8, r: 0.11 }] },
    [[[0.30, 0.14], [0.30, 0.30], [0.50, 0.75], [0.50, 0.97]]]),
  L(3, 2, 6, { spawns: [{ u: 0.72, v: 0.14, count: 9, r: 0.11 }] },
    [[[0.72, 0.14], [0.72, 0.32], [0.42, 0.62], [0.50, 0.97]]]),
  L(4, 3, 8, { spawns: [{ u: 0.24, v: 0.14, count: 6, r: 0.10 }, { u: 0.76, v: 0.14, count: 6, r: 0.10 }] },
    [[[0.24, 0.14], [0.24, 0.30], [0.50, 0.62], [0.50, 0.97]], [[0.76, 0.14], [0.76, 0.30], [0.50, 0.62]]]),
  L(5, 4, 7, { spawns: [{ u: 0.22, v: 0.13, count: 10, r: 0.11 }] },
    [[[0.22, 0.13], [0.22, 0.30], [0.72, 0.52], [0.40, 0.78], [0.50, 0.97]]]),

  // 6-7: sleeping grey marbles wake up when a marble touches them
  L(6, 5, 9, { spawns: [{ u: 0.50, v: 0.13, count: 6, r: 0.10 }], pockets: [{ u: 0.50, v: 0.50, count: 6, r: 0.095 }] },
    [DOWN]),
  L(7, 6, 10, { spawns: [{ u: 0.28, v: 0.13, count: 6, r: 0.10 }], pockets: [{ u: 0.70, v: 0.50, count: 7, r: 0.095 }] },
    [[[0.28, 0.13], [0.28, 0.28], [0.70, 0.50], [0.52, 0.76], [0.50, 0.97]]]),

  // 8-10: rocks can't be dug, so dig around them
  L(8, 7, 6, { spawns: [{ u: 0.50, v: 0.13, count: 10, r: 0.11 }], rocks: [{ u0: 0.28, v0: 0.43, u1: 0.68, v1: 0.55, r: 0.034 }] },
    [[[0.50, 0.13], [0.50, 0.30], [0.84, 0.42], [0.84, 0.58], [0.50, 0.82], [0.50, 0.97]]]),
  L(9, 0, 10, {
    spawns: [{ u: 0.25, v: 0.13, count: 8, r: 0.105 }],
    pockets: [{ u: 0.76, v: 0.56, count: 6, r: 0.092 }],
    rocks: [{ u0: 0.06, v0: 0.40, u1: 0.56, v1: 0.46, r: 0.034 }],
  }, [[[0.25, 0.13], [0.25, 0.24], [0.76, 0.38], [0.76, 0.56], [0.50, 0.80], [0.50, 0.97]]]),
  L(10, 1, 11, {
    spawns: [{ u: 0.25, v: 0.13, count: 10, r: 0.11 }],
    pockets: [{ u: 0.74, v: 0.50, count: 6, r: 0.095 }],
    rocks: [
      { u0: 0.06, v0: 0.34, u1: 0.60, v1: 0.39, r: 0.036 },
      { u0: 0.40, v0: 0.68, u1: 0.94, v1: 0.63, r: 0.036 },
    ],
  }, [[[0.25, 0.13], [0.25, 0.22], [0.78, 0.30], [0.78, 0.52], [0.24, 0.66], [0.30, 0.82], [0.50, 0.97]]]),

  // 11-12: a spinning wheel flicks marbles about
  L(11, 2, 6, { spawns: [{ u: 0.50, v: 0.13, count: 10, r: 0.11 }], pinwheels: [{ u: 0.50, v: 0.52, radius: 0.12, speed: 2.0, blades: 4 }] },
    [DOWN]),
  L(12, 3, 11, {
    spawns: [{ u: 0.50, v: 0.13, count: 10, r: 0.11 }],
    pockets: [{ u: 0.50, v: 0.78, count: 6, r: 0.09 }],
    rocks: [
      { u0: 0.64, v0: 0.36, u1: 0.94, v1: 0.42, r: 0.034 },
      { u0: 0.06, v0: 0.40, u1: 0.32, v1: 0.46, r: 0.034 },
    ],
    pinwheels: [{ u: 0.50, v: 0.50, radius: 0.13, speed: 2.2, blades: 4 }],
  }, [DOWN]),

  // 13-15: bonus gates make more marbles
  L(13, 4, 10, {
    spawns: [{ u: 0.50, v: 0.13, count: 8, r: 0.105 }],
    gates: [{ u: 0.50, v: 0.55, width: 0.26, mode: 'add', value: 5, label: '+5', color: 0xff4081 }],
  }, [DOWN]),
  L(14, 5, 11, {
    spawns: [{ u: 0.50, v: 0.13, count: 7, r: 0.10 }],
    gates: [{ u: 0.50, v: 0.50, width: 0.26, mode: 'mul', value: 2, label: 'x2', color: 0x00e5ff }],
  }, [DOWN]),
  L(15, 6, 16, {
    spawns: [{ u: 0.50, v: 0.13, count: 8, r: 0.105 }],
    rocks: [
      { u0: 0.08, v0: 0.38, u1: 0.30, v1: 0.43, r: 0.032 },
      { u0: 0.70, v0: 0.38, u1: 0.92, v1: 0.43, r: 0.032 },
    ],
    gates: [
      { u: 0.50, v: 0.42, width: 0.24, mode: 'mul', value: 2, label: 'x2', color: 0x00e5ff },
      { u: 0.50, v: 0.71, width: 0.24, mode: 'add', value: 5, label: '+5', color: 0xff4081 },
    ],
  }, [DOWN]),

  // 16-17: swirling holes swallow marbles, so dig around them
  L(16, 7, 7, { spawns: [{ u: 0.30, v: 0.13, count: 10, r: 0.11 }], voids: [{ u: 0.76, v: 0.50, r: 0.08 }] },
    [[[0.30, 0.13], [0.30, 0.55], [0.50, 0.80], [0.50, 0.97]]]),
  L(17, 0, 6, { spawns: [{ u: 0.50, v: 0.13, count: 10, r: 0.11 }], voids: [{ u: 0.50, v: 0.52, r: 0.07 }] },
    [[[0.50, 0.13], [0.50, 0.20], [0.20, 0.30], [0.20, 0.80], [0.50, 0.95], [0.50, 0.97]]]),

  // 18-20: a bit of everything
  L(18, 1, 13, {
    spawns: [{ u: 0.50, v: 0.13, count: 10, r: 0.11 }],
    pockets: [{ u: 0.22, v: 0.46, count: 6, r: 0.092 }, { u: 0.78, v: 0.46, count: 6, r: 0.092 }],
    rocks: [{ u0: 0.38, v0: 0.36, u1: 0.62, v1: 0.29, r: 0.030 }],
    voids: [{ u: 0.50, v: 0.58, r: 0.085 }],
  }, [
    [[0.50, 0.13], [0.50, 0.24], [0.22, 0.30], [0.22, 0.46], [0.24, 0.70], [0.50, 0.86], [0.50, 0.97]],
    [[0.50, 0.24], [0.78, 0.30], [0.78, 0.46], [0.76, 0.70], [0.50, 0.86]],
  ]),
  L(19, 2, 16, {
    spawns: [{ u: 0.30, v: 0.12, count: 8, r: 0.105 }],
    pockets: [{ u: 0.30, v: 0.30, count: 6, r: 0.09 }],
    rocks: [
      { u0: 0.06, v0: 0.44, u1: 0.40, v1: 0.48, r: 0.032 },
      { u0: 0.70, v0: 0.76, u1: 0.94, v1: 0.70, r: 0.032 },
    ],
    pinwheels: [{ u: 0.62, v: 0.54, radius: 0.11, speed: -2.2, blades: 4 }],
    gates: [{ u: 0.50, v: 0.80, width: 0.26, mode: 'add', value: 5, label: '+5', color: 0xffd43b }],
    voids: [{ u: 0.88, v: 0.58, r: 0.06 }],
  }, [[[0.30, 0.12], [0.30, 0.36], [0.56, 0.44], [0.62, 0.54], [0.50, 0.80], [0.50, 0.97]]]),
  L(20, 3, 20, {
    spawns: [{ u: 0.50, v: 0.12, count: 10, r: 0.11 }],
    pockets: [{ u: 0.22, v: 0.34, count: 6, r: 0.09 }, { u: 0.78, v: 0.34, count: 6, r: 0.09 }],
    rocks: [{ u0: 0.40, v0: 0.28, u1: 0.60, v1: 0.28, r: 0.028 }],
    pinwheels: [
      { u: 0.30, v: 0.56, radius: 0.11, speed: 2.2, blades: 4 },
      { u: 0.70, v: 0.56, radius: 0.11, speed: -2.2, blades: 4 },
    ],
    gates: [{ u: 0.50, v: 0.76, width: 0.26, mode: 'mul', value: 2, label: 'x2', color: 0x00e5ff }],
    voids: [{ u: 0.12, v: 0.78, r: 0.06 }, { u: 0.88, v: 0.78, r: 0.06 }],
  }, [
    [[0.50, 0.12], [0.50, 0.20], [0.22, 0.26], [0.22, 0.34], [0.30, 0.56], [0.50, 0.70], [0.50, 0.97]],
    [[0.50, 0.20], [0.78, 0.26], [0.78, 0.34], [0.70, 0.56], [0.50, 0.70]],
  ]),
];

// Simple extras (Kas 2026-12-07: "the main satisfaction for kids comes from clearing the sand";
// keep the screen tidy). Gems are buried in the sand and sink into the cave when dug free, which rewards
// clearing more sand; most sit off the path. One bouncy pad or paint bar now and then, never
// more than one extra object per level besides the gems.
const PINK = 0xff7eb6;
const EXTRAS = {
  1: { gems: [{ u: 0.62, v: 0.45 }] },
  2: { gems: [{ u: 0.66, v: 0.30 }] },
  3: { gems: [{ u: 0.25, v: 0.45 }], paints: [{ u: 0.46, v: 0.80, width: 0.22, color: 0xffd43b }] },
  4: { gems: [{ u: 0.50, v: 0.32 }] },
  5: { gems: [{ u: 0.80, v: 0.25 }], bumpers: [{ u: 0.74, v: 0.54, r: 0.035, color: PINK }] },
  6: { gems: [{ u: 0.25, v: 0.62 }, { u: 0.78, v: 0.35 }] },
  7: { gems: [{ u: 0.20, v: 0.75 }] },
  8: { gems: [{ u: 0.20, v: 0.30 }] },
  9: { gems: [{ u: 0.40, v: 0.62 }], paints: [{ u: 0.76, v: 0.43, width: 0.18, color: 0x2ee67a }] },
  10: { gems: [{ u: 0.55, v: 0.50 }] },
  11: { gems: [{ u: 0.25, v: 0.40 }, { u: 0.75, v: 0.75 }] },
  12: { gems: [{ u: 0.80, v: 0.60 }] },
  13: { gems: [{ u: 0.25, v: 0.75 }], bumpers: [{ u: 0.50, v: 0.33, r: 0.035, color: PINK }] },
  14: { gems: [{ u: 0.78, v: 0.30 }] },
  15: { gems: [{ u: 0.20, v: 0.60 }, { u: 0.80, v: 0.60 }] },
  16: { gems: [{ u: 0.60, v: 0.25 }] },
  17: { gems: [{ u: 0.80, v: 0.75 }] },
  18: { gems: [{ u: 0.90, v: 0.20 }], paints: [{ u: 0.23, v: 0.60, width: 0.16, color: 0xb266ff }] },
  19: { gems: [{ u: 0.15, v: 0.25 }] },
  20: { gems: [{ u: 0.50, v: 0.42 }, { u: 0.12, v: 0.55 }] },
};
for (const lvl of LEVELS) Object.assign(lvl, EXTRAS[lvl.id] || {});

// Gate and paint bars are carved on a slant (Kas 2026-12-07: marbles got stuck in flat bars).
// Slope in v per u, lower end towards the middle of the board (where the chute is).
export const BAR_SLOPE = 0.4;
export const barTilt = b => b.tilt ?? (b.u < 0.5 ? BAR_SLOPE : -BAR_SLOPE);

// Four kinds of gem (Kas 2026-12-07), each with its own shape and colour and its own lock
// shape in the wall. A level uses one or two of them; the two in one level always differ.
export const GEM_TYPES = [
  { id: 'diamond', color: 0x7cf7ff },
  { id: 'ruby', color: 0xff4f6d },
  { id: 'emerald', color: 0x3ee08a },
  { id: 'topaz', color: 0xffcf3e },
];
function typedGems(gems, id) {
  return gems.map((g, i) => {
    const type = g.type ?? GEM_TYPES[(id - 1 + i * 2) % GEM_TYPES.length].id;
    return { ...g, type, color: GEM_TYPES.find(t => t.id === type).color };
  });
}
for (const lvl of LEVELS) lvl.gems = typedGems(lvl.gems, lvl.id);

// Deterministic fast PRNG (Mulberry32) so endless levels stay identical on Reset
function seededRng(seed) {
  let a = (seed * 2654435761 + 1013904223) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Procedural stage generator for Level 21, 22, 23, ...
export function generateEndlessLevel(levelIdx) {
  const n = Math.max(LEVELS.length, Math.floor(levelIdx));
  const rng = seededRng(n + 17);
  const rand = (lo, hi) => lo + rng() * (hi - lo);
  const flip = rng() < 0.5 ? 1 : -1;
  const mirrorU = u => (flip < 0 ? 1 - u : u);

  // Rotate mineral palettes cleanly with zero back-to-back repeats
  const palette = ((n - LEVELS.length) * 3 + 1) % PALETTES.length;
  const template = (n - LEVELS.length) % 4;
  const gateColors = [0x00e5ff, 0xff4081, 0xffd43b, 0x2ee67a];

  let spawns = [];
  let pockets = [];
  let rocks = [];
  let pinwheels = [];
  let gates = [];
  let voids = [];
  let potential = 0;

  if (template === 0) {
    // Template A: Zigzag Sandstone Canyon (2 opposing shelves + mid pocket + optional lower +5 gate)
    const sCount = 9 + Math.floor(rng() * 3);
    spawns = [{ u: mirrorU(rand(0.22, 0.34)), v: 0.13, count: sCount, r: 0.105 }];
    pockets = [{ u: mirrorU(rand(0.68, 0.78)), v: rand(0.46, 0.54), count: 6, r: 0.092 }];
    rocks = [
      { u0: mirrorU(0.06), v0: rand(0.30, 0.35), u1: mirrorU(rand(0.52, 0.60)), v1: rand(0.36, 0.41), r: 0.032 },
      { u0: mirrorU(rand(0.40, 0.48)), v0: rand(0.64, 0.69), u1: mirrorU(0.94), v1: rand(0.58, 0.64), r: 0.032 },
    ];
    if (rng() > 0.35) {
      gates = [{ u: mirrorU(rand(0.30, 0.46)), v: 0.76, width: 0.24, mode: 'add', value: 5, label: '+5', color: gateColors[n % gateColors.length] }];
      potential = sCount + 6 + 5;
    } else {
      potential = sCount + 6;
    }
  } else if (template === 1) {
    // Template B: Twin-Stream Pinwheel Playground
    const sCount = 9 + Math.floor(rng() * 3);
    spawns = [{ u: rand(0.42, 0.58), v: 0.13, count: sCount, r: 0.108 }];
    pockets = [
      { u: 0.22, v: rand(0.56, 0.66), count: 5, r: 0.088 },
      { u: 0.78, v: rand(0.56, 0.66), count: 5, r: 0.088 },
    ];
    rocks = [
      { u0: 0.06, v0: 0.34, u1: rand(0.28, 0.34), v1: 0.40, r: 0.030 },
      { u0: rand(0.66, 0.72), v0: 0.40, u1: 0.94, v1: 0.34, r: 0.030 },
    ];
    const speed = (2.1 + rng() * 0.7) * flip;
    pinwheels = [
      { u: 0.50, v: rand(0.48, 0.55), radius: 0.125, speed, blades: 4 },
    ];
    if (rng() > 0.5) {
      gates = [{ u: 0.50, v: 0.77, width: 0.25, mode: 'add', value: 5, label: '+5', color: gateColors[(n + 1) % gateColors.length] }];
      potential = sCount + 10 + 5;
    } else {
      potential = sCount + 10;
    }
  } else if (template === 2) {
    // Template C: Overflow Multiplier Gate Cascade
    const sCount = 8 + Math.floor(rng() * 3);
    spawns = [{ u: mirrorU(rand(0.36, 0.52)), v: 0.13, count: sCount, r: 0.105 }];
    pockets = [{ u: mirrorU(rand(0.72, 0.80)), v: rand(0.34, 0.42), count: 5, r: 0.088 }];
    rocks = [
      { u0: 0.06, v0: 0.36, u1: 0.26, v1: 0.42, r: 0.030 },
      { u0: 0.74, v0: 0.64, u1: 0.94, v1: 0.58, r: 0.030 },
    ];
    const upperMul = rng() > 0.4;
    gates = [
      {
        u: mirrorU(rand(0.44, 0.56)), v: 0.43, width: 0.24,
        mode: upperMul ? 'mul' : 'add', value: upperMul ? 2 : 5,
        label: upperMul ? 'x2' : '+5', color: gateColors[n % gateColors.length],
      },
      {
        u: mirrorU(rand(0.42, 0.56)), v: 0.72, width: 0.25,
        mode: 'add', value: 5, label: '+5', color: gateColors[(n + 2) % gateColors.length],
      },
    ];
    potential = (upperMul ? sCount * 2 : sCount + 5) + 5 + 5;
  } else {
    // Template D: Safe-Corridor Void Slalom (wide bypasses + twin pockets + bonus lower spinner)
    const sCount = 10 + Math.floor(rng() * 2);
    spawns = [{ u: 0.50, v: 0.13, count: sCount, r: 0.108 }];
    pockets = [
      { u: 0.20, v: rand(0.40, 0.48), count: 6, r: 0.090 },
      { u: 0.80, v: rand(0.40, 0.48), count: 6, r: 0.090 },
    ];
    rocks = [
      { u0: 0.39, v0: 0.31, u1: 0.61, v1: 0.31, r: 0.028 },
    ];
    voids = [
      { u: 0.50, v: rand(0.54, 0.60), r: 0.076 },
    ];
    if (rng() > 0.45) {
      pinwheels = [{ u: mirrorU(0.28), v: 0.72, radius: 0.105, speed: 2.2 * flip, blades: 4 }];
    }
    potential = sCount + 12;
  }

  const quota = Math.max(12, Math.min(28, Math.round(potential * 0.68)));
  // One or two buried gems (Kas 2026-12-07: gems after level 20 too), in plain sand away from
  // everything else: never on a ledge, pocket, gate, wheel or hole.
  const clearOf = (u, v) => {
    const segD = (r) => {
      const du = r.u1 - r.u0, dv = r.v1 - r.v0, L2 = du * du + dv * dv || 1e-9;
      const t = Math.max(0, Math.min(1, ((u - r.u0) * du + (v - r.v0) * dv) / L2));
      return Math.hypot(u - (r.u0 + t * du), v - (r.v0 + t * dv)) - r.r;
    };
    if (spawns.some(o => Math.hypot(u - o.u, v - o.v) < o.r + 0.07)) return false;
    if (pockets.some(o => Math.hypot(u - o.u, v - o.v) < o.r + 0.07)) return false;
    if (rocks.some(r => segD(r) < 0.06)) return false;
    if (pinwheels.some(o => Math.hypot(u - o.u, v - o.v) < (o.radius ?? o.r ?? 0.1) + 0.07)) return false;
    if (voids.some(o => Math.hypot(u - o.u, v - o.v) < (o.r ?? 0.06) + 0.07)) return false;
    if (gates.some(o => Math.abs(v - o.v) < 0.08 && Math.abs(u - o.u) < o.width / 2 + 0.06)) return false;
    return Math.abs(u - 0.5) > 0.12 || v < 0.75; // keep out of the drop to the chute
  };
  const gems = [];
  const wantGems = 1 + (n % 2);
  for (let tries = 0; tries < 200 && gems.length < wantGems; tries++) {
    const u = rand(0.12, 0.88), v = rand(0.2, 0.82);
    if (clearOf(u, v) && gems.every(g => Math.hypot(u - g.u, v - g.v) > 0.25)) gems.push({ u, v });
  }

  return {
    id: n + 1,
    endless: true,
    gems: typedGems(gems, n + 1),
    palette,
    quota,
    spawns,
    pockets,
    rocks: rocks.map(r => slantRock(r, n % 2 === 0)),
    pinwheels,
    gates,
    voids,
  };
}

// Unified level lookup: 0..19 return handcrafted levels; 20+ synthesize deterministic Endless levels.
export function getLevel(index) {
  const safe = Math.max(0, Math.floor(index));
  if (safe < LEVELS.length) return LEVELS[safe];
  return generateEndlessLevel(safe);
}

