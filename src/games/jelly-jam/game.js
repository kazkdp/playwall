import {
  Group, Mesh, MeshBasicMaterial, NoBlending, PokeInteractable, Pressed, SphereGeometry, Vector3,
} from '@iwsdk/core';
import { heist, counterLayout } from './heist.js';
import { readHands } from './hands.js';
import { cast } from './pip.js';
import { bakery } from './stage.js';
import { effects } from './effects.js';

// Reuse IWSDK's own inset skinned hand and skinning shader. A transparent
// black pass clears only the visible hand pixels for Quest passthrough.
// Neither the SDK material nor its geometry is modified or disposed here.
function realHands(world) {
  const copies = new Map();
  function drop(side) {
    const mesh = copies.get(side)?.mesh;
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.material.dispose();
    copies.delete(side);
  }
  return {
    update() {
      for (const side of ['left','right']) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model;
        const skin = model?.getObjectByProperty('type','SkinnedMesh');
        if (skin !== copies.get(side)?.skin) {
          drop(side);
          if (!skin?.material?.uniforms?.outlineThickness || !skin.parent) continue;
          const mesh = skin.clone(false);
          mesh.material = skin.material.clone();
          mesh.material.blending = NoBlending;
          mesh.material.depthWrite = false;
          mesh.renderOrder = 998;
          skin.parent.add(mesh);
          copies.set(side,{ skin, mesh });
        }
        if (skin) copies.get(side).mesh.visible = skin.visible;
      }
    },
    dispose() { for (const side of copies.keys()) drop(side); },
  };
}

// The invisible SDK contact surface follows the simulation independently
// of the squash animation. Palm blocks and late grabs also work when a
// player begins inside the surface and no new poke edge is generated.
function pokeTarget(world,stage) {
  const proxy=new Mesh(new SphereGeometry(.414,12,8),new MeshBasicMaterial());
  proxy.material.visible=false;
  const entity=world?.createTransformEntity(proxy,{persistent:true}).addComponent(PokeInteractable);
  stage.add(proxy);
  return {
    pressed:()=>!!entity?.hasComponent(Pressed),
    move(s) {
      if(s.phase==='scatter'||s.phase==='result'||s.phase==='cheer')proxy.position.set(0,-100,0);
      else proxy.position.copy(s.body);
    },
    dispose(){entity?.dispose();proxy.geometry.dispose();proxy.material.dispose();},
  };
}

export default {
  create({PW,PH,group,world,head,listener,room}) {
    room?.setPortal(false);
    const eye=head&&group.worldToLocal(head.getWorldPosition(new Vector3()));
    const layout=counterLayout(PW,PH,eye?.y,room?.glassZ);
    const stage=new Group();
    stage.position.set(layout.x,layout.y,layout.z);
    stage.scale.setScalar(layout.s);
    group.add(stage);
    const shop=bakery(stage),draw=cast(stage),read=readHands(layout);
    const proxy=pokeTarget(world,stage),passthrough=realHands(world);
    let sound;
    const {state,step}=heist(layout,kind=>sound?.play(kind));
    proxy.move(state);
    draw(state,0);
    shop(state);
    return {
      state,
      update(dt,time,tips,hands) {
        sound??=effects(listener,stage);
        passthrough.update();
        step(dt,read(tips,hands,proxy.pressed(),state.body));
        proxy.move(state);
        draw(state,dt);
        shop(state);
        sound?.update(state);
      },
      dispose() {
        proxy.dispose();shop.dispose();sound?.dispose();passthrough.dispose();
      },
    };
  },
};
