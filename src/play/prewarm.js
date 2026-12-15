// Prewarm a game before it is shown (Kas, 2026-12-10: picking a game made
// the wall "move": it slid with your head as you pulled your hand back out of
// the portal, then snapped back into place).
// Cause: the first frame that drew a new game compiled all of its shaders and
// uploaded all of its textures at once. On Quest that froze the page for a
// moment; the headset keeps showing the last picture while you move, so the
// whole wall seemed to ride along with your head and then jump back.
// Fix: while the portal box is lifted, the game is built hidden and its
// shaders and textures go to the GPU a little at a time, a few milliseconds
// per frame; the launch holds at the pop until that is done (at most
// WARM_MAX s), so the first frame that shows the game has nothing left to do.
// Custom on purpose: three.js has compileAsync, but it builds every shader in
// one go (one long frame) and never finishes on a GPU without
// KHR_parallel_shader_compile; the SDK has no prewarm step.

export const WARM_MAX = 5;     // s; never hold the launch longer than this (one new shader a frame on Quest)
const BUDGET = 6;              // ms of prewarm work per frame

// renderer, scene, camera: the SDK world's. roots: what the game built
// (hidden while it warms): its group, and anything it put in the room itself.
// loaded(): false while the game is still loading pieces (a game's optional
// `ready` getter); those pieces are warmed too once they arrive.
// spare(): materials the game will use later (pieces it makes while playing;
// a game's optional `warmMaterials`), warmed on standIn(material), a small
// mesh that is never added to the scene.
export function createPrewarm(renderer, scene, camera, roots, { loaded = () => true, spare = () => [], standIn = null } = {}) {
  const parallel = !!renderer.extensions.get('KHR_parallel_shader_compile');
  // Everything drawable, compiled one at a time. renderer.compile() is handed
  // a stand-in that yields just that one object: it then neither compiles
  // the object's children again nor counts lights twice (the scene's own
  // lights, game lights included, are counted from the scene).
  const parts = [];
  const drawable = o => o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite);
  const gameParts = () => { const list = []; for (const root of roots) root.traverse(o => { if (drawable(o)) list.push(o); }); return list; };
  parts.push(...gameParts());
  // The game's own lights change every other shader in the scene too (three.js
  // builds lights into each shader), so the wall, its frame and the hands are
  // built again for the new lights as well: once per material.
  const mine = new Set(parts), seen = new Set();
  scene.traverse(o => {
    if (!drawable(o) || mine.has(o)) return;
    const key = [].concat(o.material).map(m => m.id).join() + (o.isInstancedMesh ? 'i' : '') + (o.isSkinnedMesh ? 's' : '') + (o.isBatchedMesh ? 'b' : '');
    if (!seen.has(key)) { seen.add(key); parts.push(o); }
  });
  const one = o => ({ traverse: f => f(o), traverseVisible() {} });
  const materials = new Set(), textures = new Set(); // waiting for the GPU / to be sent
  let compiled = false, again = false, t = 0;
  // progress counters: parts built in each pass, and GPU jobs (programs to
  // finish + textures to send) once both passes are done
  let firstTotal = parts.length, built = 0, secondTotal = 0, gpuTotal = 0;
  const now = () => performance.now();
  // The slowest single piece of the last step, {label, ms} (the loading report).
  let slow = null;
  const note = (label, t0) => { const ms = now() - t0; if (!slow || ms > slow.ms) slow = { label, ms }; };
  const nameOf = o => o.name || o.parent?.name || o.type;
  // Returns true if it made a new shader program. Without the parallel-compile
  // extension (the Quest browser, measured 2026-12-15 with ?perf=1) a new
  // program is finished at once: handing the GPU many at a time made it stall
  // for 300-650 ms in one go; one at a time it is one short frame each.
  const programs = () => renderer.info?.programs?.length ?? 0;
  function build(o) {
    built++;
    const t0 = now(), n = programs();
    renderer.compile(one(o), camera, scene);
    const fresh = programs() > n;
    for (const m of [].concat(o.material)) {
      if (fresh && !parallel) renderer.properties.get(m)?.currentProgram?.getUniforms();
      else materials.add(m);
    }
    note(`${fresh ? 'new ' : ''}shader for ${nameOf(o)}`, t0);
    return fresh;
  }
  // The game's textures (and those of the materials it warms for later).
  function collect(list) {
    for (const o of list) for (const m of [].concat(o.material)) {
      for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture) textures.add(u.value);
    }
  }
  // A texture can be sent now if its picture is there (a loader may still be busy).
  const sendable = tx => tx.version > 0 && (tx.isRenderTargetTexture || tx.isCompressedTexture || tx.isDataTexture
    || (tx.image && tx.image.complete !== false && (tx.image.width ?? 1) > 0));

  return {
    done: false,
    // 0..1, roughly how far along it is (for the launch's charge animation):
    // first pass to .5, second pass to .7, the GPU work to 1. It can sit
    // still for a while (a game loading its pieces); the wall smooths it.
    get progress() {
      if (this.done) return 1;
      if (!again) return .5 * Math.min(1, built / Math.max(1, firstTotal));
      if (!compiled) return .5 + .2 * Math.min(1, built / Math.max(1, secondTotal));
      return .7 + .3 * (1 - (materials.size + textures.size) / Math.max(1, gpuTotal));
    },
    get slowest() { return slow; },
    // One frame of work; returns true once the game is ready to be shown.
    step(dt) {
      if (this.done) return true;
      t += dt; slow = null;
      const end = now() + BUDGET;
      try {
        // 1. Build the shader programs, one part of the game at a time.
        // (shown for the moment it takes, so their own lights count, as they
        // will when the game is drawn; nothing is drawn in between)
        if (parts.length) {
          const was = roots.map(r => r.visible);
          for (const r of roots) r.visible = true;
          try { while (parts.length && now() < end) if (build(parts.shift()) && !parallel) break; }
          finally { roots.forEach((r, i) => { r.visible = was[i]; }); }
        }
        // Once the game has all its pieces (or has had long enough), go over
        // it once more for what arrived or changed since, plus the materials
        // it will use later; then collect its textures.
        if (!parts.length && !compiled) {
          if (!again && (loaded() || t > WARM_MAX)) {
            again = true; built = 0;
            parts.push(...gameParts());
            if (standIn) for (const m of spare() || []) if (m?.isMaterial) parts.push(standIn(m));
            secondTotal = parts.length;
          } else if (again) {
            compiled = true; collect(gameParts()); collect((spare() || []).filter(m => m?.isMaterial).map(material => ({ material })));
            gpuTotal = materials.size + textures.size;
          }
        }
        if (compiled) {
          // 2. Wait for the GPU to finish them. Without the parallel-compile
          // extension, ask for each one (that waits for it) a few per frame.
          for (const m of materials) {
            if (now() >= end) break;
            const program = renderer.properties.get(m)?.currentProgram, t0 = now();
            if (program && !(parallel ? program.isReady() : (program.getUniforms(), true))) continue;
            if (!parallel && program) note(`shader finishing (${m.name || m.type})`, t0);
            materials.delete(m);
          }
          // 3. Send the textures to the GPU, a few per frame.
          for (const tx of textures) {
            if (now() >= end) break;
            if (sendable(tx)) { const t0 = now(); renderer.initTexture(tx); note(`picture ${tx.image?.width ?? '?'}x${tx.image?.height ?? '?'}${tx.name ? ' ' + tx.name : ''}`, t0); }
            textures.delete(tx);
          }
        }
      } catch (error) {
        console.warn('[PlayWall] prewarm skipped:', error?.message);
        this.done = true;
      }
      if (compiled && !materials.size && !textures.size) this.done = true;
      if (t > WARM_MAX) this.done = true;
      return this.done;
    },
  };
}
