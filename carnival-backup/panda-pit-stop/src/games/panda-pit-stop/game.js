import { Group } from '@iwsdk/core';
import { foundry, windowPane, lacquer, pool, vec, ivory, gold, jade, scarlet } from './paint.js';
import { newRace, layout, rear, tick, clamp, HUB, LIFT, R, PAD } from './race.js';
import { controls, spring } from './input.js';
import { valley } from './valley.js';
import { circuit, field } from './course.js';
import { fleet } from './cars.js';
import { garage } from './garage.js';
import { timing } from './timing.js';
import { sound } from './sound.js';

const key = 'playwall.panda-pit-stop.awards.v1';
function medals() {
  try {
    return clamp(parseInt(globalThis.localStorage?.getItem(key), 10) || 0, 0, 1e8);
  } catch {
    return 0;
  }
}
function effects(batch, parent, mat, pit) {
  const b = batch();
  b.gloss = -1.34;
  b.box(0xffffff, 0, 0, 0, 0.007, 0.013, 0.002);
  const bits = pool(parent, b.geometry(), mat, 112),
    colors = [gold, scarlet, ivory, jade, 0x22aafa];
  const particles = Array.from({ length: 112 }, () => ({ life: 0 }));
  // Short, scalloped puffs from the rear tyres at launch. Bank both
  // sides into one instance buffer and shrink the puffs as they disperse.
  const puff = batch();
  puff.gloss = 0;
  puff.oval(0xf1f7ff, 0, 0, 0, 0.024, 0.019, 0.018, 8);
  puff.oval(0xc1d8e1, -0.019, -0.006, 0, 0.016, 0.011, 0.013, 7);
  puff.oval(ivory, 0.018, -0.005, 0, 0.013, 0.012, 0.012, 7);
  const smoke = pool(parent, puff.geometry(), mat, 8);
  let index = 0;
  function burst(i, amount, confetti = false) {
    for (let j = 0; j < amount; j++) {
      const p = particles[index++ % particles.length],
        angle = Math.random() * 6.28;
      p.life = confetti ? 1.12 : 0.31;
      p.x = confetti ? 0.36 * Math.cos(angle) : rear(i);
      p.y = confetti ? 0.16 : R + LIFT;
      p.z = pit + (confetti ? -0.11 : HUB);
      p.dx = Math.cos(angle) * (confetti ? -0.44 : 0.37);
      p.dy = confetti ? 0.6 + 1.2 * Math.random() : 0.38 * Math.sin(angle) + 0.27;
      p.dz = (0.13 + Math.random() * 0.24) * (confetti ? 0.8 : 1);
      p.color = confetti ? colors[j % 5] : i ? ivory : gold;
      p.k = confetti ? 1 : 0.57;
    }
  }
  function update(dt, r) {
    smoke.clear();
    if (r.phase === 'out' && r.age < 0.52) {
      for (let j = 0; j < 4; j++) {
        const u = clamp((r.age - 0.036 * j - 0.043) / 0.36);
        if (u === 0 || u === 1) continue;
        const size = Math.sin(Math.PI * Math.sqrt(u)) * (1 - j * 0.09);
        for (let s = -1; s <= 1; s += 2) {
          smoke.put(
            -0.147 + 0.044 * j - u * 0.12,
            0.018 + u * u * 0.066,
            pit + s * (0.107 + 0.045 * u),
            0,
            0,
            -0.65 * u,
            size,
          );
        }
      }
    }
    smoke.flush();
    bits.clear();
    for (const p of particles)
      if ((p.life -= dt) > 0) {
        p.dy -= dt * 3.61;
        p.x += dt * p.dx;
        p.y += dt * p.dy;
        p.z += dt * p.dz;
        if (p.y > 0) bits.put(p.x, p.y, p.z, 23 * p.life, 17 * p.life, 8 * p.life, p.k * clamp(p.life * 9), p.color);
      }
    bits.flush();
  }
  return { burst, update };
}

export default {
  create({ PW, PH, group, room, listener, head }) {
    const glass = new Group(),
      root = new Group(),
      batch = foundry();
    glass.name = 'Panda Pit Stop';
    glass.position.z = room.glassZ;
    group.add(glass);
    glass.add(root);
    glass.updateWorldMatrix(true, false);
    const eye = vec(0, 0.24, 0.82);
    if (head) glass.worldToLocal(head.getWorldPosition(eye));
    const dimensions = layout(PW, PH, eye),
      { scale, y, pit } = dimensions;
    root.scale.setScalar(scale);
    root.position.y = y;
    const common = windowPane(glass, PW, PH, y, scale);
    const mat = lacquer(common),
      road = lacquer(common, false, {}, '', true);
    valley(root, batch, common);
    const route = circuit(batch, root, road, pit),
      racers = field(batch, root, mat, route, common.footprint.value);
    const car = fleet(batch, root, common, mat);
    const crew = garage(batch, root, mat, common, pit, scale, road),
      tower = timing(batch, root, mat, common);
    const fx = effects(batch, root, mat, pit),
      input = controls(dimensions, room.glassZ);
    const { tools, toy } = input;
    const race = newRace();
    race.awards = medals();
    const state = {
      race,
      scale,
      pit,
      y,
      glassZ: room.glassZ,
      toy,
      hubs: [0, 1].map((i) => vec(scale * rear(i), y + scale * (R + LIFT), room.glassZ + scale * (pit + HUB))),
      button: vec(0, y + 0.048 * scale, room.glassZ + scale * (pit + PAD)),
      sockets: [-1, -1],
      paused: false,
    };
    let audio,
      t = 0,
      disposed = false;
    function emit(name, i, j) {
      audio?.event(name, i, race);
      const h = tools[j];
      if (h) {
        const impact = name === 'lock' || name === 'pop';
        if (impact) h.kick = 0.022;
        h.hand?.buzz?.(impact ? 0.37 : 0.13, impact ? 47 : 21);
      }
      if (name === 'lock' || name === 'pop') fx.burst(i, 12);
      if (name === 'launch') {
        if (race.perfect || race.gold) {
          fx.burst(0, 29, true);
          audio?.cheer(false);
        }
        for (const hand of tools) hand.hand?.buzz?.(0.24, 52);
      }
      if (name === 'finish') {
        audio?.cheer(true);
        fx.burst(0, race.rank === 1 ? 112 : 64, true);
        try {
          globalThis.localStorage?.setItem(key, String(race.awards));
        } catch {
          /* Session collection still works when storage is disabled. */
        }
      }
      if (name === 'prize') fx.burst(0, 51, true);
      if (name === 'restart') Object.assign(toy, spring());
    }
    function draw(dt) {
      root.updateWorldMatrix(true, false);
      common.toTrack.value.copy(root.matrixWorld).invert();
      common.clock.value = t;
      common.cheer.value = race.phase === 'parade' || race.phase === 'out' ? 1 : 0;
      const pose = route.pitPose(race);
      car.update(race, pose, t, dt, tools);
      racers.update(race, t, toy, pit);
      crew(race, tools, t, dt, toy);
      tower(race, t);
      fx.update(dt, race);
      audio?.update(t, dt, race, pose, racers.leader, toy, state.paused);
    }
    room.setPortal(false);
    draw(0);
    return {
      state,
      get hidesControllers() {
        return race.phase !== 'prize' && race.phase !== 'parade';
      },
      update(delta, time, touches = [], hands = []) {
        if (disposed || !Number.isFinite(delta) || delta <= 0) return;
        if (audio === undefined) audio = sound(root, listener, pit);
        const dt = Math.min(0.065, delta);
        t += dt;
        const button = input.read(race, dt, hands, touches, route.loop.length, emit);
        state.sockets[0] = tools[0].target;
        state.sockets[1] = tools[1].target;
        // A tracking gap cancels an in-flight motor immediately, while the
        // competition clock waits for a valid grip. Post-race toys can coast.
        state.paused = race.timed && race.time > 0 && !tools[0].tracked && !tools[1].tracked;
        // Reacquiring a hand on an already pressed pad isn't a new tap.
        tick(race, state.paused ? 0 : dt, tools, state.paused ? race.buttonDown : button, emit);
        draw(dt);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        audio?.dispose();
        room.setPortal(true);
        glass.traverse((obj) => {
          if (obj.isInstancedMesh) obj.dispose();
        });
        // PlaySystem.disposeTree frees all attached geometry and materials.
      },
    };
  },
};
