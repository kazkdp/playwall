// Sand Carve — Bare-Hand Quest 3 Mixed-Reality Toybox Game (IWSDK 1.2.0).
// - Seamless wall-integrated PBR kinetic sand filling up to 1.20m x 1.15m edge-to-edge,
//   then naturally feathering & dissolving out on oversized walls (zero boxy inner frame).
// - Bare-hand index fingertip carving (±8 cm active band, 20 cm proximity lock-in cursor,
//   continuous wide capsule strokes >= 2.05x marble radius) + desktop mouse drag fallback.
// - Adaptive occupancy grid (up to 224x224) + up-to-1024px PBR stratified kinetic sand
//   (normal + roughness micro-grain maps, sculpted 3D bevel, dirty-flagged ONLY when carved).
// - Pseudo-haptic bare-hand feedback: strata-colored 3D clumps, drifting dust puffs,
//   delayed rim-crumble trickles, tactile cursor pulse, and layered ASMR crunch audio.
// - Expressive swirling marbles with 3D rolling spin, impact squash-and-stretch, curved 3D glass
//   chute -> collector jar -> live rim overflow + floor dump onto Quest furniture & floor.

import {
  Group, Mesh, SphereGeometry, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, Vector2, Vector3, Quaternion, Matrix4, Raycaster, Box3,
  DepthOccludable, DepthSensingSystem, SceneUnderstandingSystem, XRMesh,
  PokeInteractable, Pressed,
} from '@iwsdk/core';
import { createFx, disposeTree, clamp01, animateSpillIn } from '../kit.js';
import { LEVELS, PALETTES, MARBLE_COLORS, getLevel } from './levels.js';
import { SandField, CARVE_R_U } from './sand-field.js';
import { MarbleSim } from './physics.js';
import { createSandProps } from './props.js';
import { createSandAudio } from './audio.js';

const MAX_BOARD_W = 1.20;       // Safe Quest 3 playable width ceiling (up to 1024px crisp texels)
const MAX_BOARD_H = 1.15;       // Safe Quest 3 playable height ceiling
const MIN_ASPECT = 0.65;        // Prevent extreme ribbon-wide boards on short walls
const MAX_ASPECT = 1.35;        // Prevent overly skinny vertical boards on narrow walls
const SAND_Z = 0.019;
const CARVE_BAND_Z = 0.08;      // generous ±8 cm depth band
const PROXIMITY_Z = 0.20;       // 20 cm cursor preview reach

// Compute seamless wall-integrated layout:
// - Playable core fills Compact & Standard walls edge-to-edge up to 1.20m x 1.15m while keeping
//   a comfortable aspect ratio and aligning flush with PlayWall's bottom edge for the 3D chute.
// - On huge walls beyond the safe ceiling, sand naturally feathers & dissolves away over up to
//   18 cm (strictly inside PW x PH) with zero inner metal frame.
export function computeBoardLayout(PW, PH, floorY) {
  let boardW = Math.max(0.32, Math.min(MAX_BOARD_W, PW));
  let boardH = Math.max(0.40, Math.min(MAX_BOARD_H, PH));
  if (boardH / boardW > MAX_ASPECT) {
    boardH = boardW * MAX_ASPECT;
  } else if (boardH / boardW < MIN_ASPECT) {
    boardW = boardH / MIN_ASPECT;
  }

  // Keep bottom flush with PlayWall's bottom edge unless the wall is extra tall (> 1.35 m)
  const liftY = PH > 1.35 ? Math.min(0.14, (PH - 1.35) * 0.5) : 0;
  const boardBottomY = -PH * 0.5 + liftY;
  const boardCenterY = boardBottomY + boardH * 0.5;
  const boardTopY = boardCenterY + boardH * 0.5;

  const MAX_FADE = 0.18;
  const extraSide = Math.max(0, (PW - boardW) * 0.5);
  const extraTop = Math.max(0, PH * 0.5 - boardTopY);
  const extraBot = Math.max(0, boardBottomY - (-PH * 0.5));

  const padL = Math.min(MAX_FADE, extraSide);
  const padR = Math.min(MAX_FADE, extraSide);
  const padT = Math.min(MAX_FADE, extraTop);
  const padB = Math.min(MAX_FADE * 0.7, extraBot);

  const visW = boardW + padL + padR;
  const visH = boardH + padT + padB;
  const visCenterX = (padR - padL) * 0.5;
  const visCenterY = boardCenterY + (padT - padB) * 0.5;

  return {
    boardW, boardH, boardCenterY, floorY,
    padL, padR, padT, padB,
    padFracL: padL / boardW,
    padFracR: padR / boardW,
    padFracT: padT / boardH,
    padFracB: padB / boardH,
    visW, visH, visCenterX, visCenterY,
  };
}

export default {
  create({ PW, PH, group, world = null, listener = null, origin = null }) {
    // ---- 1. Wall <-> World Frame Tracking (stays anchored across headset wakeups) ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const toWall = toWorld.clone().invert();
    const wallPos = new Vector3();
    const wallQ = new Quaternion();
    const wallScale = new Vector3();
    let floorY = -1.35;

    function readFrame() {
      toWall.copy(toWorld).invert();
      toWorld.decompose(wallPos, wallQ, wallScale);
      floorY = -wallPos.y;
    }
    readFrame();

    // Unclipped 3D AR group synced to the wall so chute, jar, sand crumbs, and floor marbles
    // extend freely into the player's living room without wall-stencil clipping.
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) group.add(free);
    else { free.position.copy(wallPos); free.quaternion.copy(wallQ); }

    const arFx = createFx(free);

    // Optional IWSDK DepthOccludable container for 3D marbles & sand crumbs in the room
    const occludedGroup = new Group();
    let occludedEntity = null;
    if (world?.getSystem?.(DepthSensingSystem) && freeEntity) {
      occludedEntity = world.createTransformEntity(occludedGroup, { parent: freeEntity });
      try { occludedEntity.addComponent(DepthOccludable, { mode: 'HardOcclusion' }); } catch { /* optional */ }
    } else {
      free.add(occludedGroup);
    }

    // ---- 2. Core Systems: Layout, SandField, MarbleSim, Audio, 3D Props ----
    const layout = computeBoardLayout(PW, PH, floorY);
    const sandField = new SandField({
      CanvasTextureCtor: CanvasTexture,
      srgbSpace: SRGBColorSpace,
      margins: layout,
    });
    const audio = createSandAudio({ parent: free, listener });

    let levelIndex = 0;
    let currentPalette = PALETTES[0];
    let rockScrapeCd = 0;
    let resetCd = 0;
    let navCd = 0;
    let furnTimer = 0;
    let hasCarvedOnce = false;

    const tmpPos = new Vector3();
    const tmpBox = new Box3();

    const sim = new MarbleSim(sandField, {
      onWake(m) {
        audio.wakePop();
        arFx.burst(tmpPos.set(m.x, m.y, m.z + 0.015), {
          n: 10, colors: [m.color, 0xffffff], tex: 'star', speed: 0.32, grav: 0.5, life: 0.48, size: 0.014,
        });
      },
      onRockBounce(m, impact) {
        audio.rockTock(Math.min(1, impact * 0.8));
        arFx.burst(tmpPos.set(m.x, m.y, m.z + 0.015), {
          n: 5, colors: [0xffe082, 0xffffff], tex: 'dot', speed: 0.25, grav: 0.8, life: 0.3, size: 0.008,
        });
      },
      onPinwheelFlick(m) {
        audio.pinwheelFlick();
        arFx.burst(tmpPos.set(m.x, m.y, m.z + 0.015), {
          n: 7, colors: [0x00e5ff, 0xffffff], tex: 'star', speed: 0.3, grav: 0.3, life: 0.35, size: 0.011,
        });
      },
      onGateTrigger(gate, m) {
        audio.gateChime();
        arFx.burst(tmpPos.set(m.x, m.y, m.z + 0.018), {
          n: 14, colors: [gate.color ?? 0x00e5ff, 0xffffff, 0xffd43b], tex: 'star', speed: 0.42, grav: 0.35, life: 0.55, size: 0.015,
        });
      },
      onVoidSwallow(m) {
        audio.voidWhoosh();
        arFx.ripple(m.x, m.y, 0x9c4dff, 0.08);
      },
      onChuteEnter(m) {
        audio.chuteEntry(tmpPos.set(m.x, m.y, m.z));
      },
      onJarCatch(m, collected, quota, overflowed, crossedQuota) {
        audio.jarCatch(tmpPos.set(m.x, m.y, m.z), m.golden, crossedQuota);
        props.updateHud(collected, quota, levelIndex, LEVELS.length, currentPalette.accent);
        arFx.burst(tmpPos.set(m.x, m.y + 0.02, m.z), {
          n: m.golden ? 18 : (crossedQuota ? 16 : (overflowed ? 10 : 7)),
          colors: (m.golden || crossedQuota) ? [0xffe066, 0xffffff, 0x69db7c] : [m.color, 0xffffff],
          tex: (m.golden || crossedQuota) ? 'star' : 'dot',
          speed: m.golden ? 0.55 : 0.34,
          up: 0.65,
          grav: 1.2,
          life: 0.55,
          size: m.golden ? 0.016 : 0.011,
        });
      },
      onFloorBounce(m, impact, surface) {
        audio.floorBounce(impact, tmpPos.set(m.x, m.y, m.z), surface);
      },
      onHandBat(m) {
        audio.handBat();
        arFx.burst(tmpPos.set(m.x, m.y, m.z), {
          n: 6, colors: [m.color, 0xffffff], tex: 'dot', speed: 0.28, grav: 0.4, life: 0.32, size: 0.009,
        });
      },
      onGoldenBat(m) {
        audio.gateChime();
        arFx.burst(tmpPos.set(m.x, m.y, m.z), {
          n: 16, colors: [0xffe066, 0xffffff, 0xff80ab], tex: 'star', speed: 0.48, grav: 0.3, life: 0.55, size: 0.015,
        });
      },
      onShimmerPop(m) {
        arFx.burst(tmpPos.set(m.x, m.y, m.z), {
          n: 6, colors: [m.color, 0xffffff], tex: 'star', speed: 0.22, up: 0.6, grav: 0.2, life: 0.45, size: 0.011,
        });
      },
      onWinDump(jx, jy, jz) {
        audio.winFanfare();
        arFx.confetti(tmpPos.set(jx, jy + 0.06, jz), 42);
      },
      onLevelComplete() {
        loadLevel(levelIndex + 1);
      },
    });
    sim.setLayout(layout);

    const props = createSandProps({
      wallGroup: group,
      arGroup: free,
      sandField,
      layout,
      sim,
      onTrickle: () => audio.sandTrickle(),
    });

    // Move dynamic 3D marbles, sand clumps, and dust puffs into the optional DepthOccludable container
    occludedGroup.add(props.marbleMesh, props.crumbMesh, props.dustMesh);

    // IWSDK PokeInteractable proxies for physical Reset & Prev/Next level buttons
    let resetEntity = null;
    let prevEntity = null;
    let nextEntity = null;
    let resetWasPressed = false;
    let prevWasPressed = false;
    let nextWasPressed = false;
    const invisibleMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    if (world && freeEntity) {
      const resetProxy = new Mesh(new SphereGeometry(0.044, 12, 10), invisibleMat);
      resetProxy.position.copy(props.resetPos);
      resetEntity = world.createTransformEntity(resetProxy, { parent: freeEntity })
        .addComponent(PokeInteractable);

      const prevProxy = new Mesh(new SphereGeometry(0.032, 10, 8), invisibleMat);
      prevProxy.position.copy(props.prevPos);
      prevEntity = world.createTransformEntity(prevProxy, { parent: freeEntity })
        .addComponent(PokeInteractable);

      const nextProxy = new Mesh(new SphereGeometry(0.032, 10, 8), invisibleMat);
      nextProxy.position.copy(props.nextPos);
      nextEntity = world.createTransformEntity(nextProxy, { parent: freeEntity })
        .addComponent(PokeInteractable);
    }

    function loadLevel(idx) {
      levelIndex = Math.max(0, Math.floor(idx));
      const lvl = getLevel(levelIndex);
      currentPalette = PALETTES[lvl.palette % PALETTES.length];
      sandField.loadLevel(lvl, currentPalette, sim.marbleRU);
      sim.loadLevel(lvl);
      props.buildLevelProps(lvl, currentPalette);
      props.updateHud(0, lvl.quota, levelIndex, LEVELS.length, currentPalette.accent);
      props.setResetStuck(false);
      props.setHintVisible(levelIndex === 0 && !hasCarvedOnce);
    }

    function triggerReset() {
      if (resetCd > 0) return;
      resetCd = 0.55;
      props.triggerResetVisual();
      audio.resetClick();
      arFx.burst(tmpPos.copy(props.resetPos).setZ(props.resetPos.z + 0.025), {
        n: 12, colors: [0xff6b4a, 0xffffff, 0xffd43b], tex: 'star', speed: 0.34, grav: 0.5, life: 0.45, size: 0.012,
      });
      loadLevel(levelIndex);
    }

    function triggerNav(dir) {
      if (navCd > 0) return;
      const target = Math.max(0, levelIndex + dir);
      if (target === levelIndex) return;
      navCd = 0.35;
      props.triggerNavVisual(dir);
      audio.navClick(dir);
      const pos = dir < 0 ? props.prevPos : props.nextPos;
      arFx.burst(tmpPos.copy(pos).setZ(pos.z + 0.018), {
        n: 8, colors: [currentPalette.accent, 0xffffff], tex: 'star', speed: 0.28, grav: 0.35, life: 0.36, size: 0.010,
      });
      loadLevel(target);
    }

    // ---- 3. Quest-Scanned Furniture Reader (IWSDK SceneUnderstandingSystem) ----
    const wallFurniture = [];
    const cornerPts = Array.from({ length: 8 }, () => new Vector3());
    function refreshFurniture() {
      wallFurniture.length = 0;
      const sys = world?.getSystem?.(SceneUnderstandingSystem);
      const entities = sys?.queries?.meshEntities?.entities;
      if (!entities) {
        sim.setFurniture(wallFurniture);
        return;
      }
      for (const e of entities) {
        try {
          if (!e.getValue(XRMesh, 'isBounded3D') || !e.object3D) continue;
          const label = String(e.getValue(XRMesh, 'semanticLabel') || '').toLowerCase();
          // Skip walls/ceilings/floors — keep tables, couches, desks, beds, benches, counters
          if (label.includes('wall') || label.includes('ceiling') || label.includes('floor') || label.includes('window') || label.includes('door')) continue;
          const min = e.getValue(XRMesh, 'min');
          const max = e.getValue(XRMesh, 'max');
          e.object3D.updateWorldMatrix(true, false);
          tmpBox.min.set(min[0], min[1], min[2]);
          tmpBox.max.set(max[0], max[1], max[2]);
          tmpBox.applyMatrix4(e.object3D.matrixWorld);
          // Transform world AABB into wall-local coordinates
          const bMin = tmpBox.min, bMax = tmpBox.max;
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
          let ci = 0;
          for (let ix = 0; ix < 2; ix++) {
            for (let iy = 0; iy < 2; iy++) {
              for (let iz = 0; iz < 2; iz++) {
                const p = cornerPts[ci++].set(ix ? bMax.x : bMin.x, iy ? bMax.y : bMin.y, iz ? bMax.z : bMin.z).applyMatrix4(toWall);
                if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
                if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
                if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
              }
            }
          }
          // Only include furniture surfaces above floor level and within play reach
          if (maxY > floorY + 0.12 && maxZ > 0.05 && minZ < 3.5) {
            wallFurniture.push({ minX, maxX, minY, maxY, minZ, maxZ });
          }
        } catch { /* mesh disposed */ }
      }
      sim.setFurniture(wallFurniture);
    }

    // ---- 4. Desktop Mouse / Pointer Drag Fallback ----
    const domEl = world?.renderer?.domElement ?? (typeof document !== 'undefined' ? document.querySelector('#scene canvas') : null);
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const pointer = { down: false, over: false, digging: false, u: 0.5, v: 0.5, x: 0, y: 0, speed: 0 };
    const pointerStroke = { p0: null, p1: null };

    function raycastPointer(ev) {
      if (!domEl || !world?.camera) return null;
      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, world.camera);
      // First check physical Reset and Prev/Next level buttons
      if (raycaster.intersectObject(props.resetCap, false).length > 0) return { action: 'reset' };
      if (raycaster.intersectObject(props.prevCap, false).length > 0) return { action: 'prev' };
      if (raycaster.intersectObject(props.nextCap, false).length > 0) return { action: 'next' };
      // Next check unified sand plane and map hit point cleanly into playable (u, v)
      const hits = raycaster.intersectObject(props.sandPlane, false);
      if (!hits.length) return null;
      const local = tmpPos.copy(hits[0].point).applyMatrix4(toWall);
      const u = (local.x / layout.boardW) + 0.5;
      const v = 0.5 - (local.y - layout.boardCenterY) / layout.boardH;
      if (u < -0.02 || u > 1.02 || v < -0.02 || v > 1.02) return null;
      return { action: 'sand', u, v, x: local.x, y: local.y };
    }

    function onPointerDown(ev) {
      if (ev.button !== 0) return;
      const hit = raycastPointer(ev);
      if (!hit) return;
      if (hit.action === 'reset') { triggerReset(); return; }
      if (hit.action === 'prev') { triggerNav(-1); return; }
      if (hit.action === 'next') { triggerNav(1); return; }
      pointer.down = true;
      pointer.over = true;
      pointer.u = hit.u; pointer.v = hit.v;
      pointer.x = hit.x; pointer.y = hit.y;
      pointer.speed = 0.35;
      resetStroke(pointerStroke);
      const res = pushStrokePoint(pointerStroke, hit.u, hit.v, hit.x, hit.y, 0.35);
      pointer.digging = res.carvedCells > 0;
    }

    function onPointerMove(ev) {
      const hit = raycastPointer(ev);
      if (!hit || hit.action !== 'sand') {
        pointer.over = false;
        pointer.digging = false;
        if (!pointer.down) resetStroke(pointerStroke);
        return;
      }
      pointer.over = true;
      const dist = Math.hypot(hit.x - pointer.x, hit.y - pointer.y);
      pointer.speed = Math.min(2.5, dist * 45);
      pointer.x = hit.x; pointer.y = hit.y;
      if (pointer.down) {
        const res = pushStrokePoint(pointerStroke, hit.u, hit.v, hit.x, hit.y, pointer.speed);
        pointer.digging = res.carvedCells > 0;
      } else {
        pointer.digging = false;
      }
      pointer.u = hit.u; pointer.v = hit.v;
    }

    function onPointerUp() {
      pointer.down = false;
      pointer.digging = false;
      resetStroke(pointerStroke);
      pointer.speed = 0;
    }

    if (domEl) {
      domEl.addEventListener('pointerdown', onPointerDown);
      domEl.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    }

    // ---- 5. Shared Quadratic-Smoothed Carve Action (Bare Hands + Desktop Drag) ----
    let frameCarveSpeed = 0;

    function resetStroke(st) {
      st.p0 = null;
      st.p1 = null;
    }

    function applyCarveFeedback(res, wx, wy, speed) {
      if (res.carvedCells > 0) {
        if (!hasCarvedOnce) {
          hasCarvedOnce = true;
          props.setHintVisible(false);
        }
        sim.markCarved();
        frameCarveSpeed = Math.max(frameCarveSpeed, Math.max(0.18, speed));
        const clumpColor = res.color ?? currentPalette.crumb;
        const crumbCount = Math.min(12, Math.max(2, Math.ceil(res.carvedCells / 6)));
        props.spawnCrumbs(wx, wy, crumbCount, clumpColor, currentPalette.dust, true);
        props.addRimCrumble(wx, wy, clumpColor);
      }
      if (res.hitRock && rockScrapeCd <= 0) {
        rockScrapeCd = 0.14;
        audio.rockTock(0.65);
        arFx.burst(tmpPos.set(wx, wy, SAND_Z + 0.015), {
          n: 6, colors: [0xffe082, 0xffffff], tex: 'dot', speed: 0.30, grav: 0.7, life: 0.28, size: 0.008,
        });
      }
      return res;
    }

    function carveAt(u0, v0, u1, v1, wx, wy, speed = 0.45) {
      const brushR = Math.max(CARVE_R_U * 0.72, sim.marbleRU * 2.08);
      const res = sandField.carveCapsule(u0, v0, u1, v1, brushR, { bevel: true });
      return applyCarveFeedback(res, wx, wy, speed);
    }

    // 3-point midpoint quadratic smoothing turns fast finger drags into silky rounded sand channels!
    function pushStrokePoint(st, u, v, wx, wy, speed = 0.45) {
      const brushR = Math.max(CARVE_R_U * 0.72, sim.marbleRU * 2.08);
      if (!st.p1) {
        st.p0 = { u, v };
        st.p1 = { u, v };
        const res = sandField.carveCapsule(u, v, u, v, brushR, { bevel: true });
        return applyCarveFeedback(res, wx, wy, speed);
      }
      const mid0u = (st.p0.u + st.p1.u) * 0.5;
      const mid0v = (st.p0.v + st.p1.v) * 0.5;
      const mid1u = (st.p1.u + u) * 0.5;
      const mid1v = (st.p1.v + v) * 0.5;
      const res = sandField.carveCurve(mid0u, mid0v, st.p1.u, st.p1.v, mid1u, mid1v, brushR, { bevel: true });
      // Also finish to exact current fingertip so digging never lags half a frame behind the hand
      const tail = sandField.carveCapsule(mid1u, mid1v, u, v, brushR, { bevel: true });
      res.carvedCells += tail.carvedCells;
      if (tail.hitRock) { res.hitRock = true; res.rockU = tail.rockU; res.rockV = tail.rockV; }
      res.color = tail.color;
      st.p0.u = st.p1.u; st.p0.v = st.p1.v;
      st.p1.u = u; st.p1.v = v;
      return applyCarveFeedback(res, wx, wy, speed);
    }

    // ---- 6. Per-Hand Tracking State (Bare Hands Only!) ----
    const handStrokes = { left: { p0: null, p1: null }, right: { p0: null, p1: null } };
    const prevBatPos = { left: null, right: null };
    const handBatPoints = [
      { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 0 },
      { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 0 },
    ];
    const uvScratch = { u: 0, v: 0 };

    // Load Level 1 and spill into view from the hex portal!
    loadLevel(0);
    refreshFurniture();
    if (origin) {
      animateSpillIn([props.enclosure, props.chuteGroup, props.jarRoot, props.resetGroup], origin, {
        dur: 0.46, stagger: 0.045, arc: 0.10,
      });
    }

    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements, b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) {
        if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      }
      if (!moved) return false;
      toWorld.copy(group.matrixWorld);
      readFrame();
      if (freeEntity) { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
      layout.floorY = floorY;
      sim.setLayout(layout);
      props.syncJarPos();
      if (prevEntity?.object3D) prevEntity.object3D.position.copy(props.prevPos);
      if (nextEntity?.object3D) nextEntity.object3D.position.copy(props.nextPos);
      refreshFurniture();
      return true;
    }

    const state = {
      level: 1,
      endless: false,
      collected: 0,
      quota: LEVELS[0].quota,
      phase: 'play',
      jarCount: 0,
      overflowCount: 0,
      isStuck: false,
    };

    function triggerForceDump() {
      // If jar doesn't have enough marbles yet (e.g. quick preview test), fill 14 into the jar first
      if (sim.jarCount < 8) {
        let filled = 0;
        for (const m of sim.marbles) {
          if (filled >= 14) break;
          if (!m.active || m.mode === 'board' || m.mode === 'dormant') {
            m.active = true;
            m.dormant = false;
            m.golden = filled === 13;
            m.color = m.golden ? 0xffe066 : MARBLE_COLORS[filled % MARBLE_COLORS.length];
            m.mode = 'jar';
            m.scale = 1;
            m.squash = 0.45;
            m.rotX = m.rotY = m.rotZ = 0;
            const slot = sim.jarCount++;
            const ang = slot * 2.39996;
            const ring = Math.min(0.75, Math.sqrt(slot % 8) * 0.28);
            const layer = Math.floor(slot / 7);
            m.jarOffX = Math.cos(ang) * sim.jarR * ring;
            m.jarOffZ = Math.sin(ang) * sim.jarR * ring;
            m.jarOffY = -sim.jarH * 0.36 + layer * sim.marbleR * 1.65;
            m.x = sim.jarX + m.jarOffX;
            m.y = sim.jarY + m.jarOffY;
            m.z = sim.jarZ + m.jarOffZ;
            filled++;
          }
        }
      }
      sim.collected = Math.max(sim.collected, sim.quota);
      props.updateHud(sim.collected, sim.quota, levelIndex, LEVELS.length, currentPalette.accent);
      sim.phase = 'grace';
      sim.phaseT = 1.49;
    }

    // Dev probe for quick IWER / browser inspection
    if (import.meta.env?.DEV) {
      window.__sandcarve = {
        get state() { return { ...state }; },
        carve: (u0, v0, u1, v1) => {
          const wx = (u1 - 0.5) * layout.boardW;
          const wy = layout.boardCenterY + (0.5 - v1) * layout.boardH;
          const res = carveAt(u0, v0, u1, v1, wx, wy, 0.5);
          sandField.flushTexture();
          return res;
        },
        loadLevel: i => loadLevel(i),
        nextLevel: () => triggerNav(1),
        prevLevel: () => triggerNav(-1),
        reset: () => triggerReset(),
        forceDump: () => triggerForceDump(),
      };
    }

    return {
      state,
      loadLevel: i => loadLevel(i),
      reset: () => triggerReset(),
      forceDump: () => triggerForceDump(),
      sandPlane: props.sandPlane,
      resetCap: props.resetCap,
      prevCap: props.prevCap,
      nextCap: props.nextCap,
      update(dt, time, touches, hands) {
        const clampedDt = Math.min(dt, 0.05);
        syncFrame();

        rockScrapeCd = Math.max(0, rockScrapeCd - clampedDt);
        resetCd = Math.max(0, resetCd - clampedDt);
        navCd = Math.max(0, navCd - clampedDt);
        furnTimer += clampedDt;
        if (furnTimer >= 0.65) {
          furnTimer = 0;
          refreshFurniture();
        }

        frameCarveSpeed = pointer.down ? pointer.speed : 0;

        // 1. Check IWSDK PokeInteractable Reset & Prev/Next Level buttons
        if (resetEntity) {
          const pressed = resetEntity.hasComponent(Pressed);
          if (pressed && !resetWasPressed) triggerReset();
          resetWasPressed = pressed;
        }
        if (prevEntity) {
          const pressed = prevEntity.hasComponent(Pressed);
          if (pressed && !prevWasPressed) triggerNav(-1);
          prevWasPressed = pressed;
        }
        if (nextEntity) {
          const pressed = nextEntity.hasComponent(Pressed);
          if (pressed && !nextWasPressed) triggerNav(1);
          nextWasPressed = pressed;
        }

        // 2. Bare-hand ONLY input (ignore controllers completely; no laser/ray carving!)
        const bareLeft = hands.find(h => h.id === 'left' && h.hand);
        const bareRight = hands.find(h => h.id === 'right' && h.hand);
        const bareHands = [bareLeft, bareRight];
        let activeBatCount = 0;

        const halfW = layout.boardW * 0.5 + 0.04;
        const minY = layout.boardCenterY - layout.boardH * 0.5 - 0.04;
        const maxY = layout.boardCenterY + layout.boardH * 0.5 + 0.04;

        for (let s = 0; s < 2; s++) {
          const side = s === 0 ? 'left' : 'right';
          const h = bareHands[s];
          const tip = h ? touches.find(t => t.id === side) : null;

          if (!h || !tip) {
            resetStroke(handStrokes[side]);
            prevBatPos[side] = null;
            props.setCursor(s, { visible: false });
            continue;
          }

          // Collect bare-hand palm / fingertip position for batting rolling floor & golden marbles
          const px = h.shape?.palm ? h.shape.palm.x : h.x;
          const py = h.shape?.palm ? h.shape.palm.y : h.y;
          const pz = h.shape?.palm ? h.shape.palm.z : h.z;
          const bp = handBatPoints[activeBatCount++];
          const prevB = prevBatPos[side];
          bp.x = px; bp.y = py; bp.z = pz;
          if (prevB && clampedDt > 1e-4) {
            bp.vx = (px - prevB.x) / clampedDt;
            bp.vy = (py - prevB.y) / clampedDt;
            bp.vz = (pz - prevB.z) / clampedDt;
            bp.speed = Math.hypot(bp.vx, bp.vy, bp.vz);
          } else {
            bp.vx = bp.vy = bp.vz = bp.speed = 0;
          }
          prevBatPos[side] = prevB ? (prevB.x = px, prevB.y = py, prevB.z = pz, prevB) : { x: px, y: py, z: pz };

          // Direct bare-hand poke on physical Reset and Prev/Next level buttons
          if (Math.hypot(tip.x - props.resetPos.x, tip.y - props.resetPos.y, tip.d - props.resetPos.z) < 0.048) {
            triggerReset();
          } else if (Math.hypot(tip.x - props.prevPos.x, tip.y - props.prevPos.y, tip.d - props.prevPos.z) < 0.036) {
            triggerNav(-1);
          } else if (Math.hypot(tip.x - props.nextPos.x, tip.y - props.nextPos.y, tip.d - props.nextPos.z) < 0.036) {
            triggerNav(1);
          }

          // Surface proximity cursor (< 20 cm) & generous ±8 cm active carving depth band
          const distZ = Math.abs(tip.d - SAND_Z);
          const inXY = Math.abs(tip.x) <= halfW && tip.y >= minY && tip.y <= maxY;
          if (inXY && distZ <= PROXIMITY_Z) {
            const active = distZ <= CARVE_BAND_Z;
            const proximity = clamp01(1 - distZ / PROXIMITY_Z);
            let digging = false;

            if (active) {
              sim.wallToUV(tip.x, tip.y, uvScratch);
              const u = clamp01(uvScratch.u);
              const v = clamp01(uvScratch.v);
              const res = pushStrokePoint(handStrokes[side], u, v, tip.x, tip.y, tip.speed);
              digging = res.carvedCells > 0;
            } else {
              resetStroke(handStrokes[side]);
            }
            props.setCursor(s, { visible: true, x: tip.x, y: tip.y, active, proximity, digging });
          } else {
            resetStroke(handStrokes[side]);
            props.setCursor(s, { visible: false });
          }
        }

        // Desktop pointer cursor ring (index 2)
        props.setCursor(2, {
          visible: pointer.over,
          x: pointer.x,
          y: pointer.y,
          active: pointer.down,
          proximity: pointer.down ? 1 : 0.65,
          digging: pointer.down && pointer.digging,
        });

        // 3. Upload CanvasTexture to GPU ONLY if carving actually modified sand this frame!
        sandField.flushTexture();

        // 4. Update ASMR sand-digging noise gain smoothly from active carve speed
        audio.setDigIntensity(frameCarveSpeed, clampedDt);

        // 5. Step decoupled 2D wall + 3D AR marble physics (with active bare-hand bat list)
        const batSlice = activeBatCount === 2 ? handBatPoints : (activeBatCount === 1 ? [handBatPoints[0]] : null);
        sim.step(clampedDt, batSlice);

        // Sync stuck-level rescue glow onto physical Reset button
        props.setResetStuck(sim.isStuck);

        // 6. Update InstancedMesh marbles, sand crumbs, grounded shadows, jar tilt/jiggle, & particles
        props.update(clampedDt, time);
        arFx.update(clampedDt);

        // Sync public inspectable state
        state.level = levelIndex + 1;
        state.endless = levelIndex >= LEVELS.length;
        state.collected = sim.collected;
        state.quota = sim.quota;
        state.phase = sim.phase;
        state.jarCount = sim.jarCount;
        state.overflowCount = sim.overflowCount;
        state.isStuck = sim.isStuck;
      },

      dispose() {
        if (domEl) {
          domEl.removeEventListener('pointerdown', onPointerDown);
          domEl.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('pointercancel', onPointerUp);
        }
        if (import.meta.env?.DEV && window.__sandcarve) delete window.__sandcarve;
        audio.dispose();
        props.dispose();
        sandField.dispose();
        invisibleMat.dispose();
        if (resetEntity) { resetEntity.dispose(); resetEntity = null; }
        if (prevEntity) { prevEntity.dispose(); prevEntity = null; }
        if (nextEntity) { nextEntity.dispose(); nextEntity = null; }
        if (occludedEntity) { occludedEntity.dispose(); occludedEntity = null; }
        if (freeEntity) { freeEntity.dispose(); }
        disposeTree(free);
        if (free.parent) free.parent.remove(free);
      },
    };
  },
};
