// Easter Egg encounters (Kas, 2026-12-06): while the kids choose a game,
// (for now SHOWCASE below: all ten take turns, so Kas can feel each one)
// ONE special visitor comes out of the wall per hub visit, picked by
// rarity: common ones most times, a rare one (the Sky Whale, the UFO, the
// ribbon dragon) about one visit in ten each. It flies about the room for
// half a minute or so and goes home through a portal; if the hub stays
// open it comes back now and then. When a game starts it fades away.
// The ordinary escapees (leaks.js) keep coming as before.
// Test one on the headset: add ?egg=<id> to the URL (e.g. ?egg=whale) and
// every hub visit gets that one; in dev, __egg('dragon') sends it now.
// Each encounter (sea.js, sky.js, toys.js) is make(group) ->
//   {movers: [mover], anchors: [{obj, size, glowing}], update(dt, t, E), dispose()}
// E: {box, eye, w, h, floorY} in wall coordinates (see PlaySystem.updateLeaks).
import { Group, Vector3 } from '@iwsdk/core';
import { disposeTree, sfx, PENTA } from '../../games/kit.js';
import { whale, fishSchool, jellyfish } from './sea.js';
import { butterflies, bird, rainCloud } from './sky.js';
import { balloonPlanes, ufo, rocket, dragon } from './toys.js';
import { rand } from './kit.js';

// weight: common 12, uncommon 8, rare 10 (Kas: rare ~10%). life: seconds out.
export const ENCOUNTERS = [
  { id: 'balloon', n: 1, title: 'Balloon & Paper Planes', rarity: 'common', weight: 12, life: 26, make: balloonPlanes },
  { id: 'whale', n: 2, title: 'The Sky Whale', rarity: 'rare', weight: 10, life: 34, make: whale },
  { id: 'fish', n: 3, title: 'School of Tiny Fish', rarity: 'common', weight: 12, life: 26, make: fishSchool },
  { id: 'butterflies', n: 4, title: 'Garden Butterflies', rarity: 'common', weight: 12, life: 28, make: butterflies },
  { id: 'bird', n: 5, title: 'Little Woodland Bird', rarity: 'common', weight: 12, life: 24, make: bird },
  { id: 'jellyfish', n: 6, title: 'Glowing Jellyfish', rarity: 'uncommon', weight: 8, life: 30, make: jellyfish },
  { id: 'cloud', n: 7, title: 'Mini Rain Cloud', rarity: 'common', weight: 12, life: 28, make: rainCloud },
  { id: 'ufo', n: 8, title: 'Tiny Retro UFO', rarity: 'rare', weight: 10, life: 26, make: ufo },
  { id: 'dragon', n: 9, title: 'Mini Ribbon Dragon', rarity: 'rare', weight: 10, life: 32, make: dragon },
  { id: 'rocket', n: 10, title: 'Pocket Retro Rocket', rarity: 'uncommon', weight: 8, life: 22, make: rocket },
];
const byId = id => ENCOUNTERS.find(e => e.id === id || String(e.n) === String(id)) ?? null;

// One encounter by weight. rnd: a number 0..1 (tests pass their own).
export function rollEncounter(rnd = Math.random()) {
  const total = ENCOUNTERS.reduce((a, e) => a + e.weight, 0);
  let x = rnd * total;
  for (const e of ENCOUNTERS) { x -= e.weight; if (x < 0) return e; }
  return ENCOUNTERS[ENCOUNTERS.length - 1];
}

// SHOWCASE (Kas 2026-12-06 21:19: "lets just show them off so i can get a
// feeling and then we will see how to reduce them"): all ten take turns,
// back to back, in a shuffled order that starts with a rare one and goes
// on where it left off after a game; each stays out SHOW_LIFE s. Set it to
// false for the rarity roll above (one encounter per hub visit).
export const SHOWCASE = true;
const SHOW_LIFE = 20;
const FIRST = SHOWCASE ? [1.5, 2.5] : [3.5, 6];  // s after the hub opens before it comes out
const AGAIN = SHOWCASE ? [2, 3.5] : [18, 30];   // s before the next (or the same again)
const LEAVE_MAX = 9;         // s it may take to fly home before it just fades
// The showcase order: every encounter once, shuffled, a rare one first.
function showOrder() {
  const a = ENCOUNTERS.slice().sort(() => Math.random() - .5);
  const r = a.findIndex(e => e.rarity === 'rare'); a.unshift(...a.splice(r, 1));
  return a;
}

// parent: the wall's root (wall coordinates). shadows: {make()} pairs of SDK
// ContactShadow blobs (PlaySystem.makeShadow). force: an encounter id from
// the URL (?egg=), or null. onEvent({type: 'enter'|'home', x, y}).
export function createEncounters(parent, { shadows = null, force = null, onEvent = () => {} } = {}) {
  const group = new Group(); parent.add(group);
  let def = null, cur = null, wait = rand(...FIRST), forced = byId(force), order = [], next = 0;
  const choose = () => {
    if (forced) return forced;
    if (!SHOWCASE) return rollEncounter();
    if (next >= order.length) { order = showOrder(); next = 0; }
    return order[next++];
  };
  const room = { floorY: -1.4, w: 1, h: 1 };
  const pick = (E, near) => {
    const P = E.portals;
    if (!P?.length) return new Vector3(0, 0, .02);
    let best = P[Math.floor(Math.random() * P.length)];
    if (near) { let bd = Infinity; for (const p of P) { const d = Math.hypot(p.x - near.x, p.y - near.y); if (d < bd) { bd = d; best = p; } } }
    return new Vector3(best.x, best.y, .02);
  };
  function spawn(d, E) {
    drop();
    const g = new Group(); group.add(g);
    const inst = d.make(g);
    const from = pick(E);
    for (const M of inst.movers) M.enter(from.clone().add(new Vector3(rand(-.03, .03), rand(-.03, .03), 0)));
    const shade = shadows ? inst.anchors.map(a => ({ ...a, S: shadows.make() })) : [];
    cur = { def: d, inst, g, age: 0, leaving: -1, shade };
    onEvent({ type: 'enter', x: from.x, y: from.y });
    [0, 2, 4, 7].forEach((n, j) => sfx.tone({ type: 'sine', at: j * .06, f: PENTA[n], d: .3, peak: .02 }));
  }
  function drop() {
    if (!cur) return;
    for (const a of cur.shade) a.S.dispose();
    cur.inst.dispose?.();
    group.remove(cur.g); disposeTree(cur.g);
    cur = null;
  }
  function leave(fast, E) {
    if (!cur || (cur.leaving >= 0 && !fast)) return;
    if (cur.leaving < 0) cur.leaving = cur.age;
    for (const M of cur.inst.movers) { if (fast) M.vanish(); else M.exit(pick(E, M.pos)); }
  }
  // Soft SDK shadows, as for the escapees (leaks.js shade): on the floor
  // below and on the glass, lit from up and to the left in front.
  function shade(a) {
    const o = a.obj, sc = Math.min(1, o.scale.x), p = o.position, size = a.size * sc, dark = a.glowing ? .35 * sc : sc;
    const hgt = Math.max(0, p.y - room.floorY);
    a.S.floor.position.set(p.x, room.floorY + .004, p.z);
    a.S.set('floor', size * (1 + hgt * .6), dark * .45 / (1 + hgt * 1.1));
    const z = Math.max(0, p.z), wx = p.x + .35 * z, wy = p.y - .6 * z;
    a.S.wall.position.set(wx, wy, .004);
    const on = Math.abs(wx) < room.w / 2 + .35 && Math.abs(wy) < room.h / 2 + .35;
    a.S.set('wall', size * (1 + z * 1.6), on ? dark * .38 * Math.max(0, 1 - z / .9) : 0);
  }
  return {
    // A new hub visit: roll this visit's encounter (or the forced one).
    newVisit() { if (!SHOWCASE || forced || !def) def = choose(); wait = rand(...FIRST); },
    // dev: send one out now (id or number); null: a new roll.
    force(id) { const d = byId(id); forced = d; def = d ?? choose(); wait = 0; if (cur) drop(); },
    // menu: the kids are choosing (it only comes out then). E: see above.
    update(dt, t, E, menu) {
      room.floorY = E.floorY; room.w = E.w; room.h = E.h;
      if (!menu) { if (cur) { leave(true, E); if (SHOWCASE && def === cur.def) def = choose(); } }
      else if (!cur) {
        def ??= choose();
        wait -= dt;
        if (wait <= 0) spawn(def, E);
      }
      if (!cur) return;
      cur.age += dt;
      if (cur.leaving < 0 && cur.age > (SHOWCASE ? Math.min(SHOW_LIFE, cur.def.life) : cur.def.life)) leave(false, E);
      if (cur.leaving >= 0 && cur.age - cur.leaving > LEAVE_MAX) leave(true, E);
      cur.inst.update(dt, t, E);
      for (const a of cur.shade) shade(a);
      if (cur.inst.movers.every(M => M.done)) {
        const M = cur.inst.movers[0];
        if (cur.leaving >= 0 && menu) onEvent({ type: 'home', x: M.home.x, y: M.home.y });
        const shown = cur.def;
        drop(); wait = rand(...AGAIN);
        if (SHOWCASE && def === shown) def = choose(); // the next one in the show
      }
    },
    get out() { return !!cur; },
    get state() { return { id: def?.id ?? null, out: !!cur, phase: cur ? cur.inst.movers[0].phase : null, age: cur ? +cur.age.toFixed(1) : 0, forced: forced?.id ?? null, pos: cur ? cur.inst.anchors[0].obj.position.toArray() : null }; },
    dispose() { drop(); parent.remove(group); },
  };
}
