// Frame-Anchored Auto-Height Catapult Rig mounted directly onto the PlayWall window edges.
// - Twin vertical brushed-brass & walnut rails bolted to left/right edges of the portal window.
// - Sliding brass anchor carriages smoothly track the player's eye height when idle and lock during draw.
// - Five-layer pseudo-haptics: visual Control-Display pouch lag, glowing hand tether, micro-tremor,
//   converging strain streaks, and 22-dot aiming arc with Target Impact Ring.
// - Vertical Right-Frame Curated Shot Queue Rack: physically stacks the level's exact remaining
//   3D ammo silhouettes in order, sliding downward as each shot fires and popping unused shots
//   into 1-3 Gold Stars on stage clear!
import {
  Group, Mesh, CylinderGeometry, SphereGeometry, TorusGeometry, BoxGeometry, ConeGeometry,
  MeshStandardMaterial, MeshBasicMaterial, Vector3, Quaternion, Color,
  AdditiveBlending,
} from '@iwsdk/core';
import { AMMO_TYPES, clampRailHeight, sampleTrajectoryArc, findArcHitTarget } from './ballistics.js';

const UP = new Vector3(0, 1, 0);
const _dir = new Vector3();
const _mid = new Vector3();
const _pA = new Vector3();
const _pB = new Vector3();
const _quat = new Quaternion();
const _perp = new Vector3();

const CORD_SEGS = 6;
const ARC_COUNT = 22;
const STREAK_COUNT = 6;
const MAX_QUEUE_SLOTS = 6;

export function createSlingshotRig({ PW, PH, freeGroup, lib }) {
  const root = new Group();
  freeGroup.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };

  // ---- 1. Twin Vertical Brass & Walnut Frame Rails (Bolted to Left/Right PlayWall Edges) ----
  const halfW = PW * 0.5;
  const railSpanH = Math.max(0.46, PH * 0.66);
  const railCenterY = -PH * 0.08;
  const railZ = 0.022;
  const defaultRailY = clampRailHeight(null, PH);

  const rodGeo = regG(new CylinderGeometry(0.011, 0.011, railSpanH, 12));
  const capBracketGeo = regG(new BoxGeometry(0.044, 0.036, 0.056));
  const boltGeo = regG(new CylinderGeometry(0.008, 0.008, 0.014, 8));
  const carriageBodyGeo = regG(new BoxGeometry(0.046, 0.072, 0.058));
  const carriageCollarGeo = regG(new CylinderGeometry(0.018, 0.018, 0.082, 12));
  const flexArmGeo = regG(new CylinderGeometry(0.011, 0.015, 0.095, 10));
  const eyeletGeo = regG(new TorusGeometry(0.022, 0.006, 8, 18));

  const carriages = [];

  for (const side of [-1, 1]) {
    const rx = side * (halfW - 0.006);
    const railGroup = new Group();
    railGroup.position.set(rx, railCenterY, railZ);
    root.add(railGroup);

    railGroup.add(new Mesh(rodGeo, lib.materials.brass));

    for (const endSign of [-1, 1]) {
      const mount = new Mesh(capBracketGeo, lib.materials.walnut);
      mount.position.set(-side * 0.006, endSign * (railSpanH * 0.5 + 0.012), 0);
      railGroup.add(mount);

      const bolt = new Mesh(boltGeo, lib.materials.brass);
      bolt.rotation.x = Math.PI * 0.5;
      bolt.position.set(-side * 0.006, endSign * (railSpanH * 0.5 + 0.012), 0.030);
      railGroup.add(bolt);
    }

    const carriage = new Group();
    carriage.position.set(rx, defaultRailY, railZ);
    root.add(carriage);

    const sleeve = new Mesh(carriageCollarGeo, lib.materials.brass);
    const housing = new Mesh(carriageBodyGeo, lib.materials.walnut);
    housing.position.x = -side * 0.012;
    carriage.add(sleeve, housing);

    const armPivot = new Group();
    armPivot.position.set(-side * 0.022, 0, 0.014);
    carriage.add(armPivot);

    const arm = new Mesh(flexArmGeo, lib.materials.brass);
    arm.rotation.x = Math.PI * 0.5;
    arm.position.set(-side * 0.014, 0, 0.044);
    armPivot.add(arm);

    const eyelet = new Mesh(eyeletGeo, lib.materials.brass);
    eyelet.position.set(-side * 0.018, 0, 0.092);
    eyelet.rotation.y = Math.PI * 0.5;
    armPivot.add(eyelet);

    const boltGlowMat = regM(new MeshBasicMaterial({
      color: 0xffb84d,
      transparent: true,
      opacity: 0.0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    const boltGlow = new Mesh(regG(new TorusGeometry(0.029, 0.0045, 6, 16)), boltGlowMat);
    boltGlow.position.copy(eyelet.position);
    boltGlow.rotation.y = Math.PI * 0.5;
    armPivot.add(boltGlow);

    carriages.push({ side, rx, carriage, armPivot, eyelet, boltGlowMat });
  }

  // ---- 2. Wall-Wide Twin Articulated Braided Elastic Bands ----
  const segGeo = regG(new CylinderGeometry(0.0125, 0.0125, 1, 8));
  const bandMat = regM(new MeshStandardMaterial({
    color: 0xd96e28,
    emissive: 0x3b1200,
    emissiveIntensity: 0.35,
    roughness: 0.44,
    metalness: 0.08,
  }));
  const bandCoreMat = regM(new MeshBasicMaterial({
    color: 0xffc864,
    transparent: true,
    opacity: 0.0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));

  function buildCordChain() {
    const segs = [];
    const glows = [];
    for (let i = 0; i < CORD_SEGS; i++) {
      const m = new Mesh(segGeo, bandMat);
      const g = new Mesh(segGeo, bandCoreMat);
      root.add(m, g);
      segs.push(m);
      glows.push(g);
    }
    return { segs, glows };
  }
  const leftCord = buildCordChain();
  const rightCord = buildCordChain();

  // ---- 3. Sculpted Stitched Leather Cradle + Pseudo-Haptic Elastic Lag Tether ----
  const restZ = 0.115;
  const anchorPos = new Vector3(0, defaultRailY, restZ);
  const leftTip = new Vector3(-(halfW - 0.044), defaultRailY, restZ);
  const rightTip = new Vector3(halfW - 0.044, defaultRailY, restZ);

  const pouch = new Group();
  pouch.position.copy(anchorPos);
  const pouchCup = new Mesh(regG(new BoxGeometry(0.092, 0.080, 0.018)), lib.materials.leather);
  pouchCup.position.z = 0.056;
  const pouchBackPlate = new Mesh(regG(new BoxGeometry(0.072, 0.060, 0.008)), lib.materials.brass);
  pouchBackPlate.position.z = 0.066;
  const pouchRim = new Mesh(regG(new TorusGeometry(0.054, 0.0065, 8, 20)), lib.materials.brass);
  pouchRim.position.z = 0.036;
  const lugGeo = regG(new TorusGeometry(0.014, 0.004, 6, 12));
  const leftLug = new Mesh(lugGeo, lib.materials.brass);
  leftLug.position.set(-0.052, 0, 0.044);
  const rightLug = new Mesh(lugGeo, lib.materials.brass);
  rightLug.position.set(0.052, 0, 0.044);
  pouch.add(pouchCup, pouchBackPlate, pouchRim, leftLug, rightLug);
  root.add(pouch);

  // Subtle glowing grab-affordance halo (or soft-amber empty-pouch cue on Out-of-Shots)
  const haloMat = regM(new MeshBasicMaterial({
    color: 0xffd266,
    transparent: true,
    opacity: 0.45,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const grabHalo = new Mesh(regG(new TorusGeometry(0.096, 0.0048, 8, 32)), haloMat);
  grabHalo.position.copy(anchorPos);
  root.add(grabHalo);

  const reloadRingMat = regM(new MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const reloadRing = new Mesh(regG(new TorusGeometry(0.072, 0.0055, 8, 24)), reloadRingMat);
  pouch.add(reloadRing);

  const tetherMat = regM(new MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const tetherLine = new Mesh(regG(new CylinderGeometry(0.0038, 0.0065, 1, 8)), tetherMat);
  tetherLine.visible = false;
  root.add(tetherLine);

  const handGhostRing = new Mesh(regG(new TorusGeometry(0.036, 0.0035, 6, 18)), tetherMat);
  handGhostRing.visible = false;
  root.add(handGhostRing);

  const streakMat = regM(new MeshBasicMaterial({
    color: 0xffe29a,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const streakGeo = regG(new ConeGeometry(0.0038, 0.075, 5));
  const strainStreaks = [];
  for (let i = 0; i < STREAK_COUNT; i++) {
    const m = new Mesh(streakGeo, streakMat);
    m.visible = false;
    root.add(m);
    strainStreaks.push({ mesh: m, angle: (i / STREAK_COUNT) * Math.PI * 2 });
  }

  // Loaded ammo visual riding inside the leather cradle
  const orbHolder = new Group();
  pouch.add(orbHolder);
  const loadedOrbs = {
    iron: lib.buildAmmoOrbMesh('iron', AMMO_TYPES.iron.radius),
    split: lib.buildAmmoOrbMesh('split', AMMO_TYPES.split.radius),
    blast: lib.buildAmmoOrbMesh('blast', AMMO_TYPES.blast.radius),
  };
  for (const mesh of Object.values(loadedOrbs)) {
    orbHolder.add(mesh);
  }

  // ---- 4. 22-Pearl 3D Parabolic Aiming Arc + Projected Target Impact Ring ----
  const dotGeo = regG(new SphereGeometry(0.0115, 8, 6));
  const dotMat = regM(new MeshBasicMaterial({
    color: 0xffe89e,
    transparent: true,
    opacity: 0.88,
    toneMapped: false,
  }));
  const arcDots = [];
  for (let i = 0; i < ARC_COUNT; i++) {
    const m = new Mesh(dotGeo, dotMat);
    m.visible = false;
    m.renderOrder = 14;
    root.add(m);
    arcDots.push(m);
  }

  const targetRingGroup = new Group();
  targetRingGroup.visible = false;
  const targetOuterMat = regM(new MeshBasicMaterial({
    color: 0xffd266,
    transparent: true,
    opacity: 0.88,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const targetOuter = new Mesh(regG(new TorusGeometry(0.068, 0.0055, 8, 28)), targetOuterMat);
  const targetInner = new Mesh(regG(new SphereGeometry(0.014, 8, 6)), targetOuterMat);
  targetOuter.renderOrder = 15;
  targetInner.renderOrder = 15;
  targetRingGroup.add(targetOuter, targetInner);
  root.add(targetRingGroup);

  // ---- 5. Vertical Right-Frame Curated Shot Queue Rack ----
  // Displays the exact remaining queued 3D ammo silhouettes waiting behind the active pouch orb!
  const rackRoot = new Group();
  const rackX = halfW + 0.068;
  const rackY = 0.02;
  const rackZ = 0.056;
  rackRoot.position.set(rackX, rackY, rackZ);
  root.add(rackRoot);

  const slotStep = 0.088;
  const rackBottomY = -((MAX_QUEUE_SLOTS - 1) * slotStep) * 0.5;
  const spineH = MAX_QUEUE_SLOTS * slotStep + 0.055;
  const spineMesh = new Mesh(regG(new BoxGeometry(0.032, spineH, 0.024)), lib.materials.walnut);
  spineMesh.position.z = -0.014;
  rackRoot.add(spineMesh);

  // Brass bottom cradle lip + subtle glowing "next up" collar at slot 0 (bottom)
  const cradleLip = new Mesh(regG(new BoxGeometry(0.056, 0.014, 0.058)), lib.materials.brass);
  cradleLip.position.set(0, rackBottomY - 0.044, 0.012);
  rackRoot.add(cradleLip);

  const nextGlowMat = regM(new MeshBasicMaterial({
    color: 0xffd966,
    transparent: true,
    opacity: 0.65,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const nextGlowRing = new Mesh(regG(new TorusGeometry(0.040, 0.0042, 8, 22)), nextGlowMat);
  nextGlowRing.position.set(0, rackBottomY, 0.012);
  rackRoot.add(nextGlowRing);

  const slotCupGeo = regG(new CylinderGeometry(0.026, 0.030, 0.010, 12));
  const queueSlots = [];
  for (let i = 0; i < MAX_QUEUE_SLOTS; i++) {
    const ly = rackBottomY + i * slotStep;
    const cup = new Mesh(slotCupGeo, lib.materials.brass);
    cup.rotation.x = Math.PI * 0.5;
    cup.position.set(0, ly, 0.002);
    rackRoot.add(cup);

    const holder = new Group();
    holder.position.set(0, ly, 0.026);
    rackRoot.add(holder);

    const orbScale = i === 0 ? 0.031 : 0.027;
    const variants = {
      iron: lib.buildAmmoOrbMesh('iron', orbScale),
      split: lib.buildAmmoOrbMesh('split', orbScale),
      blast: lib.buildAmmoOrbMesh('blast', orbScale),
    };
    for (const m of Object.values(variants)) {
      m.visible = false;
      holder.add(m);
    }

    queueSlots.push({
      index: i,
      ly,
      curY: ly,
      cup,
      holder,
      variants,
      activeType: null,
      worldPos: new Vector3(rackX, rackY + ly, rackZ + 0.026),
    });
  }

  // ---- Rig Dynamic State ----
  let currentAmmo = 'iron';
  let loaded = true;
  let pulling = false;
  let emptyWarning = false;
  let tension = 0;
  let strain = 0;
  let lagDist = 0;
  let railY = defaultRailY;
  let targetRailY = defaultRailY;
  let reloadPopT = 0;
  let snapWhipEnergy = 0;
  let waitingQueueCount = 0;

  const pouchPos = anchorPos.clone();
  const handPos = anchorPos.clone();
  const springPos = anchorPos.clone();
  const springVel = new Vector3();

  const bandRestCol = new Color(0xd96e28);
  const bandHotCol = new Color(0xffb830);
  const bandMaxCol = new Color(0xff5a18);
  const bandEmissiveRest = new Color(0x3b1200);
  const bandEmissiveHot = new Color(0xff6b00);

  function updateAnchorTips(flexAmount) {
    for (const c of carriages) {
      c.carriage.position.y = railY;
      c.armPivot.rotation.y = c.side * flexAmount * 0.44;
      c.boltGlowMat.opacity = Math.max(0, (flexAmount - 0.35) * 1.15);

      const tip = c.side < 0 ? leftTip : rightTip;
      const angle = c.armPivot.rotation.y;
      const localX = -c.side * 0.018;
      const localZ = 0.092;
      const rotX = localX * Math.cos(angle) + localZ * Math.sin(angle);
      const rotZ = -localX * Math.sin(angle) + localZ * Math.cos(angle);
      tip.set(
        c.rx - c.side * 0.022 + rotX,
        railY,
        railZ + 0.014 + rotZ,
      );
    }
    anchorPos.set(0, railY, (leftTip.z + rightTip.z) * 0.5 + 0.015);
  }
  updateAnchorTips(0);

  function setAmmoType(type) {
    if (!AMMO_TYPES[type]) return;
    currentAmmo = type;
    for (const [k, m] of Object.entries(loadedOrbs)) {
      m.visible = loaded && k === currentAmmo;
    }
  }

  function setLoaded(isLoaded, animatePop = false) {
    loaded = isLoaded;
    if (isLoaded) emptyWarning = false;
    for (const [k, m] of Object.entries(loadedOrbs)) {
      m.visible = loaded && k === currentAmmo;
    }
    if (isLoaded && animatePop) {
      reloadPopT = 1.0;
    }
  }

  /**
   * Updates the vertical right-frame Curated Shot Queue Rack with the waiting ammo types.
   * Index 0 (bottom) is the next projectile to slide into the leather pouch!
   */
  function setShotQueue(waitingTypes = [], animateSlide = false) {
    const list = Array.isArray(waitingTypes) ? waitingTypes : [];
    waitingQueueCount = Math.min(MAX_QUEUE_SLOTS, list.length);
    for (let i = 0; i < MAX_QUEUE_SLOTS; i++) {
      const slot = queueSlots[i];
      const nextType = i < waitingQueueCount ? list[i] : null;
      slot.activeType = nextType;
      slot.cup.visible = i < Math.max(3, waitingQueueCount);
      for (const [k, m] of Object.entries(slot.variants)) {
        m.visible = Boolean(nextType && k === nextType);
      }
      if (animateSlide && nextType) {
        slot.curY = slot.ly + slotStep * 0.85;
      } else {
        slot.curY = slot.ly;
      }
      slot.holder.position.y = slot.curY;
    }
    nextGlowRing.visible = waitingQueueCount > 0;
  }

  function getActiveQueuePositions() {
    const pts = [];
    if (loaded) {
      pts.push(pouchPos.clone());
    }
    for (let i = 0; i < waitingQueueCount; i++) {
      pts.push(queueSlots[i].worldPos.clone());
    }
    return pts;
  }

  function setEmptyWarning(active) {
    emptyWarning = Boolean(active);
  }

  function setHeadHeight(headLocalY) {
    if (pulling) return;
    targetRailY = clampRailHeight(headLocalY, PH);
  }

  function positionSegmentedCord(cord, fromPos, toPos, thinFactor, vibAmp, time, sideSign) {
    _dir.subVectors(toPos, fromPos);
    _perp.set(-_dir.y, _dir.x, 0);
    if (_perp.lengthSq() < 1e-5) _perp.set(0, 1, 0);
    _perp.normalize();

    const rScale = Math.max(0.42, 1.0 - thinFactor * 0.48);

    for (let i = 0; i < CORD_SEGS; i++) {
      const t0 = i / CORD_SEGS;
      const t1 = (i + 1) / CORD_SEGS;
      const env0 = Math.sin(t0 * Math.PI);
      const env1 = Math.sin(t1 * Math.PI);

      const wave0 = Math.sin(time * 74 + t0 * 4.2 + sideSign) * vibAmp * env0;
      const wave1 = Math.sin(time * 74 + t1 * 4.2 + sideSign) * vibAmp * env1;

      _pA.lerpVectors(fromPos, toPos, t0).addScaledVector(_perp, wave0);
      _pB.lerpVectors(fromPos, toPos, t1).addScaledVector(_perp, wave1);

      _dir.subVectors(_pB, _pA);
      const segLen = Math.max(0.004, _dir.length());
      _mid.copy(_pA).addScaledVector(_dir, 0.5);

      const seg = cord.segs[i];
      seg.position.copy(_mid);
      _dir.divideScalar(segLen);
      _quat.setFromUnitVectors(UP, _dir);
      seg.quaternion.copy(_quat);
      seg.scale.set(rScale, segLen * 1.04, rScale);

      const glow = cord.glows[i];
      glow.visible = thinFactor > 0.35;
      if (glow.visible) {
        glow.position.copy(_mid);
        glow.quaternion.copy(_quat);
        glow.scale.set(rScale * 1.55, segLen * 1.04, rScale * 1.55);
      }
    }
  }

  function setPullPose(visualPull, handPull, launchInfo, pseudoInfo = null, targetBoxes = null, deckY = -0.45) {
    pulling = true;
    tension = launchInfo.tension;
    strain = pseudoInfo?.strain ?? Math.max(0, (tension - 0.42) / 0.58);
    lagDist = pseudoInfo?.lagDist ?? 0;

    pouchPos.set(
      anchorPos.x + visualPull.x,
      anchorPos.y + visualPull.y,
      anchorPos.z + visualPull.z,
    );
    handPos.set(
      anchorPos.x + handPull.x,
      anchorPos.y + handPull.y,
      anchorPos.z + handPull.z,
    );
    springPos.copy(pouchPos);
    springVel.set(0, 0, 0);

    if (launchInfo.canFire) {
      const pts = sampleTrajectoryArc(pouchPos, launchInfo.velocity, {
        gravity: -9.81,
        steps: ARC_COUNT,
        dt: 0.032,
        floorY: deckY,
        maxDepthZ: -3.4,
      });
      const hit = findArcHitTarget(pts, targetBoxes, deckY);
      const maxDotIdx = hit ? Math.min(pts.length, hit.index + 1) : pts.length;

      for (let i = 0; i < ARC_COUNT; i++) {
        const dot = arcDots[i];
        if (i < maxDotIdx) {
          const p = pts[i];
          dot.visible = true;
          dot.position.set(p.x, p.y, p.z);
          const fade = 1 - i / ARC_COUNT;
          dot.scale.setScalar(0.50 + fade * 0.78);
        } else {
          dot.visible = false;
        }
      }

      if (hit) {
        targetRingGroup.visible = true;
        targetRingGroup.position.set(hit.x, hit.y, hit.z);
        if (hit.hitType === 'floor') {
          targetRingGroup.rotation.set(-Math.PI * 0.5, 0, 0);
        } else {
          targetRingGroup.rotation.set(0, 0, 0);
        }
        const ringHex = hit.material === 'gem' ? 0x30f6ff : 0xffd86b;
        targetOuterMat.color.setHex(ringHex);
      } else {
        targetRingGroup.visible = false;
      }
    } else {
      for (let i = 0; i < ARC_COUNT; i++) arcDots[i].visible = false;
      targetRingGroup.visible = false;
    }
  }

  function releaseSnap(launchVel) {
    pulling = false;
    snapWhipEnergy = Math.max(0.55, tension);
    tension = 0;
    strain = 0;
    lagDist = 0;
    for (let i = 0; i < ARC_COUNT; i++) arcDots[i].visible = false;
    targetRingGroup.visible = false;
    tetherLine.visible = false;
    handGhostRing.visible = false;
    for (const s of strainStreaks) s.mesh.visible = false;

    springVel.set(
      (launchVel?.x ?? 0) * 0.42,
      (launchVel?.y ?? 0) * 0.42,
      Math.min(-3.8, (launchVel?.z ?? -5) * 0.58),
    );
  }

  function cancelPull() {
    pulling = false;
    tension = 0;
    strain = 0;
    lagDist = 0;
    for (let i = 0; i < ARC_COUNT; i++) arcDots[i].visible = false;
    targetRingGroup.visible = false;
    tetherLine.visible = false;
    handGhostRing.visible = false;
    for (const s of strainStreaks) s.mesh.visible = false;
  }

  function animateOrbMesh(mesh, time, phaseOff = 0) {
    if (!mesh || !mesh.visible) return;
    if (mesh.userData.clusterOrbit) {
      mesh.userData.clusterOrbit.rotation.z = time * 2.6 + phaseOff;
      mesh.userData.clusterOrbit.rotation.y = time * 1.4 + phaseOff;
    }
    if (mesh.userData.spark) {
      mesh.userData.spark.scale.setScalar(0.84 + Math.sin(time * 26 + phaseOff) * 0.34);
    }
  }

  function update(dt, time) {
    if (!pulling) {
      const kRail = 1 - Math.exp(-5.5 * dt);
      railY += (targetRailY - railY) * kRail;
    }

    const visualFlex = pulling ? tension : Math.max(0, snapWhipEnergy * 0.35);
    updateAnchorTips(visualFlex);

    if (!pulling) {
      const k = 320;
      const damp = 13.5;
      springVel.x += ((anchorPos.x - springPos.x) * k - springVel.x * damp) * dt;
      springVel.y += ((anchorPos.y - springPos.y) * k - springVel.y * damp) * dt;
      springVel.z += ((anchorPos.z - springPos.z) * k - springVel.z * damp) * dt;
      springPos.addScaledVector(springVel, dt);
      pouchPos.copy(springPos);
      snapWhipEnergy = Math.max(0, snapWhipEnergy - dt * 2.4);
    }

    const jitterMag = pulling ? Math.pow(Math.max(0, tension - 0.55) / 0.45, 1.5) * 0.0055 : 0;
    pouch.position.set(
      pouchPos.x + Math.sin(time * 95) * jitterMag,
      pouchPos.y + Math.cos(time * 113) * jitterMag,
      pouchPos.z,
    );

    if (pulling && pouchPos.distanceTo(anchorPos) > 0.015) {
      pouch.lookAt(pouch.parent.localToWorld(_mid.copy(anchorPos)));
    } else {
      pouch.rotation.set(0, 0, 0);
    }

    if (reloadPopT > 0) {
      reloadPopT = Math.max(0, reloadPopT - dt * 3.8);
      const u = 1 - reloadPopT;
      const sc = u < 0.65 ? (0.2 + (u / 0.65) * 0.98) : (1.18 - ((u - 0.65) / 0.35) * 0.18);
      orbHolder.scale.setScalar(sc);
      reloadRingMat.opacity = Math.sin(u * Math.PI) * 0.72;
      reloadRing.scale.setScalar(0.8 + u * 0.75);
    } else {
      orbHolder.scale.setScalar(1);
      reloadRingMat.opacity = 0;
    }

    const vibAmp = pulling
      ? Math.pow(Math.max(0, tension - 0.38) / 0.62, 1.4) * 0.0095
      : snapWhipEnergy * 0.018;

    const leftPouchAttach = _pA.set(pouch.position.x - 0.048, pouch.position.y, pouch.position.z + 0.025).clone();
    const rightPouchAttach = _pB.set(pouch.position.x + 0.048, pouch.position.y, pouch.position.z + 0.025).clone();
    positionSegmentedCord(leftCord, leftTip, leftPouchAttach, tension, vibAmp, time, 0);
    positionSegmentedCord(rightCord, rightTip, rightPouchAttach, tension, vibAmp, time, 2.1);

    if (tension < 0.7) {
      bandMat.color.lerpColors(bandRestCol, bandHotCol, tension / 0.7);
    } else {
      bandMat.color.lerpColors(bandHotCol, bandMaxCol, (tension - 0.7) / 0.3);
    }
    bandMat.emissive.lerpColors(bandEmissiveRest, bandEmissiveHot, tension);
    bandMat.emissiveIntensity = 0.32 + tension * 1.45;
    bandCoreMat.opacity = Math.max(0, (tension - 0.40) * 0.58);

    if (pulling && lagDist > 0.012) {
      tetherLine.visible = true;
      handGhostRing.visible = true;
      _dir.subVectors(handPos, pouch.position);
      const tLen = Math.max(0.01, _dir.length());
      tetherLine.position.copy(pouch.position).addScaledVector(_dir, 0.5);
      _dir.divideScalar(tLen);
      tetherLine.quaternion.setFromUnitVectors(UP, _dir);
      tetherLine.scale.set(1, tLen, 1);
      handGhostRing.position.copy(handPos);
      handGhostRing.rotation.z = time * 3.5;
      tetherMat.opacity = Math.min(0.75, strain * 0.72);
    } else {
      tetherLine.visible = false;
      handGhostRing.visible = false;
    }

    const showStreaks = pulling && tension > 0.48;
    streakMat.opacity = showStreaks ? ((tension - 0.48) / 0.52) * 0.65 : 0;
    for (let i = 0; i < STREAK_COUNT; i++) {
      const s = strainStreaks[i];
      s.mesh.visible = showStreaks;
      if (!showStreaks) continue;
      const cycle = ((time * (1.8 + tension * 2.2) + i * 0.31) % 1);
      const r = 0.22 * (1 - cycle) + 0.055;
      const ang = s.angle + time * 0.9;
      s.mesh.position.set(
        pouch.position.x + Math.cos(ang) * r,
        pouch.position.y + Math.sin(ang) * r,
        pouch.position.z + (1 - cycle) * 0.06,
      );
      _dir.subVectors(pouch.position, s.mesh.position).normalize();
      s.mesh.quaternion.setFromUnitVectors(UP, _dir);
      s.mesh.scale.set(0.8, 0.6 + tension * 0.8, 0.8);
    }

    if (targetRingGroup.visible) {
      targetOuter.scale.setScalar(0.92 + Math.sin(time * 8.5) * 0.12);
    }

    // Grab halo (gold when loaded & ready; soft pulsing amber when empty on Out-of-Shots!)
    grabHalo.visible = (!pulling && (loaded || emptyWarning));
    if (grabHalo.visible) {
      grabHalo.position.copy(anchorPos);
      if (emptyWarning && !loaded) {
        haloMat.color.setHex(0xff8c2b);
        const s = 1.04 + Math.sin(time * 7.5) * 0.14;
        grabHalo.scale.setScalar(s);
        haloMat.opacity = 0.50 + 0.28 * Math.sin(time * 7.5);
      } else {
        haloMat.color.setHex(0xffd266);
        const s = 1.0 + Math.sin(time * 3.4) * 0.08;
        grabHalo.scale.setScalar(s);
        haloMat.opacity = 0.34 + 0.16 * Math.sin(time * 3.4);
      }
    }

    // Animate loaded ammo silhouette inside the pouch
    animateOrbMesh(loadedOrbs[currentAmmo], time, 0);

    // Animate vertical right-frame Curated Shot Queue Rack sliding & silhouettes
    nextGlowRing.rotation.z = time * 1.4;
    const slideK = Math.min(1, dt * 12);
    for (let i = 0; i < MAX_QUEUE_SLOTS; i++) {
      const slot = queueSlots[i];
      slot.curY += (slot.ly - slot.curY) * slideK;
      slot.holder.position.y = slot.curY;
      slot.holder.rotation.y = time * 1.2 + i * 0.9;
      if (slot.activeType) {
        animateOrbMesh(slot.variants[slot.activeType], time, i * 1.1);
      }
    }
  }

  setAmmoType('iron');
  setShotQueue(['iron', 'iron', 'iron']);

  function dispose() {
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  }

  return {
    root,
    anchorPos,
    pouchPos,
    leftTip,
    rightTip,
    queueSlots,
    get railY() { return railY; },
    get currentAmmo() { return currentAmmo; },
    get loaded() { return loaded; },
    get pulling() { return pulling; },
    /** where the aim arc lands right now (wall-local), or null */
    get aimHit() { return targetRingGroup.visible ? targetRingGroup.position : null; },
    get tension() { return tension; },
    get waitingQueueCount() { return waitingQueueCount; },
    setHeadHeight,
    setAmmoType,
    setLoaded,
    setShotQueue,
    getActiveQueuePositions,
    setEmptyWarning,
    setPullPose,
    releaseSnap,
    cancelPull,
    update,
    dispose,
  };
}
