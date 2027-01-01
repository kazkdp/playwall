// Pre-allocated Room-Crossing InstancedMesh VFX Pools (`free` container):
//   1. Primary Beveled Angular Glass Chunks (220) — fitted blowout radially from exact impact point!
//   2. Fine Glinting Beveled Glass Micro-Splinters (160) — catches studio reflections onto `floorY`!
//   3. Dark-Chrome Spinning Balls with 4 Flush-Inlaid Neon Bands (48) — distinct player shots!
//   4. Tapered Kinetic Light Ribbon Trails (48) — crossed-plane streaks following every flying ball!
//   5. Expanding Open-Palm Launch Rings & Refractive Impact Shockwaves (32)
// Total: 5 draw calls, wall-crossing clip everywhere, zero per-frame heap allocations.
import {
  InstancedMesh,
  SphereGeometry,
  Matrix4,
  Quaternion,
  Euler,
  Vector2,
  Vector3,
  Color,
} from '@iwsdk/core';
import {
  createFakeCrystalGlassMaterial,
  createBandedChromeOrbMaterial,
  createKineticRibbonMaterial,
  createAnalyticalGlowMaterial,
  buildAngularShardGeometry,
  buildMicroSplinterGeometry,
  buildKineticRibbonGeometry,
  buildQuadGeometry,
} from './materials.js';

const SHARD_CAP = 220;
const SPLINTER_CAP = 160;
const ORB_CAP = 36;
const RING_CAP = 32;

const _mat = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scl = new Vector3();
const _col = new Color();
const _hotWhite = new Color(0xfff9ee);
const _yAxis = new Vector3(0, 1, 0);
const _zAxis = new Vector3(0, 0, 1);
const _dir = new Vector3();
const _zeroMat = new Matrix4().makeScale(0, 0, 0);

export function createCrystalVfx({ PW, PH, free, occludedParent = null, envMap = null, onFloorTinkle = null }) {
  const wallHalfSize = new Vector2(PW * 0.505, PH * 0.505);
  const solidParent = occludedParent || free;

  // ---- 1. Primary Beveled Angular Glass Chunks (1 draw call) ----
  const shardGeo = buildAngularShardGeometry();
  const shardMat = createFakeCrystalGlassMaterial({
    envMap,
    opacity: 0.42,
    wallCrossing: true,
    wallHalfSize,
    stenciled: false,
    glintMode: true,
    key: 'primary_shards',
  });
  const shardMesh = new InstancedMesh(shardGeo, shardMat, SHARD_CAP);
  shardMesh.frustumCulled = false;
  shardMesh.renderOrder = 13;
  solidParent.add(shardMesh);

  const shards = new Array(SHARD_CAP);
  for (let i = 0; i < SHARD_CAP; i++) {
    shards[i] = {
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      sx: 1, sy: 1, sz: 1,
      age: 0, life: 1.8,
      settled: false,
      bounces: 0,
    };
    shardMesh.setMatrixAt(i, _zeroMat);
    shardMesh.setColorAt(i, _col.setHex(0x9cf7ff));
  }
  shardMesh.instanceMatrix.needsUpdate = true;
  if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
  let shardCursor = 0;

  // ---- 2. Fine Glinting Beveled Glass Micro-Splinters (1 draw call) ----
  const splinterGeo = buildMicroSplinterGeometry();
  const splinterMat = createFakeCrystalGlassMaterial({
    envMap,
    opacity: 0.50,
    wallCrossing: true,
    wallHalfSize,
    stenciled: false,
    glintMode: true,
    key: 'micro_splinters',
  });
  const splinterMesh = new InstancedMesh(splinterGeo, splinterMat, SPLINTER_CAP);
  splinterMesh.frustumCulled = false;
  splinterMesh.renderOrder = 14;
  solidParent.add(splinterMesh);

  const splinters = new Array(SPLINTER_CAP);
  for (let i = 0; i < SPLINTER_CAP; i++) {
    splinters[i] = {
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      sx: 1, sy: 1, sz: 1,
      age: 0, life: 2.2,
      settled: false,
      bounces: 0,
    };
    splinterMesh.setMatrixAt(i, _zeroMat);
    splinterMesh.setColorAt(i, _col.setHex(0xe8fbff));
  }
  splinterMesh.instanceMatrix.needsUpdate = true;
  if (splinterMesh.instanceColor) splinterMesh.instanceColor.needsUpdate = true;
  let splinterCursor = 0;

  // ---- 3. Dark-Chrome Kinetic Balls with 4 Flush-Inlaid Neon Bands (1 draw call) ----
  const orbCoreGeo = new SphereGeometry(1.0, 14, 10);
  const orbCoreMat = createBandedChromeOrbMaterial({
    envMap,
    wallHalfSize,
  });
  const orbCoreMesh = new InstancedMesh(orbCoreGeo, orbCoreMat, ORB_CAP);
  orbCoreMesh.frustumCulled = false;
  orbCoreMesh.renderOrder = 14;
  solidParent.add(orbCoreMesh);

  // ---- 4. Tapered Kinetic Light Ribbon Trails (1 draw call) ----
  const orbTrailGeo = buildKineticRibbonGeometry();
  const orbTrailMat = createKineticRibbonMaterial(wallHalfSize);
  const orbTrailMesh = new InstancedMesh(orbTrailGeo, orbTrailMat, ORB_CAP);
  orbTrailMesh.frustumCulled = false;
  orbTrailMesh.renderOrder = 15;
  free.add(orbTrailMesh);

  const orbs = new Array(ORB_CAP);
  for (let i = 0; i < ORB_CAP; i++) {
    orbs[i] = {
      active: false,
      x: 0, y: 0, z: 0,
      prevX: 0, prevY: 0, prevZ: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      radius: 0.052,
      mega: false,
      pierceLeft: 0,
      age: 0, life: 2.2,
      colorHex: 0x00f0ff,
    };
    orbCoreMesh.setMatrixAt(i, _zeroMat);
    orbCoreMesh.setColorAt(i, _col.setHex(0x00f0ff));
    orbTrailMesh.setMatrixAt(i, _zeroMat);
    orbTrailMesh.setColorAt(i, _col.setHex(0x00f0ff));
  }
  orbCoreMesh.instanceMatrix.needsUpdate = true;
  orbTrailMesh.instanceMatrix.needsUpdate = true;
  let orbCursor = 0;

  // ---- 5. Expanding Open-Palm Launch Rings & Refractive Shatter Rings (1 draw call) ----
  const ringGeo = buildQuadGeometry();
  const ringMat = createAnalyticalGlowMaterial({
    wallCrossing: true,
    wallHalfSize,
    stenciled: false,
    ringMode: true,
  });
  const ringMesh = new InstancedMesh(ringGeo, ringMat, RING_CAP);
  ringMesh.frustumCulled = false;
  ringMesh.renderOrder = 17;
  free.add(ringMesh);

  const ACTIVE_RING_CAP = RING_CAP - 1; // Reserve slot RING_CAP - 1 for zero-draw-call open-palm aim-lock glint!
  const rings = new Array(ACTIVE_RING_CAP);
  for (let i = 0; i < ACTIVE_RING_CAP; i++) {
    rings[i] = {
      active: false,
      x: 0, y: 0, z: 0,
      qx: 0, qy: 0, qz: 0, qw: 1,
      age: 0, life: 0.34,
      startScale: 0.06,
      endScale: 0.42,
      colorHex: 0x00f0ff,
    };
    ringMesh.setMatrixAt(i, _zeroMat);
    ringMesh.setColorAt(i, _col.setHex(0x00f0ff));
  }
  ringMesh.setMatrixAt(ACTIVE_RING_CAP, _zeroMat);
  ringMesh.setColorAt(ACTIVE_RING_CAP, _col.setHex(0xfff8ea));
  ringMesh.instanceMatrix.needsUpdate = true;
  if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  let ringCursor = 0;

  const aimLock = { active: false, x: 0, y: 0, z: -2, scale: 0.24, colorHex: 0x00f0ff, wasVisible: false };

  let tinkleCooldown = 0;

  // ---- Spawners ----

  function spawnOrb({ x, y, z, vx, vy, vz, power = 0, mega = false, colorHex = 0x00f0ff }) {
    const idx = orbCursor;
    orbCursor = (orbCursor + 1) % ORB_CAP;
    const o = orbs[idx];
    o.active = true;
    o.x = o.prevX = x;
    o.y = o.prevY = y;
    o.z = o.prevZ = z;
    o.vx = vx;
    o.vy = vy;
    o.vz = vz;
    o.rx = Math.random() * Math.PI * 2;
    o.ry = Math.random() * Math.PI * 2;
    o.rz = Math.random() * Math.PI * 2;
    // Fast tactile kinetic spin so the 4 flush neon bands glint dynamically in flight!
    o.vrx = -14.0 - Math.random() * 6.0;
    o.vry = (Math.random() - 0.5) * 10.0;
    o.vrz = (Math.random() - 0.5) * 8.0;
    o.power = power;
    o.mega = mega;
    o.radius = mega ? 0.118 : 0.052 + power*.105;
    o.pierceLeft = mega ? 5 : 1;
    o.age = 0;
    o.life = mega ? 2.6 : 2.1;
    o.colorHex = colorHex;
    _col.setHex(colorHex);
    orbCoreMesh.setColorAt(idx, _col);
    orbTrailMesh.setColorAt(idx, _col);
    if (orbCoreMesh.instanceColor) orbCoreMesh.instanceColor.needsUpdate = true;
    if (orbTrailMesh.instanceColor) orbTrailMesh.instanceColor.needsUpdate = true;
    return o;
  }

  function spawnPalmRing(x, y, z, nx, ny, nz, colorHex = 0x00f0ff, mega = false) {
    const idx = ringCursor;
    ringCursor = (ringCursor + 1) % ACTIVE_RING_CAP;
    const r = rings[idx];
    r.active = true;
    r.x = x;
    r.y = y;
    r.z = z;
    _dir.set(nx, ny, nz);
    if (_dir.lengthSq() < 1e-4) _dir.set(0, 0, -1);
    else _dir.normalize();
    _quat.setFromUnitVectors(_zAxis, _dir);
    r.qx = _quat.x;
    r.qy = _quat.y;
    r.qz = _quat.z;
    r.qw = _quat.w;
    r.age = 0;
    r.life = mega ? 0.42 : 0.28;
    r.startScale = mega ? 0.14 : 0.065;
    r.endScale = mega ? 0.68 : 0.34;
    r.colorHex = colorHex;
    _col.setHex(colorHex);
    ringMesh.setColorAt(idx, _col);
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  }

  function spawnImpactRing(x, y, z, colorHex = 0xffffff, scale = 0.60) {
    const idx = ringCursor;
    ringCursor = (ringCursor + 1) % ACTIVE_RING_CAP;
    const r = rings[idx];
    r.active = true;
    r.x = x;
    r.y = y;
    r.z = z;
    r.qx = 0; r.qy = 0; r.qz = 0; r.qw = 1;
    r.age = 0;
    r.life = 0.28;
    r.startScale = scale * 0.20;
    r.endScale = scale;
    r.colorHex = colorHex;
    _col.setHex(colorHex);
    ringMesh.setColorAt(idx, _col);
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  }

  function setAimLock(active, x = 0, y = 0, z = -2, scale = 0.28, colorHex = 0x00f0ff) {
    aimLock.active = active;
    if (active) {
      aimLock.x = x;
      aimLock.y = y;
      aimLock.z = z;
      aimLock.scale = scale;
      aimLock.colorHex = colorHex;
    }
  }

  /**
   * Fitted Impact-Point Chunk Blowout + Fine Glinting Glass Splinters:
   * Distributes chunks cleanly across the struck pane's footprint so pieces near the exact
   * (hitX, hitY) impact point blast fast outward while outer pane edge chunks peel & tumble naturally!
   */
  function spawnShards({
    x, y, z,
    hitX = null,
    hitY = null,
    count = 16,
    spreadX = 0.20,
    spreadY = 0.20,
    colorHex = 0x9cf7ff,
    speed = 2.6,
    forwardBoost = 0.0,
    scale = 1.0,
    roomSpill = false,
  }) {
    const hx = hitX !== null ? hitX : x;
    const hy = hitY !== null ? hitY : y;
    const gridCols = Math.max(2, Math.round(Math.sqrt(count)));
    const gridRows = Math.max(2, Math.ceil(count / gridCols));

    let dirtyShard = false;
    for (let k = 0; k < count; k++) {
      const idx = shardCursor;
      shardCursor = (shardCursor + 1) % SHARD_CAP;
      const s = shards[idx];
      s.active = true;
      s.settled = false;
      s.bounces = 0;
      s.age = 0;
      s.life = roomSpill ? (2.8 + Math.random() * 1.4) : (1.45 + Math.random() * 0.75);

      // Jittered stratified grid across the actual pane footprint (fitted chunk blowout!)
      const gc = k % gridCols;
      const gr = Math.floor(k / gridCols) % gridRows;
      const u = ((gc + 0.2 + Math.random() * 0.6) / gridCols) * 2 - 1;
      const v = ((gr + 0.2 + Math.random() * 0.6) / gridRows) * 2 - 1;
      const ox = u * spreadX;
      const oy = v * spreadY;
      s.x = x + ox;
      s.y = y + oy;
      s.z = z + (Math.random() - 0.5) * 0.05;

      // Radial blast vector directly away from exact (hx, hy) strike point!
      const rx = s.x - hx;
      const ry = s.y - hy;
      const rDist = Math.hypot(rx, ry);
      const nx = rDist > 0.005 ? rx / rDist : Math.cos(k * 2.399);
      const ny = rDist > 0.005 ? ry / rDist : Math.sin(k * 2.399);
      // Inner pieces right at the hit punch out fastest; outer chunks peel back heavier & larger
      const proximity = Math.exp(-rDist * 2.8);
      const chunkSpeed = speed * (0.48 + proximity * 0.95) * (0.8 + Math.random() * 0.4);

      s.vx = nx * chunkSpeed;
      s.vy = ny * chunkSpeed * 0.8 + (roomSpill ? (0.85 + Math.random() * 1.25) : (0.45 + Math.random() * 0.9));
      s.vz = roomSpill
        ? (1.9 + proximity * 2.1 + Math.random() * 1.9 + forwardBoost)
        : ((-0.75 - proximity * 1.8) + (Math.random() - 0.35) * 1.4 + forwardBoost);

      s.rx = Math.random() * Math.PI * 2;
      s.ry = Math.random() * Math.PI * 2;
      s.rz = Math.random() * Math.PI * 2;
      const spinScale = 9.0 + proximity * 11.0;
      s.vrx = (Math.random() - 0.5) * spinScale;
      s.vry = (Math.random() - 0.5) * spinScale;
      s.vrz = (Math.random() - 0.5) * spinScale;

      // Outer chunks stay slightly bigger like real glass slabs; center impact pieces are sharper
      const baseS = scale * (0.68 + (1.0 - proximity) * 0.58) * (0.8 + Math.random() * 0.4);
      s.sx = baseS * (0.72 + Math.random() * 0.55);
      s.sy = baseS * (0.85 + Math.random() * 0.80);
      s.sz = baseS * (0.55 + Math.random() * 0.45);

      _col.setHex(colorHex).lerp(_hotWhite, k % 2 === 0 ? 0.55 : 0.28);
      shardMesh.setColorAt(idx, _col);
      dirtyShard = true;
    }
    if (dirtyShard && shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;

    // Fine glinting micro-splinters spraying intensely right from the exact impact point (hx, hy)!
    spawnSplinters({
      x: hx, y: hy, z,
      count: Math.max(8, Math.round(count * 0.75)),
      accentHex: colorHex,
      spreadX: Math.min(0.16, spreadX * 0.55),
      spreadY: Math.min(0.16, spreadY * 0.55),
      roomSpill,
      forwardBoost,
    });
  }

  function spawnSplinters({
    x, y, z,
    count = 24,
    accentHex = 0x00f0ff,
    spreadX = 0.22,
    spreadY = 0.22,
    roomSpill = true,
    forwardBoost = 0.8,
  }) {
    let dirty = false;
    for (let k = 0; k < count; k++) {
      const idx = splinterCursor;
      splinterCursor = (splinterCursor + 1) % SPLINTER_CAP;
      const p = splinters[idx];
      p.active = true;
      p.settled = false;
      p.bounces = 0;
      p.age = 0;
      p.life = roomSpill ? (2.4 + Math.random() * 1.4) : (1.1 + Math.random() * 0.6);

      const ox = (Math.random() - 0.5) * 2 * spreadX;
      const oy = (Math.random() - 0.5) * 2 * spreadY;
      p.x = x + ox;
      p.y = y + oy;
      p.z = z + (roomSpill ? 0.03 : 0.0) + (Math.random() - 0.5) * 0.06;

      const ang = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 2.5;
      p.vx = Math.cos(ang) * spd + ox * 1.5;
      p.vy = Math.sin(ang) * spd * 0.65 + (roomSpill ? (0.65 + Math.random() * 1.25) : (0.35 + Math.random() * 0.8));
      p.vz = roomSpill
        ? (1.35 + Math.random() * 2.45 + forwardBoost)
        : ((Math.random() - 0.35) * 2.1 + forwardBoost * 0.5);

      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 22;
      p.vry = (Math.random() - 0.5) * 22;
      p.vrz = (Math.random() - 0.5) * 22;

      const s = 0.55 + Math.random() * 1.05;
      p.sx = s * (0.65 + Math.random() * 0.6);
      p.sy = s * (0.85 + Math.random() * 1.1);
      p.sz = s * 0.65;

      _col.setHex(accentHex).lerp(_hotWhite, 0.62 + (k % 3) * 0.11);
      splinterMesh.setColorAt(idx, _col);
      dirty = true;
    }
    if (dirty && splinterMesh.instanceColor) splinterMesh.instanceColor.needsUpdate = true;
  }

  function spawnDissolvePuff(x, y, z, colorHex = 0x00f0ff) {
    // Delicate 6-splinter sparkle puff when an ignored room cube expires harmlessly
    let dirty = false;
    for (let k = 0; k < 6; k++) {
      const idx = splinterCursor;
      splinterCursor = (splinterCursor + 1) % SPLINTER_CAP;
      const p = splinters[idx];
      p.active = true;
      p.settled = false;
      p.bounces = 2;
      p.age = 0;
      p.life = 0.65 + Math.random() * 0.25;
      p.x = x + (Math.random() - 0.5) * 0.08;
      p.y = y + (Math.random() - 0.5) * 0.08;
      p.z = z + (Math.random() - 0.5) * 0.08;
      const ang = (k / 6) * Math.PI * 2 + Math.random() * 0.4;
      p.vx = Math.cos(ang) * (0.45 + Math.random() * 0.35);
      p.vy = 0.35 + Math.random() * 0.45;
      p.vz = Math.sin(ang) * (0.35 + Math.random() * 0.25);
      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 14;
      p.vry = (Math.random() - 0.5) * 14;
      p.vrz = (Math.random() - 0.5) * 14;
      p.sx = 0.48;
      p.sy = 0.65;
      p.sz = 0.48;
      _col.setHex(colorHex).lerp(_hotWhite, 0.7);
      splinterMesh.setColorAt(idx, _col);
      dirty = true;
    }
    if (dirty && splinterMesh.instanceColor) splinterMesh.instanceColor.needsUpdate = true;
  }

  function stepGlassPool(pool, mesh, dt, floorY, tunnelSpeed, gravity, settleOffset) {
    let dirty = false;
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      if (!s.active) continue;
      dirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        mesh.setMatrixAt(i, _zeroMat);
        continue;
      }

      if (!s.settled) {
        s.vy -= gravity * dt;
        if (s.z < -0.1) s.vz += tunnelSpeed * 0.28 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        // Let fragments fall just beyond the portal instead of crossing the viewer.
        if (s.z > .42 && s.vz > 0) s.vz *= Math.exp(-24 * dt);
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;
        s.rz += s.vrz * dt;

        const floorTarget = s.z > -0.15 ? floorY + settleOffset : floorY - 0.15;
        if (s.y <= floorTarget) {
          s.y = floorTarget;
          if (Math.abs(s.vy) > 0.52 && s.bounces < 2) {
            if (s.z > 0.02 && tinkleCooldown <= 0 && onFloorTinkle) {
              tinkleCooldown = 0.085;
              onFloorTinkle(s.x, s.y, s.z);
            }
            s.vy = -s.vy * 0.32;
            s.vx *= 0.60;
            s.vz *= 0.60;
            s.vrx *= 0.48;
            s.vry *= 0.48;
            s.vrz *= 0.48;
            s.bounces++;
          } else {
            s.vy = 0;
            s.vx *= Math.exp(-8.5 * dt);
            s.vz *= Math.exp(-8.5 * dt);
            s.vrx = 0;
            s.vry = 0;
            s.vrz = 0;
            s.rx = Math.PI * 0.48;
            if (Math.hypot(s.vx, s.vz) < 0.04) s.settled = true;
          }
        }
      }

      const remain = 1.0 - s.age / s.life;
      const fadeS = remain < 0.28 ? Math.max(0.001, remain / 0.28) : 1.0;
      _pos.set(s.x, s.y, s.z);
      _euler.set(s.rx, s.ry, s.rz);
      _quat.setFromEuler(_euler);
      _scl.set(s.sx * fadeS, s.sy * fadeS, s.sz * fadeS);
      _mat.compose(_pos, _quat, _scl);
      mesh.setMatrixAt(i, _mat);
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt, time, { floorY, accentColor, tunnelSpeed }) {
    shardMat.userData.uAccent.value.copy(accentColor);
    shardMat.userData.uTime.value = time;
    splinterMat.userData.uAccent.value.copy(accentColor);
    splinterMat.userData.uTime.value = time;

    if (tinkleCooldown > 0) tinkleCooldown = Math.max(0, tinkleCooldown - dt);

    // 1. Update spinning Dark-Chrome 4-Band Balls & Tapered Kinetic Ribbon Trails
    let orbsDirty = false;
    for (let i = 0; i < ORB_CAP; i++) {
      const o = orbs[i];
      if (!o.active) continue;
      orbsDirty = true;
      o.age += dt;
      o.prevX = o.x;
      o.prevY = o.y;
      o.prevZ = o.z;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.z += o.vz * dt;
      o.rx += o.vrx * dt;
      o.ry += o.vry * dt;
      o.rz += o.vrz * dt;

      if (o.age >= o.life || o.z < -22.0 || o.z > 12.0) {
        o.active = false;
        orbCoreMesh.setMatrixAt(i, _zeroMat);
        orbTrailMesh.setMatrixAt(i, _zeroMat);
        continue;
      }

      const fade = o.age > o.life * 0.8 ? Math.max(0.01, (o.life - o.age) / (o.life * 0.2)) : 1.0;
      const coreR = o.radius * fade;

      // Spinning dark-chrome sphere with 4 flush-inlaid glowing bands
      _pos.set(o.x, o.y, o.z);
      _euler.set(o.rx, o.ry, o.rz);
      _quat.setFromEuler(_euler);
      _scl.setScalar(coreR);
      _mat.compose(_pos, _quat, _scl);
      orbCoreMesh.setMatrixAt(i, _mat);

      // Tapered kinetic light ribbon trailing smoothly behind the ball along its velocity vector!
      const speed = Math.hypot(o.vx, o.vy, o.vz) || 1;
      _dir.set(o.vx / speed, o.vy / speed, o.vz / speed);
      _quat.setFromUnitVectors(_yAxis, _dir);
      const grow = Math.min(1.0, o.age * 16.0);
      const trailLen = (o.mega ? 1.45 : 0.82 + o.power*1.25) * grow * fade;
      const trailW = coreR * (o.mega ? 1.85 : 1.55);
      _scl.set(trailW, trailLen, trailW);
      _mat.compose(_pos, _quat, _scl);
      orbTrailMesh.setMatrixAt(i, _mat);
    }
    if (orbsDirty) {
      orbCoreMesh.instanceMatrix.needsUpdate = true;
      orbTrailMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update primary beveled glass chunks & fine glinting glass splinters
    stepGlassPool(shards, shardMesh, dt, floorY, tunnelSpeed, 7.2, 0.020);
    stepGlassPool(splinters, splinterMesh, dt, floorY, tunnelSpeed, 6.2, 0.014);

    // 3. Update expanding open-palm launch rings, refractive impact shockwaves & subtle aim-lock glint
    let ringsDirty = false;
    for (let i = 0; i < ACTIVE_RING_CAP; i++) {
      const r = rings[i];
      if (!r.active) continue;
      ringsDirty = true;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        ringMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      const u = r.age / r.life;
      const easeOut = 1 - Math.pow(1 - u, 2.8);
      const sc = r.startScale + (r.endScale - r.startScale) * easeOut;
      _pos.set(r.x, r.y, r.z);
      _quat.set(r.qx, r.qy, r.qz, r.qw);
      _scl.setScalar(sc);
      _mat.compose(_pos, _quat, _scl);
      ringMesh.setMatrixAt(i, _mat);

      const fade = Math.max(0, 1 - u * u);
      _col.setHex(r.colorHex).multiplyScalar(fade);
      ringMesh.setColorAt(i, _col);
    }

    // Slot ACTIVE_RING_CAP: understated breathing open-palm aim-lock glint (0 extra draw calls!)
    if (aimLock.active) {
      ringsDirty = true;
      aimLock.wasVisible = true;
      const breath = 1.0 + Math.sin(time * 7.5) * 0.07;
      _pos.set(aimLock.x, aimLock.y, aimLock.z + 0.04);
      _quat.identity();
      _scl.setScalar(aimLock.scale * breath);
      _mat.compose(_pos, _quat, _scl);
      ringMesh.setMatrixAt(ACTIVE_RING_CAP, _mat);
      _col.setHex(aimLock.colorHex).lerp(_hotWhite, 0.35).multiplyScalar(0.36);
      ringMesh.setColorAt(ACTIVE_RING_CAP, _col);
    } else if (aimLock.wasVisible) {
      ringsDirty = true;
      aimLock.wasVisible = false;
      ringMesh.setMatrixAt(ACTIVE_RING_CAP, _zeroMat);
    }

    if (ringsDirty) {
      ringMesh.instanceMatrix.needsUpdate = true;
      if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
    }
  }

  function deactivateOrb(idx) {
    const o = orbs[idx];
    if (!o) return;
    o.active = false;
    orbCoreMesh.setMatrixAt(idx, _zeroMat);
    orbTrailMesh.setMatrixAt(idx, _zeroMat);
    orbCoreMesh.instanceMatrix.needsUpdate = true;
    orbTrailMesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    shardMesh.removeFromParent();
    splinterMesh.removeFromParent();
    orbCoreMesh.removeFromParent();
    orbTrailMesh.removeFromParent();
    ringMesh.removeFromParent();

    shardMesh.dispose();
    shardGeo.dispose();
    shardMat.dispose();

    splinterMesh.dispose();
    splinterGeo.dispose();
    splinterMat.dispose();

    orbCoreMesh.dispose();
    orbCoreGeo.dispose();
    orbCoreMat.dispose();

    orbTrailMesh.dispose();
    orbTrailGeo.dispose();
    orbTrailMat.dispose();

    ringMesh.dispose();
    ringGeo.dispose();
    ringMat.dispose();
  }

  return {
    orbs,
    spawnOrb,
    deactivateOrb,
    spawnPalmRing,
    spawnImpactRing,
    setAimLock,
    spawnShards,
    spawnSplinters,
    spawnDissolvePuff,
    update,
    dispose,
  };
}
