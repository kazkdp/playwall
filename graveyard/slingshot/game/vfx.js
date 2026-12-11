// Zero-GC InstancedMesh destruction & tension VFX engine for Slingshot Smash:
// - Ice shards
// - Jagged oak timber splinters
// - Angular stone rubble chunks + billowing lingering limestone dust clouds
// - Cyan/gold sparkle shards (imp pops, star pops) + brass anchor strain sparks
// - Expanding blast & heavy masonry shockwave rings + real-room floor bounce dust puffs
import {
  Group, InstancedMesh, Mesh, BufferGeometry, Float32BufferAttribute,
  TetrahedronGeometry, BoxGeometry, OctahedronGeometry,
  DodecahedronGeometry, RingGeometry, SphereGeometry,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial,
  Matrix4, Vector3, Quaternion, Euler, Color, AdditiveBlending, DoubleSide,
} from '@iwsdk/core';

const _mat = new Matrix4();
const _pos = new Vector3();
const _scl = new Vector3();
const _quat = new Quaternion();
const _eul = new Euler();
const _col = new Color();

// The floating deck particles bounce on (wall space). game.js sets it from DECK + the fortress position.
const DAIS = { x: 0.67, z0: -1.97, z1: -1.33 };
export function setParticleDeck(halfW, z0, z1) { DAIS.x = halfW + 0.02; DAIS.z0 = z0 - 0.02; DAIS.z1 = z1 + 0.02; }

export function createPool(parent, geo, mat, cap) {
  const mesh = new InstancedMesh(geo, mat, cap);
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  mesh.instanceMatrix.setUsage(35048); // DynamicDrawUsage
  parent.add(mesh);

  const items = [];
  for (let i = 0; i < cap; i++) {
    items.push({
      alive: false,
      x: 0, y: -99, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      sx: 1, sy: 1, sz: 1,
      t: 0, life: 1,
      grav: 9.81,
      drag: 0.4,
      grow: 0,
      bounce: 0.35,
    });
    _mat.makeScale(0, 0, 0);
    mesh.setMatrixAt(i, _mat);
  }
  mesh.instanceMatrix.needsUpdate = true;
  // idle pools cost nothing: draw only up to the highest live particle, hide when none are alive
  mesh.count = 0;
  mesh.visible = false;

  let cursor = 0;
  function spawn(o) {
    const it = items[cursor];
    const idx = cursor;
    cursor = (cursor + 1) % cap;
    if (idx + 1 > mesh.count) mesh.count = idx + 1;
    mesh.visible = true;
    it.alive = true;
    it.x = o.x; it.y = o.y; it.z = o.z;
    it.vx = o.vx; it.vy = o.vy; it.vz = o.vz;
    it.rx = Math.random() * 6.28; it.ry = Math.random() * 6.28; it.rz = Math.random() * 6.28;
    it.vrx = o.spin * (Math.random() - 0.5);
    it.vry = o.spin * (Math.random() - 0.5);
    it.vrz = o.spin * (Math.random() - 0.5);
    it.sx = o.sx; it.sy = o.sy; it.sz = o.sz;
    it.t = 0;
    it.life = o.life;
    it.grav = o.grav ?? 9.2;
    it.drag = o.drag ?? 0.55;
    it.grow = o.grow ?? 0;
    it.bounce = o.bounce ?? 0.32;
    if (o.color !== undefined) {
      _col.setHex(o.color);
      mesh.setColorAt(idx, _col);
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  function update(dt, deckY, roomFloorY, meadowY) {
    let any = false;
    let hi = -1;
    for (let i = 0; i < cap; i++) {
      const it = items[i];
      if (!it.alive) continue;
      any = true;
      hi = i;
      it.t += dt;
      if (it.t >= it.life) {
        it.alive = false;
        _mat.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, _mat);
        continue;
      }
      const d = Math.exp(-it.drag * dt);
      it.vx *= d; it.vy = it.vy * d - it.grav * dt; it.vz *= d;
      it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      it.rx += it.vrx * dt; it.ry += it.vry * dt; it.rz += it.vrz * dt;

      // Bounce off the floating deck (DAIS) or the real living room floor (z > 0.05); anything else
      // behind the wall falls away below (meadowY).
      const onDais = it.z < DAIS.z1 && it.z > DAIS.z0 && Math.abs(it.x) < DAIS.x;
      const inRoom = it.z > 0.05;
      const inMeadow = it.z < -0.4;
      if (onDais || inRoom || inMeadow) {
        const floor = inRoom ? roomFloorY : (onDais && it.y > deckY - 0.2 ? deckY : meadowY);
        if (it.y < floor + 0.01 && it.vy < 0) {
          it.y = floor + 0.01;
          it.vy = -it.vy * it.bounce;
          it.vx *= 0.72;
          it.vz *= 0.72;
          it.vrx *= 0.65; it.vry *= 0.65; it.vrz *= 0.65;
        }
      }

      const k = it.t / it.life;
      const scaleFade = it.grow > 0
        ? (1 + k * it.grow) * (1 - k * k)
        : (k > 0.72 ? (1 - k) / 0.28 : 1);
      const s = Math.max(0.001, scaleFade);
      _pos.set(it.x, it.y, it.z);
      _eul.set(it.rx, it.ry, it.rz);
      _quat.setFromEuler(_eul);
      _scl.set(it.sx * s, it.sy * s, it.sz * s);
      _mat.compose(_pos, _quat, _scl);
      mesh.setMatrixAt(i, _mat);
    }
    if (any) mesh.instanceMatrix.needsUpdate = true;
    mesh.count = hi + 1;
    mesh.visible = hi >= 0;
  }

  return { mesh, spawn, update };
}

export function createDestructionVfx(parent) {
  const root = new Group();
  parent.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };

  // 1. Glass Shards
  const glassPool = createPool(
    root,
    regG(new TetrahedronGeometry(0.032, 0)),
    regM(new MeshPhysicalMaterial({
      color: 0xcff8ff,
      emissive: 0x1a5c78,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    })),
    160,
  );

  // 2. Oak Timber Splinters
  const woodPool = createPool(
    root,
    regG(new BoxGeometry(0.016, 0.012, 0.078)),
    regM(new MeshStandardMaterial({
      color: 0xa46e3c,
      roughness: 0.82,
      metalness: 0.04,
    })),
    128,
  );

  // 3. Stone Rubble Chunks
  const stonePool = createPool(
    root,
    regG(new DodecahedronGeometry(0.026, 0)),
    regM(new MeshStandardMaterial({
      color: 0xcbc0ae,
      roughness: 0.92,
      metalness: 0.02,
    })),
    144,
  );

  // 4. Billowing Lingering Limestone Dust & Explosion Smoke Plumes
  const dustPool = createPool(
    root,
    regG(new SphereGeometry(0.062, 8, 6)),
    regM(new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })),
    136,
  );

  // 5. Luminous Crystal Shards, Blast Embers & Brass Anchor Strain Sparks
  const sparkPool = createPool(
    root,
    regG(new OctahedronGeometry(0.018, 0)),
    regM(new MeshBasicMaterial({
      color: 0xffffff,
      blending: AdditiveBlending,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      toneMapped: false,
    })),
    160,
  );

  // 6. Expanding Blast & Heavy Masonry Shockwave Rings (pool of 8)
  const ringGeo = regG(new RingGeometry(0.90, 1.0, 28));
  const rings = [];
  for (let i = 0; i < 8; i++) {
    const m = new Mesh(ringGeo, regM(new MeshBasicMaterial({
      color: 0xffb74d,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    })));
    m.visible = false;
    root.add(m);
    rings.push({ m, t: 0, dur: 0.42, maxR: 0.75, alive: false });
  }
  let ringCursor = 0;

  // 7. Zero-GC Velocity Ribbon Trails (4 pre-allocated triangle-strip BufferGeometries mutated in-place)
  const TRAIL_SLOTS = 4;
  const TRAIL_POINTS = 18;
  const trailFogColor = new Color(0xe7eadf);
  const trailSharedMat = regM(new ShaderMaterial({
    uniforms: {
      uFogColor: { value: trailFogColor },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aHaze;
      attribute float aSide;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vHaze;
      varying float vSide;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vHaze = aHaze;
        vSide = aSide;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uFogColor;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vHaze;
      varying float vSide;
      void main() {
        float core = 1.0 - smoothstep(0.12, 1.0, abs(vSide));
        float a = vAlpha * core * (1.0 - clamp(vHaze * 0.78, 0.0, 0.82));
        if (a < 0.008) discard;
        vec3 bright = mix(vColor, vec3(1.0, 0.98, 0.92), core * 0.42);
        vec3 col = mix(bright, uFogColor, clamp(vHaze, 0.0, 1.0));
        gl_FragColor = vec4(col, a);
      }
    `,
  }));

  const trails = [];
  const trailIndices = [];
  for (let s = 0; s < TRAIL_POINTS - 1; s++) {
    const a = s * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    trailIndices.push(a, b, c, b, d, c);
  }

  for (let t = 0; t < TRAIL_SLOTS; t++) {
    const geo = regG(new BufferGeometry());
    const vertCount = TRAIL_POINTS * 2;
    const posBuf = new Float32Array(vertCount * 3);
    const colBuf = new Float32Array(vertCount * 3);
    const alphaBuf = new Float32Array(vertCount);
    const hazeBuf = new Float32Array(vertCount);
    const sideBuf = new Float32Array(vertCount);
    for (let s = 0; s < TRAIL_POINTS; s++) {
      sideBuf[s * 2] = -1;
      sideBuf[s * 2 + 1] = 1;
    }
    const posAttr = new Float32BufferAttribute(posBuf, 3);
    const colAttr = new Float32BufferAttribute(colBuf, 3);
    const alphaAttr = new Float32BufferAttribute(alphaBuf, 1);
    const hazeAttr = new Float32BufferAttribute(hazeBuf, 1);
    const sideAttr = new Float32BufferAttribute(sideBuf, 1);
    posAttr.setUsage(35048); // DynamicDrawUsage
    colAttr.setUsage(35048);
    alphaAttr.setUsage(35048);
    hazeAttr.setUsage(35048);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('aColor', colAttr);
    geo.setAttribute('aAlpha', alphaAttr);
    geo.setAttribute('aHaze', hazeAttr);
    geo.setAttribute('aSide', sideAttr);
    geo.setIndex(trailIndices);

    const mesh = new Mesh(geo, trailSharedMat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 10;
    root.add(mesh);

    trails.push({
      mesh,
      posBuf,
      colBuf,
      alphaBuf,
      hazeBuf,
      posAttr,
      colAttr,
      alphaAttr,
      hazeAttr,
      ptsX: new Float32Array(TRAIL_POINTS),
      ptsY: new Float32Array(TRAIL_POINTS),
      ptsZ: new Float32Array(TRAIL_POINTS),
      ptsW: new Float32Array(TRAIL_POINTS),
      ptsHaze: new Float32Array(TRAIL_POINTS),
      count: 0,
      active: false,
      fading: false,
      fade: 1.0,
      r: 1, g: 0.9, b: 0.7,
      sampleAcc: 0,
    });
  }
  let trailCursor = 0;

  function setFogColor(hexOrCss) {
    if (!hexOrCss) return;
    try {
      trailFogColor.set(hexOrCss);
    } catch { /* ignore */ }
  }

  function writeTrailRibbon(tr) {
    const n = tr.count;
    if (n < 2) {
      tr.mesh.visible = false;
      return;
    }
    tr.mesh.visible = true;
    const posBuf = tr.posBuf;
    const colBuf = tr.colBuf;
    const alphaBuf = tr.alphaBuf;
    const hazeBuf = tr.hazeBuf;

    for (let i = 0; i < TRAIL_POINTS; i++) {
      const idx = Math.min(i, n - 1);
      const px = tr.ptsX[idx];
      const py = tr.ptsY[idx];
      const pz = tr.ptsZ[idx];
      const nextIdx = Math.min(idx + 1, n - 1);
      const prevIdx = Math.max(idx - 1, 0);
      const tx = tr.ptsX[prevIdx] - tr.ptsX[nextIdx];
      const ty = tr.ptsY[prevIdx] - tr.ptsY[nextIdx];

      // Cross tangent with view direction (approx toward +Z) -> robust ribbon perpendicular even on straight -Z shots
      let sx = -ty;
      let sy = tx;
      let sz = 0;
      const slen = Math.hypot(sx, sy);
      if (slen > 0.025) {
        sx /= slen;
        sy /= slen;
      } else {
        sx = 1;
        sy = 0;
        sz = 0;
      }

      const frac = i / Math.max(1, n - 1); // 0 = head, 1 = tail
      const taper = Math.max(0, 1 - frac);
      const halfW = tr.ptsW[idx] * (0.22 + 0.95 * taper);
      const alpha = (i < n ? taper * (0.35 + 0.65 * taper) * 0.86 * tr.fade : 0);
      const haze = tr.ptsHaze[idx];

      const v0 = i * 2;
      const v1 = v0 + 1;
      posBuf[v0 * 3]     = px + sx * halfW;
      posBuf[v0 * 3 + 1] = py + sy * halfW;
      posBuf[v0 * 3 + 2] = pz + sz * halfW;
      posBuf[v1 * 3]     = px - sx * halfW;
      posBuf[v1 * 3 + 1] = py - sy * halfW;
      posBuf[v1 * 3 + 2] = pz - sz * halfW;

      colBuf[v0 * 3]     = tr.r;
      colBuf[v0 * 3 + 1] = tr.g;
      colBuf[v0 * 3 + 2] = tr.b;
      colBuf[v1 * 3]     = tr.r;
      colBuf[v1 * 3 + 1] = tr.g;
      colBuf[v1 * 3 + 2] = tr.b;

      alphaBuf[v0] = alpha;
      alphaBuf[v1] = alpha;
      hazeBuf[v0] = haze;
      hazeBuf[v1] = haze;
    }

    tr.posAttr.needsUpdate = true;
    tr.colAttr.needsUpdate = true;
    tr.alphaAttr.needsUpdate = true;
    tr.hazeAttr.needsUpdate = true;
  }

  function acquireTrail(colorHex, x, y, z, width = 0.036) {
    let slot = -1;
    for (let i = 0; i < TRAIL_SLOTS; i++) {
      if (!trails[i].active && !trails[i].fading) { slot = i; break; }
    }
    if (slot < 0) {
      slot = trailCursor;
      trailCursor = (trailCursor + 1) % TRAIL_SLOTS;
    }
    const tr = trails[slot];
    _col.setHex(colorHex);
    tr.r = _col.r; tr.g = _col.g; tr.b = _col.b;
    tr.active = true;
    tr.fading = false;
    tr.fade = 1.0;
    tr.count = 2;
    tr.sampleAcc = 0;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      tr.ptsX[i] = x;
      tr.ptsY[i] = y;
      tr.ptsZ[i] = z;
      tr.ptsW[i] = width;
      tr.ptsHaze[i] = 0;
    }
    writeTrailRibbon(tr);
    return slot;
  }

  function pushTrailPoint(slot, x, y, z, width = 0.036, hazeMix = 0) {
    if (slot < 0 || slot >= TRAIL_SLOTS) return;
    const tr = trails[slot];
    if (!tr.active) return;

    const dx = x - tr.ptsX[0];
    const dy = y - tr.ptsY[0];
    const dz = z - tr.ptsZ[0];
    const stepDist = Math.hypot(dx, dy, dz);

    // Shift ring buffer only when projectile moved >= 3.5 cm so ribbon spans ~0.65m of graceful arc!
    if (stepDist >= 0.035) {
      const nextCount = Math.min(TRAIL_POINTS, tr.count + 1);
      for (let i = nextCount - 1; i >= 1; i--) {
        tr.ptsX[i] = tr.ptsX[i - 1];
        tr.ptsY[i] = tr.ptsY[i - 1];
        tr.ptsZ[i] = tr.ptsZ[i - 1];
        tr.ptsW[i] = tr.ptsW[i - 1];
        tr.ptsHaze[i] = tr.ptsHaze[i - 1];
      }
      tr.count = nextCount;
    }
    tr.ptsX[0] = x;
    tr.ptsY[0] = y;
    tr.ptsZ[0] = z;
    tr.ptsW[0] = width;
    tr.ptsHaze[0] = hazeMix;
    writeTrailRibbon(tr);
  }

  function releaseTrail(slot) {
    if (slot < 0 || slot >= TRAIL_SLOTS) return;
    const tr = trails[slot];
    tr.active = false;
    tr.fading = tr.count >= 2;
  }

  function clearTrails() {
    for (let i = 0; i < TRAIL_SLOTS; i++) {
      const tr = trails[i];
      tr.active = false;
      tr.fading = false;
      tr.count = 0;
      tr.mesh.visible = false;
    }
  }

  function spawnRing(x, y, z, colorHex, maxR = 0.72, dur = 0.42) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.alive = true;
    r.t = 0;
    r.dur = dur;
    r.maxR = maxR;
    r.m.visible = true;
    r.m.position.set(x, y, z);
    r.m.material.color.setHex(colorHex);
    r.m.scale.setScalar(0.05);
    r.m.rotation.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0);
  }

  // Subtle hot-brass sparks flickering off the flexing left/right anchor eyelets under heavy tension
  function emitAnchorSparks(x, y, z, intensity = 0.6) {
    const count = intensity > 0.85 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.28;
      const sp = 0.45 + Math.random() * 0.95;
      sparkPool.spawn({
        x: x + (Math.random() - 0.5) * 0.015,
        y: y + (Math.random() - 0.5) * 0.015,
        z: z + (Math.random() - 0.5) * 0.015,
        vx: Math.cos(a) * sp,
        vy: 0.35 + Math.random() * 0.75,
        vz: 0.25 + Math.random() * 0.55,
        sx: 0.35 + Math.random() * 0.25,
        sy: 0.55 + Math.random() * 0.35,
        sz: 0.35 + Math.random() * 0.25,
        spin: 18,
        life: 0.22 + Math.random() * 0.16,
        grav: 6.2,
        drag: 1.8,
        color: i % 2 === 0 ? 0xffd266 : 0xff7e26,
      });
    }
  }

  // Dust puff + micro-chips when a tumbled block or orb bounces on the real living room floor!
  /** a little dust trickling from a joint that is starting to give (leaning pieces) */
  function dustTrickle(x, y, z, matKey = 'wood') {
    for (let i = 0; i < 2; i++) {
      dustPool.spawn({
        x: x + (Math.random() - 0.5) * 0.04, y, z: z + (Math.random() - 0.5) * 0.03,
        vx: (Math.random() - 0.5) * 0.12, vy: -0.05 - Math.random() * 0.1, vz: (Math.random() - 0.5) * 0.12,
        sx: 0.4, sy: 0.3, sz: 0.4, spin: 1.2, life: 0.7 + Math.random() * 0.4,
        grav: 0.6, drag: 2.8, grow: 1.4, color: matKey === 'wood' ? 0xc8ab84 : 0xd8cebe,
      });
    }
  }

  function burstRoomBounce(x, y, z, matKey = 'stone') {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * 6.28;
      const sp = 0.35 + Math.random() * 0.65;
      dustPool.spawn({
        x: x + (Math.random() - 0.5) * 0.05,
        y: y + 0.015,
        z: z + (Math.random() - 0.5) * 0.05,
        vx: Math.cos(a) * sp,
        vy: 0.18 + Math.random() * 0.35,
        vz: Math.sin(a) * sp,
        sx: 0.65, sy: 0.45, sz: 0.65,
        spin: 1.8,
        life: 0.65 + Math.random() * 0.35,
        grav: -0.22,
        drag: 2.4,
        grow: 1.8,
        color: matKey === 'wood' ? 0xd2b48a : 0xe0d6c6,
      });
    }
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * 6.28;
      sparkPool.spawn({
        x, y: y + 0.02, z,
        vx: Math.cos(a) * 0.8,
        vy: 0.5 + Math.random() * 0.8,
        vz: Math.sin(a) * 0.8,
        sx: 0.35, sy: 0.35, sz: 0.35,
        spin: 14,
        life: 0.28,
        grav: 7.5,
        drag: 1.4,
        color: 0xffe4b5,
      });
    }
  }

  function burstMaterial(matKey, x, y, z, intensity = 1.0, broken = true) {
    const nMul = broken ? 1.0 : 0.42;
    if (matKey === 'ice') {
      const n = Math.round(18 * nMul * (0.65 + intensity * 0.5));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, sp = (1.1 + Math.random() * 2.8) * (0.6 + intensity * 0.5);
        glassPool.spawn({
          x: x + (Math.random() - 0.5) * 0.08,
          y: y + (Math.random() - 0.5) * 0.12,
          z: z + (Math.random() - 0.5) * 0.06,
          vx: Math.cos(a) * sp,
          vy: 0.6 + Math.random() * 2.2,
          vz: Math.sin(a) * sp + 0.85,
          sx: 0.55 + Math.random() * 1.15,
          sy: 0.25 + Math.random() * 0.45,
          sz: 0.75 + Math.random() * 1.1,
          spin: 14,
          life: 1.4 + Math.random() * 0.9,
          bounce: 0.36,
        });
      }
      if (broken) spawnRing(x, y, z, matKey === 'ice' ? 0xdcf6ff : 0x9ef6ff, 0.42, 0.28);
    } else if (matKey === 'wood') {
      const n = Math.round(15 * nMul * (0.65 + intensity * 0.45));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, sp = (0.9 + Math.random() * 2.3) * (0.6 + intensity * 0.5);
        woodPool.spawn({
          x: x + (Math.random() - 0.5) * 0.10,
          y: y + (Math.random() - 0.5) * 0.08,
          z: z + (Math.random() - 0.5) * 0.06,
          vx: Math.cos(a) * sp,
          vy: 0.7 + Math.random() * 2.0,
          vz: Math.sin(a) * sp + 0.65,
          sx: 0.7 + Math.random() * 0.9,
          sy: 0.7 + Math.random() * 0.8,
          sz: 0.6 + Math.random() * 1.4,
          spin: 11,
          life: 1.6 + Math.random() * 0.9,
          bounce: 0.30,
        });
      }
      const dustCount = broken ? 6 : 3;
      for (let i = 0; i < dustCount; i++) {
        dustPool.spawn({
          x: x + (Math.random() - 0.5) * 0.09,
          y: y + (Math.random() - 0.5) * 0.06,
          z,
          vx: (Math.random() - 0.5) * 0.95,
          vy: 0.35 + Math.random() * 0.65,
          vz: (Math.random() - 0.5) * 0.85,
          sx: 0.72, sy: 0.72, sz: 0.72,
          spin: 2,
          life: 1.05 + Math.random() * 0.45,
          grav: -0.38,
          drag: 1.9,
          grow: 2.1,
          color: 0xd8b88c,
        });
      }
    } else if (matKey === 'stone') {
      const n = Math.round(16 * nMul * (0.65 + intensity * 0.45));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, sp = (0.7 + Math.random() * 2.1) * (0.6 + intensity * 0.5);
        stonePool.spawn({
          x: x + (Math.random() - 0.5) * 0.10,
          y: y + (Math.random() - 0.5) * 0.10,
          z: z + (Math.random() - 0.5) * 0.08,
          vx: Math.cos(a) * sp,
          vy: 0.5 + Math.random() * 1.8,
          vz: Math.sin(a) * sp + 0.60,
          sx: 0.6 + Math.random() * 1.15,
          sy: 0.6 + Math.random() * 0.95,
          sz: 0.6 + Math.random() * 1.05,
          spin: 9,
          life: 1.8 + Math.random() * 1.0,
          bounce: 0.22,
        });
      }
      const dustCount = broken ? 10 : 4;
      for (let i = 0; i < dustCount; i++) {
        const a = Math.random() * 6.28;
        const sp = 0.45 + Math.random() * 1.1;
        dustPool.spawn({
          x: x + (Math.random() - 0.5) * 0.11,
          y: y + (Math.random() - 0.5) * 0.10,
          z: z + (Math.random() - 0.5) * 0.08,
          vx: Math.cos(a) * sp,
          vy: 0.28 + Math.random() * 0.78,
          vz: Math.sin(a) * sp + 0.32,
          sx: 0.95 + Math.random() * 0.45,
          sy: 0.95 + Math.random() * 0.45,
          sz: 0.95 + Math.random() * 0.45,
          spin: 1.4,
          life: (broken ? 1.45 : 0.95) + Math.random() * 0.55,
          grav: -0.42,
          drag: 1.85,
          grow: 2.55,
          color: i % 2 === 0 ? 0xe6ddd0 : 0xd2c6b4,
        });
      }
      if (broken) spawnRing(x, y, z, 0xe8dcc8, 0.54, 0.34);
    } else if (matKey === 'crystal') {
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * 6.28, sp = 1.2 + Math.random() * 3.2;
        sparkPool.spawn({
          x, y, z,
          vx: Math.cos(a) * sp,
          vy: 0.9 + Math.random() * 2.5,
          vz: Math.sin(a) * sp + 1.0,
          sx: 0.7 + Math.random() * 0.9,
          sy: 1.0 + Math.random() * 1.2,
          sz: 0.7 + Math.random() * 0.9,
          spin: 16,
          life: 1.15 + Math.random() * 0.65,
          grav: 4.5,
          drag: 1.1,
          color: i % 3 === 0 ? 0xffdf66 : 0x4df5ff,
        });
      }
      spawnRing(x, y, z, 0x4df5ff, 0.68, 0.42);
    } else if (matKey === 'fluff') {
      // dandelion fluff: soft white wisps that drift and hang in the air
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * 6.28, sp = 0.4 + Math.random() * 1.1;
        sparkPool.spawn({
          x, y, z,
          vx: Math.cos(a) * sp, vy: 0.2 + Math.random() * 0.7, vz: Math.sin(a) * sp,
          sx: 0.16 + Math.random() * 0.18, sy: 0.16 + Math.random() * 0.18, sz: 0.16 + Math.random() * 0.18,
          spin: 3, life: 1.4 + Math.random() * 0.9, grav: 0.6, drag: 2.6,
          color: i % 4 === 0 ? 0xfff2c8 : 0xffffff,
        });
      }
    } else if (matKey === 'sparkle') {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * 6.28, sp = 1.4 + Math.random() * 2.2;
        sparkPool.spawn({
          x, y, z,
          vx: Math.cos(a) * sp,
          vy: 0.6 + Math.random() * 1.8,
          vz: Math.sin(a) * sp + 0.9,
          sx: 0.55, sy: 0.95, sz: 0.55,
          spin: 18,
          life: 0.45 + Math.random() * 0.25,
          grav: 6.2,
          drag: 1.6,
          color: i % 2 === 0 ? 0xffe466 : 0xffaa2b,
        });
      }
      spawnRing(x, y, z, 0xffe466, 0.36, 0.24);
    }
  }

  function burstExplosion(x, y, z, radius = 0.95) {
    spawnRing(x, y, z, 0xff9830, radius * 1.0, 0.44);
    spawnRing(x, y, z + 0.02, 0xfff0a6, radius * 0.62, 0.30);

    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.28, sp = 1.8 + Math.random() * 4.2;
      sparkPool.spawn({
        x, y, z,
        vx: Math.cos(a) * sp,
        vy: 1.2 + Math.random() * 3.4,
        vz: Math.sin(a) * sp + 1.5,
        sx: 0.9 + Math.random() * 0.8,
        sy: 0.9 + Math.random() * 0.8,
        sz: 0.9 + Math.random() * 0.8,
        spin: 18,
        life: 0.78 + Math.random() * 0.48,
        grav: 5.5,
        drag: 1.6,
        color: i % 2 ? 0xff7024 : 0xffe066,
      });
    }
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * 6.28, sp = 0.7 + Math.random() * 2.2;
      dustPool.spawn({
        x, y, z,
        vx: Math.cos(a) * sp,
        vy: 0.6 + Math.random() * 2.0,
        vz: Math.sin(a) * sp + 0.65,
        sx: 1.15 + Math.random() * 0.65,
        sy: 1.15 + Math.random() * 0.65,
        sz: 1.15 + Math.random() * 0.65,
        spin: 2.5,
        life: 1.15 + Math.random() * 0.65,
        grav: -0.72,
        drag: 2.2,
        grow: 2.75,
        color: i < 7 ? 0xffa042 : (i < 14 ? 0x625c55 : 0xd8cec0),
      });
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 2.8;
      woodPool.spawn({
        x, y, z,
        vx: Math.cos(a) * sp,
        vy: 1.2 + Math.random() * 2.5,
        vz: Math.sin(a) * sp + 1.2,
        sx: 0.8, sy: 0.8, sz: 1.1,
        spin: 15, life: 1.5, bounce: 0.32,
      });
    }
  }

  function burstCelebration(x, y, z) {
    const cols = [0x4df5ff, 0xffd54f, 0xff6b9d, 0x69f0ae, 0xffffff];
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * 6.28, sp = 1.2 + Math.random() * 3.4;
      sparkPool.spawn({
        x: x + (Math.random() - 0.5) * 0.4,
        y: y + (Math.random() - 0.5) * 0.25,
        z,
        vx: Math.cos(a) * sp,
        vy: 1.6 + Math.random() * 3.0,
        vz: Math.sin(a) * sp + 1.1,
        sx: 0.85, sy: 1.25, sz: 0.85,
        spin: 14,
        life: 1.4 + Math.random() * 0.8,
        grav: 3.4,
        drag: 0.9,
        color: cols[i % cols.length],
      });
    }
    spawnRing(x, y, z, 0xffd54f, 0.58, 0.44);
  }

  function update(dt, deckY, roomFloorY, meadowY = deckY - 30) {
    glassPool.update(dt, deckY, roomFloorY, meadowY);
    woodPool.update(dt, deckY, roomFloorY, meadowY);
    stonePool.update(dt, deckY, roomFloorY, meadowY);
    dustPool.update(dt, deckY, roomFloorY, meadowY);
    sparkPool.update(dt, deckY, roomFloorY, meadowY);

    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (!r.alive) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) {
        r.alive = false;
        r.m.visible = false;
        continue;
      }
      const easeOut = 1 - Math.pow(1 - k, 3);
      r.m.scale.setScalar(0.06 + easeOut * r.maxR);
      r.m.material.opacity = (1 - k) * 0.58;
    }
    for (let i = 0; i < TRAIL_SLOTS; i++) {
      const tr = trails[i];
      if (!tr.fading) continue;
      tr.fade = Math.max(0, tr.fade - dt * 3.8);
      if (tr.fade <= 0.01) {
        tr.fading = false;
        tr.count = 0;
        tr.mesh.visible = false;
      } else {
        writeTrailRibbon(tr);
      }
    }
  }

  function dispose() {
    clearTrails();
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  }

  return {
    root,
    setFogColor,
    acquireTrail,
    pushTrailPoint,
    releaseTrail,
    clearTrails,
    emitAnchorSparks,
    burstRoomBounce,
    dustTrickle,
    burstMaterial,
    burstExplosion,
    burstCelebration,
    update,
    dispose,
  };
}
