// Auto-Height Wall-Mounted Sliding Brass-Rail Slingshot Rig + Diegetic Wooden Signpost.
// Ported from src/games/slingshot/slingshot-rig.js with batched InstancedMesh cords and
// trajectory pearls for Quest 3 draw-call efficiency (< 28 total draw calls game-wide).
// - Twin vertical brushed-brass & walnut rails bolted to left/right edges of the PlayWall window.
// - Sliding brass anchor carriages smoothly track player eye height when idle and lock during draw.
// - Five-layer pseudo-haptics: Control-Display pouch lag, glowing hand tether, micro-tremor,
//   converging strain streaks, and 22-pearl aiming arc that gently brightens on target lock.
// - Minimal wooden signpost tucked on top-left of the slingshot frame showing Rescued + Best Streak.
import {
  Group, Mesh, InstancedMesh, CylinderGeometry, SphereGeometry, TorusGeometry,
  BoxGeometry, ConeGeometry, PlaneGeometry, OctahedronGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, TextureLoader,
  SRGBColorSpace, RepeatWrapping,
  Vector3, Quaternion, Matrix4, Color, AdditiveBlending,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Mixed indexed/non-indexed parts can't merge; flatten all when any lacks an index.
const mergeSafe = gs => mergeGeometries(gs.some(g => !g.index) ? gs.map(g => (g.index ? g.toNonIndexed() : g)) : gs);
import {
  AMMO_TYPES, GRAVITY, clampRailHeight, sampleTrajectoryArc, findArcTarget,
} from './ballistics.js';
import walnutWoodUrl from './assets/walnut_wood.webp?url';

const UP = new Vector3(0, 1, 0);
const _dir = new Vector3();
const _mid = new Vector3();
const _pA = new Vector3();
const _pB = new Vector3();
const _lAttach = new Vector3();
const _rAttach = new Vector3();
const _quat = new Quaternion();
const _perp = new Vector3();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _zeroScale = new Vector3(0, 0, 0);

const CORD_SEGS = 6;
const TOTAL_CORD_INST = CORD_SEGS * 2;
const ARC_COUNT = 22;
const STREAK_COUNT = 6;
const BEST_STREAK_KEY = 'playwall_sky_rescue_best_streak';

function getStore() {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
}

function buildAmmoVisual(type, regG, regM) {
  const g = new Group();
  if (type === 'berry') {
    const core = new Mesh(
      regG(new SphereGeometry(0.052, 14, 10)),
      regM(new MeshStandardMaterial({
        color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.42, roughness: 0.25, metalness: 0.1,
      })),
    );
    const ring = new Mesh(
      regG(new TorusGeometry(0.056, 0.0055, 6, 18)),
      regM(new MeshBasicMaterial({ color: 0xe0f2fe, toneMapped: false })),
    );
    ring.rotation.x = Math.PI * 0.35;
    g.add(core, ring);
    g.userData.spin = ring;
  } else if (type === 'split') {
    const berryMat = regM(new MeshStandardMaterial({
      color: 0xff6bd6, emissive: 0xd946ef, emissiveIntensity: 0.52, roughness: 0.22, metalness: 0.12,
    }));
    const orbit = new Group();
    const miniGeo = regG(new SphereGeometry(0.029, 10, 8));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const m = new Mesh(miniGeo, berryMat);
      m.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0);
      orbit.add(m);
    }
    g.add(orbit);
    g.userData.spin = orbit;
  } else {
    // Heavy Star-Bomb
    const starCore = new Mesh(
      regG(new OctahedronGeometry(0.068, 1)),
      regM(new MeshStandardMaterial({
        color: 0xffd43b, emissive: 0xff9f1c, emissiveIntensity: 0.72, roughness: 0.22, metalness: 0.3,
      })),
    );
    const halo = new Mesh(
      regG(new TorusGeometry(0.082, 0.007, 6, 20)),
      regM(new MeshBasicMaterial({
        color: 0xfff3a1, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
      })),
    );
    g.add(starCore, halo);
    g.userData.spin = starCore;
  }
  return g;
}

export function createSlingshotRig({ PW, PH, freeGroup }) {
  const root = new Group();
  freeGroup.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
  const regT = t => { if (t) ownedTexs.push(t); return t; };

  // Materials (self-contained, ported brass/walnut/leather look)
  const brassMat = regM(new MeshStandardMaterial({
    color: 0xd9aa4c, roughness: 0.28, metalness: 0.85,
  }));
  const walnutMat = regM(new MeshStandardMaterial({
    color: 0xffffff, roughness: 0.58, metalness: 0.06,
  }));
  const leatherMat = regM(new MeshStandardMaterial({
    color: 0x734124, roughness: 0.72, metalness: 0.05,
  }));
  let rigDisposed = false;
  try {
    new TextureLoader().load(walnutWoodUrl, (tex) => {
      if (rigDisposed) { tex.dispose(); return; }
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      regT(tex);
      walnutMat.map = tex;
      walnutMat.needsUpdate = true;
    });
  } catch { walnutMat.color.setHex(0x5c3a21); }

  // ---- 1. Twin Vertical Brass & Walnut Rails (Merged Static Rails = 2 draw calls!) ----
  const halfW = PW * 0.5;
  const railSpanH = Math.max(0.46, PH * 0.66);
  const railCenterY = -PH * 0.08;
  const railZ = 0.022;
  const defaultRailY = clampRailHeight(null, PH);

  const staticBrassParts = [];
  const staticWalnutParts = [];

  for (const side of [-1, 1]) {
    const rx = side * (halfW - 0.006);
    const rod = new CylinderGeometry(0.011, 0.011, railSpanH, 10);
    rod.translate(rx, railCenterY, railZ);
    staticBrassParts.push(rod);

    for (const endSign of [-1, 1]) {
      const mount = new BoxGeometry(0.044, 0.036, 0.056);
      mount.translate(rx - side * 0.006, railCenterY + endSign * (railSpanH * 0.5 + 0.012), railZ);
      staticWalnutParts.push(mount);

      const bolt = new CylinderGeometry(0.008, 0.008, 0.014, 8);
      bolt.rotateX(Math.PI * 0.5);
      bolt.translate(rx - side * 0.006, railCenterY + endSign * (railSpanH * 0.5 + 0.012), railZ + 0.030);
      staticBrassParts.push(bolt);
    }
  }
  const mergedBrassRails = regG(mergeSafe(staticBrassParts));
  const mergedWalnutMounts = regG(mergeSafe(staticWalnutParts));
  staticBrassParts.forEach(g => g.dispose());
  staticWalnutParts.forEach(g => g.dispose());
  root.add(new Mesh(mergedBrassRails, brassMat));
  root.add(new Mesh(mergedWalnutMounts, walnutMat));

  // Sliding Carriages (Left & Right)
  const carriageBrassGeo = (() => {
    const sleeve = new CylinderGeometry(0.018, 0.018, 0.082, 10);
    const arm = new CylinderGeometry(0.011, 0.015, 0.095, 8);
    arm.rotateX(Math.PI * 0.5);
    arm.translate(0, 0, 0.048);
    const eyelet = new TorusGeometry(0.022, 0.006, 6, 14);
    eyelet.rotateY(Math.PI * 0.5);
    eyelet.translate(0, 0, 0.096);
    const m = regG(mergeSafe([sleeve, arm, eyelet]));
    sleeve.dispose(); arm.dispose(); eyelet.dispose();
    return m;
  })();
  const carriageHousingGeo = regG(new BoxGeometry(0.046, 0.072, 0.058));

  const carriages = [];
  for (const side of [-1, 1]) {
    const rx = side * (halfW - 0.006);
    const carriage = new Group();
    carriage.position.set(rx, defaultRailY, railZ);
    root.add(carriage);

    const housing = new Mesh(carriageHousingGeo, walnutMat);
    housing.position.x = -side * 0.012;
    carriage.add(housing);

    const armPivot = new Group();
    armPivot.position.set(-side * 0.016, 0, 0.010);
    carriage.add(armPivot);
    armPivot.add(new Mesh(carriageBrassGeo, brassMat));

    carriages.push({ side, rx, carriage, armPivot });
  }

  // ---- 2. Batched Articulated Elastic Bands (2 InstancedMeshes = 2 draw calls!) ----
  const segGeo = regG(new CylinderGeometry(0.0125, 0.0125, 1, 7));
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
  const cordMesh = new InstancedMesh(segGeo, bandMat, TOTAL_CORD_INST);
  const cordGlowMesh = new InstancedMesh(segGeo, bandCoreMat, TOTAL_CORD_INST);
  cordMesh.frustumCulled = false;
  cordGlowMesh.frustumCulled = false;
  root.add(cordMesh, cordGlowMesh);

  // ---- 3. Sculpted Stitched Leather Cradle + Pseudo-Haptic Tether ----
  const restZ = 0.115;
  const anchorPos = new Vector3(0, defaultRailY, restZ);
  const leftTip = new Vector3(-(halfW - 0.044), defaultRailY, restZ);
  const rightTip = new Vector3(halfW - 0.044, defaultRailY, restZ);

  const pouch = new Group();
  pouch.position.copy(anchorPos);
  const pouchCup = new Mesh(regG(new BoxGeometry(0.092, 0.080, 0.018)), leatherMat);
  pouchCup.position.z = 0.056;
  const pouchBrassGeo = (() => {
    const back = new BoxGeometry(0.072, 0.060, 0.008);
    back.translate(0, 0, 0.066);
    const rim = new TorusGeometry(0.054, 0.0065, 6, 18);
    rim.translate(0, 0, 0.036);
    const m = regG(mergeSafe([back, rim]));
    back.dispose(); rim.dispose();
    return m;
  })();
  pouch.add(pouchCup, new Mesh(pouchBrassGeo, brassMat));
  root.add(pouch);

  const haloMat = regM(new MeshBasicMaterial({
    color: 0xffd266,
    transparent: true,
    opacity: 0.42,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const grabHalo = new Mesh(regG(new TorusGeometry(0.096, 0.0048, 6, 28)), haloMat);
  grabHalo.position.copy(anchorPos);
  root.add(grabHalo);

  const tetherMat = regM(new MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const tetherLine = new Mesh(regG(new CylinderGeometry(0.0038, 0.0065, 1, 6)), tetherMat);
  tetherLine.visible = false;
  root.add(tetherLine);

  const streakMat = regM(new MeshBasicMaterial({
    color: 0xffe29a,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const streakGeo = regG(new ConeGeometry(0.0038, 0.075, 5));
  const streakInst = new InstancedMesh(streakGeo, streakMat, STREAK_COUNT);
  streakInst.frustumCulled = false;
  streakInst.visible = false;
  root.add(streakInst);

  // Loaded ammo visual riding inside the leather cradle
  const orbHolder = new Group();
  pouch.add(orbHolder);
  const loadedOrbs = {
    berry: buildAmmoVisual('berry', regG, regM),
    split: buildAmmoVisual('split', regG, regM),
    star: buildAmmoVisual('star', regG, regM),
  };
  for (const mesh of Object.values(loadedOrbs)) orbHolder.add(mesh);

  // ---- 4. 22-Pearl 3D Aiming Arc (1 InstancedMesh) + Target Impact Ring ----
  const dotGeo = regG(new SphereGeometry(0.015, 7, 5));
  const dotMat = regM(new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  }));
  const arcInst = new InstancedMesh(dotGeo, dotMat, ARC_COUNT);
  arcInst.frustumCulled = false;
  arcInst.visible = false;
  arcInst.renderOrder = 14;
  root.add(arcInst);

  const targetRingMat = regM(new MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.9,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const targetRing = new Mesh(regG(new TorusGeometry(0.16, 0.014, 6, 24)), targetRingMat);
  targetRing.visible = false;
  targetRing.renderOrder = 15;
  root.add(targetRing);

  // ---- 5. Compact Zero-Text Corner Counter (Flumpkin Icon + Count | Gold Star + Best Streak) ----
  // Tucked tightly onto the top-left corner of the window frame so it never blocks airborne targets.
  const signW = Math.min(0.165, PW * 0.132);
  const signH = signW * 0.40;
  const signGroup = new Group();
  signGroup.position.set(-halfW + signW * 0.5 + 0.006, PH * 0.5 + signH * 0.14, 0.028);
  root.add(signGroup);

  const signCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let signTex = null;
  if (signCanvas) {
    signCanvas.width = 256;
    signCanvas.height = 104;
    signTex = regT(new CanvasTexture(signCanvas));
    signTex.colorSpace = SRGBColorSpace;
  }

  let rescuedShown = -1;
  let bestStreak = Number(getStore()?.getItem(BEST_STREAK_KEY) ?? 0) || 0;
  let signPop = 0;

  function drawRoundedCapsule(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  // Round sign: left = Flumpkins saved this round (n/10), right = stars earned in total
  let roundSaved = 0, roundGoal = 10, starsShown = 0;
  function drawSign() {
    if (!signCanvas) return;
    const g = signCanvas.getContext('2d');
    const W = signCanvas.width;
    const H = signCanvas.height;
    g.clearRect(0, 0, W, H);

    // Compact dark-slate capsule with thin brushed-brass hairline border (no bulky wooden board)
    drawRoundedCapsule(g, 4, 4, W - 8, H - 8, (H - 8) * 0.48);
    g.fillStyle = 'rgba(18, 24, 40, 0.78)';
    g.fill();
    g.strokeStyle = 'rgba(217, 170, 76, 0.90)';
    g.lineWidth = 4;
    g.stroke();

    // Left: Tiny StarSoot Flumpkin silhouette icon + clean rescued count (zero text)
    const fx = 42;
    const fy = H * 0.51;
    const fr = 21;
    // Fuzzy silhouette spikes
    g.fillStyle = '#0e1118';
    g.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const rr = i % 2 === 0 ? fr + 4.5 : fr - 1.5;
      const px = fx + Math.cos(a) * rr;
      const py = fy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(186, 224, 255, 0.55)';
    g.lineWidth = 2;
    g.stroke();
    // Expressive bright white oval eyes + crisp dark pupils
    for (const side of [-1, 1]) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(fx + side * 6.5, fy - 1.5, 4.4, 6.2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.arc(fx + side * 6.5, fy - 1.2, 2.3, 0, Math.PI * 2);
      g.fill();
    }

    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = '700 36px system-ui, -apple-system, sans-serif';
    g.fillStyle = '#f8fafc';
    g.fillText(`${roundSaved}/${roundGoal}`, 70, H * 0.53);

    // Subtle hairline divider
    g.strokeStyle = 'rgba(217, 170, 76, 0.42)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(W * 0.55, 22);
    g.lineTo(W * 0.55, H - 22);
    g.stroke();

    // Right: Crisp gold 5-point star icon + clean streak/best number
    const sx = W * 0.665;
    const sy = H * 0.51;
    const sr = 20;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? sr * 0.46 : sr;
      const px = sx + Math.cos(a) * rr;
      const py = sy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = '#ffd43b';
    g.fill();
    g.strokeStyle = '#d98a18';
    g.lineWidth = 2.5;
    g.stroke();

    g.textAlign = 'left';
    g.font = `700 ${starsShown >= 100 ? 32 : 38}px system-ui, -apple-system, sans-serif`;
    g.fillStyle = '#ffe58f';
    g.fillText(String(starsShown), W * 0.765, H * 0.53);

    if (signTex) signTex.needsUpdate = true;
  }

  const signFace = new Mesh(
    regG(new PlaneGeometry(signW, signH)),
    regM(new MeshBasicMaterial({
      map: signTex,
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })),
  );
  signFace.renderOrder = 16;
  signGroup.add(signFace);
  drawSign();
  rescuedShown = 0;

  function setScore(rescued, streak) {
    let changed = false;
    if (streak > bestStreak) {
      bestStreak = streak;
      changed = true;
      try { getStore()?.setItem(BEST_STREAK_KEY, String(bestStreak)); } catch { /* ignore */ }
    }
    if (rescued !== rescuedShown) {
      if (rescued > rescuedShown) signPop = 1.0;
      rescuedShown = rescued;
      changed = true;
    }
    if (changed) drawSign();
  }

  function setRound(saved, goal, stars) {
    if (saved > roundSaved || stars > starsShown) signPop = 1.0;
    roundSaved = saved; roundGoal = goal; starsShown = stars;
    drawSign();
  }

  // ---- Dynamic Rig State ----
  let currentAmmo = 'berry';
  let loaded = true;
  let pulling = false;
  let tension = 0;
  let strain = 0;
  let lagDist = 0;
  let railY = defaultRailY;
  let targetRailY = defaultRailY;
  let reloadPopT = 0;
  let snapWhipEnergy = 0;

  const pouchPos = anchorPos.clone();
  const handPos = anchorPos.clone();
  const springPos = anchorPos.clone();
  const springVel = new Vector3();

  const bandRestCol = new Color(0xd96e28);
  const bandHotCol = new Color(0xffb830);
  const bandMaxCol = new Color(0xff5a18);
  const bandEmissiveRest = new Color(0x3b1200);
  const bandEmissiveHot = new Color(0xff6b00);
  const arcBaseCol = new Color(0xe0f2fe);
  const arcLockCol = new Color(0xffe066);

  // Pre-allocated arc scratch points
  const arcPts = Array.from({ length: ARC_COUNT }, () => ({ x: 0, y: 0, z: 0, t: 0 }));
  const arcHitScratch = { x: 0, y: 0, z: 0, index: 0, kind: 'balloon' };

  function updateAnchorTips(flexAmount) {
    for (const c of carriages) {
      c.carriage.position.y = railY;
      c.armPivot.rotation.y = c.side * flexAmount * 0.44;
      const tip = c.side < 0 ? leftTip : rightTip;
      const angle = c.armPivot.rotation.y;
      const localZ = 0.096;
      const rotX = localZ * Math.sin(angle);
      const rotZ = localZ * Math.cos(angle);
      tip.set(c.rx - c.side * 0.016 + rotX, railY, railZ + 0.010 + rotZ);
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
    for (const [k, m] of Object.entries(loadedOrbs)) {
      m.visible = loaded && k === currentAmmo;
    }
    if (isLoaded && animatePop) reloadPopT = 1.0;
  }

  function setHeadHeight(headLocalY) {
    if (pulling) return;
    targetRailY = clampRailHeight(headLocalY, PH);
  }

  function updateCordInstances(fromPos, toPos, thinFactor, vibAmp, time, sideSign, baseIdx) {
    _dir.subVectors(toPos, fromPos);
    _perp.set(-_dir.y, _dir.x, 0);
    if (_perp.lengthSq() < 1e-5) _perp.set(0, 1, 0);
    _perp.normalize();
    const rScale = Math.max(0.42, 1.0 - thinFactor * 0.48);

    for (let i = 0; i < CORD_SEGS; i++) {
      const t0 = i / CORD_SEGS;
      const t1 = (i + 1) / CORD_SEGS;
      const wave0 = Math.sin(time * 74 + t0 * 4.2 + sideSign) * vibAmp * Math.sin(t0 * Math.PI);
      const wave1 = Math.sin(time * 74 + t1 * 4.2 + sideSign) * vibAmp * Math.sin(t1 * Math.PI);

      _pA.lerpVectors(fromPos, toPos, t0).addScaledVector(_perp, wave0);
      _pB.lerpVectors(fromPos, toPos, t1).addScaledVector(_perp, wave1);

      _dir.subVectors(_pB, _pA);
      const segLen = Math.max(0.004, _dir.length());
      _mid.copy(_pA).addScaledVector(_dir, 0.5);
      _dir.divideScalar(segLen);
      _quat.setFromUnitVectors(UP, _dir);

      _scale.set(rScale, segLen * 1.04, rScale);
      _mat4.compose(_mid, _quat, _scale);
      cordMesh.setMatrixAt(baseIdx + i, _mat4);

      if (thinFactor > 0.35) {
        _scale.set(rScale * 1.55, segLen * 1.04, rScale * 1.55);
        _mat4.compose(_mid, _quat, _scale);
      } else {
        _mat4.compose(_mid, _quat, _zeroScale);
      }
      cordGlowMesh.setMatrixAt(baseIdx + i, _mat4);
    }
  }

  function setPullPose(visualPull, handPull, launchInfo, pseudoInfo = null, activeTargets = null, meadowY = -2.2) {
    pulling = true;
    tension = launchInfo.tension;
    strain = pseudoInfo?.strain ?? Math.max(0, (tension - 0.42) / 0.58);
    lagDist = pseudoInfo?.lagDist ?? 0;

    pouchPos.set(anchorPos.x + visualPull.x, anchorPos.y + visualPull.y, anchorPos.z + visualPull.z);
    handPos.set(anchorPos.x + handPull.x, anchorPos.y + handPull.y, anchorPos.z + handPull.z);
    springPos.copy(pouchPos);
    springVel.set(0, 0, 0);

    if (launchInfo.canFire) {
      const count = sampleTrajectoryArc(pouchPos, launchInfo.velocity, {
        gravity: GRAVITY,
        steps: ARC_COUNT,
        dt: 0.028,
        floorY: meadowY,
        maxDepthZ: -9.8,
      }, arcPts);

      const hit = findArcTarget(arcPts, count, activeTargets, arcHitScratch);
      const maxDotIdx = hit ? Math.min(count, hit.index + 1) : count;

      arcInst.visible = true;
      dotMat.color.copy(hit ? arcLockCol : arcBaseCol);
      dotMat.opacity = hit ? 0.92 : 0.56;

      _quat.identity();
      for (let i = 0; i < ARC_COUNT; i++) {
        if (i < maxDotIdx) {
          const p = arcPts[i];
          const fade = 1 - i / ARC_COUNT;
          const sc = (0.65 + fade * 0.95) * (hit ? 1.18 : 1.0);
          _mid.set(p.x, p.y, p.z);
          _scale.setScalar(sc);
          _mat4.compose(_mid, _quat, _scale);
        } else {
          _mat4.compose(anchorPos, _quat, _zeroScale);
        }
        arcInst.setMatrixAt(i, _mat4);
      }
      arcInst.instanceMatrix.needsUpdate = true;

      if (hit) {
        targetRing.visible = true;
        targetRing.position.set(hit.x, hit.y, hit.z);
        targetRingMat.color.setHex(
          hit.kind === 'crate' ? 0xff4d4d : (hit.kind === 'airship' ? 0xffa94d : 0xffe066),
        );
      } else {
        targetRing.visible = false;
      }
    } else {
      arcInst.visible = false;
      targetRing.visible = false;
    }
  }

  function releaseSnap(launchVel) {
    pulling = false;
    snapWhipEnergy = Math.max(0.55, tension);
    tension = 0;
    strain = 0;
    lagDist = 0;
    arcInst.visible = false;
    targetRing.visible = false;
    tetherLine.visible = false;
    streakInst.visible = false;

    springVel.set(
      (launchVel?.x ?? 0) * 0.25,
      (launchVel?.y ?? 0) * 0.25,
      Math.min(-3.8, (launchVel?.z ?? -8) * 0.32),
    );
  }

  function cancelPull() {
    pulling = false;
    tension = 0;
    strain = 0;
    lagDist = 0;
    arcInst.visible = false;
    targetRing.visible = false;
    tetherLine.visible = false;
    streakInst.visible = false;
  }

  function triggerCatchRecoil() {
    reloadPopT = 1.0;
    snapWhipEnergy = Math.max(snapWhipEnergy, 0.45);
    if (!pulling) {
      springVel.set(0, -0.55, 2.6);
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

    // Overcharge Golden Telegraph (>= 92% draw): orb flares & pulses golden!
    const overcharged = pulling && tension >= 0.92;
    if (reloadPopT > 0) {
      reloadPopT = Math.max(0, reloadPopT - dt * 3.8);
      const u = 1 - reloadPopT;
      const sc = u < 0.65 ? (0.2 + (u / 0.65) * 0.98) : (1.18 - ((u - 0.65) / 0.35) * 0.18);
      orbHolder.scale.setScalar(sc);
    } else if (overcharged) {
      orbHolder.scale.setScalar(1.16 + Math.sin(time * 18) * 0.09);
      dotMat.color.setHex(0xffd43b);
      dotMat.opacity = 0.96;
    } else {
      orbHolder.scale.setScalar(1);
    }

    // Spin loaded orb detail (faster when overcharged!)
    const activeOrb = loadedOrbs[currentAmmo];
    if (activeOrb?.visible && activeOrb.userData.spin) {
      const spinMul = overcharged ? 3.2 : 1.0;
      activeOrb.userData.spin.rotation.z = time * 2.4 * spinMul;
      activeOrb.userData.spin.rotation.y = time * 1.4 * spinMul;
    }

    const vibAmp = pulling
      ? Math.pow(Math.max(0, tension - 0.38) / 0.62, 1.4) * 0.0095
      : snapWhipEnergy * 0.018;

    _lAttach.set(pouch.position.x - 0.048, pouch.position.y, pouch.position.z + 0.025);
    _rAttach.set(pouch.position.x + 0.048, pouch.position.y, pouch.position.z + 0.025);
    updateCordInstances(leftTip, _lAttach, tension, vibAmp, time, 0, 0);
    updateCordInstances(rightTip, _rAttach, tension, vibAmp, time, 2.1, CORD_SEGS);
    cordMesh.instanceMatrix.needsUpdate = true;
    cordGlowMesh.instanceMatrix.needsUpdate = true;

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
      _dir.subVectors(handPos, pouch.position);
      const tLen = Math.max(0.01, _dir.length());
      tetherLine.position.copy(pouch.position).addScaledVector(_dir, 0.5);
      _dir.divideScalar(tLen);
      tetherLine.quaternion.setFromUnitVectors(UP, _dir);
      tetherLine.scale.set(1, tLen, 1);
      tetherMat.opacity = Math.min(0.75, strain * 0.72);
    } else {
      tetherLine.visible = false;
    }

    const showStreaks = pulling && tension > 0.48;
    streakInst.visible = showStreaks;
    if (showStreaks) {
      streakMat.opacity = ((tension - 0.48) / 0.52) * 0.65;
      for (let i = 0; i < STREAK_COUNT; i++) {
        const cycle = ((time * (1.8 + tension * 2.2) + i * 0.31) % 1);
        const r = 0.22 * (1 - cycle) + 0.055;
        const ang = (i / STREAK_COUNT) * Math.PI * 2 + time * 0.9;
        _mid.set(
          pouch.position.x + Math.cos(ang) * r,
          pouch.position.y + Math.sin(ang) * r,
          pouch.position.z + (1 - cycle) * 0.06,
        );
        _dir.subVectors(pouch.position, _mid).normalize();
        _quat.setFromUnitVectors(UP, _dir);
        _scale.set(0.8, 0.6 + tension * 0.8, 0.8);
        _mat4.compose(_mid, _quat, _scale);
        streakInst.setMatrixAt(i, _mat4);
      }
      streakInst.instanceMatrix.needsUpdate = true;
    }

    if (targetRing.visible) {
      targetRing.scale.setScalar(0.92 + Math.sin(time * 9.0) * 0.14);
    }

    grabHalo.visible = !pulling && loaded;
    if (grabHalo.visible) {
      grabHalo.position.copy(anchorPos);
      const spec = AMMO_TYPES[currentAmmo];
      haloMat.color.setHex(spec?.glow ?? 0xffd266);
      grabHalo.scale.setScalar(1.0 + Math.sin(time * 3.4) * 0.08);
      haloMat.opacity = 0.34 + 0.16 * Math.sin(time * 3.4);
    }

    if (signPop > 0) {
      signPop = Math.max(0, signPop - dt * 3.8);
      signGroup.scale.setScalar(1 + Math.sin(signPop * Math.PI) * 0.18);
    } else {
      signGroup.scale.setScalar(1);
    }
  }

  setAmmoType('berry');

  function dispose() {
    rigDisposed = true;
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
  }

  return {
    setRound,
    root,
    anchorPos,
    pouchPos,
    leftTip,
    rightTip,
    get railY() { return railY; },
    get currentAmmo() { return currentAmmo; },
    get loaded() { return loaded; },
    get pulling() { return pulling; },
    get tension() { return tension; },
    get bestStreak() { return bestStreak; },
    setHeadHeight,
    setAmmoType,
    setLoaded,
    setScore,
    setPullPose,
    releaseSnap,
    cancelPull,
    triggerCatchRecoil,
    update,
    dispose,
  };
}
