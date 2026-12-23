import { Group, Vector3 } from '@iwsdk/core';
import { painter, uniforms } from './craft.js';
import { layout, round, advance, point } from './round.js';
import { controls, sample } from './hands.js';
import { seaside } from './seaside.js';
import { machine } from './machine.js';
import { wheel } from './wheel.js';
import { flock } from './flock.js';
import { soundscape } from './sound.js';

export default {
  create({ PW, PH, group, head, room }) {
    room.setPortal(false);
    const glass = new Group();
    glass.name = 'Candyfloss Flock';
    glass.position.z = room.glassZ;
    group.add(glass);
    glass.updateWorldMatrix(true, false);
    const eye = head ? glass.worldToLocal(head.getWorldPosition(new Vector3())) : new Vector3(0, 0.24, 0.79);
    const view = layout(PW, PH, eye),
      s = round(view),
      input = controls(s, room.glassZ);
    const batch = painter(),
      U = uniforms(PW, PH);
    const coast = seaside(glass, PW, PH, batch, U, view),
      ride = wheel(glass, batch, U, s);
    const mill = machine(glass, batch, U, s),
      lambs = flock(glass, batch, U, s, input.u);
    const demo = point(),
      dock = { x: view.bowl.x - 0.204, y: view.bowl.y + 0.12, z: view.bowl.z - 0.027 };
    const state = { round: s, hand: input.u, glassZ: room.glassZ };
    let t = 0,
      disposed = false,
      audio;
    function draw(dt) {
      U.clock.value = t;
      glass.updateWorldMatrix(true, false);
      U.glass.value.copy(glass.matrixWorld).invert();
      const idle = !s.burst && s.phase === 'idle' && !input.u.tracked && !s.wind.turns && s.flight.id < 0;
      const tip = input.u.tracked ? input.u.tip : idle ? demo : dock;
      const turns = input.u.tracked ? s.wind.turns : idle ? sample(t, view.bowl, demo) : 0;
      const show =
        s.phase !== 'finish' &&
        s.phase !== 'countdown' &&
        s.burst <= 0 &&
        (s.phase === 'prize' || s.delivered < 12);
      coast(t);
      ride(t);
      mill.update(dt, t, tip, show, turns);
      lambs(t, tip, turns);
    }
    draw(0);
    return {
      state,
      hidesControllers: true,
      update(delta, time, touches, hands = []) {
        if (disposed || !Number.isFinite(delta) || delta <= 0) return;
        const dt = Math.min(0.1, delta);
        t += dt;
        if (audio === undefined) audio = soundscape();
        const before = s.phase,
          passenger = s.flight.id,
          burst = s.burst;
        advance(s, dt);
        if (passenger >= 0 && s.flight.id < 0) {
          const c = s.seats[passenger];
          mill.shower(c.pos, 16 + c.value / 10);
          audio?.bell(s.combo);
        }
        if (before !== s.phase) {
          if (s.phase === 'countdown') audio?.count();
          if (s.phase === 'finish') {
            audio?.finish();
            mill.shower(view.bowl, 57);
          }
          if (s.phase === 'prize') mill.shower(view.prize, 32);
        }
        input.update(dt, hands, t, audio);
        if (s.burst > burst) mill.shower(input.u.recycle, 55);
        draw(dt);
        audio?.update(s, dt, t);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        audio?.dispose();
        room.setPortal(true);
        // PlaySystem owns attached meshes, instance buffers and materials.
      },
    };
  },
};
