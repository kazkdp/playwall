// Coconut Shy — Bare-hand Carnival sniping booth.
// Grab a chunky tan wooden ball from the front counter trough, throw overhand
// to peg expressive fuzzy coconuts off 5 turned-wood posts, pop tin helmets
// with a metallic BONK, burst golden crown fireworks, and watch fresh rows
// spring right back up in a continuous zero-menu, zero-timer loop.
import {
  Group, Vector3, Mesh, SphereGeometry, MeshBasicMaterial,
  GrabSystem, OneHandGrabbable, Grabbed,
} from '@iwsdk/core';
import { fitBooth, clamp } from './layout.js';
import { createSim } from './sim.js';
import { createHandSystem } from './hands.js';
import { createBooth } from './booth.js';
import { createHandOverlay } from './overlay.js';
import { createSound } from './sound.js';

// Invisible IWSDK OneHandGrabbable proxies at the 5 wooden trough slots so
// IWSDK GrabSystem participates cleanly alongside bare-hand pinch/fist pickup.
function createGrabTargets(world, root, slots) {
  const grab = world?.getSystem?.(GrabSystem);
  const proxyGeo = new SphereGeometry(0.06, 8, 6);
  const proxyMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const targets = slots.map(slot => {
    const mesh = new Mesh(proxyGeo, proxyMat);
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
      },
    };
  });

  return {
    list: targets,
    dispose() {
      for (let i = 0; i < targets.length; i++) targets[i].dispose();
      proxyGeo.dispose();
      proxyMat.dispose();
    },
  };
}

// Pre-allocated hand conversion pool (zero allocations per frame in update()).
function createHandConverter(maxHands = 4) {
  const pool = Array.from({ length: maxHands }, () => ({
    id: '',
    x: 0, y: 0, z: 0,
    start: false, active: false, end: false,
    hand: false,
    buzz: null,
    shape: null,
    _shapeObj: {
      curl: 0,
      pinch: 0,
      normal: { x: 0, y: 0, z: -1 },
      palm: { x: 0, y: 0, z: 0 },
      tip: { x: 0, y: 0, z: 0 },
    },
  }));
  const out = [];
  const nearPos = [];

  return {
    convert(hands, glassZ) {
      out.length = 0;
      nearPos.length = 0;
      const n = Math.min(hands.length, pool.length);
      for (let i = 0; i < n; i++) {
        const h = hands[i];
        const dst = pool[i];
        dst.id = h.id;
        dst.x = h.x;
        dst.y = h.y;
        dst.z = h.z - glassZ;
        dst.start = !!h.start;
        dst.active = !!h.active;
        dst.end = !!h.end;
        dst.hand = !!h.hand;
        dst.buzz = h.buzz ?? null;

        const s = h.shape;
        if (s) {
          const ds = dst._shapeObj;
          ds.curl = s.curl ?? 0;
          ds.pinch = s.pinch ?? 0;
          if (s.normal) {
            ds.normal.x = s.normal.x;
            ds.normal.y = s.normal.y;
            ds.normal.z = s.normal.z;
          } else {
            ds.normal.x = 0; ds.normal.y = 0; ds.normal.z = -1;
          }
          if (s.palm) {
            ds.palm.x = s.palm.x;
            ds.palm.y = s.palm.y;
            ds.palm.z = s.palm.z - glassZ;
          } else {
            ds.palm.x = dst.x; ds.palm.y = dst.y; ds.palm.z = dst.z;
          }
          if (s.tip) {
            ds.tip.x = s.tip.x;
            ds.tip.y = s.tip.y;
            ds.tip.z = s.tip.z - glassZ;
          } else {
            ds.tip.x = ds.palm.x; ds.tip.y = ds.palm.y; ds.tip.z = ds.palm.z;
          }
          dst.shape = ds;
          if (Number.isFinite(ds.palm.x + ds.palm.y + ds.palm.z)) nearPos.push(ds.palm);
        } else {
          dst.shape = null;
          if (Number.isFinite(dst.x + dst.y + dst.z)) nearPos.push(dst);
        }
        out.push(dst);
      }
      return { localHands: out, nearPos, nearCount: nearPos.length };
    },
  };
}

export default {
  create({ PW, PH, group, room, head, world, space }) {
    const glassZ = room?.glassZ ?? -0.018;
    const root = new Group();
    root.name = 'Coconut Shy';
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

    const sim = createSim(fit, {
      emit(type, e) {
        if (!started || disposed) return;
        if (type === 'peg') {
          sound?.peg(e.streak, e.kind === 'gold', e.cause);
          booth?.husks(e.x, e.y, e.z, e.cause === 'tip' ? 8 : 18, 1.3, e.kind === 'gold');
          booth?.sparks(e.x, e.y, e.z, e.kind === 'gold' ? 16 : 9, 1.2, e.kind === 'gold' ? 0xffe44d : 0xfff080);
          booth?.ring(e.x, e.y, e.z, e.kind === 'gold' ? 0xffe44d : 0xfff4a8);
        } else if (type === 'gold') {
          booth?.fireworks(e.x, e.y, e.z, 44, 1.65, true);
        } else if (type === 'bonk') {
          sound?.bonk(e.streak);
          booth?.sparks(e.x, e.y, e.z, 14, 1.35, 0x7ad6ff);
          booth?.ring(e.x, e.y, e.z, 0x8be2ff);
        } else if (type === 'graze') {
          sound?.graze();
          booth?.husks(e.x, e.y, e.z, 6, 0.75, false);
        } else if (type === 'rattle') {
          sound?.rattle(e.intensity);
        } else if (type === 'curtain') {
          sound?.curtain(e.speed, e.isCoconut);
          booth?.dust(e.x, e.y, e.z + 0.03, 5, 0.45);
        } else if (type === 'post') {
          sound?.post(e.speed);
          booth?.dust(e.x, e.y, e.z, 4, 0.35);
        } else if (type === 'clear') {
          sound?.clear();
          booth?.ringBell();
          booth?.fireworks(fit.lane.halfSpan * -0.45, fit.lane.y + 0.14, fit.lane.z, 34, 1.55, false);
          booth?.fireworks(fit.lane.halfSpan * 0.45, fit.lane.y + 0.14, fit.lane.z, 34, 1.55, false);
        } else if (type === 'drop') {
          sound?.drop();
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
    const handConverter = createHandConverter(4);

    // Render initial pose hidden during prewarm (zero audio or timers started!).
    booth.update(0, 0, sim.state, handSys);

    const state = {
      fit,
      sim: sim.state,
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
        for (let i = 0; i < grabTargets.list.length; i++) {
          holders[i] = grabTargets.list[i].read();
        }
        state.visibleHands = overlay.update(hands);

        const { localHands, nearPos, nearCount } = handConverter.convert(hands, glassZ);
        handSys.update(dt, localHands, sim, holders);
        sim.step(dt);
        booth.update(dt, elapsed, sim.state, handSys, nearPos, nearCount);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        grabTargets.dispose();
        overlay.dispose();
        sound?.dispose?.();
        booth?.dispose?.();
        root.removeFromParent();
        room?.setPortal?.(true);
      },
    };
  },
};
