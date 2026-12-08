// Floor is Lava (Kas, 2026-12-08): the real floor in front of the wall opens
// into a glowing volcanic chasm and the wall becomes a living Volcano Cliff.
// One loop, no menus: stepping stones rise out of the lava, the Volcano Core
// spits glowing Ice Crystals out over distant stones; hop across, grab one
// with a bare hand and throw it back at the core (or carry it over and slam
// it in) to cool the volcano. Deliver them all and the next wave reshapes the
// stones. Three hearts on the cliff: stepping in the lava costs one, with a
// cartoon SIZZLE-BOING, a geyser of sparks and 2.5 s of shield, and a rescue
// stone rises under your feet. No hearts left: a Mega-Eruption of fireworks,
// best score saved, and a giant Play Again crystal floats up in front of you;
// grab or smack it to go again.
// Waves: 1 two crystals on still stones; 2+ stones you leave behind crack
// (amber, trembling, rumbling for 3.5 s) and sink, and new ones rise so the
// crystals and the way back always stay in reach; 3+ obsidian rafts glide
// over the lava and lava bubbles rise to chest height to slap for points;
// every 3rd wave with a heart missing brings a Golden Heart Crystal.
//
// Layout: the cliff, core, eyes, hearts and board are on the wall (`group`,
// volcano.js); the chasm, stones, crystals and effects are in the room
// (`free`, an SDK transform entity copying the wall's pose, as in Throw! and
// Fruit Slice). Wall coordinates: x across, y up (floor at floorY), z out of
// the glass. The floor group `ground` sits at floorY, so stones and the pit
// use y = 0 for the real floor.
// SDK use: the head is the SDK XROrigin head (getWorldPosition); hands are the
// play system's SDK hand/controller readings (grip spaces, hand joints for
// curl/pinch); the room comes from the SDK's SceneUnderstandingSystem (XRPlane
// floor/walls through space(), XRMesh furniture boxes read here). Custom on
// purpose: grabbing and throwing copy Throw!'s bare-hand feel (curl or pinch
// to hold, fast-window release velocity) because a crystal must also be
// slammed into the core while held, which the SDK grab doesn't report; flight
// is simple kinematics with a magnetic pull (Havok is off in this app and the
// brief rules it out on Quest). The stencil pit is plain three.js material
// stencil state (see chasm.js for the bit).
import { Group, Vector3, Quaternion, Matrix4, Box3, SceneUnderstandingSystem, XRMesh } from '@iwsdk/core';
import { createChasm } from './chasm.js';
import { createStoneMeshes } from './stones.js';
import { createVolcano } from './volcano.js';
import { createCrystalMeshes, CRYSTAL_R, ICE, GOLD, AGAIN } from './crystals.js';
import { createFx } from './fx.js';
import { createLavaAudio } from './audio.js';
import {
  LIVES, CRACK_T, RAFT_R, STONE_R0, STONE_R1, MIN_GAP, lavaZone, fissureOutline, planLayout, reachable, rimStone, walkTo, raftPath, raftSwing,
  edgeDist, insideNear, createBody, stepBody, footing, stepBurn, stepThrow, crystalPoints, planWave, readHigh, saveHigh, clamp,
} from './logic.js';

const MAX_STONES = 30, MAX_CRYSTALS = 8, MAX_BUBBLES = 6;
const GRAB_R = 0.16;                 // oversized, forgiving grab reach
const HOLD_ON = 0.5, HOLD_OFF = 0.34; // curl/pinch to hold, open to let go
const OPEN_GRACE = 0.065, LOST_GRACE = 0.2;
const MIN_THROW = 0.8, THROW_BOOST = 1.15, MAX_SPEED = 9;
const ARC_T = 1.3;
const AGAIN_SIZE = 2.3;
const SIDES = ['left', 'right'];

const storage = () => { try { return window.localStorage; } catch { return null; } };

// Real furniture from the SDK's room scan as floor-local footprints in the
// wall frame: [{label, x0, x1, z0, z1, y1}].
function readFurniture(world, toWall, floorY) {
  const out = [], sys = world?.getSystem?.(SceneUnderstandingSystem);
  const box = new Box3(), v = new Vector3();
  for (const e of sys?.queries?.meshEntities?.entities ?? []) {
    try {
      if (!e.getValue(XRMesh, 'isBounded3D') || !e.object3D) continue;
      const label = e.getValue(XRMesh, 'semanticLabel') || '';
      if (/wall|floor|ceiling|door|window/i.test(label)) continue;
      const min = e.getValue(XRMesh, 'min'), max = e.getValue(XRMesh, 'max');
      e.object3D.updateWorldMatrix(true, false);
      box.makeEmpty();
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]).applyMatrix4(e.object3D.matrixWorld).applyMatrix4(toWall);
        box.expandByPoint(v);
      }
      const y1 = box.max.y - floorY;
      if (y1 < 0.05 || box.min.y - floorY > 1.0) continue; // flat on the floor, or a shelf high up
      out.push({ label, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, y1 });
    } catch { /* a mesh that went away */ }
  }
  return out;
}

export default {
  create({ PW, PH, group, world = null, head = null, space = null }) {
    // ---- frames: wall <-> world (as in Fruit Slice) ----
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
    const ground = new Group(); ground.position.y = floorY; free.add(ground);
    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements, b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      if (!moved) return;
      toWorld.copy(group.matrixWorld); toWall.copy(toWorld).invert(); readFrame();
      if (freeEntity) { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
      ground.position.y = floorY;
    }
    const eye = new Vector3(0, floorY + 1.4, 1.4);
    let eyeFake = null;
    function readEye() {
      if (eyeFake) eye.set(eyeFake.x, floorY + eyeFake.h, eyeFake.z);
      else if (head) { head.getWorldPosition(eye).applyMatrix4(toWall); if (!Number.isFinite(eye.y)) eye.set(0, floorY + 1.4, 1.4); }
      else eye.set(0, floorY + 1.4, 1.4);
    }
    readEye();

    // ---- the room: zone, fissure outline, furniture ----
    let sp = null; try { sp = space?.() ?? null; } catch { sp = null; }
    const zone = lavaZone(sp);
    const poly = fissureOutline(zone, 72, (Math.random() * 1e6) | 0);
    const furniture = readFurniture(world, toWall, floorY);

    // ---- build ----
    const chasm = createChasm({ parent: ground, poly, furniture });
    const stoneMeshes = createStoneMeshes(ground, MAX_STONES);
    const volcano = createVolcano({ group, PW, PH });
    const crystalMeshes = createCrystalMeshes(free, MAX_CRYSTALS);
    const fx = createFx(free);
    const audio = createLavaAudio();

    // ---- pools ----
    const v3 = () => new Vector3();
    const stones = [];
    for (let i = 0; i < MAX_STONES; i++) stones.push({
      on: false, solid: false, x: 0, z: 0, r: 0.3, y: -0.8, state: 'off', t: 0, delay: 0, role: 'path', crystal: false, golden: false,
      visited: false, leftT: 0, rescue: 0, spin: 0, tremble: 0, crackK: 0, under: false,
      raft: { ax: 0, az: 0, bx: 0, bz: 0, ph: 0, rate: 0 },
    });
    const crystals = [];
    for (let i = 0; i < MAX_CRYSTALS; i++) crystals.push({
      on: false, kind: 'ice', state: 'off', stone: null, h: 1, pos: v3(), vel: v3(), from: v3(), to: v3(), t: 0, delay: 0,
      spin: Math.random() * 6, tilt: 0, hand: null, openT: 0, lostT: 0, throwZ: 0, glow: 0, size: 1,
      samp: new Float32Array(16 * 4), sn: 0,
    });
    const bubbles = [];
    for (let i = 0; i < MAX_BUBBLES; i++) bubbles.push({ on: false, x: 0, y: 0, z: 0, r: 0.12, t: 0, top: 1, seed: Math.random() * 6, state: 'rise' });
    const H = {};
    for (const side of SIDES) H[side] = { side, seen: false, missT: 9, grab: v3(), tip: v3(), metric: 0, holding: null, buzz: null, speed: 0 };

    const body = createBody();
    const burnSt = { off: 0, shield: 0 };
    const state = {
      phase: 'intro', wave: 0, score: 0, best: readHigh(storage()), lives: LIVES, newBest: false, streak: 0,
      introT: 0, clearT: -1, overT: 0, bubbleT: 5, under: -1, burns: 0, delivered: 0, slams: 0, throws: 0, pops: 0, leaps: 0,
      heatT: 0, againOut: false,
    };
    let time = 0, disposed = false, lastJumps = 0;
    const _a = v3(), _b = v3(), _p = v3(), _core = { x: 0, y: 0, z: 0, r: 0.2 };
    const floorPt = (x, z, out) => out.set(x, floorY, z);

    // ---- stones ----
    function allocStone() { return stones.find(s => !s.on && s.state === 'off') ?? null; }
    function riseStone(x, z, r, role, delay = 0, fast = false) {
      const s = allocStone(); if (!s) return null;
      Object.assign(s, { on: true, solid: false, island: false, x, z, r, y: -0.8, state: 'rise', t: fast ? 0.5 : 0, delay, role, crystal: false, golden: false, visited: false, leftT: 0, rescue: role === 'rescue' ? 1 : 0, spin: Math.random() * 0.8, tremble: 0, crackK: 0 });
      return s;
    }
    function sinkStone(s, quiet = false) {
      if (s.state === 'sink' || s.state === 'off') return;
      s.state = 'sink'; s.t = 0; s.on = false; s.solid = false; s.crystal = false;
      if (!quiet) audio.sink();
    }
    // active stones as a plain list for the layout maths
    const live = () => stones.filter(s => s.on);

    // ---- waves ----
    function hoverHeight() {
      const eh = body.base ?? 1.4, lo = Math.min(0.85, eh - 0.45), hi = Math.max(lo + 0.02, eh - 0.25);
      return lo + Math.random() * (hi - lo);
    }
    function startWave(n) {
      state.wave = n; state.streak = 0; state.clearT = -1;
      burnSt.shield = Math.max(burnSt.shield, n === 1 ? 2.0 : 1.2); // a moment to find your feet
      const plan = planWave(n, state.lives);
      const cur = state.under >= 0 ? stones[state.under] : null;
      const keep = cur && cur.on ? { x: cur.x, z: cur.z, r: cur.r } : null; // (a raft under the player stops and stays)
      const L = planLayout({ poly, zone, furniture, start: { x: eye.x, z: eye.z }, keep, crystals: plan.crystals + (plan.golden ? 1 : 0), fillers: plan.rafts ? 1 : plan.fillers, seed: (Math.random() * 1e9) | 0 });
      // everything except the stone under the player sinks; the new layout rises in a ripple from the player
      for (const s of stones) if (s.on && s !== cur) sinkStone(s, true);
      if (stones.some(s => s.state === 'sink')) audio.sink();
      const map = [];
      L.stones.forEach((q, i) => {
        if (i === 0 && keep) { map.push(cur); cur.role = 'start'; return; }
        const d = Math.hypot(q.x - eye.x, q.z - eye.z);
        map.push(riseStone(q.x, q.z, q.r, q.role, 0.15 + d * 0.35));
      });
      audio.grind(1.4);
      // rafts: a ferry gliding between two stones (or out to a little island
      // across the lava); with no room for one, a stone becomes a raft that
      // drifts back and forth across its spot
      let island = null;
      const L2 = live();
      for (let k = 0; k < plan.rafts; k++) {
        const R = raftPath(L2, poly, furniture);
        if (R) {
          const s = riseStone(R.ax, R.az, RAFT_R, 'raft', 0.8 + k * 0.4);
          if (!s) break;
          Object.assign(s.raft, { ax: R.ax, az: R.az, bx: R.bx, bz: R.bz, ph: 0, rate: 0.12 / Math.max(0.25, Math.hypot(R.bx - R.ax, R.bz - R.az)) });
          L2.push(s);
          if (R.island && !island) { island = riseStone(R.island.x, R.island.z, R.island.r, 'path', 0.9); if (island) { island.island = true; L2.push(island); } }
          continue;
        }
        const order = L2.map((q, i) => i).filter(i => L2[i] !== cur && L2[i].role !== 'raft' && L2[i].role !== 'start')
          .sort((a, b) => (L2[b].role === 'crystal') - (L2[a].role === 'crystal'));
        for (const i of order) {
          const W = raftSwing(L2, i, poly, furniture);
          if (!W) continue;
          L2[i].role = 'raft';
          Object.assign(L2[i].raft, { ax: W.ax, az: W.az, bx: W.bx, bz: W.bz, ph: 0.5, rate: 0.1 / Math.max(0.25, 2 * W.A) });
          break;
        }
      }
      // crystals: the farthest crystal stone gets the golden one (if due); a
      // ferry's island gets one too
      const cs = L.crystal.map(i => map[i]).filter(Boolean);
      cs.sort((a, b) => Math.hypot(b.x - eye.x, b.z - eye.z) - Math.hypot(a.x - eye.x, a.z - eye.z));
      if (island && cs.length > 1) cs[cs.length - 1] = island;
      cs.forEach((s, i) => launchCrystal(plan.golden && i === 0 ? 'gold' : 'ice', s, 1.6 + i * 0.3));
      state.bubbleT = 4 + Math.random() * 3;
    }
    function launchCrystal(kind, stone, delay = 0) {
      const c = crystals.find(k => !k.on); if (!c) return null;
      Object.assign(c, { on: true, kind, state: 'arc', stone, h: hoverHeight(), t: 0, delay, hand: null, openT: 0, lostT: 0, glow: 0, size: 1, sn: 0 });
      stone.crystal = true; stone.golden = kind === 'gold';
      c.from.copy(volcano.corePos); c.from.z += volcano.R * 0.9;
      c.pos.copy(c.from);
      return c;
    }
    // where a crystal waits: over its stone
    function hoverPoint(c, out) {
      const s = c.stone;
      return out.set(s.x, floorY + c.h + Math.sin(time * 1.8 + c.spin) * 0.025, s.z);
    }
    // back to its stone (a dropped, missed or fizzled crystal): out of the core again
    function returnCrystal(c, delay = 0.5) {
      if (!c.stone || !c.stone.on) c.stone = nearestStone(c.pos.x, c.pos.z) ?? c.stone;
      c.state = 'arc'; c.t = 0; c.delay = delay; c.hand = null;
      c.from.copy(volcano.corePos); c.from.z += volcano.R * 0.9; c.pos.copy(c.from);
      if (c.stone) { c.stone.crystal = true; c.stone.golden = c.kind === 'gold'; }
    }
    function nearestStone(x, z) {
      let best = null, bd = Infinity;
      for (const s of stones) if (s.on && s.role !== 'raft') { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
      return best;
    }

    // keep every waiting crystal, and the way back to the rim, in reach of the player
    function repair() {
      const L = live(), from = state.under >= 0 ? L.indexOf(stones[state.under]) : -1;
      const reachSet = new Set();
      const seeds = from >= 0 ? [from] : L.map((s, i) => i).filter(i => rimStone(L[i], poly));
      for (const i of seeds) for (const j of reachable(L, i)) reachSet.add(j);
      if (!reachSet.size) return;
      const before = L.length;
      const fix = (tx, tz, isGoal) => {
        let best = -1, bd = Infinity;
        for (const i of reachSet) { const d = Math.hypot(L[i].x - tx, L[i].z - tz); if (d < bd) { bd = d; best = i; } }
        if (best < 0 || isGoal(best)) return;
        walkTo(L, best, tx, tz, { poly, furniture });
        for (const j of reachable(L, best)) reachSet.add(j);
      };
      for (const c of crystals) {
        if (!c.on || !c.stone || c.stone.role === 'raft' || c.stone.island || c.state === 'held' || c.state === 'fly') continue;
        const k = L.indexOf(c.stone);
        if (k >= 0 && !reachSet.has(k)) fix(c.stone.x, c.stone.z, i => i === k);
      }
      // a way back towards the wall
      if (![...reachSet].some(i => rimStone(L[i], poly) && L[i].z < zone.z0 + 0.9)) {
        let rx = eye.x, rz = zone.z0 + 0.25;
        const p = insideNear(rx, rz, poly, STONE_R1); rx = p.x; rz = p.z;
        fix(rx, rz, i => rimStone(L[i], poly));
      }
      for (let i = before; i < L.length; i++) riseStone(L[i].x, L[i].z, L[i].r, 'path', 0.1 + (i - before) * 0.2);
      if (L.length > before) audio.grind(1);
    }

    // ---- the player's feet ----
    function burn() {
      state.burns++; state.streak = 0;
      floorPt(eye.x, eye.z, _a);
      fx.geyser(_a.x, _a.y, _a.z, 70);
      fx.burst(_a.x, _a.y + 0.05, _a.z, 20, [0xffffff, 0xd0d0d0], 0.8, 0.02, 0.9, 1.2, 0.5); // steam puff
      audio.sizzle();
      for (const side of SIDES) H[side].buzz?.(1, 180);
      if (state.phase === 'play') {
        state.lives = Math.max(0, state.lives - 1);
        volcano.setLives(state.lives);
        volcano.heartPos(state.lives, _b); fx.burst(_b.x, _b.y, _b.z + 0.05, 24, [0xff2f55, 0xffd0d8], 0.6, 0.016, 0.8, 0.3, 1.5);
      }
      // a rescue stone rises right under their feet (unless they are already on rock)
      if (footing(eye.x, eye.z, stones, poly) === -1) {
        let bestP = null, bestR = 0;
        for (let k = 0; k < 9; k++) {
          const a = k * Math.PI / 4, d = k ? 0.15 : 0;
          const p = insideNear(eye.x + Math.cos(a) * d, eye.z + Math.sin(a) * d, poly, STONE_R0 * 0.75);
          let r = STONE_R1;
          for (const s of stones) if (s.on) r = Math.min(r, Math.hypot(s.x - p.x, s.z - p.z) - s.r - MIN_GAP);
          // it must hold them where they stand
          if (r >= STONE_R0 * 0.75 && Math.hypot(p.x - eye.x, p.z - eye.z) < r + 0.15 && r > bestR) { bestR = r; bestP = p; }
        }
        if (bestP) { riseStone(bestP.x, bestP.z, bestR, 'rescue', 0, true); audio.grind(0.6); }
      }
      if (state.lives === 0 && state.phase === 'play') gameOver();
      else repair();
    }

    // ---- delivery ----
    function deliver(c, how) {
      const p = c.pos, kind = c.kind;
      c.on = false; c.state = 'off';
      if (c.stone) { c.stone.crystal = false; c.stone.golden = false; }
      volcano.blast(); chasm.setHeat(0.45); state.heatT = 1.2;
      fx.burst(p.x, p.y, p.z, 50, [0xbff4ff, 0xffffff, 0x6fe0ff], 1.6, 0.016, 1.0, 0.2, 1.5);
      if (kind === 'again') { restart(); return; }
      state.streak++; state.delivered++;
      if (how === 'slam') state.slams++; else state.throws++;
      const longShot = how === 'throw' && c.throwZ > 1.2;
      state.score += crystalPoints(state.streak, longShot);
      audio.hit(state.streak);
      if (kind === 'gold' && state.lives < LIVES) {
        state.lives++; volcano.setLives(state.lives); audio.golden();
        volcano.heartPos(state.lives - 1, _b); fx.burst(_b.x, _b.y, _b.z + 0.05, 30, [0xffd24a, 0xff2f55, 0xffffff], 0.7, 0.016, 1, 0.3, 1);
      }
      if (kind === 'gold') state.score += 15;
      if (state.phase === 'play' && !crystals.some(k => k.on && k.kind !== 'again')) {
        state.clearT = 0; state.score += 10 * state.wave;
        audio.waveClear(state.wave);
        const cp = volcano.corePos;
        for (let i = 0; i < 4; i++) fx.firework(cp.x + (Math.random() - 0.5) * 1.2, cp.y + 0.5 + Math.random() * 0.6, 0.6 + Math.random() * 0.8, [0x7fe8ff, 0xffd24a, 0x9dffb0, 0xff8ad8][i]);
      }
    }

    // ---- round flow ----
    function gameOver() {
      state.phase = 'over'; state.overT = 0; state.againOut = false;
      state.newBest = saveHigh(storage(), state.score);
      state.best = Math.max(state.best, state.score * (state.newBest ? 1 : 0), readHigh(storage()));
      audio.finale(state.newBest);
      volcano.rumble(1);
      for (const c of crystals) if (c.on) { fx.burst(c.pos.x, c.pos.y, c.pos.z, 14, [0xbff4ff, 0xffffff], 0.6, 0.012, 0.6, 0.2, 1); if (c.hand) H[c.hand].holding = null; c.on = false; c.state = 'off'; if (c.stone) c.stone.crystal = false; }
      for (const b of bubbles) b.on = false;
    }
    function restart() {
      state.phase = 'play'; state.score = 0; state.lives = LIVES; state.newBest = false; state.streak = 0; state.againOut = false;
      burnSt.off = 0; burnSt.shield = 2.0;
      volcano.setLives(LIVES); audio.restart();
      startWave(1);
    }
    function spawnAgain() {
      const c = crystals.find(k => !k.on); if (!c) return;
      // in front of the player, towards the wall, at chest height
      _a.set(-eye.x * 0.2, 0, -1).normalize();
      const x = eye.x + _a.x * 0.45, z = Math.max(0.3, eye.z - 0.45), y = Math.max(floorY + 0.7, eye.y - 0.3);
      Object.assign(c, { on: true, kind: 'again', state: 'again', stone: null, t: 0, delay: 0, hand: null, glow: 1, size: AGAIN_SIZE });
      c.to.set(x, y, z); c.pos.set(x, y - 0.6, z);
      state.againOut = true;
      audio.golden();
    }

    // ---- hands ----
    function holdMetric(h) { return h.shape ? Math.max(h.shape.pinch ?? 0, h.shape.curl ?? 0) : (h.active ? 1 : 0); }
    let fakeHand = null;
    function readHands(dt, touches, hands) {
      for (const side of SIDES) {
        const R = H[side];
        let g = hands.find(q => q.id === side), tp = touches.find(q => q.id === side);
        if (fakeHand?.side === side) { g = { x: fakeHand.p.x, y: fakeHand.p.y, z: fakeHand.p.z, shape: { curl: fakeHand.m, pinch: 0, palm: fakeHand.p }, buzz: null }; tp = { x: fakeHand.p.x, y: fakeHand.p.y, d: fakeHand.p.z }; }
        if (!g) { R.seen = false; R.missT += dt; R.speed = 0; continue; }
        const was = R.seen ? _p.copy(R.grab) : null;
        const pal = g.shape?.palm;
        if (pal) R.grab.set(pal.x, pal.y, pal.z); else R.grab.set(g.x, g.y, g.z);
        if (tp) R.tip.set(tp.x, tp.y, tp.d); else R.tip.copy(R.grab);
        R.speed = was && dt > 0 ? R.grab.distanceTo(was) / dt : 0;
        R.metric = holdMetric(g); R.buzz = g.buzz ?? null; R.seen = true; R.missT = 0;
      }
    }
    function pushSample(c, p) {
      const o = (c.sn % 16) * 4; c.samp[o] = time; c.samp[o + 1] = p.x; c.samp[o + 2] = p.y; c.samp[o + 3] = p.z; c.sn++;
    }
    // release velocity: the fastest 3-sample stretch in the last 0.13 s (Throw!-style)
    function releaseVel(c, out) {
      out.set(0, 0, 0);
      let best = -1;
      const n = Math.min(16, c.sn);
      for (let k = 0; k + 3 < n; k++) {
        const i1 = (c.sn - 1 - k) % 16, i0 = (c.sn - 1 - k - 3) % 16, o1 = i1 * 4, o0 = i0 * 4;
        if (time - c.samp[o1] > 0.13 + OPEN_GRACE) break;
        const dt = c.samp[o1] - c.samp[o0]; if (dt < 1e-3) continue;
        const vx = (c.samp[o1 + 1] - c.samp[o0 + 1]) / dt, vy = (c.samp[o1 + 2] - c.samp[o0 + 2]) / dt, vz = (c.samp[o1 + 3] - c.samp[o0 + 3]) / dt;
        const s2 = vx * vx + vy * vy + vz * vz;
        if (s2 > best) { best = s2; out.set(vx, vy, vz); }
      }
      out.multiplyScalar(THROW_BOOST);
      // across the room, a little extra lift so the arc carries
      const horiz = Math.hypot(out.x, out.z); if (horiz > 1.2) out.y += Math.min(0.4, horiz * 0.06);
      return out.clampLength(0, MAX_SPEED);
    }
    function grabCheck() {
      for (const side of SIDES) {
        const R = H[side];
        if (!R.seen || R.holding || R.metric < HOLD_ON) continue;
        let best = null, bd = GRAB_R;
        for (const c of crystals) {
          if (!c.on || c.hand || !(c.state === 'hover' || c.state === 'arc' || c.state === 'again' || c.state === 'fly')) continue;
          if (c.state === 'arc' && c.t < 0.5) continue;
          const reach = GRAB_R * (c.kind === 'again' ? 1.8 : 1);
          const d = Math.min(R.grab.distanceTo(c.pos), R.tip.distanceTo(c.pos));
          if (d < reach && d < bd + (reach - GRAB_R)) { bd = d; best = c; }
        }
        if (!best) continue;
        if (best.kind === 'again') { deliver(best, 'grab'); continue; }
        best.state = 'held'; best.hand = side; best.openT = 0; best.lostT = 0; best.sn = 0;
        if (best.stone) { best.stone.crystal = false; best.stone.golden = false; }
        R.holding = best;
        audio.grab(); R.buzz?.(0.4, 30);
        fx.burst(best.pos.x, best.pos.y, best.pos.z, 10, [0xbff4ff, 0xffffff], 0.4, 0.01, 0.4, 0.2, 0.5);
      }
    }

    // ---- the frame ----
    function update(dt, t, touches = [], hands = []) {
      if (disposed) return;
      dt = Math.min(dt, 0.05); time += dt;
      syncFrame(); readEye();
      stepBody(body, eye.y - floorY, dt);
      if (body.jumps !== lastJumps) {
        lastJumps = body.jumps; state.leaps++;
        if (state.phase === 'play') { audio.leap(); fx.burst(eye.x, floorY + 0.03, eye.z, 14, [0x7fe8ff, 0xffffff], 0.5, 0.01, 0.4, 0.1, 0.5); }
      }
      volcano.place(floorY + (body.base ?? 1.4) - 0.12);
      _core.x = volcano.corePos.x; _core.y = volcano.corePos.y; _core.z = volcano.corePos.z + volcano.R * 0.4; _core.r = volcano.R;
      readHands(dt, touches, hands); fakeHand = null;
      audio.tick(dt, state.wave, state.phase === 'play');
      state.heatT = Math.max(0, state.heatT - dt); if (state.heatT <= 0) chasm.setHeat(1);

      // ---- phases ----
      if (state.phase === 'intro') {
        state.introT += dt;
        if (state.introT > 0.6) { state.phase = 'play'; startWave(1); }
      } else if (state.phase === 'play') {
        if (state.clearT >= 0) { state.clearT += dt; if (state.clearT > 1.8) startWave(state.wave + 1); }
        if (state.wave >= 3) {
          state.bubbleT -= dt;
          if (state.bubbleT <= 0) { state.bubbleT = 3.5 + Math.random() * 3.5; spawnBubble(); }
        }
      } else if (state.phase === 'over') {
        state.overT += dt;
        // the Mega-Eruption: fireworks out of the volcano for 3 s
        if (state.overT < 3.2 && Math.random() < dt * 7) {
          const cp = volcano.corePos;
          fx.firework(cp.x + (Math.random() - 0.5) * 2, floorY + 1.3 + Math.random() * 1.1, 0.5 + Math.random() * 1.6, [0xff5a1a, 0xffd24a, 0x7fe8ff, 0xff4fa0, 0x9dffb0][(Math.random() * 5) | 0]);
          if (Math.random() < 0.5) fx.geyser(cp.x + (Math.random() - 0.5) * 0.4, cp.y, cp.z + 0.2, 20);
        }
        if (state.overT > 2.2 && !state.againOut) spawnAgain();
      }

      // ---- stones ----
      let under = -1;
      for (let i = 0; i < stones.length; i++) {
        const s = stones[i];
        if (s.state === 'off') continue;
        if (s.delay > 0) { s.delay -= dt; continue; }
        s.t += dt; s.rescue = Math.max(0, s.rescue - dt * 0.4);
        if (s.state === 'rise') {
          const k = Math.min(1, s.t / 0.9), e = 1 - Math.pow(1 - k, 3);
          s.y = -0.8 * (1 - e) + Math.sin(k * Math.PI) * 0.01;
          s.tremble = (1 - k) * 0.8; s.solid = k > 0.6;
          if (k >= 1) { s.state = 'solid'; s.y = 0; s.tremble = 0; s.solid = true; }
        } else if (s.state === 'crack') {
          s.crackK = Math.min(1, s.t / CRACK_T); s.tremble = 0.3 + s.crackK * 1.2; s.y = -s.crackK * 0.012;
          if (Math.random() < dt * 8) fx.spark(s.x + (Math.random() - 0.5) * s.r * 1.6, floorY + 0.02, s.z + (Math.random() - 0.5) * s.r * 1.6, (Math.random() - 0.5) * 0.2, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2, 0xff8a1c, 0.008, 0.6, 1);
          if (s.crackK >= 1) { sinkStone(s); fx.burst(s.x, floorY + 0.02, s.z, 26, [0xff8a1c, 0xffd24a], 0.8, 0.012, 0.7, 0.6, 3); }
        } else if (s.state === 'sink') {
          s.y -= dt * (0.35 + s.t * 0.8); s.tremble = 0.4;
          if (s.y < -0.9) { s.state = 'off'; s.y = -0.9; if (state.phase === 'play') repair(); }
        }
        if (s.role === 'raft' && s.on) {
          const R = s.raft; R.ph += dt * R.rate;
          const pp = R.ph % 2, u = 0.5 - 0.5 * Math.cos(Math.PI * (pp < 1 ? pp : 2 - pp));
          s.x = R.ax + (R.bx - R.ax) * u; s.z = R.az + (R.bz - R.az) * u;
          s.spin += dt * 0.08;
        }
      }
      // where the player is
      under = footing(eye.x, eye.z, stones, poly);
      const onStone = under >= 0;
      for (let i = 0; i < stones.length; i++) stones[i].under = i === under;
      if (onStone) stones[under].visited = true;
      if (state.under !== under) { state.under = under; }
      // cracking (wave 2+): stones you stood on and left crack after a moment
      if (state.phase === 'play' && planWave(state.wave, state.lives).cracking) {
        for (let i = 0; i < stones.length; i++) {
          const s = stones[i];
          if (!s.on || s.state !== 'solid' || !s.visited || i === under || s.crystal || s.role === 'raft') { s.leftT = 0; continue; }
          s.leftT += dt;
          if (s.leftT > 0.8) { s.state = 'crack'; s.t = 0; audio.crack(); }
        }
      }
      // burns
      if (state.phase === 'play') {
        const safe = under !== -1;
        if (stepBurn(burnSt, safe, body.leap, dt)) burn();
      }
      let ringState = under >= 0 ? 'stone' : under === -2 ? 'ground' : 'warn';
      if (body.leap > 0 && under === -1) ringState = 'leap';
      if (burnSt.shield > 0) ringState = 'shield';
      fx.ring(eye.x, eye.z, floorY, ringState, time);
      if (burnSt.shield > 0 && Math.random() < dt * 25) fx.spark(eye.x + (Math.random() - 0.5) * 0.4, floorY + 0.02, eye.z + (Math.random() - 0.5) * 0.4, 0, 0.5 + Math.random() * 0.4, 0, 0xffb347, 0.008, 0.5, 0.5);

      // ---- crystals ----
      grabCheck();
      for (const c of crystals) {
        if (!c.on) continue;
        c.spin += dt * (c.state === 'hover' ? 1.4 : c.state === 'held' ? 0.4 : 4);
        if (c.delay > 0) { c.delay -= dt; if (c.delay <= 0 && c.state === 'arc') { audio.launch(); volcano.rumble(0.8); fx.burst(c.from.x, c.from.y, c.from.z, 16, [0xbff4ff, 0xff8a1c], 0.8, 0.012, 0.5, 0.3, 2); } continue; }
        c.t += dt;
        if (c.state === 'arc') {
          if (!c.stone || (!c.stone.on && c.stone.state !== 'rise')) c.stone = nearestStone(c.pos.x, c.pos.z);
          if (!c.stone) { c.on = false; continue; }
          hoverPoint(c, c.to);
          const k = Math.min(1, c.t / ARC_T), e = k * k * (3 - 2 * k);
          c.pos.lerpVectors(c.from, c.to, e); c.pos.y += Math.sin(k * Math.PI) * 0.7;
          if (k >= 1) { c.state = 'hover'; audio.land(); fx.burst(c.pos.x, c.pos.y, c.pos.z, 12, [0xbff4ff, 0xffffff], 0.4, 0.01, 0.5, 0.1, 0.4); }
        } else if (c.state === 'hover') {
          if (!c.stone?.on) { returnCrystal(c, 0.2); continue; }
          hoverPoint(c, c.pos);
        } else if (c.state === 'held') {
          const R = H[c.hand];
          if (!R.seen) {
            c.lostT += dt;
            if (c.lostT > LOST_GRACE) { R.holding = null; returnCrystal(c, 0.4); continue; }
          } else {
            c.lostT = 0;
            c.pos.copy(R.grab);
            pushSample(c, c.pos);
            // carry & slam: push it into the core
            if (c.pos.distanceTo(_a.set(_core.x, _core.y, _core.z)) < _core.r + CRYSTAL_R + 0.03) { R.holding = null; deliver(c, 'slam'); R.buzz?.(1, 80); continue; }
            if (R.metric < HOLD_OFF) c.openT += dt; else c.openT = 0;
            if (c.openT >= OPEN_GRACE) {
              R.holding = null; c.hand = null;
              releaseVel(c, c.vel);
              if (c.vel.length() >= MIN_THROW) { c.state = 'fly'; c.t = 0; c.throwZ = c.pos.z; audio.whoosh(Math.min(1, c.vel.length() / 5)); R.buzz?.(0.3, 20); }
              else returnCrystal(c, 0.6);
            }
          }
        } else if (c.state === 'fly') {
          stepThrow(c.pos, c.vel, _core, dt);
          if (Math.random() < dt * 40) fx.spark(c.pos.x, c.pos.y, c.pos.z, 0, 0, 0, 0xbff4ff, 0.009, 0.35, 0);
          if (c.pos.distanceTo(_a.set(_core.x, _core.y, _core.z)) < _core.r + CRYSTAL_R * 1.3) { deliver(c, 'throw'); continue; }
          if (c.pos.z < 0.02 && c.vel.z < 0) {
            // hit the cliff: a frosty little splash and it comes back out of the core
            fx.burst(c.pos.x, c.pos.y, 0.03, 18, [0xbff4ff, 0xffffff], 0.7, 0.01, 0.5, 0.2, 2); audio.miss();
            returnCrystal(c, 0.7); continue;
          }
          if (c.pos.y < floorY + 0.02) {
            if (edgeDist(c.pos.x, c.pos.z, poly) > 0) { fx.burst(c.pos.x, floorY + 0.02, c.pos.z, 20, [0xff8a1c, 0xffffff], 0.8, 0.012, 0.6, 1, 3); audio.fizzle(); }
            else { fx.burst(c.pos.x, floorY + 0.02, c.pos.z, 12, [0xbff4ff, 0xffffff], 0.5, 0.01, 0.4, 0.5, 2); audio.miss(); }
            returnCrystal(c, 0.7); continue;
          }
          if (c.t > 4) { returnCrystal(c, 0.3); continue; }
        } else if (c.state === 'again') {
          // the Play Again crystal floats up and bobs; a smack or a grab restarts
          const k = Math.min(1, c.t / 1.2);
          c.pos.lerp(_a.copy(c.to).setY(c.to.y + Math.sin(time * 2) * 0.03), Math.min(1, dt * 3 * (0.4 + k)));
          for (const side of SIDES) {
            const R = H[side];
            if (R.seen && c.t > 0.8 && Math.min(R.tip.distanceTo(c.pos), R.grab.distanceTo(c.pos)) < CRYSTAL_R * AGAIN_SIZE + 0.08) { deliver(c, 'smack'); break; }
          }
        }
      }

      // ---- bubbles ----
      for (const b of bubbles) {
        if (!b.on) continue;
        b.t += dt;
        if (b.state === 'rise') { const k = Math.min(1, b.t / 2.6); b.y = floorY - 0.1 + (b.top - (floorY - 0.1)) * (1 - Math.pow(1 - k, 2)); b.r = 0.04 + 0.08 * k; if (k >= 1) { b.state = 'bob'; b.t = 0; } }
        else if (b.state === 'bob') { b.y = b.top + Math.sin(b.t * 2.4 + b.seed) * 0.03; if (b.t > 6) { b.state = 'sink'; b.t = 0; } }
        else { b.y -= dt * 0.5; b.r *= 1 - dt * 0.6; if (b.y < floorY - 0.1) { b.on = false; continue; } }
        for (const side of SIDES) {
          const R = H[side];
          if (!R.seen || state.phase !== 'play') continue;
          const d = Math.min(R.tip.distanceTo(_a.set(b.x, b.y, b.z)), R.grab.distanceTo(_a));
          if (d < b.r + 0.05 && (R.speed > 0.35 || b.state === 'bob')) {
            b.on = false; state.pops++; state.score += 3;
            fx.burst(b.x, b.y, b.z, 34, [0xff8a1c, 0xffd24a, 0xffffff], 1.1, 0.013, 0.7, 0.3, 2); audio.pop(); R.buzz?.(0.5, 40);
            break;
          }
        }
      }
      fx.bubbles(bubbles, time);

      // ---- draw ----
      stoneMeshes.begin();
      for (const s of stones) if (s.state !== 'off' && s.delay <= 0) stoneMeshes.draw(s, time);
      stoneMeshes.end();
      crystalMeshes.begin();
      for (const c of crystals) {
        if (!c.on || c.delay > 0) continue;
        const col = c.kind === 'gold' ? GOLD : c.kind === 'again' ? AGAIN : ICE;
        const glow = c.state === 'held' ? 1.3 : 0.7 + 0.3 * Math.sin(time * 4 + c.spin);
        crystalMeshes.draw(c.pos, c.spin, c.state === 'fly' ? c.spin * 0.7 : 0.15, c.size * (c.state === 'again' ? 1 + 0.06 * Math.sin(time * 4) : 1), col, glow);
        if (c.state === 'hover' && c.stone) crystalMeshes.beam(c.stone.x, floorY + 0.02, c.stone.z, c.pos.y - CRYSTAL_R, col, 0.6 + 0.4 * Math.sin(time * 3 + c.spin));
      }
      crystalMeshes.end();
      chasm.update(dt, time);
      fx.update(dt);
      volcano.update(dt, time, eye);
      volcano.board({ score: state.score, wave: state.wave, best: Math.max(state.best, state.newBest ? state.score : 0), newBest: state.newBest });
    }

    function spawnBubble() {
      const b = bubbles.find(k => !k.on); if (!b) return;
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * Math.PI * 2, d = 0.45 + Math.random() * 0.35;
        const x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d;
        if (edgeDist(x, z, poly) < 0.15) continue;
        if (stones.some(s => s.on && Math.hypot(s.x - x, s.z - z) < s.r + 0.05)) continue;
        Object.assign(b, { on: true, x, z, y: floorY - 0.1, r: 0.04, t: 0, state: 'rise', top: floorY + clamp((body.base ?? 1.4) - 0.45, 0.6, 1.4) });
        audio.grind(0.3);
        return;
      }
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      audio.dispose();
      chasm.dispose(); stoneMeshes.dispose(); volcano.dispose(); crystalMeshes.dispose(); fx.dispose();
      ground.removeFromParent(); free.removeFromParent();
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
    }

    const api = {
      update, dispose, state, stones, crystals, bubbles, body, eye, poly, zone, furniture, free, group,
      get disposed() { return disposed; },
      // dev/test hooks (the emulator): a hand at p (wall coords) closed by m (0..1) this frame
      hand(side, p, m) { fakeHand = { side, p, m }; },
      // pin the eye (x, z wall coords, h above floor); null gives it back to the headset
      pinEye(x, z, h) { eyeFake = x == null ? null : { x, z, h }; },
      endRound() { state.lives = 1; burnSt.shield = 0; burn(); },
      clearWave() { for (const c of crystals) if (c.on && c.kind !== 'again') deliver(c, 'throw'); },
      counts: () => ({ stones: stones.filter(s => s.on).length, crystals: crystals.filter(c => c.on).length, sparks: fx.live(), bubbles: bubbles.filter(b => b.on).length }),
      corePos: () => volcano.corePos.clone(),
    };
    if (import.meta.env?.DEV) window.__lava = api;
    return api;
  },
};
