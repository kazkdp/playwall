// Sky Rescue (Flumpkin Sky Rescue) — Complete PlayWall VR/MR Game.
// Combines the bare-hand auto-height brass-rail wall slingshot (ported from slingshot)
// with Flumpkin characters, home pods, and meadow village (ported from fluffkin) inside
// a vibrant, pure-Three.js living sky world (zero Havok WASM, < 28 draw calls, 72-90 FPS).
// Tier 1 + 2 Polish: Pixar SSS teardrop balloons, anti-jitter 48ms release buffer, invisible
// bullet magnetism, Overcharged Golden Shots, glowing orb ribbon trails, critical jelly-tank
// weak spots, real-hand passthrough cutout, real-room furniture ember bounces, and choreographed waves.
import {
  Group, InstancedMesh, MeshStandardMaterial,
  Vector3, Quaternion, Matrix4, Color,
} from '@iwsdk/core';
import { animateSpillIn } from '../kit.js';
import {
  AMMO_TYPES, GRAVITY,
  clampRailHeight, computeVerticalFraming,
  computePseudoHapticPull, computeSlingshotLaunch,
  computeTriSplitVelocities, closestPointOnSeg,
  createPullStabilizer, applyBulletMagnetism,
} from './ballistics.js';
import { createSlingshotRig } from './slingshot-rig.js';
import { createSkyRescueAudio } from './audio.js';
import { createSkyWorld, stencilIn } from './world.js';
import { createFlumpkinSystem, FLUFF_COLOURS } from './flumpkins.js';
import { createTargetSystem } from './targets.js';
import { loadSkyModels } from './models.js';
import { createAllyBalloon } from './ally-balloon.js';
import { createFeel } from './feel.js';
import { createBurrGeometry } from './burr.js';
import { createVfxSystem } from './vfx.js';
import { createHandCutout } from './hand-cutout.js';

const MAX_PULL = 0.82;
const RELOAD_DELAY = 0.32;
const MAX_PROJ = 12;
const MAX_VILLAGERS = 6;

const _v0 = new Vector3();
const _v1 = new Vector3();
const _cMin = new Vector3();
const _cMax = new Vector3();
const _headWorld = new Vector3();
const _headLocal = new Vector3();
const _viewerWorld = new Vector3();
const _spinQ = new Quaternion();
const _spinAxis = new Vector3(0.6, 0.3, 0.74).normalize();
const _lookWorld = new Vector3();
const _scaleScratch = new Vector3();
const _quat = new Quaternion();
const _mat4 = new Matrix4();
const _col = new Color();
const _zero = new Vector3(0, 0, 0);
const _hitPt = { x: 0, y: 0, z: 0, t: 0 };

export default {
  create({ PW, PH, group, world = null, head = null, listener = null, origin = null, room = null }) {
    const hasStencil = Boolean(
      world?.renderer?.getContext?.()?.getContextAttributes?.()?.stencil
      ?? world?.renderer?.getContextAttributes?.()?.stencil
      ?? true,
    );

    // ---- 1. Wall <-> World Transform Sync ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const toWall = new Matrix4().copy(toWorld).invert();
    const wallPos = new Vector3();
    const wallQ = new Quaternion();
    let roomFloorY = -1.35;

    function readFrame() {
      toWall.copy(toWorld).invert();
      toWorld.decompose(wallPos, wallQ, _scaleScratch);
      if (Math.abs(wallPos.y) > 0.25) {
        roomFloorY = -wallPos.y;
      } else if (head && typeof head.getWorldPosition === 'function') {
        head.getWorldPosition(_v0);
        roomFloorY = (_v0.y - 1.35) - wallPos.y;
      } else {
        roomFloorY = -1.35;
      }
    }
    readFrame();

    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) {
      group.add(free);
    } else {
      free.position.copy(wallPos);
      free.quaternion.copy(wallQ);
      free.updateMatrixWorld(true);
    }

    let openHeadY = null;
    if (head && typeof head.getWorldPosition === 'function') {
      head.getWorldPosition(_v0).applyMatrix4(toWall);
      if (Number.isFinite(_v0.y)) openHeadY = _v0.y;
    }
    let framing = computeVerticalFraming(clampRailHeight(openHeadY, PH), PH, roomFloorY, PW);

    // ---- 2. Subsystems ----
    const skyWorld = createSkyWorld({ PW, PH, freeGroup: free, meadowY: framing.meadowY, useStencil: hasStencil });
    const rig = createSlingshotRig({ PW, PH, freeGroup: free });
    const audio = createSkyRescueAudio({ listener, parent: free });
    const handCutout = createHandCutout(world);
    const clip = m => (hasStencil ? stencilIn(m) : m);
    const flumpkins = createFlumpkinSystem({ parent: skyWorld.worldGroup, stencilIn: clip });
    const vfx = createVfxSystem({ worldParent: skyWorld.worldGroup, roomParent: free, stencilIn: clip });
    const skyModels = loadSkyModels();
    const feel = createFeel({ worldParent: skyWorld.worldGroup, roomParent: free, stencilIn: clip, audio });
    const targets = createTargetSystem({
      models: skyModels,
      feel,
      worldParent: skyWorld.worldGroup,
      roomParent: free,
      stencilIn: clip,
      flumpkinSys: flumpkins,
      worldSys: skyWorld,
      vfx,
      audio,
    });
    const ally = createAllyBalloon({
      worldParent: skyWorld.worldGroup, roomParent: free, stencilIn: clip, models: skyModels, vfx, audio,
    });
    const _palms = [null, null, null, null];
    const _palmPts = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    if (import.meta.env.DEV) {
      window.__skyRescue = {
        ally: () => ally.spawn(framing),
        allyState: () => ally.state.state,
        push: () => ally.push(),
        clear: () => targets.screenClear(),
        lit: () => skyWorld.pods.filter(q => q.litTarget > 0).length,
        villagers: () => villagers.length,
        counts: () => ({ bouquets: targets.bouquets.filter(b => b.active && b.state === 'rising').length, ships: targets.airshipPool.filter(x => x.active && x.state === 'cruising').length, plane: targets.copter.active }),
        wave: () => (F.blimps ? WAVES[waveIdx].name : 'balloons'),
        round: (n) => { if (n) startRound(n); return { ...round }; },
        finish: () => { round.saved = ROUND_GOAL - 1; countSave(1); },
        spawn: (k) => (k === 'blimp' ? !!targets.spawnAirship(framing, {}) : k === 'plane' ? targets.spawnCopter(framing) : !!targets.spawnBalloonBouquet(framing)),
      };
    }

    // Scan real-room furniture (SceneUnderstandingSystem via room.furniture) for living-room ember bounces!
    const roomBoxes = [];
    let furnitureScanTimer = 0.5;
    function refreshRoomSurfaces() {
      roomBoxes.length = 0;
      const list = room?.furniture?.() ?? [];
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        if (!f?.min || !f?.max) continue;
        _cMin.set(f.min[0], f.min[1], f.min[2]).applyMatrix4(toWall);
        _cMax.set(f.max[0], f.max[1], f.max[2]).applyMatrix4(toWall);
        const minX = Math.min(_cMin.x, _cMax.x);
        const maxX = Math.max(_cMin.x, _cMax.x);
        const minZ = Math.min(_cMin.z, _cMax.z);
        const maxZ = Math.max(_cMin.z, _cMax.z);
        const topY = Math.max(_cMin.y, _cMax.y);
        if (maxZ > 0.05) {
          roomBoxes.push({ minX, maxX, minZ, maxZ, topY });
        }
      }
      vfx.setRoomSurfaces(roomFloorY, roomBoxes);
    }

    // ---- 3. Batched Flying Projectile Pool (1 InstancedMesh = 1 draw call!) ----
    const projGeo = createBurrGeometry(); // our own spiky seed burrs (burr.js)
    const projMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, emissive: 0x202020 });
    const projInst = new InstancedMesh(projGeo, projMat, MAX_PROJ);
    projInst.frustumCulled = false;
    projInst.renderOrder = 12;
    free.add(projInst);

    const projectiles = Array.from({ length: MAX_PROJ }, () => ({
      active: false,
      type: 'berry',
      overcharged: false,
      x: 0, y: 0, z: 0,
      px: 0, py: 0, pz: 0,
      vx: 0, vy: 0, vz: 0,
      radius: 0.056,
      hitBonus: 0.16,
      age: 0,
      trailCd: 0,
      canSplit: false,
      hitIds: new Set(),
    }));
    let projCursor = 0;

    function spawnProjectile(type, startPos, vel, { canSplit = null, overcharged = false } = {}) {
      const spec = AMMO_TYPES[type] ?? AMMO_TYPES.berry;
      const p = projectiles[projCursor];
      const idx = projCursor;
      projCursor = (projCursor + 1) % MAX_PROJ;

      p.active = true;
      p.type = type;
      p.overcharged = overcharged;
      p.x = startPos.x; p.y = startPos.y; p.z = startPos.z;
      p.px = startPos.x; p.py = startPos.y; p.pz = startPos.z;
      p.vx = vel.x; p.vy = vel.y; p.vz = vel.z;
      p.radius = spec.radius * (overcharged ? 1.18 : 1.0);
      p.hitBonus = spec.hitBonus + (overcharged ? 0.06 : 0);
      p.age = 0;
      p.trailCd = 0;
      p.canSplit = canSplit ?? (spec.splitCount > 0);
      p.hitIds.clear();

      _col.setHex(overcharged ? 0xffe066 : spec.color);
      projInst.setColorAt(idx, _col);
      if (projInst.instanceColor) projInst.instanceColor.needsUpdate = true;
      return p;
    }

    function triggerTriSplit(proj) {
      if (!proj || !proj.active || !proj.canSplit) return false;
      proj.canSplit = false;
      const vels = computeTriSplitVelocities({ x: proj.vx, y: proj.vy, z: proj.vz }, 0.13);
      proj.vx = vels[0].x; proj.vy = vels[0].y; proj.vz = vels[0].z;
      const originPos = { x: proj.x, y: proj.y, z: proj.z };
      spawnProjectile('split', originPos, vels[1], { canSplit: false, overcharged: proj.overcharged });
      spawnProjectile('split', originPos, vels[2], { canSplit: false, overcharged: proj.overcharged });
      vfx.burstConfetti(proj.x, proj.y, proj.z, 8, 0xff6bd6);
      audio.playTriSplit(originPos);
      return true;
    }

    // ---- 4. Grateful Meadow Villagers ----
    const villagers = [];
    let villageCheerTimer = 0;

    function evictVillager(evictedF) {
      const idx = villagers.findIndex(v => v.f === evictedF);
      if (idx >= 0) villagers.splice(idx, 1);
    }

    // A rescued Flumpkin cheers in front of its house, then walks in and the light comes on
    // (Kas 2026-12-11: villagers milling about outside were confusing).
    function enterHouse(i) {
      const v = villagers[i];
      villagers.splice(i, 1);
      const pod = skyWorld.pods[v.podIdx];
      flumpkins.release(v.f);
      if (!pod) return;
      skyWorld.lightUpPod(v.podIdx);
      vfx.burstConfetti(pod.x, pod.y + pod.radius * 0.4, pod.z + pod.radius, 12, pod.colorHex);
      audio.playFlumpkinChirp('happy', { x: pod.x, y: pod.y, z: pod.z });
    }

    function addVillager(podIdx, fromFlumpkin = null) {
      if (!fromFlumpkin) return;
      if (villagers.length >= MAX_VILLAGERS) enterHouse(0);
      const pod = skyWorld.pods[podIdx >= 0 ? podIdx : (villagers.length % skyWorld.pods.length)];
      const f = fromFlumpkin ?? flumpkins.allocate({
        x: pod.x + (Math.random() - 0.5) * 0.5,
        y: pod.y,
        z: pod.z + pod.radius + 0.22,
        radius: 0.175,
        colorHex: FLUFF_COLOURS[villagers.length % FLUFF_COLOURS.length],
        mood: 'happy',
        action: 'idle',
        role: 'villager',
        homePodIdx: pod.index,
        onEvict: evictVillager,
      });
      if (!f) return;
      f.role = 'villager';
      f.onEvict = evictVillager;
      f.x = pod.x;
      f.y = pod.y;
      f.z = pod.z + pod.radius + 0.2;
      f.mood = 'happy';
      f.action = 'cheer';
      f.chuteScale = 0;
      f.tilt = 0;
      villagers.push({ f, podIdx: pod.index, t: 0, hopCd: 0 });
    }

    // ---- 5. Progression & Choreographed Living Day Loop (Zero Menus) ----
    const state = {
      rescued: 0,
      streak: 0,
      bestStreak: rig.bestStreak,
      ammo: 'berry',
      railY: rig.railY,
    };

    // ---- Rescue rounds (Kas, 2026-12-11): save 10 Flumpkins per round; each round adds one new
    // thing (2 blimps, 3 biplanes + ally balloon, 4 storm + crates, every 5th a boss blimp).
    // Stars per round: 1 for finishing, +1 for a streak of 4, +1 for a streak of 8. No fail state.
    const ROUND_GOAL = 10;
    const CELEBRATE_TIME = 9.0;
    const store = (() => { try { return window.localStorage; } catch { return null; } })();
    const readNum = (k) => { try { return Number(store?.getItem(k) ?? 0) || 0; } catch { return 0; } };
    const writeNum = (k, v) => { try { store?.setItem(k, String(v)); } catch { /* ignore */ } };
    let totalSaved = readNum('playwall_skyrescue_saved');
    let totalStars = readNum('playwall_skyrescue_stars');
    const round = { n: 1, saved: 0, bestStreak: 0, celebrateT: 0 };
    let dayBase = 0;
    const F = { blimps: false, planes: false, ally: false, storm: false, crates: false, boss: false };
    function setRoundFeatures() {
      const r = round.n;
      F.blimps = r >= 2;
      F.planes = r >= 3;
      F.ally = r >= 3;
      F.storm = r >= 4;
      F.crates = r >= 4;
      F.boss = r % 5 === 0;
    }
    setRoundFeatures();
    rig.setRound(0, ROUND_GOAL, totalStars);
    let firstBouquetSpawned = false;
    let bossSpawnedInCycle = false;
    let queuedSpecialAmmo = null;
    let reloadTimer = 0;
    let balloonSpawnTimer = 0.8;
    let airshipSpawnTimer = 3.8;
    let copterSpawnTimer = 9.0;
    let stormSpawnTimer = 14.0;
    let pinataSpawnTimer = 18.0;
    let allyCd = 40.0;
    // Wave pacing (Kas/Gemini brief 2026-12-11): at most 1-2 target types at a time.
    // A = balloon clusters, B = jelly blimps, C = wind-up biplanes, D = blimp + biplanes.
    const WAVES = [
      { name: 'balloons', dur: 20, bouquets: -1, blimps: 0, planes: false },
      { name: 'blimps', dur: 18, bouquets: 2, blimps: 2, planes: false },
      { name: 'balloons', dur: 20, bouquets: -1, blimps: 0, planes: false },
      { name: 'biplanes', dur: 16, bouquets: 2, blimps: 0, planes: true },
      { name: 'balloons', dur: 20, bouquets: -1, blimps: 0, planes: false },
      { name: 'mix', dur: 16, bouquets: 0, blimps: 1, planes: true },
    ];
    let waveIdx = 0;
    let waveT = WAVES[0].dur;
    let elapsed = 0;
    let disposed = false;

    function lobSpecialAmmo(sx, sy, sz, rewardType) {
      vfx.launchAmmoLob(sx, sy, sz, rig.anchorPos, rewardType, (arrivedType) => {
        if (disposed) return;
        if (!rig.pulling) {
          rig.setAmmoType(arrivedType);
          rig.setLoaded(true, true);
          rig.triggerCatchRecoil();
          state.ammo = arrivedType;
        } else {
          queuedSpecialAmmo = arrivedType;
        }
        audio.playAmmoCatch(rig.anchorPos);
        buzzHands(0.32, 22);
      });
    }

    function triggerVillageCheer(x, y, z) {
      villageCheerTimer = 2.4;
      audio.playVillageCheer({ x, y, z });
      for (const v of villagers) {
        v.f.mood = 'happy';
        v.f.action = 'cheer';
        flumpkins.bounce(v.f, 5.2);
      }
    }

    function onRescueSuccess(info) {
      state.rescued++;
      state.streak++;
      rig.setScore(state.rescued, state.streak);
      state.bestStreak = rig.bestStreak;
      countSave(1);

      if (info?.flumpkin) {
        addVillager(info.podIdx, info.flumpkin);
      }
      triggerVillageCheer(info?.x ?? 0, info?.y ?? framing.meadowY, info?.z ?? -9.4);

      if (state.streak > 0 && state.streak % 3 === 0) {
        const rewardType = state.streak % 6 === 0 ? 'star' : 'split';
        const thrower = villagers[Math.floor(Math.random() * villagers.length)];
        const sx = thrower ? thrower.f.x : 0;
        const sy = thrower ? thrower.f.y + 0.5 : framing.meadowY + 0.5;
        const sz = thrower ? thrower.f.z : -9.4;
        lobSpecialAmmo(sx, sy, sz, rewardType);
      }
    }

    function onShipDefeated(ship) {
      if (ship.isBoss) {
        vfx.launchLivingRoomFireworks(
          ship.x, ship.y, ship.z, 6, _headLocal, PW, PH,
          (pos) => audio.playFireworkBurst(pos),
        );
        triggerVillageCheer(0, framing.meadowY, -9.4);
        countSave(2); // the boss blimp frees two more Flumpkins
      } else {
        state.rescued++;
        state.streak++;
        rig.setScore(state.rescued, state.streak);
        state.bestStreak = rig.bestStreak;
      }
    }

    function countSave(n) {
      totalSaved += n;
      writeNum('playwall_skyrescue_saved', totalSaved);
      if (round.celebrateT > 0) return; // leftovers popped by the round-end barrage
      round.saved = Math.min(ROUND_GOAL, round.saved + n);
      round.bestStreak = Math.max(round.bestStreak, state.streak);
      rig.setRound(round.saved, ROUND_GOAL, totalStars);
      // one slow day per round: morning -> golden afternoon as the houses fill (Kas: cycle was too fast)
      skyWorld.setActProgress(dayBase + (round.saved / ROUND_GOAL) * 2.2);
      if (round.saved >= ROUND_GOAL) finishRound();
    }

    function finishRound() {
      const stars = 1 + (round.bestStreak >= 4 ? 1 : 0) + (round.bestStreak >= 8 ? 1 : 0);
      totalStars += stars;
      writeNum('playwall_skyrescue_stars', totalStars);
      rig.setRound(ROUND_GOAL, ROUND_GOAL, totalStars);
      round.celebrateT = CELEBRATE_TIME;
      targets.screenClear();
      skyWorld.flashSky(1.0);
      skyWorld.setActProgress(dayBase + 3); // lantern night for the firework show
      triggerVillageCheer(0, framing.meadowY, -9.4);
      // the festival firework show: two volleys of big sky shells + rockets into the room
      const fwAudio = (pos) => audio.playFireworkBurst(pos);
      feel.skyFireworks(0, framing.meadowY + 0.4, -9.0, 7, fwAudio, 7);
      setTimeout(() => { if (!disposed) feel.skyFireworks(0, framing.meadowY + 0.4, -9.5, 7, fwAudio, 7); }, 1800);
      vfx.launchLivingRoomFireworks(0, framing.centerY, -6.5, 4 + stars, _headLocal, PW, PH, fwAudio);
      buzzHands(0.6, 80);
    }

    function startRound(n) {
      round.n = n;
      round.saved = 0;
      round.bestStreak = 0;
      round.celebrateT = 0;
      setRoundFeatures();
      bossSpawnedInCycle = false;
      waveIdx = 0;
      waveT = WAVES[0].dur;
      balloonSpawnTimer = 0.6;
      airshipSpawnTimer = 3.0;
      copterSpawnTimer = 8.0;
      stormSpawnTimer = 12.0;
      allyCd = Math.min(allyCd, 25.0);
      state.streak = 0;
      dayBase += 4; // sunrise of a new day
      skyWorld.setActProgress(dayBase);
      skyWorld.resetPods();
      rig.setRound(0, ROUND_GOAL, totalStars);
    }

    // ---- 6. Forgiving Bare-Hand Grab/Pull with 48 ms Anti-Jitter Stabilizer & Bullet Magnetism ----
    let currentHands = [];
    let prevPullDist = 0;
    // Release is debounced (RELEASE_HOLD) so a one-frame tracking flicker can't fire; the stabilizer
    // looks back past the debounce to the pull from just before the hand opened.
    const RELEASE_HOLD = 0.07;
    const MIN_HOLD = 0.2;
    const MIN_PULL = 0.08;
    const pullStabilizer = createPullStabilizer(0.048 + RELEASE_HOLD);
    const grabState = {
      activeSide: null,
      releaseT: 0,
      holdT: 0,
      lastTensionStep: 0,
      prevGrip: { left: false, right: false },
    };

    function buzzHands(intensity, durationMs = 24) {
      for (let i = 0; i < currentHands.length; i++) {
        currentHands[i]?.buzz?.(intensity, durationMs);
      }
    }

    // Kas 2026-12-11: pinch felt bad and sometimes fired by itself (the SDK's select = pinch).
    // Tracked hands now grab the pouch with a full-hand fist (curl); controllers use the trigger.
    function isHandGripping(h, side) {
      if (!h.hand) return !!h.active;
      const shape = h.shape && typeof h.shape === 'object' ? h.shape : null;
      if (!shape) return false;
      const isHolding = grabState.activeSide === side;
      return (shape.curl ?? 0) > (isHolding ? 0.38 : 0.6);
    }

    function applyPullPose(rawPull, dt = 0.016, h = null) {
      const spec = AMMO_TYPES[rig.currentAmmo] ?? AMMO_TYPES.berry;
      const pseudo = computePseudoHapticPull(rawPull, { maxHandPull: MAX_PULL });
      const launch = computeSlingshotLaunch(rawPull, { maxPull: MAX_PULL, speedMul: spec.speedMul });

      rig.setPullPose(
        pseudo.visualPull,
        pseudo.handPull,
        launch,
        pseudo,
        targets.getAimTargets(),
        framing.meadowY,
      );

      const pullDist = launch.pullDistance;
      const pullSpeed = dt > 0 ? Math.abs(pullDist - prevPullDist) / Math.max(0.008, dt) : 0;
      prevPullDist = pullDist;

      audio.updateStretchAudio(launch.tension, pullSpeed, rig.pouchPos, true);

      const step5cm = Math.floor(pullDist / 0.03); // a tick every 3 cm
      if (step5cm !== grabState.lastTensionStep) {
        const rising = step5cm > grabState.lastTensionStep;
        grabState.lastTensionStep = step5cm;
        if (rising) {
          h?.buzz?.(0.08 + launch.tension * 0.24, 14);
          audio.playTensionTick?.(launch.tension, rig.pouchPos);
          if (launch.tension >= 0.94) h?.buzz?.(0.55, 28);
        }
      }
      return { launch, pseudo };
    }

    function fireFromPull(pullVec) {
      audio.updateStretchAudio(0, 0, rig.pouchPos, false);
      prevPullDist = 0;

      if (!rig.loaded) {
        rig.cancelPull();
        return false;
      }

      const spec = AMMO_TYPES[rig.currentAmmo] ?? AMMO_TYPES.berry;
      const pseudo = computePseudoHapticPull(pullVec, { maxHandPull: MAX_PULL });
      const launch = computeSlingshotLaunch(pullVec, { maxPull: MAX_PULL, speedMul: spec.speedMul });
      if (!launch.canFire) {
        rig.cancelPull();
        return false;
      }

      // Overcharged Golden Shot when released at >= 92% Full-Charge Lock!
      const overcharged = launch.tension >= 0.92;
      _v1.set(
        rig.anchorPos.x + pseudo.visualPull.x,
        rig.anchorPos.y + pseudo.visualPull.y,
        rig.anchorPos.z + pseudo.visualPull.z,
      );

      // Apply subtle invisible bullet magnetism (~44% angular pull inside ~8° cone)
      const assistedVel = applyBulletMagnetism(_v1, launch.velocity, targets.getAimTargets());
      if (overcharged) {
        assistedVel.x *= 1.07;
        assistedVel.y *= 1.07;
        assistedVel.z *= 1.07;
      }

      spawnProjectile(rig.currentAmmo, _v1, assistedVel, { overcharged });
      rig.setLoaded(false);
      rig.releaseSnap(assistedVel);
      audio.playTwang(launch.tension, _v1);
      if (overcharged) audio.playOverchargeFire(_v1);
      buzzHands(0.45 + launch.tension * 0.42, overcharged ? 42 : 32);

      reloadTimer = RELOAD_DELAY;
      return true;
    }

    // Desktop mouse/pointer fallback
    const domEl = world?.renderer?.domElement ?? (typeof document !== 'undefined' ? document.querySelector('#scene canvas') : null);
    const mouseDrag = { active: false, startX: 0, startY: 0, pull: { x: 0, y: 0, z: 0 } };

    function onPointerDown(ev) {
      if (ev.button !== 0 || disposed) return;
      if (!rig.loaded) {
        const splitTarget = projectiles.find(p => p.active && p.canSplit);
        if (splitTarget) triggerTriSplit(splitTarget);
        return;
      }
      mouseDrag.active = true;
      mouseDrag.startX = ev.clientX;
      mouseDrag.startY = ev.clientY;
      mouseDrag.pull.x = 0;
      mouseDrag.pull.y = 0;
      mouseDrag.pull.z = 0.12;
      grabState.lastTensionStep = 0;
      prevPullDist = 0.12;
    }

    function onPointerMove(ev) {
      if (!mouseDrag.active || disposed) return;
      const rect = domEl?.getBoundingClientRect();
      const scale = rect ? Math.max(240, Math.min(rect.width, rect.height) * 0.55) : 400;
      const dx = (ev.clientX - mouseDrag.startX) / scale;
      const dy = (ev.clientY - mouseDrag.startY) / scale;
      mouseDrag.pull.x = Math.max(-0.48, Math.min(0.48, dx * 0.72));
      mouseDrag.pull.y = Math.max(-0.38, Math.min(0.32, -dy * 0.56));
      mouseDrag.pull.z = Math.max(0.10, Math.min(MAX_PULL, 0.22 + Math.hypot(dx, Math.max(0, dy)) * 0.92));
      applyPullPose(mouseDrag.pull, 0.016, null);
    }

    function onPointerUp() {
      if (!mouseDrag.active) return;
      mouseDrag.active = false;
      fireFromPull(mouseDrag.pull);
    }

    function onKeyDown(ev) {
      if (disposed) return;
      if (ev.code === 'Space') {
        const splitTarget = projectiles.find(p => p.active && p.canSplit);
        if (splitTarget) triggerTriSplit(splitTarget);
      }
    }

    if (domEl) {
      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      window.addEventListener('keydown', onKeyDown);
    }

    if (origin) {
      animateSpillIn([rig.root], origin, { dur: 0.44, stagger: 0.04, arc: 0.10 });
    }

    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements;
      const b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) {
        if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      }
      if (!moved) return;
      toWorld.copy(group.matrixWorld);
      readFrame();
      if (freeEntity) {
        free.position.copy(wallPos);
        free.quaternion.copy(wallQ);
      }
    }

    // ---- 7. Main Per-Frame Simulation Loop ----
    function update(dt, _t = 0, _touches = [], hands = []) {
      if (disposed) return;
      const safeDt = Math.min(0.05, Math.max(0, dt));
      elapsed += safeDt;
      currentHands = hands || [];

      syncFrame();
      audio.tick(safeDt);
      handCutout.update();

      // Refresh real-room scanned furniture periodically for living-room ember bounces
      furnitureScanTimer -= safeDt;
      if (furnitureScanTimer <= 0) {
        furnitureScanTimer = 2.0;
        refreshRoomSurfaces();
      }

      // Bulletproof self-healing stencil guard: if PlayWall's unfold clip (pwClip) ever touched
      // our materials, immediately restore WORLD_BIT = 0x80 on all recessed world systems!
      if (skyWorld.needsStencilRepair()) {
        skyWorld.reapplyStencils();
        flumpkins.reapplyStencils();
        targets.reapplyStencils();
        ally.reapplyStencils();
        feel.reapplyStencils();
        vfx.reapplyStencils();
      }

      if (head && typeof head.getWorldPosition === 'function') {
        head.getWorldPosition(_headWorld);
        _headLocal.copy(_headWorld).applyMatrix4(toWall);
        rig.setHeadHeight(_headLocal.y);
      }
      state.railY = rig.railY;
      framing = computeVerticalFraming(rig.railY, PH, roomFloorY, PW);
      skyWorld.setMeadowY(framing.meadowY);

      if (!rig.loaded && reloadTimer > 0) {
        reloadTimer -= safeDt;
        if (reloadTimer <= 0) {
          const nextType = queuedSpecialAmmo ?? 'berry';
          queuedSpecialAmmo = null;
          rig.setAmmoType(nextType);
          rig.setLoaded(true, true);
          state.ammo = nextType;
          audio.playReloadClunk(rig.anchorPos);
        }
      }

      // Bare-Hand (Pinch OR Fist) & Controller Grab-Pull-Release with 48 ms Anti-Jitter Stabilizer
      const seenSides = { left: false, right: false };
      for (let i = 0; i < currentHands.length; i++) {
        const h = currentHands[i];
        const side = h.id === 'left' ? 'left' : 'right';
        seenSides[side] = true;
        const shape = h.shape && typeof h.shape === 'object' ? h.shape : null;
        // a fist holds the pouch at the palm
        const hx = shape?.palm ? shape.palm.x : (h.x ?? 0);
        const hy = shape?.palm ? shape.palm.y : (h.y ?? 0);
        const hz = shape?.palm ? shape.palm.z : (h.z ?? 0);

        const isGripping = isHandGripping(h, side);
        const justGripped = isGripping && !grabState.prevGrip[side];
        grabState.prevGrip[side] = isGripping;

        if (grabState.activeSide === side) {
          const rawPull = { x: hx - rig.anchorPos.x, y: hy - rig.anchorPos.y, z: hz - rig.anchorPos.z };
          const letGo = !isGripping || (!h.hand && h.end);
          grabState.releaseT = letGo ? grabState.releaseT + safeDt : 0;
          if (grabState.releaseT >= RELEASE_HOLD || (!h.hand && h.end)) {
            const stablePull = pullStabilizer.sample(elapsed, rawPull);
            grabState.activeSide = null;
            pullStabilizer.reset();
            const pulled = Math.hypot(stablePull.x, stablePull.y, stablePull.z);
            if (grabState.holdT < MIN_HOLD || pulled < MIN_PULL) {
              // not a real shot: the pouch just slides back, no fire
              audio.updateStretchAudio(0, 0, rig.pouchPos, false);
              prevPullDist = 0;
              rig.cancelPull();
            } else {
              fireFromPull(stablePull);
            }
          } else if (!letGo) {
            grabState.holdT += safeDt;
            pullStabilizer.push(elapsed, rawPull.x, rawPull.y, rawPull.z);
            applyPullPose(rawPull, safeDt, h);
          }
        } else if (!grabState.activeSide && justGripped) {
          const distPouch = Math.hypot(hx - rig.pouchPos.x, hy - rig.pouchPos.y, hz - rig.pouchPos.z);
          if (rig.loaded && distPouch < 0.2) {
            grabState.activeSide = side;
            grabState.releaseT = 0;
            grabState.holdT = 0;
            grabState.lastTensionStep = 0;
            prevPullDist = 0;
            pullStabilizer.reset();
            h.buzz?.(0.26, 20);
          } else {
            const splitTarget = projectiles.find(p => p.active && p.canSplit);
            if (splitTarget) triggerTriSplit(splitTarget);
          }
        }
      }
      if (grabState.activeSide && !seenSides[grabState.activeSide]) {
        grabState.activeSide = null;
        pullStabilizer.reset();
        audio.updateStretchAudio(0, 0, rig.pouchPos, false);
        rig.cancelPull();
      }
      if (!rig.pulling && !mouseDrag.active) {
        audio.updateStretchAudio(0, 0, rig.pouchPos, false);
      }

      // ---- 8. Advance Projectiles, Ribbon Trails & Swept Segment-to-Sphere Collisions ----
      _quat.identity();
      for (let i = 0; i < MAX_PROJ; i++) {
        const p = projectiles[i];
        if (!p.active) {
          _mat4.compose(_v0.set(0, -50, 0), _quat, _zero);
          projInst.setMatrixAt(i, _mat4);
          continue;
        }

        p.age += safeDt;
        p.px = p.x; p.py = p.y; p.pz = p.z;
        p.vy += GRAVITY * safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        // Emit silky glowing ribbon trail sparks along the 3D arc!
        p.trailCd -= safeDt;
        if (p.trailCd <= 0) {
          p.trailCd = p.overcharged ? 0.016 : 0.026;
          const spec = AMMO_TYPES[p.type] ?? AMMO_TYPES.berry;
          vfx.emitTrailSpark(p.x, p.y, p.z, spec.glow, p.overcharged);
        }

        if (p.canSplit && (p.z < -2.2 || p.age > 0.24)) {
          triggerTriSplit(p);
        }

        const spec = AMMO_TYPES[p.type] ?? AMMO_TYPES.berry;
        const popCount = p.overcharged ? Math.max(spec.popCount, 8) : spec.popCount;
        const shipDmg = p.overcharged ? Math.max(spec.airshipDamage, 2) : spec.airshipDamage;
        const blastR = p.overcharged ? Math.max(spec.blastRadius, 0.95) : spec.blastRadius;
        let consumed = false;

        // A. Firework Crates
        for (let cIdx = 0; cIdx < targets.crates.length; cIdx++) {
          const c = targets.crates[cIdx];
          if (!c.active) continue;
          const r = c.radius + p.radius + p.hitBonus;
          const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, c.x, c.y, c.z, _hitPt);
          if (d2 <= r * r) {
            skyWorld.flashSky(0.95);
            targets.hitCrate(c, {
              onShipDefeat: onShipDefeated,
              onFireworks: (fx, fy, fz) => {
                vfx.launchLivingRoomFireworks(
                  fx, fy, fz, 4, _headLocal, PW, PH,
                  (pos) => audio.playFireworkBurst(pos),
                );
              },
            });
            buzzHands(0.65, 36);
            consumed = true;
            break;
          }
        }

        // B. Balloon Bouquets (PLOW-THROUGH! + Playful Parachute Boop!)
        if (!consumed) {
          for (let bIdx = 0; bIdx < targets.bouquets.length; bIdx++) {
            const b = targets.bouquets[bIdx];
            if (!b.active || p.hitIds.has(b)) continue;
            if (b.state === 'parachute') {
              // Harmless cheerful "whoopee!" mid-air bounce if player boops a parachuting Flumpkin!
              const r = 0.52 + p.radius;
              const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, b.x, b.y + 0.4, b.z, _hitPt);
              if (d2 <= r * r && b.flumpkin) {
                p.hitIds.add(b);
                flumpkins.bounce(b.flumpkin, 6.0);
                b.tiltV += 4.5;
                vfx.burstConfetti(b.x, b.y + 0.5, b.z, 6, b.flumpkin.colorHex);
                audio.playFlumpkinChirp('happy', { x: b.x, y: b.y, z: b.z });
              }
              continue;
            }
            const cx = b.x;
            const cy = b.y + b.canopyCenterY - b.sagOffset;
            const cz = b.z;
            const r = b.hitRadius + p.radius + p.hitBonus;
            const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, cx, cy, cz, _hitPt);
            if (d2 <= r * r) {
              p.hitIds.add(b);
              targets.hitBouquet(b, _hitPt.x, _hitPt.y, _hitPt.z, popCount);
              if (blastR > 0) {
                vfx.spawnShockwave(_hitPt.x, _hitPt.y, _hitPt.z, blastR);
                if (spec.blastRadius > 0) consumed = true;
              }
              buzzHands(0.32, 18);
            }
          }
        }

        // C. Jelly Airships & Multi-Part Boss Blimp (passes _hitPt.y for Jelly Tank Crit & turbine drops!)
        if (!consumed) {
          for (let sIdx = 0; sIdx < targets.airshipPool.length; sIdx++) {
            const s = targets.airshipPool[sIdx];
            if (!s.active || s.state !== 'cruising' || p.hitIds.has(s)) continue;
            const r = s.radius + p.radius + p.hitBonus;
            const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, s.x, s.y, s.z, _hitPt);
            if (d2 <= r * r) {
              p.hitIds.add(s);
              targets.hitAirship(s, shipDmg, onShipDefeated, _hitPt.y, (boss) => {
                skyWorld.flashSky(0.85);
                lobSpecialAmmo(boss.x, boss.y - 0.3, boss.z, 'star');
              });
              if (blastR > 0) vfx.spawnShockwave(_hitPt.x, _hitPt.y, _hitPt.z, blastR);
              buzzHands(0.55, 28);
              consumed = true;
              break;
            }
          }
        }

        // C2. Wind-Up Biplane
        if (!consumed && targets.copter.active && targets.copter.state === 'scouting') {
          const c = targets.copter;
          const r = c.radius + p.radius + p.hitBonus;
          const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, c.x, c.y, c.z, _hitPt);
          if (d2 <= r * r) {
            targets.hitCopter(() => {
              state.rescued++;
              state.streak++;
              rig.setScore(state.rescued, state.streak);
              state.bestStreak = rig.bestStreak;
            });
            buzzHands(0.45, 24);
            consumed = true;
          }
        }

        // C3. Grumpy Storm-Puff Cloud (pops into pastel rainbow burst & clears jelly traps!)
        if (!consumed && targets.stormPuff.active) {
          const sp = targets.stormPuff;
          const r = sp.radius + p.radius + p.hitBonus;
          const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, sp.x, sp.y, sp.z, _hitPt);
          if (d2 <= r * r) {
            skyWorld.flashSky(0.70);
            targets.hitStormPuff((freed) => {
              onRescueSuccess({ x: freed.x, y: freed.y, z: freed.z, podIdx: freed.podIdx });
            });
            buzzHands(0.5, 26);
            consumed = true;
          }
        }

        // C4. Sky-Post Treasure Piñata (fireworks + instant Special Ammo lob!)
        if (!consumed && targets.pinata.active) {
          const pi = targets.pinata;
          const r = pi.radius + p.radius + p.hitBonus;
          const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, pi.x, pi.y, pi.z, _hitPt);
          if (d2 <= r * r) {
            skyWorld.flashSky(0.90);
            targets.hitPinata((pos) => {
              vfx.launchLivingRoomFireworks(
                pos.x, pos.y, pos.z, 3, _headLocal, PW, PH,
                (fpos) => audio.playFireworkBurst(fpos),
              );
              lobSpecialAmmo(pos.x, pos.y, pos.z, Math.random() < 0.5 ? 'star' : 'split');
            });
            buzzHands(0.55, 30);
            consumed = true;
          }
        }

        // D. Falling & Encasing Jelly Cubes
        if (!consumed) {
          for (let jIdx = 0; jIdx < targets.jellies.length; jIdx++) {
            const j = targets.jellies[jIdx];
            if (!j.active) continue;
            const r = j.radius + p.radius + p.hitBonus;
            const d2 = closestPointOnSeg(p.px, p.py, p.pz, p.x, p.y, p.z, j.x, j.y, j.z, _hitPt);
            if (d2 <= r * r) {
              targets.hitJelly(j, (freed) => {
                onRescueSuccess({ x: freed.x, y: freed.y, z: freed.z, podIdx: freed.podIdx });
              });
              buzzHands(0.4, 22);
              consumed = true;
              break;
            }
          }
        }

        if (consumed || p.age > 3.4 || p.z < -14.5 || p.y < framing.meadowY - 1.5) {
          p.active = false;
          _mat4.compose(_v0.set(0, -50, 0), _quat, _zero);
          projInst.setMatrixAt(i, _mat4);
        } else {
          const depthScale = p.radius * (1 + Math.max(0, -p.z) * 0.16);
          _v0.set(p.x, p.y, p.z);
          _scaleScratch.setScalar(depthScale);
          _spinQ.setFromAxisAngle(_spinAxis, p.age * 14); // the burr tumbles in flight
          _mat4.compose(_v0, _spinQ, _scaleScratch);
          projInst.setMatrixAt(i, _mat4);
        }
      }
      projInst.instanceMatrix.needsUpdate = true;

      // ---- 9. Choreographed Wave Spawner (Zero Menus) ----
      const activeBouquets = targets.bouquets.reduce((acc, b) => acc + (b.active ? 1 : 0), 0);
      const activeShips = targets.airshipPool.reduce((acc, s, idx) => acc + (idx < 2 && s.active ? 1 : 0), 0);
      const bossActive = targets.airshipPool[2].active;

      // Round end: a short celebration, then the next round
      if (round.celebrateT > 0) {
        round.celebrateT -= safeDt;
        if (round.celebrateT <= 0) startRound(round.n + 1);
      }
      const celebrating = round.celebrateT > 0;

      // Wave pacing: round 1 is balloons only; later rounds cycle waves whose types are unlocked.
      if (F.blimps) {
        waveT -= safeDt;
        if (waveT <= 0) {
          do { waveIdx = (waveIdx + 1) % WAVES.length; } while ((WAVES[waveIdx].planes && !F.planes) || (WAVES[waveIdx].blimps && !F.blimps));
          waveT = WAVES[waveIdx].dur;
          if (WAVES[waveIdx].planes) copterSpawnTimer = Math.min(copterSpawnTimer, 1.5);
          if (WAVES[waveIdx].blimps) airshipSpawnTimer = Math.min(airshipSpawnTimer, 1.0);
        }
      }
      const wave = F.blimps ? WAVES[waveIdx] : WAVES[0];
      balloonSpawnTimer -= safeDt;
      const desiredBouquets = wave.bouquets >= 0 ? wave.bouquets : Math.min(7, 4 + round.n);
      if (!celebrating && balloonSpawnTimer <= 0 && activeBouquets < desiredBouquets) {
        if (!firstBouquetSpawned) {
          firstBouquetSpawned = true;
          targets.spawnBalloonBouquet(framing, { preferredX: 0.0, vx: 0.0, vy: 0.26, tier: 'medium' });
          balloonSpawnTimer = 1.4;
        } else {
          targets.spawnBalloonBouquet(framing);
          balloonSpawnTimer = round.n === 1 ? 2.1 : 1.7;
        }
      }

      if (!celebrating && F.blimps && wave.blimps > 0) {
        airshipSpawnTimer -= safeDt;
        const maxShips = Math.min(wave.blimps, round.n >= 3 ? 2 : 1);
        if (airshipSpawnTimer <= 0 && activeShips < maxShips) {
          const withCrate = false; // crates retired (Kas 2026-12-11)
          targets.spawnAirship(framing, { isBoss: false, withCrate });
          airshipSpawnTimer = round.n >= 3 ? 5.6 : 7.0;
        }
      }
      if (!celebrating && F.planes && wave.planes) {
        copterSpawnTimer -= safeDt;
        if (copterSpawnTimer <= 0 && !targets.copter.active) {
          targets.spawnCopter(framing);
          copterSpawnTimer = 2.5 + Math.random() * 1.5; // a squadron: one after another
        }
      }

      // Ally hot air balloon + firebox: only when the sky is busy, never when it is empty
      allyCd -= safeDt;
      if (!celebrating && allyCd <= 0 && F.ally && !ally.active) {
        const busy = activeBouquets + activeShips + (targets.copter.active ? 1 : 0) + (bossActive ? 2 : 0);
        if (busy >= 4 && ally.spawn(framing)) allyCd = 55.0;
      }

      if (!celebrating && F.boss && round.saved >= 3 && !bossSpawnedInCycle && !bossActive) {
        bossSpawnedInCycle = true;
        targets.spawnAirship(framing, { isBoss: true, withCrate: true });
        const flankX = (framing.maxClusterX ?? 2.2) * 0.72;
        targets.spawnBalloonBouquet(framing, { preferredX: -flankX });
        targets.spawnBalloonBouquet(framing, { preferredX: flankX });
      }

      // ---- 10. Animate Grateful Meadow Villagers ----
      if (villageCheerTimer > 0) {
        villageCheerTimer -= safeDt;
        if (villageCheerTimer <= 0) {
          for (const v of villagers) {
            v.f.action = 'idle';
            v.f.mood = 'neutral';
          }
        }
      }
      for (let i = villagers.length - 1; i >= 0; i--) {
        const v = villagers[i];
        const pod = skyWorld.pods[v.podIdx];
        v.t += safeDt;
        if (!pod) { enterHouse(i); continue; }
        v.f.y = pod.y;
        if (v.t > 1.1) {
          // little hops back in through the door
          const k = Math.min(1, (v.t - 1.1) / 0.9);
          v.f.action = 'idle';
          v.f.x = pod.x;
          v.f.z = pod.z + pod.radius + 0.2 - k * (pod.radius * 0.95 + 0.2);
          v.hopCd -= safeDt;
          if (v.hopCd <= 0) { v.hopCd = 0.3; flumpkins.bounce(v.f, 2.6); }
          if (k >= 1) enterHouse(i);
        }
      }

      // Gentle Living-Room Swat / Boop on an swooping toy biplane (no force required!)
      if (targets.copter.active && targets.copter.state === 'roomHover') {
        const c = targets.copter;
        let swatted = false;
        for (let i = 0; i < currentHands.length && !swatted; i++) {
          const h = currentHands[i];
          const shape = h.shape && typeof h.shape === 'object' ? h.shape : null;
          const hx = shape?.palm?.x ?? h.x ?? 0;
          const hy = shape?.palm?.y ?? h.y ?? 0;
          const hz = shape?.palm?.z ?? h.z ?? 0;
          if (Math.hypot(hx - c.x, hy - c.y, hz - c.z) < 0.22) {
            swatted = targets.swatRoomCopter();
            if (swatted) h.buzz?.(0.55, 34);
          }
        }
        const touchesList = _touches || [];
        for (let i = 0; i < touchesList.length && !swatted; i++) {
          const tc = touchesList[i];
          if (Math.hypot((tc.x ?? 0) - c.x, (tc.y ?? 0) - c.y, (tc.d ?? 0) - c.z) < 0.20) {
            swatted = targets.swatRoomCopter();
            if (swatted) buzzHands(0.55, 34);
          }
        }
      }

      // Ally balloon: an open palm pushing it toward the wall (or a finger touch) sends it home
      if (ally.active && ally.state.state === 'hover') {
        for (let i = 0; i < 4; i++) {
          const h = currentHands[i];
          const shape = h?.shape && typeof h.shape === 'object' ? h.shape : null;
          const pp = shape?.palm ?? h;
          _palms[i] = h && Number.isFinite(pp?.x) ? _palmPts[i].set(pp.x, pp.y ?? 0, pp.z ?? 0) : null;
        }
        let sent = ally.checkPush(_palms, safeDt);
        const touchesList = _touches || [];
        for (let i = 0; i < touchesList.length && !sent; i++) {
          const tc = touchesList[i];
          sent = ally.touchAt(tc.x ?? 0, tc.y ?? 0, tc.d ?? 0);
        }
        if (sent) buzzHands(0.5, 30);
      }

      // ---- 11. Tick All Subsystems ----
      rig.update(safeDt, elapsed);
      skyWorld.update(safeDt, elapsed);
      targets.update(safeDt, elapsed, framing, skyWorld.nightFactor, {
        railY: rig.railY,
        headLocal: _headLocal,
        onRescue: onRescueSuccess,
        onShipDefeat: onShipDefeated,
        onBonus: () => {
          state.rescued++;
          state.streak++;
          rig.setScore(state.rescued, state.streak);
          state.bestStreak = rig.bestStreak;
        },
        onVolleyImpact: (pos) => {
          skyWorld.flashSky(0.95);
          state.rescued++;
          state.streak++;
          rig.setScore(state.rescued, state.streak);
          state.bestStreak = rig.bestStreak;
          vfx.launchLivingRoomFireworks(
            pos.x, pos.y, pos.z, 3, _headLocal, PW, PH,
            (fpos) => audio.playFireworkBurst(fpos),
          );
        },
        onDriftEscape: () => {
          state.streak = 0;
        },
      });
      if (head && typeof head.getWorldPosition === 'function') {
        _viewerWorld.copy(_headWorld);
      } else {
        _viewerWorld.set(0, 0.25, 1.45).applyMatrix4(toWorld);
      }
      const isPulling = rig.pulling || mouseDrag.active;
      if (isPulling) {
        _lookWorld.copy(rig.pouchPos).applyMatrix4(toWorld);
      } else {
        _lookWorld.copy(_viewerWorld);
      }
      flumpkins.update(safeDt, elapsed, skyWorld.nightFactor, isPulling, _viewerWorld, _lookWorld);
      ally.update(safeDt, elapsed, {
        railY: rig.railY,
        headLocal: _headLocal,
        framing,
        wallW: PW,
        viewerWorld: _viewerWorld,
        onBoom: (bx, by, bz) => {
          skyWorld.flashSky(1.0);
          targets.screenClear();
          feel.skyFireworks(bx, by, bz, 8, (fpos) => audio.playFireworkBurst(fpos), 4.5);
          vfx.launchLivingRoomFireworks(bx, by, bz, 5, _headLocal, PW, PH, (fpos) => audio.playFireworkBurst(fpos));
          buzzHands(0.7, 60);
        },
      });
      feel.update(safeDt, elapsed, { headLocal: _headLocal, floorY: roomFloorY, PW, PH, meadowY: framing.meadowY });
      vfx.update(safeDt);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (domEl) {
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
      }
      handCutout.dispose();
      audio.dispose();
      rig.dispose();
      targets.dispose();
      ally.dispose();
      feel.dispose();
      skyModels.dispose();
      flumpkins.dispose();
      if (import.meta.env.DEV && window.__skyRescue?.ally) delete window.__skyRescue;
      vfx.dispose();
      skyWorld.dispose();
      projInst.removeFromParent();
      projGeo.dispose();
      projMat.dispose();
      if (freeEntity) {
        try { freeEntity.dispose({ disposeResources: false }); } catch { /* ignore */ }
      } else {
        free.removeFromParent();
      }
    }

    return {
      update,
      state,
      dispose,
    };
  },
};
