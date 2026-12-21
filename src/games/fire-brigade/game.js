import { Group, Vector2, Vector4 } from '@iwsdk/core';
import { batch, vec } from './models.js';
import { clamp, obstacles } from './flight.js';
import { cradle, handle } from './grip.js';
import { nozzle } from './nozzle.js';
import { jet, wetMap, effects } from './water.js';
import { fires } from './fire.js';
import { windowMask, evening } from './window.js';
import { district } from './town.js';
import { machines } from './mechanisms.js';
import { brigade } from './brigade.js';
import { soundscape } from './audio.js';

export default {
  create({ PW, PH, group, room, head, world, listener }) {
    const glassZ = room.glassZ;
    room.setPortal(false);
    const glass = new Group(),
      frame = new Group(),
      inside = new Group();
    group.add(glass);
    glass.position.z = glassZ;
    glass.add(frame);
    frame.add(inside);
    const scale = clamp(Math.min(PW / 1.1, PH / 0.66), 0.49, 1.55);
    frame.scale.setScalar(scale);
    glass.updateWorldMatrix(true, false);
    const eye = head ? glass.worldToLocal(head.getWorldPosition(vec())) : vec(0, 0.24, 0.79);
    const dock = cradle(eye, PW, PH),
      grip = handle(world, glass, dock, glassZ);
    const wet = wetMap();
    const aperture = new Vector2((PW - 0.008) / 2 / scale, (PH - 0.008) / 2 / scale);
    const uniforms = {
      time: { value: 0 },
      day: { value: 0 },
      fire: { value: new Vector4(0, 0, 0, 0) },
      secondFire: { value: new Vector4(0, 0, 0, 0) },
      damp: { value: wet.texture },
      aperture: { value: aperture },
      ripples: { value: Array.from({ length: 4 }, () => vec(0, 0, -10)) },
    };
    const state = {
      dock: dock.clone(),
      scale,
      held: null,
      spraying: false,
      contact: null,
      point: vec(),
      pressure: 0,
      wheel: 0,
      pail: 0,
      tank: 0,
      incident: null,
      heat: 1,
      day: 0,
      mouth: vec(),
    };
    state.dock.z += glassZ;
    const scene = obstacles(aperture.x, aperture.y);
    const kit = batch(inside, uniforms);
    const equipment = nozzle(glass, uniforms, dock, PW, PH);
    const sound = soundscape(frame, listener);
    const fx = effects(frame, inside, uniforms, scale);
    let contactAge = 0;
    const backing = vec();
    function impact(h, power) {
      const type = h.target.material;
      contactAge = 0.065;
      state.contact = type;
      state.point.copy(h.p);
      if (type === 'rim') return;
      h.target.receive?.(h, power);
      fx.splash(h, clamp(power * 144, 0.41, 1.2));
      if (type === 'fire') {
        // The flame volume stands proud of its window or tile.
        backing.copy(h.p);
        backing.z = h.target.p.z - h.target.r.z;
        wet.paint(backing, h.n);
      } else if (type !== 'canal') wet.paint(h.p, h.n);
      sound.contact(h, power);
    }
    const stream = jet(frame, uniforms, scale, scene, impact, fx);
    const fire = fires(inside, uniforms, scene, fx, sound);
    evening(inside, uniforms);
    const clock = district(kit, scene);
    const mechanisms = machines(kit, scene, sound, uniforms, fx, fire, state, wet);
    const crew = brigade(kit, scene, fire, sound);
    mechanisms(0, 0);
    crew(0, 0);
    kit.finish();
    windowMask(glass, inside, PW, PH);
    let disposed = false;
    return {
      state,
      update(dt, t, touches, hands = []) {
        if (disposed || !Number.isFinite(dt + t)) return;
        dt = clamp(dt, 0, 0.066);
        uniforms.time.value = t;
        glass.updateWorldMatrix(true, false);
        const open = grip.update(dt, hands);
        state.held = grip.owner;
        state.spraying = open;
        if ((contactAge -= dt) < 0) state.contact = null;
        equipment.update(dt, t, grip.grip, grip.aim, stream.flow.pressure);
        stream.update(dt, t, open, equipment.mouth, grip.aim);
        state.pressure = stream.flow.pressure;
        state.mouth.copy(equipment.mouth);
        state.mouth.z += glassZ;
        clock(t);
        mechanisms(dt, t);
        fire.update(dt, t, open);
        crew(dt, t);
        kit.update();
        fx.update(dt);
        wet.update(dt);
        sound.update(dt, t, stream.mouth, state.pressure);
        state.incident = fire.incident;
        state.heat = fire.target?.level ?? 0;
        state.day = uniforms.day.value;
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        grip.dispose();
        sound.dispose();
        wet.texture.dispose();
        glass.traverse((o) => {
          if (o.isInstancedMesh) o.dispose();
        });
        // PlaySystem.disposeTree frees the attached geometry and materials.
      },
    };
  },
};
