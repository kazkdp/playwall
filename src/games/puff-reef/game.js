import { Group, Vector3 } from '@iwsdk/core';
import { bellows, layout, readPress } from './dive.js';
import { palette } from './paint.js';
import { pumpModel } from './pump.js';
import { puffer } from './puffer.js';
import { ocean, windowMask } from './sea.js';
import { inhabitants } from './encounters.js';
import { sparkle } from './sparkle.js';
import { soundtrack } from './music.js';
import { round, playRound } from './round.js';
import { pickup } from './pickup.js';
import { marquee } from './marquee.js';

// A Carnival host may own the record and receive one result per attempt.
// Standalone PlayWall stores just a number. No identity, streaks or currency.
const recordKey = 'playwall.puff-reef.best.v1';
function bestScore() {
  try {
    const value = Number(localStorage.getItem(recordKey));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    if (score > bestScore()) localStorage.setItem(recordKey, String(score));
  } catch {
    /* Session best still works in private browsing. */
  }
}

export default {
  create({ PW, PH, group, head, room, world, carnival }) {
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
    const state = round(view.span, carnival ? carnival.best : bestScore()),
      control = bellows();
    const paints = palette(),
      sound = soundtrack();
    const lights = sparkle(tank, view);
    const sea = ocean(tank, paints, eye, view, PH, lights.add);
    const fish = puffer(tank, paints.hero);
    const props = inhabitants(tank, paints.wet, view, lights.add);
    const pump = pumpModel(group, tank, paints, view, PW, PH, room.glassZ);
    const show = marquee(tank, paints, view, lights.add);
    const prize = pickup(group, world, head, view, paints.dry, sound);
    state.pin = prize.pin;
    windowMask(glass, tank, PW, PH);
    let swallowed = false;
    const reward = (kind, detail) => {
      sound.event(kind, detail);
      if (kind === 'start') lights.reset();
      if (kind === 'finish') {
        if (carnival) carnival.onRoundEnd?.(detail);
        else if (detail.record) saveBest(detail.best);
      }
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
        prize.read(hands);
        const p = readPress(control, dt, view.pump, hands, touches);
        const playing = state.phase === 'swim';
        // A lost hand holds the stroke in play. On the prize screen a
        // missing hand can never produce the fresh press required to replay.
        const paused = playing && control.paused && state.remaining > 0;
        if (!paused) playRound(state, dt, p, reward);
        tank.updateWorldMatrix(true, false);
        paints.uniforms.tank.value.copy(tank.matrixWorld).invert();
        sea.update(state);
        const mouth = fish(state, view.fishX);
        const slot = show(state, paused);
        prize.update(state, slot, dt);
        if (swallowed) lights.burst('pearl', mouth.x, mouth.y);
        swallowed = false;
        props.update(state, mouth);
        lights.update(state, paused ? 0 : dt);
        sound.update(p, dt, t, paints.uniforms.night.value);
        pump(control, state, dt, sound.event);
      },
      dispose() {
        prize.dispose();
        sound.dispose();
        props.dispose();
        sea.dispose();
        paints.uniforms.water.value.dispose();
        // PlaySystem releases the attached geometry and materials.
      },
    };
  },
};
