import { Group, Matrix4, Vector3 } from 'three';
import { pendulum, protect, step, winch, award, rebound, spin, RADIUS } from './pendulum.js';
import { controls } from './hands.js';
import { collapse, HITSTOP, FIZZ } from './collapse.js';
import { level, stars, LEVELS } from './levels.js';
import { progress } from './progress.js';
import { stage } from './stage.js';
import { snacks, stains, landing, BUILD } from './food.js';
import { crane } from './crane.js';
import { jellies } from './cast.js';
import { effects } from './effects.js';
import { foley } from './audio.js';
import { handPunch } from './hand-punch.js';
import { disposeArt } from './art.js';
import { moods } from './moods.js';
import { playground } from './playground.js';
import { board } from './board.js';

// KNOCKDOWN: every level seats one to three jellies on a snack structure.
// Knock them all down to win; fewer swings earn more stars. There is no
// failing: if a few swings in a row knock nobody down, the leftovers teeter.
export const WIN_TIME = 3.1, BOSS_WIN_TIME = 4.4, STALE_LIMIT = 3;

// Sweeps still wake every piece. Only the first contact freezes each pass.
export function impact(p, speed, event, scene) {
  if (p.impactCooldown > 0) return 0;
  const returning = p.phase === 'return';
  const primary = returning ? !p.struckBack : !p.hit;
  if (returning) p.struckBack = true;
  else p.hit = true;
  p.impactCooldown = .09;
  // A wrecking ball is heavy: food barely slows it.
  const drag = primary ? .95 : .97;
  p.vx *= drag;
  p.vz *= drag;
  spin(p, p.vx || -p.x || 1);
  event('impact', p, primary ? speed : speed * .85, primary);
  if (!primary) return 0;
  if (!returning && (p.meteor || p.rhythmStreak >= 3)) {
    const range = p.meteor ? .95 : .55;
    scene.blast(p, range, p.meteor ? 4.8 : 3.3);
    event('shock', p, range);
  }
  return p.meteor ? .055 : HITSTOP;
}

export default {
  create({ PW, PH, group, room, head, world, storage, campaign = false }) {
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
    // Keep the earlier grab-and-release campaign save separate.
    const record = campaign ? progress(storage) : null;
    let n = record?.data.level ?? 0;
    const mood = moods(campaign ? level(n, PW, floor).mood : 0);
    const cutout = handPunch(world), audio = foley(mood);
    const glass = new Matrix4();
    root.updateWorldMatrix(true, false);
    glass.copy(root.matrixWorld).invert();
    stage(root, PW, PH, floor, mood, glass);
    const marks = stains(root, floor, mood, glass, half);
    const draw = snacks(root, floor, mood, glass, marks);
    const fx = effects(root, floor, half, audio, glass, mood, marks);
    const rig = crane(root, PH, p, mood, glass);
    if (!campaign) {
      return playground({ PW, PH, storage, root, room, p, eye, track, floor, glass, cutout, mood, audio, draw, marks, fx, rig });
    }
    const hands = controls(root.position.z);
    const plaque = board(root, PW, PH, mood, glass, floor, eye, p);
    let disposed = false;

    function castEvent(type, j, b) {
      if (type === 'out') {
        audio.play('boing', 2);
        fx.ring(j, .3, 0xff5fa8);
        // The last jelly down gets a beat of slow motion.
        if (cast.state.standing === 0) { slowMo = .35; audio.play('cheer'); }
      } else if (type === 'bonk') { audio.play('impact', 5); rig.recoil(); }
      else if (type === 'eat') fx.burst(b, 8, .5, b.color, 0, .8);
      else if (type === 'splat') audio.play('gasp');
      else if (type === 'punt') audio.play('whee', 3);
    }
    const cast = jellies(root, { PW, floor, glass, mood, audio, fx, emit: castEvent });

    function event(type, block, value, primary) {
      if (type === 'wake' || type === 'clatter') {
        draw.kick(block, fxTime);
        if (type === 'wake') return fx.crumble(block, value);
      }
      if (type === 'pickup') award(p, block.kind);
      if (type === 'pop') { rig.recoil(); cast.blast(block, FIZZ); }
      if (type === 'gong') cast.blast(block, .7);
      if (type === 'shock') cast.blast(block, value);
      if (type === 'boing') rig.boing();
      if (type === 'boing' || type === 'spin') audio.play('giggle');
      audio.play(type, value, block.kind);
      fx.event(type, block, value, primary);
    }

    // Both lap variants (plain and mirrored) of every design, built while
    // hidden: graphs, queues and drop orders.
    const scenes = [], drops = new Map();
    for (let i = 0; i < 2 * LEVELS; i++) {
      const s = collapse(level(i, PW, floor).blocks, half, floor, event);
      scenes.push(s);
      drops.set(s, landing(s.blocks));
    }
    let info = null, scene = null, times = null;
    let slowMo = 0, fxTime = 0, age = 0, freeze = 0, landed = 0, winAt = -1, earned = 0;
    let started = false, time = 0;
    // A stale swing knocks nobody down; three in a row and the stack teeters.
    let swinging = false, outAtLaunch = 0, stale = 0, teeters = 0;
    let ratchet = 0, cradled = false, clicks = 0;
    const prev = new Vector3();
    const warmMaterials = [cutout.material];
    const seen = new Set();
    root.traverse(o => { if (o.material && !seen.has(o.material)) { seen.add(o.material); warmMaterials.push(o.material); } });

    function begin(next) {
      n = next;
      info = level(n, PW, floor);
      scene = scenes[(n % LEVELS) + (Math.floor(n / LEVELS) % 2) * LEVELS];
      times = drops.get(scene);
      scene.reset();
      cast.setup(info.crew, scene.blocks, BUILD * .8);
      fx.reset();
      plaque.hide();
      mood.set(info.mood);
      if (p.phase === 'out' || p.phase === 'held') winch(p);
      p.swingsOnFortress = 0;
      p.mutation = null; p.charges = 0; p.pending = null;
      winAt = -1;
      swinging = false; stale = 0; earned = 0;
      age = slowMo = freeze = landed = 0;
      if (started) audio.play('level');
    }
    begin(n);

    function victory() {
      winAt = 0;
      earned = stars(p.swingsOnFortress, info.par);
      record.finish(n, earned);
      plaque.win(earned);
      fx.celebrate(earned === 3);
      if (info.boss) audio.play('finale');
      else audio.play(earned === 3 ? 'oneshot' : 'clear');
    }

    const state = {
      ball: p, baseEyeY, floor,
      get mood() { return mood.name; },
      get level() { return n; },
      get name() { return info.name; },
      get par() { return info.par; },
      get boss() { return info.boss; },
      get swings() { return p.swingsOnFortress; },
      get standing() { return cast.state.standing; },
      get stars() { return earned; },
      get total() { return record.total; },
      get best() { return record.data.best; },
      get won() { return winAt >= 0; },
      get blocks() { return scene.blocks; },
      get scene() { return scene; },
      get slowMo() { return slowMo; },
      get fireworks() { return fx.fired; },
      get cast() { return cast.state; },
      get jellies() { return cast; },
      get fallen() { return scene.fallen; },
      get rebuilding() { return age < BUILD; },
      get hitstop() { return freeze; },
      get stains() { return marks.count; },
      get teeters() { return teeters; },
      get clicks() { return clicks; },
      get chain() { return rig.chain; },
      // Dev and test hook: jump to a level.
      play(k) { begin(Math.max(0, k | 0)); },
    };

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
        const returning = p.phase === 'return' && !p.docking;
        prev.set(p.x, p.y, p.z);
        if (p.phase !== 'held') step(p, h, eye);
        // Jellies are squishy: the ball dents them and ploughs on.
        const squish = cast.collide(prev, p);
        if (squish) freeze = squish;
        if (age < BUILD) continue;
        if (forward || returning) {
          const hit = scene.sweep(prev, p, RADIUS, vx, vz, power);
          if (hit & 1) {
            if (returning ? !p.struckBack : !p.hit) rig.recoil(p.meteor);
            freeze = Math.max(freeze, impact(p, Math.hypot(vx, vz), event, scene));
          }
          if (hit & 2) {
            rebound(p, prev.x, prev.z, scene.rock);
            if (p.rockCooldown > 0) { scene.step(h); continue; }
            p.rockCooldown = .18;
            rig.recoil();
            audio.play('rock');
            fx.event('rock', p);
            freeze = Math.max(freeze, .03);
          }
          if (freeze) continue;
        }
        scene.step(h);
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
          audio.play('level');
        }
        time += dt;
        track();
        cutout.update();
        const charged = p.overcharged;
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
        } else if (action) audio.play(action);
        if (action === 'nudge') audio.play('giggle');
        if (!charged && p.overcharged) {
          audio.play('charge');
          audio.play('gasp');
        }
        if (action === 'clang') audio.play('rhythm', p.rhythmStreak);
        // Count each swing's knockouts. A swing that knocks nobody down
        // lets the survivors snack and cheer; three in a row and the
        // leftovers teeter, so a child is never stuck.
        const flying = p.phase === 'out' || p.phase === 'return';
        const knocked = cast.state.stats.knocked;
        if (flying && !swinging && winAt < 0 && age >= BUILD) { swinging = true; outAtLaunch = knocked; }
        else if (!flying && swinging) {
          swinging = false;
          if (winAt < 0 && cast.state.standing > 0) {
            if (knocked > outAtLaunch) stale = 0;
            else {
              stale++;
              if (stale >= STALE_LIMIT || p.swingsOnFortress >= info.par + 6) {
                scene.topple();
                cast.shake();
                teeters++;
                stale = 0;
                audio.play('ooh');
              } else {
                cast.taunt(scene.blocks);
                audio.play('giggle');
              }
            }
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
        if (winAt >= 0) {
          winAt += dt;
          if (winAt >= (info.boss ? BOSS_WIN_TIME : WIN_TIME) && p.phase !== 'out' && p.phase !== 'held') begin(n + 1);
        } else if (age >= BUILD && cast.state.standing === 0) victory();
        protect(p, eye);
        if (p.cradled && !cradled) {
          // The swing's momentum lands in the cradle: clunk, chain whip.
          audio.play('dock', p.dockSpeed);
          rig.slack(.004 + .006 * Math.min(1.5, p.dockSpeed));
        }
        cradled = p.cradled;
        mood.update(dt);
        const speed = (p.phase === 'out' || p.phase === 'return') ? Math.hypot(p.vx, p.vz) : 0;
        audio.update(dt, p.prog, speed, rig.chain.slack);
        root.updateWorldMatrix(true, false);
        glass.copy(root.matrixWorld).invert();
        marks.begin(dt);
        fx.dust.clear();
        rig.update(dt, time, fx.shackle);
        draw(scene.blocks, times, Math.min(age, BUILD + 1), fxTime, p.phase === 'held' ? p.prog : 0);
        cast.update(physicsDt, fxTime, p, scene, touches, tracked, root.position.z);
        cast.shadows(marks);
        marks.flush();
        plaque.draw(n, winAt >= 0 ? earned : 0, record.total);
        plaque.update(dt, time, audio);
        fx.update(physicsDt, fxTime, p, scene, mood.night, info.boss && winAt >= 0 ? winAt : -1, hands.pads, eye);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        record.flush();
        cutout.dispose();
        audio.dispose();
        plaque.dispose();
        disposeArt(root);
      },
    };
  },
};
