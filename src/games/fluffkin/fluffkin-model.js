// The Flumpkins: Kas's StarSoot soot sprites (star-soot.js, pure three.js).
// FINAL design (Kas, 2026-12-05 21:17). Creatures are built in three.js, never
// from GLB model files (Kas).
//
// Swapping the creature: add a three.js module to CREATURES below. Its
// create({ color, scale, pool }) must return what StarSoot returns: group,
// bodyPivot (body centre, +z = front), starMesh, state (squash, squashVel,
// eyeScale, pupilScale, blinkValue, gaze, blushIntensity, candyPulse, starDetached,
// arm Bezier points L1-L3 / R1-R3 in bodyPivot space), setState('idle' |
// 'tickled'), lookAt(v | null), setDetailLevel(n), triggerPop(), update(dt, vel)
// and dispose(). Pick one with ?flumpkin=<name> (the default is DEFAULT_CREATURE).
//
// This file adapts StarSoot to the game: the same kit as before
// (makeFluffkin / animateFluffkin, f.root, f.col, f.cy, f.mood, f.squash ...),
// so game.js only changed where the catch uses StarSoot's own pop. StarSoot does
// the fur, eyes, blinking, gaze, squash and stretch, the hug-the-star idle and
// the tickle; on top of it this file poses the long noodle arms for the game's
// moments (wave, beg, clap, scratch, peekaboo, flail, climb, holding a buddy's
// hand; otherwise loose at its sides), widens the eyes in surprise, droops them
// when sleepy, and lowers the fur shells with distance. The star is hidden (Kas 20:42).
import * as THREE from '@iwsdk/core';
import { createStarSoot, CANDY_COLORS } from './star-soot.js';

export const CREATURES = { starsoot: createStarSoot };
const DEFAULT_CREATURE = 'starsoot';
const pickCreature = () => {
  let name = DEFAULT_CREATURE;
  try { name = new URLSearchParams(location.search).get('flumpkin') ?? name; } catch { /* no window */ }
  return CREATURES[name] ?? CREATURES[DEFAULT_CREATURE];
};

export const FLUFF_COLOURS = [
  { name: 'pink', base: '#ff77b7', bulb: 0xff9ecb, css: '#ff5fa8' },
  { name: 'cyan', base: '#26e6ff', bulb: 0x9ff6ff, css: '#1fd3ec' },
  { name: 'yellow', base: '#ffd84a', bulb: 0xffe680, css: '#ffc21a' },
  { name: 'mint', base: '#56f0b0', bulb: 0x9dffd6, css: '#22c98a' },
  { name: 'lavender', base: '#b788ff', bulb: 0xd5c0ff, css: '#9466ff' },
  { name: 'orange', base: '#ff9a4a', bulb: 0xffbe8a, css: '#ff7d26' },
  // the rare golden one (not in the normal mix): glitters and is quick
  { name: 'golden', base: '#ffcd45', bulb: 0xfff3b0, css: '#ffb800', gold: true },
];
export const GOLD = 6;
export { CANDY_COLORS };

const SOOT_R = .092;        // StarSoot's outer radius at scale 1 (core 6.8 cm + fur 2.4 cm)
const SOOT_CY = .094;       // its body centre above the ground at scale 1
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _v = V(), _w = V(), _sh = V();

// pool: 'preview' for the wall portal's own copy (its materials get the portal's stencil)
export function fluffkinKit({ pool = 'game' } = {}) {
  const create = pickCreature();
  const T = { value: 0 };
  const viewer = V(0, 1.4, 1.5); // the player's head (world), for the fur detail; the game keeps it up to date

  // Make one Flumpkin. r = its radius in metres.
  function makeFluffkin(ci, r = SOOT_R) {
    const k = ci % FLUFF_COLOURS.length, col = FLUFF_COLOURS[k];
    const S = r / SOOT_R;
    const soot = create({ color: col.base, scale: S, pool });
    const root = new THREE.Group(); root.add(soot.group);
    // In the XR view (IWER at least) three's frustum test dropped every StarSoot part although
    // they sit in view; they are small and nearly always on screen, so skip the test.
    soot.group.traverse(o => { o.frustumCulled = false; });
    // no star (Kas 20:42: it did nothing): hidden, and StarSoot treats it as let go (no glow on its belly)
    soot.starMesh.visible = false; soot.state.starDetached = true;
    const st = soot.state;
    const f = {
      root, soot, col, ci, k, r, cy: SOOT_CY * S, mood: 'smile', t: Math.random() * 10, phase: Math.random() * 6.28,
      // about four in ten have a heartbeat: their star beats (and a catch dazes the ones round them)
      pulser: Math.random() < .4, pulseRate: .8 + Math.random() * .5,
      glowMeshes: [], mode: 'idle', popping: false, lodT: Math.random() * .5,
      dispose() { soot.dispose({ disposeDetachedStar: true }); },
    };
    // the game squashes it on a hit or a landing: StarSoot's own spring
    Object.defineProperty(f, 'squash', { get: () => st.squash, set: v => { st.squash = v; } });
    Object.defineProperty(f, 'squashV', { get: () => st.squashVel, set: v => { st.squashVel = v; } });
    return f;
  }

  // ---- arms: Bezier control points in the body's frame (metres at scale 1,
  // +z = its front). Shoulders stay where StarSoot puts them. ----
  function arm(st, s, x1, y1, z1, x2, y2, z2, x3, y3, z3) {
    const P = s < 0 ? [st.L1, st.L2, st.L3] : [st.R1, st.R2, st.R3];
    P[0].set(s * x1, y1, z1); P[1].set(s * x2, y2, z2); P[2].set(s * x3, y3, z3);
  }
  // reach for a world point, keeping the arm a sensible length
  function reach(f, s, world, dx = 0) {
    const st = f.soot.state;
    f.soot.bodyPivot.worldToLocal(_v.copy(world)); _v.x += dx;
    _sh.set(s * .056, -.004, .01);
    _w.subVectors(_v, _sh); if (_w.length() > .16) _w.setLength(.16); _v.addVectors(_sh, _w);
    const P = s < 0 ? [st.L1, st.L2, st.L3] : [st.R1, st.R2, st.R3];
    P[2].copy(_v);
    P[1].lerpVectors(_sh, _v, .66).add(_w.set(s * .03, .02, 0));
    P[0].lerpVectors(_sh, _v, .33).add(_w.set(s * .035, -.005, 0));
  }

  // opts: still, air, wiggle, flail, cling, climb, wave (-1 / 1), beg, sleepy, charge (0-1:
  // hit, about to burst: StarSoot's pop), peek, dazed, clap, scratch (-1 / 1), doze,
  // near (0-1), tilt (-1..1), lookAt (world point), hold / grip ({ at: world point }).
  function animateFluffkin(f, dt, vel, opts = {}) {
    f.t += dt;
    const soot = f.soot, st = soot.state, m = f.mood, t = f.t;
    // the catch: StarSoot swells, giggles and pops; its star is let go (the game's motes carry the energy)
    if (opts.charge != null && !f.popping) {
      f.popping = true;
      soot.triggerPop();
    }
    if (f.popping) { soot.update(dt, null); return; }

    // its mood: happy = tickled (squinty ^ ^ eyes, flailing arms, giggles)
    const mode = m === 'happy' ? 'tickled' : 'idle';
    if (mode !== f.mode) { f.mode = mode; soot.setState(mode); }
    soot.lookAt(opts.doze ? null : opts.lookAt ?? null);

    // fewer fur shells further away (Gemini's numbers), checked twice a second
    if ((f.lodT -= dt) <= 0) {
      f.lodT = .5;
      const d = soot.group.getWorldPosition(_v).distanceTo(viewer);
      soot.setDetailLevel(d < 1.2 ? 12 : d < 2.6 ? 6 : 3);
    }
    soot.update(dt, vel);

    // ---- faces ----
    if (m === 'oh' || opts.air || opts.flail) { st.eyeScale.set(1.14, 1.22); st.pupilScale = .62; }
    if (opts.sleepy) st.blinkValue = Math.max(st.blinkValue, .55);
    if (opts.doze) st.blinkValue = .92 + .06 * Math.sin(t * 1.3);
    if (opts.dazed) st.gaze.set(Math.cos(t * 9) * .26, Math.sin(t * 9) * .2);
    if (m === 'cheeky') { st.gaze.x = .3 * Math.sign(Math.sin(f.phase) || 1); st.blushIntensity = .95; }
    if (opts.near) st.blushIntensity = Math.max(st.blushIntensity, .68 + .3 * opts.near);
    // a curious head tilt, a dozing nod, a dazed sway
    const bp = soot.bodyPivot;
    f.tilt = (f.tilt ?? 0) + ((opts.tilt ?? 0) * .3 - (f.tilt ?? 0)) * Math.min(1, dt * 6);
    bp.rotation.z += f.tilt + (opts.dazed ? .16 * Math.sin(t * 5.5) : 0);
    if (opts.doze) bp.rotation.x += .12 + .06 * Math.sin(t * 1.3);

    // ---- arms ----
    if (f.mode === 'tickled') return; // StarSoot's own giggly flailing
    const w = Math.sin(t * 14);
    for (const s of [-1, 1]) {
      if (opts.grip) { soot.bodyPivot.updateWorldMatrix(true, false); reach(f, s, opts.grip.at, s * .03); continue; }
      if (opts.hold && s === Math.sign(bp.worldToLocal(_v.copy(opts.hold.at)).x || 1)) { reach(f, s, opts.hold.at); continue; }
      if (opts.peek) {
        // hands over its eyes; now and then one slides aside to peek
        const aside = Math.sin(t * 1.4 + (s > 0 ? 0 : 2.2)) > .75 ? .045 : 0;
        arm(st, s, .095, -.005, .04, .075, .015, .088, .026 + aside, .02, .094); continue;
      }
      if (opts.air || opts.flail) {
        const a = Math.sin(t * 20 + s * 1.7);
        arm(st, s, .1, .01, .02, .125, .045 + .02 * a, .03, .12 + .015 * a, .085 + .025 * a, .04); continue;
      }
      if (opts.climb || opts.cling) {
        const up = opts.climb ? .5 + .5 * Math.sin(t * 7 + (s > 0 ? Math.PI : 0)) : .6;
        arm(st, s, .08, .04, .0, .07, .1, -.01, .045, .12 + .04 * up, -.02); continue;
      }
      if (opts.wave === s) { arm(st, s, .095, .02, .02, .12, .07, .03, .105 + .025 * w, .125, .04); continue; }
      if (opts.beg) { arm(st, s, .09, .02, .05, .08, .07, .08, .05, .11 + .006 * Math.sin(t * 8 + s), .08); continue; }
      if (opts.scratch === s) { arm(st, s, .09, .03, .01, .07, .1, .0, .022, .092, .02 + .008 * Math.sin(t * 26)); continue; }
      if (opts.clap) {
        const c = Math.abs(Math.sin(t * 13));
        arm(st, s, .09, -.005, .045, .06, .005, .1, .004 + .03 * c, .012, .112); continue;
      }
      // nothing to hug now the star is gone: arms hang loose at its sides, swaying a little
      const sw = Math.sin(t * 2.2 + (s > 0 ? 0 : 1.3)), sp = Math.min(1, vel.length() * 2);
      arm(st, s, .085, -.03, .015, .088 + .01 * sw, -.06, .02 - .02 * sp, .07 + .008 * sw, -.075, .03 - .03 * sp);
    }
  }

  return { makeFluffkin, animateFluffkin, time: T, viewer };
}
