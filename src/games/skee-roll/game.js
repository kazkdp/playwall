// Skee-Roll: bare-hand carnival mini-game.
// One continuous loop: grab a chunky wooden ball from the standing-height front rack,
// roll it underhand up the wooden lane and jump ramp into glowing scoring rings.

import {
  Vector3,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  GrabSystem,
  OneHandGrabbable,
  Grabbed,
} from '@iwsdk/core';
import { BALL_R, RACK_SLOTS, clamp, layout } from './layout.js';
import { createGameState, stepGameState } from './physics.js';
import { createHandController } from './hands.js';
import { createBooth } from './booth.js';
import { createAudio } from './sound.js';
import { createHandOverlay } from './overlay.js';

// SDK-first OneHandGrabbable proxies on the 3 front rack balls so IWSDK grab pointers
// and controllers can pick up naturally; custom bare-hand velocity smoothing handles throws
// cleanly without WebXR pinch-release hysteresis.
function createRackProxies(world, stage, rack) {
  const grab = world?.getSystem?.(GrabSystem);
  const proxyGeo = new SphereGeometry(BALL_R * 1.45, 8, 6);
  const proxyMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const scratchPos = new Vector3();

  const items = rack.map((slot) => {
    const mesh = new Mesh(proxyGeo, proxyMat);
    const entity = world?.createTransformEntity?.(mesh) ?? null;
    let armed = false;

    function arm(on) {
      if (!entity || on === armed) return;
      armed = on;
      if (on) {
        entity.addComponent(OneHandGrabbable, { translate: false, rotate: false });
      } else {
        if (entity.hasComponent(Grabbed)) grab?.forceRelease?.(entity);
        entity.removeComponent(OneHandGrabbable);
      }
    }

    return {
      read() {
        scratchPos.set(slot.x, slot.y, slot.z).applyMatrix4(stage.matrixWorld);
        mesh.position.copy(scratchPos);
        arm(slot.ready && slot.refill >= 0.55);
        return armed && entity?.hasComponent?.(Grabbed) ? grab?.getHolderHand?.(entity) ?? null : null;
      },
      dispose() {
        arm(false);
        entity?.dispose?.();
      },
    };
  });

  return {
    readAll(out) {
      for (let i = 0; i < items.length; i++) out[i] = items[i].read();
    },
    dispose() {
      for (let i = 0; i < items.length; i++) items[i].dispose();
      proxyGeo.dispose();
      proxyMat.dispose();
    },
  };
}

export default {
  create({ PW, PH, group, room, head, world, space }) {
    const eye = new Vector3(0, 0.22, 0.85);
    if (head) group.worldToLocal(head.getWorldPosition(eye));
    const floorY = space?.().floorY ?? -1.35;
    const fit = layout(PW, PH, eye, room.glassZ, floorY);

    room.setPortal(false);

    let audio;
    let booth = null;
    let clock = 0;
    let disposed = false;

    const state = createGameState(fit.front, (type, payload) => {
      booth?.onEvent(type, payload);
      audio?.event(type, payload);
    });

    booth = createBooth(group, { PW, PH, fit });
    const handsCtrl = createHandController();
    const proxies = createRackProxies(world, booth.stage, state.rack);
    const overlay = createHandOverlay(world);
    const holders = new Array(RACK_SLOTS).fill(null);

    // Render initial pose (no timers or audio started in create())
    booth.update(state, 0, 0);

    return {
      state: { game: state, fit },
      update(delta, now, touches = [], hands = []) {
        if (disposed) return;
        const dt = clamp(delta, 0, 0.1);

        // Lazily initialize Web Audio on the first active update()
        if (audio === undefined) audio = createAudio() ?? null;

        clock += dt;
        proxies.readAll(holders);
        overlay.update(hands);
        handsCtrl.update(state, fit, hands, dt, holders);
        stepGameState(state, dt);
        booth.update(state, dt, clock);
        audio?.update(state.rollSpeed);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        proxies.dispose();
        overlay.dispose();
        audio?.dispose();
        booth.dispose();
        room.setPortal(true);
      },
    };
  },
};
