// Slingshot Smash fort payoffs, all purely visual (no physics bodies), from pre-allocated InstancedMesh
// pools (createPool from vfx.js: simple gravity, drag, deck / room-floor bounce):
//   - konpeito: a collected gem star bursts into glowing star candy and sparkles
//   - jelly droplets when a swollen Jelly Cube pops
//   - golden sparks when a lantern shatters
//   - firework rockets: launched from a Firework Box, they streak out through the open window and burst
//     into colourful sparks in the player's real room, outside the player's personal-space bubble.
// windowClip(): particles behind the wall only show through the window (as seen from the eye), so
// debris that tumbles out of view never floats in the room around the wall; in front of the wall
// (the room) everything shows.
import {
  DodecahedronGeometry, SphereGeometry, OctahedronGeometry, MeshBasicMaterial, MeshStandardMaterial,
  AdditiveBlending, Matrix4, Vector2, Vector3,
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

  // ---- firework rockets ----
  const rockets = [];
  const _p = new Vector3();
  function launchFireworks(from, eye, PW, PH) {
    const n = FIREWORK.rockets[0] + Math.floor(Math.random() * (FIREWORK.rockets[1] - FIREWORK.rockets[0] + 1));
    const bursts = fireworkBurstPoints(eye, n, Math.random, PW);
    for (let i = 0; i < n; i++) {
      const p2 = bursts[i];
      // cross the wall plane inside the window (inner 60%), on the side the rocket is heading
      const w = new Vector3(
        Math.max(-PW * 0.3, Math.min(PW * 0.3, p2.x * 0.3 + rnd(-0.05, 0.05))),
        Math.max(-PH * 0.3, Math.min(PH * 0.3, (from.y + p2.y) * 0.5 + rnd(-0.03, 0.06))),
        0,
      );
      const p0 = new Vector3(from.x + rnd(-0.04, 0.04), from.y + 0.08, from.z);
      const P2 = new Vector3(p2.x, p2.y, p2.z);
      // quadratic Bezier through w at t = 0.5: c = 2w - (p0 + p2) / 2
      const c = w.clone().multiplyScalar(2).sub(p0.clone().add(P2).multiplyScalar(0.5));
      rockets.push({
        p0, c, p2: P2, t: -i * rnd(0.08, 0.16), dur: rnd(0.85, 1.15),
        color: FW[(i + Math.floor(Math.random() * FW.length)) % FW.length], launched: false,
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

  function burst(p, color) {
    const c2 = FW[(FW.indexOf(color) + 2) % FW.length];
    for (let i = 0; i < 64; i++) {
      // a sphere of sparks: uniform directions
      const u = Math.random() * 2 - 1; const a = Math.random() * 6.28; const s = Math.sqrt(1 - u * u);
      const sp = rnd(1.0, 1.5) * (FIREWORK.burstRadius / 0.34);
      sparks.spawn({
        x: p.x, y: p.y, z: p.z, vx: s * Math.cos(a) * sp, vy: u * sp + 0.2, vz: s * Math.sin(a) * sp,
        sx: 0.9, sy: 0.9, sz: 0.9, spin: 10, life: rnd(1.0, 1.5), grav: 1.1, drag: 2.0,
        color: i % 5 === 0 ? 0xffffff : (i % 2 ? color : c2),
      });
    }
    audio?.playFireworkBurst?.(p);
  }

  function update(dt, deckY, roomFloorY, voidY) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt;
      if (r.t < 0) continue;
      if (!r.launched) { r.launched = true; audio?.playFireworkLaunch?.(r.p0); }
      const k = Math.min(1, r.t / r.dur);
      const e = Math.pow(k, 1.25); // accelerates off the box
      bezier(r, e, _p);
      heads.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: 0, vy: 0, vz: 0, sx: 1, sy: 1, sz: 1, spin: 0, life: 0.05, grav: 0, drag: 0, color: 0xfff6d0 });
      for (let s = 0; s < 2; s++) {
        sparks.spawn({
          x: _p.x, y: _p.y, z: _p.z, vx: rnd(-0.2, 0.2), vy: rnd(-0.3, 0.1), vz: rnd(-0.2, 0.2),
          sx: 0.55, sy: 0.55, sz: 0.55, spin: 8, life: rnd(0.25, 0.45), grav: 1.5, drag: 2.5,
          color: s ? 0xffc35a : r.color,
        });
      }
      if (k >= 1) { burst(_p, r.color); rockets.splice(i, 1); }
    }
    candy.update(dt, deckY, roomFloorY, voidY);
    glitter.update(dt, deckY, roomFloorY, voidY);
    drops.update(dt, deckY, roomFloorY, voidY);
    sparks.update(dt, deckY, roomFloorY, voidY);
    heads.update(dt, deckY, roomFloorY, voidY);
  }

  function clear() { rockets.length = 0; }

  function dispose() {
    rockets.length = 0;
    for (const p of [candy, glitter, drops, sparks, heads]) p.mesh.removeFromParent();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  }

  return { konpeito, jellyPop, lanternShatter, launchFireworks, update, clear, dispose, get rocketsInFlight() { return rockets.length; }, materials: mats };
}

