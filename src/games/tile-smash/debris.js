import { BufferGeometry, Float32BufferAttribute, MeshStandardMaterial } from 'three';
import { deck, GOLD, IVORY } from './stages.js';

function wedge() {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute([
    -.6, -.42, .12, .55, -.25, .12, -.17, .61, .12,
    -.6, -.42, -.12, .55, -.25, -.12, -.17, .61, -.12,
  ], 3));
  geo.setIndex([0,1,2,5,4,3,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0]);
  geo.computeVertexNormals();
  return geo;
}

export function debris(pair, sound, s) {
  const count = 432;
  const shard = pair(wedge(), new MeshStandardMaterial({ roughness: .39, flatShading: true }), count);
  const pool = Array.from({ length: count }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, spin: 0, life: 0, color: 0,
  }));
  let cursor = 0, cooldown = 0;
  function burst(p, color, n) {
    for (let i = 0; i < n; i++) {
      const a = pool[cursor];
      cursor = (cursor + 1) % count;
      a.x = p.x;
      a.y = p.y;
      a.z = p.z;
      const spill = i % 4 === 0 && p.z < 0;
      a.vx = (Math.random() - .5) * 2.6;
      a.vy = spill ? 2.35 + Math.random() : .3 + Math.random() * 2.3;
      a.vz = spill ? 3.35 + Math.random() : Math.random() * 2.7 - 1.45;
      a.color = i % 5 ? color : n > 10 ? GOLD : IVORY;
      a.size = (.022 + Math.random() * .05) * (n === 4 ? .42 : 1);
      a.spin = (Math.random() - .5) * 43;
      a.life = n === 4 ? .45 : 1.05 + Math.random() * .6;
    }
  }

  function draw(dt) {
    cooldown -= dt;
    for (let i = 0; i < count; i++) {
      const a = pool[i];
      if (a.life <= 0 || (a.life -= dt) <= 0) continue;
      a.x += a.vx * dt;
      a.y += (a.vy -= dt * 10.8) * dt;
      a.z += a.vz * dt;
      if (a.z > 0) a.vz *= Math.exp(-dt * 6);
      const floor = deck(s, a.z);
      if (a.y < floor && a.z <= .19 && a.vy < 0) {
        if (a.vy < -2 && cooldown <= 0 && a.size > .035) {
          sound('clatter');
          cooldown = .045 + Math.random() * .04;
        }
        a.y = floor + a.size * .1;
        a.vy *= -.44;
        a.vx *= .68;
        a.vz *= .72;
        a.spin *= -.61;
      }
      const r = a.size * Math.min(1, a.life * 3.5), spin = a.spin * a.life;
      shard(a.z)(a.color, a.x, a.y, a.z, r, r * .82, r, spin, spin * .7, spin * 1.46);
    }
  }
  return { burst, draw };
}
