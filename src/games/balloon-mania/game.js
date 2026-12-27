import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { createRounds } from './rounds.js';
import { createAnimals } from './animals.js';
import { createDisplay } from './balloon-system.js';
import { createSpatialRoom } from './spatial-room.js';
import { createAudioEngine } from './audio.js';
import { createHandCutout } from './hand-cutout.js';

export default {
  create({ PW, PH, group, world, space, head, listener }) {
    // The wall clips its game group. Use a separate aligned entity for room-space flight.
    const stage = new Group(),
      entity = world?.createTransformEntity?.(stage);
    if (!entity) group.add(stage);
    const rounds = createRounds(),
      animals = createAnimals(stage),
      display = createDisplay(stage, PW * 0.9, PH * 0.88);
    const room = createSpatialRoom({ parent: stage, world }),
      mask = createHandCutout(world),
      audio = createAudioEngine(listener);
    const inverse = new Matrix4(),
      eye = new Vector3(0, 0, 1.4),
      point = new Vector3();
    let disposed = false,
      pops = 0;
    function burst(b, last) {
      pops++;
      display.burst(b, last);
    }
    function touch(b) {
      const [x, y, z] = b.normal;
      audio.pop(point.set(b.x + x * b.r, b.y + y * b.r, b.z + z * b.r).applyMatrix4(stage.matrixWorld), b.r);
    }
    const events = {
      burst,
      touch,
      grab: (a) => audio.cue(point.set(a.x, a.y, a.z).applyMatrix4(stage.matrixWorld), 'grab'),
      home: (a) => audio.cue(point.set(a.x, a.y, a.z).applyMatrix4(stage.matrixWorld), 'home'),
      flood: () => audio.cue(point.set(0, 0, 0).applyMatrix4(stage.matrixWorld), 'flood'),
    };
    function update(delta, t, touches = [], hands = []) {
      if (disposed) return;
      const dt = Math.min(0.05, delta);
      group.updateWorldMatrix(true, false);
      if (entity) group.matrixWorld.decompose(stage.position, stage.quaternion, stage.scale);
      stage.updateWorldMatrix(true, false);
      inverse.copy(stage.matrixWorld).invert();
      if (head) head.getWorldPosition(eye).applyMatrix4(inverse);
      room.update(dt, inverse);
      mask.update();
      const bounds = { ...space(), walls: room.walls };
      const tracked = hands.map((hand) => {
        const tip = touches.find((p) => p.id === hand.id);
        if (rounds.state.level === 1 || !tip || !hand.hand) return hand;
        return { ...hand, shape: { palm: hand.shape?.palm, tip: { x: tip.x, y: tip.y, z: tip.d } } };
      });
      const visibility = world?.renderer?.xr?.getSession?.()?.visibilityState;
      rounds.update(
        dt,
        bounds,
        eye,
        room.furniture,
        tracked,
        events,
        visibility ? visibility === 'visible' : !document.hidden,
      );
      const state = rounds.state;
      display.update(dt, rounds.balls, bounds.floorY, state);
      animals.update(rounds.animals, t, eye, state.phase === 'result' ? state.age : 0);
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      audio.dispose();
      mask.dispose();
      rounds.dispose();
      animals.dispose();
      room.dispose();
      display.dispose();
      if (entity) entity.destroy();
      else stage.removeFromParent();
    }
    return {
      update,
      dispose,
      get state() {
        return { ...rounds.state, round: rounds.state.level + 1, pops, eye: eye.y };
      },
      warmMaterials: room.warmMaterials,
    };
  },
};
