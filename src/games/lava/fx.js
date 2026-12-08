// Floor is Lava: effects in the room, each one pool made once:
//   sparks (geysers, bursts, fireworks),
//   ripple rings (where you step off a stone into the pit) and
//   a soft warm-red glow round the edge of your view when you lose a heart
//   (it never moves the camera).
// All light is added with addBlend (colour only, framebuffer alpha left
// alone), so nothing blanks out the passthrough room on Quest.
import {
  Mesh, InstancedMesh, OctahedronGeometry, RingGeometry, PlaneGeometry, MeshBasicMaterial, ShaderMaterial, DoubleSide,
  Matrix4, Vector3, Quaternion, Color,
} from '@iwsdk/core';
import { addBlend } from './worlds/common.js';

const SPARKS = 420, SHOCKS = 6;

export function createFx(parent) {
  const disp = [];
  const keep = (...xs) => { disp.push(...xs); return xs[0]; };
  const _c = new Color(), _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _x = new Vector3(1, 0, 0);

  // ---- sparks ----
  const sGeo = keep(new OctahedronGeometry(1, 0));
  const sMat = keep(addBlend(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
  const sparks = new InstancedMesh(sGeo, sMat, SPARKS); sparks.frustumCulled = false; sparks.renderOrder = 6; parent.add(sparks);
  const S = new Float32Array(SPARKS * 10); // x y z vx vy vz life max size grav
  let sNext = 0, sLive = 0;
  for (let i = 0; i < SPARKS; i++) { sparks.setColorAt(i, _c.set(0xffffff)); sparks.setMatrixAt(i, _m.makeScale(0, 0, 0)); }
  function spark(x, y, z, vx, vy, vz, color, size, life, grav) {
    const i = sNext, o = i * 10; sNext = (sNext + 1) % SPARKS;
    S[o] = x; S[o + 1] = y; S[o + 2] = z; S[o + 3] = vx; S[o + 4] = vy; S[o + 5] = vz; S[o + 6] = life; S[o + 7] = life; S[o + 8] = size; S[o + 9] = grav;
    sparks.setColorAt(i, _c.set(color));
    sLive = 1;
  }
  function burst(x, y, z, n, colors, sp = 1, size = 0.014, life = 0.8, up = 0.5, grav = 3) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = sp * (0.4 + Math.random() * 0.6);
      spark(x, y, z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v * 0.7 + up * sp, Math.sin(b) * Math.sin(a) * v, colors[k % colors.length], size * (0.6 + Math.random() * 0.8), life * (0.7 + Math.random() * 0.6), grav);
    }
  }
  // a geyser: a column shooting up from the floor point, well past knee height
  function geyser(x, y, z, n, colors) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, r = Math.random() * 0.14;
      spark(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * 0.45 * Math.random(), 2.6 + Math.random() * 2.2, Math.sin(a) * 0.45 * Math.random(), colors[k % colors.length], 0.014 + Math.random() * 0.016, 0.8 + Math.random() * 0.5, 4.5);
    }
  }
  function firework(x, y, z, color) { burst(x, y, z, 46, [color, 0xffffff, color], 1.5, 0.012, 1.3, 0.1, 1.2); }

  // ---- ripple rings, flat on the floor ----
  const rGeo = keep(new RingGeometry(0.86, 1, 48));
  const rMat = keep(addBlend(new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, toneMapped: false })));
  const shocks = new InstancedMesh(rGeo, rMat, SHOCKS); shocks.frustumCulled = false; shocks.renderOrder = 6; parent.add(shocks);
  const R = [];
  for (let i = 0; i < SHOCKS; i++) { R.push({ on: false, x: 0, y: 0, z: 0, r0: 0, r1: 0, t: 0, life: 1, col: new Color() }); shocks.setColorAt(i, _c.set(0xffffff)); }
  let rNext = 0;
  function shock(x, y, z, color, r0, r1, life) {
    const r = R[rNext]; rNext = (rNext + 1) % SHOCKS;
    r.on = true; r.x = x; r.y = y; r.z = z; r.r0 = r0; r.r1 = r1; r.life = life; r.t = 0; r.col.set(color);
  }

  // ---- the warm-red edge glow, a little card just in front of the eyes ----
  const vMat = keep(addBlend(new ShaderMaterial({
    depthTest: false,
    uniforms: { uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uA; varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * vec2(1.0, 1.15));
        gl_FragColor = vec4(vec3(1.0, 0.28, 0.12) * smoothstep(0.22, 0.5, d) * uA, 0.0);
      }`,
  })));
  const vignette = new Mesh(keep(new PlaneGeometry(0.62, 0.52)), vMat); vignette.visible = false; vignette.renderOrder = 999; vignette.frustumCulled = false; parent.add(vignette);
  let vigT = 9;

  return {
    spark, burst, geyser, firework, shock,
    hurt() { vigT = 0; },
    // eye: position, q: head orientation (both in this group's frame)
    update(dt, eye, q) {
      vigT += dt;
      const va = vigT < 1.1 ? Math.sin(Math.min(1, vigT / 0.12) * Math.PI / 2) * (1 - Math.max(0, vigT - 0.12) / 0.98) : 0;
      vignette.visible = va > 0.01;
      if (vignette.visible) {
        vMat.uniforms.uA.value = va * 0.8;
        vignette.position.set(0, 0, -0.2).applyQuaternion(q).add(eye); vignette.quaternion.copy(q);
      }
      if (sLive) {
        let alive = 0;
        for (let i = 0; i < SPARKS; i++) {
          const o = i * 10;
          if (S[o + 6] <= 0) continue;
          S[o + 6] -= dt;
          if (S[o + 6] <= 0) { sparks.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
          alive++;
          S[o + 4] -= S[o + 9] * dt;
          const drag = Math.exp(-1.2 * dt); S[o + 3] *= drag; S[o + 5] *= drag;
          S[o] += S[o + 3] * dt; S[o + 1] += S[o + 4] * dt; S[o + 2] += S[o + 5] * dt;
          const k = S[o + 6] / S[o + 7];
          _p.set(S[o], S[o + 1], S[o + 2]); _q.identity(); _s.setScalar(S[o + 8] * Math.min(1, k * 2.2));
          sparks.setMatrixAt(i, _m.compose(_p, _q, _s));
        }
        sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor.needsUpdate = true;
        sLive = alive;
      }
      sparks.visible = sLive > 0;
      let n = 0;
      for (let i = 0; i < SHOCKS; i++) {
        const r = R[i];
        if (!r.on) continue;
        r.t += dt;
        const k = r.t / r.life;
        if (k >= 1) { r.on = false; continue; }
        const rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 2.2));
        _p.set(r.x, r.y, r.z); _q.setFromAxisAngle(_x, -Math.PI / 2); _s.set(rad, rad, 1);
        shocks.setMatrixAt(n, _m.compose(_p, _q, _s));
        shocks.setColorAt(n, _c.copy(r.col).multiplyScalar((1 - k) * 0.9)); n++;
      }
      shocks.count = n; shocks.visible = n > 0;
      if (n) { shocks.instanceMatrix.needsUpdate = true; shocks.instanceColor.needsUpdate = true; }
    },
    live() { let n = 0; for (let i = 0; i < SPARKS; i++) if (S[i * 10 + 6] > 0) n++; return n; },
    dispose() {
      for (const m of [sparks, shocks]) { m.removeFromParent(); m.dispose(); }
      vignette.removeFromParent();
      for (const d of disp) d.dispose();
    },
  };
}
