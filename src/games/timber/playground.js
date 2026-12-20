import { Vector3 } from 'three';
import { contact, advance } from './touch.js';
import { collapse, FIZZ } from './collapse.js';
import { HOME, RADIUS, flightY, protect, spin } from './pendulum.js';
import { disposeArt } from './art.js';
import { album } from './album.js';
import { cup } from './cup.js';
import { menu } from './menu.js';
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
  const badgeScale = Math.min(1, PW / .95);
  const plaque = board(root, PW, PH, mood, glass);
  const badge = button(root, mood, glass), fragments = crumbs(root, mood, glass, floor, half);
  const cast = jellies(root, { PW, floor, glass, mood, audio, fx, emit: jellyEvent, touchOnly: true });
  const prev = new Vector3(), target = new Vector3();
  let time = 0, age = 0, won = -1, earned = 0, crack = 0, sweet = false;
  let feat;
  let lesson, hintEnd, hintOn;
  let assisted, assistX, assistZ, checked, lane, scoringSwing;
  let n, info, scene, times, trick, pin, lastProgress, disposed = false, started = false;
  const touch = contact(root.position.z, power => {
    audio.play(power > 1 ? 'clang' : 'nudge');
    rig.slack(.003 + .002 * power);
    rig.tick(2);
    p.flash = .16 + Math.min(.35, power * .11);
  });
  const book = menu(root, PW, p, choose);
  const warmMaterials = [cutout.material];
  root.traverse(o => {
    if (o.material && !warmMaterials.includes(o.material)) warmMaterials.push(o.material);
  });

  // Precompute both laps and their support graphs off the hot path.
  function prepare(design) {
    const graph = collapse(design.blocks, half, floor, event);
    const drops = graph.blocks.map(b => .09 + .29 * (b.y - floor) + .045 * (-b.z - .8));
    return { design, graph, drops, feat: feats(design, graph.blocks, p), trick: mechanism(design, graph, cue) };
  }
  const stages = Array.from({length: BITES*2}, (_,i) => prepare(bite(i,PW,floor)));
  const bonus = Array.from({length: 6}, (_,i) => prepare(partyBite(i%3,i>=3,PW,floor)));
  const log = album(record, start, stages), run = cup(record);
  const model = { album:log, stages, cup:run, index:0, mode:'tour' };
  const empty = [], demoPalm = { x:0, y:p.restY, z:0 }, demoHands = [{ id:'right', hand:true, shape:{palm:demoPalm} }];
  // Reproduce a short, gentle stroke at a fixed sample rate so a
  // demonstration does not depend on headset refresh or frame pacing.
  const span = Math.min(PW,1.48);
  const demoStroke = [0, .055 + .17*span, 0, 0, .08 + .14*span,
    -.06 - .224*span, -.2, .1 + .155*span, 0, 0, .16 + .07*span];
  let demoFrame = 0;
  let challenge = false, outcome = '', settle = 0, label = '', fresh = 0;
  function begin(index) {
    n = index;
    const mode = model.mode;
    challenge = mode === 'family' || mode === 'daily' || mode === 'bonus';
    const stage = challenge ? bonus[run.order[run.round]] : stages[Math.max(0, n - start) % stages.length];
    outcome = ''; settle = fresh = 0;
    info = stage.design; scene = stage.graph; times = stage.drops;
    model.index = info.index;
    label = mode === 'demo' ? 'Demo • ' + info.name : challenge ?
      (mode === 'family' ? 'P'+(run.player+1)+'  ' : '') + info.name : info.name;
    pin = scene.blocks[info.pin];
    lesson = n - start === 0 ? 1 : n - start === 1 ? 2 : 0;
    if (mode !== 'tour' || record.data.lessons & lesson) lesson = 0;
    hintEnd = 0;
    hintOn = false;
    target.set(0, 0, 0);
    assisted = null;
    checked = lane = lastProgress = scoringSwing = 0;
    feat = stage.feat; feat.reset();
    trick = stage.trick;
    age = earned = demoFrame = 0;
    sweet = false; won = -1;
    // A volley can already be travelling out as the next layout appears.
    p.swingsOnFortress = p.phase === 'out' ? 1 : 0;
    scene.reset();
    trick?.reset();
    cast.setup(info.crew, scene.blocks, .14);
    mood.set(info.mood);
    fx.reset();
    fragments.reset();
    plaque.hide();
    if (started) audio.play('level');
  }
  function load(mode, index) {
    welcome = false;
    model.mode = mode;
    p.phase = 'rest';
    p.z = HOME; p.x = p.vx = p.vz = p.spinRate = 0; p.y = p.restY;
    p.hit = p.struckBack = false;
    p.impactCooldown = 0;
    protect(p, eye);
    touch.begin(0,empty,empty);
    book.show('');
    begin(index);
  }

  function resume() { load('tour', record.data.level); }

  function choose(id) {
    audio.play('nudge');
    switch (id) {
      case 'prev': case 'next':
        model.index = (model.index + log.unlocked + (id === 'prev' ? -1 : 1)) % log.unlocked;
        book.show('levels',model);
        break;
      case 'retry': load(won >= 0 ? 'replay' : model.mode,n); break;
      case 'demo': load('demo',start+model.index); break;
      case 'play': {
        const k = start + model.index;
        load(k === record.data.level ? 'tour' : 'replay', k);
        break;
      }
      case 'bonus': case 'family': case 'daily':
        run.start(id);
        load(id,0);
        break;
      case 'ready': load('family',0); break;
      case 'back':
        if (model.mode !== 'tour' || (info.boss && won >= 0)) resume();
        else book.show('');
        break;
      case 'resume':
        if (book.page === 'friends') book.show('levels',model);
        else resume();
        break;
      default: book.show(id,model);
    }
  }
  begin(record.data.level);
  let welcome = log.complete && (n-start)%BITES === 0;


  function jellyEvent(type, _j, spill) {
    if (type === 'free') { feat.free(_j); progressMade(); }
    if (type === 'out') {
      audio.play('boing', 2);
      fx.ring(spill, .28, 0xff5fa8);
    } else if (type === 'splat') audio.play('gasp');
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
      audio.play('sweet');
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
    feat.cue(type);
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
    if (challenge) {
      const saved = info.crew.length - cast.state.standing;
      if (cast.state.standing) earned = 0;
      outcome = run.finish(saved, feat.done, scoringSwing);
    } else if (model.mode !== 'demo') {
      fresh = log.clear(n,info,scoringSwing,feat.done,model.mode === 'tour');
    }
    if (!earned) { audio.play('giggle'); return; }
    cast.celebrate();
    plaque.win(earned);
    fx.celebrate(earned === 3);
    audio.play(info.boss ? 'finale' : scoringSwing <= 1 ? 'oneshot' : 'clear');
  }

  return {
    state: {
      ball: p, floor, chain: rig.chain, cast: cast.state, target,
      get page() { return book.page; },
      get mode() { return model.mode; },
      get friends() { return log.friends; },
      get trick() { return feat.done; },
      get hint() { return hintOn; },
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
      const demo = model.mode === 'demo';
      if (book.update(dt, tips, !challenge && !demo && p.swingsOnFortress > 0) || book.page) {
        touch.begin(0, empty, empty);
        protect(p,eye);
        rig.update(dt,time,fx.shackle);
        audio.update(dt,0);
        return;
      }
      time += dt;
      age += dt;
      if (demo) {
        const end = Math.floor(age*90);
        demoFrame = Math.max(demoFrame, end - 8);
        while (demoFrame < end) {
          const t = (demoFrame++ - 72)/90;
          demoPalm.z = .52 - .6*t + root.position.z;
          demoPalm.x = (t-.125)*demoStroke[info.index];
          touch.begin(1/90,empty,t >= 0 && t < .38 ? demoHands : empty);
          simulate(1/90);
        }
      } else {
        if (challenge && p.swingsOnFortress >= 3) touch.begin(dt,empty,empty);
        else touch.begin(dt, tips, hands);
        help(dt);
        simulate(Math.min(.08, dt));
      }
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
      // One short hint, attached to a useful, still intact support.
      const support = lesson === 1 ? scene.blocks[3] : pin;
      if (lesson && !hintEnd && (age > 4 || checked > lastProgress) && p.phase === 'rest') {
        hintEnd = age + 2.4;
        record.data.lessons |= lesson;
        record.save();
      }
      hintOn = !!lesson && hintEnd > age && !support.awake && !support.delay && cast.state.perched;
      if (hintOn) {
        target.set(support.x, 0, support.z + support.hz);
        target.y = flightY(p, target.z, target.x);
      } else target.set(0, 0, 0);
      badge.draw(target, time, hintOn, badgeScale);
      cast.update(dt, time, p, scene, tips, hands, root.position.z);
      cast.shadows(marks);
      marks.flush();
      // A second touch during the last jelly's glass slide must not cost
      // a star. In touch mode a jelly can never re-perch.
      if (!scoringSwing && !cast.state.perched) scoringSwing = p.swingsOnFortress;
      if (demo && age >= 4.4) {
        load(n === record.data.level ? 'tour' : 'replay',n);
        return;
      }
      if (won < 0 && !cast.state.standing) finish();
      if (challenge && won < 0 && p.swingsOnFortress >= 3 && p.phase === 'rest') {
        settle += dt;
        let inFlight = false;
        for (let i = 0; i < cast.state.heroes.length; i++) {
          const j = cast.state.heroes[i];
          if (j.active && !j.out && !j.perch) inFlight = true;
        }
        if (!inFlight && settle >= 1.6) { scoringSwing = 3; finish(); }
      }
      plaque.draw(n, earned, record.total, label, challenge ? 3 : info.par, scoringSwing || p.swingsOnFortress,
        cast.state.standing, fresh, challenge);
      plaque.update(dt, time, audio);
      fx.update(dt, time, p, scene, mood.night, info.boss ? won : -1);
      if (welcome) { welcome = false; book.show('party',model); }
      if (!demo && won >= 0 && (won += dt) > (info.boss ? 3 : 1.85) && p.z > -RADIUS) {
        if (challenge) {
          if (outcome === 'next') load(model.mode,run.round);
          else book.show(outcome,model);
        } else if (model.mode === 'replay') book.show('levels',model);
        else if (info.boss) { n++; book.show('party',model); }
        else begin(n+1);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      record.flush();
      cutout.dispose();
      audio.dispose();
      book.dispose();
      plaque.dispose();
      disposeArt(root);
    },
  };
}
