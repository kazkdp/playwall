// Slingshot Smash levels (Kas 2026-12-11: "things should be showed off slowly", forts in layers, more
// wood and ice, stone least, some all-wood / all-ice levels, really tall and long forts, 3 shots).
// A level is a RECIPE (what it shows off, materials, shape, rows) plus a SEED; fort-gen.js builds the fort.
// The curriculum adds ONE new thing per level, and a firework box and a jelly cube never share a level.
// Seeds were picked by tools/slingshot-seeds.mjs: the fort stands still under real Havok and 3 shots
// can collect every gem star (tests/slingshot-sim.mjs runs the same check).
//
// Coordinates are fortress-local metres on the deep floating deck (DECK in world-config.js):
//   x = across, y = CENTRE height above the deck (0 = resting on it),
//   z = depth from the fortress centre (negative = further away, positive = towards the player).
import { generateFort } from './fort-gen.js';

export const WORLD_ORDER = Object.freeze(['valley', 'sunset', 'twilight', 'alpine', 'citadel']);

const W = { wood: 1 };
const ICE = { ice: 1 };
const WI = { wood: 3, ice: 2 };
const WIS = { wood: 5, ice: 3, stone: 1 };

// shots: the forest set (seed ball = iron, dandelion seeds = split, pinecone = blast in the ammo table)
const A3 = ['iron', 'iron', 'iron'];
const AS = ['iron', 'split', 'iron'];
const ASP = ['iron', 'split', 'blast'];

/** one new thing per level (intro), in teaching order */
export const CURRICULUM = Object.freeze([
  { name: 'First Tower', intro: 'tutorial', materials: W, shape: 'small', rows: 1, center: true, gems: 2, props: [], shots: A3, world: 'valley', seed: 1 },
  { name: 'Two Rows', intro: 'rows', materials: W, shape: 'normal', rows: 2, gems: 2, props: ['roof'], shots: A3, world: 'valley', seed: 2 },
  { name: 'First Ice', intro: 'ice', materials: WI, shape: 'normal', rows: 2, gems: 3, props: [], shots: A3, world: 'valley', seed: 2 },
  { name: 'Ice Palace', intro: 'all ice', materials: ICE, shape: 'normal', rows: 2, gems: 3, props: ['spire'], shots: A3, world: 'alpine', seed: 2 },
  { name: 'Lantern Lane', intro: 'lantern', materials: W, shape: 'normal', rows: 2, gems: 3, props: ['lantern'], lanterns: 2, shots: A3, world: 'twilight', seed: 3 },
  { name: 'Tall Timber', intro: 'seeds shot', materials: W, shape: 'tall', rows: 2, gems: 3, props: [], shots: AS, world: 'sunset', seed: 2 },
  { name: 'Wobbly Jelly', intro: 'jelly', materials: WI, shape: 'normal', rows: 2, gems: 3, props: ['jelly'], shots: AS, world: 'valley', seed: 9 },
  { name: 'Icicle Spire', intro: 'tall ice', materials: ICE, shape: 'tall', rows: 2, gems: 3, props: ['lantern'], lanterns: 1, shots: AS, world: 'alpine', seed: 2 },
  { name: 'Firework Box', intro: 'firework', materials: W, shape: 'normal', rows: 2, gems: 3, props: ['firework'], shots: AS, world: 'sunset', seed: 11 },
  { name: 'Long Bridge', intro: 'long', materials: W, shape: 'long', rows: 2, gems: 4, props: [], shots: AS, world: 'valley', seed: 3 },
  { name: 'Bell Tower', intro: 'bell', materials: WI, shape: 'normal', rows: 3, gems: 3, props: ['bell'], shots: AS, world: 'twilight', seed: 4 },
  { name: 'Frozen Bridge', intro: 'pinecone shot', materials: ICE, shape: 'long', rows: 2, gems: 4, props: [], shots: ASP, world: 'alpine', seed: 3 },
  { name: 'Windmill Hill', intro: 'windmill', materials: W, shape: 'normal', rows: 2, gems: 3, props: ['windmill'], shots: ASP, world: 'valley', seed: 3 },
  { name: 'Night Market', intro: 'lantern + bell', materials: WI, shape: 'normal', rows: 3, gems: 3, props: ['lantern', 'bell'], lanterns: 2, shots: ASP, world: 'twilight', seed: 6 },
  { name: 'Sky Sail', intro: 'sail', materials: W, shape: 'normal', rows: 2, gems: 3, props: ['sail'], shots: ASP, world: 'citadel', seed: 2 },
  { name: 'Frost Mill', intro: 'ice windmill', materials: ICE, shape: 'normal', rows: 2, gems: 3, props: ['windmill'], shots: ASP, world: 'alpine', seed: 3 },
  { name: 'Stone Keep', intro: 'stone', materials: WIS, shape: 'normal', rows: 3, gems: 3, props: ['battlement'], shots: ASP, world: 'sunset', seed: 53 },
  { name: 'Timber Steeple', intro: 'tall + bell', materials: W, shape: 'tall', rows: 2, gems: 3, props: ['bell'], shots: ASP, world: 'sunset', seed: 2 },
  { name: 'Festival Bridge', intro: 'long + firework', materials: WI, shape: 'long', rows: 3, gems: 4, props: ['firework', 'lantern'], lanterns: 2, shots: ASP, world: 'twilight', seed: 19 },
  { name: 'Jelly Glacier', intro: 'tall ice + jelly', materials: ICE, shape: 'tall', rows: 2, gems: 3, props: ['jelly'], shots: ASP, world: 'alpine', seed: 6 },
  { name: 'Windy Crossing', intro: 'long + windmill', materials: WI, shape: 'long', rows: 2, gems: 4, props: ['windmill', 'sail'], shots: ASP, world: 'citadel', seed: 19 },
  { name: 'Great Timber Fort', intro: 'three rows', materials: W, shape: 'tall', rows: 3, gems: 4, props: ['firework'], shots: ASP, world: 'sunset', seed: 64 },
  { name: 'Ice Keep', intro: 'ice + stone', materials: { ice: 4, stone: 1 }, shape: 'normal', rows: 3, gems: 3, props: ['bell', 'spire'], shots: ASP, world: 'alpine', seed: 4 },
  { name: 'Sky Citadel', intro: 'everything', materials: WIS, shape: 'normal', rows: 3, gems: 4, props: ['windmill', 'lantern', 'roof'], lanterns: 2, shots: ASP, world: 'citadel', seed: 15 },
].map(r => Object.freeze(r)));

export const TOTAL_LEVELS = CURRICULUM.length;

/** the first seed (from the recipe's) that the generator can lay out */
export function buildFort(recipe, seed = recipe.seed) {
  for (let s = seed; s < seed + 200; s++) {
    const pieces = generateFort(recipe, s);
    if (pieces) return { pieces, seed: s };
  }
  throw new Error(`no layout for ${recipe.name}`);
}

function buildLevel(index) {
  const r = CURRICULUM[index];
  const { pieces, seed } = buildFort(r);
  return Object.freeze({
    id: `L${index + 1}`,
    level: index + 1,
    name: r.name,
    intro: r.intro,
    tutorial: r.intro === 'tutorial',
    worldId: r.world,
    seed,
    shots: Object.freeze([...r.shots]),
    parShots: 2,
    isBoss: false,
    pieces: Object.freeze(pieces.map(p => Object.freeze(p))),
  });
}

export const LEVELS = Object.freeze(Array.from({ length: TOTAL_LEVELS }, (_, i) => buildLevel(i)));

export function getLevel(index) {
  const n = Math.floor(Number(index) || 0);
  return LEVELS[((n % TOTAL_LEVELS) + TOTAL_LEVELS) % TOTAL_LEVELS];
}

/** Axis-aligned extents of a piece (handles pillars lying on their side). */
export function pieceExtents(p) {
  const lying = Math.abs(Math.abs(p.rz ?? 0) - Math.PI / 2) < 1e-3;
  const w = lying ? p.h : p.w;
  const h = lying ? p.w : p.h;
  return {
    x0: p.x - w / 2, x1: p.x + w / 2,
    y0: p.y - h / 2, y1: p.y + h / 2,
    z0: p.z - p.d / 2, z1: p.z + p.d / 2,
  };
}
