import { Vector3 } from 'three';
import { contact, advance } from './touch.js';
import { collapse, FIZZ } from './collapse.js';
import { RADIUS, flightY, protect, spin } from './pendulum.js';
import { disposeArt } from './art.js';
import { BITES, bite } from './bites.js';
import { button, crumbs } from './smash.js';
import { jellies } from './cast.js';
import { mechanism } from './tricks.js';
import { board } from './board.js';
import { stars } from './levels.js';
import { progress } from './progress.js';

export function playground({ PW, PH, storage, root, room, p, eye, track, floor, glass, cutout, mood, audio, draw, marks, fx, rig }) {
  const half = PW * .475, record = progress(storage, 'playwall.timber.touch.v1');
  // Start returning players on the first new layout without resetting
  // their level counter or reassigning any previously earned stars.
  const start = record.data.tourStart ?? Math.max(0, record.data.level - 1);
  record.data.tourStart = start;
  const badgeScale = Math.min(1, PW / .95);
  const plaque = board(root, PW, PH, mood, glass);
  const badge = button(root, mood, glass), fragments = crumbs(root, mood, glass, floor, half);
  const cast = jellies(root, { PW, floor, glass, mood, audio, fx, emit: jellyEvent, touchOnly: true });
  const prev = new Vector3(), target = new Vector3();
  let time = 0, age = 0, won = -1, earned = 0, crack = 0, sweet = false;
  let assisted, assistX, assistZ, checked, lane, scoringSwing;
  let n, info, scene, times, trick, pin, lastProgress, disposed = false, started = false;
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
    return { design, graph, drops, trick: mechanism(design, graph, cue) };
  });
  function begin(index) {
    n = index;
    const stage = stages[Math.max(0, n - start) % stages.length];
    info = stage.design; scene = stage.graph; times = stage.drops;
    pin = scene.blocks[info.pin];
    target.set(0, 0, 0);
    assisted = null;
    checked = lane = lastProgress = scoringSwing = 0;
    trick = stage.trick;
    age = earned = 0;
    sweet = false; won = -1;
    // A volley can already be travelling out as the next layout appears.
    p.swingsOnFortress = p.phase === 'out' ? 1 : 0;
    scene.reset();
    trick?.reset();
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
      lastProgress = p.swingsOnFortress;
      if (b === pin && value) {
        sweet = true;
        p.flash = .6;
        fx.burst(b, 16, 1.15, 0xffd54a);
        fx.ring(b, .31, 0xffda31);
        audio.play('sweet');
        if (info.boss) scene.cascade(b);
      }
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

  function cue(type, b) {
    if (type === 'tip') {
      audio.play('gasp');
      cast.wobble();
    } else if (type === 'stop') {
      audio.play('clatter', 2.6);
      fx.burst(b, 7, .49, 0xffdb72);
    } else if (type === 'roll') {
      audio.play('roll');
      cast.wobble();
    } else if (type === 'juice') {
      fx.burst(b, 19, 1.04, 0xffaf17);
      fx.ring(b, .21, 0xffcd45);
    }
  }

  // A stalled player still needs to hit something. Slide one surviving
  // structure, with its rider, into the lane they actually used.
  function offerSupport(misses) {
    let best = Infinity;
    assisted = null;
    const heroes = cast.state.heroes;
    for (let i = 0; i < heroes.length; i++) {
      const j = heroes[i];
      if (!j.active || j.out || j.mode !== 'perch') continue;
      const distance = Math.abs(j.x - lane);
      if (distance >= best) continue;
      best = distance;
      assisted = j.perch;
    }
    if (!assisted) return;
    const fraction = misses === 1 ? .69 : 1;
    if (info.trick?.type === 'roll' && !pin.awake) {
      // Keep the can below the end of the loaded chute. Move the peg
      // into reach with the complete assembly, never the can alone.
      assisted = pin;
    }
    if (info.boss && !pin.awake) {
      // This prop slides under the joint. Both towers stay put.
      assisted = pin;
      assistX = -pin.x * fraction;
      assistZ = 0;
    } else {
      assistX = (lane * .75 - assisted.x) * fraction;
      assistZ = Math.max(0, -1.12 - assisted.z) * fraction;
      // Keep supporting feet on the counter even on the smallest wall.
      for (let i = 0; i < scene.blocks.length; i++) {
        const b = scene.blocks[i];
        if (b.awake || b.y - b.hy > floor + .001 || !movesWithHelp(b)) continue;
        assistX = Math.max(-half + b.hx - b.x, Math.min(half - b.hx - b.x, assistX));
        assistZ = Math.min(assistZ, -.55 - b.hz - b.z);
      }
    }
    cast.wobble();
    audio.play(misses === 1 ? 'giggle' : 'boing', 1);
  }

  function movesWithHelp(b) {
    if (assisted === pin) return info.boss ? b === pin : true;
    return b.section === assisted.section;
  }

  function help(dt) {
    if (won >= 0 || p.phase === 'out' || p.z <= -.52) return;
    if (checked !== p.swingsOnFortress) {
      checked = p.swingsOnFortress;
      if (checked > lastProgress) offerSupport(checked - lastProgress);
    }
    if (!assisted || assisted.awake) return;
    const fraction = 1 - Math.exp(-10 * dt);
    for (let i = 0; i < scene.blocks.length; i++) {
      const b = scene.blocks[i];
      if (!b.awake && movesWithHelp(b)) {
        b.x += fraction * assistX;
        b.z += fraction * assistZ;
      }
    }
    assistX *= 1 - fraction;
    assistZ *= 1 - fraction;
    if (Math.abs(assistX) + Math.abs(assistZ) < .001) assisted = null;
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
        if (!returning && prev.z > -1.12) lane = p.x;
        const food = scene.sweep(prev, p, RADIUS, vx, vz) & 1;
        const jelly = cast.collide(prev, p);
        if (food || jelly) strike(vx, vz, returning);
      }
      scene.step(h);
      trick?.step(h);
    }
  }

  function finish() {
    won = 0;
    earned = stars(scoringSwing, info.par);
    record.finish(n, earned);
    plaque.win(earned);
    fx.celebrate(earned === 3);
    audio.play(info.boss ? 'finale' : scoringSwing <= 1 ? 'oneshot' : 'clear');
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
      help(dt);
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
      if (pin && !pin.awake) {
        target.set(pin.x, 0, pin.z + pin.hz);
        target.y = flightY(p, target.z, target.x);
      }
      badge.draw(target, time, pin && !pin.awake && won < 0 && age >= times[pin.id], badgeScale);
      cast.update(dt, time, p, scene, tips, hands, root.position.z);
      cast.shadows(marks);
      marks.flush();
      // A second touch during the last jelly's glass slide must not cost
      // a star. In touch mode a jelly can never re-perch.
      if (!scoringSwing && !cast.state.perched) scoringSwing = p.swingsOnFortress;
      if (won < 0 && !cast.state.standing) finish();
      plaque.draw(n, earned, record.total, info.name, info.par, scoringSwing || p.swingsOnFortress, cast.state.standing);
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
