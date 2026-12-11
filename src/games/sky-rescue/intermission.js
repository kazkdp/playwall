// Jelly-clogged wall intermission (Kas 2026-12-11): a 15-20 s hand break between acts, no menus.
// 1. A lead biplane zooms across in front of the wall and drops an orange jelly cube on the window:
//    it splats and spreads over the whole opening, bulging into the room with drips over the sill.
//    The slingshot is off, and the sky behind it is hidden and paused.
// 2. Five toy biplanes burst out of the jelly into the room. Slap them with an open palm (or poke
//    on desktop) for points.
// 3. Once 3 are slapped, a glowing green crystal pops onto one of the last planes. Slap that one and
//    the crystal flies into the jelly, which melts away from the middle with a green fizz edge,
//    revealing the next act.
// Planes stay in front of the wall (z 0.45-1.2 m), at chest-to-eye height and outside the head
// bubble; if one is never slapped, the crystal launches by itself (no soft lock).
// Everything lives in the unclipped room group; opaque jelly (transmission 0), no per-frame allocation.
import {
  Group, Mesh, InstancedMesh, PlaneGeometry, SphereGeometry, BoxGeometry, OctahedronGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending,
  Vector2, Vector3, Quaternion, Matrix4,
} from '@iwsdk/core';
import { clamp } from './ballistics.js';

const N_PLANES = 5;
const N_DRIPS = 8;
const PLANE_SCALE = 0.3;     // ~28 cm wingspan toys
const HEAD_BUBBLE = 0.58;
const SLAP_R = 0.2;          // palm radius + plane radius
const LOCK_TIME = 0.45;
const DISSOLVE_TIME = 1.0;
const BREAK_TIMEOUT = 24;    // crystal launches by itself after this
const SLAP_SPEED = 0.6;      // m/s: a real slap, not a hand resting in the plane's path

const _p = new Vector3();
const _q = new Quaternion();
const _s = new Vector3();
const _m = new Matrix4();
const _zero = new Vector3();

export function createIntermission({ room, PW, PH, models, vfx, audio }) {
  const geos = [];
  const mats = [];
  const root = new Group();
  root.visible = false;
  room.add(root);

  // ---- the jelly slab over the window ----
  const W = PW * 1.06, H = PH * 1.06;
  const slabGeo = new PlaneGeometry(W, H, 20, 14);
  geos.push(slabGeo);
  const U = {
    uExpand: { value: 0 },      // 0..1 spread + bulge
    uSplat: { value: new Vector2(0, 0) },
    uImpact: { value: new Vector2(0, 0) },
    uDissolve: { value: 0 },    // radius (m) of the melted hole
    uTime: { value: 0 },
    uHalf: { value: new Vector2(W / 2, H / 2) },
  };
  const slabMat = new MeshPhysicalMaterial({
    color: 0xff6a00, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08,
    transmission: 0, emissive: 0x3a1000, emissiveIntensity: 1,
  });
  slabMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `uniform float uExpand; uniform float uTime; uniform vec2 uHalf; varying vec2 vXY;\n` +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vXY = position.xy;
        vec2 nn = position.xy / uHalf;
        float dome = max(0.0, 1.0 - nn.x * nn.x) * max(0.0, 1.0 - nn.y * nn.y);
        float wob = sin(uTime * 5.0 + position.x * 7.0) * cos(uTime * 4.0 + position.y * 9.0) * 0.012;
        transformed.z += uExpand * (dome * 0.17 + wob * dome);`);
    sh.fragmentShader = `uniform float uExpand; uniform vec2 uSplat; uniform vec2 uImpact; uniform float uDissolve; uniform float uTime; varying vec2 vXY;\n` +
      sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float spread = uExpand * 2.2;
          if (length(vXY - uSplat) > spread) discard;
          float dHole = length(vXY - uImpact) - uDissolve;
          if (uDissolve > 0.0 && dHole < 0.0) discard;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // warm marmalade glow from inside, a little lighter where the jelly is thick
          float edge = 1.0 - smoothstep(0.0, 0.5, length(vXY) / 0.8);
          totalEmissiveRadiance += vec3(0.28, 0.09, 0.0) * (0.3 + 0.4 * edge);
          // neon-green fizz ring along the melting edge
          if (uDissolve > 0.0) {
            float ring = 1.0 - smoothstep(0.0, 0.07, dHole);
            float fizz = 0.6 + 0.4 * sin(uTime * 40.0 + vXY.x * 60.0 + vXY.y * 50.0);
            totalEmissiveRadiance += vec3(0.4, 1.6, 0.35) * ring * fizz;
          }`);
  };
  mats.push(slabMat);
  const slab = new Mesh(slabGeo, slabMat);
  slab.position.z = 0.006;
  slab.renderOrder = 30;
  slab.frustumCulled = false;
  root.add(slab);

  // drips oozing over the sill
  const dripGeo = new SphereGeometry(1, 10, 8);
  geos.push(dripGeo);
  const dripMat = new MeshPhysicalMaterial({ color: 0xff6a00, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, transmission: 0, emissive: 0x6a2400 });
  mats.push(dripMat);
  const drips = new InstancedMesh(dripGeo, dripMat, N_DRIPS);
  drips.frustumCulled = false;
  root.add(drips);
  const dripX = Array.from({ length: N_DRIPS }, (_, i) => (-0.44 + (i / (N_DRIPS - 1)) * 0.88) * PW + (Math.random() - 0.5) * 0.05);
  const dripLen = new Float32Array(N_DRIPS);
  const dripSpeed = Array.from({ length: N_DRIPS }, () => 0.05 + Math.random() * 0.08);

  // the jelly cube the lead plane drops
  const cubeGeo = new BoxGeometry(0.12, 0.12, 0.12);
  geos.push(cubeGeo);
  const cube = new Mesh(cubeGeo, dripMat);
  cube.visible = false;
  root.add(cube);

  // ---- toy biplanes in the room ----
  const planeMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, emissive: 0x222222 });
  const propMat = new MeshStandardMaterial({ color: 0xe8b85a, roughness: 0.3, metalness: 0.5 });
  mats.push(planeMat, propMat);
  const propGeo = new BoxGeometry(0.03, 0.46, 0.07);
  geos.push(propGeo);
  const bodies = [];
  function makePlane() {
    const g = new Group();
    g.visible = false;
    g.scale.setScalar(PLANE_SCALE);
    const body = new Mesh(undefined, planeMat);
    const prop = new Mesh(propGeo, propMat);
    prop.position.set(0.54, 0.05, 0);
    g.add(body, prop);
    root.add(g);
    bodies.push(body);
    return { g, prop };
  }
  const lead = makePlane();
  lead.g.scale.setScalar(0.4);
  const planes = [];
  for (let i = 0; i < N_PLANES; i++) {
    const v = makePlane();
    planes.push({ ...v, alive: false, out: 0, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, retarget: 0, yaw: 0, crystal: false, phase: Math.random() * 6.28 });
  }
  models?.ready.then((m) => {
    if (!m.biplane) return;
    const geo = m.biplane.geometry.clone();
    geo.rotateY(Math.PI * 0.5);
    geo.scale(1.15, 1.15, 1.15);
    geos.push(geo);
    for (const b of bodies) b.geometry = geo;
    planeMat.map = m.biplane.map;
    planeMat.needsUpdate = true;
  });

  // ---- the green crystal ----
  const crystalGeo = new OctahedronGeometry(0.045, 0);
  geos.push(crystalGeo);
  const crystalMat = new MeshStandardMaterial({ color: 0x3dff7a, emissive: 0x22ff55, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.1 });
  const haloMat = new MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false });
  mats.push(crystalMat, haloMat);
  const crystal = new Group();
  crystal.add(new Mesh(crystalGeo, crystalMat));
  const halo = new Mesh(new SphereGeometry(0.08, 10, 8), haloMat);
  geos.push(halo.geometry);
  crystal.add(halo);
  crystal.visible = false;
  root.add(crystal);

  const prevPalm = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const palmOk = [false, false, false, false];
  const palmFast = [false, false, false, false];
  const st = {
    state: 'idle', // 'idle' | 'swoop' | 'lock' | 'swat' | 'fly' | 'dissolve'
    t: 0,
    slapped: 0,
    crystalOn: null,
    cx: 0, cy: 0, cz: 0, cvx: 0, cvy: 0, cvz: 0,
    leadX: 0, leadDir: 1, cubeY: 0, cubeVy: 0, dropped: false,
  };

  let ctx = null;
  /** Start the break. cb: { onCovered, onRevealed, onSlap(x,y,z) } */
  function start(cb) {
    if (st.state !== 'idle') return false;
    ctx = cb;
    st.state = 'swoop';
    st.t = 0;
    st.slapped = 0;
    st.crystalOn = null;
    st.leadDir = Math.random() < 0.5 ? 1 : -1;
    st.leadX = -st.leadDir * (PW * 0.5 + 0.6);
    st.dropped = false;
    U.uExpand.value = 0;
    U.uDissolve.value = 0;
    U.uSplat.value.set((Math.random() - 0.5) * PW * 0.3, 0);
    U.uImpact.value.set(0, 0);
    dripLen.fill(0);
    root.visible = true;
    slab.visible = true;
    drips.visible = true;
    lead.g.visible = true;
    cube.visible = false;
    crystal.visible = false;
    for (const p of planes) { p.alive = false; p.g.visible = false; p.crystal = false; }
    audio.playCopterSpin?.({ x: st.leadX, y: PH * 0.5 + 0.25, z: 0.35 });
    return true;
  }

  function placePlane(p, head) {
    // safe corridor in front of the wall, chest to eye height, never inside the head bubble
    p.tx = (Math.random() * 2 - 1) * PW * 0.55;
    const hy = head ? head.y : 0.2;
    p.ty = hy - 0.4 + Math.random() * 0.4;
    p.tz = 0.5 + Math.random() * 0.7;
    if (head) {
      const dx = p.tx - head.x, dy = p.ty - head.y, dz = p.tz - head.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < HEAD_BUBBLE + 0.1) {
        const k = (HEAD_BUBBLE + 0.1) / Math.max(d, 1e-3);
        p.tx = head.x + dx * k; p.ty = head.y + dy * k; p.tz = clamp(head.z + dz * k, 0.45, 1.25);
      }
    }
    p.retarget = 1.6 + Math.random() * 1.4;
  }

  function slap(p) {
    p.alive = false;
    p.g.visible = false;
    st.slapped++;
    vfx.burstConfetti?.(p.x, p.y, p.z, 14, 0xffd43b);
    audio.playBalloonPop?.(st.slapped, { x: p.x, y: p.y, z: p.z });
    ctx?.onSlap?.(p.x, p.y, p.z);
    if (p.crystal) launchCrystal(p.x, p.y, p.z);
  }

  function launchCrystal(x, y, z) {
    st.state = 'fly';
    st.t = 0;
    st.cx = x; st.cy = y; st.cz = z;
    // snappy arc straight into the middle of the jelly (no aiming needed)
    const T = 0.55;
    st.cvx = (0 - x) / T; st.cvz = (0.12 - z) / T; st.cvy = (0 - y) / T + 4.9 * T;
    crystal.visible = true;
    // any planes left just zip off with a pop
    for (const q of planes) if (q.alive) { vfx.burstConfetti?.(q.x, q.y, q.z, 8, 0xffffff); q.alive = false; q.g.visible = false; }
    audio.playWeakSpotCrit?.({ x, y, z });
  }

  function armCrystal() {
    const alive = planes.filter(p => p.alive);
    if (!alive.length) return;
    const p = alive[Math.floor(Math.random() * alive.length)];
    p.crystal = true;
    st.crystalOn = p;
    crystal.visible = true;
    audio.playAmmoCatch?.({ x: p.x, y: p.y, z: p.z });
  }

  /** palms: up to 4 Vector3 (or null); touches: [{x,y,d}] from desktop poke. */
  function update(dt, time, head, palms, touches) {
    if (st.state === 'idle') return;
    st.t += dt;
    U.uTime.value = time;
    for (const p of planes) p.prop.rotation.x += dt * 36;
    for (let i = 0; i < 4; i++) {
      const q = palms[i];
      palmFast[i] = !!q && palmOk[i] && dt > 0 && q.distanceTo(prevPalm[i]) / dt > SLAP_SPEED;
      palmOk[i] = !!q;
      if (q) prevPalm[i].copy(q);
    }
    lead.prop.rotation.x += dt * 40;

    if (st.state === 'swoop') {
      // the lead plane zooms across just in front of the top of the wall and drops the jelly cube
      st.leadX += st.leadDir * 2.2 * dt;
      lead.g.position.set(st.leadX, PH * 0.5 + 0.22 + Math.sin(st.t * 6) * 0.03, 0.32);
      lead.g.rotation.set(Math.sin(st.t * 5) * 0.2, st.leadDir > 0 ? 0 : Math.PI, 0);
      if (!st.dropped && Math.abs(st.leadX - U.uSplat.value.x) < 0.08) {
        st.dropped = true;
        st.cubeY = PH * 0.5 + 0.15;
        st.cubeVy = 0;
        cube.visible = true;
      }
      if (st.dropped) {
        st.cubeVy -= 6 * dt;
        st.cubeY += st.cubeVy * dt;
        cube.position.set(U.uSplat.value.x, st.cubeY, 0.12 - (PH * 0.5 + 0.15 - st.cubeY) * 0.12);
        cube.rotation.x += dt * 5; cube.rotation.z += dt * 3;
        if (st.cubeY <= U.uSplat.value.y + 0.05) {
          cube.visible = false;
          U.uSplat.value.y = st.cubeY;
          st.state = 'lock';
          st.t = 0;
          audio.playBoing?.({ x: U.uSplat.value.x, y: st.cubeY, z: 0.1 });
          vfx.burstConfetti?.(U.uSplat.value.x, st.cubeY, 0.12, 20, 0xff8a1f);
        }
      }
      if (Math.abs(st.leadX) > PW * 0.5 + 0.8) lead.g.visible = false;
    } else if (st.state === 'lock') {
      // SPLAT: springy spread over the whole window
      const k = clamp(st.t / LOCK_TIME, 0, 1);
      U.uExpand.value = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.12;
      if (st.t >= LOCK_TIME) {
        U.uExpand.value = 1;
        lead.g.visible = false;
        ctx?.onCovered?.();
        st.state = 'swat';
        st.t = 0;
        // five toy planes burst out of the jelly
        for (let i = 0; i < N_PLANES; i++) {
          const p = planes[i];
          p.alive = true;
          p.crystal = false;
          p.x = (Math.random() - 0.5) * PW * 0.5; p.y = (Math.random() - 0.5) * PH * 0.5; p.z = 0.15;
          p.out = -i * 0.35; // staggered launches
          p.g.visible = false;
          placePlane(p, head);
        }
      }
    } else if (st.state === 'swat') {
      let alive = 0;
      for (const p of planes) {
        if (!p.alive) continue;
        alive++;
        p.out += dt;
        if (p.out < 0) continue;
        if (!p.g.visible) { p.g.visible = true; audio.playPortalPop?.({ x: p.x, y: p.y, z: 0.1 }); }
        p.retarget -= dt;
        if (p.retarget <= 0) placePlane(p, head);
        const px = p.x, pz = p.z;
        const k = Math.min(1, dt * 1.3);
        p.x += (p.tx - p.x) * k;
        p.y += (p.ty - p.y) * k + Math.sin(time * 3 + p.phase) * 0.003;
        p.z += (p.tz - p.z) * k;
        p.z = Math.max(0.4, p.z);
        const vx = p.x - px, vz = p.z - pz;
        if (Math.abs(vx) + Math.abs(vz) > 1e-5) p.yaw = Math.atan2(-vz, vx);
        p.g.position.set(p.x, p.y, p.z);
        p.g.rotation.set(Math.sin(time * 4 + p.phase) * 0.25, p.yaw, 0);
        // open-palm slap (or a desktop poke)
        let hit = false;
        for (let i = 0; i < 4 && !hit; i++) {
          const q = palms[i];
          if (q && palmFast[i] && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < SLAP_R) hit = true;
        }
        for (let i = 0; touches && i < touches.length && !hit; i++) {
          const tc = touches[i];
          if ((tc.speed ?? 1) > SLAP_SPEED * 0.7 && Math.hypot((tc.x ?? 0) - p.x, (tc.y ?? 0) - p.y, (tc.d ?? 0) - p.z) < SLAP_R) hit = true;
        }
        if (hit) { slap(p); if (st.state !== 'swat') return; alive--; }
      }
      if (!st.crystalOn && st.slapped >= 3) armCrystal();
      if (st.crystalOn && st.crystalOn.alive) {
        const p = st.crystalOn;
        crystal.position.set(p.x, p.y + 0.09, p.z);
        crystal.rotation.y = time * 3;
        const pulse = 1 + Math.sin(time * 8) * 0.15;
        halo.scale.setScalar(pulse);
      }
      // never stuck: if a plane is never slapped, the crystal goes by itself
      if (st.state === 'swat' && (alive === 0 || st.t > BREAK_TIMEOUT)) {
        const p = st.crystalOn && st.crystalOn.alive ? st.crystalOn : null;
        launchCrystal(p ? p.x : 0, p ? p.y + 0.09 : (head ? head.y - 0.3 : 0), p ? p.z : 0.6);
      }
    } else if (st.state === 'fly') {
      st.cvy -= 9.8 * dt;
      st.cx += st.cvx * dt; st.cy += st.cvy * dt; st.cz += st.cvz * dt;
      crystal.position.set(st.cx, st.cy, st.cz);
      crystal.rotation.y += dt * 12;
      if (st.cz <= 0.14 || st.t > 1.2) {
        crystal.visible = false;
        U.uImpact.value.set(clamp(st.cx, -W / 2, W / 2), clamp(st.cy, -H / 2, H / 2));
        U.uDissolve.value = 0.001;
        st.state = 'dissolve';
        st.t = 0;
        vfx.burstConfetti?.(st.cx, st.cy, 0.15, 30, 0x3dff7a);
        audio.playAmmoCatch?.({ x: st.cx, y: st.cy, z: 0.1 });
        ctx?.onRevealed?.();
      }
    } else if (st.state === 'dissolve') {
      const k = clamp(st.t / DISSOLVE_TIME, 0, 1);
      U.uDissolve.value = 0.001 + k * k * 1.9;
      if (k >= 1) {
        st.state = 'idle';
        root.visible = false;
        ctx?.onDone?.();
        ctx = null;
      }
    }

    // drips ooze down over the sill while the jelly is up
    const dripOn = st.state === 'swat' || st.state === 'fly' || (st.state === 'lock' && U.uExpand.value > 0.6);
    for (let i = 0; i < N_DRIPS; i++) {
      if (dripOn) dripLen[i] = Math.min(0.2, dripLen[i] + dripSpeed[i] * dt);
      else if (st.state === 'dissolve') dripLen[i] = Math.max(0, dripLen[i] - dt * 0.4);
      const L = dripLen[i];
      if (L <= 0.002) { _m.compose(_p.set(0, -50, 0), _q.identity(), _zero); drips.setMatrixAt(i, _m); continue; }
      _p.set(dripX[i], -PH * 0.5 - L * 0.5 + 0.01, 0.05);
      _s.set(0.016 + L * 0.04, L * 0.36 + 0.015, 0.016 + L * 0.04);
      _m.compose(_p, _q.identity(), _s);
      drips.setMatrixAt(i, _m);
    }
    drips.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    root.removeFromParent();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  }

  return {
    start,
    update,
    dispose,
    get active() { return st.state !== 'idle'; },
    /** true while the jelly is over the window (slingshot off, sky hidden) */
    get blocking() { return st.state === 'lock' || st.state === 'swat' || st.state === 'fly'; },
    get state() { return st.state; },
    get slapped() { return st.slapped; },
    /** dev: slap one flying plane (the crystal one last) */
    debugSlap() {
      if (st.state !== 'swat') return false;
      const p = planes.find(q => q.alive && q.out >= 0 && !q.crystal) ?? planes.find(q => q.alive && q.out >= 0);
      if (!p) return false;
      slap(p);
      return true;
    },
  };
}
