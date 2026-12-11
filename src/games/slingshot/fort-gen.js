// Slingshot Smash fort generator (Kas 2026-12-11: "how are we going to automate the level design?").
// A level is a RECIPE (levels.js: what to show off, which materials, what shape) plus a SEED. The
// generator lays out a few hand-written structure modules (tower, gate, stack, column, bridge, wall)
// in front / middle / back rows across a deep deck, offset so nothing lines up, picks materials from the
// recipe's budget, puts the gem stars where you have to knock something over to reach them, and hangs
// or mounts the recipe's props (lanterns, bells, windmill, jelly, firework, sail) where they fit.
// Every result passes the same rules as the old hand-built forts: on the deck, inside the window view,
// no overlaps, every piece resting on something (tests/slingshot.test.js), and the seeds in levels.js
// were picked by a real Havok run (tests/slingshot-sim.mjs): the fort stands, and 3 shots can win it.
//
// Coordinates: fortress-local metres on the deck: x across, y = CENTRE height above the deck,
// z depth (negative = further away). Pieces are chunkier than before so they read from across a room.
import { KIT, JELLY, kitCollider, lanternLength } from './fort-config.js';
import { DECK, TOWER_VIEW } from './world-config.js';

const r3 = v => Math.round(v * 1000) / 1000;

/** small deterministic RNG (mulberry32) */
export function seededRandom(seed) {
  let a = (Math.floor(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A small fort builder: every helper takes the BOTTOM height and returns the top. */
export function builder() {
  const pieces = [];
  const api = {
    pieces,
    block(material, w, h, d, x, bottom, z = 0, extra = null) {
      pieces.push({
        material, shape: 'block', w: r3(w), h: r3(h), d: r3(d),
        x: r3(x), y: r3(bottom) + r3(h) * 0.5, z: r3(z), ry: 0, rz: 0, ...(extra ?? {}),
      });
      return r3(bottom) + r3(h);
    },
    kit(kind, x, bottom, z = 0, s = null) {
      const sc = s ?? KIT[kind].s;
      const [w, h, d] = kitCollider(kind, sc);
      pieces.push({
        material: KIT[kind].material, shape: 'kit', kit: kind, s: sc, w, h, d,
        x: r3(x), y: bottom + h * 0.5, z: r3(z), ry: 0, rz: 0,
      });
      return bottom + h;
    },
    gem(x, bottom, z = 0) { return api.kit('gem', x, bottom, z); },
    hang(kind, x, hangY, z = 0, s = KIT[kind].s) {
      const len = lanternLength(s, kind);
      pieces.push({
        material: kind, shape: kind, kit: kind, s, visualOnly: true,
        w: r3(KIT[kind].size[0] * s), h: len, d: r3(KIT[kind].size[2] * s),
        x: r3(x), y: hangY - len * 0.5, z: r3(z), hangY, ry: 0, rz: 0,
      });
      return hangY;
    },
    windmill(x, hubY, mountZ, dir = 1, s = KIT.windmill.s) {
      const w = r3(KIT.windmill.size[0] * s);
      const d = r3(KIT.windmill.size[2] * s);
      pieces.push({
        material: 'windmill', shape: 'windmill', kit: 'windmill', s, visualOnly: true,
        w, h: w, d, x: r3(x), y: hubY, z: mountZ + d / 2, mountZ, dir, ry: 0, rz: 0,
      });
    },
    jelly(x, bottom, z = 0) {
      const e = JELLY.size;
      pieces.push({ material: 'jelly', shape: 'jelly', w: e, h: e, d: e, x: r3(x), y: bottom + e / 2, z: r3(z), ry: 0, rz: 0 });
      return bottom + e;
    },
  };
  return api;
}

// ---- sizes (chunky: fewer, bigger pieces) ----
export const GEN = Object.freeze({
  post: 0.07,        // tower post section
  slab: 0.04,        // floor slab thickness
  storey: 0.16,      // post height
  brick: 0.09,       // column / wall cube
  bar: 0.06,         // stack bar section
  margin: 0.035,     // gap kept between modules
  rows: Object.freeze({ 1: [0], 2: [-0.2, 0.18], 3: [-0.31, -0.02, 0.29] }),
});

const HANG_LEN = Math.max(lanternLength(KIT.lantern.s, 'lantern'), lanternLength(KIT.bell.s, 'bell'));
const WHEEL_R = KIT.windmill.size[0] * KIT.windmill.s * 0.5;
const GEM_H = kitCollider('gem')[1];
const GEM_W = kitCollider('gem')[0];

// ---- modules: each knows its footprint (w x d) and builds itself centred at (x, z) ----
// ctx: { f (builder), mat(): material for the next structural piece, spots: { gem, hang, top, floor, wheel } }
// Spots are offered to the generator: gem = where a star can stand, hang = under a beam (lantern / bell),
// top = a free top surface (roof, spire, sail, firework, battlement), floor = free deck space inside a
// tower's ground floor (jelly / firework / gem), wheel = a deep top beam whose front face takes a windmill.

const MODULES = {
  /** open timber tower: 4 posts + a slab per floor; the top slab sticks out at the front for a windmill */
  tower: {
    size: (o) => ({ w: o.w ?? 0.26, d: (o.d ?? 0.2) + (o.wheel ? 0.06 : 0) }),
    build(ctx, x, z, o) {
      const { f } = ctx;
      const w = o.w ?? 0.26; const d = o.d ?? 0.2; const floors = o.floors ?? 2;
      const P = GEN.post;
      const storey = floors >= 3 ? 0.14 : GEN.storey;
      let y = 0;
      for (let k = 0; k < floors; k++) {
        const m = ctx.mat();
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          f.block(m, P, storey, P, x + sx * (w / 2 - P / 2), y, z + sz * (d / 2 - P / 2));
        }
        if (k === 0) ctx.spots.floor.push({ x, y: 0, z, w: w - 2 * P - 0.02, d: d - 2 * P - 0.02, h: storey, hangY: y + storey });
        y += storey;
        const top = k === floors - 1;
        const sd = top && o.wheel ? d + 0.06 : d;
        const sz0 = top && o.wheel ? z + 0.03 : z;
        y = f.block(ctx.mat(), w + 0.02, GEN.slab, sd, x, y, sz0);
        ctx.spots.hang.push({ x, z, hangY: y - GEN.slab, room: storey, owner: k });
        if (!top) ctx.spots.gem.push({ x, y, z, w: w - 2 * P - 0.03, d: d - 2 * P, h: storey, depthPref: z });
        else {
          ctx.spots.gem.push({ x, y, z: sz0, w: w, d: sd, h: 0.2, depthPref: z });
          ctx.spots.top.push({ x, y, z: sz0, w: w + 0.02, d: sd });
          if (o.wheel) ctx.spots.wheel.push({ x, hubY: y - GEN.slab / 2, mountZ: sz0 + sd / 2, below: y - GEN.slab - storey });
        }
      }
      return y;
    },
  },
  /** a gate: two pillars and a lintel; a star can sit under it (protected) or on top */
  gate: {
    size: (o) => ({ w: (o.span ?? 0.22) + 0.14, d: 0.1 }),
    build(ctx, x, z, o) {
      const { f } = ctx;
      const span = o.span ?? 0.22; const ph = o.h ?? 0.2; const pw = 0.07;
      for (const sx of [-1, 1]) f.block(ctx.mat(), pw, ph, 0.08, x + sx * (span / 2 + pw / 2), 0, z);
      const y = f.block(ctx.mat(), span + 2 * pw, 0.05, 0.1, x, ph, z);
      ctx.spots.floor.push({ x, y: 0, z, w: span - 0.02, d: 0.08, h: ph, hangY: ph, gate: true });
      ctx.spots.hang.push({ x, z, hangY: ph, room: ph, owner: 'gate' });
      ctx.spots.gem.push({ x, y, z, w: span, d: 0.1, h: 0.2, depthPref: z });
      ctx.spots.top.push({ x, y, z, w: span + 2 * pw, d: 0.1 });
      return y;
    },
  },
  /** criss-cross stack of bars (a log pile), capped with a slab */
  stack: {
    size: () => ({ w: 0.24, d: 0.24 }),
    build(ctx, x, z, o) {
      const { f } = ctx;
      const L = 0.24; const b = GEN.bar; const layers = Math.min(4, o.layers ?? 4);
      let y = 0;
      for (let k = 0; k < layers; k++) {
        const m = ctx.mat();
        if (k % 2 === 0) for (const s of [-1, 1]) f.block(m, L, b, b, x, y, z + s * (L / 2 - b / 2));
        else for (const s of [-1, 1]) f.block(m, b, b, L, x + s * (L / 2 - b / 2), y, z);
        y += b;
      }
      y = f.block(ctx.mat(), L, GEN.slab, L, x, y, z);
      ctx.spots.gem.push({ x, y, z, w: L, d: L, h: 0.2, depthPref: z });
      ctx.spots.top.push({ x, y, z, w: L, d: L });
      return y;
    },
  },
  /** a tall column of cubes */
  column: {
    size: () => ({ w: 0.1, d: 0.1 }),
    build(ctx, x, z, o) {
      const { f } = ctx;
      let y = 0;
      for (let k = 0; k < (o.n ?? 3); k++) y = f.block(ctx.mat(), GEN.brick, GEN.brick, GEN.brick, x, y, z);
      ctx.spots.gem.push({ x, y, z, w: GEN.brick, d: GEN.brick, h: 0.2, depthPref: z });
      return y;
    },
  },
  /** a long plank across two short columns: a bridge with room underneath */
  bridge: {
    size: (o) => ({ w: o.span ?? 0.6, d: 0.12 }),
    build(ctx, x, z, o) {
      const { f } = ctx;
      const span = o.span ?? 0.6; const n = o.n ?? 2; const c = GEN.brick;
      let y = 0;
      for (const sx of [-1, 1]) {
        y = 0;
        for (let k = 0; k < n; k++) y = f.block(ctx.mat(), c, c, c, x + sx * (span / 2 - c / 2), y, z);
      }
      const yTop = f.block(ctx.mat(), span, 0.045, 0.12, x, y, z);
      const inner = span - 2 * c - 0.02;
      ctx.spots.hang.push({ x: x - inner / 4, z, hangY: y, room: y, owner: 'bridgeL' });
      ctx.spots.hang.push({ x: x + inner / 4, z, hangY: y, room: y, owner: 'bridgeR' });
      ctx.spots.floor.push({ x, y: 0, z, w: inner, d: 0.1, h: y, hangY: y, gate: true });
      ctx.spots.gem.push({ x: x - span / 4, y: yTop, z, w: span / 2 - 0.02, d: 0.12, h: 0.2, depthPref: z });
      ctx.spots.gem.push({ x: x + span / 4, y: yTop, z, w: span / 2 - 0.02, d: 0.12, h: 0.2, depthPref: z });
      ctx.spots.top.push({ x, y: yTop, z, w: span, d: 0.12 });
      return yTop;
    },
  },
  /** a low wall of bricks in two staggered courses: cover in front of a star */
  wall: {
    size: (o) => ({ w: (o.n ?? 3) * 0.1, d: 0.08 }),
    build(ctx, x, z, o) {
      const { f } = ctx;
      const n = o.n ?? 3; const w = n * 0.1;
      for (let k = 0; k < n; k++) f.block(ctx.mat(), 0.1, 0.08, 0.08, x - w / 2 + 0.05 + k * 0.1, 0, z);
      for (let k = 0; k < n - 1; k++) f.block(ctx.mat(), 0.1, 0.08, 0.08, x - w / 2 + 0.1 + k * 0.1, 0.08, z);
      return 0.16;
    },
  },
};

// ---- the generator ----
/**
 * recipe: {
 *   materials: { wood, ice, stone } weights (e.g. { wood: 1 } = all wood),
 *   shape: 'small' | 'normal' | 'tall' | 'long', rows: 1..3, gems: 2..4,
 *   props: ['lantern', 'bell', 'jelly', 'firework', 'windmill', 'sail', 'roof', 'spire', 'battlement', ...],
 * }
 * Returns the piece list, or null if this seed could not fit everything (try the next seed).
 */
/** why the last generateFort call gave up (for tuning) */
export let lastFail = '';
const fail = (why) => { lastFail = why; return null; };

export function generateFort(recipe, seed) {
  const rnd = seededRandom(seed * 7919 + 17);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const f = builder();
  const spots = { gem: [], hang: [], top: [], floor: [], wheel: [] };
  const wts = Object.entries(recipe.materials ?? { wood: 1 }).filter(([, v]) => v > 0);
  const totalW = wts.reduce((a, [, v]) => a + v, 0);
  let moduleMat = 'wood';
  const drawMat = () => {
    let r = rnd() * totalW;
    for (const [m, v] of wts) { r -= v; if (r <= 0) return m; }
    return wts[0][0];
  };
  // a module is mostly one material (reads as a building), with the odd piece of another
  // stone never turns up as an odd piece (a heavy slab on thin posts just sags): only in whole stone modules
  const oddMat = () => { const m = drawMat(); return m === 'stone' ? moduleMat : m; };
  const ctx = { f, spots, mat: () => (rnd() < 0.86 ? moduleMat : oddMat()) };
  const props = new Set(recipe.props ?? []);
  let wantStone = (recipe.materials?.stone ?? 0) > 0;
  const shape = recipe.shape ?? 'normal';
  const rowsN = Math.max(1, Math.min(3, recipe.rows ?? 2));
  const rowZ = GEN.rows[rowsN];
  const half = DECK.w / 2 - 0.03;

  // module plan per row (back row first): tall levels stack higher, long levels bridge across
  const floorsMax = shape === 'tall' ? 3 : 2;
  const plan = [];
  for (let r = 0; r < rowsN; r++) {
    const back = r === 0 && rowsN > 1;
    const front = r === rowsN - 1 && rowsN > 1;
    const row = [];
    if (shape === 'long' && (rowsN === 1 || r === Math.floor(rowsN / 2))) {
      row.push({ type: 'bridge', o: { span: 0.62 + rnd() * 0.3, n: 2 + (rnd() < 0.4 ? 1 : 0) } });
      if (rnd() < 0.6) row.push({ type: pick(['column', 'stack']), o: { n: 2 + Math.floor(rnd() * 2), layers: 3 } });
    } else if (front) {
      row.push({ type: pick(['wall', 'gate', 'column']), o: { n: 2 + Math.floor(rnd() * 2), span: 0.18 + rnd() * 0.08, h: 0.16 } });
      if (rnd() < 0.7) row.push({ type: pick(['wall', 'column', 'gate']), o: { n: 2 + Math.floor(rnd() * 2), span: 0.18, h: 0.16 } });
    } else {
      const floors = back ? floorsMax : Math.max(1, floorsMax - (rnd() < 0.5 ? 1 : 0));
      row.push({ type: 'tower', o: { floors, w: 0.24 + rnd() * 0.06 } });
      const second = shape === 'small' ? null : pick(shape === 'tall' ? ['column', 'tower', 'stack'] : ['stack', 'gate', 'tower', 'column']);
      if (second) row.push({ type: second, o: { floors: Math.max(1, floors - 1), n: shape === 'tall' ? 5 : 3, layers: shape === 'tall' ? 6 : 4, span: 0.2, h: 0.2 } });
    }
    plan.push({ z: rowZ[r], row });
  }
  // the windmill needs a tower with a deep top slab
  if (props.has('windmill')) {
    const t = plan.flatMap(p => p.row).find(m => m.type === 'tower');
    if (t) t.o.wheel = true; else plan[0].row.unshift({ type: 'tower', o: { floors: 2, wheel: true } });
  }

  // lay each row out left to right with random gaps, shifted so rows don't line up
  for (const { z, row } of plan) {
    const sizes = row.map(m => MODULES[m.type].size(m.o));
    const used = sizes.reduce((a, s) => a + s.w, 0);
    const free = 2 * half - used - GEN.margin * (row.length - 1);
    if (free < 0) return fail('row too wide');
    let x = recipe.center ? -used / 2 - GEN.margin * (row.length - 1) / 2 : -half + rnd() * free * 0.6;
    const order = rnd() < 0.5 ? row.map((_, i) => i) : row.map((_, i) => row.length - 1 - i);
    for (const i of order) {
      const m = row[i]; const s = sizes[i];
      moduleMat = drawMat();
      // a level that shows stone gets one heavy stone module (front row wall / column / gate)
      if (wantStone && ['column', 'wall', 'gate'].includes(m.type)) { moduleMat = 'stone'; wantStone = false; }
      // stone is used least (Kas): only low heavy modules are built of it
      for (let t = 0; t < 6 && moduleMat === 'stone' && !['column', 'wall', 'gate'].includes(m.type); t++) moduleMat = drawMat();
      if (moduleMat === 'stone' && !['column', 'wall', 'gate'].includes(m.type)) moduleMat = wts.find(([k]) => k !== 'stone')?.[0] ?? 'stone';
      const zz = recipe.center ? z : z + (rnd() - 0.5) * 0.06;
      MODULES[m.type].build(ctx, x + s.w / 2, zz, m.o);
      x += s.w + GEN.margin + (recipe.center ? 0 : rnd() * Math.max(0, (half - x - s.w) * 0.25));
    }
  }

  // ---- caps (sail / battlement / spire / roof) claim their tops first, so the stars don't take them ----
  const capTops = [];
  for (const kind of ['sail', 'battlement', 'spire', 'roof']) {
    if (!props.has(kind)) continue;
    const c = kitCollider(kind);
    const fits = spots.top.filter(q => !q.used && !(props.has('windmill') && spots.wheel.some(w => Math.abs(w.x - q.x) < 1e-6 && Math.abs(w.mountZ - (q.z + q.d / 2)) < 1e-6) && kind === 'sail')
      && q.w >= c[0] * 0.8 && q.d >= c[2] * 0.6 && q.y + c[1] <= TOWER_VIEW);
    if (!fits.length) return fail('cap spot');
    const s = pick(fits);
    s.used = kind;
    capTops.push({ kind, s });
  }
  const underCap = (g) => capTops.some(({ s }) => Math.abs(g.y - s.y) < 1e-3 && Math.abs(g.x - s.x) < s.w / 2 && Math.abs(g.z - s.z) < s.d / 2);

  // ---- gem stars: prefer the back and up high, at most one per spot, spread across x ----
  const gemSpots = spots.gem.slice().sort((a, b) => (a.depthPref - b.depthPref) + (rnd() - 0.5) * 0.25);
  const gems = [];
  for (const s of gemSpots) {
    if (gems.length >= (recipe.gems ?? 3)) break;
    if (gems.some(g => Math.abs(g.x - s.x) < 0.12 && Math.abs(g.z - s.z) < 0.12)) continue;
    if (s.w < GEM_W + 0.01 || s.h < GEM_H + 0.01 || s.y + GEM_H > TOWER_VIEW + 0.015 || underCap(s)) continue;
    gems.push(s);
  }
  // not enough raised spots: stars can also sit on the deck inside a tower or under a gate
  for (const s of spots.floor) {
    if (gems.length >= (recipe.gems ?? 3)) break;
    if (s.used) continue;
    s.used = 'gem';
    gems.push({ ...s, floorGem: true });
  }
  if (gems.length < (recipe.gems ?? 3)) return fail('gem spots');
  for (const g of gems) {
    const gx = g.x + (rnd() - 0.5) * Math.max(0, g.w - GEM_W - 0.02) * 0.5;
    f.gem(gx, g.y, g.z);
    g.taken = true;
  }

  // ---- props ----
  const freeFloor = () => spots.floor.filter(s => !s.used && !s.gate);
  if (props.has('jelly')) {
    const s = freeFloor()[0] ?? spots.floor.find(s => !s.used);
    if (!s) return fail('jelly spot');
    s.used = 'jelly'; f.jelly(s.x, 0, s.z);
  }
  if (props.has('firework')) {
    const fw = kitCollider('firework');
    const s = spots.floor.find(q => !q.used && q.w >= fw[0] && q.h >= fw[1] + 0.07)
      ?? spots.top.find(q => !q.used && q.w >= fw[0] && q.d >= fw[2] && q.y + fw[1] <= TOWER_VIEW && !gems.some(g => g.y === q.y && Math.abs(g.x - q.x) < 0.1));
    if (!s) return fail('firework spot');
    s.used = 'firework'; f.kit('firework', s.x, s.y ?? 0, s.z);
  }
  // lanterns / bells hang under beams whose floor below is empty (no gem, jelly or firework there)
  const hangKinds = [];
  for (const k of ['lantern', 'bell']) if (props.has(k)) hangKinds.push(...Array(k === 'lantern' ? (recipe.lanterns ?? 2) : 1).fill(k));
  for (const kind of hangKinds) {
    const len = lanternLength(KIT[kind].s, kind);
    const s = spots.hang.find(q => !q.used && q.room >= len + 0.02 && !blockedBelow(q, len));
    if (!s) return fail('hang spot');
    s.used = kind;
    f.hang(kind, s.x + (kind === 'bell' ? 0.0 : 0.0), s.hangY, s.z);
  }
  if (props.has('windmill')) {
    const s = spots.wheel[0];
    if (!s || s.hubY - WHEEL_R < 0.02) return fail('windmill spot');
    f.windmill(s.x, s.hubY, s.mountZ, rnd() < 0.5 ? 1 : -1);
  }
  // caps on the tops they claimed
  for (const { kind, s } of capTops) f.kit(kind, s.x, s.y, s.z);

  function blockedBelow(h, len = HANG_LEN) {
    // anything on the floor straight under this beam (gems, jelly, firework) or a gem on the floor slab below
    return f.pieces.some(p => !p.visualOnly && Math.abs(p.x - h.x) < 0.09 && Math.abs(p.z - h.z) < 0.09
      && p.y - p.h / 2 < h.hangY - 0.01 && p.y + p.h / 2 > h.hangY - len - 0.01 && p.material !== 'wood' && p.material !== 'stone' && p.material !== 'ice')
      || f.pieces.some(p => !p.visualOnly && p.shape === 'block' && Math.abs(p.x - h.x) < p.w / 2 && Math.abs(p.z - h.z) < p.d / 2
        && p.y + p.h / 2 > h.hangY - len - 0.005 && p.y + p.h / 2 < h.hangY - 0.005);
  }

  return validLayout(f.pieces) ? f.pieces : fail('overlap');
}

/** the static rules every fort must pass: on the deck, inside the window view, no overlaps */
export function validLayout(P) {
  const eps = 1e-4;
  const E = P.map(p => ({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y - p.h / 2, y1: p.y + p.h / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 }));
  for (let a = 0; a < P.length; a++) {
    const A = E[a];
    if (A.x0 < -DECK.w / 2 - eps || A.x1 > DECK.w / 2 + eps || A.z0 < -DECK.d / 2 - eps || A.z1 > DECK.d / 2 + eps) return false;
    if (A.y1 > TOWER_VIEW + 0.02) return false;
    for (let b = a + 1; b < P.length; b++) {
      const B = E[b];
      if (A.x0 < B.x1 - eps && B.x0 < A.x1 - eps && A.y0 < B.y1 - eps && B.y0 < A.y1 - eps && A.z0 < B.z1 - eps && B.z0 < A.z1 - eps) return false;
    }
  }
  return true;
}

/** material shares of a piece list (structural blocks only) */
export function materialShares(pieces) {
  const n = { wood: 0, ice: 0, stone: 0 };
  for (const p of pieces) if (p.shape === 'block' && n[p.material] !== undefined) n[p.material]++;
  return n;
}
