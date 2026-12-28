import { BoxGeometry, DodecahedronGeometry, InstancedMesh, Object3D, Color, MeshBasicMaterial } from 'three';
import { glowPlane } from '../kit.js';
import { bolt } from './craft.js';

function pool(parent, geometry, count, palette) {
  const mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ toneMapped: false }), count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  parent.add(mesh);
  const colors = palette.map(c => new Color(c));
  const items = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, colors[i % colors.length]);
    return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
  });
  return { items, mesh, age: 0, duration: 0 };
}

export function effects(root) {
  const dummy = new Object3D();
  const sparks = pool(root, bolt(.026), 23, [0xffdf38, 0xfffff3, 0xffad1d]);
  const smoke = pool(root, new DodecahedronGeometry(.04), 14, [0xeeefff, 0xbcbdd8, 0xfefbf5]);
  const paper = pool(root, new BoxGeometry(.011, .024, .002), 84,
    [0xff385d, 0x35def6, 0xffda26, 0x75ff8e, 0xff8bc9, 0xffffff]);
  const flash = glowPlane(.45, 0xffe560);
  flash.visible = false;
  root.add(flash);

  function burst(pool, x, y, duration) {
    pool.age = 0;
    pool.duration = duration;
    for (let i = 0; i < pool.items.length; i++) {
      const p = pool.items[i], a = i * 2.4, v = .35 + Math.random() * .57;
      p.x = pool === paper ? Math.random() - .5 : x;
      p.y = pool === paper ? .28 + Math.random() * .18 : y;
      p.z = .045 + Math.random() * .036;
      p.vx = Math.cos(a) * v * (pool === sparks ? 1 : .23);
      p.vy = pool === paper ? .07 + Math.random() * .4 :
        pool === smoke ? .12 + .24 * Math.random() : Math.sin(a) * v;
      p.vz = Math.random() * .15;
      p.spin = (Math.random() - .5) * 22;
    }
  }

  function animate(pool, dt, gravity) {
    if (pool.age >= pool.duration) return;
    pool.age += dt;
    const u = pool.age / pool.duration, mesh = pool.mesh;
    mesh.count = u < 1 ? pool.items.length : 0;
    for (let i = 0; i < mesh.count; i++) {
      const p = pool.items[i];
      p.vy -= dt * gravity;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(pool === paper ? i + p.spin * pool.age : 0, 0, i * 2.4 + p.spin * pool.age);
      const size = pool === smoke ? Math.sin(u * Math.PI) : pool === paper ? Math.min(1, (1 - u) * 4) : 1 - u;
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    event(name, s) {
      if (name === 'shock' || name === 'caught' || name === 'freeze') {
        flash.position.set(s.x, s.y, .084);
        flash.material.color.setHex(name === 'freeze' ? 0x31edff : 0xffe560);
        burst(sparks, s.x, s.y, .32);
      }
      if (name === 'caught') burst(smoke, s.x, s.y, .7);
      if (name === 'win') burst(paper, s.x, s.y, 1.64);
    },
    update(dt) {
      animate(sparks, dt, 1.1);
      animate(smoke, dt, .13);
      animate(paper, dt, 1.4);
      flash.visible = sparks.age < sparks.duration * .55;
      if (flash.visible) flash.material.opacity = 1.6 * (1 - sparks.age / (sparks.duration * .55));
    },
  };
}
