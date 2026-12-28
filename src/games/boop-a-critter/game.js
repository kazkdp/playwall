// Boop-a-Critter — Bare-hand open-palm Carnival critter-booping booth.
// Zero mallets, zero menus, zero timers, zero Game Over: playable in 2 seconds.
// 45° tilted wooden stage at chest-to-eye height, expressive head-tracking cartoon
// critters, helmet BONK -> BOOP combos, two-hand Twin Pop-Ups, and cheeky party-horn misses.
import { Group, Vector3 } from '@iwsdk/core';
import { fitBooth, clamp } from './layout.js';
import { createSim } from './sim.js';
import { createSlapTracker } from './hands.js';
import { createBooth } from './booth.js';
import { createHandOverlay } from './overlay.js';
import { createSound } from './sound.js';

export default {
  create({ PW, PH, group, room, head, world, space }) {
    const glassZ = room?.glassZ ?? -0.018;
    const root = new Group();
    root.name = 'Boop-a-Critter';
    root.position.set(0, 0, glassZ);
    group.add(root);
    room?.setPortal?.(false);

    // Pre-allocated scratch eye position (measured once for rock-solid stage placement,
    // then updated in place each frame so critters look straight at the player's head!).
    const eye = new Vector3(0, 0.14, 0.85);
    if (head) {
      root.updateWorldMatrix(true, false);
      root.worldToLocal(head.getWorldPosition(eye));
    }
    const floor = space?.().floorY ?? -1.4;
    const ringY = clamp(-floor, 0.85, 1.4) + floor;
    const ring = { x: PW / 2 + 0.045, y: ringY };

    const fit = fitBooth(PW, PH, eye, floor, ring);
    let sound = null;
    let booth = null;
    let started = false;
    let disposed = false;
    let elapsed = 0;

    const sim = createSim(fit, {
      emit(type, e) {
        if (!started || disposed) return;
        if (type === 'pop') {
          sound?.pop(e.id);
        } else if (type === 'boop') {
          const isBonus = e.points >= 2;
          sound?.boop(e.scaleStep, isBonus);
          booth?.flashRing(e.id, isBonus ? 0x45f0ff : 0xffe44a, isBonus);
          booth?.burstStars(e.id, isBonus ? 18 : 13, null, isBonus ? 1.25 : 1.0);
        } else if (type === 'bonk') {
          sound?.bonk();
          booth?.flashRing(e.id, 0xffaa33, false);
          booth?.burstStars(e.id, 10, 0xffe066, 1.1);
          booth?.launchHelmet(e.id, e.helmetColor);
        } else if (type === 'twin') {
          sound?.twin();
          booth?.flashRing(e.id, 0xff6bff, true);
          if (e.partnerId >= 0) booth?.flashRing(e.partnerId, 0x45f0ff, true);
          booth?.burstStars(e.id, 20, null, 1.45);
          if (e.partnerId >= 0) booth?.burstStars(e.partnerId, 20, null, 1.45);
        } else if (type === 'toot') {
          sound?.toot();
          booth?.burstStars(e.id, 6, 0xff85c0, 0.65);
        }
      },
    });

    const slapTracker = createSlapTracker(fit);
    booth = createBooth(root, fit);
    const overlay = createHandOverlay(world);

    // Pre-allocated booth-space hand wrappers (zero per-frame allocations in update()).
    const handSlots = [
      { id: 'left', x: 0, y: 0, z: 0, hand: false, buzz: null, shape: { curl: 0, palm: { x: 0, y: 0, z: 0 } } },
      { id: 'right', x: 0, y: 0, z: 0, hand: false, buzz: null, shape: { curl: 0, palm: { x: 0, y: 0, z: 0 } } },
    ];
    const boothHands = [];

    // Initial hidden pose during prewarm (no audio or timers started yet).
    booth.update(0, 0, sim.state, slapTracker.hover, eye);

    const state = {
      fit,
      sim: sim.state,
      hover: slapTracker.hover,
      visibleHands: 0,
      slap(id, handId = 'right') {
        return sim.slap(id, handId);
      },
    };

    return {
      state,
      update(delta, _now, _touches = [], hands = []) {
        if (disposed) return;
        const dt = clamp(delta, 0, 0.1);
        if (!started) {
          started = true;
          sound = createSound();
        }
        elapsed += dt;

        root.updateWorldMatrix(true, false);
        if (head) {
          root.worldToLocal(head.getWorldPosition(eye));
        }

        state.visibleHands = overlay.update(hands);

        // Copy PlaySystem hands (stage space) into pre-allocated booth-root hand slots.
        boothHands.length = 0;
        let used = 0;
        for (let i = 0; i < hands.length && used < 2; i++) {
          const h = hands[i];
          const slot = handSlots[used++];
          slot.id = h.id;
          slot.x = h.x;
          slot.y = h.y;
          slot.z = h.z - glassZ;
          slot.hand = !!h.hand;
          slot.buzz = h.buzz || null;
          if (h.shape?.palm) {
            slot.shape.curl = h.shape.curl;
            slot.shape.palm.x = h.shape.palm.x;
            slot.shape.palm.y = h.shape.palm.y;
            slot.shape.palm.z = h.shape.palm.z - glassZ;
          } else {
            slot.shape.curl = 0;
            slot.shape.palm.x = slot.x;
            slot.shape.palm.y = slot.y;
            slot.shape.palm.z = slot.z;
          }
          boothHands.push(slot);
        }

        slapTracker.update(dt, elapsed, boothHands, sim);
        sim.step(dt);
        booth.update(dt, elapsed, sim.state, slapTracker.hover, eye);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        sound?.dispose?.();
        sound = null;
        overlay.dispose();
        room?.setPortal?.(true);
      },
    };
  },
};
