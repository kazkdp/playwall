import { createProfile } from './profile.js';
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
      animals = createAnimals(stage, PW * 0.9, PH * 0.88),
      display = createDisplay(stage, PW * 0.9, PH * 0.88);
    const room = createSpatialRoom({ parent: stage, world }),
      mask = createHandCutout(world),
      audio = createAudioEngine(listener);
    const inverse = new Matrix4(),
      eye = new Vector3(0, 0, 1.4),
      point = new Vector3();
    const profile =
      new URLSearchParams(globalThis.location?.search).get('balloonStats') === '1' ? createProfile() : null;
    const localBounds = {};
    const tips = [{}, {}];
    const tracked = [];
    let disposed = false,
      pops = 0;
    function burst(b, last) {
      pops++;
      if (!b.jet) display.burst(b, last);
    }
    function touch(b) {
      if (b.jet) {
        const follow = events.sound(b, 'jet');
        if (follow) b.follow = () => follow(point.set(b.x, b.y, b.z).applyMatrix4(stage.matrixWorld));
        return;
      }
      const [x, y, z] = b.normal;
      audio.pop(
        point.set(b.x + x * b.r, b.y + y * b.r, b.z + z * b.r).applyMatrix4(stage.matrixWorld),
        b.r,
        b.gold,
      );
    }
    const events = {
      burst,
      sound: (a, kind) => audio.cue(point.set(a.x, a.y, a.z).applyMatrix4(stage.matrixWorld), kind),
      touch,
      grab: (a) => audio.cue(point.set(a.x, a.y, a.z).applyMatrix4(stage.matrixWorld), 'grab'),
      zip: (a) => {
        a.follow = audio.cue(point.set(a.x, a.y, a.z).applyMatrix4(stage.matrixWorld), 'zip');
      },
      home: (a) => audio.cue(point.set(a.x, a.y, a.z).applyMatrix4(stage.matrixWorld), 'home'),
      flood: () => audio.cue(point.set(0, 0, 0).applyMatrix4(stage.matrixWorld), 'flood'),
    };
    function update(delta, t, touches = [], hands = []) {
      if (disposed) return;
      const start = profile ? performance.now() : 0;
      const dt = Math.min(0.05, delta);
      group.updateWorldMatrix(true, false);
      if (entity) group.matrixWorld.decompose(stage.position, stage.quaternion, stage.scale);
      stage.updateWorldMatrix(true, false);
      inverse.copy(stage.matrixWorld).invert();
      if (head) head.getWorldPosition(eye).applyMatrix4(inverse);
      room.update(dt, inverse);
      mask.update();
      const bounds = Object.assign(localBounds, space());
      bounds.walls = room.walls;
      tracked.length = 0;
      for (const hand of hands) {
        const tip = touches.find((p) => p.id === hand.id);
        if (rounds.state.level === 1 || !tip || !hand.hand) {
          tracked.push(hand);
          continue;
        }
        const local = tips[hand.id === 'left' ? 0 : 1];
        local.id = hand.id;
        local.hand = true;
        local.shape ??= { tip: {} };
        local.shape.palm = hand.shape?.palm ?? hand;
        local.shape.tip.x = tip.x;
        local.shape.tip.y = tip.y;
        local.shape.tip.z = tip.d;
        tracked.push(local);
      }
      const session = world?.renderer?.xr?.getSession?.();
      const visibility = session?.visibilityState;
      rounds.update(
        dt,
        bounds,
        eye,
        room.furniture,
        tracked,
        events,
        visibility ? visibility === 'visible' : !document.hidden,
        delta,
      );
      for (const a of rounds.animals) {
        if (a.follow && a.mode === 'return')
          a.follow(point.set(a.x, a.y, a.z).applyMatrix4(stage.matrixWorld));
        else a.follow = null;
      }
      const state = rounds.state;
      if (state.phase === 'intro') audio.warm(state.level);
      display.update(dt, rounds.balls, bounds.floorY, state, eye, room.furniture);
      animals.update(rounds.animals, t, eye, state.phase === 'result' ? state.age : 0);
      profile?.sample(state, start, performance.now(), session?.frameRate);
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      if (profile) console.table(profile.report());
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
