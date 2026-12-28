import { handMasks } from './hands.js';
import { Group, Vector3 } from 'three';
import { engine } from './audio.js';
import { booth } from './booth.js';
import { midway } from './midway.js';
import { race } from './race.js';
import { clamp, fitWheel, steering } from './steering.js';
import { particles, track } from './track.js';

const EMPTY = [];

export default {
  create({ PW, PH, group, head, room, world }) {
    const eye = new Vector3(0,.24,.79);
    if (head) group.worldToLocal(head.getWorldPosition(eye));
    const fit = fitWheel(PW,PH,eye.y,room?.glassZ ?? -.018);
    const root = new Group();
    root.name = 'Bumper Rush';
    root.scale.setScalar(fit.scale);
    root.position.set(0,fit.center,fit.glass);
    group.add(root);
    room?.setPortal(false);

    const masks = handMasks(world);
    const wheel = steering(fit), dashboard = booth(root);
    const scene = midway(root), draw = track(scene.road), fx = particles(scene.road);
    scene.seal();
    let sound, time = 0, disposed = false;
    const sim = race((type,side=0) => {
      sound?.cue(type);
      if (type==='bonk' || type==='rub' || type==='win') fx.burst(type,sim.cars[0].x,side);
    });
    dashboard(sim,wheel,0);
    draw(sim,0);
    return {
      state: { fit, wheel, sim },
      update(delta,_now,_touches,hands=EMPTY) {
        if (disposed) return;
        if (sound === undefined) sound = engine();
        const dt = clamp(delta,0,.1);
        time += dt;
        masks.update(hands);
        wheel.update(dt,hands);
        sim.update(dt,wheel);
        sound?.update(sim,wheel);
        dashboard(sim,wheel,time);
        scene.update(time);
        draw(sim,time);
        fx.draw(sim,dt);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        sound?.dispose();
        masks.dispose();
        room?.setPortal(true);
        // PlaySystem calls disposeGame on our group, including instanced buffers,
        // the two canvas textures and every ride-owned geometry and material.
      },
    };
  },
};
