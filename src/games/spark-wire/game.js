import { Group, Vector3, NoBlending } from 'three';
import { layout, tracks, race } from './race.js';
import { cabinet } from './cabinet.js';
import { stage } from './stage.js';
import { effects } from './effects.js';
import { sound } from './sound.js';

// Preserve the SDK's tracked hand silhouettes over the opaque cabinet.
// The mask borrows the skeleton and geometry, and owns only its material.
function handMask(world, side) {
  let mask, source;
  function clear() {
    mask?.removeFromParent();
    mask?.material.dispose();
    mask = source = null;
  }
  function sync() {
    const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model;
    if (model === source) return;
    clear();
    const skin = model?.getObjectByProperty('type', 'SkinnedMesh');
    if (!skin?.parent || !skin.material.uniforms?.outlineThickness) return;
    source = model;
    mask = skin.clone(false);
    mask.material = skin.material.clone();
    mask.material.blending = NoBlending;
    mask.material.depthWrite = mask.material.depthTest = false;
    mask.renderOrder = 998;
    skin.parent.add(mask);
  }
  sync();
  return { sync, clear };
}

export default {
  create({ PW, PH, group, head, room, world }) {
    const eye = new Vector3(0, .14, .85);
    if (head) group.worldToLocal(head.getWorldPosition(eye));
    const fit = layout(PW, PH, eye);
    const root = new Group();
    root.name = 'Spark Wire';
    root.position.set(fit.x, fit.y, fit.z);
    group.add(root);
    room?.setPortal?.(false);

    const courses = tracks(fit);
    const marquee = cabinet(root, fit.scale);
    const wire = stage(root, fit, courses);
    const fx = effects(root);
    let audio, time = 0, disposed = false;
    const { state, step } = race(fit, courses, name => {
      fx.event(name, state);
      audio?.event(name);
    });
    const left = handMask(world, 'left'), right = handMask(world, 'right');
    wire(state, 0);
    marquee(state, 0);

    return {
      state,
      update(delta, _now, _touches, hands) {
        if (disposed) return;
        if (audio === undefined) audio = sound();
        const dt = Math.max(0, Math.min(delta, .1));
        time += dt;
        left.sync();
        right.sync();
        step(dt, hands);
        wire(state, time);
        marquee(state, time);
        fx.update(dt);
        audio?.update(state, time);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        audio?.dispose();
        left.clear();
        right.clear();
        room?.setPortal?.(true);
        // PlaySystem.endGame frees all root children and skips kit textures.
      },
    };
  },
};
