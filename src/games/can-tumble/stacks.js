// Stack arrangements, one per round. Pure. A layout is a list of cans with
// positions relative to the shelf (x across, y = height of the can's centre
// above the shelf top) and `below`: the cans each one stands on.

// Small seeded random numbers so rounds are repeatable in tests.
export function seeded(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// One stack's cans: pyramid (base n), tower (w columns x h rows) or brick
// wall (rows alternating n and n - 1, offset by half a can).
function shape(spec) {
  const out = [];
  if (spec.type === 'pyramid') {
    for (let row = 0; row < spec.base; row++) {
      const n = spec.base - row;
      for (let j = 0; j < n; j++) out.push({ row, col: j - (n - 1) / 2, sup: row ? [[row - 1, j], [row - 1, j + 1]] : [] });
    }
  } else if (spec.type === 'tower') {
    for (let row = 0; row < spec.h; row++)
      for (let j = 0; j < spec.w; j++) out.push({ row, col: j - (spec.w - 1) / 2, sup: row ? [[row - 1, j]] : [] });
  } else if (spec.type === 'brick') {
    for (let row = 0; row < spec.h; row++) {
      const n = row % 2 ? spec.base - 1 : spec.base;
      for (let j = 0; j < n; j++) out.push({ row, col: j - (n - 1) / 2, sup: !row ? [] : row % 2 ? [[row - 1, j], [row - 1, j + 1]] : [[row - 1, j - 1], [row - 1, j]] });
    }
  }
  return out;
}
const rowsOf = s => s.type === 'pyramid' ? s.base : s.h;
const widthOf = s => s.type === 'tower' ? s.w : s.base;

// Rounds 1-6 introduce one thing at a time; after that a random pick from the
// later ones, always with the sliding shelf.
const ROUNDS = [
  { stacks: [{ type: 'pyramid', base: 3 }, { type: 'pyramid', base: 4 }], gold: 1, heavy: 0, slide: 0 },
  { stacks: [{ type: 'pyramid', base: 4 }, { type: 'pyramid', base: 3 }], gold: 1, heavy: 1, slide: 0 },
  { stacks: [{ type: 'pyramid', base: 3 }, { type: 'pyramid', base: 4 }, { type: 'pyramid', base: 3 }], gold: 2, heavy: 1, slide: 0 },
  { stacks: [{ type: 'tower', w: 2, h: 4 }, { type: 'pyramid', base: 4 }, { type: 'tower', w: 2, h: 4 }], gold: 2, heavy: 2, slide: 0 },
  { stacks: [{ type: 'pyramid', base: 5 }, { type: 'pyramid', base: 3 }], gold: 2, heavy: 2, slide: 1 },
  { stacks: [{ type: 'brick', base: 4, h: 4 }, { type: 'tower', w: 1, h: 5 }], gold: 2, heavy: 2, slide: 1 },
];
const LATER = [
  { stacks: [{ type: 'pyramid', base: 5 }, { type: 'tower', w: 2, h: 4 }], gold: 2, heavy: 2 },
  { stacks: [{ type: 'tower', w: 1, h: 5 }, { type: 'pyramid', base: 4 }, { type: 'tower', w: 1, h: 5 }], gold: 2, heavy: 2 },
  { stacks: [{ type: 'brick', base: 4, h: 5 }, { type: 'pyramid', base: 3 }], gold: 3, heavy: 2 },
  { stacks: [{ type: 'pyramid', base: 3 }, { type: 'pyramid', base: 5 }, { type: 'pyramid', base: 3 }], gold: 3, heavy: 3 },
];

export const COLORS = [0xff3b3b, 0x2f8cff, 0x2ed47a, 0xffc21a, 0xff7a1a, 0xb05cff, 0x22d3d3, 0xff5fb0];

// Round n (0-based) as cans. maxRows: the window's limit; width: shelf room.
export function arrangement(n, { maxRows = 5, width = 1, can = { r: .034, h: .094 }, rng = seeded(n * 7919 + 3) } = {}) {
  const plan = n < ROUNDS.length ? ROUNDS[n] : { ...LATER[Math.floor(rng() * LATER.length)], slide: 1 };
  const stacks = plan.stacks.map(s => {
    const over = rowsOf(s) - maxRows;
    if (over <= 0) return s;
    if (s.type === 'pyramid') return { ...s, base: Math.max(2, s.base - over) };
    return { ...s, h: Math.max(2, s.h - over) };
  });
  const pitch = 2 * can.r + .006;
  const gap = 1.4 * pitch;
  const total = stacks.reduce((a, s) => a + widthOf(s) * pitch, 0) + gap * (stacks.length - 1);
  const squeeze = Math.min(1, (width - .08) / total);
  const rowH = can.h + .002;
  const cans = [];
  let x = -total * squeeze / 2;
  stacks.forEach((s, si) => {
    const w = widthOf(s) * pitch * squeeze, cx = x + w / 2;
    const first = cans.length, grid = new Map();
    for (const c of shape(s)) {
      const id = cans.length;
      grid.set(`${c.row},${c.col}`, id);
      cans.push({ id, stack: si, row: c.row, x: cx + c.col * pitch * squeeze, y: c.row * rowH + can.h / 2, kind: 'can', color: COLORS[Math.floor(rng() * COLORS.length)], sup: c.sup });
    }
    // Resolve supports from (row, index in row) to can ids.
    const rows = new Map();
    for (let i = first; i < cans.length; i++) { const c = cans[i]; if (!rows.has(c.row)) rows.set(c.row, []); rows.get(c.row).push(c.id); }
    for (let i = first; i < cans.length; i++) {
      const c = cans[i];
      c.below = c.sup.map(([r, j]) => rows.get(r)?.[j]).filter(v => v !== undefined);
      delete c.sup;
    }
    x += w + gap * squeeze;
  });
  for (const c of cans) c.above = cans.filter(o => o.below.includes(c.id)).map(o => o.id);
  // Heavy cans only stand on the bottom row (they need a direct hit or a
  // heavy cascade, never a can falling away beneath them). Gold cans prefer
  // the upper rows, where they spread their pop over the stack.
  const bottom = cans.filter(c => c.row === 0);
  for (let i = 0; i < plan.heavy && bottom.length; i++) {
    const mid = bottom.filter(c => c.kind === 'can').sort((a, b) => Math.abs(a.x - stackMid(cans, a)) - Math.abs(b.x - stackMid(cans, b)) || rng() - .5);
    const pickC = mid[Math.floor(rng() * Math.min(2, mid.length))];
    if (pickC) pickC.kind = 'heavy';
  }
  const upper = cans.filter(c => c.kind === 'can' && c.row > 0).sort((a, b) => b.row - a.row || rng() - .5);
  for (let i = 0; i < plan.gold; i++) {
    const pool = upper.filter(c => c.kind === 'can');
    if (!pool.length) break;
    pool[Math.floor(rng() * Math.min(3, pool.length))].kind = 'gold';
  }
  return { cans, slide: plan.slide ? Math.min(1, .5 + .1 * (n - 4)) : 0, width: total * squeeze };
}
function stackMid(cans, c) {
  const row = cans.filter(o => o.stack === c.stack && o.row === 0);
  return row.reduce((a, o) => a + o.x, 0) / row.length;
}
