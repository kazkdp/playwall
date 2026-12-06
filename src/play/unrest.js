// Glass shards (0.17 round 2): a world bursting out throws glass shards
// into the room; they tumble, fall and melt away. One instanced mesh for
// every shard: one draw call. Wall coordinates (z = 0 on the glass, +z into
// the room). (0.22: the cracks and the faces knocking behind the glass were
// removed, Kas: old stuff we no longer need.)
// Custom on purpose: the SDK has no glass effects.
import {
  Group, InstancedMesh, BufferGeometry, BufferAttribute, MeshStandardMaterial,
  Color, Vector3, Quaternion, Euler, Matrix4, DoubleSide,
} from '@iwsdk/core';
import { sfx, rand } from '../games/kit.js';

const SHARDS = 64;
export function createUnrest(parent) {
  const group = new Group(); parent.add(group);
  // Glass shards: a pool of flat splinters (one draw call), shiny in the
  // SDK's room lighting, a little tinted by the world they came from.
  const sg = new BufferGeometry();
  sg.setAttribute('position', new BufferAttribute(new Float32Array([0, .6, 0, -.45, -.4, 0, .5, -.5, 0, 0, .6, 0, .5, -.5, 0, .1, -.05, .12]), 3));
  sg.computeVertexNormals();
  const shardMesh = new InstancedMesh(sg, new MeshStandardMaterial({ color: 0xffffff, roughness: .08, metalness: .2, transparent: true, opacity: .62, side: DoubleSide, depthWrite: false }), SHARDS);
  shardMesh.count = 0; shardMesh.frustumCulled = false; shardMesh.renderOrder = 9; group.add(shardMesh);
  const shards = [], sm = new Matrix4(), sq = new Quaternion(), se = new Euler(), sv = new Vector3(), ss = new Vector3(), sc = new Color();
  for (let i = 0; i < SHARDS; i++) shardMesh.setColorAt(i, sc.set(0xffffff));
  const api = {
    group,
    // Glass shards burst out of the glass at (x, y) into the room.
    shatter(x, y, color, { n = 10, power = 1, r = .02 } = {}) {
      for (let k = 0; k < n && shards.length < SHARDS; k++) {
        const a = Math.random() * Math.PI * 2, out = rand(.15, .5) * power;
        shards.push({
          p: new Vector3(x + Math.cos(a) * r * Math.random(), y + Math.sin(a) * r * Math.random(), .004),
          v: new Vector3(Math.cos(a) * out, Math.sin(a) * out + rand(0, .2) * power, rand(.5, 1.3) * power),
          rot: new Euler(rand(0, 6), rand(0, 6), rand(0, 6)), w: new Vector3(rand(-14, 14), rand(-14, 14), rand(-14, 14)),
          size: rand(.006, .016) * (power > 1 ? 1.2 : 1), stretch: rand(.6, 1.6), t: 0, life: rand(.9, 1.5),
          color: new Color(0xeafaff).lerp(new Color(color), rand(.1, .35)),
        });
      }
      sfx.noise({ type: 'highpass', f: 5000, f2: 9000, d: .1 + .05 * power, peak: .03 + .015 * power });
      for (let k = 0; k < 3; k++) sfx.tone({ type: 'sine', at: k * .04 + Math.random() * .03, f: rand(2600, 4200), d: .06, peak: .012 });
    },
    get shards() { return shards.length; },
    update(dt) {
      // shards: fly, tumble, fall, melt away over the last 40% of their life
      for (let i = shards.length - 1; i >= 0; i--) {
        const S = shards[i]; S.t += dt;
        if (S.t >= S.life) { shards.splice(i, 1); continue; }
        S.v.y -= 2.4 * dt; S.v.multiplyScalar(Math.exp(-.6 * dt)); S.p.addScaledVector(S.v, dt);
        S.rot.x += S.w.x * dt; S.rot.y += S.w.y * dt; S.rot.z += S.w.z * dt;
      }
      shards.forEach((S, i) => {
        const melt = Math.min(1, (S.life - S.t) / (S.life * .4)), k = S.size * melt;
        sm.compose(S.p, sq.setFromEuler(S.rot), ss.set(k, k * S.stretch, k));
        shardMesh.setMatrixAt(i, sm); shardMesh.setColorAt(i, S.color);
      });
      shardMesh.count = shards.length;
      if (shards.length) { shardMesh.instanceMatrix.needsUpdate = true; shardMesh.instanceColor.needsUpdate = true; }
    },
    clear() { shards.length = 0; shardMesh.count = 0; },
  };
  return api;
}
