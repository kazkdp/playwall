// Headless Havok check for Slingshot Smash forts (the same @babylonjs/havok WASM and the same body settings
// IWSDK's physics runtime uses: box colliders, densities, MINIMUM friction / MAXIMUM restitution combine).
// standCheck: the whole fort is woken (gravity on, live damping) and must stay put for 3 s.
// winCheck: a greedy shooter fires up to 3 seed balls (the iron shot) from the sling and must collect every gem star
// by the game's rules (falls, tips over, leaves the deck or gets hit). Breaking blocks is ignored, so a fort
// that passes here is at least as easy in the game.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MATERIAL_SPECS, AMMO_TYPES } from '../src/games/slingshot/ballistics.js';
import { DECK } from '../src/games/slingshot/world-config.js';
import { GEM } from '../src/games/slingshot/fort-config.js';

const HAVOK_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../node_modules/@babylonjs/havok');
let hkPromise = null;

export function loadHavok() {
  hkPromise ??= import(path.join(HAVOK_DIR, 'lib/esm/HavokPhysics_es.js')).then(m => m.default({
    wasmBinary: fs.readFileSync(path.join(HAVOK_DIR, 'lib/esm/HavokPhysics.wasm')),
  }));
  return hkPromise;
}

const DT = 1 / 90;            // the game steps physics at 90 Hz
const LIVE_LIN = 0.08;        // game.js LIVE_LIN_DAMPING
const LIVE_ANG = 0.14;        // game.js LIVE_ANG_DAMPING
const LOW_COM = { roof: -0.22, spire: -0.28, battlement: -0.12, sail: -0.18 };
/** the sling's pouch in fortress-local metres: ~0.14 m above the deck, ~2.2 m in front of the fort centre */
export const SLING = Object.freeze({ x: 0, y: 0.16, z: 2.2 });
const DECK_THICK = 0.24;

function makeWorld(hk) {
  const world = hk.HP_World_Create()[1];
  hk.HP_World_SetGravity(world, [0, -9.81, 0]);
  return world;
}

function addBox(hk, world, { w, h, d, x, y, z, density, friction, restitution, dynamic, com = null, lin = LIVE_LIN, ang = LIVE_ANG }) {
  const shape = hk.HP_Shape_CreateBox([0, 0, 0], [0, 0, 0, 1], [w, h, d])[1];
  return addBody(hk, world, shape, { x, y, z, density, friction, restitution, dynamic, com, lin, ang });
}

function addBody(hk, world, shape, { x, y, z, density, friction, restitution, dynamic, com = null, lin, ang }) {
  hk.HP_Shape_SetDensity(shape, density);
  hk.HP_Shape_SetMaterial(shape, [friction, friction, restitution, hk.MaterialCombine.MINIMUM, hk.MaterialCombine.MAXIMUM]);
  const body = hk.HP_Body_Create()[1];
  hk.HP_Body_SetShape(body, shape);
  hk.HP_Body_SetQTransform(body, [[x, y, z], [0, 0, 0, 1]]);
  hk.HP_Body_SetLinearDamping(body, lin);
  hk.HP_Body_SetAngularDamping(body, ang);
  const mp = hk.HP_Shape_BuildMassProperties(shape);
  const props = mp[0] === hk.Result.RESULT_OK ? mp[1] : [[0, 0, 0], 1, [1, 1, 1], [0, 0, 0, 1]];
  if (com) props[0] = com;
  hk.HP_Body_SetMassProperties(body, props);
  hk.HP_Body_SetMotionType(body, dynamic ? hk.MotionType.DYNAMIC : hk.MotionType.STATIC);
  hk.HP_World_AddBody(world, body, false);
  return body;
}

function buildFort(hk, world, pieces) {
  addBox(hk, world, { w: DECK.w, h: DECK_THICK, d: DECK.d, x: 0, y: -DECK_THICK / 2, z: 0, density: 1, friction: 0.8, restitution: 0.1, dynamic: false });
  const bodies = [];
  for (const p of pieces) {
    if (p.visualOnly) continue;
    const spec = MATERIAL_SPECS[p.material];
    const com = LOW_COM[p.kit] ? [0, p.h * LOW_COM[p.kit], 0] : null;
    const body = addBox(hk, world, { w: p.w, h: p.h, d: p.d, x: p.x, y: p.y, z: p.z, density: spec.density, friction: spec.friction, restitution: spec.restitution, dynamic: true, com });
    bodies.push({ p, body, gem: p.material === 'gem', collected: false });
  }
  return bodies;
}

const pose = (hk, body) => hk.HP_Body_GetQTransform(body)[1];
const tiltOf = (q) => 2 * Math.acos(Math.min(1, Math.abs(q[3])));

/** run the world; gems are collected by the game's rules */
function run(hk, world, bodies, seconds, ball = null) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    hk.HP_World_Step(world, DT);
    for (const b of bodies) {
      if (!b.gem || b.collected) continue;
      const [[x, y, z], q] = pose(hk, b.body);
      const v = hk.HP_Body_GetLinearVelocity(b.body)[1];
      const sp = Math.hypot(...v);
      if ((b.p.y - y > GEM.fallCollect && sp > 0.5) || tiltOf(q) > GEM.tiltCollect || y < -0.3
        || Math.abs(x) > DECK.w / 2 + 0.05 || Math.abs(z) > DECK.d / 2 + 0.05) b.collected = true;
      if (ball) {
        const [bp] = pose(hk, ball);
        if (Math.hypot(bp[0] - x, bp[1] - y, bp[2] - z) < AMMO_TYPES.iron.radius + 0.05) b.collected = true;
      }
    }
  }
}

/** Woken fort, 3 s of gravity: the worst piece may sag < 3 cm in the first 0.6 s, then drift < 8 mm and turn < 3 degrees. */
export async function standCheck(pieces) {
  const hk = await loadHavok();
  const world = makeWorld(hk);
  const bodies = buildFort(hk, world, pieces);
  // a loaded timber frame sags a centimetre or two as it takes its weight: measure from 0.6 s
  run(hk, world, bodies, 0.6);
  let sag = 0;
  const settled = bodies.map(b => { const [pos] = pose(hk, b.body); sag = Math.max(sag, Math.hypot(pos[0] - b.p.x, pos[1] - b.p.y, pos[2] - b.p.z)); return pos; });
  run(hk, world, bodies, 2.4);
  let move = 0; let turn = 0; let worst = null;
  for (const b of bodies) {
    const [[x, y, z], q] = pose(hk, b.body);
    const s0 = settled[bodies.indexOf(b)];
    move = Math.max(move, Math.hypot(x - s0[0], y - s0[1], z - s0[2]));
    if (tiltOf(q) > turn) { turn = tiltOf(q); worst = b.p; }
  }
  hk.HP_World_Release(world);
  return { sag, move, turn, worst, stands: sag < 0.03 && move < 0.008 && turn < 3 * Math.PI / 180 };
}

/** launch velocity that reaches target in a flat-ish arc (about 10 m/s across) */
export function aimVelocity(target, from = SLING) {
  const dx = target.x - from.x; const dy = target.y - from.y; const dz = target.z - from.z;
  const T = Math.hypot(dx, dz) / 9.5;
  return [dx / T, (dy + 0.5 * 9.81 * T * T) / T, dz / T];
}

function fire(hk, world, aim) {
  const spec = AMMO_TYPES.iron;
  const shape = hk.HP_Shape_CreateSphere([0, 0, 0], spec.radius)[1];
  const ball = addBody(hk, world, shape, { ...SLING, density: spec.density, friction: spec.friction, restitution: spec.restitution, dynamic: true, lin: 0.02, ang: 0.06 });
  hk.HP_Body_SetLinearVelocity(ball, aimVelocity(aim));
  return ball;
}

/** replay a list of aim points on a fresh world; returns gems collected */
export async function play(pieces, aims) {
  const hk = await loadHavok();
  const world = makeWorld(hk);
  const bodies = buildFort(hk, world, pieces);
  for (const a of aims) {
    const ball = fire(hk, world, a);
    run(hk, world, bodies, 2.6, ball);
  }
  const got = bodies.filter(b => b.gem && b.collected).length;
  const left = bodies.filter(b => b.gem && !b.collected).map(b => b.p);
  hk.HP_World_Release(world);
  return { got, left };
}

/** Greedy shooter: each shot tries aim points at and under every remaining gem and keeps the best. */
export async function winCheck(pieces, shots = 3) {
  const total = pieces.filter(p => p.material === 'gem').length;
  const aims = [];
  let state = await play(pieces, aims);
  for (let s = 0; s < shots && state.got < total; s++) {
    let best = null;
    for (const g of state.left) {
      for (const dy of [0, -0.08, -0.16, -0.26, -0.36]) {
        if (g.y + dy < 0.03) continue;
        for (const dx of [0, -0.07, 0.07]) {
          const a = { x: g.x + dx, y: g.y + dy, z: g.z };
          const r = await play(pieces, [...aims, a]);
          if (!best || r.got > best.r.got) best = { a, r };
        }
      }
    }
    if (!best) break;
    aims.push(best.a);
    state = best.r;
  }
  return { total, got: state.got, shotsUsed: aims.length, won: state.got >= total, aims };
}
