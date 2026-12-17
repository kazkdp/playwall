// Beat Flow (Kas, 2026-12-08): a tactile ribbon-riding dance game on an open
// Cosmic Aurora Concert Stage. A nonstop synth-pop groove plays as four musical
// toys stream out of the distant Sound Halo towards you in hand-made 4-bar dance
// phrases:
//   melody rails (cyan = left hand, magenta = right): studded with glowing
//     faceted Beat-Pearls every half-beat; riding pulls the rail elastically into
//     your palm, ignites a harmonic light-string wave, and pops each Beat-Pearl
//     into bouncing 3D crystal shards, rail-aligned burst rings, mirror-stage
//     ripples, and surging ribbon pulses;
//   taiko drum orbs at the waist: slap down through them for directional crystal
//     shatters and mirror-floor flashes;
//   the gold clap drop at a phrase's climax: clap both hands into its spinning
//     ringed orb for a golden confetti + shard explosion;
//   Neon Glass Pose Gates: floor-anchored hollow silhouette cutouts (Victory Y,
//     Airplane T-Pose, Superhero Squat, Disco Leans) auto-scaled to standing eye
//     height; Head Halo and L/R rings ignite gold early, then shatter on a deep
//     bass-drum smack (or flash coral-red with a hollow bump on a miss).
//   Floor Drops: dark-backed Cyan Left / Magenta Right step arrows and knee-high
//     Jump Hurdles sliding to the player-anchored Hit Line, capped by a gold
//     Launch Hurdle.
// Every toy auto-scales to the player's standing height and arm span, opens with
// a 3-2-1-DANCE musical count-in, tracks a generous refillable Energy Bar with a
// fail wind-down, awards 1-3 animated 3D beveled Golden Star Gems on completion,
// and floats four Fresnel crystal Song-Picker orbs with 3D sculpted emblems
// (Neon Bounce, Starlight Strings, Rainbow Bells, Groove Floor), an animated
// Fresnel ghost hand tap cue, and a frameless HUD between rounds.
// Performance: zero per-frame heap allocations, no transmission, no shadow maps,
// no post-processing, no Havok physics; all additive glows use GLOW blending
// from clip.js so Quest passthrough stays crisp.
import {
  Group, Mesh, SphereGeometry, TorusGeometry, MeshBasicMaterial,
  Vector2, Vector3, Quaternion, Matrix4, Ray, Raycaster,
} from '@iwsdk/core';
import { RAINBOW } from '../kit.js';
import { GLOW } from './clip.js';
import {
  BEAT, CLAP_DROP, DRUM_R, CLAP_R, CHIME_R, SWIPE_R, STRETCH_R, SPAWN_Z, POINTS, V_NEAR, HIT_LINE, LANE, STOMP_V,
  laneX, railY, targetY, railAt, hitZ, glideFor, depthAt, orbDepthAt, aheadFor, emerge, createCalib, stepCalib, inLane, setBpm,
  floorHitZ, jumpCleared, swipeDirVec, swipeAligned, stretchProgress,
  flowLevel, multFor, missStreak, clapHit, readTrackRecords, saveTrackRecord,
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
import { createPoseGates, REF_EYE_H, bodyScale } from './poses.js';
import { createPopups } from './popups.js';
import { createSongSelect, createFinishStars } from './song-select.js';
import { createDanceToys } from './toys.js';
import { createStudioMaterials } from './studio-mats.js';

const CYAN = 0x00f0ff, MAGENTA = 0xff2bd6, GOLD = 0xffc830;
const HAND_HEX = { left: CYAN, right: MAGENTA };
const RAIL_HEX = { L: CYAN, R: MAGENTA };
const SIDES = ['left', 'right'];
const COUNT_KEYS = ['3', '2', '1', 'dance'];
const DUCK_POSES = ['victory', 'squat', 'tpose'];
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

    // ---- wall & open cosmic aurora stage ----
    const hud = createHud(PW, PH); group.add(hud.mesh);
    const handGlow = createHandGlow(world);
    const win = createWindow(PW, PH); free.add(win.mask);
    const tunnel = createTunnel(free, win, PW);
    const eqGroup = new Group(); eqGroup.position.z = tunnel.launchZ; free.add(eqGroup);
    const eq = createEqualizer(eqGroup, 0.8, win.inWorld);

    // ---- room ----
    const clip = m => win.windowClip(m);
    const studio = createStudioMaterials(win, clip);
    const rails = createRails(free, clip);
    const poseGates = createPoseGates(free, win, studio);
    const popups = createPopups(free, clip);
    const songOrbs = createSongSelect(free, win, TRACKS, studio);
    const finishStars = createFinishStars(free, clip, studio);
    const toys = createDanceToys(free, win, studio);
    const ribbons = { left: createRibbon(free, CYAN), right: createRibbon(free, MAGENTA) };
    const fx = createFx({ free, floor: () => floorY, clip });
    const audio = createBeatAudio({ parent: free, listener });

    // Gold Clap Drop ("The Power Circle"): Radiant Liquid-Gold Beat Orb + ONE single slender glowing gold halo ring
    const clapMesh = new Group(); clapMesh.visible = false; free.add(clapMesh);
    const clapGeo = new SphereGeometry(1, 34, 24);
    const clapMat = studio.createLiquidJewel(0xffd23f, 0xfff5b8);
    const clapShell = new Mesh(clapGeo, clapMat); clapShell.renderOrder = 7;
    const clapRingGeo = new TorusGeometry(1.26, 0.032, 12, 48);
    const clapRingMat = clip(new MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.82, ...GLOW, depthWrite: false, toneMapped: false }));
    const clapRing = new Mesh(clapRingGeo, clapRingMat);
    clapRing.renderOrder = 7;
    clapMesh.add(clapShell, clapRing);

    // ---- state ----
    let records = readTrackRecords(storage(), TRACKS.length);
    songOrbs.setRecords(records);
    const state = {
      phase: 'select', score: 0, streak: 0, best: records[0]?.best ?? 0, flow: 0, newBest: false, progress: 0,
      section: 'idle', hits: 0, misses: 0, rideBeats: 0, ducks: 0, claps: 0, swipes: 0, stretches: 0, chimes: 0, overT: 0,
      tiles: 0, stomps: 0, jumps: 0, launches: 0, track: TRACKS[0].name, instrument: TRACKS[0].instrument,
      energy: 85, energyFlash: 0, lowPulse: 0, stars: 0,
    };
    const COUNT_DELAY = 0.35; // brief breath before '3' so the stage & Song Orb burst settle
    let countT = -COUNT_DELAY, countStep = -1;
    let trackIdx = 0, floorK = 0, riserAt = -1;
    let headVy = 0, stompPeak = 0, jumpVelPeak = 0, jumpLiftPeak = 0, hitDepth = HIT_LINE;
    let leanPeakL = 0, leanPeakR = 0;
    const LEAN_IN = 0.03;
    const lastHead = new Vector3(); let headSeen = false;
    let musicT = 0, beatNow = 0, prevBeat = 0, time = 0, disposed = false;
    let song = buildSong(0, 0), songStart = 0, first = 0, secIdx = -1;
    const slotUsed = new Uint8Array(SLOTS);
    const _orbRes = { picked: -1, hovered: -1, pos: null };
    const reachScale = () => Math.max(0.70, Math.min(1.16, bodyScale(eye.y, floorY)));

    // ---- hands ----
    const v3 = () => new Vector3();
    const mkHand = side => ({
      side, seen: false, p: v3(), prev: v3(), tip: v3(), tprev: v3(), vel: v3(), speed: 0, hasTip: false,
      flash: 0, popK: 0, riding: null, rideK: 0, ridePt: v3(), rideTan: new Vector3(0, 0, 1),
      lockT: 0, offT: 0, aimK: 0, aimPt: v3(), aimHex: 0, buzz: null, sparkT: 0, override: null,
    });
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
        if (!was || h.p.distanceTo(h.prev) > 0.45) { h.prev.copy(h.p); h.tprev.copy(h.tip); }
        h.vel.subVectors(h.p, h.prev).multiplyScalar(dt > 0 ? 1 / dt : 0);
        const sp = h.vel.length();
        h.speed += (sp - h.speed) * Math.min(1, dt * 16);
        h.seen = true;
      }
    }
    function sweepDist(h, x, y, z) {
      let d = segDist(h.prev, h.p, x, y, z);
      if (h.hasTip) d = Math.min(d, segDist(h.tprev, h.tip, x, y, z));
      return d;
    }

    // ---- scoring & generous refillable Energy Bar ----
    function addEnergy(delta) {
      if (state.phase !== 'play') return;
      if (delta < 0 && beatNow < 10) return; // warmup grace during count-in + opening beats
      state.energy = Math.max(0, Math.min(100, state.energy + delta));
      if (delta < 0) state.energyFlash = 1;
      if (state.energy <= 0) failSong();
    }
    function addStreak(n) {
      const before = state.flow;
      state.streak += n; state.flow = flowLevel(state.streak);
      if (state.flow > before) flowUp();
    }
    function miss(drain = 10) {
      state.misses++;
      const before = state.flow;
      state.streak = missStreak(state.streak); state.flow = flowLevel(state.streak);
      if (state.flow !== before) setFlow();
      addEnergy(-drain);
    }
    function score(points) { if (state.phase === 'play') state.score += points * multFor(state.streak); }
    function setFlow() { ribbons.left.setFlow(state.flow); ribbons.right.setFlow(state.flow); audio.setFlow(state.flow); }
    function flowUp() {
      setFlow(); audio.flowUp(state.flow);
      const col = RAINBOW[state.flow * 2 % RAINBOW.length];
      for (const side of SIDES) {
        const h = H[side];
        if (h.seen) {
          fx.sparks(h.p.x, h.p.y, h.p.z, col, 24, 0.7, 0.022, 1.2, 0.2);
          fx.burstRing(h.p.x, h.p.y, h.p.z, 0, 0, 0, 0.04, 0.28, col, 0.4);
        }
      }
      fx.shock(eye.x, eye.z, col, 1.6, 1.1);
      tunnel.ripple(col, 1.0);
      eq.flashGold();
      popups.spawn('flowUp', eye.x, eye.y + 0.14, eye.z - 0.78, 0.44, 0.8, 0.18);
    }

    // ---- scratch (nothing below allocates per frame) ----
    const pts = new Float32Array(SAMPLES * 3), railBeats = new Float32Array(SAMPLES), _rp = { x: 0, y: 0 };
    const _p = v3(), _q = v3(), _tan = v3(), _dir = v3(), _to = v3();
    const _pH = v3(), _pL = v3(), _pR = v3(), _pLocks = { head: 0, left: 0, right: 0, ready: 0 };
    function railPoint(ev, b, out) {
      railAt(ev.pts, b - ev.origin, _rp);
      const rs = reachScale();
      const x = eye.x + (laneX(eye.x, _rp.x) - eye.x) * rs;
      const y = eye.y + (railY(eye.y, _rp.y) - eye.y) * rs;
      const hz = eye.z + (hitZ(eye, x, y) - eye.z) * (0.82 + 0.18 * rs);
      return out.set(x, y, depthAt(hz, b - beatNow, gk));
    }
    let gk = 0.3;

    // ---- the four toys (generous kid-friendly catch zones & wobble grace) ----
    const RAIL_IN = 0.44, RAIL_TAIL = () => RAIL_IN / (V_NEAR * BEAT);
    const LOCK_R = 0.21, LOCK_KEEP = 0.10, LOCK_GRACE = 0.24, AIM_R = 0.52;
    let nearB = 0;
    // Nearest point AND local unit tangent of the drawn rail (pts, n samples) to p
    function nearestOnRail(p, n, out, tanOut) {
      let best = 1e9, bestJ = 0;
      for (let j = 0; j < n - 1; j++) {
        const a = j * 3, b = a + 3;
        const ax = pts[a], ay = pts[a + 1], az = pts[a + 2];
        const ux = pts[b] - ax, uy = pts[b + 1] - ay, uz = pts[b + 2] - az;
        const L = ux * ux + uy * uy + uz * uz;
        let t = L > 1e-9 ? ((p.x - ax) * ux + (p.y - ay) * uy + (p.z - az) * uz) / L : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const x = ax + ux * t, y = ay + uy * t, z = az + uz * t;
        const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
        if (d < best) { best = d; bestJ = j; out.set(x, y, z); nearB = railBeats[j] + (railBeats[j + 1] - railBeats[j]) * t; }
      }
      if (tanOut) {
        const a = bestJ * 3, b = Math.min(n - 1, bestJ + 1) * 3;
        tanOut.set(pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]);
        if (tanOut.lengthSq() < 1e-10) tanOut.set(0, 0, -1); else tanOut.normalize();
      }
      return Math.sqrt(best);
    }

    // Interpolate a point & tangent directly from the already-sampled (and possibly pulled) pts array
    function samplePts(u, outPos, outTan) {
      const f = Math.max(0, Math.min(1, u)) * (SAMPLES - 1);
      const i0 = Math.min(SAMPLES - 2, Math.floor(f));
      const i1 = i0 + 1;
      const t = f - i0;
      const a = i0 * 3, b = i1 * 3;
      outPos.set(
        pts[a] + (pts[b] - pts[a]) * t,
        pts[a + 1] + (pts[b + 1] - pts[a + 1]) * t,
        pts[a + 2] + (pts[b + 2] - pts[a + 2]) * t,
      );
      if (outTan) {
        outTan.set(pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]);
        if (outTan.lengthSq() < 1e-10) outTan.set(0, 0, -1); else outTan.normalize();
      }
    }

    function updateRail(ev, dB) {
      const hex = RAIL_HEX[ev.hand];
      const tail = RAIL_TAIL();
      // Scored once its last beat has passed: a crisp Tail-Whip Finisher if well ridden!
      if (!ev.scored && beatNow > ev.t1 + 0.15) {
        ev.scored = true;
        const len = ev.t1 - ev.t0;
        if (ev.rideAcc >= len * 0.42) {
          railPoint(ev, ev.t1, _p);
          const riderSide = ev.hand === 'L' ? 'left' : 'right';
          const rh = H[riderSide];
          const finP = rh.seen ? rh.ridePt : _p;
          fx.shards(finP.x, finP.y, finP.z, hex, 18, 1.45, 0.023, 1.25, rh.rideTan, 0.35);
          fx.sparks(finP.x, finP.y, finP.z, hex, 28, 0.9, 0.024, 1.3, 0.25);
          fx.sparks(finP.x, finP.y, finP.z, 0xffffff, 12, 0.7, 0.02, 0.7, 0.15);
          fx.burstRing(finP.x, finP.y, finP.z, rh.rideTan.x, rh.rideTan.y, rh.rideTan.z, 0.04, 0.34, 0xffffff, 0.42);
          fx.burstRing(finP.x, finP.y, finP.z, rh.rideTan.x, rh.rideTan.y, rh.rideTan.z, 0.02, 0.24, hex, 0.32);
          fx.shock(finP.x, finP.z, hex, 1.15, 0.85);
          tunnel.flash(finP.x, finP.y, finP.z, hex, 2.0);
          tunnel.ripple(hex, 1.1);
          eq.pulse(hex, 1.1);
          comet(finP, hex, true);
          rh.popK = 1; rh.flash = 1;
          rh.buzz?.(0.65, 45);
          state.hits++; addEnergy(6);
          popups.spawn('perfect', finP.x, finP.y + 0.14, finP.z, 0.36, 0.68, 0.18);
        } else if (state.phase === 'play') miss(10);
      }
      if (beatNow > ev.t1 + tail) {
        if (ev.slot >= 0) { slotUsed[ev.slot] = 0; ev.slot = -1; }
        ev.done = true; return;
      }
      const ahead = aheadFor(hitZ(eye, eye.x, eye.y - 0.2), SPAWN_Z + 0.02, gk);
      const b0 = Math.max(ev.t0, beatNow - tail, ev.cutB ?? -1e9), b1 = Math.min(ev.t1, beatNow + ahead);
      if (b1 <= b0 + 0.02) return;
      if (ev.slot < 0) { const s = slotUsed.indexOf(0); if (s < 0) return; slotUsed[s] = 1; ev.slot = s; }

      // 1. Sample raw curve points (front j=0 nearest player -> j=SAMPLES-1 far stage)
      for (let j = 0; j < SAMPLES; j++) {
        const b = b0 + (b1 - b0) * j / (SAMPLES - 1);
        railPoint(ev, b, _p);
        pts[j * 3] = _p.x; pts[j * 3 + 1] = _p.y; pts[j * 3 + 2] = _p.z; railBeats[j] = b;
      }

      // 2. Hand lock, riding, Beat-Pearl popping, and aim-lock detection against true curve
      let rider = null;
      if (beatNow >= ev.t0 - 0.6 && beatNow <= ev.t1 + 0.1) {
        for (const side of SIDES) {
          const h = H[side];
          if (!h.seen || (ev.hand === 'L' && side !== 'left') || (ev.hand === 'R' && side !== 'right')) continue;
          if (h.riding && h.riding !== ev) continue;
          const d = nearestOnRail(h.p, SAMPLES, _p, _tan);
          const mine = h.riding === ev;
          if (d < LOCK_R + (mine ? LOCK_KEEP : 0)) {
            if (!mine) {
              h.riding = ev; h.lockT = 0.35; h.flash = 0.85; h.popK = 0.9; ev.popPulse = 0.9;
              h.rideTan.copy(_tan);
              audio.ride(side, true, h.p, 1); audio.lock?.(side, h.p);
              h.buzz?.(0.7, 50);
              fx.shards(_p.x, _p.y, _p.z, hex, 10, 1.15, 0.019, 0.95, _tan, 0.45);
              fx.sparks(_p.x, _p.y, _p.z, 0xffffff, 14, 0.9, 0.02, 0.55, 0.12);
              fx.burstRing(_p.x, _p.y, _p.z, _tan.x, _tan.y, _tan.z, 0.03, 0.22, 0xffffff, 0.32);
              tunnel.flash(_p.x, _p.y, _p.z, hex, 1.5);
              tunnel.ripple(hex, 0.65);
              eq.pulse(hex, 0.65);
            }
            h.offT = 0; h.aimK = 0;
            ev.cutB = Math.max(ev.cutB ?? -1e9, nearB - 0.04);
            h.ridePt.lerp(_p, mine ? 0.65 : 1);
            h.rideTan.lerp(_tan, 0.45).normalize();
            h.rideK = Math.min(1, h.rideK + dB * 6);
            if (!rider) rider = h;
          } else if (mine) {
            h.offT += dB * BEAT;
            if (h.offT > LOCK_GRACE) { h.riding = null; audio.ride(side, false); }
            else if (!rider) rider = h;
          } else if (!h.riding && d < AIM_R && beatNow >= ev.t0 - 0.6) {
            const k = 1 - d / AIM_R;
            if (k > h.aimK) { h.aimK = k; h.aimPt.copy(_p); h.aimHex = hex; }
          }
        }
        if (beatNow >= ev.t0 + 0.25 && beatNow <= ev.t1) ev.grey = rider ? Math.max(0, ev.grey - dB * 4) : Math.min(1, ev.grey + dB * 1.5);

        if (rider && beatNow >= ev.t0 - 0.1 && beatNow <= ev.t1) {
          ev.glow = 1;
          const halfBefore = Math.floor(ev.rideAcc * 2), beatBefore = Math.floor(ev.rideAcc);
          ev.rideAcc += dB; state.rideBeats += dB;
          if (Math.floor(ev.rideAcc * 2) > halfBefore) { score(POINTS.ride); addEnergy(2.2); }
          if (Math.floor(ev.rideAcc) > beatBefore) addStreak(1);
          audio.ride(rider.side, true, rider.ridePt, 1);

          // Expire pearls that already passed behind you so catching a rail mid-way never stacks bursts
          if (ev.nextPearl < beatNow - 0.55) ev.nextPearl = Math.ceil((beatNow - 0.55) * 2) / 2;
          // Pop Beat-Pearls cleanly every half-beat as they arrive at your hand!
          const handB = Math.max(nearB, ev.cutB);
          while (ev.nextPearl <= ev.t1 + 0.01 && handB >= ev.nextPearl - 0.08) {
            const whole = Math.abs(ev.nextPearl - Math.round(ev.nextPearl)) < 0.05;
            ev.nextPearl += 0.5;
            ev.pearlHits++;
            ev.popPulse = 1;
            rider.popK = Math.max(rider.popK, whole ? 1.0 : 0.72);
            rider.flash = Math.max(rider.flash, whole ? 0.95 : 0.65);
            const hasVel = rider.vel.lengthSq() > 0.04;
            if (hasVel) _dir.copy(rider.vel).normalize(); else _dir.copy(rider.rideTan);
            fx.shards(
              rider.ridePt.x, rider.ridePt.y, rider.ridePt.z, hex,
              whole ? 11 : 6, whole ? 1.35 : 0.95, whole ? 0.021 : 0.015, 1.05, _dir, 0.55,
            );
            fx.sparks(
              rider.ridePt.x, rider.ridePt.y, rider.ridePt.z,
              whole ? 0xffffff : hex, whole ? 12 : 6, 0.85, 0.019, 0.55, 0.12, _dir, 0.45,
            );
            fx.burstRing(
              rider.ridePt.x, rider.ridePt.y, rider.ridePt.z,
              rider.rideTan.x, rider.rideTan.y, rider.rideTan.z,
              0.032, whole ? 0.24 : 0.16, whole ? 0xffffff : hex, whole ? 0.34 : 0.26,
            );
            tunnel.flash(rider.ridePt.x, rider.ridePt.y, rider.ridePt.z, hex, whole ? 1.75 : 1.1);
            tunnel.ripple(hex, whole ? 0.8 : 0.42);
            eq.pulse(hex, whole ? 0.8 : 0.42);
            audio.pearl?.(rider.ridePt, ev.pearlHits);
            rider.buzz?.(whole ? 0.42 : 0.25, whole ? 24 : 14);
          }

          rider.sparkT -= dB * BEAT;
          if (rider.sparkT <= 0) {
            rider.sparkT = 0.028;
            fx.sparks(rider.ridePt.x, rider.ridePt.y, rider.ridePt.z, Math.random() < 0.35 ? 0xffffff : hex, 2, 0.38, 0.018, 0.85, 0.05);
          }
          fx.floorPool(eye.x * 0.5 + rider.ridePt.x * 0.5, eye.z - 0.15, 0.95, hex, 0.38);
        }
      }

      // 3. Elastic Palm Pull: smoothly curve the front 35% of the rail straight into the riding hand!
      if (rider && rider.rideK > 0.02) {
        const pullK = rider.rideK * 0.92;
        const pullN = Math.floor(SAMPLES * 0.38);
        const dx = rider.p.x - pts[0], dy = rider.p.y - pts[1], dz = rider.p.z - pts[2];
        for (let j = 0; j < pullN; j++) {
          const u = j / pullN;
          const w = (1 - u) * (1 - u) * pullK;
          pts[j * 3] += dx * w;
          pts[j * 3 + 1] += dy * w;
          pts[j * 3 + 2] += dz * w;
        }
        // Keep the active contact anchor right on the pulled tip
        rider.ridePt.set(pts[0], pts[1], pts[2]);
      }

      // 4. Write the glowing plasma rail (ghost vs. ignited + harmonic vibration + pop surge)
      const front = emerge(pts[2]);
      const colHex = ev.grey > 0.01 ? mixHex(hex, 0x505868, ev.grey * 0.8) : hex;
      const railFade = Math.min(1, 0.25 + front) * (1 - ev.grey * 0.35);
      rails.write(ev.slot, pts, SAMPLES, colHex, ev.glow, railFade, live, railBeats, SPAWN_Z, ev.popPulse);

      // 5. Render shimmering faceted Beat-Pearls embedded along every unpopped half-beat!
      const span = b1 - b0;
      const ph = ((beatNow % 1) + 1) % 1;
      const beatPulse = 1 + 0.16 * Math.max(0, 1 - ph * 4);
      const firstPearl = Math.max(ev.nextPearl, Math.ceil((b0 - 0.01) * 2) / 2);
      for (let pb = firstPearl; pb <= Math.min(b1, ev.t1) + 0.001; pb += 0.5) {
        const u = (pb - b0) / span;
        if (u < 0 || u > 1) continue;
        samplePts(u, _q, _tan);
        const pe = emerge(_q.z);
        if (pe <= 0.04) continue;
        const whole = Math.abs(pb - Math.round(pb)) < 0.05;
        const isNext = Math.abs(pb - ev.nextPearl) < 0.05;
        const baseR = whole ? 0.029 : 0.019;
        const r = baseR * pe * (whole ? beatPulse : 1) * (isNext && !rider ? 1.2 : 1) * (1 + ev.glow * 0.22);
        const spin = time * (whole ? 3.2 : 2.1) + pb * 1.4;
        const pCol = isNext && ev.glow > 0.2 ? 0xffffff : colHex;
        fx.pearl(_q.x, _q.y, _q.z, r, pCol, spin, Math.sin(spin * 0.7) * 0.4, railFade);
        if (whole || isNext) {
          fx.glow(_q.x, _q.y, _q.z, r * (isNext ? 5.6 : 4.2), hex, (0.35 + (isNext ? 0.3 : 0) + ev.glow * 0.25) * railFade);
        }
        if (isNext && !rider) {
          // Crisp invitation collar right on the next unpopped Beat-Pearl so you know exactly where to reach!
          fx.ringAt(_q.x, _q.y, _q.z, _tan.x, _tan.y, _tan.z, r * (3.1 + 0.35 * Math.sin(time * 9)), hex, 0.75 * pe * railFade);
          fx.floorPool(_q.x, _q.z, 0.28 * pe, hex, 0.22 * railFade);
        }
      }

      ev.glow = Math.max(0, ev.glow - dB * 3);
      ev.popPulse = Math.max(0, ev.popPulse - dB * 2.4);
    }

    // score sparks: a hit sends a little comet up to the score on the wall
    const comets = Array.from({ length: 10 }, () => ({ on: false, t: 0, f: v3(), hex: 0, big: false }));
    let hudPop = 0;
    const glowLook = { left: { hex: CYAN, k: 0, ride: 0, pop: 0 }, right: { hex: MAGENTA, k: 0, ride: 0, pop: 0 } };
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
        const x = c.f.x * a + _to.x * u, z = c.f.z * a + (_to.z + 0.02) * u;
        const y = c.f.y * a + _to.y * u + Math.sin(Math.PI * u) * 0.22;
        const s = c.big ? 0.02 : 0.014;
        fx.orb(x, y, z, s, 0xffffff, 1);
        fx.glow(x, y, z, s * 7, c.hex, 0.7);
      }
      hudPop = Math.max(0, hudPop - dt * 4);
      hud.mesh.scale.setScalar(1 + hudPop * 0.06);
    }

    const _sDir = { x: 1, y: 0 };
    const _stL = new Vector3(), _stR = new Vector3(), _stMid = new Vector3();

    // Diegetic in-object timing curve: smooth core charge over final 1.35 beats + crisp lock-in detent on the beat
    function chargeOf(ahead) {
      if (ahead <= 0) return 1;
      if (ahead >= 1.35) return 0;
      const u = 1 - ahead / 1.35;
      return u * u * (3 - 2 * u);
    }
    function lockOf(ahead, winHalf) {
      const a = Math.abs(ahead);
      if (a >= winHalf) return 0;
      const u = 1 - a / winHalf;
      return u * u * (3 - 2 * u);
    }

    function padTarget(ev, out) {
      const rs = reachScale();
      const x = eye.x + (laneX(eye.x, ev.nx) - eye.x) * rs;
      const y = targetY(eye.y, ev.ny ?? (ev.kind === 'chime' ? 0.55 : 0.22), rs);
      const hz = eye.z + (hitZ(eye, x, y) - eye.z) * (0.82 + 0.18 * rs);
      return out.set(x, y, hz);
    }
    function drumPos(ev, out) {
      padTarget(ev, out);
      const hz = out.z;
      const late = beatNow - ev.t;
      out.z = late <= 0 ? orbDepthAt(hz, -late) : Math.min(hz + late * BEAT * 0.9, eye.z - 0.30);
      return out;
    }
    // Handles both Chest-Height 3D Angled Drum Pads ('drum') & Varied-Height Crystal Chime Arcs ('chime')
    function updateDrum(ev) {
      const isChime = ev.kind === 'chime';
      const hex = HAND_HEX[ev.hand === 'L' ? 'left' : 'right'];
      padTarget(ev, _to);
      const hz = _to.z;
      const late = beatNow - ev.t;
      _p.set(_to.x, _to.y, late <= 0 ? orbDepthAt(hz, -late) : Math.min(hz + late * BEAT * 0.9, eye.z - 0.30));

      if (ev.hit >= 0) {
        const u = (musicT - ev.hit) / 0.25;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.42 + u * 0.48, isChime ? 0xfff2a8 : 0xffffff, 0.95 * (1 - u));
        return;
      }
      if (ev.missT >= 0) {
        const u = (musicT - ev.missT) / 0.42;
        if (u >= 1) { ev.done = true; return; }
        // Gentle in-place stardust dissolve (NEVER plummets downward!)
        fx.glow(ev.hx, ev.hy, ev.hz, 0.22 * (1 - u * 0.5), 0x8b7cc8, (1 - u) * 0.55);
        return;
      }
      if (late > 0.55) {
        ev.missT = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z;
        fx.sparks(_p.x, _p.y, _p.z, 0x9b88cc, 10, 0.32, 0.018, 0.7, 0.02);
        if (state.phase === 'play' && beatNow >= 10) popups.spawn('oops', _p.x, _p.y + 0.14, _p.z, 0.30, 0.62, 0.14);
        if (state.phase === 'play') miss(9);
        return;
      }
      const e = emerge(_p.z), fade = 1;
      if (e <= 0.01) return;
      const ph = ((beatNow % 1) + 1) % 1, pulse = 1 + 0.10 * Math.max(0, 1 - ph * 4);
      const baseR = isChime ? CHIME_R : DRUM_R;
      const orbR = baseR * e * pulse;
      const ahead = ev.t - beatNow;
      const charge = chargeOf(ahead);
      const lock = lockOf(ahead, 0.38);
      const inHitWin = lock > 0.01;

      // Sculpted Prismatic Resonator Orb: timing reads cleanly via Internal Core Charge + Gyro Lock-In (zero 2D rings!)
      toys.pad(_p.x, _p.y, _p.z, e * pulse * (isChime ? 1.06 : 0.96), hex, eye, isChime, lock, time, fade, charge);
      fx.glow(_p.x, _p.y, _p.z, orbR * (2.1 + lock * 1.1), inHitWin ? 0xffe999 : hex, (0.14 + charge * 0.08 + lock * 0.22) * fade);
      fx.floorPool(_p.x, _p.z, 0.22 * e, inHitWin ? GOLD : hex, (0.20 + lock * 0.18) * fade);

      if (beatNow < ev.t - 0.85) return;
      for (const side of SIDES) {
        const h = H[side];
        if (!h.seen) continue;
        const d = sweepDist(h, _p.x, _p.y, _p.z);
        const swipe = h.speed >= 0.14 && d <= baseR + 0.13;
        const tap = h.speed >= 0.04 && d <= baseR + 0.06 && Math.abs(beatNow - ev.t) < 0.30;
        if (!swipe && !tap) continue;
        const perfect = Math.abs(beatNow - ev.t) < 0.36;
        ev.hit = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z;
        const k = Math.max(0.55, Math.min(1.5, h.speed / 1.35));
        if (h.vel.lengthSq() > 1e-4) _dir.copy(h.vel).normalize(); else _dir.set(0, 0, -1);
        const early = ev.t - beatNow;
        if (isChime) {
          audio.chimeHit(_p, ev.pitch ?? 0, perfect);
          state.chimes++;
        } else {
          audio.taiko(_p, perfect, k, early > 0 && early < 0.15 ? audio.timeOf(ev.t * BEAT) : null);
        }
        fx.shards(_p.x, _p.y, _p.z, isChime ? mixHex(hex, GOLD, 0.4) : hex, Math.round(14 + 14 * k), 1.35 + 0.65 * k, 0.024, 1.25, _dir, 0.72);
        fx.sparks(_p.x, _p.y, _p.z, hex, Math.round(18 + 20 * k), 0.85 + 0.5 * k, 0.026, 1.3, 0.12, _dir, 0.75);
        fx.sparks(_p.x, _p.y, _p.z, 0xffffff, Math.round(8 + 8 * k), 0.6 + 0.3 * k, 0.02, 0.65, 0.08, _dir, 0.5);
        fx.burstRing(_p.x, _p.y, _p.z, _dir.x, _dir.y, _dir.z, 0.05, 0.34 + 0.14 * k, perfect ? 0xffffff : hex, 0.38);
        fx.shock(_p.x, _p.z, hex, 0.95 + 0.5 * k, 0.9);
        if (perfect) fx.shock(_p.x, _p.z, 0xffffff, 0.75, 0.6, 0.08);
        tunnel.flash(_p.x, _p.y, _p.z, hex, 1.9 + 0.5 * k);
        tunnel.ripple(hex, 0.95 + 0.3 * k);
        eq.pulse(hex, 0.95);
        h.buzz?.(Math.min(1, 0.45 + 0.4 * k), 40 + 30 * k);
        h.flash = 1; h.popK = 1; comet(_p, hex, perfect);
        state.hits++; score((isChime ? POINTS.chime : POINTS.drum) + (perfect ? POINTS.perfect : 0)); addStreak(1); addEnergy(perfect ? 7 : 5);
        popups.spawn(perfect ? (isChime ? 'chime' : 'perfect') : 'nice', _p.x, _p.y + 0.14, _p.z, perfect ? 0.38 : 0.32, 0.65, 0.18);
        return;
      }
    }

    // ---- Directional Wide Swipes & Disco Sky-Punches ----
    function swipePos(ev, out) {
      const rs = reachScale();
      const x = eye.x + (laneX(eye.x, ev.nx) - eye.x) * rs;
      const y = targetY(eye.y, ev.ny ?? 0.52, rs);
      const hz = eye.z + (hitZ(eye, x, y) - eye.z) * (0.82 + 0.18 * rs);
      const late = beatNow - ev.t;
      const z = late <= 0 ? orbDepthAt(hz, -late) : Math.min(hz + late * BEAT * 0.9, eye.z - 0.30);
      return out.set(x, y, z);
    }
    function updateSwipe(ev) {
      const hex = HAND_HEX[ev.hand === 'L' ? 'left' : 'right'];
      const rs = reachScale();
      const x = eye.x + (laneX(eye.x, ev.nx) - eye.x) * rs;
      const y = targetY(eye.y, ev.ny ?? 0.52, rs);
      const hz = eye.z + (hitZ(eye, x, y) - eye.z) * (0.82 + 0.18 * rs);
      const late = beatNow - ev.t;
      _p.set(x, y, late <= 0 ? orbDepthAt(hz, -late) : Math.min(hz + late * BEAT * 0.9, eye.z - 0.30));
      swipeDirVec(ev.dir, ev.hand, _sDir);

      if (ev.hit >= 0) {
        const u = (musicT - ev.hit) / 0.28;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.50 + u * 0.55, 0xffffff, 0.95 * (1 - u));
        return;
      }
      if (ev.missT >= 0) {
        const u = (musicT - ev.missT) / 0.42;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.24 * (1 - u * 0.5), 0x8b7cc8, (1 - u) * 0.55);
        return;
      }
      if (late > 0.62) {
        ev.missT = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z;
        fx.sparks(_p.x, _p.y, _p.z, 0x9b88cc, 10, 0.32, 0.018, 0.7, 0.02);
        if (state.phase === 'play' && beatNow >= 10) popups.spawn('oops', _p.x, _p.y + 0.14, _p.z, 0.30, 0.62, 0.14);
        if (state.phase === 'play') miss(9);
        return;
      }
      const e = emerge(_p.z), fade = 1;
      if (e <= 0.01) return;
      const ph = ((beatNow % 1) + 1) % 1, pulse = 1 + 0.10 * Math.max(0, 1 - ph * 4);
      const ahead = ev.t - beatNow;
      const charge = chargeOf(ahead);
      const lock = lockOf(ahead, 0.42);
      const inHitWin = lock > 0.01;

      // Sculpted 3D Crystal Slice Orb: split titanium collar jaws & core charge signal beat lock-in (zero 2D rings!)
      toys.swipe(_p.x, _p.y, _p.z, e * pulse * 1.04, hex, _sDir.x, _sDir.y, lock, time, fade, charge);
      const swR = SWIPE_R * e * pulse;
      fx.glow(_p.x, _p.y, _p.z, swR * (2.0 + lock * 1.0), inHitWin ? 0xffe999 : hex, (0.14 + charge * 0.08 + lock * 0.20) * fade);
      fx.floorPool(_p.x, _p.z, 0.26 * e, inHitWin ? GOLD : hex, (0.22 + lock * 0.18) * fade);

      if (beatNow < ev.t - 0.90) return;
      for (const side of SIDES) {
        const h = H[side];
        if (!h.seen) continue;
        const d = sweepDist(h, _p.x, _p.y, _p.z);
        if (d > SWIPE_R + 0.15) continue;
        const aligned = swipeAligned(h.vel.x, h.vel.y, h.vel.z, _sDir.x, _sDir.y, 0.22);
        // Forgiving on-beat pass-through so kids still feel rewarded on big reaches
        const onBeatTap = d <= SWIPE_R + 0.06 && h.speed >= 0.10 && Math.abs(beatNow - ev.t) < 0.28;
        if (!aligned && !onBeatTap) continue;

        const perfect = aligned && Math.abs(beatNow - ev.t) < 0.38;
        ev.hit = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z;
        const k = Math.max(0.65, Math.min(1.5, h.speed / 1.25));
        _dir.set(_sDir.x, _sDir.y, 0.12).normalize();
        toys.spawnSwipeSplit(_p.x, _p.y, _p.z, hex, _sDir.x, _sDir.y, k * 1.2);
        audio.swipeHit(_p, k, ev.dir);
        // Directional air-slash streak + crystal shards + 3D burst ring!
        fx.tether(_p.x - _sDir.x * 0.28, _p.y - _sDir.y * 0.28, _p.z, _p.x + _sDir.x * 0.42, _p.y + _sDir.y * 0.42, _p.z, 0.055, 0xffffff, 1.15);
        fx.shards(_p.x, _p.y, _p.z, hex, Math.round(18 + 12 * k), 1.5 + 0.6 * k, 0.025, 1.3, _dir, 0.85);
        fx.sparks(_p.x, _p.y, _p.z, 0xffffff, 14, 1.1 * k, 0.022, 0.8, 0.05, _dir, 0.85);
        fx.burstRing(_p.x, _p.y, _p.z, _dir.x, _dir.y, _dir.z, 0.06, 0.42 + 0.14 * k, perfect ? GOLD : hex, 0.42);
        fx.shock(_p.x, _p.z, hex, 1.2 + 0.4 * k, 0.95);
        tunnel.flash(_p.x, _p.y, _p.z, hex, 2.2 + 0.5 * k);
        tunnel.ripple(hex, 1.15 + 0.25 * k);
        eq.pulse(hex, 1.1);
        h.buzz?.(Math.min(1, 0.55 + 0.35 * k), 55 + 25 * k);
        h.flash = 1; h.popK = 1; comet(_p, hex, perfect);
        state.hits++; state.swipes++; score(POINTS.swipe + (perfect ? POINTS.perfect : 0)); addStreak(1); addEnergy(perfect ? 8 : 6);
        popups.spawn(perfect ? 'slice' : 'nice', _p.x, _p.y + 0.16, _p.z, perfect ? 0.40 : 0.32, 0.68, 0.20);
        return;
      }
    }

    // ---- Arm-Spread Stretch Beams ("Open Your Wings") ----
    function stretchAnchors(ev, outL, outR) {
      const rs = reachScale();
      const cy = eye.y - 0.14 * rs;
      const hz = eye.z + (hitZ(eye, eye.x, cy) - eye.z) * (0.84 + 0.16 * rs);
      const ahead = ev.t - beatNow;
      const z = ahead > 0 ? orbDepthAt(hz, ahead) : hz;
      const half = 0.17 * rs;
      const tilt = ev.style === 'diagR' ? 0.06 * rs : ev.style === 'diagL' ? -0.06 * rs : 0;
      const upOff = ev.style === 'sunburst' ? 0.04 * rs : 0;
      outL.set(eye.x - half, cy - tilt + upOff, z);
      outR.set(eye.x + half, cy + tilt + upOff, z);
      return hz;
    }
    let stretchActive = false, stretchLiveProg = 0;
    function updateStretch(ev, dt) {
      const rs = reachScale();
      const dur = ev.dur ?? 3.5;
      const hz = stretchAnchors(ev, _stL, _stR);

      if (ev.hit >= 0) {
        const u = (musicT - ev.hit) / 0.34;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.65 + u * 1.1, GOLD, 1.0 * (1 - u));
        return;
      }

      const late = beatNow - ev.t;
      const endBeat = ev.t + dur;
      if (!ev.caught && late > 1.25) {
        ev.done = true;
        fx.sparks((_stL.x + _stR.x) * 0.5, (_stL.y + _stR.y) * 0.5, _stL.z, 0x9b88cc, 14, 0.4, 0.02, 0.75, 0.02);
        if (state.phase === 'play' && beatNow >= 10) popups.spawn('oops', eye.x, eye.y - 0.02, hz, 0.32, 0.62, 0.14);
        if (state.phase === 'play') miss(8);
        return;
      }

      // Engage both hands once close to the approaching twin grip spheres!
      if (!ev.caught && beatNow >= ev.t - 0.95 && H.left.seen && H.right.seen) {
        const dL = sweepDist(H.left, _stL.x, _stL.y, _stL.z);
        const dR = sweepDist(H.right, _stR.x, _stR.y, _stR.z);
        const midX = (_stL.x + _stR.x) * 0.5, midY = (_stL.y + _stR.y) * 0.5, midZ = (_stL.z + _stR.z) * 0.5;
        const dMidL = sweepDist(H.left, midX, midY, midZ);
        const dMidR = sweepDist(H.right, midX, midY, midZ);
        const catchR = STRETCH_R + 0.16;
        if ((dL < catchR && dR < catchR) || (dMidL < catchR + 0.08 && dMidR < catchR + 0.08)) {
          ev.caught = true;
          ev.peakProg = 0;
          audio.lock('left', H.left.p); audio.lock('right', H.right.p);
          H.left.buzz?.(0.45, 45); H.right.buzz?.(0.45, 45);
          H.left.flash = H.right.flash = 0.8;
        }
      }

      if (ev.caught) {
        const L = H.left.seen ? H.left.p : _stL;
        const R = H.right.seen ? H.right.p : _stR;
        const prog = stretchProgress(L, R, eye.y, ev.style, rs);
        ev.peakProg = Math.max(ev.peakProg ?? 0, prog);
        stretchActive = true;
        stretchLiveProg = Math.max(stretchLiveProg, prog);

        _stMid.set((L.x + R.x) * 0.5, (L.y + R.y) * 0.5, (L.z + R.z) * 0.5);
        toys.stretch(L.x, L.y, L.z, R.x, R.y, R.z, prog, 1.04, true, time, 1);
        fx.glow(L.x, L.y, L.z, 0.20 + prog * 0.14, prog > 0.55 ? GOLD : CYAN, 0.24 + prog * 0.28);
        fx.glow(R.x, R.y, R.z, 0.20 + prog * 0.14, prog > 0.55 ? GOLD : MAGENTA, 0.24 + prog * 0.28);
        tunnel.flash(_stMid.x, _stMid.y, _stMid.z, prog > 0.5 ? GOLD : CYAN, 0.7 + prog * 1.4);
        if (Math.random() < dt * (12 + prog * 28)) {
          fx.sparks(_stMid.x, _stMid.y, _stMid.z, prog > 0.45 ? GOLD : CYAN, 2, 0.55 + prog * 0.6, 0.02, 0.65, 0.05);
        }
        if (prog > 0.25 && Math.random() < dt * 14) {
          H.left.buzz?.(0.18 + prog * 0.45, 22);
          H.right.buzz?.(0.18 + prog * 0.45, 22);
        }

        // Full wingspan SNAP or end-of-window generous completion!
        const fullSnap = prog >= 0.86;
        const windowDone = beatNow >= endBeat;
        if (fullSnap || windowDone) {
          const good = fullSnap || ev.peakProg >= 0.45;
          ev.hit = musicT; ev.hx = _stMid.x; ev.hy = _stMid.y; ev.hz = _stMid.z;
          if (good) {
            audio.stretchSnap(_stMid);
            fx.shards(L.x, L.y, L.z, CYAN, 20, 1.65, 0.025, 1.35, null, 0);
            fx.shards(R.x, R.y, R.z, MAGENTA, 20, 1.65, 0.025, 1.35, null, 0);
            fx.shards(_stMid.x, _stMid.y, _stMid.z, GOLD, 22, 1.85, 0.026, 1.4, null, 0);
            fx.burstRing(L.x, L.y, L.z, 0, 0, 1, 0.06, 0.48, GOLD, 0.45);
            fx.burstRing(R.x, R.y, R.z, 0, 0, 1, 0.06, 0.48, GOLD, 0.45);
            fx.burstRing(_stMid.x, _stMid.y, _stMid.z, 0, 0, 1, 0.08, 0.72, 0xffffff, 0.5);
            if (fullSnap) fx.confetti(_stMid.x, _stMid.y + 0.15, _stMid.z, 75, 1.5);
            fx.shock(_stMid.x, _stMid.z, GOLD, 2.1, 1.1);
            tunnel.wave(GOLD); tunnel.ripple(GOLD, 1.45); tunnel.flash(_stMid.x, _stMid.y, _stMid.z, GOLD, 2.8);
            eq.flashGold(); eq.pulse(GOLD, 1.3);
            for (const side of SIDES) { H[side].buzz?.(fullSnap ? 1.0 : 0.65, 95); H[side].flash = 1; H[side].popK = 1; }
            state.hits++; state.stretches++;
            score(fullSnap ? POINTS.stretch : Math.round(POINTS.stretch * 0.6));
            addStreak(fullSnap ? 2 : 1);
            addEnergy(fullSnap ? 13 : 8);
            comet(_stMid, GOLD, fullSnap);
            popups.spawn(fullSnap ? 'spread' : 'nice', _stMid.x, _stMid.y + 0.18, _stMid.z, fullSnap ? 0.46 : 0.34, 0.82, 0.22);
          } else {
            ev.done = true;
            fx.sparks(_stMid.x, _stMid.y, _stMid.z, 0x9b88cc, 14, 0.45, 0.02, 0.7, 0.02);
            if (state.phase === 'play') miss(6);
          }
        }
        return;
      }

      // Approaching twin Prismatic Crystal Grip Orbs + braided plasma bridge (zero flat 2D rings!)
      const e = emerge(_stL.z);
      if (e <= 0.01) return;
      toys.stretch(_stL.x, _stL.y, _stL.z, _stR.x, _stR.y, _stR.z, 0, e, false, time, 1);
      fx.glow(_stL.x, _stL.y, _stL.z, 0.18 * e, CYAN, 0.18);
      fx.glow(_stR.x, _stR.y, _stR.z, 0.18 * e, MAGENTA, 0.18);
      fx.floorPool((_stL.x + _stR.x) * 0.5, _stL.z, 0.48 * e, GOLD, 0.26);
    }

    function clapPos(out) {
      const rs = reachScale();
      const x = eye.x, y = eye.y - CLAP_DROP * rs;
      const hz = eye.z + (hitZ(eye, x, y) - eye.z) * (0.82 + 0.18 * rs);
      return out.set(x, y, hz);
    }
    function clapTest(obj, pos) {
      for (const side of SIDES) {
        const h = H[side];
        if (h.seen && sweepDist(h, pos.x, pos.y, pos.z) < CLAP_R + 0.06) { if (side === 'left') obj.touchL = musicT; else obj.touchR = musicT; }
      }
      return clapHit(musicT, obj.touchL, obj.touchR, H.left.seen ? H.left.p : null, H.right.seen ? H.right.p : null, pos);
    }
    function detonate(pos) {
      audio.clapDrop(pos);
      fx.shards(pos.x, pos.y, pos.z, GOLD, 34, 1.85, 0.026, 1.45, null, 0);
      fx.burstRing(pos.x, pos.y, pos.z, 0, 0, 0, 0.08, 0.55, 0xffffff, 0.45);
      fx.burstRing(pos.x, pos.y, pos.z, 0, 1, 0, 0.06, 0.72, GOLD, 0.55);
      fx.confetti(pos.x, pos.y, pos.z, 150, 1.8);
      fx.confetti(eye.x, eye.y + 0.7, eye.z - 0.4, 130, 0.3, 2.6);
      fx.sparks(pos.x, pos.y, pos.z, 0xffd34d, 50, 1.4, 0.03, 1.6, 0.2);
      fx.sparks(pos.x, pos.y, pos.z, 0xffffff, 20, 0.8, 0.03, 0.7, 0.1);
      for (let i = 0; i < 4; i++) fx.shock(eye.x, eye.z - 0.2, RAINBOW[i * 2 % RAINBOW.length], 1.4 + i * 0.4, 1.2, i * 0.1);
      tunnel.flash(pos.x, pos.y, pos.z, GOLD, 2.8);
      tunnel.ripple(GOLD, 1.4);
      eq.flashGold();
      eq.pulse(GOLD, 1.3);
      for (const side of SIDES) { H[side].buzz?.(1, 120); H[side].popK = 1; }
    }
    function updateClap(ev, dt) {
      clapPos(_p);
      const hz = _p.z;
      const ahead = ev.t - beatNow;
      if (ahead > 0) _p.z = orbDepthAt(hz, ahead);
      if (ev.hit >= 0) {
        const u = (musicT - ev.hit) / 0.3;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.6 + u, 0xffd34d, 1 - u); return;
      }
      if (beatNow > ev.t + 1.5) { ev.done = true; fx.sparks(_p.x, _p.y, _p.z, 0xffd34d, 16, 0.3, 0.02, 1, 0); return; }
      const e = emerge(_p.z);
      if (e <= 0.01) return;
      const ph = ((beatNow % 1) + 1) % 1;
      const beatK = Math.max(0, 1 - ph * 4);
      const charge = chargeOf(ahead);
      const lock = lockOf(ahead, 0.44);
      const cR = CLAP_R * e * (1 + 0.06 * beatK + 0.07 * lock);
      clapMesh.visible = true; clapMesh.position.copy(_p);
      clapMesh.scale.setScalar(cR);

      // Single slender glowing golden halo ring contracts smoothly toward the orb on the clap beat
      const tiltRelease = 1 - lock * 0.90;
      const spin = time * 1.45 + charge * 1.4;
      clapRing.scale.setScalar(1.12 - charge * 0.08 - lock * 0.04);
      clapRing.rotation.set(0.38 * tiltRelease, Math.sin(spin) * 0.28 * tiltRelease, spin * 0.85);

      clapMat.uniforms.uTime.value = time;
      clapMat.uniforms.uBeat.value = beatK;
      clapMat.uniforms.uCharge.value = charge;
      clapMat.uniforms.uLock.value = lock;
      clapMat.uniforms.uHit.value = lock;
      clapMat.uniforms.uAlpha.value = e;
      clapRingMat.opacity = (0.54 + charge * 0.22 + lock * 0.24) * e;
      fx.glow(_p.x, _p.y, _p.z, CLAP_R * (2.6 + lock * 1.2) * e, GOLD, 0.20 + charge * 0.10 + lock * 0.24);
      fx.floorPool(_p.x, _p.z, 0.48 * e, GOLD, 0.30 + lock * 0.16);
      if (beatNow < ev.t - 0.9) return;
      if (clapTest(ev, _p)) {
        ev.hit = musicT; ev.hx = _p.x; ev.hy = _p.y; ev.hz = _p.z; clapMesh.visible = false;
        detonate(_p); state.claps++; state.hits++; score(POINTS.clap); addStreak(2); addEnergy(14); comet(_p, GOLD, true); H.left.flash = H.right.flash = 1;
        popups.spawn('perfect', _p.x, _p.y + 0.18, _p.z, 0.46, 0.82, 0.22);
      }
    }

    // Hollow Body-Sized Neon Glass Pose Gates:
    // Auto-scaled from live standing eye height above floorY so children & adults fit inside,
    // with early gold ring ignition, deep bass-drum shatter on hit, and red bump cue on miss!
    function updatePoseGate(ev, dB, dt, kick) {
      const z = depthAt(eye.z - 0.14, ev.t - beatNow, gk);
      const e = emerge(z);
      const late = beatNow - ev.t;

      if (ev.shattered) {
        const u = (musicT - ev.hit) / 0.28;
        if (u >= 1) { ev.done = true; return; }
        fx.glow(ev.hx, ev.hy, ev.hz, 0.45 + u * 0.65, ev.perfect ? GOLD : CYAN, 0.9 * (1 - u));
        return;
      }
      if (late > 0.72) { ev.done = true; return; }

      const info = poseGates.targets(ev.poseKey, eye.x, eye.y, floorY, z, _pH, _pL, _pR);

      // Early live X/Y alignment check so target rings ignite gold BEFORE the cutout reaches you
      if (late > -3.2 && late < 0.25 && !ev.resolved) {
        const hOk = Math.hypot(live.x - _pH.x, live.y - _pH.y) <= info.headR;
        const lOk = H.left.seen && Math.hypot(H.left.p.x - _pL.x, H.left.p.y - _pL.y) <= info.handR;
        const rOk = H.right.seen && Math.hypot(H.right.p.x - _pR.x, H.right.p.y - _pR.y) <= info.handR;

        if (hOk && ev.hLock < 0.25) fx.sparks(_pH.x, _pH.y + info.haloOffY, _pH.z, GOLD, 6, 0.35, 0.016, 0.5, 0.06);
        if (lOk && ev.lLock < 0.25) { fx.sparks(_pL.x, _pL.y, _pL.z, GOLD, 8, 0.38, 0.016, 0.5, 0.06); H.left.buzz?.(0.22, 18); }
        if (rOk && ev.rLock < 0.25) { fx.sparks(_pR.x, _pR.y, _pR.z, GOLD, 8, 0.38, 0.016, 0.5, 0.06); H.right.buzz?.(0.22, 18); }

        const kLerp = Math.min(1, dt * 12);
        ev.hLock += ((hOk ? 1 : 0) - ev.hLock) * kLerp;
        ev.lLock += ((lOk ? 1 : 0) - ev.lLock) * kLerp;
        ev.rLock += ((rOk ? 1 : 0) - ev.rLock) * kLerp;

        // Generous arrival latch window (including +0.24 beat late grace) so kids who finish the pose on arrival nail it
        if (late > -0.95 && late <= 0.24) {
          const matched = (hOk ? 1 : 0) + (lOk ? 1 : 0) + (rOk ? 1 : 0);
          if (matched > ev.bestMatch) ev.bestMatch = matched;
        }
      }

      // Arrival resolution: shatter immediately when locked on/near the beat, with +0.25 beat late grace before red miss!
      const poseReadyNow = (late >= -0.22 && ev.bestMatch === 3) || (late >= 0.0 && ev.bestMatch >= 2);
      if (!ev.resolved && (poseReadyNow || late >= 0.25)) {
        ev.resolved = true;
        if (ev.bestMatch >= 2) {
          const perfect = ev.bestMatch === 3;
          ev.shattered = true; ev.perfect = perfect; ev.hit = musicT;
          ev.hx = eye.x; ev.hy = eye.y - 0.14 * info.scale; ev.hz = Math.min(z, eye.z - 0.28);

          // Crystal shatter explosion that bounces on the real room floor
          fx.shards(_pL.x, _pL.y, ev.hz, CYAN, perfect ? 16 : 10, 1.55, 0.026, 1.35, null, 0);
          fx.shards(_pR.x, _pR.y, ev.hz, MAGENTA, perfect ? 16 : 10, 1.55, 0.026, 1.35, null, 0);
          fx.shards(_pH.x, _pH.y, ev.hz, GOLD, perfect ? 12 : 6, 1.65, 0.025, 1.4, null, 0);
          fx.burstRing(_pH.x, _pH.y + info.haloOffY, ev.hz, 0, 0, 1, 0.06, perfect ? 0.44 : 0.30, GOLD, 0.44);
          fx.burstRing(_pL.x, _pL.y, ev.hz, 0, 0, 1, 0.05, perfect ? 0.36 : 0.26, perfect ? 0xffffff : CYAN, 0.38);
          fx.burstRing(_pR.x, _pR.y, ev.hz, 0, 0, 1, 0.05, perfect ? 0.36 : 0.26, perfect ? 0xffffff : MAGENTA, 0.38);
          fx.sparks(ev.hx, ev.hy, ev.hz, perfect ? GOLD : 0xffffff, perfect ? 34 : 20, 1.25, 0.025, 1.35, 0.15);
          const rings = perfect ? 4 : 2;
          for (let i = 0; i < rings; i++) fx.shock(eye.x, eye.z - 0.18, RAINBOW[i * 2 % RAINBOW.length], 1.2 + i * 0.36, 1.15, i * 0.07);

          tunnel.flash(ev.hx, ev.hy, ev.hz, perfect ? GOLD : CYAN, perfect ? 2.4 : 1.5);
          tunnel.ripple(perfect ? GOLD : CYAN, perfect ? 1.25 : 0.85);
          eq.pulse(perfect ? GOLD : CYAN, perfect ? 1.15 : 0.75);
          if (perfect) eq.flashGold();
          audio.poseHit(_pH, perfect);

          state.hits++; addStreak(perfect ? 2 : 1);
          score(perfect ? POINTS.duck + 15 : POINTS.curtain);
          addEnergy(perfect ? 12 : 7);
          if (ev.kind === 'duck') state.ducks++;
          comet(_pH, perfect ? GOLD : CYAN, perfect);
          H.left.flash = H.right.flash = perfect ? 0.9 : 0.5;
          H.left.popK = H.right.popK = perfect ? 0.85 : 0.45;
          for (const side of SIDES) H[side].buzz?.(perfect ? 0.75 : 0.4, perfect ? 65 : 35);
          popups.spawn(perfect ? 'greatPose' : 'nice', eye.x, eye.y - 0.02, Math.min(z, eye.z - 0.55), perfect ? 0.52 : 0.38, 0.82, 0.20);
          return;
        }
        // Clear, unmistakable miss feedback: dull glass bump, coral-red flash, wobble, gentle energy drain
        ev.wob = 1.0;
        ev.missFlash = 1.0;
        const mz = Math.min(z, eye.z - 0.25);
        audio.poseMiss(_pH);
        fx.sparks(eye.x, eye.y - 0.12 * info.scale, mz, 0xff355e, 18, 0.55, 0.022, 0.9, 0.08);
        tunnel.flash(eye.x, eye.y - 0.12 * info.scale, mz, 0xff355e, 1.2);
        tunnel.ripple(0xff355e, 0.65);
        eq.pulse(0xff355e, 0.65);
        for (const side of SIDES) H[side].buzz?.(0.32, 40);
        popups.spawn('oops', eye.x, eye.y - 0.02, Math.min(z, eye.z - 0.55), 0.36, 0.72, 0.14);
        if (state.phase === 'play') miss(12);
      }

      ev.wob = Math.max(0, ev.wob - dt * 1.8);
      ev.missFlash = Math.max(0, ev.missFlash - dt * 1.6);
      if (e <= 0.01) return;

      const near = Math.max(0, Math.min(1, (eye.z - z + 0.06) / 0.38));
      const fade = e * (late > 0 ? Math.max(0, 1 - late / 0.72) : 1) * (0.28 + 0.72 * near);
      _pLocks.head = ev.missFlash > 0.1 ? 0 : ev.hLock;
      _pLocks.left = ev.missFlash > 0.1 ? 0 : ev.lLock;
      _pLocks.right = ev.missFlash > 0.1 ? 0 : ev.rLock;
      _pLocks.ready = ev.missFlash > 0.1
        ? 0
        : ((ev.hLock > 0.6 && ev.lLock > 0.6 && ev.rLock > 0.6) ? 1 : (ev.hLock + ev.lLock + ev.rLock) * 0.22);

      const emergeScale = 0.78 + 0.22 * e;
      poseGates.draw(ev.poseKey, eye.x, eye.y, floorY, z, emergeScale, fade, kick, time, _pLocks, ev.wob, ev.missFlash);

      // Subtle additive golden ignition halos behind the sculpted 3D target rings when locked
      const rz = z + 0.115 * info.scale * emergeScale;
      const totS = info.scale * emergeScale;
      const p = info.pose;
      const hRx = eye.x + p.head.dx * totS, hRy = floorY + (REF_EYE_H + p.head.dy + 0.22) * totS;
      const lRx = eye.x + p.left.dx * totS, lRy = floorY + (REF_EYE_H + p.left.dy) * totS;
      const rRx = eye.x + p.right.dx * totS, rRy = floorY + (REF_EYE_H + p.right.dy) * totS;
      const red = ev.missFlash > 0.1;

      if (!red && ev.hLock > 0.15) fx.glow(hRx, hRy, rz, 0.36 * totS, GOLD, 0.65 * ev.hLock * fade);
      if (!red && ev.lLock > 0.15) fx.glow(lRx, lRy, rz, 0.40 * totS, GOLD, 0.72 * ev.lLock * fade);
      if (!red && ev.rLock > 0.15) fx.glow(rRx, rRy, rz, 0.40 * totS, GOLD, 0.72 * ev.rLock * fade);

      fx.floorPool(eye.x, z, 1.25 * e * info.scale, red ? 0xff355e : (_pLocks.ready > 0.7 ? GOLD : 0x8a7bff), 0.26 * fade);
    }

    // ---- Floor Dance toys: bright Left/Right arrow tiles + Knee-High Neon Jump Hurdles ----
    function tilePos(ev, out) {
      const x = eye.x + (ev.lane ?? 0) * LANE, late = beatNow - ev.t;
      return out.set(x, floorY, late <= 0 ? depthAt(hitDepth, -late, gk) : hitDepth + late * BEAT * V_NEAR);
    }
    function updateTile(ev, dt) {
      const isJump = ev.kind === 'jump';
      const pad = ev.kind === 'pad';
      const isHurdle = isJump || pad;
      const hex = pad ? GOLD : isJump ? 0xffb820 : (ev.lane < 0 ? RED : GREEN);
      tilePos(ev, _p);
      const late = beatNow - ev.t;
      const rs = reachScale();
      const w = isHurdle ? 1.24 * (0.85 + 0.15 * rs) : 0.50;
      const d = isHurdle ? 0.48 : 0.46;

      if (ev.hit >= 0) {
        const u = (musicT - ev.hit) / 0.45;
        if (u >= 1) { ev.done = true; return; }
        fx.tile(ev.hx, ev.hz, w * (1 + u * 0.65), d * (1 + u * 0.65), 0xffffff, 1.55 * (1 - u));
        fx.shaft(ev.hx, ev.hz, w * (1 + u), (isHurdle ? 2.6 : 1.5) * (1 + u), hex, 0.9 * (1 - u));
        return;
      }

      // ---- Knee-High Jump Hurdle & Finale Gold Launch Hurdle ----
      if (isHurdle) {
        const ahead = ev.t - beatNow;
        if (!ev.cued && ahead <= 2.1 && ahead > 0.2 && state.phase === 'play') {
          ev.cued = true;
          popups.spawn('jump', eye.x, floorY + 0.58 * rs, Math.max(0.25, hitDepth - 0.55), 0.42, 0.68, 0.16);
        }
        const jumped = jumpCleared(jumpLiftPeak, jumpVelPeak, rs);
        const canJumpClear = late >= -0.35 && late <= 0.30 && jumped;
        const padAuto = pad && late >= 0.22;
        if (!ev.resolved && (canJumpClear || padAuto || (isJump && late > 0.30))) {
          ev.resolved = true;
          if (canJumpClear || padAuto) {
            ev.hit = musicT; ev.hx = _p.x; ev.hz = _p.z;
            state.hits++; addStreak(1);
            _p.y = floorY + 0.18 * rs;
            if (pad) {
              state.launches++;
              if (canJumpClear) state.jumps++;
              score(POINTS.pad + (canJumpClear ? POINTS.stomp : 0)); addEnergy(14);
              audio.launch(_p); eq.flashGold(); eq.pulse(GOLD, 1.35);
              fx.shards(_p.x, floorY + 0.24 * rs, _p.z, GOLD, 32, 1.75, 0.025, 1.45, null, 0);
              fx.sparks(_p.x, floorY + 0.15, _p.z, GOLD, 75, 0.55, 0.032, 1.8, 3.2);
              fx.sparks(_p.x, floorY + 0.15, _p.z, 0xffffff, 32, 0.45, 0.025, 1.4, 2.6);
              fx.confetti(_p.x, eye.y + 0.2, _p.z - 0.2, 95, 0.95);
              for (let i = 0; i < 4; i++) fx.shock(_p.x, _p.z, RAINBOW[i * 2 % RAINBOW.length], 1.3 + i * 0.42, 1.15, i * 0.08);
              tunnel.wave(GOLD); tunnel.ripple(GOLD, 1.4); tunnel.flash(_p.x, floorY + 0.25, _p.z, GOLD, 2.6);
              popups.spawn(canJumpClear ? 'superStomp' : 'perfect', _p.x, floorY + 0.56 * rs, _p.z, 0.50, 0.85, 0.24);
            } else {
              state.jumps++; score(POINTS.jump); addEnergy(9);
              audio.jumpClear(_p); eq.pulse(GOLD, 1.05);
              fx.shards(_p.x, floorY + 0.24 * rs, _p.z, GOLD, 22, 1.55, 0.023, 1.25, null, 0);
              fx.sparks(_p.x, floorY + 0.22 * rs, _p.z, 0xffffff, 26, 0.75, 0.024, 1.1, 1.6);
              fx.shock(_p.x, _p.z, GOLD, 2.0, 1.05);
              fx.shock(_p.x, _p.z, 0xffffff, 1.35, 0.75, 0.06);
              tunnel.wave(GOLD); tunnel.ripple(GOLD, 1.15); tunnel.flash(_p.x, floorY + 0.25, _p.z, GOLD, 2.2);
              comet(_p, GOLD, true);
              popups.spawn('perfect', _p.x, floorY + 0.56 * rs, _p.z, 0.44, 0.74, 0.22);
            }
            for (const side of SIDES) H[side].buzz?.(0.7, 55);
            return;
          }
          // Missed Jump Hurdle: soft coral-red flash + gentle wobble + muffled low bump
          ev.wob = 1.0; ev.missFlash = 1.0;
          audio.jumpMiss(_p);
          fx.sparks(_p.x, floorY + 0.24 * rs, _p.z, 0xff355e, 16, 0.5, 0.022, 0.85, 0.2);
          tunnel.flash(_p.x, floorY + 0.2, _p.z, 0xff355e, 1.2);
          if (state.phase === 'play' && beatNow >= 10) popups.spawn('oops', _p.x, floorY + 0.48 * rs, _p.z, 0.34, 0.65, 0.14);
          if (state.phase === 'play') miss(9);
        }

        ev.wob = Math.max(0, ev.wob - dt * 2.2);
        ev.missFlash = Math.max(0, ev.missFlash - dt * 1.8);
        if (late > 1.2) { ev.done = true; return; }
        const e = emerge(_p.z), fade = late > 0 ? Math.max(0, 1 - late / 1.2) * 0.6 : 1;
        if (e <= 0.01) return;
        const ph = ((beatNow % 1) + 1) % 1, pulse = 1 + 0.14 * Math.max(0, 1 - ph * 4);
        const near = Math.max(0, Math.min(1, 1 - Math.max(0, ev.t - beatNow) / 2.2));
        const inWin = Math.abs(late) <= 0.38;
        const red = ev.missFlash > 0.1;
        const barCol = red ? 0xff355e : (inWin ? 0xffffff : hex);
        const barH = (pad ? 0.22 : 0.18) * rs;
        const hCenter = (pad ? 0.26 : 0.23) * rs;
        const tilt = ev.wob > 0 ? Math.sin(time * 38) * 0.09 * ev.wob : 0;

        // Sculpted 3D Laser-Gate Jump Hurdle (twin dark emitters + dual plasma beams + 3D rising chevrons!)
        toys.jumpHurdle(_p.x, floorY, _p.z, w * e, hCenter, barH * e * pulse, barCol, pad, near, fade, time, tilt);
        fx.floorPool(_p.x, _p.z, w * 1.25 * e, barCol, (0.45 + 0.25 * near) * fade);
        return;
      }

      // ---- Left / Right Directional Step Arrow Tile ----
      if (late >= 0 && !ev.resolved) {
        ev.resolved = true;
        const leaned = (ev.lane < 0 ? leanPeakL : leanPeakR) > LEAN_IN;
        if (leaned || inLane(live.x, eye.x, ev.lane) || stompPeak > STOMP_V * 0.7) {
          const sup = stompPeak > STOMP_V;
          ev.hit = musicT; ev.hx = _p.x; ev.hz = _p.z;
          state.hits++; addStreak(1);
          _p.y = floorY + 0.05;
          state.tiles++; score(POINTS.tile + (sup ? POINTS.stomp : 0)); addEnergy(6);
          audio.thump(_p, 1); comet(_p, ev.lane < 0 ? RED : GREEN, false);
          fx.shock(_p.x, _p.z, hex, 1.15, 0.85);
          fx.sparks(_p.x, floorY + 0.06, _p.z, hex, 22, 0.65, 0.024, 1.0, 0.95);
          tunnel.ripple(hex, 0.85); tunnel.flash(_p.x, floorY + 0.16, _p.z, hex, 1.6);
          if (sup) {
            state.stomps++; audio.stomp(_p); tunnel.wave(hex); tunnel.ripple(hex, 1.3); eq.pulse(hex, 1.15);
            fx.shock(_p.x, _p.z, 0xffffff, 2.4, 1.2); fx.shock(_p.x, _p.z, hex, 3.2, 1.5, 0.08);
            fx.sparks(_p.x, floorY + 0.05, _p.z, hex, 32, 1.4, 0.026, 1.2, 0.65);
            popups.spawn('superStomp', _p.x, floorY + 0.48 * rs, _p.z, 0.44, 0.74, 0.20);
          } else {
            popups.spawn('nice', _p.x, floorY + 0.42 * rs, _p.z, 0.30, 0.56, 0.16);
          }
          for (const side of SIDES) H[side].buzz?.(0.6, 50);
          return;
        }
        if (state.phase === 'play') {
          if (beatNow >= 10) popups.spawn('oops', _p.x, floorY + 0.42 * rs, _p.z, 0.30, 0.62, 0.14);
          miss(9);
        }
      }
      if (late > 1.35) { ev.done = true; return; }
      const e = emerge(_p.z), fade = late > 0 ? Math.max(0, 1 - late / 1.35) * 0.55 : 1;
      if (e <= 0.01) return;
      const ph = ((beatNow % 1) + 1) % 1, pulse = 1 + 0.16 * Math.max(0, 1 - ph * 4);
      const near = Math.max(0, Math.min(1, 1 - Math.max(0, ev.t - beatNow) / 2.2));
      // Sculpted 3D Beveled Crystal Floor Step Pad + subtle light pillar & floor reflection!
      toys.stepPad(_p.x, floorY, _p.z, w * e * pulse, d * e * pulse, ev.lane, near > 0.78 ? mixHex(hex, 0xffffff, 0.35) : hex, near, fade, time);
      fx.shaft(_p.x, _p.z, w * 0.78 * e, 1.15 * e, hex, (0.35 + 0.40 * near) * fade);
      fx.floorPool(_p.x, _p.z, w * 1.65, hex, (0.50 + 0.25 * near) * fade);
    }

    // ---- round flow ----
    function applyPalette(idx) {
      const tr = TRACKS[((idx % TRACKS.length) + TRACKS.length) % TRACKS.length];
      if (!tr?.palette) return;
      tunnel.setPalette(tr.palette);
      eq.setBaseColor(tr.palette.haloHex);
    }
    function openSelect() {
      const idx = ((trackIdx % TRACKS.length) + TRACKS.length) % TRACKS.length;
      const tr = TRACKS[idx];
      setBpm(tr.bpm); audio.setTrack(idx);
      audio.setSection('idle'); audio.setHarmony(false); audio.setDrumCue(false); audio.setRailSoon(false, false); audio.setStretch(0, false);
      for (const side of SIDES) if (H[side].riding) { H[side].riding = null; audio.ride(side, false); }
      musicT = 0; beatNow = 0; prevBeat = 0; riserAt = -1;
      state.phase = 'select'; state.section = 'idle'; state.track = tr.name; state.instrument = tr.instrument;
      state.best = records[idx]?.best ?? 0;
      state.score = 0; state.streak = 0; state.flow = 0; state.newBest = false; state.overT = 0; state.progress = 0;
      state.hits = 0; state.misses = 0; state.rideBeats = 0; state.ducks = 0; state.claps = 0; state.swipes = 0; state.stretches = 0; state.chimes = 0; state.tiles = 0; state.stomps = 0; state.jumps = 0; state.launches = 0;
      state.energy = 85; state.energyFlash = 0; state.lowPulse = 0; state.stars = 0;
      applyPalette(idx);
      popups.clear();
      finishStars.hide();
      songOrbs.setRecords(records);
      songOrbs.show();
      setFlow();
    }
    function startSong() {
      const idx = ((trackIdx % TRACKS.length) + TRACKS.length) % TRACKS.length;
      const tr = TRACKS[idx];
      setBpm(tr.bpm); audio.setTrack(idx); audio.restart(); state.track = tr.name; state.instrument = tr.instrument;
      state.best = records[idx]?.best ?? 0;
      applyPalette(idx);
      audio.setHarmony(false); audio.setDrumCue(false); audio.setRailSoon(false, false); audio.setStretch(0, false);
      for (const side of SIDES) if (H[side].riding) { H[side].riding = null; audio.ride(side, false); }
      musicT = 0; beatNow = 0; prevBeat = 0; riserAt = -1;
      countT = -COUNT_DELAY; countStep = -1;
      song = buildSong(0, idx);
      let duckIdx = idx % DUCK_POSES.length, curtIdx = 0;
      const thirdCenterPose = DUCK_POSES[(idx + 2) % DUCK_POSES.length];
      for (const ev of song.events) {
        ev.slot = -1; ev.cutB = -1e9; ev.grey = 0; ev.missT = -1; ev.rideAcc = 0; ev.glow = 0;
        ev.popPulse = 0; ev.pearlHits = 0; ev.nextPearl = ev.t0 ?? 0;
        ev.hit = -1; ev.touchL = -9; ev.touchR = -9; ev.resolved = false; ev.wob = 0; ev.cued = false;
        ev.caught = false; ev.peakProg = 0;
        ev.hLock = 0; ev.lLock = 0; ev.rLock = 0; ev.bestMatch = 0; ev.shattered = false; ev.perfect = false; ev.missFlash = 0;
        if (ev.kind === 'duck') ev.poseKey = DUCK_POSES[duckIdx++ % DUCK_POSES.length];
        else if (ev.kind === 'curtain') {
          // Pair 1 = Disco Leans; Pair 2 mixes in the 3rd center pose so ALL 5 poses appear on EVERY track!
          ev.poseKey = curtIdx === 2 ? thirdCenterPose : (ev.side > 0 ? 'leanL' : 'leanR');
          curtIdx++;
        }
      }
      songStart = 0; first = 0; secIdx = -1; state.section = 'idle'; audio.setSection('idle');
      state.phase = 'countdown'; state.score = 0; state.streak = 0; state.flow = 0; state.newBest = false; state.overT = 0;
      state.progress = 0;
      state.hits = 0; state.misses = 0; state.rideBeats = 0; state.ducks = 0; state.claps = 0; state.swipes = 0; state.stretches = 0; state.chimes = 0; state.tiles = 0; state.stomps = 0; state.jumps = 0; state.launches = 0;
      state.energy = 85; state.energyFlash = 0; state.lowPulse = 0; state.stars = 0;
      popups.clear(); finishStars.hide(); songOrbs.hide();
      setFlow();
    }
    function endSong() {
      state.phase = 'over'; state.overT = 0;
      const idx = ((trackIdx % TRACKS.length) + TRACKS.length) % TRACKS.length;
      const total = state.hits + state.misses;
      const acc = total > 0 ? state.hits / total : 1;
      state.stars = acc >= 0.85 ? 3 : acc >= 0.60 ? 2 : 1;
      const saved = saveTrackRecord(storage(), idx, state.score, state.stars, TRACKS.length);
      records = saved.records; state.best = saved.best; state.newBest = saved.newBest;
      songOrbs.setRecords(records);
      audio.setSection('idle'); audio.setHarmony(false); audio.setDrumCue(false); audio.setRailSoon(false, false); audio.setStretch(0, false);
      audio.finale(state.newBest);
      for (const side of SIDES) if (H[side].riding) { H[side].riding = null; audio.ride(side, false); }
      fireworks = state.newBest ? 7 : 4; fireT = 0.2;
      finishStars.show(state.stars, state.score, state.best, state.newBest);
      songOrbs.hide();
    }
    function failSong() {
      if (state.phase !== 'play') return;
      state.phase = 'failed'; state.overT = 0; state.energy = 0; state.energyFlash = 1; state.stars = 0;
      const idx = ((trackIdx % TRACKS.length) + TRACKS.length) % TRACKS.length;
      const saved = saveTrackRecord(storage(), idx, state.score, 0, TRACKS.length);
      records = saved.records; state.best = saved.best; state.newBest = saved.newBest;
      songOrbs.setRecords(records);
      audio.failWindDown();
      audio.setHarmony(false); audio.setDrumCue(false); audio.setRailSoon(false, false); audio.setStretch(0, false);
      for (const side of SIDES) if (H[side].riding) { H[side].riding = null; audio.ride(side, false); }
      // Clear remaining incoming objects cleanly so the room feels calm for the floating Song Orbs
      for (const ev of song.events) {
        if (!ev.done) {
          ev.done = true;
          if (ev.slot >= 0) { slotUsed[ev.slot] = 0; ev.slot = -1; }
        }
      }
      fireworks = 0;
      finishStars.hide();
      songOrbs.hide();
      tunnel.ripple(0xff355e, 1.0);
      eq.pulse(0xff355e, 0.9);
    }
    let fireworks = 0, fireT = 0;

    // Desktop browser preview support: direct 3D camera-to-orb raycast hover & click when not in XR
    const _raycaster = new Raycaster();
    const _localRay = new Ray();
    const _invFree = new Matrix4();
    const _ndc = new Vector2();
    const _dom = world?.renderer?.domElement ?? null;
    const _cam = world?.camera ?? null;
    let desktopHover = -1;
    let desktopPick = -1;

    function castSongOrb(ev) {
      if (!_dom || !_cam || !songOrbs.active || world?.renderer?.xr?.isPresenting) return -1;
      const rect = _dom.getBoundingClientRect();
      if (!rect.width || !rect.height) return -1;
      _ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      _raycaster.setFromCamera(_ndc, _cam);
      free.updateWorldMatrix(true, false);
      _invFree.copy(free.matrixWorld).invert();
      _localRay.copy(_raycaster.ray).applyMatrix4(_invFree);
      return songOrbs.rayTest(_localRay);
    }
    const onDesktopMove = (ev) => {
      desktopHover = castSongOrb(ev);
      if (_dom) _dom.style.cursor = desktopHover >= 0 ? 'pointer' : '';
    };
    const onDesktopDown = (ev) => {
      if (ev.button !== 0) return;
      const idx = castSongOrb(ev);
      if (idx >= 0) { desktopHover = idx; desktopPick = idx; }
    };
    if (_dom && _cam) {
      _dom.addEventListener('pointermove', onDesktopMove);
      _dom.addEventListener('pointerdown', onDesktopDown);
    }

    function updateSongPicker(dt, beatPulse = 0) {
      const hoverIdx = songOrbs.active ? desktopHover : -1;
      songOrbs.update(dt, time, eye, reachScale(), H, fx, trackIdx % TRACKS.length, _orbRes, beatPulse, hoverIdx);
      if (desktopPick >= 0 && songOrbs.orbPos(desktopPick, _p)) {
        _orbRes.picked = desktopPick;
        _orbRes.pos = _p;
        desktopPick = -1;
        desktopHover = -1;
        if (_dom) _dom.style.cursor = '';
      }
      if (_orbRes.hovered >= 0 && songOrbs.orbPos(_orbRes.hovered, _p)) {
        audio.previewTrack(_orbRes.hovered, _p);
        applyPalette(_orbRes.hovered);
      }
      if (_orbRes.picked >= 0) {
        const nextIdx = _orbRes.picked;
        trackIdx = nextIdx;
        audio.setTrack(trackIdx);
        applyPalette(trackIdx);
        detonate(_orbRes.pos);
        finishStars.hide();
        songOrbs.hide();
        startSong();
      }
    }

    // ---- the frame ----
    function update(dt, t, touches = [], hands = []) {
      if (disposed) return;
      dt = Math.min(dt, 0.05);
      time += dt;
      syncFrame(); readHead(); readHands(dt, touches, hands);
      let freezeX = false, hold = false;
      if (state.phase === 'play') {
        for (let i = first; i < song.events.length; i++) {
          const ev = song.events[i]; if (ev.t > beatNow + 6) break;
          if (ev.done || (ev.kind !== 'duck' && ev.kind !== 'curtain' && ev.kind !== 'tile' && ev.kind !== 'jump' && ev.kind !== 'pad')) continue;
          if (ev.t > beatNow - 1.5) {
            freezeX = true;
            if ((ev.kind === 'duck' || ev.kind === 'jump' || ev.kind === 'pad') && ev.t < beatNow + 3) hold = true;
          }
        }
      }
      stepCalib(calib, dt, live, { freezeX, hold, min: floorY + 0.75, max: floorY + 2.0 });
      eye.set(calib.x, calib.base, Math.max(0.6, calib.z));
      hitDepth = floorHitZ(eye.z);
      fx.setEye(live);

      // Song Select stays musically calm (zero harmonic clash on orb previews);
      // Pre-game 3-2-1-DANCE! countdown runs BEFORE the song & notes start.
      let dB = 0, kick = 0;
      if (state.phase === 'select') {
        kick = 0.22 + 0.22 * Math.sin(time * 2.4);
      } else if (state.phase === 'countdown') {
        countT += dt;
        const cBeat = countT >= 0 ? countT / BEAT : -1;
        kick = cBeat >= 0 ? Math.max(0, 1 - (((cBeat % 1) + 1) % 1) * 2.5) : 0;
        if (cBeat >= 0) {
          const step = Math.floor(cBeat);
          if (step <= 2 && step > countStep) {
            countStep = step;
            const rs = reachScale();
            popups.spawn(COUNT_KEYS[step], eye.x, eye.y - 0.04 * rs, eye.z - 0.82, 0.44, 0.65, 0.12);
            audio.countIn(step);
            eq.pulse(CYAN, 0.6);
          } else if (step >= 3) {
            countStep = 3;
            const rs = reachScale();
            popups.spawn(COUNT_KEYS[3], eye.x, eye.y - 0.04 * rs, eye.z - 0.82, 0.62, 0.85, 0.12);
            audio.countIn(3);
            eq.pulse(GOLD, 1.0);
            tunnel.ripple(GOLD, 0.9);
            fx.shock(eye.x, eye.z - 0.2, GOLD, 1.3, 0.9);
            state.phase = 'play';
            musicT = 0; beatNow = 0; prevBeat = 0;
            audio.restart();
            musicT = audio.clock(0);
            audio.pump(musicT);
            kick = 1;
          }
        }
      } else {
        musicT = audio.clock(musicT + dt);
        prevBeat = beatNow; beatNow = musicT / BEAT;
        dB = Math.max(0, Math.min(0.2, beatNow - prevBeat));
        if (!songOrbs.active) audio.pump(musicT);
        kick = songOrbs.active ? (0.22 + 0.22 * Math.sin(time * 2.4)) : Math.max(0, 1 - (((beatNow % 1) + 1) % 1) * 2.5);
      }
      gk = glideFor(eye.z - 0.5);

      if (headSeen && dt > 0) headVy += ((live.y - lastHead.y) / dt - headVy) * Math.min(1, dt * 20);
      lastHead.copy(live); headSeen = true;
      stompPeak = Math.max(Math.abs(headVy), stompPeak * Math.exp(-dt / 0.35));
      jumpVelPeak = Math.max(Math.max(0, headVy), jumpVelPeak * Math.exp(-dt / 0.42));
      jumpLiftPeak = Math.max(Math.max(0, live.y - eye.y), jumpLiftPeak * Math.exp(-dt / 0.42));
      const hdx = live.x - eye.x, leanFade = Math.exp(-dt / 0.9);
      leanPeakL = Math.max(-hdx, leanPeakL * leanFade); leanPeakR = Math.max(hdx, leanPeakR * leanFade);

      // song sections & end/fail flows
      if (state.phase === 'play') {
        while (secIdx + 1 < song.sections.length && beatNow >= song.sections[secIdx + 1].beat) {
          secIdx++; state.section = song.sections[secIdx].name; audio.setSection(state.section);
          if (state.section === 'drop' || state.section === 'peak' || state.section === 'floor') {
            const sCol = state.section === 'floor' ? 0xffffff : GOLD;
            audio.drop(); eq.flashGold(); eq.pulse(sCol, 1.2);
            fx.shock(eye.x, Math.min(hitDepth, eye.z - 0.1), sCol, 2.2, 1.4);
            tunnel.ripple(sCol, 1.2);
          }
        }
        const nx = song.sections[secIdx + 1];
        if (nx && (nx.name === 'drop' || nx.name === 'peak' || nx.name === 'floor') && beatNow >= nx.beat - 4 && riserAt !== nx.beat) { riserAt = nx.beat; audio.riser(4, nx.name); if (nx.name === 'floor') audio.dive(); }
        state.progress = Math.max(0, Math.min(1, (beatNow - songStart) / (song.end - songStart)));
        if (beatNow >= song.end + 1) endSong();
      } else if (state.phase === 'over' || state.phase === 'failed') {
        state.overT += dt;
        fireT -= dt;
        if (fireworks > 0 && fireT <= 0) {
          fireworks--; fireT = 0.45;
          const fx0 = eye.x + (Math.random() - 0.5) * 1.6, fy0 = eye.y + 0.3 + Math.random() * 0.5, fz0 = eye.z - 0.8 - Math.random() * 0.6;
          const fCol = RAINBOW[Math.floor(Math.random() * RAINBOW.length)];
          fx.shards(fx0, fy0, fz0, fCol, 16, 1.4, 0.022, 1.3, null, 0);
          fx.sparks(fx0, fy0, fz0, fCol, 40, 1.3, 0.028, 1.6, 0.1);
          fx.confetti(fx0, fy0, fz0, 40, 1.2);
          tunnel.flash(fx0, fy0, fz0, fCol, 2.0);
        }
        const waitAgain = state.phase === 'failed' ? 1.4 : BEAT * 8;
        if (state.overT > waitAgain && !songOrbs.active) songOrbs.show();
      }

      // ---- the toys ----
      fx.begin(); poseGates.begin(); toys.begin(); rails.begin(Math.max(0, 1 - (((beatNow % 1) + 1) % 1) * 3), time);
      for (const side of SIDES) H[side].aimK = 0;
      clapMesh.visible = false;
      stretchActive = false; stretchLiveProg = 0;
      for (const side of SIDES) { const h = H[side]; if (h.riding?.done) { h.riding = null; audio.ride(side, false); } }
      let drumCueActive = false, railSoonL = false, railSoonR = false;
      if (state.phase === 'play') {
        const evs = song.events;
        while (first < evs.length && evs[first].done) first++;
        for (let i = first; i < evs.length; i++) {
          const ev = evs[i];
          if (ev.t > beatNow + 10) break;
          if (ev.done) continue;
          if (ev.kind === 'rail') {
            if (beatNow >= ev.t0 - 1.2 && beatNow <= ev.t1 + 0.1) {
              if (ev.hand === 'L') railSoonL = true; else railSoonR = true;
            }
            updateRail(ev, dB);
          } else if (ev.kind === 'drum' || ev.kind === 'chime') {
            if (ev.hit < 0 && ev.missT < 0 && ev.t >= beatNow - 0.6 && ev.t <= beatNow + 2.0) drumCueActive = true;
            updateDrum(ev);
          } else if (ev.kind === 'swipe') {
            if (ev.hit < 0 && ev.missT < 0 && ev.t >= beatNow - 0.6 && ev.t <= beatNow + 2.0) drumCueActive = true;
            updateSwipe(ev);
          } else if (ev.kind === 'stretch') updateStretch(ev, dt);
          else if (ev.kind === 'clap') updateClap(ev, dt);
          else if (ev.kind === 'tile' || ev.kind === 'jump' || ev.kind === 'pad') updateTile(ev, dt);
          else updatePoseGate(ev, dB, dt, kick);
        }
      }
      if (finishStars.active) {
        finishStars.update(dt, time, eye, reachScale(), fx, (idx, pos) => audio.pearl(pos, idx * 2));
      }
      if (songOrbs.active) updateSongPicker(dt, kick);
      audio.setStretch(stretchLiveProg, state.phase === 'play' && stretchActive);
      audio.setDrumCue(state.phase === 'play' && drumCueActive);
      audio.setRailSoon(state.phase === 'play' && railSoonL, state.phase === 'play' && railSoonR);
      for (const side of SIDES) {
        const h = H[side];
        if (h.riding && (!h.seen || beatNow > h.riding.t1 + 0.1)) { h.riding = null; audio.ride(side, false); }
        if (!h.riding) h.rideK = Math.max(0, h.rideK - dt * 4);
      }

      // ---- hands: silk ribbons, magnetic tethers, 3D rail collars, mirror stage lights ----
      const bothRiding = !!(H.left.riding && H.right.riding && H.left.seen && H.right.seen);
      audio.setHarmony(state.phase === 'play' && bothRiding);
      for (const side of SIDES) {
        const h = H[side];
        const hex = HAND_HEX[side];
        const riding = !!h.riding, rh = riding ? RAIL_HEX[h.riding.hand] : hex;
        h.flash = Math.max(0, h.flash - dt * 4);
        h.popK = Math.max(0, h.popK - dt * 4.8);
        if (!h.seen) {
          tunnel.setHandLight(side, 0, floorY, 0, hex, 0);
          continue;
        }
        ribbons[side].push(h.p.x, h.p.y, h.p.z, h.speed, live, dt, riding || h.rideK > 0 ? h.ridePt : null, rh, h.rideK, h.popK);

        // Live hand light reflection cast onto the glossy mirror concert stage!
        const handLum = 0.35 + (riding ? 1.15 : 0) + h.popK * 1.1 + h.flash * 0.55;
        tunnel.setHandLight(side, h.p.x, h.p.y, h.p.z, bothRiding ? GOLD : rh, handLum);

        if (!handGlow.active) fx.orb(h.p.x, h.p.y, h.p.z, 0.016 * (1 + state.flow * 0.08 + h.popK * 0.35), hex, 1);
        if (!handGlow.active) fx.glow(h.p.x, h.p.y, h.p.z, 0.12 + state.flow * 0.03 + (riding ? 0.09 : 0) + h.popK * 0.08, hex, 0.55 + h.popK * 0.35);
        fx.floorPool(h.p.x, h.p.z, 0.32 + state.flow * 0.06 + (riding ? 0.18 : 0), riding ? rh : hex, 0.14 + (riding ? 0.28 : 0) + h.popK * 0.22 + state.flow * 0.03);

        // Magnetic pre-lock energy tether + target ring when your hand reaches near a rail
        if (h.aimK > 0.04) {
          fx.tether(h.p.x, h.p.y, h.p.z, h.aimPt.x, h.aimPt.y, h.aimPt.z, 0.016 + 0.022 * h.aimK, h.aimHex, 0.45 + 0.65 * h.aimK);
          fx.ring(h.aimPt.x, h.aimPt.y, h.aimPt.z, 0.05 + 0.06 * (1 - h.aimK), h.aimHex, 0.3 + 0.65 * h.aimK);
          fx.glow(h.aimPt.x, h.aimPt.y, h.aimPt.z, 0.08, h.aimHex, 0.35 * h.aimK);
        }
        // Rail-aligned 3D collar + blazing white-hot plasma contact core right at your palm
        if (riding) {
          const rKick = Math.max(0, 1 - (((beatNow % 1) + 1) % 1) * 3);
          fx.ringAt(h.ridePt.x, h.ridePt.y, h.ridePt.z, h.rideTan.x, h.rideTan.y, h.rideTan.z, 0.088 * (1 + 0.22 * rKick + 0.35 * h.popK), bothRiding ? GOLD : rh, 0.95);
          fx.orb(h.ridePt.x, h.ridePt.y, h.ridePt.z, 0.025 + h.popK * 0.014, 0xffffff, 1);
          fx.glow(h.ridePt.x, h.ridePt.y, h.ridePt.z, 0.24 + 0.08 * rKick + h.popK * 0.14, bothRiding ? GOLD : rh, 0.85);
        }
        if (h.lockT > 0) {
          h.lockT = Math.max(0, h.lockT - dt);
          const k = h.lockT / 0.35;
          fx.ringAt(h.ridePt.x, h.ridePt.y, h.ridePt.z, h.rideTan.x, h.rideTan.y, h.rideTan.z, 0.07 + (1 - k) * 0.24, 0xffffff, k);
        }
        if (state.flow >= 2) {
          h.sparkT -= dt * Math.min(3, 0.5 + h.speed) * (state.flow - 1);
          if (h.sparkT <= 0) { h.sparkT = 0.05; fx.sparks(h.p.x, h.p.y, h.p.z, state.flow >= 3 ? RAINBOW[Math.floor(time * 7) % RAINBOW.length] : hex, 1, 0.15, 0.016, 2.2, -0.05); }
        }
      }

      // Two-Hand Harmony Beam: golden-iridescent energy bridge connecting both hands during dual-rail rides!
      if (bothRiding) {
        const L = H.left.ridePt, R = H.right.ridePt;
        fx.tether(L.x, L.y, L.z, R.x, R.y, R.z, 0.036 + 0.016 * kick, GOLD, 0.95);
        fx.tether(L.x, L.y, L.z, R.x, R.y, R.z, 0.013 + 0.006 * kick, 0xffffff, 0.9);
        if (Math.random() < dt * 22) {
          fx.sparks((L.x + R.x) * 0.5, (L.y + R.y) * 0.5, (L.z + R.z) * 0.5, GOLD, 2, 0.45, 0.018, 0.65, 0.12);
        }
      }

      // Floor Drop coming: arrows slide down the wall (look down!)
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
      if (floorK > 0.05) {
        const side = live.x - eye.x < -LEAN_IN * 0.7 ? -1 : live.x - eye.x > LEAN_IN * 0.7 ? 1 : 0;
        const mhex = side < 0 ? RED : side > 0 ? GREEN : 0xffffff;
        const beatB = 1 + 0.08 * kick;
        // Bright DDR-style Left & Right Receptor Pads anchored right at your standing Hit Line!
        const recLCol = side < 0 ? 0xffffff : RED;
        const recRCol = side > 0 ? 0xffffff : GREEN;
        fx.tile(eye.x - LANE, hitDepth, 0.52 * beatB, 0.48 * beatB, recLCol, (side < 0 ? 1.65 : 0.95) * floorK, 0.009);
        fx.tile(eye.x + LANE, hitDepth, 0.52 * beatB, 0.48 * beatB, recRCol, (side > 0 ? 1.65 : 0.95) * floorK, 0.009);
        fx.floorPool(eye.x - LANE, hitDepth, side < 0 ? 0.85 : 0.52, RED, (side < 0 ? 1.1 : 0.42) * floorK);
        fx.floorPool(eye.x + LANE, hitDepth, side > 0 ? 0.85 : 0.52, GREEN, (side > 0 ? 1.1 : 0.42) * floorK);
        // Upgraded bright live Standing Position Beacon so you always see exactly where your feet/body are!
        const hopPop = 1 + Math.min(0.45, Math.max(0, live.y - eye.y) * 4.5);
        fx.floorPool(live.x, hitDepth, 0.56 * hopPop, mhex, 1.15 * floorK);
        fx.tile(live.x, hitDepth, 0.28 * hopPop, 0.28 * hopPop, mhex, 1.35 * floorK, 0.016);
        fx.tile(live.x, hitDepth, 0.14 * hopPop, 0.14 * hopPop, 0xffffff, 1.2 * floorK, 0.018);
      }

      // Hand glow shader: swells with energy while riding & flashes white-hot on every Beat-Pearl pop!
      for (const side of SIDES) {
        const h = H[side], L = glowLook[side];
        L.hex = bothRiding ? GOLD : (h.riding ? RAIL_HEX[h.riding.hand] : HAND_HEX[side]);
        L.k = h.seen ? 0.8 + state.flow * 0.08 + (h.riding ? 0.5 : 0) + h.flash * 0.9 : 0;
        L.ride = h.rideK;
        L.pop = Math.max(h.popK, h.flash * 0.65);
      }
      handGlow.update(glowLook);
      updateComets(dt);
      popups.update(dt, live);

      // Energy flash decay & gentle low-energy rally pulse
      state.energyFlash = Math.max(0, state.energyFlash - dt * 3.0);
      state.lowPulse = (state.phase === 'play' && state.energy < 25) ? (0.5 + 0.5 * Math.sin(time * 9)) : 0;
      if (state.phase === 'play' && state.energy < 25 && kick > 0.7) eq.pulse(0xff3b6b, 0.32);

      // ---- cosmic concert stage, aurora sky, and Sound Halo ----
      rails.end(); toys.update(dt); toys.end(); fx.update(dt); fx.end();
      const ringX = eye.x, ringY = eye.y - 0.22;
      const rideAmt = bothRiding ? 1.0 : (H.left.riding || H.right.riding || stretchActive ? 0.65 : 0);
      eq.update(dt, ringX, ringY, kick, rideAmt > 0 ? 0.85 + 0.15 * rideAmt : 0.15, state.flow, time);

      let toFloor = 0;
      const nx = song.sections[secIdx + 1];
      if (state.phase === 'play' && (state.section === 'floor' || (nx?.name === 'floor' && beatNow > nx.beat - 6))) toFloor = 1;
      floorK += (toFloor - floorK) * Math.min(1, dt * 2);
      const flowHex = state.flow >= 4 ? RAINBOW[Math.floor(beatNow) % RAINBOW.length] : FLOW_HEX[state.flow];
      tunnel.update(dt, floorY, beatNow, kick, eye.x, floorK, flowHex, hitDepth);
      free.updateWorldMatrix(true, false); win.update(live, free.matrixWorld);
      hud.draw(state);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (_dom) {
        _dom.removeEventListener('pointermove', onDesktopMove);
        _dom.removeEventListener('pointerdown', onDesktopDown);
        _dom.style.cursor = '';
      }
      audio.dispose(); handGlow.dispose();
      rails.dispose(); poseGates.dispose(); toys.dispose(); popups.dispose(); songOrbs.dispose(); finishStars.dispose(); ribbons.left.dispose(); ribbons.right.dispose(); fx.dispose(); eq.dispose(); hud.dispose();
      tunnel.dispose(); win.dispose(); eqGroup.removeFromParent();
      clapMesh.removeFromParent(); clapGeo.dispose(); clapMat.dispose();
      clapRingGeo.dispose(); clapRingMat.dispose();
      studio.dispose();
      free.removeFromParent();
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
    }

    openSelect();
    const api = {
      update, dispose, state, eye, live, free, group,
      get disposed() { return disposed; },
      get beat() { return beatNow; },
      get song() { return song; },
      get records() { return records; },
      hand(side, p) { H[side].override = p ? new Vector3(p.x, p.y, p.z) : null; },
      head(p) { headOverride = p ? { ...p } : null; },
      skipTo(b) {
        if (state.phase === 'select') startSong();
        if (state.phase === 'countdown') { state.phase = 'play'; countStep = 3; }
        musicT = b * BEAT; beatNow = b; audio.seek(musicT);
        for (const ev of song.events) {
          if ((ev.t1 ?? ev.t) < b - 1) { ev.done = true; if (ev.slot >= 0) { slotUsed[ev.slot] = 0; ev.slot = -1; } }
          else if (ev.kind === 'rail' && ev.t0 < b) ev.nextPearl = Math.max(ev.nextPearl, Math.ceil(b * 2) / 2);
        }
      },
      railPoint(id, b = beatNow) { const ev = song.events.find(e => e.id === id); return ev ? railPoint(ev, b, new Vector3()) : null; },
      drumPoint(id) { const ev = song.events.find(e => e.id === id); return ev ? drumPos(ev, new Vector3()) : null; },
      swipePoint(id) { const ev = song.events.find(e => e.id === id); return ev ? swipePos(ev, new Vector3()) : null; },
      stretchPoints(id) {
        const ev = song.events.find(e => e.id === id);
        if (!ev) return null;
        const l = new Vector3(), r = new Vector3();
        stretchAnchors(ev, l, r);
        return { left: l, right: r, style: ev.style };
      },
      clapPoint() { return clapPos(new Vector3()); },
      songOrbPoint(idx) { return songOrbs.orbPos(idx, new Vector3()); },
      tilePoint(id) { const ev = song.events.find(e => e.id === id); return ev ? tilePos(ev, new Vector3()) : null; },
      poseTargets(id) {
        const ev = song.events.find(e => e.id === id);
        if (!ev || !ev.poseKey) return null;
        const h = new Vector3(), l = new Vector3(), r = new Vector3();
        const info = poseGates.targets(ev.poseKey, eye.x, eye.y, floorY, eye.z - 0.14, h, l, r);
        return { poseKey: ev.poseKey, scale: info.scale, head: h, left: l, right: r };
      },
      setEnergy(v) { state.energy = Math.max(0, Math.min(100, v)); if (state.energy <= 0) failSong(); },
      get handsGlow() { return handGlow.active; },
      get lean() { return [leanPeakL, leanPeakR, live.x - eye.x, eye.x]; },
      get musicOn() { return audio.ready(); },
      get floorK() { return floorK; },
      get track() { return audio.track?.name ?? null; },
      endSong() { songStart = Math.min(songStart, beatNow - 1); song.end = beatNow - 1; },
      againOn: () => songOrbs.active,
      finishStarsOn: () => finishStars.active,
      ghostHintOn: () => songOrbs.ghostVisible,
      counts: () => ({ rails: slotUsed.reduce((a, b) => a + b, 0), poses: poseGates.counts(), toys: toys.counts(), popups: popups.counts(), ...fx.counts() }),
    };
    if (import.meta.env?.DEV) window.__beatflow = api;
    return api;
  },
};

function segDist(a, b, x, y, z) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const l2 = abx * abx + aby * aby + abz * abz;
  let u = l2 > 1e-12 ? ((x - a.x) * abx + (y - a.y) * aby + (z - a.z) * abz) / l2 : 0;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  const dx = a.x + abx * u - x, dy = a.y + aby * u - y, dz = a.z + abz * u - z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
