import { Group, Matrix4, NoBlending, Vector3 } from '@iwsdk/core';
import { stageDive, stageLayout } from './dive.js';
import { extendTarget } from './dive-input.js';
import { passengers } from './passengers.js';
import { signs } from './signs.js';
import { touches } from './hands.js';
import { ensemble } from './ensemble.js';
import { singer } from './singers.js';
import { parkWindow } from './window.js';
import { park } from './park.js';
import { platform } from './stage.js';
import { stageSound } from './spatial.js';

// PlayWall already supplies the index and palm. The remaining joints
// come from the same IWSDK hand frame, relative to the grip, and only for
// sides PlayWall marked tracked and clear of the pull ring.
function extraTips(world,group) {
  const inverse = new Matrix4(), local = new Matrix4();
  const pool = Array.from({length:8},()=>new Vector3()), fingers=[];
  return hands => {
    fingers.length=0;
    if (!hands.some(h=>h.hand && h.shape)) return fingers;
    inverse.copy(group.matrixWorld).invert();
    for (const hand of hands) {
      if (!hand.hand || !hand.shape) continue;
      const adapter=world?.input?.xr?.visualAdapters?.hand?.[hand.id];
      const grip=world?.player?.gripSpaces?.[hand.id];
      const joints=adapter?.jointTransforms;
      if (!grip || !joints || !adapter.jointSpaces?.length) continue;
      local.multiplyMatrices(inverse,grip.matrixWorld);
      adapter.jointSpaces.forEach(({jointName},i)=>{
        if (jointName==='index-finger-tip' || !jointName.endsWith('-tip')) return;
        const q=pool[fingers.length];
        if (!q) return;
        q.fromArray(joints,16*i+12);
        if (!Number.isFinite(q.lengthSq()) || q.lengthSq()<.00001) return;
        q.applyMatrix4(local);
        q.id=hand.id;
        fingers.push(q);
      });
    }
    return fingers;
  };
}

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

export default {
  create({ PW, PH, group, world, head, listener, room }) {
    room?.setPortal(false);
    const eye = head && group.worldToLocal(head.getWorldPosition(new Vector3()));
    const layout = stageLayout(PW,PH,eye?.y,room?.glassZ);
    const { x, y, z, s } = layout;
    const stage = new Group();
    stage.position.set(x,y,z);
    stage.scale.setScalar(s);
    group.add(stage);
    const lights=platform(stage);
    const window=parkWindow(group,layout,PW,PH);
    const animateRides=park(window.inside);
    const passthrough=realHands(world), read=touches(layout);
    const dive=stageDive(), signsOnStage=signs(stage);
    const band=ensemble(layout,dive.state), animateBabies=passengers(window,layout);
    window.seal();
    const fingers = extraTips(world,group);
    const { players } = band.state;
    const poses = players.map((p,i) => singer(stage,i));
    let sound;

    return {
      state:band.state,
      update(dt, time, tips, hands) {
        if (!sound) {
          sound = stageSound(listener,stage,players);
          band.state.spatial = !!sound?.spatial;
        }
        passthrough.update();
        const control=read(dt,tips,hands,fingers(hands));
        extendTarget(control,layout,dive.state,tips,hands);
        dive.step(dt,control.pressed,sound);
        const t = band.update(dt,control.pressed,tips);
        sound?.update?.();
        players.forEach((p,i) => poses[i](t,p,band.state,dt));
        lights(t,players,band.state);
        signsOnStage(t,dive.state);
        animateRides(t,dive.state);
        animateBabies(t,dive.state,players,sound);
      },
      dispose() {
        animateRides.dispose();
        animateBabies.dispose();
        sound?.dispose();
        passthrough.dispose();
      },
    };
  },
};
