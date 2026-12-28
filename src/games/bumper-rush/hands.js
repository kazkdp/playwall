import { BufferGeometry, MeshBasicMaterial, NoBlending, SkinnedMesh } from 'three';

// The SDK draws an outline. Also expose passthrough where the tracked fingers
// cover the dashboard, leaving the far side of a grip hidden behind the rim.
export function handMasks(world) {
  const empty = new BufferGeometry();
  const material = new MeshBasicMaterial({
    color:0, opacity:0, transparent:true, blending:NoBlending, depthWrite:false,
  });
  const left = new SkinnedMesh(empty,material), right = new SkinnedMesh(empty,material);
  left.renderOrder = right.renderOrder = 998;
  left.frustumCulled = right.frustumCulled = false;
  function follow(mask,side,tracked) {
    const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model;
    const skin = model?.getObjectByProperty('type','SkinnedMesh');
    if (mask.parent && mask.parent !== skin?.parent) mask.removeFromParent();
    mask.visible = !!(tracked && skin?.visible && skin.material?.uniforms?.outlineThickness);
    if (!mask.visible) return;
    if (!mask.parent) {
      mask.geometry = skin.geometry;
      mask.bind(skin.skeleton,skin.bindMatrix);
      skin.parent.add(mask);
    }
    mask.position.copy(skin.position);
    mask.quaternion.copy(skin.quaternion);
    mask.scale.copy(skin.scale);
  }
  return {
    update(hands) {
      let l=false, r=false;
      for (let i=0;i<hands.length;i++) {
        if (!hands[i].hand) continue;
        if (hands[i].id==='left') l=true;
        if (hands[i].id==='right') r=true;
      }
      follow(left,'left',l);
      follow(right,'right',r);
    },
    dispose() {
      left.removeFromParent();
      right.removeFromParent();
      empty.dispose();
      material.dispose();
    },
  };
}
