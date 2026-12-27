import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { createFlight } from './flight.js';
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
    const flight = createFlight(),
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
        if (!tip || !hand.hand) return hand;
        return { ...hand, shape: { palm: hand.shape?.palm, tip: { x: tip.x, y: tip.y, z: tip.d } } };
      });
      flight.step(dt, bounds, eye, room.furniture, tracked, burst, undefined, touch);
      display.update(dt, flight.balls, bounds.floorY);
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      audio.dispose();
      mask.dispose();
      flight.clear();
      room.dispose();
      display.dispose();
      if (entity) entity.destroy();
      else stage.removeFromParent();
    }
    return {
      update,
      dispose,
      get state() {
        return { round: flight.round, remaining: flight.balls.length, pops, eye: flight.eye };
      },
      warmMaterials: room.warmMaterials,
    };
  },
};
