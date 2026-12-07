// Potion Pour v4 — Bare-hand Quest 3 MR apothecary pouring game (IWSDK 1.2.0).
// v4 (2026-12-07): hold a bottle in each hand and pour in mid-air; tilt sets the
// pour speed; bottles stand on a stepped rack coming out of the wall; finished
// (corked) potions are thrown into the cauldron or smashed on the wall.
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
  Vector3, Quaternion, Matrix4, Euler, Color, DoubleSide, AdditiveBlending, DynamicDrawUsage,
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
import { POUR_START_DEG, pourRate, releaseVelocity, assistThrow, launchVelocity } from './layout.js';
import { createCauldron, createWallSplats } from './cauldron.js';

const RELEASE_GRACE_TRACKING = 0.20;  // 200 ms grace against Quest hand-tracking flicker
const RELEASE_GRACE_OPEN     = 0.065; // snappy 65 ms release on clean open-hand drop
const ASSIST_RADIUS          = 0.165; // 16.5 cm smart lip assist zone
const POUR_STOP_DEG          = 18;    // tilt <= 18 deg stops pouring
const SPILL_DEG              = 65;    // open-air playful spill > 65 deg (visual only, nothing is lost)
const UPRIGHT_DEG            = 50;    // a bottle held in the other hand must be this upright to be poured into
const THROW_MIN_SPEED        = 1.0;   // m/s: a finished potion released faster than this flies
const GRAVITY                = 7.0;   // m/s^2, a little floaty so kids can follow the flight
const AUTO_HOP_AFTER         = 9.0;   // s: finished potions nobody throws hop into the cauldron themselves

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
    // Up to two bottles can be held at once (one per hand): the SDK's GrabSystem
    // gives each hand its own grab pointer, so a child can hold the bottle being
    // filled in one hand and pour into it with the other.
    let currentLevel = 1;
    let bottles = [];
    let activePour = null;
    let undoStack = [];
    let phase = 'play';         // play -> finishing (throw the potions) -> celebrating -> next level
    let phaseT = 0;
    let hopT = 0;
    let lastAssistTarget = null;
    let timeTotal = 0;
    let brewed = 0;             // potions finished this session (shown on the cauldron)
    let buzzT = 0;
    const demoGrab = new Set(); // dev helper: bottles treated as held without a hand
    const heldBottles = () => bottles.filter(b => b.held);

    // ---- Wall-integrated Apothecary Alcove (`group`) + 3D Shelf & Buttons (`stageRoot`) ----
    const shelf = createApothecaryShelf({
      world,
      wallGroup: group,
      stageEntity,
      pw: PW,
      ph: PH,
      onUndo: () => { audio.buttonClick(); doUndo(); },
      onReset: () => {
        audio.buttonClick();
        for (const b of bottles) if (b.done && b.state !== 'gone') uncork(b);
        loadLevel(currentLevel);
      },
    });
    stageRoot.add(shelf.group);

    // Cauldron for finished potions + colour splats on the dark wall
    const cauldron = createCauldron(stageRoot, (p, v, hex, size, life, grav) => pool.spawn(p, v, hex, size, life, grav));
    const splats = createWallSplats(stageRoot);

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
    const _euler = new Euler();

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
        state: 'rack',          // rack | held | returning | flying | gone
        held: false,
        done: false,            // corked: four of one colour, ready to throw
        grabbable: true,
        releaseGrace: 0,
        releaseVel: null,
        hist: [],
        flyVel: new Vector3(),
        flyT: 0,
        spin: new Vector3(),
        spillAccum: 0,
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
      lastAssistTarget = null;
      demoGrab.clear();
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
      phaseT = 0;
      hopT = 0;
      undoStack = [];

      const data = generateLevel(lv);
      const layout = shelf.setLayout(data.bottles.length, PW, PH, getEyeY());
      shelf.setLevel(lv);
      cauldron.setPosition(layout.cauldron.x, layout.cauldron.y, layout.cauldron.z);
      cauldron.setBeckon(false);
      bottles = data.bottles.map((units, i) => createBottle(i, layout.slots[i], units));
    }

    function animateCorkPop(b, dt) {
      if (!b.cork.visible) return;
      b.corkPop = Math.min(1, b.corkPop + dt * 4.5);
      const cs = easeOutBack(b.corkPop);
      b.cork.scale.setScalar(Math.max(0.01, cs));
      b.cork.position.y = BOTTLE_LOCAL_LIP_Y - 0.004 + (1 - cs) * 0.042;
    }

    function potionHex(b) {
      return POTION_COLORS[(b.units[0] ?? 0) % POTION_COLORS.length].hex;
    }

    // Four of one colour: cork it. It stays where it is (shelf or hand) and can now be thrown.
    function completeBottle(b) {
      if (b.done) return;
      b.done = true;
      b.cork.visible = true;
      b.cork.scale.setScalar(0.01);
      b.corkPop = 0;
      brewed++;
      cauldron.setCount(brewed);
      const colorIdx = b.units[0] ?? 0;
      burstSparkles(b.root.position.clone().add(new Vector3(0, 0.11, 0)), potionHex(b), 26, 0.48);
      audio.corkAndChord(colorIdx);
    }

    function uncork(b) {
      if (!b.done) return;
      b.done = false;
      b.cork.visible = false;
      b.cork.scale.setScalar(0.01);
      b.corkPop = 0;
      brewed = Math.max(0, brewed - 1);
      cauldron.setCount(brewed);
    }

    function doUndo() {
      if (phase !== 'play' || activePour || undoStack.length === 0) return;
      const move = undoStack.pop();
      const src = bottles[move.from];
      const dst = bottles[move.to];
      if (!src || !dst || src.state === 'gone' || dst.state === 'gone' || src.state === 'flying' || dst.state === 'flying') {
        undoStack = [];
        return;
      }
      uncork(dst);
      uncork(src);
      for (let i = 0; i < move.count; i++) {
        if (dst.units.length > 0) src.units.push(dst.units.pop());
      }
      syncBottleColors(src);
      syncBottleColors(dst);
      dst.bounceVel = 0.08;
    }

    // ---- Throwing finished potions ----
    function launch(b, vel) {
      b.state = 'flying';
      b.held = false;
      b.flyT = 0;
      b.flyVel.copy(vel);
      b.spin.set(rand(-6, 6), rand(-3, 3), rand(-6, 6));
      setGrabbable(b, false);
      b.proxy.position.set(0, -100, 0);
      undoStack = []; // a thrown potion can't be un-poured
      audio.whoosh(Math.min(1, vel.length() / 4));
    }

    function launchToCauldron(b) {
      const m = cauldron.mouth(_v3);
      const T = 0.85;
      const v = launchVelocity(b.root.position, { x: m.x, y: m.y + 0.02, z: m.z }, T, GRAVITY);
      launch(b, _v1.set(v.x, v.y, v.z));
    }

    function removeBottle(b) {
      b.state = 'gone';
      b.root.visible = false;
      b.proxy.position.set(0, -100, 0);
      setGrabbable(b, false);
    }

    function landInCauldron(b) {
      const hex = potionHex(b);
      removeBottle(b);
      cauldron.splash(hex);
      audio.cauldronPlop();
    }

    function smashOnWall(b, x, y) {
      const hex = potionHex(b);
      removeBottle(b);
      splats.add(x, y, hex);
      burstSparkles(_v1.set(x, y, 0.03), hex, 30, 0.6);
      audio.splat();
    }

    function poof(b) {
      const hex = potionHex(b);
      burstSparkles(b.root.position.clone(), hex, 24, 0.5);
      removeBottle(b);
      audio.bubblePop(0.8);
    }

    function updateFlying(b, dt) {
      const p = b.root.position;
      const m = cauldron.mouth(_v3);
      const prevY = p.y;
      b.flyT += dt;
      // Friendly magnet: a potion coming down near the cauldron is pulled in.
      const hd = Math.hypot(m.x - p.x, m.z - p.z);
      if (b.flyVel.y < 0 && hd < 0.4 && p.y > m.y - 0.05) {
        const k = Math.min(1, dt * 5);
        b.flyVel.x += ((m.x - p.x) / Math.max(0.15, b.flyT + 0.25) - b.flyVel.x) * k * 0.5;
        b.flyVel.z += ((m.z - p.z) / Math.max(0.15, b.flyT + 0.25) - b.flyVel.z) * k * 0.5;
      }
      b.flyVel.y -= GRAVITY * dt;
      p.addScaledVector(b.flyVel, dt);
      _q1.setFromEuler(_euler.set(b.spin.x * dt, b.spin.y * dt, b.spin.z * dt));
      b.root.quaternion.multiply(_q1);

      if (prevY >= m.y - 0.02 && p.y < m.y - 0.02 && Math.hypot(m.x - p.x, m.z - p.z) < cauldron.radius + 0.05) {
        landInCauldron(b);
      } else if (p.z <= 0.03) {
        if (Math.abs(p.x) <= PW * 0.5 && Math.abs(p.y) <= PH * 0.5) smashOnWall(b, p.x, p.y);
        else poof(b);
      } else if (b.flyT > 3 || p.y < getEyeY() - 2.2) {
        poof(b);
      }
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
      if (b.held && speed > 0.72 && b.units.length > 0) {
        audio.slosh(clamp01((speed - 0.72) / 1.5), timeTotal);
      }

      // Damped spring oscillator
      const stiffness = 32.0;
      const damping = 4.4;
      const gain = 0.05;
      const ax = Math.max(-12, Math.min(12, _v2.x));
      const az = Math.max(-12, Math.min(12, _v2.z));

      b.wobbleVx += (-stiffness * b.wobbleX - damping * b.wobbleVx - ax * gain) * dt;
      b.wobbleVz += (-stiffness * b.wobbleZ - damping * b.wobbleVz - az * gain) * dt;
      b.wobbleX = Math.max(-0.7, Math.min(0.7, b.wobbleX + b.wobbleVx * dt));
      b.wobbleZ = Math.max(-0.7, Math.min(0.7, b.wobbleZ + b.wobbleVz * dt));
      // A hard shake makes the surface ripple
      if (b.held && speed > 1.1 && b.units.length > 0 && b.ripple === 0) b.ripple = 0.01;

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
      const hoverLift = b.state === 'rack' ? b.hover * 0.007 + (b.done ? 0.006 + Math.sin(timeTotal * 3 + b.index) * 0.005 : 0) : 0;
      b.visual.position.set(0, b.bounceY + hoverLift, 0);
    }

    function updatePourStream(src, dst, colorHex, active, dt, width = 1) {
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

      const rStart = 0.0062 * width * (0.45 + 0.55 * streamAlpha);
      const rEnd   = 0.0044 * width * (0.45 + 0.55 * streamAlpha);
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
        if (!b.done && b.state !== 'gone' && isBottleComplete(b.units)) {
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
            brewed,
            held: heldBottles().map(b => b.index),
            pouring: activePour ? { src: activePour.src.index, dst: activePour.dst.index, rate: +activePour.rate.toFixed(2) } : null,
            cauldron: cauldron.mouth(new Vector3()).toArray().map(v => +v.toFixed(3)),
            bottles: bottles.map(b => ({
              index: b.index,
              state: b.state,
              done: b.done,
              units: b.units.slice(),
              corkVisible: b.cork.visible,
              pos: b.root.position.toArray().map(v => +v.toFixed(3)),
            })),
          };
        },
        loadLevel,
        // Hold bottle `idx` (as if grabbed) at wall-local position/tilt (degrees about z).
        demoHold(idx, x, y, z, tiltDeg = 0) {
          const b = bottles[idx];
          if (!b || b.state === 'gone' || b.state === 'flying') return false;
          demoGrab.add(b);
          b.proxy.position.set(x, y, z);
          b.proxy.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), (tiltDeg * Math.PI) / 180);
          return true;
        },
        // Pour bottle src into dst (dst may itself be held in the other hand).
        demoPour(srcIdx = 0, dstIdx = 2, tiltDeg = 60) {
          const src = bottles[srcIdx], dst = bottles[dstIdx];
          if (!src || !dst) return false;
          const sideSign = src.root.position.x >= dst.root.position.x ? 1 : -1;
          const dstLipY = dst.root.position.y + BOTTLE_LOCAL_LIP_Y * dst.scale;
          return this.demoHold(srcIdx, dst.root.position.x + sideSign * 0.12, dstLipY + 0.04, dst.root.position.z + 0.02, sideSign * tiltDeg);
        },
        // Let go; `vel` [x,y,z] throws a finished potion.
        demoRelease(idx, vel = null) {
          const b = bottles[idx];
          if (!b || !demoGrab.has(b)) return false;
          demoGrab.delete(b);
          b.demoVel = vel ? new Vector3(...vel) : new Vector3();
          return true;
        },
        demoSolve() {
          let c = 0;
          const n = bottles.length;
          const colors = bottles.flatMap(b => b.units).filter((v, i, a) => a.indexOf(v) === i);
          bottles.forEach((b, i) => {
            b.units = i < colors.length ? [colors[i], colors[i], colors[i], colors[i]] : [];
            syncBottleColors(b);
            if (b.units.length) { completeBottle(b); c++; }
          });
          return { n, completed: c };
        },
      };
    }

    // Visual pose for a held bottle: follow its grab proxy, with the lip-assist pull for the pourer.
    function followProxy(b, dt, assistTarget, rawTiltDeg) {
      const rawPos = b.proxy.position;
      const rawQuat = b.proxy.quaternion;
      _targetPos.copy(rawPos);
      _targetQuat.copy(rawQuat);
      if (assistTarget) {
        const rawLip = _v2.set(0, BOTTLE_LOCAL_LIP_Y * b.scale, 0).applyQuaternion(rawQuat).add(rawPos);
        const dstLip = _v3.set(0, BOTTLE_LOCAL_LIP_Y * assistTarget.scale, 0).add(assistTarget.root.position);
        const sideSign = rawPos.x >= dstLip.x ? 1 : -1;
        const ix = dstLip.x + sideSign * 0.045, iy = dstLip.y + 0.056, iz = dstLip.z + 0.036;
        _targetPos.set(
          rawPos.x + (ix - rawLip.x) * 0.58,
          rawPos.y + (iy - rawLip.y) * 0.58,
          rawPos.z + (iz - rawLip.z) * 0.58
        );
        if (rawTiltDeg > 16) {
          const aimAngle = Math.min(1.9, (rawTiltDeg * Math.PI) / 180);
          _v1.set(-sideSign * Math.sin(aimAngle), Math.cos(aimAngle), 0).normalize();
          _qAim.setFromUnitVectors(UP, _v1);
          _targetQuat.slerp(_qAim, 0.32);
        }
      }
      const follow = 1 - Math.exp(-dt * 26);
      b.root.position.lerp(_targetPos, follow);
      b.root.quaternion.slerp(_targetQuat, follow);
    }

    function tiltOf(q) {
      const y = _v1.set(0, 1, 0).applyQuaternion(q).y;
      return Math.acos(Math.max(-1, Math.min(1, y))) * (180 / Math.PI);
    }

    function lipDistance(src, srcQuat, srcPos, dst) {
      const lip = _v2.set(0, BOTTLE_LOCAL_LIP_Y * src.scale, 0).applyQuaternion(srcQuat).add(srcPos);
      const dstLip = _v3.set(0, BOTTLE_LOCAL_LIP_Y * dst.scale, 0).add(dst.root.position);
      return lip.distanceTo(dstLip);
    }

    function validTarget(src, dst) {
      if (dst === src || dst.done) return false;
      if (dst.state !== 'rack' && dst.state !== 'held') return false;
      if (dst.state === 'held' && tiltOf(dst.root.quaternion) > UPRIGHT_DEG) return false;
      return canPour(src.units, dst.units);
    }

    function releaseBottle(b) {
      b.held = false;
      b.releaseGrace = 0;
      if (activePour && (activePour.src === b || activePour.dst === b)) finishActivePour(true);
      const v = b.releaseVel ?? _v1.set(0, 0, 0);
      b.releaseVel = null;
      if (b.done && v.length() >= THROW_MIN_SPEED) {
        const m = cauldron.mouth(_v3);
        const a = assistThrow(b.root.position, v, m, GRAVITY);
        launch(b, _v1.set(a.x, a.y, a.z));
      } else {
        b.state = 'returning';
        audio.clink(0.94, 0.05);
      }
    }

    function nearestHand(hands, pos) {
      let best = null, bd = 0.3;
      for (const h of hands) {
        const d = Math.hypot(h.x - pos.x, h.y - pos.y, h.z - pos.z);
        if (d < bd) { bd = d; best = h; }
      }
      return best;
    }

    return {
      state: { level: 1 },
      update(dt, t, touches, hands = []) {
        timeTotal = t;
        syncFrame();
        shelf.update(dt, t, touches);
        pool.update(dt);
        cauldron.update(dt, t);
        splats.update(dt);

        // ---- Grab & release, per bottle (two can be held: one per hand) ----
        for (const b of bottles) {
          if (b.state === 'gone' || b.state === 'flying') continue;
          const grabbed = demoGrab.has(b) || (b.grabbable && b.proxyEntity.hasComponent(Grabbed));
          if (!b.held && grabbed) {
            b.held = true;
            b.state = 'held';
            b.releaseGrace = 0;
            b.releaseVel = null;
            b.hist.length = 0;
            audio.clink(1.12, 0.065);
          } else if (b.held) {
            if (grabbed) {
              b.releaseGrace = 0;
              b.releaseVel = null;
              b.hist.push({ t, x: b.proxy.position.x, y: b.proxy.position.y, z: b.proxy.position.z });
              while (b.hist.length > 24 || (b.hist.length > 2 && t - b.hist[0].t > 0.3)) b.hist.shift();
            } else {
              if (!b.releaseVel) {
                if (b.demoVel) { b.releaseVel = b.demoVel; b.demoVel = null; }
                else { const v = releaseVelocity(b.hist); b.releaseVel = new Vector3(v.x, v.y, v.z); }
              }
              const h = nearestHand(hands, b.root.position);
              const openHand = !!(h && h.hand && h.shape && h.shape.curl < 0.28 && !h.active);
              const fast = b.done && b.releaseVel.length() >= THROW_MIN_SPEED;
              b.releaseGrace += dt;
              if (fast || b.releaseGrace >= (openHand ? RELEASE_GRACE_OPEN : RELEASE_GRACE_TRACKING)) {
                releaseBottle(b);
              }
            }
          }
        }
        const held = heldBottles();

        // ---- Hover feedback & coaster colours ----
        for (const b of bottles) {
          if (b.state === 'gone') { shelf.setSlotState(b.index, { colorHex: 0xd8a654, highlight: 0, occupied: false }); continue; }
          const p = b.root.position;
          const isHovered = !b.held && b.grabbable && b.state === 'rack' && (
            b.proxyEntity.hasComponent(Hovered) ||
            hands.some(h => Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z) < 0.14) ||
            touches.some(q => Math.hypot(q.x - p.x, q.y - p.y, (q.d + 0.018) - p.z) < 0.13)
          );
          b.hover += ((isHovered ? 1 : 0) - b.hover) * Math.min(1, dt * 12);
          const beckon = b.done && b.state !== 'flying' ? 0.35 + 0.35 * Math.sin(t * 4 + b.index) : 0;
          b.targetGlow += (beckon - b.targetGlow) * Math.min(1, dt * 12);
          b.haloMat.opacity += (0 - b.haloMat.opacity) * Math.min(1, dt * 12);
          const baseHex = b.units.length > 0 ? POTION_COLORS[b.units[b.units.length - 1] % POTION_COLORS.length].hex : 0xd8a654;
          shelf.setSlotState(b.index, { colorHex: baseHex, highlight: b.hover * 0.7, occupied: b.state === 'rack' });
        }

        // ---- Pick the pourer & its target (lip assist), keep a running pour locked to its pair ----
        let pourer = null, assistTarget = null, pourerRawTilt = 0;
        if (activePour && activePour.src.held) {
          pourer = activePour.src;
          assistTarget = activePour.dst;
          pourerRawTilt = tiltOf(pourer.proxy.quaternion);
        } else if (phase === 'play') {
          let bestScore = -1;
          for (const src of held) {
            if (src.done || src.units.length === 0) continue;
            const rawTilt = tiltOf(src.proxy.quaternion);
            for (const dst of bottles) {
              if (!validTarget(src, dst)) continue;
              const d = lipDistance(src, src.proxy.quaternion, src.proxy.position, dst);
              if (d >= ASSIST_RADIUS) continue;
              // The more-tipped hand is the pourer; closer lips win ties.
              const score = rawTilt + (ASSIST_RADIUS - d) * 100;
              if (score > bestScore) { bestScore = score; pourer = src; assistTarget = dst; pourerRawTilt = rawTilt; }
            }
          }
        }

        if (assistTarget) {
          if (lastAssistTarget !== assistTarget) { audio.assistSnap(); lastAssistTarget = assistTarget; }
          const topHex = POTION_COLORS[pourer.units[pourer.units.length - 1] % POTION_COLORS.length].hex;
          assistTarget.targetGlow = 1.0;
          assistTarget.haloMat.color.setHex(topHex);
          assistTarget.haloMat.opacity += (0.92 - assistTarget.haloMat.opacity) * Math.min(1, dt * 15);
          if (assistTarget.state === 'rack') shelf.setSlotState(assistTarget.index, { colorHex: topHex, highlight: 1.0, occupied: true });
        } else {
          lastAssistTarget = null;
        }

        // Held bottles follow their hands (the receiving bottle first, so the pourer aims at where it is now)
        for (const b of held) if (b !== pourer) followProxy(b, dt, null, 0);
        if (pourer) followProxy(pourer, dt, assistTarget, pourerRawTilt);

        // ---- Pouring: tilt sets the speed ----
        let wantLightIntensity = 0;
        let streamOn = false;
        if (pourer && assistTarget) {
          const src = pourer;
          const effTilt = tiltOf(src.root.quaternion);
          const topHex = POTION_COLORS[src.units[src.units.length - 1] % POTION_COLORS.length].hex;
          potionLight.color.setHex(topHex);
          const dl = _v3.set(0, BOTTLE_LOCAL_LIP_Y * assistTarget.scale, 0).add(assistTarget.root.position);
          potionLight.position.set(dl.x, dl.y + 0.05, dl.z + 0.09);
          wantLightIntensity = 1.15;

          if (!activePour && effTilt >= POUR_START_DEG) {
            const maxUnits = Math.min(topRunLength(src.units), CAPACITY - assistTarget.units.length);
            if (maxUnits > 0) {
              activePour = { src, dst: assistTarget, colorIdx: src.units[src.units.length - 1], maxUnits, doneUnits: 0, unitProgress: 0, rate: 0 };
            }
          }
          if (activePour) {
            const p = activePour;
            const dist = getLipPos(p.src, _v2).distanceTo(_v3.set(0, BOTTLE_LOCAL_LIP_Y * p.dst.scale, 0).add(p.dst.root.position));
            const dstTipped = p.dst.held && tiltOf(p.dst.root.quaternion) > UPRIGHT_DEG + 10;
            if (effTilt <= POUR_STOP_DEG || dist > 0.25 || dstTipped || p.doneUnits >= p.maxUnits) {
              finishActivePour(true);
            } else {
              p.rate = pourRate(effTilt);
              p.unitProgress += p.rate * dt;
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
                streamOn = true;
                const k = clamp01((p.rate - 0.55) / 2.7);
                wantLightIntensity = 1.4 + k * 0.8;
                audio.updatePour(true, p.dst.visualFillOverride, k);
                // Controllers rumble with the flow (tracked hands have no motor)
                buzzT -= dt;
                if (buzzT <= 0) {
                  buzzT = 0.11;
                  nearestHand(hands, p.src.root.position)?.buzz?.(0.12 + 0.3 * k, 40);
                  if (p.dst.held) nearestHand(hands, p.dst.root.position)?.buzz?.(0.08 + 0.2 * k, 30);
                }
              }
            }
          }
        }
        if (!streamOn) audio.updatePour(false, 0);
        if (streamOn && activePour) {
          const k = clamp01((activePour.rate - 0.55) / 2.7);
          updatePourStream(activePour.src, activePour.dst, POTION_COLORS[activePour.colorIdx % POTION_COLORS.length].hex, true, dt, 0.7 + k * 0.9);
        } else {
          updatePourStream(null, null, 0xffffff, false, dt);
        }

        // ---- Open-air spill when tipping with no bottle under the lip (just for show; nothing is lost) ----
        for (const b of held) {
          if (b === pourer && activePour) continue;
          if (b.done || b.units.length === 0) continue;
          if (tiltOf(b.root.quaternion) < SPILL_DEG) continue;
          b.spillAccum += dt;
          if (b.spillAccum >= 0.07) {
            b.spillAccum = 0;
            pool.spawn(getLipPos(b, _v2), new Vector3(rand(-0.09, 0.09), rand(-0.04, 0.03), rand(-0.09, 0.09)),
              POTION_COLORS[b.units[b.units.length - 1] % POTION_COLORS.length].hex, rand(1.0, 1.45), 0.68, -1.25);
            if (Math.random() < 0.35) audio.bubblePop(rand(0.85, 1.25));
          }
        }
        if (!pourer && held.length) {
          const b = held[held.length - 1];
          if (b.units.length) {
            potionLight.color.setHex(POTION_COLORS[b.units[b.units.length - 1] % POTION_COLORS.length].hex);
            potionLight.position.set(b.root.position.x, b.root.position.y, b.root.position.z + 0.10);
            wantLightIntensity = 0.55;
          }
        }
        potionLight.intensity += (wantLightIntensity - potionLight.intensity) * Math.min(1, dt * 10);

        // ---- Bottles: return home, fly, bubble ----
        for (const b of bottles) {
          if (b.state === 'gone') continue;
          if (b.state === 'flying') {
            updateFlying(b, dt);
            if (b.state === 'gone') continue;
          } else if (b.state === 'returning') {
            b.root.position.lerp(b.homePos, Math.min(1, dt * 12));
            b.root.quaternion.slerp(b.homeQuat, Math.min(1, dt * 12));
            if (b.root.position.distanceTo(b.homePos) < 0.004 && b.root.quaternion.angleTo(b.homeQuat) < 0.02) {
              b.root.position.copy(b.homePos);
              b.root.quaternion.copy(b.homeQuat);
              b.state = 'rack';
              b.bounceVel = -0.09;
            }
          }
          if (b.done) {
            animateCorkPop(b, dt);
            b.bubbleTimer -= dt;
            if (b.bubbleTimer <= 0) {
              b.bubbleTimer = rand(0.4, 0.95);
              pool.spawn(
                b.root.position.clone().add(new Vector3(rand(-0.018, 0.018), 0.145 * b.scale, rand(-0.018, 0.018))),
                new Vector3(rand(-0.03, 0.03), rand(0.14, 0.24), rand(-0.03, 0.03)),
                potionHex(b), rand(0.7, 1.25), rand(0.75, 1.15), 0.09
              );
            }
          }
          if (!b.held && (b.state === 'rack' || b.state === 'returning')) {
            b.proxy.position.copy(b.root.position);
            b.proxy.quaternion.copy(b.root.quaternion);
          }
          updateBottleSlosh(b, dt);
        }

        // ---- Level flow: solve -> throw the potions -> cauldron eruption -> next level ----
        phaseT += dt;
        if (phase === 'play' && !activePour && isLevelSolved(bottles.map(b => b.units))) {
          for (const b of bottles) if (!b.done && b.state !== 'gone' && isBottleComplete(b.units)) completeBottle(b);
          phase = 'finishing';
          phaseT = 0;
          hopT = 0;
          cauldron.setBeckon(true);
        }
        if (phase === 'finishing') {
          const waiting = bottles.filter(b => b.done && b.state !== 'gone');
          if (waiting.length === 0) {
            phase = 'celebrating';
            phaseT = 0;
            cauldron.setBeckon(false);
            cauldron.erupt(bottles.filter(b => b.units.length).map(potionHex));
            audio.toastClink();
            audio.cauldronPlop();
            this.state.level = currentLevel + 1;
          } else if (phaseT > AUTO_HOP_AFTER) {
            hopT -= dt;
            const next = waiting.find(b => b.state === 'rack');
            if (next && hopT <= 0) { hopT = 0.45; launchToCauldron(next); }
          }
        } else if (phase === 'celebrating' && phaseT > 2.4) {
          loadLevel(currentLevel + 1);
        }
      },
      dispose() {
        clearBottles();
        shelf.dispose();
        cauldron.dispose();
        splats.dispose();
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
