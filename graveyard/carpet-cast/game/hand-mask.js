import { MeshBasicMaterial, NoBlending } from 'three';

// The SDK renders a white outline at 999. Immediately before that pass,
// clear virtual colour inside the tracked fingers so Quest passthrough
// shows the player's own hands. Depth testing keeps nearer objects intact.
// Use the live skeleton. Never dispose the adapter's geometry or bones.
export function handMask(world){
  const material=new MeshBasicMaterial({color:0,opacity:0,transparent:true,
    blending:NoBlending,depthTest:true,depthWrite:false,toneMapped:false,fog:false});
  const slots=['left','right'].map(id=>({id,skin:null,mask:null}));
  function detach(slot){
    slot.mask?.removeFromParent();
    slot.mask=slot.skin=slot.model=null;
  }
  return {
    update(hands){
      for(const slot of slots){
        const model=world?.input?.xr?.visualAdapters?.hand?.[slot.id]?.visual?.model;
        if(slot.skin&&(!slot.skin.parent||slot.mask.parent!==slot.skin.parent||
          slot.model!==model))detach(slot);
        const active=model?.visible&&hands?.some(h=>h.id===slot.id&&h.hand&&h.shape);
        if(active&&!slot.skin){
          const skin=model.getObjectByProperty('type','SkinnedMesh');
          if(!skin?.skeleton||!skin.parent||skin.renderOrder>=998)continue;
          const mask=skin.clone(false);
          mask.material=material;mask.renderOrder=998;mask.frustumCulled=false;
          skin.parent.add(mask);
          slot.model=model;slot.skin=skin;slot.mask=mask;
        }
        if(slot.mask)slot.mask.visible=!!active&&slot.skin.visible;
      }
    },
    dispose(){for(const slot of slots)detach(slot);material.dispose();},
  };
}
