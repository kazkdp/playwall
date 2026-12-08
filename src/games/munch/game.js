// Monster Munch v2 — Body-Anchored Recessed Stencil Floor Pit, 100% Dedicated Bare-Hand Physics,
// Self-Owned Diorama Portal Stencil (128 / 0x80), Zero-Text 3D Sill Energy Bar, Sculpted 3D Specials
// in 1 BatchedMesh (Coiled Spring, Horseshoe Magnet, Star Pinata), Real XRPlane Wall Ricochets,
// and Head-Locked Adaptive Music + Triple PositionalAudio Emitters (IWSDK 1.2.0 / Quest 3).
import {
  Group, Vector3, Quaternion, Matrix4, Box3,
  SceneUnderstandingSystem, XRPlane, XRMesh,
} from '@iwsdk/core';
import {
  THEMES, TIERS, DEFAULT_ZONE, HOLE_MIN_R, FEED_READY_RATIO, FEED_WALL_DIST,
  holeRadiusForWeight, highestUnlockedTier, resolveZoneBounds,
} from './themes.js';
import { createMunchAudio } from './audio.js';
import { createDioramaWindow, MUNCH_PORTAL_REF } from './diorama.js';
import { createToyBox } from './toys.js';
import { createMonsterAndVortex, MUNCH_PIT_REF } from './monster.js';

const BEST_STORAGE_KEY = 'playwall_munch_bestlevel';
const MAX_PIT_LEASH = 0.95;        // Max hand-steering reach around player's body (still must walk!)
const REST_FORWARD_OFFSET = 0.50;  // Default resting spot in front of body so you don't look straight down
const FIRE_INTERVAL = 0.032;       // ~31 items/sec rapid popcorn cannon burst
const BURP_DUR = 0.42;             // comedic puffy-cheek pause before rainbow confetti burp
const CELEBRATE_DUR = 2.55;        // synchronized room confetti + diorama sky fireworks!
const STREAK_TIMEOUT = 1.45;
const BOOP_COOLDOWN = 0.48;
const BOOP_RADIUS = 0.14;
const CRAVING_FIRST_DELAY = 4.2;
const CRAVING_INTERVAL = 13.5;
const HAND_RING_SIZE = 6;          // ~45-70ms velocity window for accurate bare-hand throws
const BOOP_COLORS = [0xff5fa2, 0xffd633, 0x00f0ff, 0xffffff];
const HOVER_COLORS = [0xffe866, 0xffffff];
const FURNITURE_LABELS = ['table', 'couch', 'sofa', 'chair', 'bed', 'desk', 'storage', 'plant', 'lamp'];
const TABLETOP_LABELS = ['table', 'desk', 'couch', 'sofa', 'storage', 'bed'];

// Reusable scratch math objects (zero per-frame heap allocations)
const _headWorld = new Vector3();
const _headWall = new Vector3();
const _headDirWorld = new Vector3();
const _headDirWall = new Vector3();
const _mouthPos = new Vector3();
const _nosePos = new Vector3();
const _cravingPos = new Vector3();
const _catchLookPos = new Vector3();
const _scaleScratch = new Vector3();
const _box = new Box3();
const _boxMin = new Vector3();
const _boxMax = new Vector3();
const _planeWorld = new Vector3();
const _planeNormal = new Vector3();
const _wallInvQ = new Quaternion();
const _planeQ = new Quaternion();

function readBestLevel() {
  try {
    const raw = globalThis.localStorage?.getItem(BEST_STORAGE_KEY);
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    return 1;
  }
}

function writeBestLevel(val) {
  try {
    globalThis.localStorage?.setItem(BEST_STORAGE_KEY, String(Math.max(1, Math.floor(val))));
  } catch { /* storage unavailable */ }
}

function createHandTracker() {
  const ring = [];
  for (let i = 0; i < HAND_RING_SIZE; i++) {
    ring.push({ x: 0, y: 0, z: 0, t: 0, valid: false });
  }
  return {
    heldIdx: -1,
    hoverIdx: -1,
    wasPinching: false,
    prevCurl: 0.5,
    seenThisFrame: false,
    ring,
    ringHead: 0,
    lastX: 0,
    lastY: 0,
    lastZ: 0,
    hasPrev: false,
  };
}

export default {
  create({ PW, PH, group, world = null, head = null, listener = null, space = null }) {
    // ---- Wall <-> World Frame Synchronization ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const toWall = new Matrix4().copy(toWorld).invert();
    const wallPos = new Vector3();
    const wallQ = new Quaternion();
    const sillY = -PH * 0.5 + 0.08;

    let worldFloorY = 0.0;
    let wallFloorY = -1.35;
    let detectedPlaneFloorY = null;
    let furnitureRects = [];
    let tabletopSurfaces = [];
    let roomWalls = [];
    let zoneBounds = { ...DEFAULT_ZONE };
    let scanTimer = 0;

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
      toWall.copy(toWorld).invert();
      toWorld.decompose(wallPos, wallQ, _scaleScratch);
      _wallInvQ.copy(wallQ).invert();
      recomputeFloor();
    }
    readFrame();

    // `free`: unclipped room-space container synced to the PlayWall's world transform
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) {
      group.add(free);
    } else {
      free.position.copy(wallPos);
      free.quaternion.copy(wallQ);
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
      if (!moved) return false;
      toWorld.copy(group.matrixWorld);
      readFrame();
      if (freeEntity) {
        free.position.copy(wallPos);
        free.quaternion.copy(wallQ);
      }
      return true;
    }

    // ---- IWSDK SceneUnderstandingSystem: Floor, Tabletops (XRMesh + XRPlane) & Vertical Walls ----
    function scanSceneUnderstanding() {
      const su = world?.getSystem?.(SceneUnderstandingSystem);
      if (!su) return;

      let bestFloorY = detectedPlaneFloorY;
      const detectedWalls = [];
      const planeTables = [];
      const planeEntities = su.queries?.planeEntities?.entities;
      if (planeEntities) {
        let lowestFloor = Infinity;
        for (const entity of planeEntities) {
          try {
            const xrPlane = entity.getValue(XRPlane, '_plane');
            const label = String(xrPlane?.semanticLabel ?? '').toLowerCase();
            const obj = entity.object3D;
            if (!obj) continue;
            obj.getWorldPosition(_planeWorld);

            if (label === 'floor') {
              if (_planeWorld.y < lowestFloor) lowestFloor = _planeWorld.y;
            } else if (label === 'wall' || label === 'wall art' || label === 'window' || label === 'door') {
              // Convert real vertical wall plane into wall-space ricochet boundary!
              _box.setFromObject(obj);
              if (_box.isEmpty()) continue;
              obj.getWorldQuaternion(_planeQ);
              // XRPlane normal is +Y in plane-local coordinates (or +Z for vertical planes in some runtimes); pick largest horizontal component
              _planeNormal.set(0, 1, 0).applyQuaternion(_planeQ).applyQuaternion(_wallInvQ);
              if (Math.hypot(_planeNormal.x, _planeNormal.z) < 0.35) {
                _planeNormal.set(0, 0, 1).applyQuaternion(_planeQ).applyQuaternion(_wallInvQ);
              }
              const nLen = Math.hypot(_planeNormal.x, _planeNormal.z);
              if (nLen < 0.5) continue;
              let nx = _planeNormal.x / nLen;
              let nz = _planeNormal.z / nLen;

              let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
              _boxMin.copy(_box.min);
              _boxMax.copy(_box.max);
              for (let ci = 0; ci < 8; ci++) {
                _planeWorld.set(
                  (ci & 1) ? _boxMax.x : _boxMin.x,
                  (ci & 2) ? _boxMax.y : _boxMin.y,
                  (ci & 4) ? _boxMax.z : _boxMin.z,
                ).applyMatrix4(toWall);
                if (_planeWorld.x < minX) minX = _planeWorld.x;
                if (_planeWorld.x > maxX) maxX = _planeWorld.x;
                if (_planeWorld.z < minZ) minZ = _planeWorld.z;
                if (_planeWorld.z > maxZ) maxZ = _planeWorld.z;
              }
              const cx = (minX + maxX) * 0.5;
              const cz = (minZ + maxZ) * 0.5;
              // Orient normal inward toward the play-zone center (0, 1.35)
              if ((0 - cx) * nx + (1.35 - cz) * nz < 0) {
                nx = -nx;
                nz = -nz;
              }
              const d = cx * nx + cz * nz;
              // Keep walls reasonably bounding the play room
              if (Math.abs(cx) < 3.6 && cz > -0.4 && cz < 4.0) {
                detectedWalls.push({ nx, nz, d, minX, maxX, minZ, maxZ });
              }
            } else if (TABLETOP_LABELS.some((k) => label.includes(k))) {
              _box.setFromObject(obj);
              if (_box.isEmpty()) continue;
              const topWorldY = _box.max.y;
              let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
              let topWallY = -Infinity;
              _boxMin.copy(_box.min);
              _boxMax.copy(_box.max);
              for (let ci = 0; ci < 8; ci++) {
                _planeWorld.set(
                  (ci & 1) ? _boxMax.x : _boxMin.x,
                  (ci & 2) ? _boxMax.y : _boxMin.y,
                  (ci & 4) ? _boxMax.z : _boxMin.z,
                ).applyMatrix4(toWall);
                if (_planeWorld.x < minX) minX = _planeWorld.x;
                if (_planeWorld.x > maxX) maxX = _planeWorld.x;
                if (_planeWorld.z < minZ) minZ = _planeWorld.z;
                if (_planeWorld.z > maxZ) maxZ = _planeWorld.z;
                if (_planeWorld.y > topWallY) topWallY = _planeWorld.y;
              }
              planeTables.push({ label, minX, maxX, minZ, maxZ, topY: topWallY, topWorldY });
            }
          } catch { /* plane entity disposed mid-frame */ }
        }
        if (Number.isFinite(lowestFloor)) bestFloorY = lowestFloor;
      }

      const floorYRef = bestFloorY !== null ? bestFloorY : worldFloorY;
      const rects = [];
      const tables = [];

      // Filter plane tabletops against detected floor elevation
      for (let i = 0; i < planeTables.length; i++) {
        const pt = planeTables[i];
        const hAbove = pt.topWorldY - floorYRef;
        if (hAbove >= 0.28 && hAbove <= 1.15 && pt.maxZ > 0.35 && pt.minZ < 2.65 && pt.maxX > -1.45 && pt.minX < 1.45) {
          tables.push({ label: pt.label, minX: pt.minX, maxX: pt.maxX, minZ: pt.minZ, maxZ: pt.maxZ, topY: pt.topY });
          rects.push({ label: pt.label, minX: pt.minX, maxX: pt.maxX, minZ: pt.minZ, maxZ: pt.maxZ });
        }
      }

      const meshEntities = su.queries?.meshEntities?.entities;
      const occluderBoxes = [];
      if (meshEntities) {
        for (const entity of meshEntities) {
          try {
            const label = String(entity.getValue(XRMesh, 'semanticLabel') ?? '').toLowerCase();
            const isFurn = FURNITURE_LABELS.some((k) => label.includes(k));
            if (!isFurn || !entity.object3D) continue;
            _box.setFromObject(entity.object3D);
            if (_box.isEmpty()) continue;

            const topWorldY = _box.max.y;
            const heightAboveFloor = topWorldY - floorYRef;

            let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
            let minWallY = Infinity, topWallY = -Infinity;
            _boxMin.copy(_box.min);
            _boxMax.copy(_box.max);
            for (let ci = 0; ci < 8; ci++) {
              _planeWorld.set(
                (ci & 1) ? _boxMax.x : _boxMin.x,
                (ci & 2) ? _boxMax.y : _boxMin.y,
                (ci & 4) ? _boxMax.z : _boxMin.z,
              ).applyMatrix4(toWall);
              if (_planeWorld.x < minX) minX = _planeWorld.x;
              if (_planeWorld.x > maxX) maxX = _planeWorld.x;
              if (_planeWorld.z < minZ) minZ = _planeWorld.z;
              if (_planeWorld.z > maxZ) maxZ = _planeWorld.z;
              if (_planeWorld.y < minWallY) minWallY = _planeWorld.y;
              if (_planeWorld.y > topWallY) topWallY = _planeWorld.y;
            }
            rects.push({ label, minX, maxX, minZ, maxZ });
            occluderBoxes.push({ minX, maxX, minY: minWallY, maxY: topWallY, minZ, maxZ });

            const isTabletop = TABLETOP_LABELS.some((k) => label.includes(k));
            if (isTabletop && heightAboveFloor >= 0.28 && heightAboveFloor <= 1.15 && maxZ > 0.35 && minZ < 2.65 && maxX > -1.45 && minX < 1.45) {
              const dup = tables.some((t) => Math.abs((t.minX + t.maxX) * 0.5 - (minX + maxX) * 0.5) < 0.25 && Math.abs((t.minZ + t.maxZ) * 0.5 - (minZ + maxZ) * 0.5) < 0.25);
              if (!dup) {
                tables.push({ label, minX, maxX, minZ, maxZ, topY: topWallY });
              }
            }
          } catch { /* stale XRMesh */ }
        }
      }

      detectedPlaneFloorY = bestFloorY;
      furnitureRects = rects;
      tabletopSurfaces = tables;
      roomWalls = detectedWalls;
      recomputeFloor();
      toys.setRoomWalls(roomWalls);
      monster?.setFurnitureOccluders?.(occluderBoxes);
    }

    // ---- Subsystems ----
    const audio = createMunchAudio({ parent: free, getListener: listener });
    const diorama = createDioramaWindow({ PW, PH, wallGroup: group });
    const toys = createToyBox({ parent: free });
    const monster = createMonsterAndVortex({ PW, PH, freeGroup: free });

    // ---- Game State ----
    const state = {
      level: 1,
      bestLevel: readBestLevel(),
      theme: THEMES[0].id,
      twist: THEMES[0].twist,
      phase: 'collecting', // 'collecting' | 'feed_ready' | 'feeding' | 'burping' | 'celebrating'
      swallowed: 0,
      total: 0,
      tabletopCount: 0,
      stackedCount: 0,
      paradeCount: 0,
      specialCount: 0,
      fed: 0,
      holeR: HOLE_MIN_R,
      tier: 0,
      headX: 0,
      headZ: 1.45,
      vortexX: 0,
      vortexZ: 1.45,
      worldFloorY,
      wallFloorY,
      furnitureCount: 0,
      roomWallCount: 0,
      magnetActive: false,
      cravingIdx: -1,
      cravingsFulfilled: 0,
      sillTosses: 0,
      pinatasPopped: 0,
      nestedOpened: 0,
      bounceWaves: 0,
      towersCollapsed: 0,
      noseBoops: 0,
      swatCount: 0,
      scoopedCount: 0,
      heldCount: 0,
      thrownCatches: 0,
      wallRicochets: 0,
      heavyTeeters: 0,
      musicStage: 0,
      occludable: false,
      portalStencilRef: MUNCH_PORTAL_REF,
      pitStencilRef: MUNCH_PIT_REF,
    };

    let disposed = false;
    let time = 0;
    let weight = 0;
    let holeTargetR = HOLE_MIN_R;
    let streak = 0;
    let streakTimer = 0;
    let fireTimer = 0;
    let fireSeq = 0;
    let feedReadyTimer = 0;
    let burpTimer = 0;
    let celebrateTimer = 0;
    let magnetTimer = 0;
    let cravingCooldown = CRAVING_FIRST_DELAY;
    let cravingGlanceTimer = 0;
    let boopCooldown = 0;
    let vortexInitialized = false;
    let mockHeadXZ = null;

    let currentHands = [];
    const handTrackers = {
      left: createHandTracker(),
      right: createHandTracker(),
    };

    function buzzAll(intensity, ms) {
      if (!currentHands || currentHands.length === 0) return;
      for (let i = 0; i < currentHands.length; i++) {
        currentHands[i]?.buzz?.(intensity, ms);
      }
    }

    function startLevel(levelNum, playWaterfall = false) {
      scanSceneUnderstanding();
      try {
        zoneBounds = resolveZoneBounds(space?.());
      } catch {
        zoneBounds = { ...DEFAULT_ZONE };
      }
      state.level = levelNum;
      if (levelNum > state.bestLevel) {
        state.bestLevel = levelNum;
        writeBestLevel(state.bestLevel);
      }

      handTrackers.left.heldIdx = -1;
      handTrackers.left.hoverIdx = -1;
      handTrackers.right.heldIdx = -1;
      handTrackers.right.hoverIdx = -1;

      const info = toys.loadLevel(levelNum, furnitureRects, tabletopSurfaces, {
        sillY,
        wallFloorY,
        waterfall: playWaterfall && false,
        zoneBounds,
      });
      state.theme = info.theme.id;
      state.twist = info.theme.twist;
      state.phase = 'collecting';
      state.swallowed = 0;
      state.total = info.total;
      state.tabletopCount = info.tabletopCount;
      state.stackedCount = info.stackedCount;
      state.paradeCount = info.paradeCount;
      state.specialCount = info.specialCount;
      state.fed = 0;
      state.tier = 0;
      state.furnitureCount = furnitureRects.length;
      state.roomWallCount = roomWalls.length;
      state.magnetActive = false;
      state.cravingIdx = -1;
      state.pinatasPopped = 0;
      state.heldCount = 0;

      weight = 0;
      holeTargetR = HOLE_MIN_R;
      streak = 0;
      streakTimer = 0;
      fireTimer = 0;
      fireSeq = 0;
      feedReadyTimer = 0;
      burpTimer = 0;
      celebrateTimer = 0;
      magnetTimer = 0;
      cravingCooldown = CRAVING_FIRST_DELAY;
      cravingGlanceTimer = 0;

      diorama.applyTheme(info.theme);
      monster.applyTheme(info.theme);
      monster.resetPuff();
      toys.setWorldFloorY(worldFloorY);
      if (playWaterfall) audio.playWaterfallPour();
    }

    // Body-Leashed + Single-Hand-Steered Floor Hole:
    // Only one hand steers at a time. Switching to the other hand (when the first lifts or the second
    // actively points/pinches down) runs a 0.22 s visual jump arc of the glowing tether across hands.
    let activeTetherHand = null;
    let steeringSide = null;
    let steerGraceTimer = 0;
    let tetherJumpT = 1;
    let lastSteerPos = null;
    const tetherJumpFrom = new Vector3();
    const TETHER_JUMP_DUR = 0.22;
    let scannedRoomApplied = false;

    function isHandAimingFloor(h, side, headX, headZ) {
      if (!h || handTrackers[side]?.heldIdx >= 0) return null;
      // Ignore hands hanging relaxed low at your side or straight down at your thigh
      if (h.y < wallFloorY + 0.45) return null;
      if (Math.hypot(h.x - headX, h.z - headZ) > 1.35) return null;
      const dir = h.dir;
      if (!dir || dir.y >= -0.18 || dir.y <= -0.92) return null;
      const tHit = (wallFloorY - h.y) / dir.y;
      if (tHit <= 0.10 || tHit >= 5.5) return null;
      return {
        h,
        side,
        rawX: h.x + dir.x * tHit,
        rawZ: h.z + dir.z * tHit,
        pinch: h.shape ? (h.shape.pinch ?? 0) : (h.active ? 1 : 0),
        start: Boolean(h.start),
      };
    }

    function updateBodyAnchoredPit(dt, hands = []) {
      let headX = 0;
      let headZ = 1.45;
      let fwdX = 0;
      let fwdZ = 1;

      if (mockHeadXZ) {
        headX = mockHeadXZ.x;
        headZ = mockHeadXZ.z;
        fwdX = 0;
        fwdZ = 0; // mockHead places pit directly at (x, z) for deterministic tests
      } else if (head) {
        head.getWorldPosition(_headWorld);
        _headWall.copy(_headWorld).applyMatrix4(toWall);
        headX = _headWall.x;
        headZ = _headWall.z;
        head.getWorldDirection(_headDirWorld).negate();
        _headDirWall.copy(_headDirWorld).transformDirection(toWall);
        const fl = Math.hypot(_headDirWall.x, _headDirWall.z);
        if (fl > 0.15) {
          fwdX = _headDirWall.x / fl;
          fwdZ = _headDirWall.z / fl;
        }
      }

      state.headX = headX;
      state.headZ = headZ;

      let targetX = headX + fwdX * REST_FORWARD_OFFSET;
      let targetZ = headZ + fwdZ * REST_FORWARD_OFFSET;
      let tether = null;

      if (tetherJumpT < 1) {
        tetherJumpT = Math.min(1, tetherJumpT + dt / TETHER_JUMP_DUR);
      }

      if (!mockHeadXZ && hands && hands.length > 0) {
        let leftAim = null;
        let rightAim = null;
        for (let i = 0; i < hands.length; i++) {
          const h = hands[i];
          const side = h.id === 'left' ? 'left' : 'right';
          const aim = isHandAimingFloor(h, side, headX, headZ);
          if (side === 'left') leftAim = aim;
          else rightAim = aim;
        }

        const prevSide = steeringSide;
        const curAim = steeringSide === 'left' ? leftAim : (steeringSide === 'right' ? rightAim : null);
        const otherAim = steeringSide === 'left' ? rightAim : leftAim;

        if (!steeringSide) {
          if (rightAim) steeringSide = 'right';
          else if (leftAim) steeringSide = 'left';
        } else if (curAim) {
          steerGraceTimer = 0.35;
          // Other hand only takes over when raised AND explicitly pinching/clicking
          if (otherAim && (otherAim.start || otherAim.pinch > 0.65)) {
            steeringSide = otherAim.side;
          }
        } else {
          steerGraceTimer = Math.max(0, steerGraceTimer - dt);
          if (otherAim && (steerGraceTimer <= 0 || otherAim.start || otherAim.pinch > 0.55)) {
            steeringSide = otherAim.side;
            steerGraceTimer = 0.35;
          } else if (!otherAim && steerGraceTimer <= 0) {
            steeringSide = null;
            lastSteerPos = null;
          }
        }

        const chosen = steeringSide === 'left' ? leftAim : (steeringSide === 'right' ? rightAim : null);
        if (chosen) {
          if (prevSide && prevSide !== steeringSide && lastSteerPos) {
            tetherJumpFrom.set(lastSteerPos.x, lastSteerPos.y, lastSteerPos.z);
            tetherJumpT = 0;
            audio.setHandEmitterPosition(chosen.h.x, chosen.h.y, chosen.h.z);
            audio.playHandHover();
            toys.spawnVfxBurst(chosen.h.x, chosen.h.y, chosen.h.z, 6, HOVER_COLORS, {
              speedMin: 0.25, speedMax: 0.75, upMin: 0.1, upMax: 0.5, scale: 0.5, gravity: 1.5, lifeMin: 0.18, lifeMax: 0.34,
            });
          }
          if (!lastSteerPos) lastSteerPos = { x: chosen.h.x, y: chosen.h.y, z: chosen.h.z };
          else {
            lastSteerPos.x = chosen.h.x;
            lastSteerPos.y = chosen.h.y;
            lastSteerPos.z = chosen.h.z;
          }

          const dx = chosen.rawX - headX;
          const dz = chosen.rawZ - headZ;
          const rawDist = Math.hypot(dx, dz);
          let taut = 0;
          if (rawDist > MAX_PIT_LEASH) {
            const k = MAX_PIT_LEASH / rawDist;
            targetX = headX + dx * k;
            targetZ = headZ + dz * k;
            taut = Math.min(1, (rawDist - MAX_PIT_LEASH) / 0.85);
          } else {
            targetX = chosen.rawX;
            targetZ = chosen.rawZ;
          }
          tether = { x: chosen.h.x, y: chosen.h.y, z: chosen.h.z, taut };
        }
      }
      activeTetherHand = tether;

      const pad = Math.max(0.14, state.holeR * 0.75);
      targetX = Math.max(zoneBounds.x0 + pad, Math.min(zoneBounds.x1 - pad, targetX));
      targetZ = Math.max(zoneBounds.z0 + pad, Math.min(zoneBounds.z1 - pad, targetZ));

      if (!vortexInitialized) {
        state.vortexX = targetX;
        state.vortexZ = targetZ;
        vortexInitialized = true;
      } else {
        const rate = tether ? 14.0 : 9.5;
        const alpha = 1 - Math.exp(-rate * dt);
        state.vortexX += (targetX - state.vortexX) * alpha;
        state.vortexZ += (targetZ - state.vortexZ) * alpha;
      }
    }

    function recordHandSample(tracker, x, y, z, now) {
      const slot = tracker.ring[tracker.ringHead];
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.t = now;
      slot.valid = true;
      tracker.ringHead = (tracker.ringHead + 1) % HAND_RING_SIZE;
    }

    function computeReleaseVelocity(tracker, curX, curY, curZ, now) {
      // Find the oldest valid sample within ~45-95ms for crisp, jitter-free bare-hand throws
      let bestSample = null;
      let bestDt = 0;
      for (let i = 0; i < HAND_RING_SIZE; i++) {
        const s = tracker.ring[i];
        if (!s.valid) continue;
        const dt = now - s.t;
        if (dt >= 0.025 && dt <= 0.11 && dt > bestDt) {
          bestDt = dt;
          bestSample = s;
        }
      }
      if (!bestSample || bestDt <= 0.001) {
        return { vx: 0, vy: 0.35, vz: 0 };
      }
      let vx = (curX - bestSample.x) / bestDt;
      let vy = (curY - bestSample.y) / bestDt;
      let vz = (curZ - bestSample.z) / bestDt;
      const mag = Math.hypot(vx, vy, vz);
      if (mag > 7.5) {
        const k = 7.5 / mag;
        vx *= k; vy *= k; vz *= k;
      }
      return { vx, vy, vz };
    }

    function triggerMonsterSillToss(count = 4) {
      const tossed = toys.tossSillTreats(count, sillY, wallFloorY, state.vortexX, state.vortexZ);
      if (tossed > 0) {
        state.sillTosses += tossed;
        monster.triggerSillToss();
      }
      return tossed;
    }

    function boopNose() {
      if (boopCooldown > 0) return false;
      boopCooldown = BOOP_COOLDOWN;
      state.noseBoops++;
      monster.getNoseTarget(_nosePos);
      monster.triggerNoseBoop();
      audio.playNoseBoop();
      buzzAll(0.30, 22);
      toys.spawnVfxBurst(_nosePos.x, _nosePos.y, _nosePos.z + 0.04, 16, BOOP_COLORS, {
        speedMin: 0.45,
        speedMax: 1.4,
        upMin: 0.5,
        upMax: 1.4,
        forwardBias: 0.5,
        scale: 0.85,
        gravity: 3.0,
        lifeMin: 0.45,
        lifeMax: 0.85,
      });
      return true;
    }

    function checkTierAndFeedReady() {
      const newTier = highestUnlockedTier(holeTargetR);
      if (newTier > state.tier) {
        state.tier = newTier;
        audio.playTierUp(newTier);
        buzzAll(0.55, 42);
        monster.triggerGulpPulse(1.2);
      }

      if (state.phase === 'collecting' && state.swallowed >= Math.ceil(state.total * FEED_READY_RATIO)) {
        state.phase = 'feed_ready';
        state.cravingIdx = -1;
        feedReadyTimer = 0;
        audio.playFeedReady();
        buzzAll(0.72, 65);
      }
    }

    function handleHeavyTeeter(item) {
      state.heavyTeeters++;
      audio.playHeavyCreak(item.tier);
      buzzAll(0.38, 42);
      monster.triggerAwe();
    }

    function handleTowerCollapse(collapsedCount) {
      state.towersCollapsed += collapsedCount;
      audio.playTowerCollapse();
      buzzAll(0.34, 28);
    }

    function handlePinataWhack(item) {
      state.pinatasPopped++;
      state.swallowed++;
      weight += TIERS[item.tier].weight * 1.15;
      holeTargetR = holeRadiusForWeight(weight);
      audio.playPinataPop('hand');
      buzzAll(0.65, 45);
      monster.triggerAwe();
      checkTierAndFeedReady();
    }

    function handleSpringWhack() {
      state.bounceWaves++;
      audio.playBounceWave();
      buzzAll(0.60, 42);
      monster.triggerAwe();
    }

    function handleMouthCatch(item) {
      state.thrownCatches++;
      state.swallowed++;
      weight += TIERS[item.tier].weight * 1.5; // Bonus fill weight for skilled bare-hand tosses!
      holeTargetR = holeRadiusForWeight(weight);
      streak++;
      streakTimer = 0;
      monster.triggerChomp(Math.min(1, state.swallowed / Math.max(1, state.total)));
      monster.triggerAwe();
      audio.playMidLevelCatch(state.thrownCatches);
      buzzAll(0.55, 40);

      if (state.cravingIdx >= 0 && item.index === state.cravingIdx) {
        state.cravingIdx = -1;
        state.cravingsFulfilled++;
        cravingCooldown = CRAVING_INTERVAL;
        cravingGlanceTimer = 0;
        audio.playCravingDelight();
        triggerMonsterSillToss(4);
      } else if (state.thrownCatches % 3 === 0 && state.phase === 'collecting') {
        triggerMonsterSillToss(3);
      }

      if (item.special === 'magnet') {
        magnetTimer = 4.0;
        state.magnetActive = true;
        audio.playMagnetRush();
      } else if (item.special === 'pinata') {
        const popped = toys.triggerPinataBurst(state.vortexX, state.vortexZ, wallFloorY, 6);
        if (popped > 0) state.pinatasPopped++;
        audio.playPinataPop('monster');
      }

      checkTierAndFeedReady();
    }

    function handleWallRicochet(item) {
      state.wallRicochets++;
      audio.setHandEmitterPosition(item.x, item.y, item.z);
      audio.playWallRicochet();
    }

    function handleSwallow(item) {
      state.swallowed++;
      weight += TIERS[item.tier].weight;
      holeTargetR = holeRadiusForWeight(weight);

      streak++;
      streakTimer = 0;
      audio.playSwallow(streak, item.tier, state.twist === 'ice');
      monster.triggerGulpPulse(0.60 + item.tier * 0.14);
      diorama.triggerVaultPulse(0.35 + item.tier * 0.12);

      if (item.tier >= 4) {
        buzzAll(0.76, 54);
        monster.triggerAwe();
      } else if (item.tier >= 2) {
        buzzAll(0.28, 22);
      } else {
        buzzAll(0.14, 14);
      }

      if (state.cravingIdx >= 0 && item.index === state.cravingIdx) {
        state.cravingIdx = -1;
        state.cravingsFulfilled++;
        cravingCooldown = CRAVING_INTERVAL;
        cravingGlanceTimer = 0;
        audio.playCravingDelight();
        buzzAll(0.62, 48);
        triggerMonsterSillToss(4);
      } else if (streak > 0 && streak % 10 === 0 && state.phase === 'collecting') {
        audio.playCravingDelight();
        triggerMonsterSillToss(3);
      }

      // 3 Physical Sculpted Specials + Nested Homes + Hero Rockets
      if (item.special === 'pinata') {
        const popped = toys.triggerPinataBurst(item.x, item.z, wallFloorY, 6);
        if (popped > 0) {
          state.pinatasPopped++;
          audio.playPinataPop('floor');
          buzzAll(0.65, 45);
          monster.triggerAwe();
        }
      } else if (item.special === 'nested') {
        const spilled = toys.triggerNestedBurst(item.x, item.z, wallFloorY, TIERS[item.tier].height);
        if (spilled > 0) {
          state.nestedOpened++;
          audio.playNestedTreasure();
          buzzAll(0.68, 46);
          monster.triggerAwe();
        }
      } else if (item.special === 'bounce') {
        toys.triggerBounceWave(item.x, item.z, wallFloorY, handleTowerCollapse, 0.90);
        state.bounceWaves++;
        audio.playBounceWave();
        buzzAll(0.70, 50);
        monster.triggerAwe();
      } else if (item.special === 'magnet') {
        magnetTimer = 4.0;
        state.magnetActive = true;
        audio.playMagnetRush();
        buzzAll(0.50, 38);
        monster.triggerGulpPulse(1.25);
      } else if (item.special === 'rocket') {
        audio.playRocketIgnite();
        buzzAll(0.82, 60);
      }

      checkTierAndFeedReady();
    }

    function handleBump() {
      audio.playBump();
      buzzAll(0.16, 14);
    }

    function handleBounce() {
      audio.playSwatClatter(true);
    }

    function handleRunawayHop() {
      audio.playRunawaySqueak();
    }

    function handleCannonLand(item) {
      state.fed++;
      const progress = state.swallowed > 0 ? state.fed / state.swallowed : 1;
      monster.triggerChomp(progress);
      audio.playChomp(state.fed);
      if (item) {
        diorama.spawnVaultSplash(item.fireEndX, item.fireEndY, item.colorHex);
      }
    }

    // Boot Level 1 right away!
    scanSceneUnderstanding();
    startLevel(1, false);

    function update(dt, _t = 0, touches = [], hands = []) {
      if (disposed) return;
      const safeDt = Math.min(0.05, Math.max(0, dt));
      time += safeDt;
      currentHands = hands || [];

      syncFrame();

      scanTimer += safeDt;
      if (scanTimer >= 1.25) {
        scanTimer = 0;
        scanSceneUnderstanding();
        if (!scannedRoomApplied) {
          try {
            const sp = space?.();
            if (sp?.scanned) {
              scannedRoomApplied = true;
              if (state.level === 1 && state.swallowed === 0 && state.phase === 'collecting') {
                startLevel(1, false);
              } else {
                zoneBounds = resolveZoneBounds(sp);
              }
            }
          } catch { /* optional */ }
        }
      }

      toys.setWorldFloorY(worldFloorY);
      state.worldFloorY = worldFloorY;
      state.wallFloorY = wallFloorY;
      state.roomWallCount = roomWalls.length;

      updateBodyAnchoredPit(safeDt, currentHands);

      // Update spatial audio emitter positions (floor pit + wall monster mouth)
      monster.getMouthTarget(_mouthPos);
      audio.setEmitterPositions(state.vortexX, wallFloorY, state.vortexZ, _mouthPos.x, _mouthPos.y, _mouthPos.z);

      // Advance head-locked stereo 4-layer adaptive procedural music groove!
      const musicStage = state.phase !== 'collecting' ? 3 : (state.tier >= 4 ? 2 : (state.tier >= 2 ? 1 : 0));
      state.musicStage = musicStage;
      audio.updateMusic(safeDt, { themeId: state.theme, stage: musicStage, active: true });

      // 1. Direct-touch nose boop
      if (boopCooldown > 0) boopCooldown = Math.max(0, boopCooldown - safeDt);
      if (boopCooldown <= 0 && touches && touches.length > 0) {
        monster.getNoseTarget(_nosePos);
        const r2 = BOOP_RADIUS * BOOP_RADIUS;
        for (let i = 0; i < touches.length; i++) {
          const p = touches[i];
          const dx = p.x - _nosePos.x;
          const dy = p.y - _nosePos.y;
          const dz = (p.d ?? 0) - _nosePos.z;
          if (dx * dx + dy * dy + dz * dz < r2) {
            boopNose();
            break;
          }
        }
      }

      // 2. 100% Dedicated Bare-Hand Engine: Pinch Grab/Throw, Open-Palm Scoop, Tabletop Swat & Special Whack!
      handTrackers.left.seenThisFrame = false;
      handTrackers.right.seenThisFrame = false;

      if (currentHands.length > 0 && safeDt > 0.0001) {
        for (let i = 0; i < currentHands.length; i++) {
          const h = currentHands[i];
          const side = h.id === 'left' ? 'left' : 'right';
          const tr = handTrackers[side];
          tr.seenThisFrame = true;

          const shape = h.shape || null;
          // Prefer crisp pinch/palm joint positions when bare-hand tracking is active; fall back cleanly for controllers!
          const pinchX = shape?.tip ? (shape.tip.x * 0.65 + (shape.palm?.x ?? shape.tip.x) * 0.35) : (h.x ?? 0);
          const pinchY = shape?.tip ? (shape.tip.y * 0.65 + (shape.palm?.y ?? shape.tip.y) * 0.35) : (h.y ?? 0);
          const pinchZ = shape?.tip ? (shape.tip.z * 0.65 + (shape.palm?.z ?? shape.tip.z) * 0.35) : (h.z ?? 0);

          const palmX = shape?.palm ? shape.palm.x : pinchX;
          const palmY = shape?.palm ? shape.palm.y : pinchY;
          const palmZ = shape?.palm ? shape.palm.z : pinchZ;

          let hvx = 0, hvy = 0, hvz = 0;
          if (tr.hasPrev) {
            hvx = (pinchX - tr.lastX) / safeDt;
            hvy = (pinchY - tr.lastY) / safeDt;
            hvz = (pinchZ - tr.lastZ) / safeDt;
          }
          tr.hasPrev = true;
          tr.lastX = pinchX;
          tr.lastY = pinchY;
          tr.lastZ = pinchZ;
          recordHandSample(tr, pinchX, pinchY, pinchZ, time);

          const pinchVal = shape ? (shape.pinch ?? 0) : (h.active ? 1 : 0);
          const curlVal = shape ? (shape.curl ?? 0.5) : (h.active ? 1 : 0);
          const isPinching = tr.heldIdx >= 0
            ? (shape ? (pinchVal > 0.42 && curlVal > 0.20) : Boolean(h.active))
            : (shape ? (pinchVal > 0.62) : Boolean(h.start || h.active));
          const isOpenPalm = shape ? (curlVal < 0.25) : !isPinching;

          if (tr.heldIdx >= 0) {
            // Holding a toy: follow hand smoothly, or release into a 45ms ballistic throw!
            tr.hoverIdx = -1;
            if (!isPinching || h.end) {
              const vel = computeReleaseVelocity(tr, pinchX, pinchY, pinchZ, time);
              audio.setHandEmitterPosition(pinchX, pinchY, pinchZ);
              const thrown = toys.releaseThrow(tr.heldIdx, vel.vx, vel.vy, vel.vz, _mouthPos, wallFloorY);
              audio.playHandThrow(thrown.speed);
              h.buzz?.(0.22, 16);
              tr.heldIdx = -1;
            } else {
              toys.updateHeldItem(tr.heldIdx, pinchX, pinchY, pinchZ, safeDt);
            }
          } else {
            // Free hand: check 14cm hover + pinch grab first
            const grabbableIdx = toys.findGrabbable(pinchX, pinchY, pinchZ, state.holeR, wallFloorY, 0.14);
            if (grabbableIdx >= 0 && grabbableIdx !== tr.hoverIdx) {
              audio.setHandEmitterPosition(pinchX, pinchY, pinchZ);
              audio.playHandHover();
              toys.spawnVfxBurst(pinchX, pinchY, pinchZ, 3, HOVER_COLORS, {
                speedMin: 0.12, speedMax: 0.42, upMin: 0.08, upMax: 0.35, scale: 0.42, gravity: 1.2, lifeMin: 0.14, lifeMax: 0.24,
              });
            }
            tr.hoverIdx = grabbableIdx;

            if (grabbableIdx >= 0 && isPinching && !tr.wasPinching) {
              const grabbed = toys.grabItem(grabbableIdx, side, wallFloorY, handleTowerCollapse);
              if (grabbed) {
                tr.heldIdx = grabbableIdx;
                tr.hoverIdx = -1;
                audio.setHandEmitterPosition(pinchX, pinchY, pinchZ);
                audio.playHandGrab();
                h.buzz?.(0.28, 18);
              }
            } else {
              // Open-palm low floor shoveling toward the pit!
              if (isOpenPalm) {
                const scooped = toys.scoopAt(palmX, palmY, palmZ, hvx, hvz, state.vortexX, state.vortexZ, wallFloorY, handleTowerCollapse);
                if (scooped > 0) {
                  state.scoopedCount += scooped;
                  audio.setHandEmitterPosition(palmX, wallFloorY + 0.05, palmZ);
                  audio.playScoopRustle();
                  h.buzz?.(0.18, 14);
                }
              }

              // Direct tabletop swatting + Star Pinata whack + Coiled Spring slap!
              const swatRes = toys.swatAt(palmX, palmY, palmZ, hvx, hvy, hvz, wallFloorY, {
                onTowerCollapse: handleTowerCollapse,
                onPinataWhack: handlePinataWhack,
                onSpringWhack: handleSpringWhack,
              });
              if (swatRes.swatted > 0) {
                state.swatCount += swatRes.swatted;
                audio.setHandEmitterPosition(palmX, palmY, palmZ);
                audio.playSwatClatter(false);
                h.buzz?.(0.46, 28);
              }
              if (swatRes.pinatasWhacked > 0 || swatRes.springsWhacked > 0) {
                audio.setHandEmitterPosition(palmX, palmY, palmZ);
              }
            }
          }

          tr.wasPinching = isPinching;
          tr.prevCurl = curlVal;
        }
      }

      // Release cleanly if a tracked hand drops out while holding an item
      for (const side of ['left', 'right']) {
        const tr = handTrackers[side];
        if (!tr.seenThisFrame) {
          tr.hoverIdx = -1;
          tr.wasPinching = false;
          tr.hasPrev = false;
          if (tr.heldIdx >= 0) {
            toys.releaseThrow(tr.heldIdx, 0, 0.25, 0, _mouthPos, wallFloorY);
            tr.heldIdx = -1;
          }
        }
      }

      toys.setHoveredIndices(handTrackers.left.hoverIdx, handTrackers.right.hoverIdx);
      state.heldCount = (handTrackers.left.heldIdx >= 0 ? 1 : 0) + (handTrackers.right.heldIdx >= 0 ? 1 : 0);

      if (streak > 0) {
        streakTimer += safeDt;
        if (streakTimer > STREAK_TIMEOUT) streak = 0;
      }
      if (magnetTimer > 0) {
        magnetTimer = Math.max(0, magnetTimer - safeDt);
        state.magnetActive = magnetTimer > 0;
      }

      // 3. Live Monster Craving selection & beacon position
      let activeCravingPos = null;
      if (state.phase === 'collecting') {
        if (state.cravingIdx >= 0) {
          const pos = toys.getItemPosition(state.cravingIdx, wallFloorY, _cravingPos);
          if (pos) {
            activeCravingPos = pos;
            if (cravingGlanceTimer > 0) cravingGlanceTimer = Math.max(0, cravingGlanceTimer - safeDt);
          } else {
            state.cravingIdx = -1;
            cravingCooldown = 5.0;
          }
        } else {
          cravingCooldown -= safeDt;
          if (cravingCooldown <= 0) {
            const pick = toys.pickCravingTarget(state.holeR, state.vortexX, state.vortexZ);
            if (pick >= 0) {
              state.cravingIdx = pick;
              cravingGlanceTimer = 1.65;
              activeCravingPos = toys.getItemPosition(pick, wallFloorY, _cravingPos);
              monster.triggerAwe();
            } else {
              cravingCooldown = 2.0;
            }
          }
        }
      } else {
        state.cravingIdx = -1;
      }

      const radiusGoal = state.phase === 'celebrating' ? HOLE_MIN_R : holeTargetR;
      const growRate = state.phase === 'celebrating' ? 3.5 : 7.5;
      state.holeR += (radiusGoal - state.holeR) * (1 - Math.exp(-growRate * safeDt));

      if (state.phase === 'feed_ready') {
        feedReadyTimer += safeDt;
        if (feedReadyTimer >= 0.65 && state.vortexZ <= FEED_WALL_DIST) {
          state.phase = 'feeding';
          fireTimer = 0;
          fireSeq = 0;
        }
      }

      if (state.phase === 'feeding') {
        fireTimer += safeDt;
        while (fireTimer >= FIRE_INTERVAL && toys.hasPendingSwallowed()) {
          fireTimer -= FIRE_INTERVAL;
          const launched = toys.fireNextSwallowed(
            state.vortexX,
            wallFloorY,
            state.vortexZ,
            _mouthPos.x,
            _mouthPos.y,
            _mouthPos.z,
          );
          if (launched) {
            fireSeq++;
            const isRocket = launched.special === 'rocket';
            monster.triggerGulpPulse(isRocket ? 0.9 : 0.45);
            audio.playCannonPop(fireSeq, isRocket);
            if (isRocket || fireSeq % 3 === 0) buzzAll(isRocket ? 0.55 : 0.22, isRocket ? 34 : 16);
          }
        }

        if (!toys.hasPendingSwallowed() && toys.activeFiringCount() === 0) {
          state.phase = 'burping';
          burpTimer = 0;
          monster.setBurping(0);
          buzzAll(0.45, 50);
        }
      } else if (state.phase === 'burping') {
        burpTimer += safeDt;
        monster.setBurping(burpTimer / BURP_DUR);
        if (burpTimer >= BURP_DUR) {
          state.phase = 'celebrating';
          celebrateTimer = 0;
          toys.burstConfetti(_mouthPos.x, _mouthPos.y, _mouthPos.z + 0.06);
          diorama.burstFireworks();
          audio.playMegaBurp();
          buzzAll(0.95, 95);
          if (state.level + 1 > state.bestLevel) {
            state.bestLevel = state.level + 1;
            writeBestLevel(state.bestLevel);
          }
        }
      } else if (state.phase === 'celebrating') {
        celebrateTimer += safeDt;
        if (celebrateTimer >= CELEBRATE_DUR) {
          startLevel(state.level + 1, true);
        }
      }

      // Advance all 380 PBR toys, sculpted BatchedMesh specials, thrown arcs, wall ricochets & VFX
      toys.update(safeDt, time, {
        vortexX: state.vortexX,
        vortexZ: state.vortexZ,
        vortexR: state.holeR,
        wallFloorY,
        mouthPos: _mouthPos,
        allowSwallow: state.phase === 'collecting' || state.phase === 'feed_ready',
        magnetActive: state.magnetActive,
        onSwallow: handleSwallow,
        onHeavyTeeter: handleHeavyTeeter,
        onTowerCollapse: handleTowerCollapse,
        onBump: handleBump,
        onBounce: handleBounce,
        onRunawayHop: handleRunawayHop,
        onCannonLand: handleCannonLand,
        onMouthCatch: handleMouthCatch,
        onWallRicochet: handleWallRicochet,
      });

      const fillRatio = state.total > 0
        ? (state.phase === 'feeding' || state.phase === 'burping'
          ? Math.max(0, 1 - state.fed / Math.max(1, state.swallowed))
          : Math.min(1, state.swallowed / state.total))
        : 0;

      // Update the 3.5m reactive 3D diorama world & physical 3D glowing sill energy bar!
      diorama.update(safeDt, time, {
        fillRatio,
        phase: state.phase,
      });

      // Monster opens mouth wide & tracks whenever a toy is held or flying toward the PlayWall!
      const catchReady = toys.getCatchLookTarget(_catchLookPos);

      // Update the recessed 3D stencil floor pit, tether, guide arrow, and golden craving beacon
      monster.update(safeDt, time, {
        vortexX: state.vortexX,
        vortexZ: state.vortexZ,
        vortexR: state.holeR,
        wallFloorY,
        phase: state.phase,
        magnetActive: state.magnetActive,
        cravingPos: activeCravingPos,
        cravingGlance: cravingGlanceTimer > 0,
        catchReady,
        catchLookPos: catchReady ? _catchLookPos : null,
        tetherHand: activeTetherHand,
        tetherJumpFrom: tetherJumpT < 1 ? tetherJumpFrom : null,
        tetherJumpU: tetherJumpT,
        eyeWallPos: _headWall,
      });
    }

    function dispose() {
      disposed = true;
      audio.dispose();
      diorama.dispose();
      toys.dispose();
      monster.dispose();
      free.removeFromParent();
      if (freeEntity) {
        try { freeEntity.dispose({ disposeResources: false }); } catch { /* already gone */ }
      }
      if (import.meta.env?.DEV && globalThis.window?.__munch === api) {
        delete globalThis.window.__munch;
      }
    }

    const api = {
      update,
      dispose,
      state,
      diorama,
      toys,
      monster,
      audio,
      startLevel,
      boopNose,
      setMockHead(x, z) {
        mockHeadXZ = x == null ? null : { x, z };
      },
      get disposed() { return disposed; },
    };

    if (import.meta.env?.DEV) {
      globalThis.window.__munch = api;
    }

    return api;
  },
};
