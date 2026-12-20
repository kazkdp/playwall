import { Vector3 } from 'three';
import { contact, advance } from './touch.js';
import { collapse, FIZZ } from './collapse.js';
import { HOME, RADIUS, flightY, protect, spin } from './pendulum.js';
import { disposeArt } from './art.js';
import { album } from './album.js';
import { trail } from './trail.js';
import { BITES, bite, partyBite } from './bites.js';
import { button, crumbs } from './smash.js';
import { jellies } from './cast.js';
import { mechanism } from './tricks.js';
import { board } from './board.js';
import { feats } from './feats.js';
import { progress } from './progress.js';

export function playground({ PW, PH, storage, root, room, p, eye, track, floor, glass, cutout, mood, audio, draw, marks, fx, rig }) {
  const half = PW * .475, record = progress(storage, 'playwall.timber.touch.v1');
  // Start returning players on the first new layout without resetting
  // their level counter or reassigning any previously earned stars.
  const start = record.data.tourStart ?? Math.max(0, record.data.level - 1);
  record.data.tourStart = start;
  const plaque = board(root, PW, PH, mood, glass, floor, eye, p);
  const badge = button(root, mood, glass), fragments = crumbs(root, mood, glass, floor, half);
  const cast = jellies(root, { PW, floor, glass, mood, audio, fx, emit: jellyEvent, touchOnly: true });
  const prev = new Vector3(), target = new Vector3();
  let time = 0, age = 0, won = -1, earned = 0, sweet = false;
  let feat;
  let lesson, hintEnd;
  let assisted, assistX, assistZ, checked, lane, scoringSwing;
  let n, info, scene, times, trick, pin, lastProgress, disposed = false, started = false;
  const touch = contact(root.position.z, power => {
    audio.play('tap');
    rig.slack(.003 + .002 * power);
    rig.tick(2);
    p.flash = .16 + Math.min(.35, power * .11);
  });
  // Precompute both laps and their support graphs off the hot path.
  function prepare(design) {
    const graph = collapse(design.blocks, half, floor, event);
    const drops = graph.blocks.map(b => .09 + .29 * (b.y - floor) + .045 * (-b.z - .8));
    return { design, graph, drops, feat: feats(design, graph.blocks, p), trick: mechanism(design, graph, cue) };
  }
  const stages = Array.from({length: BITES*2}, (_,i) => prepare(bite(i,PW,floor)));
  const bonus = Array.from({length: 6}, (_,i) => prepare(partyBite(i%3,i>=3,PW,floor)));
  const log = album(record, start, stages);
  const signs = trail(root, PW, Math.min(PH*.5-.068, p.restY+.52), log, stages);
  const empty = [], warmMaterials = [cutout.material];
  root.traverse(o => {
    if (o.material && !warmMaterials.includes(o.material)) warmMaterials.push(o.material);
  });

  // Open Party with the four chain reactions, then alternate remixes and towers.
  // They use the same prebuilt graphs, but never write to the story album.
  const party = [];
  for (const offset of [0, BITES]) {
    const side = offset ? 3 : 0;
    party.push(...stages.slice(offset+10, offset+14),
      bonus[side], stages[offset+4], bonus[side+1], stages[offset+5],
      bonus[side+2], ...stages.slice(offset+6, offset+10), stages[offset+BITES-1]);
  }
  let mode = 'tour', fresh = 0, rescued = 0;
  function begin(index) {
    n = index;
    const stage = mode === 'party' ? party[n % party.length] : stages[Math.max(0, n - start) % stages.length];
    fresh = 0;
    info = stage.design; scene = stage.graph; times = stage.drops;
    pin = scene.blocks[info.pin];
    lesson = n - start === 0 ? 1 : n - start === 1 ? 2 : 0;
    if (mode !== 'tour' || record.data.lessons & lesson) lesson = 0;
    hintEnd = 0;
    hideHint();
    assisted = null;
    checked = lane = lastProgress = scoringSwing = 0;
    feat = stage.feat; feat.reset();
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
    fragments.reset();
    draw.reset();
    plaque.hide();
    if (started) audio.play('level');
  }
  function load(next, index) {
    mode = next;
    rescued = 0;
    signs.reset(mode === 'party');
    p.phase = 'rest';
    p.z = HOME; p.x = p.vx = p.vz = p.spinRate = 0; p.y = p.restY;
    p.hit = p.struckBack = false;
    p.impactCooldown = 0;
    protect(p, eye);
    touch.begin(0,empty,empty);
    begin(index);
  }

  function choose(id) {
    audio.play('nudge');
    const saved = record.data.level;
    if (id === 'map') {
      if (hintEnd) lesson = 0;
      signs.toggle((saved - start) % BITES);
    } else if (id === 'party') {
      if (mode === 'party') load('tour', saved);
      else load('party', 0);
    } else {
      // The highlighted stop continues the current lap, including mirrors.
      const k = saved - (saved - start) % BITES + id;
      load(k === saved ? 'tour' : 'replay', k);
    }
  }
  begin(record.data.level);
  rig.update(0, time, fx.shackle);

  function hideHint() {
    badge.hide();
    target.set(0, 0, 0);
  }

  // One short hint on a reachable, intact support in each introduction.
  function updateHint() {
    if (!lesson || p.phase !== 'rest' || !cast.state.perched) return hideHint();
    const support = lesson === 1 ? scene.blocks[3] : pin;
    if (!support || support.awake || support.delay || !(support.z + support.hz < -.55)) return hideHint();
    if (!hintEnd && (age > 4 || checked > lastProgress)) {
      hintEnd = age + 2.4;
      record.data.lessons |= lesson;
      record.save();
    }
    if (age >= hintEnd) return hideHint();
    target.set(support.x, 0, support.z + support.hz);
    target.y = flightY(p, target.z, target.x);
    badge.draw(target, time, support.hx);
  }

  function jellyEvent(type, _j, spill) {
    if (type === 'free') { feat.free(_j); progressMade(); }
    if (type === 'out') {
      if (mode === 'party') rescued++;
      audio.play('rescue', info.crew.length - cast.state.standing - 1);
      fx.ring(spill, .28, 0xff5fa8);
    } else if (type === 'splat') audio.play('glass');
  }

  function progressMade() {
    lastProgress = p.swingsOnFortress;
    assisted = null;
    if (lesson) {
      record.data.lessons |= lesson;
      record.save();
      lesson = 0;
    }
  }

  function success(b) {
    sweet = true;
    p.flash = .6;
    fx.burst(b, 16, 1.15, 0xffd54a);
    fx.ring(b, .31, 0xffda31);
    audio.play('sweet');
  }

  function event(type, b, value) {
    feat.event(type, b, value);
    if (type === 'transfer') {
      fx.ring(b, .2, 0xffcf45);
      if (feat.done && (info.trick?.type === 'wave' || info.trick?.action === 'fireworks')) success(b);
      else audio.play('transfer');
      return;
    }
    if (type === 'wake') {
      if (b.supports.length || b === pin || b.kind !== 'slab') progressMade();
      if (info.boss && b === pin && value) {
        scene.cascade(b);
        success(b);
      }
      draw.kick(b, time);
      if (!b.crisp || !value) fx.crumble(b, false);
    } else if (type === 'break') {
      fragments.split(b, value ? draw.crush(b, time) : 0);
      fx.crumble(b, true, value);
      if (b.y > floor-.05) audio.crack(b, value, b.x/half);
    } else {
      if (type === 'clatter') draw.kick(b, time);
      if (type === 'pop') { rig.recoil(); cast.blast(b, FIZZ); }
      if (type === 'gong') cast.blast(b, .7);
      // The same crisp landing emits both clatter and break.
      if (type !== 'clatter' || !b.crisp) audio.play(type, value, b.kind);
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
    if (primary) cast.react(p);
    fx.event('impact', p, speed, primary);
    audio.play('impact', speed, primary);
    rig.recoil(sweet);
  }

  function cue(type, b) {
    feat.cue(type);
    if (type === 'smash') success(b);
    if (type === 'launch') audio.play('boing', 1);
    if (type === 'catch') audio.play('sweet');
    if ((type === 'roll' && pin) || (type === 'tip' && pin?.awake)) success(b);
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
    if (misses === 2) {
      cast.wobble(assisted);
      assisted = null;
      audio.play('giggle');
      return;
    }
    const fraction = misses === 3 ? .74 : 1;
    if (info.trick?.type === 'roll' && !pin.awake) {
      // Keep the can below the end of the loaded chute. Move the peg
      // into reach with the complete assembly, never the can alone.
      assisted = pin;
    }
    if (info.trick?.type === 'bridgeDrop') {
      // The outside foot, not the overhanging dessert, supports each span.
      for (const leaf of info.trick.leaves) {
        if (assisted.id === leaf.seat) assisted = scene.blocks[leaf.foot];
      }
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
    cast.wobble(assisted);
    audio.play('boing', 1);
  }

  function movesWithHelp(b) {
    if (assisted === pin) return info.boss ? b === pin : b.section !== 4;
    if (info.trick?.action === 'pop' && b.section === 3) return assisted.section === -1;
    return b.section === assisted.section;
  }

  function help(dt) {
    if (won >= 0 || p.phase === 'out' || p.z <= -.32) return;
    if (checked !== p.swingsOnFortress) {
      checked = p.swingsOnFortress;
      const misses = checked - lastProgress;
      if (misses >= 2) offerSupport(misses);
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
    earned = 1 + Number(scoringSwing <= info.par) + Number(feat.done);
    if (mode !== 'party') fresh = log.clear(n, info, scoringSwing, feat.done, mode === 'tour');
    cast.celebrate();
    plaque.win(earned);
    fx.celebrate(earned === 3);
    audio.play(info.boss ? 'finale' : scoringSwing <= 1 ? 'oneshot' : 'clear');
  }

  return {
    state: {
      ball: p, floor, chain: rig.chain, cast: cast.state, target,
      get mapOpen() { return signs.open; },
      get mode() { return mode; },
      get rescued() { return rescued; },
      get friends() { return log.friends; },
      get trick() { return feat.done; },
      get hint() { return badge.visible; },
      get level() { return n; },
      get name() { return info.name; },
      get stars() { return earned; },
      get won() { return won >= 0; },
      get sweet() { return sweet; },
      get standing() { return cast.state.standing; },
      get blocks() { return scene.blocks; },
      get fallen() { return scene.fallen; },
      get rebuilding() { return age < .41; },
      play(k) { load('tour',Math.max(0, k | 0)); },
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
      track();
      cutout.update();
      const action = signs.update(dt, tips, p.phase === 'rest' && won < 0);
      if (action !== null) choose(action);
      if (action !== null || signs.open) {
        hideHint();
        touch.begin(0, empty, empty);
        protect(p,eye);
        rig.update(dt,time,fx.shackle);
        audio.update(dt,0);
        return;
      }
      time += dt;
      age += dt;
      touch.begin(dt, tips, hands);
      help(dt);
      const wasReturning = p.phase === 'return';
      simulate(Math.min(.08, dt));
      if (wasReturning && p.phase === 'rest') audio.play('dock', .56);
      protect(p, eye);
      mood.update(dt);
      audio.update(dt, 0, Math.hypot(p.vx, p.vz), rig.chain.slack);
      root.updateWorldMatrix(true, false);
      glass.copy(root.matrixWorld).invert();
      marks.begin(dt);
      fx.dust.clear();
      rig.update(dt, time, fx.shackle);
      draw(scene.blocks, times, age, time, 0);
      fragments.draw(dt, time, marks);
      cast.update(dt, time, p, scene, tips, hands, root.position.z);
      updateHint();
      cast.shadows(marks);
      marks.flush();
      // A second touch during the last jelly's glass slide must not cost
      // a star. In touch mode a jelly can never re-perch.
      if (!scoringSwing && !cast.state.perched) scoringSwing = p.swingsOnFortress;
      if (won < 0 && !cast.state.standing) finish();
      plaque.draw(mode === 'party' ? n : info.index, earned, mode === 'party' ? rescued : log.total,
        info.name, info.par, scoringSwing || p.swingsOnFortress, cast.state.standing, fresh, mode);
      plaque.update(dt, time, audio);
      fx.update(dt, time, p, scene, mood.night, info.boss ? won : -1);
      if (won >= 0 && (won += dt) > (info.boss ? 3 : 1.85) && p.z > -RADIUS) {
        if (mode === 'replay') load('tour', record.data.level);
        else begin(n+1);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      record.flush();
      cutout.dispose();
      audio.dispose();
      signs.dispose();
      plaque.dispose();
      disposeArt(root);
    },
  };
}
