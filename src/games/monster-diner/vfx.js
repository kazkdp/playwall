import { T, V, gold, milk, mint, red } from './art.js';
export function effects(parent, sillZ) {
  const pools = {},
    tmp = new T.Object3D();
  for (const [id, geo, n] of [
    ['spark', new T.OctahedronGeometry(1), 64],
    ['mist', new T.SphereGeometry(1, 7, 5), 48],
    ['coin', new T.CylinderGeometry(1, 1, 0.21, 12), 32],
    ['paper', new T.BoxGeometry(1, 0.24, 1.8), 84],
  ]) {
    const m = new T.InstancedMesh(
      geo,
      new T.MeshBasicMaterial({
        transparent: id === 'mist',
        opacity: id === 'mist' ? 0.31 : 1,
        depthWrite: id !== 'mist',
      }),
      n,
    );
    m.count = 0;
    m.frustumCulled = false;
    parent.add(m);
    pools[id] = {
      m,
      next: 0,
      items: Array.from({ length: n }, () => ({ p: V(), v: V(), life: 0, c: new T.Color() })),
    };
  }
  function burst(id, p, n, c, speed = 0.5) {
    const q = pools[id];
    for (let i = 0; i < n; i++) {
      const a = q.items[q.next++ % q.items.length];
      a.life = a.max =
        id === 'coin' ? 0.66 + Math.random() * 0.46 : id === 'paper' ? 1.6 : 0.34 + Math.random() * 0.39;
      a.p.copy(p);
      a.c.setHex(c ?? [mint, gold, milk, red, 0xdd62ff][i % 5]);
      a.v.set(Math.random() - 0.5, 0.4 + Math.random(), Math.random() - 0.26).multiplyScalar(speed);
      a.size = id === 'coin' ? 0.026 : id === 'mist' ? 0.024 : 0.009;
    }
  }
  return {
    burst,
    update(dt) {
      for (const id in pools) {
        const { m, items } = pools[id];
        let k = 0;
        for (const a of items) {
          if ((a.life -= dt) <= 0) continue;
          const t = 1 - a.life / a.max;
          if (id === 'coin') {
            tmp.position.copy(a.p).lerp(V(-0.302, 0.16, sillZ - 0.038), t);
            tmp.position.addScaledVector(a.v, t * (1 - t) * 1.8);
            tmp.position.y += 1.56 * t * (1 - t);
          } else {
            a.v.y -= dt * (id === 'mist' ? 0 : id === 'paper' ? 1.6 : 2);
            tmp.position.copy(a.p.addScaledVector(a.v, dt));
          }
          tmp.scale.setScalar(a.size * (id === 'coin' ? 1 : Math.sin(t * Math.PI) ** 0.52));
          tmp.rotation.set(t * 14, k, t * 8);
          tmp.updateMatrix();
          m.setMatrixAt(k, tmp.matrix);
          m.setColorAt(k++, a.c);
        }
        m.count = k;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
  };
}
