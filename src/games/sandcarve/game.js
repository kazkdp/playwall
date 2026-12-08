// Sand Carve — Bare-Hand Quest 3 Mixed-Reality Toybox Game (IWSDK 1.2.0).
// Everything is on the wall itself (Kas 2026-12-08): no frame, no layer in front of the wall.
// - The sand is a slab set into a rough rock face that fills the rest of the wall; behind the
//   sand opens a whole underground cavern seen through every channel you dig (depth-world.js,
//   a stencil depth window like Flumpkin Catch's Soot World).
// - The sand is one GPU-lit plane: a single-channel RedFormat carve mask with dirty-rectangle
//   uploads, and a shader for crisp edges, 3D bevels, five sedimentary palettes and gems that glow
//   through the sand (sand-field.js, sand-shader.js).
// - Real hands show in front of the sand and the cavern (hand-cutout.js, Potion Pour's method).
// - Freed gems float in the cavern right behind where they were dug; reach in, pinch one and
//   slot it into its glowing socket in the rock beside the sand (gem-slots.js).
// - Deep Dig (level 6 on): two stages, one above the other. The first stage's marbles fill a
//   corked funnel; the cork pops and the view slides down to the second stage (toys.js, physics.js).
// - Only two toys: bouncy mushroom springs and air-draft fans; sloped stone and timber ledges.
// - Marbles leave the chute into a treasure basin on the real floor, clear of furniture
//   (basin.js); the full crown launches them all back up as the marble rain.
// - Bare-hand index fingertip carving + desktop mouse drag fallback.
// Quest 3 rules kept: no transmission, no DepthOccludable, no Havok, no bloom or SDK contact
// shadows, nothing allocated per frame, instanced pools for everything that repeats.

import {
  Group, Vector2, Vector3, Quaternion, Matrix4, Raycaster, Box3,
  DataTexture, RedFormat, UnsignedByteType, LinearFilter,
  SceneUnderstandingSystem, XRMesh,
} from '@iwsdk/core';
import { disposeTree, clamp01, animateSpillIn } from '../kit.js';
import { LEVELS, PALETTES, MARBLE_COLORS, getLevel, digPath } from './levels.js';
import { SandField, CARVE_R_U } from './sand-field.js';
import { MarbleSim, BASIN_R, BASIN_WALL } from './physics.js';
import { createSandProps } from './props.js';
import { createSandAudio } from './audio.js';
import { computeBoardLayout, SAND_Z } from './layout.js';
import { createGemSlots } from './gem-slots.js';
import { createDepthWorld } from './depth-world.js';
import { createCrown } from './crown.js';
import { createBasin } from './basin.js';
import { createHandCutout } from './hand-cutout.js';
import { createSparkles } from './sparkles.js';

const GEM_TO_CROWN = 0.45; // last gem locked in -> its jewel flies to the crown
const AFTER_JEWEL = 0.9;   // jewel landed -> next level
const RAIN_WAIT = 9;       // crown full -> marble rain -> next level
const RAIN_COUNT = 40;     // marbles in the rain at the end of each set of five levels (basin marbles first)
const PLUG_WAIT = 0.45;    // Deep Dig: funnel full -> the cork pops
const PAN_WAIT = 0.4;      // ... cork popped -> the view slides down
const CARVE_FRONT = 0.08;       // carving starts 8 cm in front of the sand's face ...
const CARVE_BEHIND = 0.16;      // ... and keeps going as the hand pushes 16 cm into it
const PROXIMITY_Z = 0.20;       // 20 cm cursor preview reach
const SAND_TEXTURES = { DataTexture, RedFormat, UnsignedByteType, LinearFilter };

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

    // pooled sparkles (three instanced draws)
    const arFx = createSparkles(free);
    // the player's real hands show in front of the sand and the cave
    const handCutout = createHandCutout(world);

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
    const sandField = new SandField({ margins: layout, textures: SAND_TEXTURES, stages: 3 });
    const renderer = world?.renderer ?? null;
    const audio = createSandAudio({ parent: free, listener });

    let levelIndex = 0;
    let currentPalette = PALETTES[0];
    let rockScrapeCd = 0;
    let stuckT = 0; // seconds the level has been impossible to finish
    let gemWait = false, gemDoneT = -1, finishAt = Infinity; // level done, waiting for gems to be locked in
    let crownColors = [];  // jewel colours on the crown in this set of five
    let furnTimer = 0;
    let hasCarvedOnce = false;
    // Deep Dig progress: which stage is on the wall, and the plug -> pan sequence
    const deep = { stage: 0, step: 'none', t: 0 };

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
      onGemFound(g) {
        // dug free: it slips back into the cavern behind the sand and floats there
        const got = props.popGem(g.i);
        audio.gemChime();
        if (got) {
          gemSlots.free(got.position, g.type, got.color);
          arFx.burst(tmpPos.copy(got.position).setZ(SAND_Z + 0.03), {
            n: 18, colors: [g.color ?? 0x7cf7ff, 0xffffff, 0xffe066], tex: 'star', speed: 0.45, up: 0.5, grav: 0.4, life: 0.7, size: 0.016,
          });
        }
      },
      onSpring(sp, m) {
        audio.mushroomBoing();
        arFx.burst(tmpPos.set(m.x, m.y, m.z + 0.015), {
          n: 6, colors: [0xff7eb6, 0xffffff], tex: 'dot', speed: 0.25, grav: 0.4, life: 0.3, size: 0.009,
        });
      },
      onFan() {
        audio.fanWhoosh();
      },
      onFunnel(m, collected, quota) {
        audio.collect(tmpPos.set(m.x, m.y, m.z), m.golden, false);
        props.updateHud(collected, quota, levelIndex, LEVELS.length, currentPalette.accent);
        props.setPlug(true, collected / Math.max(1, quota));
      },
      onFunnelFull() {
        // Deep Dig: the cork wobbles, pops, and the view slides down to the second stage
        deep.t = 0;
        deep.step = 'plug';
      },
      onPanEnd() {
        const st = getLevel(levelIndex).stages[deep.stage];
        props.endPan(deep.stage, st);
        deep.step = 'none';   // a middle screen ends in a funnel again
        props.updateHud(sim.collected, sim.quota, levelIndex, LEVELS.length, currentPalette.accent);
      },
      onBasinLand(m, count) {
        audio.basinClink(count, 0.8);
        basin.flash(1);
      },
      onBasinClink(m, impact) {
        audio.basinClink(sim.basinCount, impact);
      },
      onBasinTick() {
        audio.rockTock(0.3);
      },
      onSplash(m) {
        audio.splash();
        arFx.burst(tmpPos.set(m.x, m.y, m.z), {
          n: 5, colors: [m.color, 0xffffff], tex: 'dot', speed: 0.3, up: 0.6, grav: 0.8, life: 0.35, size: 0.009,
        });
      },
      onHop() {
        audio.hop();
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

    // The rock face and the underground cavern behind the sand (one static world, stencilled)
    const depthWorld = createDepthWorld({ parent: group, layout, PW, PH });
    // The treasure basin on the real floor
    const basin = createBasin({ parent: free });

    // Gems: float in the cavern; pinch one and bring it to its socket in the rock beside the sand
    const gemSlots = createGemSlots({
      arGroup: free, world, freeEntity, layout, PW, pools: depthWorld,
      onHint(g) { audio.gemHint(g.type); },
      onCapture(g) { audio.gemChord(g.type); },
      onPlaced(g, all) {
        audio.gemSlot(all, g.type);
        arFx.burst(tmpPos.copy(g.slot.pos).setZ(g.slot.pos.z + 0.02), {
          n: all ? 30 : 16, colors: [g.color, 0xffffff, 0xffe066], tex: 'star', speed: all ? 0.5 : 0.32, up: 0.4, grav: 0.3, life: 0.6, size: 0.014,
        });
        arFx.ripple(g.slot.pos.x, g.slot.pos.y, g.color, 0.16, g.slot.pos.z + 0.015);
      },
    });

    // The gem crown: one jewel per finished level, five fill it and set off the marble rain
    const crown = createCrown({ parent: group, layout, PW, PH });
    crown.onLand = (i, full, at) => {
      crownColors[i] = getLevel(levelIndex).gems?.[0]?.color ?? currentPalette.accent;
      audio.crownJewel(full);
      arFx.burst(tmpPos.copy(at).setZ(at.z + 0.02), { n: full ? 30 : 12, colors: [crownColors[i], 0xffe066, 0xffffff], tex: 'star', speed: full ? 0.5 : 0.3, up: 0.5, grav: 0.3, life: 0.7, size: 0.014 });
      if (full) {
        // every marble in the treasure basin flies back up, topped up with new ones
        const n = sim.launchBasin();
        sim.startRain(Math.max(8, RAIN_COUNT - n), MARBLE_COLORS);
        audio.rainBurst();
        arFx.confetti(tmpPos.copy(at), 50);
      }
    };

    function loadLevel(idx) {
      levelIndex = Math.max(0, Math.floor(idx));
      const lvl = getLevel(levelIndex);
      currentPalette = PALETTES[lvl.palette % PALETTES.length];
      sandField.loadLevel(lvl.stages[0], currentPalette, sim.marbleRU, { levelId: lvl.id });
      sim.loadLevel(lvl);
      deep.stage = 0; deep.step = 'none'; deep.t = 0;
      props.buildLevelProps(lvl, currentPalette);
      gemSlots.setLevel(lvl.gems || []);
      gemWait = false; gemDoneT = -1; finishAt = Infinity;
      props.setGemHint(false);
      gemSlots.setTutorial(levelIndex === 0);
      if (levelIndex % 5 === 0) crownColors = [];
      crown.setFilled(levelIndex % 5, crownColors);
      depthWorld.setLevel(levelIndex, currentPalette.accent);
      props.updateHud(0, sim.quota, levelIndex, LEVELS.length, currentPalette.accent);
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
        arFx.burst(tmpPos.set(x, y, SAND_Z + 0.01), {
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
      placeBasin();
    }

    // The treasure basin sits on the floor in front of the chute, moved aside when a scanned
    // table or couch is in the way (it keeps its spot while that spot stays clear).
    const BASIN_SPOTS = [[0, 0.55], [0.32, 0.5], [-0.32, 0.5], [0, 0.85], [0.5, 0.78], [-0.5, 0.78], [0, 0.35], [0.75, 0.45], [-0.75, 0.45]];
    function basinClear(x, z) {
      const r = BASIN_R + BASIN_WALL + 0.06;
      for (let i = 0; i < wallFurniture.length; i++) {
        const f = wallFurniture[i];
        if (x + r > f.minX && x - r < f.maxX && z + r > f.minZ && z - r < f.maxZ) return false;
      }
      return true;
    }
    function placeBasin() {
      const b = sim.basin;
      if (b && basinClear(b.x, b.z)) return;
      for (const [x, z] of BASIN_SPOTS) {
        if (basinClear(x, z)) { sim.setBasin(x, z); return; }
      }
      if (!b) sim.setBasin(BASIN_SPOTS[0][0], BASIN_SPOTS[0][1]);
    }

    // ---- 4. Desktop Mouse / Pointer Drag Fallback ----
    const domEl = world?.renderer?.domElement ?? (typeof document !== 'undefined' ? document.querySelector('#scene canvas') : null);
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const pointer = { down: false, over: false, digging: false, u: 0.5, v: 0.5, x: 0, y: 0, speed: 0 };
    const pointerStroke = { has: false, u0: 0, v0: 0, u1: 0, v1: 0 };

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
      st.has = false;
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
        arFx.burst(tmpPos.set(wx, wy, SAND_Z + 0.012), {
          n: 6, colors: [0xffe082, 0xffffff], tex: 'dot', speed: 0.30, grav: 0.7, life: 0.28, size: 0.008,
        });
      }
      return res;
    }

    const brushR = () => Math.max(CARVE_R_U * 0.72, sim.marbleRU * 2.08);
    const carveRes = { carvedCells: 0, hitRock: false, color: 0 };

    function carveAt(u0, v0, u1, v1, wx, wy, speed = 0.45) {
      const r = sandField.carveCapsule(u0, v0, u1, v1, brushR());
      carveRes.carvedCells = r.carvedCells; carveRes.hitRock = r.hitRock; carveRes.color = r.color;
      return applyCarveFeedback(carveRes, wx, wy, speed);
    }

    // 3-point midpoint quadratic smoothing turns fast finger drags into silky rounded sand channels
    // (stroke points live in each stroke's own two slots: nothing is allocated while digging)
    function pushStrokePoint(st, u, v, wx, wy, speed = 0.45) {
      const R = brushR();
      if (!st.has) {
        st.has = true;
        st.u0 = u; st.v0 = v; st.u1 = u; st.v1 = v;
        return carveAt(u, v, u, v, wx, wy, speed);
      }
      const mid0u = (st.u0 + st.u1) * 0.5, mid0v = (st.v0 + st.v1) * 0.5;
      const mid1u = (st.u1 + u) * 0.5, mid1v = (st.v1 + v) * 0.5;
      const a = sandField.carveCurve(mid0u, mid0v, st.u1, st.v1, mid1u, mid1v, R);
      let cells = a.carvedCells, rock = a.hitRock;
      // finish to the fingertip itself so digging never lags half a frame behind the hand
      const b = sandField.carveCapsule(mid1u, mid1v, u, v, R);
      cells += b.carvedCells; rock = rock || b.hitRock;
      carveRes.carvedCells = cells; carveRes.hitRock = rock; carveRes.color = b.color;
      st.u0 = st.u1; st.v0 = st.v1;
      st.u1 = u; st.v1 = v;
      return applyCarveFeedback(carveRes, wx, wy, speed);
    }

    // ---- 6. Per-Hand Tracking State (Bare Hands Only!) ----
    const handStrokes = [{ has: false, u0: 0, v0: 0, u1: 0, v1: 0 }, { has: false, u0: 0, v0: 0, u1: 0, v1: 0 }];
    const prevBat = [{ on: false, x: 0, y: 0, z: 0 }, { on: false, x: 0, y: 0, z: 0 }];
    const handBatPoints = [
      { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 0 },
      { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 0 },
    ];
    const oneBat = [handBatPoints[0]];
    const uvScratch = { u: 0, v: 0 };
    const SIDES = ['left', 'right'];
    const findHand = (hands, side) => { for (let i = 0; i < hands.length; i++) if (hands[i].id === side && hands[i].hand) return hands[i]; return null; };
    const findTouch = (touches, side) => { for (let i = 0; i < touches.length; i++) if (touches[i].id === side) return touches[i]; return null; };

    // Deep Dig: funnel full -> cork wobbles and pops (stage 1's last gems shake loose) -> the
    // second stage is loaded into the lower half of the sand and the view slides down to it.
    function stepDeepDig(dt) {
      if (deep.step === 'plug') {
        deep.t += dt;
        if (deep.t >= PLUG_WAIT) {
          props.popPlug();
          audio.plugPop();
          sim.freeAllGems();
          deep.step = 'popped'; deep.t = 0;
        }
      } else if (deep.step === 'popped') {
        deep.t += dt;
        if (deep.t >= PAN_WAIT) {
          const lvl = getLevel(levelIndex), next = lvl.stages[deep.stage + 1];
          if (!next) { deep.step = 'none'; return; }
          deep.stage++;
          sandField.loadLevel(next, currentPalette, sim.marbleRU, { levelId: lvl.id, stageIndex: deep.stage, fresh: false });
          props.beginPan(next);
          sim.startPan(next);
          audio.panWhoosh();
          deep.step = 'pan';
        }
      }
      if (sim.panning) props.setPan(sim.panE, deep.stage - 1);
    }

    // Load Level 1 and spill into view from the hex portal!
    loadLevel(0);
    refreshFurniture();
    if (origin) {
      animateSpillIn([props.enclosure, props.chuteGroup, props.hudRoot, crown.root], origin, {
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
      quota: LEVELS[0].stages[0].quota,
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
      arFx.confetti(tmpPos.set(0, layout.boardCenterY - layout.boardH * 0.5, SAND_Z + 0.2), 42);
    }

    // What this game draws right now: draw calls and triangles of its own visible meshes
    // (instanced meshes count their live instances). The headset's numbers also include the wall.
    function sceneStats() {
      let calls = 0, tris = 0;
      const visit = o => {
        if (!o.visible) return;
        if ((o.isMesh || o.isPoints) && o.material && o.geometry) {
          const geo = o.geometry;
          const per = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
          const inst = o.isInstancedMesh ? o.count : 1;
          if (inst > 0 && o.material.colorWrite !== false) { calls++; tris += per * inst; }
        }
        for (const c of o.children) visit(c);
      };
      visit(group); visit(free);
      const info = renderer?.info?.render;
      return { calls, triangles: Math.round(tris), world: Math.round(depthWorld.triangles), basin: basin.triangles, renderer: info ? { calls: info.calls, triangles: info.triangles } : null };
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
          sandField.flushTexture(renderer);
          return { carvedCells: res.carvedCells, hitRock: res.hitRock };
        },
        loadLevel: i => loadLevel(i),
        nextLevel: () => loadLevel(levelIndex + 1),
        prevLevel: () => loadLevel(Math.max(0, levelIndex - 1)),
        reset: () => loadLevel(levelIndex),
        forceWin: () => triggerForceWin(),
        // Dig the stage's stored solution path (the same one the unit tests play)
        solve: () => {
          const st = getLevel(levelIndex).stages[deep.stage];
          for (const path of st.paths || []) digPath(sandField, path, CARVE_R_U);
          sim.markCarved();
          hasCarvedOnce = true;
          props.setHintVisible(false);
          sandField.flushTexture(renderer);
        },
        sim,
        gemSlots,
        placeGems: () => gemSlots.placeAll(),
        world: () => depthWorld.state,
        deep: () => ({ ...deep, panning: sim.panning, basin: sim.basin ? { ...sim.basin, count: sim.basinCount } : null }),
        gemInfo: i => gemSlots.gemInfo(i),
        rain: () => sim.startRain(RAIN_COUNT, MARBLE_COLORS),
        crown: () => ({ filled: crown.filled, colors: crownColors.slice() }),
        carry: (i, x, y, z, release) => gemSlots.carry(i, x, y, z, release),
        uploads: () => ({ ...sandField.uploads, mask: [sandField.maskW, sandField.maskH] }),
        stats: () => sceneStats(),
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
        let activeBatCount = 0;
        const halfW = layout.boardW * 0.5 + 0.02;
        const minY = layout.boardCenterY - layout.boardH * 0.5;
        const maxY = layout.boardCenterY + layout.boardH * 0.5 + 0.02;

        for (let s = 0; s < 2; s++) {
          const side = SIDES[s];
          const h = findHand(hands, side);
          const tip = h ? findTouch(touches, side) : null;
          const stroke = handStrokes[s], prevB = prevBat[s];

          if (!h || !tip) {
            resetStroke(stroke);
            prevB.on = false;
            props.setCursor(s, { visible: false });
            continue;
          }

          // palm / fingertip position for batting marbles out in the room
          const px = h.shape?.palm ? h.shape.palm.x : h.x;
          const py = h.shape?.palm ? h.shape.palm.y : h.y;
          const pz = h.shape?.palm ? h.shape.palm.z : h.z;
          const bp = handBatPoints[activeBatCount++];
          bp.x = px; bp.y = py; bp.z = pz;
          if (prevB.on && clampedDt > 1e-4) {
            bp.vx = (px - prevB.x) / clampedDt;
            bp.vy = (py - prevB.y) / clampedDt;
            bp.vz = (pz - prevB.z) / clampedDt;
            bp.speed = Math.hypot(bp.vx, bp.vy, bp.vz);
          } else {
            bp.vx = bp.vy = bp.vz = bp.speed = 0;
          }
          prevB.on = true; prevB.x = px; prevB.y = py; prevB.z = pz;

          // Cursor within 20 cm of the sand; carving from 8 cm in front of it to 16 cm into it.
          // Only over the sand itself, and never with a hand that is carrying a gem out of the
          // cavern (that would dig a trench all the way to the socket).
          const front = tip.d - SAND_Z;
          const inXY = Math.abs(tip.x) <= halfW && tip.y >= minY && tip.y <= maxY;
          if (inXY && front <= PROXIMITY_Z && front >= -CARVE_BEHIND && !gemSlots.heldNear(tip.x, tip.y, tip.d)) {
            const active = front <= CARVE_FRONT;
            const proximity = clamp01(1 - Math.max(0, front) / PROXIMITY_Z);
            let digging = false;
            if (active) {
              sim.wallToUV(tip.x, tip.y, uvScratch);
              const res = pushStrokePoint(stroke, clamp01(uvScratch.u), clamp01(uvScratch.v), tip.x, tip.y, tip.speed);
              digging = res.carvedCells > 0;
            } else {
              resetStroke(stroke);
            }
            props.setCursor(s, { visible: true, x: tip.x, y: tip.y, active, proximity, digging });
          } else {
            resetStroke(stroke);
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

        // 3. Upload only the carved rectangle of the mask, only on frames that carved
        sandField.flushTexture(renderer);
        handCutout.update();

        // 4. Update ASMR sand-digging noise gain smoothly from active carve speed
        audio.setDigIntensity(frameCarveSpeed, clampedDt);

        // 5. Step decoupled 2D wall + 3D AR marble physics (with active bare-hand bat list)
        const batSlice = activeBatCount === 2 ? handBatPoints : (activeBatCount === 1 ? oneBat : null);
        sim.step(clampedDt, batSlice);
        audio.tick(clampedDt);
        stepDeepDig(clampedDt);

        // Level can't be finished any more: restart it on its own after a short beat
        stuckT = sim.isStuck ? stuckT + clampedDt : 0;
        if (stuckT >= 2.5) autoRestart();

        // 6. Update InstancedMesh marbles, sand crumbs, grounded shadows, & particles
        props.update(clampedDt, time);
        gemSlots.update(clampedDt, time, hands);
        crown.update(clampedDt, time);
        if (gemWait && gemSlots.allPlaced) {
          if (gemDoneT < 0) gemDoneT = 0;
          const before = gemDoneT;
          gemDoneT += clampedDt;
          if (before < GEM_TO_CROWN && gemDoneT >= GEM_TO_CROWN) {
            // the level's jewel: from the sockets up to the crown, in the colour of its first gem
            const sl = gemSlots.slots;
            if (sl.length) tmpPos.copy(sl[sl.length - 1].pos); else tmpPos.set(0, layout.boardCenterY, SAND_Z + 0.05);
            const lvl = getLevel(levelIndex);
            const res = crown.addJewel(tmpPos, lvl.gems?.[0]?.color ?? currentPalette.accent);
            finishAt = gemDoneT + res.t + (res.full ? RAIN_WAIT : AFTER_JEWEL);
          }
          if (gemDoneT >= finishAt) loadLevel(levelIndex + 1);
        }
        depthWorld.update(clampedDt, time);
        basin.update(clampedDt, time, sim.basin);
        arFx.update(clampedDt);

        // Sync public inspectable state
        state.level = levelIndex + 1;
        state.endless = levelIndex >= LEVELS.length;
        state.collected = sim.collected;
        state.quota = sim.quota;
        state.phase = sim.phase;
        let found = 0, placed = 0;
        for (const g of sim.gems) if (g.found) found++;
        for (const sl of gemSlots.slots) if (sl.gem && sl.gem.state === 'placed') placed++;
        state.gems = found;
        state.gemsTotal = sim.gems.length;
        state.gemsPlaced = placed;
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
        handCutout.dispose();
        gemSlots.dispose();
        arFx.dispose();
        depthWorld.dispose();
        basin.dispose();
        crown.dispose();
        props.dispose();
        sandField.dispose();
        if (freeEntity) { freeEntity.dispose(); }
        disposeTree(free);
        if (free.parent) free.parent.remove(free);
      },
    };
  },
};
