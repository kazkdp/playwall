// Potion Pour v4 — Bare-hand Quest 3 MR apothecary pouring game (IWSDK 1.2.0).
// v4 (2026-12-07): hold a bottle in each hand and pour in mid-air; tilt sets the
// pour speed; bottles stand on a stepped rack coming out of the wall; finished
// (corked) potions stay put; when every bottle is done they fly into a spinning
// ring, burst into colour across the dark wall, and the next level pops in.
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
  OneHandGrabbable, Grabbed, Hovered, GrabSystem, ContactShadow, PlaneGeometry,
  Vector3, Quaternion, Matrix4, Color, DoubleSide, AdditiveBlending, DynamicDrawUsage,
} from '@iwsdk/core';
import { clamp01, easeOutBack, rand, textures } from '../kit.js';
import {
  CAPACITY, POTION_COLORS, isBottleComplete, isLevelSolved,
  canPour, topRunLength, generateLevel, mysteryMask,
} from './levels.js';
import {
  BOTTLE_LOCAL_LIP_Y, BOTTLE_BOTTOM_Y, BOTTLE_LIP_RADIUS, LIQUID_CENTER_Y, LIQUID_HALF_H, LIQUID_RADIUS,
  createBottleGeometries, createLiquidMaterials, createMeniscusMaterial,
  createGlassBackMaterial, createGlassFrontMaterial, createReusablePourStream,
} from './liquid-shader.js';
import { createPotionAudio } from './audio.js';
import { createApothecaryShelf } from './shelf.js';
import { POUR_START_DEG, pourRate, pourZone, pourHeight01, HIGH_FROM, LEDGE_TOP } from './layout.js';
import { createFinale } from './finale.js';
import { createHandPunch } from './hand-punch.js';

const RELEASE_GRACE_TRACKING = 0.20;  // 200 ms grace against Quest hand-tracking flicker
const RELEASE_GRACE_OPEN     = 0.065; // snappy 65 ms release on clean open-hand drop
const POUR_STOP_DEG          = 18;    // tilt <= 18 deg stops pouring
const SPILL_DEG              = 65;    // open-air playful spill > 65 deg (visual only, nothing is lost)
const UPRIGHT_DEG            = 50;    // a bottle held in the other hand must be this upright to be poured into
// Level-complete finale timeline (seconds)
const FIN_GATHER = 1.3;   // finished potions rise off the rack into a ring
const FIN_SPIN   = 3.0;   // ring spins faster, wall glow builds
const FIN_MEET   = 3.4;   // they rush together and clink
const FIN_NEXT   = 5.0;   // colour burst fades, next level pops in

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
  create({ PW, PH, group, world, head = null, listener = null }) {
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
    const audio = createPotionAudio({ parent: stageRoot, listener });
    const handPunch = createHandPunch(world);
    const MYSTERY_HEX = 0x2a2340;   // a dark, smoky layer whose colour isn't known yet
    const shadowGeo = new PlaneGeometry(1, 1);
    const geos = createBottleGeometries();

    const grabGeo = new CapsuleGeometry(0.064, 0.145, 8, 12);
    const grabMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const haloGeo = new RingGeometry(0.025, 0.036, 28);
    const collarMat = new MeshStandardMaterial({ color: 0xd8a654, roughness: 0.30, metalness: 0.82 });
    const corkMat = new MeshStandardMaterial({ color: 0xc28346, roughness: 0.68, metalness: 0.06 });

    // Pooled instanced droplets & sparkles
    const pool = createParticlePool(stageRoot, 360);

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
    let lastAssistTarget = null;
    let timeTotal = 0;
    let finCenter = new Vector3();
    let finBottles = [];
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
        loadLevel(currentLevel);
      },
    });
    stageRoot.add(shelf.group);

    // Level-complete finale glow + colour rings on the dark wall
    const finale = createFinale(stageRoot, PW, PH);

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
    const _lipDv = new Vector3();

    function createBottle(index, slot, units, hidden = []) {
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
        state: 'rack',          // rack | held | returning | finale | gone
        held: false,
        done: false,            // corked: four of one colour, ready to throw
        grabbable: true,
        releaseGrace: 0,
        popT: -index * 0.08,    // pop-in when the level appears
        finFrom: new Vector3(),
        finFromQuat: new Quaternion(),
        finAngle: 0,
        finNote: false,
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
        hidden: units.map((_, i) => !!hidden[i]),
        revealT: 0,
      };

      // Soft SDK ContactShadow on the ledge under the bottle (moved each frame: it
      // doesn't follow grabbed objects by itself) + a pool of coloured light that
      // has come through the liquid.
      const shadowNode = new Group();
      shadowNode.position.set(slot.x, slot.y + LEDGE_TOP + 0.0055, slot.z);
      b.shadowEntity = world.createTransformEntity(shadowNode, { parent: stageEntity })
        .addComponent(ContactShadow, { size: [0.105, 0.105], opacity: 0.7, color: [0.03, 0.03, 0.07, 1], height: 0.0005 });
      b.shadowNode = shadowNode;
      b.poolMat = new MeshBasicMaterial({ map: textures().glow, color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      b.pool = new Mesh(shadowGeo, b.poolMat);
      b.pool.rotation.x = -Math.PI / 2;
      b.pool.position.set(0.012, 0.0015, 0.02); // light falls slightly forward, away from the wall
      shadowNode.add(b.pool);

      syncBottleColors(b);
      return b;
    }

    function syncBottleColors(b, overrideUnits = null) {
      const u = overrideUnits ?? b.units;
      const cols = b.liq.uniforms.uColors.value;
      const diffs = b.liq.uniforms.uColorDiffs.value;
      const hid = i => i < b.hidden.length && b.hidden[i];
      for (let i = 0; i < CAPACITY; i++) {
        const j = i < u.length ? i : u.length - 1;
        const cIdx = j >= 0 ? u[j] : 0;
        if (j >= 0 && hid(j)) cols[i].setHex(MYSTERY_HEX);
        else cols[i].setHex(POTION_COLORS[cIdx % POTION_COLORS.length].hex);
      }
      for (let i = 0; i < 3; i++) {
        diffs[i] = (i + 1 < u.length && (u[i] !== u[i + 1] || hid(i) !== hid(i + 1))) ? 1.0 : 0.0;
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
        b.shadowEntity.dispose({ disposeResources: false });
        b.shadowNode.removeFromParent();
        b.poolMat.dispose();
      }
      bottles = [];
    }

    function loadLevel(lv) {
      clearBottles();
      currentLevel = lv;
      phase = 'play';
      phaseT = 0;
      undoStack = [];

      const data = generateLevel(lv);
      const layout = shelf.setLayout(data.bottles.length, PW, PH, getEyeY());
      shelf.setLevel(lv);
      finale.reset();
      finBottles = [];
      const mask = mysteryMask(lv, data.bottles);
      bottles = data.bottles.map((units, i) => createBottle(i, layout.slots[i], units, mask[i]));
      refreshRoomTint();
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
      const colorIdx = b.units[0] ?? 0;
      burstSparkles(b.root.position.clone().add(new Vector3(0, 0.11, 0)), potionHex(b), 26, 0.48);
      audio.corkAndChord(colorIdx, b.root.position);
      if (b.hidden.some(Boolean)) { b.hidden.fill(false); syncBottleColors(b); }
      refreshRoomTint();
    }

    // Move the top layer of src onto dst (layers that move are always known).
    function moveUnit(src, dst) {
      dst.units.push(src.units.pop());
      src.hidden.pop();
      dst.hidden.push(false);
      revealTop(src);
    }

    function revealLayers(b, all) {
      let any = false;
      for (let i = b.hidden.length - 1; i >= 0; i--) {
        if (b.hidden[i]) { b.hidden[i] = false; any = true; if (!all) break; }
        else if (!all && i === b.hidden.length - 1) break;
      }
      if (!any) return;
      syncBottleColors(b);
      burstSparkles(b.root.position.clone().add(new Vector3(0, 0.02, 0)), 0xfff6d6, 16, 0.3);
      audio.reveal(b.root.position);
    }
    // A dark layer that ends up on top shows its colour.
    function revealTop(b) {
      const top = b.hidden.length - 1;
      if (top >= 0 && b.hidden[top]) revealLayers(b, false);
    }

    // Finished potions tint the lanterns and the wall.
    function refreshRoomTint() {
      const total = bottles.filter(b => b.units.length > 0).length || 1;
      const done = bottles.filter(b => b.done && b.state !== 'gone');
      shelf.setRoomTint(done.map(potionHex), done.length / total);
    }

    function uncork(b) {
      if (!b.done) return;
      b.done = false;
      b.cork.visible = false;
      b.cork.scale.setScalar(0.01);
      b.corkPop = 0;
      refreshRoomTint();
    }

    function doUndo() {
      if (phase !== 'play' || activePour || undoStack.length === 0) return;
      const move = undoStack.pop();
      const src = bottles[move.from];
      const dst = bottles[move.to];
      if (!src || !dst) return;
      uncork(dst);
      uncork(src);
      for (let i = 0; i < move.count; i++) {
        if (dst.units.length > 0) moveUnit(dst, src);
      }
      syncBottleColors(src);
      syncBottleColors(dst);
      dst.bounceVel = 0.08;
    }

    // ---- Grand finale: every bottle is done ----
    function startFinale() {
      phase = 'finale';
      phaseT = 0;
      audio.updatePour(false, 0);
      for (const b of bottles) {
        b.held = false;
        demoGrab.delete(b);
        setGrabbable(b, false);
      }
      demoGrab.clear();
      const eye = getEyeY();
      finCenter.set(0, Math.max(-PH * 0.3, Math.min(PH * 0.35, eye - 0.08)), 0.42);
      finBottles = bottles.filter(b => b.units.length > 0);
      finBottles.forEach((b, i) => {
        b.state = 'finale';
        b.finFrom.copy(b.root.position);
        b.finFromQuat.copy(b.root.quaternion);
        b.finAngle = (i / finBottles.length) * Math.PI * 2 + Math.PI / 2;
        b.finNote = false;
      });
      for (const b of bottles) if (b.units.length === 0) b.state = 'gone';
    }

    function finaleRadius() {
      return 0.11 + 0.03 * finBottles.length;
    }

    // Where bottle i sits on the ring at time T (a circle facing the player)
    function ringPos(b, T, out) {
      const R0 = finaleRadius();
      let R = R0, spinA = 0;
      if (T > FIN_GATHER) {
        const s = Math.min(T, FIN_SPIN) - FIN_GATHER;
        spinA = 1.2 * s + 0.9 * s * s;                     // speeds up
        R = R0 * (1 - 0.35 * Math.min(1, s / (FIN_SPIN - FIN_GATHER)));
      }
      if (T > FIN_SPIN) {
        const m = Math.min(1, (T - FIN_SPIN) / (FIN_MEET - FIN_SPIN));
        const s = T - FIN_SPIN;
        spinA += 6.0 * s;
        R = R * (1 - m * m) + 0.035 * m * m;               // rush together
      }
      const a = b.finAngle + spinA;
      return out.set(finCenter.x + Math.cos(a) * R, finCenter.y + Math.sin(a) * R, finCenter.z);
    }

    function updateFinale(dt) {
      const T = phaseT;
      const hexes = finBottles.map(potionHex);
      for (const [i, b] of finBottles.entries()) {
        if (b.state !== 'finale') continue;
        const target = ringPos(b, T, _v2);
        if (T < FIN_GATHER) {
          // staggered lift off the rack: up first, then into place
          const k = clamp01((T - i * 0.1) / (FIN_GATHER - 0.3));
          const e = k * k * (3 - 2 * k);
          b.root.position.lerpVectors(b.finFrom, target, e);
          b.root.position.y += Math.sin(e * Math.PI) * 0.12;
          b.root.quaternion.slerpQuaternions(b.finFromQuat, _q2.identity(), e);
          if (!b.finNote && k >= 1) { b.finNote = true; audio.finaleNote(i, b.root.position); }
        } else {
          b.root.position.copy(target);
          // gentle wobble then lean into the spin
          const lean = T > FIN_GATHER ? Math.min(0.45, (T - FIN_GATHER) * 0.25) : 0;
          _q2.setFromAxisAngle(_v3.set(0, 0, 1), Math.sin(T * 6 + i) * 0.08 + lean * Math.sign(Math.cos(b.finAngle)));
          b.root.quaternion.slerp(_q2, Math.min(1, dt * 8));
        }
        b.targetGlow = T > FIN_GATHER ? 1 : clamp01(T / FIN_GATHER);
        // sparkle trail while spinning
        if (T > FIN_GATHER && T < FIN_MEET && Math.random() < dt * (10 + T * 6)) {
          pool.spawn(b.root.position, _v1.set(rand(-0.05, 0.05), rand(-0.08, 0.02), rand(-0.05, 0.05)), potionHex(b), rand(0.7, 1.3), rand(0.4, 0.8), -0.4);
        }
      }
      // wall glow builds behind the ring in the potions' colours
      const glowK = T < FIN_GATHER ? 0 : T < FIN_MEET ? clamp01((T - FIN_GATHER) / (FIN_MEET - FIN_GATHER)) : 0;
      if (T < FIN_MEET) finale.charge(finCenter.x, finCenter.y, glowK, hexes[Math.floor(T * 4) % Math.max(1, hexes.length)] ?? 0xffffff);
      if (T >= FIN_GATHER && T - dt < FIN_GATHER) audio.finaleRise(finCenter);
      if (T >= FIN_MEET - 0.15 && T - dt < FIN_MEET - 0.15) audio.toastClink(finCenter);
      if (T >= FIN_MEET && T - dt < FIN_MEET) {
        // BURST: bottles vanish into a firework of their colours + rings across the wall
        for (const b of finBottles) { b.state = 'gone'; b.root.visible = false; }
        for (let i = 0; i < 150; i++) {
          const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
          const sp = rand(0.5, 1.6);
          _v1.set(Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp * 0.8 + 0.35, Math.sin(ph) * Math.sin(th) * sp * 0.6);
          pool.spawn(finCenter, _v1, i % 5 === 0 ? 0xfff6d6 : hexes[i % hexes.length], rand(1.2, 2.4), rand(0.9, 1.6), -0.9);
        }
        finale.burst(finCenter.x, finCenter.y, finCenter.z, hexes);
        shelf.setRoomTint(hexes, 1);
        audio.fanfare(finCenter);
      }
      // empty bottles shrink away at the start
      for (const b of bottles) {
        if (b.units.length === 0 && b.root.visible) {
          const k = clamp01(1 - T / 0.5);
          b.visual.scale.setScalar(Math.max(0.001, k));
          if (k <= 0) b.root.visible = false;
        }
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
        audio.slosh(clamp01((speed - 0.72) / 1.5), timeTotal, b.root.position);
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

    function updatePourStream(src, dst, colorHex, active, dt, width = 1, height01 = 0) {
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
      const rEnd   = 0.0044 * width * (0.45 + 0.55 * streamAlpha) / (1 + height01 * 0.8); // a long fall thins out
      stream.updateCurve(pStart, _pMid, pEnd, rStart, rEnd);
      stream.mat.uniforms.uColor.value.setHex(colorHex);
      stream.mat.uniforms.uTime.value = timeTotal;
      stream.mat.uniforms.uAlpha.value = streamAlpha;

      if (active) {
        if (dst.ripple === 0) dst.ripple = 0.01;
        dst.bounceVel = Math.min(dst.bounceVel, -0.022 - height01 * 0.03);
        // The higher the pour, the bigger the splash
        if (Math.random() < dt * (20 + height01 * 70)) {
          const up = 1 + height01 * 2.2;
          pool.spawn(
            pEnd,
            new Vector3(rand(-0.18, 0.18) * up * 0.7, rand(0.18, 0.34) * up, rand(-0.18, 0.18) * up * 0.7),
            colorHex,
            rand(0.55, 0.95) * (1 + height01 * 0.8),
            0.34 + height01 * 0.2,
            -1.4
          );
        }
        // ...and bubbles rising through the liquid
        if (height01 > 0.05 && Math.random() < dt * (8 + height01 * 40)) {
          const fill = dst.visualFillOverride ?? dst.units.length / CAPACITY;
          const bottomY = (LIQUID_CENTER_Y - LIQUID_HALF_H) * dst.scale;
          const yIn = bottomY + Math.random() * fill * LIQUID_HALF_H * 2 * dst.scale * 0.8;
          _v1.set(rand(-0.016, 0.016), yIn, rand(-0.016, 0.016)).applyQuaternion(dst.root.quaternion).add(dst.root.position);
          pool.spawn(_v1, new Vector3(rand(-0.01, 0.01), rand(0.10, 0.18), rand(-0.01, 0.01)), 0xffffff, rand(0.5, 0.9) * (0.7 + height01), 0.22, 0.2);
        }
      }
    }

    function finishActivePour(snapUnit) {
      if (!activePour) return;
      const { src, dst, unitProgress } = activePour;
      let committed = activePour.doneUnits;

      if (snapUnit && unitProgress >= 0.5 && canPour(src.units, dst.units)) {
        moveUnit(src, dst);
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
            held: heldBottles().map(b => b.index),
            pouring: activePour ? { src: activePour.src.index, dst: activePour.dst.index, rate: +activePour.rate.toFixed(2), height: +activePour.height01.toFixed(2) } : null,
            handPunch: handPunch.active,
            spatialAudio: audio.spatial,
            shadows: bottles.filter(b => b.shadowNode.visible).length,
            lanterns: shelf.lanterns.map(L => L.localPos(new Vector3()).toArray().map(v => +v.toFixed(3))),
            bottles: bottles.map(b => ({
              index: b.index,
              state: b.state,
              done: b.done,
              units: b.units.slice(),
              hidden: b.hidden.filter(Boolean).length,
              corkVisible: b.cork.visible,
              pos: b.root.position.toArray().map(v => +v.toFixed(3)),
            })),
          };
        },
        loadLevel,
        // Hold bottle `idx` (as if grabbed) at wall-local position/tilt (degrees about z).
        demoHold(idx, x, y, z, tiltDeg = 0) {
          const b = bottles[idx];
          if (!b || b.state === 'gone' || b.state === 'finale') return false;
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
        demoRelease(idx) {
          const b = bottles[idx];
          if (!b || !demoGrab.has(b)) return false;
          demoGrab.delete(b);
          return true;
        },
        demoSolve() {
          let c = 0;
          const n = bottles.length;
          const colors = bottles.flatMap(b => b.units).filter((v, i, a) => a.indexOf(v) === i);
          bottles.forEach((b, i) => {
            b.units = i < colors.length ? [colors[i], colors[i], colors[i], colors[i]] : [];
            b.hidden = b.units.map(() => false);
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
        if (rawLip.y - dstLip.y > HIGH_FROM) {
          // Pouring from high up: line the lip up over the mouth, leave the height to the child
          _targetPos.set(
            rawPos.x + (dstLip.x + sideSign * 0.008 - rawLip.x) * 0.6,
            rawPos.y,
            rawPos.z + (dstLip.z - rawLip.z) * 0.6
          );
        } else {
          const ix = dstLip.x + sideSign * 0.045, iy = dstLip.y + 0.056, iz = dstLip.z + 0.036;
          _targetPos.set(
            rawPos.x + (ix - rawLip.x) * 0.58,
            rawPos.y + (iy - rawLip.y) * 0.58,
            rawPos.z + (iz - rawLip.z) * 0.58
          );
        }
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

    // Source lip minus target lip (metres), for a source pose (quat, pos).
    function lipDelta(src, srcQuat, srcPos, dst, out) {
      const lip = _v2.set(0, BOTTLE_LOCAL_LIP_Y * src.scale, 0).applyQuaternion(srcQuat).add(srcPos);
      const dstLip = _v3.set(0, BOTTLE_LOCAL_LIP_Y * dst.scale, 0).add(dst.root.position);
      return out.subVectors(lip, dstLip);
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
      b.state = 'returning';
      audio.clink(0.94, 0.05, b.root.position);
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
        finale.update(dt);
        handPunch.update();

        // ---- Grab & release, per bottle (two can be held: one per hand) ----
        for (const b of bottles) {
          if (b.state === 'gone' || b.state === 'finale') continue;
          const grabbed = demoGrab.has(b) || (b.grabbable && b.proxyEntity.hasComponent(Grabbed));
          if (!b.held && grabbed) {
            b.held = true;
            b.state = 'held';
            b.releaseGrace = 0;
            audio.clink(1.12, 0.065, b.root.position);
          } else if (b.held) {
            if (grabbed) {
              b.releaseGrace = 0;
            } else {
              const h = nearestHand(hands, b.root.position);
              const openHand = !!(h && h.hand && h.shape && h.shape.curl < 0.28 && !h.active);
              b.releaseGrace += dt;
              if (b.releaseGrace >= (openHand ? RELEASE_GRACE_OPEN : RELEASE_GRACE_TRACKING)) {
                releaseBottle(b);
              }
            }
          }
        }
        const held = heldBottles();

        // ---- Hover feedback & coaster colours ----
        for (const b of bottles) {
          if (b.state === 'gone' || b.state === 'finale') { shelf.setSlotState(b.index, { colorHex: 0xd8a654, highlight: 0, occupied: false }); continue; }
          const p = b.root.position;
          const isHovered = !b.held && b.grabbable && b.state === 'rack' && (
            b.proxyEntity.hasComponent(Hovered) ||
            hands.some(h => Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z) < 0.14) ||
            touches.some(q => Math.hypot(q.x - p.x, q.y - p.y, (q.d + 0.018) - p.z) < 0.13)
          );
          b.hover += ((isHovered ? 1 : 0) - b.hover) * Math.min(1, dt * 12);
          const beckon = b.done ? 0.25 + 0.2 * Math.sin(t * 3 + b.index) : 0;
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
              const dv = lipDelta(src, src.proxy.quaternion, src.proxy.position, dst, _lipDv);
              const zone = pourZone(dv.x, dv.y, dv.z);
              if (zone < 0) continue;
              // The more-tipped hand is the pourer; closer lips win ties.
              const score = rawTilt + zone * 30;
              if (score > bestScore) { bestScore = score; pourer = src; assistTarget = dst; pourerRawTilt = rawTilt; }
            }
          }
        }

        if (assistTarget) {
          if (lastAssistTarget !== assistTarget) { audio.assistSnap(assistTarget.root.position); lastAssistTarget = assistTarget; }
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
              activePour = { src, dst: assistTarget, colorIdx: src.units[src.units.length - 1], maxUnits, doneUnits: 0, unitProgress: 0, rate: 0, height01: 0 };
            }
          }
          if (activePour) {
            const p = activePour;
            const lip = getLipPos(p.src, _v2);
            const dl2 = _v3.set(0, BOTTLE_LOCAL_LIP_Y * p.dst.scale, 0).add(p.dst.root.position);
            const outOfZone = pourZone(lip.x - dl2.x, lip.y - dl2.y, lip.z - dl2.z, true) < 0;
            p.height01 = pourHeight01(lip.y - dl2.y);
            const dstTipped = p.dst.held && tiltOf(p.dst.root.quaternion) > UPRIGHT_DEG + 10;
            if (effTilt <= POUR_STOP_DEG || outOfZone || dstTipped || p.doneUnits >= p.maxUnits) {
              finishActivePour(true);
            } else {
              p.rate = pourRate(effTilt);
              p.unitProgress += p.rate * dt;
              while (p.unitProgress >= 1.0 && p.doneUnits < p.maxUnits) {
                moveUnit(p.src, p.dst);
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
                audio.updatePour(true, p.dst.visualFillOverride, k, p.height01, p.dst.root.position);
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
          updatePourStream(activePour.src, activePour.dst, POTION_COLORS[activePour.colorIdx % POTION_COLORS.length].hex, true, dt, 0.7 + k * 0.9, activePour.height01);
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
            if (Math.random() < 0.35) audio.bubblePop(rand(0.85, 1.25), b.root.position);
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
          if (b.popT < 1) {
            b.popT = Math.min(1, b.popT + dt * 2.6);
            b.visual.scale.setScalar(Math.max(0.001, easeOutBack(Math.max(0, b.popT))));
          }
          if (b.state === 'returning') {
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

        // ---- Mystery layers: hold a bottle up to a lantern (or right up to your eyes) ----
        if (phase === 'play') {
          const headPos = head ? head.getWorldPosition(_headTmp).applyMatrix4(toWall) : null;
          for (const b of held) {
            if (!b.hidden.some(Boolean)) continue;
            const p = b.root.position;
            let near = headPos ? p.distanceTo(headPos) < 0.28 : false;
            for (const L of shelf.lanterns) if (p.distanceTo(L.localPos(_v1)) < 0.22) near = true;
            b.revealT = near ? b.revealT + dt : Math.max(0, b.revealT - dt * 2);
            if (near && Math.random() < dt * 12) pool.spawn(p, _v1.set(rand(-0.05, 0.05), rand(0.05, 0.12), rand(-0.05, 0.05)), 0xfff6d6, rand(0.6, 1.0), 0.4, 0.05);
            if (b.revealT > 0.5) { b.revealT = 0; revealLayers(b, true); }
          }
        }

        // ---- Shadows & coloured light pools on the ledge under each bottle ----
        for (const b of bottles) {
          const p = b.root.position;
          const top = b.state === 'gone' || !b.root.visible ? null : shelf.surfaceBelow(p.x, p.y, p.z);
          if (top === null) {
            b.shadowNode.visible = false;
            continue;
          }
          const gap = Math.max(0, p.y + BOTTLE_BOTTOM_Y * b.scale - top);
          const k = clamp01(1 - gap / 0.45);
          b.shadowNode.visible = k > 0.01;
          b.shadowNode.position.set(p.x, top + 0.0055, p.z);
          const size = 0.105 * (1 + gap * 1.6);
          const sz = b.shadowEntity.getVectorView(ContactShadow, 'size');
          sz[0] = size; sz[1] = size;
          b.shadowEntity.setValue(ContactShadow, 'opacity', 0.7 * k * k);
          const fill = b.visualFillOverride ?? b.units.length / CAPACITY;
          const hasColor = b.units.length > 0 && !b.hidden[b.units.length - 1];
          if (hasColor) b.poolMat.color.setHex(POTION_COLORS[b.units[b.units.length - 1] % POTION_COLORS.length].hex);
          b.poolMat.opacity = hasColor ? (0.18 + 0.3 * fill) * k : 0;
          b.pool.scale.setScalar(size * 1.25 * b.visual.scale.x);
        }

        // ---- Level flow: solve -> grand finale -> next level ----
        phaseT += dt;
        if (phase === 'play' && !activePour && isLevelSolved(bottles.map(b => b.units))) {
          for (const b of bottles) if (!b.done && isBottleComplete(b.units)) completeBottle(b);
          phase = 'solved';
          phaseT = 0;
        }
        // short beat so the last cork pops before the show
        if (phase === 'solved' && phaseT > 0.6) startFinale();
        if (phase === 'finale') {
          updateFinale(dt);
          if (phaseT > FIN_NEXT) {
            this.state.level = currentLevel + 1;
            loadLevel(currentLevel + 1);
          }
        }
      },
      dispose() {
        clearBottles();
        shelf.dispose();
        finale.dispose();
        handPunch.dispose();
        shadowGeo.dispose();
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
