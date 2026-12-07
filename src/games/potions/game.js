// Potion Pour v3 — Bare-hand Quest 3 AR apothecary pouring game (IWSDK 1.2.0).
// - Wall-integrated backdrop mounted directly on PlayWall's PW x PH wall surface
//   (unfolds & expands to any wall size) + unclipped 3D room shelf & bottles.
// - Eye-height adaptive shelf placement via PlayWall's `head` pose + 360° etched
//   graduation rings so fluid levels are 100% consistent and readable from any angle.
// - True optical Beer-Lambert translucent water/elixir (strict 5-pass render order,
//   stereo 3D parallax bubbles, matched-wave water meniscus, IWSDK HDR IBL PBR glass
//   with zero transmission pass).
// - Decoupled invisible IWSDK OneHandGrabbable tall capsule proxies, smart release
//   grace, smart lip assist + spout aiming, zero-allocation pour stream, pooled
//   instanced particles, reactive PointLight, and reliable cork-pop on every bottle.
import {
  Group, Mesh, CapsuleGeometry, SphereGeometry, RingGeometry, InstancedMesh,
  MeshStandardMaterial, MeshBasicMaterial, Sprite, SpriteMaterial, PointLight,
  OneHandGrabbable, Grabbed, Hovered, GrabSystem,
  Vector3, Quaternion, Matrix4, Color, DoubleSide, AdditiveBlending, DynamicDrawUsage,
} from '@iwsdk/core';
import { clamp01, easeOutBack, rand, textures } from '../kit.js';
import {
  CAPACITY, POTION_COLORS, isBottleComplete, isLevelSolved,
  canPour, topRunLength, generateLevel,
} from './levels.js';
import {
  BOTTLE_LOCAL_LIP_Y, BOTTLE_LIP_RADIUS, LIQUID_CENTER_Y, LIQUID_HALF_H, LIQUID_RADIUS,
  createBottleGeometries, createLiquidMaterials, createMeniscusMaterial,
  createGlassBackMaterial, createGlassFrontMaterial, createReusablePourStream,
} from './liquid-shader.js';
import { createPotionAudio } from './audio.js';
import { createApothecaryShelf } from './shelf.js';

const RELEASE_GRACE_TRACKING = 0.20;  // 200 ms grace against Quest hand-tracking flicker
const RELEASE_GRACE_OPEN     = 0.065; // snappy 65 ms release on clean open-hand drop
const ASSIST_RADIUS          = 0.165; // 16.5 cm smart lip assist zone
const POUR_START_DEG         = 30;    // tilt >= 30 deg starts pouring
const POUR_STOP_DEG          = 18;    // tilt <= 18 deg stops pouring
const SPILL_DEG              = 65;    // open-air playful spill > 65 deg
const POUR_RATE              = 1.45;  // units per second

const UP = new Vector3(0, 1, 0);

// Zero-allocation instanced particle pool (droplets, bubbles, sparkles).
function createParticlePool(parent, maxCount = 110) {
  const geo = new SphereGeometry(0.0065, 8, 6);
  const mat = new MeshBasicMaterial({ color: 0xffffff });
  const mesh = new InstancedMesh(geo, mat, maxCount);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;

  const data = new Float32Array(maxCount * 9);
  const gravs = new Float32Array(maxCount);
  const m = new Matrix4();
  const zero = new Matrix4().makeScale(0, 0, 0);
  const col = new Color();
  for (let i = 0; i < maxCount; i++) {
    mesh.setMatrixAt(i, zero);
    mesh.setColorAt(i, col.setHex(0xffffff));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);

  let cursor = 0;
  let activeCount = 0;

  return {
    spawn(pos, vel, colorHex, size = 1.0, life = 0.7, grav = -0.35) {
      const i = cursor;
      cursor = (cursor + 1) % maxCount;
      const o = i * 9;
      data[o]     = pos.x;
      data[o + 1] = pos.y;
      data[o + 2] = pos.z;
      data[o + 3] = vel.x;
      data[o + 4] = vel.y;
      data[o + 5] = vel.z;
      data[o + 6] = life;
      data[o + 7] = life;
      data[o + 8] = size;
      gravs[i] = grav;
      mesh.setColorAt(i, col.setHex(colorHex));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      activeCount = maxCount;
    },
    update(dt) {
      if (!activeCount) return;
      let alive = 0;
      for (let i = 0; i < maxCount; i++) {
        const o = i * 9;
        let life = data[o + 6];
        if (life <= 0) continue;
        life -= dt;
        data[o + 6] = life;
        if (life <= 0) {
          mesh.setMatrixAt(i, zero);
          continue;
        }
        alive++;
        data[o + 4] += gravs[i] * dt;
        data[o]     += data[o + 3] * dt;
        data[o + 1] += data[o + 4] * dt;
        data[o + 2] += data[o + 5] * dt;
        const k = life / data[o + 7];
        const s = Math.max(0.001, data[o + 8] * (0.25 + 0.75 * k));
        m.makeScale(s, s, s);
        m.setPosition(data[o], data[o + 1], data[o + 2]);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (!alive) activeCount = 0;
    },
    dispose() {
      parent.remove(mesh);
      geo.dispose();
      mat.dispose();
      mesh.dispose();
    },
  };
}

export default {
  create({ PW, PH, group, world, head = null }) {
    // ---- Synced unclipped room stage (`stageRoot`) matching PlayWall's wall frame ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const toWall = toWorld.clone().invert();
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
      toWall.copy(toWorld).invert();
      toWorld.decompose(stagePos, stageQuat, stageScale);
      stageRoot.position.copy(stagePos);
      stageRoot.quaternion.copy(stageQuat);
    }

    const _headTmp = new Vector3();
    function getEyeY() {
      if (!head) return 0.06;
      head.getWorldPosition(_headTmp).applyMatrix4(toWall);
      return Number.isFinite(_headTmp.y) ? _headTmp.y : 0.06;
    }

    const grabSystem = world.getSystem?.(GrabSystem) ?? null;
    const audio = createPotionAudio();
    const geos = createBottleGeometries();

    const grabGeo = new CapsuleGeometry(0.064, 0.145, 8, 12);
    const grabMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const haloGeo = new RingGeometry(0.025, 0.036, 28);
    const collarMat = new MeshStandardMaterial({ color: 0xd8a654, roughness: 0.30, metalness: 0.82 });
    const corkMat = new MeshStandardMaterial({ color: 0xc28346, roughness: 0.68, metalness: 0.06 });

    // Pooled instanced droplets & sparkles
    const pool = createParticlePool(stageRoot, 110);

    function burstSparkles(pos, colorHex, count = 20, speed = 0.44) {
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const v = new Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi) * 0.65 + 0.35,
          Math.sin(phi) * Math.sin(theta)
        ).multiplyScalar(rand(speed * 0.35, speed));
        pool.spawn(pos, v, i % 3 === 0 ? 0xfff6d6 : colorHex, rand(0.8, 1.55), rand(0.45, 0.85), -0.35);
      }
    }

    // Dynamic reactive colored PointLight bouncing live elixir light onto the cabinet & glass
    const potionLight = new PointLight(0x00e5ff, 0, 0.95, 2.0);
    stageRoot.add(potionLight);

    // Zero-allocation parabolic pour stream
    const stream = createReusablePourStream();
    const streamMesh = new Mesh(stream.geo, stream.mat);
    streamMesh.visible = false;
    streamMesh.frustumCulled = false;
    streamMesh.renderOrder = 6;
    stageRoot.add(streamMesh);
    let streamAlpha = 0;

    // ---- Game State ----
    let currentLevel = 1;
    let bottles = [];
    let heldBottle = null;
    let releaseGrace = 0;
    let activePour = null;
    let undoStack = [];
    let phase = 'play';
    let celebT = 0;
    let toastDone = false;
    let popDone = false;
    let spillAccum = 0;
    let lastAssistTarget = null;
    let timeTotal = 0;
    let demoHold = false;

    // ---- Wall-integrated Apothecary Alcove (`group`) + 3D Shelf & Buttons (`stageRoot`) ----
    const shelf = createApothecaryShelf({
      world,
      wallGroup: group,
      stageEntity,
      pw: PW,
      ph: PH,
      onUndo: () => { audio.buttonClick(); doUndo(); },
      onReset: () => { audio.buttonClick(); loadLevel(currentLevel); },
    });
    stageRoot.add(shelf.group);

    // Scratch math objects
    const _v1 = new Vector3();
    const _v2 = new Vector3();
    const _v3 = new Vector3();
    const _pMid = new Vector3();
    const _lipDir = new Vector3();
    const _tiltUp = new Vector3();
    const _q1 = new Quaternion();
    const _q2 = new Quaternion();
    const _qAim = new Quaternion();
    const _targetPos = new Vector3();
    const _targetQuat = new Quaternion();

    function createBottle(index, slot, units) {
      const root = new Group();
      root.position.set(slot.x, slot.y, slot.z);
      root.rotation.set(0, slot.yaw, 0);
      root.scale.setScalar(slot.scale);
      stageRoot.add(root);

      const visual = new Group();
      root.add(visual);

      // Strict 5-pass optical glass + translucent water render order:
      // 1. Outer glass back inner wall
      const glassBackMat = createGlassBackMaterial();
      const glassBackMesh = new Mesh(geos.glassGeo, glassBackMat);
      glassBackMesh.renderOrder = 1;
      visual.add(glassBackMesh);

      // 2. Liquid back wall (Beer-Lambert optical depth + far stereo bubbles)
      const liq = createLiquidMaterials();
      const liqBackMesh = new Mesh(geos.liquidGeo, liq.backMat);
      liqBackMesh.renderOrder = 2;
      visual.add(liqBackMesh);

      // 3. True 3D Meniscus water surface (matched wave sign, wet specular + capillary rim)
      const meniscusMat = createMeniscusMaterial();
      const meniscusMesh = new Mesh(geos.meniscusGeo, meniscusMat);
      meniscusMesh.renderOrder = 3;
      meniscusMesh.visible = false;
      visual.add(meniscusMesh);

      // 4. Liquid front wall (Beer-Lambert translucent jewel body + near stereo bubbles)
      const liqFrontMesh = new Mesh(geos.liquidGeo, liq.frontMat);
      liqFrontMesh.renderOrder = 4;
      visual.add(liqFrontMesh);

      // 5. Outer glass front wall (IWSDK HDR IBL PBR MeshPhysicalMaterial + 360° graduation rings)
      const glassFrontMat = createGlassFrontMaterial();
      const glassFrontMesh = new Mesh(geos.glassGeo, glassFrontMat);
      glassFrontMesh.renderOrder = 5;
      visual.add(glassFrontMesh);

      // Sculpted brass neck collar
      const collar = new Mesh(geos.collarGeo, collarMat);
      collar.position.set(0, 0.100, 0);
      visual.add(collar);

      // Subtle potion glow halo sprite behind the tube
      const glowMat = new SpriteMaterial({
        map: textures().glow,
        color: 0x00e5ff,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const aura = new Sprite(glowMat);
      aura.scale.set(0.18, 0.24, 1);
      aura.position.set(0, -0.01, -0.048);
      visual.add(aura);

      // Target lip glowing halo ring
      const haloMat = new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
      });
      const halo = new Mesh(haloGeo, haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(0, BOTTLE_LOCAL_LIP_Y + 0.003, 0);
      visual.add(halo);

      // Chunky beveled cork stopper (hidden until bottle completes 4 matching units)
      const cork = new Mesh(geos.corkGeo, corkMat);
      cork.position.set(0, BOTTLE_LOCAL_LIP_Y - 0.004, 0);
      cork.scale.setScalar(0.01);
      cork.visible = false;
      visual.add(cork);

      // Decoupled invisible IWSDK OneHandGrabbable tall capsule proxy
      const proxy = new Mesh(grabGeo, grabMat);
      proxy.position.set(slot.x, slot.y, slot.z);
      proxy.rotation.set(0, slot.yaw, 0);
      const proxyEntity = world.createTransformEntity(proxy, { parent: stageEntity })
        .addComponent(OneHandGrabbable, { translate: true, rotate: true });

      const homePos = new Vector3(slot.x, slot.y, slot.z);
      const homeQuat = new Quaternion().setFromEuler(root.rotation);

      const b = {
        index,
        root,
        visual,
        proxy,
        proxyEntity,
        liq,
        meniscusMat,
        meniscusMesh,
        glassBackMat,
        glassFrontMat,
        glowMat,
        haloMat,
        cork,
        scale: slot.scale,
        units: units.slice(),
        homePos,
        homeQuat,
        state: 'shelf',
        grabbable: true,
        hover: 0,
        targetGlow: 0,
        wobbleX: 0,
        wobbleZ: 0,
        wobbleVx: 0,
        wobbleVz: 0,
        prevPos: homePos.clone(),
        vel: new Vector3(),
        bounceY: 0,
        bounceVel: 0,
        ripple: 0,
        corkPop: 0,
        bubbleTimer: rand(0.25, 0.85),
        floatPos: new Vector3(),
        floatIdx: 0,
        visualFillOverride: null,
      };

      syncBottleColors(b);
      return b;
    }

    function syncBottleColors(b, overrideUnits = null) {
      const u = overrideUnits ?? b.units;
      const cols = b.liq.uniforms.uColors.value;
      const diffs = b.liq.uniforms.uColorDiffs.value;
      for (let i = 0; i < CAPACITY; i++) {
        const cIdx = i < u.length ? u[i] : (u.length > 0 ? u[u.length - 1] : 0);
        cols[i].setHex(POTION_COLORS[cIdx % POTION_COLORS.length].hex);
      }
      for (let i = 0; i < 3; i++) {
        diffs[i] = (i + 1 < u.length && u[i] !== u[i + 1]) ? 1.0 : 0.0;
      }

      const gU = b.glassFrontMat.userData.glassUniforms;
      if (u.length > 0) {
        const topHex = POTION_COLORS[u[u.length - 1] % POTION_COLORS.length].hex;
        b.meniscusMat.uniforms.uTopColor.value.setHex(topHex);
        b.glassBackMat.uniforms.uTint.value.setHex(topHex);
        gU.uTint.value.setHex(topHex);
        b.glowMat.color.setHex(topHex);
      } else {
        b.glassBackMat.uniforms.uTint.value.setHex(0x99dcff);
        gU.uTint.value.setHex(0x99dcff);
      }
    }

    function setGrabbable(b, allow) {
      if (b.grabbable === allow) return;
      b.grabbable = allow;
      if (allow) {
        if (!b.proxyEntity.hasComponent(OneHandGrabbable)) {
          b.proxyEntity.addComponent(OneHandGrabbable, { translate: true, rotate: true });
        }
      } else {
        if (b.proxyEntity.hasComponent(Grabbed)) grabSystem?.forceRelease(b.proxyEntity);
        if (b.proxyEntity.hasComponent(OneHandGrabbable)) {
          b.proxyEntity.removeComponent(OneHandGrabbable);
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
        if (b.proxyEntity.hasComponent(Grabbed)) grabSystem?.forceRelease(b.proxyEntity);
        b.proxyEntity.dispose({ disposeResources: false });
        stageRoot.remove(b.root);
        b.liq.backMat.dispose();
        b.liq.frontMat.dispose();
        b.meniscusMat.dispose();
        b.glassBackMat.dispose();
        b.glassFrontMat.dispose();
        b.glowMat.dispose();
        b.haloMat.dispose();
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
      demoHold = false;

      const data = generateLevel(lv);
      const slots = shelf.setLayout(data.bottles.length, PW, PH, getEyeY());
      shelf.setLevel(lv);
      bottles = data.bottles.map((units, i) => createBottle(i, slots[i], units));
    }

    function assignFloatSpot(b) {
      const floatingCount = bottles.filter(x => x.state === 'floating').length;
      b.floatIdx = floatingCount;
      const side = floatingCount % 2 === 0 ? -1 : 1;
      const tier = Math.floor(floatingCount / 2);
      const edgeX = Math.max(0.46, shelf.cabW * 0.5 + 0.14);
      b.floatPos.set(
        side * (edgeX + (tier % 2) * 0.08),
        -0.06 + tier * 0.16,
        0.24 + (tier % 2) * 0.08
      );
    }

    function animateCorkPop(b, dt) {
      if (!b.cork.visible) return;
      b.corkPop = Math.min(1, b.corkPop + dt * 4.5);
      const cs = easeOutBack(b.corkPop);
      b.cork.scale.setScalar(Math.max(0.01, cs));
      b.cork.position.y = BOTTLE_LOCAL_LIP_Y - 0.004 + (1 - cs) * 0.042;
    }

    function completeBottle(b) {
      if (b.state === 'floating' || b.state === 'burst') return;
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
      b.proxy.position.set(0, -100, 0);
      b.state = 'floating';
      b.cork.visible = true;
      b.cork.scale.setScalar(0.01);
      b.corkPop = 0;
      assignFloatSpot(b);

      const colorIdx = b.units[0] ?? 0;
      const hex = POTION_COLORS[colorIdx % POTION_COLORS.length].hex;
      burstSparkles(b.root.position.clone().add(new Vector3(0, 0.11, 0)), hex, 26, 0.48);
      audio.corkAndChord(colorIdx);
    }

    function doUndo() {
      if (phase !== 'play' || activePour || undoStack.length === 0) return;
      const move = undoStack.pop();
      const src = bottles[move.from];
      const dst = bottles[move.to];
      if (!src || !dst) return;

      if (dst.state === 'floating') {
        dst.cork.visible = false;
        dst.cork.scale.setScalar(0.01);
        dst.corkPop = 0;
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

    function getLipPos(b, out = new Vector3()) {
      const s = b.scale;
      _q1.copy(b.root.quaternion).invert();
      _lipDir.set(0, -1, 0).applyQuaternion(_q1);
      _lipDir.y = 0;
      const lenSq = _lipDir.lengthSq();
      let rx = 0, rz = 0;
      if (lenSq > 1e-4) {
        const inv = (BOTTLE_LIP_RADIUS * s) / Math.sqrt(lenSq);
        rx = _lipDir.x * inv;
        rz = _lipDir.z * inv;
      }
      out.set(rx, BOTTLE_LOCAL_LIP_Y * s, rz).applyQuaternion(b.root.quaternion).add(b.root.position);
      return out;
    }

    function updateBottleSlosh(b, dt) {
      const safeDt = Math.max(0.004, dt);
      _v1.copy(b.root.position).sub(b.prevPos).divideScalar(safeDt);
      _v2.copy(_v1).sub(b.vel).divideScalar(safeDt);
      b.vel.copy(_v1);
      b.prevPos.copy(b.root.position);

      const speed = b.vel.length();
      if (b.state === 'held' && speed > 0.72 && b.units.length > 0) {
        audio.slosh(clamp01((speed - 0.72) / 1.5), timeTotal);
      }

      // Damped spring oscillator
      const stiffness = 32.0;
      const damping = 4.4;
      const gain = 0.038;
      const ax = Math.max(-12, Math.min(12, _v2.x));
      const az = Math.max(-12, Math.min(12, _v2.z));

      b.wobbleVx += (-stiffness * b.wobbleX - damping * b.wobbleVx - ax * gain) * dt;
      b.wobbleVz += (-stiffness * b.wobbleZ - damping * b.wobbleVz - az * gain) * dt;
      b.wobbleX = Math.max(-0.55, Math.min(0.55, b.wobbleX + b.wobbleVx * dt));
      b.wobbleZ = Math.max(-0.55, Math.min(0.55, b.wobbleZ + b.wobbleVz * dt));

      // Gravity + slosh-tilted axis in bottle local space
      _tiltUp.set(b.wobbleX, 1.0, b.wobbleZ).normalize();
      _q1.copy(b.root.quaternion).invert();
      _tiltUp.applyQuaternion(_q1).normalize();

      const fill = b.visualFillOverride !== null ? b.visualFillOverride : b.units.length / CAPACITY;
      const spanHalf = Math.abs(_tiltUp.y) * LIQUID_HALF_H + Math.hypot(_tiltUp.x, _tiltUp.z) * LIQUID_RADIUS * 0.92;
      const hMin = -spanHalf;
      const hMax =  spanHalf;
      // Keep hCut safely inside cavity range so the top meniscus NEVER clips out!
      const hCut = Math.max(hMin + 0.002, Math.min(hMax - 0.0005, hMin + fill * (hMax - hMin)));
      const sloshMag = Math.hypot(b.wobbleX, b.wobbleZ) + Math.hypot(b.wobbleVx, b.wobbleVz) * 0.12;
      const waveAmp = 0.0007 + Math.min(0.0048, sloshMag * 0.0062);

      if (b.ripple > 0) {
        b.ripple = Math.min(1, b.ripple + dt * 2.1);
        if (b.ripple >= 1) b.ripple = 0;
      }

      // Shared liquid uniforms update BOTH BackSide & FrontSide liquid passes!
      const u = b.liq.uniforms;
      u.uLocalUp.value.copy(_tiltUp);
      u.uHMin.value = hMin;
      u.uHMax.value = hMax;
      u.uFill.value = fill;
      u.uTime.value = timeTotal;
      u.uWaveAmp.value = waveAmp;
      u.uRipple.value = b.ripple;

      // Update true 3D Meniscus Disc (welded with identical wave sign!)
      b.meniscusMesh.visible = fill > 0.005;
      if (b.meniscusMesh.visible) {
        b.meniscusMesh.position.set(
          _tiltUp.x * hCut,
          LIQUID_CENTER_Y + _tiltUp.y * hCut,
          _tiltUp.z * hCut
        );
        b.meniscusMesh.quaternion.setFromUnitVectors(UP, _tiltUp);
        b.meniscusMesh.updateMatrix();
        b.meniscusMat.uniforms.uMeniscusMatrix.value.copy(b.meniscusMesh.matrix);
        b.meniscusMat.uniforms.uTime.value = timeTotal;
        b.meniscusMat.uniforms.uWaveAmp.value = waveAmp;
        b.meniscusMat.uniforms.uRipple.value = b.ripple;
      }

      // Glass PBR + aura glow uniforms
      b.glassBackMat.uniforms.uFill.value = fill;
      const gU = b.glassFrontMat.userData.glassUniforms;
      gU.uHover.value = b.hover;
      gU.uTargetGlow.value = b.targetGlow;
      gU.uFill.value = fill;

      const targetAura = fill > 0.02 ? (0.14 + 0.12 * fill + 0.10 * b.hover + 0.14 * b.targetGlow) : 0;
      b.glowMat.opacity += (targetAura - b.glowMat.opacity) * Math.min(1, dt * 10);

      b.bounceVel += (-180 * b.bounceY - 14 * b.bounceVel) * dt;
      b.bounceY += b.bounceVel * dt;
      const hoverLift = b.state === 'shelf' ? b.hover * 0.007 : 0;
      b.visual.position.set(0, b.bounceY + hoverLift, 0);
    }

    function updatePourStream(src, dst, colorHex, active, dt) {
      streamAlpha += ((active ? 1 : 0) - streamAlpha) * Math.min(1, dt * 15);
      if (streamAlpha < 0.02 || !src || !dst) {
        streamMesh.visible = false;
        return;
      }
      streamMesh.visible = true;
      const pStart = getLipPos(src, _v2);
      const dstFill = dst.visualFillOverride !== null ? dst.visualFillOverride : dst.units.length / CAPACITY;
      const surfY = (LIQUID_CENTER_Y - LIQUID_HALF_H + dstFill * (LIQUID_HALF_H * 2)) * dst.scale;
      const pEnd = _v3.set(0, surfY, 0).applyQuaternion(dst.root.quaternion).add(dst.root.position);
      _pMid.set(
        (pStart.x + pEnd.x) * 0.5,
        Math.max(pStart.y, pEnd.y) * 0.68 + pEnd.y * 0.32 + 0.018,
        (pStart.z + pEnd.z) * 0.5
      );

      const rStart = 0.0062 * (0.45 + 0.55 * streamAlpha);
      const rEnd   = 0.0044 * (0.45 + 0.55 * streamAlpha);
      stream.updateCurve(pStart, _pMid, pEnd, rStart, rEnd);
      stream.mat.uniforms.uColor.value.setHex(colorHex);
      stream.mat.uniforms.uTime.value = timeTotal;
      stream.mat.uniforms.uAlpha.value = streamAlpha;

      if (active) {
        if (dst.ripple === 0) dst.ripple = 0.01;
        dst.bounceVel = Math.min(dst.bounceVel, -0.022);
        if (Math.random() < dt * 20) {
          pool.spawn(
            pEnd,
            new Vector3(rand(-0.18, 0.18), rand(0.18, 0.34), rand(-0.18, 0.18)),
            colorHex,
            rand(0.55, 0.95),
            0.34,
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

      // Guarantee ANY bottle that reached 4 matching units gets its cork & floats off!
      for (const b of bottles) {
        if (b.state !== 'floating' && b.state !== 'burst' && isBottleComplete(b.units)) {
          completeBottle(b);
        }
      }
    }

    // Load Level 1 immediately
    loadLevel(1);

    if (import.meta.env.DEV) {
      window.__potions = {
        get state() {
          return {
            level: currentLevel,
            phase,
            held: heldBottle?.index ?? null,
            pouring: !!activePour,
            bottles: bottles.map(b => ({
              index: b.index,
              state: b.state,
              units: b.units.slice(),
              corkVisible: b.cork.visible,
              corkScale: +b.cork.scale.x.toFixed(2),
              pos: b.root.position.toArray(),
            })),
          };
        },
        loadLevel,
        demoPour(srcIdx = 0, dstIdx = 2, tiltDeg = 46) {
          const src = bottles[srcIdx], dst = bottles[dstIdx];
          if (!src || !dst) return false;
          demoHold = true;
          heldBottle = src;
          src.state = 'held';
          const sideSign = src.homePos.x >= dst.homePos.x ? 1 : -1;
          const dstLipY = dst.root.position.y + BOTTLE_LOCAL_LIP_Y * dst.scale;
          src.proxy.position.set(dst.root.position.x + sideSign * 0.12, dstLipY + 0.04, dst.root.position.z + 0.02);
          src.proxy.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), sideSign * (tiltDeg * Math.PI) / 180);
          return true;
        },
        releaseDemo() {
          demoHold = false;
          if (activePour) finishActivePour(true);
          if (heldBottle) { heldBottle.state = 'returning'; heldBottle = null; }
        },
        // Dev helper: solve Level 1 cleanly to verify ALL completed bottles get their corks!
        demoSolve() {
          if (bottles.length < 3) return false;
          bottles[0].units = [0, 0, 0, 0];
          bottles[1].units = [1, 1, 1, 1];
          bottles[2].units = [];
          syncBottleColors(bottles[0]);
          syncBottleColors(bottles[1]);
          syncBottleColors(bottles[2]);
          completeBottle(bottles[0]);
          completeBottle(bottles[1]);
          return true;
        },
      };
    }

    return {
      state: { level: 1 },
      update(dt, t, touches, hands = []) {
        timeTotal = t;
        syncFrame();
        shelf.update(dt, t, touches);
        pool.update(dt);

        // ---- Celebratory Toast & Level Advance (ALL corks animate cleanly!) ----
        if (phase === 'celebrating') {
          celebT += dt;
          potionLight.intensity += (0 - potionLight.intensity) * Math.min(1, dt * 6);
          const floaters = bottles.filter(b => b.state === 'floating' || b.state === 'burst');
          const centerZ = 0.44;
          const centerY = 0.05;

          // Always finish cork-pop animation on EVERY floating bottle (fixes missing last-bottle cork!)
          for (const b of floaters) {
            if (b.state === 'floating') animateCorkPop(b, dt);
          }

          if (celebT < 0.50) {
            // Brief beat so the final bottle's cork pops cleanly before gathering to toast
            for (const b of floaters) updateBottleSlosh(b, dt);
          } else if (celebT < 2.15) {
            const gT = celebT - 0.50;
            const gather = clamp01(gT / 0.85);
            const clinkBump = gT > 0.90 ? Math.sin(Math.min(1, (gT - 0.90) / 0.35) * Math.PI) * 0.038 : 0;
            floaters.forEach((b, idx) => {
              const ang = (idx / Math.max(1, floaters.length)) * Math.PI * 2;
              const rad = Math.max(0.055, 0.14 * (1 - gather * 0.45) - clinkBump);
              const tx = Math.cos(ang) * rad;
              const ty = centerY + Math.sin(ang) * rad * 0.30 + Math.sin(t * 3 + idx) * 0.012;
              const tz = centerZ + Math.sin(ang) * rad * 0.40;
              b.root.position.lerp(_v1.set(tx, ty, tz), Math.min(1, dt * 6));
              b.root.quaternion.slerp(_q2.identity(), Math.min(1, dt * 6));
              updateBottleSlosh(b, dt);
            });
            if (!toastDone && gT >= 1.00) {
              toastDone = true;
              audio.toastClink();
              burstSparkles(new Vector3(0, centerY + 0.08, centerZ), 0xffd166, 32, 0.55);
            }
          } else if (!popDone) {
            popDone = true;
            floaters.forEach((b, idx) => {
              b.state = 'burst';
              b.root.visible = false;
              const hex = POTION_COLORS[(b.units[0] ?? 0) % POTION_COLORS.length].hex;
              burstSparkles(b.root.position.clone(), hex, 26, 0.52);
              audio.bubblePop(0.9 + idx * 0.12);
            });
          } else if (celebT >= 2.85) {
            loadLevel(currentLevel + 1);
          }
          return;
        }

        // ---- Grabbing, Single-Bottle Lockout & Smart Grace Buffer ----
        if (!heldBottle) {
          for (const b of bottles) {
            if (b.grabbable && b.proxyEntity.hasComponent(Grabbed)) {
              heldBottle = b;
              b.state = 'held';
              releaseGrace = 0;
              audio.clink(1.12, 0.065);
              for (const other of bottles) {
                if (other !== b) setGrabbable(other, false);
              }
              break;
            }
          }
        } else {
          if (demoHold || heldBottle.proxyEntity.hasComponent(Grabbed)) {
            releaseGrace = 0;
          } else {
            let cleanOpenRelease = false;
            for (const h of hands) {
              if (h.hand && h.shape && h.shape.curl < 0.28 && !h.active) {
                const d = Math.hypot(h.x - heldBottle.root.position.x, h.y - heldBottle.root.position.y, h.z - heldBottle.root.position.z);
                if (d < 0.28) { cleanOpenRelease = true; break; }
              }
            }
            const graceLimit = cleanOpenRelease ? RELEASE_GRACE_OPEN : RELEASE_GRACE_TRACKING;
            releaseGrace += dt;
            if (releaseGrace >= graceLimit) {
              if (activePour) finishActivePour(true);
              heldBottle.state = 'returning';
              heldBottle = null;
              releaseGrace = 0;
              audio.clink(0.94, 0.05);
              for (const other of bottles) {
                if (other.state !== 'floating' && other.state !== 'burst') {
                  setGrabbable(other, true);
                }
              }
            }
          }
        }

        // ---- Hover Feedback & Slot Coaster Colors ----
        for (const b of bottles) {
          const isHovered = !heldBottle && b.grabbable && (
            b.proxyEntity.hasComponent(Hovered) ||
            hands.some(h => Math.hypot(h.x - b.root.position.x, h.y - b.root.position.y, h.z - b.root.position.z) < 0.14) ||
            touches.some(p => Math.hypot(p.x - b.root.position.x, p.y - b.root.position.y, (p.d + 0.018) - b.root.position.z) < 0.13)
          );
          b.hover += ((isHovered ? 1 : 0) - b.hover) * Math.min(1, dt * 12);
          b.targetGlow += (0 - b.targetGlow) * Math.min(1, dt * 12);
          b.haloMat.opacity += (0 - b.haloMat.opacity) * Math.min(1, dt * 12);

          const baseHex = b.units.length > 0 ? POTION_COLORS[b.units[b.units.length - 1] % POTION_COLORS.length].hex : 0xd8a654;
          shelf.setSlotState(b.index, {
            colorHex: baseHex,
            highlight: b.hover * 0.7,
            occupied: b.state === 'shelf',
          });
        }

        // ---- Smart Lip Assist, Spout Aiming, Tilt Hysteresis & Pouring ----
        let streamTarget = null;
        let streamActive = false;
        let streamColor = 0x00e5ff;
        let wantLightIntensity = 0;

        if (heldBottle) {
          const src = heldBottle;
          const rawPos = src.proxy.position;
          const rawQuat = src.proxy.quaternion;

          const localUpWorld = _v1.set(0, 1, 0).applyQuaternion(rawQuat);
          const tiltDeg = Math.acos(Math.max(-1, Math.min(1, localUpWorld.y))) * (180 / Math.PI);
          const rawLip = _v2.set(0, BOTTLE_LOCAL_LIP_Y * src.scale, 0).applyQuaternion(rawQuat).add(rawPos);

          let assistTarget = null;
          let bestDist = ASSIST_RADIUS;
          if (src.units.length > 0) {
            for (const dst of bottles) {
              if (dst === src || dst.state !== 'shelf') continue;
              if (!canPour(src.units, dst.units)) continue;
              const dstLip = _v3.set(0, BOTTLE_LOCAL_LIP_Y * dst.scale, 0).add(dst.root.position);
              const d = rawLip.distanceTo(dstLip);
              if (d < bestDist) {
                bestDist = d;
                assistTarget = dst;
              }
            }
          }

          _targetPos.copy(rawPos);
          _targetQuat.copy(rawQuat);

          if (assistTarget) {
            if (lastAssistTarget !== assistTarget) {
              audio.assistSnap();
              lastAssistTarget = assistTarget;
            }
            const topHex = POTION_COLORS[src.units[src.units.length - 1] % POTION_COLORS.length].hex;
            assistTarget.targetGlow = 1.0;
            assistTarget.haloMat.color.setHex(topHex);
            assistTarget.haloMat.opacity += (0.92 - assistTarget.haloMat.opacity) * Math.min(1, dt * 15);
            shelf.setSlotState(assistTarget.index, { colorHex: topHex, highlight: 1.0, occupied: true });

            const dstLip = _v3.set(0, BOTTLE_LOCAL_LIP_Y * assistTarget.scale, 0).add(assistTarget.root.position);
            const sideSign = rawPos.x >= dstLip.x ? 1 : -1;
            const idealLipX = dstLip.x + sideSign * 0.045;
            const idealLipY = dstLip.y + 0.056;
            const idealLipZ = dstLip.z + 0.036;

            const lipOffset = _v2.sub(rawPos);
            _targetPos.set(
              rawPos.x + (idealLipX - (rawPos.x + lipOffset.x)) * 0.58,
              rawPos.y + (idealLipY - (rawPos.y + lipOffset.y)) * 0.58,
              rawPos.z + (idealLipZ - (rawPos.z + lipOffset.z)) * 0.58
            );

            if (tiltDeg > 16) {
              const aimAngle = Math.min(1.15, (tiltDeg * Math.PI) / 180);
              const desiredUp = new Vector3(-sideSign * Math.sin(aimAngle), Math.cos(aimAngle), 0).normalize();
              _qAim.setFromUnitVectors(UP, desiredUp);
              _targetQuat.slerp(_qAim, 0.32);
            }

            potionLight.color.setHex(topHex);
            potionLight.position.set(dstLip.x, dstLip.y + 0.05, dstLip.z + 0.09);
            wantLightIntensity = 1.15;
          } else {
            lastAssistTarget = null;
            if (src.units.length > 0) {
              const topHex = POTION_COLORS[src.units[src.units.length - 1] % POTION_COLORS.length].hex;
              potionLight.color.setHex(topHex);
              potionLight.position.set(src.root.position.x, src.root.position.y, src.root.position.z + 0.10);
              wantLightIntensity = 0.55;
            }
          }

          const follow = 1 - Math.exp(-dt * 26);
          src.root.position.lerp(_targetPos, follow);
          src.root.quaternion.slerp(_targetQuat, follow);

          const effUp = _v1.set(0, 1, 0).applyQuaternion(src.root.quaternion);
          const effTiltDeg = Math.acos(Math.max(-1, Math.min(1, effUp.y))) * (180 / Math.PI);

          if (!activePour && assistTarget && effTiltDeg >= POUR_START_DEG) {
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
            const dstLip = _v3.set(0, BOTTLE_LOCAL_LIP_Y * p.dst.scale, 0).add(p.dst.root.position);
            const dist = getLipPos(p.src, _v2).distanceTo(dstLip);

            if (effTiltDeg <= POUR_STOP_DEG || dist > 0.25 || p.doneUnits >= p.maxUnits) {
              finishActivePour(effTiltDeg <= POUR_STOP_DEG || dist > 0.25);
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
                syncBottleColors(p.dst, [...p.dst.units, p.colorIdx]);

                streamTarget = p.dst;
                streamActive = true;
                streamColor = POTION_COLORS[p.colorIdx % POTION_COLORS.length].hex;
                wantLightIntensity = 1.65;
                audio.updatePour(true, p.dst.visualFillOverride);
              }
            }
          } else {
            audio.updatePour(false, 0);
            if (!assistTarget && effTiltDeg >= SPILL_DEG && src.units.length > 0) {
              spillAccum += dt;
              if (spillAccum >= 0.07) {
                spillAccum = 0;
                const spillColor = POTION_COLORS[src.units[src.units.length - 1] % POTION_COLORS.length].hex;
                const dropPos = getLipPos(src, _v2);
                pool.spawn(
                  dropPos,
                  new Vector3(rand(-0.09, 0.09), rand(-0.04, 0.03), rand(-0.09, 0.09)),
                  spillColor,
                  rand(1.0, 1.45),
                  0.68,
                  -1.25
                );
                if (Math.random() < 0.35) audio.bubblePop(rand(0.85, 1.25));
              }
            }
          }
        } else {
          audio.updatePour(false, 0);
        }

        potionLight.intensity += (wantLightIntensity - potionLight.intensity) * Math.min(1, dt * 10);

        if (streamTarget && heldBottle) {
          updatePourStream(heldBottle, streamTarget, streamColor, streamActive, dt);
        } else {
          updatePourStream(null, null, streamColor, false, dt);
        }

        // ---- Update all bottles ----
        for (const b of bottles) {
          if (b.state === 'returning') {
            b.root.position.lerp(b.homePos, Math.min(1, dt * 12));
            b.root.quaternion.slerp(b.homeQuat, Math.min(1, dt * 12));
            if (b.root.position.distanceTo(b.homePos) < 0.004 && b.root.quaternion.angleTo(b.homeQuat) < 0.02) {
              b.root.position.copy(b.homePos);
              b.root.quaternion.copy(b.homeQuat);
              b.state = 'shelf';
              b.bounceVel = -0.09;
            }
          } else if (b.state === 'floating') {
            animateCorkPop(b, dt);
            const bobY = Math.sin(t * 1.9 + b.floatIdx * 1.4) * 0.024;
            b.root.position.lerp(_v1.set(b.floatPos.x, b.floatPos.y + bobY, b.floatPos.z), Math.min(1, dt * 4.5));
            b.root.quaternion.slerp(_q2.setFromAxisAngle(UP, Math.sin(t * 0.7 + b.floatIdx) * 0.18), Math.min(1, dt * 4.5));

            b.bubbleTimer -= dt;
            if (b.bubbleTimer <= 0) {
              b.bubbleTimer = rand(0.4, 0.95);
              const hex = POTION_COLORS[(b.units[0] ?? 0) % POTION_COLORS.length].hex;
              pool.spawn(
                b.root.position.clone().add(new Vector3(rand(-0.018, 0.018), 0.145 * b.scale, rand(-0.018, 0.018))),
                new Vector3(rand(-0.03, 0.03), rand(0.14, 0.24), rand(-0.03, 0.03)),
                hex,
                rand(0.7, 1.25),
                rand(0.75, 1.15),
                0.09
              );
            }
          }

          if (b !== heldBottle && (b.state === 'shelf' || b.state === 'returning')) {
            b.proxy.position.copy(b.root.position);
            b.proxy.quaternion.copy(b.root.quaternion);
          }

          updateBottleSlosh(b, dt);
        }

        // ---- Check level completion ----
        if (!activePour && isLevelSolved(bottles.map(b => b.units))) {
          for (const b of bottles) {
            if (b.state !== 'floating' && b.state !== 'burst' && isBottleComplete(b.units)) {
              completeBottle(b);
            }
          }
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
        pool.dispose();
        stream.geo.dispose();
        stream.mat.dispose();
        geos.glassGeo.dispose();
        geos.liquidGeo.dispose();
        geos.meniscusGeo.dispose();
        geos.collarGeo.dispose();
        geos.corkGeo.dispose();
        grabGeo.dispose();
        grabMat.dispose();
        haloGeo.dispose();
        collarMat.dispose();
        corkMat.dispose();
        stageEntity.dispose({ disposeResources: false });
        if (import.meta.env.DEV) delete window.__potions;
      },
    };
  },
};
