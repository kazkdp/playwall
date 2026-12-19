import * as T from 'three';
import { createJellies } from './jellies/index.js';
import { tops } from './jellies/play.js';
import { gloss, pool, PAT } from './art.js';
import { RADIUS } from './shots.js';
import { BACK, FRONT } from './stage.js';

// Bumbo, Wiggle and Pip sit on perch blocks until knocked down.
export const JELLY_HITSTOP = .045;
// A jelly that is left standing snacks on spilled food and puffs up, to at
// most GROW_CAP times its starting size. Out jellies melt away in OUT_TIME.
export const GROW_CAP = 1.8, OUT_TIME = .9;
const LIMB_COLORS = [[.746, .36, 1], [.01, .938, .964], [1, .546, .068]];
const GOO = [0xb45cff, 0x2ff5d6, 0xff8a1a];
const RED = new T.Vector3(1, .12, .04);
const EMPTY = Object.freeze([]), HOT = new T.Color(1, .1, .05);
const MINI_TOP = .82 * .444;
// Modes that still count as standing in the level.
const STANDING = { arrive: true, perch: true, munch: true };

function body(kind) {
  return {
    kind, active: false, out: false, x: 0, y: 0, z: -2, vx: 0, vy: 0, vz: 0,
    size: .24, base: .24, target: .24, grow: 0, heading: 0, mode: 'hidden', timer: 0,
    perch: null, hp: 1, food: null, gulp: 0, cool: 0, press: 0, surprise: 0, cheeks: 0, glow: 0,
    melt: 0, pokeX: 0, pokeY: 0, front: 0, voice: 0, eaten: 0, wait: 0, slip: false,
  };
}

export function jellies(root, { PW, floor, glass, mood, audio, fx, emit }) {
  const half = PW * .475;
  const trio = createJellies({ s: 1 });
  const holders = [], heroes = [], limbs = [], limbColor = new T.Color();
  function harvest(owner, rootObj, color, keep) {
    rootObj.traverse(o => {
      if (!o.isMesh) return;
      // Only unit spheres can join the instanced limb pool. Anything else
      // (Bumbo's star badge) keeps its own mesh.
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
    holder.visible = false;
    root.add(holder);
    holders.push(holder);
    const j = body(i);
    j.mat = null;
    harvest(j, group, LIMB_COLORS[i], o => {
      if (o.geometry.type === 'LatheGeometry' && o.material.uniforms?.faceOn?.value === 1) j.mat = o.material;
    });
    j.color = j.mat.uniforms.base.value.clone();
    j.node = holder;
    heroes.push(j);
  }
  const hat = trio.groups[0].children.find(o => o !== trio.groups[0].children[0] && !o.isMesh);

  const sphere = new T.SphereGeometry(1, 14, 10);
  const recessedLimbs = pool(root, sphere, gloss(mood, glass, { vertexColors: false }), 32);
  recessedLimbs.mesh.name = 'JellyLimbs';

  // Persistent ensemble input: pressed contacts and cues.
  const hits = [0, 1, 2].map(() => ({ depth: 0, dx: 0, y: .5, z: .3, down: false, points: EMPTY,
    grips: EMPTY, cheeks: false, tuft: false }));
  const pressed = [null, null, null];
  const cue = { focus: -1, surprise: -1, squash: -1, jump: -1, dance: false, cheer: 0, rainbow: 0, hatArc: 0 };
  const input = { pressed, cue, tips: EMPTY };

  let time = 0, hatArc = 0, cheering = 0, splatCool = 0;
  let knocked = 0, splats = 0, eatenTotal = 0;
  const m4 = new T.Matrix4();
  const stats = {
    get knocked() { return knocked; }, get splats() { return splats; }, get eaten() { return eatenTotal; },
  };

  const scaleOf = j => j.size / tops[j.kind];
  const radiusOf = j => .42 * scaleOf(j);
  const topOf = b => b.y + b.hy - floor;
  function voice(type, j) {
    if (j.voice > 0) return;
    j.voice = .18;
    audio.voice(type, j.size, j.kind);
  }
  function overCounter(j) {
    return Math.abs(j.x) < half && j.z < FRONT && j.z > BACK;
  }
  function dropFood(j) {
    const b = j.food;
    if (b && !b.gone) { b.eat = 0; b.claim = -1; }
    j.food = null;
  }

  // Off the perch and into the air.
  function launchOff(j, vx, vy, vz) {
    dropFood(j);
    j.perch = null;
    j.mode = 'fly';
    j.vx = vx; j.vy = vy; j.vz = vz;
    j.surprise = 1;
    voice('eep', j);
  }

  // The jelly hit the counter (or fell past it): that's a knockout.
  function knockOut(j, sinking) {
    if (j.out) return;
    j.out = true;
    knocked++;
    j.mode = sinking ? 'sink' : 'dazed';
    j.timer = 0;
    j.surprise = 1;
    j.press = .8;
    voice(sinking ? 'whee' : 'bloop', j);
    fx.burst(j, 22, 1.1, GOO[j.kind], PAT.jello, 1.3);
    if (!sinking) fx.splat(j.x, j.z, .16 + .1 * j.size, GOO[j.kind]);
    emit('out', j);
  }

  // Knocked toward the room: a ballistic hop that ends on the glass.
  function toGlass(j) {
    const t = .32, dist = Math.max(.2, -j.z - radiusOf(j) * .88);
    launchOff(j, 0, 4.9 * t + .3, dist / t);
  }

  // Wrecking ball vs jelly: a dent, then off it goes. The boss takes two.
  function strike(j, p) {
    const s = scaleOf(j), speed = Math.min(4, Math.hypot(p.vx, p.vz));
    j.cool = .45;
    j.pokeX = (p.x - j.x) / s;
    j.pokeY = Math.max(.1, (p.y - floor - j.y) / s);
    j.press = 1; j.front = 1; j.surprise = 1;
    if (j.kind === 0) hatArc = 1;
    fx.burst(p, 16, 1.1, GOO[j.kind], PAT.jello, 1.4);
    if (j.hp > 1 && STANDING[j.mode] && !p.meteor) {
      j.hp--;
      j.cool = .9;
      voice('eep', j);
      emit('bonk', j);
      return;
    }
    j.hp = 0;
    if (p.vz > .3 && splatCool <= 0) { toGlass(j); return; }
    const k = (p.meteor ? 1.3 : 1) / Math.max(.6, j.size * 3);
    launchOff(j, (p.vx * .7 + (j.x - p.x) * 3) * k, 1.3 + .3 * speed * k,
      Math.max(-4, Math.min(1.2, p.vz * .75 * k)));
  }

  function edible(b) {
    return b.awake && !b.gone && b.eat === 0 && b.claim < 0 && b.settled > .2 && b.kind !== 'rotor' &&
      b.y < floor + .45;
  }

  // Between swings a standing jelly sucks up the nearest spilled snack.
  function munch(j, blocks) {
    if (j.mode !== 'perch' || j.target >= j.base * GROW_CAP - 1e-6) return false;
    let best = null, d2 = 1;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!edible(b)) continue;
      const dx = b.x - j.x, dz = b.z - j.z, d = dx * dx + dz * dz;
      if (d < d2) { d2 = d; best = b; }
    }
    if (!best) return false;
    best.claim = j.kind;
    best.eat = .01;
    j.food = best;
    j.gulp = 0;
    j.mode = 'munch';
    return true;
  }
  function swallow(j) {
    const b = j.food;
    b.gone = true;
    b.eat = 1;
    j.food = null;
    j.eaten++;
    eatenTotal++;
    j.target = Math.min(j.base * GROW_CAP, j.target * 1.18);
    j.grow += 1.2;
    j.press = .4;
    voice(j.eaten % 3 === 2 ? 'burp' : 'gulp', j);
    emit('eat', j, b);
    j.mode = 'perch';
  }

  function seat(j) {
    const b = j.perch;
    j.x = b.x; j.z = b.z;
    return topOf(b);
  }

  function move(j, dt, blocks) {
    j.timer += dt;
    if (j.mode === 'arrive') {
      if (j.wait > 0) { j.wait -= dt; j.node.visible = false; return; }
      j.node.visible = true;
      const top = seat(j);
      j.vy -= 9.8 * dt;
      j.y += j.vy * dt;
      if (j.y <= top) {
        j.y = top; j.vy = 0; j.press = .7;
        j.mode = 'perch';
        voice('bloop', j);
      }
    } else if (j.mode === 'perch' || j.mode === 'munch') {
      const b = j.perch;
      if (b.awake || b.gone) {
        launchOff(j, b.vx * .8, Math.max(.7, b.vy + .5), b.vz * .8);
        return;
      }
      j.y = seat(j);
      j.heading *= Math.exp(-4 * dt);
      if (j.mode === 'munch') {
        const f = j.food;
        if (!f || f.gone) { j.food = null; j.mode = 'perch'; return; }
        j.gulp += dt / .45;
        const u = Math.min(1, j.gulp), r = radiusOf(j);
        const my = floor + j.y + j.size * .5, mz = j.z + r * .9;
        f.x += (j.x - f.x) * u; f.z += (mz - f.z) * u; f.y += (my - f.y) * u;
        f.ry += dt * 12;
        f.eat = Math.max(.01, u * .9);
        if (j.gulp >= 1) swallow(j);
      }
    } else if (j.mode === 'fly') {
      j.vy -= 9.8 * dt;
      const oldY = j.y;
      j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
      j.heading += dt * j.vx * 4;
      const r = radiusOf(j);
      if (j.vz > 0 && j.z + r * .88 >= -.012) {
        j.z = -.012 - r * .88;
        if (j.vz < 1.5 || splatCool > 0) { j.vz = -.3 * j.vz; return; }
        // Face first onto the glass, then a slow wet slide down it.
        splatCool = 5;
        splats++;
        j.vx = j.vz = j.vy = 0;
        j.mode = 'splat';
        j.timer = 0;
        voice('squeak', j);
        emit('splat', j);
        return;
      }
      if (j.vy < 0 && !j.slip) {
        // Landing on a ledge that is still standing: back on a perch.
        for (let i = 0; i < blocks.length; i++) {
          const b = blocks[i];
          if (b.awake || b.gone || b.delay || b.kind === 'gong' || b.kind === 'rotor') continue;
          const top = topOf(b);
          if (oldY >= top - .01 && j.y <= top && Math.abs(j.x - b.x) < b.hx + r * .3 &&
              Math.abs(j.z - b.z) < b.hz + r * .3 && top > .03) {
            j.perch = b;
            j.y = top; j.vx = j.vy = j.vz = 0;
            j.mode = 'perch';
            j.press = .8;
            voice('bloop', j);
            emit('land', j);
            return;
          }
        }
      }
      if (j.y <= 0 && overCounter(j) && oldY >= -.02) { j.y = 0; knockOut(j, false); }
      else if (j.y < -.15) knockOut(j, true);
    } else if (j.mode === 'splat') {
      j.press = 1; j.front = 1; j.cheeks = 1; j.surprise = 1;
      j.pokeX = 0; j.pokeY = .55 * tops[j.kind];
      j.y = Math.max(0, j.y - dt * .18);
      if (j.timer % .5 < dt) voice('squeak', j);
      if (j.timer >= 1.8) { j.cheeks = 0; j.mode = 'fly'; j.slip = true; j.vz = -1.4; j.vy = 1.2; j.vx = 0; }
    } else if (j.mode === 'dazed') {
      // Out: a dizzy wobble, then it melts into a puddle and is gone.
      j.melt = Math.min(1, Math.max(0, (j.timer - .35) / (OUT_TIME - .35)));
      j.heading += dt * 9 * (1 - j.melt);
      if (j.timer >= OUT_TIME + .25) hide(j);
    } else if (j.mode === 'sink') {
      j.vy -= 9.8 * dt;
      j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
      if (j.y < -1.2) hide(j);
    }
  }

  function hide(j) {
    dropFood(j);
    j.mode = 'hidden';
    j.active = false;
    j.node.visible = false;
    j.melt = 0;
  }

  function pose(j, dt, p) {
    const k = scaleOf(j);
    const node = j.node;
    // A perched jelly trembles while the ball is being pulled back.
    const fear = STANDING[j.mode] && p.phase === 'out' ? 1 : 0;
    const shiver = fear * .06 * Math.sin(time * 41 + j.kind);
    node.position.set(j.x, floor + j.y, j.z);
    node.rotation.set(0, j.heading, shiver);
    node.scale.set(k, k, k);
    const u = j.mat.uniforms;
    u.surprise.value = Math.max(u.surprise.value, j.surprise, fear * 1.2);
    u.squeeze.value = j.cheeks;
    u.brightness.value = j.glow * (.7 + .3 * Math.sin(time * 18));
    u.base.value.copy(j.color);
    if (j.glow > 0) u.base.value.lerp(RED, .75 * j.glow);
    if (j.mode === 'munch') { u.song.value = 1; u.roundVowel.value = 1; }
  }

  function pushLimbs() {
    recessedLimbs.clear();
    for (let i = 0; i < limbs.length; i++) {
      const l = limbs[i];
      if (!l.owner.active || !l.owner.node.visible) continue;
      m4.multiplyMatrices(glass, l.mesh.matrixWorld);
      limbColor.copy(l.color);
      if (l.owner.glow > 0) limbColor.lerp(HOT, .6);
      recessedLimbs.putMatrix(m4, limbColor, PAT.jello);
    }
    recessedLimbs.flush();
  }

  const state = {
    heroes, stats,
    get standing() {
      let n = 0;
      for (let i = 0; i < 3; i++) if (heroes[i].active && !heroes[i].out) n++;
      return n;
    },
  };
  return {
    state,
    // Seat a level's crew on their perch blocks. They drop in one by one.
    setup(crew, blocks, delay = 0) {
      for (let i = 0; i < 3; i++) hide(heroes[i]);
      for (let i = 0; i < crew.length; i++) {
        const c = crew[i], j = heroes[c.kind];
        j.active = true; j.out = false;
        j.perch = blocks[c.on];
        j.size = j.target = j.base = c.size;
        j.hp = c.hp;
        j.grow = j.eaten = j.melt = j.press = j.cheeks = j.glow = 0;
        j.heading = 0; j.vx = j.vz = 0; j.vy = 0;
        j.slip = false;
        j.mode = 'arrive';
        j.wait = delay + .35 * i;
        j.timer = 0;
        seat(j);
        j.y = topOf(j.perch) + 1.1;
        j.node.visible = false;
      }
    },
    collide(prev, p) {
      let freeze = 0;
      for (let a = 0; a < 3; a++) {
        const j = heroes[a];
        if (!j.active || j.out || j.cool > 0 || j.mode === 'hidden' || (j.mode === 'arrive' && j.wait > 0)) continue;
        const h = j.size, r = radiusOf(j), cy = floor + j.y + h * .45;
        let hit = false;
        for (let s = 0; s <= 2 && !hit; s++) {
          const u = s / 2;
          const bx = prev.x + (p.x - prev.x) * u, by = prev.y + (p.y - prev.y) * u, bz = prev.z + (p.z - prev.z) * u;
          const dx = (bx - j.x) / (r + (p.radius ?? RADIUS)), dy = (by - cy) / (h * .5 + (p.radius ?? RADIUS)), dz = (bz - j.z) / (r * .88 + (p.radius ?? RADIUS));
          hit = dx * dx + dy * dy + dz * dz < 1;
        }
        if (!hit) continue;
        strike(j, p);
        if (p.phase === 'out' && !freeze) {
          freeze = JELLY_HITSTOP;
        }
      }
      return freeze;
    },
    // A fizzy soda geyser, gong boom or meteor shock throws nearby jellies.
    blast(b, range) {
      for (let a = 0; a < 3; a++) {
        const j = heroes[a];
        if (!j.active || j.out || !STANDING[j.mode] || (j.mode === 'arrive' && j.wait > 0)) continue;
        const dx = j.x - b.x, dz = j.z - b.z, d = Math.hypot(dx, dz);
        if (d > range) continue;
        const k = 1 - d / range, n = Math.max(.05, d);
        launchOff(j, 1.8 * k * dx / n, 1.6 + 2 * k, 1.8 * k * dz / n - .3);
      }
    },
    // Surviving jellies can snack on fallen food between shots.
    taunt(blocks) {
      cheering = 1.2;
      let any = false;
      for (let a = 0; a < 3; a++) {
        const j = heroes[a];
        if (!j.active || j.out || j.mode !== 'perch') continue;
        voice('giggle', j);
        any = munch(j, blocks) || any;
      }
      return any;
    },
    update(dt, t, p, scene) {
      time = t;
      splatCool -= dt;
      hatArc = Math.max(0, hatArc - dt * .9);
      cue.hatArc = Math.min(1, hatArc * 1.5);
      cue.surprise = -1;
      cheering = Math.max(0, cheering - dt);
      cue.cheer = cheering > 0 ? Math.min(1, cheering * 2) : 0;
      const blocks = scene ? scene.blocks : EMPTY;
      for (let a = 0; a < 3; a++) {
        const j = heroes[a];
        if (!j.active) continue;
        j.cool -= dt; j.voice -= dt;
        j.press = Math.max(0, j.press - dt * 3);
        j.surprise = Math.max(0, j.surprise - dt * 1.6);
        j.front = j.press > .05 ? j.front : 0;
        j.cheeks = Math.max(0, j.cheeks - dt * 2);
        // Springy growth with overshoot.
        j.grow += (120 * (j.target - j.size) - 13 * j.grow) * Math.min(dt, .05);
        j.size = Math.max(.06, j.size + j.grow * Math.min(dt, .05));
        move(j, dt, blocks);
      }
      for (let i = 0; i < 3; i++) {
        const j = heroes[i];
        if (j.press > .05 && j.front > 0) {
          const h = hits[i];
          h.depth = j.press; h.down = false; h.dx = Math.max(-.36, Math.min(.36, j.pokeX));
          h.y = j.pokeY; h.cheeks = j.cheeks > .3;
          pressed[i] = h;
        } else if (j.press > .05) {
          const h = hits[i];
          h.depth = .35 * j.press; h.down = true; h.dx = 0; h.y = tops[i]; h.cheeks = j.cheeks > .3;
          pressed[i] = h;
        } else pressed[i] = null;
        if (j.surprise > .5) cue.surprise = i;
        trio.state.players[i].melt += (j.melt - trio.state.players[i].melt) * (1 - Math.exp(-12 * dt));
      }
      trio.update(dt, input);
      if (hat && hatArc > 0) hat.position.y += 2.4 * Math.sin(Math.PI * Math.min(1, 1 - hatArc));
      for (let i = 0; i < 3; i++) if (heroes[i].active) pose(heroes[i], dt, p);
      for (let i = 0; i < 3; i++) holders[i].updateMatrixWorld(true);
      pushLimbs();
    },
    shadows(marks) {
      for (let i = 0; i < 3; i++) {
        const j = heroes[i];
        if (!j.active || !j.node.visible || j.y > .05 || j.mode === 'sink' || !overCounter(j)) continue;
        marks.shadow(j.x, j.z, radiusOf(j) * (1 + .7 * j.melt) * 1.15);
      }
    },
  };
}
