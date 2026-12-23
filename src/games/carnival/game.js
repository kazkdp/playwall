// The Carnival board: a small fairground of stalls. Reach for one and its
// character leans out; touch it and that ride opens. The play system parks
// this board while a ride runs, and one pull of the ring brings it back.
import { Vector3 } from '@iwsdk/core';
import { sfx, PENTA, easeOutBack } from '../kit.js';
import { layout, picker, HOLE } from './layout.js';
import { stalls } from './stalls.js';
import { fair, bulbs } from './fair.js';
import { tune } from './tune.js';

export default {
  create({ PW, PH, group, fx, room, rides, open }) {
    const glassZ = room.glassZ, plan = layout(PW, PH, rides.length), { s } = plan;
    const ground = fair(group, { PW, PH, glassZ }), row = stalls(group, rides, plan, glassZ), music = tune();
    const lights = bulbs(group, [...ground.lamps, ...row.lamps], row.list);
    let pick = picker(plan), age = -1, going = false; // age: s since the wall opened (-1 not yet)
    room.setPortal(false);
    const go = i => {
      const st = row.list[i]; if (!st || going) return false;
      const y = st.y + HOLE.y * s;
      going = open(st.ride.id, { x: st.x, y, r: HOLE.r * s });
      if (going) sfx.success();
      return going;
    };
    const state = { stalls: row.list.map(st => ({ id: st.ride.id, x: st.x, y: st.y + HOLE.y * s, s })), go: id => go(rides.findIndex(g => g.id === id)) };
    const draw = (dt, t) => { row.update(dt, t); lights(t); ground.update(t); };
    draw(0, 0);
    return {
      state,
      update(dt, t, touches, hands) {
        if (age >= 0) age += dt;
        if (!going) music.update();
        const { near, picked } = pick(touches);
        row.list.forEach((st, i) => {
          st.k = easeOutBack((age - i * .05) / .45);
          const on = near.has(i);
          if (on && !st.on) { sfx.tone({ type: 'triangle', f: PENTA[i % PENTA.length], d: .18, peak: .05 }); for (const q of touches) if (Math.abs(q.x - st.x) < s / 2) hands.find(h => h.id === q.id)?.buzz?.(.2, 20); }
          st.on = on; st.near += ((on ? 1 : 0) - st.near) * Math.min(1, dt * 9);
        });
        draw(dt, t);
        if (picked >= 0) go(picked);
      },
      opened() { age = 0; }, // the stalls pop up once the wall is there to see
      pause() { music.rest(); },
      resume(id) {
        going = false; pick = picker(plan);
        const st = row.list.find(q => q.ride.id === id);
        for (const q of row.list) { q.on = false; q.near = 0; }
        if (st) { st.hop = 1; fx.confetti(new Vector3(st.x, st.y, glassZ + .5 * s), 18); } // hello again
      },
    };
  },
};
