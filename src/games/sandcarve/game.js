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
//   chute -> marbles count as they shoot out and spill over Quest furniture & the real floor.

import {
  Group,
  CanvasTexture, SRGBColorSpace, Vector2, Vector3, Quaternion, Matrix4, Raycaster, Box3,
  DepthOccludable, DepthSensingSystem, SceneUnderstandingSystem, XRMesh,
} from '@iwsdk/core';
import { createFx, disposeTree, clamp01, animateSpillIn } from '../kit.js';
import { LEVELS, PALETTES, MARBLE_COLORS, getLevel } from './levels.js';
import { SandField, CARVE_R_U } from './sand-field.js';
import { MarbleSim } from './physics.js';
import { createSandProps } from './props.js';
import { createSandAudio } from './audio.js';
import { computeBoardLayout } from './layout.js';
import { createGemSlots } from './gem-slots.js';
import { createCave } from './cave.js';
import { createCrown } from './crown.js';

const SAND_Z = 0.019;
const GEM_TO_CROWN = 0.45; // last gem locked in -> its jewel flies to the crown
const AFTER_JEWEL = 0.9;   // jewel landed -> next level
const RAIN_WAIT = 9;       // crown full -> marble rain -> next level
const RAIN_COUNT = 40;     // marbles in the rain at the end of each set of five levels
const CARVE_BAND_Z = 0.08;      // generous ±8 cm depth band
const PROXIMITY_Z = 0.20;       // 20 cm cursor preview reach

export { computeBoardLayout };

export default {
  create({ PW, PH, group, head = null, world = null, listener = null, origin = null }) {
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

    // Unclipped 3D AR group synced to the wall so chute, sand crumbs, and floor marbles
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
    // Fit the sand to the player's comfortable reach (eye height when the game opens), so
    // nobody has to bend down to the floor to finish a path.
    let eyeY = null;
    if (head) {
      head.updateWorldMatrix(true, false);
      const eyeW = new Vector3().setFromMatrixPosition(head.matrixWorld);
      if (eyeW.y > 0.5 && eyeW.y < 2.4) eyeY = eyeW.applyMatrix4(toWall).y;
    }
    const layout = computeBoardLayout(PW, PH, floorY, eyeY);
    const sandField = new SandField({
      CanvasTextureCtor: CanvasTexture,
      srgbSpace: SRGBColorSpace,
      margins: layout,
    });
    const audio = createSandAudio({ parent: free, listener });

    let levelIndex = 0;
    let currentPalette = PALETTES[0];
    let rockScrapeCd = 0;
    let stuckT = 0; // seconds the level has been impossible to finish
    let gemWait = false, gemDoneT = -1, finishAt = Infinity; // level done, waiting for gems to be locked in
    let crownColors = [];  // jewel colours on the crown in this set of five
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
      onGemFound(g) {
        const got = props.popGem(g.i);
        audio.gemChime();
        if (got) {
          gemSlots.free(got.position, got.type, got.color);
          arFx.burst(tmpPos.copy(got.position).setZ(0.05), {
            n: 18, colors: [g.color ?? 0x7cf7ff, 0xffffff, 0xffe066], tex: 'star', speed: 0.45, up: 0.5, grav: 0.4, life: 0.7, size: 0.016,
          });
        }
      },
      onBumper(bp, m) {
        audio.boing();
        arFx.burst(tmpPos.set(m.x, m.y, m.z + 0.015), {
          n: 6, colors: [bp.color ?? 0xff7eb6, 0xffffff], tex: 'dot', speed: 0.25, grav: 0.4, life: 0.3, size: 0.009,
        });
      },
      onPaint(pt, m) {
        audio.paintBlip();
        arFx.burst(tmpPos.set(m.x, m.y, m.z + 0.015), {
          n: 5, colors: [pt.color], tex: 'dot', speed: 0.2, grav: 0.9, life: 0.35, size: 0.008,
        });
      },
      onVoidSwallow(m) {
        audio.voidWhoosh();
        arFx.ripple(m.x, m.y, 0x9c4dff, 0.08);
      },
      onChuteEnter(m) {
        audio.chuteEntry(tmpPos.set(m.x, m.y, m.z));
      },
      onCollect(m, collected, quota, crossedQuota) {
        audio.collect(tmpPos.set(m.x, m.y, m.z), m.golden, crossedQuota);
        props.updateHud(collected, quota, levelIndex, LEVELS.length, currentPalette.accent);
        arFx.burst(tmpPos.set(m.x, m.y + 0.02, m.z), {
          n: m.golden ? 18 : (crossedQuota ? 16 : 7),
          colors: (m.golden || crossedQuota) ? [0xffe066, 0xffffff, 0x69db7c] : [m.color, 0xffffff],
          tex: (m.golden || crossedQuota) ? 'star' : 'dot',
          speed: m.golden ? 0.55 : 0.34,
          up: 0.65,
          grav: 1.2,
          life: 0.55,
          size: m.golden ? 0.016 : 0.011,
        });
      },
      onRainMarble(m) {
        if (Math.random() < 0.35) {
          arFx.burst(tmpPos.set(m.x, m.y, 0.04), {
            n: 4, colors: [m.color, 0xffffff], tex: 'star', speed: 0.3, grav: 0.5, life: 0.35, size: 0.012,
          });
        }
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
      onWin(x, y, z) {
        audio.winFanfare();
        arFx.confetti(tmpPos.set(x, y + 0.06, z), 42);
      },
      onLevelComplete() {
        // Gems first (Kas 2026-12-07): the next level waits until every gem is in its lock.
        // No timeout (Kas: "all gems need to be collected in order to progress"); buried gems
        // twinkle harder while the game waits for them.
        // Then a jewel flies up to the crown; the fifth fills it and sets off the marble rain.
        gemWait = true;
        if (!gemSlots.allPlaced) props.setGemHint(true);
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

    // The little cave behind the sand: seen through dug channels, lean in to look
    const cave = createCave({ parent: group, layout });

    // Gem slots on the free wall beside the sand: pluck freed gems and put them in
    const gemSlots = createGemSlots({
      arGroup: free, world, freeEntity, layout, PW,
      onHint(g) { audio.gemHint(g.type); },
      onPlaced(g, all) {
        audio.gemSlot(all, g.type);
        arFx.burst(tmpPos.copy(g.slot.pos), {
          n: all ? 26 : 12, colors: [g.color, 0xffffff, 0xffe066], tex: 'star', speed: all ? 0.5 : 0.3, up: 0.4, grav: 0.3, life: 0.6, size: 0.014,
        });
      },
    });

    // The gem crown: one jewel per finished level, five fill it and set off the marble rain
    const crown = createCrown({ parent: group, layout, PW, PH });
    crown.onLand = (i, full, at) => {
      crownColors[i] = getLevel(levelIndex).gems?.[0]?.color ?? currentPalette.accent;
      audio.crownJewel(full);
      arFx.burst(tmpPos.copy(at), { n: full ? 30 : 12, colors: [crownColors[i], 0xffe066, 0xffffff], tex: 'star', speed: full ? 0.5 : 0.3, up: 0.5, grav: 0.3, life: 0.7, size: 0.014 });
      if (full) {
        sim.startRain(RAIN_COUNT, MARBLE_COLORS);
        audio.rainBurst();
        arFx.confetti(tmpPos.copy(at), 50);
      }
    };

    function loadLevel(idx) {
      levelIndex = Math.max(0, Math.floor(idx));
      const lvl = getLevel(levelIndex);
      currentPalette = PALETTES[lvl.palette % PALETTES.length];
      sandField.loadLevel(lvl, currentPalette, sim.marbleRU);
      sim.loadLevel(lvl);
      props.buildLevelProps(lvl, currentPalette);
      gemSlots.setLevel(lvl.gems || []);
      gemWait = false; gemDoneT = -1; finishAt = Infinity;
      props.setGemHint(false);
      gemSlots.setTutorial(levelIndex === 0);
      if (levelIndex % 5 === 0) crownColors = [];
      crown.setFilled(levelIndex % 5, crownColors);
      cave.setLevel(levelIndex, currentPalette.accent);
      props.updateHud(0, lvl.quota, levelIndex, LEVELS.length, currentPalette.accent);
      stuckT = 0;
      props.setHintVisible(levelIndex === 0 && !hasCarvedOnce);
    }

    // No buttons (Kas 2026-12-07): a mistake can always be dug around, so the only dead end is
    // losing too many marbles (e.g. into a void pit). Then the sand smooths itself over and the
    // level quietly starts again.
    function autoRestart() {
      audio.smoothOver();
      const n = 14;
      for (let i = 0; i < n; i++) {
        const x = (Math.random() - 0.5) * layout.boardW * 0.9;
        const y = layout.boardCenterY + (Math.random() - 0.5) * layout.boardH * 0.9;
        arFx.burst(tmpPos.set(x, y, 0.03), {
          n: 3, colors: [currentPalette.crumb, currentPalette.dust], tex: 'dot', speed: 0.12, up: 0.3, grav: 0.4, life: 0.6, size: 0.012,
        });
      }
      loadLevel(levelIndex);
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
      // Map the sand plane hit point into playable (u, v)
      // Check unified sand plane and map hit point cleanly into playable (u, v)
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
      animateSpillIn([props.enclosure, props.chuteGroup, props.hudRoot], origin, {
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
      props.syncHudPos();
      refreshFurniture();
      return true;
    }

    const state = {
      level: 1,
      endless: false,
      collected: 0,
      quota: LEVELS[0].quota,
      phase: 'play',
      isStuck: false,
    };

    // Dev/test shortcut: count the level as done (as if the quota had just poured out).
    function triggerForceWin() {
      if (sim.phase !== 'play') return;
      sim.collected = Math.max(sim.collected, sim.quota);
      sim._wasQuotaMet = true;
      props.updateHud(sim.collected, sim.quota, levelIndex, LEVELS.length, currentPalette.accent);
      sim.phase = 'grace';
      sim.phaseT = 0;
      audio.winFanfare();
      arFx.confetti(tmpPos.set(0, layout.boardCenterY - layout.boardH * 0.5, 0.2), 42);
    }

    // Dev probe for quick IWER / browser inspection
    if (import.meta.env?.DEV) {
      window.__sandcarve = {
        get state() { return { ...state }; },
        get layout() { return { ...layout, eyeY, wallY: wallPos.y }; },
        carve: (u0, v0, u1, v1) => {
          const wx = (u1 - 0.5) * layout.boardW;
          const wy = layout.boardCenterY + (0.5 - v1) * layout.boardH;
          const res = carveAt(u0, v0, u1, v1, wx, wy, 0.5);
          sandField.flushTexture();
          return res;
        },
        loadLevel: i => loadLevel(i),
        nextLevel: () => loadLevel(levelIndex + 1),
        prevLevel: () => loadLevel(Math.max(0, levelIndex - 1)),
        reset: () => loadLevel(levelIndex),
        forceWin: () => triggerForceWin(),
        // Dig the level's stored solution path (the same one the unit tests play)
        solve: () => {
          for (const path of getLevel(levelIndex).paths || []) {
            for (let k = 0; k < path.length - 1; k++) sandField.carveCapsule(path[k][0], path[k][1], path[k + 1][0], path[k + 1][1], CARVE_R_U);
          }
          sim.markCarved();
          hasCarvedOnce = true;
          props.setHintVisible(false);
          sandField.flushTexture();
        },
        sim,
        gemSlots,
        placeGems: () => gemSlots.placeAll(),
        cave: () => cave.state,
        rain: () => sim.startRain(RAIN_COUNT, MARBLE_COLORS),
        crown: () => ({ filled: crown.filled, colors: crownColors.slice() }),
        caveGroup: cave.group,
      };
    }

    return {
      state,
      loadLevel: i => loadLevel(i),
      reset: () => loadLevel(levelIndex),
      forceWin: () => triggerForceWin(),
      sandPlane: props.sandPlane,
      update(dt, time, touches, hands) {
        const clampedDt = Math.min(dt, 0.05);
        syncFrame();

        rockScrapeCd = Math.max(0, rockScrapeCd - clampedDt);
        furnTimer += clampedDt;
        if (furnTimer >= 0.65) {
          furnTimer = 0;
          refreshFurniture();
        }

        frameCarveSpeed = pointer.down ? pointer.speed : 0;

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

        // Level can't be finished any more: restart it on its own after a short beat
        stuckT = sim.isStuck ? stuckT + clampedDt : 0;
        if (stuckT >= 2.5) autoRestart();

        // 6. Update InstancedMesh marbles, sand crumbs, grounded shadows, & particles
        props.update(clampedDt, time);
        gemSlots.update(clampedDt, time);
        crown.update(clampedDt, time);
        if (gemWait && gemSlots.allPlaced) {
          if (gemDoneT < 0) gemDoneT = 0;
          const before = gemDoneT;
          gemDoneT += clampedDt;
          if (before < GEM_TO_CROWN && gemDoneT >= GEM_TO_CROWN) {
            // the level's jewel: from the locks up to the crown, in the colour of its first gem
            const sl = gemSlots.slots;
            const from = sl.length ? sl[sl.length - 1].pos.clone() : tmpPos.set(0, layout.boardCenterY, 0.05).clone();
            const lvl = getLevel(levelIndex);
            const res = crown.addJewel(from, lvl.gems?.[0]?.color ?? currentPalette.accent);
            finishAt = gemDoneT + res.t + (res.full ? RAIN_WAIT : AFTER_JEWEL);
          }
          if (gemDoneT >= finishAt) loadLevel(levelIndex + 1);
        }
        cave.update(clampedDt, time);
        arFx.update(clampedDt);

        // Sync public inspectable state
        state.level = levelIndex + 1;
        state.endless = levelIndex >= LEVELS.length;
        state.collected = sim.collected;
        state.quota = sim.quota;
        state.phase = sim.phase;
        state.gems = sim.gems.filter(g => g.found).length;
        state.gemsTotal = sim.gems.length;
        state.gemsPlaced = gemSlots.slots.filter(sl => sl.gem && sl.gem.state === 'placed').length;
        state.waitingForGems = gemWait;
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
        gemSlots.dispose();
        cave.dispose();
        crown.dispose();
        props.dispose();
        sandField.dispose();
        if (occludedEntity) { occludedEntity.dispose(); occludedEntity = null; }
        if (freeEntity) { freeEntity.dispose(); }
        disposeTree(free);
        if (free.parent) free.parent.remove(free);
      },
    };
  },
};
