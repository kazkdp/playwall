import { guestModel } from './guests.js';
import { partyTray } from './crew.js';
import * as T from 'three';
import { createJellies, createPip, roomHalf } from './jellies/index.js';
import { tops } from './jellies/play.js';
import { gloss, pool, PAT } from './art.js';
import { RADIUS } from './pendulum.js';
import { BACK, FRONT } from './stage.js';

// The knockdown crew: Bumbo, Wiggle and Pip sit on perch blocks, and a jelly
// knocked down to the counter (or off it) is out. One room-space hitchhiker
// sometimes rides the ball into the living room. A level seats one to three
// heroes. Everything is built once; nothing is allocated after create().
export const JELLY_HITSTOP = .045;
// A jelly that is left standing snacks on spilled food and puffs up, to at
// most GROW_CAP times its starting size. Out jellies melt away in OUT_TIME.
export const GROW_CAP = 1.8, OUT_TIME = .9;
const LIMB_COLORS = [[.746, .36, 1], [.01, .938, .964], [1, .546, .068]];
const GOO = [0xb45cff, 0x2ff5d6, 0xff8a1a, 0x23c4ff, 0xff4789, 0x82f536, 0xffb415, 0xff4146, 0x9d61ff];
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

export function jellies(root, { PW, floor, glass, mood, audio, fx, emit, touchOnly = false }) {
  const half = PW * .475;
  const tray = touchOnly && partyTray(root, half, floor, glass, mood);
  let arrival = 0, intro = false, bounce = 0, party = 0;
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

  if (touchOnly) {
    for (const j of heroes) {
      const body = trio.groups[j.kind].children[0].children[0];
      j.selectModel = guestModel(j, body, j.kind === 0 && hat, limbs, glass);
    }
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
  const hitch = { active: false, size: .13, press: 0, x: 0, y: 0, z: 0, voice: 0 };
  const riderLimbs = [];
  rider.root.traverse(o => {
    if (o.isMesh && o.geometry.type === 'SphereGeometry') { o.visible = false; riderLimbs.push(o); }
  });
  const riderOpts = { pull: new T.Vector3(), press: 0, turn: 0, lean: 0, run: false, hug: true, smile: 0, gaze: 0 };

  const sphere = new T.SphereGeometry(1, 14, 10);
  const recessedLimbs = pool(root, sphere, gloss(mood, glass, { vertexColors: false }), 32);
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

  let time = 0, hatArc = 0, cheering = 0, hitchCool = 6, splatCool = 0, poke = 0;
  let captured = null, grabX = 0, grabY = 0, grabZ = 0, knocked = 0, splats = 0, eatenTotal = 0;
  const filtered = [], m4 = new T.Matrix4();
  const stats = {
    get knocked() { return knocked; }, get splats() { return splats; }, get eaten() { return eatenTotal; },
  };

  const scaleOf = j => j.size / tops[j.kind];
  const radiusOf = j => .42 * scaleOf(j);
  const topOf = b => b.y + b.hy - floor;
  function voice(type, j) {
    if (j.voice > 0) return;
    j.voice = .18;
    audio.voice(type, j.size, j.kind, j.character);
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
    if (touchOnly && j.perch) emit('free', j);
    j.perch = null;
    j.mode = 'fly';
    j.timer = 0;
    j.vx = vx; j.vy = vy; j.vz = vz;
    j.surprise = 1;
    voice('eep', j);
  }

  // Jelly Y is measured from the counter, effects use glass-local metres.
  const spill = new T.Vector3();
  // Touch play banks the rescue only upon reaching its assigned seat.
  function knockOut(j, sinking) {
    if (j.out) return;
    if (touchOnly && j.mode !== 'rescue') {
      j.mode = 'rescue';
      j.vx = j.vy = j.vz = 0;
      j.timer = 0;
      j.fromX = j.x; j.fromY = j.y; j.fromZ = j.z;
      j.press = .7;
      voice('whee', j);
      return;
    }
    j.out = true;
    knocked++;
    j.mode = touchOnly ? 'home' : sinking ? 'sink' : 'dazed';
    j.timer = 0;
    j.surprise = 1;
    j.press = .8;
    voice(sinking ? 'whee' : 'bloop', j);
    spill.set(j.x, floor + j.y + j.size * .23, j.z);
    fx.burst(spill, 22, 1.1, GOO[j.character ?? j.kind], PAT.jello, 1.3);
    if (!sinking && !touchOnly) fx.splat(j.x, j.z, .16 + .1 * j.size, GOO[j.character ?? j.kind]);
    emit('out', j, spill);
  }

  // Knocked toward the room: a ballistic hop that ends on the glass.
  function toGlass(j) {
    const t = .32, dist = Math.max(.2, -j.z - radiusOf(j) * .88);
    launchOff(j, 0, 4.9 * t + .3, dist / t);
  }

  // Wrecking ball vs jelly: a dent, then off it goes. The boss takes two.
  function strike(j, p) {
    const s = scaleOf(j), speed = Math.hypot(p.vx, p.vz);
    j.cool = .45;
    j.pokeX = (p.x - j.x) / s;
    j.pokeY = Math.max(.1, (p.y - floor - j.y) / s);
    j.press = 1; j.front = 1; j.surprise = 1;
    if (j.kind === 0) hatArc = 1;
    fx.burst(p, 16, 1.1, GOO[j.character ?? j.kind], PAT.jello, 1.4);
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
    if (!touchOnly && !hitch.active && hitchCool <= 0 && p.phase === 'out') attachHitch();
  }

  function attachHitch() {
    hitch.active = true;
    rider.root.visible = true;
    hitch.press = 0;
    hitchCool = 24;
    audio.voice('wait', .11, 4);
    emit('hitch', hitch);
  }
  function detachHitch(punt) {
    if (!hitch.active) return;
    hitch.active = false;
    rider.root.visible = false;
    captured = null;
    if (punt) {
      fx.burst(hitch, 18, 1, GOO[2], PAT.jello, 1.1);
      audio.voice('whee', .11, 3);
      emit('punt', hitch);
    }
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
        j.heading = 0;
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
      if (j.timer >= (touchOnly ? .95 : 1.8)) { j.cheeks = 0; j.mode = 'fly'; j.slip = true; j.vz = -1.4; j.vy = 1.2; j.vx = 0; }
    } else if (j.mode === 'rescue') {
      const t = Math.min(1, j.timer / .47);
      const u = t*t*(3-2*t);
      j.x = j.fromX + (j.slot - j.fromX)*u;
      j.z = j.fromZ + (tray.z - j.fromZ)*u;
      j.y = j.fromY + (tray.seatY - j.fromY)*t + 1.75*t*(1-t);
      j.heading += (Math.atan2(-j.slot, .8-tray.z) - j.heading) * (1-Math.exp(-14*dt));
      j.size = j.target = j.base + (.146 - j.base)*u;
      if (t === 1) knockOut(j, false);
    } else if (j.mode === 'home') {
      j.y = tray.seatY + (party > 0 ? .072 * Math.abs(Math.sin(party * 8)) : 0);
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
    // Perched jellies see the ball approaching.
    const closing = touchOnly && p.phase === 'out' && p.z > j.z;
    let fear = 0;
    if (STANDING[j.mode]) {
      if (closing) fear = Math.max(0, 1 - Math.hypot(p.x - j.x, p.z - j.z));
      else if (p.phase === 'held') fear = p.prog;
    }
    const shiver = fear * .06 * Math.sin(time * 41 + j.kind);
    node.position.set(j.x, floor + j.y, j.z);
    const tilt = touchOnly && j.perch ? j.perch.rz : 0;
    node.rotation.set(0, j.heading, shiver + .48 * tilt);
    if (intro && j.perch && j.mode === 'perch') {
      node.rotation.x = .23 * bounce;
      node.position.y += .038 * bounce;
    }
    node.scale.set(k, k, k);
    if (touchOnly) {
      j.reaction += dt;
      // Stretch around takeoff, turn towards the tray, and settle with
      // a damped landing. Compensate the other two axes for volume.
      let stretch = 1;
      if (j.mode === 'fly' || j.mode === 'arrive') {
        stretch += Math.min(.19, .044*Math.abs(j.vy));
        if (j.mode === 'fly') stretch -= .31*Math.exp(-15*j.timer)*Math.cos(31*j.timer);
        node.rotation.z -= .22*Math.tanh(j.vx);
      } else if (j.mode === 'rescue') {
        const u=Math.min(1,j.timer/.47), arc=Math.sin(Math.PI*u);
        node.rotation.z -= .29*arc*Math.tanh((j.slot-j.fromX)*3);
        node.rotation.x += .17*Math.sin(u*2*Math.PI);
        stretch += .114*Math.cos(u*2*Math.PI);
      } else if (j.mode === 'home') {
        stretch -= .31*Math.exp(-8*j.timer)*Math.cos(21*j.timer);
        node.rotation.z += .099*Math.sin(8*time+j.kind);
      } else if (j.mode === 'perch' && j.reaction >= 0 && j.reaction < .45) {
        const t = j.reaction, pulse = j.strength*Math.exp(-9*t);
        stretch -= .26*pulse*Math.cos(29*t);
        node.rotation.z -= j.lean*.39*pulse*Math.sin(23*t);
        node.position.y += .058*pulse*Math.max(0, Math.sin(20*t));
        fear = Math.max(fear, 1.6*pulse);
      } else if (j.mode === 'splat') {
        const flatten = .35+.16*Math.exp(-8*j.timer)*Math.cos(18*j.timer);
        node.scale.set(k*(1+flatten*.61),k*(1+flatten*.34),k*(1-flatten));
        node.position.z += radiusOf(j)*flatten*.8;
      }
      if (stretch !== 1) node.scale.set(k/Math.sqrt(stretch),k*stretch,k/Math.sqrt(stretch));
    }
    const u = j.mat.uniforms;
    u.surprise.value = Math.max(u.surprise.value, j.surprise, fear * 1.2);
    if (j.mode === 'home') {
      u.delight.value = 1;
      u.song.value = .55 + .36 * Math.sin(14*time);
    }
    if (intro && j.perch) u.up.value = -bounce;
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
      if (l.hidden || !l.owner.active || !l.owner.node.visible) continue;
      m4.multiplyMatrices(glass, l.mesh.matrixWorld);
      limbColor.copy(l.color);
      if (l.owner.glow > 0) limbColor.lerp(HOT, .6);
      recessedLimbs.putMatrix(m4, limbColor, PAT.jello);
    }
    recessedLimbs.flush();
    roomLimbs.clear(); riderFar.clear();
    if (hitch.active) {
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
    j.x = p.x; j.y = p.y + RADIUS * .78; j.z = p.z;
    rider.root.position.set(p.x, p.y + RADIUS * .78 - p.weightDip, p.z);
    rider.root.rotation.set(-.2 + .1 * Math.sin(time * 6), Math.atan2(-p.vx, 1) * .3, .25 * Math.sin(time * 5));
    rider.root.scale.setScalar(k);
    // Poke and squish with bare fingers, or pinch the crown and pull taffy.
    let press = 0, surprise = 0;
    const headY = p.y + RADIUS * .78 + j.size * .85;
    for (let i = 0; i < touches.length; i++) {
      const t = touches[i];
      const tx = t.x, ty = t.y, tz = (t.d ?? t.z) - glassZ;
      if (!Number.isFinite(tx + ty + tz)) continue;
      const cy = p.y + RADIUS * .78 + j.size * .45;
      const d = Math.hypot(tx - p.x, ty - cy, tz - p.z);
      if (d < j.size * .65) {
        press = Math.max(press, Math.min(1, (j.size * .65 - d) / (j.size * .35)));
        surprise = 1;
      }
      let pinching = false;
      for (let h = 0; h < hands.length; h++) {
        const hand = hands[h];
        if (hand.id === t.id) pinching = hand.active || (hand.shape?.pinch ?? 0) > .7;
      }
      if (!captured && pinching && Math.hypot(tx - p.x, ty - headY, tz - p.z) < .07) {
        captured = t.id; grabX = tx; grabY = ty; grabZ = tz;
        audio.voice('eep', j.size, 3);
      }
      if (captured === t.id) {
        if (!pinching) { captured = null; j.press = .8; audio.voice('bloop', j.size, 3); continue; }
        riderOpts.pull.set((tx - grabX) / k, (ty - grabY) / k, (tz - grabZ) / k).clampScalar(-.7, .9);
        surprise = 1;
      }
    }
    if (!captured) riderOpts.pull.multiplyScalar(Math.exp(-14 * dt));
    if (press > .2 && poke <= 0) { audio.voice('squeak', j.size, 3); poke = .35; }
    j.press = Math.max(0, j.press - dt * 3);
    riderOpts.press = Math.max(press, j.press);
    riderOpts.smile = .6 + .4 * Math.sin(time * 11);
    rider.update(dt, riderOpts);
    riderBody.material.uniforms.surprise.value = Math.max(surprise, .6);
    riderBody.material.uniforms.roundVowel.value = 1;
    // A hard swing back into the portal punts the hitchhiker home.
    if (p.phase === 'out' && p.z < -.3 && Math.hypot(p.vx, p.vz) > 1.2) detachHitch(true);
  }

  const state = {
    heroes, hitch, stats,
    get captured() { return captured; },
    get perched() {
      for (let i = 0; i < 3; i++) if (heroes[i].active && heroes[i].perch) return true;
      return false;
    },
    get standing() {
      let n = 0;
      for (let i = 0; i < 3; i++) if (heroes[i].active && !heroes[i].out) n++;
      return n;
    },
  };
  return {
    state, attachHitch,
    // A ripple reaches nearby survivors a beat after the first contact.
    react(p) {
      for (const j of heroes) {
        if (!j.active || j.mode !== 'perch') continue;
        const distance = Math.hypot(j.x-p.x, j.z-p.z);
        j.reaction = -.065*distance;
        j.lean = Math.tanh(7*(j.x-p.x));
        j.strength = Math.max(0,1-distance/1.35);
      }
    },
    wobble(perch) {
      for (let i = 0; i < heroes.length; i++) {
        const j = heroes[i];
        if (!j.active || !j.perch || j.out || (perch && j.perch !== perch)) continue;
        j.surprise = 1;
        j.press = .81;
        j.heading = j.x > 0 ? -.49 : .49;
      }
    },
    // Seat a level's crew on their perch blocks. They drop in one by one.
    celebrate() { party = Math.PI / 2; },
    setup(crew, blocks, delay = 0) {
      arrival = party = 0;
      intro = touchOnly && crew.length === 1;
      detachHitch(false);
      for (let i = 0; i < 3; i++) hide(heroes[i]);
      for (let i = 0; i < crew.length; i++) {
        const c = crew[i], j = heroes[c.kind];
        j.active = true; j.out = false;
        if (touchOnly) {
          j.reaction = 1;
          j.slot = tray.slot(i, crew.length);
          j.character = c.character;
          j.selectModel(j.character);
        }
        j.perch = blocks[c.on];
        j.size = j.target = j.base = c.size;
        j.hp = c.hp;
        j.grow = j.eaten = j.melt = j.press = j.cheeks = j.glow = 0;
        j.heading = 0; j.vx = j.vz = 0; j.vy = 0;
        // In touch play a broken perch stays defeated. No landing on a
        // neighbouring jelly or on a stump below the ball's return arc.
        j.slip = touchOnly;
        j.mode = 'arrive';
        j.wait = delay + (touchOnly ? .07 : .35) * i;
        j.cool = j.voice = j.surprise = 0;
        j.timer = 0;
        seat(j);
        j.y = topOf(j.perch) + (touchOnly ? .36 : 1.1);
        j.node.visible = false;
      }
    },
    // Keep a pinched hitchhiker's hand away from the ball's grab logic.
    filter(hands) {
      filtered.length = 0;
      for (let i = 0; i < hands.length; i++) if (hands[i].id !== captured) filtered.push(hands[i]);
      return filtered;
    },
    // Swept ball contact during the physics step. Returns the hitstop.
    collide(prev, p) {
      // A slow docking ball only nudges past; real swings strike.
      if ((p.phase !== 'out' && p.phase !== 'return') || p.vx * p.vx + p.vz * p.vz < 1.44) return 0;
      let freeze = 0;
      for (let a = 0; a < 3; a++) {
        const j = heroes[a];
        if (!j.active || j.out || (touchOnly && !j.perch) || j.cool > 0 || j.mode === 'hidden' || (j.mode === 'arrive' && j.wait > 0)) continue;
        const h = j.size, r = radiusOf(j), cy = floor + j.y + h * .45;
        let hit = false;
        for (let s = 0; s <= 2 && !hit; s++) {
          const u = s / 2;
          const bx = prev.x + (p.x - prev.x) * u, by = prev.y + (p.y - prev.y) * u, bz = prev.z + (p.z - prev.z) * u;
          const dx = (bx - j.x) / (r + RADIUS), dy = (by - cy) / (h * .5 + RADIUS), dz = (bz - j.z) / (r * .88 + RADIUS);
          hit = dx * dx + dy * dy + dz * dz < 1;
        }
        if (!hit) continue;
        strike(j, p);
        if (!freeze) {
          freeze = JELLY_HITSTOP;
          p.vx *= .92; p.vz *= .92;
        }
      }
      if (freeze && hitch.active && p.phase === 'out') detachHitch(true);
      return freeze;
    },
    // A fizzy soda geyser, gong boom or meteor shock throws nearby jellies.
    blast(b, range) {
      for (let a = 0; a < 3; a++) {
        const j = heroes[a];
        if (!j.active || j.out || !STANDING[j.mode] || (j.mode === 'arrive' && j.wait > 0)) continue;
        if (touchOnly && j.perch.section !== b.section) continue;
        const dx = j.x - b.x, dz = j.z - b.z, d = Math.hypot(dx, dz);
        if (d > range) continue;
        const k = 1 - d / range, n = Math.max(.05, d);
        launchOff(j, 1.8 * k * dx / n, 1.6 + 2 * k, 1.8 * k * dz / n - .3);
      }
    },
    // Rescue: the leftovers teeter, and every perched jelly loses its footing.
    shake(all = false) {
      let any = false;
      for (let a = 0; a < 3; a++) {
        const j = heroes[a];
        if (!j.active || j.out) continue;
        if (all) j.slip = true;
        if (j.mode !== 'perch' && j.mode !== 'munch' && !(all && j.mode === 'arrive')) continue;
        j.node.visible = true;
        // Tumble clear of the ledge, all the way down to the counter.
        const side = j.x > 0 || (j.x === 0 && a % 2) ? 1 : -1;
        // A star hit tosses the crew in staggered arcs onto the counter.
        // Keep them in view long enough to see their faces and landing.
        if (all) {
          const dx = side * Math.min(.43, Math.max(.06, (half - Math.abs(j.x)) * 1.4));
          launchOff(j, dx, 1.48 + .29 * j.kind, .38 + .13 * j.kind);
        } else launchOff(j, side * (1.1 + .4 * j.perch.hx), 1.3, -.2);
        j.slip = true;
        any = true;
      }
      return any;
    },
    // A swing that knocked nobody out: the survivors cheer and snack.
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
    update(dt, t, p, scene, touches, hands, glassZ) {
      time = t;
      if (touchOnly) {
        arrival += dt;
        party = Math.max(0, party - dt);
        bounce = intro && state.perched && arrival > .55 ? Math.max(0, Math.sin((arrival-.55)*8)) : 0;
      }
      poke -= dt; hitchCool -= dt; splatCool -= dt;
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
      if (hitch.active) ride(p, dt, touches, hands, glassZ);
      for (let i = 0; i < 3; i++) holders[i].updateMatrixWorld(true);
      if (hitch.active) rider.root.updateMatrixWorld(true);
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
