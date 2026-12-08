// Floor is Lava (Kas, 2026-12-08; playtest polish + five worlds 12:13): the
// real floor in front of the wall opens into a pit, stepping stones rise out
// of it, and the wall becomes a window into one of five worlds (Volcano,
// Deep Ocean, Outer Space, Neon Slime, Frozen Canyon; worlds/*.js). One loop,
// no menus: the Core in the window spits the world's gems out; they float
// beside the stones over the pit. Hop across, grab one with a bare hand (a
// magnetic halo and tether lock on within 15 cm; CHING, a shockwave round the
// wrist, it glows in your hand) and throw it back at the Core, carry it over
// and push it in, or swat it with an open hand and it lobs into the Core.
// Every gem fills a socket on the wall with the next note up the scale; fill
// them all and the stones reshape for the next level.
// Levels: a world lasts two levels: still stones, then cracking stones and
// the world's hazard (bubbles, jellyfish, slime blobs and frost shards to
// slap for points; in space, laser rings to duck under). From level 11
// (turbo) stones crack faster, standing still too long heats your stone
// ("hot feet") and hazards come quicker. After every second level the
// Sanctuary Stone appears: a golden beam to the ceiling and a chord, the
// other stones tremble and sink over 5 s; get onto it and a portal ring
// sweeps up, the world shifts and you get a heart back. Miss it and you take
// a gentle splash (one heart) and the world shifts anyway.
// Three hearts on the wall: stepping into the pit costs one: a geyser in the
// world's colours, a soft warm-red glow round the edge of your view (the
// camera never moves), the world's fall-in sound, the heart on the wall
// shatters, 2 s of safety, and a rescue stone rises under you only if you are
// stranded. No hearts left: a Mega-Eruption of fireworks, the level reached
// and the best level on the wall, and a giant Play Again gem.
//
// Layout: the arch, window, core, hearts, sockets and badges are on the wall
// (`group`, wall.js); the pit, stones, gems and effects are in the room
// (`free`, an SDK transform entity copying the wall's pose, as in Throw! and
// Fruit Slice). Wall coordinates: x across, y up (floor at floorY), z out of
// the glass. The floor group `ground` sits at floorY.
// SDK use: the head is the SDK XROrigin head (getWorldPosition and
// getWorldQuaternion); hands are the play system's SDK hand/controller
// readings; the room comes from the SDK's SceneUnderstandingSystem (XRPlane
// floor/walls through space(), XRMesh furniture boxes read here). Custom on
// purpose: grabbing and throwing copy Throw!'s bare-hand feel (curl or pinch
// to hold, fast-window release velocity) because a gem must also be pushed
// into the core while held or swatted, which the SDK grab doesn't report;
// flight is simple kinematics with a magnetic pull (Havok is off in this app).
// The stencil pit and window are plain three.js stencil state (chasm.js, wall.js).
import { Group, Vector3, Quaternion, Matrix4, Box3, Color, Euler, SceneUnderstandingSystem, XRMesh } from '@iwsdk/core';
import { WORLDS } from './worlds/index.js';
import { createChasm } from './chasm.js';
import { createStoneMeshes } from './stones.js';
import { createWall } from './wall.js';
import { createCrystalMeshes, CRYSTAL_R, AGAIN } from './crystals.js';
import { createFx } from './fx.js';
import { createLavaAudio } from './audio.js';
import {
  LIVES, STONE_R, MIN_GAP, MAX_GAP, RESCUE_GAP, GEM_OFF, SAFE_PAD, REACH_PAD, SHIELD_T, HOT_FEET_T, SHIFT_T, BEST_LVL_KEY, LAST_WORLD_KEY,
  lavaZone, fissureOutline, planLayout, reachable, rimStone, walkTo, gemSpot, fits, edgeDist, insideNear, footPoint,
  createBody, stepBody, footing, stepBurn, stepThrow, swatVelocity, crystalPoints, planLevel, worldOrder, readNum, saveMax, readHigh, saveHigh, clamp,
} from './logic.js';

const MAX_STONES = 30, MAX_GEMS = 9, MAX_HAZARDS = 6;
const GRAB_R = 0.16;                  // oversized, forgiving grab reach
const LOCK_R = 0.15;                  // the magnetic halo and tether lock on
const REACH_NEAR = 0.25;              // a hand this near a gem: lean a little further
const HOLD_ON = 0.5, HOLD_OFF = 0.34; // curl/pinch to hold, open to let go
const OPEN_GRACE = 0.065, LOST_GRACE = 0.2;
const MIN_THROW = 0.8, THROW_BOOST = 1.15, MAX_SPEED = 9;
const SWAT_SPEED = 1.4, SWAT_R = 0.14;
const ARC_T = 1.3, CRACK_LEAVE = 0.8;
const AGAIN_SIZE = 2.3;
const SIDES = ['left', 'right'];
const FWD = new Vector3(0, 0, -1);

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
    const wallPos = new Vector3(), wallQ = new Quaternion(), wallS = new Vector3(), wallQi = new Quaternion();
    let floorY = -1.4;
    const readFrame = () => { toWorld.decompose(wallPos, wallQ, wallS); wallQi.copy(wallQ).invert(); floorY = -wallPos.y; };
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
    // the head: position and orientation in wall coordinates
    const eye = new Vector3(0, floorY + 1.4, 1.4), headQ = new Quaternion(), fwd = new Vector3(0, 0, -1);
    const foot = { x: 0, z: 1.4 };
    const _he = new Euler();
    let eyeFake = null;
    function readEye() {
      if (eyeFake) {
        eye.set(eyeFake.x, floorY + eyeFake.h, eyeFake.z);
        headQ.setFromEuler(_he.set(-(eyeFake.pitch ?? 0) * Math.PI / 180, 0, 0));
      } else if (head) {
        head.getWorldPosition(eye).applyMatrix4(toWall);
        head.getWorldQuaternion(headQ); headQ.premultiply(wallQi);
        if (!Number.isFinite(eye.y)) eye.set(0, floorY + 1.4, 1.4);
      } else { eye.set(0, floorY + 1.4, 1.4); headQ.identity(); }
      fwd.copy(FWD).applyQuaternion(headQ);
      footPoint(eye, fwd, foot);
    }
    readEye();

    // ---- the room: zone, fissure outline, furniture ----
    let sp = null; try { sp = space?.() ?? null; } catch { sp = null; }
    const zone = lavaZone(sp);
    const poly = fissureOutline(zone, 72, (Math.random() * 1e6) | 0);
    const furniture = readFurniture(world, toWall, floorY);
    let cx = 0, cz = 0; for (const p of poly) { cx += p.x; cz += p.z; } cx /= poly.length; cz /= poly.length;

    // ---- build (every world at once; a shift only flips switches) ----
    const chasm = createChasm({ parent: ground, poly, furniture, worlds: WORLDS });
    const stoneMeshes = createStoneMeshes(ground, MAX_STONES);
    const wall = createWall({ group, PW, PH, worlds: WORLDS });
    const gemMeshes = createCrystalMeshes(free, MAX_GEMS, WORLDS);
    const fx = createFx(free, WORLDS);
    const audio = createLavaAudio(WORLDS);

    // ---- pools ----
    const v3 = () => new Vector3();
    const stones = [];
    for (let i = 0; i < MAX_STONES; i++) stones.push({
      on: false, solid: false, x: 0, z: 0, r: STONE_R, y: -0.8, state: 'off', t: 0, delay: 0, role: 'path',
      visited: false, leftT: 0, rescue: 0, spin: 0, tremble: 0, crackK: 0, crackT: 4, tickT: 0, under: false, sanctuary: false, still: 0, hot: 0, anchor: false,
    });
    const gems = [];
    for (let i = 0; i < MAX_GEMS; i++) gems.push({
      on: false, kind: 'gem', state: 'off', stone: null, spot: { x: 0, z: 0 }, h: 1, pos: v3(), vel: v3(), from: v3(), to: v3(), t: 0, delay: 0,
      spin: Math.random() * 6, hand: null, openT: 0, lostT: 0, throwZ: 0, size: 1, lock: 0, locked: false,
      samp: new Float32Array(16 * 4), sn: 0,
    });
    const hazards = [];
    for (let i = 0; i < MAX_HAZARDS; i++) hazards.push({ on: false, x: 0, y: 0, z: 0, r: 0.12, t: 0, top: 1, seed: Math.random() * 6, spin: 0, state: 'rise' });
    const laser = { on: false, state: 'charge', t: 0, r: 0, y: 0, hit: false };
    const H = {};
    for (const side of SIDES) H[side] = { side, seen: false, grab: v3(), tip: v3(), metric: 0, holding: null, buzz: null, speed: 0 };

    const body = createBody();
    const burnSt = { off: 0, shield: 0 };
    const state = {
      phase: 'intro', level: 0, world: 0, worldName: '', score: 0, high: readHigh(storage()), bestLvl: readNum(storage(), BEST_LVL_KEY),
      lives: LIVES, newBest: false, streak: 0, total: 0, filled: 0,
      introT: 0, clearT: 0, next: 'level', shiftT: 0, overT: 0, hazardT: 5, under: -1, burns: 0, delivered: 0, slams: 0, throws: 0, swats: 0,
      pops: 0, ducks: 0, leaps: 0, shifts: 0, heatT: 0, againOut: false,
    };
    let time = 0, disposed = false, lastJumps = 0, wasOff = false, prevUnder = -1, reachNear = false;
    let order = [0, 1, 2, 3, 4], wi = 0, sanctuary = null, plan = planLevel(1);
    const gemCol = new Color(), geyserCols = [0, 0, 0xffffff], accent = new Color();
    const _a = v3(), _b = v3(), _p = v3(), _core = { x: 0, y: 0, z: 0, r: 0.2 };

    // ---- worlds ----
    function setWorld(id) {
      state.world = id; state.worldName = WORLDS[id].name;
      const w = WORLDS[id], pal = w.palette;
      chasm.setWorld(id); stoneMeshes.setWorld(w); gemMeshes.setWorld(id); fx.setWorld(id); wall.setWorld(id); audio.setWorld(id);
      gemCol.set(pal.crystalColor); accent.set(pal.accentColor);
      geyserCols[0] = pal.pitUnderlight; geyserCols[1] = pal.accentColor;
      for (const h of hazards) h.on = false;
      laser.on = false;
    }
    function startRun() {
      const last = readNum(storage(), LAST_WORLD_KEY) - 1;
      order = worldOrder(WORLDS.length, last);
      try { storage()?.setItem(LAST_WORLD_KEY, String(order[0] + 1)); } catch { /* private mode */ }
      wi = 0; setWorld(order[0]);
    }

    // ---- stones ----
    function allocStone() { for (const s of stones) if (!s.on && s.state === 'off') return s; return null; }
    function riseStone(x, z, r, role, delay = 0, fast = false) {
      const s = allocStone(); if (!s) return null;
      Object.assign(s, { on: true, solid: false, x, z, r, y: -0.8, state: 'rise', t: fast ? 0.5 : 0, delay, role, visited: false, leftT: 0, rescue: role === 'rescue' ? 1 : 0, spin: Math.random() * 0.8, tremble: 0, crackK: 0, tickT: 0, sanctuary: false, still: 0, hot: 0 });
      return s;
    }
    function sinkStone(s, quiet = false) {
      if (s.state === 'sink' || s.state === 'off') return;
      s.state = 'sink'; s.t = 0; s.on = false; s.solid = false; s.sanctuary = false;
      if (!quiet) audio.sink();
    }
    function crackStone(s, T) { if (s.state !== 'solid') return; s.state = 'crack'; s.t = 0; s.crackT = T; s.tickT = 0; audio.crack(); }
    const live = () => stones.filter(s => s.on);

    // ---- gems ----
    function hoverH() { return clamp((body.base ?? 1.4) - 0.25, 0.6, 1.6); }
    function launchGem(stone, spot, delay) {
      const c = gems.find(k => !k.on); if (!c) return null;
      Object.assign(c, { on: true, kind: 'gem', state: 'arc', stone, h: hoverH(), t: 0, delay, hand: null, openT: 0, lostT: 0, size: 1, sn: 0, lock: 0, locked: false });
      c.spot.x = spot.x; c.spot.z = spot.z;
      c.from.copy(wall.corePos); c.from.z += wall.R * 0.9; c.pos.copy(c.from);
      return c;
    }
    function hoverPoint(c, out) { return out.set(c.spot.x, floorY + c.h + Math.sin(time * 1.8 + c.spin) * 0.025, c.spot.z); }
    // which stone a gem's spot is reached from
    function anchorFor(c) {
      let best = null, bd = GEM_OFF + 0.12;
      for (const s of stones) if (s.on && s.solid !== false) { const d = Math.hypot(s.x - c.spot.x, s.z - c.spot.z); if (d < bd) { bd = d; best = s; } }
      return best;
    }
    // a dropped, missed or fizzled gem: out of the core again to its spot
    function returnGem(c, delay = 0.5) {
      c.state = 'arc'; c.t = 0; c.delay = delay; c.hand = null; c.lock = 0; c.locked = false;
      c.from.copy(wall.corePos); c.from.z += wall.R * 0.9; c.pos.copy(c.from);
      if (!c.stone?.on) c.stone = anchorFor(c);
    }
    function waiting(c) { return c.on && c.kind === 'gem' && (c.state === 'arc' || c.state === 'hover'); }

    // keep every waiting gem, and the way back to the rim, in reach of the player
    function repair() {
      const L = live(); if (!L.length) return;
      const from = state.under >= 0 ? L.indexOf(stones[state.under]) : -1;
      const reachSet = new Set();
      const seeds = from >= 0 ? [from] : L.map((s, i) => i).filter(i => rimStone(L[i], poly));
      for (const i of seeds) for (const j of reachable(L, i)) reachSet.add(j);
      if (!reachSet.size) return;
      const before = L.length;
      const fix = (tx, tz, close) => {
        let best = -1, bd = Infinity;
        for (const i of reachSet) { const d = Math.hypot(L[i].x - tx, L[i].z - tz); if (d < bd) { bd = d; best = i; } }
        if (best < 0 || bd <= close) return;
        walkTo(L, best, tx, tz, { poly, furniture, close });
        for (const j of reachable(L, best)) reachSet.add(j);
      };
      for (const c of gems) if (waiting(c)) fix(c.spot.x, c.spot.z, GEM_OFF + 0.08);
      // a way back towards the wall
      if (![...reachSet].some(i => rimStone(L[i], poly) && L[i].z < zone.z0 + 0.9)) {
        const p = insideNear(foot.x, zone.z0 + 0.25, poly, STONE_R);
        fix(p.x, p.z, 0.2);
      }
      for (let i = before; i < L.length; i++) riseStone(L[i].x, L[i].z, L[i].r, 'path', 0.1 + (i - before) * 0.2);
      if (L.length > before) audio.grind(1);
      for (const c of gems) if (waiting(c) && !c.stone?.on) c.stone = anchorFor(c);
    }

    // ---- levels ----
    function startLevel(n, keepStone = null) {
      state.level = n; state.streak = 0; state.filled = 0; state.phase = 'play';
      plan = planLevel(n);
      state.total = plan.gems; wall.sockets(state.total, 0);
      state.hazardT = plan.hazardGap * 0.6;
      burnSt.shield = Math.max(burnSt.shield, n === 1 ? 2.0 : 1.2); // a moment to find your feet
      const cur = keepStone ?? (state.under >= 0 && stones[state.under].on ? stones[state.under] : null);
      const keep = cur ? { x: cur.x, z: cur.z, r: cur.r } : null;
      const L = planLayout({ poly, zone, furniture, start: { x: foot.x, z: foot.z }, keep, seed: (Math.random() * 1e9) | 0, want: 9 });
      for (const s of stones) if (s.on && s !== cur) sinkStone(s, true);
      if (stones.some(s => s.state === 'sink')) audio.sink();
      const map = L.stones.map((q, i) => {
        if (i === 0 && cur) { cur.role = 'start'; cur.sanctuary = false; return cur; }
        return riseStone(q.x, q.z, q.r, q.role, 0.15 + Math.hypot(q.x - foot.x, q.z - foot.z) * 0.35);
      });
      audio.grind(1.4);
      // the gems: spread round the stones, farthest first, beside each stone over the pit
      const idx = L.stones.map((q, i) => i).sort((a, b) => Math.hypot(L.stones[b].x - foot.x, L.stones[b].z - foot.z) - Math.hypot(L.stones[a].x - foot.x, L.stones[a].z - foot.z));
      const hosts = idx.length > 1 ? idx.filter(i => i !== 0).concat([0]) : idx;
      const taken = [];
      for (let g = 0; g < plan.gems; g++) {
        let spot = null, host = -1;
        for (let k = 0; k < hosts.length && !spot; k++) {
          host = hosts[(g + k) % hosts.length];
          spot = gemSpot(L.stones[host], L.stones, poly, furniture, taken);
        }
        if (!spot) { host = hosts[g % hosts.length]; const q = L.stones[host]; spot = { x: q.x + (g % 2 ? 0.2 : -0.2), z: q.z - 0.3 }; }
        taken.push(spot);
        if (map[host]) launchGem(map[host], spot, 1.4 + g * 0.35);
      }
    }
    function levelCleared() {
      state.score += 10 * state.level;
      audio.levelClear();
      const cp = wall.corePos;
      for (let i = 0; i < 4; i++) fx.firework(cp.x + (Math.random() - 0.5) * 1.2, cp.y + 0.4 + Math.random() * 0.5, 0.6 + Math.random() * 0.8, [gemCol.getHex(), 0xffd24a, accent.getHex(), 0xffffff][i]);
      state.phase = 'clear'; state.clearT = 0; state.next = plan.shiftAfter ? 'shift' : 'level';
      for (const h of hazards) h.on = false;
      laser.on = false;
    }

    // ---- the Sanctuary Stone ----
    function startShift() {
      state.phase = 'shift'; state.shiftT = 0;
      const L = live();
      let s = null;
      const c = insideNear(cx, cz, poly, STONE_R * 0.8);
      const cand = { x: c.x, z: c.z, r: STONE_R };
      if (fits(cand, L, poly, furniture)) s = riseStone(cand.x, cand.z, STONE_R, 'sanctuary', 0, true);
      if (!s) {
        let bd = Infinity;
        for (const q of stones) {
          if (!q.on || !q.solid) continue;
          const d = Math.hypot(q.x - cx, q.z - cz) + (q.under ? 5 : 0);
          if (d < bd) { bd = d; s = q; }
        }
      }
      if (!s) { doShift(false); return; }
      s.sanctuary = true; s.role = 'sanctuary'; sanctuary = s;
      // make sure it can be reached
      const L2 = live(), from = state.under >= 0 ? L2.indexOf(stones[state.under]) : -1, k = L2.indexOf(s);
      if (from >= 0 && k >= 0 && !reachable(L2, from).has(k)) {
        const before = L2.length;
        walkTo(L2, from, s.x, s.z, { poly, furniture, close: 0.2 });
        for (let i = before; i < L2.length; i++) riseStone(L2[i].x, L2[i].z, L2[i].r, 'path', 0.1 + (i - before) * 0.2, true);
      }
      audio.beacon();
    }
    function doShift(landed) {
      const s = sanctuary; sanctuary = null;
      if (s) s.sanctuary = false;
      state.shifts++;
      wi++; setWorld(order[wi % order.length]);
      audio.shift();
      const px = s ? s.x : foot.x, pz = s ? s.z : foot.z;
      fx.shock(px, floorY + 0.03, pz, accent.getHex(), 0.35, 1.5, 1.7, true, 1.5);
      fx.shock(px, floorY + 0.03, pz, 0xffd24a, 0.3, 1.1, 1.4, true, 1.9);
      fx.burst(px, floorY + 0.1, pz, 40, [accent.getHex(), 0xffffff, gemCol.getHex()], 1.2, 0.012, 1.0, 1.2, 1);
      if (landed && state.lives < LIVES) {
        state.lives++; wall.setLives(state.lives); audio.heal();
        wall.heartPos(state.lives - 1, _b); fx.burst(_b.x, _b.y, _b.z + 0.03, 24, [0xff2f55, 0xffd0d8, 0xffffff], 0.5, 0.014, 0.8, 0.3, -0.5);
      }
      startLevel(state.level + 1, s && s.on ? s : null);
      if (!landed) { burnSt.shield = 0; burn(true); }
    }

    // ---- the player's feet ----
    function stranded() {
      if (edgeDist(foot.x, foot.z, poly) < MAX_GAP + 0.1) return false;
      for (const s of stones) if (s.on && s.solid && Math.hypot(s.x - foot.x, s.z - foot.z) - s.r <= MAX_GAP + 0.15) return false;
      return true;
    }
    function burn(gentle = false) {
      if (state.phase === 'over') return;
      state.burns++; state.streak = 0;
      burnSt.shield = SHIELD_T; burnSt.off = 0;
      _a.set(foot.x, floorY, foot.z);
      fx.geyser(_a.x, _a.y, _a.z, gentle ? 40 : 90, geyserCols);
      fx.burst(_a.x, _a.y + 0.05, _a.z, 20, [0xffffff, 0xd0d0d0], 0.8, 0.02, 0.9, 1.2, 0.5); // steam
      fx.shock(_a.x, _a.y + 0.01, _a.z, geyserCols[0], 0.1, 0.6, 0.6);
      fx.hurt(); audio.burn();
      for (const side of SIDES) H[side].buzz?.(1, 180);
      state.lives = Math.max(0, state.lives - 1);
      wall.setLives(state.lives);
      wall.heartPos(state.lives, _b); audio.shatter();
      fx.burst(_b.x, _b.y, _b.z + 0.03, 26, [0xff2f55, 0xff7a8a, 0xffd0d8], 0.5, 0.016, 1.3, 0.1, 3.5); // shards falling
      if (state.lives === 0) { gameOver(); return; }
      // a rescue stone rises under their feet, but only if they are stranded
      if (footing(foot.x, foot.z, stones, poly) === -1 && stranded()) {
        let bestP = null, bestR = 0;
        for (let k = 0; k < 9; k++) {
          const a = k * Math.PI / 4, d = k ? 0.12 : 0;
          const p = insideNear(foot.x + Math.cos(a) * d, foot.z + Math.sin(a) * d, poly, 0.15);
          let r = STONE_R;
          for (const s of stones) if (s.on) r = Math.min(r, Math.hypot(s.x - p.x, s.z - p.z) - s.r - RESCUE_GAP);
          if (r >= 0.2 && Math.hypot(p.x - foot.x, p.z - foot.z) < r + 0.1 && r > bestR) { bestR = r; bestP = p; }
        }
        if (bestP) { riseStone(bestP.x, bestP.z, bestR, 'rescue', 0, true); audio.grind(0.6); }
      }
      repair();
    }

    // ---- delivery ----
    function deliver(c, how) {
      const p = c.pos, kind = c.kind;
      c.on = false; c.state = 'off'; c.stone = null;
      wall.blast(); chasm.setHeat(0.55); state.heatT = 1.0;
      fx.burst(p.x, p.y, p.z, 50, [gemCol.getHex(), 0xffffff, accent.getHex()], 1.6, 0.016, 1.0, 0.2, 1.5);
      if (kind === 'again') { restart(); return; }
      state.streak++; state.delivered++; state.filled++;
      if (how === 'slam') state.slams++; else if (how === 'swat') state.swats++; else state.throws++;
      const longShot = how === 'throw' && c.throwZ > 1.2;
      state.score += crystalPoints(state.streak, longShot);
      audio.hit(state.filled - 1, state.streak);
      wall.sockets(state.total, state.filled);
      wall.socketPos(state.filled - 1, _b); fx.burst(_b.x, _b.y, _b.z + 0.02, 14, [gemCol.getHex(), 0xffffff], 0.4, 0.01, 0.6, 0.2, 0.5);
      if (state.phase === 'play' && state.filled >= state.total && !gems.some(waiting)) levelCleared();
    }

    // ---- round flow ----
    function gameOver() {
      state.phase = 'over'; state.overT = 0; state.againOut = false;
      state.newBest = saveMax(storage(), BEST_LVL_KEY, state.level);
      state.bestLvl = Math.max(state.bestLvl, state.level);
      if (saveHigh(storage(), state.score)) state.high = state.score;
      audio.finale(state.newBest);
      wall.rumble(1); wall.over({ lvl: state.level, best: state.bestLvl, newBest: state.newBest });
      for (const c of gems) if (c.on) { fx.burst(c.pos.x, c.pos.y, c.pos.z, 14, [gemCol.getHex(), 0xffffff], 0.6, 0.012, 0.6, 0.2, 1); if (c.hand) H[c.hand].holding = null; c.on = false; c.state = 'off'; }
      for (const h of hazards) h.on = false;
      laser.on = false;
      if (sanctuary) { sanctuary.sanctuary = false; sanctuary = null; }
    }
    function restart() {
      state.score = 0; state.lives = LIVES; state.newBest = false; state.streak = 0; state.againOut = false;
      burnSt.off = 0; burnSt.shield = 2.0;
      wall.setLives(LIVES); wall.over(null); audio.restart();
      startRun();
      fx.shock(foot.x, floorY + 0.03, foot.z, accent.getHex(), 0.3, 1.4, 1.5, true, 1.5);
      startLevel(1);
    }
    function spawnAgain() {
      const c = gems.find(k => !k.on); if (!c) return;
      _a.set(-eye.x * 0.2, 0, -1).normalize();
      const x = eye.x + _a.x * 0.45, z = Math.max(0.3, eye.z - 0.45), y = Math.max(floorY + 0.7, eye.y - 0.3);
      Object.assign(c, { on: true, kind: 'again', state: 'again', stone: null, t: 0, delay: 0, hand: null, size: AGAIN_SIZE, lock: 0 });
      c.to.set(x, y, z); c.pos.set(x, y - 0.6, z);
      state.againOut = true;
      audio.heal();
    }

    // ---- hazards ----
    function spawnHazard() {
      const hc = WORLDS[state.world].hazardConfig;
      if (hc.kind === 'ring') {
        if (laser.on) return;
        Object.assign(laser, { on: true, state: 'charge', t: 0, r: wall.R * 1.2, y: floorY + (body.base ?? 1.4) - 0.05, hit: false });
        audio.charge();
        return;
      }
      const b = hazards.find(k => !k.on); if (!b) return;
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * Math.PI * 2, d = 0.45 + Math.random() * 0.35;
        const x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d;
        if (edgeDist(x, z, poly) < 0.15) continue;
        let clash = false;
        for (const s of stones) if (s.on && Math.hypot(s.x - x, s.z - z) < s.r + 0.05) { clash = true; break; }
        if (clash) continue;
        Object.assign(b, { on: true, x, z, y: floorY - 0.1, r: 0.04, t: 0, state: 'rise', spin: Math.random() * 6, top: floorY + clamp((body.base ?? 1.4) - 0.45, 0.6, 1.4) });
        audio.grind(0.3);
        return;
      }
    }

    // ---- hands ----
    function holdMetric(h) { return h.shape ? Math.max(h.shape.pinch ?? 0, h.shape.curl ?? 0) : (h.active ? 1 : 0); }
    let fakeHand = null;
    const fakeG = { x: 0, y: 0, z: 0, shape: { curl: 0, pinch: 0, palm: null }, buzz: null }, fakeT = { x: 0, y: 0, d: 0 };
    function readHands(dt, touches, hands) {
      for (const side of SIDES) {
        const R = H[side];
        let g = null, tp = null;
        for (const q of hands) if (q.id === side) { g = q; break; }
        for (const q of touches) if (q.id === side) { tp = q; break; }
        if (fakeHand?.side === side) {
          fakeG.x = fakeHand.p.x; fakeG.y = fakeHand.p.y; fakeG.z = fakeHand.p.z; fakeG.shape.curl = fakeHand.m; fakeG.shape.palm = fakeHand.p;
          fakeT.x = fakeHand.p.x; fakeT.y = fakeHand.p.y; fakeT.d = fakeHand.p.z; g = fakeG; tp = fakeT;
        }
        if (!g) { R.seen = false; R.speed = 0; continue; }
        if (R.seen) _p.copy(R.grab);
        const pal = g.shape?.palm;
        if (pal) R.grab.set(pal.x, pal.y, pal.z); else R.grab.set(g.x, g.y, g.z);
        if (tp) R.tip.set(tp.x, tp.y, tp.d); else R.tip.copy(R.grab);
        R.speed = R.seen && dt > 0 ? R.grab.distanceTo(_p) / dt : 0;
        if (fakeHand?.side === side && fakeHand.v) R.speed = fakeHand.v;
        R.metric = holdMetric(g); R.buzz = g.buzz ?? null; R.seen = true;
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
      const horiz = Math.hypot(out.x, out.z); if (horiz > 1.2) out.y += Math.min(0.4, horiz * 0.06);
      return out.clampLength(0, MAX_SPEED);
    }
    function handDist(R, p) { return Math.min(R.grab.distanceTo(p), R.tip.distanceTo(p)); }
    function grabCheck() {
      reachNear = false;
      for (const side of SIDES) {
        const R = H[side];
        if (!R.seen || R.holding) continue;
        let best = null, bd = Infinity;
        for (const c of gems) {
          if (!c.on || c.hand || !(c.state === 'hover' || c.state === 'arc' || c.state === 'again' || c.state === 'fly')) continue;
          if (c.state === 'arc' && c.t < 0.5) continue;
          const d = handDist(R, c.pos);
          if (c.kind === 'gem' && d < REACH_NEAR) reachNear = true;
          if (d < bd) { bd = d; best = c; }
        }
        if (!best) continue;
        const reach = GRAB_R * (best.kind === 'again' ? 1.8 : 1);
        // a swat: a fast open hand through a waiting gem lobs it into the core
        if (best.kind === 'gem' && best.state !== 'fly' && R.metric < HOLD_ON && R.speed > SWAT_SPEED && bd < SWAT_R) {
          swatVelocity(best.pos, _core, best.vel);
          best.state = 'fly'; best.t = 0; best.throwZ = best.pos.z; best.lock = 0; best.how = 'swat';
          audio.swat(); R.buzz?.(0.6, 40);
          fx.burst(best.pos.x, best.pos.y, best.pos.z, 16, [gemCol.getHex(), 0xffffff], 0.7, 0.01, 0.4, 0.2, 0.5);
          continue;
        }
        if (R.metric < HOLD_ON || bd > reach) continue;
        if (best.kind === 'again') { deliver(best, 'grab'); continue; }
        best.state = 'held'; best.hand = side; best.openT = 0; best.lostT = 0; best.sn = 0; best.how = 'throw';
        R.holding = best;
        audio.grab(); R.buzz?.(0.5, 35);
        fx.shock(R.grab.x, R.grab.y, R.grab.z, gemCol.getHex(), 0.03, 0.26, 0.45, true);
        fx.burst(best.pos.x, best.pos.y, best.pos.z, 12, [gemCol.getHex(), 0xffffff], 0.4, 0.01, 0.4, 0.2, 0.5);
      }
    }

    // ---- the frame ----
    function update(dt, t, touches = [], hands = []) {
      if (disposed) return;
      dt = Math.min(dt, 0.05); time += dt;
      syncFrame(); readEye();
      stepBody(body, eye.y - floorY, dt);
      const base = body.base ?? 1.4;
      if (body.jumps !== lastJumps) {
        lastJumps = body.jumps; state.leaps++;
        if (state.phase === 'play' || state.phase === 'shift') audio.leap();
      }
      wall.place(floorY + base - 0.12);
      _core.x = wall.corePos.x; _core.y = wall.corePos.y; _core.z = wall.corePos.z + wall.R * 0.4; _core.r = wall.R;
      readHands(dt, touches, hands); fakeHand = null;
      audio.tick(dt, state.level, state.phase === 'play');
      state.heatT = Math.max(0, state.heatT - dt); if (state.heatT <= 0) chasm.setHeat(1);
      const playing = state.phase === 'play' || state.phase === 'clear' || state.phase === 'shift';

      // ---- phases ----
      if (state.phase === 'intro') {
        state.introT += dt;
        if (state.introT > 0.6) { startRun(); startLevel(1); }
      } else if (state.phase === 'play') {
        if (plan.hazard) {
          state.hazardT -= dt;
          if (state.hazardT <= 0) { state.hazardT = plan.hazardGap * (0.75 + Math.random() * 0.5); spawnHazard(); }
        }
      } else if (state.phase === 'clear') {
        state.clearT += dt;
        if (state.clearT > 1.6) { if (state.next === 'shift') startShift(); else startLevel(state.level + 1); }
      } else if (state.phase === 'shift') {
        state.shiftT += dt;
        const k = Math.min(1, state.shiftT / SHIFT_T);
        for (const s of stones) if (s.on && s !== sanctuary && s.state === 'solid') { s.tremble = 0.4 + k * 1.2; s.y = -k * 0.03; }
        if (sanctuary && state.under >= 0 && stones[state.under] === sanctuary && sanctuary.solid) doShift(true);
        else if (state.shiftT >= SHIFT_T) doShift(false);
      } else if (state.phase === 'over') {
        state.overT += dt;
        if (state.overT < 3.2 && Math.random() < dt * 7) {
          const cp = wall.corePos;
          fx.firework(cp.x + (Math.random() - 0.5) * 2, floorY + 1.3 + Math.random() * 1.1, 0.5 + Math.random() * 1.6, [geyserCols[0], 0xffd24a, gemCol.getHex(), 0xff4fa0, accent.getHex()][(Math.random() * 5) | 0]);
          if (Math.random() < 0.5) fx.geyser(cp.x + (Math.random() - 0.5) * 0.4, cp.y, cp.z + 0.2, 16, geyserCols);
        }
        if (state.overT > 2.2 && !state.againOut) spawnAgain();
      }

      // ---- stones ----
      for (let i = 0; i < stones.length; i++) {
        const s = stones[i];
        if (s.state === 'off') continue;
        if (s.delay > 0) { s.delay -= dt; continue; }
        s.t += dt; s.rescue = Math.max(0, s.rescue - dt * 0.3);
        if (s.state === 'rise') {
          const k = Math.min(1, s.t / 0.9), e = 1 - Math.pow(1 - k, 3);
          s.y = -0.8 * (1 - e) + Math.sin(k * Math.PI) * 0.01;
          s.tremble = (1 - k) * 0.8; s.solid = k > 0.6;
          if (k >= 1) { s.state = 'solid'; s.y = 0; s.tremble = 0; s.solid = true; }
        } else if (s.state === 'crack') {
          s.crackK = Math.min(1, s.t / s.crackT); s.tremble = 0.3 + s.crackK * 1.2; s.y = -s.crackK * 0.012;
          const left = s.crackT - s.t;
          if (left < 2) { s.tickT -= dt; if (s.tickT <= 0) { s.tickT = left < 1 ? 0.25 : 0.5; audio.tick2(); } }
          if (Math.random() < dt * 8) fx.spark(s.x + (Math.random() - 0.5) * s.r * 1.6, floorY + 0.02, s.z + (Math.random() - 0.5) * s.r * 1.6, (Math.random() - 0.5) * 0.2, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2, geyserCols[0], 0.008, 0.6, 1);
          if (s.crackK >= 1) { sinkStone(s); fx.burst(s.x, floorY + 0.02, s.z, 26, geyserCols, 0.8, 0.012, 0.7, 0.6, 3); }
        } else if (s.state === 'sink') {
          s.y -= dt * (0.35 + s.t * 0.8); s.tremble = 0.4;
          if (s.y < -0.9) { s.state = 'off'; s.y = -0.9; if (state.phase === 'play') repair(); }
        } else if (s.state === 'solid' && state.phase !== 'shift') { s.tremble = 0; s.y = 0; }
      }
      // where the player is
      const pad = SAFE_PAD + (reachNear ? REACH_PAD : 0);
      const under = footing(foot.x, foot.z, stones, poly, pad);
      for (let i = 0; i < stones.length; i++) stones[i].under = i === under;
      if (under >= 0) stones[under].visited = true;
      if (under !== prevUnder) { if (prevUnder >= 0) { stones[prevUnder].still = 0; stones[prevUnder].hot = 0; } prevUnder = under; }
      state.under = under;
      // which stones hold a gem's spot in reach (they never crack)
      for (const s of stones) s.anchor = false;
      for (const c of gems) if (waiting(c) && c.stone) c.stone.anchor = true;
      if (state.phase === 'play' && plan.cracking) {
        for (let i = 0; i < stones.length; i++) {
          const s = stones[i];
          if (!s.on || s.state !== 'solid' || !s.visited || i === under || s.anchor || s.sanctuary) { s.leftT = 0; continue; }
          s.leftT += dt;
          if (s.leftT > CRACK_LEAVE) crackStone(s, plan.crackT);
        }
        // hot feet (turbo): standing still too long heats your stone
        if (plan.hotFeet && under >= 0) {
          const s = stones[under];
          s.still += dt; s.hot = clamp((s.still - (HOT_FEET_T - 1.5)) / 1.5, 0, 1);
          if (s.still > HOT_FEET_T && s.state === 'solid') crackStone(s, Math.max(1.5, plan.crackT * 0.6));
        }
      }
      // burns: a ripple where you step off, then the burn if you stay off
      if (playing) {
        const safe = under !== -1;
        if (stepBurn(burnSt, safe, body.leap, dt)) burn();
        const off = burnSt.off > 0;
        if (off && !wasOff) {
          fx.shock(foot.x, floorY + 0.012, foot.z, accent.getHex(), 0.06, 0.38, 0.55);
          fx.burst(foot.x, floorY + 0.02, foot.z, 10, geyserCols, 0.5, 0.01, 0.4, 0.8, 3);
          audio.plip();
        }
        wasOff = off;
      } else wasOff = false;

      // ---- gems ----
      grabCheck();
      for (const c of gems) {
        if (!c.on) continue;
        c.spin += dt * (c.state === 'hover' ? 1.4 : c.state === 'held' ? 0.4 : 4);
        if (c.delay > 0) { c.delay -= dt; if (c.delay <= 0 && c.state === 'arc') { audio.launch(); wall.rumble(0.6); fx.burst(c.from.x, c.from.y, c.from.z, 16, [gemCol.getHex(), accent.getHex()], 0.8, 0.012, 0.5, 0.3, 2); } continue; }
        c.t += dt;
        if (c.state === 'arc') {
          hoverPoint(c, c.to);
          const k = Math.min(1, c.t / ARC_T), e = k * k * (3 - 2 * k);
          c.pos.lerpVectors(c.from, c.to, e); c.pos.y += Math.sin(k * Math.PI) * 0.7;
          if (k >= 1) { c.state = 'hover'; audio.land(); fx.burst(c.pos.x, c.pos.y, c.pos.z, 12, [gemCol.getHex(), 0xffffff], 0.4, 0.01, 0.5, 0.1, 0.4); }
        } else if (c.state === 'hover') {
          hoverPoint(c, c.pos);
          // the magnetic lock: a hand within 15 cm draws the gem in a little
          let lock = 0, hand = null;
          for (const side of SIDES) {
            const R = H[side];
            if (!R.seen || R.holding) continue;
            const d = R.grab.distanceTo(c.pos), k = clamp(1 - (d - 0.04) / (LOCK_R - 0.04), 0, 1);
            if (k > lock) { lock = k; hand = R; }
          }
          c.lock += (lock - c.lock) * Math.min(1, dt * 12);
          if (lock > 0 && !c.locked) { c.locked = true; audio.near(); }
          if (lock <= 0) c.locked = false;
          if (hand && c.lock > 0.02) { _a.subVectors(hand.grab, c.pos); c.pos.addScaledVector(_a, c.lock * 0.3); }
          c.handRef = hand;
        } else if (c.state === 'held') {
          const R = H[c.hand];
          if (!R.seen) {
            c.lostT += dt;
            if (c.lostT > LOST_GRACE) { R.holding = null; returnGem(c, 0.4); continue; }
          } else {
            c.lostT = 0;
            c.pos.copy(R.grab);
            pushSample(c, c.pos);
            // carry & push: into the core
            if (c.pos.distanceTo(_a.set(_core.x, _core.y, _core.z)) < _core.r + CRYSTAL_R + 0.03) { R.holding = null; deliver(c, 'slam'); R.buzz?.(1, 80); continue; }
            if (R.metric < HOLD_OFF) c.openT += dt; else c.openT = 0;
            if (c.openT >= OPEN_GRACE) {
              R.holding = null; c.hand = null;
              releaseVel(c, c.vel);
              if (c.vel.length() >= MIN_THROW) { c.state = 'fly'; c.t = 0; c.throwZ = c.pos.z; audio.whoosh(Math.min(1, c.vel.length() / 5)); R.buzz?.(0.3, 20); }
              else returnGem(c, 0.6);
            }
          }
        } else if (c.state === 'fly') {
          stepThrow(c.pos, c.vel, _core, dt);
          if (Math.random() < dt * 40) fx.spark(c.pos.x, c.pos.y, c.pos.z, 0, 0, 0, gemCol.getHex(), 0.009, 0.35, 0);
          if (c.pos.distanceTo(_a.set(_core.x, _core.y, _core.z)) < _core.r + CRYSTAL_R * 1.3) { deliver(c, c.how === 'swat' ? 'swat' : 'throw'); continue; }
          if (c.pos.z < 0.02 && c.vel.z < 0) {
            fx.burst(c.pos.x, c.pos.y, 0.03, 18, [gemCol.getHex(), 0xffffff], 0.7, 0.01, 0.5, 0.2, 2); audio.miss();
            returnGem(c, 0.7); continue;
          }
          if (c.pos.y < floorY + 0.02) {
            if (edgeDist(c.pos.x, c.pos.z, poly) > 0) { fx.burst(c.pos.x, floorY + 0.02, c.pos.z, 20, geyserCols, 0.8, 0.012, 0.6, 1, 3); audio.fizzle(); }
            else { fx.burst(c.pos.x, floorY + 0.02, c.pos.z, 12, [gemCol.getHex(), 0xffffff], 0.5, 0.01, 0.4, 0.5, 2); audio.miss(); }
            returnGem(c, 0.7); continue;
          }
          if (c.t > 4) { returnGem(c, 0.3); continue; }
        } else if (c.state === 'again') {
          const k = Math.min(1, c.t / 1.2);
          c.pos.lerp(_a.copy(c.to).setY(c.to.y + Math.sin(time * 2) * 0.03), Math.min(1, dt * 3 * (0.4 + k)));
          for (const side of SIDES) {
            const R = H[side];
            if (R.seen && c.t > 0.8 && handDist(R, c.pos) < CRYSTAL_R * AGAIN_SIZE + 0.08) { deliver(c, 'smack'); break; }
          }
        }
      }

      // ---- hazards: slap the bubbles ----
      const hc = WORLDS[state.world].hazardConfig;
      for (const b of hazards) {
        if (!b.on) continue;
        b.t += dt; b.spin += dt * 0.6;
        if (b.state === 'rise') { const k = Math.min(1, b.t / 2.6); b.y = floorY - 0.1 + (b.top - (floorY - 0.1)) * (1 - Math.pow(1 - k, 2)); b.r = 0.04 + 0.08 * k; if (k >= 1) { b.state = 'bob'; b.t = 0; } }
        else if (b.state === 'bob') { b.y = b.top + (hc.bounce ? Math.abs(Math.sin(b.t * 3 + b.seed)) * 0.14 : Math.sin(b.t * 2.4 + b.seed) * 0.03); if (b.t > 6) { b.state = 'sink'; b.t = 0; } }
        else { b.y -= dt * 0.5; b.r *= 1 - dt * 0.6; if (b.y < floorY - 0.1) { b.on = false; continue; } }
        if (state.phase !== 'play') continue;
        for (const side of SIDES) {
          const R = H[side];
          if (!R.seen) continue;
          const d = handDist(R, _a.set(b.x, b.y, b.z));
          if (d < b.r + 0.05 && (R.speed > 0.35 || b.state === 'bob')) {
            b.on = false; state.pops++; state.score += hc.points;
            fx.burst(b.x, b.y, b.z, 34, [hc.color, 0xffffff, accent.getHex()], 1.1, 0.013, 0.7, 0.3, 2); audio.pop(); R.buzz?.(0.5, 40);
            break;
          }
        }
      }
      fx.hazards(hazards, time);
      // ---- the laser ring: duck! ----
      if (laser.on) {
        laser.t += dt;
        const cp = wall.corePos;
        if (laser.state === 'charge') {
          fx.laser(cp.x, laser.y, 0.05, wall.R * (1.1 + 0.15 * Math.sin(time * 20)), 0.4 + 0.4 * Math.min(1, laser.t / 1.4), hc.color);
          if (laser.t > 1.4) { laser.state = 'sweep'; laser.t = 0; laser.r = wall.R; audio.zap(); }
        } else {
          const r0 = laser.r; laser.r += dt * 0.8;
          const dEye = Math.hypot(eye.x - cp.x, eye.z);
          if (!laser.hit && r0 <= dEye && laser.r > dEye) {
            if (eye.y > laser.y - 0.07 && burnSt.shield <= 0 && state.phase === 'play') { laser.hit = true; burn(); }
            else { state.ducks++; state.score += hc.points; audio.pop(); }
          }
          fx.laser(cp.x, laser.y, 0.05, laser.r, 0.9 * (1 - Math.max(0, laser.r - 3.5)), hc.color);
          if (laser.r > 4.4) { laser.on = false; fx.laser(0, 0, 0, 0, 0, 0); }
        }
      }
      // the Sanctuary beacon
      if (sanctuary && state.phase === 'shift') fx.beacon(sanctuary.x, floorY, sanctuary.z, Math.min(1, state.shiftT * 2) * (0.8 + 0.2 * Math.sin(time * 6)), time);
      else fx.beacon(0, 0, 0, 0, time);

      // ---- draw ----
      stoneMeshes.begin();
      for (const s of stones) if (s.state !== 'off' && s.delay <= 0) stoneMeshes.draw(s, time);
      stoneMeshes.end(time);
      gemMeshes.begin();
      for (const c of gems) {
        if (!c.on || c.delay > 0) continue;
        const col = c.kind === 'again' ? AGAIN : gemCol;
        const glow = c.state === 'held' ? 1.6 : 0.7 + 0.3 * Math.sin(time * 4 + c.spin);
        gemMeshes.draw(c.pos, c.spin, c.state === 'fly' ? c.spin * 0.7 : 0.15, c.size * (c.state === 'again' ? 1 + 0.06 * Math.sin(time * 4) : 1), col, glow, c.state === 'hover' ? c.lock : 0);
        if (c.state === 'hover') {
          gemMeshes.beam(c.spot.x, floorY - 0.05, c.spot.z, c.pos.y - CRYSTAL_R, col, 0.5 + 0.3 * Math.sin(time * 3 + c.spin));
          if (c.lock > 0.05 && c.handRef) gemMeshes.tether(c.handRef.grab, c.pos, col, c.lock);
        }
      }
      gemMeshes.end();
      chasm.update(dt, time);
      fx.update(dt, time, eye, headQ);
      wall.update(dt, time);
      wall.badges(Math.max(1, state.level), Math.max(state.bestLvl, state.level), state.score, state.streak);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      audio.dispose();
      chasm.dispose(); stoneMeshes.dispose(); wall.dispose(); gemMeshes.dispose(); fx.dispose();
      ground.removeFromParent(); free.removeFromParent();
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
    }

    const api = {
      update, dispose, state, stones, gems, hazards, laser, body, eye, foot, poly, zone, furniture, free, group,
      get disposed() { return disposed; },
      get order() { return order; },
      // dev/test hooks (the emulator): a hand at p (wall coords) closed by m (0..1) this frame (v: force its speed)
      hand(side, p, m, v) { fakeHand = { side, p, m, v }; },
      // pin the eye (x, z wall coords, h above floor, pitch degrees down); null gives it back to the headset
      pinEye(x, z, h, pitch = 0) { eyeFake = x == null ? null : { x, z, h, pitch }; },
      endRound() { state.lives = 1; burnSt.shield = 0; burn(); },
      clearLevel() { for (const c of gems) if (c.on && c.kind === 'gem') deliver(c, 'throw'); },
      setWorld(i) { setWorld(i); },
      hazard() { spawnHazard(); },
      counts: () => ({ stones: stones.filter(s => s.on).length, gems: gems.filter(c => c.on).length, sparks: fx.live(), hazards: hazards.filter(b => b.on).length }),
      corePos: () => wall.corePos.clone(),
    };
    if (import.meta.env?.DEV) window.__lava = api;
    return api;
  },
};
