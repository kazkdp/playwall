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
// so game.js didn't have to change when the creature did. StarSoot does
// the fur, eyes, blinking, gaze, squash and stretch, the hug-the-star idle and
// the tickle; on top of it this file poses the long noodle arms for the game's
// moments (wave, beg, clap, scratch, peekaboo, flail, climb, holding a buddy's
// hand, wriggling and kicking when held, going floppy, cheering, gripping the cage bars,
// yawning, sneezing, swinging its arms back before a jump and up as it rises;
// otherwise loose at its sides), widens the eyes in surprise, droops them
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
];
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
      mode: 'idle', lodT: Math.random() * .5, glow: new THREE.Color(col.base), glowK: 1,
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

  // opts: still, air, wiggle, flail, cling, climb, wave (-1 / 1), wave2 (both arms),
  // beg, sleepy, peek, dazed, clap, scratch (-1 / 1), doze, near (0-1), tilt (-1..1),
  // lookAt (world point), hold / grip ({ at: world point }), held (wriggling in a
  // hand), floppy (gave up, hanging limp), cheer (both arms up), nyah (cheeky hands at
  // its ears), kick (feet swinging), yawn (0-1), sneeze (0-1: ah... choo), crouch, rise,
  // lean (extra body tilt, radians), dangle (with grip: hanging from a hand by both arms),
  // bang (phase in radians: both fists pounding on the glass in front of it).
  function animateFluffkin(f, dt, vel, opts = {}) {
    f.t += dt;
    const soot = f.soot, st = soot.state, m = f.mood, t = f.t;
    // its mood: happy = tickled (squinty ^ ^ eyes, flailing arms, giggles)
    const mode = m === 'happy' ? 'tickled' : 'idle';
    if (mode !== f.mode) { f.mode = mode; soot.setState(mode); }
    soot.lookAt(opts.doze ? null : opts.lookAt ?? null);

    // fewer fur shells further away (Gemini's numbers), checked twice a second
    if ((f.lodT -= dt) <= 0) {
      f.lodT = .5;
      const d = soot.group.getWorldPosition(_v).distanceTo(viewer);
      soot.setDetailLevel(d < 1.6 ? 16 : d < 3 ? 10 : 5);   // fewer Flumpkins now (10-15), so thicker fur
    }
    soot.update(dt, vel);
    // a hint of its own colour in the fur, breathing slowly, brighter when it is happy or excited
    const gk = (.75 + .25 * Math.sin(t * 1.7 + f.phase)) * (m === 'happy' || opts.cheer ? 1.5 : 1) * f.glowK;
    st.innerGlow.copy(f.glow).multiplyScalar(gk);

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
    // held in a hand: it wriggles its whole body to get free
    if (opts.held) {
      st.eyeScale.set(1.16, 1.24); st.pupilScale = .6;
      bp.rotation.z += .24 * Math.sin(t * 8.5) + .08 * Math.sin(t * 19);
      bp.rotation.x += .1 * Math.sin(t * 6.1);
      bp.rotation.y += .18 * Math.sin(t * 4.3);
    }
    if (opts.cheer) bp.rotation.z += .08 * Math.sin(t * 7);
    // gone floppy in your hand: it hangs, swaying, eyes half shut
    if (opts.floppy) { bp.rotation.z += .12 * Math.sin(t * 2.1); bp.rotation.x += .18; st.blinkValue = Math.max(st.blinkValue, .55); st.gaze.y = -.15; }
    // a big yawn: eyes shut, body stretched tall
    if (opts.yawn) { st.blinkValue = Math.max(st.blinkValue, .9 * opts.yawn); }
    // a sneeze: "ah... ah..." it tips back, then "choo!" it snaps forward
    if (opts.sneeze != null) { const k = opts.sneeze; bp.rotation.x += k < .75 ? -.35 * (k / .75) : .45 * Math.sin((k - .75) / .25 * Math.PI); st.blinkValue = Math.max(st.blinkValue, k > .5 ? .95 : 0); }
    if (opts.lean) bp.rotation.z += opts.lean;

    // ---- feet: kicking when held, swinging when sitting on the perch ----
    if (opts.floppy) {
      st.leftFootPos.set(-.028, .004, .006); st.rightFootPos.set(.028, .004, .006);
      st.leftFootPitch = .7 + .15 * Math.sin(t * 2.1); st.rightFootPitch = .7 - .15 * Math.sin(t * 2.1);
    } else if (opts.held || opts.kick) {
      const sp = opts.held ? 17 : 5.5, a = opts.held ? .7 : .4;
      st.leftFootPos.set(-.028, .006 + (opts.held ? .006 * Math.sin(t * sp) : 0), .01);
      st.rightFootPos.set(.028, .006 - (opts.held ? .006 * Math.sin(t * sp) : 0), .01);
      st.leftFootPitch = .5 + a * Math.sin(t * sp); st.rightFootPitch = .5 - a * Math.sin(t * sp);
    }

    // ---- arms ----
    if (f.mode === 'tickled') return; // StarSoot's own giggly flailing
    const w = Math.sin(t * 14);
    for (const s of [-1, 1]) {
      // dangling from your fist: both little hands hold on to your fingers, whatever else it does
      if (opts.dangle && opts.grip) { soot.bodyPivot.updateWorldMatrix(true, false); reach(f, s, opts.grip.at, s * .02); continue; }
      if (opts.held) {
        // both arms thrash: up over its head, out, down, each to its own beat
        const a = Math.sin(t * 11 + s * 1.9), b = Math.cos(t * 7.3 + s), c = Math.sin(t * 23 + s * 2);
        arm(st, s, .1 + .01 * b, .02 + .03 * a, .02, .125 + .02 * b, .06 + .06 * a, .03 + .02 * c, .115 + .035 * b, .1 + .07 * a, .05 + .02 * c); continue;
      }
      if (opts.floppy) {
        // limp noodle arms hanging down, swinging a little
        const g = Math.sin(t * 2.1 + s * .6);
        arm(st, s, .08, -.04, .01, .09 + .01 * g, -.09, .015, .075 + .015 * g, -.13, .02 + .01 * g); continue;
      }
      if (opts.grip) { soot.bodyPivot.updateWorldMatrix(true, false); reach(f, s, opts.grip.at, s * .03); continue; }
      if (opts.bang != null) {
        // banging on the glass in front of it: fists up and forward, each arm on its own
        // beat (opts.bang = phase in radians; a fist lands at each whole turn, the other arm half a turn later)
        const p = Math.pow(.5 + .5 * Math.cos(opts.bang + (s > 0 ? 0 : Math.PI)), 3);
        arm(st, s, .08, .05, .03, .085, .09, .06 + .03 * p, .05, .1 + .01 * (1 - p), .07 + .065 * p); continue;
      }
      if (opts.yawn) {
        // a long stretch: both arms reach up and out
        const k = opts.yawn;
        arm(st, s, .085, .02 + .04 * k, .0, .1 + .03 * k, .06 + .08 * k, .0, .09 + .04 * k, .08 + .12 * k, .0); continue;
      }
      if (opts.sneeze != null) {
        // hands fly up to its face, then out with the "choo"
        const k = opts.sneeze;
        if (k < .75) arm(st, s, .085, .0, .05, .06, .02, .095, .025, .035, .105);
        else arm(st, s, .1, .02, .03, .13, .05, .04, .14, .08, .05);
        continue;
      }
      if (opts.crouch) {
        // getting ready to jump: arms swing back
        arm(st, s, .085, -.02, -.02, .095, -.04, -.05, .085, -.05, -.08); continue;
      }
      if (opts.rise) {
        // going up: arms flung up over its head
        const g = Math.sin(t * 18 + s);
        arm(st, s, .08, .04, .0, .095, .1, .01, .085 + .01 * g, .16, .015); continue;
      }
      if (opts.cheer) {
        // both arms straight up, hands waggling
        const g = Math.sin(t * 16 + s);
        arm(st, s, .075, .06, .01, .08 + .01 * g, .13, .02, .06 + .02 * g, .19 + .01 * g, .02); continue;
      }
      if (opts.nyah) {
        // cheeky: thumbs at its ears, hands waggling at you
        const g = Math.sin(t * 18 + (s > 0 ? 0 : 1));
        arm(st, s, .09, .05, .03, .1, .1, .04, .1 + .015 * g, .12, .045 + .02 * g); continue;
      }
      if (opts.wave2) { const g = Math.sin(t * 9 + (s > 0 ? 0 : Math.PI)); arm(st, s, .095, .03, .02, .12 + .02 * g, .1, .03, .1 + .04 * g, .16, .04); continue; }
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
