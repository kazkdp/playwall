// Bead Wall — High-Craft Sensory Particle Toybox (14,000 Mixed Crystal & Chrome Beads).
// Strictly isolated PlayWall pod matching PlaySystem's exact lifecycle (create -> update -> dispose).
// - 1 draw call for all 14,000 beads (InstancedBufferGeometry + analytical crystal caustic,
//   window-reflection & metallic-chrome ShaderMaterial, with GPU-offloaded idle breathing).
// - Zero per-frame allocations across physics, hand tracking, and GPU instance uploads.
// - Pure crisp glass & acrylic bead-clack audio (zero background noise/hiss, zero hum, silent at rest).
// - Intentionally renders beads over real hands (NO DepthOccludable / NO hand depth cutout)
//   so fingers vanish inside the cushion and transform into dazzling bead gloves in Magic Dip.
// - Queries IWSDK SceneUnderstandingSystem (XRPlane + XRMesh) for real furniture collisions,
//   floorY fallback, and invisible depth-only furniture occluders (colorWrite: false, depthWrite: true).

import {
  Group, Vector2, Vector3, Quaternion, Matrix4, Box3, Plane, Raycaster,
  SceneUnderstandingSystem, DepthSensingSystem, XRPlane, XRMesh,
} from '@iwsdk/core';
import { disposeTree } from '../kit.js';
import { PALETTES } from './palettes.js';
import { createHandTracker } from './hand-tracker.js';
import { createBeadSim, BEAD_COUNT, MODE_CLOUD } from './bead-sim.js';
import { createBeadRenderer } from './bead-renderer.js';
import { createStageProps, MODE_ORB_RADIUS, DROPLET_RADIUS } from './stage-props.js';
import { createHandGlaze } from './hand-glaze.js';
import { createBeadAudio } from './audio.js';

const ORB_DEBOUNCE = 0.35; // 0.35 s debounce on direct fingertip poke
const FURNITURE_LABELS = ['table', 'couch', 'sofa', 'desk', 'bed', 'bench', 'counter', 'chair', 'ottoman', 'storage'];

export default {
  create({ PW, PH, group, world = null, head = null }) {
    // ---- 1. Wall <-> World Frame Tracking & Unclipped Room-Space `free` Container ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const toWall = new Matrix4().copy(toWorld).invert();
    const wallPos = new Vector3();
    const wallQ = new Quaternion();
    const wallScale = new Vector3();
    let detectedPlaneFloorY = null;
    let floorY = -1.35;

    function readFrame() {
      toWall.copy(toWorld).invert();
      toWorld.decompose(wallPos, wallQ, wallScale);
      floorY = detectedPlaneFloorY !== null ? (detectedPlaneFloorY - wallPos.y) : -wallPos.y;
    }
    readFrame();

    // Unclipped room-space container synced to `group.matrixWorld`
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) group.add(free);
    else {
      free.position.copy(wallPos);
      free.quaternion.copy(wallQ);
    }

    // ---- 2. Core Pod Modules (Zero-Allocation Architecture) ----
    const audio = createBeadAudio();
    const tracker = createHandTracker(world);

    const sim = createBeadSim({
      PW,
      PH,
      floorY,
      onBounce(_x, _y, _z, impact, sizeNorm) {
        audio.playBounceClack(impact, sizeNorm);
      },
      onPourClack(count, intensity, handIdx) {
        audio.playCascadeBurst(count, intensity, handIdx);
      },
      onRipple() {
        audio.playCascadeBurst(4, 0.72, -1);
      },
      onCoatBurst(_x, _y, _z, handIdx) {
        audio.playCascadeBurst(6, 0.90, handIdx);
      },
      onFistClash() {
        audio.playCascadeBurst(6, 0.95, -1);
      },
    });

    const renderer = createBeadRenderer(sim, free);
    const stageProps = createStageProps({ PW, PH, parent: free });
    const handGlaze = createHandGlaze(world);

    // Pre-allocated scratch math objects (ZERO per-frame allocations)
    const _headLocal = new Vector3(0, 0.1, 1.35);
    const _tmpV = new Vector3();
    const _tmpMat = new Matrix4();
    const _viewport = new Vector2();
    const _tmpBox = new Box3();
    const _corners = Array.from({ length: 8 }, () => new Vector3());
    const _rayPlane = new Plane(new Vector3(0, 0, 1), -0.14);
    const _rayHitWorld = new Vector3();
    const _rayHitLocal = new Vector3();
    const _planeNormal = new Vector3();
    const _planePoint = new Vector3();

    // Debounce timers for 4 mode orbs + 4 color droplets
    const modeCooldown = new Float32Array(4);
    const dropCooldown = new Float32Array(4);

    function selectMode(idx) {
      const m = Math.max(0, Math.min(3, idx | 0));
      if (modeCooldown[m] > 0) return;
      modeCooldown[m] = ORB_DEBOUNCE;
      sim.setMode(m);
      stageProps.setActiveMode(m);
      audio.playOrbTap(m, false);
    }

    function selectPalette(idx) {
      const p = Math.max(0, Math.min(PALETTES.length - 1, idx | 0));
      if (dropCooldown[p] > 0) return;
      dropCooldown[p] = ORB_DEBOUNCE;
      renderer.setPalette(p);
      stageProps.setActivePalette(p);
      audio.playOrbTap(p, true);
    }

    // ---- 3. Real-Room Furniture Collisions & Invisible Depth Occluders (SceneUnderstandingSystem) ----
    const wallFurniture = [];
    const occluderBoxes = [];
    let furnTimer = 0;

    function transformBoxToWall(bMin, bMax, outBox) {
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;
      let ci = 0;
      for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
          for (let iz = 0; iz < 2; iz++) {
            const p = _corners[ci++].set(
              ix ? bMax.x : bMin.x,
              iy ? bMax.y : bMin.y,
              iz ? bMax.z : bMin.z,
            ).applyMatrix4(toWall);
            if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
            if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
          }
        }
      }
      outBox.minX = minX; outBox.maxX = maxX;
      outBox.minY = minY; outBox.maxY = maxY;
      outBox.minZ = minZ; outBox.maxZ = maxZ;
    }

    const furnPool = Array.from({ length: 12 }, () => ({ minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 }));
    const occPool = Array.from({ length: 8 }, () => ({
      geometry: null,
      pos: new Vector3(),
      quat: new Quaternion(),
      scale: new Vector3(1, 1, 1),
      minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0,
    }));

    function refreshSceneUnderstanding() {
      wallFurniture.length = 0;
      occluderBoxes.length = 0;
      const su = world?.getSystem?.(SceneUnderstandingSystem);
      if (!su) {
        sim.setFurniture(wallFurniture);
        stageProps.syncFurnitureOccluders(occluderBoxes);
        return;
      }

      let furnCount = 0;
      let occCount = 0;

      // 3a. Query detected XRPlane entities (floor, table, couch)
      const planeEntities = su.queries?.planeEntities?.entities;
      if (planeEntities) {
        let lowestFloorWorldY = Infinity;
        for (const e of planeEntities) {
          try {
            const xrPlane = e.getValue(XRPlane, '_plane');
            const label = String(xrPlane?.semanticLabel ?? '').toLowerCase();
            const obj = e.object3D;
            if (!obj) continue;
            obj.updateWorldMatrix(true, false);

            if (label === 'floor') {
              obj.getWorldPosition(_tmpV);
              if (_tmpV.y < lowestFloorWorldY) lowestFloorWorldY = _tmpV.y;
            } else if (furnCount < furnPool.length && FURNITURE_LABELS.some(k => label.includes(k))) {
              _tmpBox.setFromObject(obj);
              if (_tmpBox.isEmpty()) continue;
              const rec = furnPool[furnCount];
              transformBoxToWall(_tmpBox.min, _tmpBox.max, rec);
              if (rec.maxY > floorY + 0.12 && rec.maxZ > 0.06 && rec.minZ < 3.4) {
                wallFurniture.push(rec);
                furnCount++;
              }
            }
          } catch { /* stale plane entity */ }
        }
        if (Number.isFinite(lowestFloorWorldY)) {
          detectedPlaneFloorY = lowestFloorWorldY;
          floorY = detectedPlaneFloorY - wallPos.y;
          sim.setFloorY(floorY);
        }
      }

      // 3b. Query detected XRMesh furniture volumes (collisions + invisible depth-only occluders)
      const meshEntities = su.queries?.meshEntities?.entities;
      if (meshEntities) {
        for (const e of meshEntities) {
          try {
            if (!e.getValue(XRMesh, 'isBounded3D') || !e.object3D) continue;
            const label = String(e.getValue(XRMesh, 'semanticLabel') ?? '').toLowerCase();
            if (label.includes('wall') || label.includes('ceiling') || label.includes('floor') ||
                label.includes('window') || label.includes('door')) {
              continue;
            }
            const mn = e.getValue(XRMesh, 'min');
            const mx = e.getValue(XRMesh, 'max');
            e.object3D.updateWorldMatrix(true, false);
            _tmpBox.min.set(mn[0], mn[1], mn[2]);
            _tmpBox.max.set(mx[0], mx[1], mx[2]);
            _tmpBox.applyMatrix4(e.object3D.matrixWorld);

            if (furnCount < furnPool.length) {
              const rec = furnPool[furnCount];
              transformBoxToWall(_tmpBox.min, _tmpBox.max, rec);
              if (rec.maxY > floorY + 0.12 && rec.maxZ > 0.06 && rec.minZ < 3.4) {
                wallFurniture.push(rec);
                furnCount++;

                if (occCount < occPool.length) {
                  const occ = occPool[occCount];
                  const meshGeo = e.object3D.isMesh && e.object3D.geometry?.attributes?.position?.count > 0
                    ? e.object3D.geometry
                    : null;
                  occ.geometry = meshGeo;
                  if (meshGeo) {
                    _tmpMat.multiplyMatrices(toWall, e.object3D.matrixWorld);
                    _tmpMat.decompose(occ.pos, occ.quat, occ.scale);
                  } else {
                    occ.minX = rec.minX; occ.maxX = rec.maxX;
                    occ.minY = rec.minY; occ.maxY = rec.maxY;
                    occ.minZ = rec.minZ; occ.maxZ = rec.maxZ;
                  }
                  occluderBoxes.push(occ);
                  occCount++;
                }
              }
            }
          } catch { /* stale mesh entity */ }
        }
      }

      sim.setFurniture(wallFurniture);
      stageProps.syncFurnitureOccluders(occluderBoxes);
    }

    refreshSceneUnderstanding();

    // ---- 4. Desktop Mouse Drag & Click Fallback (For Quick Browser Previewing) ----
    const domEl = world?.renderer?.domElement ??
      (typeof document !== 'undefined' ? document.querySelector('#scene canvas') : null);
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const ps = tracker.pointerState;

    function updateRay(ev) {
      if (!domEl || !world?.camera) return false;
      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      ndc.set(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, world.camera);
      return true;
    }

    function projectPointerToWall() {
      const targetZ = sim.mode === MODE_CLOUD ? 0.56 : 0.14;
      _planePoint.set(0, 0, targetZ).applyMatrix4(toWorld);
      _planeNormal.set(0, 0, 1).transformDirection(toWorld);
      _rayPlane.setFromNormalAndCoplanarPoint(_planeNormal, _planePoint);
      if (!raycaster.ray.intersectPlane(_rayPlane, _rayHitWorld)) return false;
      _rayHitLocal.copy(_rayHitWorld).applyMatrix4(toWall);
      if (Math.abs(_rayHitLocal.x) > PW * 0.72 || Math.abs(_rayHitLocal.y) > PH * 0.72) return false;
      ps.x = _rayHitLocal.x;
      ps.y = _rayHitLocal.y;
      ps.z = targetZ;
      return true;
    }

    function onPointerDown(ev) {
      if (!updateRay(ev)) return;

      const orbHits = raycaster.intersectObject(stageProps.orbShells, false);
      if (orbHits.length > 0 && orbHits[0].instanceId !== undefined) {
        selectMode(orbHits[0].instanceId);
        return;
      }

      const dropHits = raycaster.intersectObject(stageProps.dropletMesh, false);
      if (dropHits.length > 0 && dropHits[0].instanceId !== undefined) {
        selectPalette(dropHits[0].instanceId);
        return;
      }

      if (projectPointerToWall()) {
        ps.active = true;
        ps.down = true;
        ps.fist = ev.button === 2 || ev.shiftKey;
        // Immediate satisfying touch shockwave on click in wall modes
        if (sim.mode <= 1) sim.emitWallWave(ps.x, ps.y, ps.z);
      }
    }

    function onPointerMove(ev) {
      if (!ps.down) return;
      if (!updateRay(ev)) return;
      if (projectPointerToWall()) {
        ps.active = true;
        ps.fist = (ev.buttons & 2) !== 0 || ev.shiftKey;
      }
    }

    function onPointerUp() {
      ps.down = false;
      ps.fist = false;
      ps.active = false;
    }

    function onContextMenu(ev) {
      if (ps.down) ev.preventDefault();
    }

    if (domEl) {
      domEl.addEventListener('pointerdown', onPointerDown);
      domEl.addEventListener('pointermove', onPointerMove);
      domEl.addEventListener('contextmenu', onContextMenu);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    }

    // ---- 5. Sync Wall Transform Across Quest Anchor Wakeups ----
    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements;
      const b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) {
        if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      }
      if (!moved) return false;
      toWorld.copy(group.matrixWorld);
      readFrame();
      if (freeEntity) {
        free.position.copy(wallPos);
        free.quaternion.copy(wallQ);
      }
      sim.setFloorY(floorY);
      refreshSceneUnderstanding();
      return true;
    }

    // ---- 6. Direct Bare-Hand Fingertip Poke Detection for Mode Orbs & Palette Droplets ----
    const modeHitR = MODE_ORB_RADIUS + 0.016;
    const dropHitR = DROPLET_RADIUS + 0.016;

    function checkOrbPokes(touches) {
      for (let t = 0; t < touches.length; t++) {
        const q = touches[t];
        for (let i = 0; i < 4; i++) {
          const mp = stageProps.modePositions[i];
          if (Math.hypot(q.x - mp.x, q.y - mp.y, q.d - mp.z) < modeHitR) {
            selectMode(i);
          }
          const dp = stageProps.dropletPositions[i];
          if (Math.hypot(q.x - dp.x, q.y - dp.y, q.d - dp.z) < dropHitR) {
            selectPalette(i);
          }
        }
      }
      for (let s = 0; s < 2; s++) {
        const slot = tracker.slots[s];
        if (!slot.tracked) continue;
        for (let i = 0; i < 4; i++) {
          const mp = stageProps.modePositions[i];
          if (Math.hypot(slot.tipX - mp.x, slot.tipY - mp.y, slot.tipZ - mp.z) < modeHitR) {
            selectMode(i);
          }
          const dp = stageProps.dropletPositions[i];
          if (Math.hypot(slot.tipX - dp.x, slot.tipY - dp.y, slot.tipZ - dp.z) < dropHitR) {
            selectPalette(i);
          }
        }
      }
    }

    const state = {
      beadCount: BEAD_COUNT,
      mode: 0,
      palette: 0,
      scoopedLeft: 0,
      scoopedRight: 0,
      coatedLeft: 0,
      coatedRight: 0,
      furnitureCount: 0,
    };

    if (import.meta.env?.DEV) {
      window.__beads = {
        get state() { return { ...state }; },
        setMode: i => selectMode(i),
        setPalette: i => selectPalette(i),
        emitRipple: (x = 0, y = 0, z = 0.52) => sim.emitRipple(x, y, z),
        emitWallWave: (x = 0, y = 0, z = 0.14) => sim.emitWallWave(x, y, z),
      };
    }

    let disposed = false;

    return {
      state,
      setMode: selectMode,
      setPalette: selectPalette,

      update(dt, time, touches = [], hands = []) {
        if (disposed) return;
        const clampedDt = Math.min(dt, 0.05);
        syncFrame();

        for (let i = 0; i < 4; i++) {
          if (modeCooldown[i] > 0) modeCooldown[i] = Math.max(0, modeCooldown[i] - clampedDt);
          if (dropCooldown[i] > 0) dropCooldown[i] = Math.max(0, dropCooldown[i] - clampedDt);
        }

        furnTimer += clampedDt;
        if (furnTimer >= 0.75) {
          furnTimer = 0;
          refreshSceneUnderstanding();
        }

        const headObj = head ?? world?.camera ?? null;
        if (headObj) {
          headObj.getWorldPosition(_headLocal).applyMatrix4(toWall);
        } else {
          _headLocal.set(0, 0.1, 1.35);
        }

        tracker.update(clampedDt, touches, hands, toWall, toWorld);
        checkOrbPokes(touches);
        sim.step(clampedDt, time, tracker, _headLocal.x, _headLocal.y, _headLocal.z);

        // Sync PlayWall's built-in IWSDK Room IBLTexture + hand-safe DepthSensingSystem occlusion
        renderer.syncEnvironment(world?.scene);
        const dss = world?.getSystem?.(DepthSensingSystem);
        if (dss?.hasCurrentFrameDepthData && world?.renderer) {
          const isGPU = Boolean(dss.isGPUDepth);
          const depthTex = isGPU
            ? dss.depthTextures?.getNativeTexture?.()
            : dss.depthTextures?.getDataArrayTexture?.();
          const rawToMeters = dss.rawValueToMeters || 0.001;
          const depthNear = dss.gpuDepthData?.[0]?.depthNear ?? 0;
          world.renderer.getDrawingBufferSize(_viewport);
          renderer.updateDepthOcclusion(
            depthTex, isGPU, rawToMeters, depthNear,
            _viewport.x, _viewport.y,
            tracker.slots[0], tracker.slots[1],
          );
        } else {
          renderer.updateDepthOcclusion(null, false, 0, 0, 0, 0, tracker.slots[0], tracker.slots[1]);
        }

        renderer.update(clampedDt, time);
        handGlaze.update(clampedDt, time, sim.mode, tracker, renderer.paletteIndex);
        stageProps.update(clampedDt, time, sim.ripples, _headLocal.x, _headLocal.y, _headLocal.z);
        audio.update(clampedDt, tracker, headObj);

        state.mode = sim.mode;
        state.palette = renderer.paletteIndex;
        state.scoopedLeft = tracker.slots[0].scoopedCount;
        state.scoopedRight = tracker.slots[1].scoopedCount;
        state.coatedLeft = tracker.slots[0].coatedCount;
        state.coatedRight = tracker.slots[1].coatedCount;
        state.furnitureCount = wallFurniture.length;
      },

      dispose() {
        disposed = true;
        if (domEl) {
          domEl.removeEventListener('pointerdown', onPointerDown);
          domEl.removeEventListener('pointermove', onPointerMove);
          domEl.removeEventListener('contextmenu', onContextMenu);
          window.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('pointercancel', onPointerUp);
        }
        if (import.meta.env?.DEV && window.__beads) delete window.__beads;

        audio.dispose();
        handGlaze.dispose();
        renderer.dispose();
        stageProps.dispose();

        if (freeEntity) {
          try { freeEntity.dispose({ disposeResources: false }); } catch { /* already gone */ }
        }
        disposeTree(free);
        if (free.parent) free.parent.remove(free);
      },
    };
  },
};
