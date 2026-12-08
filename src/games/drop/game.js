// Terrarium Drop (Kas's spec, 2026-12-07): a fruit-merging toy in a crystal
// bowl standing in front of the wall. Pinch or grab the fruit hovering over
// the bowl, move it anywhere over the glass (a plumb line shows where it
// will land) and open your hand to drop it. Two of the same fruit touching
// merge into the next one up the 9-fruit ladder shown on the wall; two Giant
// Watermelons make a firework and a rainbow trophy melon that floats about
// the room and can be batted with your hands. Slap the bowl to jiggle it
// (3 s recharge, shown by the rim). Every ~15 drops a Rainbow Star upgrades
// the first fruit it touches. If fruit stays above the rim for 3 s the round
// ends: a glowing Play Again watermelon appears; squish it and the bowl's
// floor swings open like a trapdoor, the fruit tumble out across the real
// floor and pop, and a new round starts. No menus, no text tutorials.
//
// Layout: `group` is the wall (x right, y up, z out to the player, origin at
// the wall's centre). `play` is the bowl's own frame (origin on the inside
// floor of the bowl, axis vertical), placed 0.45 m out from the wall at a
// height worked out from the player's eyes at the start of each round.
// SDK: the player head (`head`) for eye height and facing, the room scan
// (`space()`: floor, room box) for the floor and where dumped fruit may roll,
// hand shape/select state from the play system (IWSDK input), ContactShadow
// for the bowl and trophies. Physics is custom (physics.js; Havok is off).
// Quest guardrails: no transmission, no DepthOccludable, no post-processing,
// instanced pools, no per-frame allocation in the update loop.
import {
  Group, Mesh, Sprite, SpriteMaterial, MeshBasicMaterial, Vector3, Matrix4, Quaternion, Euler, Color,
  ContactShadow, AdditiveBlending,
} from '@iwsdk/core';
import { textures, animateSpillIn, clamp01, easeOutBack, rand } from '../kit.js';
import {
  TIERS, TOP_TIER, FINALE_PTS, STAR_R, CHAIN_WINDOW, createSolver, pickSpawnTier, mergePoints,
  clampToBowl, landingY, overflowing,
} from './physics.js';
import { createFruitMeshes, starGeometry, cellOf, COLS, ROWS, FRUIT_COLORS, PULP_COLORS, LEAF, TROPHY } from './fruits.js';
import { createBowl, BOWL_R, BOWL_H } from './bowl.js';
import { createHud } from './hud.js';
import { createParticles, createBadges, createFloorShadows } from './effects.js';
import { createDropAudio } from './audio.js';

const BOWL_Z = 0.45;              // bowl axis, metres out from the wall
const EYE_DROP = 0.22;            // rim this far below the eyes
const MIN_BOTTOM = 0.35;          // bowl floor at least this far above the real floor
const BUBBLE = 0.58;              // personal space round the head
const GRAB_REACH = 0.1;           // forgiving grab: a hand this close to the hovering fruit takes it
const OPEN_GRACE = 0.065, LOST_GRACE = 0.2;
const SLAP_COOLDOWN = 3;
const OVER_HOLD = 3;              // fruit above the rim this long ends the round
const TROPHY_R = 0.065, PLAY_AGAIN_R = 0.13, MAX_TROPHIES = 3;
const BEST_KEY = 'playwall_drop_highscore';
const RAINBOW_HEX = [0xff6b6b, 0xffa94d, 0xffd43b, 0x69db7c, 0x4dabf7, 0x9775fa, 0xf783ac];

export default {
  create({ PW, PH, group, world, head = null, space = null, origin = null, listener = null }) {
    // ---------- scene ----------
    const hud = createHud({ PW, PH, group });
    const play = new Group(); group.add(play);
    const bowl = createBowl(); play.add(bowl.root);
    const fruits = createFruitMeshes(72);
    play.add(fruits.mesh, fruits.leaves);
    const starMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const star = new Mesh(starGeometry(1, 0.5), starMat); star.visible = false; play.add(star);
    const auraMat = new SpriteMaterial({ map: textures().glow, color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const starAura = new Sprite(auraMat); starAura.visible = false; play.add(starAura);
    const paMat = new SpriteMaterial({ map: textures().glow, color: 0x7dffb0, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const paAura = new Sprite(paMat); paAura.visible = false; play.add(paAura);
    const paRingMat = new SpriteMaterial({ map: textures().ring, color: 0xb8ffd8, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const paRing = new Sprite(paRingMat); paRing.visible = false; play.add(paRing);
    const parts = createParticles(play, 420);
    const badges = createBadges(play, 4);
    const floorShadows = createFloorShadows(play, 64);
    const audio = createDropAudio({ parent: play, listener });

    // SDK ContactShadow under the bowl and under each trophy (top-level
    // entities moved to follow; the SDK blob doesn't follow by itself).
    const shadows = [];
    function makeShadow(size, opacity) {
      const node = new Group();
      let entity = null;
      try {
        entity = world?.createTransformEntity?.(node)?.addComponent(ContactShadow, { size: [size, size], opacity, color: [0.02, 0.03, 0.03, 1], height: 0.002 }) ?? null;
      } catch { entity = null; }
      const s = { node, entity, size, opacity };
      shadows.push(s);
      return s;
    }
    function setShadow(s, x, y, z, size, opacity) {
      if (!s.entity) return;
      _v.set(x, y, z); play.localToWorld(_v); s.node.position.copy(_v);
      group.getWorldQuaternion(s.node.quaternion);
      s.node.visible = opacity > 0.01;
      if (Math.abs(size - s.size) > 0.002) { const v = s.entity.getVectorView(ContactShadow, 'size'); v[0] = size; v[1] = size; s.size = size; }
      if (Math.abs(opacity - s.opacity) > 0.01) { s.entity.setValue(ContactShadow, 'opacity', opacity); s.opacity = opacity; }
    }
    const bowlShadow = makeShadow(0.95, 0.75);

    // ---------- scratch (no allocation in the frame loop) ----------
    const _v = new Vector3(), _w = new Vector3(), _m = new Matrix4(), _l = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _s = new Vector3(), _c = new Color(), _o = { x: 0, z: 0 };
    const headL = new Vector3(0, 0.6, 0.9);   // the head in bowl coordinates

    // ---------- state ----------
    const solver = createSolver({ radius: BOWL_R, height: BOWL_H });
    let best = 0;
    try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch { best = 0; }
    const state = { phase: 'play', score: 0, best, chain: 0, drops: 0, fruit: 0, over: 0, trophies: 0, slapReady: true, merges: 0 };
    let floorY = -1.4, eyeY = 0.1, floorLocal = -1;   // wall coords / bowl coords
    let current = null;             // the fruit waiting over the bowl or held: {tier, star, x,y,z, mode, t, hand, openT, lostT, from}
    let nextTier = pickSpawnTier(), nextStar = false;
    let spawnT = 0.9;               // first fruit comes out after the bowl has landed
    let starAt = 15, sinceStar = 0;
    let lastMergeT = -9, chain = 0, rainbow = 0, flash = 0, warn = 0, overT = 0, warnBeep = 0;
    let slapT = SLAP_COOLDOWN, wobble = 0, wobbleV = 0;
    let phaseT = 0, newBest = false, paPopped = false;
    let time = 0, reachGlow = 0, inlayK = 0, ambientT = 0, panelPop = 0;
    const trophies = [];
    const popAnim = new Map();      // body id -> merge pop (0..1)
    const handPts = new Map();      // id -> {x,y,z,vx,vy,vz,ok,closed,open,point,...}
    const pushers = [{ on: false, x: 0, y: 0, z: 0, r: 0.022 }, { on: false, x: 0, y: 0, z: 0, r: 0.022 }];
    solver.pushers = pushers;
    const prevD = new Map();

    // ---------- placing the bowl ----------
    function readHead() {
      if (!head) return false;
      head.getWorldPosition(_v); group.worldToLocal(_v);
      if (!Number.isFinite(_v.y)) return false;
      eyeY = _v.y;
      headL.set(_v.x - play.position.x, _v.y - play.position.y, _v.z - play.position.z);
      return true;
    }
    function readSpace() {
      try { const sp = space?.(); if (sp && Number.isFinite(sp.floorY)) { floorY = sp.floorY; return sp; } } catch { /* no room scan */ }
      return null;
    }
    function placeBowl() {
      readSpace();
      if (!readHead()) eyeY = floorY + 1.45;
      let bottom = eyeY - EYE_DROP - BOWL_H;
      bottom = Math.max(bottom, floorY + MIN_BOTTOM);
      const dy = bottom - play.position.y;
      play.position.set(0, bottom, BOWL_Z);
      floorLocal = floorY - bottom;
      solver.floorY = floorLocal;
      bowl.setFloor(floorLocal);
      // trophies stay where they are in the room
      for (const T of trophies) { T.y -= dy; T.ty -= dy; }
      roomBox();
    }
    function roomBox() {
      const sp = readSpace();
      const ox = play.position.x, oz = play.position.z;
      solver.room = sp
        ? { x0: sp.x0 - ox, x1: sp.x1 - ox, z0: Math.max(sp.z0, 0.08) - oz, z1: sp.z1 - oz, ceil: (sp.ceilY ?? floorY + 2.4) - play.position.y }
        : { x0: -1.6, x1: 1.6, z0: 0.08 - oz, z1: 2.2 - oz, ceil: floorY + 2.4 - play.position.y };
    }
    placeBowl();
    hud.setScore(0, best);
    // the bowl spills out of the portal the game opened from
    if (origin) animateSpillIn([play], origin, { dur: 0.6, arc: 0.18 });

    // ---------- hands ----------
    function handPoint(id) {
      let p = handPts.get(id);
      if (!p) { p = { x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, speed: 0, ok: false, seen: false, closed: false, open: true, ax: 0, ay: 0, az: 0 }; handPts.set(id, p); }
      return p;
    }
    function readHands(dt, hands) {
      for (const p of handPts.values()) p.ok = false;
      const ox = play.position.x, oy = play.position.y, oz = play.position.z;
      for (const h of hands) {
        const p = handPoint(h.id), S = h.shape;
        // anchor: the pinch point when pinching, else the palm; controllers: the grip
        const pinching = S ? S.pinch > 0.6 : false, fist = S ? S.curl > 0.62 : false;
        const a = S ? (pinching || !fist ? S.tip : S.palm) : h;
        p.ax = a.x - ox; p.ay = a.y - oy; p.az = a.z - oz;
        const px = (S ? S.palm.x : h.x) - ox, py = (S ? S.palm.y : h.y) - oy, pz = (S ? S.palm.z : h.z) - oz;
        if (p.seen && dt > 0) {
          const k = Math.min(1, dt * 18);
          p.vx += ((px - p.x) / dt - p.vx) * k; p.vy += ((py - p.y) / dt - p.vy) * k; p.vz += ((pz - p.z) / dt - p.vz) * k;
        }
        p.x = px; p.y = py; p.z = pz; p.seen = true; p.ok = true;
        p.speed = Math.hypot(p.vx, p.vy, p.vz);
        p.closed = !!h.active || pinching || fist;
        p.open = !h.active && (!S || (S.pinch < 0.35 && S.curl < 0.45));
      }
      for (const p of handPts.values()) if (!p.ok) { p.seen = false; p.vx = p.vy = p.vz = 0; }
    }

    // ---------- the fruit over the bowl ----------
    function hoverPos(r, out) { out.set(0, BOWL_H + r + 0.07 + Math.sin(time * 2.2) * 0.008, 0.03); return out; }
    function spawnCurrent() {
      const r = nextStar ? STAR_R : TIERS[nextTier].r;
      current = { tier: nextTier, star: nextStar, r, x: 0, y: 0, z: 0, mode: 'arrive', t: 0, hand: null, openT: 0, lostT: 0,
        fx: hud.layout.next.x - play.position.x, fy: hud.layout.next.y - play.position.y, fz: 0.07 - play.position.z };
      // pick the one after
      sinceStar++;
      if (sinceStar >= starAt && !solver.bodies.some(b => b.star)) { nextStar = true; sinceStar = 0; starAt = 13 + Math.floor(Math.random() * 5); }
      else nextStar = false;
      nextTier = pickSpawnTier();
      audio.at(current.fx, current.fy, current.fz); audio.whoosh();
    }
    function updateCurrent(dt) {
      if (!current) { spawnT -= dt; if (spawnT <= 0 && state.phase === 'play') spawnCurrent(); return; }
      const C = current;
      C.t += dt;
      if (C.mode === 'arrive') {
        const u = clamp01(C.t / 0.6), e = 1 - Math.pow(1 - u, 3);
        hoverPos(C.r, _w);
        C.x = C.fx + (_w.x - C.fx) * e; C.y = C.fy + (_w.y - C.fy) * e + Math.sin(Math.PI * u) * 0.12; C.z = C.fz + (_w.z - C.fz) * e + Math.sin(Math.PI * u) * 0.1;
        if (u >= 1) C.mode = 'hover';
      } else if (C.mode === 'hover') {
        hoverPos(C.r, _w); C.x = _w.x; C.y = _w.y; C.z = _w.z;
      }
      reachGlow = 0;
      if (C.mode !== 'held') {
        // a hand near it makes it glow ("take me"); a hand that is (or closes) near it takes it
        for (const p of handPts.values()) {
          if (!p.ok) continue;
          const d = Math.min(Math.hypot(p.ax - C.x, p.ay - C.y, p.az - C.z), Math.hypot(p.x - C.x, p.y - C.y, p.z - C.z));
          reachGlow = Math.max(reachGlow, clamp01(1 - (d - C.r) / 0.25));
        }
        for (const [id, p] of handPts) {
          if (!p.ok || !p.closed) continue;
          const d = Math.hypot(p.ax - C.x, p.ay - C.y, p.az - C.z);
          if (d < C.r + GRAB_REACH) { C.mode = 'held'; C.hand = id; C.openT = 0; C.lostT = 0; audio.at(C.x, C.y, C.z); audio.boop(C.tier, 1); break; }
        }
      }
      if (C.mode === 'held') {
        const p = handPts.get(C.hand);
        if (!p || !p.ok) { C.lostT += dt; if (C.lostT > LOST_GRACE) return dropCurrent(); }
        else {
          C.lostT = 0;
          C.openT = p.open ? C.openT + dt : 0;
          // follow the hand, inside the glass and above the rim
          clampToBowl(p.ax, p.az, C.r, BOWL_R, _o);
          const k = Math.min(1, dt * 25);
          C.x += (_o.x - C.x) * k; C.z += (_o.z - C.z) * k;
          C.y += (Math.max(BOWL_H + C.r + 0.015, p.ay - C.r * 0.55) - C.y) * k;
          if (C.openT >= OPEN_GRACE) return dropCurrent();
        }
      }
    }
    function dropCurrent() {
      const C = current; if (!C) return;
      clampToBowl(C.x, C.z, C.r, BOWL_R, _o);
      solver.add(C.tier, _o.x, Math.max(C.y, BOWL_H + C.r + 0.01), _o.z, { star: C.star, vy: -0.15 });
      audio.at(_o.x, C.y, _o.z); audio.plop(C.tier);
      current = null; spawnT = 0.45; state.drops++;
    }

    // ---------- merging ----------
    function addScore(n) {
      state.score += n; inlayK = 1; panelPop = 1;
      hud.setScore(state.score, Math.max(best, state.score), state.score > best && best > 0 ? 'best' : '');
    }
    function nudge(x, y, z, r) {
      for (const b of solver.bodies) {
        if (!b.alive || b.merging || b.out) continue;
        const dx = b.x - x, dy = b.y - y, dz = b.z - z, d = Math.hypot(dx, dy, dz);
        if (d < r + b.r + 0.06 && d > 1e-4) { const k = 0.28 / d; b.vx += dx * k; b.vy += Math.max(0, dy) * k + 0.05; b.vz += dz * k; }
      }
    }
    function makeTier(tier, x, y, z, vx, vy, vz) {
      const r = TIERS[tier].r, lim = BOWL_R - r - 0.001, d = Math.hypot(x, z);
      if (d > lim) { x *= lim / d; z *= lim / d; }
      const b = solver.add(tier, x, Math.max(y, r * 0.6), z, { grow: 0.6, vx, vy: vy + 0.25, vz });
      popAnim.set(b.id, 0);
      nudge(x, y, z, r);
      hud.reach(tier);
      parts.burst(x, y, z, PULP_COLORS[tier], 16 + tier * 3, 0.45 + tier * 0.04);
      return b;
    }
    function countChain() {
      chain = time - lastMergeT < CHAIN_WINDOW ? chain + 1 : 1;
      lastMergeT = time; state.chain = chain;
      if (chain >= 2) {
        rainbow = 1;
        badges.show(`${chain}x CHAIN!`, 0, BOWL_H + 0.22, 0.05, { w: 0.28, color: '#fff8c8', glow: '#ffb84d', life: 1.5 });
        parts.fireflies(0, BOWL_H, 0, 14 + chain * 8);
      }
      return chain;
    }
    function finale(x, y, z) {
      // two Giant Watermelons: firework, points, and a trophy out of the bowl
      countChain();
      addScore(FINALE_PTS * Math.max(1, chain));
      parts.firework(x, y + 0.1, z, 110);
      parts.confetti(x, y + 0.1, z, 60, 1.1);
      badges.show(`+${FINALE_PTS * Math.max(1, chain)}`, x, y + 0.3, z, { w: 0.3, color: '#ffffff', glow: '#ff6bd5', life: 1.8 });
      audio.at(x, y, z); audio.firework(); audio.at(x, y + 0.3, z); audio.harp(true);
      launchTrophy(x, y, z);
      flash = 1;
    }
    function handleEvents() {
      const M = solver.merges;
      for (let i = 0; i + 1 < M.length; i += 2) {
        const a = M[i], b = M[i + 1];
        if (!a.alive || !b.alive) continue;
        solver.remove(a); solver.remove(b); popAnim.delete(a.id); popAnim.delete(b.id);
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2;
        state.merges++;
        if (a.tier >= TOP_TIER) { finale(x, y, z); continue; }
        const tier = a.tier + 1, c = countChain(), pts = mergePoints(tier, c);
        makeTier(tier, x, y, z, (a.vx + b.vx) / 2, (a.vy + b.vy) / 2, (a.vz + b.vz) / 2);
        addScore(pts);
        badges.show(`+${pts}`, x, y + TIERS[tier].r + 0.05, z + 0.02, { w: 0.12 + Math.min(0.08, tier * 0.01), color: '#ffffff', glow: '#' + new Color(FRUIT_COLORS[tier]).getHexString(), life: 1 });
        audio.at(x, y, z); audio.merge(tier, c);
        flash = Math.max(flash, 0.35);
      }
      for (const ev of solver.stars) {
        const { star: s, fruit: f } = ev;
        if (!s.alive || !f.alive) continue;
        solver.remove(s); solver.remove(f); popAnim.delete(f.id);
        audio.at(f.x, f.y, f.z); audio.harp(true);
        parts.firework(f.x, f.y, f.z, 50);
        state.merges++;
        if (f.tier >= TOP_TIER) { finale(f.x, f.y, f.z); continue; }
        const tier = f.tier + 1, c = countChain(), pts = mergePoints(tier, c);
        makeTier(tier, f.x, f.y, f.z, f.vx, f.vy, f.vz);
        addScore(pts);
        badges.show(`+${pts}`, f.x, f.y + TIERS[tier].r + 0.05, f.z + 0.02, { w: 0.14, color: '#ffffff', glow: '#c07dff', life: 1 });
      }
      for (const b of solver.hits) { b.squash = Math.min(0.28, Math.abs(b.vy) * 0.12 + 0.08); audio.at(b.x, b.y, b.z); audio.boop(b.tier, Math.min(1, Math.abs(b.vy))); }
      solver.sweep();
    }

    // ---------- slap the bowl ----------
    function updateSlap(dt, touches) {
      slapT += dt;
      state.slapReady = slapT >= SLAP_COOLDOWN;
      const test = (id, x, y, z, speed) => {
        const d = Math.hypot(x, z), was = prevD.get(id) ?? d;
        prevD.set(id, d);
        if (slapT < SLAP_COOLDOWN || speed < 0.7 || was <= d) return false;
        if (d < BOWL_R - 0.03 || d > BOWL_R + 0.06 || y < -0.06 || y > BOWL_H + 0.02) return false;
        if (current?.mode === 'held' && current.hand === id) return false;
        slap();
        return true;
      };
      for (const t of touches) if (test('t' + t.id, t.x - play.position.x, t.y - play.position.y, t.d - play.position.z, t.speed)) return;
      for (const [id, p] of handPts) if (p.ok && test('h' + id, p.x, p.y, p.z, p.speed)) return;
    }
    function slap() {
      slapT = 0; flash = 1; wobbleV += 2.2;
      audio.at(0, BOWL_H * 0.6, BOWL_R); audio.chime();
      for (const b of solver.bodies) {
        if (!b.alive || b.out) continue;
        b.vy += 0.75 + Math.random() * 0.45;
        b.vx += -b.x * 1.2 + (Math.random() - 0.5) * 0.25;
        b.vz += -b.z * 1.2 + (Math.random() - 0.5) * 0.25;
      }
    }
    // fingertips inside the bowl stir the fruit
    function updatePushers(touches) {
      pushers[0].on = pushers[1].on = false;
      let n = 0;
      for (const t of touches) {
        if (n > 1) break;
        const x = t.x - play.position.x, y = t.y - play.position.y, z = t.d - play.position.z;
        if (Math.hypot(x, z) > BOWL_R - 0.004 || y < 0 || y > BOWL_H + 0.1) continue;
        const P = pushers[n++]; P.on = true; P.x = x; P.y = y; P.z = z;
      }
    }

    // ---------- trophies (rainbow melons floating about the room) ----------
    function launchTrophy(x, y, z) {
      if (trophies.length >= MAX_TROPHIES) { const old = trophies.shift(); parts.burst(old.x, old.y, old.z, 0xffffff, 20, 0.5); }
      const T = { x, y, z, vx: rand(-0.3, 0.3), vy: 1.5, vz: 0.35, tx: 0, ty: 0, tz: 0, wanderT: 0, spin: 0, shadow: null };
      T.shadow = shadows.find(s => s !== bowlShadow && !s.used) ?? makeShadow(0.16, 0.5);
      T.shadow.used = true;
      trophies.push(T);
      newTarget(T);
    }
    function newTarget(T) {
      const Rm = solver.room;
      T.tx = rand(Math.max(Rm.x0 + 0.2, -1.2), Math.min(Rm.x1 - 0.2, 1.2));
      T.tz = rand(Math.max(Rm.z0 + 0.25, -0.2), Math.min(Rm.z1 - 0.2, 1.4));
      T.ty = rand(floorLocal + 0.75, Math.max(floorLocal + 0.9, headL.y + 0.15));
      T.wanderT = rand(4, 7);
    }
    function updateTrophies(dt) {
      const Rm = solver.room;
      for (const T of trophies) {
        T.wanderT -= dt;
        if (T.wanderT <= 0) newTarget(T);
        // lazy steering towards a wander point, a soft drag
        T.vx += (T.tx - T.x) * 0.35 * dt; T.vy += (T.ty - T.y) * 0.5 * dt; T.vz += (T.tz - T.z) * 0.35 * dt;
        const drag = Math.exp(-0.9 * dt); T.vx *= drag; T.vy *= drag; T.vz *= drag;
        T.vy += Math.sin(time * 1.3 + T.tx * 5) * 0.03 * dt;
        // personal space: never float into a face
        const hx = T.x - headL.x, hy = T.y - headL.y, hz = T.z - headL.z, hd = Math.hypot(hx, hy, hz);
        if (hd < BUBBLE && hd > 1e-3) { const k = (BUBBLE - hd) * 6 * dt / hd; T.vx += hx * k; T.vy += hy * k; T.vz += hz * k; }
        // a hand batting it
        for (const p of handPts.values()) {
          if (!p.ok) continue;
          const dx = T.x - p.x, dy = T.y - p.y, dz = T.z - p.z, d = Math.hypot(dx, dy, dz);
          if (d < TROPHY_R + 0.06 && d > 1e-3 && p.speed > 0.25 && (T.batT ?? 0) <= 0) {
            const k = (0.4 + p.speed * 0.7) / d;
            T.vx = dx * k + p.vx * 0.5; T.vy = dy * k + p.vy * 0.5 + 0.2; T.vz = dz * k + p.vz * 0.5;
            T.batT = 0.25; audio.at(T.x, T.y, T.z); audio.boop(3, 1); audio.harp(true);
            parts.burst(T.x, T.y, T.z, 0xffffff, 14, 0.4);
          }
        }
        T.batT = (T.batT ?? 0) - dt;
        T.x += T.vx * dt; T.y += T.vy * dt; T.z += T.vz * dt;
        // bounce off the room, the floor, the ceiling and the wall
        const r = TROPHY_R;
        if (T.y < floorLocal + r) { T.y = floorLocal + r; T.vy = Math.abs(T.vy) * 0.6; }
        if (T.y > Rm.ceil - r) { T.y = Rm.ceil - r; T.vy = -Math.abs(T.vy) * 0.6; }
        if (T.x < Rm.x0 + r) { T.x = Rm.x0 + r; T.vx = Math.abs(T.vx) * 0.6; }
        if (T.x > Rm.x1 - r) { T.x = Rm.x1 - r; T.vx = -Math.abs(T.vx) * 0.6; }
        if (T.z < Rm.z0 + r) { T.z = Rm.z0 + r; T.vz = Math.abs(T.vz) * 0.6; }
        if (T.z > Rm.z1 - r) { T.z = Rm.z1 - r; T.vz = -Math.abs(T.vz) * 0.6; }
        T.spin += dt * 0.8;
        const hgt = T.y - floorLocal;
        setShadow(T.shadow, T.x, floorLocal + 0.003, T.z, 0.12 + hgt * 0.06, clamp01(0.55 - hgt * 0.22));
      }
      state.trophies = trophies.length;
    }

    // ---------- end of a round, Play Again, the trapdoor ----------
    function endRound() {
      state.phase = 'over'; phaseT = 0; paPopped = false;
      if (current) { parts.burst(current.x, current.y, current.z, 0xffffff, 12, 0.3); current = null; }
      newBest = state.score > best;
      if (newBest) {
        best = state.score;
        try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* private mode */ }
        parts.confetti(0, BOWL_H + 0.3, 0.1, 140, 1.4);
        audio.at(0, BOWL_H + 0.3, 0); audio.fanfare();
      }
      state.best = best;
      hud.setScore(state.score, best, newBest ? 'best' : 'over');
    }
    function playAgainPos(out) {
      out.set(0, BOWL_H + 0.2, 0.12);
      // keep it out of the player's personal space (slide it back towards the wall)
      for (let i = 0; i < 8; i++) {
        const d = Math.hypot(out.x - headL.x, out.y - headL.y, out.z - headL.z);
        if (d >= BUBBLE * 0.75) break;
        out.z -= 0.06;
      }
      out.y += Math.sin(time * 1.8) * 0.012;
      return out;
    }
    function updateOver(dt) {
      phaseT += dt;
      if (phaseT < 1 || paPopped) return;
      playAgainPos(_w);
      for (const p of handPts.values()) {
        if (!p.ok) continue;
        const d = Math.min(Math.hypot(p.x - _w.x, p.y - _w.y, p.z - _w.z), Math.hypot(p.ax - _w.x, p.ay - _w.y, p.az - _w.z));
        if (d < PLAY_AGAIN_R + 0.05) { startDump(); return; }
      }
    }
    function startDump() {
      paPopped = true;
      playAgainPos(_w);
      parts.confetti(_w.x, _w.y, _w.z, 70, 1.0); parts.burst(_w.x, _w.y, _w.z, 0xff3b5c, 30, 0.7);
      audio.at(_w.x, _w.y, _w.z); audio.pop(1.4);
      state.phase = 'dump'; phaseT = 0;
      hud.setScore(0, best);
      state.score = 0;
    }
    function updateDump(dt) {
      phaseT += dt;
      const T = phaseT;
      if (T < 0.4) bowl.setDoor(easeOutBack(T / 0.4));
      else if (T < 4.2) bowl.setDoor(1);
      if (T >= 0.25 && !solver.open) { solver.open = true; audio.at(0, -0.05, 0); audio.clunk(); for (const b of solver.bodies) b.vy -= 0.2; }
      // fruit on the floor pop into sparkles one by one
      for (const b of solver.bodies) {
        if (!b.alive) continue;
        const ready = (b.out && b.floorT > 1.1 + (b.id % 7) * 0.12) || T > 4.4;
        if (ready) { solver.remove(b); parts.burst(b.x, b.y, b.z, PULP_COLORS[b.tier] ?? 0xffffff, 12, 0.5); audio.at(b.x, b.y, b.z); audio.pop(0.7); }
      }
      solver.sweep();
      if (T >= 4.2) bowl.setDoor(1 - clamp01((T - 4.2) / 0.5));
      if (T >= 4.75 && solver.bodies.length === 0) newRound();
    }
    function newRound() {
      solver.open = false; solver.clear(); popAnim.clear();
      bowl.setDoor(0);
      state.phase = 'play'; state.score = 0; overT = 0; chain = 0; newBest = false;
      placeBowl();
      hud.setScore(0, best);
      spawnT = 0.5; current = null;
      audio.at(0, BOWL_H, 0); audio.harp(true);
    }

    // ---------- drawing ----------
    let inst = 0;
    function put(x, y, z, r, tier, mood, yaw, roll, tilt, glow, leaf = true, tint = null, sq = 0) {
      if (inst >= fruits.mesh.instanceMatrix.count) return;
      _q.setFromEuler(_e.set(roll, yaw, tilt, 'YXZ'));
      // squash and stretch: sq > 0 squashes (wider, lower), sq < 0 stretches
      _m.compose(_v.set(x, y - r * sq * 0.5, z), _q, _s.set(r * (1 + sq * 0.6), r * (1 - sq), r * (1 + sq * 0.6)));
      fruits.mesh.setMatrixAt(inst, _m);
      const c = cellOf(tier, mood);
      fruits.cells[inst * 2] = (c % COLS) / COLS;
      fruits.cells[inst * 2 + 1] = 1 - (Math.floor(c / COLS) + 1) / ROWS;
      _c.setRGB(1, 1, 1);
      if (tint) _c.lerp(tint, 0.5);
      if (glow > 0) _c.multiplyScalar(1 + glow * 1.6);
      fruits.mesh.setColorAt(inst, _c);
      if (leaf && LEAF[tier]) {
        const L = LEAF[tier];
        const sy = L === 'stem' ? 1.5 : L === 'nub' ? 0.45 : 0.85, sx = L === 'nub' ? 0.6 : 0.9;
        _l.makeScale(sx, sy, sx); _l.setPosition(0, 0.88, 0);
        _l.premultiply(_m);
        fruits.leaves.setMatrixAt(leafN++, _l);
      }
      inst++;
    }
    let leafN = 0;
    const faceYaw = (x, z) => Math.atan2(headL.x - x, headL.z - z);
    const warnTint = new Color(1, 0.45, 0.15);
    function draw(dt) {
      inst = 0; leafN = 0;
      floorShadows.begin();
      let starShown = false;
      const worst = warn > 0 ? overflowing(solver.bodies, BOWL_H) : null;
      for (const b of solver.bodies) {
        if (!b.alive) continue;
        let g = 0;
        if (popAnim.has(b.id)) {
          const u = Math.min(1, popAnim.get(b.id) + dt / 0.28);
          popAnim.set(b.id, u);
          b.grow = 0.6 + 0.4 * easeOutBack(u);
          g = 1 - u;
          if (u >= 1) { popAnim.delete(b.id); b.grow = 1; }
        }
        const r = b.r * b.grow;
        if (b.star) {
          starShown = true;
          showStar(b.x, b.y, b.z, r);
          continue;
        }
        const mood = b.vy < -0.45 || (warn > 0 && b === worst) ? 1 : 0;
        const roll = b.out ? b.spin * 3 : Math.sin(b.spin) * 0.25;
        if (b.squash) { b.squash *= Math.exp(-dt * 9); if (b.squash < 0.005) b.squash = 0; }
        const sq = (b.squash ?? 0) - (b.vy < -0.6 ? Math.min(0.12, -b.vy * 0.04) : 0);
        put(b.x, b.y, b.z, r, b.tier, mood, faceYaw(b.x, b.z), roll, Math.sin(time * 3 + b.id) * 0.04 * (b.speed > 0.1 ? 1 : 0.3), g,
          true, b === worst ? warnTint : null, sq);
        if (b.out) floorShadows.add(b.x, floorLocal + 0.002, b.z, r * 2.4 * clamp01(1.2 - (b.y - floorLocal - r) * 2));
      }
      // the fruit over the bowl (held or waiting) and its plumb line
      if (current) {
        const C = current;
        if (C.star) { starShown = true; showStar(C.x, C.y, C.z, C.r); }
        else put(C.x, C.y, C.z, C.r, C.tier, 1, faceYaw(C.x, C.z), 0, Math.sin(time * 4) * 0.08, C.mode === 'hover' ? 0.15 + 0.15 * Math.sin(time * 4) + reachGlow * 0.6 : 0,
          true, null, C.mode === 'hover' ? Math.sin(time * 4.4) * 0.05 : 0);
        if (C.mode !== 'arrive') {
          clampToBowl(C.x, C.z, C.r, BOWL_R, _o);
          const ly = landingY(solver.bodies, _o.x, _o.z, C.r);
          bowl.aim(_o.x, C.y - C.r, _o.z, Math.max(0, ly - C.r), C.r, time);
        } else bowl.aim(null);
      } else bowl.aim(null);
      // the next fruit, waiting on the wall
      if (state.phase === 'play' || state.phase === 'over') {
        const nx = hud.layout.next.x - play.position.x, ny = hud.layout.next.y - play.position.y, nz = 0.07 - play.position.z;
        const bob = Math.sin(time * 1.7) * 0.006;
        if (nextStar) { if (!starShown) { starShown = true; showStar(nx, ny + bob, nz, STAR_R); } }
        else put(nx, ny + bob, nz, TIERS[nextTier].r, nextTier, 0, Math.sin(time * 0.8) * 0.3, 0, 0, 0.1);
      }
      // trophies
      for (const T of trophies) put(T.x, T.y, T.z, TROPHY_R, TROPHY, 0, faceYaw(T.x, T.z) + Math.sin(T.spin) * 0.5, Math.sin(T.spin * 1.3) * 0.3, 0, 0.35);
      // Play Again watermelon
      const showPA = state.phase === 'over' && !paPopped;
      paAura.visible = paRing.visible = showPA && phaseT > 0.3;
      if (showPA) {
        playAgainPos(_w);
        const k = easeOutBack(clamp01((phaseT - 0.3) / 0.6));
        const r = PLAY_AGAIN_R * k * (1 + 0.04 * Math.sin(time * 3));
        if (k > 0.01) put(_w.x, _w.y, _w.z, r, 8, 0, faceYaw(_w.x, _w.z), 0, Math.sin(time * 1.4) * 0.1, 0.25 + 0.2 * Math.sin(time * 3));
        paAura.position.copy(_w); paAura.scale.setScalar(r * 4.2); paMat.opacity = 0.35 + 0.15 * Math.sin(time * 3);
        paRing.position.copy(_w); const rs = r * (2.6 + 0.6 * ((time * 0.8) % 1)); paRing.scale.setScalar(rs); paRingMat.opacity = 0.7 * (1 - ((time * 0.8) % 1));
      }
      star.visible = starAura.visible = starShown;
      fruits.mesh.count = inst; fruits.leaves.count = leafN;
      fruits.mesh.instanceMatrix.needsUpdate = true; fruits.leaves.instanceMatrix.needsUpdate = true;
      fruits.mesh.instanceColor.needsUpdate = true;
      fruits.mesh.geometry.attributes.aCell.needsUpdate = true;
      floorShadows.end();
    }
    function showStar(x, y, z, r) {
      star.position.set(x, y, z); star.scale.setScalar(r * 1.25);
      star.rotation.set(0, time * 2.4, Math.sin(time * 3) * 0.2);
      starAura.position.set(x, y, z); starAura.scale.setScalar(r * 5);
      auraMat.color.setHSL((time * 0.4) % 1, 1, 0.65);
    }

    // ---------- dev probes (emulator checks) ----------
    const api = {
      state,
      solver,
      get current() { return current; },
      drop(tier, x = 0, z = 0) { solver.add(tier, x, BOWL_H + TIERS[tier].r + 0.02, z, {}); },
      star(x = 0, z = 0) { solver.add(0, x, BOWL_H + 0.06, z, { star: true }); },
      slap,
      fill() { for (let i = 0; i < 30; i++) solver.add(i % 2 ? 6 : 7, rand(-0.1, 0.1), BOWL_H + 0.1 + i * 0.1, rand(-0.1, 0.1)); },
      end: () => endRound(),
      playAgain: () => { if (state.phase === 'over') startDump(); },
      trophy: () => launchTrophy(0, BOWL_H, 0),
      bowlTop: () => play.position.y + BOWL_H,
      paPos: () => playAgainPos(new Vector3()).toArray(),
      hands: () => [...handPts.entries()].map(([id, p]) => ({ id, ok: p.ok, palm: [p.x, p.y, p.z], anchor: [p.ax, p.ay, p.az], closed: p.closed, open: p.open })),
      head: () => headL.toArray(),
      origin: () => play.position.clone(),
    };
    if (typeof window !== 'undefined') window.__drop = api;

    return {
      state,
      api,
      update(dt, t, touches, hands) {
        dt = Math.min(dt, 0.05); time = t;
        readHead();
        readHands(dt, hands);
        if (state.phase === 'play') { updateCurrent(dt); updateSlap(dt, touches); updatePushers(touches); }
        else { pushers[0].on = pushers[1].on = false; slapT += dt; }
        solver.step(dt);
        handleEvents();
        if (state.phase === 'play') {
          const ov = overflowing(solver.bodies, BOWL_H);
          if (ov) {
            overT += dt; warnBeep -= dt;
            if (warnBeep <= 0) { audio.at(0, BOWL_H, 0); audio.warn(); warnBeep = 1; }
            if (overT >= OVER_HOLD) endRound();
          } else { overT = Math.max(0, overT - dt * 2); warnBeep = 0; }
          warn = clamp01(overT / 1.2);
        } else if (state.phase === 'over') { warn = Math.max(0, warn - dt); updateOver(dt); }
        else if (state.phase === 'dump') { warn = 0; updateDump(dt); }
        state.over = overT; state.fruit = solver.bodies.length;
        updateTrophies(dt);
        // the bowl: rim (cooldown, flashes), a wobble when slapped
        flash = Math.max(0, flash - dt * 2.5); rainbow = Math.max(0, rainbow - dt * 0.7);
        wobbleV += (-wobble * 90 - wobbleV * 6) * dt; wobble += wobbleV * dt;
        bowl.root.rotation.z = wobble * 0.02; bowl.root.rotation.x = wobble * 0.012;
        bowl.setRim(clamp01(slapT / SLAP_COOLDOWN), flash, warn, rainbow, t);
        bowl.halo.rotation.z = t * 0.2;
        inlayK = Math.max(0, inlayK - dt * 1.5); bowl.setInlay(inlayK, t);
        panelPop = Math.max(0, panelPop - dt * 3); hud.panel.scale.setScalar(1 + 0.08 * Math.sin(panelPop * Math.PI));
        // a few fireflies always drift up out of the terrarium, and trophies leave a glitter trail
        ambientT -= dt;
        if (ambientT <= 0 && state.phase !== 'dump') {
          ambientT = rand(0.6, 1.2);
          const a = Math.random() * Math.PI * 2;
          parts.fireflies(Math.cos(a) * BOWL_R * 0.6, BOWL_H * rand(0.3, 0.9), Math.sin(a) * BOWL_R * 0.6, 1);
          for (const T of trophies) parts.burst(T.x, T.y, T.z, RAINBOW_HEX[(Math.random() * 7) | 0], 2, 0.12, 0.005);
        }
        if (!play.userData.spilling) setShadow(bowlShadow, 0, floorLocal + 0.003, 0, 0.95, 0.75);
        draw(dt);
        parts.update(dt, t);
        badges.update(dt);
      },
      dispose() {
        audio.dispose();
        for (const s of shadows) { try { s.entity?.dispose?.({ disposeResources: false }); } catch { /* gone */ } s.node.removeFromParent(); }
        bowl.dispose(); fruits.dispose(); hud.dispose(); parts.dispose(); badges.dispose(); floorShadows.dispose();
        star.geometry.dispose(); starMat.dispose(); auraMat.dispose(); paMat.dispose(); paRingMat.dispose();
        if (typeof window !== 'undefined' && window.__drop === api) delete window.__drop;
      },
    };
  },
};
