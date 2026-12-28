import { NoBlending } from '@iwsdk/core';

// IWSDK's AnimatedHand already skins the right silhouette, but its transparent
// stencil pass cannot clear colour that the opaque lagoon has already drawn.
// Repeat that exact pass with replacement blending before the SDK outline.
// Zero RGBA reveals Quest passthrough. A nearer jaw or gem still wins depth.
export function passthroughHands(world) {
  const slots = ['left','right'].map(side => ({side, skin:null, copy:null}));
  function remove(slot) {
    if (!slot.copy) return;
    slot.copy.removeFromParent();
    slot.copy.material.dispose();
    slot.copy = slot.skin = null;
  }
  return {
    update() {
      let count = 0;
      for (const slot of slots) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[slot.side]?.visual?.model;
        if (slot.copy && (!model || slot.skin.parent !== slot.copy.parent ||
            slot.skin !== model.getObjectByProperty('type','SkinnedMesh'))) remove(slot);
        if (!model?.visible) {
          if (slot.copy) slot.copy.visible = false;
          continue;
        }
        if (!slot.copy) {
          const skin = model.getObjectByProperty('type','SkinnedMesh');
          if (!skin?.parent || !skin.material.uniforms?.outlineThickness) continue;
          const copy = skin.clone(false);
          copy.material = skin.material.clone();
          copy.material.blending = NoBlending;
          copy.material.depthWrite = false;
          copy.renderOrder = 998;
          copy.frustumCulled = false;
          skin.parent.add(copy);
          slot.skin = skin;
          slot.copy = copy;
        }
        slot.copy.visible = slot.skin.visible;
        if (slot.copy.visible) count++;
      }
      return count;
    },
    dispose() { for (const slot of slots) remove(slot); },
  };
}
