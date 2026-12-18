import * as T from 'three';
import { finish, paint, pool } from './art.js';
import { FAR, flightY } from './pendulum.js';

const COLORS = [0xffce45, 0xff7452, 0xfffac2, 0x21dac5, 0x82aaff];
const SIZE = 152;

export function effects(root) {
  const speck = paint();
  speck.add(new T.OctahedronGeometry(.5), 0xffffff, 0, 0, 0);
  const geo = speck.geometry();
  const lit = finish(0, true, true);
  const bits = pool(root, geo, lit, SIZE + 48);
  const dust = pool(root, geo, finish(0, false, true), 24);
  const hoop = paint();
  hoop.add(new T.TorusGeometry(1, .021, 5, 48), 0xffda49, 0, 0, 0);
  const rings = pool(root, hoop.geometry(), lit, 4);
  const sparks = Array.from({ length: SIZE }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, color: 0, scale: 0,
  }));
  const waves = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, age: 1 }));
  let next = 0, wave = 0;

  function burst(b, n, power) {
    for (let i = 0; i < n; i++) {
      const s = sparks[next++ % SIZE], a = i * 2.4 + next;
      s.x = b.x; s.y = b.y; s.z = b.z;
      s.vx = power * Math.cos(a); s.vz = power * Math.sin(a);
      s.vy = power * (.5 + i % 7 * .26);
      s.life = .32 + .024 * (i % 9);
      s.scale = .017 + .004 * (i % 3);
      s.color = COLORS[i % (power > 1 ? 5 : 3)];
    }
  }

  return {
    event(type, b) {
      if (type === 'gong') {
        const r = waves[wave++ % waves.length];
        r.x = b.x; r.y = b.y; r.z = b.z + .08; r.age = 0;
      } else if (type === 'pop') burst(b, 29, 1.22);
      else if (type === 'impact') burst(b, 21, .93);
    },
    update(dt, time, p, blocks) {
      bits.clear(); dust.clear(); rings.clear();
      if (p.phase === 'held') {
        for (let i = 1; i < 23; i++) {
          const u = (i + (time * 2) % 1) / 24;
          const z = p.z + (FAR - p.z) * u;
          const size = .007 + .006 * p.tension + .003 * Math.sin(i + time * 8);
          const stream = z < 0 ? bits : dust;
          stream.put(p.x, flightY(p, z) + .008 * Math.sin(i * 2 + time), z, size, size, size, 0xffdb62);
        }
      }
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.fuse <= 0) continue;
        for (let j = 0; j < 3; j++) {
          const t = time * 42 + j * 2.1;
          bits.put(b.x + .04 * Math.cos(t), b.y + .105 + Math.sin(t) * .033, b.z, .012, .032, .01, COLORS[j], t, 0, t);
        }
      }
      for (let i = 0; i < SIZE; i++) {
        const s = sparks[i];
        if (s.life <= 0 || (s.life -= dt) <= 0) continue;
        s.vy -= dt * 4;
        s.x += dt * s.vx; s.y += dt * s.vy; s.z = Math.min(-.026, s.z + dt * s.vz);
        const k = s.scale * Math.min(1, s.life * 6);
        bits.put(s.x, s.y, s.z, k, k * 1.75, k * .53, s.color, i + time * 12, time * 8, i);
      }
      for (let i = 0; i < waves.length; i++) {
        const r = waves[i];
        if (r.age >= .4) continue;
        r.age += dt;
        const k = .08 + r.age * 1.77;
        rings.put(r.x, r.y, r.z, k, k, k);
      }
      bits.flush(); dust.flush(); rings.flush();
    },
  };
}
