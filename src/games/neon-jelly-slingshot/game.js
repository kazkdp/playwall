import { Group, Vector3 } from 'three';
import { calibrate, gallery, clamp } from './play.js';
import { booth } from './booth.js';
import { theatre } from './theatre.js';
import { juice } from './juice.js';
import { sounds } from './audio.js';

export default {
  create({ group, PW, PH, room, head }) {
    const root = new Group(), eye = new Vector3(0,.24,.79);
    root.name = 'Neon Jelly-Slingshot';
    group.add(root);
    room?.setPortal(false);
    let audio, running = false, disposed = false;
    const sim = gallery({
      launch(power) { audio?.launch(power); },
      pop(target, toppled) { fx.pop(target, toppled); },
      impact(hit, points) {
        if (!hit) fx.miss();
        audio?.impact(state.streak,points >= 300);
      },
      clear() { audio?.clear(); },
    });
    const { state } = sim;
    const front = booth(root,PW,PH,room?.glassZ ?? -.018,state);
    const stage = theatre(root,state), fx = juice(root,state);
    function opened() {
      if (running || disposed) return;
      if (head) group.worldToLocal(head.getWorldPosition(eye));
      calibrate(state,PW,PH,eye);
      sim.reset();
      front.mount();
      running = true;
    }
    return {
      state, opened,
      update(delta, _time, touches, hands) {
        if (disposed) return;
        if (!running) opened();
        if (audio === undefined) audio = sounds();
        sim.update(clamp(delta, 0, .1), hands, touches);
        audio?.draw(state.pull);
        front.draw();
        stage.draw(fx);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        audio?.dispose();
        room?.setPortal(true);
        // PlaySystem.endGame calls disposeGame(group) immediately afterwards,
        // including every instance buffer, texture, material and geometry.
      },
    };
  },
};
