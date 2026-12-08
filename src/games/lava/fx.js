// Floor is Lava: effects in the room, each one instanced pool made once:
// sparks (geysers, frost bursts, fireworks, popped bubbles), lava bubbles to
// slap, and the soft safety ring on the floor under the player.
import {
  Mesh, InstancedMesh, OctahedronGeometry, SphereGeometry, RingGeometry, MeshBasicMaterial, MeshStandardMaterial,
  AdditiveBlending, DoubleSide, Matrix4, Vector3, Quaternion, Color,
} from '@iwsdk/core';

const SPARKS = 420, BUBBLES = 6;

export function createFx(parent) {
  // ---- sparks ----
  const sGeo = new OctahedronGeometry(1, 0);
  const sMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const sparks = new InstancedMesh(sGeo, sMat, SPARKS); sparks.frustumCulled = false; sparks.renderOrder = 6; parent.add(sparks);
  const S = new Float32Array(SPARKS * 10); // x y z vx vy vz life max size grav
  let sNext = 0;
  const _c = new Color(), _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3();
  for (let i = 0; i < SPARKS; i++) { sparks.setColorAt(i, _c.set(0xffffff)); sparks.setMatrixAt(i, _m.makeScale(0, 0, 0)); }
  function spark(x, y, z, vx, vy, vz, color, size, life, grav) {
    const i = sNext, o = i * 10; sNext = (sNext + 1) % SPARKS;
    S[o] = x; S[o + 1] = y; S[o + 2] = z; S[o + 3] = vx; S[o + 4] = vy; S[o + 5] = vz; S[o + 6] = life; S[o + 7] = life; S[o + 8] = size; S[o + 9] = grav;
    sparks.setColorAt(i, _c.set(color));
  }
  // a burst: n sparks from p, speed sp, upward bias up
  function burst(x, y, z, n, colors, sp = 1, size = 0.014, life = 0.8, up = 0.5, grav = 3) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = sp * (0.4 + Math.random() * 0.6);
      const col = Array.isArray(colors) ? colors[k % colors.length] : colors;
      spark(x, y, z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v * 0.7 + up * sp, Math.sin(b) * Math.sin(a) * v, col, size * (0.6 + Math.random() * 0.8), life * (0.7 + Math.random() * 0.6), grav);
    }
  }
  // a geyser: a column of sparks shooting up from the floor point
  function geyser(x, y, z, n = 60, colors = [0xffd24a, 0xff7a1a, 0xff3a10]) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, r = Math.random() * 0.12;
      spark(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * 0.4 * Math.random(), 2.2 + Math.random() * 2.2, Math.sin(a) * 0.4 * Math.random(), colors[k % colors.length], 0.012 + Math.random() * 0.014, 0.8 + Math.random() * 0.5, 4.5);
    }
  }
  // a firework shell bursting at p
  function firework(x, y, z, color) {
    burst(x, y, z, 46, [color, 0xffffff, color], 1.5, 0.012, 1.3, 0.1, 1.2);
  }

  // ---- lava bubbles ----
  const bGeo = new SphereGeometry(1, 24, 16);
  const bMat = new MeshStandardMaterial({ color: 0xff5a10, emissive: 0xff4a00, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.92 });
  const bubbles = new InstancedMesh(bGeo, bMat, BUBBLES); bubbles.frustumCulled = false; bubbles.count = 0; parent.add(bubbles);

  // ---- safety ring under the player ----
  const rGeo = new RingGeometry(0.19, 0.24, 40); rGeo.rotateX(-Math.PI / 2);
  const rMat = new MeshBasicMaterial({ color: 0x9fffc0, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const ring = new Mesh(rGeo, rMat); ring.renderOrder = 5; parent.add(ring);

  return {
    spark, burst, geyser, firework,
    // the floor ring: x, z (floor group coords), state 'stone'|'ground'|'warn'|'leap'|'shield'
    ring(x, z, y, state, t) {
      ring.position.set(x, y + 0.006, z);
      const c = state === 'warn' ? 0xff7a1a : state === 'leap' ? 0x7fe8ff : state === 'shield' ? 0xffb347 : 0x9fffc0;
      rMat.color.set(c);
      rMat.opacity = state === 'warn' ? 0.6 + 0.3 * Math.sin(t * 25) : state === 'shield' ? 0.45 + 0.3 * Math.sin(t * 12) : 0.3;
      ring.scale.setScalar(state === 'leap' ? 1.15 : 1);
    },
    // bubbles: list of {x, y, z, r, on}
    bubbles(list, t) {
      let n = 0;
      for (const b of list) {
        if (!b.on) continue;
        _p.set(b.x, b.y, b.z); const w = 1 + 0.05 * Math.sin(t * 7 + b.seed);
        _s.set(b.r * w, b.r / w, b.r * w); bubbles.setMatrixAt(n++, _m.compose(_p, _q, _s));
      }
      bubbles.count = n; bubbles.instanceMatrix.needsUpdate = true;
    },
    update(dt) {
      for (let i = 0; i < SPARKS; i++) {
        const o = i * 10;
        if (S[o + 6] <= 0) continue;
        S[o + 6] -= dt;
        if (S[o + 6] <= 0) { sparks.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
        S[o + 4] -= S[o + 9] * dt;
        const drag = Math.exp(-1.2 * dt); S[o + 3] *= drag; S[o + 5] *= drag;
        S[o] += S[o + 3] * dt; S[o + 1] += S[o + 4] * dt; S[o + 2] += S[o + 5] * dt;
        const k = S[o + 6] / S[o + 7];
        _p.set(S[o], S[o + 1], S[o + 2]); _s.setScalar(S[o + 8] * Math.min(1, k * 2.2));
        sparks.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
      sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor.needsUpdate = true;
    },
    live() { let n = 0; for (let i = 0; i < SPARKS; i++) if (S[i * 10 + 6] > 0) n++; return n; },
    dispose() {
      for (const m of [sparks, bubbles]) { m.removeFromParent(); m.dispose(); }
      ring.removeFromParent();
      for (const d of [sGeo, sMat, bGeo, bMat, rGeo, rMat]) d.dispose();
    },
  };
}
