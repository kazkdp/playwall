// Beach Catch (Kas, 2026-12-09): a joyful catch-and-pass toy. The whole wall is an open window
// onto a deep sunlit cove, where a little beach companion runs across the sand to play
// catch with a big beach ball. No menus, no text, no score, no timer, no fail state: the
// companion's opening wave and gentle lob teach it in two seconds. Round 2 (Kas's Quest test):
// a pass counter on a hanging sign (a ball on the room floor starts it again), every pass and
// hit is helped into the companion's hands with a little lift (assistPass), no frame.
// Round 3: passes keep the child's own direction and strength (harder = deeper), a toss up
// from a hold, a dropped ball waits on the floor to be picked up, the companion is 30% smaller,
// faces the ball, and answers with slaps, volley kicks, headers and keepy-ups; real 3D waves.
//
// Play:
// - Catch with two open hands (cradle, no pinching), throw by pushing both hands forward. Every
//   throw is bent gently into the companion's hands (assistPass, logic.js). One fast palm bats the ball
//   back (PONK); a calm palm under a falling ball boops it up.
// - The companion reads every incoming ball and picks one of four returns: two-hand chest catch
//   and lob, low scoop, jumping overhead set, or a scramble one-hand slap for a fast bat; a ball
//   that strays (a drop through the window) gets a diving catch with dizzy eyes.
// - Every 3 passes in a row: new stripes on the ball, one more lantern bulb on the hut, a
//   celebration. A missed ball bounces softly on the floor (the count starts again), pops into
//   sparkles and a new one comes.
//
// Files: environment.js (the cove), sign.js (pass counter), companion.js (+ visorShader.js), ballAndHands.js (ball,
// hands, sparks), audio.js, logic.js (pure maths, unit-tested), hand-cutout.js (real hands show
// in front of the ball, Sand Carve's method).
// Coordinates: wall-local metres (x right, y up, +z into the room). The cove lives in the game
// group under its own stencil window; the ball and sparks live in `free`, an SDK transform
// entity copying the wall's pose, so they are never clipped by the hub.
// SDK use: hands and the eye come from the play system (SDK XROrigin spaces and hand joints);
// GLBs load with three's GLTFLoader on the main thread. Custom on purpose: catch/throw/bat need
// palm-velocity windows and swept tests the SDK's grab doesn't provide, and the flight is simple
// kinematics (Havok is off in this app).
import { Group, Vector3, Quaternion, Matrix4, InstancedMesh, Object3D, Mesh } from '@iwsdk/core';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeTree } from '../kit.js';
import { createCove, createLight, litMaterial, HUT } from './environment.js';
import { createSign } from './sign.js';
import { createCompanion } from './companion.js';
import { createBallAndHands } from './ballAndHands.js';
import { createBeachAudio } from './audio.js';
import { createHandCutout } from './hand-cutout.js';
import {
  G, BALL_R, LOB_T, PALM_R, BAT_SPEED, ZONE,
  windowFor, openingFor, assistPass, lobThroughWindow, returnTarget, chooseReturn, canCradle, segDist,
  slowFactor, isToss, releaseKind, rallyStep, zoneHalfWidth, THROW_SPEED,
} from './logic.js';
import { SCALE } from './companion.js';

import torsoUrl from './assets/companion_torso.glb?url';
import headUrl from './assets/companion_head.glb?url';
import handUrl from './assets/companion_hand.glb?url';
import footUrl from './assets/companion_foot.glb?url';
import hutUrl from './assets/beach_hut.glb?url';
import rockUrl from './assets/coastal_rock.glb?url';

const DIRECT = { slap: 1, bump: 1, kick: 1, header: 1 };       // returns hit straight back, no hold
const JUG_HOP = 0.5;                                  // s per keepy-up
const FOOT_SIDE = 0.04;                               // kicking foot's x offset (m, at 0.7 size)
const FLOOR_WAIT = 8;                                 // s a dropped ball waits on the room floor
const HUT_SPOT = { x: HUT.x + 0.95, z: HUT.z + 0.75 };
const SIDES = ['left', 'right'];

async function loadPart(loader, url) {
  const gltf = await loader.loadAsync(url);
  let mesh = null;
  gltf.scene.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
  if (!mesh) return null;
  mesh.updateWorldMatrix(true, false);
  const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  const map = mesh.material?.map ?? null;
  mesh.geometry.dispose();
  return { geometry, map, material: mesh.material };
}

export default {
  create({ PW, PH, group, world = null, head = null }) {
    // ---- frames: wall <-> world (as in Fruit Slice) ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const toWall = toWorld.clone().invert();
    const wallPos = new Vector3(), wallQ = new Quaternion(), wallS = new Vector3();
    let floorY = -1.4;
    const readFrame = () => { toWorld.decompose(wallPos, wallQ, wallS); floorY = -wallPos.y; };
    readFrame();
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
    const eye = new Vector3(0, floorY + 1.45, 1.3);
    function readEye() {
      if (head) { head.getWorldPosition(eye).applyMatrix4(toWall); if (!Number.isFinite(eye.y)) eye.set(0, floorY + 1.45, 1.3); }
      else eye.set(0, floorY + 1.45, 1.3);
      if (eye.z < 0.45) eye.z = 0.45;
    }
    readEye();

    // ---- the cove behind the wall, seen through the whole wall (Kas 2026-12-09: no frame) ----
    const opening = openingFor(PW, PH);
    const win = windowFor(PW, PH);
    // the sand is the room's floor carried on behind the wall, but always in view
    const sandY = Math.min(-PH / 2 - 0.02, Math.max(floorY, -PH / 2 - 1.3));
    const light = createLight();
    const nominalEye = { x: eye.x, y: eye.y, z: eye.z };
    const cove = createCove({ PW, PH, sandY, eye: nominalEye, opening, light, renderer: world?.renderer });
    group.add(cove.root);
    // the pass counter: a driftwood sign hanging just behind the glass, top left
    const sign = createSign({ PW, PH, light });
    cove.root.add(sign.root);
    for (const m of sign.materials) cove.materials.push(m);

    // ---- the companion and props (GLBs load on the main thread) ----
    let comp = null, ready = false, loadT = 0;
    const loader = new GLTFLoader();
    const parts = {};
    const extra = [];
    let disposed = false;
    Promise.allSettled([torsoUrl, headUrl, handUrl, footUrl, hutUrl, rockUrl].map(u => loadPart(loader, u))).then(res => {
      if (disposed) { for (const r of res) r.value?.geometry?.dispose(); return; }
      const [torso, headP, hand, foot, hut, rock] = res.map(r => (r.status === 'fulfilled' ? r.value : null));
      Object.assign(parts, { torso, head: headP, hand, foot });
      makeCompanion();
      if (hut) {
        const m = litMaterial(light, hut.map, 0xfff4e6);
        cove.materials.push(m);
        const mesh = new Mesh(hut.geometry, m);
        cove.hutGroup.add(mesh);
        extra.push(hut.geometry, m, hut.map);
      }
      if (rock) {
        const m = litMaterial(light, rock.map, 0xf2e2cc);
        cove.materials.push(m);
        // round 6 (Kas: rocks stood inside the hut): rocks frame the beach at the sides, just
        // outside the companion's zone, plus one at the far right on the waterline
        const side = z => zoneHalfWidth(z, PW) + 0.55;
        const spots = [[side(-1.4) + 0.2, -1.4, 1.5, 0.3], [side(-2.9) + 0.4, -2.9, 1.9, 2.1], [-side(-1.6) - 0.3, -1.6, 1.4, 4.0],
          [3.3, -4.6, 1.3, 1.2], [-side(-3.0) - 0.9, -3.0, 1.0, 5.2],
          // round 7: more up on the side dunes, so a look in from the side meets rocks and dunes
          [side(-0.8) + 1.7, -0.8, 1.8, 0.9], [-side(-0.9) - 1.8, -0.9, 1.7, 2.8], [side(-2.2) + 2.3, -2.2, 2.1, 5.5], [-side(-2.4) - 2.5, -2.4, 1.9, 1.7]].filter(([x, z]) => Math.hypot(x - HUT.x, z - HUT.z) > 1.6);
        const inst = new InstancedMesh(rock.geometry, m, spots.length);
        const o = new Object3D();
        spots.forEach(([x, z, s, r], i) => {
          o.position.set(x, sandY + cove.sandHeight(x, z) - 0.06 * s, z); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix();
          inst.setMatrixAt(i, o.matrix);
        });
        inst.frustumCulled = false;
        cove.root.add(inst);
        extra.push(rock.geometry, m, rock.map);
      }
      cove.applyStencil();
    });
    function makeCompanion() {
      if (comp) return;
      comp = createCompanion({ light, parts, sandHeight: cove.sandHeight, sandY });
      comp.facePoint = eye;
      for (const m of comp.materials) cove.materials.push(m);
      for (const k of ['torso', 'head', 'hand', 'foot']) if (parts[k]) extra.push(parts[k].geometry, parts[k].map);
      cove.root.add(comp.root);
      cove.applyStencil();
      ready = true;
    }

    const balls = createBallAndHands({ free, opening, floorY });
    const audio = createBeachAudio();
    audio.start();
    const handCutout = createHandCutout(world);

    // ---- state ----
    const ball = {
      p: new Vector3(HUT_SPOT.x, sandY + 0.5, HUT_SPOT.z), v: new Vector3(),
      state: 'companion', by: 'companion', fast: false, bounces: 0, spin: 0, grace: 0, heldBy: null, sepT: 0,
      floorT: 0, near: 0, jug: null, bob: false,
    };
    let rally = { passes: 0, bulbs: 0, palette: 0 };
    let plan = null, planT = 0;           // companion's plan for the ball in flight
    let holdT = 0;                        // how long the player has held the ball
    let waitStage = 0;
    let celebrations = 0;
    let dusk = 0;
    let readyStyle = 'bounce', idleStyle = 'ask';
    let script = null;
    let time0 = 0;
    const tmp = new Vector3(), tmp2 = new Vector3(), backPt = new Vector3();
    let passesSinceBack = 0;
    const mid = new Vector3(), midV = new Vector3();
    const headInv = new Matrix4();
    const hp = { x: 0, y: 0, z: 0 };
    const from = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 };

    // a wall-local point in head-local space, for the 3D sounds
    function at(p) {
      tmp2.copy(p).applyMatrix4(toWorld).applyMatrix4(headInv);
      hp.x = tmp2.x; hp.y = tmp2.y; hp.z = tmp2.z;
      return hp;
    }

    // ---- scripts: short timed sequences for the companion ----
    function run(steps) { script = { steps, i: -1, t: 0 }; next(); }
    function next() {
      if (!script) return;
      script.i++; script.t = 0;
      const s = script.steps[script.i];
      if (!s) { script = null; if (ball.state === 'gone' && comp) freshBall(); return; }
      const mine = script;
      s.go?.();
      // a step may have started another script
      if (script === mine && s.dur === 0) next();
    }
    function stepScript(dt) {
      if (!script) return;
      script.t += dt;
      const s = script.steps[script.i];
      if (!s) { script = null; if (ball.state === 'gone' && comp) freshBall(); return; }
      if ((s.dur != null && script.t >= s.dur) || (s.until && s.until())) next();
    }

    // ---- the companion throws ----
    function release(kind) {
      if (!comp) return;
      comp.ballPoint(tmp);
      from.x = tmp.x; from.y = tmp.y; from.z = tmp.z;
      returnTarget(eye, to);
      const lob = lobThroughWindow(from, to, win, LOB_T[kind] ?? 1.4, G);
      ball.p.copy(tmp);
      if (lob) ball.v.set(lob.v.x, lob.v.y, lob.v.z); else ball.v.set(0, 2.5, 2.2);
      ball.state = 'flight'; ball.by = 'companion'; ball.fast = false; ball.bounces = 0; ball.spin = 4;
      comp.holding = false;
      comp.pose('rest');
      comp.play('lob', 0.3);
      comp.visor.set('neutral');
      plan = null;
      audio.thump(at(ball.p), 0.6);
      audio.chirp(kind === 'slap' ? 'cheer' : 'default', at(ball.p));
    }
    // ---- variety (round 4, Kas: "he goes to the same place and pose, it's repetitive") ----
    // a fresh spot to wait at every pass, never right where it stood last time
    const lastSpot = { x: 0, z: -2.3 };
    function homeSpot() {
      let x = 0, z = -2.3;
      for (let i = 0; i < 8; i++) {
        z = -1.95 - Math.random() * 1.05;
        x = (Math.random() * 2 - 1) * zoneHalfWidth(z, PW) * 0.55;
        if (Math.hypot(x - lastSpot.x, z - lastSpot.z) > 0.45) break;
      }
      lastSpot.x = x; lastSpot.z = z;
      return lastSpot;
    }
    const goHome = (speed = 1.7) => { const h = homeSpot(); comp.runTo(h.x, h.z, speed); };
    // pick from a list, not the same as last time
    const lastPick = {};
    function pick(key, list) {
      let v = list[Math.floor(Math.random() * list.length)];
      if (v === lastPick[key] && list.length > 1) v = list[(list.indexOf(v) + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length];
      lastPick[key] = v;
      return v;
    }
    const chirpAt = (k, y = 0.6) => audio.chirp(k, at(tmp.set(comp.x, sandY + y, comp.z)));
    const confetti = () => {
      tmp2.set(comp.x, sandY + 0.75, comp.z);
      balls.sparks.burst(tmp2, 18, [0xff5a3c, 0xffd23f, 0x3cc8ff, 0x7cff6b, 0xff7ad9], 1.6, 0.9);
      balls.sparks.ring(tmp2, 0xfff1c1, 0.5, 0.5);
    };
    // a playful tease before a throw: a pump fake, a dribble, a spin, keepy-ups, or straight in
    function teaseSteps(kind) {
      const t = pick('tease', kind === 'opening' || kind === 'fresh' ? ['pump', 'dribble', 'spin', 'juggle'] : ['plain', 'plain', 'pump', 'dribble', 'spin']);
      if (t === 'pump') return [
        { dur: 0.3, go: () => { comp.play('windup', 0.3); comp.visor.set('focused'); } },
        { dur: 0.45, go: () => { comp.pose('present'); comp.visor.set('happy', 0.6); comp.tilt(0.3); chirpAt('surprised'); } },
        { dur: 0.05, go: () => { comp.pose('rest'); comp.tilt(0); } },
      ];
      if (t === 'dribble') return [
        { dur: 0.4, go: () => { comp.play('bounce', 0.4); } },
        { dur: 0.4, go: () => { audio.thump(at(ball.p), 0.4); comp.play('bounce', 0.4); } },
        { dur: 0.05, go: () => { audio.thump(at(ball.p), 0.4); } },
      ];
      if (t === 'spin') return [{ dur: 0.75, go: () => { comp.play('twirl', 0.75); chirpAt('happy'); } }];
      if (t === 'juggle') return [
        { dur: JUG_HOP * 2, go: () => { comp.holding = false; comp.play('juggle', JUG_HOP * 2); ball.jug = { t: 0, n: 0 }; } },
        { dur: 0.15, go: () => { ball.jug = null; comp.holding = true; comp.squish(0.2); } },
      ];
      return [];
    }
    // lob from wherever the companion is: catch kinds and the opening
    function holdAndLob(kind, celebrate) {
      const steps = [];
      if (kind === 'chest' || kind === 'opening' || kind === 'fresh') steps.push({ dur: 0.45, go: () => { comp.lookAt(eye); } });
      if (celebrate === 'best') {
        // a new best run: put the ball down, a happy dance with confetti, pick it up again
        steps.push({ dur: 0.2, go: () => { comp.holding = false; ball.state = 'lying'; ball.bob = false; comp.ballPoint(ball.p); ball.p.x += 0.22; ball.p.y = sandY + cove.sandHeight(ball.p.x, ball.p.z) + BALL_R; comp.lookAt(eye); } });
        steps.push({ dur: 2.0, go: () => { comp.play('dance', 2.0); comp.visor.set('happy', 2.6); chirpAt('cheer', 0.8); confetti(); } });
        steps.push({ dur: 0.01, go: () => { comp.jump(2.6); confetti(); chirpAt('cheer', 0.8); } });
        steps.push({ dur: 0.5, go: () => { comp.runTo(ball.p.x - 0.12, ball.p.z - 0.25 * SCALE, 2); } });
        steps.push({ dur: 0.3, go: () => { comp.pose('low'); } });
        steps.push({ dur: 0.1, go: () => { comp.pose('rest'); comp.holding = true; ball.state = 'companion'; audio.thump(at(ball.p), 0.4); } });
      } else if (celebrate && (celebrations++ % 2 === 1)) {
        // keepy-ups on the head: three bounces, then catch it again
        steps.push({ dur: 0.25, go: () => { comp.lookAt(eye); comp.visor.set('happy', 2.2); chirpAt('cheer'); } });
        steps.push({ dur: JUG_HOP * 3, go: () => { comp.holding = false; comp.play('juggle', JUG_HOP * 3); ball.jug = { t: 0, n: 0 }; } });
        steps.push({ dur: 0.2, go: () => { ball.jug = null; comp.holding = true; comp.squish(0.2); audio.thump(at(ball.p), 0.5); } });
      } else if (celebrate) {
        steps.push({ dur: 0.7, go: () => { comp.play('twirl', 0.7); comp.jump(2.4); comp.visor.set('happy', 1.6); chirpAt('cheer', 0.8); } });
        steps.push({ dur: 0.55, go: () => { comp.holding = false; comp.play('clap', 0.55); } });
        steps.push({ dur: 0.05, go: () => { comp.holding = true; } });
      } else if (kind !== 'jump') steps.push(...teaseSteps(kind));
      if (kind !== 'jump') steps.push({ dur: 0.42, go: () => { comp.play('windup', 0.42); comp.visor.set('focused'); } });
      steps.push({ dur: 0, go: () => release(kind) });
      steps.push({ dur: 0.35 });
      steps.push({ dur: 0, go: () => goHome(1.6) });
      run(steps);
    }

    // Where a ball waits for the companion to fetch it: the basket by the hut, lying on the
    // sand, or bobbing in the shallows. Returns the spot it runs to.
    function placeBall() {
      const where = pick('ballAt', ['basket', 'sand', 'surf']);
      ball.v.set(0, 0, 0); ball.jug = null;
      if (where === 'basket') { ball.state = 'gone'; return { where, x: HUT_SPOT.x, z: HUT_SPOT.z }; }
      const z = where === 'surf' ? -3.95 : -2.0 - Math.random() * 1.4;
      const x = (Math.random() * 2 - 1) * zoneHalfWidth(z, PW) * 0.7;
      ball.p.set(x, sandY + cove.sandHeight(x, z) + BALL_R, z);
      ball.state = 'lying'; ball.bob = where === 'surf';
      return { where, x: x + 0.12, z: z - 0.25 * SCALE };
    }
    function fetchSteps(spot) {
      return [
        { dur: 0, go: () => { comp.runTo(spot.x, spot.z, 2.6); comp.lookAt(ball.state === 'lying' ? ball.p : eye); } },
        { until: () => comp.arrived, dur: 3 },
        { dur: 0.3, go: () => { comp.pose('low'); if (spot.where !== 'basket') cove.puff(spot.x, spot.z + 0.2, 5, 0.6); } },
        { dur: 0.25, go: () => {
          comp.pose('rest'); comp.holding = true; ball.state = 'companion'; balls.pulse(1);
          if (spot.where === 'basket') audio.pop(at(ball.p)); else audio.thump(at(ball.p), 0.5);
          chirpAt('happy');
        } },
      ];
    }
    // The opening (round 4): every game starts a little differently. The companion appears
    // (runs in from a side, pops out from behind the hut, or wakes up sitting on the sand),
    // says hello, fetches the ball from wherever it is, runs to a spot and teases a throw.
    function intro() {
      const appear = pick('appear', ['side', 'hut', 'sit']);
      const spot = homeSpot();
      const s = [];
      comp.holding = false; comp.pose('rest');
      if (appear === 'side') {
        const side = Math.random() < 0.5 ? -1 : 1;
        comp.teleport(side * (zoneHalfWidth(-2.6, PW) + 1.4), -2.6);
        s.push({ dur: 0, go: () => { comp.runTo(spot.x, spot.z, 2.8); comp.lookAt(eye); } }, { until: () => comp.arrived, dur: 2.2 });
      } else if (appear === 'hut') {
        comp.teleport(HUT.x - 0.4, HUT.z - 1.1);
        s.push({ dur: 0, go: () => { comp.runTo(spot.x, spot.z, 2.6); comp.lookAt(eye); } }, { until: () => comp.arrived, dur: 2.4 },
          { dur: 0.35, go: () => { comp.jump(2.2); chirpAt('surprised'); } });
      } else {
        comp.teleport(spot.x, spot.z);
        comp.play('sit', 1); comp.pose('sit'); comp.visor.set('neutral');
        s.push({ dur: 0.7, go: () => comp.lookAt(eye) },
          { dur: 0.45, go: () => { comp.pose('rest'); comp.play('getup', 0.45); comp.jump(2.4); comp.visor.set('surprised', 0.6); chirpAt('surprised'); } });
      }
      const ballSpot = placeBall();
      s.push({ dur: 0.9, go: () => { comp.lookAt(eye); comp.play('wave', 0.9); comp.visor.set('happy', 1.2); chirpAt('wave', 0.8); } });
      s.push(...fetchSteps(ballSpot));
      s.push({ dur: 0, go: () => { const h = homeSpot(); comp.runTo(h.x, h.z, 2.4); comp.lookAt(eye); } }, { until: () => comp.arrived, dur: 2 });
      s.push({ dur: 0, go: () => holdAndLob('opening', false) });
      run(s);
    }
    // a fresh ball after one was lost: fetch it from wherever it turns up, then a cheerful lob
    function freshBall() {
      comp.holding = false;
      comp.pose('rest');
      const ballSpot = placeBall();
      run([
        ...fetchSteps(ballSpot),
        { dur: 0, go: () => { const h = homeSpot(); comp.runTo(h.x, h.z, 2.2); comp.lookAt(eye); } },
        { until: () => comp.arrived, dur: 2.2 },
        { dur: 0.4, go: () => { comp.visor.set('happy', 1); comp.lookAt(eye); chirpAt('happy', 0.8); } },
        { dur: 0, go: () => holdAndLob('fresh', false) },
      ]);
    }
    function loseBall() {
      balls.sparks.burst(ball.p, 16, [0xffd23f, 0xfff3b0, 0xffffff], 1.3, 0.8);
      balls.sparks.ring(ball.p, 0xffe28a, 0.5, 0.5);
      audio.pop(at(ball.p));
      ball.state = 'gone';
      plan = null;
      if (!script) freshBall();
    }

    // where the ball meets the companion for each kind of return
    function contactPoint(kind, o) {
      if (kind === 'slap') return comp.handPoint(-1, o);
      if (kind === 'bump') { comp.ballPoint(o); o.z += BALL_R * 0.6; return o; }
      if (kind === 'kick') return comp.footPoint(o);
      if (kind === 'header') return comp.headPoint(o, BALL_R * 0.9);
      return comp.ballPoint(o);
    }

    // ---- the companion's catch ----
    function companionCatch(kind) {
      plan = null;
      comp.faceLock = false;
      const saved = fumbling; fumbling = false;
      const celebrate = ball.by !== 'companion' && countPass();
      // now and then a comic fumble: the ball pops off his hands (or bonks his head), he
      // scrambles after it and saves it at the last moment (Kas: "the fake comic miss")
      if (!DIRECT[kind] && !saved && celebrate !== 'best' && rally.passes >= 2 && passesSinceFumble >= 4 && Math.random() < 0.22) {
        fumble(kind === 'jump'); return;
      }
      passesSinceFumble++;
      if (DIRECT[kind]) {
        // a slap, a volley kick or a header: the ball goes straight back from the contact point
        contactPoint(kind, tmp);
        ball.p.copy(tmp);
        balls.sparks.ring(tmp, 0xffffff, 0.55, 0.4);
        balls.sparks.burst(tmp, 10, [0xffffff, 0x9be7ff, 0xffd23f], 1.8, 0.5);
        audio.hit(at(tmp), kind === 'kick' ? 1.1 : 0.85, kind === 'kick' ? 0.8 : kind === 'header' ? 1.25 : 1);
        if (kind === 'kick') cove.puff(comp.x, comp.z + 0.1, 6, 0.7, 0, 0.6);
        comp.visor.set('happy', 1.2);
        from.x = tmp.x; from.y = tmp.y; from.z = tmp.z;
        returnTarget(eye, to);
        const lob = lobThroughWindow(from, to, win, LOB_T[kind] ?? LOB_T.slap, G);
        ball.v.set(lob.v.x, lob.v.y, lob.v.z);
        ball.state = 'flight'; ball.by = 'companion'; ball.bounces = 0; ball.spin = 8;
        audio.chirp('cheer', at(tmp));
        if (celebrate === 'best') run([{ dur: 0.45 }, { dur: 1.8, go: () => { comp.play('dance', 1.8); comp.visor.set('happy', 2.2); confetti(); } }, { dur: 0, go: () => goHome(1.8) }]);
        else if (celebrate) run([{ dur: 0.45 }, { dur: 0.7, go: () => { comp.play('twirl', 0.7); comp.jump(2.2); } }, { dur: 0, go: () => goHome(1.8) }]);
        else run([{ dur: 0.5 }, { dur: 0, go: () => goHome(1.8) }]);
        return;
      }
      ball.state = 'companion'; comp.holding = true;
      comp.squish(kind === 'chest' ? 0.35 : 0.25);
      comp.visor.set('happy', 1.3);
      balls.pulse(0.8);
      audio.thump(at(ball.p), 0.8);
      audio.chirp('happy', at(ball.p));
      comp.pose('rest');
      if (saved) {
        // phew! wipe the brow, a little wobble, then carry on
        run([
          { dur: 0.25, go: () => { comp.visor.set('happy', 1.6); chirpAt('happy'); } },
          { dur: 0.8, go: () => { comp.holding = false; comp.play('phew', 0.8); comp.tilt(0.25); chirpAt('dizzy', 0.7); } },
          { dur: 0.05, go: () => { comp.holding = true; comp.tilt(0); } },
          { dur: 0, go: () => holdAndLob('chest', celebrate) },
        ]);
        return;
      }
      if (kind === 'jump') { run([{ until: () => comp.speed < 5 && true, dur: 0.25 }, { dur: 0, go: () => holdAndLob('jump', celebrate) }]); return; }
      holdAndLob(kind, celebrate);
    }
    // the fumble: the ball pops up and away off the hands or the head; the companion flails,
    // then the ordinary catch planner sends him scrambling (or diving) to save it
    let fumbling = false, passesSinceFumble = 0;
    function fumble(head) {
      passesSinceFumble = 0;
      fumbling = true;
      comp.holding = false; comp.pose('rest');
      if (head) comp.headPoint(tmp, BALL_R); else comp.ballPoint(tmp);
      ball.p.copy(tmp);
      const side = Math.random() < 0.5 ? -1 : 1;
      ball.v.set(side * (0.5 + Math.random() * 0.5), 2.6 + Math.random() * 0.5, -(0.2 + Math.random() * 0.5));
      ball.state = 'flight'; ball.by = 'companion'; ball.bounces = 0; ball.spin = 9; ball.fast = false;
      if (head) { audio.hit(at(tmp), 0.6, 1.5); comp.visor.set('dizzy', 0.9); chirpAt('dizzy', 0.8); }
      else { audio.hit(at(tmp), 0.5, 1.2); comp.visor.set('surprised', 0.9); chirpAt('surprised'); }
      comp.squish(0.3);
      run([
        { dur: 0.5, go: () => { comp.play('flail', 0.5); comp.lookAt(ball.p); } },
        { dur: 0, go: () => { script = null; makeFumblePlan(); } },
      ]);
    }
    function makeFumblePlan() {
      makePlan();
      if (plan) plan.at = Math.max(plan.at, time0 + 0.25);
    }

    // a pass the child sent reached the companion: count it (true at every third)
    function countPass() {
      if (ball.by === 'companion') return false;
      const step = rallyStep(rally);
      rally = { passes: step.passes, bulbs: step.bulbs, palette: step.palette };
      if (step.milestone) { balls.nextPalette(); cove.setBulbs(rally.bulbs, step.party); }
      audio.chime(step.milestone);
      let best = false;
      if (sign.set(rally.passes)) {
        best = true;
        // a new best run: the sign sparkles and a bright flourish plays (once per run)
        audio.newBest();
        sign.root.getWorldPosition(tmp2); tmp2.applyMatrix4(toWall); tmp2.y -= 0.12; tmp2.z = 0.02;
        balls.sparks.burst(tmp2, 22, [0xffd23f, 0xfff3b0, 0xffffff, 0xff9a3c], 1.4, 0.9);
        balls.sparks.ring(tmp2, 0xffe28a, 0.6, 0.6);
      }
      return best ? 'best' : step.milestone;
    }
    // the ball touched the room floor: the count starts again (gently: no buzzer)
    function resetCount() {
      if (rally.passes === 0) return;
      dropReact(rally.passes);
      rally = { passes: 0, bulbs: 0, palette: rally.palette };
      cove.setBulbs(0);
      sign.set(0);
      audio.resetChime();
    }

    // The child dropped it (round 7, Kas): every drop gets a sad or disappointed beat; after a
    // long run he flops onto the sand and has a little comic cry, then shakes it off. Never
    // while he's busy, and a new throw interrupts it (makePlan clears the script).
    function dropReact(n) {
      if (!comp || plan || (script && script.intro)) return;
      comp.stop(); comp.pose('rest'); comp.holding = false;
      const down = { x: comp.x, y: sandY, z: comp.z + 0.6 };
      if (n >= 10) {
        run([
          { dur: 0.35, go: () => { comp.play('whoa', 0.35); comp.visor.set('surprised', 0.4); chirpAt('surprised'); } },
          { dur: 0.3, go: () => { comp.play('sit', 1); comp.pose('sit'); comp.squish(0.35); cove.puff(comp.x, comp.z, 6, 0.6); audio.thump(at(tmp.set(comp.x, sandY, comp.z)), 0.4); } },
          { dur: 2.6, go: () => { comp.play('sob', 2.6); comp.visor.set('cry', 2.8); chirpAt('sob'); } },
          { dur: 0.01, go: () => chirpAt('sob') },
          { dur: 0.5, go: () => { comp.play('getup', 0.5); comp.pose('rest'); comp.jump(1.6); comp.visor.set('neutral'); } },
          { dur: 0.5, go: () => { comp.play('wiggle', 0.5); } },
          { dur: 0.01, go: () => { comp.visor.set('happy', 0.8); comp.lookAt(eye); } },
        ]);
        return;
      }
      const how = pick('drop', ['slump', 'shrug', 'facepalm']);
      run([
        { dur: 0.25, go: () => { comp.lookAt(ball.p); comp.visor.set('sad', 1.8); } },
        { dur: 1.3, go: () => { comp.play(how, 1.3); chirpAt('sad'); if (how === 'slump') comp.lookAt(down); } },
        { dur: 0.01, go: () => { comp.lookAt(eye); } },
      ]);
    }
    // plan the companion's answer to a ball now flying into the cove
    // r: a ready plan {kind, t, x, y, z} (an assisted pass), or read the ball's own path
    function makePlan(r = null) {
      if (!comp) return;
      r ??= chooseReturn(ball.p, ball.v, { x: comp.x, z: comp.z }, sandY, PW, ball.fast, G);
      if (r.kind === 'slap') r = { ...r, kind: pick('hit', ['slap', 'bump', 'bump']) };
      plan = { ...r, at: time0 + r.t, jumped: false, dove: false, prepped: false, landed: false };
      plan.back = DIRECT[plan.kind] && plan.kind !== 'header' && r.z < -3.2 && passesSinceBack >= 4 && Math.random() < 0.3;
      passesSinceBack = plan.back ? 0 : passesSinceBack + 1;
      script = null;
      comp.holding = false;
      comp.pose('rest');
      // snap out of a sad moment: there's a ball to get
      if (comp.gesture === 'sob' || comp.gesture === 'sit') comp.play('getup', 0.3);
      else if (comp.gesture === 'slump' || comp.gesture === 'shrug' || comp.gesture === 'facepalm') comp.play('bounce', 0.05);
      if (comp.visor.expr === 'sad' || comp.visor.expr === 'cry') comp.visor.set('neutral');
      // stand so the catch point meets the ball
      // (offsets from the contact point to where the companion's feet stand, at its 0.7 size)
      let sx = r.x, sz = r.z;
      if (r.kind === 'chest') sz -= 0.2 * SCALE;
      else if (r.kind === 'scoop') sz -= 0.3 * SCALE;
      else if (r.kind === 'jump' || r.kind === 'header') sz -= 0.05;
      else if (r.kind === 'slap') { sx += 0.3 * SCALE; sz -= 0.1; }
      else if (r.kind === 'bump') { sz -= 0.3 * SCALE; }
      else if (r.kind === 'kick') { sx += FOOT_SIDE; sz -= 0.2 * SCALE; }
      else if (r.kind === 'dive') { sz -= 0.5 * SCALE; }
      const lim = zoneHalfWidth(sz, PW) + 0.3;
      sx = Math.max(-lim, Math.min(lim, sx)); sz = Math.max(ZONE.zFar - 0.3, Math.min(ZONE.zNear + 0.1, sz));
      // he really gets there (round 7, Kas: "the ball magically goes to his feet"): a normal run
      // when there's time, a dash when it's tight, and a diving catch when even a dash can't make it
      const tAvail = r.t - 0.1, d = Math.hypot(sx - comp.x, sz - comp.z);
      if (comp.runTime(sx, sz, 4.2) <= tAvail) comp.runTo(sx, sz, 4.2);
      else if (r.kind !== 'dive' && d / Math.max(0.05, tAvail - 0.12) <= 5.5) comp.runTo(sx, sz, Math.max(4.2, d / Math.max(0.05, tAvail - 0.12)), true);
      else if (r.kind !== 'dive') { plan.kind = 'dive'; sx = r.x; sz = r.z - 0.5 * SCALE; comp.runTo(sx, sz, 5.5, true); }
      else comp.runTo(sx, sz, 5.5, true);
      plan.sx = sx; plan.sz = sz;
      comp.visor.set(DIRECT[plan.kind] ? 'surprised' : 'focused', DIRECT[plan.kind] ? 0.5 : 0);
      if (DIRECT[plan.kind]) audio.chirp('surprised', at(tmp.set(comp.x, sandY + 0.6, comp.z)));
    }
    // Every pass gets caught (Kas 2026-12-09): over its last 0.3 s the ball is drawn into the
    // companion's hands, and a ball out of reach gets a diving catch.
    function stepPlan(dt) {
      if (!plan || !comp) return;
      const left = plan.at - time0;
      comp.lookAt(ball.p);
      // square up to the ball for the last moment (Kas: face the right way when hitting)
      comp.faceLock = left < 0.6 && plan.kind !== 'dive';
      // now and then, on a deep ball, the over-the-shoulder shot with his back to the player
      comp.facePoint = plan.back ? backPt.set(comp.x, 0, comp.z - 5) : eye;
      if (plan.kind === 'dive' && !plan.dove && left < 0.5) {
        plan.dove = true;
        comp.play('dive', 2);
        const dd = Math.hypot(plan.x - comp.x, plan.z - 0.45 - comp.z);
        comp.runTo(plan.x, plan.z - 0.45, Math.min(8, Math.max(4.5, dd / Math.max(0.1, left - 0.05))), true);
        comp.visor.set('focused');
        audio.skid(at(tmp.set(comp.x, sandY, comp.z)));
      }
      // running late (a ball that changed its mind, a slow start): dash to the spot
      if (plan.kind !== 'dive' && left > 0.08 && !comp.arrived && comp.runTime(plan.sx, plan.sz, 4.2) > left) {
        const dd = Math.hypot(plan.sx - comp.x, plan.sz - comp.z);
        comp.runTo(plan.sx, plan.sz, Math.min(8, Math.max(4.2, dd / Math.max(0.06, left - 0.05))), true);
      }
      if (!plan.prepped && left < 0.5 && plan.kind !== 'dive') {
        plan.prepped = true;
        if (plan.kind === 'scoop') { comp.pose('low'); audio.skid(at(tmp.set(comp.x, sandY, comp.z))); cove.puff(comp.x, comp.z, 7, 0.8, 0, 0.5); }
        else if (plan.kind === 'jump') comp.pose('high');
      }
      // the slap swings late, so the palm meets the ball at the end of the swing
      if ((plan.kind === 'slap' || plan.kind === 'bump') && !plan.slapped && left < 0.3) { plan.slapped = true; comp.slapAt = plan.y - sandY; comp.play(plan.kind, 0.42); }
      if (plan.kind === 'kick' && !plan.kicked && left < 0.33) { plan.kicked = true; comp.play('kick', 0.6); }
      // jumps: hop so the hands (overhead set) or the head (header) meet the ball, at 0.7 size
      if ((plan.kind === 'jump' || plan.kind === 'header') && !plan.jumped && left < 0.3) {
        plan.jumped = true;
        const reach = plan.kind === 'jump' ? 1.12 * SCALE : 1.2 * SCALE;
        comp.jump(Math.sqrt(2 * 9.8 * Math.max(0.03, plan.y - sandY - reach) / SCALE) + 0.3);
        if (plan.kind === 'header') comp.play('header', 0.5);
        cove.puff(comp.x, comp.z, 4, 0.5);
      }
      if (ball.state !== 'flight' && ball.state !== 'rest') return;
      if (left < 0.3) {
        contactPoint(plan.kind, tmp);
        const k = Math.min(1, Math.max(0, 1 - left / 0.3));
        ball.p.lerp(tmp, Math.min(1, k * k * 0.5 + dt * 6 * k));
        if (left <= 0 || ball.p.distanceTo(tmp) < 0.06) {
          if (plan.kind === 'dive') divingCatch(); else companionCatch(plan.kind);
        }
      }
    }
    // a diving catch: belly flop with the ball, dizzy eyes, hop up, and return it
    function divingCatch() {
      plan = null;
      comp.faceLock = false;
      ball.state = 'companion'; comp.holding = true;
      const celebrate = countPass();
      const saved = fumbling; fumbling = false;
      comp.squish(0.4);
      cove.puff(comp.x, comp.z + 0.3, 10, 1.1, 0, 0.6);
      audio.thump(at(ball.p), 0.8);
      audio.chirp('dizzy', at(ball.p));
      comp.visor.set('dizzy', 1.9);
      comp.stop();
      run([
        { dur: 1.2 },
        { dur: 0.45, go: () => { comp.play('getup', 0.45); comp.jump(2.2); } },
        { dur: 0.35, go: () => { comp.visor.set('happy', 1); } },
        ...(saved ? [{ dur: 0.8, go: () => { comp.holding = false; comp.play('phew', 0.8); chirpAt('happy'); } }, { dur: 0.05, go: () => { comp.holding = true; } }] : []),
        { dur: 0, go: () => holdAndLob('chest', celebrate) },
      ]);
    }

    // ---- the player's hands and the ball ----
    // Held modes: 'both' (two-hand cradle), 'left'/'right' (a controller's grip), and
    // 'palm-left'/'palm-right' (round 3: a bare hand scooped a ball up off the floor; it rides on
    // that palm until the hand moves off fast, or the other hand joins it).
    let lastThrowT = -1;
    // A release is judged on the motion's peak, over a short window after the hands pass the
    // throw speed, so a lift that starts a little forward is still a toss (round 6).
    const relPeak = new Vector3();
    let relT = -1;
    function watchRelease(v, dt) {
      const sp = v.length();
      if (relT < 0) { if (sp < THROW_SPEED) return null; relT = 0; relPeak.copy(v); return null; }
      relT += dt;
      if (sp > relPeak.length()) relPeak.copy(v);
      if (relT < 0.08) return null;
      relT = -1;
      return releaseKind(relPeak);
    }
    function playerHands(dt) {
      const [L, R] = balls.palms;
      if (ball.state === 'held') {
        holdT += dt;
        const both = L.ok && R.ok;
        if (ball.heldBy === 'both') {
          if (!both) { ball.sepT += dt; if (ball.sepT > 0.2) return drop(); }
          else {
            mid.addVectors(L.p, R.p).multiplyScalar(0.5);
            midV.addVectors(L.v, R.v).multiplyScalar(0.5);
            const gap = L.p.distanceTo(R.p);
            ball.sepT = gap > 0.62 ? ball.sepT + dt : 0;
            if (ball.sepT > 0.065) return drop();
            ball.p.lerp(mid, Math.min(1, dt * 22));
            if (holdT > 0.18) { const k = watchRelease(midV, dt); if (k === 'toss') return toss(relPeak); if (k === 'throw') return throwBall(relPeak); }
          }
        } else if (ball.heldBy.startsWith('palm')) {
          const h = ball.heldBy === 'palm-left' ? L : R, o = h === L ? R : L;
          if (!h.ok) return drop();
          tmp.copy(h.p); tmp.y += BALL_R * 0.75;
          ball.p.lerp(tmp, Math.min(1, dt * 20));
          midV.copy(h.v);
          // the other hand joins: a proper two-hand hold
          if (o.ok && o.p.distanceTo(ball.p) < BALL_R + 0.1) { ball.heldBy = 'both'; ball.sepT = 0; return; }
          if (holdT > 0.25) { const k = watchRelease(h.v, dt); if (k === 'toss') return toss(relPeak); if (k === 'throw') return throwBall(relPeak); }
        } else {
          const h = ball.heldBy === 'left' ? L : R;
          if (!h.ok) return drop();
          ball.p.lerp(h.p, Math.min(1, dt * 22));
          if (!h.grip) { if (h.speed > 0.6) return isToss(h.v) ? toss(h.v) : throwBall(h.v); return drop(); }
        }
        return;
      }
      const onFloor = ball.state === 'floor';
      if ((ball.state !== 'flight' && !onFloor) || ball.p.z < 0.05 || time0 - lastThrowT < 0.35) return;
      // two-hand cradle catch (also picks a ball up off the floor)
      if (L.ok && R.ok && L.hand && R.hand && canCradle(L.p, R.p, ball.p, L.speed, R.speed)) return playerCatch('both');
      // controller fallback: squeeze near the ball
      for (const h of balls.palms) {
        if (h.ok && !h.hand && h.grip && h.p.distanceTo(ball.p) < 0.24) return playerCatch(h.id);
      }
      // a dropped ball: one bare hand reaching down to it scoops it up
      if (onFloor || (ball.p.y < floorY + 0.5 && ball.by !== 'companion')) {
        let near = false;
        for (const h of balls.palms) {
          if (!h.ok || !h.hand || h.speed > 0.9 || h.p.distanceTo(ball.p) > BALL_R + 0.09) continue;
          near = true;
          ball.near += dt;
          if (ball.near > 0.15) return playerCatch('palm-' + h.id);
        }
        if (!near) ball.near = 0;
      }
      // one-hand palm bat, swept palm segment vs the ball
      for (const h of balls.palms) {
        if (!h.ok || h.speed < BAT_SPEED) continue;
        if (segDist(h.prev, h.p, ball.p) < BALL_R + PALM_R * 0.6) return palmBat(h);
      }
      if (onFloor) return;
      // keepy-uppy: a calm palm under a falling ball boops it up
      for (const h of balls.palms) {
        if (!h.ok || h.speed > 0.6 || ball.v.y > 0) continue;
        const dx = ball.p.x - h.p.x, dz = ball.p.z - h.p.z, dy = ball.p.y - h.p.y;
        if (Math.hypot(dx, dz) < 0.16 && dy > 0.04 && dy < BALL_R + 0.07) {
          ball.v.set(ball.v.x * 0.3, 2.5, ball.by === 'companion' ? Math.min(ball.v.z * 0.3, -0.35) : ball.v.z * 0.3);
          if (ball.by === 'companion') ball.by = 'toss';
          audio.thump(at(ball.p), 0.5); balls.pulse(0.5); h.buzz?.(0.3, 30);
          return;
        }
      }
    }
    function playerCatch(by) {
      const fromFloor = ball.state === 'floor';
      relT = -1;
      ball.state = 'held'; ball.heldBy = by; ball.sepT = 0; holdT = 0; waitStage = 0; ball.near = 0; ball.floorT = 0;
      ball.v.set(0, 0, 0); ball.spin = 0;
      balls.pulse(1);
      balls.sparks.ring(ball.p, 0xfff1c1, 0.45, 0.35);
      audio.thump(at(ball.p), fromFloor ? 0.6 : 1);
      for (const h of balls.palms) h.buzz?.(0.5, 50);
      if (comp && !script) { comp.visor.set('happy', 0.9); audio.chirp('happy', at(tmp.set(comp.x, sandY + 0.6, comp.z))); }
    }
    // toss it straight up (round 3): a real, floaty arc above the hands to hit or catch again
    function toss(v) {
      // straight up over the hands: drift is kept small so it comes back down to them
      ball.v.set(Math.max(-0.25, Math.min(0.25, v.x * 0.3)), Math.min(3.3, Math.max(1.7, v.y * 1.15)), Math.max(-0.25, Math.min(0.25, v.z * 0.3)));
      ball.state = 'flight'; ball.by = 'toss'; ball.fast = false; ball.bounces = 0; ball.spin = 2;
      lastThrowT = time0 - 0.1;
      audio.thump(at(ball.p), 0.35);
      if (comp && !script && !plan) { comp.lookAt(ball.p); comp.visor.set('happy', 0.8); }
    }
    // a pass that is low or high is sometimes answered with a volley kick or a header (fun moves)
    function flair(kind) {
      if (kind === 'scoop' && Math.random() < 0.45) return 'kick';
      if (kind === 'jump' && Math.random() < 0.35) return 'header';
      return kind;
    }
    function throwBall(v) {
      // the pass keeps the child's direction and strength, nudged only to clear the wall and
      // come down where the companion can get it (assistPass, logic.js)
      const r = assistPass(ball.p, v, win, sandY, PW, false, G);
      ball.v.set(r.v.x, r.v.y, r.v.z);
      ball.state = 'flight'; ball.by = 'player'; ball.fast = false; ball.bounces = 0; ball.spin = 5;
      lastThrowT = time0;
      audio.thump(at(ball.p), 0.7);
      if (comp && comp.gesture === 'sit') comp.play('getup', 0.3);
      makePlan({ kind: flair(r.kind), t: r.T, x: r.target.x, y: r.target.y, z: r.target.z });
    }
    function drop() {
      ball.state = 'flight'; ball.by = 'player'; ball.bounces = 0; ball.spin = 2; ball.fast = false;
      ball.v.copy(midV).multiplyScalar(0.6);
      lastThrowT = time0;
    }
    function palmBat(h) {
      // a hit flies the way the palm swings and as hard as it swings; harder goes deeper
      const r = assistPass(ball.p, h.v, win, sandY, PW, true, G);
      ball.v.set(r.v.x, r.v.y, r.v.z);
      ball.state = 'flight'; ball.by = 'bat'; ball.fast = true; ball.bounces = 0; ball.spin = 10;
      ball.floorT = 0;
      lastThrowT = time0;
      balls.sparks.ring(ball.p, 0xffffff, 0.6, 0.4);
      balls.sparks.burst(ball.p, 12, [0xffffff, 0x9be7ff, 0xffd23f], 1.9, 0.45);
      audio.hit(at(ball.p), h.speed / 3.2);
      h.buzz?.(0.7, 60);
      makePlan({ kind: r.kind, t: r.T, x: r.target.x, y: r.target.y, z: r.target.z });
      // a really hard hit: "whoa!" (a little lean back as he sets off)
      if (h.speed > 3.4 && comp) { comp.play('whoa', 0.35); comp.visor.set('surprised', 0.6); }
    }

    // ---- ball flight ----
    function stepBall(dt) {
      if (ball.state === 'companion' && comp) {
        if (ball.jug) {
          // keepy-ups: the ball pops off the head in little arcs
          const j = ball.jug; j.t += dt;
          const n = Math.floor(j.t / JUG_HOP), u = (j.t % JUG_HOP) / JUG_HOP;
          if (n !== j.n) { j.n = n; audio.thump(at(ball.p), 0.45); comp.squish(0.12); balls.pulse(0.4); }
          comp.headPoint(tmp, BALL_R * 0.9 + 4 * u * (1 - u) * 0.32);
          ball.p.lerp(tmp, Math.min(1, dt * 30));
          ball.v.set(0, 0, 0);
          return;
        }
        comp.ballPoint(tmp); ball.p.lerp(tmp, Math.min(1, dt * 25)); return;
      }
      if (ball.state === 'lying') {
        // waiting on the sand, or bobbing in the shallows, for the companion to fetch it
        if (ball.bob) ball.p.y = sandY + cove.sandHeight(ball.p.x, ball.p.z) + BALL_R * 0.8 + Math.sin(time0 * 2.2) * 0.025;
        return;
      }
      if (ball.state === 'floor') return stepFloor(dt);
      if (ball.state !== 'flight') return;
      // floaty near the player: an incoming return, and a toss above the hands
      const incoming = (ball.by === 'companion' && ball.p.z > 0 && ball.v.z > 0) || (ball.by === 'toss' && ball.p.z > 0);
      const k = slowFactor(ball.p, eye, incoming);
      const h = dt * k;
      const z0 = ball.p.z;
      ball.v.y -= G * h;
      ball.p.addScaledVector(ball.v, h);
      // passing the wall plane: through the opening, or a soft bounce off the wall
      if ((z0 >= 0) !== (ball.p.z >= 0)) {
        const t = z0 / (z0 - ball.p.z);
        const cx = ball.p.x, cy = ball.p.y;
        const inside = cx > opening.x0 + BALL_R * 0.4 && cx < opening.x1 - BALL_R * 0.4 && cy > opening.y0 + BALL_R * 0.4 && cy < opening.y1 - BALL_R * 0.4;
        if (!inside && t >= 0) {
          ball.p.z = z0 >= 0 ? BALL_R * 0.2 : -BALL_R * 0.2;
          ball.v.z *= -0.45; ball.v.x *= 0.7;
          audio.thump(at(ball.p), 0.5);
        } else if (ball.by !== 'companion' && ball.p.z < 0 && !plan && !script) makePlan();
      }
      if (ball.p.z >= 0) {
        // the room floor: soft bounces (the count starts again), then it rolls and waits there
        // to be picked up (round 3)
        if (ball.p.y < floorY + BALL_R && ball.v.y < 0) {
          ball.p.y = floorY + BALL_R;
          ball.bounces++;
          audio.floor(at(ball.p), 1 / ball.bounces);
          if (ball.bounces === 1) resetCount();
          ball.v.y = -ball.v.y * 0.5; ball.v.x *= 0.75; ball.v.z *= 0.75;
          if (Math.abs(ball.v.y) < 0.45 || ball.bounces >= 5) { ball.v.y = 0; ball.state = 'floor'; ball.floorT = 0; ball.near = 0; return; }
        }
      } else {
        const ground = sandY + cove.sandHeight(ball.p.x, ball.p.z) + BALL_R;
        if (ball.p.y < ground && ball.v.y < 0 && plan) {
          // never a bounce before his catch (round 9, Kas): the ball skims the sand and he takes it now
          ball.p.y = ground; ball.v.y = 0; ball.v.x *= 0.5; ball.v.z *= 0.5;
          plan.at = Math.min(plan.at, time0 + 0.12);
        } else if (ball.p.y < ground && ball.v.y < 0) {
          ball.p.y = ground;
          ball.bounces++;
          cove.puff(ball.p.x, ball.p.z, 5, 0.6);
          audio.thump(at(ball.p), 0.5 / ball.bounces);
          if (ball.bounces >= 2 || Math.abs(ball.v.y) < 0.6) {
            if (plan) { ball.state = 'rest'; return; } // the companion is coming for it
            return loseBall();
          }
          ball.v.y = -ball.v.y * 0.42; ball.v.x *= 0.6; ball.v.z *= 0.6;
        }
      }
      if (ball.p.z < -6.5 || Math.abs(ball.p.x) > 8 || ball.p.y < floorY - 0.5 || ball.p.z > 8) loseBall();
    }

    // The ball can never sink under the room floor or the sand, whatever moves it (hands,
    // his gestures, the catch pull) (round 9, Kas)
    function keepAboveGround() {
      if (ball.state === 'gone') return;
      if (!Number.isFinite(ball.p.x + ball.p.y + ball.p.z)) return;
      const g = ball.p.z >= -0.05 ? floorY + BALL_R : sandY + cove.sandHeight(ball.p.x, ball.p.z) + BALL_R * 0.95;
      if (ball.p.y < g) { ball.p.y = g; if (ball.v.y < 0) ball.v.y = 0; }
    }
    // A ball that can't be found for 8 s is replaced by a new one (round 9, Kas: the ball went
    // missing and the game had to be restarted). 'Found' = in someone's hands, on the floor
    // waiting, or in a flight/scene that is still going somewhere.
    let lostT = 0, flightT = 0;
    function watchdog(dt) {
      const st = ball.state;
      flightT = st === 'flight' ? flightT + dt : 0;
      const finite = Number.isFinite(ball.p.x + ball.p.y + ball.p.z);
      const ok = finite && (
        st === 'held' || st === 'floor' ||
        (st === 'flight' && flightT < 8) ||
        (st === 'rest' && plan) ||
        (st === 'companion' && (script || plan || ball.jug)) ||
        ((st === 'lying' || st === 'gone') && script));
      lostT = ok ? 0 : lostT + dt;
      if (lostT < (finite ? 8 : 0.5)) return;
      lostT = 0; flightT = 0;
      plan = null; script = null; ball.jug = null;
      if (!finite) ball.p.set(0, sandY + 0.3, -2.5);
      ball.v.set(0, 0, 0);
      if (comp) { comp.faceLock = false; comp.stop(); }
      if (ball.state !== 'gone' && ball.state !== 'companion') { balls.sparks.burst(ball.p, 12, [0xffd23f, 0xfff3b0, 0xffffff], 1.2, 0.7); audio.pop(at(ball.p)); }
      ball.state = 'gone';
      if (comp) freshBall();
    }
    // a ball resting on the room floor rolls to a stop and waits; the companion waves for it
    function stepFloor(dt) {
      ball.floorT += dt;
      ball.p.y = floorY + BALL_R;
      ball.v.y = 0;
      const damp = Math.exp(-1.3 * dt);
      ball.v.x *= damp; ball.v.z *= damp;
      ball.p.x += ball.v.x * dt; ball.p.z += ball.v.z * dt;
      // the wall stops it rolling under
      if (ball.p.z < BALL_R + 0.02) { ball.p.z = BALL_R + 0.02; ball.v.z = Math.abs(ball.v.z) * 0.4; }
      ball.spin = Math.hypot(ball.v.x, ball.v.z) / BALL_R;
      const far = Math.hypot(ball.p.x - eye.x, ball.p.z - eye.z) > 2.6;
      if (ball.floorT > FLOOR_WAIT || far) loseBall();
    }

    // ---- the companion while the ball is with the player ----
    function stepWait(dt, time) {
      if (!comp || script || plan) return;
      if (ball.state === 'held') {
        // 0-3 s: ready, glancing between ball and face, in a different way each pass:
        // toe-bounces, a side-to-side shuffle, a low goalkeeper crouch, or a clap first
        if (holdT < 3) {
          if (waitStage === 0) { waitStage = 0.5; readyStyle = pick('ready', ['bounce', 'shuffle', 'crouch', 'clap']); if (readyStyle === 'clap') comp.play('clap', 0.6); }
          comp.lookAt(Math.sin(time * 4.4) > 0.2 ? ball.p : eye);
          if (readyStyle === 'shuffle') { if (holdT > 0.8) comp.runTo(lastSpot.x + Math.sin(time * 2.6) * 0.22, lastSpot.z, 1.2); }
          else if (readyStyle === 'crouch') { comp.pose('low'); if (Math.sin(time * 6) > 0.97 && comp.speed < 0.2) comp.jump(0.6); }
          else if (comp.speed < 0.2 && Math.sin(time * 12.5) > 0.98) comp.jump(0.9);
        } else if (holdT < 6) {
          // 3-6 s: something to watch while waiting, different each time
          if (waitStage < 1) {
            waitStage = 1; comp.pose('rest'); comp.stop();
            idleStyle = pick('idle', ['ask', 'lookaround', 'stretch', 'wiggle']);
            if (idleStyle === 'ask') { comp.tilt(0.32); comp.play('wave', 1.2); chirpAt('ask', 0.8); }
            else if (idleStyle === 'lookaround') { comp.play('lookaround', 2.6); }
            else if (idleStyle === 'stretch') { comp.play('stretch', 1.4); comp.visor.set('happy', 1.4); }
            else { comp.play('wiggle', 1.4); comp.visor.set('happy', 1.4); chirpAt('happy'); }
          }
          if (idleStyle === 'lookaround' && comp.gesture === 'lookaround') comp.lookAt(tmp.set(comp.x + Math.sin(time * 1.6) * 3, sandY + 1, comp.z + 2));
          else comp.lookAt(eye);
        } else {
          comp.lookAt(eye);
          if (waitStage < 2) { waitStage = 2; comp.tilt(0); comp.play('beckon', 1.4); comp.visor.set('happy', 1.4); }
          else if (waitStage < 3 && holdT > 7.6) { waitStage = 3; comp.play('twirl', 0.8); }
          else if (waitStage < 4 && holdT > 8.8) { waitStage = 4; comp.play('sit', 1); comp.pose('sit'); comp.visor.set('happy', 1.2); }
          // the moment hands move to throw, pop up again
          if (waitStage === 4 && (balls.palms[0].speed > 0.5 || balls.palms[1].speed > 0.5)) { waitStage = 5; comp.pose('rest'); comp.play('getup', 0.3); comp.jump(1.6); }
        }
      } else if (ball.state === 'floor') {
        // point it out: look at it, then wave the child to pick it up
        comp.lookAt(ball.floorT % 3 < 1.6 ? ball.p : eye);
        if (ball.floorT > 1.2 && waitStage !== 7) { waitStage = 7; comp.pose('rest'); comp.tilt(0.3); comp.play('beckon', 1.4); audio.chirp('ask', at(tmp.set(comp.x, sandY + 0.6, comp.z))); }
      } else {
        comp.tilt(0);
        if (comp.gesture === 'sit') comp.play('getup', 0.3);
        if (ball.state === 'flight') comp.lookAt(ball.p); else comp.lookAt(eye);
      }
    }

    // ---- the companion notices the child (round 5: "really make him interactive") ----
    // - a wave (a raised hand swinging side to side) gets a wave back, with a hop
    // - copycat: when the child crouches he crouches, when the child jumps he jumps
    const waveT = [[], []], waveSign = [0, 0];
    let lastWaveBack = -9, eyeBase = null, lastEyeY = null, copyCrouch = false, lastHop = -9;
    function stepInteract(dt, time) {
      if (!comp) return;
      const free = !plan && !script && ball.state !== 'flight' && ball.state !== 'companion' && ball.state !== 'lying';
      // waves
      balls.palms.forEach((h, i) => {
        const list = waveT[i];
        while (list.length && time - list[0] > 1.4) list.shift();
        if (!h.ok || !h.hand || h.p.y < eye.y - 0.35 || Math.abs(h.v.x) < 0.5) return;
        const sg = Math.sign(h.v.x);
        if (sg !== waveSign[i]) { waveSign[i] = sg; list.push(time); }
        if (list.length >= 4 && free && ball.state !== 'held' && time - lastWaveBack > 4) {
          lastWaveBack = time; list.length = 0;
          comp.pose('rest');
          run([
            { dur: 1.1, go: () => { comp.lookAt(eye); comp.play('wave', 1.1); comp.jump(1.8); comp.visor.set('happy', 1.6); chirpAt('wave', 0.8); } },
            { dur: 0.05 },
          ]);
        }
      });
      // copycat (eye height against a slow baseline)
      if (lastEyeY == null) { lastEyeY = eye.y; eyeBase = eye.y; }
      const vy = (eye.y - lastEyeY) / Math.max(dt, 1e-3);
      lastEyeY = eye.y;
      if (!copyCrouch) eyeBase += (eye.y - eyeBase) * Math.min(1, dt * 0.4);
      if (!free) { if (copyCrouch) { copyCrouch = false; } return; }
      if (!copyCrouch && eye.y < eyeBase - 0.28) { copyCrouch = true; comp.pose('low'); comp.lookAt(eye); chirpAt('surprised'); }
      else if (copyCrouch && eye.y > eyeBase - 0.15) { copyCrouch = false; comp.pose('rest'); comp.jump(2.2); chirpAt('happy'); }
      if (copyCrouch) comp.pose('low');
      if (vy > 1.1 && time - lastHop > 1.2 && !copyCrouch) { lastHop = time; comp.jump(2.8); comp.visor.set('happy', 1); chirpAt('happy'); }
    }

    // ---- dev hooks for emulator checks ----
    const dev = {
      // simulate the lost-ball bug: the ball stranded with nobody coming for it
      lose() { plan = null; script = null; ball.state = "rest"; ball.p.set(0.3, sandY + 0.2, -2.6); },
      get state() { return { ball: ball.state, by: ball.by, plan: plan?.kind ?? null, script: !!script, rally: { ...rally }, ready, p: ball.p.toArray().map(v => +v.toFixed(2)), comp: comp ? [+comp.x.toFixed(2), +comp.z.toFixed(2)] : null }; },
      // throw from in front of the eye: dx sideways bias, up, speed
      throwNow(speed = 2.2, dx = 0, up = 0.6) {
        ball.p.set(eye.x, eye.y - 0.3, eye.z - 0.45);
        throwBall(tmp2.set(dx, up, -speed));
      },
      batNow() { ball.p.set(eye.x, eye.y - 0.3, eye.z - 0.45); const h = { v: new Vector3(0.2, 0.3, -3), speed: 3, buzz: null }; palmBat(h); },
      catchNow() { if (ball.state === 'flight') playerCatch('both'); },
      wide() { ball.p.set(eye.x, eye.y - 0.3, eye.z - 0.45); ball.v.set(1.4, 0.9, -2.0); ball.state = 'flight'; ball.by = 'player'; ball.bounces = 0; lastThrowT = time0; makePlan(); },
      dropNow() { if (ball.state === 'held') drop(); },
      setRun(n) { rally = { passes: n, bulbs: Math.min(8, Math.floor(n / 3)), palette: rally.palette }; sign.set(n); cove.setBulbs(rally.bulbs); },
      fumbleNow() { if (comp) { rally.passes = Math.max(2, rally.passes); fumble(false); } },
      danceNow() { if (comp && ball.state === 'companion') holdAndLob('chest', 'best'); },
      holdNow() { ball.p.set(eye.x, eye.y - 0.35, eye.z - 0.4); playerCatch('both'); },
      tossNow(up = 2.4) { if (ball.state !== 'held') dev.holdNow(); toss(tmp2.set(0, up, -0.2)); },
      floorNow() { ball.p.set(eye.x + 0.2, floorY + 0.6, eye.z - 0.5); ball.v.set(0.3, -0.5, -0.4); ball.state = 'flight'; ball.by = 'player'; ball.bounces = 0; plan = null; script = null; },
      pickNow() { if (ball.state === 'floor') playerCatch('palm-right'); },
      batAt(speed = 3, up = 0.3) { ball.p.set(eye.x, eye.y - 0.3, eye.z - 0.45); palmBat({ v: new Vector3(0, up, -speed), speed, buzz: null }); },
      get eye() { return eye.toArray(); },
      get plan() { return plan ? { ...plan, left: +(plan.at - time0).toFixed(2) } : null; },
      info() {
        let calls = 0, tris = 0;
        const count = o => o.traverse(m => {
          if (!m.isMesh || !m.visible) return;
          let vis = true; for (let q = m; q; q = q.parent) if (!q.visible) { vis = false; break; }
          if (!vis) return;
          calls++;
          const g = m.geometry, n = g.index ? g.index.count : g.attributes.position.count;
          tris += n / 3 * (m.isInstancedMesh ? m.count : 1);
        });
        count(cove.root); count(free);
        const r = world?.renderer?.info?.render;
        return { calls, tris: Math.round(tris), renderer: r ? { calls: r.calls, triangles: r.triangles } : null };
      },
      get dusk() { return light.uDusk.value; },
      get win() { return { ...win, opening, sandY, floorY }; },
    };
    try { if (typeof window !== 'undefined') window.__beach = dev; } catch { /* no window */ }

    return {
      get state() { return dev.state; },
      update(dt, time, _touches, hands) {
        dt = Math.min(dt, 0.05);
        time0 = time;
        syncFrame();
        readEye();
        if (head) { head.updateWorldMatrix(true, false); headInv.copy(head.matrixWorld).invert(); }
        cove.applyStencil();
        handCutout.update();

        // light: the sun and the sand's axes follow the wall; the ball lights the cliffs
        // sunset with the run: up slowly as passes add up (golden hour at 30), back gently on a drop
        const duskT = dev.forceDusk ?? Math.min(0.9, rally.passes / 30 * 0.9);
        dusk += (duskT - dusk) * Math.min(1, dt * (duskT > dusk ? 0.25 : 0.35));
        light.uDusk.value = dusk;
        light.uSunCol.value.setRGB(1.0, 0.92 - 0.3 * dusk, 0.78 - 0.4 * dusk);
        light.uAmb.value.setRGB(0.52 - 0.04 * dusk, 0.6 - 0.16 * dusk, 0.72 - 0.12 * dusk);
        light.uSun.value.set(0.35 + 0.25 * dusk, 0.85 - 0.5 * dusk, 0.4).normalize().applyQuaternion(wallQ);
        const sm = cove.root.userData.sandMat;
        sm.uniforms.uX.value.set(1, 0, 0).applyQuaternion(wallQ);
        sm.uniforms.uZ.value.set(0, 0, 1).applyQuaternion(wallQ);
        light.uBall.value.copy(ball.p).applyMatrix4(toWorld);
        light.uBallCol.value.set(balls.ballColor());
        const wantK = ball.state === 'gone' ? 0 : ball.p.z < 0.3 ? 0.9 : 0.35;
        light.uBallK.value += (wantK - light.uBallK.value) * Math.min(1, dt * 4);

        if (!ready) {
          loadT += dt;
          if (loadT > 6) makeCompanion(); // stand-in shapes if the models never arrive
          if (!ready) { balls.update(dt, { wallMatrix: toWorld, wallQuat: wallQ, pos: ball.p, vel: ball.v, spin: 0, visible: false, inRoom: false }); return; }
        }
        if (!script && !plan && ball.state === 'companion' && !dev.started) { dev.started = true; intro(); }

        balls.readHands(hands, time, dt);
        playerHands(dt);
        stepScript(dt);
        stepPlan(dt);
        stepBall(dt);
        keepAboveGround();
        watchdog(dt);
        stepWait(dt, time);
        stepInteract(dt, time);
        comp.update(dt, time);
        // footsteps kick up sand when sprinting
        if (comp.speed > 2.2 && Math.random() < dt * 9) cove.puff(comp.x, comp.z, 1, 0.4);
        if (comp.speed > 1 && Math.random() < dt * 4) audio.step(at(tmp.set(comp.x, sandY, comp.z)));
        cove.setShadow(0, comp.x, comp.z, 0.5, comp.shadowSize());
        const ballInCove = ball.state !== 'gone' && ball.p.z < 0;
        const hb = ball.p.y - (sandY + cove.sandHeight(ball.p.x, ball.p.z));
        cove.setShadow(1, ball.p.x, ball.p.z, BALL_R * 2.6, ballInCove ? Math.max(0.2, 1 - hb / 2.2) : 0);
        cove.update(dt, time);
        const wk = cove.takeWave();
        if (wk) audio.wash(at(tmp.set(eye.x * 0.3, sandY, cove.shoreZ)), wk, 1.3 + wk * 0.6);
        sign.update(dt, time);
        balls.update(dt, {
          wallMatrix: toWorld, wallQuat: wallQ, pos: ball.p, vel: ball.v, spin: ball.state === 'flight' || ball.state === 'floor' ? ball.spin : 0,
          visible: ball.state !== 'gone', inRoom: ball.p.z > 0,
        });
      },
      dispose() {
        disposed = true;
        try { if (typeof window !== 'undefined' && window.__beach === dev) delete window.__beach; } catch { /* no window */ }
        audio.dispose();
        handCutout.dispose();
        balls.dispose();
        comp?.dispose();
        cove.dispose();
        for (const x of extra) x?.dispose?.();
        sign.dispose();
        if (freeEntity) freeEntity.dispose();
        disposeTree(free);
        free.removeFromParent();
      },
    };
  },
};
