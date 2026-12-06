// Potion Pour — Bare-hand Quest 3 AR apothecary pouring game (IWSDK 1.2.0).
// - Sleek dark midnight-indigo apothecary shelf directly on the floating AR wall (no occlusion portal).
// - Direct physical OneHandGrabbable (11 cm grab zone, ray suppressed, 1 bottle at a time, 200 ms grace).
// - Custom GLSL gravity-aligned stacked slosh shader + Fresnel glass shader (strict renderOrder 1 -> 2).
// - Smart lip assist (14 cm), tilt hysteresis (35 deg start, 20 deg stop), discrete 4-unit rules,
//   parabolic TubeGeometry pour stream, open-air spill (>65 deg), cork pop & AR float + level toast.
import {
  Group, Mesh, SphereGeometry, RingGeometry, TubeGeometry, QuadraticBezierCurve3,
  MeshStandardMaterial, MeshBasicMaterial,
  OneHandGrabbable, Grabbed, GrabSystem,
  Vector3, Quaternion, Matrix4, Color, DoubleSide,
} from '@iwsdk/core';
import { clamp01, easeOutBack, rand } from '../kit.js';
import {
  CAPACITY, POTION_COLORS, isBottleComplete, isLevelSolved,
  canPour, topRunLength, generateLevel,
} from './levels.js';
import {
  BOTTLE_LOCAL_LIP_Y, BOTTLE_LIP_RADIUS, LIQUID_CENTER_Y, LIQUID_HALF_H, LIQUID_RADIUS,
  createBottleGeometries, createLiquidMaterial, createGlassMaterial, createStreamMaterial,
} from './liquid-shader.js';
import { createPotionAudio } from './audio.js';
import { createApothecaryShelf } from './shelf.js';

const GRAB_RADIUS = 0.11;      // 11 cm generous direct-grab zone
const RELEASE_GRACE = 0.20;    // 200 ms anti-jitter release buffer
const ASSIST_RADIUS = 0.14;    // 14 cm smart lip assist radius
const POUR_START_DEG = 35;     // tilt >= 35 deg starts pour
const POUR_STOP_DEG = 20;      // tilt <= 20 deg stops pour
const SPILL_DEG = 65;          // open-air playful spill > 65 deg
const POUR_RATE = 1.5;         // units per second

const UP = new Vector3(0, 1, 0);

export default {
  create({ PW, PH, group, fx: wallFx, world, head = null }) {
    // ---- Synced stageRoot entity in wall coordinates (unclipped room game) ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const stagePos = new Vector3();
    const stageQuat = new Quaternion();
    const stageScale = new Vector3();
    toWorld.decompose(stagePos, stageQuat, stageScale);

    const stageRoot = new Group();
    stageRoot.position.copy(stagePos);
    stageRoot.quaternion.copy(stageQuat);
    const stageEntity = world.createTransformEntity(stageRoot);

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
      toWorld.decompose(stagePos, stageQuat, stageScale);
      stageRoot.position.copy(stagePos);
      stageRoot.quaternion.copy(stageQuat);
    }

    const grabSystem = world.getSystem?.(GrabSystem) ?? null;
    const audio = createPotionAudio();
    const geos = createBottleGeometries();
    const grabGeo = new SphereGeometry(GRAB_RADIUS, 12, 10);
    const grabMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const haloGeo = new RingGeometry(0.021, 0.031, 24);
    const corkMat = new MeshStandardMaterial({ color: 0xc88a4b, roughness: 0.78, metalness: 0.05 });

    // Local FX group inside stageRoot
    const fxGroup = new Group();
    stageRoot.add(fxGroup);

    // ---- Floating sparkles / bubbles / spill droplets pool ----
    const particles = [];
    const pGeo = new SphereGeometry(0.006, 8, 6);
    function spawnParticle(pos, vel, colorHex, size = 1.0, life = 0.75, grav = -0.15) {
      const mat = new MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
      const mesh = new Mesh(pGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(size);
      fxGroup.add(mesh);
      particles.push({ mesh, mat, vel: vel.clone(), life, maxLife: life, grav, size });
    }

    function burstSparkles(pos, colorHex, count = 18, speed = 0.42) {
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const v = new Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi) * 0.7 + 0.3,
          Math.sin(phi) * Math.sin(theta)
        ).multiplyScalar(rand(speed * 0.4, speed));
        spawnParticle(pos, v, i % 3 === 0 ? 0xffffff : colorHex, rand(0.7, 1.4), rand(0.45, 0.85), -0.35);
      }
    }

    // ---- Pour stream (parabolic TubeGeometry) ----
    const streamMat = createStreamMaterial();
    const streamMesh = new Mesh(new TubeGeometry(new QuadraticBezierCurve3(new Vector3(), new Vector3(0, -0.05, 0), new Vector3(0, -0.1, 0)), 14, 0.004, 8, false), streamMat);
    streamMesh.visible = false;
    streamMesh.renderOrder = 3;
    stageRoot.add(streamMesh);
    let streamAlpha = 0;

    // ---- State ----
    let currentLevel = 1;
    let bottles = [];
    let heldBottle = null;
    let releaseGrace = 0;
    let activePour = null; // { src, dst, colorIdx, maxUnits, doneUnits, unitProgress }
    let undoStack = [];
    let phase = 'play'; // 'play' | 'celebrating'
    let celebT = 0;
    let toastDone = false;
    let popDone = false;
    let spillAccum = 0;
    let lastAssistTarget = null;
    let timeTotal = 0;

    // ---- Shelf & Undo/Reset buttons ----
    const shelf = createApothecaryShelf({
      world,
      stageEntity,
      pw: PW,
      ph: PH,
      onUndo: () => { audio.buttonClick(); doUndo(); },
      onReset: () => { audio.buttonClick(); loadLevel(currentLevel); },
    });
    stageRoot.add(shelf.group);

    // Scratch vectors
    const _v1 = new Vector3();
    const _v2 = new Vector3();
    const _v3 = new Vector3();
    const _q1 = new Quaternion();
    const _q2 = new Quaternion();
    const _tiltUp = new Vector3();

    function createBottle(index, slot, units) {
      const root = new Group();
      root.position.set(slot.x, slot.y, slot.z);
      root.rotation.set(0, slot.yaw, 0);

      const visual = new Group();
      root.add(visual);

      // 1. Inner liquid mesh FIRST (renderOrder = 1, depthWrite = true, DoubleSide)
      const liqMat = createLiquidMaterial();
      const liqMesh = new Mesh(geos.liquidGeo, liqMat);
      liqMesh.renderOrder = 1;
      visual.add(liqMesh);

      // 2. Outer glass flask SECOND (renderOrder = 2, depthWrite = false, Fresnel)
      const glassMat = createGlassMaterial();
      const glassMesh = new Mesh(geos.glassGeo, glassMat);
      glassMesh.renderOrder = 2;
      visual.add(glassMesh);

      // 3. Generous 11 cm invisible grab zone
      const grabSphere = new Mesh(grabGeo, grabMat);
      grabSphere.position.set(0, 0.005, 0);
      root.add(grabSphere);

      // 4. Target lip halo ring
      const haloMat = new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
      });
      const halo = new Mesh(haloGeo, haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(0, BOTTLE_LOCAL_LIP_Y + 0.002, 0);
      visual.add(halo);

      // 5. Chunky stylized cork (hidden until bottle completes 4 matching units)
      const cork = new Mesh(geos.corkGeo, corkMat);
      cork.position.set(0, BOTTLE_LOCAL_LIP_Y - 0.004, 0);
      cork.visible = false;
      visual.add(cork);

      const entity = world.createTransformEntity(root, { parent: stageEntity })
        .addComponent(OneHandGrabbable, { translate: true, rotate: true });

      const homePos = new Vector3(slot.x, slot.y, slot.z);
      const homeQuat = new Quaternion().setFromEuler(root.rotation);

      const b = {
        index,
        root,
        visual,
        entity,
        liqMat,
        glassMat,
        haloMat,
        cork,
        units: units.slice(),
        homePos,
        homeQuat,
        state: 'shelf', // 'shelf' | 'held' | 'returning' | 'floating' | 'burst'
        grabbable: true,
        // Slosh damped spring oscillator state
        wobbleX: 0,
        wobbleZ: 0,
        wobbleVx: 0,
        wobbleVz: 0,
        prevPos: homePos.clone(),
        vel: new Vector3(),
        // Visual micro-animations
        assistOffset: new Vector3(),
        bounceY: 0,
        bounceVel: 0,
        ripple: 0,
        corkPop: 0,
        bubbleTimer: rand(0.2, 0.8),
        floatPos: new Vector3(),
        floatIdx: 0,
        visualFillOverride: null,
        visualColorsOverride: null,
      };

      syncBottleColors(b);
      return b;
    }

    function syncBottleColors(b, overrideUnits = null) {
      const u = overrideUnits ?? b.units;
      const cols = b.liqMat.uniforms.uColors.value;
      for (let i = 0; i < CAPACITY; i++) {
        const cIdx = i < u.length ? u[i] : (u.length > 0 ? u[u.length - 1] : 0);
        cols[i].setHex(POTION_COLORS[cIdx % POTION_COLORS.length].hex);
      }
      if (u.length > 0) {
        const topHex = POTION_COLORS[u[u.length - 1] % POTION_COLORS.length].hex;
        b.glassMat.uniforms.uTint.value.setHex(topHex);
      } else {
        b.glassMat.uniforms.uTint.value.setHex(0x88ccff);
      }
    }

    function setGrabbable(b, allow) {
      if (b.grabbable === allow) return;
      b.grabbable = allow;
      if (allow) {
        if (!b.entity.hasComponent(OneHandGrabbable)) {
          b.entity.addComponent(OneHandGrabbable, { translate: true, rotate: true });
        }
      } else {
        if (b.entity.hasComponent(Grabbed)) grabSystem?.forceRelease(b.entity);
        if (b.entity.hasComponent(OneHandGrabbable)) {
          b.entity.removeComponent(OneHandGrabbable);
        }
      }
    }

    function clearBottles() {
      audio.updatePour(false, 0);
      streamMesh.visible = false;
      activePour = null;
      heldBottle = null;
      releaseGrace = 0;
      lastAssistTarget = null;
      for (const b of bottles) {
        if (b.entity.hasComponent(Grabbed)) grabSystem?.forceRelease(b.entity);
        b.entity.dispose({ disposeResources: false });
        stageRoot.remove(b.root);
      }
      bottles = [];
    }

    function loadLevel(lv) {
      clearBottles();
      currentLevel = lv;
      phase = 'play';
      celebT = 0;
      toastDone = false;
      popDone = false;
      undoStack = [];

      const data = generateLevel(lv);
      const slots = shelf.setLayout(data.bottles.length, PW, PH);
      bottles = data.bottles.map((units, i) => createBottle(i, slots[i], units));
    }

    function assignFloatSpot(b) {
      const floatingCount = bottles.filter(x => x.state === 'floating').length;
      b.floatIdx = floatingCount;
      const side = floatingCount % 2 === 0 ? -1 : 1;
      const tier = Math.floor(floatingCount / 2);
      const shelfHalfW = Math.min(0.34, Math.max(0.27, PW * 0.37));
      b.floatPos.set(
        side * (shelfHalfW + 0.14 + (tier % 2) * 0.08),
        -0.04 + tier * 0.14,
        0.18 + (tier % 2) * 0.08
      );
    }

    function completeBottle(b) {
      if (b === heldBottle) {
        heldBottle = null;
        releaseGrace = 0;
        for (const other of bottles) {
          if (other !== b && other.state !== 'floating' && other.state !== 'burst') {
            setGrabbable(other, true);
          }
        }
      }
      setGrabbable(b, false);
      b.state = 'floating';
      b.cork.visible = true;
      b.corkPop = 0;
      assignFloatSpot(b);

      const colorIdx = b.units[0] ?? 0;
      const hex = POTION_COLORS[colorIdx % POTION_COLORS.length].hex;
      burstSparkles(b.root.position.clone().add(new Vector3(0, 0.06, 0)), hex, 22, 0.45);
      audio.corkAndChord(colorIdx);
    }

    function doUndo() {
      if (phase !== 'play' || activePour || undoStack.length === 0) return;
      const move = undoStack.pop();
      const src = bottles[move.from];
      const dst = bottles[move.to];
      if (!src || !dst) return;

      // If dst had floated off as complete, un-cork and return it to the shelf!
      if (dst.state === 'floating') {
        dst.cork.visible = false;
        dst.state = 'returning';
        setGrabbable(dst, heldBottle === null);
      }
      for (let i = 0; i < move.count; i++) {
        if (dst.units.length > 0) src.units.push(dst.units.pop());
      }
      syncBottleColors(src);
      syncBottleColors(dst);
      dst.bounceVel = 0.08;
    }

    // Compute lip position in stageRoot local space (shifted slightly toward tilt direction).
    function getLipPos(b, out = new Vector3()) {
      _v1.set(0, 1, 0).applyQuaternion(b.root.quaternion);
      // Horizontal tilt direction
      const hx = _v1.x;
      const hz = _v1.z;
      const hLen = Math.hypot(hx, hz);
      const rx = hLen > 0.02 ? (hx / hLen) * BOTTLE_LIP_RADIUS : 0;
      const rz = hLen > 0.02 ? (hz / hLen) * BOTTLE_LIP_RADIUS : 0;
      out.set(rx, BOTTLE_LOCAL_LIP_Y, rz).applyQuaternion(b.root.quaternion).add(b.root.position).add(b.assistOffset);
      return out;
    }

    function updateBottleSlosh(b, dt) {
      // Linear velocity & acceleration in stageRoot space
      const safeDt = Math.max(0.004, dt);
      _v1.copy(b.root.position).sub(b.prevPos).divideScalar(safeDt); // current vel
      _v2.copy(_v1).sub(b.vel).divideScalar(safeDt);                // accel
      b.vel.copy(_v1);
      b.prevPos.copy(b.root.position);

      // Shake swoosh sound if shaken fast
      const speed = b.vel.length();
      if (b.state === 'held' && speed > 0.75 && b.units.length > 0) {
        audio.slosh(clamp01((speed - 0.75) / 1.5), timeTotal);
      }

      // Damped spring oscillator
      const stiffness = 36.0;
      const damping = 5.2;
      const gain = 0.032;
      const ax = Math.max(-12, Math.min(12, _v2.x));
      const az = Math.max(-12, Math.min(12, _v2.z));

      b.wobbleVx += (-stiffness * b.wobbleX - damping * b.wobbleVx - ax * gain) * dt;
      b.wobbleVz += (-stiffness * b.wobbleZ - damping * b.wobbleVz - az * gain) * dt;
      b.wobbleX = Math.max(-0.55, Math.min(0.55, b.wobbleX + b.wobbleVx * dt));
      b.wobbleZ = Math.max(-0.55, Math.min(0.55, b.wobbleZ + b.wobbleVz * dt));

      // Gravity + slosh-tilted axis in stageRoot space, then transformed to bottle local space
      _tiltUp.set(b.wobbleX, 1.0, b.wobbleZ).normalize();
      _q1.copy(b.root.quaternion).invert();
      _tiltUp.applyQuaternion(_q1).normalize();

      const u = b.liqMat.uniforms;
      u.uLocalUp.value.copy(_tiltUp);
      const spanHalf = Math.abs(_tiltUp.y) * LIQUID_HALF_H + Math.hypot(_tiltUp.x, _tiltUp.z) * LIQUID_RADIUS * 0.85;
      u.uHMin.value = -spanHalf;
      u.uHMax.value = spanHalf;
      u.uTime.value = timeTotal;
      const sloshMag = Math.hypot(b.wobbleX, b.wobbleZ) + Math.hypot(b.wobbleVx, b.wobbleVz) * 0.12;
      u.uWaveAmp.value = 0.0008 + Math.min(0.0045, sloshMag * 0.006);

      if (b.ripple > 0) {
        b.ripple = Math.min(1, b.ripple + dt * 2.2);
        if (b.ripple >= 1) b.ripple = 0;
      }
      u.uRipple.value = b.ripple;
      u.uFill.value = b.visualFillOverride !== null ? b.visualFillOverride : b.units.length / CAPACITY;

      // Micro-bounce on visual
      b.bounceVel += (-180 * b.bounceY - 14 * b.bounceVel) * dt;
      b.bounceY += b.bounceVel * dt;
      b.visual.position.copy(b.assistOffset);
      b.visual.position.y += b.bounceY;
    }

    function updatePourStream(src, dst, colorHex, active, dt) {
      streamAlpha += ((active ? 1 : 0) - streamAlpha) * Math.min(1, dt * 14);
      if (streamAlpha < 0.02) {
        streamMesh.visible = false;
        return;
      }
      streamMesh.visible = true;
      const pStart = getLipPos(src, _v2);
      // Target liquid rising surface in stageRoot space
      const dstFill = dst.visualFillOverride !== null ? dst.visualFillOverride : dst.units.length / CAPACITY;
      const surfY = LIQUID_CENTER_Y - LIQUID_HALF_H + dstFill * (LIQUID_HALF_H * 2);
      const pEnd = _v3.set(0, surfY, 0).applyQuaternion(dst.root.quaternion).add(dst.root.position);
      const pMid = new Vector3(
        (pStart.x + pEnd.x) * 0.5,
        Math.max(pStart.y, pEnd.y) * 0.65 + pEnd.y * 0.35 + 0.015,
        (pStart.z + pEnd.z) * 0.5
      );

      const curve = new QuadraticBezierCurve3(pStart.clone(), pMid, pEnd.clone());
      const radius = 0.0042 * (0.4 + 0.6 * streamAlpha);
      streamMesh.geometry.dispose();
      streamMesh.geometry = new TubeGeometry(curve, 14, radius, 8, false);
      streamMat.uniforms.uColor.value.setHex(colorHex);
      streamMat.uniforms.uTime.value = timeTotal;
      streamMat.uniforms.uAlpha.value = streamAlpha;

      if (active) {
        if (dst.ripple === 0) dst.ripple = 0.01;
        dst.bounceVel = Math.min(dst.bounceVel, -0.025);
        // Tiny splashing droplets on impact
        if (Math.random() < dt * 16) {
          spawnParticle(
            pEnd,
            new Vector3(rand(-0.18, 0.18), rand(0.18, 0.36), rand(-0.18, 0.18)),
            colorHex,
            0.55,
            0.35,
            -1.4
          );
        }
      }
    }

    function finishActivePour(snapUnit) {
      if (!activePour) return;
      const { src, dst, unitProgress } = activePour;
      let committed = activePour.doneUnits;

      if (snapUnit && unitProgress >= 0.5 && canPour(src.units, dst.units)) {
        dst.units.push(src.units.pop());
        committed++;
      }

      src.visualFillOverride = null;
      dst.visualFillOverride = null;
      syncBottleColors(src);
      syncBottleColors(dst);

      if (committed > 0) {
        undoStack.push({ from: src.index, to: dst.index, count: committed });
      }
      activePour = null;
      audio.updatePour(false, 0);

      if (isBottleComplete(dst.units)) {
        completeBottle(dst);
      }
    }

    // Load Level 1 on start
    loadLevel(1);

    return {
      state: { level: 1 },
      update(dt, t, touches) {
        timeTotal = t;
        syncFrame();
        shelf.update(dt, touches);

        // Update particles (sparkles, bubbles, open-air spill)
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= dt;
          if (p.life <= 0) {
            fxGroup.remove(p.mesh);
            p.mat.dispose();
            particles.splice(i, 1);
            continue;
          }
          p.vel.y += p.grav * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          const k = p.life / p.maxLife;
          p.mat.opacity = k;
          p.mesh.scale.setScalar(p.size * (0.4 + 0.6 * k));
        }

        // ---- Celebratory Toast & Level Advance ----
        if (phase === 'celebrating') {
          celebT += dt;
          const floaters = bottles.filter(b => b.state === 'floating' || b.state === 'burst');
          const centerZ = 0.42;
          const centerY = 0.04;

          if (celebT < 1.7) {
            const gather = clamp01(celebT / 0.85);
            const clinkBump = celebT > 0.9 ? Math.sin(Math.min(1, (celebT - 0.9) / 0.35) * Math.PI) * 0.035 : 0;
            floaters.forEach((b, idx) => {
              const ang = (idx / Math.max(1, floaters.length)) * Math.PI * 2;
              const rad = Math.max(0.04, 0.11 * (1 - gather * 0.45) - clinkBump);
              const tx = Math.cos(ang) * rad;
              const ty = centerY + Math.sin(ang) * rad * 0.35 + Math.sin(t * 3 + idx) * 0.012;
              const tz = centerZ + Math.sin(ang) * rad * 0.45;
              b.root.position.lerp(new Vector3(tx, ty, tz), Math.min(1, dt * 6));
              b.root.quaternion.slerp(new Quaternion(), Math.min(1, dt * 6));
              updateBottleSlosh(b, dt);
            });
            if (!toastDone && celebT >= 1.0) {
              toastDone = true;
              audio.toastClink();
              burstSparkles(new Vector3(0, centerY + 0.06, centerZ), 0xffd166, 26, 0.55);
            }
          } else if (!popDone) {
            popDone = true;
            floaters.forEach((b, idx) => {
              b.state = 'burst';
              b.root.visible = false;
              const hex = POTION_COLORS[(b.units[0] ?? 0) % POTION_COLORS.length].hex;
              burstSparkles(b.root.position.clone(), hex, 24, 0.5);
              audio.bubblePop(0.9 + idx * 0.12);
            });
          } else if (celebT >= 2.35) {
            loadLevel(currentLevel + 1);
          }
          return;
        }

        // ---- Grabbing & 200 ms Release Grace ----
        if (!heldBottle) {
          for (const b of bottles) {
            if (b.grabbable && b.entity.hasComponent(Grabbed)) {
              heldBottle = b;
              b.state = 'held';
              releaseGrace = 0;
              audio.clink(1.15, 0.06);
              // Lock out grabbing a second bottle
              for (const other of bottles) {
                if (other !== b) setGrabbable(other, false);
              }
              break;
            }
          }
        } else {
          if (heldBottle.entity.hasComponent(Grabbed)) {
            releaseGrace = 0;
          } else {
            releaseGrace += dt;
            if (releaseGrace >= RELEASE_GRACE) {
              if (activePour) finishActivePour(true);
              heldBottle.state = 'returning';
              heldBottle.assistOffset.set(0, 0, 0);
              heldBottle = null;
              releaseGrace = 0;
              audio.clink(0.95, 0.045);
              for (const other of bottles) {
                if (other.state !== 'floating' && other.state !== 'burst') {
                  setGrabbable(other, true);
                }
              }
            }
          }
        }

        // Clear slot highlights
        for (let i = 0; i < bottles.length; i++) {
          shelf.highlightSlot(i, 0, 0);
          bottles[i].haloMat.opacity += (0 - bottles[i].haloMat.opacity) * Math.min(1, dt * 12);
        }

        // ---- Smart Lip Assist, Tilt Hysteresis, Pouring & Open-Air Spill ----
        let streamTarget = null;
        let streamActive = false;
        let streamColor = 0x00e5ff;

        if (heldBottle) {
          const src = heldBottle;
          const lip = getLipPos(src, _v2);
          const localUpWorld = _v1.set(0, 1, 0).applyQuaternion(src.root.quaternion);
          const tiltDeg = Math.acos(Math.max(-1, Math.min(1, localUpWorld.y))) * (180 / Math.PI);

          // Find closest valid shelved receiving bottle within 14 cm
          let assistTarget = null;
          let bestDist = ASSIST_RADIUS;
          if (src.units.length > 0) {
            for (const dst of bottles) {
              if (dst === src || dst.state !== 'shelf') continue;
              if (!canPour(src.units, dst.units)) continue;
              const dstLip = dst.root.position.clone().add(new Vector3(0, BOTTLE_LOCAL_LIP_Y, 0));
              const d = lip.distanceTo(dstLip);
              if (d < bestDist) {
                bestDist = d;
                assistTarget = dst;
              }
            }
          }

          if (assistTarget) {
            if (lastAssistTarget !== assistTarget) {
              audio.assistSnap();
              lastAssistTarget = assistTarget;
            }
            const topHex = POTION_COLORS[src.units[src.units.length - 1] % POTION_COLORS.length].hex;
            assistTarget.haloMat.color.setHex(topHex);
            assistTarget.haloMat.opacity += (0.85 - assistTarget.haloMat.opacity) * Math.min(1, dt * 14);
            shelf.highlightSlot(assistTarget.index, topHex, 1.0);

            // Subtle lip magnetization into clean pouring spot beside target rim
            const dstLip = assistTarget.root.position.clone().add(new Vector3(0, BOTTLE_LOCAL_LIP_Y, 0));
            const sideSign = src.root.position.x >= dstLip.x ? 1 : -1;
            const idealLip = dstLip.clone().add(new Vector3(sideSign * 0.036, 0.048, 0.015));
            const rawLip = new Vector3(0, BOTTLE_LOCAL_LIP_Y, 0).applyQuaternion(src.root.quaternion).add(src.root.position);
            const desiredOffset = idealLip.sub(rawLip).multiplyScalar(0.55);
            src.assistOffset.lerp(desiredOffset, Math.min(1, dt * 10));
          } else {
            lastAssistTarget = null;
            src.assistOffset.lerp(new Vector3(), Math.min(1, dt * 10));
          }

          // Pour state machine with tilt hysteresis (start >= 35 deg, stop <= 20 deg)
          if (!activePour && assistTarget && tiltDeg >= POUR_START_DEG) {
            const colorIdx = src.units[src.units.length - 1];
            const run = topRunLength(src.units);
            const space = CAPACITY - assistTarget.units.length;
            const maxUnits = Math.min(run, space);
            if (maxUnits > 0) {
              activePour = {
                src,
                dst: assistTarget,
                colorIdx,
                maxUnits,
                doneUnits: 0,
                unitProgress: 0,
              };
            }
          }

          if (activePour) {
            const p = activePour;
            const dstLip = p.dst.root.position.clone().add(new Vector3(0, BOTTLE_LOCAL_LIP_Y, 0));
            const dist = getLipPos(p.src, _v3).distanceTo(dstLip);

            if (tiltDeg <= POUR_STOP_DEG || dist > 0.21 || p.doneUnits >= p.maxUnits) {
              finishActivePour(tiltDeg <= POUR_STOP_DEG || dist > 0.21);
            } else {
              p.unitProgress += POUR_RATE * dt;
              while (p.unitProgress >= 1.0 && p.doneUnits < p.maxUnits) {
                p.dst.units.push(p.src.units.pop());
                p.doneUnits++;
                p.unitProgress -= 1.0;
                syncBottleColors(p.src);
                syncBottleColors(p.dst);
              }

              if (p.doneUnits >= p.maxUnits) {
                finishActivePour(false);
              } else {
                const frac = p.unitProgress;
                p.src.visualFillOverride = (p.src.units.length - frac) / CAPACITY;
                p.dst.visualFillOverride = (p.dst.units.length + frac) / CAPACITY;
                // Ensure dst top layer color previews incoming color
                syncBottleColors(p.dst, [...p.dst.units, p.colorIdx]);

                streamTarget = p.dst;
                streamActive = true;
                streamColor = POTION_COLORS[p.colorIdx % POTION_COLORS.length].hex;
                audio.updatePour(true, p.dst.visualFillOverride);
              }
            }
          } else {
            audio.updatePour(false, 0);
            // Playful open-air spill when tipped > 65 deg away from any shelf target
            if (!assistTarget && tiltDeg >= SPILL_DEG && src.units.length > 0) {
              spillAccum += dt;
              if (spillAccum >= 0.08) {
                spillAccum = 0;
                const spillColor = POTION_COLORS[src.units[src.units.length - 1] % POTION_COLORS.length].hex;
                const dropPos = getLipPos(src, new Vector3());
                spawnParticle(
                  dropPos,
                  new Vector3(rand(-0.08, 0.08), rand(-0.05, 0.02), rand(-0.08, 0.08)),
                  spillColor,
                  1.1,
                  0.65,
                  -1.2
                );
                if (Math.random() < 0.35) audio.bubblePop(rand(0.85, 1.25));
              }
            }
          }
        } else {
          audio.updatePour(false, 0);
        }

        if (streamTarget && heldBottle) {
          updatePourStream(heldBottle, streamTarget, streamColor, streamActive, dt);
        } else {
          updatePourStream(bottles[0] ?? null, bottles[0] ?? null, streamColor, false, dt);
        }

        // ---- Update all bottles (return springs, floating AR bob + bubbles, slosh) ----
        for (const b of bottles) {
          if (b.state === 'returning') {
            b.root.position.lerp(b.homePos, Math.min(1, dt * 11));
            b.root.quaternion.slerp(b.homeQuat, Math.min(1, dt * 11));
            if (b.root.position.distanceTo(b.homePos) < 0.004 && b.root.quaternion.angleTo(b.homeQuat) < 0.02) {
              b.root.position.copy(b.homePos);
              b.root.quaternion.copy(b.homeQuat);
              b.state = 'shelf';
              b.bounceVel = -0.09; // soft settle bounce
            }
          } else if (b.state === 'floating') {
            b.corkPop = Math.min(1, b.corkPop + dt * 4.0);
            const cs = easeOutBack(b.corkPop);
            b.cork.scale.setScalar(Math.max(0.01, cs));
            b.cork.position.y = BOTTLE_LOCAL_LIP_Y - 0.004 + (1 - cs) * 0.035;

            const bobY = Math.sin(t * 1.9 + b.floatIdx * 1.4) * 0.022;
            const targetPos = _v1.set(b.floatPos.x, b.floatPos.y + bobY, b.floatPos.z);
            b.root.position.lerp(targetPos, Math.min(1, dt * 4.5));
            b.root.quaternion.slerp(_q2.setFromAxisAngle(UP, Math.sin(t * 0.7 + b.floatIdx) * 0.18), Math.min(1, dt * 4.5));

            b.bubbleTimer -= dt;
            if (b.bubbleTimer <= 0) {
              b.bubbleTimer = rand(0.45, 1.0);
              const hex = POTION_COLORS[(b.units[0] ?? 0) % POTION_COLORS.length].hex;
              spawnParticle(
                b.root.position.clone().add(new Vector3(rand(-0.015, 0.015), 0.10, rand(-0.015, 0.015))),
                new Vector3(rand(-0.03, 0.03), rand(0.14, 0.24), rand(-0.03, 0.03)),
                hex,
                rand(0.65, 1.15),
                rand(0.7, 1.1),
                0.08
              );
            }
          }

          updateBottleSlosh(b, dt);
        }

        // ---- Check level completion ----
        if (!activePour && isLevelSolved(bottles.map(b => b.units))) {
          phase = 'celebrating';
          celebT = 0;
          toastDone = false;
          popDone = false;
          this.state.level = currentLevel + 1;
        }
      },
      dispose() {
        clearBottles();
        shelf.dispose();
        audio.dispose();
        for (const p of particles) {
          fxGroup.remove(p.mesh);
          p.mat.dispose();
        }
        particles.length = 0;
        streamMesh.geometry.dispose();
        streamMat.dispose();
        geos.glassGeo.dispose();
        geos.liquidGeo.dispose();
        geos.corkGeo.dispose();
        grabGeo.dispose();
        grabMat.dispose();
        haloGeo.dispose();
        corkMat.dispose();
        pGeo.dispose();
        stageEntity.dispose({ disposeResources: false });
      },
    };
  },
};
