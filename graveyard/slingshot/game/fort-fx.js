// Slingshot Smash fort payoffs, all purely visual (no physics bodies), from pre-allocated InstancedMesh
// pools (createPool from vfx.js: simple gravity, drag, deck / room-floor bounce):
//   - konpeito: a collected gem star bursts into glowing star candy and sparkles
//   - jelly droplets when a swollen Jelly Cube pops
//   - golden sparks when a lantern shatters
//   - fireworks (Kas 2026-12-11: "should look like fireworks, not an explosion"): a hit Firework Box
//     fizzes, then fires shells one after another; each climbs on a glittering tail, out through the
//     window, and bursts in the player's real room as a proper shell (peony, willow, ring or crackling
//     chrysanthemum) of streaking stars that droop, twinkle and fade, outside the personal-space bubble.
// windowClip(): particles behind the wall only show through the window (as seen from the eye), so
// debris that tumbles out of view never floats in the room around the wall; in front of the wall
// (the room) everything shows.
import {
  DodecahedronGeometry, SphereGeometry, OctahedronGeometry, MeshBasicMaterial, MeshStandardMaterial,
  AdditiveBlending, Matrix4, Vector2, Vector3, Quaternion, InstancedMesh, Color, DynamicDrawUsage,
} from '@iwsdk/core';
import { createPool } from './vfx.js';
import { FIREWORK, fireworkBurstPoints } from './fort-config.js';

export function createClipUniforms(PW, PH) {
  return { uWallInv: { value: new Matrix4() }, uHalf: { value: new Vector2(PW * 0.5, PH * 0.5) } };
}

/** Discard fragments behind the wall plane whose view ray misses the window (MeshBasic/Standard/Physical). */
export function windowClip(mat, clip) {
  if (!mat || mat.isShaderMaterial || mat.onBeforeCompile?.__wc) return mat;
  const prev = mat.onBeforeCompile;
  const fn = (shader, renderer) => {
    if (typeof prev === 'function' && prev !== fn) prev(shader, renderer);
    shader.uniforms.uWallInv = clip.uWallInv;
    shader.uniforms.uHalf = clip.uHalf;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform mat4 uWallInv;
        varying vec3 vWallP;
        varying vec3 vWallEye;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 _wcp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _wcp = instanceMatrix * _wcp;
        #endif
        vWallP = (uWallInv * (modelMatrix * _wcp)).xyz;
        vWallEye = (uWallInv * vec4(cameraPosition, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec2 uHalf;
        varying vec3 vWallP;
        varying vec3 vWallEye;`)
      .replace('void main() {', `void main() {
        if (vWallP.z < 0.0 && vWallEye.z > 0.0) {
          float _t = vWallEye.z / max(1e-4, vWallEye.z - vWallP.z);
          vec2 _hit = vWallEye.xy + (vWallP.xy - vWallEye.xy) * _t;
          if (abs(_hit.x) > uHalf.x || abs(_hit.y) > uHalf.y) discard;
        }`);
  };
  fn.__wc = true;
  mat.onBeforeCompile = fn;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|wclip`;
  return mat;
}

const CANDY = [0xff8fc8, 0xffe066, 0x8ff0ff, 0xb59bff, 0x9dff8f, 0xffb070, 0xffffff];
const FW = [0xff5fa8, 0xffd84a, 0x5ff0ff, 0x9dff6a, 0xc48bff, 0xff8a3a];
const GOLD = 0xffcf6a;
const SHELLS = ['peony', 'willow', 'ring', 'crackle'];

const _sm = new Matrix4();
const _sq = new Quaternion();
const _sp = new Vector3();
const _ss = new Vector3();
const _sd = new Vector3();
const _UP = new Vector3(0, 1, 0);
const _sc = new Color();

/**
 * Streaking firework stars: one InstancedMesh of slim double cones stretched along each star's velocity
 * (length grows with speed), additive. Stars droop under gravity, slow in the air, twinkle at the end.
 */
function createStreaks(parent, mat, cap) {
  const geo = new OctahedronGeometry(0.5, 0);
  const mesh = new InstancedMesh(geo, mat, cap);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 13;
  mesh.count = 0;
  mesh.visible = false;
  parent.add(mesh);
  const items = [];
  for (let i = 0; i < cap; i++) items.push({ alive: false });
  let cursor = 0;
  function spawn(o) {
    const idx = cursor;
    cursor = (cursor + 1) % cap;
    const it = items[idx];
    it.alive = true;
    it.x = o.x; it.y = o.y; it.z = o.z; it.vx = o.vx; it.vy = o.vy; it.vz = o.vz;
    it.t = 0; it.life = o.life; it.grav = o.grav ?? 1; it.drag = o.drag ?? 2;
    it.w = o.w ?? 0.009; it.lenK = o.lenK ?? 0.06; it.twinkle = o.twinkle ?? 0; it.ph = Math.random() * 6.28;
    if (idx + 1 > mesh.count) mesh.count = idx + 1;
    mesh.visible = true;
    mesh.setColorAt(idx, _sc.setHex(o.color ?? 0xffffff));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  function update(dt) {
    let hi = -1;
    for (let i = 0; i < cap; i++) {
      const it = items[i];
      if (!it.alive) continue;
      it.t += dt;
      if (it.t >= it.life) {
        it.alive = false;
        mesh.setMatrixAt(i, _sm.makeScale(0, 0, 0));
        continue;
      }
      hi = i;
      const d = Math.exp(-it.drag * dt);
      it.vx *= d; it.vz *= d; it.vy = it.vy * d - it.grav * dt;
      it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      const sp = Math.hypot(it.vx, it.vy, it.vz);
      const k = it.t / it.life;
      let w = it.w * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3 * 0.8);
      if (it.twinkle && k > 0.45 && Math.sin(it.t * 55 + it.ph) < 0.1) w *= 0.15;
      if (sp > 1e-3) _sd.set(it.vx / sp, it.vy / sp, it.vz / sp); else _sd.copy(_UP);
      _sq.setFromUnitVectors(_UP, _sd);
      _ss.set(w, w + sp * it.lenK, w);
      _sp.set(it.x, it.y, it.z);
      mesh.setMatrixAt(i, _sm.compose(_sp, _sq, _ss));
    }
    mesh.count = hi + 1;
    mesh.visible = hi >= 0;
    if (hi >= 0) mesh.instanceMatrix.needsUpdate = true;
  }
  function clear() {
    for (let i = 0; i < cap; i++) { items[i].alive = false; mesh.setMatrixAt(i, _sm.makeScale(0, 0, 0)); }
    mesh.count = 0; mesh.visible = false;
  }
  function dispose() { mesh.removeFromParent(); geo.dispose(); }
  return { mesh, spawn, update, clear, dispose };
}

export function createFortFx({ parent, clip, audio = null }) {
  const geos = [];
  const mats = [];
  const regG = g => { geos.push(g); return g; };
  const regM = m => { mats.push(windowClip(m, clip)); return m; };

  const candy = createPool(parent, regG(new DodecahedronGeometry(0.011, 0)), regM(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), 120);
  const glitter = createPool(parent, regG(new OctahedronGeometry(0.008, 0)), regM(new MeshBasicMaterial({
    color: 0xffffff, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  })), 200);
  const drops = createPool(parent, regG(new SphereGeometry(0.013, 8, 6)), regM(new MeshStandardMaterial({
    color: 0xffffff, roughness: 0.18, metalness: 0.0, emissive: 0x4a1406, emissiveIntensity: 0.5,
  })), 90);
  const sparks = createPool(parent, regG(new OctahedronGeometry(0.011, 0)), regM(new MeshBasicMaterial({
    color: 0xffffff, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  })), 420);
  const heads = createPool(parent, regG(new SphereGeometry(0.018, 8, 6)), regM(new MeshBasicMaterial({
    color: 0xffffff, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  })), 24);
  for (const p of [candy, glitter, drops, sparks, heads]) p.mesh.renderOrder = 13;
  const stars = createStreaks(parent, regM(new MeshBasicMaterial({
    color: 0xffffff, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  })), 900);

  const rnd = (a, b) => a + Math.random() * (b - a);

  function konpeito(x, y, z) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 6.28; const sp = rnd(0.5, 1.6);
      candy.spawn({
        x, y: y + 0.04, z, vx: Math.cos(a) * sp, vy: rnd(1.3, 2.6), vz: Math.sin(a) * sp * 0.7 + 0.25,
        sx: rnd(0.8, 1.3), sy: rnd(0.8, 1.3), sz: rnd(0.8, 1.3), spin: 12, life: rnd(1.6, 2.4),
        grav: 6.5, drag: 0.5, bounce: 0.45, color: CANDY[i % CANDY.length],
      });
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.28; const sp = rnd(0.4, 1.4);
      glitter.spawn({
        x, y: y + 0.06, z, vx: Math.cos(a) * sp, vy: rnd(0.4, 1.8), vz: Math.sin(a) * sp,
        sx: 1, sy: 1, sz: 1, spin: 20, life: rnd(0.5, 0.9), grav: 1.5, drag: 2.2, color: i % 3 ? 0xfff2b0 : 0xffffff,
      });
    }
  }

  function jellyPop(x, y, z, r = 0.15) {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.28; const up = Math.random();
      const sp = rnd(1.0, 2.6);
      drops.spawn({
        x: x + Math.cos(a) * r * 0.3, y: y + up * r * 0.4, z: z + Math.sin(a) * r * 0.3,
        vx: Math.cos(a) * sp, vy: rnd(0.8, 2.6), vz: Math.sin(a) * sp * 0.8 + 0.3,
        sx: rnd(0.6, 1.5), sy: rnd(0.6, 1.5), sz: rnd(0.6, 1.5), spin: 4, life: rnd(1.2, 1.9),
        grav: 7.5, drag: 0.6, bounce: 0.25, color: i % 4 === 0 ? 0xffd27a : (i % 2 ? 0xff7a4a : 0xff9a5c),
      });
    }
  }

  function lanternShatter(x, y, z) {
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * 6.28; const sp = rnd(0.6, 2.2);
      sparks.spawn({
        x, y, z, vx: Math.cos(a) * sp, vy: rnd(0.5, 2.4), vz: Math.sin(a) * sp,
        sx: 0.8, sy: 0.8, sz: 0.8, spin: 16, life: rnd(0.6, 1.2), grav: 4.5, drag: 1.4,
        color: i % 3 ? 0xffb340 : 0xfff0a0,
      });
    }
  }

  // ---- fireworks ----
  const rockets = [];
  const fountains = [];
  const _p = new Vector3();
  const _prev = new Vector3();

  /** the box catches: a short upward fountain of gold sparks (the fuse), before the shells go */
  function fizz(x, y, z) {
    fountains.push({ x, y, z, t: 0, dur: 0.55 });
  }

  function launchFireworks(from, eye, PW, PH) {
    const n = FIREWORK.rockets[0] + Math.floor(Math.random() * (FIREWORK.rockets[1] - FIREWORK.rockets[0] + 1));
    const bursts = fireworkBurstPoints(eye, n, Math.random, PW);
    const first = Math.floor(Math.random() * SHELLS.length);
    for (let i = 0; i < n; i++) {
      const p2 = bursts[i];
      // cross the wall plane inside the window (inner 60%), on the side the rocket is heading
      const w = new Vector3(
        Math.max(-PW * 0.3, Math.min(PW * 0.3, p2.x * 0.3 + rnd(-0.05, 0.05))),
        Math.max(-PH * 0.3, Math.min(PH * 0.3, (from.y + p2.y) * 0.5 + rnd(-0.03, 0.06))),
        0,
      );
      const p0 = new Vector3(from.x + rnd(-0.03, 0.03), from.y + 0.06, from.z);
      const P2 = new Vector3(p2.x, p2.y, p2.z);
      // quadratic Bezier through w at t = 0.5: c = 2w - (p0 + p2) / 2, lifted so shells climb first
      const c = w.clone().multiplyScalar(2).sub(p0.clone().add(P2).multiplyScalar(0.5));
      c.y += 0.12;
      rockets.push({
        p0, c, p2: P2, t: -0.45 - i * rnd(0.32, 0.5), dur: rnd(1.0, 1.25), wob: rnd(0, 6.28),
        shell: SHELLS[(first + i) % SHELLS.length],
        color: FW[(i * 2 + Math.floor(Math.random() * FW.length)) % FW.length], launched: false,
      });
    }
  }

  function bezier(r, t, out) {
    const u = 1 - t;
    return out.set(
      u * u * r.p0.x + 2 * u * t * r.c.x + t * t * r.p2.x,
      u * u * r.p0.y + 2 * u * t * r.c.y + t * t * r.p2.y,
      u * u * r.p0.z + 2 * u * t * r.c.z + t * t * r.p2.z,
    );
  }

  /** one shell: stars fly out to about FIREWORK.burstRadius (speed ~ radius x drag), droop and fade */
  function burst(p, color, shell) {
    const R = FIREWORK.burstRadius;
    const c2 = FW[(FW.indexOf(color) + 3) % FW.length];
    // a quick soft flash at the heart of the shell
    heads.spawn({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, sx: 7, sy: 7, sz: 7, spin: 0, life: 0.1, grav: 0, drag: 0, color: 0xfff4d8 });
    if (shell === 'willow') {
      for (let i = 0; i < 60; i++) {
        const u = Math.random() * 2 - 1; const a = Math.random() * 6.28; const s = Math.sqrt(1 - u * u);
        const sp = R * 1.5 * rnd(0.8, 1.1);
        stars.spawn({ x: p.x, y: p.y, z: p.z, vx: s * Math.cos(a) * sp, vy: u * sp + 0.25, vz: s * Math.sin(a) * sp,
          life: rnd(2.0, 2.6), grav: 0.55, drag: 1.5, w: 0.008, lenK: 0.42, color: GOLD });
      }
    } else if (shell === 'ring') {
      // a ring of stars in a tilted plane, with a few glitter stars inside
      const tilt = rnd(-0.7, 0.7); const yaw = rnd(0, 6.28);
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * 6.28;
        let x = Math.cos(a); let y = Math.sin(a) * Math.cos(tilt); let z = Math.sin(a) * Math.sin(tilt);
        const cx = Math.cos(yaw); const sx = Math.sin(yaw);
        [x, z] = [x * cx - z * sx, x * sx + z * cx];
        const sp = R * 2.4;
        stars.spawn({ x: p.x, y: p.y, z: p.z, vx: x * sp, vy: y * sp + 0.1, vz: z * sp,
          life: rnd(1.3, 1.6), grav: 0.5, drag: 2.4, w: 0.011, lenK: 0.07, twinkle: 1, color: i % 2 ? color : 0xffffff });
      }
      for (let i = 0; i < 14; i++) {
        const u = Math.random() * 2 - 1; const a = Math.random() * 6.28; const s = Math.sqrt(1 - u * u);
        stars.spawn({ x: p.x, y: p.y, z: p.z, vx: s * Math.cos(a) * 0.5, vy: u * 0.5, vz: s * Math.sin(a) * 0.5,
          life: rnd(0.8, 1.1), grav: 0.4, drag: 2.0, w: 0.008, lenK: 0.04, twinkle: 1, color: c2 });
      }
    } else {
      // peony (two colours, a white core) or a crackling gold-and-white chrysanthemum
      const crackle = shell === 'crackle';
      const n = crackle ? 66 : 76;
      for (let i = 0; i < n; i++) {
        const u = Math.random() * 2 - 1; const a = Math.random() * 6.28; const s = Math.sqrt(1 - u * u);
        const sp = R * 2.3 * rnd(0.88, 1.1);
        const col = crackle ? (i % 3 ? 0xfff1c0 : GOLD) : (i % 6 === 0 ? 0xffffff : (i % 2 ? color : c2));
        stars.spawn({ x: p.x, y: p.y, z: p.z, vx: s * Math.cos(a) * sp, vy: u * sp + 0.15, vz: s * Math.sin(a) * sp,
          life: rnd(1.25, 1.7), grav: 0.75, drag: 2.3, w: crackle ? 0.008 : 0.011, lenK: crackle ? 0.11 : 0.07,
          twinkle: crackle ? 1 : (i % 3 === 0 ? 1 : 0), color: col });
      }
    }
    audio?.playFireworkBurst?.(p, shell);
  }

  function update(dt, deckY, roomFloorY, voidY) {
    for (let i = fountains.length - 1; i >= 0; i--) {
      const f = fountains[i];
      f.t += dt;
      for (let s = 0; s < 3; s++) {
        const a = Math.random() * 6.28; const sp = rnd(0.15, 0.45);
        stars.spawn({ x: f.x, y: f.y, z: f.z, vx: Math.cos(a) * sp, vy: rnd(1.1, 1.9), vz: Math.sin(a) * sp,
          life: rnd(0.35, 0.6), grav: 4.5, drag: 1.2, w: 0.006, lenK: 0.03, color: s ? GOLD : 0xffffff });
      }
      if (f.t >= f.dur) fountains.splice(i, 1);
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt;
      if (r.t < 0) continue;
      if (!r.launched) { r.launched = true; audio?.playFireworkLaunch?.(r.p0); bezier(r, 0, _prev); }
      const k = Math.min(1, r.t / r.dur);
      const e = Math.pow(k, 1.35); // accelerates off the box, eases as it climbs
      bezier(r, e, _p);
      // a little wobble as it climbs, like a real shell
      _p.x += Math.sin(r.t * 17 + r.wob) * 0.006 * (1 - k);
      heads.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: 0, vy: 0, vz: 0, sx: 1.1, sy: 1.1, sz: 1.1, spin: 0, life: 0.05, grav: 0, drag: 0, color: 0xfff6d0 });
      // glittering gold tail: falls back from the shell and twinkles out
      const vx = (_p.x - _prev.x) / Math.max(dt, 1e-3); const vy = (_p.y - _prev.y) / Math.max(dt, 1e-3); const vz = (_p.z - _prev.z) / Math.max(dt, 1e-3);
      for (let s = 0; s < 3; s++) {
        stars.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: -vx * 0.08 + rnd(-0.12, 0.12), vy: -vy * 0.08 + rnd(-0.2, 0.05), vz: -vz * 0.08 + rnd(-0.12, 0.12),
          life: rnd(0.3, 0.6), grav: 0.9, drag: 2.5, w: 0.006, lenK: 0.05, twinkle: 1, color: s ? GOLD : 0xfff0c8 });
      }
      _prev.copy(_p);
      if (k >= 1) { burst(_p, r.color, r.shell); rockets.splice(i, 1); }
    }
    stars.update(dt);
    candy.update(dt, deckY, roomFloorY, voidY);
    glitter.update(dt, deckY, roomFloorY, voidY);
    drops.update(dt, deckY, roomFloorY, voidY);
    sparks.update(dt, deckY, roomFloorY, voidY);
    heads.update(dt, deckY, roomFloorY, voidY);
  }

  function clear() { rockets.length = 0; fountains.length = 0; stars.clear(); }

  function dispose() {
    rockets.length = 0;
    fountains.length = 0;
    stars.dispose();
    for (const p of [candy, glitter, drops, sparks, heads]) p.mesh.removeFromParent();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  }

  return { konpeito, jellyPop, lanternShatter, launchFireworks, fizz, update, clear, dispose, get rocketsInFlight() { return rockets.length; }, materials: mats };
}

