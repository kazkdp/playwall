import { DirectionalLight, Group, HemisphereLight, Vector3 } from 'three';
import { pendulum, protect, step, winch, RADIUS } from './pendulum.js';
import { controls } from './hands.js';
import { collapse, HITSTOP } from './collapse.js';
import { fortresses } from './fortresses.js';
import { canyon } from './canyon.js';
import { toys, BUILD } from './blocks.js';
import { crane } from './crane.js';
import { brikkins } from './brikkins.js';
import { effects } from './effects.js';
import { foley } from './audio.js';
import { handPunch } from './hand-punch.js';
import { disposeArt } from './art.js';

// Sweeps still wake every block. Only the first contact freezes the swing.
export function impact(p, speed, event) {
  if (p.impactCooldown > 0) return 0;
  const primary = !p.hit;
  p.hit = true;
  p.impactCooldown = .09;
  p.vz *= primary ? .91 : .94;
  event('impact', p, primary ? speed : speed * .85);
  return primary ? HITSTOP : 0;
}

export default {
  create({ PW, PH, group, room, head, world }) {
    const root = new Group();
    root.position.z = room?.glassZ ?? 0;
    group.add(root);
    const eye = new Vector3(0, 0, 1.2);
    function track() {
      if (head) {
        head.getWorldPosition(eye);
        root.worldToLocal(eye);
        if (!Number.isFinite(eye.x + eye.y + eye.z)) eye.set(0, 0, 1.2);
      }
    }
    track();
    // Calibrate once. Leaning over the quarry must not move the scenery.
    const baseEyeY = Math.max(-PH * .10, Math.min(PH * .22, eye.y));
    const floor = baseEyeY - .52;
    const p = pendulum(PW, baseEyeY, PH);
    protect(p, eye);
    // Bracket reaches inboard of the home ring's 22 cm input exclusion.
    const bell = new Vector3(Math.max(.17, PW * .5 - .21), baseEyeY - .37, .28);
    const hands = controls(root.position.z, bell);
    const cutout = handPunch(world), audio = foley();
    const sky = new HemisphereLight(0xfff4d6, 0x9b6446, .85);
    const sun = new DirectionalLight(0xfff1cc, .95);
    sun.position.set(-2, 3, 2);
    sun.castShadow = false;
    root.add(sky, sun, sun.target);
    canyon(root, PW, PH, baseEyeY, floor);
    const gantry = crane(root, PW, PH, floor, p, bell), draw = toys(root, floor);
    const crew = brikkins(root, floor, PW, audio), fx = effects(root);
    const materials = new Set([cutout.material]);
    root.traverse(o => { if (o.material) materials.add(o.material); });
    function event(type, block, value) {
      audio.play(type, value, block.kind);
      fx.event(type, block);
    }

    const sets = fortresses(PW, floor);
    // Prepare all graphs and queues while hidden, including subsequent builds.
    const scenes = sets.map(set => collapse(set.blocks, PW * .475, floor, event));
    let scene = scenes[0], index = 0, age = BUILD, finale = 0, freeze = 0;
    let started = false, time = 0, idle = 0;
    const prev = new Vector3();
    const state = {
      ball: p, baseEyeY, bell,
      get fortress() { return sets[index].name; },
      get fallen() { return scene.fallen; },
      get rebuilding() { return age < BUILD; },
      get hitstop() { return freeze; },
    };
    function rebuild() {
      index = (index + 1) % sets.length;
      scene = scenes[index];
      scene.reset();
      crew.reset();
      if (p.phase === 'out' || p.phase === 'held') winch(p);
      age = finale = freeze = idle = 0;
    }

    function simulate(dt) {
      // Keep the real-time hand mask, clearance, effects and sound live
      // throughout hitstop. Never skip the last segment at the back stop.
      while (dt > 1e-7) {
        if (freeze > 0) {
          const pause = Math.min(freeze, dt);
          freeze -= pause;
          dt -= pause;
          continue;
        }
        const h = Math.min(dt, 1 / 120);
        dt -= h;
        const forward = p.phase === 'out', vx = p.vx, vz = p.vz;
        prev.set(p.x, p.y, p.z);
        if (p.phase !== 'held') step(p, h, eye);
        if (age < BUILD) continue;
        if (forward && scene.sweep(prev, p, RADIUS, vx, vz)) {
          freeze = impact(p, -vz, event);
          if (freeze) continue;
        }
        scene.step(h);
        if (scene.cleared) {
          finale += h;
          if (finale >= .86) rebuild();
        }
      }
      protect(p, eye);
    }

    return {
      state,
      get ready() { return true; },
      warmMaterials: [...materials],
      update(dt, _t, _touches, tracked) {
        if (!started) {
          started = true;
          room?.setPortal?.(false);
          audio.update(0, 0, 0);
        }
        time += dt;
        idle += dt;
        track();
        cutout.update();
        const oldZ = p.tz, oldX = p.tx;
        const action = hands.update(p, tracked, dt, eye);
        if (action || p.phase === 'held') idle = 0;
        if (action) audio.play(action);
        if (action === 'bell') {
          gantry.ring();
          rebuild();
        }
        if (age < BUILD) {
          const before = Math.floor(age * 5);
          age = Math.min(BUILD, age + dt);
          if (Math.floor(age * 5) !== before) audio.play('build', before);
        }
        simulate(Math.min(.08, dt));
        audio.update(dt, p.tension, Math.hypot(p.tx - oldX, p.tz - oldZ) / Math.max(.001, dt));
        gantry.update(dt);
        draw(scene.blocks, age);
        crew.update(dt, time, idle, p.tension > .035, eye, scene, sets[index].seats, age);
        fx.update(dt, time, p, scene.blocks);
      },
      dispose() {
        cutout.dispose();
        audio.dispose();
        sun.dispose();
        sky.dispose();
        disposeArt(root);
      },
    };
  },
};
