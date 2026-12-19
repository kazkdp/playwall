import { Group, Matrix4, Vector3 } from 'three';
import { magazine, advance, SHOTS } from './shots.js';
import { flight } from './flight.js';
import { controls } from './hands.js';
import { collapse, FIZZ } from './collapse.js';
import { level, stars, LEVELS } from './levels.js';
import { progress } from './progress.js';
import { stage } from './stage.js';
import { snacks, stains, landing, BUILD } from './food.js';
import { jellies } from './cast.js';
import { effects } from './effects.js';
import { foley, palmAudio } from './audio.js';
import { handPunch } from './hand-punch.js';
import { disposeArt } from './art.js';
import { moods } from './moods.js';
import { board } from './board.js';

export const WIN_TIME = 3.1, BOSS_WIN_TIME = 4.4;

const SPLASH = { syrup: 0xc8641c, strawberry: 0xff2a4a, tomato: 0xff3b2a, ketchup: 0xff2020,
  mustard: 0xffd400, scoop: 0xffb3d9, jello: 0x3dff8a, frosting: 0xff9ee0, cherry: 0xff1744, butter: 0xfff09a };

export default {
  create({ PW, PH, group, room, head, world, storage, listener }) {
    const root = new Group();
    root.name = 'SnackSmash';
    root.position.z = room?.glassZ ?? 0;
    group.add(root);
    const eye = new Vector3(0, 0, 1.2);
    if (head) {
      head.getWorldPosition(eye);
      root.worldToLocal(eye);
      if (!Number.isFinite(eye.y)) eye.y = 0;
    }
    // Calibrate once. Leaning over the counter must not move the scenery.
    const baseEyeY = Math.max(-PH * .1, Math.min(eye.y, PH * .22, PH * .5 - .53));
    const floor = baseEyeY - .52, half = PW * .475;
    const ammo = magazine();
    let p = ammo.balls[0];
    const hands = controls(root.position.z);
    const record = progress(storage);
    let n = record.data.level;
    const mood = moods(level(n, PW, floor).mood);
    const cutout = handPunch(world), audio = foley(mood);
    const glass = new Matrix4();
    root.updateWorldMatrix(true, false);
    glass.copy(root.matrixWorld).invert();
    stage(root, PW, PH, floor, mood, glass);
    const marks = stains(root, floor, mood, glass);
    const draw = snacks(root, floor, mood, glass, marks);
    const fx = effects(root, floor, half, PH, audio, glass, mood, marks);
    const drawFlight = flight(root, PH, mood, glass);
    const launchSound = palmAudio(root, listener);
    const plaque = board(root, PW, PH, mood, glass);
    let disposed = false;

    function castEvent(type, j, b) {
      if (type === 'out') {
        audio.play('boing', 2);
        fx.ring(j, .3, 0xff5fa8);
        // The last jelly down gets a beat of slow motion.
        if (cast.state.standing === 0) { slowMo = .35; audio.play('cheer'); }
      } else if (type === 'bonk') { audio.play('impact', 5); }
      else if (type === 'eat') fx.burst(b, 8, .5, b.color, 0, .8);
      else if (type === 'splat') audio.play('gasp');
    }
    const cast = jellies(root, { PW, floor, glass, mood, audio, fx, emit: castEvent });

    function event(type, block, value, primary) {
      if (type === 'wake') return;
      if (type === 'pickup') ammo.award(block.kind);
      if (type === 'pop') { cast.blast(block, FIZZ); }
      if (type === 'gong') cast.blast(block, .7);
      if (type === 'shock') cast.blast(block, value);
      if (type === 'clatter' && SPLASH[block.food]) fx.splat(block.x, block.z, .09, SPLASH[block.food]);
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
    let retry = 0, reacting = false;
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
      ammo.reset();
      p = ammo.balls[0];
      winAt = -1;
      retry = earned = 0; reacting = false;
      age = slowMo = freeze = landed = 0;
      if (started) audio.play('level');
    }
    begin(n);

    function victory() {
      winAt = 0;
      earned = stars(SHOTS - ammo.remaining, info.par);
      record.finish(n, earned);
      plaque.win(earned);
      fx.celebrate(earned === 3);
      if (info.boss) audio.play('finale');
      else audio.play(earned === 3 ? 'oneshot' : 'clear');
    }

    const state = {
      balls: ammo.balls, baseEyeY, floor,
      get ball() { return p; },
      get shotsRemaining() { return ammo.remaining; },
      get mood() { return mood.name; },
      get level() { return n; },
      get name() { return info.name; },
      get par() { return info.par; },
      get boss() { return info.boss; },
      get shotsFired() { return SHOTS - ammo.remaining; },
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
      // Dev and test hook: jump to a level.
      play(k) { begin(Math.max(0, k | 0)); },
    };

    function canFire() {
      return age >= BUILD && ammo.remaining > 0 && winAt < 0 && cast.state.standing > 0;
    }
    function fire(origin, mega) {
      p = ammo.launch(origin, mega, scene.blocks);
      reacting = true;
      launchSound.play(p.origin, mega);
    }
    function simulate(dt) {
      while (dt > 1e-7) {
        if (freeze > 0) {
          const pause = Math.min(freeze, dt);
          freeze -= pause;
          dt -= pause;
          continue;
        }
        const h = Math.min(dt, 1 / 120);
        dt -= h;
        if (age < BUILD) continue;
        for (let i = 0; i < SHOTS; i++) {
          const ball = ammo.balls[i];
          if (ball.phase === 'out') freeze = Math.max(freeze, advance(ball, h, prev, scene, cast, event));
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
          audio.update();
          launchSound.start();
          audio.play('level');
        }
        time += dt;
        cutout.update();
        hands.update(tracked, dt, canFire(), fire);
        if (age < BUILD) {
          age = Math.min(BUILD, age + dt);
          // Ascending plop as each layer lands.
          let down = 0;
          for (let i = 0; i < times.length; i++) if (times[i] <= age) down++;
          for (; landed < down; landed++) if (landed % 2 === 0) audio.play('build', landed >> 1);
        } else age += dt;
        // Consume real time on both sides of the slow-motion boundary.
        const slowed = Math.min(slowMo, dt);
        slowMo -= slowed;
        const physicsDt = dt - .55 * slowed;
        fxTime += physicsDt;
        simulate(Math.min(.08, physicsDt));
        let flying = false;
        for (let i = 0; i < SHOTS; i++) flying ||= ammo.balls[i].phase === 'out';
        if (!flying && reacting) {
          reacting = false;
          if (ammo.remaining && cast.state.standing) cast.taunt(scene.blocks);
        }
        if (winAt >= 0) {
          winAt += dt;
          if (winAt >= (info.boss ? BOSS_WIN_TIME : WIN_TIME) && !flying) begin(n + 1);
        } else if (age >= BUILD && cast.state.standing === 0) victory();
        else if (!ammo.remaining && !flying) {
          retry += physicsDt;
          if (retry >= 2) begin(n);
        }
        mood.update(dt);
        audio.update();
        root.updateWorldMatrix(true, false);
        glass.copy(root.matrixWorld).invert();
        marks.begin(dt);
        fx.dust.clear();
        drawFlight(dt, time, ammo, hands, scene, canFire());
        draw(scene.blocks, times, Math.min(age, BUILD + 1), time, 0);
        cast.update(physicsDt, fxTime, p, scene);
        cast.shadows(marks);
        marks.flush();
        plaque.draw(n, winAt >= 0 ? earned : 0, record.total);
        plaque.update(dt, time, audio);
        fx.update(physicsDt, fxTime, scene, mood.night, info.boss && winAt >= 0 ? winAt : -1);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        record.flush();
        cutout.dispose();
        launchSound.dispose();
        audio.dispose();
        plaque.dispose();
        disposeArt(root);
      },
    };
  },
};
