import { Group, Vector3 } from 'three';
import { pond } from './pond.js';
import { placement, detector } from './slap.js';
import { booth, table } from './booth.js';
import { actors } from './hippos.js';
import { beads } from './beads.js';
import { sounds } from './sound.js';

const EMPTY = [];

export default {
  create({ group, PW, PH, head, room }) {
    const glass = room?.glassZ ?? -.018, eye = new Vector3(0,.24,.8);
    const root = new Group();
    group.add(root);
    room?.setPortal?.(false);
    booth(group,PW,PH,glass);
    const fit = placement(glass,eye.y,PW);
    root.scale.setScalar(fit.scale);
    root.position.set(0,fit.y,fit.z);
    const { paddle,restart } = table(root);
    const pose = actors(root), display = beads(root), sample = detector(fit);
    let audio, disposed = false, t = 0, recoil = 0, hits = 0;
    const sim = pond((type,i) => {
      audio?.cue(type,i);
      if (type==='sneeze' || type==='win') display.burst(sim.hippos[i],type==='sneeze');
    });
    pose(sim,0);
    function opened() {
      if (disposed || sim.round) return;
      if (head) group.worldToLocal(head.getWorldPosition(eye));
      fit.baseEyeY = eye.y;
      root.position.y = fit.y = eye.y-.435;
      audio = sounds();
      sim.start();
    }
    return {
      state: { fit,sim, get hits() { return hits; } },
      opened,
      update(delta,_now,_touches,hands=EMPTY) {
        if (disposed) return;
        if (!sim.round) opened();
        const dt = Math.min(.1,Math.max(0,delta));
        t += dt;
        if (sample(dt,hands,sim.phase==='won') && sim.slap()) {
          recoil = .17; hits++;
        }
        sim.update(dt);
        const idle = !hits || sim.phase==='won';
        const pulse = idle ? Math.max(0,Math.sin(t*5))**6 : 0;
        const kick = Math.sin((.17-recoil)*37)*recoil/.17;
        paddle.rotation.x = kick*.42-pulse*.105;
        paddle.scale.set(1+.04*kick,.99-.16*kick,1+.04*kick);
        recoil = Math.max(0,recoil-dt);
        restart.visible = sim.phase==='won';
        pose(sim,t);
        display.draw(sim,dt,t);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        audio?.dispose(); audio = null;
        room?.setPortal?.(true);
        // PlaySystem follows with disposeGame(group), including all instance buffers.
      },
    };
  },
};
