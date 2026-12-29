import { handMasks } from './hands.js';
import { Group, Vector3 } from 'three';
import { impacts } from './impacts.js';
import { engine } from './audio.js';
import { booth } from './booth.js';
import { midway } from './midway.js';
import { race } from './race.js';
import { clamp, fitWheel, settleFit, steering } from './steering.js';
import { LANE, DEPTH, track } from './track.js';

const EMPTY = [];

export default {
  create({ PW, PH, group, head, room, world }) {
    const eye = new Vector3(0,.24,.79);
    if (head) group.worldToLocal(head.getWorldPosition(eye));
    const fit = fitWheel(PW,PH,eye.y,room?.glassZ ?? -.018,eye.z);
    const root = new Group();
    root.name = 'Bumper Rush';
    root.scale.setScalar(fit.scale);
    root.position.set(0,fit.center,fit.glass);
    group.add(root);
    room?.setPortal(false);

    const masks = handMasks(world);
    const wheel = steering(fit), dashboard = booth(root,fit,world);
    const scene = midway(root), draw = track(scene.road), fx = impacts(scene.road,LANE,DEPTH);
    scene.seal();
    let sound, time = 0, disposed = false;
    const sim = race((type,_side=0,index=0) => {
      const cue=type==='hammer'||type==='puncher' ? 'glove' : type==='ball' ? 'rub' :
        type==='ring'||type==='miss'||type==='perfect' ? 'pickup' : type;
      sound?.cue(cue);
      fx.cue(type,sim,index);
    });
    dashboard.draw(sim,wheel,0);
    draw(sim,0,scene.update(0,sim));
    return {
      state: { fit, wheel, sim },
      opened() {
        if (head) {
          group.worldToLocal(head.getWorldPosition(eye));
          settleFit(fit,eye,1);
        }
      },
      update(delta,_now,_touches,hands=EMPTY) {
        if (disposed) return;
        if (sound === undefined) sound = engine();
        const dt = clamp(delta,0,.1);
        masks.update(hands);
        wheel.update(dt,hands);
        if (sim.phase==='grid' && head && !wheel.held && !wheel.touch) {
          group.worldToLocal(head.getWorldPosition(eye));
          settleFit(fit,eye,dt);
        }
        root.position.y = fit.center;
        dashboard.read(wheel);
        sim.update(dt,wheel);
        time+=sim.elapsed;
        sound?.update(sim,wheel);
        dashboard.draw(sim,wheel,time);
        draw(sim,time,scene.update(time,sim));
        fx.draw(sim,sim.elapsed);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        sound?.dispose();
        dashboard.dispose();
        masks.dispose();
        room?.setPortal(true);
        // PlaySystem calls disposeGame on our group, including instanced buffers,
        // the canvas textures and every ride-owned geometry and material.
      },
    };
  },
};
