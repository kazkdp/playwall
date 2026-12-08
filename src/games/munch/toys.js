// 7-Pool Studio PBR Toybox + 1 BatchedMesh Sculpted Specials (Coiled Spring, Horseshoe Magnet,
// Whackable Star Pinata) — 380 Capacity (306 Floor + 50 Shared Burst Reserve + 24 Real-Tabletop Bonus),
// Soft Directional Contact Shadows, Unified VFX, Analytical Stacked Tower Collapse, Sill-Waterfall
// Level Entrances, Orbiting Roundabouts & Penguin Parades, 100% Dedicated Bare-Hand Grab/Toss/Scoop/Whack,
// ±22-deg Magnetic Mouth-Assist, and Real XRPlane Room-Wall Ricochet Physics.
// Zero DepthOccludable (stripped for Quest 3 opaque early-Z performance and stability).
import {
  BatchedMesh,
  CanvasTexture,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  Vector4,
} from '@iwsdk/core';
import {
  TIERS,
  THEMES,
  DEFAULT_ZONE,
  ACTIVE_BASE_ITEMS,
  BURST_RESERVE_COUNT,
  TOTAL_POOL_CAPACITY,
  ZONE_Z_MIN,
  generateLevelLayout,
  generateTabletopSpawns,
  insideFurniture,
} from './themes.js';
import { buildThemeToyGeometries, buildSpecialGeometries } from './toy-geometries.js';

export const STATE_STANDING = 0;
export const STATE_SWALLOWING = 1;
export const STATE_SWALLOWED = 2;
export const STATE_FIRING = 3;
export const STATE_EATEN = 4;
export const STATE_DORMANT = 5;
export const STATE_TEETERING = 6;
export const STATE_TABLETOP = 7;
export const STATE_FALLING = 8;
export const STATE_WATERFALL = 9;
export const STATE_HELD = 10;
export const STATE_THROWN = 11;

const VFX_CAPACITY = 260;
const SPECIAL_BATCH_CAP = 12;
const CONFETTI_COLORS = [0xff3b8d, 0x00f0ff, 0xffd633, 0x4cff72, 0xb85cff, 0xff7b29, 0xffffff];
const FIRE_COLORS = [0xff5500, 0xffae00, 0xfff07a, 0xff2a6d];
const BOUNCE_COLORS = [0x6bff3b, 0xffe64d, 0x00f5a8, 0xffffff];
const PINATA_COLORS = [0xffd633, 0xff4da6, 0x00f0ff, 0x5eff7b];
const MAGNET_COLORS = [0xff85c8, 0x7ef5d8, 0xffe57f];
const DUST_COLORS = [0xf7efe4, 0xe8dfd1, 0xfff9f0];
const GRAB_COLORS = [0xffe866, 0xffffff, 0x62f4ff];

// Reusable scratch math objects (zero per-frame heap allocations)
const _mat = new Matrix4();
const _zeroMat = new Matrix4().makeScale(0, 0, 0);
const _pos = new Vector3();
const _scl = new Vector3();
const _quat = new Quaternion();
const _tipQuat = new Quaternion();
const _tipAxis = new Vector3();
const _euler = new Euler();
const _col = new Color();

function createSurfaceBumpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);

  let seed = 424242;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 2 + rand() * 14;
    const h = 1 + rand() * 3;
    const v = Math.floor(104 + rand() * 48);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, w, h);
  }
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createShadowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  const cx = size * 0.5;
  const grad = g.createRadialGradient(cx, cx, 2, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(5, 4, 14, 0.72)');
  grad.addColorStop(0.38, 'rgba(5, 4, 14, 0.44)');
  grad.addColorStop(0.72, 'rgba(5, 4, 14, 0.16)');
  grad.addColorStop(1.0, 'rgba(5, 4, 14, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/**
 * Calibrated Passthrough PBR Material shared by all 7 InstancedMesh toy pools AND the 1 BatchedMesh specials pool:
 *  - Per-vertex roughness, metalness, emissiveGlow (`aToyMat`) + baked base contact AO (`aBaseAO`)
 *  - Passthrough-calibrated emissive wash (`0.03`) and subtle Fresnel rim (`0.16`) so toys sit grounded in real room light
 *  - True world-space `floorY` clipping supporting BOTH `USE_INSTANCING` and `USE_BATCHING`!
 */
export function createToyMaterial(uFloorYRef, uVortexWorldRef, bumpMap) {
  const mat = new MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 1.0,
    metalness: 1.0,
    bumpMap,
    bumpScale: 0.0042,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFloorY = uFloorYRef;
    shader.uniforms.uVortexWorld = uVortexWorldRef;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aToyMat;
attribute float aBaseAO;
varying vec4 vToyMat;
varying float vBaseAO;
varying vec3 vWorldPos;`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
vToyMat = aToyMat;
vBaseAO = aBaseAO;
#if defined( USE_COLOR )
  vColor.rgb = mix( color.rgb, vColor.rgb, aToyMat.x );
#endif`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 munchWorldPos = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  munchWorldPos = batchingMatrix * munchWorldPos;
#endif
#ifdef USE_INSTANCING
  munchWorldPos = instanceMatrix * munchWorldPos;
#endif
munchWorldPos = modelMatrix * munchWorldPos;
vWorldPos = munchWorldPos.xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uFloorY;
uniform vec4 uVortexWorld;
varying vec4 vToyMat;
varying float vBaseAO;
varying vec3 vWorldPos;`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `if ( vWorldPos.y < uFloorY ) {
  float munchDepth = uFloorY - vWorldPos.y;
  if ( munchDepth > 1.10 ) discard;
  // Exact eye-ray intersection with floor plane y = uFloorY so nothing pokes through carpet!
  float rayDenom = cameraPosition.y - vWorldPos.y;
  if ( rayDenom > 0.001 ) {
    float tFloor = clamp(munchDepth / rayDenom, 0.0, 1.0);
    vec2 floorHit = mix(vWorldPos.xz, cameraPosition.xz, tFloor);
    if ( length(floorHit - uVortexWorld.xy) > uVortexWorld.z ) discard;
  } else {
    discard;
  }
  float munchFrac = clamp(munchDepth / 1.15, 0.0, 1.0);
  float munchPitR = mix(uVortexWorld.z, uVortexWorld.w, munchFrac);
  if ( length(vWorldPos.xz - uVortexWorld.xy) > munchPitR + 0.02 ) discard;
}
#include <clipping_planes_fragment>`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
diffuseColor.rgb *= vBaseAO;
if ( vWorldPos.y < uFloorY ) {
  float pitDark = clamp((uFloorY - vWorldPos.y) / 0.85, 0.0, 1.0);
  diffuseColor.rgb *= (1.0 - pitDark * pitDark * 0.92);
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(vToyMat.y, 0.06, 0.96);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
metalnessFactor = clamp(vToyMat.z, 0.0, 0.88);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
#if defined( USE_COLOR )
  totalEmissiveRadiance += vColor.rgb * (0.012 + vToyMat.w * 0.56);
#endif
float munchFres = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
totalEmissiveRadiance += vec3(1.0, 0.96, 0.90) * (munchFres * munchFres * munchFres) * 0.10;
if ( vWorldPos.y < uFloorY ) {
  float pitDarkE = clamp((uFloorY - vWorldPos.y) / 0.85, 0.0, 1.0);
  totalEmissiveRadiance *= (1.0 - pitDarkE * pitDarkE * 0.94);
}`,
      );
  };
  mat.customProgramCacheKey = () => 'munch_toy_pbr_v6_raylip';
  return mat;
}

export function createToyBox({ parent }) {
  const uFloorY = { value: 0.0 };
  const uVortexWorld = { value: new Vector4(0, 1.45, 0.15, 0.11) };
  const _vortexWorld = new Vector3();
  const bumpTex = createSurfaceBumpTexture();
  const toyMaterial = createToyMaterial(uFloorY, uVortexWorld, bumpTex);

  const toysGroup = new Group();
  parent.add(toysGroup);

  let currentGeoThemeId = THEMES[0].id;
  let geometries = buildThemeToyGeometries(currentGeoThemeId);

  // 7 InstancedMesh pools (7 draw calls for all regular floor, tower, parade & reserve toys)
  const pools = TIERS.map((tier, idx) => {
    const cap = tier.count + (tier.reserve ?? 0);
    const mesh = new InstancedMesh(geometries[idx], toyMaterial, cap);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    for (let i = 0; i < cap; i++) {
      mesh.setMatrixAt(i, _zeroMat);
      mesh.setColorAt(i, _col.setHex(0xffffff));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    toysGroup.add(mesh);
    return mesh;
  });

  // 1 BatchedMesh for all 3 sculpted physical specials (Coiled Spring, Horseshoe Magnet, Star Pinata) — 1 draw call!
  const specialGeos = buildSpecialGeometries();
  const totalSpecialVerts =
    specialGeos.bounce.attributes.position.count +
    specialGeos.magnet.attributes.position.count +
    specialGeos.pinata.attributes.position.count +
    64;
  const specialBatch = new BatchedMesh(SPECIAL_BATCH_CAP, totalSpecialVerts, totalSpecialVerts, toyMaterial);
  specialBatch.frustumCulled = false;
  specialBatch.sortObjects = false;
  specialBatch.renderOrder = 2;

  const specialGeoIds = {
    bounce: specialBatch.addGeometry(specialGeos.bounce),
    magnet: specialBatch.addGeometry(specialGeos.magnet),
    pinata: specialBatch.addGeometry(specialGeos.pinata),
  };

  // Pre-allocate permanent instance slots per special type (zero allocation churn on level reload!)
  const specialSlotPools = {
    bounce: [],
    magnet: [],
    pinata: [],
  };
  for (let i = 0; i < 3; i++) {
    const id = specialBatch.addInstance(specialGeoIds.bounce);
    specialBatch.setMatrixAt(id, _zeroMat);
    specialBatch.setColorAt(id, _col.setHex(0xffffff));
    specialBatch.setVisibleAt(id, false);
    specialSlotPools.bounce.push(id);
  }
  for (let i = 0; i < 3; i++) {
    const id = specialBatch.addInstance(specialGeoIds.magnet);
    specialBatch.setMatrixAt(id, _zeroMat);
    specialBatch.setColorAt(id, _col.setHex(0xffffff));
    specialBatch.setVisibleAt(id, false);
    specialSlotPools.magnet.push(id);
  }
  for (let i = 0; i < 4; i++) {
    const id = specialBatch.addInstance(specialGeoIds.pinata);
    specialBatch.setMatrixAt(id, _zeroMat);
    specialBatch.setColorAt(id, _col.setHex(0xffffff));
    specialBatch.setVisibleAt(id, false);
    specialSlotPools.pinata.push(id);
  }
  toysGroup.add(specialBatch);

  // 1 Contact-Shadow InstancedMesh (1 draw call for up to 380 floor & tabletop ground shadows)
  const shadowGeo = new PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowTex = createShadowTexture();
  const shadowMat = new MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });
  const shadowMesh = new InstancedMesh(shadowGeo, shadowMat, TOTAL_POOL_CAPACITY);
  shadowMesh.frustumCulled = false;
  shadowMesh.renderOrder = 1;
  parent.add(shadowMesh);

  // 1 Unified Studio VFX InstancedMesh (1 draw call: dust puffs, vacuum motes, pinch sparks, pinata bursts, confetti)
  const vfxGeo = new OctahedronGeometry(0.019, 0);
  const vfxMat = new MeshBasicMaterial({ color: 0xffffff });
  const vfxMesh = new InstancedMesh(vfxGeo, vfxMat, VFX_CAPACITY);
  vfxMesh.frustumCulled = false;
  vfxMesh.renderOrder = 8;
  parent.add(vfxMesh);

  const vfx = [];
  let vfxCursor = 0;
  for (let i = 0; i < VFX_CAPACITY; i++) {
    vfx.push({
      active: false,
      mode: 0,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      sx: 1, sy: 1, sz: 1,
      gravity: 4.5,
      drag: 0.985,
      age: 0,
      life: 1,
      vortexAngle: 0,
      vortexDist: 0,
    });
    vfxMesh.setMatrixAt(i, _zeroMat);
    vfxMesh.setColorAt(i, _col.setHex(0xffffff));
  }
  vfxMesh.instanceMatrix.needsUpdate = true;
  if (vfxMesh.instanceColor) vfxMesh.instanceColor.needsUpdate = true;

  // Flat pre-allocated item table (380 slots total; zero allocations during gameplay)
  const items = [];
  const burstReserveItems = [];
  const tabletopReserveItems = [];
  let shadowIdx = 0;
  for (let t = 0; t < TIERS.length; t++) {
    const baseCount = TIERS[t].count;
    const cap = baseCount + (TIERS[t].reserve ?? 0);
    for (let s = 0; s < cap; s++) {
      const it = {
        index: shadowIdx,
        tier: t,
        slotIndex: s,
        shadowIndex: shadowIdx++,
        isReserve: s >= baseCount,
        specialBatchId: -1,
        state: STATE_DORMANT,
        heldBy: null,
        x: 0, y: 0, z: 1.2,
        baseX: 0, baseZ: 1.2,
        stackY: 0,
        supportIdx: -1,
        surfaceY: 0,
        vx: 0, vy: 0, vz: 0,
        yaw: 0,
        spinX: 0, spinZ: 0,
        rotX: 0, rotZ: 0,
        baseScale: 1,
        colorHex: 0xffffff,
        phase: (shadowIdx * 1.618) % (Math.PI * 2),
        behavior: 'static',
        special: 'none',
        laneAxis: 0,
        laneDir: 1,
        orbitCx: 0,
        orbitCz: 0,
        orbitR: 0,
        orbitSpeed: 0,
        orbitPhase: 0,
        wfDelay: 0,
        wfT: 0,
        wfDur: 0.55,
        wfStartX: 0,
        wfStartY: -0.5,
        wfStartZ: 0.08,
        wfPeakY: 0.1,
        wfSpinX: 0,
        wfSpinZ: 0,
        springDelay: 0,
        springT: 0,
        hopTimer: 0,
        hopDur: 0,
        hopStartX: 0, hopStartZ: 0,
        hopEndX: 0, hopEndZ: 0,
        hopPeak: 0,
        runawayCooldown: 0,
        wobbleAmp: 0,
        wobbleAngle: 0,
        teeterT: 0,
        teeterDur: 0,
        teeterDir: 0,
        swallowT: 0,
        swallowStartX: 0,
        swallowStartZ: 0,
        swallowAngle: 0,
        swallowTiltDir: 0,
        fireT: 0,
        fireDur: 0.56,
        fireStartX: 0, fireStartY: 0, fireStartZ: 0,
        fireEndX: 0, fireEndY: 0, fireEndZ: 0,
        firePeakY: 0.6,
        fireSpinX: 0, fireSpinY: 0,
        trailTimer: 0,
        bounces: 0,
        thrownAssisted: false,
      };
      items.push(it);
      if (t === 0 && s >= baseCount) {
        if (s < baseCount + BURST_RESERVE_COUNT) burstReserveItems.push(it);
        else tabletopReserveItems.push(it);
      }
    }
  }

  const tierOffsets = [];
  let off = 0;
  for (let t = 0; t < TIERS.length; t++) {
    tierOffsets.push(off);
    off += TIERS[t].count + (TIERS[t].reserve ?? 0);
  }

  const swallowedQueue = [];
  let queueHead = 0;
  let activeFiring = 0;
  let currentTheme = THEMES[0];
  let levelFurniture = [];
  let levelBounds = { ...DEFAULT_ZONE };
  let roomWalls = [];
  let magnetMoteTimer = 0;
  let hoverIdxLeft = -1;
  let hoverIdxRight = -1;

  function setItemMatrix(it, mat) {
    if (it.specialBatchId >= 0) {
      specialBatch.setVisibleAt(it.specialBatchId, true);
      specialBatch.setMatrixAt(it.specialBatchId, mat);
    } else {
      pools[it.tier].setMatrixAt(it.slotIndex, mat);
    }
  }

  function hideItemVisual(it) {
    if (it.specialBatchId >= 0) {
      specialBatch.setVisibleAt(it.specialBatchId, false);
      specialBatch.setMatrixAt(it.specialBatchId, _zeroMat);
    }
    pools[it.tier].setMatrixAt(it.slotIndex, _zeroMat);
  }

  function swapGeometriesForTheme(themeId) {
    if (themeId === currentGeoThemeId) return;
    const nextGeos = buildThemeToyGeometries(themeId);
    for (let t = 0; t < pools.length; t++) {
      pools[t].geometry = nextGeos[t];
      geometries[t].dispose();
    }
    geometries = nextGeos;
    currentGeoThemeId = themeId;
  }

  function setWorldFloorY(worldFloorY) {
    uFloorY.value = worldFloorY - 0.002;
  }

  function setRoomWalls(walls) {
    roomWalls = Array.isArray(walls) ? walls : [];
  }

  function setHoveredIndices(leftIdx, rightIdx) {
    hoverIdxLeft = leftIdx;
    hoverIdxRight = rightIdx;
  }

  function allocVfx() {
    const p = vfx[vfxCursor];
    const idx = vfxCursor;
    vfxCursor = (vfxCursor + 1) % VFX_CAPACITY;
    return { p, idx };
  }

  function spawnVfxBurst(ox, oy, oz, count = 14, colors = PINATA_COLORS, opts = {}) {
    const speedMin = opts.speedMin ?? 0.55;
    const speedMax = opts.speedMax ?? 1.85;
    const upMin = opts.upMin ?? 0.8;
    const upMax = opts.upMax ?? 2.2;
    const scale = opts.scale ?? 0.9;
    const gravity = opts.gravity ?? 4.8;
    const lifeMin = opts.lifeMin ?? 0.45;
    const lifeMax = opts.lifeMax ?? 0.95;
    const flatRibbon = opts.flatRibbon ?? false;

    for (let i = 0; i < count; i++) {
      const { p, idx } = allocVfx();
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.mode = 0;
      p.x = ox + (Math.random() - 0.5) * 0.05;
      p.y = oy + (Math.random() - 0.5) * 0.04;
      p.z = oz + (Math.random() - 0.5) * 0.05;
      p.vx = Math.cos(ang) * spd;
      p.vy = upMin + Math.random() * (upMax - upMin);
      p.vz = Math.sin(ang) * spd + (opts.forwardBias ?? 0);
      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 14;
      p.vry = (Math.random() - 0.5) * 14;
      p.vrz = (Math.random() - 0.5) * 14;
      p.sx = scale * (flatRibbon ? 1.55 : 0.85 + Math.random() * 0.5);
      p.sy = scale * (flatRibbon ? 0.25 : 0.85 + Math.random() * 0.5);
      p.sz = scale * (flatRibbon ? 1.05 : 0.85 + Math.random() * 0.5);
      p.gravity = gravity;
      p.drag = flatRibbon ? 0.972 : 0.985;
      p.age = 0;
      p.life = lifeMin + Math.random() * (lifeMax - lifeMin);
      _col.setHex(colors[i % colors.length]);
      vfxMesh.setColorAt(idx, _col);
    }
    if (vfxMesh.instanceColor) vfxMesh.instanceColor.needsUpdate = true;
  }

  function spawnVortexMote(vx, wallFloorY, vz, holeR, colorHex) {
    const { p, idx } = allocVfx();
    const ang = Math.random() * Math.PI * 2;
    const dist = holeR * (1.12 + Math.random() * 0.82);
    p.active = true;
    p.mode = 1;
    p.vortexAngle = ang;
    p.vortexDist = dist;
    p.x = vx + Math.cos(ang) * dist;
    p.y = wallFloorY + 0.025 + Math.random() * 0.05;
    p.z = vz + Math.sin(ang) * dist;
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.rx = ang; p.ry = 0; p.rz = 0;
    p.vrx = 6; p.vry = 9; p.vrz = 5;
    p.sx = 0.65; p.sy = 0.65; p.sz = 0.65;
    p.age = 0;
    p.life = 0.40 + Math.random() * 0.22;
    _col.setHex(colorHex);
    vfxMesh.setColorAt(idx, _col);
    if (vfxMesh.instanceColor) vfxMesh.instanceColor.needsUpdate = true;
  }

  function burstConfetti(ox, oy, oz) {
    spawnVfxBurst(ox, oy, oz, 140, CONFETTI_COLORS, {
      speedMin: 0.95,
      speedMax: 3.15,
      upMin: 0.9,
      upMax: 3.25,
      forwardBias: 0.95,
      scale: 1.35,
      gravity: 3.4,
      lifeMin: 1.75,
      lifeMax: 2.65,
      flatRibbon: true,
    });
  }

  function collapseDependents(baseIdx, wallFloorY, onTowerCollapse, impulse = 1.0) {
    let collapsed = 0;
    for (let i = 0; i < items.length; i++) {
      const dep = items[i];
      if (dep.supportIdx !== baseIdx) continue;
      const prevStackY = dep.stackY;
      dep.supportIdx = -1;
      dep.stackY = 0;
      if (dep.state === STATE_STANDING || dep.state === STATE_WATERFALL) {
        dep.state = STATE_FALLING;
        dep.y = wallFloorY + Math.max(0.05, prevStackY);
        const ang = dep.phase + Math.random() * 1.4;
        const spd = (0.35 + Math.random() * 0.55) * impulse;
        dep.vx = Math.cos(ang) * spd;
        dep.vy = (0.55 + Math.random() * 0.65) * impulse;
        dep.vz = Math.sin(ang) * spd;
        dep.spinX = (Math.random() - 0.5) * 12;
        dep.spinZ = (Math.random() - 0.5) * 12;
        dep.bounces = 0;
        collapsed++;
        spawnVfxBurst(dep.x, dep.y, dep.z, 4, DUST_COLORS, {
          speedMin: 0.25, speedMax: 0.75, upMin: 0.25, upMax: 0.7, scale: 0.65, gravity: 2.6, lifeMin: 0.22, lifeMax: 0.42,
        });
        collapsed += collapseDependents(dep.index, wallFloorY, null, impulse * 1.08);
      }
    }
    if (collapsed > 0 && onTowerCollapse) onTowerCollapse(collapsed);
    return collapsed;
  }

  function nudgeNeighbors(ox, oz, radius, impulse) {
    const r2 = radius * radius;
    const morselEnd = TIERS[0].count + TIERS[1].count;
    for (let i = 0; i < morselEnd; i++) {
      const n = items[i];
      if (n.state !== STATE_STANDING || n.tier > 1 || n.supportIdx >= 0) continue;
      const dx = n.x - ox;
      const dz = n.z - oz;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < r2) {
        const d = Math.sqrt(d2);
        const k = (1 - d / radius) * impulse;
        n.vx += (dx / d) * k;
        n.vz += (dz / d) * k;
        n.wobbleAmp = Math.max(n.wobbleAmp, 0.22);
        n.wobbleAngle = Math.atan2(dz, dx);
      }
    }
  }

  function bounceAgainstRoomWalls(it, fp, onWallRicochet) {
    let hitWall = false;

    // 1. Real detected Quest XRPlane vertical walls (if any inside/around play space)
    for (let w = 0; w < roomWalls.length; w++) {
      const wall = roomWalls[w];
      if (it.x < wall.minX - 0.25 || it.x > wall.maxX + 0.25 || it.z < wall.minZ - 0.25 || it.z > wall.maxZ + 0.25) continue;
      const signedDist = it.x * wall.nx + it.z * wall.nz - wall.d;
      const vDotN = it.vx * wall.nx + it.vz * wall.nz;
      if (signedDist < fp + 0.04 && signedDist > -0.25 && vDotN < -0.15) {
        const push = (fp + 0.04) - signedDist;
        it.x += wall.nx * push;
        it.z += wall.nz * push;
        it.vx -= 1.62 * vDotN * wall.nx;
        it.vz -= 1.62 * vDotN * wall.nz;
        hitWall = true;
      }
    }

    // 2. Strict room playzone boundary clamping (never let toys leave the room!)
    const minX = levelBounds.x0 + fp + 0.03;
    const maxX = levelBounds.x1 - fp - 0.03;
    if (it.x < minX) {
      it.x = minX;
      if (it.vx < -0.2) hitWall = true;
      it.vx = Math.abs(it.vx) * 0.60;
    } else if (it.x > maxX) {
      it.x = maxX;
      if (it.vx > 0.2) hitWall = true;
      it.vx = -Math.abs(it.vx) * 0.60;
    }

    const minZ = it.state === STATE_THROWN ? (levelBounds.mode === 'around' ? levelBounds.z0 + fp : 0.09) : levelBounds.z0 + fp + 0.03;
    const maxZ = levelBounds.z1 - fp - 0.03;
    if (it.z < minZ) {
      it.z = minZ;
      if (it.vz < -0.2) hitWall = true;
      it.vz = Math.abs(it.vz) * 0.56;
    } else if (it.z > maxZ) {
      it.z = maxZ;
      if (it.vz > 0.2) hitWall = true;
      it.vz = -Math.abs(it.vz) * 0.60;
    }

    if (hitWall) {
      spawnVfxBurst(it.x, it.y + 0.04, it.z, 6, [it.colorHex, 0xffffff], {
        speedMin: 0.35, speedMax: 1.15, upMin: 0.3, upMax: 1.0, scale: 0.62, lifeMin: 0.20, lifeMax: 0.40,
      });
      if (onWallRicochet) onWallRicochet(it);
    }
    return hitWall;
  }

  function loadLevel(level, furnitureRects = [], tabletops = [], opts = {}) {
    const sillY = opts.sillY ?? -0.52;
    const wallFloorY = opts.wallFloorY ?? -1.35;
    const useWaterfall = opts.waterfall === true;
    levelBounds = opts.zoneBounds || { ...DEFAULT_ZONE };

    currentTheme = THEMES[(level - 1) % THEMES.length];
    swapGeometriesForTheme(currentTheme.id);
    levelFurniture = furnitureRects;
    swallowedQueue.length = 0;
    queueHead = 0;
    activeFiring = 0;
    hoverIdxLeft = -1;
    hoverIdxRight = -1;

    // Reset all BatchedMesh special instances hidden
    const specialCursors = { bounce: 0, magnet: 0, pinata: 0 };
    for (const key of ['bounce', 'magnet', 'pinata']) {
      for (const id of specialSlotPools[key]) {
        specialBatch.setVisibleAt(id, false);
        specialBatch.setMatrixAt(id, _zeroMat);
      }
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.state = STATE_DORMANT;
      it.specialBatchId = -1;
      it.heldBy = null;
      it.vx = 0; it.vy = 0; it.vz = 0;
      it.stackY = 0;
      it.supportIdx = -1;
      it.rotX = 0; it.rotZ = 0;
      it.spinX = 0; it.spinZ = 0;
      it.hopTimer = 0; it.hopDur = 0;
      it.wobbleAmp = 0;
      it.teeterT = 0; it.teeterDur = 0;
      it.swallowT = 0;
      it.fireT = 0;
      it.wfDelay = 0; it.wfT = 0;
      it.runawayCooldown = 0;
      it.bounces = 0;
      it.thrownAssisted = false;
      it.behavior = 'static';
      it.special = 'none';
      pools[it.tier].setMatrixAt(it.slotIndex, _zeroMat);
      shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);
    }

    // 1. Place 60 well-spaced multi-scale floor toys across the whole room floor
    const layout = generateLevelLayout(level, furnitureRects, levelBounds);
    let stackedCount = 0;
    let paradeCount = 0;
    let specialCount = 0;
    for (let i = 0; i < layout.length; i++) {
      const sp = layout[i];
      const idx = tierOffsets[sp.tier] + sp.slotIndex;
      const it = items[idx];
      it.x = sp.x;
      it.z = sp.z;
      it.baseX = sp.x;
      it.baseZ = sp.z;
      it.stackY = sp.stackY ?? 0;
      it.supportIdx = sp.supportTier >= 0 ? (tierOffsets[sp.supportTier] + sp.supportSlot) : -1;
      if (it.supportIdx >= 0) stackedCount++;
      it.y = wallFloorY + it.stackY;
      it.yaw = sp.yaw;
      it.baseScale = sp.scale;
      it.behavior = sp.behavior;
      if (sp.behavior === 'orbit' || sp.behavior === 'parade') paradeCount++;
      it.special = sp.special;
      it.laneAxis = sp.laneAxis;
      it.laneDir = sp.laneDir;
      it.orbitCx = sp.orbitCx ?? 0;
      it.orbitCz = sp.orbitCz ?? 0;
      it.orbitR = sp.orbitR ?? 0;
      it.orbitSpeed = sp.orbitSpeed ?? 0;
      it.orbitPhase = sp.orbitPhase ?? 0;

      // Route the 3 sculpted physical specials into the single BatchedMesh draw call!
      if (sp.special === 'bounce' || sp.special === 'magnet' || sp.special === 'pinata') {
        const poolIds = specialSlotPools[sp.special];
        const cursor = specialCursors[sp.special];
        if (cursor < poolIds.length) {
          it.specialBatchId = poolIds[cursor];
          specialCursors[sp.special] = cursor + 1;
          specialCount++;
          // Ensure its regular tier InstancedMesh slot stays invisible
          pools[sp.tier].setMatrixAt(sp.slotIndex, _zeroMat);
        }
      }

      if (useWaterfall) {
        const tierOrder = (TIERS.length - 1 - sp.tier) * 0.065;
        const stackExtra = it.supportIdx >= 0 ? (0.14 + it.stackY * 0.45) : 0;
        const distWave = Math.min(0.28, (sp.z - ZONE_Z_MIN) * 0.14);
        it.state = STATE_WATERFALL;
        it.wfDelay = Math.max(0.01, tierOrder + distWave + stackExtra + ((idx * 37) % 11) * 0.012);
        it.wfT = 0;
        it.wfDur = 0.44 + Math.min(0.24, (sp.z - ZONE_Z_MIN) * 0.11);
        it.wfStartX = Math.max(-0.82, Math.min(0.82, sp.x * 0.62));
        it.wfStartY = sillY + 0.03;
        it.wfStartZ = 0.08;
        it.wfPeakY = Math.max(sillY + 0.18, wallFloorY + it.stackY + 0.42 + (sp.tier * 0.04));
        it.wfSpinX = (it.supportIdx >= 0 || sp.tier >= 5) ? Math.PI * 2 : (Math.PI * 2 * ((idx % 2) ? 1 : -1));
        it.wfSpinZ = (idx % 3 - 1) * 2.2;
        it.springDelay = 0;
        it.springT = 1;
      } else {
        it.state = STATE_STANDING;
        it.springDelay = Math.min(0.55, sp.z * 0.20 + (sp.tier * 0.032));
        it.springT = 0;
      }

      const palette = currentTheme.tierTints[sp.tier];
      let hex = palette[sp.colorIdx % palette.length];
      if (sp.special === 'pinata') hex = 0xffd23f;
      else if (sp.special === 'magnet') hex = 0xe82038;
      else if (sp.special === 'bounce') hex = 0x5eff5a;
      it.colorHex = hex;
      _col.setHex(hex);
      pools[sp.tier].setColorAt(sp.slotIndex, _col);
    }

    // 2. Prepare 50 shared burst reserve morsel colours
    const gemPal = currentTheme.tierTints[0];
    for (let i = 0; i < burstReserveItems.length; i++) {
      const it = burstReserveItems[i];
      it.colorHex = gemPal[i % gemPal.length];
      _col.setHex(it.colorHex);
      pools[0].setColorAt(it.slotIndex, _col);
    }

    // 3. Place up to 24 grabbable & swattable bonus morsels right on top of real Quest-detected tables!
    const tableSpawns = generateTabletopSpawns(level, tabletops);
    for (let i = 0; i < tableSpawns.length && i < tabletopReserveItems.length; i++) {
      const sp = tableSpawns[i];
      const it = tabletopReserveItems[i];
      it.state = STATE_TABLETOP;
      it.x = sp.x;
      it.z = sp.z;
      it.baseX = sp.x;
      it.baseZ = sp.z;
      it.surfaceY = sp.surfaceY;
      it.y = sp.surfaceY;
      it.yaw = sp.yaw;
      it.baseScale = sp.scale;
      it.springDelay = 0.12 + i * 0.025;
      it.springT = 0;
      it.colorHex = gemPal[(sp.colorIdx + 2) % gemPal.length];
      _col.setHex(it.colorHex);
      pools[0].setColorAt(it.slotIndex, _col);
    }

    for (let t = 0; t < pools.length; t++) {
      pools[t].instanceMatrix.needsUpdate = true;
      if (pools[t].instanceColor) pools[t].instanceColor.needsUpdate = true;
    }

    return {
      total: ACTIVE_BASE_ITEMS,
      tabletopCount: Math.min(tableSpawns.length, tabletopReserveItems.length),
      stackedCount,
      paradeCount,
      specialCount,
      theme: currentTheme,
    };
  }

  function claimBurstMorsel() {
    for (let i = 0; i < burstReserveItems.length; i++) {
      if (burstReserveItems[i].state === STATE_DORMANT) return burstReserveItems[i];
    }
    return null;
  }

  // Pops up to 6 glittering bonus morsels onto open floor around a whacked or swallowed Star Pinata!
  function triggerPinataBurst(ox, oz, wallFloorY, count = 6, colors = PINATA_COLORS) {
    let spawned = 0;
    const fp = TIERS[0].footprint;
    for (let k = 0; k < count; k++) {
      const it = claimBurstMorsel();
      if (!it) break;

      let tx = ox;
      let tz = oz;
      for (let tries = 0; tries < 10; tries++) {
        const ang = (spawned / count) * Math.PI * 2 + 0.4 + tries * 0.55;
        const dist = 0.26 + (tries < 5 ? 0.20 : 0.08);
        const cx = Math.max(levelBounds.x0 + fp + 0.05, Math.min(levelBounds.x1 - fp - 0.05, ox + Math.cos(ang) * dist));
        const cz = Math.max(levelBounds.z0 + fp + 0.05, Math.min(levelBounds.z1 - fp - 0.05, oz + Math.sin(ang) * dist));
        if (levelFurniture.length === 0 || !insideFurniture(cx, cz, fp + 0.05, levelFurniture)) {
          tx = cx;
          tz = cz;
          break;
        }
      }

      it.state = STATE_STANDING;
      it.supportIdx = -1;
      it.stackY = 0;
      it.x = ox;
      it.z = oz;
      it.baseX = tx;
      it.baseZ = tz;
      it.baseScale = 1.20;
      it.springDelay = 0;
      it.springT = 1;
      it.hopTimer = 0.001;
      it.hopDur = 0.44 + spawned * 0.04;
      it.hopStartX = ox;
      it.hopStartZ = oz;
      it.hopEndX = tx;
      it.hopEndZ = tz;
      it.hopPeak = 0.30 + spawned * 0.03;
      spawned++;
    }

    spawnVfxBurst(ox, wallFloorY + 0.14, oz, 24, colors, {
      speedMin: 0.75, speedMax: 2.0, upMin: 1.2, upMax: 2.6, scale: 1.08,
    });
    return spawned;
  }

  function triggerNestedBurst(ox, oz, wallFloorY, height = 0.28) {
    let spawned = 0;
    for (let k = 0; k < 4; k++) {
      const it = claimBurstMorsel();
      if (!it) break;
      const ang = (k / 4) * Math.PI * 2 + 0.35;
      it.state = STATE_FALLING;
      it.supportIdx = -1;
      it.stackY = 0;
      it.x = ox;
      it.y = wallFloorY + height * 0.72;
      it.z = oz;
      it.baseScale = 1.22;
      it.vx = Math.cos(ang) * (0.65 + k * 0.08);
      it.vy = 1.65 + k * 0.18;
      it.vz = Math.sin(ang) * (0.65 + k * 0.08);
      it.spinX = (Math.random() - 0.5) * 14;
      it.spinZ = (Math.random() - 0.5) * 14;
      it.bounces = 0;
      spawned++;
    }
    spawnVfxBurst(ox, wallFloorY + height * 0.65, oz, 18, CONFETTI_COLORS, {
      speedMin: 0.65, speedMax: 1.85, upMin: 1.1, upMax: 2.3, scale: 0.95,
    });
    return spawned;
  }

  function tossSillTreats(count, sillY, wallFloorY, targetX, targetZ) {
    let tossed = 0;
    const fp = TIERS[0].footprint;
    for (let k = 0; k < count; k++) {
      const it = claimBurstMorsel();
      if (!it) break;
      const sx = (k - (count - 1) * 0.5) * 0.14;
      const sz = 0.12;
      const spreadA = (k / Math.max(1, count)) * Math.PI * 2 + 0.4;
      const tx = Math.max(levelBounds.x0 + fp + 0.12, Math.min(levelBounds.x1 - fp - 0.12, targetX + Math.cos(spreadA) * 0.32));
      const tz = Math.max(levelBounds.z0 + 0.14, Math.min(levelBounds.z1 - 0.14, targetZ + Math.sin(spreadA) * 0.28));
      const flightT = 0.62 + k * 0.05;
      it.state = STATE_FALLING;
      it.supportIdx = -1;
      it.stackY = 0;
      it.x = sx;
      it.y = sillY + 0.05;
      it.z = sz;
      it.baseScale = 1.28;
      it.vx = (tx - sx) / flightT;
      it.vz = (tz - sz) / flightT;
      it.vy = (wallFloorY - it.y + 0.5 * 9.2 * flightT * flightT) / flightT;
      it.spinX = 9 + k * 2;
      it.spinZ = -8;
      it.bounces = 0;
      tossed++;
    }
    if (tossed > 0) {
      spawnVfxBurst(0, sillY + 0.08, 0.12, 16, PINATA_COLORS, {
        speedMin: 0.4, speedMax: 1.4, upMin: 0.7, upMax: 1.6, forwardBias: 0.7, scale: 0.9,
      });
    }
    return tossed;
  }

  function triggerBounceWave(ox, oz, wallFloorY, onTowerCollapse, radius = 0.90) {
    let popped = 0;
    const r2 = radius * radius;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.state !== STATE_STANDING || it.tier > 4) continue;
      const dx = it.x - ox;
      const dz = it.z - oz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) || 0.01;
      const falloff = 1 - d / radius;
      collapseDependents(it.index, wallFloorY, onTowerCollapse, 1.15);
      it.supportIdx = -1;
      const startY = wallFloorY + it.stackY;
      it.stackY = 0;
      it.state = STATE_FALLING;
      it.y = startY + 0.02;
      it.vx = -(dx / d) * (0.45 + falloff * 0.65);
      it.vz = -(dz / d) * (0.45 + falloff * 0.65);
      it.vy = 1.65 + falloff * 1.15 - it.tier * 0.14;
      it.spinX = (Math.random() - 0.5) * 12;
      it.spinZ = (Math.random() - 0.5) * 12;
      it.bounces = 0;
      popped++;
    }
    spawnVfxBurst(ox, wallFloorY + 0.08, oz, 26, BOUNCE_COLORS, {
      speedMin: 0.9, speedMax: 2.4, upMin: 1.0, upMax: 2.2, scale: 1.05,
    });
    return popped;
  }

  function pickCravingTarget(effectiveHoleR, vortexX, vortexZ) {
    let bestIdx = -1;
    let bestScore = -1e9;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.state !== STATE_STANDING) continue;
      const def = TIERS[it.tier];
      if (def.minHoleR > effectiveHoleR) continue;
      const d = Math.hypot(it.x - vortexX, it.z - vortexZ);
      if (d < 0.34) continue;
      const tierBonus = it.tier >= 1 && it.tier <= 4 ? 1.8 : 0.6;
      const distBonus = Math.max(0, 1.4 - Math.abs(d - 0.85));
      const score = tierBonus + distBonus + ((i * 17) % 7) * 0.06;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = it.index;
      }
    }
    return bestIdx;
  }

  function getItemPosition(idx, wallFloorY, out) {
    if (idx < 0 || idx >= items.length) return null;
    const it = items[idx];
    if (
      it.state !== STATE_STANDING &&
      it.state !== STATE_TEETERING &&
      it.state !== STATE_FALLING &&
      it.state !== STATE_HELD &&
      it.state !== STATE_THROWN &&
      it.state !== STATE_TABLETOP
    ) return null;
    let py = wallFloorY + it.stackY;
    if (it.state === STATE_FALLING || it.state === STATE_HELD || it.state === STATE_THROWN) py = it.y;
    else if (it.state === STATE_TABLETOP) py = it.surfaceY;
    return out.set(it.x, py, it.z);
  }

  // ---- 100% DEDICATED BARE-HAND GRAB, TOSS, SCOOP & DIRECT SPECIAL WHACKING ----

  function findGrabbable(hx, hy, hz, effectiveHoleR, wallFloorY, maxR = 0.14) {
    let bestIdx = -1;
    let bestD2 = maxR * maxR;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.state !== STATE_TABLETOP && it.state !== STATE_STANDING && it.state !== STATE_FALLING) continue;
      const def = TIERS[it.tier];
      const canLift =
        it.state === STATE_TABLETOP ||
        it.state === STATE_FALLING ||
        it.tier <= 2 ||
        it.special === 'bounce' ||
        it.special === 'magnet' ||
        it.special === 'pinata' ||
        def.minHoleR <= effectiveHoleR;
      if (!canLift) continue;

      let iy = wallFloorY + it.stackY + def.height * 0.45;
      if (it.state === STATE_TABLETOP) iy = it.surfaceY + 0.03;
      else if (it.state === STATE_FALLING) iy = it.y + def.height * 0.35;

      const dx = it.x - hx;
      const dy = iy - hy;
      const dz = it.z - hz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = it.index;
      }
    }
    return bestIdx;
  }

  function grabItem(idx, side, wallFloorY, onTowerCollapse) {
    if (idx < 0 || idx >= items.length) return null;
    const it = items[idx];
    if (it.state !== STATE_TABLETOP && it.state !== STATE_STANDING && it.state !== STATE_FALLING) return null;
    collapseDependents(it.index, wallFloorY, onTowerCollapse, 1.0);
    it.supportIdx = -1;
    it.stackY = 0;
    it.state = STATE_HELD;
    it.heldBy = side;
    it.vx = 0; it.vy = 0; it.vz = 0;
    it.hopTimer = 0;
    it.springT = 1;
    it.bounces = 0;
    spawnVfxBurst(it.x, it.y + 0.03, it.z, 6, GRAB_COLORS, {
      speedMin: 0.25, speedMax: 0.75, upMin: 0.15, upMax: 0.65, scale: 0.55, gravity: 1.8, lifeMin: 0.18, lifeMax: 0.32,
    });
    return it;
  }

  function updateHeldItem(idx, hx, hy, hz, dt) {
    if (idx < 0 || idx >= items.length) return;
    const it = items[idx];
    if (it.state !== STATE_HELD) return;
    const follow = 1 - Math.exp(-32 * dt);
    it.x += (hx - it.x) * follow;
    it.y += (hy - it.y) * follow;
    it.z += (hz - it.z) * follow;
    it.yaw += dt * 1.2;
  }

  // Release held toy with 45ms velocity window + ±22° magnetic mouth-assist when thrown toward PlayWall!
  function releaseThrow(idx, vx, vy, vz, mouthPos, wallFloorY) {
    if (idx < 0 || idx >= items.length) return { speed: 0, assisted: false };
    const it = items[idx];
    if (it.state !== STATE_HELD) return { speed: 0, assisted: false };

    it.state = STATE_THROWN;
    it.heldBy = null;
    it.bounces = 0;
    it.thrownAssisted = false;

    let outVx = vx;
    let outVy = vy;
    let outVz = vz;
    const spd = Math.hypot(vx, vy, vz);
    let assisted = false;

    // ±22° Magnetic Mouth-Assist cone (cos(22°) ≈ 0.927) when tossing energetically toward the PlayWall!
    if (mouthPos && spd > 0.85 && vz < -0.35) {
      const toMx = mouthPos.x - it.x;
      const toMy = mouthPos.y - it.y;
      const toMz = mouthPos.z - it.z;
      const distToMouth = Math.hypot(toMx, toMy, toMz);
      if (distToMouth > 0.15 && distToMouth < 4.5) {
        const horizSpeed = Math.hypot(vx, vz) || 0.001;
        const horizDist = Math.hypot(toMx, toMz) || 0.001;
        const yawCos = (vx * toMx + vz * toMz) / (horizSpeed * horizDist);
        if (yawCos >= 0.927) {
          // Solve crisp ballistic flight arc directly into the monster's open mouth!
          const flightT = Math.max(0.24, Math.min(0.75, distToMouth / Math.max(2.4, Math.min(5.2, spd * 1.18))));
          const idealVx = toMx / flightT;
          const idealVz = toMz / flightT;
          const idealVy = (toMy + 0.5 * 9.2 * flightT * flightT) / flightT;
          const blend = 0.78;
          outVx = vx + (idealVx - vx) * blend;
          outVy = vy + (idealVy - vy) * blend;
          outVz = vz + (idealVz - vz) * blend;
          assisted = true;
          it.thrownAssisted = true;
        }
      }
    }

    it.vx = outVx;
    it.vy = outVy;
    it.vz = outVz;
    it.spinX = (Math.random() - 0.5) * 14;
    it.spinZ = (Math.random() - 0.5) * 14;
    if (it.y < wallFloorY + 0.02) it.y = wallFloorY + 0.02;
    return { speed: Math.hypot(outVx, outVy, outVz), assisted };
  }

  // Open-Palm Floor Scooping: sweep an open palm (`curl < 0.25`) low across a floor pile to shovel toys toward the pit!
  function scoopAt(hx, hy, hz, hvx, hvz, vortexX, vortexZ, wallFloorY, onTowerCollapse) {
    if (hy > wallFloorY + 0.42) return 0;
    const hSpd = Math.hypot(hvx, hvz);
    if (hSpd < 0.30) return 0;

    let scooped = 0;
    const scoopR = 0.24;
    const scoopR2 = scoopR * scoopR;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.state !== STATE_STANDING || it.tier > 3) continue;
      const dx = it.x - hx;
      const dz = it.z - hz;
      const d2 = dx * dx + dz * dz;
      if (d2 > scoopR2) continue;

      collapseDependents(it.index, wallFloorY, onTowerCollapse, 0.9);
      const toVx = vortexX - it.x;
      const toVz = vortexZ - it.z;
      const toVd = Math.hypot(toVx, toVz) || 1;
      const push = Math.min(2.2, 0.75 + hSpd * 0.72);
      // Blend 65% palm sweep direction + 35% gentle funnel toward the body-anchored pit!
      it.vx = (hvx / hSpd) * push * 0.65 + (toVx / toVd) * push * 0.35;
      it.vz = (hvz / hSpd) * push * 0.65 + (toVz / toVd) * push * 0.35;
      it.wobbleAmp = Math.max(it.wobbleAmp, 0.26);
      it.wobbleAngle = Math.atan2(it.vz, it.vx);
      scooped++;
    }
    if (scooped > 0) {
      spawnVfxBurst(hx, wallFloorY + 0.04, hz, 5, DUST_COLORS, {
        speedMin: 0.25, speedMax: 0.85, upMin: 0.2, upMax: 0.55, scale: 0.55, gravity: 2.4, lifeMin: 0.18, lifeMax: 0.35,
      });
    }
    return scooped;
  }

  // Direct Hand Swatting & Special Whacking (Star Pinatas shatter into 6 morsels; Coiled Springs catapult towers!)
  function swatAt(hx, hy, hz, hvx, hvy, hvz, wallFloorY, opts = {}) {
    const { onTowerCollapse, onPinataWhack, onSpringWhack } = opts;
    let swatted = 0;
    let pinatasWhacked = 0;
    let springsWhacked = 0;
    const swatR = 0.16;
    const swatR2 = swatR * swatR;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.state !== STATE_TABLETOP && it.state !== STATE_STANDING) continue;
      if (it.tier > 3 && it.state === STATE_STANDING) continue;

      const iy = it.state === STATE_TABLETOP ? it.surfaceY + 0.025 : wallFloorY + it.stackY + TIERS[it.tier].height * 0.5;
      const dx = it.x - hx;
      const dy = iy - hy;
      const dz = it.z - hz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > swatR2) continue;

      // Direct bare-hand Pinata Whack -> instant fiesta shatter into 6 glittering morsels!
      if (it.special === 'pinata' && it.state === STATE_STANDING) {
        it.state = STATE_EATEN;
        hideItemVisual(it);
        shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);
        triggerPinataBurst(it.x, it.z, wallFloorY, 6, PINATA_COLORS);
        pinatasWhacked++;
        if (onPinataWhack) onPinataWhack(it);
        continue;
      }

      // Direct bare-hand Coiled Spring Slap -> instant trampoline catapult shockwave!
      if (it.special === 'bounce' && it.state === STATE_STANDING && it.wobbleAmp < 0.08) {
        it.wobbleAmp = 0.42;
        it.wobbleAngle = Math.atan2(dz, dx);
        triggerBounceWave(it.x, it.z, wallFloorY, onTowerCollapse, 0.95);
        springsWhacked++;
        if (onSpringWhack) onSpringWhack(it);
        continue;
      }

      const d = Math.sqrt(d2) || 0.01;
      const hSpd = Math.hypot(hvx, hvy, hvz);
      const launch = Math.max(0.85, Math.min(2.8, 0.75 + hSpd * 1.15));

      collapseDependents(it.index, wallFloorY, onTowerCollapse, 1.0);
      const prevState = it.state;
      it.supportIdx = -1;
      it.stackY = 0;
      it.state = STATE_FALLING;
      it.y = prevState === STATE_TABLETOP ? it.surfaceY : iy;
      it.vx = (dx / d) * launch * 0.75 + hvx * 0.65;
      it.vy = Math.max(0.55, Math.min(2.2, 0.75 + Math.abs(hvy) * 0.5));
      it.vz = (dz / d) * launch * 0.75 + hvz * 0.65;
      it.spinX = (Math.random() - 0.5) * 14;
      it.spinZ = (Math.random() - 0.5) * 14;
      it.bounces = 0;
      swatted++;

      spawnVfxBurst(it.x, iy, it.z, 5, [it.colorHex, 0xffffff], {
        speedMin: 0.35, speedMax: 1.0, upMin: 0.4, upMax: 1.1, scale: 0.65, lifeMin: 0.25, lifeMax: 0.48,
      });
    }
    return { swatted, pinatasWhacked, springsWhacked };
  }

  // Returns true if any item is held or currently arcing toward the monster mouth (for eager mouth-open tracking!)
  function getCatchLookTarget(out) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.state === STATE_THROWN && it.vz < -0.2) {
        out.set(it.x, it.y, it.z);
        return true;
      }
    }
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.state === STATE_HELD) {
        out.set(it.x, it.y, it.z);
        return true;
      }
    }
    return false;
  }

  function hasPendingSwallowed() {
    return queueHead < swallowedQueue.length;
  }

  function activeFiringCount() {
    return activeFiring;
  }

  function fireNextSwallowed(vortexX, wallFloorY, vortexZ, mouthX, mouthY, mouthZ) {
    if (queueHead >= swallowedQueue.length) return null;
    const it = swallowedQueue[queueHead++];
    it.state = STATE_FIRING;
    it.fireT = 0;
    const isRocket = it.special === 'rocket';
    it.fireDur = isRocket ? 0.64 : 0.44 + (it.tier * 0.035) + (Math.random() * 0.08);
    it.fireStartX = vortexX + (Math.random() - 0.5) * 0.10;
    it.fireStartY = wallFloorY - 0.04;
    it.fireStartZ = vortexZ + (Math.random() - 0.5) * 0.10;
    it.fireEndX = mouthX + (Math.random() - 0.5) * 0.09;
    it.fireEndY = mouthY + (Math.random() - 0.5) * 0.05;
    it.fireEndZ = mouthZ;
    it.firePeakY = Math.max(wallFloorY + 0.55, mouthY + (isRocket ? 0.52 : 0.34) + Math.random() * 0.20);
    it.fireSpinX = (Math.random() - 0.5) * 14;
    it.fireSpinY = (Math.random() - 0.5) * 14;
    it.trailTimer = 0;
    activeFiring++;
    return it;
  }

  function beginSwallow(it, vortexX, vortexZ, wallFloorY, vortexR, onSwallow, onTowerCollapse) {
    collapseDependents(it.index, wallFloorY, onTowerCollapse, 1.0);
    it.supportIdx = -1;
    it.stackY = 0;
    it.heldBy = null;

    const dx = it.x - vortexX;
    const dz = it.z - vortexZ;
    it.state = STATE_SWALLOWING;
    it.swallowT = 0;
    it.swallowStartX = it.x;
    it.swallowStartZ = it.z;
    it.swallowAngle = Math.atan2(dz, dx);
    it.swallowTiltDir = it.swallowAngle + Math.PI * 0.5;
    swallowedQueue.push(it);

    if (it.tier >= 4) {
      spawnVfxBurst(it.x, wallFloorY + 0.04, it.z, 10, DUST_COLORS, {
        speedMin: 0.45, speedMax: 1.15, upMin: 0.25, upMax: 0.75, scale: 0.95, gravity: 2.2, lifeMin: 0.32, lifeMax: 0.55,
      });
      nudgeNeighbors(it.x, it.z, 0.32, 0.55);
    }
    if (it.special === 'rocket') {
      spawnVfxBurst(it.x, wallFloorY + 0.06, it.z, 14, FIRE_COLORS, { speedMin: 0.4, speedMax: 1.35, upMin: 0.7, upMax: 1.9, scale: 0.88 });
    }
    if (onSwallow) onSwallow(it);
  }

  function update(dt, time, opts) {
    const {
      vortexX,
      vortexZ,
      vortexR,
      wallFloorY,
      mouthPos = null,
      allowSwallow,
      magnetActive = false,
      onSwallow,
      onHeavyTeeter,
      onTowerCollapse,
      onBump,
      onBounce,
      onRunawayHop,
      onCannonLand,
      onMouthCatch,
      onWallRicochet,
    } = opts;

    _vortexWorld.set(vortexX, wallFloorY, vortexZ);
    parent.updateWorldMatrix(true, false);
    _vortexWorld.applyMatrix4(parent.matrixWorld);
    uVortexWorld.value.set(_vortexWorld.x, _vortexWorld.z, vortexR * 0.95, vortexR * 0.70);

    const twist = currentTheme.twist;

    if (magnetActive && allowSwallow) {
      magnetMoteTimer += dt;
      if (magnetMoteTimer >= 0.032) {
        magnetMoteTimer = 0;
        spawnVortexMote(vortexX, wallFloorY, vortexZ, vortexR * 1.15, MAGNET_COLORS[(Math.random() * MAGNET_COLORS.length) | 0]);
      }
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const def = TIERS[it.tier];

      if (it.state === STATE_DORMANT || it.state === STATE_SWALLOWED || it.state === STATE_EATEN) {
        hideItemVisual(it);
        shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);
        continue;
      }

      // ---- BARE-HAND HELD ITEM ----
      if (it.state === STATE_HELD) {
        _pos.set(it.x, it.y, it.z);
        _euler.set(Math.sin(time * 5 + it.phase) * 0.14, it.yaw, Math.cos(time * 4 + it.phase) * 0.14);
        _quat.setFromEuler(_euler);
        _scl.setScalar(it.baseScale * 1.08);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const hAbove = Math.max(0, it.y - wallFloorY);
        const sFade = Math.max(0.14, 1 - hAbove * 0.65);
        const sDia = def.footprint * 2.1 * it.baseScale * sFade;
        _pos.set(it.x + 0.008, wallFloorY + 0.002, it.z - 0.006);
        _quat.identity();
        _scl.set(sDia, 1, sDia);
        _mat.compose(_pos, _quat, _scl);
        shadowMesh.setMatrixAt(it.shadowIndex, _mat);
        continue;
      }

      // ---- BARE-HAND THROWN BALLISTIC ARC (Mid-Level Mouth Catch, Pit Dunk, Real Wall Ricochet!) ----
      if (it.state === STATE_THROWN) {
        it.vy -= 9.2 * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.z += it.vz * dt;
        it.rotX += it.spinX * dt;
        it.rotZ += it.spinZ * dt;

        // 1. Direct Mid-Level Monster Mouth Catch!
        if (mouthPos && allowSwallow) {
          const mdx = it.x - mouthPos.x;
          const mdy = it.y - mouthPos.y;
          const mdz = it.z - mouthPos.z;
          const catchR = it.thrownAssisted ? 0.32 : 0.26;
          if (mdx * mdx + mdy * mdy + mdz * mdz < catchR * catchR) {
            it.state = STATE_EATEN;
            hideItemVisual(it);
            shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);
            spawnVfxBurst(mouthPos.x, mouthPos.y, mouthPos.z + 0.06, 16, CONFETTI_COLORS, {
              speedMin: 0.55, speedMax: 1.75, upMin: 0.5, upMax: 1.5, forwardBias: 0.55, scale: 0.85,
            });
            if (onMouthCatch) onMouthCatch(it);
            continue;
          }
        }

        // 2. Direct Floor Pit Dunk!
        if (allowSwallow && it.y <= wallFloorY + 0.09) {
          const pd = Math.hypot(it.x - vortexX, it.z - vortexZ);
          if (pd < vortexR * 1.12) {
            it.y = wallFloorY;
            beginSwallow(it, vortexX, vortexZ, wallFloorY, vortexR, onSwallow, onTowerCollapse);
            continue;
          }
        }

        // 3. Real Room-Wall Ricochet!
        bounceAgainstRoomWalls(it, def.footprint, onWallRicochet);

        // 4. Floor Bounce & Settle
        if (it.y <= wallFloorY) {
          it.y = wallFloorY;
          if (it.bounces < 2 && Math.abs(it.vy) > 0.72) {
            it.vy = Math.abs(it.vy) * 0.44;
            it.vx *= 0.68;
            it.vz *= 0.68;
            it.bounces++;
            if (onBounce) onBounce(it);
          } else {
            it.state = STATE_STANDING;
            it.vy = 0;
            it.rotX = 0;
            it.rotZ = 0;
            it.baseX = it.x;
            it.baseZ = it.z;
            it.springT = 1;
            if (onBounce) onBounce(it);
          }
        }

        _pos.set(it.x, it.y, it.z);
        _euler.set(it.rotX, it.yaw, it.rotZ);
        _quat.setFromEuler(_euler);
        _scl.setScalar(it.baseScale);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const hAbove = Math.max(0, it.y - wallFloorY);
        const sFade = Math.max(0.16, 1 - hAbove * 0.85);
        const sDia = def.footprint * 2.3 * it.baseScale * sFade;
        _pos.set(it.x + 0.008, wallFloorY + 0.002, it.z - 0.006);
        _quat.identity();
        _scl.set(sDia, 1, sDia);
        _mat.compose(_pos, _quat, _scl);
        shadowMesh.setMatrixAt(it.shadowIndex, _mat);
        continue;
      }

      // ---- WINDOW-SILL WATERFALL LEVEL ARRIVAL ----
      if (it.state === STATE_WATERFALL) {
        if (it.wfDelay > 0) {
          it.wfDelay -= dt;
          hideItemVisual(it);
          shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);
          continue;
        }
        it.wfT += dt / it.wfDur;
        const u = Math.min(1.0, it.wfT);
        const endY = wallFloorY + it.stackY;
        const px = it.wfStartX + (it.baseX - it.wfStartX) * u;
        const pz = it.wfStartZ + (it.baseZ - it.wfStartZ) * u;
        const lineY = it.wfStartY + (endY - it.wfStartY) * u;
        const arcLift = 4 * u * (1 - u) * Math.max(0.14, it.wfPeakY - Math.max(it.wfStartY, endY));
        const py = lineY + arcLift;

        const easeScale = u < 0.14 ? (0.35 + (u / 0.14) * 0.65) : 1.0;
        const rotFade = 1 - u;
        _pos.set(px, py, pz);
        _euler.set(it.wfSpinX * rotFade, it.yaw, it.wfSpinZ * rotFade);
        _quat.setFromEuler(_euler);
        _scl.setScalar(it.baseScale * easeScale);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const hAbove = Math.max(0, py - wallFloorY);
        const sFade = Math.max(0.15, 1 - hAbove * 0.75) * easeScale;
        const sDia = def.footprint * 2.35 * it.baseScale * sFade;
        _pos.set(px + 0.008, wallFloorY + 0.002, pz - 0.006);
        _quat.identity();
        _scl.set(sDia, 1, sDia);
        _mat.compose(_pos, _quat, _scl);
        shadowMesh.setMatrixAt(it.shadowIndex, _mat);

        if (u >= 1.0) {
          it.state = STATE_STANDING;
          it.x = it.baseX;
          it.z = it.baseZ;
          it.y = endY;
          it.springT = 1;
          if (it.tier >= 5) {
            spawnVfxBurst(it.x, wallFloorY + 0.03, it.z, 6, DUST_COLORS, {
              speedMin: 0.3, speedMax: 0.85, upMin: 0.2, upMax: 0.55, scale: 0.85, gravity: 2.5, lifeMin: 0.22, lifeMax: 0.42,
            });
          }
        }
        continue;
      }

      // ---- REAL FURNITURE TABLETOP BONUS TOYS ----
      if (it.state === STATE_TABLETOP) {
        let popScale = 1.0;
        if (it.springT < 1.0) {
          if (it.springDelay > 0) {
            it.springDelay -= dt;
            popScale = 0.0001;
          } else {
            it.springT = Math.min(1.0, it.springT + dt * 3.4);
            const u = it.springT;
            const c = 1 - u;
            popScale = 1 - c * c * c + Math.sin(u * Math.PI) * 0.16 * (1 - u * 0.6);
          }
        }
        const isHovered = it.index === hoverIdxLeft || it.index === hoverIdxRight;
        const hoverBoost = isHovered ? (1.16 + Math.sin(time * 12) * 0.06) : 1.0;
        const bob = Math.sin(time * 3.0 + it.phase) * 0.006 + (isHovered ? 0.012 : 0);
        _pos.set(it.x, it.surfaceY + bob, it.z);
        _euler.set(0, it.yaw + time * 1.4, 0);
        _quat.setFromEuler(_euler);
        _scl.setScalar(it.baseScale * popScale * hoverBoost);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const sDia = def.footprint * 2.4 * it.baseScale * popScale;
        _pos.set(it.x + 0.005, it.surfaceY + 0.002, it.z - 0.004);
        _quat.identity();
        _scl.set(sDia, 1, sDia);
        _mat.compose(_pos, _quat, _scl);
        shadowMesh.setMatrixAt(it.shadowIndex, _mat);
        continue;
      }

      // ---- SWATTED / COLLAPSED TOWER / SILL-TOSSED BALLISTIC BOUNCE TO CARPET ----
      if (it.state === STATE_FALLING) {
        it.vy -= 9.2 * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.z += it.vz * dt;
        it.rotX += it.spinX * dt;
        it.rotZ += it.spinZ * dt;

        bounceAgainstRoomWalls(it, def.footprint, onWallRicochet);

        if (it.y <= wallFloorY) {
          it.y = wallFloorY;
          if (it.bounces < 2 && Math.abs(it.vy) > 0.75) {
            it.vy = Math.abs(it.vy) * 0.42;
            it.vx *= 0.65;
            it.vz *= 0.65;
            it.bounces++;
            if (onBounce) onBounce(it);
          } else {
            it.state = STATE_STANDING;
            it.vy = 0;
            it.rotX = 0;
            it.rotZ = 0;
            it.baseX = it.x;
            it.baseZ = it.z;
            it.springT = 1;
            if (onBounce) onBounce(it);
          }
        }

        _pos.set(it.x, it.y, it.z);
        _euler.set(it.rotX, it.yaw, it.rotZ);
        _quat.setFromEuler(_euler);
        _scl.setScalar(it.baseScale);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const hAbove = Math.max(0, it.y - wallFloorY);
        const sFade = Math.max(0.18, 1 - hAbove * 0.9);
        const sDia = def.footprint * 2.3 * it.baseScale * sFade;
        _pos.set(it.x + 0.008, wallFloorY + 0.002, it.z - 0.006);
        _quat.identity();
        _scl.set(sDia, 1, sDia);
        _mat.compose(_pos, _quat, _scl);
        shadowMesh.setMatrixAt(it.shadowIndex, _mat);
        continue;
      }

      // ---- HEAVY LANDMARK RIM TEETERING ----
      if (it.state === STATE_TEETERING) {
        it.teeterT += dt;
        const u = Math.min(1, it.teeterT / Math.max(0.08, it.teeterDur));
        const dx = it.x - vortexX;
        const dz = it.z - vortexZ;
        const dist = Math.hypot(dx, dz) || 0.01;
        it.x -= (dx / dist) * dt * 0.24;
        it.z -= (dz / dist) * dt * 0.24;

        const rock = Math.sin(u * Math.PI * 5.0) * 0.14 * (1 - u * 0.5);
        const lean = u * 0.62 + rock;
        const dir = Math.atan2(dz, dx);
        _pos.set(it.x, wallFloorY - u * 0.025, it.z);
        _euler.set(-Math.sin(dir) * lean, it.yaw, Math.cos(dir) * lean);
        _quat.setFromEuler(_euler);
        _scl.setScalar(it.baseScale);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const sDia = def.footprint * 2.4 * it.baseScale * (1 - u * 0.25);
        _pos.set(it.x + 0.014, wallFloorY + 0.002, it.z - 0.010);
        _quat.identity();
        _scl.set(sDia, 1, sDia);
        _mat.compose(_pos, _quat, _scl);
        shadowMesh.setMatrixAt(it.shadowIndex, _mat);

        if (u >= 1) {
          beginSwallow(it, vortexX, vortexZ, wallFloorY, vortexR, onSwallow, onTowerCollapse);
        }
        continue;
      }

      // ---- STANDING ON THE LIVING ROOM FLOOR (OR STACKED IN A TOWER) ----
      if (it.state === STATE_STANDING) {
        let popScale = 1.0;
        if (it.springT < 1.0) {
          if (it.springDelay > 0) {
            it.springDelay -= dt;
            popScale = 0.0001;
          } else {
            it.springT = Math.min(1.0, it.springT + dt * 3.1);
            const u = it.springT;
            const c = 1 - u;
            popScale = 1 - c * c * c + Math.sin(u * Math.PI) * 0.16 * (1 - u * 0.6);
          }
        }

        const dx = it.x - vortexX;
        const dz = it.z - vortexZ;
        const dist = Math.hypot(dx, dz) || 0.0001;
        const isGrounded = it.supportIdx < 0;
        const canSwallow = allowSwallow && isGrounded && popScale > 0.6 && def.minHoleR <= vortexR;
        const captureR = vortexR * (magnetActive ? 1.12 : 0.96);
        const pullR = vortexR * (magnetActive ? 1.98 : 1.48);

        let hopY = 0;
        let waddleRoll = 0;
        if (it.hopTimer > 0) {
          it.hopTimer += dt;
          const u = Math.min(1, it.hopTimer / it.hopDur);
          it.x = it.hopStartX + (it.hopEndX - it.hopStartX) * u;
          it.z = it.hopStartZ + (it.hopEndZ - it.hopStartZ) * u;
          hopY = Math.sin(u * Math.PI) * it.hopPeak;
          if (u >= 1) {
            it.hopTimer = 0;
            it.baseX = it.x;
            it.baseZ = it.z;
          }
        } else if (popScale > 0.85 && isGrounded) {
          const blockPitR = (def.minHoleR > vortexR) ? (vortexR + def.footprint * 0.72) : 0;

          if (it.behavior === 'orbit' && it.orbitR > 0.05) {
            const nextPhase = it.orbitPhase + it.orbitSpeed * dt;
            const nx = it.orbitCx + Math.cos(nextPhase) * it.orbitR;
            const nz = it.orbitCz + Math.sin(nextPhase) * it.orbitR;
            const hitPit = blockPitR > 0 && Math.hypot(nx - vortexX, nz - vortexZ) < blockPitR;
            if (hitPit) {
              it.orbitSpeed = -it.orbitSpeed;
              it.wobbleAmp = Math.max(it.wobbleAmp, 0.22);
              it.wobbleAngle = Math.atan2(dz, dx);
              if (onBump) onBump(it);
            } else if (levelFurniture.length === 0 || !insideFurniture(nx, nz, def.footprint + 0.04, levelFurniture)) {
              it.orbitPhase = nextPhase;
              it.x = nx;
              it.z = nz;
              it.yaw = -it.orbitPhase + (it.orbitSpeed > 0 ? 0 : Math.PI);
            }
          }

          if (it.behavior === 'parade' && it.orbitR > 0.05) {
            const nextPhase = it.orbitPhase + it.orbitSpeed * dt;
            const rMod = it.orbitR + Math.sin(nextPhase * 2.0) * 0.055;
            const nx = it.orbitCx + Math.cos(nextPhase) * rMod;
            const nz = it.orbitCz + Math.sin(nextPhase) * rMod;
            const hitPit = blockPitR > 0 && Math.hypot(nx - vortexX, nz - vortexZ) < blockPitR;
            if (hitPit) {
              it.orbitSpeed = -it.orbitSpeed;
              it.wobbleAmp = Math.max(it.wobbleAmp, 0.22);
              it.wobbleAngle = Math.atan2(dz, dx);
              if (onBump) onBump(it);
            } else if (levelFurniture.length === 0 || !insideFurniture(nx, nz, def.footprint + 0.04, levelFurniture)) {
              it.orbitPhase = nextPhase;
              it.x = nx;
              it.z = nz;
              it.yaw = -it.orbitPhase + (it.orbitSpeed > 0 ? 0 : Math.PI);
              waddleRoll = Math.sin(time * 9.5 + it.phase) * 0.16;
              hopY = Math.abs(Math.sin(time * 9.5 + it.phase)) * 0.012;
            }
          }

          if (it.behavior === 'roller') {
            const spd = 0.24;
            const nx = it.laneAxis === 0 ? it.x + it.laneDir * spd * dt : it.x;
            const nz = it.laneAxis === 1 ? it.z + it.laneDir * spd * dt : it.z;
            const hitPit = blockPitR > 0 && Math.hypot(nx - vortexX, nz - vortexZ) < blockPitR;
            const outBounds =
              hitPit ||
              nx < levelBounds.x0 + def.footprint + 0.06 ||
              nx > levelBounds.x1 - def.footprint - 0.06 ||
              nz < levelBounds.z0 + def.footprint + 0.06 ||
              nz > levelBounds.z1 - def.footprint - 0.06 ||
              (levelFurniture.length > 0 && insideFurniture(nx, nz, def.footprint + 0.06, levelFurniture));
            if (outBounds) {
              it.laneDir = -it.laneDir;
              if (hitPit) {
                it.wobbleAmp = Math.max(it.wobbleAmp, 0.24);
                it.wobbleAngle = Math.atan2(dz, dx);
                if (onBump) onBump(it);
              }
            } else {
              it.x = nx;
              it.z = nz;
              it.yaw = it.laneAxis === 0 ? (it.laneDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (it.laneDir > 0 ? 0 : Math.PI);
            }
          }

          if (it.behavior === 'runaway' && allowSwallow) {
            if (it.runawayCooldown > 0) it.runawayCooldown -= dt;
            if (canSwallow && it.runawayCooldown <= 0 && dist > captureR * 0.92 && dist < vortexR + 0.40) {
              const hopDist = 0.26;
              const nx = Math.max(levelBounds.x0 + def.footprint + 0.05, Math.min(levelBounds.x1 - def.footprint - 0.05, it.x + (dx / dist) * hopDist));
              const nz = Math.max(levelBounds.z0 + def.footprint + 0.05, Math.min(levelBounds.z1 - def.footprint - 0.05, it.z + (dz / dist) * hopDist));
              if (levelFurniture.length === 0 || !insideFurniture(nx, nz, def.footprint + 0.05, levelFurniture)) {
                it.hopTimer = 0.001;
                it.hopDur = 0.30;
                it.hopStartX = it.x;
                it.hopStartZ = it.z;
                it.hopEndX = nx;
                it.hopEndZ = nz;
                it.hopPeak = 0.14;
                it.runawayCooldown = 1.65;
                if (onRunawayHop) onRunawayHop(it);
              }
            }
          }

          if (Math.abs(it.vx) > 0.002 || Math.abs(it.vz) > 0.002) {
            const nx = it.x + it.vx * dt;
            const nz = it.z + it.vz * dt;
            if (
              nx > levelBounds.x0 + def.footprint + 0.04 &&
              nx < levelBounds.x1 - def.footprint - 0.04 &&
              nz > levelBounds.z0 + def.footprint + 0.04 &&
              nz < levelBounds.z1 - def.footprint - 0.04 &&
              (levelFurniture.length === 0 || !insideFurniture(nx, nz, def.footprint + 0.04, levelFurniture))
            ) {
              it.x = nx;
              it.z = nz;
            } else {
              it.vx *= -0.5;
              it.vz *= -0.5;
            }
            const damp = Math.exp((it.behavior === 'skater' ? -1.6 : -5.4) * dt);
            it.vx *= damp;
            it.vz *= damp;
          }
        }

        let leanAngle = 0;
        let leanDir = 0;

        if (canSwallow && it.hopTimer <= 0 && dist < pullR && dist >= captureR) {
          const pullStrength = 1 - (dist - captureR) / Math.max(0.05, pullR - captureR);
          const massFactor = 1.0 / Math.sqrt(Math.max(0.5, def.mass));
          const slideSpeed = (magnetActive ? 1.65 : 0.56) * pullStrength * pullStrength * (0.45 + 0.85 * massFactor);
          const step = Math.min(dist - captureR * 0.5, slideSpeed * dt);
          it.x -= (dx / dist) * step;
          it.z -= (dz / dist) * step;
          if (it.behavior === 'skater') {
            it.vx -= (dx / dist) * pullStrength * 1.4 * dt;
            it.vz -= (dz / dist) * pullStrength * 1.4 * dt;
          }
          leanAngle = Math.max(leanAngle, pullStrength * (0.28 + Math.min(0.20, def.mass * 0.012)));
          leanDir = Math.atan2(dz, dx);
        }

        let rimDipY = 0;
        if (canSwallow && it.hopTimer <= 0 && dist < captureR) {
          if (def.teeter > 0 && !magnetActive) {
            collapseDependents(it.index, wallFloorY, onTowerCollapse, 1.0);
            it.state = STATE_TEETERING;
            it.teeterT = 0;
            it.teeterDur = def.teeter;
            it.teeterDir = Math.atan2(dz, dx);
            if (onHeavyTeeter) onHeavyTeeter(it);
          } else {
            beginSwallow(it, vortexX, vortexZ, wallFloorY, vortexR, onSwallow, onTowerCollapse);
          }
        } else if (allowSwallow && isGrounded && popScale > 0.6 && def.minHoleR > vortexR) {
          const bumpR = vortexR + def.footprint * 0.65;
          if (dist < bumpR) {
            // Physically dip & rattle against the rim instead of repelling across the floor!
            const fitRatio = Math.min(0.95, vortexR / Math.max(0.04, def.minHoleR));
            const overlap = Math.min(1, (bumpR - dist) / Math.max(0.04, bumpR));
            if (it.wobbleAmp < 0.14 && onBump) onBump(it);
            it.wobbleAmp = Math.max(it.wobbleAmp, 0.24 + fitRatio * 0.14);
            it.wobbleAngle = Math.atan2(dz, dx);
            leanAngle = Math.max(leanAngle, overlap * (0.14 + fitRatio * 0.24));
            leanDir = Math.atan2(dz, dx);
            rimDipY = -overlap * (0.008 + fitRatio * 0.018);
          }
        }

        if (it.state !== STATE_STANDING) continue;

        // Hard safety clamp so nothing ever drifts past room boundaries
        it.x = Math.max(levelBounds.x0 + def.footprint + 0.02, Math.min(levelBounds.x1 - def.footprint - 0.02, it.x));
        it.z = Math.max(levelBounds.z0 + def.footprint + 0.02, Math.min(levelBounds.z1 - def.footprint - 0.02, it.z));

        if (it.wobbleAmp > 0.001) {
          it.wobbleAmp *= Math.exp(-6.5 * dt);
        } else {
          it.wobbleAmp = 0;
        }

        let bob = def.bob > 0 && isGrounded ? Math.sin(time * 2.6 + it.phase) * def.bob : 0;
        let floatX = 0;
        let floatZ = 0;
        if (it.behavior === 'floater' && isGrounded) {
          bob += 0.068 + Math.sin(time * 2.1 + it.phase) * 0.034;
          floatX = Math.cos(time * 1.3 + it.phase) * 0.022;
          floatZ = Math.sin(time * 1.1 + it.phase) * 0.022;
        }

        const isHovered = it.index === hoverIdxLeft || it.index === hoverIdxRight;
        const hoverScale = isHovered ? (1.14 + Math.sin(time * 12) * 0.05) : 1.0;
        if (isHovered) hopY += 0.012;

        let sx = it.baseScale * popScale * hoverScale;
        let sy = sx;
        let sz = sx;
        if (twist === 'candy' && it.tier === 2 && it.special === 'none') {
          const jelly = Math.sin(time * 5.2 + it.phase) * 0.085;
          sx *= 1 + jelly;
          sy *= 1 - jelly * 1.15;
          sz *= 1 + jelly;
        } else if (it.special === 'bounce') {
          const sq = Math.sin(time * 6.8 + it.phase) * 0.12;
          sx *= 1 - sq * 0.65;
          sy *= 1 + sq * 1.15;
          sz *= 1 - sq * 0.65;
          hopY += Math.max(0, Math.sin(time * 6.8 + it.phase)) * 0.020;
        } else if (it.special === 'pinata' || it.special === 'magnet') {
          const pulse = 1 + Math.sin(time * 5.8 + it.phase) * 0.07;
          sx *= pulse; sy *= pulse; sz *= pulse;
        }

        const isMovingYaw = it.behavior === 'roller' || it.behavior === 'orbit' || it.behavior === 'parade';
        const spin = (def.spin > 0 || it.specialBatchId >= 0) && !isMovingYaw && isGrounded
          ? it.yaw + time * (it.specialBatchId >= 0 ? 1.1 : def.spin)
          : it.yaw;
        const wob = it.wobbleAmp * Math.sin(time * 26 + it.phase);
        const tiltX = Math.cos(it.wobbleAngle) * wob - Math.sin(leanDir) * leanAngle;
        const tiltZ = Math.sin(it.wobbleAngle) * wob + Math.cos(leanDir) * leanAngle + waddleRoll;

        _pos.set(it.x + floatX, wallFloorY + it.stackY + bob + hopY + rimDipY, it.z + floatZ);
        _euler.set(tiltX, spin, tiltZ);
        _quat.setFromEuler(_euler);
        _scl.set(sx, sy, sz);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const heightFade = Math.max(0.30, 1 - (bob + hopY) * 2.2);
        const sDia = def.footprint * 2.48 * it.baseScale * popScale * heightFade;
        const lightOff = Math.min(0.026, def.height * 0.08);
        _pos.set(it.x + floatX + lightOff, wallFloorY + it.stackY + 0.002, it.z + floatZ - lightOff * 0.7);
        _quat.identity();
        _scl.set(sDia, 1, sDia);
        _mat.compose(_pos, _quat, _scl);
        shadowMesh.setMatrixAt(it.shadowIndex, _mat);
      } else if (it.state === STATE_SWALLOWING) {
        const fallDur = it.special === 'rocket' ? 1.15 : (0.82 + it.tier * 0.05);
        it.swallowT += dt / fallDur;
        const u = Math.min(1.0, it.swallowT);

        const startR = Math.hypot(it.swallowStartX - vortexX, it.swallowStartZ - vortexZ);
        const dirX = startR > 0.001 ? (it.swallowStartX - vortexX) / startR : Math.cos(it.swallowAngle);
        const dirZ = startR > 0.001 ? (it.swallowStartZ - vortexZ) / startR : Math.sin(it.swallowAngle);

        let rNow;
        let ang;
        let dropY;
        let tipAngle;

        if (it.special === 'rocket' && u < 0.22) {
          const ru = u / 0.22;
          rNow = startR * (1 - ru * 0.22);
          ang = it.swallowAngle + ru * 0.25;
          dropY = Math.sin(ru * Math.PI) * 0.16;
          tipAngle = ru * 0.45;
        } else {
          const fu = it.special === 'rocket' ? (u - 0.22) / 0.78 : u;
          if (fu < 0.30) {
            // Stage 1: pivot sideways over the bottom rim directly toward pit center
            const t1 = fu / 0.30;
            const ease1 = t1 * t1;
            rNow = startR * (1 - ease1 * 0.48);
            ang = it.swallowAngle + ease1 * 0.22;
            dropY = -ease1 * 0.07;
            tipAngle = ease1 * 1.28;
          } else {
            // Stage 2: gravity free-fall & tumble straight down the 1.15m shaft
            const t2 = (fu - 0.30) / 0.70;
            rNow = startR * 0.52 * (1 - t2 * 0.88);
            ang = it.swallowAngle + 0.22 + t2 * (1.2 - it.tier * 0.08);
            dropY = -0.07 - t2 * t2 * (0.98 + def.height * 0.35);
            tipAngle = 1.28 + t2 * (3.4 - it.tier * 0.20);
          }
        }

        const px = vortexX + Math.cos(ang) * rNow;
        const pz = vortexZ + Math.sin(ang) * rNow;

        _pos.set(px, wallFloorY + dropY, pz);
        // World-space axis perpendicular to radial inward vector -> true sideways/nose-first rim tip!
        _tipAxis.set(dirZ, 0, -dirX).normalize();
        _tipQuat.setFromAxisAngle(_tipAxis, tipAngle);
        _euler.set(0, it.yaw + u * 0.85, 0);
        _quat.setFromEuler(_euler).premultiply(_tipQuat);
        _scl.setScalar(it.baseScale);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        const shScale = Math.max(0, 1 - u * 4.8) * def.footprint * 2.2 * it.baseScale;
        if (shScale > 0.002) {
          _pos.set(px, wallFloorY + 0.002, pz);
          _quat.identity();
          _scl.set(shScale, 1, shScale);
          _mat.compose(_pos, _quat, _scl);
          shadowMesh.setMatrixAt(it.shadowIndex, _mat);
        } else {
          shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);
        }

        if (u >= 1.0) {
          it.state = STATE_SWALLOWED;
          hideItemVisual(it);
          shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);
        }
      } else if (it.state === STATE_FIRING) {
        it.fireT += dt / it.fireDur;
        const u = Math.min(1.0, it.fireT);

        const px = it.fireStartX + (it.fireEndX - it.fireStartX) * u;
        const pz = it.fireStartZ + (it.fireEndZ - it.fireStartZ) * u;
        const baseLineY = it.fireStartY + (it.fireEndY - it.fireStartY) * u;
        const arcLift = 4 * u * (1 - u) * Math.max(0.22, it.firePeakY - Math.max(it.fireStartY, it.fireEndY));
        const py = baseLineY + arcLift;

        if (it.special === 'rocket' && u > 0.06 && u < 0.94) {
          it.trailTimer += dt;
          if (it.trailTimer >= 0.025) {
            it.trailTimer = 0;
            spawnVfxBurst(px, py, pz, 2, FIRE_COLORS, {
              speedMin: 0.15, speedMax: 0.45, upMin: -0.2, upMax: 0.35, scale: 0.72, gravity: 1.5, lifeMin: 0.18, lifeMax: 0.32,
            });
          }
        }

        const popS = it.baseScale * (u < 0.15 ? (0.4 + (u / 0.15) * 0.75) : (u > 0.85 ? (1.15 - ((u - 0.85) / 0.15) * 0.55) : 1.15));
        _pos.set(px, py, pz);
        _euler.set(it.fireSpinX * u, it.yaw + it.fireSpinY * u, it.fireSpinX * 0.5 * u);
        _quat.setFromEuler(_euler);
        _scl.set(popS, popS, popS);
        _mat.compose(_pos, _quat, _scl);
        setItemMatrix(it, _mat);

        shadowMesh.setMatrixAt(it.shadowIndex, _zeroMat);

        if (u >= 1.0) {
          it.state = STATE_EATEN;
          activeFiring = Math.max(0, activeFiring - 1);
          hideItemVisual(it);
          if (onCannonLand) onCannonLand(it);
        }
      }
    }

    for (let t = 0; t < pools.length; t++) {
      pools[t].instanceMatrix.needsUpdate = true;
    }
    shadowMesh.instanceMatrix.needsUpdate = true;

    let anyVfxUpdated = false;
    for (let i = 0; i < VFX_CAPACITY; i++) {
      const p = vfx[i];
      if (!p.active) continue;
      anyVfxUpdated = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        vfxMesh.setMatrixAt(i, _zeroMat);
        continue;
      }

      const u = p.age / p.life;
      if (p.mode === 1) {
        p.vortexAngle += dt * 7.5;
        const r = p.vortexDist * (1 - u);
        p.x = vortexX + Math.cos(p.vortexAngle) * r;
        p.z = vortexZ + Math.sin(p.vortexAngle) * r;
        p.y = wallFloorY + 0.03 * (1 - u);
      } else {
        p.vy -= p.gravity * dt;
        const drag = Math.pow(p.drag, dt * 60);
        p.vx *= drag;
        p.vz *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < wallFloorY + 0.014) {
          p.y = wallFloorY + 0.014;
          p.vy *= -0.32;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }
      }

      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;
      const fade = u > 0.72 ? (1 - (u - 0.72) / 0.28) : 1.0;

      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _scl.set(p.sx * fade, p.sy * fade, p.sz * fade);
      _mat.compose(_pos, _quat, _scl);
      vfxMesh.setMatrixAt(i, _mat);
    }
    if (anyVfxUpdated) vfxMesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    for (let t = 0; t < pools.length; t++) {
      pools[t].removeFromParent();
      pools[t].dispose();
      geometries[t].dispose();
    }
    specialBatch.removeFromParent();
    specialBatch.dispose();
    specialGeos.bounce.dispose();
    specialGeos.magnet.dispose();
    specialGeos.pinata.dispose();

    toysGroup.removeFromParent();
    toyMaterial.dispose();
    bumpTex.dispose();
    shadowMesh.removeFromParent();
    shadowMesh.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    shadowTex.dispose();
    vfxMesh.removeFromParent();
    vfxMesh.dispose();
    vfxGeo.dispose();
    vfxMat.dispose();
  }

  return {
    loadLevel,
    setWorldFloorY,
    setRoomWalls,
    setHoveredIndices,
    findGrabbable,
    grabItem,
    updateHeldItem,
    releaseThrow,
    scoopAt,
    swatAt,
    getCatchLookTarget,
    triggerPinataBurst,
    triggerNestedBurst,
    tossSillTreats,
    triggerBounceWave,
    pickCravingTarget,
    getItemPosition,
    spawnVfxBurst,
    spawnVortexMote,
    hasPendingSwallowed,
    activeFiringCount,
    fireNextSwallowed,
    burstConfetti,
    update,
    dispose,
    get occludable() { return false; },
    get items() { return items; },
    get pools() { return pools; },
    get specialBatch() { return specialBatch; },
    get material() { return toyMaterial; },
  };
}
