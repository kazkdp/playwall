// Sand Carve: 20 curated zero-text levels with rotating strata palettes, then endless ones.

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

// 5 curated high-contrast sedimentary palettes (Kas 2026-12-08), cycling across the levels.
// Stops alternate light and dark so the wavy strata pop against a sunlit passthrough room.
export const PALETTES = [
  { name: 'Terracotta Canyon', stops: ['#f6d6a8', '#c2502b', '#f2a65e', '#86301f', '#eac28c'], crumb: 0xd0703f, dust: 0xf2d2a6, accent: 0xff7043, cave: 0x4a2a22 },
  { name: 'Reef Lagoon', stops: ['#f4e7c6', '#16a2a6', '#bfeadc', '#0d6680', '#f3c58f'], crumb: 0x55b8b2, dust: 0xd8efe7, accent: 0x26c6da, cave: 0x163a48 },
  { name: 'Amethyst Geode', stops: ['#f1e4f8', '#7b48c0', '#caa7ee', '#47267a', '#f4c6e1'], crumb: 0xa57fd6, dust: 0xeadcf6, accent: 0xc77dff, cave: 0x2e1d48 },
  { name: 'Emerald Jungle', stops: ['#eff1c9', '#2d9c57', '#b6dc88', '#1b5a38', '#e3d08f'], crumb: 0x6fb86a, dust: 0xe4edc8, accent: 0x69db7c, cave: 0x1b3a2a },
  { name: 'Sunlit Sahara', stops: ['#fff1c4', '#e69c36', '#ffd978', '#b25f26', '#f8c86b'], crumb: 0xe8a94c, dust: 0xfbe6b8, accent: 0xffca28, cave: 0x4a3020 },
];

// ---- Levels (Kas 2026-12-08, studio pass part 2) ----
// Wide landscape boards: marbles flow in diagonal switchbacks over permanent stone and timber
// ledges (they can't be dug), and there are only two toys: Bouncy Mushroom Springs and Air
// Draft Fans. From level 6 on (and in every endless level) a level is a two-stage Deep Dig:
// stage 1 ends in a corked funnel; once enough marbles are in it the plug pops, the sand pans
// down to the second stratum and the funnel's marbles drop in at its top.
//
// All coordinates are normalised board coordinates of one stage:
//   u in [0, 1] (left -> right), v in [0, 1] (top -> bottom); the exit (chute or funnel) is at
//   u = 0.50, v = 0.97.
// A level: { id, palette, stages: [stage, stage?], quota (of the last stage), gems (all) }.
// A stage: { exit: 'chute' | 'funnel', quota, spawns, pockets, rocks, springs, fans, gems,
//            paths, entry? } - `paths` is one way to finish it (polylines of [u, v]); the unit
//            tests dig them and play every stage to the end on several board sizes.

// Ledges are never flatter than this real slope (rise over run in metres) on the flattest
// board the layout allows (sand aspect 0.5), so a marble never sits still on one
// (Kas 2026-12-07: marbles got stuck on flat bars).
export const ROCK_MIN_SLOPE = 0.27;
export const MIN_BOARD_ASPECT = 0.5;
export const ENTRY = { u: 0.5, v: 0.1 };          // where the funnel's marbles drop into stage 2
export const SPAWN_R = 0.085;                     // marble pocket radius (22% smaller than before)
export const POCKET_R = 0.072;

const LEDGE_R = 0.016;
const mir = (side, u) => (side < 0 ? u : 1 - u);
// Ledge from (u0, v0) to (u1, v1) in the left-hand design, mirrored for side +1.
const ledge = (side, u0, v0, u1, v1, kind) => ({ u0: mir(side, u0), v0, u1: mir(side, u1), v1, r: LEDGE_R, kind });
const vOn = (r, u) => r.v0 + ((u - r.u0) / (r.u1 - r.u0)) * (r.v1 - r.v0);
const pt = (side, u, v) => [mir(side, u), v];
// Path points along a ledge carry a third number: how far above the ledge's centre line to dig
// (board widths, so the same on every board); digPath turns it into v for the board's aspect.
export const LEDGE_LIFT = 0.062;
const on = (r, u) => [u, vOn(r, u), LEDGE_LIFT];

// Dig a stored solution path (unit tests, dev "solve"): capsules between its points.
export function digPath(field, path, rU) {
  const a = field.aspect;
  const v = p => p[1] - (p[2] || 0) / a;
  for (let k = 0; k < path.length - 1; k++) field.carveCapsule(path[k][0], v(path[k]), path[k + 1][0], v(path[k + 1]), rU);
}

// Stage pieces. `src` is where the marbles start (spawn or entry u), `side` which half of the
// board the action happens on (-1 left, +1 right). Each returns rocks/springs/fans/path.
const PIECES = {
  // Just dig: a diagonal channel to the exit
  dig(src) {
    return { path: [[src, 0.12], [src, 0.35], [0.5, 0.8], [0.5, 0.97]] };
  },
  // One sloping ledge: dig onto it, the marbles roll along it and drop off its low end
  // (it runs out to the side, so its low end is never over the exit: Kas 2026-12-08)
  ledge(src, side, kind = 'stone') {
    const r = ledge(side, 0.56, 0.30, 0.12, 0.56, kind);
    return {
      rocks: [r],
      path: [[src, 0.12], on(r, src), on(r, r.u1), pt(side, 0.075, 0.63), pt(side, 0.27, 0.84), [0.5, 0.97]],
    };
  },
  // Switchback: two ledges, the second under the first one's low end, leaning back; the second
  // one ends well to the side of the exit
  switch(src, side) {
    const a = ledge(side, 0.06, 0.15, 0.58, 0.44, 'stone');
    const b = ledge(side, 0.84, 0.52, 0.30, 0.82, 'timber');
    return {
      rocks: [a, b],
      path: [[src, 0.12], on(a, src), on(a, a.u1), pt(side, 0.66, 0.47), on(b, mir(side, 0.66)), on(b, b.u1), pt(side, 0.26, 0.87), pt(side, 0.4, 0.93), [0.5, 0.97]],
    };
  },
  // Bouncy Mushroom Spring: marbles drop down a shaft onto it and boing off towards the middle
  spring(src, side) {
    const su = mir(side, 0.24);
    return {
      springs: [{ u: su, v: 0.62, r: 0.034, dir: -side }],
      path: [[src, 0.12], [src, 0.3], [su, 0.47], [su, 0.55], pt(side, 0.4, 0.6), [0.5, 0.82], [0.5, 0.97]],
    };
  },
  // Air Draft Fan: marbles drop into its draft and are blown along a nearly flat tunnel
  fan(src, side) {
    const fu = mir(side, 0.08);
    return {
      fans: [{ u: fu, v: 0.52, angle: side < 0 ? 0 : 180, len: 0.46, w: 0.11 }],
      path: [[src, 0.12], [src, 0.22], [mir(side, 0.16), 0.46], [mir(side, 0.13), 0.53], pt(side, 0.54, 0.57), [0.5, 0.8], [0.5, 0.97]],
    };
  },
};
export const PIECE_KINDS = Object.keys(PIECES);

// Build a stage from a piece. first: the level's first stage (marbles from a spawn pocket)
// or the second (marbles from the funnel, at ENTRY). Options: spawn count, sleeping pocket.
function stage(kind, { src = 0.5, side = -1, first = true, last = true, count = 9, pocket = 0, quota = null, prev = 0 } = {}) {
  const p = PIECES[kind](src, side);
  const path = p.path;
  const pockets = [];
  if (pocket > 0) {
    // sleeping marbles sit right on the path, just under the start (the first marble down
    // wakes them); on a piece with a ledge under the start, they sleep on that ledge
    if (p.rocks?.length) {
      const [a, b] = [path[1], path[2]];
      pockets.push({ u: (a[0] + b[0]) / 2, v: (a[1] + b[1]) / 2, lift: LEDGE_LIFT * 0.9, count: pocket, r: POCKET_R });
    } else {
      const [a, b] = [path[0], path[1]];
      pockets.push({ u: (a[0] + b[0]) / 2, v: Math.max(0.27, (a[1] + b[1]) / 2), count: pocket, r: POCKET_R });
    }
  }
  const spawns = first ? [{ u: src, v: 0.12, count, r: SPAWN_R }] : [];
  const supply = (first ? count : prev) + pocket * 0.5;   // sleeping marbles only half count: not all wake
  return {
    kind, exit: last ? 'chute' : 'funnel',
    quota: quota ?? Math.max(4, Math.round(supply * (first ? 0.62 : 0.68))),
    entry: first ? null : { ...ENTRY },
    spawns, pockets, rocks: p.rocks || [], springs: p.springs || [], fans: p.fans || [],
    gems: [], paths: [path],
  };
}

// Level 4: two spawn pockets and two timber ledges making a V
function twinV() {
  const l = ledge(-1, 0.06, 0.34, 0.32, 0.56, 'timber');
  const r = ledge(1, 0.06, 0.34, 0.32, 0.56, 'timber');
  return {
    kind: 'twin', exit: 'chute', quota: 8, entry: null,
    spawns: [{ u: 0.18, v: 0.12, count: 6, r: SPAWN_R }, { u: 0.82, v: 0.12, count: 6, r: SPAWN_R }],
    pockets: [], rocks: [l, r], springs: [], fans: [], gems: [],
    paths: [
      [[0.18, 0.12], on(l, 0.18), on(l, l.u1), [0.5, 0.75], [0.5, 0.97]],
      [[0.82, 0.12], on(r, 0.82), on(r, r.u1), [0.5, 0.75]],
    ],
  };
}

// A Deep Dig level: two or three stages (screens), each but the last ending in a corked funnel
// (Kas 2026-12-08: up to three screens; slides between them, never a constant scroll)
function deep(...specs) {
  const out = [];
  specs.forEach((sp, i) => {
    const first = i === 0, last = i === specs.length - 1;
    out.push(stage(sp.kind, { ...sp, ...(first ? {} : { src: 0.5 }), first, last, prev: first ? 0 : out[i - 1].quota }));
  });
  return out;
}

// 20 hand-made levels, one new idea at a time, every one easy (quotas well under the marbles).
// 1-5 single stage: dig, diagonal, a ledge, two pockets and a V, the first switchback.
// 6-7 Deep Dig arrives (and sleeping marbles). 8 springs. 9 fans. 10-12 mixes of them on two
// screens, 13-20 three screens.
const DESIGNS = [
  [stage('dig', { src: 0.5, count: 8, quota: 5 })],
  [stage('dig', { src: 0.2, count: 8, quota: 5 })],
  [stage('ledge', { src: 0.78, side: 1, count: 9, quota: 6 })],
  [twinV()],
  [stage('switch', { src: 0.15, side: -1, count: 10, quota: 7 })],
  deep({ kind: 'dig', src: 0.3, count: 9 }, { kind: 'dig' }),
  deep({ kind: 'ledge', src: 0.75, side: 1, count: 9 }, { kind: 'dig', pocket: 5 }),
  deep({ kind: 'spring', src: 0.5, side: -1, count: 9 }, { kind: 'ledge', side: 1 }),
  deep({ kind: 'fan', src: 0.2, side: -1, count: 9 }, { kind: 'spring', side: 1 }),
  deep({ kind: 'switch', src: 0.82, side: 1, count: 10 }, { kind: 'fan', side: 1, pocket: 5 }),
  deep({ kind: 'spring', src: 0.8, side: 1, count: 10 }, { kind: 'switch', side: -1 }),
  deep({ kind: 'fan', src: 0.85, side: 1, count: 10 }, { kind: 'ledge', side: -1, pocket: 5 }),
  deep({ kind: 'switch', src: 0.2, side: -1, count: 10 }, { kind: 'dig' }, { kind: 'spring', side: -1 }),
  deep({ kind: 'ledge', src: 0.25, side: -1, count: 10, pocket: 5 }, { kind: 'spring', side: 1 }, { kind: 'fan', side: -1 }),
  deep({ kind: 'spring', src: 0.2, side: -1, count: 11 }, { kind: 'fan', side: 1 }, { kind: 'switch', side: 1 }),
  deep({ kind: 'fan', src: 0.15, side: -1, count: 11 }, { kind: 'ledge', side: 1, pocket: 4 }, { kind: 'switch', side: -1 }),
  deep({ kind: 'switch', src: 0.8, side: 1, count: 11, pocket: 5 }, { kind: 'fan', side: -1 }, { kind: 'spring', side: 1 }),
  deep({ kind: 'spring', src: 0.5, side: 1, count: 11 }, { kind: 'switch', side: -1 }, { kind: 'fan', side: 1, pocket: 5 }),
  deep({ kind: 'switch', src: 0.15, side: -1, count: 12 }, { kind: 'spring', side: 1, pocket: 4 }, { kind: 'fan', side: -1 }),
  deep({ kind: 'fan', src: 0.85, side: 1, count: 12, pocket: 5 }, { kind: 'ledge', side: -1 }, { kind: 'switch', side: 1, pocket: 5 }),
];

// ---- Gems: buried in plain sand, clear of the path, ledges, toys and the exit ----
function segDist(u, v, a, b, aspect) {
  const ax = a[0], ay = a[1] * aspect, bx = b[0], by = b[1] * aspect, px = u, py = v * aspect;
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function gemSpotClear(st, u, v) {
  const A = 0.62;
  for (const path of st.paths) for (let k = 0; k < path.length - 1; k++) if (segDist(u, v, path[k], path[k + 1], A) < 0.11) return false;
  for (const r of st.rocks) if (segDist(u, v, [r.u0, r.v0], [r.u1, r.v1], A) < r.r + 0.07) return false;
  for (const o of [...st.spawns, ...st.pockets]) if (Math.hypot(u - o.u, (v - o.v) * A) < o.r + 0.07) return false;
  for (const s of st.springs) if (Math.hypot(u - s.u, (v - s.v) * A) < s.r + 0.1) return false;
  for (const f of st.fans) if (segDist(u, v, [f.u, f.v], [f.u + Math.cos(f.angle * Math.PI / 180) * f.len, f.v], A) < f.w) return false;
  if (st.entry && Math.hypot(u - st.entry.u, (v - st.entry.v) * A) < 0.14) return false;
  return Math.abs(u - 0.5) > 0.14 || v < 0.72;
}
// Gems only on the last screen (Kas 2026-12-08: the upper screens are pure digging, the gem hunt
// is the finale): one early on, two from level 4, three from level 13.
export function gemCount(id) { return id < 4 ? 1 : (id < 13 ? 2 : 3); }
function buryGems(stages, id, rng) {
  const lastI = stages.length - 1;
  const all = [];
  stages.forEach((st, si) => {
    const want = si === lastI ? gemCount(id) : 0;
    for (let tries = 0; tries < 600 && st.gems.length < want; tries++) {
      const u = 0.1 + rng() * 0.8, v = 0.18 + rng() * 0.64;
      if (gemSpotClear(st, u, v) && all.every(g => g.stage !== si || Math.hypot(u - g.u, v - g.v) > 0.2)) {
        const g = { u, v, stage: si };
        st.gems.push(g);
        all.push(g);
      }
    }
  });
  const typed = typedGems(all, id);
  typed.forEach((g, i) => {
    g.index = i;
    const st = stages[g.stage];
    st.gems[st.gems.indexOf(all[i])] = g;
  });
  return typed;
}

function makeLevel(id, stages, endless = false) {
  const rng = seededRng(id * 31 + 7);
  const gems = buryGems(stages, id, rng);
  return {
    id, endless, palette: (id - 1) % PALETTES.length, stages, gems,
    quota: stages[stages.length - 1].quota, deep: stages.length > 1,
  };
}

// Four kinds of gem (Kas 2026-12-07), each with its own shape and colour and its own lock
// shape in the wall. A level uses one or two of them; the two in one level always differ.
export const GEM_TYPES = [
  { id: 'diamond', color: 0x3f8cff }, // sapphire diamond
  { id: 'ruby', color: 0xff2f55 }, // ruby pentagon
  { id: 'emerald', color: 0x22d17a }, // emerald hexagon
  { id: 'topaz', color: 0xffa51f }, // amber triangle
];
function typedGems(gems, id) {
  return gems.map((g, i) => {
    const type = g.type ?? GEM_TYPES[(id - 1 + [0, 2, 1, 3][i % 4]) % GEM_TYPES.length].id;
    return { ...g, type, color: GEM_TYPES.find(t => t.id === type).color };
  });
}
// Deterministic fast PRNG (Mulberry32) so levels and their gems are the same every time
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

export const LEVELS = DESIGNS.map((stages, i) => makeLevel(i + 1, stages));

// Endless levels (21, 22, ...): always a three-screen Deep Dig, each screen one piece picked at
// random (never the same piece twice in a row), sleeping marbles now and then.
export function generateEndlessLevel(levelIdx) {
  const n = Math.max(LEVELS.length, Math.floor(levelIdx));
  const rng = seededRng(n + 17);
  const pick = (not) => {
    let k;
    do { k = PIECE_KINDS[Math.floor(rng() * PIECE_KINDS.length)]; } while (k === not);
    return k;
  };
  const k0 = pick(null), k1 = pick(k0), k2 = pick(k1);
  const side0 = rng() < 0.5 ? -1 : 1, side1 = rng() < 0.5 ? -1 : 1, side2 = rng() < 0.5 ? -1 : 1;
  // the first stage's spawn sits over the piece's working range
  const lo = k0 === 'ledge' ? 0.22 : (k0 === 'switch' ? 0.14 : 0.15), hi = k0 === 'ledge' ? 0.5 : (k0 === 'switch' ? 0.42 : 0.5);
  const src = mir(side0, lo + rng() * (hi - lo));
  const count = 10 + Math.floor(rng() * 3);
  const stages = deep(
    { kind: k0, src, side: side0, count, pocket: rng() < 0.35 ? 5 : 0 },
    { kind: k1, side: side1, pocket: rng() < 0.4 ? 4 : 0 },
    { kind: k2, side: side2, pocket: rng() < 0.45 ? 5 : 0 },
  );
  return makeLevel(n + 1, stages, true);
}

// Unified level lookup: 0..19 return handcrafted levels; 20+ synthesize deterministic Endless levels.
export function getLevel(index) {
  const safe = Math.max(0, Math.floor(index));
  if (safe < LEVELS.length) return LEVELS[safe];
  return generateEndlessLevel(safe);
}
