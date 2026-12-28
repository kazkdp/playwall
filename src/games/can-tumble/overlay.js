// Keeps real passthrough hands visible in front of held carnival balls and
// counter geometry. Clones only the IWSDK depth-hand mesh material so Quest
// overwrites game pixels with transparent black; shares geometry/skeleton.
import { NoBlending } from '@iwsdk/core';

export function createHandOverlay(world) {
  const masks = new Map();

  function detach(side) {
    const mask = masks.get(side);
    if (!mask) return;
    mask.removeFromParent();
    mask.material.dispose();
    masks.delete(side);
  }

  return {
    update(hands) {
      for (const side of ['left', 'right']) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model;
        const skin = model?.getObjectByProperty?.('type', 'SkinnedMesh');
        let mask = masks.get(side);
        if (mask && mask.parent !== skin?.parent) {
          detach(side);
          mask = null;
        }
        const tracked = hands.some(h => h.id === side && h.hand && h.shape);
        if (!mask && tracked && skin?.parent && skin.material?.uniforms?.outlineThickness) {
          mask = skin.clone(false);
          mask.material = skin.material.clone();
          Object.assign(mask.material, { blending: NoBlending, depthWrite: false, depthTest: false });
          mask.renderOrder = 998;
          skin.parent.add(mask);
          masks.set(side, mask);
        }
        if (mask) mask.visible = tracked && skin.visible;
      }
      return [...masks.values()].filter(m => m.visible).length;
    },
    dispose() {
      detach('left');
      detach('right');
    },
  };
}
