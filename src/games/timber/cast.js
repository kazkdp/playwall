import * as T from 'three';
import { createJellies, createPip, roomHalf } from './jellies/index.js';
import { tops } from './jellies/play.js';
import { gloss, pool, PAT } from './art.js';
import { RADIUS } from './pendulum.js';
import { BACK, FRONT } from './stage.js';

// TOPPLE -> FEAST -> KAIJU -> CHUNK-POP. Three heroes, a fixed pool of six
// mini Pips and one room-space hitchhiker are built once; nothing is
// allocated after create().
// Heroes start at HATCH so they read from across the room; minis pop out TINY.
export const TINY = .15, HATCH = .26, KAIJU = 1.6, POP_SIZE = .55, MINIS = 6, MINI_CAP = .9;
// Jellies smaller than DODGE scurry out of the ball's lane; a Kaiju is too
// fat to dodge, which is when the chunk-pop smash lands.
export const DODGE = .8;
export const JELLY_HITSTOP = .045, RAISIN = .12, MELT = 2;
const MINI_TOP = .82 * .444, MINI_R = .417 * .444;
const LIMB_COLORS = [[.746, .36, 1], [.01, .938, .964], [1, .546, .068]];
const GOO = [0xb45cff, 0x2ff5d6, 0xff8a1a, 0xff8a1a];
const RED = new T.Vector3(1, .12, .04), SOUR = new T.Vector3(1, .95, .1);
const EMPTY = Object.freeze([]), HOT = new T.Color(1, .1, .05);

function body(kind, hero, id) {
  return {
    id, kind, hero, active: hero, x: 0, y: 0, z: -2, vx: 0, vy: 0, vz: 0,
    size: TINY, target: TINY, grow: 0, heading: 0, mode: 'idle', timer: 0, idle: 0,
    food: null, gulp: 0, cool: 0, press: 0, surprise: 0, cheeks: 0, rainbow: 0, glow: 0,
    bloat: 0, melt: 0, pokeX: 0, pokeY: 0, front: 0, splatY: 0, age: 0, eaten: 0, burped: false,
    level: 0, chase: 0, think: id * .07, step: 0, voice: 0, sour: 0, dodging: false, popCool: 0,
  };
}

export function jellies(root, { PW, floor, glass, mood, audio, fx, emit }) {
  const half = PW * .475;
  const trio = createJellies({ s: 1 });
  const holders = [], heroes = [], all = [], minis = [];
  const limbs = [], limbColor = new T.Color();
  function harvest(owner, rootObj, color, keep) {
    rootObj.traverse(o => {
      if (!o.isMesh) return;
      // Only unit spheres can join the instanced limb pool. Anything else
      // (Bumbo's star badge) keeps its own mesh; drawing it as a unit sphere
      // turned a 4 cm badge into a 30 cm yellow ball.
      if (o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius === 1) {
        o.visible = false;
        const candy = !!o.material.uniforms && 'kind' in o.material.uniforms;
        const c = candy ? color : [1, .26, .12];
        limbs.push({ owner, mesh: o, color: new T.Color().setRGB(c[0], c[1], c[2], T.SRGBColorSpace) });
      } else keep?.(o);
    });
  }
  for (let i = 0; i < 3; i++) {
    const holder = new T.Group(), group = trio.groups[i];
    holder.name = group.name;
    holder.add(group);
    group.position.x = -(i - 1);
    root.add(holder);
    holders.push(holder);
    const j = body(i, true, i);
    // Lined up across the front of the counter, in plain sight.
    // Off the chain's sight line, so the docked ball never hides one.
    j.x = [-.7, .3, .72][i] * half;
    j.z = [-1.02, -1.2, -.98][i];
    j.size = j.target = HATCH;
    j.mat = null;
    harvest(j, group, LIMB_COLORS[i], o => {
      if (o.geometry.type === 'LatheGeometry' && o.material.uniforms?.faceOn?.value === 1) j.mat = o.material;
    });
    j.base = j.mat.uniforms.base.value.clone();
    j.node = holder;
    heroes.push(j);
    all.push(j);
  }
  const hat = trio.groups[0].children.find(o => o !== trio.groups[0].children[0] && !o.isMesh);
  const opts = [];
  for (let i = 0; i < MINIS; i++) {
    const pip = createPip({ small: true });
    pip.root.name = 'MiniPip';
    pip.root.visible = false;
    root.add(pip.root);
    const j = body(3, false, 3 + i);
    j.pip = pip;
    j.mat = pip.root.children[0].children[0].material;
    j.base = j.mat.uniforms.base.value.clone();
    j.node = pip.root;
    harvest(j, pip.root, LIMB_COLORS[2]);
    opts.push({ pull: new T.Vector3(), press: 0, turn: 0, lean: 0, run: false, hug: false, smile: 0, gaze: 0 });
    minis.push(j);
    all.push(j);
  }
  // The hitchhiker rides the ball through the glass: a recessed half under
  // the portal stencil and an unstenciled room half, both clipped at z = 0.
  const rider = createPip({ small: true });
  rider.root.name = 'Hitchhiker';
  rider.root.visible = false;
  root.add(rider.root);
  const riderBody = rider.root.children[0].children[0];
  riderBody.material.uniforms.uGlass.value = glass;
  const riderNear = new T.Mesh(riderBody.geometry, roomHalf(riderBody.material));
  riderNear.name = 'HitchhikerRoom';
  riderBody.add(riderNear);
  const hitch = body(4, false, 9);
  hitch.pip = rider; hitch.mat = riderBody.material; hitch.node = rider.root;
  hitch.base = hitch.mat.uniforms.base.value.clone();
  hitch.size = .13;
  const riderLimbs = [];
  rider.root.traverse(o => {
    if (o.isMesh && o.geometry.type === 'SphereGeometry') { o.visible = false; riderLimbs.push(o); }
  });
  const riderOpts = { pull: new T.Vector3(), press: 0, turn: 0, lean: 0, run: false, hug: true, smile: 0, gaze: 0 };

  const sphere = new T.SphereGeometry(1, 14, 10);
  const recessedLimbs = pool(root, sphere, gloss(mood, glass, { vertexColors: false }), 48);
  const roomLimbs = pool(root, sphere.clone(), gloss(mood, glass, { recessed: false, clipSide: 'near', vertexColors: false }), 8);
  const riderFar = pool(root, sphere.clone(), gloss(mood, glass, { clipSide: 'far', vertexColors: false }), 8);
  recessedLimbs.mesh.name = 'JellyLimbs';
  roomLimbs.mesh.name = 'HitchhikerLimbs';
  riderFar.mesh.name = 'HitchhikerLimbsRecessed';
  const riderColor = new T.Color().setRGB(1, .546, .068, T.SRGBColorSpace);

  // Persistent ensemble input: pressed contacts and cues.
  const hits = [0, 1, 2].map(() => ({ depth: 0, dx: 0, y: .5, z: .3, down: false, points: EMPTY,
    grips: EMPTY, cheeks: false, tuft: false }));
  const pressed = [null, null, null];
  const cue = { focus: -1, surprise: -1, squash: -1, jump: -1, dance: false, cheer: 0, rainbow: 0, hatArc: 0 };
  const input = { pressed, cue, tips: EMPTY };

  let splatCool = 0, time = 0, hatArc = 0, cheering = 0, hitchCool = 3, whee = 0, bicker = 0, totem = false;
  let captured = null, grabX = 0, grabY = 0, grabZ = 0, poke = 0, eatenTotal = 0, pops = 0, splats = 0;
  const filtered = [], m4 = new T.Matrix4(), seg = { x: 0, y: 0, z: 0 }, segEnd = { x: 0, y: 0, z: 0 };
  const stats = { get eaten() { return eatenTotal; }, get pops() { return pops; }, get splats() { return splats; } };

  const scaleOf = j => j.size / (j.hero ? tops[j.kind] : MINI_TOP);
  const radiusOf = j => (j.hero ? .42 : MINI_R) * scaleOf(j);
  const heightOf = j => j.size;
  const pitch = j => (j.mode === 'raisin' ? RAISIN : j.size) * (1 + .3 * j.bloat);
  function voice(type, j) {
    if (j.voice > 0) return;
    j.voice = .18;
    audio.voice(type, pitch(j), j.kind);
  }
  function release(j) {
    if (j.food && j.food.claim === j.id) j.food.claim = -1;
    if (j.food && j.food.eat > 0 && !j.food.gone) j.food.eat = 0;
    j.food = null;
  }
  function setMode(j, mode, timer = 0) {
    if (j.mode === 'gulp' || j.mode === 'seek') release(j);
    j.mode = mode;
    j.timer = timer;
    j.idle = 0;
  }
  function counterLimits(j) {
    const r = radiusOf(j);
    j.x = Math.max(-half + r * .5, Math.min(half - r * .5, j.x));
    j.z = Math.max(BACK + r * .8, Math.min(Math.min(FRONT - .02, -r * .88 - .03), j.z));
  }
  function onCounter(j) {
    return Math.abs(j.x) < half && j.z < FRONT + .05 && j.z > BACK;
  }

  function spawnMini(x, y, z, vx, vy, vz, size) {
    let slot = null;
    for (let i = 0; i < minis.length; i++) if (!minis[i].active) { slot = minis[i]; break; }
    if (!slot) {
      // Pool full: recycle the oldest mini.
      slot = minis[0];
      for (let i = 1; i < minis.length; i++) if (minis[i].age > slot.age) slot = minis[i];
      release(slot);
    }
    const j = slot;
    j.active = true;
    j.node.visible = true;
    j.x = x; j.y = y; j.z = z; j.vx = vx; j.vy = vy; j.vz = vz;
    j.size = j.target = size; j.grow = 0; j.age = 0; j.eaten = 0;
    j.melt = j.bloat = j.glow = j.rainbow = j.cheeks = 0;
    j.surprise = 1; j.cool = .4; j.burped = false;
    setMode(j, 'fly');
    if (whee <= 0) { audio.voice('whee', size, 3); whee = .12; }
    return j;
  }

  function knock(j, p, speed) {
    const k = 1 / Math.max(.5, j.size);
    j.vx = (p.vx * .55 + (j.x - p.x) * 2) * k;
    j.vz = Math.max(-3, Math.min(splatCool > 0 ? .9 : 3.2, p.vz * .5 * k));
    j.vy = 1.1 + .35 * speed * k;
    setMode(j, 'fly');
  }

  // Wrecking ball vs jelly: dent, recoil, chunk-pop mitosis, meteor melt.
  function strike(j, p) {
    const s = scaleOf(j), speed = Math.hypot(p.vx, p.vz);
    j.cool = .5;
    j.pokeX = (p.x - j.x) / s;
    j.pokeY = Math.max(.1, (p.y - floor - j.y) / s);
    j.press = 1; j.front = 1; j.surprise = 1;
    if (j.kind === 0) hatArc = 1;
    fx.burst(p, 16, 1.1, GOO[Math.min(j.kind, 3)], PAT.jello, 1.4);
    fx.splat(j.x, j.z, .16 + .1 * Math.min(1, j.size), GOO[Math.min(j.kind, 3)]);
    if (j.rainbow > .5) emit('rainbowGoo', j);
    if (j.mode === 'blimp') {
      // The bloated soda jelly bursts like a pinata.
      j.bloat = 0;
      fx.burst(j, 40, 1.6, 0xffffff, PAT.sprinkle, 1.3);
      for (let i = 0; i < 2; i++) spawnMini(j.x, j.y + .1, j.z, (i - .5) * 2.2, 2.4, -.6, TINY);
      voice('shlork', j);
      knock(j, p, speed);
      emit('pinata', j);
      return;
    }
    if (p.meteor) {
      release(j);
      setMode(j, 'melt', MELT);
      j.melt = 1;
      voice('eep', j);
      emit('melt', j);
      return;
    }
    if (j.mode === 'totem') breakTotem();
    if (j.size > POP_SIZE && p.phase === 'out' && j.popCool <= 0) {
      pops++;
      j.popCool = 3;
      const shrink = .35 + .1 * ((pops * .618) % 1);
      j.target = j.size * (1 - shrink);
      j.size = j.target * 1.08;
      j.grow = -2;
      const n = 2 + (pops % 2);
      const r = radiusOf(j);
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        const m = spawnMini(j.x + side * r * .8, j.y + j.size * .5, j.z, side * (1.4 + .5 * i), 2 + .4 * i, .3 - .5 * i, TINY);
        if (!hitch.active && hitchCool <= 0 && i === 0 && (p.phase === 'out' || p.phase === 'return')) {
          // One mini clings to the ball and rides it into the living room.
          m.active = false;
          m.node.visible = false;
          attachHitch();
        }
      }
      fx.burst(j, 30, 1.5, GOO[Math.min(j.kind, 3)], PAT.jello, 1.8);
      voice('shlork', j);
      emit('chunkpop', j);
      if (p.vz > .3) toGlass(j, p);
      else setMode(j, 'idle');
      return;
    }
    voice('eep', j);
    if (p.vz > .3 || (p.phase === 'return' && j.z > -1.3)) toGlass(j, p);
    else knock(j, p, speed);
  }

  // Knocked toward the room: a ballistic hop that ends on the glass.
  function toGlass(j, p) {
    // The faceplant is a treat: at most one every few seconds.
    if (splatCool > 0) { knock(j, p, 1); return; }
    release(j);
    const t = .32, dist = Math.max(.2, -j.z - radiusOf(j) * .88);
    j.vx = 0; j.vy = 4.9 * t + .3; j.vz = dist / t;
    setMode(j, 'fly');
  }

  function attachHitch() {
    hitch.active = true;
    hitch.node.visible = true;
    setMode(hitch, 'ride');
    hitch.press = 0;
    hitchCool = 9;
    audio.voice('wait', .11, 4);
    emit('hitch', hitch);
  }
  function detachHitch(p, punt) {
    if (!hitch.active) return;
    hitch.active = false;
    hitch.node.visible = false;
    captured = null;
    if (punt) {
      spawnMini(hitch.x, Math.max(.05, hitch.y), Math.min(-.6, hitch.z),
        p.vx * 1.1, 1.8, Math.min(-2, p.vz * 1.15), TINY);
      emit('punt', hitch);
    }
  }

  function breakTotem() {
    if (!totem) return;
    totem = false;
    for (let i = 0; i < 3; i++) {
      const j = heroes[i];
      if (j.mode !== 'totem') continue;
      j.vx = (i - 1) * .8; j.vz = .2; j.vy = 1.2;
      setMode(j, 'fly');
    }
  }

  function edible(b) {
    return b.awake && !b.gone && b.eat === 0 && b.claim < 0 && b.settled > .2 && b.kind !== 'rotor' &&
      Math.abs(b.x) < half && b.z < FRONT && b.z > BACK && b.y < floor + .45;
  }
  function choose(j, blocks) {
    let best = null, d2 = Infinity;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!edible(b)) continue;
      const dx = b.x - j.x, dz = b.z - j.z, d = dx * dx + dz * dz;
      if (d < d2) { d2 = d; best = b; }
    }
    return best;
  }

  // A swallowed snack inflates the jelly with a springy overshoot.
  function swallow(j, b) {
    b.gone = true;
    b.eat = 1;
    j.food = null;
    j.eaten++;
    eatenTotal++;
    const cap = j.hero ? KAIJU : MINI_CAP;
    j.target = Math.min(cap, j.target * (1.17 + .5 * Math.min(.25, b.radius)) + .01);
    j.grow += 1.6;
    if (j.hero) {
      const h = hits[j.kind];
      h.depth = .35; h.down = true; h.dx = 0; h.y = tops[j.kind];
      pressed[j.kind] = h;
      j.press = .12;
    } else j.press = .5;
    voice(j.target > 1 && !j.burped ? 'burp' : 'gulp', j);
    if (j.target > 1) j.burped = true;
    emit('eat', j, b);
    const food = b.food;
    if (food === 'chili') { setMode(j, 'rocket', 2.4); const a = j.id * 2.1 + time; j.vx = 2.2 * Math.sin(a); j.vz = 2.2 * Math.cos(a); voice('eep', j); }
    else if (food === 'soda') { setMode(j, 'blimp', 5); }
    else if (food === 'lemon') { setMode(j, 'raisin', 3); j.vx = 2.8; j.vz = -2.2; j.sour = 1; voice('sour', j); }
    else if (food === 'rainbow') { setMode(j, 'disco', 4); j.rainbow = 1; }
    else setMode(j, 'idle');
  }

  function feed(j, dt, blocks) {
    if (j.mode === 'idle' || j.mode === 'seek') {
      j.think -= dt;
      if ((!j.food || j.food.gone || j.food.claim !== j.id) && j.think <= 0) {
        j.think = .25;
        release(j);
        const b = choose(j, blocks);
        if (b) { b.claim = j.id; j.food = b; j.mode = 'seek'; j.chase = 0; }
        else j.mode = 'idle';
      }
      if (j.food && !j.food.gone && j.food.claim === j.id) j.mode = 'seek';
      if (j.mode === 'seek' && j.food) {
        const b = j.food, dx = b.x - j.x, dz = b.z - j.z, d = Math.hypot(dx, dz);
        const speed = (j.hero ? .45 : .8) + .5 * Math.min(1, j.size);
        const reach = radiusOf(j) + .05 + b.radius * .4;
        j.heading += (Math.atan2(dx, dz) - j.heading) * (1 - Math.exp(-8 * dt));
        // Blocked by a bigger jelly: give the snack up for a moment.
        j.chase += dt;
        if (j.chase > 2.5) { release(j); j.mode = 'idle'; j.think = 1; return; }
        if (d > reach) {
          const k = Math.min(1, speed * dt / Math.max(1e-6, d));
          j.x += dx * k; j.z += dz * k;
          j.step += dt * (j.hero ? 9 : 16);
        } else {
          j.mode = 'gulp';
          j.gulp = 0;
          b.eat = .01;
        }
      } else {
        j.heading *= Math.exp(-3 * dt);
      }
    } else if (j.mode === 'gulp') {
      const b = j.food;
      if (!b || b.gone) { setMode(j, 'idle'); return; }
      j.gulp += dt / .3;
      const r = radiusOf(j), u = Math.min(1, j.gulp);
      const mx = j.x + Math.sin(j.heading) * r * .9, mz = j.z + Math.cos(j.heading) * r * .9;
      const my = floor + j.y + heightOf(j) * .5;
      b.x += (mx - b.x) * u; b.z += (mz - b.z) * u; b.y += (my - b.y) * u;
      b.ry += dt * 12;
      b.eat = Math.max(.01, u);
      if (j.gulp >= 1) swallow(j, b);
    }
  }

  function special(j, dt, p, scene) {
    j.timer -= dt;
    if (j.mode === 'rocket') {
      // Chili: a deflating balloon that bowls through the remaining stack.
      j.glow = 1;
      const turn = 4 * Math.sin(time * 7 + j.id) * dt, c = Math.cos(turn), s = Math.sin(turn);
      const vx = j.vx * c - j.vz * s;
      j.vz = j.vx * s + j.vz * c; j.vx = vx;
      seg.x = j.x; seg.y = floor + radiusOf(j); seg.z = j.z;
      j.x += j.vx * dt; j.z += j.vz * dt;
      j.y = .04 + .05 * Math.abs(Math.sin(time * 20));
      j.heading = Math.atan2(j.vx, j.vz);
      if (Math.abs(j.x) > half - .05) j.vx = -Math.sign(j.x) * Math.abs(j.vx);
      if (j.z > FRONT - .05 || j.z < BACK + .05) j.vz = -Math.sign(j.z - (FRONT + BACK) / 2) * Math.abs(j.vz);
      counterLimits(j);
      segEnd.x = j.x; segEnd.y = seg.y; segEnd.z = j.z;
      if (scene && scene.sweep(seg, segEnd, Math.max(.05, radiusOf(j) * .8), j.vx, j.vz, null)) emit('bowl', j);
      j.bloat = .15 * Math.max(0, j.timer / 2.4);
      if ((time * 10 | 0) % 2 === 0) fx.billow(j, 1, .04, 0xffffff);
      if (j.timer <= 0) { j.glow = 0; j.y = 0; setMode(j, 'idle'); voice('bloop', j); }
    } else if (j.mode === 'blimp') {
      // Soda: a hiccuping blimp floats into the wrecking-ball lane.
      j.bloat = Math.min(1, j.bloat + dt * 2);
      const lane = Math.max(-half * .5, Math.min(half * .5, p.restX ?? 0));
      const ballY = p.restY - floor - .2;
      j.x += (lane - j.x) * (1 - Math.exp(-1.5 * dt));
      j.z += (-1.05 - j.z) * (1 - Math.exp(-1.5 * dt));
      j.y += (Math.max(.05, ballY - heightOf(j) * .4) + .05 * Math.sin(time * 3) - j.y) * (1 - Math.exp(-2 * dt));
      j.heading *= Math.exp(-3 * dt);
      if (j.timer % .8 < dt) { j.y += .04; j.press = .4; voice('hiccup', j); }
      if (j.timer <= 0) { j.bloat = 0; setMode(j, 'fly'); j.vy = 0; voice('bloop', j); }
    } else if (j.mode === 'raisin') {
      // Lemon: a puckered 12 cm raisin pinballs round the counter.
      j.sour = 1;
      j.x += j.vx * dt; j.z += j.vz * dt;
      j.y = .03 * Math.abs(Math.sin(time * 25));
      if (Math.abs(j.x) > half - .06) { j.vx = -Math.sign(j.x) * Math.abs(j.vx); voice('sour', j); }
      if (j.z > FRONT - .06 || j.z < BACK + .06) { j.vz = -Math.sign(j.z + 1.5) * Math.abs(j.vz); voice('sour', j); }
      j.x = Math.max(-half + .06, Math.min(half - .06, j.x));
      j.z = Math.max(BACK + .06, Math.min(FRONT - .06, j.z));
      if (j.timer <= 0) { j.sour = 0; j.vy = 1.4; j.vx = j.vz = 0; setMode(j, 'fly'); voice('bloop', j); }
    } else if (j.mode === 'disco') {
      j.rainbow = 1;
      j.heading += dt * 6;
      j.y = .06 * Math.abs(Math.sin(time * 9 + j.id));
      if (j.timer <= 0) { j.rainbow = 0; j.y = 0; setMode(j, 'idle'); }
    } else if (j.mode === 'melt') {
      j.melt = 1;
      if (j.timer <= 0) {
        j.melt = 0; j.vy = 1.8; j.vx = j.vz = 0;
        setMode(j, 'fly');
        voice('bloop', j);
        emit('boing', j);
      }
    } else if (j.mode === 'splat') {
      // Face-first on the glass, sliding down with a wet squeak.
      j.press = 1; j.front = 1; j.cheeks = 1; j.surprise = 1;
      j.pokeX = 0; j.pokeY = .55 * (j.hero ? tops[j.kind] : .82 * .444);
      j.y = Math.max(0, j.y - dt * .18);
      if (j.timer % .5 < dt) voice('squeak', j);
      if (j.timer <= 0) { j.vz = -1.6; j.vy = 1.6; j.cheeks = 0; setMode(j, 'fly'); }
    } else if (j.mode === 'fly') {
      j.vy -= 9.8 * dt;
      j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
      const r = radiusOf(j);
      if (j.vz > 0 && j.z + r * .88 >= -.012) {
        j.z = -.012 - r * .88;
        if (j.vz < 1.5 || splatCool > 0) {
          // A soft bump off the glass, no faceplant.
          j.vz = -.3 * j.vz;
          return;
        }
        splatCool = 5;
        j.vx = j.vz = j.vy = 0;
        splats++;
        setMode(j, 'splat', 1.8);
        j.cool = 2.2;
        fx.splat(j.x, FRONT - .1, .12, GOO[Math.min(j.kind, 3)]);
        voice('squeak', j);
        emit('splat', j);
        return;
      }
      if (j.y <= 0 && onCounter(j)) {
        j.y = 0;
        if (j.vy < -1.2) { j.vy *= -.35; j.press = .6; voice('bloop', j); }
        else { j.vy = 0; j.vx *= .3; j.vz *= .3; setMode(j, 'idle'); }
        j.vx *= .7; j.vz *= .7;
      } else if (j.y < -1.2) {
        if (j.hero) {
          // Heroes bounce back in from the back of the counter.
          j.x = (j.kind - 1) * Math.min(.3, half * .5); j.z = -2.1; j.y = 1.1;
          j.vx = j.vz = 0; j.vy = 0;
          emit('boing', j);
        } else {
          j.active = false;
          j.node.visible = false;
          release(j);
        }
      }
    } else if (j.mode === 'totem') {
      j.y += (j.level - j.y) * (1 - Math.exp(-10 * dt));
    }
  }

  function dodge(j, dt, p) {
    const lane = (j.mode === 'idle' || j.mode === 'seek' || j.mode === 'gulp') && j.size < DODGE && j.z > -1.8 &&
      p.phase !== 'rest';
    const dx = j.x - p.x;
    if (!lane || Math.abs(dx) > radiusOf(j) + .2) { j.dodging = false; return; }
    const dir = Math.abs(dx) > .01 ? Math.sign(dx) : j.id % 2 ? 1 : -1;
    j.x += dir * (j.hero ? 1.1 : 1.6) * dt;
    j.heading += (dir * 1.4 - j.heading) * (1 - Math.exp(-10 * dt));
    j.step += dt * 18;
    if (!j.dodging) { if (j.mode === 'gulp') setMode(j, 'idle'); j.surprise = 1; voice('eep', j); }
    j.dodging = true;
  }

  function separate(dt) {
    for (let a = 0; a < all.length; a++) {
      const A = all[a];
      if (!A.active || A.mode === 'totem' || A.mode === 'splat' || A.y > .05) continue;
      for (let b = a + 1; b < all.length; b++) {
        const B = all[b];
        if (!B.active || B.mode === 'totem' || B.mode === 'splat' || B.y > .05) continue;
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
        const min = (radiusOf(A) + radiusOf(B)) * .85;
        if (d >= min || d < 1e-6) continue;
        const push = (min - d) * .5 * Math.min(1, 10 * dt) / d;
        const wa = B.size / (A.size + B.size), wb = 1 - wa;
        A.x -= dx * push * wa * 2; A.z -= dz * push * wa * 2;
        B.x += dx * push * wb * 2; B.z += dz * push * wb * 2;
      }
    }
  }

  function formTotem(lull) {
    if (totem || !lull) return;
    let ready = 0;
    for (let i = 0; i < 3; i++) if (heroes[i].mode === 'idle' && heroes[i].idle > 1.4) ready++;
    if (ready < 2) return;
    // Biggest at the bottom; the others hop onto its head.
    let base = null;
    for (let i = 0; i < 3; i++) {
      const j = heroes[i];
      if (j.mode === 'idle' && (!base || j.size > base.size)) base = j;
    }
    let y = 0;
    for (let pass = 0; pass < 3; pass++) {
      let next = null;
      for (let i = 0; i < 3; i++) {
        const j = heroes[i];
        if (j.mode !== 'idle' || j === base) continue;
        if (!next || j.size > next.size) next = j;
      }
      if (pass === 0) next = base;
      if (!next) break;
      next.mode = 'totem';
      next.level = y;
      next.x = base.x; next.z = base.z;
      y += heightOf(next) * .82;
    }
    totem = true;
    bicker = 0;
    emit('totem', base);
  }

  function pose(j, dt) {
    const s = scaleOf(j);
    const raisin = j.mode === 'raisin' ? RAISIN / Math.max(.05, j.size) : 1;
    const k = s * raisin, bloat = 1 + .4 * j.bloat;
    const node = j.node;
    const totemSway = j.mode === 'totem' ? Math.sin(time * 2.2 + j.level * 3) * .07 * Math.min(1, j.level * 3) : 0;
    const hop = j.mode === 'seek' && j.hero ? Math.abs(Math.sin(j.step)) * .05 * j.size : 0;
    node.position.set(j.x, floor + j.y + hop, j.z);
    node.rotation.set(0, j.heading, totemSway);
    if (j.hero) {
      node.scale.set(k * bloat, k * bloat, k * bloat);
    } else {
      const melt = j.melt;
      node.scale.set(k * bloat * (1 + .7 * melt), k * bloat * (1 - .78 * melt), k * bloat * (1 + .7 * melt));
    }
    const u = j.mat.uniforms;
    u.surprise.value = j.hero ? Math.max(u.surprise.value, j.surprise) : j.surprise;
    u.rainbow.value = j.rainbow;
    u.squeeze.value = Math.max(j.cheeks, j.sour);
    u.brightness.value = j.glow * (.7 + .3 * Math.sin(time * 18));
    u.base.value.copy(j.base);
    if (j.glow > 0) u.base.value.lerp(RED, .75 * j.glow);
    if (j.sour > 0) u.base.value.lerp(SOUR, .6 * j.sour);
    const gulping = j.mode === 'gulp' || (j.mode === 'seek' && j.food &&
      Math.hypot(j.food.x - j.x, j.food.z - j.z) < radiusOf(j) + .25);
    if (gulping) { u.song.value = 1; u.roundVowel.value = 1; }
    else if (!j.hero) u.roundVowel.value = 0;
    if (!j.hero) {
      u.front.value = j.front > 0 ? 1 : 0;
      u.pokeX.value = j.pokeX;
      u.pokeY.value = Math.max(.09, j.pokeY);
      u.press.value = Math.max(u.press.value, j.press);
    }
  }

  function pushLimbs() {
    recessedLimbs.clear();
    for (let i = 0; i < limbs.length; i++) {
      const l = limbs[i];
      if (!l.owner.active) continue;
      m4.multiplyMatrices(glass, l.mesh.matrixWorld);
      if (l.owner.rainbow > 0) limbColor.setHSL((time * .5 + i * .13) % 1, 1, .6);
      else limbColor.copy(l.color);
      if (l.owner.glow > 0) limbColor.lerp(HOT, .6);
      recessedLimbs.putMatrix(m4, limbColor, PAT.jello);
    }
    recessedLimbs.flush();
    roomLimbs.clear(); riderFar.clear();
    if (hitch.active) {
      riderColor.setRGB(1, .546, .068, T.SRGBColorSpace);
      for (let i = 0; i < riderLimbs.length; i++) {
        m4.multiplyMatrices(glass, riderLimbs[i].matrixWorld);
        const z = m4.elements[14];
        if (z > -.15) roomLimbs.putMatrix(m4, riderColor, PAT.jello);
        if (z < .15) riderFar.putMatrix(m4, riderColor, PAT.jello);
      }
    }
    roomLimbs.flush(); riderFar.flush();
  }

  function ride(p, dt, touches, hands, glassZ) {
    const j = hitch, k = j.size / MINI_TOP;
    j.x = p.x; j.y = p.y + RADIUS * .78 - floor; j.z = p.z;
    j.node.position.set(p.x, p.y + RADIUS * .78 - p.weightDip, p.z);
    j.node.rotation.set(-.2 + .1 * Math.sin(time * 6), Math.atan2(-p.vx, 1) * .3, .25 * Math.sin(time * 5));
    j.node.scale.setScalar(k);
    // Poke and squish with bare fingers, or pinch the crown and pull taffy.
    let press = 0, surprise = 0;
    const headX = p.x, headY = p.y + RADIUS * .78 + j.size * .85, headZ = p.z;
    for (let i = 0; i < touches.length; i++) {
      const t = touches[i];
      const tx = t.x, ty = t.y, tz = (t.d ?? t.z) - glassZ;
      if (!Number.isFinite(tx + ty + tz)) continue;
      const cx = p.x, cy = p.y + RADIUS * .78 + j.size * .45;
      const d = Math.hypot(tx - cx, ty - cy, tz - p.z);
      if (d < j.size * .65) {
        press = Math.max(press, Math.min(1, (j.size * .65 - d) / (j.size * .35)));
        surprise = 1;
      }
      let pinching = false;
      for (let h = 0; h < hands.length; h++) {
        const hand = hands[h];
        if (hand.id === t.id) pinching = hand.active || (hand.shape?.pinch ?? 0) > .7;
      }
      if (!captured && pinching && Math.hypot(tx - headX, ty - headY, tz - headZ) < .07) {
        captured = t.id; grabX = tx; grabY = ty; grabZ = tz;
        voice('eep', j);
      }
      if (captured === t.id) {
        if (!pinching) { captured = null; j.press = .8; voice('bloop', j); emit('boing', j); continue; }
        riderOpts.pull.set((tx - grabX) / k, (ty - grabY) / k, (tz - grabZ) / k).clampScalar(-.7, .9);
        surprise = 1;
      }
    }
    if (!captured) riderOpts.pull.multiplyScalar(Math.exp(-14 * dt));
    if (press > .2 && poke <= 0) { voice('squeak', j); poke = .35; }
    riderOpts.press = Math.max(press, j.press);
    riderOpts.smile = .6 + .4 * Math.sin(time * 11);
    riderOpts.hug = true;
    riderOpts.run = false;
    j.pip.update(dt, riderOpts);
    j.mat.uniforms.surprise.value = Math.max(surprise, .6);
    j.mat.uniforms.roundVowel.value = 1;
    if (p.phase === 'out' && p.z < -.3 && Math.hypot(p.vx, p.vz) > 1.2) detachHitch(p, true);
  }

  const state = { heroes, minis, hitch, stats, get totem() { return totem; }, get captured() { return captured; } };
  return {
    state, spawnMini, attachHitch,
    // Keep a pinched hitchhiker's hand away from the ball's grab logic.
    filter(hands) {
      filtered.length = 0;
      for (let i = 0; i < hands.length; i++) if (hands[i].id !== captured) filtered.push(hands[i]);
      return filtered;
    },
    hungry(blocks) {
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (edible(b) || (!b.gone && b.claim >= 0)) return true;
      }
      return false;
    },
    // Swept ball contact during the physics step. Returns the hitstop.
    collide(prev, p) {
      // A slow docking ball only nudges past; real swings strike.
      if ((p.phase !== 'out' && p.phase !== 'return') || p.vx * p.vx + p.vz * p.vz < 1.44) return 0;
      let freeze = 0;
      const riding = hitch.active;
      for (let a = 0; a < all.length; a++) {
        const j = all[a];
        if (!j.active || j.cool > 0) continue;
        const h = heightOf(j) * (j.mode === 'raisin' ? RAISIN / j.size : 1) * (1 + .4 * j.bloat);
        const r = radiusOf(j) * (j.mode === 'raisin' ? RAISIN / j.size : 1) * (1 + .4 * j.bloat);
        const cy = floor + j.y + h * .45;
        let hit = false;
        for (let s = 0; s <= 2 && !hit; s++) {
          const u = s / 2;
          const bx = prev.x + (p.x - prev.x) * u, by = prev.y + (p.y - prev.y) * u, bz = prev.z + (p.z - prev.z) * u;
          const dx = (bx - j.x) / (r + RADIUS), dy = (by - cy) / (h * .5 + RADIUS), dz = (bz - j.z) / (r * .88 + RADIUS);
          hit = dx * dx + dy * dy + dz * dz < 1;
        }
        if (!hit) continue;
        strike(j, p);
        if (p.phase === 'out' && !freeze) {
          freeze = JELLY_HITSTOP;
          p.vz *= .82;
        }
      }
      if (freeze && riding && p.phase === 'out') detachHitch(p, true);
      return freeze;
    },
    // A smashed lemon sprays sour juice over nearby jellies.
    sour(b, range) {
      for (let a = 0; a < all.length; a++) {
        const j = all[a];
        if (!j.active || Math.hypot(j.x - b.x, j.z - b.z) > range) continue;
        j.sour = 1; j.cheeks = 1;
        voice('sour', j);
      }
    },
    // A fizzy soda geyser throws every jelly within its radius.
    blast(b, range) {
      for (let a = 0; a < all.length; a++) {
        const j = all[a];
        if (!j.active || j.mode === 'splat') continue;
        const dx = j.x - b.x, dz = j.z - b.z, d = Math.hypot(dx, dz);
        if (d > range) continue;
        const k = (1 - d / range) / Math.max(.5, j.size), n = Math.max(.05, d);
        if (j.mode === 'totem') breakTotem();
        release(j);
        j.vx = 1.6 * k * dx / n; j.vz = 1.6 * k * dz / n; j.vy = 1.2 + 2 * k;
        j.surprise = 1;
        setMode(j, 'fly');
        voice('eep', j);
      }
    },
    // The heroes bounce and cheer while a teetering tower slumps.
    cheer() { cheering = 1.4; },
    scatter() {
      breakTotem();
      for (let i = 0; i < all.length; i++) release(all[i]);
    },
    update(dt, t, p, scene, touches, hands, glassZ, lull) {
      time = t;
      whee -= dt; poke -= dt; hitchCool -= dt; splatCool -= dt;
      hatArc = Math.max(0, hatArc - dt * .9);
      cue.hatArc = Math.min(1, hatArc * 1.5);
      cue.surprise = -1;
      cheering = Math.max(0, cheering - dt);
      cue.cheer = cheering > 0 ? Math.min(1, cheering * 2) : 0;
      const blocks = scene ? scene.blocks : EMPTY;
      for (let a = 0; a < all.length; a++) {
        const j = all[a];
        if (!j.active) continue;
        j.age += dt;
        j.cool -= dt; j.voice -= dt; j.popCool -= dt;
        j.press = Math.max(0, j.press - dt * 3);
        j.surprise = Math.max(0, j.surprise - dt * 1.6);
        j.front = j.press > .05 ? j.front : 0;
        j.cheeks = Math.max(0, j.cheeks - dt * 2);
        j.sour = Math.max(0, j.sour - dt * .7);
        j.idle = j.mode === 'idle' ? j.idle + dt : 0;
        // Springy growth with overshoot.
        j.grow += (120 * (j.target - j.size) - 13 * j.grow) * Math.min(dt, .05);
        j.size = Math.max(.06, j.size + j.grow * Math.min(dt, .05));
        feed(j, dt, blocks);
        special(j, dt, p, scene);
        dodge(j, dt, p);
        if (j.mode === 'idle' || j.mode === 'seek' || j.mode === 'gulp') {
          j.y = Math.max(0, j.y - dt);
          counterLimits(j);
        }
      }
      separate(dt);
      formTotem(lull);
      if (totem) {
        bicker -= dt;
        if (bicker <= 0) { bicker = .9; const j = heroes[(t * 1.7 | 0) % 3]; if (j.mode === 'totem') voice('bicker', j); }
        let members = 0;
        for (let i = 0; i < 3; i++) if (heroes[i].mode === 'totem') members++;
        if (members < 2) breakTotem();
      }
      // Heroes: ensemble animation, then per-character overrides.
      for (let i = 0; i < 3; i++) {
        const j = heroes[i];
        if (j.press > .05 && j.front > 0) {
          const h = hits[i];
          h.depth = j.press; h.down = false; h.dx = Math.max(-.36, Math.min(.36, j.pokeX));
          h.y = j.pokeY; h.cheeks = j.cheeks > .3;
          pressed[i] = h;
        } else if (j.cheeks > .3 || j.sour > .3) {
          const h = hits[i];
          h.depth = .3; h.down = true; h.dx = 0; h.y = tops[i]; h.cheeks = true;
          pressed[i] = h;
        } else if (j.press <= .05) pressed[i] = null;
        if (j.surprise > .5) cue.surprise = i;
        trio.state.players[i].melt += (j.melt - trio.state.players[i].melt) * (1 - Math.exp(-12 * dt));
      }
      trio.update(dt, input);
      if (hat && hatArc > 0) hat.position.y += 2.4 * Math.sin(Math.PI * Math.min(1, 1 - hatArc));
      for (let i = 0; i < 3; i++) pose(heroes[i], dt);
      for (let i = 0; i < minis.length; i++) {
        const j = minis[i];
        if (!j.active) continue;
        const o = opts[i];
        o.run = j.mode === 'seek' || j.mode === 'raisin' || j.mode === 'rocket';
        o.press = j.press; o.smile = j.mode === 'gulp' ? 1 : .4;
        o.hug = j.mode === 'splat';
        o.lean = o.run ? .15 : 0;
        j.pip.update(dt, o);
        pose(j, dt);
      }
      if (hitch.active) ride(p, dt, touches, hands, glassZ);
      for (let i = 0; i < 3; i++) holders[i].updateMatrixWorld(true);
      for (let i = 0; i < minis.length; i++) if (minis[i].active) minis[i].node.updateMatrixWorld(true);
      if (hitch.active) hitch.node.updateMatrixWorld(true);
      pushLimbs();
    },
    shadows(marks) {
      for (let i = 0; i < all.length; i++) {
        const j = all[i];
        if (!j.active || j.y > .4 || !onCounter(j)) continue;
        const r = radiusOf(j) * (j.mode === 'raisin' ? RAISIN / j.size : 1) * (1 + .4 * j.bloat + .7 * j.melt);
        marks.shadow(j.x, j.z, r * 1.15);
      }
    },
  };
}
