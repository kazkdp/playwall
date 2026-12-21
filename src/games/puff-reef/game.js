import { Group, Vector3 } from '@iwsdk/core';
import { advance, bellows, dive, layout, readPress } from './dive.js';
import { palette } from './paint.js';
import { pumpModel } from './pump.js';
import { puffer } from './puffer.js';
import { ocean, windowMask } from './sea.js';
import { inhabitants } from './encounters.js';
import { sparkle } from './sparkle.js';
import { soundtrack } from './music.js';

export default {
  create({ PW, PH, group, head, room }) {
    room.setPortal(false);
    const glass = new Group(),
      tank = new Group();
    group.add(glass);
    glass.position.z = room.glassZ;
    glass.add(tank);
    const eye = group.worldToLocal(head.getWorldPosition(new Vector3()));
    const floor = -group.getWorldPosition(new Vector3()).y;
    const view = layout(PW, PH, eye, floor);
    tank.scale.setScalar(view.unit);
    const state = dive(view.span),
      control = bellows();
    const paints = palette(),
      sound = soundtrack();
    const sea = ocean(tank, paints, eye, view, PH);
    const fish = puffer(tank, paints.wet);
    const lights = sparkle(tank, view);
    const props = inhabitants(tank, paints.wet, view, lights.add);
    const pump = pumpModel(group, tank, paints, view, PW, PH, room.glassZ);
    windowMask(glass, tank, PW, PH);
    const reward = (kind, y, dx = 0) => {
      sound.event(kind);
      lights.burst(kind, view.fishX + dx, y);
    };
    state.pump = view.pump;
    state.control = control;
    return {
      state,
      get ready() {
        return sea.ready;
      },
      update(dt, t, touches, hands) {
        const p = readPress(control, dt, view.pump, hands, touches);
        if (!control.paused) advance(state, dt, p, reward);
        tank.updateWorldMatrix(true, false);
        paints.uniforms.tank.value.copy(tank.matrixWorld).invert();
        sea.update(state);
        fish(state, view.fishX);
        props.update(state);
        lights.update(state, dt);
        sound.update(p, dt, t, paints.uniforms.night.value);
        pump(control, state, dt, sound.event);
      },
      dispose() {
        sound.dispose();
        props.dispose();
        sea.dispose();
        paints.uniforms.water.value.dispose();
        // PlaySystem releases the attached geometry and materials.
      },
    };
  },
};
