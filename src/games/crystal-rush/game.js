// Crystal Rush — Kid-First Spatial Glass-Shattering Gallery for PlayWall (Quest 3 / IWSDK 1.2.0).
// - Frameless PlayWall portal with top Score / Distance / Best / Crystal Energy Bar HUD & interactive Start/Replay Prisms.
// - Skill-gated warmup-to-mastery progression + invisible comfort slowdown + forgiving-to-tense Crystal Energy Bar.
// - Bare-hand open-palm energy push (1 -> 3-orb fan -> 5-orb starburst) + two-hand Mega-Sphere + optional Quest controllers.
// - Self-owned 0x80 portal stencil (auto-restored after PlayWall unfold), fake crystal glass (transmission: 0),
//   optional IWSDK DepthOccludable room occlusion, room-spilling shard pool onto real floorY, and dual-bus synthwave Web Audio.
import {
  Group,
  Matrix4,
  Quaternion,
  Vector3,
  SceneUnderstandingSystem,
  DepthSensingSystem,
  DepthOccludable,
  XRPlane,
} from '@iwsdk/core';
import {
  ZONES,
  ZONE_DURATION,
  SLOWMO_DURATION,
  SLOWMO_SPEED_SCALE,
  MAX_ENERGY,
  GAMEOVER_PRISM_DELAY,
  IDLE_DRAIN_DELAY,
  IDLE_DRAIN_RATE,
  orbCountForStreak,
  computeSkillTier,
  speedForSkillAndComfort,
  stepComfort,
  energyDrainForTier,
  damageGraceForTier,
  refillEnergy,
  pointsForSmash,
  computeMagnetAim,
  shouldTriggerNewRecord,
} from './zones.js';
import { createStudioEnvMap } from './materials.js';
import { createTunnelStage } from './tunnel.js';
import { createCrystalVfx } from './vfx.js';
import { createObstacleDirector } from './obstacles.js';
import { createCrystalAudio } from './audio.js';

const BEST_STORAGE_KEY = 'playwall.crystal-rush.best';
const RING_SAMPLES = 6;
const OPEN_PALM_CURL_MAX = 0.35;       // hard spec threshold: curl < 0.35
const PALM_PUSH_VEL_Z = -0.58;         // snappy forward push velocity toward wall (-Z, m/s)
const PALM_REARM_VEL_Z = -0.22;        // quick re-arm so rapid-fire feels responsive
const SINGLE_COOLDOWN = 0.14;          // snappy rapid-fire cadence
const DUAL_SYNC_WINDOW = 0.145;        // two-hand Mega Push / dual-trigger sync window (s)
const ORB_SPEED = 17.5;                // m/s crisp energy orb flight speed
const MEGA_SPEED = 20.5;               // m/s heavy piercing Mega-Sphere speed
const GATE_SLOWMO_DUR = 0.85;          // dramatic slow-motion beat on Giant Crystal Gate break

// Reusable scratch math objects (zero per-frame heap allocations)
const _headWorld = new Vector3();
const _scaleScratch = new Vector3();
const _aimOut = { x: 0, y: 0, z: -1 };
const _lockOut = { active: false, x: 0, y: 0, z: -2, priority: 0 };
const _fanDir = new Vector3();
const _planeWorld = new Vector3();

function readBestMeters() {
  try {
    const raw = globalThis.localStorage?.getItem(BEST_STORAGE_KEY);
    const val = Number.parseInt(raw, 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function writeBestMeters(meters) {
  try {
    globalThis.localStorage?.setItem(BEST_STORAGE_KEY, String(Math.max(0, Math.floor(meters))));
  } catch { /* storage unavailable */ }
}

function createPalmTracker() {
  const ring = new Array(RING_SAMPLES);
  for (let i = 0; i < RING_SAMPLES; i++) {
    ring[i] = { x: 0, y: 0, z: 0, t: 0, valid: false };
  }
  return {
    ring,
    head: 0,
    armed: true,
    cooldown: 0,
    lastPushAt: -10,
    lastX: 0,
    lastY: 0,
    lastZ: 0.35,
    lastNx: 0,
    lastNy: 0,
    lastNz: -1,
    wasController: false,
    wasActive: false,
  };
}

function samplePalmVelocityZ(tracker, now) {
  let oldest = null;
  let newest = null;
  for (let i = 0; i < RING_SAMPLES; i++) {
    const s = tracker.ring[i];
    if (!s.valid) continue;
    if (now - s.t > 0.12) continue;
    if (!oldest || s.t < oldest.t) oldest = s;
    if (!newest || s.t > newest.t) newest = s;
  }
  if (!oldest || !newest) return 0;
  const span = newest.t - oldest.t;
  if (span < 0.014) return 0;
  return (newest.z - oldest.z) / span;
}

export default {
  create({ PW, PH, group, world = null, head = null, listener = null }) {
    // ---- 1. Wall <-> World Frame & Floor Detection (`floorY`) ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const wallPos = new Vector3();
    const wallQ = new Quaternion();

    let worldFloorY = 0.0;
    let wallFloorY = -1.35;
    let detectedPlaneFloorY = null;
    let floorScanTimer = 0;

    function recomputeFloor() {
      if (detectedPlaneFloorY !== null) {
        worldFloorY = detectedPlaneFloorY;
      } else if (Math.abs(wallPos.y) > 0.25) {
        worldFloorY = 0.0;
      } else if (head) {
        head.getWorldPosition(_headWorld);
        worldFloorY = _headWorld.y - 1.35;
      } else {
        worldFloorY = 0.0;
      }
      wallFloorY = worldFloorY - wallPos.y;
    }

    function readFrame() {
      toWorld.decompose(wallPos, wallQ, _scaleScratch);
      recomputeFloor();
    }
    readFrame();

    // Unclipped room-space container synced to PlayWall's transform (top HUD, orbs, shards, breached/menu prisms)
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) {
      group.add(free);
    } else {
      free.position.copy(wallPos);
      free.quaternion.copy(wallQ);
    }

    // Optional IWSDK DepthOccludable container (HardOcclusion) for solid room-space balls, shards & prisms
    // so real Quest 3 bare hands & furniture naturally occlude them!
    const occludedGroup = new Group();
    let occludedEntity = null;
    if (world?.getSystem?.(DepthSensingSystem) && freeEntity) {
      occludedEntity = world.createTransformEntity(occludedGroup, { parent: freeEntity });
      try {
        occludedEntity.addComponent(DepthOccludable, { mode: 'HardOcclusion' });
      } catch { /* optional on non-depth runtimes */ }
    } else {
      free.add(occludedGroup);
    }

    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements;
      const b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) {
        if (Math.abs(a[i] - b[i]) > 1e-4) {
          moved = true;
          break;
        }
      }
      if (!moved) return;
      toWorld.copy(group.matrixWorld);
      readFrame();
      if (freeEntity) {
        free.position.copy(wallPos);
        free.quaternion.copy(wallQ);
      }
    }

    function scanFloorPlane() {
      const su = world?.getSystem?.(SceneUnderstandingSystem);
      const planes = su?.queries?.planeEntities?.entities;
      if (!planes) return;
      for (const e of planes) {
        try {
          const label = (e.getValue(XRPlane, 'semanticLabel') || '').toLowerCase();
          if (label === 'floor' && e.object3D) {
            e.object3D.getWorldPosition(_planeWorld);
            detectedPlaneFloorY = _planeWorld.y;
            recomputeFloor();
            return;
          }
        } catch { /* plane removed */ }
      }
    }
    scanFloorPlane();

    // ---- 2. Procedural PMREM Studio Reflections + Subsystems ----
    const isDesktopPreview = typeof world?.clearAll === 'function';
    const studioEnv = createStudioEnvMap(world?.renderer ?? null);
    const audio = createCrystalAudio({ parent: free, getListener: listener });
    const tunnel = createTunnelStage({ PW, PH, group, free, envMap: studioEnv.texture, useDepthWindow: isDesktopPreview });
    const vfx = createCrystalVfx({
      PW, PH, free, occludedParent: occludedGroup, envMap: studioEnv.texture,
      onFloorTinkle: (x, y, z) => audio.playFloorTinkle(x, y, z),
    });
    const obstacles = createObstacleDirector({
      PW, PH, group, free, occludedParent: occludedGroup, envMap: studioEnv.texture, useDepthWindow: isDesktopPreview,
    });
    // Cache portal stencil materials once all gallery meshes are mounted (zero per-frame traversal/GC!)
    tunnel.syncPortalStencil(group);

    // ---- 3. Game State & Kid-First Run Lifecycle ----
    const savedBest = readBestMeters();
    const state = {
      phase: 'ready', // 'ready' | 'playing' | 'gameover'
      score: 0,
      distance: 0,
      best: savedBest,
      initialBest: savedBest,
      energy: MAX_ENERGY,
      skillTier: 0,
      comfort: 0.78,
      zoneIndex: 0,
      zoneTimer: 0,
      streak: 0,
      orbCount: 1,
      slowMoTimer: 0,
      gateSlowMoTimer: 0,
      damageGraceTimer: 0,
      damageFlashTimer: 0,
      refillFlashTimer: 0,
      recordFlashTimer: 0,
      recordCelebrated: false,
      isNewRecord: false,
      idleSinceHitTimer: 0,
      gameOverTimer: 0,
      replayPrismSpawned: false,
      crystalsSmashed: 0,
      panesShattered: 0,
      totalHits: 0,
      gatesBroken: 0,
      megaShots: 0,
      shotsFired: 0,
      shootHintTimer: 0,
      shootHintElapsed: 0,
    };

    const trackers = {
      left: createPalmTracker(),
      right: createPalmTracker(),
    };
    let lastMegaAt = -10;
    let bestSaveTimer = 0;
    let simTime = 0;
    let liveTunnelSpeed = 0.75;
    let learnedShoot = false;

    // Start calmly waiting for the player to touch or shoot the Start Prism (zero auto-play!)
    obstacles.spawnMenuPrism(false, ZONES[0].accent);

    function startNewRun(originX = 0, originY = 0, originZ = 0.34) {
      state.phase = 'playing';
      state.score = 0;
      state.distance = 0;
      state.initialBest = state.best;
      state.energy = MAX_ENERGY;
      state.skillTier = 0;
      state.comfort = 0.78;
      state.zoneIndex = 0;
      state.zoneTimer = 0;
      state.streak = 0;
      state.orbCount = 1;
      state.slowMoTimer = 0;
      state.gateSlowMoTimer = 0;
      state.damageGraceTimer = 0;
      state.damageFlashTimer = 0;
      state.refillFlashTimer = 0.35;
      state.recordFlashTimer = 0;
      state.recordCelebrated = false;
      state.isNewRecord = false;
      state.idleSinceHitTimer = 0;
      state.gameOverTimer = 0;
      state.replayPrismSpawned = false;
      state.crystalsSmashed = 0;
      state.panesShattered = 0;
      state.totalHits = 0;
      state.gatesBroken = 0;
      state.shotsFired = 0;
      state.shootHintElapsed = 0;
      state.shootHintTimer = learnedShoot ? 0 : 6.5;
      liveTunnelSpeed = 2.4;

      obstacles.resetForRun();
      tunnel.triggerZoneWash();
      tunnel.triggerLightFlash(originX, originY, -0.25, ZONES[0].accent, 2.5);
      vfx.spawnShards({
        x: originX, y: originY, z: originZ,
        hitX: originX, hitY: originY,
        count: 20,
        spreadX: 0.16,
        spreadY: 0.16,
        colorHex: ZONES[0].accent,
        speed: 2.6,
        forwardBoost: 0.45,
        scale: 0.92,
        roomSpill: true,
      });
      vfx.spawnImpactRing(originX, originY, originZ, 0xfff8ea, 0.78);
      audio.playRunStart(originX, originY, originZ);
    }

    function finishRun() {
      if (state.phase !== 'playing') return;
      state.phase = 'gameover';
      state.energy = 0;
      state.streak = 0;
      state.orbCount = 1;
      state.gameOverTimer = 0;
      state.replayPrismSpawned = false;
      state.shootHintTimer = 0;
      if (state.distance > state.best) {
        state.best = Math.floor(state.distance);
      }
      if (state.best > state.initialBest && state.initialBest >= 25) {
        state.isNewRecord = true;
      }
      writeBestMeters(state.best);
      obstacles.clearAllActive(events);
      audio.playRunComplete(0, 0, 0.12);
    }

    // ---- 4. Firing Actions (Single-Hand 1->3->5 Volley & Two-Hand Mega-Sphere) ----

    function fireVolley(originX, originY, originZ, dirX, dirY, dirZ, mega = false, buzzFn = null) {
      if (state.phase === 'playing') {
        state.shotsFired += 1;
        if (state.shotsFired >= 2) {
          learnedShoot = true;
          state.shootHintTimer = Math.min(state.shootHintTimer, 0.45);
        }
      }
      // Ensure firing always heads forward into the tunnel (-Z)
      let dx = dirX;
      let dy = dirY;
      let dz = dirZ;
      if (dz > -0.35) {
        dz = -0.92;
        dx *= 0.4;
        dy *= 0.4;
      }
      const dLen = Math.hypot(dx, dy, dz) || 1;
      dx /= dLen; dy /= dLen; dz /= dLen;

      // Generous crystal / switch / gate magnetism
      computeMagnetAim(originX, originY, originZ, dx, dy, dz, obstacles.magnetTargets, _aimOut, {
        maxAngleCos: 0.68,
        blend: mega ? 0.72 : 0.80,
        maxDist: 19.5,
      });

      const zDef = ZONES[state.zoneIndex % ZONES.length];
      const accentHex = state.slowMoTimer > 0 ? 0xffd028 : zDef.accent;

      if (mega) {
        state.megaShots++;
        // Heavy Mega-Sphere + twin flanking escort orbs!
        vfx.spawnOrb({
          x: originX, y: originY, z: originZ,
          vx: _aimOut.x * MEGA_SPEED,
          vy: _aimOut.y * MEGA_SPEED,
          vz: _aimOut.z * MEGA_SPEED,
          mega: true,
          colorHex: 0xfff8e6,
        });
        for (const s of [-1, 1]) {
          vfx.spawnOrb({
            x: originX + s * 0.08, y: originY, z: originZ,
            vx: (_aimOut.x + s * 0.055) * ORB_SPEED,
            vy: _aimOut.y * ORB_SPEED,
            vz: _aimOut.z * ORB_SPEED,
            mega: false,
            colorHex: accentHex,
          });
        }
        vfx.spawnPalmRing(originX, originY, originZ, _aimOut.x, _aimOut.y, _aimOut.z, 0xfff8e6, true);
        audio.playPalmLaunch(originX, originY, originZ, true, 5);
        buzzFn?.(0.55, 60);
        return;
      }

      const count = orbCountForStreak(state.streak);
      state.orbCount = count;

      // Spread angles for 1 orb -> 3-orb fan -> 5-orb starburst
      for (let k = 0; k < count; k++) {
        let sx = 0;
        let sy = 0;
        if (count === 3) {
          sx = (k - 1) * 0.075;
        } else if (count === 5) {
          // 5-orb starburst: center + 4 crisp radial spokes
          if (k === 1) { sx = -0.09; sy = 0.045; }
          else if (k === 2) { sx = 0.09; sy = 0.045; }
          else if (k === 3) { sx = -0.08; sy = -0.055; }
          else if (k === 4) { sx = 0.08; sy = -0.055; }
        }
        _fanDir.set(_aimOut.x + sx, _aimOut.y + sy, _aimOut.z).normalize();
        vfx.spawnOrb({
          x: originX + sx * 0.25,
          y: originY + sy * 0.25,
          z: originZ,
          vx: _fanDir.x * ORB_SPEED,
          vy: _fanDir.y * ORB_SPEED,
          vz: _fanDir.z * ORB_SPEED,
          mega: false,
          colorHex: k === 0 ? accentHex : zDef.secondary,
        });
      }

      vfx.spawnPalmRing(originX, originY, originZ, _aimOut.x, _aimOut.y, _aimOut.z, accentHex, false);
      audio.playPalmLaunch(originX, originY, originZ, false, count);
      buzzFn?.(0.28, 35);
    }

    function processHands(dt, hands) {
      trackers.left.cooldown = Math.max(0, trackers.left.cooldown - dt);
      trackers.right.cooldown = Math.max(0, trackers.right.cooldown - dt);

      let leftFired = false;
      let rightFired = false;
      let leftBuzz = null;
      let rightBuzz = null;

      for (let i = 0; i < hands.length; i++) {
        const h = hands[i];
        const side = h.id === 'left' ? 'left' : 'right';
        const tr = trackers[side];
        const buzz = typeof h.buzz === 'function' ? h.buzz : null;
        if (side === 'left') leftBuzz = buzz;
        else rightBuzz = buzz;

        if (h.shape && h.shape.palm && h.shape.normal) {
          // Bare-hand telemetry: Open-Palm Energy Push
          const p = h.shape.palm;
          const n = h.shape.normal;
          const curl = h.shape.curl;

          const slot = tr.ring[tr.head];
          slot.x = p.x; slot.y = p.y; slot.z = p.z;
          slot.t = simTime; slot.valid = true;
          tr.head = (tr.head + 1) % RING_SAMPLES;

          tr.lastX = p.x; tr.lastY = p.y; tr.lastZ = p.z;
          // Blend palm normal with slight forward bias toward -Z so open-palm pushes always read cleanly
          let nx = n.x * 0.72;
          let ny = n.y * 0.72;
          let nz = n.z < -0.15 ? n.z * 0.72 - 0.28 : -0.95;
          const nl = Math.hypot(nx, ny, nz) || 1;
          tr.lastNx = nx / nl; tr.lastNy = ny / nl; tr.lastNz = nz / nl;
          tr.wasController = false;

          const vz = samplePalmVelocityZ(tr, simTime);
          if (vz > PALM_REARM_VEL_Z) tr.armed = true;

          if (curl < OPEN_PALM_CURL_MAX && vz < PALM_PUSH_VEL_Z && tr.armed && tr.cooldown <= 0) {
            tr.armed = false;
            tr.cooldown = SINGLE_COOLDOWN;
            tr.lastPushAt = simTime;
            if (side === 'left') leftFired = true;
            else rightFired = true;
          }
          tr.wasActive = !!h.active;
        } else {
          // Optional Quest controller (trigger) OR desktop preview click/drag
          const isDeskTap = isDesktopPreview && !!h.hand && !!h.active;
          tr.lastX = h.x; tr.lastY = h.y; tr.lastZ = isDeskTap ? 0.98 : h.z;
          if (h.dir) {
            tr.lastNx = h.dir.x; tr.lastNy = h.dir.y; tr.lastNz = h.dir.z;
          } else {
            tr.lastNx = 0; tr.lastNy = 0; tr.lastNz = -1;
          }
          tr.wasController = !isDeskTap;

          if ((h.start || isDeskTap) && tr.cooldown <= 0) {
            tr.cooldown = isDeskTap ? 0.18 : SINGLE_COOLDOWN;
            tr.lastPushAt = simTime;
            if (side === 'left') leftFired = true;
            else rightFired = true;
          }
          tr.wasActive = !!h.active;
        }
      }

      // Live subtle open-palm aim-lock glint (0 extra draw calls — helps bare-hand players aim intuitively!)
      let lockShown = false;
      for (let i = 0; i < hands.length; i++) {
        const h = hands[i];
        if (!h) continue;
        const isOpenPalm = !!(h.shape?.palm && h.shape?.normal && h.shape.curl < OPEN_PALM_CURL_MAX);
        if (!isOpenPalm && !isDesktopPreview) continue;
        const side = h.id === 'left' ? 'left' : 'right';
        const tr = trackers[side];
        if (computeMagnetAim(tr.lastX, tr.lastY, tr.lastZ, tr.lastNx, tr.lastNy, tr.lastNz, obstacles.magnetTargets, _aimOut, {
          maxAngleCos: 0.72,
          blend: 0.80,
          maxDist: 16.5,
          lockedOut: _lockOut,
        }) && _lockOut.active && _lockOut.priority >= 2.0) {
          const zDef = ZONES[state.zoneIndex % ZONES.length];
          vfx.setAimLock(true, _lockOut.x, _lockOut.y, _lockOut.z, 0.34, state.slowMoTimer > 0 ? 0xffd028 : zDef.accent);
          lockShown = true;
          break;
        }
      }
      if (!lockShown) vfx.setAimLock(false);

      // Detect Two-Hand Mega Push (simultaneous open palms or simultaneous dual triggers)
      const bothNow = leftFired && rightFired;
      const syncLeft = leftFired && (simTime - trackers.right.lastPushAt <= DUAL_SYNC_WINDOW);
      const syncRight = rightFired && (simTime - trackers.left.lastPushAt <= DUAL_SYNC_WINDOW);

      if ((bothNow || syncLeft || syncRight) && (simTime - lastMegaAt > 0.26)) {
        lastMegaAt = simTime;
        const L = trackers.left;
        const R = trackers.right;
        const mx = (L.lastX + R.lastX) * 0.5;
        const my = (L.lastY + R.lastY) * 0.5;
        const mz = (L.lastZ + R.lastZ) * 0.5;
        const dx = (L.lastNx + R.lastNx) * 0.5;
        const dy = (L.lastNy + R.lastNy) * 0.5;
        const dz = (L.lastNz + R.lastNz) * 0.5;
        vfx.spawnPalmRing(L.lastX, L.lastY, L.lastZ, L.lastNx, L.lastNy, L.lastNz, 0xfff8e6, false);
        vfx.spawnPalmRing(R.lastX, R.lastY, R.lastZ, R.lastNx, R.lastNy, R.lastNz, 0xfff8e6, false);
        fireVolley(mx, my, mz, dx, dy, dz, true, (amp, ms) => { leftBuzz?.(amp, ms); rightBuzz?.(amp, ms); });
        return;
      }

      if (leftFired) {
        const L = trackers.left;
        fireVolley(L.lastX, L.lastY, L.lastZ, L.lastNx, L.lastNy, L.lastNz, false, leftBuzz);
      }
      if (rightFired) {
        const R = trackers.right;
        fireVolley(R.lastX, R.lastY, R.lastZ, R.lastNx, R.lastNy, R.lastNz, false, rightBuzz);
      }
    }

    // ---- 5. Obstacle Impact & AR Room-Spill Event Handlers ----

    const events = {
      onMenuPrismSmash(p) {
        startNewRun(p.x, p.y, p.z);
      },

      onObstacleDissolve(x, y, z, colorHex) {
        vfx.spawnDissolvePuff(x, y, z, colorHex);
      },

      onGlassShatter(g, isMega, hitX = g.x, hitY = g.y, hitZ = g.z) {
        state.panesShattered++;
        state.totalHits++;
        state.idleSinceHitTimer = 0;
        state.score += pointsForSmash('pane', state.orbCount, false);
        state.comfort = stepComfort(state.comfort, 0.06);
        const nearWindow = g.z > -4.5;
        const paneScale = Math.min(1.5, Math.max(0.45, Math.sqrt(g.w * g.h) * 2.1));
        vfx.spawnShards({
          x: g.x, y: g.y, z: g.z,
          hitX, hitY,
          count: isMega ? 24 : 16,
          spreadX: g.w * 0.44,
          spreadY: g.h * 0.44,
          colorHex: g.colorHex,
          speed: isMega ? 3.8 : 2.9,
          forwardBoost: nearWindow ? 1.85 : 0.45,
          scale: (isMega ? 1.18 : 0.95) * (0.75 + paneScale * 0.25),
          roomSpill: nearWindow,
        });
        vfx.spawnImpactRing(hitX, hitY, hitZ + 0.03, g.colorHex, Math.max(0.42, g.w * 1.15));
        tunnel.triggerLightFlash(hitX, hitY, hitZ, g.colorHex, isMega ? 2.4 : 1.75);
        audio.playGlassShatter(hitX, hitY, hitZ, isMega, paneScale);
      },

      onGateCrack(g, hitX = g.x, hitY = g.y, hitZ = g.z) {
        state.idleSinceHitTimer = 0;
        vfx.spawnSplinters({
          x: hitX, y: hitY, z: hitZ + 0.05,
          count: 12,
          accentHex: 0xfff8ea,
          spreadX: 0.12,
          spreadY: 0.12,
          roomSpill: g.z > -5.5,
          forwardBoost: 1.2,
        });
        vfx.spawnImpactRing(hitX, hitY, hitZ + 0.05, 0xfff8ea, 0.46);
        tunnel.triggerLightFlash(hitX, hitY, hitZ, 0xfff8ea, 1.35);
        audio.playGlassCrack(hitX, hitY, hitZ);
      },

      onGatePaneShatter(g) {
        vfx.spawnShards({
          x: g.x, y: g.y, z: g.z,
          hitX: g.x, hitY: g.y,
          count: 18,
          spreadX: g.w * 0.45,
          spreadY: g.h * 0.45,
          colorHex: g.colorHex,
          speed: 4.1,
          forwardBoost: 2.7,
          scale: 1.15,
          roomSpill: true,
        });
      },

      onGiantGateBreak(wasAuto = false) {
        state.gatesBroken++;
        state.zoneIndex++;
        state.zoneTimer = 0;
        const nextZone = ZONES[state.zoneIndex % ZONES.length];
        if (!wasAuto) {
          state.gateSlowMoTimer = GATE_SLOWMO_DUR;
          state.score += pointsForSmash('gate', state.orbCount, false);
          state.energy = refillEnergy(state.energy, 20);
          state.refillFlashTimer = 0.40;
          state.idleSinceHitTimer = 0;
          state.comfort = stepComfort(state.comfort, 0.12);
        }
        tunnel.triggerZoneWash();
        obstacles.queueSignatureWave(state.zoneIndex);
        vfx.spawnSplinters({
          x: 0, y: 0, z: -0.18,
          count: 54,
          accentHex: nextZone.accent,
          spreadX: PW * 0.44,
          spreadY: PH * 0.38,
          roomSpill: true,
          forwardBoost: 2.2,
        });
        vfx.spawnImpactRing(0, 0, -0.5, nextZone.accent, Math.max(PW, PH) * 1.15);
        tunnel.triggerLightFlash(0, 0, -2.5, nextZone.accent, 3.2);
        audio.playGiantGateBreak(0, 0, -1.2);
      },

      onDominoShatter(g) {
        state.panesShattered++;
        state.totalHits++;
        state.score += pointsForSmash('domino', state.orbCount, false);
        state.idleSinceHitTimer = 0;
        const nearWindow = g.z > -4.5;
        vfx.spawnShards({
          x: g.x, y: g.y, z: g.z,
          hitX: g.x, hitY: g.y,
          count: 14,
          spreadX: g.w * 0.44,
          spreadY: g.h * 0.44,
          colorHex: g.colorHex,
          speed: 3.1,
          forwardBoost: nearWindow ? 1.8 : 0.45,
          scale: 0.92,
          roomSpill: nearWindow,
        });
        vfx.spawnImpactRing(g.x, g.y, g.z + 0.03, g.colorHex, 0.48);
        tunnel.triggerLightFlash(g.x, g.y, g.z, g.colorHex, 1.5);
        audio.playGlassShatter(g.x, g.y, g.z, false, 0.72);
        audio.playCrystalChime(g.x, g.y, g.z, state.streak + g.dominoIndex);
      },

      onCrystalHit(c, fromRoom = false) {
        const prevOrbs = state.orbCount;
        state.crystalsSmashed++;
        state.totalHits++;
        state.streak++;
        state.orbCount = orbCountForStreak(state.streak);
        state.score += pointsForSmash('cube', state.orbCount, fromRoom);
        state.energy = refillEnergy(state.energy, fromRoom ? 12 : 8);
        state.refillFlashTimer = 0.28;
        state.idleSinceHitTimer = 0;
        state.comfort = stepComfort(state.comfort, 0.09);
        vfx.spawnShards({
          x: c.x, y: c.y, z: c.z,
          hitX: c.x, hitY: c.y,
          count: fromRoom ? 18 : 14,
          spreadX: 0.13,
          spreadY: 0.13,
          colorHex: c.colorHex,
          speed: fromRoom ? 2.4 : 2.9,
          forwardBoost: fromRoom ? 0.35 : (c.z > -4.0 ? 1.6 : 0.2),
          scale: 0.86,
          roomSpill: fromRoom || c.z > -4.0,
        });
        vfx.spawnImpactRing(c.x, c.y, c.z, c.colorHex, fromRoom ? 0.48 : 0.56);
        tunnel.triggerLightFlash(c.x, c.y, Math.min(-0.15, c.z), c.colorHex, 1.9);
        audio.playCrystalChime(c.x, c.y, c.z, state.streak);
        if (state.orbCount > prevOrbs) {
          audio.playStreakTierUp(c.x, c.y, c.z, state.orbCount);
        }
      },

      onKeystoneHit(c, _count = 0, fromRoom = false) {
        const prevOrbs = state.orbCount;
        state.crystalsSmashed++;
        state.totalHits++;
        state.streak += 2;
        state.orbCount = orbCountForStreak(state.streak);
        state.score += pointsForSmash('mechanism', state.orbCount, fromRoom);
        state.energy = refillEnergy(state.energy, 14);
        state.refillFlashTimer = 0.32;
        state.idleSinceHitTimer = 0;
        state.comfort = stepComfort(state.comfort, 0.10);
        vfx.spawnShards({
          x: c.x, y: c.y, z: c.z,
          hitX: c.x, hitY: c.y,
          count: 18,
          spreadX: 0.16,
          spreadY: 0.16,
          colorHex: 0xfff8e6,
          speed: fromRoom ? 2.6 : 3.4,
          roomSpill: fromRoom || c.z > -4.5,
        });
        vfx.spawnImpactRing(c.x, c.y, c.z, 0xfff8e6, 0.82);
        tunnel.triggerLightFlash(c.x, c.y, Math.min(-0.15, c.z), 0xfff8e6, 2.35);
        audio.playKeystoneCollapse(c.x, c.y, c.z);
        if (state.orbCount > prevOrbs) {
          audio.playStreakTierUp(c.x, c.y, c.z, state.orbCount);
        }
      },

      onChandelierCascade(c) {
        state.crystalsSmashed++;
        state.totalHits++;
        state.score += pointsForSmash('cube', state.orbCount, false);
        state.energy = refillEnergy(state.energy, 4);
        state.idleSinceHitTimer = 0;
        vfx.spawnShards({
          x: c.x, y: c.y, z: c.z,
          hitX: c.x, hitY: c.y,
          count: 10,
          spreadX: 0.10,
          spreadY: 0.10,
          colorHex: c.colorHex,
          speed: 2.4,
          roomSpill: c.z > -4.5,
        });
        vfx.spawnImpactRing(c.x, c.y, c.z, c.colorHex, 0.44);
        tunnel.triggerLightFlash(c.x, c.y, c.z, c.colorHex, 1.3);
        audio.playCrystalChime(c.x, c.y, c.z, state.streak + 2);
      },

      onSwitchHit(s) {
        state.totalHits++;
        state.score += pointsForSmash('mechanism', state.orbCount, false);
        state.energy = refillEnergy(state.energy, 10);
        state.refillFlashTimer = 0.25;
        state.idleSinceHitTimer = 0;
        state.comfort = stepComfort(state.comfort, 0.08);
        vfx.spawnImpactRing(s.x, s.y, s.z, 0x4cff9a, 0.65);
        vfx.spawnShards({
          x: s.x, y: s.y, z: s.z,
          hitX: s.x, hitY: s.y,
          count: 8,
          spreadX: 0.10,
          spreadY: 0.10,
          colorHex: 0x4cff9a,
          speed: 2.1,
          roomSpill: false,
        });
        tunnel.triggerLightFlash(s.x, s.y, s.z, 0x4cff9a, 1.85);
        audio.playSwitchSlam(s.x, s.y, s.z);
      },

      onGoldenPrismHit(c, fromRoom = false) {
        const prevOrbs = state.orbCount;
        state.crystalsSmashed++;
        state.totalHits++;
        state.streak++;
        state.orbCount = orbCountForStreak(state.streak);
        state.score += pointsForSmash('golden', state.orbCount, fromRoom);
        state.energy = refillEnergy(state.energy, 20);
        state.refillFlashTimer = 0.42;
        state.idleSinceHitTimer = 0;
        state.comfort = stepComfort(state.comfort, 0.12);
        state.slowMoTimer = SLOWMO_DURATION;
        vfx.spawnShards({
          x: c.x, y: c.y, z: c.z,
          hitX: c.x, hitY: c.y,
          count: 22,
          spreadX: 0.16,
          spreadY: 0.18,
          colorHex: 0xffd028,
          speed: fromRoom ? 2.5 : 3.3,
          forwardBoost: fromRoom ? 0.5 : 2.0,
          roomSpill: true,
        });
        vfx.spawnImpactRing(c.x, c.y, c.z, 0xffd028, 0.95);
        tunnel.triggerLightFlash(c.x, c.y, Math.min(-0.15, c.z), 0xffd028, 2.8);
        audio.playSlowMoDrop(c.x, c.y, c.z);
        if (state.orbCount > prevOrbs) {
          audio.playStreakTierUp(c.x, c.y, c.z, state.orbCount);
        }
      },

      onPortalBreach(b) {
        // Portal membrane shimmer ripple right on the z=0 plane as a cube emerges into the room!
        vfx.spawnImpactRing(b.x, b.y, 0.015, b.colorHex, b.scale * 2.6);
        tunnel.triggerLightFlash(b.x, b.y, -0.25, b.colorHex, 1.25);
        audio.playPortalBreach(b.x, b.y, 0.05);
      },

      onBreacherDissolve(b) {
        // Forgiving harmless 3.5s sparkle dissolve (cubes never hurt you!)
        vfx.spawnDissolvePuff(b.x, b.y, b.z, b.colorHex);
        audio.playCubeDissolve(b.x, b.y, b.z);
      },

      onWindowShatter(g) {
        if (state.phase !== 'playing') return;
        // Forgiving-to-tense Crystal Energy Bar: light nibbles early (-10), deeper stakes late (-30),
        // with post-hit grace and invisible comfort slowdown so kids never spiral into frustration!
        state.streak = 0;
        state.orbCount = 1;
        state.comfort = stepComfort(state.comfort, -0.22);

        if (state.damageGraceTimer <= 0) {
          const drain = energyDrainForTier(state.skillTier);
          state.energy = Math.max(0, state.energy - drain);
          state.damageGraceTimer = damageGraceForTier(state.skillTier);
          state.damageFlashTimer = 0.45;
        }

        const zDef = ZONES[state.zoneIndex % ZONES.length];
        vfx.spawnShards({
          x: g.x, y: g.y, z: 0.02,
          count: 14,
          spreadX: g.w * 0.40,
          spreadY: g.h * 0.36,
          colorHex: g.colorHex,
          speed: 2.1,
          forwardBoost: 1.65,
          scale: 0.88,
          roomSpill: true,
        });
        vfx.spawnSplinters({
          x: g.x, y: g.y, z: 0.02,
          count: 24,
          accentHex: zDef.accent,
          spreadX: g.w * 0.42,
          spreadY: g.h * 0.36,
          roomSpill: true,
          forwardBoost: 1.5,
        });
        audio.playWindowSoftThud(g.x, g.y, 0.05);

        if (state.energy <= 0) {
          finishRun();
        }
      },
    };

    // ---- 6. Per-Frame Game Loop ----

    function update(rawDt, t, _touches, hands) {
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      simTime += dt;

      syncFrame();
      floorScanTimer += dt;
      if (floorScanTimer > 2.5) {
        floorScanTimer = 0;
        scanFloorPlane();
      }

      // Timers for slow-mo, grace window, HUD flashes & gameover settle beat
      if (state.slowMoTimer > 0) state.slowMoTimer = Math.max(0, state.slowMoTimer - dt);
      if (state.gateSlowMoTimer > 0) state.gateSlowMoTimer = Math.max(0, state.gateSlowMoTimer - dt);
      if (state.damageGraceTimer > 0) state.damageGraceTimer = Math.max(0, state.damageGraceTimer - dt);
      if (state.damageFlashTimer > 0) state.damageFlashTimer = Math.max(0, state.damageFlashTimer - dt);
      if (state.refillFlashTimer > 0) state.refillFlashTimer = Math.max(0, state.refillFlashTimer - dt);
      if (state.recordFlashTimer > 0) state.recordFlashTimer = Math.max(0, state.recordFlashTimer - dt);
      if (state.phase === 'playing' && state.shootHintTimer > 0) {
        state.shootHintElapsed += dt;
        state.shootHintTimer = Math.max(0, state.shootHintTimer - dt);
      }
      const shootHintAlpha = state.phase === 'playing' && state.shootHintTimer > 0
        ? Math.min(1, state.shootHintElapsed / 0.25) * Math.min(1, state.shootHintTimer / 0.45)
        : 0;

      const goldenSlow = state.slowMoTimer > 0 ? Math.min(1, state.slowMoTimer / 0.45) : 0;
      const gateSlow = state.gateSlowMoTimer > 0 ? Math.min(1, state.gateSlowMoTimer / 0.35) : 0;
      const slowMoMix = Math.max(goldenSlow, gateSlow);

      let targetSpeed = 0.75;
      if (state.phase === 'playing') {
        state.skillTier = computeSkillTier(
          state.crystalsSmashed,
          state.panesShattered,
          state.totalHits,
          state.distance,
          state.zoneIndex,
        );
        const baseSpeed = speedForSkillAndComfort(state.skillTier, state.zoneIndex, state.comfort);
        const speedScale = gateSlow > 0.01
          ? (1 - gateSlow * 0.72)
          : (1 - goldenSlow * (1 - SLOWMO_SPEED_SCALE));
        targetSpeed = baseSpeed * speedScale;
      } else if (state.phase === 'gameover') {
        targetSpeed = 0.0;
        state.gameOverTimer += dt;
        if (!state.replayPrismSpawned && state.gameOverTimer >= GAMEOVER_PRISM_DELAY) {
          state.replayPrismSpawned = true;
          obstacles.spawnMenuPrism(true, ZONES[state.zoneIndex % ZONES.length].accent);
        }
      }

      liveTunnelSpeed += (targetSpeed - liveTunnelSpeed) * (1 - Math.exp(-3.6 * dt));
      const tunnelSpeed = liveTunnelSpeed;

      if (state.phase === 'playing') {
        // Distance counter, once-per-run celebratory New-Record gold glint & gentle unattended drain
        state.distance += tunnelSpeed * dt;
        state.idleSinceHitTimer += dt;

        // Gentle unattended energy decay so putting hands down cleanly ends the run instead of auto-playing forever
        if (state.idleSinceHitTimer > IDLE_DRAIN_DELAY) {
          state.energy = Math.max(0, state.energy - IDLE_DRAIN_RATE * dt);
          if (state.energy <= 0) {
            finishRun();
          }
        }

        if (shouldTriggerNewRecord(state.distance, state.initialBest, state.recordCelebrated)) {
          state.recordCelebrated = true;
          state.isNewRecord = true;
          state.recordFlashTimer = 3.2;
          vfx.spawnSplinters({
            x: 0, y: PH * 0.44, z: 0.06,
            count: 18,
            accentHex: 0xffd028,
            spreadX: 0.24,
            spreadY: 0.04,
            roomSpill: true,
            forwardBoost: 0.55,
          });
          tunnel.triggerLightFlash(0, PH * 0.36, -0.35, 0xffd028, 2.2);
          audio.playNewRecordFanfare(0, PH * 0.44, 0.08);
        }

        if (state.distance > state.best) {
          state.best = Math.floor(state.distance);
          bestSaveTimer += dt;
          if (bestSaveTimer > 1.5) {
            bestSaveTimer = 0;
            writeBestMeters(state.best);
          }
        }

        // Only schedule Giant Crystal Gate zone transitions once the child reaches comfortable mastery (Tier 4+)
        if (state.skillTier >= 4 && !obstacles.isGateActive()) {
          state.zoneTimer += dt;
          if (state.zoneTimer >= ZONE_DURATION) {
            obstacles.spawnGiantCrystalGate(state.zoneIndex);
          }
        }
      }

      // 1. Update dual-bus synthwave music sequencer (soft ambient in ready/gameover, full groove when playing!)
      const beatPulse = audio.update(dt, {
        zoneIndex: state.zoneIndex,
        streak: state.streak,
        slowMoMix,
        active: state.phase === 'playing',
      });

      // 2. Process bare-hand open-palm pushes, optional Quest controller triggers & gentle breacher/prism touch
      processHands(dt, hands || []);
      obstacles.processBreacherHands(hands || [], events);

      // 3. Advance & render frameless dark gallery + real-time ball/shatter dynamic lights + top HUD
      tunnel.update(dt, simTime, {
        phase: state.phase,
        zoneIndex: state.zoneIndex,
        beatPulse,
        slowMoMix,
        score: state.score,
        distMeters: state.distance,
        bestMeters: state.best,
        energy: state.energy,
        orbCount: state.orbCount,
        recordFlash: state.recordFlashTimer,
        damageFlash: state.damageFlashTimer,
        refillFlash: state.refillFlashTimer,
        isNewRecord: state.isNewRecord,
        shootHintAlpha,
        orbs: vfx.orbs,
      });

      // 4. Advance & render approaching obstacles / gallery cubes / breached & menu prisms / switches / gate
      obstacles.update(dt, t, {
        speed: tunnelSpeed,
        zoneIndex: state.zoneIndex,
        skillTier: state.skillTier,
        comfort: state.comfort,
        spawning: state.phase === 'playing',
        accentColor: tunnel.liveAccent,
        events,
      });

      // 5. Advance room-crossing VFX pools (orbs, shards onto real floorY, palm rings, aim-lock glint)
      const vfxDt = gateSlow > 0.05 ? dt * (1 - gateSlow * 0.55) : dt;
      vfx.update(vfxDt, t, {
        floorY: wallFloorY,
        accentColor: tunnel.liveAccent,
        tunnelSpeed,
      });

      // 6. Swept segment collision check for every active orb against Menu Prism, breached room cubes & gallery
      const orbPool = vfx.orbs;
      for (let i = 0; i < orbPool.length; i++) {
        const o = orbPool[i];
        if (!o.active) continue;
        if (obstacles.testOrbHits(o, events)) {
          vfx.deactivateOrb(i);
        }
      }
    }

    // ---- 7. Clean Disposal ----
    function dispose() {
      if (state.distance > state.best) state.best = Math.floor(state.distance);
      writeBestMeters(state.best);

      audio.dispose();
      obstacles.dispose();
      vfx.dispose();
      tunnel.dispose();
      studioEnv.dispose();

      if (occludedEntity) {
        occludedEntity.dispose();
      } else {
        occludedGroup.removeFromParent();
      }
      if (freeEntity) {
        freeEntity.dispose();
      } else {
        free.removeFromParent();
      }
    }

    return {
      update,
      state,
      startNewRun,
      dispose,
    };
  },
};
