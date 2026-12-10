// Slingshot Smash forts: 5 handcrafted, asymmetric miniature buildings from the Hybrid Fort Kit
// (Kas 2026-12-10), each with its own silhouette and toy payoff, then the same 5 mirrored
// (levels 6-10) on another floating platform. After level 10 the campaign starts again at 1.
//
// Coordinates are fortress-local metres on the 1.50 x 0.70 m floating deck:
//   x = across (-0.72 .. +0.72), y = CENTRE height above the deck (0 = resting on it),
//   z = depth from the fortress centre (negative = further away, positive = towards the player).
// Built from three size tiers: heavy anchors (beams, slabs), medium posts / pillars / walls and small
// fillers (crates, stone blocks), plus fixed-size kit pieces (roof, battlement, spire, lantern, imp,
// firework box, ice). Every piece rests exactly on the deck or on the piece below it, with no overlaps
// (tests/slingshot.test.js checks this), and all of them spawn asleep until a shot comes near.
import { KIT, JELLY, kitCollider, lanternLength } from './fort-config.js';

export const WORLD_ORDER = Object.freeze(['valley', 'sunset', 'twilight', 'alpine', 'citadel']);

// Colour moods per campaign world (the painted backdrop's grade comes from world-config.js; these only
// tint the fallback deck slab).
export const MOODS = [
  { id: 'golden', name: 'Sky Meadow', worldId: 'valley', stoneTint: 0xd8cbb8 },
  { id: 'canyon', name: 'Golden Meadow', worldId: 'sunset', stoneTint: 0xdfc1a2 },
  { id: 'twilight', name: 'Lantern Dusk', worldId: 'twilight', stoneTint: 0xbac4d6 },
  { id: 'alpine', name: 'Frost Morning', worldId: 'alpine', stoneTint: 0xc8ccd2 },
  { id: 'citadel', name: 'Cloud Citadel', worldId: 'citadel', stoneTint: 0xdcd3c2 },
];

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
    imp(x, bottom, z = 0, s = null) { return api.kit('imp', x, bottom, z, s); },
    /** a lantern hanging from the underside of the piece above (hangY = that piece's bottom) */
    lantern(x, hangY, z = 0, s = KIT.lantern.s) {
      const len = lanternLength(s);
      pieces.push({
        material: 'lantern', shape: 'lantern', kit: 'lantern', s, visualOnly: true,
        w: r3(KIT.lantern.size[0] * s), h: r3(len), d: r3(KIT.lantern.size[2] * s),
        x: r3(x), y: hangY - len * 0.5, z: r3(z), hangY, ry: 0, rz: 0,
      });
      return hangY;
    },
    jelly(x, bottom, z = 0) {
      const e = JELLY.size;
      pieces.push({ material: 'jelly', shape: 'jelly', w: e, h: e, d: e, x: r3(x), y: bottom + e / 2, z: r3(z), ry: 0, rz: 0 });
      return bottom + e;
    },
  };
  return api;
}

// ---- Fort 1: Lantern Watchtower (Sky Meadow) -----------------------------------------------------
// A two-storey timber watchtower with a terracotta roof, a lantern bridge on stone piers and a little
// stone hut with a battlement. A Jelly Cube waits inside the tower's ground floor.
function fortWatchtower() {
  const f = builder();
  // left: timber watchtower
  const cx = -0.42, cz = -0.04;
  let y = f.posts('wood', 0.045, 0.20, cx, cz, 0.30, 0.26, 0);
  f.block('wood', 0.08, 0.08, 0.08, cx - 0.05, 0, cz);
  f.block('wood', 0.08, 0.08, 0.08, cx - 0.05, 0.08, cz);
  f.jelly(cx + 0.05, 0, cz);
  y = f.block('wood', 0.32, 0.04, 0.28, cx, y, cz);
  f.imp(cx, y, cz + 0.02);
  y = f.posts('wood', 0.045, 0.19, cx, cz, 0.30, 0.26, y);
  y = f.block('wood', 0.32, 0.035, 0.28, cx, y, cz);
  f.kit('roof', cx, y, cz);
  // centre: lantern bridge on two stone piers
  for (const px of [-0.15, 0.17]) {
    f.block('stone', 0.09, 0.12, 0.09, px, 0, 0);
    f.block('stone', 0.09, 0.12, 0.09, px, 0.12, 0);
  }
  const deckTop = f.block('wood', 0.44, 0.045, 0.10, 0.01, 0.24, 0);
  f.lantern(0.01, 0.24, 0);
  f.imp(0.08, deckTop, 0);
  f.block('wood', 0.07, 0.07, 0.07, -0.12, deckTop, 0);
  // right: stone hut with a battlement crown
  const hx = 0.47, hz = -0.02;
  f.block('stone', 0.075, 0.22, 0.075, hx - 0.12, 0, hz + 0.06);
  f.block('stone', 0.075, 0.22, 0.075, hx + 0.12, 0, hz + 0.06);
  f.block('stone', 0.30, 0.22, 0.06, hx, 0, hz - 0.09);
  f.imp(hx, 0, hz);
  y = f.block('stone', 0.34, 0.06, 0.24, hx, 0.22, hz - 0.02);
  f.kit('battlement', hx, y, hz - 0.02, 0.42);
  f.block('stone', 0.08, 0.07, 0.08, 0.67, 0, -0.02);
  f.block('stone', 0.08, 0.07, 0.08, 0.67, 0.07, -0.02);
  return f.pieces;
}

// ---- Fort 2: Stone Keep (Golden Meadow) ----------------------------------------------------------
// A heavy two-storey stone keep with a battlement and a Firework Box in its open ground floor, a timber
// gate in the middle and a slate-spired stone turret.
function fortKeep() {
  const f = builder();
  // right: the keep
  const cx = 0.28, cz = -0.05;
  let y = f.posts('stone', 0.075, 0.24, cx, cz, 0.42, 0.32, 0);
  f.kit('firework', cx, 0, cz + 0.02);
  y = f.block('stone', 0.44, 0.06, 0.34, cx, y, cz);
  const floor2 = y;
  for (const sx of [-1, 1]) f.block('stone', 0.075, 0.18, 0.075, cx + sx * 0.1725, y, cz + 0.1225);
  f.block('stone', 0.42, 0.18, 0.06, cx, y, cz - 0.13);
  f.imp(cx - 0.06, floor2, cz + 0.03);
  y = f.block('stone', 0.44, 0.05, 0.34, cx, floor2 + 0.18, cz);
  f.kit('battlement', cx, y, cz, 0.45);
  // left: slate turret
  const tx = -0.40, tz = -0.06;
  y = f.block('stone', 0.17, 0.12, 0.17, tx, 0, tz);
  y = f.block('stone', 0.17, 0.12, 0.17, tx, y, tz);
  y = f.block('stone', 0.17, 0.12, 0.17, tx, y, tz);
  f.kit('spire', tx, y, tz, 0.4);
  // middle: timber gate with an imp underneath and a top-heavy load
  f.block('wood', 0.045, 0.20, 0.045, -0.24, 0, 0);
  f.block('wood', 0.045, 0.20, 0.045, 0.0, 0, 0);
  const beam = f.block('wood', 0.34, 0.045, 0.10, -0.12, 0.20, 0);
  f.imp(-0.12, 0, 0);
  f.block('wood', 0.08, 0.08, 0.08, -0.20, beam, 0);
  f.block('stone', 0.09, 0.07, 0.09, -0.04, beam, 0);
  // far right: an imp sheltering by a stone stack
  f.imp(0.60, 0, 0.10);
  for (let i = 0; i < 3; i++) f.block('stone', 0.09, 0.08, 0.09, 0.60, i * 0.08, -0.07);
  // front left: a low stone wall
  f.block('stone', 0.09, 0.07, 0.06, -0.50, 0, 0.18);
  f.block('stone', 0.09, 0.07, 0.06, -0.40, 0, 0.18);
  f.block('stone', 0.09, 0.07, 0.06, -0.45, 0.07, 0.18);
  return f.pieces;
}

// ---- Fort 3: Frost Lookout (Frost Morning) --------------------------------------------------------
// A glacial ice bay (two ice pillars and a fallen pillar as the lintel), a timber lookout with a Jelly
// Cube on its ground floor, and a frosty stack of ice cubes carrying a plank.
function fortFrost() {
  const f = builder();
  // left: ice bay
  f.kit('icePillar', -0.58, 0, 0);
  f.kit('icePillar', -0.30, 0, 0);
  f.imp(-0.44, 0, 0);
  const lintel = f.kit('icePillar', -0.44, 0.28, 0, 0.6, { rz: Math.PI / 2 });
  f.kit('iceCube', -0.44, lintel, 0);
  // centre: timber lookout with a roof
  const cx = 0.02, cz = -0.05;
  let y = f.posts('wood', 0.045, 0.22, cx, cz, 0.28, 0.24, 0);
  f.jelly(cx, 0, cz);
  y = f.block('wood', 0.30, 0.04, 0.26, cx, y, cz);
  f.imp(cx, y, cz + 0.01);
  y = f.posts('wood', 0.045, 0.18, cx, cz, 0.28, 0.24, y);
  y = f.block('wood', 0.30, 0.035, 0.26, cx, y, cz);
  f.kit('roof', cx, y, cz, 0.42);
  // right: ice cubes on a stone slab carrying a plank and an imp
  y = f.block('stone', 0.36, 0.06, 0.22, 0.45, 0, -0.02);
  f.kit('iceCube', 0.36, y, -0.02);
  const cubeTop = f.kit('iceCube', 0.54, y, -0.02);
  const plank = f.block('wood', 0.40, 0.04, 0.16, 0.45, cubeTop, -0.02);
  f.imp(0.43, plank, -0.02);
  f.kit('iceCube', 0.59, plank, -0.02, 0.42);
  // front: a frosted pillar and two stone blocks
  f.kit('icePillar', 0.30, 0, 0.19, 0.45);
  f.block('stone', 0.09, 0.07, 0.09, -0.15, 0, 0.20);
  f.block('stone', 0.09, 0.07, 0.09, -0.15, 0.07, 0.20);
  return f.pieces;
}

// ---- Fort 4: Lantern Market (Lantern Dusk) ---------------------------------------------------------
// Two roofed market stalls and a stone gate, three brass lanterns glowing over the stalls, and a
// Firework Box perched on top of the gate.
function fortMarket() {
  const f = builder();
  for (const cx of [-0.40, 0.40]) {
    const cz = -0.02;
    let y = f.posts('wood', 0.045, 0.24, cx, cz, 0.34, 0.24, 0);
    f.imp(cx, 0, cz - 0.02);
    y = f.block('wood', 0.38, 0.035, 0.28, cx, y, cz);
    f.lantern(cx, 0.24, cz + 0.12);
    f.kit('roof', cx, y, cz);
  }
  // the gate: two stone pillars, a timber beam with a lantern, the Firework Box on top
  f.block('stone', 0.075, 0.32, 0.075, -0.12, 0, 0);
  f.block('stone', 0.075, 0.32, 0.075, 0.12, 0, 0);
  const beam = f.block('wood', 0.40, 0.045, 0.10, 0, 0.32, 0);
  f.lantern(0, 0.32, 0);
  f.imp(0, 0, -0.08);
  f.kit('firework', 0, beam, 0);
  // crates stacked at both ends
  for (const x of [-0.66, 0.66]) {
    f.block('wood', 0.07, 0.07, 0.07, x, 0, 0.08);
    f.block('wood', 0.07, 0.07, 0.07, x, 0.07, 0.08);
  }
  return f.pieces;
}

// ---- Fort 5: Sky Citadel (Cloud Citadel) ----------------------------------------------------------
// The grand finale: a stone tower with a battlement (Jelly Cube below), a timber tower with a roof
// (Firework Box below), a lantern gate with a little spire between them and an ice porch in front.
function fortCitadel() {
  const f = builder();
  // left: stone tower
  let cx = -0.48; const cz = -0.06;
  let y = f.posts('stone', 0.07, 0.20, cx, cz, 0.30, 0.28, 0);
  f.jelly(cx, 0, cz);
  y = f.block('stone', 0.32, 0.05, 0.30, cx, y, cz);
  const l2 = y;
  for (const sx of [-1, 1]) f.block('stone', 0.07, 0.17, 0.07, cx + sx * 0.115, y, cz + 0.105);
  f.block('stone', 0.30, 0.17, 0.05, cx, y, cz - 0.115);
  f.imp(cx, l2, cz + 0.02);
  y = f.block('stone', 0.32, 0.045, 0.30, cx, l2 + 0.17, cz);
  f.kit('battlement', cx, y, cz, 0.45);
  // right: timber tower
  cx = 0.46;
  y = f.posts('wood', 0.045, 0.23, cx, cz, 0.28, 0.26, 0);
  f.kit('firework', cx, 0, cz);
  y = f.block('wood', 0.30, 0.04, 0.28, cx, y, cz);
  f.imp(cx, y, cz + 0.01);
  y = f.posts('wood', 0.045, 0.17, cx, cz, 0.28, 0.26, y);
  y = f.block('wood', 0.30, 0.035, 0.28, cx, y, cz);
  f.kit('roof', cx, y, cz, 0.45);
  // middle: lantern gate on stone piers with a small spire and an imp on top
  for (const px of [-0.14, 0.14]) {
    f.block('stone', 0.09, 0.13, 0.09, px, 0, 0);
    f.block('stone', 0.09, 0.13, 0.09, px, 0.13, 0);
  }
  const beam = f.block('wood', 0.40, 0.045, 0.10, 0, 0.26, 0);
  f.lantern(0, 0.26, 0);
  f.imp(0.08, beam, 0);
  f.kit('spire', -0.09, beam, 0, 0.3);
  // front: ice porch sheltering an imp
  f.kit('iceCube', -0.15, 0, 0.22, 0.55);
  f.kit('iceCube', 0.15, 0, 0.22, 0.55);
  f.imp(0, 0, 0.22);
  f.block('wood', 0.42, 0.04, 0.12, 0, KIT.iceCube.size[1] * 0.55, 0.22);
  // fillers: crates front left, stone blocks front right
  f.block('wood', 0.07, 0.07, 0.07, -0.60, 0, 0.18);
  f.block('wood', 0.07, 0.07, 0.07, -0.60, 0.07, 0.18);
  f.block('stone', 0.08, 0.07, 0.08, 0.62, 0, 0.18);
  f.block('stone', 0.08, 0.07, 0.08, 0.62, 0.07, 0.18);
  return f.pieces;
}

const FORTS = [
  { id: 'watchtower', name: 'Lantern Watchtower', worldId: 'valley', build: fortWatchtower,
    shots: ['iron', 'iron', 'split', 'iron', 'iron'], parShots: 3 },
  { id: 'keep', name: 'Stone Keep', worldId: 'sunset', build: fortKeep,
    shots: ['iron', 'iron', 'blast', 'split', 'iron'], parShots: 3 },
  { id: 'frost', name: 'Frost Lookout', worldId: 'alpine', build: fortFrost,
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
    mood: WORLD_ORDER.indexOf(fort.worldId),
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

export function getMood(moodIndex) {
  return MOODS[Math.max(0, Math.min(MOODS.length - 1, Math.floor(Number(moodIndex) || 0)))];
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
