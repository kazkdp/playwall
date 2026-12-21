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
    const lights = sparkle(tank, view);
    const sea = ocean(tank, paints, eye, view, PH, lights.add);
    const fish = puffer(tank, paints.hero);
    const props = inhabitants(tank, paints.wet, view, lights.add);
    const pump = pumpModel(group, tank, paints, view, PW, PH, room.glassZ);
    windowMask(glass, tank, PW, PH);
    let swallowed = false;
    const reward = (kind, detail) => {
      sound.event(kind, detail);
      if (kind === 'bump') lights.burst(kind, view.fishX, detail);
      if (kind === 'pearl') swallowed = true;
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
        const mouth = fish(state, view.fishX);
        if (swallowed) lights.burst('pearl', mouth.x, mouth.y);
        swallowed = false;
        props.update(state, mouth);
        lights.update(state, control.paused ? 0 : dt);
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
