// Keeps real passthrough hands visible in front of the 45° wooden critter stage.
// Clones only the IWSDK depth-hand mesh material so Quest overwrites game pixels
// with transparent black; shares geometry/skeleton and disposes cleanly on exit.
import { NoBlending } from '@iwsdk/core';

const SIDES = ['left', 'right'];

export function createHandOverlay(world) {
  const masks = { left: null, right: null };

  function detach(side) {
    const mask = masks[side];
    if (!mask) return;
    mask.removeFromParent();
    mask.material.dispose();
    masks[side] = null;
  }

  return {
    update(hands) {
      let visibleCount = 0;
      for (let s = 0; s < 2; s++) {
        const side = SIDES[s];
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model;
        const skin = model?.getObjectByProperty?.('type', 'SkinnedMesh');
        let mask = masks[side];
        if (mask && mask.parent !== skin?.parent) {
          detach(side);
          mask = null;
        }
        let tracked = false;
        for (let i = 0; i < hands.length; i++) {
          const h = hands[i];
          if (h.id === side && h.hand && h.shape) {
            tracked = true;
            break;
          }
        }
        if (!mask && tracked && skin?.parent && skin.material?.uniforms?.outlineThickness) {
          mask = skin.clone(false);
          mask.material = skin.material.clone();
          Object.assign(mask.material, { blending: NoBlending, depthWrite: false, depthTest: false });
          mask.renderOrder = 998;
          skin.parent.add(mask);
          masks[side] = mask;
        }
        if (mask) {
          mask.visible = tracked && skin.visible;
          if (mask.visible) visibleCount++;
        }
      }
      return visibleCount;
    },
    dispose() {
      detach('left');
      detach('right');
    },
  };
}
