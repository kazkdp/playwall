// Approaching Sculptural Glass & Self-Contained Chamfered Cube Director (group, stencil 0x80).
// Renders ALL intact obstacles & targets in 5 lightweight draw calls:
//   1. 45-degree beveled multi-pane architectural glass pool with Impact-Point Voronoi Fracture
//      attribute `aCrack = (hitU, hitV, crackLevel, seed)` & localized neighbor spring recoil
//   2. Self-contained Chamfered Glass Cube outer shells (zero exterior orbiting rings!)
//   3. Glowing internal crystal core cubes nestled inside each glass cube
//   4. Subtle contained light-bleed aura around glass cubes & pier switch discs
//   5. Circular luminous gallery pier switch discs
import {
  InstancedMesh,
  InstancedBufferAttribute,
  MeshStandardMaterial,
  Matrix4,
  Quaternion,
  Euler,
  Vector2,
  Vector3,
  Color,
} from '@iwsdk/core';
import {
  applyPortalStencil,
  createFakeCrystalGlassMaterial,
  createHotCoreMaterial,
  createAnalyticalGlowMaterial,
  createOpticalBeamMaterial,
  buildChamferedBoxGeometry,
  buildSwitchDiscGeometry,
  buildQuadGeometry,
} from './materials.js';
import {
  ZONES,
  segmentSphereHit,
  segmentZBoxHit,
  BREACH_HANDOFF_Z,
  BREACH_HOVER_LIFE,
  BREACH_FADE_WINDOW,
  computeBreachTargetZ,
  stepBreacherMotion,
  isHandTouchingCube,
  patternPoolForSkillTier,
  waveCooldownForSkillAndComfort,
  signaturePatternForZone,
  computeIrisApertureOffset,
} from './zones.js';

const GLASS_CAP = 72;    // 2x2 / 3x1 multi-pane walls, Iris shutters, Domino blades & Giant Glass Gates
const TARGET_CAP = 48;   // self-contained chamfered glass cubes inside gallery
const BREACH_CAP = 8;    // Dual-Dimension breached cubes + Start/Replay Prism in real room proscenium
const SWITCH_CAP = 16;   // circular gallery pier switch discs
const BEAM_CAP = 24;     // flowing optical resonance light filaments (Switch->Door, Keystone->Echo, Domino)
const SPAWN_Z = -18.6;

const _mat = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scl = new Vector3();
const _dir = new Vector3();
const _yAxis = new Vector3(0, 1, 0);
const _col = new Color();
const _hotWhite = new Color(0xfff9ee);
const _zeroMat = new Matrix4().makeScale(0, 0, 0);
const _hitOut = { u: 0, v: 0, x: 0, y: 0, z: 0 };

const KIND = {
  GLASS_BARRIER: 'glass',
  GLASS_SLIDE: 'slide',
  GLASS_WINDMILL: 'windmill',
  BLAST_DOOR: 'blast_door',
  GATE_PANE: 'gate_pane',
  IRIS_SHUTTER: 'iris_shutter',
  DOMINO_BLADE: 'domino_blade',
  STREAK_CUBE: 'streak',
  KEYSTONE: 'keystone',
  MOBILE_CUBE: 'chandelier',
  GOLDEN_CUBE: 'golden',
  IRIS_CORE: 'iris_core',
  DOMINO_TRIGGER: 'domino_trigger',
  DOOR_SWITCH: 'switch',
  MENU_PRISM: 'menu_prism',
};

export function createObstacleDirector({ PW, PH, group, free = null, occludedParent = null, envMap = null, useDepthWindow = false }) {
  const spanX = PW * 0.44;
  const wallHalfSize = new Vector2(PW * 0.505, PH * 0.505);
  const bandMinY = -PH * 0.24;
  const bandMaxY = PH * 0.28;
  const bandMidY = (bandMinY + bandMaxY) * 0.5;
  const bandH = bandMaxY - bandMinY;

  const orderSwitch = useDepthWindow ? 6 : -10;
  const orderCore = useDepthWindow ? 7 : -9;
  const orderGlass = useDepthWindow ? 8 : -8;
  const orderCubeShell = useDepthWindow ? 8 : -7;
  const orderHalo = useDepthWindow ? 9 : -4;

  // ---- 1. 45-Degree Beveled Multi-Pane Glass Pool + Voronoi Fracture Attr (1 draw call) ----
  const glassGeo = buildChamferedBoxGeometry(0.048);
  const crackArr = new Float32Array(GLASS_CAP * 4);
  const crackAttr = new InstancedBufferAttribute(crackArr, 4);
  glassGeo.setAttribute('aCrack', crackAttr);

  const glassMat = createFakeCrystalGlassMaterial({
    envMap,
    opacity: 0.17,
    wallCrossing: false,
    stenciled: true,
    useCrackAttr: true,
    cubeShellMode: false,
    glintMode: false,
    key: 'gallery_bevel_glass',
  });
  const glassMesh = new InstancedMesh(glassGeo, glassMat, GLASS_CAP);
  glassMesh.frustumCulled = false;
  glassMesh.renderOrder = orderGlass;
  group.add(glassMesh);

  // ---- 2. Self-Contained Chamfered Glass Cube: Glowing Internal Core (1 draw call, opaque) ----
  const coreGeo = buildChamferedBoxGeometry(0.14);
  const coreMat = createHotCoreMaterial({
    wallCrossing: false,
    stenciled: true,
    rimBoost: 0.72,
    key: 'cube_inner_cores',
  });
  const coreMesh = new InstancedMesh(coreGeo, coreMat, TARGET_CAP);
  coreMesh.frustumCulled = false;
  coreMesh.renderOrder = orderCore;
  group.add(coreMesh);

  // ---- 3. Self-Contained Chamfered Glass Cube: Outer Clearcoat Glass Shell (1 draw call, transparent) ----
  const shellGeo = buildChamferedBoxGeometry(0.15);
  const shellMat = createFakeCrystalGlassMaterial({
    envMap,
    opacity: 0.24,
    wallCrossing: false,
    stenciled: true,
    useCrackAttr: false,
    cubeShellMode: true,
    glintMode: false,
    key: 'cube_outer_shells',
  });
  const shellMesh = new InstancedMesh(shellGeo, shellMat, TARGET_CAP);
  shellMesh.frustumCulled = false;
  shellMesh.renderOrder = orderCubeShell;
  group.add(shellMesh);

  // ---- 4. Soft Contained Light-Bleed Aura for Cubes & Pier Switches (1 draw call) ----
  const haloCap = TARGET_CAP + SWITCH_CAP;
  const haloGeo = buildQuadGeometry();
  const haloMat = createAnalyticalGlowMaterial({
    wallCrossing: false,
    stenciled: true,
    ringMode: false,
  });
  const haloMesh = new InstancedMesh(haloGeo, haloMat, haloCap);
  haloMesh.frustumCulled = false;
  haloMesh.renderOrder = orderHalo;
  group.add(haloMesh);

  // ---- 5. Circular Luminous Gallery Pier Switch Discs (1 draw call) ----
  const switchGeo = buildSwitchDiscGeometry();
  const switchMat = applyPortalStencil(new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.78,
    envMap,
    envMapIntensity: 1.45,
    fog: false,
  }));
  const switchMesh = new InstancedMesh(switchGeo, switchMat, SWITCH_CAP);
  switchMesh.frustumCulled = false;
  switchMesh.renderOrder = orderSwitch;
  group.add(switchMesh);

  // ---- 6. Dual-Dimension Wall-Crossing Breacher & Menu Prism Pool in `free` (cap 8, +3 lightweight draw calls) ----
  const breachSolidParent = occludedParent || free || group;
  const breachGlowParent = free || group;
  const breachCoreMat = createHotCoreMaterial({
    wallCrossing: true,
    wallHalfSize,
    stenciled: false,
    rimBoost: 0.78,
    key: 'breach_inner_cores',
  });
  const breachCoreMesh = new InstancedMesh(coreGeo, breachCoreMat, BREACH_CAP);
  breachCoreMesh.frustumCulled = false;
  breachCoreMesh.renderOrder = 14;
  breachSolidParent.add(breachCoreMesh);

  const breachShellMat = createFakeCrystalGlassMaterial({
    envMap,
    opacity: 0.28,
    wallCrossing: true,
    wallHalfSize,
    stenciled: false,
    useCrackAttr: false,
    cubeShellMode: true,
    glintMode: false,
    key: 'breach_outer_shells',
  });
  const breachShellMesh = new InstancedMesh(shellGeo, breachShellMat, BREACH_CAP);
  breachShellMesh.frustumCulled = false;
  breachShellMesh.renderOrder = 15;
  breachSolidParent.add(breachShellMesh);

  const breachHaloMat = createAnalyticalGlowMaterial({
    wallCrossing: true,
    wallHalfSize,
    stenciled: false,
    ringMode: false,
  });
  const breachHaloMesh = new InstancedMesh(haloGeo, breachHaloMat, BREACH_CAP);
  breachHaloMesh.frustumCulled = false;
  breachHaloMesh.renderOrder = 16;
  breachGlowParent.add(breachHaloMesh);

  // ---- 7. Flowing Optical Resonance Light Filaments inside gallery (1 draw call, +48 tris!) ----
  const beamMat = createOpticalBeamMaterial();
  const beamMesh = new InstancedMesh(haloGeo, beamMat, BEAM_CAP);
  beamMesh.frustumCulled = false;
  beamMesh.renderOrder = orderHalo;
  group.add(beamMesh);
  for (let i = 0; i < BEAM_CAP; i++) {
    beamMesh.setMatrixAt(i, _zeroMat);
    beamMesh.setColorAt(i, _col.setHex(0x00f0ff));
  }
  beamMesh.instanceMatrix.needsUpdate = true;
  if (beamMesh.instanceColor) beamMesh.instanceColor.needsUpdate = true;
  let prevBeamCount = 0;

  // ---- Pre-Allocated Logical Pools ----
  const glasses = new Array(GLASS_CAP);
  for (let i = 0; i < GLASS_CAP; i++) {
    glasses[i] = {
      active: false,
      wasActive: false,
      kind: KIND.GLASS_BARRIER,
      groupId: 0,
      x: 0, y: 0, z: 0,
      baseX: 0, baseY: 0,
      w: 0.35, h: 0.35, d: 0.052,
      rotZ: 0,
      spinRate: 0,
      slideAmp: 0, slideFreq: 0, slidePhase: 0,
      irisAngle: 0, irisBaseDist: 0, irisPhase: 0,
      dominoIndex: 0,
      cascadeDelay: -1,
      doorOpenDir: 0, doorOpened: false, doorOpenT: 0,
      linkId: 0,
      hp: 1, maxHp: 1,
      hitU: 0, hitV: 0,
      crack: 0,
      crackSeed: 1.0,
      flashT: 0,
      recoilZ: 0,
      recoilVel: 0,
      colorHex: 0x9cf7ff,
    };
    glassMesh.setMatrixAt(i, _zeroMat);
    glassMesh.setColorAt(i, _col.setHex(0x9cf7ff));
  }
  glassMesh.instanceMatrix.needsUpdate = true;

  const targets = new Array(TARGET_CAP);
  for (let i = 0; i < TARGET_CAP; i++) {
    targets[i] = {
      active: false,
      wasActive: false,
      kind: KIND.STREAK_CUBE,
      x: 0, y: 0, z: 0,
      radius: 0.16,
      scale: 0.185,
      coreRatio: 0.50,
      linkId: 0,
      bobPhase: 0,
      rotX: 0.35,
      rotY: 0.55,
      spinX: 0.45,
      spinY: 0.95,
      colorHex: 0x00f0ff,
      shellColorHex: 0x9cf7ff,
      collapseDelay: -1,
    };
    coreMesh.setMatrixAt(i, _zeroMat);
    coreMesh.setColorAt(i, _col.setHex(0x00f0ff));
    shellMesh.setMatrixAt(i, _zeroMat);
    shellMesh.setColorAt(i, _col.setHex(0x9cf7ff));
    haloMesh.setMatrixAt(i, _zeroMat);
    haloMesh.setColorAt(i, _col.setHex(0x00f0ff));
  }
  coreMesh.instanceMatrix.needsUpdate = true;
  shellMesh.instanceMatrix.needsUpdate = true;

  const breachers = new Array(BREACH_CAP);
  for (let i = 0; i < BREACH_CAP; i++) {
    breachers[i] = {
      active: false,
      wasActive: false,
      kind: KIND.STREAK_CUBE,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      targetZ: computeBreachTargetZ(i),
      radius: 0.16,
      scale: 0.185,
      coreRatio: 0.50,
      linkId: 0,
      bobPhase: 0,
      rotX: 0.35,
      rotY: 0.55,
      spinX: 0.28,
      spinY: 0.58,
      age: 0,
      life: BREACH_HOVER_LIFE,
      crossedPortal: false,
      nearHandMix: 0,
      colorHex: 0x00f0ff,
      shellColorHex: 0x9cf7ff,
    };
    breachCoreMesh.setMatrixAt(i, _zeroMat);
    breachCoreMesh.setColorAt(i, _col.setHex(0x00f0ff));
    breachShellMesh.setMatrixAt(i, _zeroMat);
    breachShellMesh.setColorAt(i, _col.setHex(0x9cf7ff));
    breachHaloMesh.setMatrixAt(i, _zeroMat);
    breachHaloMesh.setColorAt(i, _col.setHex(0x00f0ff));
  }
  breachCoreMesh.instanceMatrix.needsUpdate = true;
  breachShellMesh.instanceMatrix.needsUpdate = true;
  breachHaloMesh.instanceMatrix.needsUpdate = true;
  let breachCursor = 0;

  const switches = new Array(SWITCH_CAP);
  for (let i = 0; i < SWITCH_CAP; i++) {
    switches[i] = {
      active: false,
      wasActive: false,
      triggered: false,
      x: 0, y: 0, z: 0,
      radius: 0.165,
      linkId: 0,
      colorHex: 0x00f0ff,
    };
    switchMesh.setMatrixAt(i, _zeroMat);
    switchMesh.setColorAt(i, _col.setHex(0x00f0ff));
    haloMesh.setMatrixAt(TARGET_CAP + i, _zeroMat);
    haloMesh.setColorAt(TARGET_CAP + i, _col.setHex(0x00f0ff));
  }
  switchMesh.instanceMatrix.needsUpdate = true;
  haloMesh.instanceMatrix.needsUpdate = true;

  // Pre-allocated flat magnet target pool (zero allocations per frame)
  const MAGNET_CAP = GLASS_CAP + TARGET_CAP + BREACH_CAP + SWITCH_CAP;
  const magnetTargets = new Array(MAGNET_CAP);
  for (let i = 0; i < MAGNET_CAP; i++) {
    magnetTargets[i] = { active: false, x: 0, y: 0, z: 0, priority: 1.0 };
  }
  let magnetCount = 0;
  function pushMagnet(x, y, z, priority) {
    if (magnetCount >= MAGNET_CAP) return;
    const slot = magnetTargets[magnetCount++];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.priority = priority;
  }

  let nextLinkId = 1;
  let nextGroupId = 1;
  let patternCursor = 0;
  let queuedSignaturePat = -1;
  let waveCooldown = 0.85;
  let gateActive = false;
  let gateLinkId = 0;
  let gatePanesLeft = 0;
  let gateTotalHits = 0;
  let gateHitTarget = 6;
  let goldenCooldown = 18.0;

  function allocGlass() {
    for (let i = 0; i < GLASS_CAP; i++) if (!glasses[i].active) return glasses[i];
    return null;
  }
  function allocTarget() {
    for (let i = 0; i < TARGET_CAP; i++) if (!targets[i].active) return targets[i];
    return null;
  }
  function allocSwitch() {
    for (let i = 0; i < SWITCH_CAP; i++) if (!switches[i].active) return switches[i];
    return null;
  }

  function addGlass(cfg) {
    const g = allocGlass();
    if (!g) return null;
    g.active = true;
    g.kind = cfg.kind ?? KIND.GLASS_BARRIER;
    g.groupId = cfg.groupId ?? 0;
    g.x = g.baseX = cfg.x ?? 0;
    g.y = g.baseY = cfg.y ?? bandMidY;
    g.z = cfg.z ?? SPAWN_Z;
    g.w = cfg.w ?? PW * 0.30;
    g.h = cfg.h ?? PH * 0.34;
    g.d = cfg.d ?? 0.052;
    g.rotZ = cfg.rotZ ?? 0;
    g.spinRate = cfg.spinRate ?? 0;
    g.slideAmp = cfg.slideAmp ?? 0;
    g.slideFreq = cfg.slideFreq ?? 1.35;
    g.slidePhase = cfg.slidePhase ?? 0;
    g.irisAngle = cfg.irisAngle ?? 0;
    g.irisBaseDist = cfg.irisBaseDist ?? 0;
    g.irisPhase = cfg.irisPhase ?? 0;
    g.dominoIndex = cfg.dominoIndex ?? 0;
    g.cascadeDelay = -1;
    g.doorOpenDir = cfg.doorOpenDir ?? 0;
    g.doorOpened = false;
    g.doorOpenT = 0;
    g.linkId = cfg.linkId ?? 0;
    g.hp = g.maxHp = cfg.hp ?? 1;
    g.hitU = 0;
    g.hitV = 0;
    g.crack = 0;
    g.crackSeed = 1.0 + Math.random() * 40.0;
    g.flashT = 0;
    g.recoilZ = 0;
    g.recoilVel = 0;
    g.colorHex = cfg.colorHex ?? 0x9cf7ff;
    return g;
  }

  function addMultiPaneWall({
    cx, cy, z, totalW, totalH, cols, rows,
    kind = KIND.GLASS_BARRIER,
    d = 0.052,
    hp = 1,
    gap = 0.018,
    slideAmp = 0,
    slideFreq = 1.35,
    slidePhase = 0,
    doorOpenDir = 0,
    linkId = 0,
    colorHex = 0x9cf7ff,
  }) {
    const gid = nextGroupId++;
    const paneW = (totalW - gap * (cols - 1)) / cols;
    const paneH = (totalH - gap * (rows - 1)) / rows;
    let spawned = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ox = (c - (cols - 1) * 0.5) * (paneW + gap);
        const oy = (r - (rows - 1) * 0.5) * (paneH + gap);
        const g = addGlass({
          kind,
          groupId: gid,
          x: cx + ox,
          y: cy + oy,
          z,
          w: paneW,
          h: paneH,
          d,
          hp,
          slideAmp,
          slideFreq,
          slidePhase,
          doorOpenDir,
          linkId,
          colorHex,
        });
        if (g) spawned++;
      }
    }
    return spawned;
  }

  function addTarget(cfg) {
    const t = allocTarget();
    if (!t) return null;
    t.active = true;
    t.kind = cfg.kind ?? KIND.STREAK_CUBE;
    t.x = cfg.x ?? 0;
    t.y = cfg.y ?? bandMidY;
    t.z = cfg.z ?? SPAWN_Z;
    t.scale = cfg.scale ?? 0.185;
    t.radius = cfg.radius ?? Math.max(0.145, t.scale * 0.88);
    t.coreRatio = cfg.coreRatio ?? 0.50;
    t.linkId = cfg.linkId ?? 0;
    t.bobPhase = Math.random() * Math.PI * 2;
    t.rotX = 0.35 + Math.random() * 0.9;
    t.rotY = Math.random() * Math.PI * 2;
    t.spinX = (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.25);
    t.spinY = (Math.random() < 0.5 ? 1 : -1) * (0.75 + Math.random() * 0.35);
    t.colorHex = cfg.colorHex ?? 0x00f0ff;
    t.shellColorHex = cfg.shellColorHex ?? 0xbdf9ff;
    t.collapseDelay = -1;
    return t;
  }

  function addSwitch(cfg) {
    const s = allocSwitch();
    if (!s) return null;
    s.active = true;
    s.triggered = false;
    s.x = cfg.x ?? -spanX;
    s.y = cfg.y ?? bandMidY;
    s.z = cfg.z ?? SPAWN_Z;
    s.radius = cfg.radius ?? 0.165;
    s.linkId = cfg.linkId ?? 0;
    s.colorHex = cfg.colorHex ?? 0x00f0ff;
    return s;
  }

  function recoilSiblingPanes(groupId, impulse = -0.82) {
    if (!groupId) return;
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      if (g.active && g.groupId === groupId) {
        g.recoilVel += impulse;
      }
    }
  }

  function queueSignatureWave(zoneIndex) {
    queuedSignaturePat = signaturePatternForZone(zoneIndex);
    waveCooldown = Math.min(waveCooldown, 1.05);
  }

  // ---- Curated Progressive Architectural Glass & Self-Contained Chamfered Cube Waves ----

  function spawnWave(zoneIndex, skillTier = 4, comfort = 1.0) {
    const zDef = ZONES[zoneIndex % ZONES.length];
    const pool = patternPoolForSkillTier(skillTier, comfort);
    let pat;
    if (queuedSignaturePat >= 0 && skillTier >= 4) {
      pat = queuedSignaturePat;
      queuedSignaturePat = -1;
    } else {
      pat = pool[patternCursor % pool.length];
      patternCursor++;
    }

    if (pat === -2) {
      // TIER 0 WARMUP: ONE single large glowing chamfered cube floating calmly in the center comfort zone!
      // Zero glass barriers — lets first-time kids joyfully discover smashing cubes at their own pace.
      const gentleX = (Math.random() - 0.5) * spanX * 0.72;
      const gentleY = bandMidY + (Math.random() - 0.5) * bandH * 0.35;
      addTarget({
        kind: KIND.STREAK_CUBE,
        x: gentleX,
        y: gentleY,
        z: SPAWN_Z + 1.2,
        scale: 0.22,
        coreRatio: 0.60,
        colorHex: zDef.accent,
        shellColorHex: zDef.glassTint,
      });
    } else if (pat === -1) {
      // TIER 1 LEARNING GLASS: ONE clean single-hit glass pane + a friendly flanking cube!
      const side = Math.random() < 0.5 ? -1 : 1;
      addGlass({
        kind: KIND.GLASS_BARRIER,
        groupId: nextGroupId++,
        x: side * spanX * 0.26,
        y: bandMidY,
        z: SPAWN_Z,
        w: PW * 0.42,
        h: PH * 0.56,
        d: 0.056,
        hp: 1,
        colorHex: zDef.glassTint,
      });
      addTarget({
        kind: KIND.STREAK_CUBE,
        x: -side * spanX * 0.42,
        y: bandMidY + 0.04,
        z: SPAWN_Z - 1.35,
        scale: 0.21,
        coreRatio: 0.58,
        colorHex: zDef.secondary,
        shellColorHex: zDef.glassTint,
      });
    } else if (pat === 0) {
      // 2×2 Multi-Pane Glass Wall flanking a pair of Self-Contained Chamfered Glass Cubes
      const side = Math.random() < 0.5 ? -1 : 1;
      addMultiPaneWall({
        cx: side * spanX * 0.52,
        cy: bandMidY,
        z: SPAWN_Z,
        totalW: PW * 0.44,
        totalH: PH * 0.68,
        cols: 2,
        rows: 2,
        colorHex: zDef.glassTint,
      });
      for (let k = 0; k < 2; k++) {
        addTarget({
          kind: KIND.STREAK_CUBE,
          x: -side * spanX * (0.28 + k * 0.36),
          y: bandMidY + (k === 0 ? 0.09 : -0.07) * bandH,
          z: SPAWN_Z - k * 1.35,
          colorHex: zDef.accent,
          shellColorHex: zDef.glassTint,
        });
      }
    } else if (pat === 1) {
      // Counter-Balanced Dual Beveled Glass Windmill + Chamfered Glass Cube behind it
      const dir = Math.random() < 0.5 ? 1 : -1;
      const rotSpeed = dir * (0.85 + (zoneIndex % 4) * 0.10);
      const gid = nextGroupId++;
      addGlass({
        kind: KIND.GLASS_WINDMILL,
        groupId: gid,
        x: 0,
        y: bandMidY,
        z: SPAWN_Z,
        w: PW * 0.82,
        h: Math.max(0.15, PH * 0.16),
        rotZ: 0,
        spinRate: rotSpeed,
        colorHex: zDef.glassTint,
      });
      addGlass({
        kind: KIND.GLASS_WINDMILL,
        groupId: gid,
        x: 0,
        y: bandMidY,
        z: SPAWN_Z - 0.08,
        w: PW * 0.82,
        h: Math.max(0.15, PH * 0.16),
        rotZ: Math.PI * 0.5,
        spinRate: rotSpeed,
        colorHex: zDef.glassTint,
      });
      addTarget({
        kind: KIND.STREAK_CUBE,
        x: (Math.random() - 0.5) * spanX * 1.1,
        y: bandMidY + 0.04,
        z: SPAWN_Z - 2.15,
        colorHex: zDef.secondary,
        shellColorHex: zDef.glassTint,
      });
    } else if (pat === 2) {
      // Gallery Pier Switch Disc + Reinforced Twin Multi-Pane Blast Doors (showcases Voronoi cracking on Hit 1!)
      const link = nextLinkId++;
      const switchSide = Math.random() < 0.5 ? -1 : 1;
      addSwitch({
        x: switchSide * spanX * 0.90,
        y: bandMidY + 0.04,
        z: SPAWN_Z + 1.45,
        linkId: link,
        colorHex: zDef.accent,
      });
      addMultiPaneWall({
        cx: -PW * 0.22,
        cy: bandMidY,
        z: SPAWN_Z - 0.85,
        totalW: PW * 0.42,
        totalH: PH * 0.78,
        cols: 1,
        rows: 2,
        kind: KIND.BLAST_DOOR,
        d: 0.075,
        hp: 2,
        doorOpenDir: -1,
        linkId: link,
        colorHex: zDef.glassTint,
      });
      addMultiPaneWall({
        cx: PW * 0.22,
        cy: bandMidY,
        z: SPAWN_Z - 0.85,
        totalW: PW * 0.42,
        totalH: PH * 0.78,
        cols: 1,
        rows: 2,
        kind: KIND.BLAST_DOOR,
        d: 0.075,
        hp: 2,
        doorOpenDir: 1,
        linkId: link,
        colorHex: zDef.glassTint,
      });
    } else if (pat === 3) {
      // Suspended Keystone Glass Cube Cluster (Chain Reaction): 1 blazing white-core Keystone Cube over 5 linked cubes
      const link = nextLinkId++;
      const cx = (Math.random() - 0.5) * spanX * 0.5;
      addTarget({
        kind: KIND.KEYSTONE,
        x: cx,
        y: bandMaxY + 0.02,
        z: SPAWN_Z,
        scale: 0.235,
        coreRatio: 0.60,
        linkId: link,
        colorHex: 0xfff8ea,
        shellColorHex: zDef.accent,
      });
      const offsets = [
        [-0.25, -0.15], [0.25, -0.15],
        [-0.36, -0.32], [0.0, -0.28], [0.36, -0.32],
      ];
      for (let k = 0; k < offsets.length; k++) {
        addTarget({
          kind: KIND.MOBILE_CUBE,
          x: Math.max(-spanX, Math.min(spanX, cx + offsets[k][0] * PW * 0.55)),
          y: bandMaxY + offsets[k][1] * PH * 0.64,
          z: SPAWN_Z - 0.06 - (k % 2) * 0.08,
          scale: 0.145,
          coreRatio: 0.46,
          linkId: link,
          colorHex: zDef.secondary,
          shellColorHex: zDef.glassTint,
        });
      }
    } else if (pat === 4) {
      // Sliding 2×2 Glass Partition + 3-Cube Arc across full wall width
      const phase = Math.random() * Math.PI * 2;
      addMultiPaneWall({
        cx: 0,
        cy: bandMidY,
        z: SPAWN_Z,
        totalW: PW * 0.44,
        totalH: PH * 0.64,
        cols: 2,
        rows: 2,
        kind: KIND.GLASS_SLIDE,
        slideAmp: spanX * 0.52,
        slideFreq: 1.5,
        slidePhase: phase,
        colorHex: zDef.glassTint,
      });
      for (let k = -1; k <= 1; k++) {
        addTarget({
          kind: KIND.STREAK_CUBE,
          x: k * spanX * 0.68,
          y: bandMidY + (k === 0 ? 0.12 : -0.04) * bandH,
          z: SPAWN_Z - 1.55 - Math.abs(k) * 0.55,
          colorHex: zDef.accent,
          shellColorHex: zDef.glassTint,
        });
      }
    } else if (pat === 5) {
      // Full-Width 3×1 Gallery Glass Screen (punch straight through any pane!) + flanking glass cubes
      addMultiPaneWall({
        cx: 0,
        cy: bandMidY,
        z: SPAWN_Z,
        totalW: PW * 0.88,
        totalH: PH * 0.58,
        cols: 3,
        rows: 1,
        colorHex: zDef.glassTint,
      });
      addTarget({
        kind: KIND.STREAK_CUBE,
        x: -spanX * 0.48,
        y: bandMidY + 0.06,
        z: SPAWN_Z - 1.85,
        colorHex: zDef.accent,
        shellColorHex: zDef.glassTint,
      });
      addTarget({
        kind: KIND.STREAK_CUBE,
        x: spanX * 0.48,
        y: bandMidY - 0.05,
        z: SPAWN_Z - 2.35,
        colorHex: zDef.secondary,
        shellColorHex: zDef.glassTint,
      });
    } else if (pat === 6) {
      // Zone 2+ Signature: KINETIC IRIS APERTURE (4 radial breathing glass shutters guarding a high-value core cube!)
      const link = nextLinkId++;
      const gid = nextGroupId++;
      const cx = (Math.random() - 0.5) * spanX * 0.35;
      const cy = bandMidY + 0.02;
      const baseDist = Math.min(PW, PH) * 0.24;
      const phase = Math.random() * Math.PI * 2;
      const bladeW = Math.min(PW, PH) * 0.36;
      const bladeH = Math.min(PW, PH) * 0.24;

      for (let k = 0; k < 4; k++) {
        const ang = k * (Math.PI * 0.5) + Math.PI * 0.25;
        addGlass({
          kind: KIND.IRIS_SHUTTER,
          groupId: gid,
          linkId: link,
          x: cx + Math.cos(ang) * baseDist,
          y: cy + Math.sin(ang) * baseDist,
          baseX: cx,
          baseY: cy,
          z: SPAWN_Z,
          w: bladeW,
          h: bladeH,
          d: 0.062,
          rotZ: ang + Math.PI * 0.5,
          irisAngle: ang,
          irisBaseDist: baseDist,
          irisPhase: phase,
          hp: 2,
          colorHex: zDef.glassTint,
        });
      }
      addTarget({
        kind: KIND.IRIS_CORE,
        x: cx,
        y: cy,
        z: SPAWN_Z - 0.14,
        scale: 0.225,
        coreRatio: 0.62,
        linkId: link,
        colorHex: 0xfff8ea,
        shellColorHex: zDef.accent,
      });
    } else if (pat === 7) {
      // Zone 3+ Signature: GLASS DOMINO COLONNADE (diagonal staggered monolith ribbon -> ripple shatter cascade!)
      const link = nextLinkId++;
      const gid = nextGroupId++;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const count = 5;
      const bladeW = Math.max(0.14, PW * 0.13);
      const bladeH = PH * 0.64;

      for (let k = 0; k < count; k++) {
        const frac = (k / (count - 1)) * 2 - 1;
        const bx = dir * frac * spanX * 0.88;
        const bz = SPAWN_Z - k * 0.34;
        addGlass({
          kind: KIND.DOMINO_BLADE,
          groupId: gid,
          linkId: link,
          dominoIndex: k,
          x: bx,
          y: bandMidY,
          z: bz,
          w: bladeW,
          h: bladeH,
          d: 0.056,
          rotZ: dir * 0.08,
          colorHex: zDef.glassTint,
        });
      }
      // Lead Resonance Trigger Cube floating right beside blade #0
      addTarget({
        kind: KIND.DOMINO_TRIGGER,
        x: -dir * spanX * 0.88,
        y: bandMidY + 0.05,
        z: SPAWN_Z + 0.38,
        scale: 0.20,
        coreRatio: 0.58,
        linkId: link,
        colorHex: zDef.accent,
        shellColorHex: 0xfff8ea,
      });
    } else {
      // Zone 4+ Signature: COUNTER-PHASE GLASS VAULT (opposing sliding glass tiers + harmonic twin cubes!)
      const phase = Math.random() * Math.PI * 2;
      addMultiPaneWall({
        cx: 0,
        cy: bandMidY + PH * 0.16,
        z: SPAWN_Z,
        totalW: PW * 0.46,
        totalH: PH * 0.30,
        cols: 2,
        rows: 1,
        kind: KIND.GLASS_SLIDE,
        slideAmp: spanX * 0.54,
        slideFreq: 1.75,
        slidePhase: phase,
        colorHex: zDef.glassTint,
      });
      addMultiPaneWall({
        cx: 0,
        cy: bandMidY - PH * 0.16,
        z: SPAWN_Z - 0.18,
        totalW: PW * 0.46,
        totalH: PH * 0.30,
        cols: 2,
        rows: 1,
        kind: KIND.GLASS_SLIDE,
        slideAmp: spanX * 0.54,
        slideFreq: 1.75,
        slidePhase: phase + Math.PI, // exact opposing counter-phase!
        colorHex: zDef.accent,
      });
      for (const sx of [-1, 1]) {
        addTarget({
          kind: KIND.STREAK_CUBE,
          x: sx * spanX * 0.36,
          y: bandMidY + sx * 0.06,
          z: SPAWN_Z - 1.15,
          scale: 0.195,
          coreRatio: 0.56,
          colorHex: sx < 0 ? zDef.accent : zDef.secondary,
          shellColorHex: zDef.glassTint,
        });
      }
    }

    // Rare Slow-Mo Golden Cut-Glass Cube spawn check (only after warmup so first 20-30s stay ultra-simple!)
    if (skillTier >= 2 && goldenCooldown <= 0) {
      goldenCooldown = 26.0 + Math.random() * 14.0;
      addTarget({
        kind: KIND.GOLDEN_CUBE,
        x: (Math.random() - 0.5) * spanX * 1.35,
        y: bandMidY + 0.08,
        z: SPAWN_Z - 1.65,
        scale: 0.225,
        coreRatio: 0.62,
        colorHex: 0xffd028,
        shellColorHex: 0xffe680,
      });
    }
  }

  /**
   * Spawn the ~45s Chapter Climax: Giant 3×2 Architectural Glass Gate + Central Luminous Glass Cube Core!
   */
  function spawnGiantCrystalGate(zoneIndex) {
    if (gateActive) return;
    const zDef = ZONES[zoneIndex % ZONES.length];
    gateActive = true;
    gateLinkId = nextLinkId++;
    gateTotalHits = 0;
    gateHitTarget = 6 + Math.min(4, Math.floor(zoneIndex / 2));

    gatePanesLeft = addMultiPaneWall({
      cx: 0,
      cy: 0,
      z: SPAWN_Z,
      totalW: PW * 0.92,
      totalH: PH * 0.84,
      cols: 3,
      rows: 2,
      kind: KIND.GATE_PANE,
      d: 0.095,
      hp: 2,
      gap: 0.022,
      linkId: gateLinkId,
      colorHex: zDef.accent,
    });

    // Central self-contained Gate Heart Cube
    addTarget({
      kind: KIND.STREAK_CUBE,
      x: 0,
      y: bandMidY,
      z: SPAWN_Z + 0.22,
      scale: 0.24,
      coreRatio: 0.64,
      linkId: gateLinkId,
      colorHex: 0xfff8ea,
      shellColorHex: zDef.accent,
    });
  }

  function triggerBlastDoor(linkId) {
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      if (g.active && g.kind === KIND.BLAST_DOOR && g.linkId === linkId && !g.doorOpened) {
        g.doorOpened = true;
      }
    }
  }

  function triggerMobileCollapse(linkId) {
    let idx = 0;
    for (let i = 0; i < TARGET_CAP; i++) {
      const t = targets[i];
      if (t.active && t.kind === KIND.MOBILE_CUBE && t.linkId === linkId && t.collapseDelay < 0) {
        t.collapseDelay = 0.045 + idx * 0.055;
        idx++;
      }
    }
    return idx;
  }

  function shatterEntireGate(events) {
    if (!gateActive) return;
    gateActive = false;
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      if (g.active && g.kind === KIND.GATE_PANE && g.linkId === gateLinkId) {
        g.active = false;
        events.onGatePaneShatter?.(g);
      }
    }
    for (let i = 0; i < TARGET_CAP; i++) {
      const t = targets[i];
      if (t.active && t.linkId === gateLinkId) {
        t.active = false;
      }
    }
    events.onGiantGateBreak?.(false);
  }

  function handoffCubeToRoom(t, speed, events) {
    // Pick a free breacher slot, or gracefully dissolve the oldest slot if full
    let slotIdx = -1;
    for (let i = 0; i < BREACH_CAP; i++) {
      if (!breachers[i].active) { slotIdx = i; break; }
    }
    if (slotIdx < 0) {
      let oldestAge = -1;
      for (let i = 0; i < BREACH_CAP; i++) {
        if (breachers[i].age > oldestAge) {
          oldestAge = breachers[i].age;
          slotIdx = i;
        }
      }
      if (slotIdx >= 0 && breachers[slotIdx].active) {
        events?.onBreacherDissolve?.(breachers[slotIdx]);
      }
    }
    if (slotIdx < 0) slotIdx = (breachCursor++) % BREACH_CAP;

    const b = breachers[slotIdx];
    b.active = true;
    b.kind = t.kind;
    b.x = t.x;
    b.y = t.y;
    b.z = t.z;
    // Gentle outward fan so breached cubes feel buoyant & alive without crowding the center
    b.vx = (t.x >= 0 ? 1 : -1) * (0.06 + Math.random() * 0.08);
    b.vy = (Math.random() - 0.45) * 0.10;
    b.vz = Math.max(2.2, speed * 0.88);
    b.targetZ = computeBreachTargetZ(slotIdx + breachCursor++);
    b.radius = t.radius;
    b.scale = t.scale;
    b.coreRatio = t.coreRatio;
    b.linkId = t.linkId;
    b.bobPhase = t.bobPhase;
    b.rotX = t.rotX;
    b.rotY = t.rotY;
    b.spinX = t.spinX * 0.62;
    b.spinY = t.spinY * 0.62;
    b.age = 0;
    b.life = BREACH_HOVER_LIFE;
    b.isMenuPrism = false;
    b.crossedPortal = b.z >= 0;
    b.nearHandMix = 0;
    b.colorHex = t.colorHex;
    b.shellColorHex = t.shellColorHex;
    return b;
  }

  /**
   * Spawn the calm interactive Start / Play Again Prism floating right at comfortable arm's reach
   * in front of the frameless wall portal. Supports both bare-hand touch AND shooting!
   */
  function spawnMenuPrism(isReplay = false, accentHex = ZONES[0].accent) {
    // Clear any existing menu prism first
    for (let i = 0; i < BREACH_CAP; i++) {
      if (breachers[i].active && breachers[i].isMenuPrism) breachers[i].active = false;
    }
    const b = breachers[0];
    b.active = true;
    b.kind = KIND.MENU_PRISM;
    b.isMenuPrism = true;
    b.x = 0;
    b.y = -0.02;
    b.z = 0.34;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.targetZ = 0.34;
    b.radius = 0.16;
    b.scale = 0.25;
    b.coreRatio = 0.62;
    b.linkId = 0;
    b.bobPhase = 0;
    b.rotX = 0.35;
    b.rotY = 0.4;
    b.spinX = 0.55;
    b.spinY = 0.95;
    b.age = 0;
    b.life = 999999;
    b.crossedPortal = true;
    b.nearHandMix = 0;
    b.colorHex = isReplay ? 0xffd028 : 0xfff8ea;
    b.shellColorHex = isReplay ? 0xffe680 : accentHex;
    return b;
  }

  function clearAllActive(events = null) {
    gateActive = false;
    queuedSignaturePat = -1;
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      if (g.active) {
        g.active = false;
        events?.onObstacleDissolve?.(g.x, g.y, g.z, g.colorHex);
      }
    }
    for (let i = 0; i < TARGET_CAP; i++) {
      const t = targets[i];
      if (t.active) {
        t.active = false;
        events?.onObstacleDissolve?.(t.x, t.y, t.z, t.colorHex);
      }
    }
    for (let i = 0; i < SWITCH_CAP; i++) {
      switches[i].active = false;
    }
    for (let i = 0; i < BREACH_CAP; i++) {
      const b = breachers[i];
      if (b.active && !b.isMenuPrism) {
        b.active = false;
        events?.onObstacleDissolve?.(b.x, b.y, b.z, b.colorHex);
      }
    }
  }

  function resetForRun() {
    clearAllActive(null);
    for (let i = 0; i < BREACH_CAP; i++) {
      breachers[i].active = false;
      breachers[i].isMenuPrism = false;
    }
    waveCooldown = 0.45;
    patternCursor = 0;
    queuedSignaturePat = -1;
    gateActive = false;
    goldenCooldown = 28.0;
  }

  function triggerDominoCascade(linkId, fromIndex = 0) {
    if (!linkId) return 0;
    let triggered = 0;
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      if (g.active && g.kind === KIND.DOMINO_BLADE && g.linkId === linkId && g.cascadeDelay < 0) {
        const dist = Math.abs(g.dominoIndex - fromIndex);
        g.cascadeDelay = 0.045 + dist * 0.062;
        triggered++;
      }
    }
    return triggered;
  }

  function shatterIrisShutters(linkId, events) {
    if (!linkId) return;
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      if (g.active && g.kind === KIND.IRIS_SHUTTER && g.linkId === linkId) {
        g.active = false;
        events.onGlassShatter?.(g, true, g.x, g.y, g.z);
      }
    }
  }

  function dispatchCubeSmash(t, events, isMega = false, fromRoom = false) {
    if (t.kind === KIND.MENU_PRISM) {
      events.onMenuPrismSmash?.(t);
    } else if (t.kind === KIND.GOLDEN_CUBE) {
      events.onGoldenPrismHit?.(t, fromRoom);
    } else if (t.kind === KIND.KEYSTONE) {
      const count = triggerMobileCollapse(t.linkId);
      events.onKeystoneHit?.(t, count, fromRoom);
    } else if (t.kind === KIND.IRIS_CORE) {
      shatterIrisShutters(t.linkId, events);
      events.onKeystoneHit?.(t, 4, fromRoom);
    } else if (t.kind === KIND.DOMINO_TRIGGER) {
      const count = triggerDominoCascade(t.linkId, 0);
      events.onKeystoneHit?.(t, count, fromRoom);
    } else {
      if (gateActive && t.linkId === gateLinkId) {
        gateTotalHits += isMega ? 3 : 2;
        if (gateTotalHits >= gateHitTarget) shatterEntireGate(events);
      }
      events.onCrystalHit?.(t, fromRoom);
    }
  }

  /**
   * Gentle force-free bare-hand & controller touch + proximity glow check for floating room cubes!
   * Zero punch speed required — a calm fingertip touch shatters the cube cleanly into floor splinters.
   */
  function processBreacherHands(hands, events) {
    for (let i = 0; i < BREACH_CAP; i++) {
      const b = breachers[i];
      if (!b.active) continue;
      let nearestSq = 999;

      if (hands && hands.length > 0 && b.z > -0.04) {
        for (let hIdx = 0; hIdx < hands.length; hIdx++) {
          const h = hands[hIdx];
          if (!h) continue;
          const buzz = typeof h.buzz === 'function' ? h.buzz : null;
          // Check palm, fingertip (if bare hand), or controller/hand point
          const p1 = h.shape?.palm;
          const p2 = h.shape?.tip;

          let hit = false;
          if (p1) {
            const dSq = (p1.x - b.x) ** 2 + (p1.y - b.y) ** 2 + (p1.z - b.z) ** 2;
            if (dSq < nearestSq) nearestSq = dSq;
            if (isHandTouchingCube(p1.x, p1.y, p1.z, b.x, b.y, b.z, b.radius)) hit = true;
          }
          if (!hit && p2) {
            const dSq = (p2.x - b.x) ** 2 + (p2.y - b.y) ** 2 + (p2.z - b.z) ** 2;
            if (dSq < nearestSq) nearestSq = dSq;
            if (isHandTouchingCube(p2.x, p2.y, p2.z, b.x, b.y, b.z, b.radius)) hit = true;
          }
          if (!hit && !p1 && Number.isFinite(h.x) && Number.isFinite(h.y) && Number.isFinite(h.z) && h.z > 0.02) {
            const dSq = (h.x - b.x) ** 2 + (h.y - b.y) ** 2 + (h.z - b.z) ** 2;
            if (dSq < nearestSq) nearestSq = dSq;
            if (isHandTouchingCube(h.x, h.y, h.z, b.x, b.y, b.z, b.radius)) hit = true;
          }

          if (hit) {
            b.active = false;
            dispatchCubeSmash(b, events, false, true);
            buzz?.(0.32, 35);
            break;
          }
        }
      }

      if (b.active) {
        const prox = nearestSq < 0.38 * 0.38 ? Math.max(0, 1 - Math.sqrt(nearestSq) / 0.38) : 0;
        b.nearHandMix += (prox - b.nearHandMix) * 0.25;
      }
    }
  }

  /**
   * Swept segment collision check for one fired ball against breached room cubes,
   * gallery pier switches, gallery chamfered glass cubes, and individual beveled glass panes.
   */
  function testOrbHits(orb, events) {
    const ax = orb.prevX, ay = orb.prevY, az = orb.prevZ;
    const bx = orb.x, by = orb.y, bz = orb.z;
    const r = orb.radius;

    // 0. Check Dual-Dimension Breached Cubes floating in room space first!
    for (let i = 0; i < BREACH_CAP; i++) {
      const b = breachers[i];
      if (!b.active) continue;
      if (segmentSphereHit(ax, ay, az, bx, by, bz, b.x, b.y, b.z, b.radius + r + 0.06)) {
        b.active = false;
        dispatchCubeSmash(b, events, orb.mega, true);
        orb.pierceLeft--;
        if (orb.pierceLeft <= 0) return true;
      }
    }

    // 1. Check Gallery Pier Switch Discs
    for (let i = 0; i < SWITCH_CAP; i++) {
      const s = switches[i];
      if (!s.active || s.triggered) continue;
      if (segmentSphereHit(ax, ay, az, bx, by, bz, s.x, s.y, s.z, s.radius + r + 0.05)) {
        s.triggered = true;
        triggerBlastDoor(s.linkId);
        events.onSwitchHit?.(s);
        orb.pierceLeft--;
        if (orb.pierceLeft <= 0) return true;
      }
    }

    // 2. Check Self-Contained Chamfered Glass Cubes inside gallery
    for (let i = 0; i < TARGET_CAP; i++) {
      const t = targets[i];
      if (!t.active || t.collapseDelay >= 0) continue;
      if (segmentSphereHit(ax, ay, az, bx, by, bz, t.x, t.y, t.z, t.radius + r + 0.05)) {
        t.active = false;
        dispatchCubeSmash(t, events, orb.mega, false);
        orb.pierceLeft--;
        if (orb.pierceLeft <= 0) return true;
      }
    }

    // 3. Check 45-Degree Beveled Multi-Pane Glass Barriers, Windmills, Blast Doors & Gate Panes
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      if (!g.active || g.doorOpened) continue;
      if (segmentZBoxHit(ax, ay, az, bx, by, bz, g.x, g.y, g.z + g.recoilZ, g.w * 0.5, g.h * 0.5, g.d * 0.5, g.rotZ, r, _hitOut)) {
        const dmg = orb.mega ? 3 : 1;
        g.hp -= dmg;
        g.flashT = 0.16;

        if (g.kind === KIND.GATE_PANE) {
          gateTotalHits += dmg;
          if (gateTotalHits >= gateHitTarget || gatePanesLeft <= 1) {
            shatterEntireGate(events);
            orb.pierceLeft--;
            if (orb.pierceLeft <= 0) return true;
            continue;
          }
          if (g.hp <= 0) {
            g.active = false;
            gatePanesLeft = Math.max(0, gatePanesLeft - 1);
            recoilSiblingPanes(g.groupId, -0.95);
            events.onGlassShatter?.(g, orb.mega, _hitOut.x, _hitOut.y, _hitOut.z);
          } else {
            g.hitU = _hitOut.u;
            g.hitV = _hitOut.v;
            g.crack = Math.min(1.0, g.crack + 0.92);
            g.recoilVel -= 1.35;
            recoilSiblingPanes(g.groupId, -0.45);
            events.onGateCrack?.(g, _hitOut.x, _hitOut.y, _hitOut.z);
          }
        } else if (g.hp <= 0) {
          g.active = false;
          recoilSiblingPanes(g.groupId, -0.82);
          if (g.kind === KIND.DOMINO_BLADE) {
            triggerDominoCascade(g.linkId, g.dominoIndex);
          }
          events.onGlassShatter?.(g, orb.mega, _hitOut.x, _hitOut.y, _hitOut.z);
        } else {
          g.hitU = _hitOut.u;
          g.hitV = _hitOut.v;
          g.crack = Math.min(1.0, g.crack + 0.92);
          g.recoilVel -= 1.25;
          recoilSiblingPanes(g.groupId, -0.40);
          events.onGateCrack?.(g, _hitOut.x, _hitOut.y, _hitOut.z);
        }

        orb.pierceLeft--;
        if (orb.pierceLeft <= 0) return true;
      }
    }

    return false;
  }

  function update(dt, time, { speed, zoneIndex, skillTier = 4, comfort = 1.0, spawning = true, accentColor, events }) {
    glassMat.userData.uAccent.value.copy(accentColor);
    glassMat.userData.uTime.value = time;
    shellMat.userData.uAccent.value.copy(accentColor);
    shellMat.userData.uTime.value = time;
    breachShellMat.userData.uAccent.value.copy(accentColor);
    breachShellMat.userData.uTime.value = time;
    beamMat.userData.uTime.value = time;

    if (spawning) {
      if (skillTier >= 2) goldenCooldown -= dt;

      if (!gateActive) {
        waveCooldown -= dt;
        if (waveCooldown <= 0) {
          spawnWave(zoneIndex, skillTier, comfort);
          waveCooldown = waveCooldownForSkillAndComfort(skillTier, comfort) + Math.random() * 0.45;
        }
      }
    }

    for (let i = 0; i < magnetCount; i++) magnetTargets[i].active = false;
    magnetCount = 0;

    // 1. Advance & render 45-Degree Beveled Multi-Pane Glass + Iris Shutters + Domino Colonnades
    let glassDirty = false;
    for (let i = 0; i < GLASS_CAP; i++) {
      const g = glasses[i];
      const cOff = i * 4;
      if (!g.active) {
        if (g.wasActive) {
          g.wasActive = false;
          glassMesh.setMatrixAt(i, _zeroMat);
          crackArr[cOff] = 0;
          crackArr[cOff + 1] = 0;
          crackArr[cOff + 2] = 0;
          crackArr[cOff + 3] = 0;
          glassDirty = true;
        }
        continue;
      }
      g.wasActive = true;
      glassDirty = true;

      g.z += speed * dt;
      if (g.flashT > 0) g.flashT = Math.max(0, g.flashT - dt);

      if (g.cascadeDelay >= 0) {
        g.cascadeDelay -= dt;
        if (g.cascadeDelay <= 0) {
          g.active = false;
          g.wasActive = false;
          glassMesh.setMatrixAt(i, _zeroMat);
          crackArr[cOff + 2] = 0;
          events.onDominoShatter?.(g);
          continue;
        }
      }

      if (Math.abs(g.recoilZ) > 0.0005 || Math.abs(g.recoilVel) > 0.001) {
        const springAcc = -g.recoilZ * 165.0 - g.recoilVel * 14.0;
        g.recoilVel += springAcc * dt;
        g.recoilZ += g.recoilVel * dt;
      } else {
        g.recoilZ = 0;
        g.recoilVel = 0;
      }

      if (g.kind === KIND.GLASS_WINDMILL) {
        g.rotZ += g.spinRate * dt;
      } else if (g.kind === KIND.GLASS_SLIDE) {
        g.x = g.baseX + Math.sin(time * g.slideFreq + g.slidePhase) * g.slideAmp;
      } else if (g.kind === KIND.IRIS_SHUTTER) {
        const rOff = computeIrisApertureOffset(g.irisBaseDist, time, g.irisPhase);
        const liveAng = g.irisAngle + time * 0.42;
        g.x = g.baseX + Math.cos(liveAng) * rOff;
        g.y = g.baseY + Math.sin(liveAng) * rOff;
        g.rotZ = liveAng + Math.PI * 0.5;
      } else if (g.kind === KIND.BLAST_DOOR && g.doorOpened) {
        g.doorOpenT = Math.min(1, g.doorOpenT + dt * 3.8);
        const e = 1 - Math.pow(1 - g.doorOpenT, 3);
        g.x = g.baseX + g.doorOpenDir * PW * 0.60 * e;
      }

      if (g.z >= -(g.d * 0.5 + 0.04)) {
        g.active = false;
        g.wasActive = false;
        glassMesh.setMatrixAt(i, _zeroMat);
        crackArr[cOff + 2] = 0;
        if (!g.doorOpened) {
          if (g.kind === KIND.GATE_PANE) {
            if (gateActive) {
              gateActive = false;
              events.onWindowShatter?.(g);
              events.onGiantGateBreak?.(true);
            }
          } else {
            events.onWindowShatter?.(g);
          }
        }
        continue;
      }

      _pos.set(g.x, g.y, g.z + g.recoilZ);
      _euler.set(0, 0, g.rotZ);
      _quat.setFromEuler(_euler);
      _scl.set(g.w, g.h, g.d);
      _mat.compose(_pos, _quat, _scl);
      glassMesh.setMatrixAt(i, _mat);

      crackArr[cOff] = g.hitU;
      crackArr[cOff + 1] = g.hitV;
      crackArr[cOff + 2] = g.crack;
      crackArr[cOff + 3] = g.crackSeed;

      _col.setHex(g.colorHex);
      if (g.flashT > 0) {
        _col.lerp(_hotWhite, Math.min(1, g.flashT * 6.5));
      }
      glassMesh.setColorAt(i, _col);

      if (!g.doorOpened && g.z > -18.0 && g.z < -0.25) {
        pushMagnet(g.x, g.y, g.z, g.kind === KIND.GATE_PANE ? 2.1 : 0.82);
      }
    }
    if (glassDirty) {
      glassMesh.instanceMatrix.needsUpdate = true;
      crackAttr.needsUpdate = true;
      if (glassMesh.instanceColor) glassMesh.instanceColor.needsUpdate = true;
    }

    // 2. Advance & render Self-Contained Chamfered Glass Cubes inside gallery (with z=-0.32m Portal Handoff!)
    let targetDirty = false;
    let haloDirty = false;
    for (let i = 0; i < TARGET_CAP; i++) {
      const t = targets[i];
      if (!t.active) {
        if (t.wasActive) {
          t.wasActive = false;
          coreMesh.setMatrixAt(i, _zeroMat);
          shellMesh.setMatrixAt(i, _zeroMat);
          haloMesh.setMatrixAt(i, _zeroMat);
          targetDirty = true;
          haloDirty = true;
        }
        continue;
      }
      t.wasActive = true;
      targetDirty = true;
      haloDirty = true;

      t.z += speed * dt;
      t.rotX += t.spinX * dt;
      t.rotY += t.spinY * dt;

      if (t.collapseDelay >= 0) {
        t.collapseDelay -= dt;
        if (t.collapseDelay <= 0) {
          t.active = false;
          t.wasActive = false;
          coreMesh.setMatrixAt(i, _zeroMat);
          shellMesh.setMatrixAt(i, _zeroMat);
          haloMesh.setMatrixAt(i, _zeroMat);
          events.onChandelierCascade?.(t);
          continue;
        }
      }

      // Seamless Portal Membrane Handoff: un-shot non-Gate cubes slip out into real room proscenium!
      const isGateHeart = gateActive && t.linkId === gateLinkId;
      if (!isGateHeart && t.collapseDelay < 0 && t.z >= BREACH_HANDOFF_Z) {
        t.active = false;
        t.wasActive = false;
        coreMesh.setMatrixAt(i, _zeroMat);
        shellMesh.setMatrixAt(i, _zeroMat);
        haloMesh.setMatrixAt(i, _zeroMat);
        handoffCubeToRoom(t, speed, events);
        continue;
      }

      if (t.z >= -0.15) {
        t.active = false;
        t.wasActive = false;
        coreMesh.setMatrixAt(i, _zeroMat);
        shellMesh.setMatrixAt(i, _zeroMat);
        haloMesh.setMatrixAt(i, _zeroMat);
        continue;
      }

      const bob = Math.sin(time * 2.6 + t.bobPhase) * 0.022;
      const py = t.y + bob;
      _pos.set(t.x, py, t.z);

      _euler.set(t.rotX, t.rotY, 0.25 * Math.sin(time * 1.1 + t.bobPhase));
      _quat.setFromEuler(_euler);
      _scl.setScalar(t.scale);
      _mat.compose(_pos, _quat, _scl);
      shellMesh.setMatrixAt(i, _mat);
      _col.setHex(t.shellColorHex);
      shellMesh.setColorAt(i, _col);

      const corePulse = 1.0 + Math.sin(time * 5.0 + t.bobPhase) * 0.06;
      _euler.set(-t.rotX * 0.85, t.rotY * 1.35, t.rotX * 0.5);
      _quat.setFromEuler(_euler);
      _scl.setScalar(t.scale * t.coreRatio * corePulse);
      _mat.compose(_pos, _quat, _scl);
      coreMesh.setMatrixAt(i, _mat);
      _col.setHex(t.colorHex);
      coreMesh.setColorAt(i, _col);

      const haloScale = t.scale * (t.kind === KIND.GOLDEN_CUBE ? 2.45 : t.kind === KIND.KEYSTONE ? 2.35 : 1.95);
      _quat.identity();
      _scl.setScalar(haloScale);
      _mat.compose(_pos, _quat, _scl);
      haloMesh.setMatrixAt(i, _mat);
      haloMesh.setColorAt(i, _col);

      if (t.collapseDelay < 0 && t.z > -18.2 && t.z < -0.2) {
        pushMagnet(t.x, py, t.z, t.kind === KIND.GOLDEN_CUBE ? 3.5 : t.kind === KIND.KEYSTONE ? 3.2 : 2.6);
      }
    }
    if (targetDirty) {
      coreMesh.instanceMatrix.needsUpdate = true;
      if (coreMesh.instanceColor) coreMesh.instanceColor.needsUpdate = true;
      shellMesh.instanceMatrix.needsUpdate = true;
      if (shellMesh.instanceColor) shellMesh.instanceColor.needsUpdate = true;
    }

    // 2B. Advance & render Dual-Dimension Breached Cubes hovering in the real room proscenium!
    let breachDirty = false;
    for (let i = 0; i < BREACH_CAP; i++) {
      const b = breachers[i];
      if (!b.active) {
        if (b.wasActive) {
          b.wasActive = false;
          breachCoreMesh.setMatrixAt(i, _zeroMat);
          breachShellMesh.setMatrixAt(i, _zeroMat);
          breachHaloMesh.setMatrixAt(i, _zeroMat);
          breachDirty = true;
        }
        continue;
      }
      b.wasActive = true;
      breachDirty = true;

      if (b.isMenuPrism) {
        // Calm gentle zero-G levitation right in center reach — never expires until touched or shot!
        b.age += dt;
        b.x += (0 - b.x) * Math.min(1, dt * 6);
        b.y += (-0.02 - b.y) * Math.min(1, dt * 6);
        b.z += (0.34 - b.z) * Math.min(1, dt * 6);
        b.rotX += b.spinX * dt;
        b.rotY += b.spinY * dt;
      } else {
        stepBreacherMotion(b, dt, PW, PH);

        if (!b.crossedPortal && b.z >= 0.0) {
          b.crossedPortal = true;
          events.onPortalBreach?.(b);
        }

        if (b.age >= b.life) {
          b.active = false;
          b.wasActive = false;
          breachCoreMesh.setMatrixAt(i, _zeroMat);
          breachShellMesh.setMatrixAt(i, _zeroMat);
          breachHaloMesh.setMatrixAt(i, _zeroMat);
          events.onBreacherDissolve?.(b);
          continue;
        }

        const remain = b.life - b.age;
        const fadeT = remain < BREACH_FADE_WINDOW ? Math.max(0.01, remain / BREACH_FADE_WINDOW) : 1.0;
        const windUp = remain < BREACH_FADE_WINDOW ? (1.0 + (1.0 - fadeT) * 3.5) : 1.0;
        b.rotX += b.spinX * windUp * dt;
        b.rotY += b.spinY * windUp * dt;
      }

      const remain = b.life - b.age;
      const fadeT = b.isMenuPrism
        ? (0.94 + Math.sin(time * 2.8) * 0.06)
        : (remain < BREACH_FADE_WINDOW ? Math.max(0.01, remain / BREACH_FADE_WINDOW) : 1.0);
      const bob = Math.sin(time * 2.2 + b.bobPhase) * (b.isMenuPrism ? 0.042 : 0.032);
      const py = b.y + bob;
      const handSwell = 1.0 + b.nearHandMix * 0.14;
      const liveScale = b.scale * fadeT * handSwell;

      _pos.set(b.x, py, b.z);
      _euler.set(b.rotX, b.rotY, 0.25 * Math.sin(time * 1.1 + b.bobPhase));
      _quat.setFromEuler(_euler);
      _scl.setScalar(liveScale);
      _mat.compose(_pos, _quat, _scl);
      breachShellMesh.setMatrixAt(i, _mat);
      _col.setHex(b.shellColorHex).lerp(_hotWhite, b.nearHandMix * 0.35);
      breachShellMesh.setColorAt(i, _col);

      const corePulse = 1.0 + Math.sin(time * 6.2 + b.bobPhase) * 0.07 + b.nearHandMix * 0.16;
      _euler.set(-b.rotX * 0.85, b.rotY * 1.35, b.rotX * 0.5);
      _quat.setFromEuler(_euler);
      _scl.setScalar(liveScale * b.coreRatio * corePulse);
      _mat.compose(_pos, _quat, _scl);
      breachCoreMesh.setMatrixAt(i, _mat);
      _col.setHex(b.colorHex).lerp(_hotWhite, b.nearHandMix * 0.5);
      breachCoreMesh.setColorAt(i, _col);

      const haloScale = liveScale * (b.isMenuPrism ? 2.75 : b.kind === KIND.GOLDEN_CUBE ? 2.55 : 2.10 + b.nearHandMix * 0.55);
      _quat.identity();
      _scl.setScalar(haloScale);
      _mat.compose(_pos, _quat, _scl);
      breachHaloMesh.setMatrixAt(i, _mat);
      breachHaloMesh.setColorAt(i, _col);

      // High-priority aim magnetism so players can ALSO shoot hovering room cubes & Start/Replay Prism cleanly!
      pushMagnet(b.x, py, b.z, b.isMenuPrism ? 5.0 : b.kind === KIND.GOLDEN_CUBE ? 3.8 : 3.1);
    }
    if (breachDirty) {
      breachCoreMesh.instanceMatrix.needsUpdate = true;
      if (breachCoreMesh.instanceColor) breachCoreMesh.instanceColor.needsUpdate = true;
      breachShellMesh.instanceMatrix.needsUpdate = true;
      if (breachShellMesh.instanceColor) breachShellMesh.instanceColor.needsUpdate = true;
      breachHaloMesh.instanceMatrix.needsUpdate = true;
      if (breachHaloMesh.instanceColor) breachHaloMesh.instanceColor.needsUpdate = true;
    }

    // 3. Advance & render Circular Gallery Pier Switch Discs
    let switchDirty = false;
    for (let i = 0; i < SWITCH_CAP; i++) {
      const s = switches[i];
      if (!s.active) {
        if (s.wasActive) {
          s.wasActive = false;
          switchMesh.setMatrixAt(i, _zeroMat);
          haloMesh.setMatrixAt(TARGET_CAP + i, _zeroMat);
          switchDirty = true;
          haloDirty = true;
        }
        continue;
      }
      s.wasActive = true;
      switchDirty = true;
      haloDirty = true;

      s.z += speed * dt;
      if (s.z >= -0.14) {
        s.active = false;
        s.wasActive = false;
        switchMesh.setMatrixAt(i, _zeroMat);
        haloMesh.setMatrixAt(TARGET_CAP + i, _zeroMat);
        continue;
      }

      _pos.set(s.x, s.y, s.z);
      _quat.identity();
      const sc = s.triggered ? 0.14 : 0.22;
      _scl.set(sc, sc, 0.08);
      _mat.compose(_pos, _quat, _scl);
      switchMesh.setMatrixAt(i, _mat);

      const colHex = s.triggered ? 0x4cff9a : s.colorHex;
      _col.setHex(colHex);
      switchMesh.setColorAt(i, _col);

      _scl.setScalar(s.triggered ? 0.24 : 0.48 * (0.92 + Math.sin(time * 6.5) * 0.10));
      _mat.compose(_pos, _quat, _scl);
      haloMesh.setMatrixAt(TARGET_CAP + i, _mat);
      haloMesh.setColorAt(TARGET_CAP + i, _col);

      if (!s.triggered && s.z > -18.0 && s.z < -0.25) {
        pushMagnet(s.x, s.y, s.z, 2.9);
      }
    }
    if (switchDirty) {
      switchMesh.instanceMatrix.needsUpdate = true;
      if (switchMesh.instanceColor) switchMesh.instanceColor.needsUpdate = true;
    }
    if (haloDirty) {
      haloMesh.instanceMatrix.needsUpdate = true;
      if (haloMesh.instanceColor) haloMesh.instanceColor.needsUpdate = true;
    }

    // 4. Render Flowing Optical Resonance Filaments (Keystone->Echo, Switch->Door, Domino Trigger->Blade)
    let beamCount = 0;
    const pushBeam = (x1, y1, z1, x2, y2, z2, width, colorHex) => {
      if (beamCount >= BEAM_CAP) return;
      _dir.set(x2 - x1, y2 - y1, z2 - z1);
      const len = _dir.length();
      if (len < 0.05) return;
      _dir.multiplyScalar(1 / len);
      _pos.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
      _quat.setFromUnitVectors(_yAxis, _dir);
      _scl.set(width, len, 1);
      _mat.compose(_pos, _quat, _scl);
      beamMesh.setMatrixAt(beamCount, _mat);
      _col.setHex(colorHex);
      beamMesh.setColorAt(beamCount, _col);
      beamCount++;
    };

    // Keystone Constellation & Domino Trigger Optical Filaments
    for (let i = 0; i < TARGET_CAP && beamCount < BEAM_CAP; i++) {
      const master = targets[i];
      if (!master.active || master.collapseDelay >= 0) continue;
      if (master.kind === KIND.KEYSTONE && master.linkId) {
        for (let j = 0; j < TARGET_CAP && beamCount < BEAM_CAP; j++) {
          const echo = targets[j];
          if (echo.active && echo.kind === KIND.MOBILE_CUBE && echo.linkId === master.linkId) {
            pushBeam(master.x, master.y, master.z, echo.x, echo.y, echo.z, 0.026, master.shellColorHex);
          }
        }
      } else if (master.kind === KIND.DOMINO_TRIGGER && master.linkId) {
        for (let j = 0; j < GLASS_CAP && beamCount < BEAM_CAP; j++) {
          const b = glasses[j];
          if (b.active && b.kind === KIND.DOMINO_BLADE && b.linkId === master.linkId && b.dominoIndex === 0) {
            pushBeam(master.x, master.y, master.z, b.x, b.y, b.z, 0.032, master.colorHex);
            break;
          }
        }
      }
    }

    // Pier Switch -> Blast Door Optical Lock Pulses
    for (let i = 0; i < SWITCH_CAP && beamCount < BEAM_CAP; i++) {
      const sw = switches[i];
      if (!sw.active || sw.triggered || !sw.linkId) continue;
      let links = 0;
      for (let j = 0; j < GLASS_CAP && beamCount < BEAM_CAP && links < 2; j++) {
        const g = glasses[j];
        if (g.active && g.kind === KIND.BLAST_DOOR && !g.doorOpened && g.linkId === sw.linkId) {
          pushBeam(sw.x, sw.y, sw.z, g.x, g.y, g.z, 0.030, sw.colorHex);
          links++;
        }
      }
    }

    if (beamCount > 0 || prevBeamCount > 0) {
      for (let i = beamCount; i < prevBeamCount; i++) {
        beamMesh.setMatrixAt(i, _zeroMat);
      }
      prevBeamCount = beamCount;
      beamMesh.instanceMatrix.needsUpdate = true;
      if (beamMesh.instanceColor) beamMesh.instanceColor.needsUpdate = true;
    }
  }

  function dispose() {
    glassMesh.removeFromParent();
    coreMesh.removeFromParent();
    shellMesh.removeFromParent();
    haloMesh.removeFromParent();
    switchMesh.removeFromParent();
    breachCoreMesh.removeFromParent();
    breachShellMesh.removeFromParent();
    breachHaloMesh.removeFromParent();
    beamMesh.removeFromParent();

    glassMesh.dispose();
    glassGeo.dispose();
    glassMat.dispose();

    coreMesh.dispose();
    coreGeo.dispose();
    coreMat.dispose();

    shellMesh.dispose();
    shellGeo.dispose();
    shellMat.dispose();

    haloMesh.dispose();
    haloGeo.dispose();
    haloMat.dispose();

    switchMesh.dispose();
    switchGeo.dispose();
    switchMat.dispose();

    breachCoreMesh.dispose();
    breachCoreMat.dispose();

    breachShellMesh.dispose();
    breachShellMat.dispose();

    breachHaloMesh.dispose();
    breachHaloMat.dispose();

    beamMesh.dispose();
    beamMat.dispose();
  }

  return {
    magnetTargets,
    breachers,
    isGateActive: () => gateActive,
    spawnGiantCrystalGate,
    spawnMenuPrism,
    clearAllActive,
    resetForRun,
    queueSignatureWave,
    processBreacherHands,
    testOrbHits,
    update,
    dispose,
  };
}
