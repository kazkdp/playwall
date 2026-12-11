// Slingshot Smash first-level hints (Kas 2026-12-11: very young children who have never played a slingshot
// game; "the first level should show like a circle ... where to hit ... and then those things should disappear").
// Two cues, no text:
//   1. PULL: a soft glowing ring pulses round the sling pouch, and a ghost seed ball slides back towards the child
//      over three chevrons, again and again: "grab here and pull back". It fades once the first shot flies.
//   2. HIT: a gold target of two rings pulses on the fort where a shot knocks the stars down. It turns green
//      while the aim arc points at it, and fades once the first star is collected.
// Once the child clears level 1 the hints are learned (localStorage) and never shown again.
import {
  Group, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, ConeGeometry, CircleGeometry, Color,
} from '@iwsdk/core';

export const HINT_STORAGE_KEY = 'playwall.slingshot.hintsLearned.v1';
const GOLD = new Color(0xffd86b);
const GREEN = new Color(0x7dff9a);

export function hintsLearned(storage = globalThis.localStorage) {
  try { return storage?.getItem(HINT_STORAGE_KEY) === '1'; } catch { return false; }
}
export function markHintsLearned(storage = globalThis.localStorage) {
  try { storage?.setItem(HINT_STORAGE_KEY, '1'); } catch { /* private mode: they show again next time */ }
}

/**
 * Where a shot knocks level 1's stars down: the front face of the structure under the highest star,
 * a little below the star (fortress-local metres, like the level pieces).
 */
export function tutorialAim(pieces) {
  const gems = pieces.filter(p => p.material === 'gem');
  if (!gems.length) return null;
  const g = gems.reduce((a, b) => (b.y > a.y ? b : a));
  const under = pieces.filter(p => !p.visualOnly && p.material !== 'gem' && Math.abs(p.x - g.x) < 0.2 && p.y < g.y);
  const front = under.length ? Math.max(...under.map(p => p.z + p.d / 2)) : g.z + g.d / 2;
  const y = Math.max(0.06, g.y - g.h / 2 - 0.06);
  return { x: g.x, y, z: front + 0.01 };
}

/**
 * room: the wall-local group in the room (sling side); stencil(mat) makes a material draw only through the
 * window (for the cue on the fort).
 */
export function createTutorialHints({ room, stencil }) {
  const geos = [];
  const mats = [];
  const g = (geo) => { geos.push(geo); return geo; };
  const m = (opts, portal = false) => {
    const mat = new MeshBasicMaterial({ transparent: true, depthWrite: false, ...opts });
    mats.push(mat);
    return portal ? stencil(mat) : mat;
  };

  // ---- pull cue (in the room, at the sling) ----
  const pull = new Group();
  pull.visible = false;
  const pouchRing = new Mesh(g(new RingGeometry(0.075, 0.095, 40)), m({ color: GOLD }));
  const ghost = new Mesh(g(new SphereGeometry(0.045, 16, 12)), m({ color: GOLD, opacity: 0.5 }));
  const chevrons = [0, 1, 2].map(() => {
    const c = new Mesh(g(new ConeGeometry(0.022, 0.04, 12)), m({ color: GOLD, opacity: 0.6 }));
    c.rotation.x = Math.PI / 2; // tip points at the child (+z)
    pull.add(c);
    return c;
  });
  pull.add(pouchRing, ghost);
  room.add(pull);

  // ---- hit cue (behind the glass, on the fort) ----
  const hit = new Group();
  hit.visible = false;
  const glow = new Mesh(g(new CircleGeometry(0.07, 32)), m({ color: GOLD, opacity: 0.18 }, true));
  const inner = new Mesh(g(new RingGeometry(0.05, 0.062, 40)), m({ color: GOLD, opacity: 0.95 }, true));
  const outer = new Mesh(g(new RingGeometry(0.09, 0.1, 48)), m({ color: GOLD, opacity: 0.7 }, true));
  for (const r of [glow, inner, outer]) r.renderOrder = 40;
  hit.add(glow, inner, outer);
  room.add(hit);

  let active = false;
  let t = 0;
  let pullFade = 0; // 0 hidden .. 1 shown
  let hitFade = 0;
  let pullDone = false;
  let hitDone = false;

  function setOpacity(group, k) {
    group.visible = k > 0.01;
    group.traverse((o) => {
      if (!o.material) return;
      o.material.userData.base ??= o.material.opacity;
      o.material.opacity = o.material.userData.base * k;
    });
  }

  return {
    get active() { return active; },
    /** start the hints at the fort target (wall-local position) */
    show(target) {
      active = true; t = 0; pullDone = false; hitDone = false; pullFade = 0; hitFade = 0;
      hit.position.copy(target);
    },
    hide() { active = false; pullDone = true; hitDone = true; },
    /** a shot left the sling / a star was collected: those cues fade out */
    shotFired() { pullDone = true; },
    starCollected() { hitDone = true; },
    /**
     * anchor: the sling's rest point (wall-local); pulling: the child holds the pouch;
     * aimHit: where the aim arc lands right now (or null)
     */
    update(dt, { anchor, pulling, aimHit }) {
      t += dt;
      const showPull = active && !pullDone && !pulling;
      const showHit = active && !hitDone;
      pullFade += ((showPull ? 1 : 0) - pullFade) * Math.min(1, dt * (showPull ? 2.5 : 4));
      hitFade += ((showHit ? 1 : 0) - hitFade) * Math.min(1, dt * (showHit ? 2 : 3));
      setOpacity(pull, pullFade);
      setOpacity(hit, hitFade);
      if (pull.visible) {
        pull.position.copy(anchor);
        const beat = 1 + 0.18 * Math.sin(t * 5);
        pouchRing.scale.setScalar(beat);
        // the ghost seed ball slides back towards the child and a little down, then starts again
        const k = (t % 1.7) / 1.7;
        const ease = k < 0.75 ? k / 0.75 : 1;
        ghost.position.set(0, -0.05 * ease, 0.22 * ease);
        ghost.material.opacity = ghost.material.userData.base * pullFade * (k < 0.75 ? 1 : (1 - (k - 0.75) / 0.25));
        chevrons.forEach((c, i) => {
          c.position.set(0, -0.012 - i * 0.015, 0.07 + i * 0.06);
          const wave = 0.5 + 0.5 * Math.sin(t * 6 - i * 1.2);
          c.material.opacity = c.material.userData.base * pullFade * (0.35 + 0.65 * wave);
        });
      }
      if (hit.visible) {
        const beat = 1 + 0.12 * Math.sin(t * 4);
        outer.scale.setScalar(beat * (1 + 0.25 * ((t * 0.8) % 1)));
        inner.scale.setScalar(beat);
        const on = aimHit && aimHit.distanceTo(hit.position) < 0.12;
        const col = on ? GREEN : GOLD;
        for (const r of [glow, inner, outer]) r.material.color.lerp(col, Math.min(1, dt * 8));
      }
    },
    dispose() {
      pull.removeFromParent();
      hit.removeFromParent();
      for (const x of geos) x.dispose();
      for (const x of mats) x.dispose();
    },
  };
}
