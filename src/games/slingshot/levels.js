// Slingshot Smash forts (Kas 2026-12-10 21:51, Gemini brief as a guide): 5 handcrafted, asymmetric, OPEN
// timber contraptions (Castle in the Sky / Howl's Moving Castle): sky shows through the legs, every
// joint is readable and snapping one leg or ice strut topples the rest off the floating island. Warm
// timber is the skeleton; stone is used as weights, slabs and one dedicated stone keep. Glowing gem
// stars are the targets: a fall collects them. Then the same 5 mirrored (levels 6-10).
//
// Coordinates are fortress-local metres on the 1.30 x 0.60 m floating deck:
//   x = across (-0.65 .. +0.65), y = CENTRE height above the deck (0 = resting on it),
//   z = depth from the fortress centre (negative = further away, positive = towards the player).
// Every piece rests exactly on the deck or on the piece below it, with no overlaps
// (tests/slingshot.test.js checks this), and all of them spawn asleep until a shot comes near.
import { KIT, JELLY, kitCollider, lanternLength } from './fort-config.js';

export const WORLD_ORDER = Object.freeze(['valley', 'sunset', 'twilight', 'alpine', 'citadel']);

const r3 = v => Math.round(v * 1000) / 1000;

/** A small fort builder: every helper takes the BOTTOM height and returns the top. */
function builder() {
  const pieces = [];
  const api = {
    pieces,
    /** procedural wood / stone block (w x h x d), bottom at `bottom` */
    block(material, w, h, d, x, bottom, z = 0, extra = null) {
      pieces.push({
        material, shape: 'block', w, h, d,
        x: r3(x), y: bottom + h * 0.5, z: r3(z), ry: 0, rz: 0, ...(extra ?? {}),
      });
      return bottom + h;
    },
    /** 4 posts at the corners of a w x d footprint */
    posts(material, sec, h, cx, cz, w, d, bottom) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        api.block(material, sec, h, sec, cx + sx * (w / 2 - sec / 2), bottom, cz + sz * (d / 2 - sec / 2));
      }
      return bottom + h;
    },
    /** a fixed-size kit prop at uniform scale s (collider from fort-config.js) */
    kit(kind, x, bottom, z = 0, s = null, extra = null) {
      const sc = s ?? KIT[kind].s;
      const [w, h, d] = kitCollider(kind, sc);
      const rz = extra?.rz ?? 0;
      const lying = Math.abs(Math.abs(rz) - Math.PI / 2) < 1e-3;
      const hy = lying ? w : h; // a pillar on its side: its width becomes its height
      pieces.push({
        material: KIT[kind].material, shape: 'kit', kit: kind, s: sc, w, h, d,
        x: r3(x), y: bottom + hy * 0.5, z: r3(z), ry: extra?.ry ?? 0, rz,
      });
      return bottom + hy;
    },
    /** a glowing gem star (the target) standing on the piece below */
    gem(x, bottom, z = 0) { return api.kit('gem', x, bottom, z); },
    /** a lantern / bell hanging from the underside of the piece above (hangY = that piece's bottom) */
    hang(kind, x, hangY, z = 0, s = KIT[kind].s) {
      const len = lanternLength(s, kind);
      pieces.push({
        material: kind, shape: kind, kit: kind, s, visualOnly: true,
        w: r3(KIT[kind].size[0] * s), h: len, d: r3(KIT[kind].size[2] * s),
        x: r3(x), y: hangY - len * 0.5, z: r3(z), hangY, ry: 0, rz: 0,
      });
      return hangY;
    },
    lantern(x, hangY, z = 0) { return api.hang('lantern', x, hangY, z); },
    bell(x, hangY, z = 0) { return api.hang('bell', x, hangY, z); },
    /** a windmill wheel on the front face (z = mountZ) of the crossbeam at hub height hubY */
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

// ---- Fort 1: Windmill Lookout (Sky Meadow) -------------------------------------------------------
// A two-storey open timber lookout with a windmill on its top beam and a roof, a lantern bridge on two
// timber trestles, and a stone slab on ice cubes carrying a sky-sail. Three gems; a Jelly Cube below.
function fortLookout() {
  const f = builder();
  const cx = -0.40, cz = -0.05;
  let y = f.posts('wood', 0.04, 0.16, cx, cz, 0.26, 0.22, 0);
  f.jelly(cx, 0, cz);
  y = f.block('wood', 0.28, 0.03, 0.24, cx, y, cz);
  f.gem(cx + 0.04, y, cz);
  y = f.posts('wood', 0.04, 0.14, cx, cz, 0.26, 0.22, y);
  const top = f.block('wood', 0.28, 0.03, 0.30, cx, y, cz);
  f.windmill(cx, y + 0.015, cz + 0.15, 1);
  f.kit('roof', cx, top, cz);
  // lantern bridge on two timber trestles
  for (const tx of [-0.12, 0.14]) for (const tz of [-0.06, 0.06]) f.block('wood', 0.04, 0.22, 0.04, tx, 0, tz);
  const deck = f.block('wood', 0.40, 0.03, 0.16, 0.01, 0.22, 0);
  f.lantern(0.01, 0.22, 0);
  f.gem(0.07, deck, 0);
  f.block('wood', 0.06, 0.06, 0.06, -0.11, deck, 0);
  // right: stone slab on two ice cubes with a sky-sail and a gem
  f.kit('iceCube', 0.35, 0, -0.03);
  const cube = f.kit('iceCube', 0.51, 0, -0.03);
  const slab = f.block('stone', 0.36, 0.04, 0.16, 0.43, cube, -0.03);
  f.kit('sail', 0.47, slab, -0.03);
  f.gem(0.30, slab, -0.03);
  // front: a stone footing and timber crates
  f.block('stone', 0.08, 0.07, 0.08, -0.05, 0, 0.20);
  f.block('stone', 0.08, 0.07, 0.08, -0.05, 0.07, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, 0.30, 0, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, 0.37, 0, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, 0.335, 0.06, 0.20);
  return f.pieces;
}

// ---- Fort 2: Stone Keep (Golden Afternoon) ----------------------------------------------------------
// The one heavy level: a two-storey stone keep with a battlement and a Firework Box in its open ground
// floor, a timber bell gate with a stone counterweight, a slate-spired stone turret and a timber scaffold.
function fortKeep() {
  const f = builder();
  const cx = 0.30, cz = -0.05;
  let y = f.posts('stone', 0.065, 0.20, cx, cz, 0.36, 0.28, 0);
  f.kit('firework', cx, 0, cz + 0.02);
  y = f.block('stone', 0.38, 0.05, 0.30, cx, y, cz);
  const floor2 = y;
  for (const sx of [-1, 1]) f.block('stone', 0.065, 0.15, 0.065, cx + sx * 0.1475, y, cz + 0.1075);
  f.block('stone', 0.36, 0.15, 0.05, cx, y, cz - 0.115);
  f.gem(cx, floor2, cz + 0.02);
  y = f.block('stone', 0.38, 0.04, 0.30, cx, floor2 + 0.15, cz);
  f.kit('battlement', cx, y, cz);
  // timber bell gate with a stone counterweight on its beam
  f.block('wood', 0.04, 0.26, 0.04, -0.24, 0, 0);
  f.block('wood', 0.04, 0.26, 0.04, 0.02, 0, 0);
  const beam = f.block('wood', 0.32, 0.035, 0.10, -0.11, 0.26, 0);
  f.bell(-0.11, 0.26, 0);
  f.gem(-0.11, 0, 0);
  f.block('wood', 0.06, 0.06, 0.06, -0.21, beam, 0);
  f.block('stone', 0.07, 0.06, 0.07, -0.02, beam, 0);
  // left: slate turret
  const tx = -0.50, tz = -0.10;
  y = f.block('stone', 0.15, 0.10, 0.15, tx, 0, tz);
  y = f.block('stone', 0.15, 0.10, 0.15, tx, y, tz);
  y = f.block('stone', 0.15, 0.10, 0.15, tx, y, tz);
  f.kit('spire', tx, y, tz, 0.35);
  // front left: a rickety timber scaffold with a gem on its plank
  f.block('wood', 0.035, 0.12, 0.035, -0.50, 0, 0.18);
  f.block('wood', 0.035, 0.12, 0.035, -0.30, 0, 0.18);
  const plank = f.block('wood', 0.24, 0.03, 0.08, -0.40, 0.12, 0.18);
  f.gem(-0.40, plank, 0.18);
  // front right: crates and a low stone wall
  f.block('wood', 0.06, 0.06, 0.06, 0.52, 0, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, 0.52, 0.06, 0.20);
  f.block('stone', 0.08, 0.06, 0.05, 0.12, 0, 0.20);
  f.block('stone', 0.08, 0.06, 0.05, 0.21, 0, 0.20);
  return f.pieces;
}

// ---- Fort 3: Frost Mill (Frost Morning) -------------------------------------------------------------
// A glacial ice bay (a fallen pillar as the lintel), an open timber mill tower with a windmill and a roof
// (Jelly Cube on its ground floor), a stone slab on ice cubes with a sky-sail, and a timber shelf in front.
function fortFrost() {
  const f = builder();
  // left: ice bay with a gem inside
  f.kit('icePillar', -0.55, 0, 0);
  f.kit('icePillar', -0.33, 0, 0);
  f.gem(-0.44, 0, 0);
  const lintel = f.kit('icePillar', -0.44, KIT.icePillar.size[1] * KIT.icePillar.s, 0, null, { rz: Math.PI / 2 });
  f.kit('iceCube', -0.44, lintel, 0);
  // centre: the mill tower
  const cx = 0.0, cz = -0.04;
  let y = f.posts('wood', 0.04, 0.20, cx, cz, 0.24, 0.20, 0);
  f.jelly(cx, 0, cz);
  y = f.block('wood', 0.26, 0.03, 0.22, cx, y, cz);
  f.gem(cx, y, cz);
  y = f.posts('wood', 0.04, 0.15, cx, cz, 0.24, 0.20, y);
  const top = f.block('wood', 0.26, 0.03, 0.28, cx, y, cz);
  f.windmill(cx, y + 0.015, cz + 0.14, -1);
  f.kit('roof', cx, top, cz, 0.36);
  // right: stone slab on ice cubes with a sky-sail and a gem
  f.kit('iceCube', 0.33, 0, -0.06);
  const cube = f.kit('iceCube', 0.53, 0, -0.06);
  const slab = f.block('stone', 0.36, 0.04, 0.18, 0.43, cube, -0.06);
  f.kit('sail', 0.48, slab, -0.06);
  f.gem(0.31, slab, -0.06);
  // front: a timber shelf with a crate, a little ice pillar and a crate stack
  f.block('wood', 0.035, 0.10, 0.035, 0.30, 0, 0.20);
  f.block('wood', 0.035, 0.10, 0.035, 0.50, 0, 0.20);
  const shelf = f.block('wood', 0.26, 0.03, 0.08, 0.40, 0.10, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, 0.44, shelf, 0.20);
  f.kit('icePillar', 0.12, 0, 0.20, 0.35);
  f.block('wood', 0.06, 0.06, 0.06, -0.15, 0, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, -0.22, 0, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, -0.185, 0.06, 0.20);
  return f.pieces;
}

// ---- Fort 4: Lantern Market (Lantern Dusk) ----------------------------------------------------------
// Two open roofed market stalls glowing with lanterns, a stone-pillared gate with a lantern, a bell and a
// Firework Box on its beam, crate stacks, a bench and a sky-sail on the end.
function fortMarket() {
  const f = builder();
  for (const cx of [-0.38, 0.38]) {
    const cz = -0.04;
    let y = f.posts('wood', 0.04, 0.22, cx, cz, 0.30, 0.22, 0);
    f.gem(cx, 0, cz - 0.05);
    y = f.block('wood', 0.32, 0.03, 0.24, cx, y, cz);
    f.lantern(cx, 0.22, cz + 0.07);
    f.kit('roof', cx, y, cz, 0.4);
  }
  // the gate: two stone pillars, a timber beam with a lantern and a bell, the Firework Box and a gem on top
  f.block('stone', 0.065, 0.30, 0.065, -0.15, 0, 0);
  f.block('stone', 0.065, 0.30, 0.065, 0.15, 0, 0);
  const beam = f.block('wood', 0.40, 0.035, 0.10, 0, 0.30, 0);
  f.lantern(-0.06, 0.30, 0);
  f.bell(0.06, 0.30, 0);
  f.kit('firework', 0.06, beam, 0);
  f.gem(-0.10, beam, 0);
  // crate stacks and a sky-sail at the ends
  f.block('wood', 0.06, 0.06, 0.06, -0.60, 0, 0.12);
  f.block('wood', 0.06, 0.06, 0.06, -0.60, 0.06, 0.12);
  f.block('wood', 0.06, 0.06, 0.06, 0.40, 0, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, 0.40, 0.06, 0.20);
  f.kit('sail', 0.56, 0, 0.20, 0.3);
  // a bench in front of the gate
  f.block('wood', 0.05, 0.05, 0.05, -0.10, 0, 0.20);
  f.block('wood', 0.05, 0.05, 0.05, 0.10, 0, 0.20);
  f.block('wood', 0.28, 0.025, 0.07, 0, 0.05, 0.20);
  return f.pieces;
}

// ---- Fort 5: Sky Citadel (Cloud Citadel) ------------------------------------------------------------
// The finale: a stone tower with a slate spire (Jelly Cube below), an open timber tower with a windmill
// and a roof (Firework Box below), a timber gate with a lantern and a bell, and an ice porch with a sail.
function fortCitadel() {
  const f = builder();
  // left: stone tower
  let cx = -0.44; let cz = -0.06;
  let y = f.posts('stone', 0.06, 0.18, cx, cz, 0.26, 0.24, 0);
  f.jelly(cx, 0, cz);
  y = f.block('stone', 0.28, 0.04, 0.26, cx, y, cz);
  f.gem(cx, y, cz);
  y = f.posts('stone', 0.06, 0.14, cx, cz, 0.26, 0.24, y);
  y = f.block('stone', 0.28, 0.04, 0.26, cx, y, cz);
  f.kit('spire', cx, y, cz, 0.35);
  // right: open timber tower
  cx = 0.42; cz = -0.06;
  y = f.posts('wood', 0.04, 0.20, cx, cz, 0.24, 0.22, 0);
  f.kit('firework', cx, 0, cz);
  y = f.block('wood', 0.26, 0.03, 0.24, cx, y, cz);
  f.gem(cx, y, cz);
  y = f.posts('wood', 0.04, 0.14, cx, cz, 0.24, 0.22, y);
  const top = f.block('wood', 0.26, 0.03, 0.30, cx, y, cz);
  f.windmill(cx, y + 0.015, cz + 0.15, 1);
  f.kit('roof', cx, top, cz, 0.38);
  // middle: timber gate with a lantern and a bell, a gem on its beam
  f.block('wood', 0.04, 0.24, 0.04, -0.14, 0, 0);
  f.block('wood', 0.04, 0.24, 0.04, 0.14, 0, 0);
  const beam = f.block('wood', 0.34, 0.035, 0.10, 0, 0.24, 0);
  f.lantern(-0.06, 0.24, 0);
  f.bell(0.06, 0.24, 0);
  f.gem(0, beam, 0);
  // front: ice porch with a gem beneath and a sky-sail on its plank
  f.kit('iceCube', -0.15, 0, 0.20);
  f.kit('iceCube', 0.15, 0, 0.20);
  f.gem(0, 0, 0.20);
  const plank = f.block('wood', 0.40, 0.03, 0.10, 0, KIT.iceCube.size[1] * KIT.iceCube.s, 0.20);
  f.kit('sail', 0.0, plank, 0.20);
  // fillers: crates front left, stone blocks front right
  f.block('wood', 0.06, 0.06, 0.06, -0.55, 0, 0.20);
  f.block('wood', 0.06, 0.06, 0.06, -0.55, 0.06, 0.20);
  f.block('stone', 0.07, 0.06, 0.07, 0.55, 0, 0.20);
  f.block('stone', 0.07, 0.06, 0.07, 0.55, 0.06, 0.20);
  return f.pieces;
}

const FORTS = [
  { id: 'lookout', name: 'Windmill Lookout', worldId: 'valley', build: fortLookout,
    shots: ['iron', 'iron', 'split', 'iron', 'iron'], parShots: 3 },
  { id: 'keep', name: 'Stone Keep', worldId: 'sunset', build: fortKeep,
    shots: ['iron', 'iron', 'blast', 'split', 'iron'], parShots: 3 },
  { id: 'frost', name: 'Frost Mill', worldId: 'alpine', build: fortFrost,
    shots: ['split', 'iron', 'iron', 'split', 'iron'], parShots: 3 },
  { id: 'market', name: 'Lantern Market', worldId: 'twilight', build: fortMarket,
    shots: ['iron', 'split', 'iron', 'iron', 'split'], parShots: 3 },
  { id: 'citadel', name: 'Sky Citadel', worldId: 'citadel', build: fortCitadel,
    shots: ['iron', 'split', 'blast', 'iron', 'split', 'iron'], parShots: 4 },
];

export const FORT_COUNT = FORTS.length;
export const TOTAL_LEVELS = FORTS.length * 2;

function mirror(pieces) {
  return pieces.map(p => ({ ...p, x: r3(-p.x), ry: p.ry ? -p.ry : 0, rz: p.rz ? -p.rz : 0 }));
}

function buildLevel(index) {
  const fort = FORTS[index % FORTS.length];
  const mirrored = index >= FORTS.length;
  const base = fort.build();
  return Object.freeze({
    id: `${fort.id}${mirrored ? '-mirror' : ''}`,
    level: index + 1,
    name: mirrored ? `${fort.name} II` : fort.name,
    worldId: fort.worldId,
    shots: Object.freeze([...fort.shots]),
    parShots: fort.parShots,
    defaultAmmo: fort.shots[0],
    isBoss: false,
    mirrored,
    pieces: Object.freeze((mirrored ? mirror(base) : base).map(p => Object.freeze(p))),
  });
}

export const LEVELS = Object.freeze(Array.from({ length: TOTAL_LEVELS }, (_, i) => buildLevel(i)));

export function getLevel(index) {
  const n = Math.floor(Number(index) || 0);
  return LEVELS[((n % TOTAL_LEVELS) + TOTAL_LEVELS) % TOTAL_LEVELS];
}

export function getWorldForLevel(index) {
  return getLevel(index).worldId;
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
