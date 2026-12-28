// Can Tumble — Carnival tower knockdown booth.
// Bare-hand (and optional controller) continuous self-resetting loop:
// grab a striped carnival ball from the chest-height wooden trough, throw
// overhand into the stacked tin-can pyramids, trigger gold-star pops and
// metallic chain cascades, ring the carnival bell, and watch fresh stacks rise.
import {
  Group, Vector3, Mesh, SphereGeometry, MeshBasicMaterial,
  GrabSystem, OneHandGrabbable, Grabbed,
} from '@iwsdk/core';
import { fitBooth, clamp } from './layout.js';
import { createTumble } from './tumble.js';
import { createHandSystem } from './hands.js';
import { createBooth } from './booth.js';
import { createHandOverlay } from './overlay.js';
import { createSound } from './sound.js';

// Invisible SDK OneHandGrabbable proxies at the three trough slots so IWSDK's
// GrabSystem participates cleanly alongside bare-hand pinch/fist detection.
function createGrabTargets(world, root, slots) {
  const grab = world?.getSystem?.(GrabSystem);
  return slots.map(slot => {
    const mesh = new Mesh(
      new SphereGeometry(0.06, 8, 6),
      new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    );
    const entity = world?.createTransformEntity?.(mesh);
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
        if (!entity) return null;
        mesh.position.set(slot.x, slot.y, slot.z).applyMatrix4(root.matrixWorld);
        arm(slot.age >= 0.45);
        return armed && entity.hasComponent(Grabbed) ? grab?.getHolderHand?.(entity) : null;
      },
      dispose() {
        arm(false);
        entity?.dispose?.();
        mesh.geometry.dispose();
        mesh.material.dispose();
      },
    };
  });
}

// Convert PlaySystem hands (stage space) into booth-root space (glass at z = 0).
function toBoothHands(hands, glassZ) {
  const out = [];
  for (const h of hands) {
    const s = h.shape;
    out.push({
      id: h.id,
      x: h.x,
      y: h.y,
      z: h.z - glassZ,
      start: h.start,
      active: h.active,
      end: h.end,
      hand: h.hand,
      buzz: h.buzz,
      shape: s ? {
        curl: s.curl,
        pinch: s.pinch,
        normal: s.normal,
        palm: s.palm ? { x: s.palm.x, y: s.palm.y, z: s.palm.z - glassZ } : null,
        tip: s.tip ? { x: s.tip.x, y: s.tip.y, z: s.tip.z - glassZ } : null,
      } : null,
    });
  }
  return out;
}

export default {
  create({ PW, PH, group, room, head, world, space }) {
    const glassZ = room?.glassZ ?? -0.018;
    const root = new Group();
    root.name = 'Can Tumble';
    root.position.set(0, 0, glassZ);
    group.add(root);
    room?.setPortal?.(false);

    // Measure eye & floor once on entry so the booth stays rock-solid.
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

    const tumble = createTumble(fit, {
      emit(type, e) {
        if (!started || disposed) return;
        if (type === 'hit') {
          sound?.hit(e.kind);
          booth?.ring(e.x, e.y, e.z);
          booth?.dust(e.x, e.y, e.z, 7, 0.65);
        } else if (type === 'knock') {
          sound?.knock(e.combo, e.can.kind);
          booth?.dust(e.x, e.y, e.z, 4, 0.45);
        } else if (type === 'gold') {
          sound?.gold();
          booth?.confetti(e.x, e.y, e.z, 34, 1.45);
          booth?.ring(e.x, e.y, e.z);
        } else if (type === 'cascade') {
          sound?.cascade();
          booth?.dust(e.x, e.y, e.z, 3, 0.35);
        } else if (type === 'land') {
          sound?.land(e.speed, e.kind);
          booth?.dust(e.x, e.y, e.z, 3, 0.35);
        } else if (type === 'thud') {
          sound?.thud(e.speed);
        } else if (type === 'clear') {
          sound?.clear();
          booth?.ringBell();
          booth?.confetti(fit.shelf.w * -0.18, fit.shelf.y + 0.22, fit.shelf.z, 32, 1.5);
          booth?.confetti(fit.shelf.w * 0.18, fit.shelf.y + 0.22, fit.shelf.z, 32, 1.5);
        } else if (type === 'rise') {
          sound?.rise();
        }
      },
    });

    const handSys = createHandSystem(fit, {
      onGrab() {
        if (started) sound?.grab();
      },
      onThrow(e) {
        if (started) sound?.throw(e.thrown);
      },
    });

    booth = createBooth(root, fit);
    const grabTargets = createGrabTargets(world, root, handSys.slots);
    const holders = handSys.slots.map(() => null);
    const overlay = createHandOverlay(world);

    // Render initial pose hidden during prewarm (no audio started yet).
    booth.update(0, 0, tumble.state, handSys);

    const state = {
      fit,
      sim: tumble.state,
      slots: handSys.slots,
      held: handSys.held,
      visibleHands: 0,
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
        for (let i = 0; i < grabTargets.length; i++) holders[i] = grabTargets[i].read();
        state.visibleHands = overlay.update(hands);

        const localHands = toBoothHands(hands, glassZ);
        handSys.update(dt, localHands, tumble, holders);
        tumble.step(dt);
        const nearPos = [];
        for (const h of localHands) {
          const p = h.shape?.palm ?? h;
          if (p && Number.isFinite(p.x + p.y + p.z)) nearPos.push(p);
        }
        booth.update(dt, elapsed, tumble.state, handSys, nearPos);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        for (const g of grabTargets) g.dispose();
        overlay.dispose();
        room?.setPortal?.(true);
      },
    };
  },
};
