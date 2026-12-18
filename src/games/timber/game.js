import { DirectionalLight, Group, HemisphereLight, Vector3 } from 'three';
import { pendulum, protect, step, winch, award, ricochet, spin, RADIUS } from './pendulum.js';
import { controls } from './hands.js';
import { collapse, HITSTOP } from './collapse.js';
import { fortresses, goldenVault } from './fortresses.js';
import { canyon } from './canyon.js';
import { toys, BUILD } from './blocks.js';
import { crane } from './crane.js';
import { brikkins } from './brikkins.js';
import { effects } from './effects.js';
import { foley } from './audio.js';
import { handPunch } from './hand-punch.js';
import { disposeArt } from './art.js';
import { bindBakery, loadBakery } from './bakery.js';
import { moods } from './moods.js';
import { gouache } from './finishes.js';

// Sweeps still wake every block. Only the first contact freezes the swing.
export function impact(p, speed, event, scene) {
  if (p.impactCooldown > 0) return 0;
  const primary = !p.hit;
  p.hit = true;
  p.impactCooldown = .09;
  p.vz *= primary ? .91 : .94;
  spin(p, p.vx || -p.x || 1);
  event('impact', p, primary ? speed : speed * .85, primary);
  if (!primary) return 0;
  if (p.meteor || p.rhythmStreak >= 3) {
    const range = p.meteor ? .95 : .55;
    scene.blast(p, range, p.meteor ? 4.8 : 3.3);
    event('shock', p, range);
  }
  return p.meteor ? .055 : HITSTOP;
}

export default {
  create({ PW, PH, group, room, head, world }, manager) {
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
    const dial = new Vector3(-bell.x, bell.y, bell.z);
    const hands = controls(root.position.z, bell, dial);
    const mood = moods(), grain = gouache('timber');
    const cutout = handPunch(world), audio = foley(mood);
    const sky = new HemisphereLight(0xfff4d6, 0x9b6446, .85);
    const sun = new DirectionalLight(0xfff1cc, .95);
    sun.position.set(-2, 3, 2);
    sun.castShadow = false;
    root.add(sky, sun, sun.target);
    let kit, drift, gantry, crew, disposed = false, ready = false;
    const draw = toys(root, floor, mood, grain), fx = effects(root, floor, PW * .475);
    const warmMaterials = [cutout.material];
    function bind(assets) {
      if (disposed) return;
      kit = bindBakery(assets);
      drift = canyon(root, PW, PH, baseEyeY, floor, kit, mood);
      gantry = crane(root, PW, PH, floor, p, bell, dial, kit, mood, grain);
      crew = brikkins(root, floor, PW, audio, kit, mood);
      const materials = new Set();
      root.traverse(o => { if (o.material) materials.add(o.material); });
      warmMaterials.push(...materials);
      ready = true;
    }
    const headless = typeof document === 'undefined' && !manager;
    if (headless) bind(null);
    const loading = headless ? null : loadBakery(manager).then(bind).catch(error => {
      if (!disposed) console.error('TIMBER! could not bind the bakery assets', error);
    });

    function event(type, block, value, primary) {
      if (type === 'wake') {
        if (time - lastWake >= 1.1) combo = 0;
        lastWake = time;
        combo++;
        if (combo === 9 || combo === 19 || combo % 4 === 0) audio.play('combo', combo);
        if (current === bonus) fx.event('glint', block);
        return;
      }
      if (type === 'pickup') award(p, block.kind);
      if (type === 'pop') gantry.recoil();
      if (type === 'boing') gantry.boing();
      if (type === 'boing' || type === 'spin') crew.react(type);
      audio.play(type, value, block.kind);
      fx.event(type, block, value, primary);
    }

    const sets = fortresses(PW, floor), bonus = goldenVault(PW, floor);
    // Prepare all graphs and queues while hidden, including subsequent builds.
    const scenes = sets.map(set => collapse(set.blocks, PW * .475, floor, event));
    const vault = collapse(bonus.blocks, PW * .475, floor, event);
    let current = sets[0], older = -Infinity, recent = -Infinity;
    let lastWake = -Infinity, combo = 0, oneShots = 0;
    let scene = scenes[0], index = 0, age = BUILD, finale = 0, freeze = 0;
    let started = false, time = 0, idle = 0, demolished = 0;
    const prev = new Vector3();
    const state = {
      ball: p, baseEyeY, bell, dial,
      get mood() { return mood.name; },
      get fortress() { return current.name; },
      get crew() { return crew?.workers; },
      get combo() { return combo; },
      get oneShots() { return oneShots; },
      get swingsOnFortress() { return p.swingsOnFortress; },
      get fallen() { return scene.fallen; },
      get demolished() { return demolished; },
      get rebuilding() { return age < BUILD; },
      get hitstop() { return freeze; },
    };
    function rebuild(secret = false, carrySwing = false) {
      if (!secret) index = (index + 1) % sets.length;
      current = secret ? bonus : sets[index];
      scene = secret ? vault : scenes[index];
      scene.reset();
      crew.reset();
      fx.reset();
      if (!carrySwing && (p.phase === 'out' || p.phase === 'held')) winch(p);
      p.swingsOnFortress = carrySwing ? 1 : 0;
      age = finale = freeze = idle = combo = 0;
      if (secret) {
        crew.react('ooh');
        audio.play('oneshot');
        fx.celebrate(true);
      }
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
        const forward = p.phase === 'out', power = p.mutation, vx = p.vx, vz = p.vz;
        prev.set(p.x, p.y, p.z);
        if (p.phase !== 'held') step(p, h, eye, event);
        if (age < BUILD) continue;
        if (forward && power === 'crystal' && p.phase === 'return') scene.fling(p);
        if (forward && scene.sweep(prev, p, RADIUS, vx, vz, power)) {
          if (!p.hit) gantry.recoil(p.meteor);
          freeze = impact(p, -vz, event, scene);
          if (power === 'slime' && !p.bounces) ricochet(p, event);
          if (freeze) continue;
        }
        scene.step(h, p);
        if (scene.cleared) {
          if (!finale) {
            demolished++;
            mood.clear(demolished);
            gantry.clear();
            const one = p.swingsOnFortress === 1;
            audio.play(one ? 'oneshot' : 'clear');
            crew.react('cheer');
            if (one) { oneShots++; fx.celebrate(false); }
          }
          finale += h;
          if (finale >= .86 && p.phase !== 'out') rebuild();
        }
      }
      protect(p, eye);
    }

    return {
      state,
      get ready() { return ready; },
      loading, warmMaterials,
      update(dt, _t, _touches, tracked) {
        if (!ready || disposed) return;
        if (!started) {
          started = true;
          room?.setPortal?.(false);
          audio.update(0, 0, 0);
        }
        time += dt;
        idle += dt;
        track();
        cutout.update();
        if (time - lastWake >= 1.1) combo = 0;
        const oldZ = p.tz, oldX = p.tx, charged = p.overcharged, oldMood = mood.index;
        const returning = p.phase === 'return';
        const action = hands.update(p, tracked, dt, eye, age < BUILD);
        if (action || p.phase === 'held') idle = 0;
        if (action) audio.play(action);
        if (action === 'dial') mood.dial();
        if (action === 'dial' || action === 'nudge') crew.react(action);
        if (!charged && p.overcharged) {
          audio.play('charge');
          crew.react('charge');
        }
        if (action === 'clang' && returning) {
          audio.play('rhythm', p.rhythmStreak);
          // A quick return can overlap the last celebration or the next
          // pop-up. Finish raising the new target before contact.
          if (finale) rebuild(false, true);
        }
        if (action === 'bell') {
          gantry.ring();
          const secret = time - older <= 2.6;
          older = secret ? -Infinity : recent;
          recent = secret ? -Infinity : time;
          rebuild(secret);
        }
        if (age < BUILD) {
          const before = Math.floor(age * 5);
          const rush = p.phase === 'out' && p.rhythmStreak > 0;
          age = Math.min(BUILD, age + dt * (rush ? BUILD / .08 : 1));
          if (Math.floor(age * 5) !== before) audio.play('build', before);
        }
        simulate(Math.min(.08, dt));
        if (mood.index === 3 && oldMood !== 3) crew.react('ooh');
        mood.update(dt);
        sun.color.copy(mood.sun);
        sky.color.copy(mood.sky);
        sky.groundColor.copy(mood.ground);
        audio.update(dt, p.tension, Math.hypot(p.tx - oldX, p.tz - oldZ) / Math.max(.001, dt),
          p.phase === 'out' && p.mutation === 'crystal');
        drift();
        gantry.update(dt, time);
        draw(scene.blocks, age, time);
        crew.update(dt, time, idle, p, eye, scene, current.seats, age);
        fx.update(dt, time, p, scene.blocks, crew.workers, mood.uniforms.uNight.value, current === bonus);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        cutout.dispose();
        audio.dispose();
        sun.dispose();
        sky.dispose();
        disposeArt(root, kit);
      },
    };
  },
};
