// Sand Carve: 8 curated zero-text levels with rotating strata palettes.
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

export const LEVELS = [
  // Level 1: Pure joyful carve — 10 bright marbles straight into the bottom chute.
  {
    id: 1,
    palette: 0,
    quota: 8,
    spawns: [{ u: 0.30, v: 0.14, count: 10, r: 0.115 }],
    pockets: [],
    rocks: [],
    pinwheels: [],
    gates: [],
    voids: [],
  },

  // Level 2: Sleeping Pockets — wake two gray pockets along a curvy path.
  {
    id: 2,
    palette: 1,
    quota: 14,
    spawns: [{ u: 0.28, v: 0.13, count: 6, r: 0.095 }],
    pockets: [
      { u: 0.68, v: 0.40, count: 6, r: 0.095 },
      { u: 0.32, v: 0.67, count: 6, r: 0.095 },
    ],
    rocks: [],
    pinwheels: [],
    gates: [],
    voids: [],
  },

  // Level 3: Indestructible Rock Barriers — smooth S-curve zigzag around metallic ledges.
  {
    id: 3,
    palette: 2,
    quota: 13,
    spawns: [{ u: 0.25, v: 0.13, count: 10, r: 0.11 }],
    pockets: [
      { u: 0.74, v: 0.50, count: 6, r: 0.095 },
    ],
    rocks: [
      { u0: 0.06, v0: 0.34, u1: 0.60, v1: 0.39, r: 0.036 },
      { u0: 0.40, v0: 0.68, u1: 0.94, v1: 0.63, r: 0.036 },
    ],
    pinwheels: [],
    gates: [],
    voids: [],
  },

  // Level 4: Spinning Pinwheel Bumper — rotating glowing paddle wheel flicks marbles across a rock divider.
  {
    id: 4,
    palette: 3,
    quota: 13,
    spawns: [{ u: 0.50, v: 0.13, count: 10, r: 0.11 }],
    pockets: [
      { u: 0.24, v: 0.66, count: 6, r: 0.095 },
    ],
    rocks: [
      { u0: 0.64, v0: 0.36, u1: 0.94, v1: 0.42, r: 0.034 },
      { u0: 0.06, v0: 0.40, u1: 0.32, v1: 0.46, r: 0.034 },
    ],
    pinwheels: [
      { u: 0.50, v: 0.53, radius: 0.135, speed: 2.3, blades: 4 },
    ],
    gates: [],
    voids: [],
  },

  // Level 5: Multiplier Gates — glowing neon x2 and +5 arches for a huge overflowing AR cascade.
  {
    id: 5,
    palette: 4,
    quota: 18,
    spawns: [{ u: 0.50, v: 0.13, count: 8, r: 0.105 }],
    pockets: [],
    rocks: [
      { u0: 0.08, v0: 0.38, u1: 0.30, v1: 0.43, r: 0.032 },
      { u0: 0.70, v0: 0.38, u1: 0.92, v1: 0.43, r: 0.032 },
    ],
    pinwheels: [],
    gates: [
      { u: 0.50, v: 0.42, width: 0.24, mode: 'mul', value: 2, label: 'x2', color: 0x00e5ff },
      { u: 0.50, v: 0.71, width: 0.24, mode: 'add', value: 5, label: '+5', color: 0xff4081 },
    ],
    voids: [],
  },

  // Level 6: Void Pit & Twin Pockets — curve tunnels cleanly around a dark swirling hazard pit.
  {
    id: 6,
    palette: 5,
    quota: 15,
    spawns: [{ u: 0.50, v: 0.13, count: 10, r: 0.11 }],
    pockets: [
      { u: 0.22, v: 0.46, count: 6, r: 0.092 },
      { u: 0.78, v: 0.46, count: 6, r: 0.092 },
    ],
    rocks: [
      { u0: 0.38, v0: 0.32, u1: 0.62, v1: 0.32, r: 0.030 },
    ],
    pinwheels: [],
    gates: [],
    voids: [
      { u: 0.50, v: 0.58, r: 0.088 },
    ],
  },

  // Level 7: Pinwheel + Multiplier + Void Combo.
  {
    id: 7,
    palette: 6,
    quota: 20,
    spawns: [{ u: 0.26, v: 0.13, count: 8, r: 0.105 }],
    pockets: [
      { u: 0.76, v: 0.28, count: 6, r: 0.092 },
    ],
    rocks: [
      { u0: 0.06, v0: 0.40, u1: 0.38, v1: 0.46, r: 0.032 },
      { u0: 0.66, v0: 0.74, u1: 0.94, v1: 0.68, r: 0.032 },
    ],
    pinwheels: [
      { u: 0.56, v: 0.48, radius: 0.125, speed: -2.4, blades: 4 },
    ],
    gates: [
      { u: 0.32, v: 0.70, width: 0.24, mode: 'add', value: 5, label: '+5', color: 0xffd43b },
    ],
    voids: [
      { u: 0.76, v: 0.56, r: 0.078 },
    ],
  },

  // Level 8: Grand Prism Finale — twin pinwheels, x2 gate, twin pockets, and side voids!
  {
    id: 8,
    palette: 7,
    quota: 26,
    spawns: [{ u: 0.50, v: 0.12, count: 10, r: 0.11 }],
    pockets: [
      { u: 0.22, v: 0.34, count: 6, r: 0.09 },
      { u: 0.78, v: 0.34, count: 6, r: 0.09 },
    ],
    rocks: [
      { u0: 0.40, v0: 0.28, u1: 0.60, v1: 0.28, r: 0.028 },
    ],
    pinwheels: [
      { u: 0.30, v: 0.56, radius: 0.115, speed: 2.3, blades: 4 },
      { u: 0.70, v: 0.56, radius: 0.115, speed: -2.3, blades: 4 },
    ],
    gates: [
      { u: 0.50, v: 0.74, width: 0.26, mode: 'mul', value: 2, label: 'x2', color: 0x00e5ff },
    ],
    voids: [
      { u: 0.14, v: 0.74, r: 0.068 },
      { u: 0.86, v: 0.74, r: 0.068 },
    ],
  },
];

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

// Guaranteed-solvable procedural stage generator for Level 9, 10, 11, ...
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
  return {
    id: n + 1,
    endless: true,
    palette,
    quota,
    spawns,
    pockets,
    rocks,
    pinwheels,
    gates,
    voids,
  };
}

// Unified level lookup: 0..7 return handcrafted levels; 8+ synthesize deterministic Endless levels.
export function getLevel(index) {
  const safe = Math.max(0, Math.floor(index));
  if (safe < LEVELS.length) return LEVELS[safe];
  return generateEndlessLevel(safe);
}

