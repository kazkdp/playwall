// The blink (Kas, 2026-12-15): big games froze the picture while they opened.
// When the page misses frames, the Quest keeps showing our last picture and
// moves it with your head as best it can, so everything we draw seems to
// slide with you and snap back. The real room (passthrough) is drawn by the
// headset itself and stays smooth whatever the page does.
// So a heavy game opens with its eye shut: everything we draw fades out, the
// loading hex (loading-hex.js, a layer the Quest draws itself) stays, and the heavy work (loading,
// building, the game's first frames) happens while there is nothing of ours
// to slide. The eye opens only once the frames are calm again.
// Custom on purpose: the SDK has no loading cover. Done by changing the
// materials only for the moment of each render (scene.onBeforeRender and
// onAfterRender), so no game or wall code has to know about it, and nothing
// that changes a shader (transparent, blending) is touched.

export const BLINK_SHUT = .35;   // s to fade out (the wall folds into the loading hex)
export const BLINK_OPEN = .3;    // s to fade back in
export const BLINK_MAX = 8;      // s; never keep the eye shut longer than this
export const CALM_MS = 30;       // a frame this short counts as calm (Quest: 11-14 ms),
                                 // or up to twice the usual frame on a slower device
export const CALM_FRAMES = 4;    // calm frames in a row before the eye opens

// scene: the SDK world's scene. roots(): what to fade (the wall and the game).
// Materials with userData.noBlink stay. Returns
// {k, set(k)}: k is 0 open .. 1 shut.
export function createBlink(scene, roots) {
  let k = 0;
  const saved = [];
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function (...a) { before.apply(this, a); dim(); };
  scene.onAfterRender = function (...a) { restore(); after.apply(this, a); };
  function dimOne(m) {
    // stencil masks write no colour: they keep cutting the portals
    if (!m || m.userData?.noBlink || m.colorWrite === false) return;
    saved.push(m, m.opacity, m.depthWrite);
    // A see-through material fades. Shaders with their own alpha, and solid
    // materials, stop writing colour once it is half shut (they are still
    // drawn, so their first-draw work still happens in the dark).
    if (m.transparent && !m.isShaderMaterial) m.opacity *= 1 - k;
    else if (k > .5) { m.colorWrite = false; m.depthWrite = false; }
  }
  function dim() {
    if (k <= 0 || saved.length) return;
    const seen = new Set();
    for (const r of roots()) r?.traverse(o => {
      if (!o.material) return;
      for (const m of [].concat(o.material)) if (m && !seen.has(m)) { seen.add(m); dimOne(m); }
    });
  }
  function restore() {
    for (let i = 0; i < saved.length; i += 3) {
      const m = saved[i]; m.opacity = saved[i + 1]; m.depthWrite = saved[i + 2]; m.colorWrite = true;
    }
    saved.length = 0;
  }
  return {
    get k() { return k; },
    set(v) { k = Math.max(0, Math.min(1, v)); },
  };
}

// Counts calm frames from real time (the system's dt can be clamped).
// usual: the usual frame time in ms on this device (0 if not known yet).
export function calmCounter(usual = 0, now = () => performance.now()) {
  const limit = Math.max(CALM_MS, 2 * usual);
  let last = null, calm = 0;
  return {
    get calm() { return calm; },
    frame() {
      const t = now();
      if (last !== null) calm = t - last < limit ? calm + 1 : 0;
      last = t;
      return calm;
    },
  };
}

// Games that needed the blink before shut the eye straight away at the press
// next time, so the work at the press is hidden too. Kept on this headset only.
const KEY = 'playwall.heavyGames';
export function heavyGames(store = globalThis.localStorage) {
  let ids = [];
  try { ids = JSON.parse(store?.getItem(KEY) ?? '[]'); } catch { ids = []; }
  const set = new Set(Array.isArray(ids) ? ids : []);
  return {
    has: id => set.has(id),
    add(id) {
      if (set.has(id)) return;
      set.add(id);
      try { store?.setItem(KEY, JSON.stringify([...set])); } catch { /* private mode: this session only */ }
    },
  };
}
