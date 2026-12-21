// Fruit Slice (Kas, 2026-12-07): wave or slash your bare hands through giant
// fruits that rise from the real floor, hang for a moment at chest height and
// fall again. One verb, no menus: even "play again" is a fruit to slice.
// Three hearts; a Grumpy Storm Cloud costs one if a hand touches it (it zaps
// the hand and storms off raining). Cuts in a row build a streak multiplier
// (x2/x3/x4); a rare critical cut is worth extra. Score and best (localStorage) on
// the wall. Specials: the Giant Rainbow Melon (hovers, four slashes to burst
// it into confetti) and the Frost Berry (5 s of slow motion).
// Layout: the dark backdrop, score board and wall splats live on the wall
// (`group`); fruits, hands' ribbons, juice and confetti live in the room
// (`free`, an unclipped SDK transform entity that copies the wall's pose, as
// in Throw!). Coordinates are wall-local metres, floor at floorY.
// SDK use: hands come from the wall's SDK hand tracking (index-tip and grip
// spaces of the SDK's XROrigin, converted to wall coordinates by PlaySystem);
// the eye is the SDK's XROrigin head. Custom on purpose: slicing needs fast
// swept-segment tests (a hand moves 3-5 cm a frame in a swipe), which the
// SDK's grab/poke interactions don't provide, and the flight is simple
// kinematics (Havok is off in this app, and the spec rules it out for Quest).
import { Group, Mesh, SphereGeometry, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending, Vector3, Quaternion, Matrix4 } from '@iwsdk/core';
import { canvasTex, textures, RAINBOW } from '../kit.js';
import { createFruitMeshes, FRUITS, FRUIT_INDEX, NORMAL_FRUITS, drawRainbowMelon } from './fruits.js';
import { createFx, createRibbon, createPopups } from './fx.js';
import { createCloudKit, createBolt, CLOUD_R, CLOUD_FLAT } from './cloud.js';
import { createHud, sliceBackdrop } from './hud.js';
import { createSliceAudio } from './audio.js';
import {
  G_FRUIT, SLICE_SPEED, BONK_SPEED, SLICE_PAD, LIVES, stepFlight, segDist, apexFor, launchTo,
  planWave, RAINBOW_POINTS, FROST_POINTS, readHigh, saveHigh, cutNormal, CALM_T,
  streakMult, CRIT_CHANCE, CRIT_POINTS, gravityFor, kickFor,
} from './logic.js';

const MAX_FRUITS = 16;
const HALF_G = 4.2;              // sliced halves fall a bit faster than whole fruit
const SLOW_T = 5, SLOW_K = 0.38; // Frost Berry: 5 s at 38% speed
const RAINBOW_R = 0.16, RAINBOW_HOVER = 7;
const AGAIN_SCALE = 1.45;
const LEFT_HEX = 0xffd000, RIGHT_HEX = 0x00f0ff;
const SIDES = ['left', 'right'];

const storage = () => { try { return window.localStorage; } catch { return null; } };

export default {
  create({ PW, PH, group, world = null, head = null, space = null, listener = null }) {
    // ---- frames: wall <-> world (as in Throw!) ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const wallPos = new Vector3(), wallQ = new Quaternion(), wallS = new Vector3();
    let floorY = -1.4;
    const readFrame = () => { toWorld.decompose(wallPos, wallQ, wallS); floorY = -wallPos.y; };
    readFrame();
    const toWall = toWorld.clone().invert();
    const free = new Group();
    const freeEntity = world?.createTransformEntity ? world.createTransformEntity(free) : null;
    if (freeEntity) { free.position.copy(wallPos); free.quaternion.copy(wallQ); } else group.add(free);
    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements, b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      if (!moved) return;
      toWorld.copy(group.matrixWorld); toWall.copy(toWorld).invert(); readFrame();
      if (freeEntity) { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
    }
    const eye = new Vector3(0, floorY + 1.45, 1.2);
    function readEye() {
      if (head) { head.getWorldPosition(eye).applyMatrix4(toWall); if (!Number.isFinite(eye.y)) eye.set(0, floorY + 1.45, 1.2); }
      else eye.set(0, floorY + 1.45, 1.2);
      // a player standing behind a free-standing wall still gets fruit in front of it
      if (eye.z < 0.6) eye.z = 0.6;
    }
    const mode = () => { try { return space?.()?.mode ?? 'front'; } catch { return 'front'; } };

    // ---- wall: backdrop, score board ----
    group.add(sliceBackdrop(PW, PH));
    const hud = createHud(PW, PH); group.add(hud.mesh);
    // Frost Berry slow motion: frost creeps in from the wall's edges (one additive plane, hidden otherwise)
    const frostTex = canvasTex(512, Math.max(64, Math.round(512 * PH / PW)), (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.62);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(150,225,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(230,250,255,.9)'; g.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const edge = i % 4, t = (i * 37 % 100) / 100;
        let x = edge === 0 ? t * w : edge === 1 ? w : edge === 2 ? t * w : 0, y = edge === 0 ? 0 : edge === 1 ? t * h : edge === 2 ? h : t * h;
        const ang = Math.atan2(h / 2 - y, w / 2 - x);
        for (let k = 0; k < 4; k++) { const nx = x + Math.cos(ang + (k % 2 ? 0.5 : -0.5)) * 18, ny = y + Math.sin(ang + (k % 2 ? 0.5 : -0.5)) * 18; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; }
      }
    });
    const frostGeo = new PlaneGeometry(PW, PH);
    const frostMat = new MeshBasicMaterial({ map: frostTex, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const frostPane = new Mesh(frostGeo, frostMat); frostPane.position.z = 0.008; frostPane.renderOrder = 4; frostPane.visible = false; group.add(frostPane);

    // ---- room: fruit, effects, ribbons, pop-ups, fish ----
    const meshes = createFruitMeshes(free, MAX_FRUITS * 2 + 4);
    const fx = createFx({ free, wallParent: group, PW, PH, floor: () => floorY, mode });
    const ribbons = { left: createRibbon(free, LEFT_HEX), right: createRibbon(free, RIGHT_HEX) };
    const popups = createPopups(free);
    const audio = createSliceAudio({ parent: free, listener });
    const cloudKit = createCloudKit(), bolt = createBolt(free);
    // the rainbow melon: its own sphere and a canvas that gets cracks as it is hit
    const rainbowTex = canvasTex(512, 256, (g, w, h) => drawRainbowMelon(g, w, h, 0));
    const rainbowGeo = new SphereGeometry(RAINBOW_R, 40, 28);
    const rainbowMat = new MeshStandardMaterial({ map: rainbowTex, emissiveMap: rainbowTex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35 });
    const rainbowMesh = new Mesh(rainbowGeo, rainbowMat); rainbowMesh.visible = false; free.add(rainbowMesh);
    // the pulsing ring round the Play Again melon
    const ringGeo = new PlaneGeometry(1, 1);
    const ringMat = new MeshBasicMaterial({ map: textures().ring, color: 0x7dff6a, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const againRing = new Mesh(ringGeo, ringMat); againRing.visible = false; againRing.renderOrder = 5; free.add(againRing);

    // ---- pools (all made now; nothing is allocated while playing) ----
    const v3 = () => new Vector3();
    const fruits = [];
    for (let i = 0; i < MAX_FRUITS; i++) fruits.push({
      on: false, type: 0, scale: 1, special: null, split: false, delay: 0, t: 0, flash: 0, hover: 0, apexY: 0,
      pos: v3(), vel: v3(), q: new Quaternion(), axis: v3(), spin: 0,
      halves: [0, 1].map(() => ({ pos: v3(), vel: v3(), q: new Quaternion(), axis: v3(), spin: 0, bounced: false, rest: 0 })),
      leafHalf: 0, g: G_FRUIT, hold: 0, cut: v3(),
    });
    const clouds = [0, 1].map(() => {
      const c = cloudKit.make(); c.group.visible = false; free.add(c.group);
      return { ...c, on: false, state: 'drift', t: 0, delay: 0, pos: v3(), vel: v3(), dir: 1, y0: 0, flick: 0, puff: 0 };
    });
    const rainbow = { on: false, phase: 'rise', t: 0, hits: 0, cd: 0, shake: 0, pos: v3(), vel: v3(), home: v3(), rot: 0 };
    const hand = side => ({ buzz: null, side, seen: false, tip: v3(), prev: v3(), grip: v3(), gprev: v3(), dir: v3(), speed: 0, raw: 0, whoosh: 0, sweepN: 0, sweepT: -9, hasGrip: false, gseen: false });
    const H = { left: hand('left'), right: hand('right') };

    const state = {
      phase: 'play', score: 0, best: readHigh(storage()), lives: LIVES, roundT: 0, newBest: false, hurt: 0,
      waveT: 1.2, rainbowT: 28, slowT: 0, overT: 0, againOut: false, sliced: 0, bonks: 0, frostSpark: 0, combos: 0, streak: 0, crits: 0,
    };
    let time = 0, disposed = false;
    const setPower = p => { ribbons.left.setPower(p); ribbons.right.setPower(p); };

    // ---- scratch ----
    const _n = { x: 0, y: 0, z: 0 }, _seg = v3(), _yw = v3(), _nv = v3(), _dq = new Quaternion(), _a = v3();
    const FLIP = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
    const wallArg = { PW, floorY };
    const randAxis = out => out.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();

    // ---- spawning ----
    function freeFruit() { return fruits.find(f => !f.on) ?? null; }
    function launchFruit(type, lane, delay = 0, opts = {}) {
      const f = freeFruit(); if (!f) return null;
      wallArg.floorY = floorY;
      const apex = opts.apex ?? apexFor(eye, lane, Math.random(), wallArg);
      const drift = opts.drift ?? (Math.random() < 0.5 ? -1 : 1) * (0.08 + Math.random() * 0.22);
      f.g = opts.special === 'again' ? G_FRUIT : gravityFor(FRUITS[type].mass);
      const L = launchTo(apex, floorY, drift, f.g);
      f.on = true; f.type = type; f.scale = opts.scale ?? 1; f.special = opts.special ?? null; f.split = false;
      f.delay = delay; f.t = 0; f.flash = 0; f.hover = 0; f.apexY = apex.y; f.leafHalf = Math.random() < 0.5 ? 0 : 1;
      f.pos.set(L.x, L.y, L.z); f.vel.set(L.vx, L.vy, L.vz);
      randAxis(_a); f.q.setFromAxisAngle(_a, Math.random() * 6.28); randAxis(f.axis); f.spin = 0.8 + Math.random() * 1.6;
      return f;
    }
    // The Storm Cloud drifts in from one side at chest height and out the other
    // (it never arcs up from the floor like fruit).
    function launchCloud(lane, delay) {
      const c = clouds.find(k => !k.on); if (!c) return;
      wallArg.floorY = floorY;
      const apex = apexFor(eye, lane * 0.5, Math.random() * 0.6, wallArg);
      c.dir = Math.random() < 0.5 ? 1 : -1;
      c.on = true; c.state = 'drift'; c.t = 0; c.delay = delay; c.puff = 0; c.flick = 0;
      c.pos.set(eye.x - c.dir * 1.15, apex.y, apex.z); c.y0 = apex.y;
      c.vel.set(c.dir * (0.34 + Math.random() * 0.08), 0, 0);
      c.group.scale.setScalar(0.01); c.group.visible = false;
    }
    function launchRainbow() {
      if (rainbow.on) return;
      wallArg.floorY = floorY;
      const apex = apexFor(eye, (Math.random() - 0.5) * 0.6, 0, wallArg);
      const L = launchTo(apex, floorY, 0.05);
      rainbow.on = true; rainbow.phase = 'rise'; rainbow.t = 0; rainbow.hits = 0; rainbow.cd = 0; rainbow.shake = 0; rainbow.rot = 0;
      rainbow.pos.set(L.x, L.y, L.z); rainbow.vel.set(L.vx, L.vy, L.vz); rainbow.home.set(apex.x, apex.y, apex.z);
      redrawRainbow(0); rainbowMesh.visible = true; audio.launch(rainbow.pos);
    }
    function redrawRainbow(cracks) {
      const g = rainbowTex.image.getContext('2d');
      drawRainbowMelon(g, rainbowTex.image.width, rainbowTex.image.height, cracks); rainbowTex.needsUpdate = true;
    }
    function spawnWave() {
      const plan = planWave(state.roundT, state.score);
      const n = plan.fruits;
      for (let i = 0; i < n; i++) {
        const lane = n === 1 ? (Math.random() - 0.5) * 0.8 : -0.9 + 1.8 * i / (n - 1) + (Math.random() - 0.5) * 0.15;
        const type = NORMAL_FRUITS[Math.floor(Math.random() * NORMAL_FRUITS.length)];
        launchFruit(type, lane, i * 0.22 + Math.random() * 0.1);
      }
      if (plan.frost) launchFruit(FRUIT_INDEX.frost, (Math.random() - 0.5) * 1.6, n * 0.22 + 0.2);
      if (plan.animal) launchCloud((Math.random() - 0.5) * 1.4, n * 0.22 + 0.15);
      state.waveT = plan.gap * (0.85 + Math.random() * 0.3);
    }

    // ---- slicing ----
    function sliceFruit(f, h) {
      const r = meshes.radius(f.type, f.scale);
      // the cut: along the swipe as the player sees it
      _seg.copy(h.dir); if (_seg.lengthSq() < 1e-8) _seg.set(1, 0, 0);
      cutNormal(_seg.x, _seg.y, _seg.z, eye.x - f.pos.x, eye.y - f.pos.y, eye.z - f.pos.z, _n);
      _nv.set(_n.x, _n.y, _n.z);
      // turn the fruit (the least turn) so its seam lies along the cut
      _yw.set(0, 1, 0).applyQuaternion(f.q);
      if (_yw.dot(_nv) < 0) _nv.negate();
      _dq.setFromUnitVectors(_yw, _nv); f.q.premultiply(_dq);
      _a.crossVectors(_nv, _seg); if (_a.lengthSq() < 1e-8) _a.set(0, 0, 1); _a.normalize();
      const F = FRUITS[f.type], mass = F.mass, crit = f.special !== 'again' && !F.special && state.phase === 'play' && Math.random() < CRIT_CHANCE;
      // weight: heavy halves barely part, light ones fly off with the swing
      const kick = (0.75 + Math.random() * 0.25) * kickFor(mass) * (crit ? 1.4 : 1), push = Math.min(1.2, h.speed * 0.25) / mass;
      f.halves.forEach((hf, i) => {
        const s = i === 0 ? 1 : -1;
        hf.pos.copy(f.pos).addScaledVector(_nv, s * r * 0.04);
        hf.vel.copy(f.vel).multiplyScalar(0.35).addScaledVector(_nv, s * kick).addScaledVector(_seg, 0.3 + push);
        hf.vel.y += 0.35 / Math.sqrt(mass);
        hf.q.copy(f.q); if (i === 1) hf.q.multiply(FLIP);
        hf.axis.copy(_a); hf.spin = s * (5 + Math.random() * 3);
        hf.bounced = false; hf.rest = 0;
      });
      // hit-stop: the halves hold at the cut for a beat before they fly
      f.split = true; f.t = 0; f.hold = crit ? 0.09 : 0.055; f.cut.copy(_nv);
      const pulp = F.pulp;
      fx.juice(f.pos.x, f.pos.y, f.pos.z, pulp, f.special === 'again' ? 46 : crit ? 44 : 28, _nv.x, _nv.y, _nv.z, 1);
      // the slash mark along the cut, in the hand's colour
      const hc = crit ? 0xffd000 : h.side === 'left' ? 0xffe680 : 0x9ff8ff;
      fx.slash(f.pos.x, f.pos.y, f.pos.z, _seg.x, _seg.y, _seg.z, r * (crit ? 4 : 3), hc, crit ? 0.06 : 0.035);
      // seeds and pips spill out
      fx.seeds(f.pos.x, f.pos.y, f.pos.z, F.seed, F.seeds, F.seeds === 1 ? r * 0.28 : F.id === 'coconut' ? 0.016 : 0.009, f.vel.x * 0.3, 0, f.vel.z * 0.3);
      fx.sparkle(f.pos.x, f.pos.y, f.pos.z, 0xffffff, 6, 0.5, 0.02, 0.4, 0);
      fx.sparkle(f.pos.x, f.pos.y, f.pos.z, 0xffffff, 1, 0, r * 2.4, 0.16, 0); // a bright flash at the cut
      h.buzz?.(0.45, 35); // a click in a controller (hands have no motor)
      state.sliced++;
      if (f.special === 'again') { audio.slice(1, f.pos, F.crunch, mass); restart(); return; }
      if (state.phase !== 'play') { audio.slice(1, f.pos, F.crunch, mass); return; }
      // combo: fruits sliced in one swift sweep of this hand
      h.sweepN = time - h.sweepT < 0.45 ? h.sweepN + 1 : 1; h.sweepT = time;
      // streak: fruits cut in a row; the multiplier climbs x2, x3, x4
      const before = streakMult(state.streak); state.streak++; const mult = streakMult(state.streak);
      state.score += mult;
      if (mult > before) { popups.show('x' + mult, f.pos.x, f.pos.y + 0.12, f.pos.z); audio.streakUp(mult, hud.mesh.position); setPower(mult); }
      if (h.sweepN >= 2) { state.score += mult; state.combos++; popups.show(h.sweepN, f.pos.x, f.pos.y, f.pos.z); fx.sparkle(f.pos.x, f.pos.y + 0.05, f.pos.z, 0xffd000, 12, 0.6, 0.025, 0.7, 0.1); }
      audio.slice(h.sweepN, f.pos, F.crunch, mass, state.streak);
      if (crit) {
        state.score += CRIT_POINTS * mult; state.crits++;
        popups.show('crit', f.pos.x, f.pos.y - 0.05, f.pos.z); audio.crit(f.pos);
        fx.sparkle(f.pos.x, f.pos.y, f.pos.z, 0xffd000, 24, 1.0, 0.03, 0.8, 0.1);
        fx.sparkle(f.pos.x, f.pos.y, f.pos.z, 0xffffff, 1, 0, r * 4, 0.22, 0);
        h.buzz?.(1, 70);
      }
      if (FRUITS[f.type].special === 'frost') {
        state.score += FROST_POINTS - 1; state.slowT = SLOW_T; audio.frost(f.pos);
        fx.sparkle(f.pos.x, f.pos.y, f.pos.z, 0xbff4ff, 40, 0.9, 0.03, 1.6, -0.05);
        // a few lazy extra fruits drift up for an easy combo
        for (let i = 0; i < 4; i++) launchFruit(NORMAL_FRUITS[Math.floor(Math.random() * NORMAL_FRUITS.length)], -0.8 + i * 0.53, 0.25 + i * 0.12);
      }
    }
    // touched: the cloud zaps the hand (a bolt from cloud to hand), puffs up,
    // goes dark and rains, and floats away up and back
    function zap(c, h) {
      c.state = 'zapped'; c.t = 0; c.puff = 0;
      c.vel.set(c.dir * 0.15, 0.22, -0.25);
      bolt.strike(c.pos, h.tip, eye);
      audio.zap(c.pos); state.bonks++; h.buzz?.(1, 160);
      fx.sparkle(h.tip.x, h.tip.y, h.tip.z, 0xfff6a0, 16, 0.5, 0.025, 0.5, 0.2);
      h.sweepN = 0; state.streak = 0; setPower(1);
      if (state.phase !== 'play') return;
      state.lives = Math.max(0, state.lives - 1); state.hurt = 0.7;
      // the lost heart bursts on the wall
      hud.heartPos(state.lives, _a); fx.sparkle(_a.x, _a.y, _a.z, 0xff3b6b, 18, 0.35, 0.025, 0.8, 0.15);
      if (state.lives === 0) gameOver();
    }
    function hitRainbow() {
      rainbow.hits++; rainbow.cd = 0.28; rainbow.shake = 0.35;
      state.score += RAINBOW_POINTS[Math.min(3, rainbow.hits - 1)];
      const p = rainbow.pos;
      if (rainbow.hits < 4) {
        redrawRainbow(rainbow.hits); audio.rainbowHit(rainbow.hits, rainbow.pos);
        fx.juice(p.x, p.y, p.z, RAINBOW[rainbow.hits * 2 % RAINBOW.length], 14, 0, 1, 0, 0.8);
        fx.sparkle(p.x, p.y, p.z, 0xffffff, 10, 0.5, 0.025, 0.6, 0);
        return;
      }
      // the fourth slash: burst into a room-wide confetti shower
      audio.rainbowBurst(rainbow.pos); rainbow.on = false; rainbowMesh.visible = false;
      for (const c of [0xff4d6d, 0xffe14d, 0x3fb6ff, 0x5ee05a]) fx.juice(p.x, p.y, p.z, c, 12, 0, 1, 0, 1.2);
      fx.confetti(p.x, p.y, p.z, 110, 2.0);
      fx.confetti(eye.x, eye.y + 0.7, eye.z - 0.5, 140, 0.3, 2.6);
      fx.sparkle(p.x, p.y, p.z, 0xffffff, 30, 1.2, 0.035, 1.1, 0.1);
    }

    // ---- round flow ----
    function gameOver() {
      state.phase = 'over'; state.overT = 0; state.againOut = false;
      state.newBest = saveHigh(storage(), state.score);
      state.best = Math.max(state.best, readHigh(storage()), state.newBest ? state.score : 0);
      audio.gameOver(hud.mesh.position);
      if (state.newBest) {
        audio.fanfare(hud.mesh.position);
        fx.confetti(0, PH / 2 - 0.1, 0.25, 120, 1.8);
        fx.confetti(eye.x, eye.y + 0.6, eye.z - 0.5, 120, 0.3, 2.2);
      }
    }
    function restart() {
      state.phase = 'play'; state.score = 0; state.streak = 0; setPower(1); state.lives = LIVES; state.roundT = 0; state.newBest = false; state.hurt = 0;
      state.waveT = 1.0; state.rainbowT = 28 + Math.random() * 10; state.slowT = 0; state.againOut = false;
      againRing.visible = false;
      audio.restart(hud.mesh.position);
      fx.sparkle(eye.x, eye.y - 0.3, eye.z - 0.5, 0x7dff6a, 24, 0.9, 0.03, 0.9, 0);
    }
    function launchAgain() {
      // a giant watermelon floats up to chest height, about 40 cm in front of the wall
      const x = Math.max(-PW / 2 + 0.15, Math.min(PW / 2 - 0.15, eye.x));
      const apex = { x, y: Math.max(floorY + 0.7, eye.y - 0.3), z: 0.4 };
      const f = launchFruit(FRUIT_INDEX.watermelon, 0, 0, { apex, drift: 0.02, scale: AGAIN_SCALE, special: 'again' });
      if (f) { state.againOut = true; audio.launch(f.pos); }
    }

    // ---- hands ----
    function readHands(dt, touches, hands, fake) {
      for (const side of ['left', 'right']) {
        const h = H[side];
        const tp = fake?.side === side ? fake.to : touches.find(q => q.id === side);
        const gp = fake?.side === side ? null : hands.find(q => q.id === side);
        if (!tp) { h.seen = false; h.speed = 0; h.raw = 0; ribbons[side].hide(); audio.blade(side, 0, null); continue; }
        const wasSeen = h.seen;
        h.prev.copy(h.tip);
        if (fake?.side === side) { h.prev.set(fake.from.x, fake.from.y, fake.from.z); h.tip.set(fake.to.x, fake.to.y, fake.to.z); }
        else h.tip.set(tp.x, tp.y, tp.d);
        h.gprev.copy(h.grip); h.hasGrip = !!gp && h.gseen;
        if (gp) { h.grip.set(gp.x, gp.y, gp.z); h.gseen = true; h.buzz = gp.buzz; } else h.gseen = false;
        // a hand that was lost, or jumped (tracking glitch), starts a fresh trail
        const jump = h.tip.distanceTo(h.prev);
        if (fake?.side !== side && (!wasSeen || jump > 0.45)) { h.prev.copy(h.tip); h.gprev.copy(h.grip); h.hasGrip = false; }
        h.dir.subVectors(h.tip, h.prev);
        h.raw = dt > 0 ? h.dir.length() / dt : 0;
        if (h.dir.lengthSq() > 1e-10) h.dir.normalize();
        h.speed += (h.raw - h.speed) * Math.min(1, dt * 18);
        if (fake?.side === side) h.speed = h.raw;
        h.seen = true;
        if (h.speed < SLICE_SPEED * 0.8) h.sweepN = 0;
        ribbons[side].push(h.tip.x, h.tip.y, h.tip.z, h.speed, eye);
        audio.blade(side, h.speed, h.tip, streakMult(state.streak));
        h.whoosh -= dt;
        if (h.speed > 1.7 && h.whoosh <= 0) { h.whoosh = 0.4; audio.whoosh(Math.min(1, (h.speed - 1.5) / 2.5), h.tip); }
      }
    }
    // distance from a hand's sweep this frame (fingertip, and grip point) to p
    function handDist(h, p) {
      let d = segDist(h.prev.x, h.prev.y, h.prev.z, h.tip.x, h.tip.y, h.tip.z, p.x, p.y, p.z);
      if (h.hasGrip) d = Math.min(d, segDist(h.gprev.x, h.gprev.y, h.gprev.z, h.grip.x, h.grip.y, h.grip.z, p.x, p.y, p.z));
      return d;
    }

    // ---- the frame ----
    let fake = null;
    function update(dt, t, touches = [], hands = []) {
      if (disposed) return;
      dt = Math.min(dt, 0.05);
      time += dt;
      syncFrame(); readEye(); fx.setEye(eye);
      // slow motion (Frost Berry) eases in and out
      if (state.slowT > 0) state.slowT -= dt;
      const slowK = state.slowT > 0 ? (state.slowT > SLOW_T - 0.3 ? SLOW_K + (1 - SLOW_K) * (state.slowT - (SLOW_T - 0.3)) / 0.3 : state.slowT < 0.5 ? SLOW_K + (1 - SLOW_K) * (1 - state.slowT / 0.5) : SLOW_K) : 1;
      const sdt = dt * slowK;
      frostMat.opacity = (1 - slowK) / (1 - SLOW_K) * 0.55; frostPane.visible = frostMat.opacity > 0.01;
      state.hurt = Math.max(0, state.hurt - dt);

      readHands(dt, touches, hands, fake); fake = null;

      // ---- round ----
      if (state.phase === 'play') {
        state.roundT += sdt;
        state.waveT -= sdt;
        if (state.waveT <= 0) spawnWave();
        if (state.roundT > CALM_T + 5) { state.rainbowT -= sdt; if (state.rainbowT <= 0) { launchRainbow(); state.rainbowT = 38 + Math.random() * 15; } }
      } else {
        state.overT += dt;
        if (state.overT > 1.6 && !state.againOut && !fruits.some(f => f.on && f.special === 'again')) launchAgain();
      }
      if (state.slowT > 0) {
        state.frostSpark -= dt;
        if (state.frostSpark <= 0) { state.frostSpark = 0.05; fx.sparkle(eye.x + (Math.random() - 0.5) * 1.6, eye.y - 0.6 + Math.random() * 0.9, eye.z - 0.3 - Math.random() * 0.8, Math.random() < 0.5 ? 0xbff4ff : 0xffffff, 1, 0.05, 0.016, 2.2, -0.04); }
      }

      // ---- hits ----
      for (const side of ['left', 'right']) {
        const h = H[side]; if (!h.seen) continue;
        if (h.speed >= SLICE_SPEED) {
          for (const f of fruits) {
            if (!f.on || f.split || f.delay > 0) continue;
            if (handDist(h, f.pos) < meshes.radius(f.type, f.scale) + SLICE_PAD) sliceFruit(f, h);
          }
          if (rainbow.on && rainbow.cd <= 0 && handDist(h, rainbow.pos) < RAINBOW_R + SLICE_PAD) hitRainbow();
        }
        if (h.speed >= BONK_SPEED) for (const c of clouds) {
          if (c.on && c.state === 'drift' && c.delay <= 0 && c.t > 0.3 && handDist(h, c.pos) < CLOUD_R * 0.85) zap(c, h);
        }
      }

      // ---- fruits ----
      meshes.begin(); fx.beginFrame();
      for (const f of fruits) {
        if (!f.on) continue;
        if (f.delay > 0) { f.delay -= sdt; if (f.delay <= 0) { fx.ring(f.pos.x, f.pos.z, FRUITS[f.type].pulp, 0.18); audio.launch(f.pos); } continue; }
        f.t += sdt;
        const r = meshes.radius(f.type, f.scale);
        if (!f.split) {
          if (f.special === 'again' && f.vel.y <= 0 && f.pos.y >= f.apexY - 0.05) {
            // the Play Again melon hovers, bobbing, with a pulsing ring
            f.hover += dt; f.vel.set(0, 0, 0);
            f.pos.y = f.apexY + Math.sin(f.hover * 2.2) * 0.025;
            againRing.visible = true; againRing.position.copy(f.pos); againRing.lookAt(eye);
            const pulse = 1 + 0.12 * Math.sin(time * 4);
            againRing.scale.setScalar(r * 2.9 * pulse); ringMat.opacity = 0.55 + 0.35 * Math.sin(time * 4);
          } else stepFlight(f.pos, f.vel, sdt, f.g);
          _dq.setFromAxisAngle(f.axis, f.spin * sdt * (f.special === 'again' ? 0.3 : 1)); f.q.premultiply(_dq);
          if (f.vel.y < 0 && f.pos.y < floorY + r) {
            // a missed fruit lands softly and pops into a ring; it only ends the streak (quietly)
            fx.ring(f.pos.x, f.pos.z, FRUITS[f.type].pulp, 0.25); f.on = false;
            if (state.phase === 'play' && !f.special && state.streak) { state.streak = 0; setPower(1); }
            continue;
          }
          const glow = FRUITS[f.type].special === 'frost';
          // reach glow: a fruit brightens as a hand comes near it
          let near = 9;
          for (const side of SIDES) { const h = H[side]; if (h.seen) near = Math.min(near, h.tip.distanceTo(f.pos) - r); }
          const lit = Math.max(glow ? 0.25 : 0, 0.3 * Math.max(0, 1 - near / 0.2));
          meshes.half(f.pos, f.q, f.type, f.scale, false, lit, f.leafHalf === 0);
          meshes.half(f.pos, f.q, f.type, f.scale, true, lit, f.leafHalf === 1);
          if (glow) fx.glow(f.pos.x, f.pos.y, f.pos.z, r * 4.2, 0x6fdcff, 0.7 + 0.3 * Math.sin(time * 6));
          if (f.special === 'again') fx.glow(f.pos.x, f.pos.y, f.pos.z, r * 4, 0x7dff6a, 0.5 + 0.2 * Math.sin(time * 4));
          fx.shadow(f.pos.x, f.pos.y, f.pos.z, r);
        } else {
          let alive = false;
          const F = FRUITS[f.type];
          const holding = f.hold > 0; if (holding) f.hold -= dt;
          for (let i = 0; i < 2; i++) {
            const hf = f.halves[i];
            if (holding) {
              // hit-stop: held at the cut, just parting
              hf.pos.copy(f.pos).addScaledVector(f.cut, (i ? -1 : 1) * r * (0.04 + 0.3 * (0.06 - Math.max(0, f.hold))));
            } else {
              hf.vel.y -= HALF_G * (0.85 + 0.15 * F.mass) * sdt;
              hf.pos.addScaledVector(hf.vel, sdt);
              _dq.setFromAxisAngle(hf.axis, hf.spin * sdt); hf.q.premultiply(_dq);
              // juice dribbles off the cut for a moment
              if (f.t < 0.9 && Math.random() < 0.35 * sdt * 60) fx.drip(hf.pos.x, hf.pos.y - r * 0.2, hf.pos.z, F.pulp, hf.vel.y * 0.5 - 0.1);
            }
            if (hf.pos.y < floorY + r * 0.5) {
              hf.pos.y = floorY + r * 0.5;
              if (hf.vel.y < 0) {
                if (!hf.bounced) { fx.ring(hf.pos.x, hf.pos.z, F.pulp, 0.2 + r); fx.juice(hf.pos.x, floorY + 0.02, hf.pos.z, F.pulp, 4, 0, 1, 0, 0.4); if (F.mass >= 1 && i === 0) audio.thud(F.mass, hf.pos); }
                hf.bounced = true; hf.vel.y = Math.abs(hf.vel.y) * 0.32; hf.vel.x *= 0.6; hf.vel.z *= 0.6; hf.spin *= 0.5;
                if (hf.vel.y < 0.12) hf.vel.y = 0;
              }
            }
            const fade = f.t > 1.9 ? Math.max(0, 1 - (f.t - 1.9) / 0.5) : 1;
            if (fade > 0) alive = true;
            meshes.half(hf.pos, hf.q, f.type, f.scale * fade, false, holding ? 0.9 : f.t < 0.12 ? 0.5 : 0, f.leafHalf === i);
            fx.shadow(hf.pos.x, hf.pos.y, hf.pos.z, r * 0.8 * fade);
          }
          if (!alive) f.on = false;
        }
        f.flash = Math.max(0, f.flash - dt);
      }
      if (!fruits.some(f => f.on && f.special === 'again' && !f.split)) againRing.visible = false;
      meshes.end();

      // ---- rainbow melon ----
      if (rainbow.on) {
        rainbow.t += sdt; rainbow.cd -= dt; rainbow.shake = Math.max(0, rainbow.shake - dt);
        const p = rainbow.pos;
        if (rainbow.phase === 'rise') {
          stepFlight(p, rainbow.vel, sdt);
          if (rainbow.vel.y <= 0) { rainbow.phase = 'hover'; rainbow.t = 0; }
        } else if (rainbow.phase === 'hover') {
          p.x = rainbow.home.x + Math.sin(rainbow.t * 1.3) * 0.04; p.y = rainbow.home.y + Math.sin(rainbow.t * 2.1) * 0.03; p.z = rainbow.home.z;
          if (rainbow.t > RAINBOW_HOVER) { rainbow.phase = 'leave'; rainbow.vel.set(0, 0.2, 0); }
        } else {
          stepFlight(p, rainbow.vel, sdt);
          if (p.y < floorY + RAINBOW_R) { rainbow.on = false; rainbowMesh.visible = false; fx.ring(p.x, p.z, 0xffffff, 0.35); }
        }
        const sh = rainbow.shake > 0 ? rainbow.shake * 0.08 : 0;
        rainbowMesh.position.set(p.x + Math.sin(time * 70) * sh, p.y + Math.cos(time * 63) * sh, p.z);
        rainbow.rot += sdt * 0.8; rainbowMesh.rotation.set(0.3, rainbow.rot, 0.15);
        rainbowMesh.scale.setScalar(1 + rainbow.hits * 0.06 + sh * 2);
        rainbowMat.emissiveIntensity = 0.45 + rainbow.hits * 0.15 + sh * 6;
        fx.glow(p.x, p.y, p.z, RAINBOW_R * 4.5, RAINBOW[Math.floor(time * 3) % RAINBOW.length], 0.6);
        fx.shadow(p.x, p.y, p.z, RAINBOW_R);
      }

      // ---- storm clouds ----
      for (const c of clouds) {
        if (!c.on) continue;
        if (c.delay > 0) { c.delay -= sdt; continue; }
        if (!c.group.visible) { c.group.visible = true; audio.cloudLaunch(c.pos); }
        c.t += sdt;
        const R = CLOUD_R;
        let s = 1;
        if (c.state === 'drift') {
          // drifts across, bobbing, grumbling, lightning flickering inside, a light drizzle
          c.pos.x += c.vel.x * sdt; c.pos.y = c.y0 + Math.sin(c.t * 1.6) * 0.03;
          const out = c.dir * (c.pos.x - eye.x);          // how far past the player it has drifted
          s = Math.min(1, c.t / 0.5, Math.max(0, (1.45 - out) / 0.3));
          if (out > 1.45) { c.on = false; c.group.visible = false; continue; }
          c.flick -= sdt; if (c.flick < -1.2 - Math.random() * 2) c.flick = 0.12;
          c.mat.emissiveIntensity = c.flick > 0 ? (Math.floor(c.flick * 50) % 2 ? 0.9 : 0.2) : 0.04;
          if (Math.random() < 6 * sdt) fx.drip(c.pos.x + (Math.random() - 0.5) * R * 1.4, c.pos.y - R * CLOUD_FLAT * 0.5, c.pos.z, 0x9ec8ff, -0.9, 0.004, 0.05);
          c.group.rotation.set(0, Math.atan2(eye.x - c.pos.x, eye.z - c.pos.z), Math.sin(c.t * 2) * 0.05);
          c.pupils.position.x = Math.sin(time * 1.7) * 0.004 + (eye.x > c.pos.x ? 0.004 : -0.004);
          fx.glow(c.pos.x, c.pos.y, c.pos.z, R * 4.2, c.flick > 0 ? 0xfff6a0 : 0x5a6aa0, c.flick > 0 ? 0.6 : 0.3);
        } else {
          // zapped: puffs up dark, rains hard, floats away up and back, then fades
          c.puff = Math.min(1, c.puff + dt * 5);
          c.pos.addScaledVector(c.vel, sdt);
          s = (1 + 0.35 * c.puff) * (c.t < 1.4 ? 1 : Math.max(0, 1 - (c.t - 1.4) / 0.5));
          c.mat.emissiveIntensity = Math.random() < 0.15 ? 0.9 : 0.1;
          c.mat.color.setScalar(0.55);
          for (let k = 0; k < 3; k++) fx.drip(c.pos.x + (Math.random() - 0.5) * R * 1.6, c.pos.y - R * CLOUD_FLAT * 0.5, c.pos.z + (Math.random() - 0.5) * R * 0.6, 0x7fb0ff, -1.4, 0.005, 0.02);
          c.group.rotation.set(0, Math.atan2(eye.x - c.pos.x, eye.z - c.pos.z), Math.sin(c.t * 18) * 0.06);
          if (c.t > 1.9) { c.on = false; c.group.visible = false; c.mat.color.setScalar(1); continue; }
        }
        c.group.position.copy(c.pos);
        c.group.scale.set(s, s, s);
        fx.shadow(c.pos.x, c.pos.y, c.pos.z, R * Math.max(0.01, s));
      }
      bolt.update(dt, eye);

      // ---- effects, ribbons, board ----
      fx.update(sdt);
      fx.endFrame();
      popups.update(dt, eye);
      hud.draw(state);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      audio.dispose();
      meshes.dispose(); fx.dispose(); popups.dispose();
      ribbons.left.dispose(); ribbons.right.dispose();
      for (const c of clouds) { c.group.removeFromParent(); c.mat.dispose(); }
      cloudKit.dispose(); bolt.dispose();
      rainbowMesh.removeFromParent(); rainbowGeo.dispose(); rainbowMat.dispose(); rainbowTex.dispose();
      againRing.removeFromParent(); ringGeo.dispose(); ringMat.dispose();
      hud.dispose(); frostPane.removeFromParent(); frostGeo.dispose(); frostMat.dispose(); frostTex.dispose();
      free.removeFromParent();
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
    }

    const api = {
      update, dispose, state, fruits, clouds, rainbow, eye, free, group,
      get disposed() { return disposed; },
      // dev/test hooks: a swipe from a to b ({x,y,z}, wall coords) by one hand this frame
      swipe(side, from, to) { fake = { side, from, to }; },
      spawn(type = 'watermelon', lane = 0) { return launchFruit(FRUIT_INDEX[type] ?? 0, lane, 0); },
      spawnCloud(lane = 0) { launchCloud(lane, 0); },
      spawnRainbow() { launchRainbow(); },
      endRound() { state.lives = 1; gameOver(); state.lives = 0; },
      counts: () => ({ fruits: fruits.filter(f => f.on).length, ...fx.counts() }),
    };
    if (import.meta.env?.DEV) window.__slice = api;
    return api;
  },
};
