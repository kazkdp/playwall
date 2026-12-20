import { Vector3 } from 'three';
import { contact, advance } from './touch.js';
import { collapse, FIZZ } from './collapse.js';
import { RADIUS, flightY, protect, spin } from './pendulum.js';
import { disposeArt } from './art.js';
import { BITES, bite } from './bites.js';
import { button, crumbs } from './smash.js';
import { jellies } from './cast.js';
import { board } from './board.js';
import { stars } from './levels.js';
import { progress } from './progress.js';

export function playground({ PW, PH, storage, root, room, p, eye, track, floor, glass, cutout, mood, audio, draw, marks, fx, rig }) {
  const half = PW * .475, record = progress(storage, 'playwall.timber.touch.v1');
  const badgeScale = Math.min(1, PW / .95);
  const plaque = board(root, PW, PH, mood, glass);
  const badge = button(root, mood, glass, floor), fragments = crumbs(root, mood, glass, floor, half);
  const cast = jellies(root, { PW, floor, glass, mood, audio, fx, emit: jellyEvent, touchOnly: true });
  const prev = new Vector3(), target = new Vector3();
  let time = 0, age = 0, won = -1, earned = 0, crack = 0, sweet = false;
  let n, info, scene, times, lastProgress, disposed = false, started = false;
  const touch = contact(root.position.z, power => {
    audio.play(power > 1 ? 'clang' : 'nudge');
    rig.slack(.003 + .002 * power);
    rig.tick(2);
    p.flash = .16 + Math.min(.35, power * .11);
  });
  const warmMaterials = [cutout.material];
  root.traverse(o => {
    if (o.material && !warmMaterials.includes(o.material)) warmMaterials.push(o.material);
  });

  // Precompute both laps and their support graphs off the hot path.
  const stages = Array.from({ length: BITES * 2 }, (_, i) => {
    const design = bite(i, PW, floor);
    const graph = collapse(design.blocks, half, floor, event);
    const drops = graph.blocks.map(b => .09 + .29 * (b.y - floor) + .045 * (-b.z - .8));
    return { design, graph, drops };
  });
  function begin(index) {
    n = index;
    const stage = stages[n % stages.length];
    info = stage.design; scene = stage.graph; times = stage.drops;
    target.copy(info.target);
    target.y = flightY(p, target.z, target.x);
    lastProgress = 0;
    age = earned = 0;
    sweet = false; won = -1;
    // A volley can already be travelling out as the next layout appears.
    p.swingsOnFortress = p.phase === 'out' ? 1 : 0;
    scene.reset();
    cast.setup(info.crew, scene.blocks, .14);
    mood.set(info.mood);
    fx.reset();
    plaque.hide();
    if (started) audio.play('level');
  }
  begin(record.data.level);

  function jellyEvent(type, _j, spill) {
    if (type === 'out') {
      lastProgress = p.swingsOnFortress;
      audio.play('boing', 2);
      fx.ring(spill, .28, 0xff5fa8);
    } else if (type === 'splat') audio.play('gasp');
  }

  function event(type, b, value) {
    if (type === 'wake') {
      draw.kick(b, time);
      if (!b.crisp || !value) fx.crumble(b, false);
    } else if (type === 'break') {
      fragments.split(b);
      fx.crumble(b, true);
      if (time >= crack) { audio.play('crack'); crack = time + .062; }
    } else {
      if (type === 'clatter') draw.kick(b, time);
      if (type === 'pop') { rig.recoil(); cast.blast(b, FIZZ); }
      if (type === 'gong') cast.blast(b, .7);
      audio.play(type, value, b.kind);
      fx.event(type, b, value);
    }
  }

  function strike(vx, vz, returning) {
    if (p.impactCooldown > 0) return;
    const primary = returning ? !p.struckBack : !p.hit;
    if (returning) p.struckBack = true;
    else p.hit = true;
    p.impactCooldown = .09;
    const speed = Math.hypot(vx, vz);
    p.vx *= .95; p.vz *= .95;
    spin(p, vx || -p.x || 1);
    fx.event('impact', p, speed, primary);
    audio.play('impact', speed);
    rig.recoil(sweet);
  }

  function jackpot() {
    sweet = true;
    scene.cascade(target);
    cast.shake(true);
    audio.play('sweet');
    p.flash = .75;
    fx.burst(target, 28, 1.25, 0xffd54a);
    fx.ring(target, .67, 0xffda31);
    fx.ring(target, .39, 0xfff8c0);
  }

  function simulate(dt) {
    let left = dt;
    while (left > 1e-7) {
      const h = Math.min(left, 1 / 120);
      left -= h;
      touch.step(p, left / dt, h);
      const returning = p.phase === 'return', vx = p.vx, vz = p.vz;
      prev.copy(p);
      advance(p, h, eye);
      if (age >= .17 && Math.min(prev.z, p.z) < -.52) {
        const star = !sweet && won < 0 && badge.hit(target, prev, p, badgeScale);
        if (star) jackpot();
        const food = scene.sweep(prev, p, RADIUS, vx, vz) & 1;
        const jelly = cast.collide(prev, p);
        if (star || food || jelly) strike(vx, vz, returning);
      }
      scene.step(h);
    }
  }

  function finish() {
    won = 0;
    earned = stars(p.swingsOnFortress, info.crew.length);
    record.finish(n, earned);
    plaque.win(earned);
    fx.celebrate(earned === 3);
    audio.play(info.boss ? 'finale' : p.swingsOnFortress <= 1 ? 'oneshot' : 'clear');
  }

  return {
    state: {
      ball: p, floor, chain: rig.chain, cast: cast.state, target,
      get level() { return n; },
      get name() { return info.name; },
      get stars() { return earned; },
      get won() { return won >= 0; },
      get sweet() { return sweet; },
      get standing() { return cast.state.standing; },
      get blocks() { return scene.blocks; },
      get fallen() { return scene.fallen; },
      get rebuilding() { return age < .41; },
      play(k) { begin(Math.max(0, k | 0)); },
    },
    warmMaterials,
    get ready() { return !disposed; },
    update(dt, _t, tips = [], hands = []) {
      if (disposed) return;
      if (!started) {
        started = true;
        room?.setPortal?.(false);
        audio.update(0, 0);
        audio.play('level');
      }
      time += dt;
      age += dt;
      track();
      cutout.update();
      touch.begin(dt, tips, hands);
      // Help only after three swings without a knockout. Bring the star
      // in front of any surviving towers and keep it on the swing arc.
      if (p.swingsOnFortress - lastProgress >= 3 && p.phase !== 'out' && p.z > -.53 && !sweet && won < 0) {
        const remaining = Math.exp(-11 * dt);
        target.x *= remaining;
        target.z = -.75 + (target.z + .75) * remaining;
        target.y = flightY(p, target.z, target.x);
      }
      simulate(Math.min(.08, dt));
      protect(p, eye);
      mood.update(dt);
      audio.update(dt, 0, Math.hypot(p.vx, p.vz), rig.chain.slack);
      root.updateWorldMatrix(true, false);
      glass.copy(root.matrixWorld).invert();
      marks.begin(dt);
      fx.dust.clear();
      rig.update(dt, time, fx.shackle);
      draw(scene.blocks, times, age, time, 0);
      fragments.draw(dt);
      badge.draw(target, time, !sweet && won < 0 && age >= .09, badgeScale);
      cast.update(dt, time, p, scene, tips, hands, root.position.z);
      cast.shadows(marks);
      marks.flush();
      if (won < 0 && !cast.state.standing) finish();
      plaque.draw(n, earned, record.total);
      plaque.update(dt, time, audio);
      fx.update(dt, time, p, scene, mood.night, info.boss ? won : -1);
      if (won >= 0 && (won += dt) > (info.boss ? 3 : 1.85) && p.z > -RADIUS) begin(n + 1);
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
}
