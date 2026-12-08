// Sand Carve: pooled sparkles (instead of the shared kit's createFx, which makes a mesh and a
// material per particle). Three instanced draws, whatever is going on: stars, dots and rings.
// Same calls as createFx (burst, confetti, ripple, update), no allocations after start-up.
// Additive, so a particle fades by darkening its colour.
import { InstancedMesh, PlaneGeometry, MeshBasicMaterial, AdditiveBlending, Object3D, Color } from '@iwsdk/core';
import { textures, RAINBOW } from '../kit.js';

const POOL = { star: 160, dot: 200, ring: 16 };

export function createSparkles(parent) {
  const geo = new PlaneGeometry(1, 1);
  const pools = {};
  for (const kind of Object.keys(POOL)) {
    const n = POOL[kind];
    const mat = new MeshBasicMaterial({ map: textures()[kind], transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const mesh = new InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    mesh.count = 0;
    parent.add(mesh);
    const parts = Array.from({ length: n }, () => ({
      on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 0.01, grav: 0.6, drag: 2, spin: 0, rot: 0,
      color: new Color(), ring: kind === 'ring',
    }));
    pools[kind] = { mesh, mat, parts, head: 0 };
  }
  const dummy = new Object3D();
  const tc = new Color();

  function take(kind) {
    const p = pools[kind] ?? pools.dot;
    const q = p.parts[p.head];
    p.head = (p.head + 1) % p.parts.length;
    return q;
  }

  const api = {
    burst(pos, o = {}) {
      const n = o.n ?? 12, sp = o.speed ?? 0.35, cols = o.colors || [o.color ?? 0xffffff];
      const kind = o.tex === 'star' ? 'star' : 'dot';
      for (let i = 0; i < n; i++) {
        const q = take(kind);
        const a = Math.random() * Math.PI * 2, r = sp * (0.4 + Math.random() * 0.6);
        q.on = true; q.t = 0;
        q.x = pos.x; q.y = pos.y; q.z = pos.z;
        q.vx = Math.cos(a) * r; q.vy = Math.sin(a) * r + (o.up ?? 0) * sp; q.vz = Math.random() * r * 0.6;
        q.life = (o.life ?? 0.7) * (0.75 + Math.random() * 0.5);
        q.grav = o.grav ?? 0.6; q.drag = o.drag ?? 2; q.spin = o.spin ?? 0; q.rot = Math.random() * 6;
        q.size = (o.size ?? 0.014) * (0.7 + Math.random() * 0.6);
        q.color.setHex(cols[i % cols.length]);
      }
    },
    confetti(pos, n = 36) {
      api.burst(pos, { n, colors: RAINBOW, tex: 'dot', speed: 0.9, up: 0.9, grav: 1.6, drag: 1.2, life: 1.8, size: 0.016, spin: 6 });
      api.burst(pos, { n: Math.round(n / 2), colors: RAINBOW, tex: 'star', speed: 0.7, up: 0.8, grav: 1.4, drag: 1.2, life: 1.6, size: 0.015, spin: 4 });
    },
    ripple(x, y, color = 0xffffff, size = 0.1, z = 0.004) {
      const q = take('ring');
      q.on = true; q.t = 0; q.x = x; q.y = y; q.z = z; q.vx = q.vy = q.vz = 0;
      q.life = 0.5; q.size = size; q.grav = 0; q.drag = 0; q.spin = 0; q.rot = 0;
      q.color.setHex(color);
    },
    update(dt) {
      for (const kind in pools) {
        const p = pools[kind];
        let k = 0;
        for (const q of p.parts) {
          if (!q.on) continue;
          q.t += dt;
          if (q.t >= q.life) { q.on = false; continue; }
          const life = q.t / q.life;
          if (q.ring) {
            dummy.position.set(q.x, q.y, q.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(q.size * (0.3 + life * 1.2));
            tc.copy(q.color).multiplyScalar(0.9 * (1 - life));
          } else {
            const drag = Math.exp(-q.drag * dt);
            q.vx *= drag; q.vy *= drag; q.vz *= drag;
            q.vy -= q.grav * dt;
            q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
            q.rot += q.spin * dt;
            dummy.position.set(q.x, q.y, q.z);
            dummy.rotation.set(0, 0, q.rot);
            dummy.scale.setScalar(q.size * (1 - 0.6 * life));
            tc.copy(q.color).multiplyScalar(1 - life * life);
          }
          dummy.updateMatrix();
          p.mesh.setMatrixAt(k, dummy.matrix);
          p.mesh.setColorAt(k, tc);
          k++;
        }
        p.mesh.count = k;
        if (k) {
          p.mesh.instanceMatrix.needsUpdate = true;
          if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
        }
      }
    },
    get active() { let n = 0; for (const kind in pools) n += pools[kind].mesh.count; return n; },
    dispose() {
      for (const kind in pools) { const p = pools[kind]; p.mesh.removeFromParent(); p.mat.dispose(); p.mesh.dispose(); }
      geo.dispose();
    },
  };
  return api;
}
