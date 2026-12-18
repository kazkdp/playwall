import { Group, Matrix4, Vector3 } from 'three';
import { pendulum, protect, step, winch, award, ricochet, spin, RADIUS } from './pendulum.js';
import { controls } from './hands.js';
import { collapse, HITSTOP, FIZZ } from './collapse.js';
import { towers, candyVault, weddingCake } from './towers.js';
import { progress, CHARMS } from './progress.js';
import { stage } from './stage.js';
import { snacks, stains, landing, BUILD } from './food.js';
import { crane } from './crane.js';
import { jellies } from './cast.js';
import { effects } from './effects.js';
import { foley } from './audio.js';
import { handPunch } from './hand-punch.js';
import { disposeArt } from './art.js';
import { moods } from './moods.js';

// Sweeps still wake every piece. Only the first contact freezes the swing.
export function impact(p, speed, event, scene) {
  if (p.impactCooldown > 0) return 0;
  const primary = !p.hit;
  p.hit = true;
  p.impactCooldown = .09;
  // A wrecking ball is heavy: food barely slows it.
  p.vz *= primary ? .95 : .97;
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

const SPLASH = { syrup: 0xc8641c, strawberry: 0xff2a4a, tomato: 0xff3b2a, ketchup: 0xff2020,
  mustard: 0xffd400, scoop: 0xffb3d9, jello: 0x3dff8a, frosting: 0xff9ee0, cherry: 0xff1744, butter: 0xfff09a };

export default {
  create({ PW, PH, group, room, head, world, storage }) {
    const root = new Group();
    root.name = 'SnackSmash';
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
    // Calibrate once. Leaning over the counter must not move the scenery.
    const p = pendulum(PW, eye.y, PH), baseEyeY = p.baseEyeY;
    const floor = baseEyeY - .52, half = PW * .475;
    protect(p, eye);
    // Sconce reaches inboard of the home ring's 22 cm input exclusion.
    const bell = new Vector3(Math.max(.17, PW * .5 - .21), baseEyeY - .37, .26);
    const dial = new Vector3(-bell.x, bell.y, bell.z);
    const hands = controls(root.position.z, bell, dial);
    const record = progress(storage), saved = record.data;
    const mood = moods(saved.mood);
    const cutout = handPunch(world), audio = foley(mood);
    const glass = new Matrix4();
    root.updateWorldMatrix(true, false);
    glass.copy(root.matrixWorld).invert();
    stage(root, PW, PH, floor, mood, glass);
    const marks = stains(root, floor, mood, glass);
    const draw = snacks(root, floor, mood, glass, marks);
    const fx = effects(root, floor, half, audio, glass, mood, marks);
    const rig = crane(root, PW, PH, p, bell, dial, mood, saved, glass);
    let disposed = false;

    const podium = new Vector3(0, floor + .36, -1.42);
    function unlock(bit, origin = podium) {
      if (!record.unlock(bit)) return;
      fx.charm(bit, origin, rig.unlock(bit));
      audio.play('charm', Math.log2(bit));
    }

    function castEvent(type, j, b) {
      if (type === 'rainbowGoo') award(p, 'slime');
      else if (type === 'chunkpop') { fx.ring(j, .6, 0xff5fa8); rig.recoil(); }
      else if (type === 'eat') fx.burst(b, 8, .5, b.color, 0, .8);
      else if (type === 'boing') audio.play('boing', 1);
      else if (type === 'totem') audio.play('giggle');
      else if (type === 'splat') audio.play('gasp');
      else if (type === 'punt') audio.play('whee', 3);
    }
    const cast = jellies(root, { PW, floor, glass, mood, audio, fx, emit: castEvent });

    function event(type, block, value, primary) {
      if (type === 'wake') {
        if (time - lastWake >= 1.1) combo = 0;
        lastWake = time;
        combo++;
        if (combo === 15) unlock(CHARMS.combo, block);
        if (block.kind === 'vault') {
          slowMo = .38;
          fx.event('crown', block);
          audio.play('crown');
        }
        if (combo === 9 || combo === 19 || combo % 4 === 0) audio.play('combo', combo);
        if (current === bonus) fx.event('glint', block);
        return;
      }
      if (type === 'pickup') {
        award(p, block.kind);
        // A smashed lemon sprays sour juice: nearby jellies pucker.
        if (block.kind === 'crystal') cast.sour(block, .8);
      }
      if (type === 'pop') { rig.recoil(); cast.blast(block, FIZZ); }
      if (type === 'boing') rig.boing();
      if (type === 'clatter' && SPLASH[block.food]) fx.splat(block.x, block.z, .09, SPLASH[block.food]);
      if (type === 'boing' || type === 'spin') audio.play('giggle');
      audio.play(type, value, block.kind);
      fx.event(type, block, value, primary);
    }

    const sets = towers(PW, floor), bonus = candyVault(PW, floor), king = weddingCake(PW, floor);
    // Prepare all graphs, queues and drop orders while hidden.
    const scenes = sets.map(set => collapse(set.blocks, half, floor, event));
    const vault = collapse(bonus.blocks, half, floor, event);
    const citadel = collapse(king.blocks, half, floor, event);
    const drops = new Map([...scenes, vault, citadel].map(s => [s, landing(s.blocks)]));
    let due = false, secretQueued = false, slowMo = 0, fxTime = 0;
    let current = sets[0], older = -Infinity, recent = -Infinity;
    let lastWake = -Infinity, combo = 0, oneShots = 0, landed = 0;
    let scene = scenes[0], times = drops.get(scene), index = 0, age = 0, afterClear = -1, freeze = 0;
    let started = false, time = 0, demolished = 0;
    // Stale swings: strokes that topple nothing new on the current tower.
    let swinging = false, fallenAtLaunch = 0, stale = 0, teeters = 0;
    let ratchet = 0, cradled = false, clicks = 0;
    const prev = new Vector3();
    const warmMaterials = [cutout.material];
    const seen = new Set();
    root.traverse(o => { if (o.material && !seen.has(o.material)) { seen.add(o.material); warmMaterials.push(o.material); } });

    const state = {
      ball: p, baseEyeY, bell, dial, floor,
      get mood() { return mood.name; },
      get tower() { return current.name; },
      get blocks() { return scene.blocks; },
      get scene() { return scene; },
      get totalClears() { return saved.totalClears; },
      get charms() { return saved.charms; },
      get royal() { return !!(saved.charms & CHARMS.citadel); },
      get slowMo() { return slowMo; },
      get encore() { return current === king ? afterClear : -1; },
      get fireworks() { return fx.fired; },
      get cast() { return cast.state; },
      get jellies() { return cast; },
      get combo() { return combo; },
      get oneShots() { return oneShots; },
      get swingsOnTower() { return p.swingsOnFortress; },
      get fallen() { return scene.fallen; },
      get demolished() { return demolished; },
      get rebuilding() { return age < BUILD; },
      get hitstop() { return freeze; },
      get stains() { return marks.count; },
      get teeters() { return teeters; },
      get clicks() { return clicks; },
      get chain() { return rig.chain; },
    };
    function rebuild(secret = false, carrySwing = false) {
      // The bell detour takes priority but never consumes a pending sixth
      // clear. Both special sets leave the regular carousel cursor intact.
      if (secret) { current = bonus; scene = vault; }
      else if (due) { current = king; scene = citadel; due = false; }
      else {
        index = (index + 1) % sets.length;
        current = sets[index];
        scene = scenes[index];
      }
      times = drops.get(scene);
      scene.reset();
      cast.scatter();
      fx.reset();
      if (!carrySwing && (p.phase === 'out' || p.phase === 'held')) winch(p);
      p.swingsOnFortress = carrySwing ? 1 : 0;
      afterClear = -1;
      secretQueued = false;
      swinging = false; stale = 0;
      age = slowMo = freeze = combo = landed = 0;
      if (secret) {
        audio.play('ooh');
        audio.play('oneshot');
        fx.celebrate(true);
      }
    }

    function victory() {
      afterClear = 0;
      record.clear();
      if (current === sets[index]) {
        demolished++;
        due = demolished % 6 === 0;
        mood.clear(demolished);
        rig.clear();
      }
      if (current === bonus) unlock(CHARMS.vault);
      const one = p.swingsOnFortress === 1;
      if (one) {
        oneShots++;
        unlock(CHARMS.oneshot);
        fx.celebrate(false);
      }
      if (current === king) {
        unlock(CHARMS.citadel);
        audio.play('finale');
      } else {
        audio.play(one ? 'oneshot' : 'clear');
        audio.play('cheer');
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
        // Jellies are squishy: the ball dents them and ploughs on into the
        // stack in the same stroke, so a jelly never shields the tower.
        const squish = cast.collide(prev, p);
        if (squish) freeze = squish;
        if (age < BUILD) continue;
        if (forward && power === 'crystal' && p.phase === 'return') scene.fling(p);
        if (forward && scene.sweep(prev, p, RADIUS, vx, vz, power)) {
          if (!p.hit) rig.recoil(p.meteor);
          freeze = Math.max(freeze, impact(p, -vz, event, scene));
          if (power === 'slime' && !p.bounces) ricochet(p, event);
          if (freeze) continue;
        }
        scene.step(h, p);
      }
    }

    return {
      state,
      get ready() { return !disposed; },
      warmMaterials,
      update(dt, _t, touches = [], tracked = []) {
        if (disposed) return;
        if (!started) {
          started = true;
          room?.setPortal?.(false);
          audio.update(0, 0);
        }
        time += dt;
        track();
        cutout.update();
        if (time - lastWake >= 1.1) combo = 0;
        const charged = p.overcharged, oldMood = mood.index;
        const returning = p.phase === 'return';
        const action = hands.update(p, cast.filter(tracked), dt, eye, age < BUILD);
        // No haptics in VR, so the pull is felt through ear and eye: one
        // ratchet click per tenth of the pull, each with a gleam on the ball.
        if (p.phase === 'held') {
          const notch = Math.floor(p.prog * 10);
          if (notch > ratchet) {
            ratchet = notch;
            clicks++;
            audio.play('ratchet', notch);
            p.flash = Math.max(p.flash, .3 + .04 * notch);
            rig.tick(notch);
          } else if (notch < ratchet - 1) ratchet = notch;
        } else ratchet = 0;
        if (action === 'release') {
          rig.slack(.006 + .006 * p.peakProg);
          audio.play('snap', p.peakProg, p.meteor);
          fx.snap(p, hands.pads);
          if (p.meteor) unlock(CHARMS.meteor, p);
        } else if (action) audio.play(action);
        if (action === 'dial') { mood.dial(); record.dial(mood.index); }
        if (action === 'dial' || action === 'nudge') audio.play('giggle');
        if (!charged && p.overcharged) {
          audio.play('charge');
          audio.play('gasp');
        }
        if (action === 'clang' && returning) {
          audio.play('rhythm', p.rhythmStreak);
          if (p.rhythmStreak === 3) unlock(CHARMS.rhythm);
          // A quick return can overlap the last celebration or the next
          // drop. Finish stacking the new tower before contact.
          if (afterClear >= 0 && current !== king) rebuild(false, true);
        }
        if (action === 'bell') {
          rig.ring();
          const secret = time - older <= 2.6;
          older = secret ? -Infinity : recent;
          recent = secret ? -Infinity : time;
          if (state.encore >= 0) secretQueued ||= secret;
          else rebuild(secret);
        }
        // Never leave a child stuck in front of a half-felled tower: after a
        // few strokes that topple nothing new, the leftovers teeter over.
        const flying = p.phase === 'out' || p.phase === 'return';
        if (flying && !swinging && afterClear < 0 && age >= BUILD) { swinging = true; fallenAtLaunch = scene.fallen; }
        else if (!flying && swinging) {
          swinging = false;
          stale = scene.fallen === fallenAtLaunch ? stale + 1 : 0;
          const share = scene.fallen / scene.blocks.length;
          if (!scene.cleared && afterClear < 0 && ((stale >= 1 && share >= .5) || (stale >= 2 && share >= .25) ||
              stale >= 3 || p.swingsOnFortress >= 8)) {
            if (scene.topple()) { teeters++; stale = 0; audio.play('ooh'); cast.cheer(); }
          }
        }
        if (age < BUILD) {
          const rush = p.phase === 'out';
          age = Math.min(BUILD, age + dt * (rush ? BUILD / .08 : 1));
          // Ascending plop as each layer lands.
          let down = 0;
          for (let i = 0; i < times.length; i++) if (times[i] <= age) down++;
          if (rush) landed = down;
          for (; landed < down; landed++) if (landed % 2 === 0) audio.play('build', landed >> 1);
        } else age += dt;
        // Consume real time on both sides of the slow-motion boundary.
        const slowed = Math.min(slowMo, dt);
        slowMo -= slowed;
        const physicsDt = dt - .55 * slowed;
        fxTime += physicsDt;
        simulate(Math.min(.08, physicsDt));
        if (afterClear >= 0) {
          afterClear += current === king ? dt : physicsDt;
          // FEAST: leftovers stay on the counter until the jellies have
          // gulped them (at most 4.5 s), then the next tower drops.
          const fed = afterClear >= 4.5 || !cast.hungry(scene.blocks);
          if (current === king ? afterClear >= 2.4 - 1e-8 : afterClear >= .86 && fed && p.phase !== 'out') {
            rebuild(secretQueued);
          }
        } else if (scene.cleared) victory();
        protect(p, eye);
        if (p.cradled && !cradled) {
          // The swing's momentum lands in the cradle: clunk, chain whip.
          audio.play('dock', p.dockSpeed);
          rig.slack(.004 + .006 * Math.min(1.5, p.dockSpeed));
        }
        cradled = p.cradled;
        if (mood.index === 3 && oldMood !== 3) audio.play('ooh');
        mood.update(dt);
        audio.update(dt, p.prog, p.phase === 'out' && p.mutation === 'crystal');
        root.updateWorldMatrix(true, false);
        glass.copy(root.matrixWorld).invert();
        marks.begin(dt);
        fx.dust.clear();
        rig.update(dt, time, fx.dust, fx.shackle);
        draw(scene.blocks, times, Math.min(age, BUILD + 1), time, p.phase === 'held' ? p.prog : 0);
        const lull = scene.fallen >= scene.blocks.length * .5 && p.phase === 'rest' && !cast.hungry(scene.blocks);
        cast.update(physicsDt, fxTime, p, scene, touches, tracked, root.position.z, lull);
        cast.shadows(marks);
        marks.flush();
        fx.update(physicsDt, fxTime, p, scene, mood.night,
          current === king, state.encore, state.royal, hands.pads, eye);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        record.flush();
        cutout.dispose();
        audio.dispose();
        disposeArt(root);
      },
    };
  },
};
