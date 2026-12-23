import { handOverlay } from './overlay.js';
import {
  Group,
  Vector3,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  GrabSystem,
  OneHandGrabbable,
  Grabbed,
} from '@iwsdk/core';
import { layout, newLane, advance, clamp } from './lane.js';
import { playHands } from './hands.js';
import { studio, star, gold, cream, red, mint } from './workshop.js';
import { midway } from './midway.js';
import { cast } from './cast.js';
import { orchestra } from './sound.js';

// Only the fixed receiving cups need SDK targets. Throw velocity and
// tracking are sampled independently of pointer release hysteresis.
function targets(world, root, docks) {
  const grab = world?.getSystem?.(GrabSystem);
  return docks.map((d) => {
    const mesh = new Mesh(
      new SphereGeometry(0.061, 8, 6),
      new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    );
    const entity = world?.createTransformEntity(mesh);
    let armed = false;
    function arm(on) {
      if (!entity || on === armed) return;
      armed = on;
      if (on) entity.addComponent(OneHandGrabbable, { translate: false, rotate: false });
      else {
        if (entity.hasComponent(Grabbed)) grab?.forceRelease(entity);
        entity.removeComponent(OneHandGrabbable);
      }
    }
    return {
      read() {
        mesh.position.set(d.x, d.y, d.z).applyMatrix4(root.matrixWorld);
        arm(d.age >= 1);
        return armed && entity.hasComponent(Grabbed) ? grab?.getHolderHand(entity) : null;
      },
      dispose() {
        arm(false);
        entity?.dispose();
        mesh.geometry.dispose();
        mesh.material.dispose();
      },
    };
  });
}

function confetti(art) {
  const particles = Array.from({ length: 128 }, () => ({ life: 0 }));
  const draw = art.batch(star(), 128, 'LIT');
  const colors = [gold, cream, red, mint, 0xff7da6];
  let index = 0;
  return {
    burst(p, n) {
      for (let i = 0; i < n; i++) {
        const bit = particles[index++ % particles.length],
          random = Math.random;
        Object.assign(bit, {
          x: p?.x ?? 0,
          y: p?.size * 0.12 || 0.25,
          z: p?.z ?? -0.49,
          vx: (random() - 0.5) * 1.65,
          vy: random() * 0.94 + 0.26,
          vz: (random() - 0.4) * 0.96,
          life: 0.45 + random() * 0.62,
          size: 0.006 + random() * 0.019,
          color: colors[index % 5],
        });
      }
    },
    update(dt) {
      for (const b of particles)
        if (b.life > 0) {
          b.life -= dt;
          b.x += dt * b.vx;
          b.y += dt * b.vy;
          b.z += dt * b.vz;
          b.vy -= dt * 2.8;
          if (b.y < 0.001 || b.life <= 0) {
            b.life = 0;
            continue;
          }
          const r = b.size * Math.min(1, b.life * 4);
          draw(b.color, b.x, b.y, b.z, r, r, 1, 0, 0, b.life * 9);
        }
    },
  };
}

export default {
  create({ PW, PH, group, room, head, world, space }) {
    const eye = new Vector3(0, 0.24, 0.79);
    if (head) group.worldToLocal(head.getWorldPosition(eye));
    const fit = layout(PW, PH, eye, room.glassZ, space?.().floorY ?? -1.4);
    const root = new Group();
    root.name = 'Pin Parade';
    root.scale.setScalar(fit.scale);
    root.position.set(fit.x, fit.y, fit.glass);
    group.add(root);
    room.setPortal(false);
    const art = studio(root, fit),
      arcade = midway(art, fit),
      actors = cast(art, fit),
      fx = confetti(art);
    let audio,
      t = 0,
      disposed = false;
    const lane = newLane(fit.front, (name, p, k) => {
      audio?.event(name, p, k);
      if (name === 'royal' || name === 'finish' || name === 'strike') {
        arcade.pulse();
        fx.burst(p, name === 'strike' ? 39 : 97);
      } else if (name === 'fall' || name === 'gold' || name === 'bossHit') fx.burst(p, name === 'fall' ? 6 : 21);
    });
    const grips = targets(world, root, lane.docks),
      holders = [null, null];
    function render(dt) {
      art.begin();
      arcade.draw(lane, t, dt);
      actors(lane, t);
      fx.update(dt);
      art.end();
    }
    const overlay = handOverlay(world),
      state = { lane, fit, visibleHands: 0 };
    render(0);
    return {
      state,
      hidesControllers: true,
      update(delta, now, touches = [], hands = []) {
        if (disposed) return;
        const dt = clamp(delta, 0, 0.15);
        if (audio === undefined) audio = orchestra() ?? null;
        t += dt;
        for (let i = 0; i < 2; i++) holders[i] = grips[i].read();
        state.visibleHands = overlay.update(hands);
        const tracked = playHands(lane, fit, hands, dt, holders);
        if (tracked || lane.phase === 'idle' || lane.phase === 'prize') advance(lane, dt);
        render(dt);
        audio?.update(lane, tracked);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        for (const proxy of grips) proxy.dispose();
        overlay.dispose();
        audio?.dispose();
        room.setPortal(true);
        // PlaySystem.disposeGame owns the attached batches, materials and maps.
      },
    };
  },
};
