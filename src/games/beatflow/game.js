// Beat Flow (Kas, 2026-12-08): a ribbon-riding dance game. A nonstop 112 BPM
// synth-pop groove plays and the wall becomes a midnight stage; four musical
// toys stream out of its launch ring towards you in hand-made 4-bar dance
// phrases:
//   melody rails (cyan = left hand, magenta = right, gold = either): ride
//     them and your hand's own lead synth opens up;
//   taiko drum orbs at the waist: slap down through them;
//   the gold clap drop at a phrase's climax: clap both hands into it;
//   duck beams and side curtains: duck under, lean away (touching one only
//   makes it wobble like jelly and boing).
// No menus, no tutorial, no fail state: a miss only halves the streak, and
// the music never stops. A song is about two minutes (Warmup, Groove, Build,
// Drop, Chill Wave, Peak); then the score and BEST (localStorage) show on the
// wall and a gold ball floats up: clap it to dance again.
// Ergonomics: everything is placed round a calibrated upright eye height
// (logic.js stepCalib), never the live head, inside a ±0.52 m lane, rails at
// chest and shoulder height, drums at the waist, and every phrase rests the
// arms; the middle of the song is a Chill Wave of low, slow rails.
// Layout: backdrop, equalizer, launch ring and board on the wall (`group`,
// z = 0.001+); rails, orbs, beams, ribbons and effects in the room (`free`,
// an SDK transform entity copying the wall's pose, as in Fruit Slice and
// Throw!). Coordinates are wall-local metres; the floor is floorY.
// SDK use: hands are the SDK XROrigin's index-tip and grip spaces (converted
// to wall coordinates by PlaySystem), the eye is the SDK's player head, sound
// plays from where things happen through PositionalAudio on the SDK's
// AudioListener. Custom on purpose: riding a moving curve, swept slap tests
// and a beat clock aren't SDK interactions (grab/poke are for static
// targets), and Havok is off in this app.
// Round 2 (Kas, 2026-12-08 evening): the wall opens into a glowing tunnel
// 10 m deep (tunnel.js, seen only through the wall, clip.js), everything
// launches from a ring at its far end so you see it coming, and the tunnel
// floor runs on into the room as a runway to a Hit Line 1.3 m from the wall.
// Twice a song a Floor Drop takes over: the top goes quiet and red (left) and
// green (right) tiles slide out of the tunnel along the floor to the Hit Line;
// be in the tile's lane when it arrives (thump), stomp or hop for a Super
// Stomp (a shockwave races back down the tunnel); the gold Launch Pad at the
// end shoots a fountain of sparks up and the chorus fires back in. Rails are
// cyan (left) or magenta (right) only. Three tracks (audio.js), one a round.
// Performance: about 20 draw calls and under ~16k triangles at the busiest;
// no transmission, no DepthOccludable, no physics, no post-processing; all
// pools and scratch objects are made here, nothing is allocated per frame.
import { Group, Mesh, SphereGeometry, MeshStandardMaterial, Vector3, Quaternion, Matrix4 } from '@iwsdk/core';
import { RAINBOW } from '../kit.js';
import {
  BEAT, CAPTURE, DRUM_DROP, CLAP_DROP, DUCK_DROP, DRUM_R, CLAP_R, SPAWN_Z, POINTS, V_NEAR, HIT_LINE, LANE, STOMP_V,
  laneX, railY, railAt, hitZ, glideFor, depthAt, aheadFor, emerge, railTau, createCalib, stepCalib, inLane, setBpm,
  flowLevel, multFor, missStreak, clapHit, duckCleared, curtainCleared, readHigh, saveHigh,
} from './logic.js';
import { buildSong } from './patterns.js';
import { createBeatAudio, TRACKS } from './audio.js';
import { createRibbon } from './ribbons.js';
import { createRails, SAMPLES, SLOTS } from './rails.js';
import { createFx } from './fx.js';
import { createEqualizer, createHud } from './stage.js';
import { createWindow } from './clip.js';
import { createTunnel, RED, GREEN } from './tunnel.js';
import { createHandGlow } from './hand-glow.js';

const CYAN = 0x00f0ff, MAGENTA = 0xff2bd6, GOLD = 0xffc830;
const HAND_HEX = { left: CYAN, right: MAGENTA };
const RAIL_HEX = { L: CYAN, R: MAGENTA, G: GOLD };
const SIDES = ['left', 'right'];
const FLOW_HEX = [0x8a7bff, 0x00c8ff, 0xff2bd6, 0xffc830, 0xffffff];
// blend two colours (t 0 = a, 1 = b)
function mixHex(a, b, t) {
  const ch = (x, s) => (x >> s) & 255, m = s => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}
const storage = () => { try { return window.localStorage; } catch { return null; } };

export default {
  create({ PW, PH, group, world = null, head = null, listener = null }) {
    // ---- frames: wall <-> world (as in Fruit Slice) ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld), toWall = new Matrix4();
    const wallPos = new Vector3(), wallQ = new Quaternion(), wallS = new Vector3();
    let floorY = -1.4;
    const readFrame = () => { toWorld.decompose(wallPos, wallQ, wallS); floorY = -wallPos.y; toWall.copy(toWorld).invert(); };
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
      toWorld.copy(group.matrixWorld); readFrame();
      if (freeEntity) { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
    }
    // live head (wall coords) and the calibrated upright eye everything is placed round
    const live = new Vector3(0, floorY + 1.45, 1.2), eye = new Vector3().copy(live);
    let headOverride = null;
    function readHead() {
      if (headOverride) { live.set(headOverride.x, headOverride.y, headOverride.z); return; }
      if (head) { head.getWorldPosition(live).applyMatrix4(toWall); if (!Number.isFinite(live.y)) live.set(0, floorY + 1.45, 1.2); }
      else live.set(0, floorY + 1.45, 1.2);
    }
    const calib = createCalib();

    // ---- wall ----
    const hud = createHud(PW, PH); group.add(hud.mesh);
    const handGlow = createHandGlow(world);
    // the window onto the tunnel, the tunnel and runway, the launch ring at its far end
    const win = createWindow(PW, PH); free.add(win.mask);
    const tunnel = createTunnel(free, win, PW);
    const eqGroup = new Group(); eqGroup.position.z = tunnel.launchZ; free.add(eqGroup);
    const eq = createEqualizer(eqGroup, 0.8, win.inWorld);

    // ---- room ----
    const clip = m => win.windowClip(m);
    const rails = createRails(free, clip);
    const ribbons = { left: createRibbon(free, CYAN), right: createRibbon(free, MAGENTA) };
    const fx = createFx({ free, floor: () => floorY, clip });
    const audio = createBeatAudio({ parent: free, listener });
    const clapGeo = new SphereGeometry(1, 36, 24);
    const clapMat = clip(new MeshStandardMaterial({ color: 0xffc830, emissive: 0xff9a00, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.55 }));
    const clapMesh = new Mesh(clapGeo, clapMat); clapMesh.visible = false; free.add(clapMesh);

    // ---- state ----
    const state = {
      phase: 'play', score: 0, streak: 0, best: readHigh(storage()), flow: 0, newBest: false, progress: 0,
      section: 'idle', hits: 0, misses: 0, rideBeats: 0, ducks: 0, jelly: 0, claps: 0, overT: 0,
      tiles: 0, stomps: 0, launches: 0, track: TRACKS[0].name,
    };
    let trackIdx = 0, floorK = 0, riserAt = -1;
    // head bounce for Super Stomps: vertical speed (m/s), and its recent peak
    let headVy = 0, stompPeak = 0;
    // sideways lean/step for floor tiles: how far the head went left / right of centre lately
    let leanPeakL = 0, leanPeakR = 0;
    const LEAN_IN = 0.03;
    const lastHead = new Vector3(); let headSeen = false;
    let musicT = 0, beatNow = 0, prevBeat = 0, time = 0, disposed = false;
    let song = buildSong(0), songStart = 0, first = 0, secIdx = -1;
    const slotUsed = new Uint8Array(SLOTS);
    const again = { on: false, t: 0, touchL: -9, touchR: -9, pos: new Vector3() };

    // ---- hands ----
    const v3 = () => new Vector3();
    const mkHand = side => ({ side, seen: false, p: v3(), prev: v3(), tip: v3(), tprev: v3(), vel: v3(), speed: 0, hasTip: false, flash: 0, riding: null, rideK: 0, ridePt: v3(), lockT: 0, offT: 0, aimK: 0, aimPt: v3(), aimHex: 0, buzz: null, sparkT: 0, jellyT: 0, override: null });
    const H = { left: mkHand('left'), right: mkHand('right') };
    function readHands(dt, touches, hands) {
      for (const side of SIDES) {
        const h = H[side];
        const tp = touches.find(q => q.id === side), gp = hands.find(q => q.id === side);
        if (!h.override && !tp && !gp) { h.seen = false; h.speed = 0; h.vel.set(0, 0, 0); ribbons[side].hide(); continue; }
        const was = h.seen;
        h.prev.copy(h.p); h.tprev.copy(h.tip);
        if (h.override) { h.p.copy(h.override); h.tip.copy(h.override); h.hasTip = false; }
        else {
          if (gp) { h.p.set(gp.x, gp.y, gp.z); h.buzz = gp.buzz ?? null; } else h.p.set(tp.x, tp.y, tp.d);
          h.hasTip = !!tp; if (tp) h.tip.set(tp.x, tp.y, tp.d); else h.tip.copy(h.p);
        }
        // a hand just found, or a tracking jump, starts fresh
        if (!was || h.p.distanceTo(h.prev) > 0.45) { h.prev.copy(h.p); h.tprev.copy(h.tip); }
        h.vel.subVectors(h.p, h.prev).multiplyScalar(dt > 0 ? 1 / dt : 0);
        const sp = h.vel.length();
        h.speed += (sp - h.speed) * Math.min(1, dt * 16);
        h.seen = true;
      }
    }
    // distance from a hand's sweep this frame (palm, and fingertip) to (x,y,z)
    function sweepDist(h, x, y, z) {
      let d = segDist(h.prev, h.p, x, y, z);
      if (h.hasTip) d = Math.min(d, segDist(h.tprev, h.tip, x, y, z));
      return d;
    }

    // ---- scoring ----
    function addStreak(n) {
      const before = state.flow;
      state.streak += n; state.flow = flowLevel(state.streak);
      if (state.flow > before) flowUp();
    }
    function miss() {
      state.misses++;
      const before = state.flow;
      state.streak = missStreak(state.streak); state.flow = flowLevel(state.streak);
      if (state.flow !== before) setFlow();
    }
    function score(points) { if (state.phase === 'play') state.score += points * multFor(state.streak); }
    function setFlow() { ribbons.left.setFlow(state.flow); ribbons.right.setFlow(state.flow); audio.setFlow(state.flow); }
    function flowUp() {
      setFlow(); audio.flowUp(state.flow);
      for (const side of SIDES) { const h = H[side]; if (h.seen) fx.sparks(h.p.x, h.p.y, h.p.z, RAINBOW[state.flow * 2 % RAINBOW.length], 24, 0.7, 0.022, 1.2, 0.2); }
      fx.shock(eye.x, eye.z, RAINBOW[(state.flow * 2) % RAINBOW.length], 1.6, 1.1);
      eq.flashGold();
    }

    // ---- scratch (nothing below allocates per frame) ----
    const pts = new Float32Array(SAMPLES * 3), railBeats = new Float32Array(SAMPLES), _rp = { x: 0, y: 0 }, _p = v3();
    // a rail's point at absolute beat b: writes x,y,z into out
    function railPoint(ev, b, out) {
      railAt(ev.pts, b - ev.origin, _rp);
      const x = laneX(eye.x, _rp.x), y = railY(eye.y, _rp.y);
      return out.set(x, y, depthAt(hitZ(eye, x, y), b - beatNow, gk));
    }
    let gk = 0.3;   // the glide (logic.js glideFor): fast out of the tunnel, slow at the player

    // ---- the four toys ----
    // How far a rail runs on past the player's meeting shell, in beats, so it
    // reaches right in to the hands (Kas 2026-12-09: "the hand and the waves
    // don't reach"). RAIL_IN metres nearer than the shell, at the near speed.
    const RAIL_IN = 0.42, RAIL_TAIL = () => RAIL_IN / (V_NEAR * BEAT);
    const LOCK_R = 0.15, LOCK_KEEP = 0.07, LOCK_GRACE = 0.12, AIM_R = 0.42;
    const _q = v3();
    const railActive = { left: false, right: false };
    let nearB = 0;   // the rail beat of the last nearestOnRail() point
    // the nearest point of the drawn rail (pts, n samples) to p; returns distance
    function nearestOnRail(p, n, out) {
      let best = 1e9;
      for (let j = 0; j < n - 1; j++) {
        const a = j * 3, b = a + 3;
        const ax = pts[a], ay = pts[a + 1], az = pts[a + 2];
        const ux = pts[b] - ax, uy = pts[b + 1] - ay, uz = pts[b + 2] - az;
        const L = ux * ux + uy * uy + uz * uz;
        let t = L > 1e-9 ? ((p.x - ax) * ux + (p.y - ay) * uy + (p.z - az) * uz) / L : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const x = ax + ux * t, y = ay + uy * t, z = az + uz * t;
        const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
        if (d < best) { best = d; out.set(x, y, z); nearB = railBeats[j] + (railBeats[j + 1] - railBeats[j]) * t; }
      }
      return Math.sqrt(best);
    }
    function updateRail(ev, dB) {
      const hex = RAIL_HEX[ev.hand];
      const tail = RAIL_TAIL();
      // scored once its last beat has passed: a burst if well ridden, else a miss
      if (!ev.scored && beatNow > ev.t1 + 0.15) {
        ev.scored = true;
        const len = ev.t1 - ev.t0;
        if (ev.rideAcc >= len * 0.5) { railPoint(ev, ev.t1, _p); fx.sparks(_p.x, _p.y, _p.z, hex, 30, 0.8, 0.024, 1.3, 0.25); fx.shock(_p.x, _p.z, hex, 0.9, 0.8); state.hits++; }
        else if (state.phase === 'play') miss();
      }
      // ... and drawn on until its end has slid past the player
      if (beatNow > ev.t1 + tail) {
        if (ev.slot >= 0) { slotUsed[ev.slot] = 0; ev.slot = -1; }
        ev.done = true; return;
      }
      // the visible stretch: from where it passes the hands to where it leaves the wall
      const ahead = aheadFor(hitZ(eye, eye.x, eye.y - 0.2), SPAWN_Z + 0.02, gk);
      // while (and after) a hand rides it, the rail ends at the hand: it runs into your hand, never behind it
      const b0 = Math.max(ev.t0, beatNow - tail, ev.cutB ?? -1e9), b1 = Math.min(ev.t1, beatNow + ahead);
      if (b1 <= b0 + 0.02) return;
      if (ev.slot < 0) { const s = slotUsed.indexOf(0); if (s < 0) return; slotUsed[s] = 1; ev.slot = s; }
      for (let j = 0; j < SAMPLES; j++) {
        const b = b0 + (b1 - b0) * j / (SAMPLES - 1);   // j = 0 is the near end
        railPoint(ev, b, _p);
        pts[j * 3] = _p.x; pts[j * 3 + 1] = _p.y; pts[j * 3 + 2] = _p.z; railBeats[j] = b;
      }
      // the lead orb sits on the rail at the present beat: put your hand on it
      railPoint(ev, Math.min(ev.t1, Math.max(ev.t0, beatNow)), _q);
      const front = emerge(_q.z);
      rails.write(ev.slot, pts, SAMPLES, ev.grey > 0.01 ? mixHex(hex, 0x505868, ev.grey * 0.8) : hex, ev.glow, Math.min(1, 0.25 + front) * (1 - ev.grey * 0.35), live, railBeats, SPAWN_Z);
      const pulse = 1 + 0.12 * Math.max(0, 1 - ((beatNow % 1) + 1) % 1 * 4);
      fx.orb(_q.x, _q.y, _q.z, 0.034 * front * pulse * (1 + ev.glow * 0.3), hex, 1);
      fx.glow(_q.x, _q.y, _q.z, 0.2 * front * (1 + ev.glow), hex, 0.55 + ev.glow * 0.4);
      fx.floorPool(_q.x, _q.z, 0.22 + ev.glow * 0.25, hex, 0.18 + ev.glow * 0.4);
      ev.glow = Math.max(0, ev.glow - dB * 3);
      if (beatNow < ev.t0 - 0.6 || beatNow > ev.t1 + 0.1) return;
      // riding: its hand anywhere on the drawn rail (nearest point in 3D)
      let rider = null;
      for (const side of SIDES) {
        const h = H[side];
        if (!h.seen || (ev.hand === 'L' && side !== 'left') || (ev.hand === 'R' && side !== 'right')) continue;
        if (h.riding && h.riding !== ev) continue;
        const d = nearestOnRail(h.p, SAMPLES, _p);
        const mine = h.riding === ev;
        if (d < LOCK_R + (mine ? LOCK_KEEP : 0)) {
          if (!mine) {
            h.riding = ev; h.lockT = 0.35; h.flash = 0.7; audio.ride(side, true, h.p, 1); audio.lock?.(side, h.p);
            h.buzz?.(0.7, 50);
            fx.sparks(_p.x, _p.y, _p.z, 0xffffff, 14, 0.9, 0.02, 0.5, 0.1);
          }
          h.offT = 0; h.aimK = 0;
          ev.cutB = Math.max(ev.cutB ?? -1e9, nearB - 0.04);
          h.ridePt.lerp(_p, mine ? 0.6 : 1); h.rideK = Math.min(1, h.rideK + dB * 6);
          if (!rider) rider = h;
        } else if (mine) {
          // a short grace so a wobble doesn't drop you off
          h.offT += dB * BEAT;
          if (h.offT > LOCK_GRACE) { h.riding = null; audio.ride(side, false); }
          else if (!rider) rider = h;
        } else if (!h.riding && d < AIM_R && beatNow >= ev.t0 - 0.6) {
          // close but not on: a target ring on the rail shows where to put the hand
          const k = 1 - d / AIM_R;
          if (k > h.aimK) { h.aimK = k; h.aimPt.copy(_p); h.aimHex = hex; }
        }
      }
      // its melody plays while it's on; a rail nobody rides goes grey
      if (beatNow >= ev.t0 && beatNow <= ev.t1) railActive[ev.hand === 'L' ? 'left' : 'right'] = true;
      if (beatNow >= ev.t0 + 0.25 && beatNow <= ev.t1) ev.grey = rider ? Math.max(0, ev.grey - dB * 4) : Math.min(1, ev.grey + dB * 1.5);
      if (rider && beatNow >= ev.t0 - 0.1 && beatNow <= ev.t1) {
        ev.glow = 1;
        const halfBefore = Math.floor(ev.rideAcc * 2), beatBefore = Math.floor(ev.rideAcc);
        ev.rideAcc += dB; state.rideBeats += dB;
        if (Math.floor(ev.rideAcc * 2) > halfBefore) score(POINTS.ride);
        if (Math.floor(ev.rideAcc) > beatBefore) { addStreak(1); rider.buzz?.(0.35, 22); }   // a tick in the hand every beat
        audio.ride(rider.side, true, rider.ridePt, 1);
        rider.sparkT -= dB * BEAT;
        if (rider.sparkT <= 0) { rider.sparkT = 0.03; fx.sparks(rider.ridePt.x, rider.ridePt.y, rider.ridePt.z, Math.random() < 0.3 ? 0xffffff : hex, 2, 0.35, 0.018, 0.9, 0.05); }
        fx.floorPool(eye.x * 0.5 + rider.ridePt.x * 0.5, eye.z - 0.15, 0.9, hex, 0.35);
      }
    }
    // score sparks: a hit sends a little comet up to the score on the wall
    const _dir = v3(), _to = v3();
    const comets = Array.from({ length: 10 }, () => ({ on: false, t: 0, f: v3(), hex: 0, big: false }));
    let hudPop = 0;
    const glowLook = { left: { hex: CYAN, k: 0 }, right: { hex: MAGENTA, k: 0 } };
    function comet(p, hex, big) {
      const c = comets.find(q => !q.on) ?? comets[0];
      c.on = true; c.t = 0; c.f.copy(p); c.hex = hex; c.big = big;
    }
    function updateComets(dt) {
      hud.scoreAt(_to);
      for (const c of comets) {
        if (!c.on) continue;
        c.t += dt / 0.6;
        if (c.t >= 1) { c.on = false; hudPop = Math.min(1, hudPop + 0.5); fx.sparks(_to.x, _to.y, _to.z + 0.02, c.hex, 6, 0.25, 0.012, 0.4, 0); continue; }
        const u = c.t * c.t * (3 - 2 * c.t), a = 1 - u;
        // a curve that lifts up and away before dropping into the score
        const x = c.f.x * a + _to.x * u, z = c.f.z * a + (_to.z + 0.02) * u;
        const y = c.f.y * a + _to.y * u + Math.sin(Math.PI * u) * 0.22;
        const s = c.big ? 0.02 : 0.014;
        fx.orb(x, y, z, s, 0xffffff, 1);
        fx.glow(x, y, z, s * 7, c.hex, 0.7);
      }
      hudPop = Math.max(0, hudPop - dt * 4);
      hud.mesh.scale.setScalar(1 + hudPop * 0.06);
    }
    function drumPos(ev, out) {
      const x = laneX(eye.x, ev.nx), y = eye.y - DRUM_DROP, hz = hitZ(eye, x, y);
      const late = beatNow - ev.t;
      // past its beat it drifts on a little, but never into the personal bubble
      const z = late <= 0 ? depthAt(hz, -late, gk) : Math.min(hz + late * BEAT * V_NEAR * 0.6, eye.z - 0.36);
      return out.set(x, y, z);
    }
    function updateDrum(ev) {
      const hex = HAND_HEX[ev.hand === 'L' ? 'left' : 'right'];
      drumPos(ev, _p);
      if (ev.hit >= 0) {
        // shattered: a quick flash where it was
        const u = (musicT - ev.hit) / 0.25;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.35 + u * 0.4, 0xffffff, 0.9 * (1 - u));
        return;
      }
      const late = beatNow - ev.t;
      if (ev.missT >= 0) {
        // missed: it cracks, goes grey and drops to the floor (no penalty, but you see it)
        const u = (musicT - ev.missT) / 0.6;
        if (u >= 1) { ev.done = true; return; }
        fx.orb(ev.hx, ev.hy - u * u * 0.5, ev.hz, DRUM_R * (1 - u * 0.4), 0x5a6070, 1 - u);
        return;
      }
      if (late > 0.4) {
        ev.missT = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z;
        audio.dud(_p);
        fx.sparks(_p.x, _p.y, _p.z, 0x6a7080, 14, 0.35, 0.02, 0.9, -0.3);
        if (state.phase === 'play') miss();
        return;
      }
      const e = emerge(_p.z), fade = 1;
      if (e <= 0.01) return;
      const ph = ((beatNow % 1) + 1) % 1, pulse = 1 + 0.1 * Math.max(0, 1 - ph * 4);
      const sink = late > 0 ? late * 0.08 : 0;
      fx.orb(_p.x, _p.y - sink, _p.z, DRUM_R * e * pulse, hex, fade);
      fx.glow(_p.x, _p.y - sink, _p.z, DRUM_R * 5 * e, hex, 0.5 * fade);
      // the pulsing outer ring closes in on the beat; a chevron bobs down above it
      const close = Math.max(0, Math.min(1, (ev.t - beatNow) / 2));
      fx.ring(_p.x, _p.y - sink, _p.z, DRUM_R * (2.6 + close * 2.5) * e, hex, 0.7 * fade * (1 - close * 0.5));
      fx.chevron(_p.x, _p.y + DRUM_R * 1.9 - ph * 0.03, _p.z, 0.07 * e, 0xffffff, 0.55 * fade);
      fx.floorPool(_p.x, _p.z, 0.16 * e, hex, 0.25 * fade);
      if (beatNow < ev.t - 1.5) return;
      // a slap: a hand sweeping down (or fast) through it
      for (const side of SIDES) {
        const h = H[side];
        if (!h.seen || h.speed < 0.25) continue;   // any touch with a little speed: taps and swipes count
        if (sweepDist(h, _p.x, _p.y, _p.z) > DRUM_R + 0.07) continue;
        const perfect = Math.abs(beatNow - ev.t) < 0.3;
        ev.hit = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z;
        // how hard: hand speed -> 0.5 (a tap) .. 1.5 (a big slap); the shatter flies the way the hand went
        const k = Math.max(0.5, Math.min(1.5, h.speed / 1.6));
        _dir.copy(h.vel).normalize();
        // early (up to a third of a beat): the drum still sounds exactly on its beat
        const early = ev.t - beatNow;
        audio.taiko(_p, perfect, k, early > 0 && early < 0.35 ? audio.timeOf(ev.t * BEAT) : null);
        fx.sparks(_p.x, _p.y, _p.z, hex, Math.round(18 + 22 * k), 0.8 + 0.5 * k, 0.026, 1.3, 0.15, _dir, 0.75);
        fx.sparks(_p.x, _p.y, _p.z, 0xffffff, Math.round(6 + 8 * k), 0.5 + 0.3 * k, 0.02, 0.6, 0.1, _dir, 0.5);
        fx.shock(_p.x, _p.z, hex, 0.9 + 0.5 * k, 0.9);
        if (perfect) fx.shock(_p.x, _p.z, 0xffffff, 0.7, 0.6, 0.08);
        h.buzz?.(Math.min(1, 0.45 + 0.4 * k), 40 + 30 * k);
        h.flash = 1; comet(_p, hex, perfect);
        state.hits++; score(POINTS.drum + (perfect ? POINTS.perfect : 0)); addStreak(1);
        return;
      }
    }
    function clapPos(out) {
      const x = eye.x, y = eye.y - CLAP_DROP;
      return out.set(x, y, hitZ(eye, x, y));
    }
    // the clap drop (in a song) and the play-again ball share one sphere and one test
    function clapTest(obj, pos) {
      for (const side of SIDES) {
        const h = H[side];
        if (h.seen && sweepDist(h, pos.x, pos.y, pos.z) < CLAP_R + 0.06) { if (side === 'left') obj.touchL = musicT; else obj.touchR = musicT; }
      }
      return clapHit(musicT, obj.touchL, obj.touchR, H.left.seen ? H.left.p : null, H.right.seen ? H.right.p : null, pos);
    }
    function detonate(pos) {
      audio.clapDrop(pos);
      fx.confetti(pos.x, pos.y, pos.z, 150, 1.8);
      fx.confetti(eye.x, eye.y + 0.7, eye.z - 0.4, 130, 0.3, 2.6);
      fx.sparks(pos.x, pos.y, pos.z, 0xffd34d, 50, 1.4, 0.03, 1.6, 0.2);
      fx.sparks(pos.x, pos.y, pos.z, 0xffffff, 20, 0.8, 0.03, 0.7, 0.1);
      for (let i = 0; i < 4; i++) fx.shock(eye.x, eye.z - 0.2, RAINBOW[i * 2 % RAINBOW.length], 1.4 + i * 0.4, 1.2, i * 0.1);
      eq.flashGold();
      for (const side of SIDES) H[side].buzz?.(1, 120);
    }
    function updateClap(ev) {
      clapPos(_p);
      const ahead = ev.t - beatNow;
      // it glides straight down the middle and waits a moment at the climax
      if (ahead > 0) _p.z = depthAt(_p.z, ahead, gk);
      if (ev.hit >= 0) {
        const u = (musicT - ev.hit) / 0.3;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.6 + u, 0xffd34d, 1 - u); return;
      }
      if (beatNow > ev.t + 1.5) { ev.done = true; fx.sparks(_p.x, _p.y, _p.z, 0xffd34d, 16, 0.3, 0.02, 1, 0); return; }
      const e = emerge(_p.z);
      if (e <= 0.01) return;
      const ph = ((beatNow % 1) + 1) % 1;
      clapMesh.visible = true; clapMesh.position.copy(_p);
      clapMesh.scale.setScalar(CLAP_R * e * (1 + 0.06 * Math.max(0, 1 - ph * 4)));
      clapMesh.rotation.y += 0.02;
      clapMat.emissiveIntensity = 0.6 + 0.5 * Math.max(0, 1 - ph * 4);
      fx.glow(_p.x, _p.y, _p.z, CLAP_R * 6 * e, GOLD, 0.6);
      fx.ring(_p.x, _p.y, _p.z, CLAP_R * (2.4 + 0.3 * Math.sin(time * 6)) * e, GOLD, 0.6);
      fx.floorPool(_p.x, _p.z, 0.5 * e, GOLD, 0.35);
      if (beatNow < ev.t - 2) return;
      if (clapTest(ev, _p)) {
        ev.hit = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z; clapMesh.visible = false;
        detonate(_p); state.claps++; state.hits++; score(POINTS.clap); addStreak(2); comet(_p, GOLD, true); H.left.flash = H.right.flash = 1;
      }
    }
    // duck beams and side curtains: glowing jelly bars that glide out and pass the player
    function updateBeam(ev, dB) {
      const duck = ev.kind === 'duck';
      const z = depthAt(eye.z, ev.t - beatNow, gk);   // past its beat it carries on behind the player
      const e = emerge(z);
      const late = beatNow - ev.t;
      if (late > 0.9) { ev.done = true; return; }
      let x, y, sx, sy;
      if (duck) { x = eye.x; sx = 1.6; sy = 0.1; y = eye.y - DUCK_DROP + sy / 2; }
      else { const s = ev.side; sx = 0.84; x = eye.x + s * (0.06 + sx / 2); y = (floorY + 0.05 + eye.y + 0.25) / 2; sy = eye.y + 0.2 - floorY; }
      // track the player while it passes
      if (late > -0.75 && !ev.resolved) {
        if (duck) ev.low = Math.min(ev.low, live.y);
        else ev.lean = Math.min(ev.lean, (live.x - eye.x) * ev.side);
      }
      if (late >= 0.05 && !ev.resolved) {
        ev.resolved = true;
        const ok = duck ? duckCleared(ev.low, eye.y - DUCK_DROP) : curtainCleared(eye.x + ev.lean * ev.side, eye.x, ev.side);
        if (ok) {
          state.hits++; addStreak(1); score(duck ? POINTS.duck : POINTS.curtain);
          if (duck) {
            audio.duckDrop(); state.ducks++;
            for (let i = 0; i < 6; i++) fx.shock(eye.x, eye.z, RAINBOW[i], 1.2 + i * 0.35, 1.3, i * 0.07);
          } else {
            audio.curtain(live); fx.shock(live.x, live.z, ev.side > 0 ? MAGENTA : CYAN, 1.4, 1);
          }
          fx.sparks(x, y, Math.min(z, eye.z - 0.2), 0xffffff, 26, 0.9, 0.024, 1.2, 0.1);
        } else { ev.wob = 1; audio.boing(live, 1); state.jelly++; }
      }
      // hands brushing it make it wobble too (never a penalty)
      for (const side of SIDES) {
        const h = H[side];
        if (!h.seen || h.jellyT > time) continue;
        if (Math.abs(h.p.x - x) < sx / 2 && Math.abs(h.p.y - y) < sy / 2 + 0.03 && Math.abs(h.p.z - z) < 0.08) { ev.wob = Math.max(ev.wob, 0.6); h.jellyT = time + 0.5; audio.boing(h.p, 0.5); }
      }
      ev.wob = Math.max(0, ev.wob - dB * BEAT * 1.4);
      if (e <= 0.01) return;
      // fade as it reaches the face (never a blinding wall), and after it passes
      const near = Math.max(0, Math.min(1, (eye.z - z) / 0.45));
      const k = e * (late > 0 ? Math.max(0, 1 - late / 0.9) : 1) * (0.25 + 0.75 * near);
      const hex = duck ? 0x8a7bff : ev.side > 0 ? MAGENTA : CYAN;
      fx.beam(x, y, z, sx * e, sy * (duck ? 1 : e), 0.06, hex, 0.75 * k, ev.wob, time * 24);
      if (duck && late < 0) for (const dx of [-0.35, 0, 0.35]) fx.chevron(x + dx, y - 0.1 - ((beatNow % 1 + 1) % 1) * 0.03, z, 0.08 * e, 0xffffff, 0.6 * k);
      fx.floorPool(x, z, duck ? 0.9 : 0.6, hex, 0.18 * k);
    }

    // ---- Floor Drop tiles: slide out of the tunnel along the floor to the Hit Line ----
    function tilePos(ev, out) {
      const x = eye.x + (ev.lane ?? 0) * LANE, late = beatNow - ev.t;
      return out.set(x, floorY, late <= 0 ? depthAt(HIT_LINE, -late, gk) : HIT_LINE + late * BEAT * V_NEAR);
    }
    function updateTile(ev) {
      const pad = ev.kind === 'pad', hex = pad ? GOLD : ev.lane < 0 ? RED : GREEN;
      tilePos(ev, _p);
      const late = beatNow - ev.t, w = pad ? 1.05 : 0.46, d = pad ? 0.5 : 0.4;
      if (ev.hit >= 0) {
        // landed: a flash that grows and fades
        const u = (musicT - ev.hit) / 0.45;
        if (u >= 1) { ev.done = true; return; }
        fx.tile(ev.hx, ev.hz, w * (1 + u * 0.6), d * (1 + u * 0.6), 0xffffff, 1.4 * (1 - u));
        fx.shaft(ev.hx, ev.hz, w * (1 + u), (pad ? 2.4 : 1.4) * (1 + u), hex, 0.8 * (1 - u));
        return;
      }
      if (late >= 0 && !ev.resolved) {
        ev.resolved = true;
        // Quest can't see feet, so a step is read from the body: the head moving
        // over to that side within the last beat or so (a lean or a step), or a
        // hop or stomp anywhere (Kas 2026-12-09: one foot on a colour didn't count)
        const leaned = pad ? true : (ev.lane < 0 ? leanPeakL : leanPeakR) > LEAN_IN;
        if (leaned || inLane(live.x, eye.x, pad ? 0 : ev.lane) || stompPeak > STOMP_V * 0.7) {
          const sup = stompPeak > STOMP_V;
          ev.hit = musicT; ev.hx = _p.x; ev.hz = _p.z;
          state.hits++; addStreak(1);
          _p.y = floorY + 0.05;
          if (pad) {
            state.launches++; score(POINTS.pad);
            audio.launch(_p); eq.flashGold();
            // the fountain: sparks straight up past eye level, confetti on top
            fx.sparks(_p.x, floorY + 0.05, _p.z, GOLD, 70, 0.5, 0.03, 1.8, 3.2);
            fx.sparks(_p.x, floorY + 0.05, _p.z, 0xffffff, 30, 0.4, 0.024, 1.4, 2.6);
            fx.confetti(_p.x, eye.y + 0.2, _p.z - 0.2, 90, 0.9);
            for (let i = 0; i < 4; i++) fx.shock(_p.x, _p.z, RAINBOW[i * 2 % RAINBOW.length], 1.2 + i * 0.4, 1.1, i * 0.08);
            tunnel.wave(GOLD);
          } else {
            state.tiles++; score(POINTS.tile + (sup ? POINTS.stomp : 0));
            audio.thump(_p, 1); comet(_p, ev.lane < 0 ? RED : GREEN, false);
            fx.shock(_p.x, _p.z, hex, 1.0, 0.8);
            fx.sparks(_p.x, floorY + 0.05, _p.z, hex, 18, 0.6, 0.022, 1.0, 0.9);
          }
          if (sup) {
            // Super Stomp: a huge ring and a wave racing back into the tunnel
            state.stomps++; audio.stomp(_p); tunnel.wave(hex);
            fx.shock(_p.x, _p.z, 0xffffff, 2.4, 1.2); fx.shock(_p.x, _p.z, hex, 3.2, 1.5, 0.08);
            fx.sparks(_p.x, floorY + 0.05, _p.z, hex, 30, 1.4, 0.026, 1.2, 0.6);
          }
          for (const side of SIDES) H[side].buzz?.(0.6, 50);
          return;
        }
        if (state.phase === 'play' && !pad) miss();
      }
      if (late > 1.5) { ev.done = true; return; }
      const e = emerge(_p.z), fade = late > 0 ? Math.max(0, 1 - late / 1.5) * 0.5 : 1;
      if (e <= 0.01) return;
      const ph = ((beatNow % 1) + 1) % 1, pulse = 1 + 0.25 * Math.max(0, 1 - ph * 4);
      const near = Math.max(0, Math.min(1, 1 - (ev.t - beatNow) / 2));
      fx.tile(_p.x, _p.z, w * e, d * e, hex, (1.1 + 0.7 * near) * pulse * fade);
      fx.tile(_p.x, _p.z, w * 0.55 * e, d * 0.55 * e, 0xffffff, (0.35 + 0.4 * near) * pulse * fade);   // a hot centre
      fx.shaft(_p.x, _p.z, w * 0.9 * e, (pad ? 1.9 : 1.3) * e, hex, (0.5 + 0.5 * near) * fade);
      fx.floorPool(_p.x, _p.z, w * 1.6, hex, 0.5 * fade);
    }

    // ---- round flow ----
    function startSong(atBeat) {
      // each round plays the next track; the beat clock restarts with its tempo
      const tr = TRACKS[trackIdx % TRACKS.length];
      setBpm(tr.bpm); audio.setTrack(trackIdx); audio.restart(); state.track = tr.name;
      musicT = 0; beatNow = 0; prevBeat = 0; atBeat = 0; riserAt = -1;
      song = buildSong(atBeat);
      for (const ev of song.events) { ev.slot = -1; ev.cutB = -1e9; ev.grey = 0; ev.missT = -1; ev.rideAcc = 0; ev.glow = 0; ev.hit = -1; ev.touchL = -9; ev.touchR = -9; ev.low = 9; ev.lean = 9; ev.resolved = false; ev.wob = 0; }
      songStart = atBeat; first = 0; secIdx = -1; state.section = 'idle'; audio.setSection('idle');
      state.phase = 'play'; state.score = 0; state.streak = 0; state.flow = 0; state.newBest = false; state.overT = 0;
      state.hits = 0; state.misses = 0; state.rideBeats = 0; state.ducks = 0; state.jelly = 0; state.claps = 0;
      setFlow();
    }
    function endSong() {
      state.phase = 'over'; state.overT = 0;
      state.newBest = saveHigh(storage(), state.score);
      state.best = Math.max(state.best, readHigh(storage()), state.newBest ? state.score : 0);
      audio.setSection('idle'); audio.finale(state.newBest);
      for (const side of SIDES) if (H[side].riding) { H[side].riding = null; audio.ride(side, false); }
      fireworks = state.newBest ? 7 : 4; fireT = 0.2;
      again.on = false;
    }
    let fireworks = 0, fireT = 0;
    function updateAgain(dt) {
      // the play-again ball: hovers in front of the player, clap it to dance again
      clapPos(again.pos);
      again.t += dt;
      again.pos.y += Math.sin(time * 2.2) * 0.025;
      const e = Math.min(1, again.t * 1.5);
      clapMesh.visible = true; clapMesh.position.copy(again.pos); clapMesh.scale.setScalar(CLAP_R * e); clapMesh.rotation.y += 0.015;
      clapMat.emissiveIntensity = 0.6 + 0.3 * Math.sin(time * 4);
      fx.glow(again.pos.x, again.pos.y, again.pos.z, CLAP_R * 6, GOLD, 0.6);
      fx.ring(again.pos.x, again.pos.y, again.pos.z, CLAP_R * (2.6 + 0.4 * Math.sin(time * 4)), GOLD, 0.7);
      if (e >= 1 && clapTest(again, again.pos)) {
        clapMesh.visible = false; again.on = false; detonate(again.pos);
        trackIdx++; startSong(0);
      }
    }

    // ---- the frame ----
    function update(dt, t, touches = [], hands = []) {
      if (disposed) return;
      dt = Math.min(dt, 0.05);
      time += dt;
      syncFrame(); readHead(); readHands(dt, touches, hands);
      // calibrated upright eye: hold it still while a beam or curtain is coming
      let freezeX = false, hold = false;
      for (let i = first; i < song.events.length; i++) {
        const ev = song.events[i]; if (ev.t > beatNow + 6) break;
        if (ev.done || (ev.kind !== 'duck' && ev.kind !== 'curtain' && ev.kind !== 'tile' && ev.kind !== 'pad')) continue;
        if (ev.t > beatNow - 1.5) { freezeX = true; if (ev.kind === 'duck' && ev.t < beatNow + 3) hold = true; }
      }
      stepCalib(calib, dt, live, { freezeX, hold, min: floorY + 0.75, max: floorY + 2.0 });
      eye.set(calib.x, calib.base, Math.max(0.6, calib.z));
      fx.setEye(live);
      // the beat clock, held on the audio clock
      musicT = audio.clock(musicT + dt);
      prevBeat = beatNow; beatNow = musicT / BEAT;
      const dB = Math.max(0, Math.min(0.2, beatNow - prevBeat));
      audio.pump(musicT);
      gk = glideFor(eye.z - 0.5);
      // head bounce (Super Stomp): vertical speed and a peak that fades over ~0.35 s
      if (headSeen && dt > 0) headVy += ((live.y - lastHead.y) / dt - headVy) * Math.min(1, dt * 20);
      lastHead.copy(live); headSeen = true;
      stompPeak = Math.max(Math.abs(headVy), stompPeak * Math.exp(-dt / 0.35));
      const hdx = live.x - eye.x, leanFade = Math.exp(-dt / 0.9);
      leanPeakL = Math.max(-hdx, leanPeakL * leanFade); leanPeakR = Math.max(hdx, leanPeakR * leanFade);

      // song sections
      if (state.phase === 'play') {
        while (secIdx + 1 < song.sections.length && beatNow >= song.sections[secIdx + 1].beat) {
          secIdx++; state.section = song.sections[secIdx].name; audio.setSection(state.section);
          if (state.section === 'drop' || state.section === 'peak' || state.section === 'floor') {
            audio.drop(); eq.flashGold(); fx.shock(eye.x, Math.min(HIT_LINE, eye.z - 0.3), state.section === 'floor' ? 0xffffff : GOLD, 2.2, 1.4);
          }
        }
        // a riser in the bar before the Drop, the Peak and each Floor Drop
        const nx = song.sections[secIdx + 1];
        if (nx && (nx.name === 'drop' || nx.name === 'peak' || nx.name === 'floor') && beatNow >= nx.beat - 4 && riserAt !== nx.beat) { riserAt = nx.beat; audio.riser(4, nx.name); if (nx.name === 'floor') audio.dive(); }
        state.progress = Math.max(0, Math.min(1, (beatNow - songStart) / (song.end - songStart)));
        if (beatNow >= song.end + 1) endSong();
      } else {
        state.overT += dt;
        fireT -= dt;
        if (fireworks > 0 && fireT <= 0) {
          fireworks--; fireT = 0.45;
          const fx0 = eye.x + (Math.random() - 0.5) * 1.6, fy0 = eye.y + 0.3 + Math.random() * 0.5, fz0 = eye.z - 0.8 - Math.random() * 0.6;
          fx.sparks(fx0, fy0, fz0, RAINBOW[Math.floor(Math.random() * RAINBOW.length)], 40, 1.3, 0.028, 1.6, 0.1);
          fx.confetti(fx0, fy0, fz0, 40, 1.2);
        }
        if (state.overT > BEAT * 8 && !again.on) { again.on = true; again.t = 0; again.touchL = again.touchR = -9; }
      }

      // ---- the toys ----
      railActive.left = railActive.right = false;
      fx.begin(); rails.begin(Math.max(0, 1 - (((beatNow % 1) + 1) % 1) * 3));
      for (const side of SIDES) H[side].aimK = 0;
      clapMesh.visible = false;
      for (const side of SIDES) { const h = H[side]; if (h.riding?.done) { h.riding = null; audio.ride(side, false); } }
      const evs = song.events;
      while (first < evs.length && evs[first].done) first++;
      for (let i = first; i < evs.length; i++) {
        const ev = evs[i];
        if (ev.t > beatNow + 10) break;
        if (ev.done) continue;
        if (ev.kind === 'rail') updateRail(ev, dB);
        else if (ev.kind === 'drum') updateDrum(ev);
        else if (ev.kind === 'clap') updateClap(ev);
        else if (ev.kind === 'tile' || ev.kind === 'pad') updateTile(ev);
        else updateBeam(ev, dB);
      }
      if (again.on) updateAgain(dt);
      for (const side of SIDES) audio.railOn(side, state.phase === 'play' && railActive[side]);
      // a hand that left its rail lets the lead fall quiet
      for (const side of SIDES) {
        const h = H[side];
        if (h.riding && (!h.seen || beatNow > h.riding.t1 + 0.1)) { h.riding = null; audio.ride(side, false); }
        if (!h.riding) h.rideK = Math.max(0, h.rideK - dt * 4);
      }

      // ---- hands: neon cuffs, silk ribbons, sparks, floor light ----
      for (const side of SIDES) {
        const h = H[side]; if (!h.seen) continue;
        const hex = HAND_HEX[side];
        const riding = !!h.riding, rh = riding ? RAIL_HEX[h.riding.hand] : hex;
        ribbons[side].push(h.p.x, h.p.y, h.p.z, h.speed, live, dt, riding || h.rideK > 0 ? h.ridePt : null, rh, h.rideK);
        h.flash = Math.max(0, h.flash - dt * 4);
        // no ball in the hand (Kas 2026-12-09): the hand glow and the ribbon are the light; controllers keep a small one
        if (!handGlow.active) fx.orb(h.p.x, h.p.y, h.p.z, 0.016 * (1 + state.flow * 0.08), hex, 1);
        if (!handGlow.active) fx.glow(h.p.x, h.p.y, h.p.z, 0.12 + state.flow * 0.03 + (riding ? 0.08 : 0), hex, 0.55);
        fx.floorPool(h.p.x, h.p.z, 0.3 + state.flow * 0.06, riding ? rh : hex, 0.12 + (riding ? 0.25 : 0) + state.flow * 0.03);
        // lock-on: a target ring on a near rail, a flash on lock, a collar while riding
        if (h.aimK > 0) {
          fx.ring(h.aimPt.x, h.aimPt.y, h.aimPt.z, 0.05 + 0.06 * (1 - h.aimK), h.aimHex, 0.25 + 0.6 * h.aimK);
          fx.glow(h.aimPt.x, h.aimPt.y, h.aimPt.z, 0.06, h.aimHex, 0.3 * h.aimK);
        }
        if (riding) {
          const kick = Math.max(0, 1 - (((beatNow % 1) + 1) % 1) * 3);
          fx.ring(h.ridePt.x, h.ridePt.y, h.ridePt.z, 0.075 * (1 + 0.2 * kick), rh, 0.9);
          fx.orb(h.ridePt.x, h.ridePt.y, h.ridePt.z, 0.026, 0xffffff, 1);
          fx.glow(h.ridePt.x, h.ridePt.y, h.ridePt.z, 0.22 + 0.08 * kick, rh, 0.8);
        }
        if (h.lockT > 0) {
          h.lockT = Math.max(0, h.lockT - dt);
          const k = h.lockT / 0.35;
          fx.ring(h.ridePt.x, h.ridePt.y, h.ridePt.z, 0.07 + (1 - k) * 0.22, 0xffffff, k);
        }
        // flow 2+: the ribbons shed sparks that drift to the floor
        if (state.flow >= 2) {
          h.sparkT -= dt * Math.min(3, 0.5 + h.speed) * (state.flow - 1);
          if (h.sparkT <= 0) { h.sparkT = 0.05; fx.sparks(h.p.x, h.p.y, h.p.z, state.flow >= 3 ? RAINBOW[Math.floor(time * 7) % RAINBOW.length] : hex, 1, 0.15, 0.016, 2.2, -0.05); }
        }
      }

      // Floor Drop coming: arrows slide down the wall (look down!) for the last bars before it
      {
        const nf = song.sections[secIdx + 1];
        if (state.phase === 'play' && nf?.name === 'floor' && beatNow > nf.beat - 6 && beatNow < nf.beat + 1) {
          const k = Math.min(1, (beatNow - (nf.beat - 6)) / 1.5) * Math.min(1, (nf.beat + 1 - beatNow) / 1.5);
          for (let i = 0; i < 3; i++) {
            const ph = ((beatNow * 0.75 + i / 3) % 1 + 1) % 1;
            fx.chevron(eye.x, eye.y - 0.15 - ph * 0.55, 0.06, 0.16, i === 0 ? 0xffffff : CYAN, k * (1 - ph) * 0.95);
          }
        }
      }
      // Floor Drops: a light under you in the colour of the side you're on, so you see where you stand
      if (floorK > 0.05) {
        const side = live.x - eye.x < -LEAN_IN * 0.7 ? -1 : live.x - eye.x > LEAN_IN * 0.7 ? 1 : 0;
        const mhex = side < 0 ? RED : side > 0 ? GREEN : 0xffffff;
        fx.floorPool(live.x, live.z, 0.42, mhex, 0.9 * floorK);
        fx.tile(live.x, live.z, 0.2, 0.2, mhex, 0.5 * floorK);
      }
      // your hands glow as the riders: hand colour, the rail's while riding, a flash on every hit
      for (const side of SIDES) {
        const h = H[side], L = glowLook[side];
        L.hex = h.riding ? RAIL_HEX[h.riding.hand] : HAND_HEX[side];
        L.k = h.seen ? 0.8 + state.flow * 0.08 + (h.riding ? 0.45 : 0) + h.flash * 0.9 : 0;
      }
      handGlow.update(glowLook);
      updateComets(dt);

      // ---- wall and effects ----
      rails.end(); fx.update(dt); fx.end();
      const kick = Math.max(0, 1 - (((beatNow % 1) + 1) % 1) * 2.5);   // the beat clock follows the audio clock
      const ringX = eye.x, ringY = eye.y - 0.22;
      eq.update(dt, ringX, ringY, kick, (H.left.riding || H.right.riding) ? 1 : 0.15, state.flow, time);
      // the tunnel: lights in the flow colour, lanes lit up during Floor Drops
      let toFloor = 0;
      const nx = song.sections[secIdx + 1];
      if (state.phase === 'play' && (state.section === 'floor' || (nx?.name === 'floor' && beatNow > nx.beat - 6))) toFloor = 1;
      floorK += (toFloor - floorK) * Math.min(1, dt * 2);
      const flowHex = state.flow >= 4 ? RAINBOW[Math.floor(beatNow) % RAINBOW.length] : FLOW_HEX[state.flow];
      tunnel.update(dt, floorY, beatNow, kick, eye.x, floorK, flowHex, ringX, ringY);
      free.updateWorldMatrix(true, false); win.update(live, free.matrixWorld);
      hud.draw(state);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      audio.dispose(); handGlow.dispose();
      rails.dispose(); ribbons.left.dispose(); ribbons.right.dispose(); fx.dispose(); eq.dispose(); hud.dispose();
      tunnel.dispose(); win.dispose(); eqGroup.removeFromParent();
      clapMesh.removeFromParent(); clapGeo.dispose(); clapMat.dispose();
      free.removeFromParent();
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
    }

    startSong(0);
    const api = {
      update, dispose, state, eye, live, free, group,
      get disposed() { return disposed; },
      get beat() { return beatNow; },
      get song() { return song; },
      // dev/test hooks (emulator checks): pin a hand or the head ({x,y,z} wall coords, or null)
      hand(side, p) { H[side].override = p ? new Vector3(p.x, p.y, p.z) : null; },
      head(p) { headOverride = p ? { ...p } : null; },
      // jump the song to beat b (earlier events are dropped quietly)
      skipTo(b) { musicT = b * BEAT; beatNow = b; audio.seek(musicT); for (const ev of song.events) if ((ev.t1 ?? ev.t) < b - 1) { ev.done = true; if (ev.slot >= 0) { slotUsed[ev.slot] = 0; ev.slot = -1; } } },
      // where a live event is now (for scripted hands)
      railPoint(id, b = beatNow) { const ev = song.events.find(e => e.id === id); return ev ? railPoint(ev, b, new Vector3()) : null; },
      drumPoint(id) { const ev = song.events.find(e => e.id === id); return ev ? drumPos(ev, new Vector3()) : null; },
      clapPoint() { return clapPos(new Vector3()); },
      tilePoint(id) { const ev = song.events.find(e => e.id === id); return ev ? tilePos(ev, new Vector3()) : null; },
      get handsGlow() { return handGlow.active; },
      get lean() { return [leanPeakL, leanPeakR, live.x - eye.x, eye.x]; },
      get musicOn() { return audio.ready(); },
      get floorK() { return floorK; },
      get track() { return audio.track?.name ?? null; },
      endSong() { songStart = Math.min(songStart, beatNow - 1); song.end = beatNow - 1; },
      againOn: () => again.on,
      counts: () => ({ rails: slotUsed.reduce((a, b) => a + b, 0), ...fx.counts() }),
    };
    if (import.meta.env?.DEV) window.__beatflow = api;
    return api;
  },
};

// distance from point (x,y,z) to the segment a-b (Vector3s)
function segDist(a, b, x, y, z) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const l2 = abx * abx + aby * aby + abz * abz;
  let u = l2 > 1e-12 ? ((x - a.x) * abx + (y - a.y) * aby + (z - a.z) * abz) / l2 : 0;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  const dx = a.x + abx * u - x, dy = a.y + aby * u - y, dz = a.z + abz * u - z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
