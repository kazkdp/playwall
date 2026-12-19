import * as T from 'three';
import { gloss, paint, pool, PAT } from './art.js';

const COLORS = [0xffce45, 0xff5fa8, 0xfffac2, 0x21dac5, 0x9b7bff];
const SIZE = 240;
const FESTIVAL = [0xffca35, 0x46faff, 0xff5fa8, 0x35ff9e];

// Three instance streams: recessed specks, room specks and recessed rings.
// Room particles clip at the glass, recessed ones never leave the portal.
export function effects(root, floor, halfWidth, height, audio, glass, mood, stains) {
  const reserve = new T.Vector3(0, -.5 * height + .032, .032);
  const speck = paint();
  speck.add(new T.OctahedronGeometry(.5), 0xffffff, 0, 0, 0);
  const geo = speck.geometry();
  const bits = pool(root, geo, gloss(mood, glass, { clipSide: 'far', vertexColors: false }), SIZE + 360);
  const dust = pool(root, geo.clone(), gloss(mood, glass, { recessed: false, clipSide: 'near', vertexColors: false }), 320);
  const hoop = paint();
  hoop.add(new T.TorusGeometry(1, .021, 5, 48), 0xffda49, 0, 0, 0);
  const rings = pool(root, hoop.geometry(), gloss(mood, glass, { clipSide: 'far', vertexColors: false }), 20);
  bits.mesh.name = 'Specks'; dust.mesh.name = 'RoomSpecks'; rings.mesh.name = 'Rings';
  const puffs = Array.from({ length: 48 }, () => ({ x: 0, y: 0, z: 0, a: 0, size: 0, age: 1, color: 0 }));
  // A picked-up chili streams to the ball.
  const trails = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, color: 0, age: 1 }));
  const sparks = Array.from({ length: SIZE }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, color: 0, scale: 0, pattern: 0,
  }));
  const waves = Array.from({ length: 14 }, () => ({ x: 0, y: 0, z: 0, age: 1, radius: 0, color: 0 }));
  let next = 0, wave = 0, puff = 0, trail = 0;
  const mortar = new T.Vector3();
  let fired = 0, popped = 0;

  function put(x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0, pattern = 0) {
    (z < 0 ? bits : dust).put(x, y, z, w, h, d, color, rx, ry, rz, null, pattern);
  }

  function festival(time, encore) {
    if (encore < 0) return;
    for (let i = 0; i < 6; i++) {
      const age = encore - i * .30;
      if (age < 0) break;
      if (fired <= i) { fired++; audio.play('firework', i); }
      const x = halfWidth * (i % 2 ? 1 : -1) * (.87 - (i >> 1) * .33);
      const y = floor + 1.05 + .13 * (i % 3), z = -2.86 - .18 * (i % 3);
      const color = FESTIVAL[i % 4];
      if (age < .32) {
        for (let j = 0; j < 12; j++) {
          const u = Math.max(0, (age - j * .012) / .32), d = .04 - j * .003;
          bits.put(x * (.69 + u * .31), floor + u * (y - floor), z, d, d * 2.45, d, color);
        }
      } else if (age < .89) {
        if (popped <= i) { popped++; billow(mortar.set(x, y, z), 5, .12, 0xfff0f8); }
        const u = (age - .32) / .57;
        for (let j = 0; j < 36; j++) {
          const a = j * Math.PI / 18, r = (.32 + .13 * (j % 2)) * (1 - (1 - u) ** 3);
          const d = (.047 + .019 * Math.cos(32 * u + j)) * (1 - u);
          bits.put(x + r * Math.cos(a), y + r * Math.sin(a) - .17 * u * u,
            z + r * .46 * Math.sin(3 * a), d * 2.3, d, d, j % 5 ? color : 0xfffeda, 0, 0, a, null,
            j % 3 ? PAT.plain : PAT.sprinkle);
        }
      }
    }
  }

  function billow(b, n, size, color = 0xfff3e0) {
    for (let i = 0; i < n; i++) {
      const s = puffs[puff++ % puffs.length];
      s.x = b.x; s.y = b.y; s.z = b.z; s.color = color;
      s.a = puff * 2.4; s.age = 0; s.size = size * (1 + .21 * (i % 3));
    }
  }

  // Crumbs and goo share one ring of ballistic sparks.
  function burst(b, n, power, color = -1, pattern = 0, scale = 1) {
    for (let i = 0; i < n; i++) {
      const s = sparks[next++ % SIZE], a = i * 2.4 + next;
      s.x = b.x; s.y = b.y; s.z = b.z;
      s.vx = power * Math.cos(a); s.vz = power * Math.sin(a);
      s.vy = power * (.5 + i % 7 * .26);
      s.life = .32 + .024 * (i % 9);
      s.scale = (.017 + .004 * (i % 3)) * scale;
      s.color = color >= 0 ? color : COLORS[i % (power > 1 ? 5 : 3)];
      s.pattern = pattern;
    }
  }

  function ring(b, radius, color = 0xffda49) {
    const r = waves[wave++ % waves.length];
    r.x = b.x; r.y = b.y; r.z = Math.min(-.02, b.z + .08); r.age = 0; r.radius = radius; r.color = color;
  }

  const SPLAT = { impact: 0xff5fa8, pop: 0x7af7ff, boing: 0xb8ff6a, gong: 0xff9ee0 };
  // Syrup, jam and frosting land on the counter as splats.
  function splat(x, z, r, color) {
    stains.splat(Math.max(r - halfWidth, Math.min(halfWidth - r, x)),
      Math.max(-2.45 + r, Math.min(-.55 - r, z)), r, color);
  }
  return {
    splat,
    dust, burst, billow, ring,
    get fired() { return fired; },
    reset() {
      stains.reset();
      fired = popped = 0;
    },
    celebrate(gold) {
      for (let i = 0; i < 108; i++) {
        const s = sparks[next++ % SIZE], a = i * 2.4;
        s.x = halfWidth * .85 * Math.cos(a);
        s.y = floor + .12 + .26 * (i % 7) / 6;
        s.z = -.76 - (i % 13) * .12;
        s.vx = .52 * Math.sin(a); s.vz = .37 * Math.cos(a);
        s.vy = 1.55 + .17 * (i % 10);
        s.life = .85 + .09 * (i % 4);
        s.scale = gold ? .014 : .025;
        s.color = gold ? i % 2 ? 0xffda42 : 0xffef96 : COLORS[i % COLORS.length];
        s.pattern = gold ? PAT.gold : PAT.sprinkle;
      }
    },
    event(type, b, speed, primary) {
      if (type === 'impact' && primary) splat(b.x, b.z, .2, SPLAT.impact);
      else if (type === 'pop' || type === 'boing') splat(b.x, b.z, .17, SPLAT[type]);
      if (type === 'glint') burst(b, 5, .68, 0xfff3a0);
      else if (type === 'gong') {
        ring(b, .79, 0xff9ee0);
        burst(b, 40, 1.3, 0xffffff, PAT.sprinkle, 1.1);
        splat(b.x, b.z, .16, SPLAT.gong);
      } else if (type === 'shock') {
        ring(b, speed, 0xff8a3d);
      } else if (type === 'rock') {
        burst(b, 10, .7, 0xd8c8ff, PAT.sprinkle);
        ring(b, .22, 0xffffff);
      } else if (type === 'pop') {
        burst(b, 34, 1.4, 0x9ff6ff);
        billow(b, 10, .135, 0xe8fdff);
      } else if (type === 'impact') { burst(b, 24, .93); billow(b, 6, .092, 0xfff0d4); }
      else if (type === 'clatter' && speed > 1.6) billow(b, 3, .06, 0xfff0d4);
      else if (type === 'spin') burst(b, 22, 1.15, -1, PAT.sprinkle);
      else if (type === 'pickup') {
        const a = trails[trail++ % trails.length];
        a.x = b.x; a.y = b.y; a.z = b.z; a.age = 0;
        a.color = 0xff4a1a;
      }
    },
    update(dt, time, scene, night, encore) {
      const blocks = scene.blocks;
      bits.clear(); rings.clear();
      festival(time, encore);
      if (night > .35) {
        // Disco fireflies drift over the counter at night.
        for (let i = 0; i < 18; i++) {
          const a = time * (.3 + .05 * (i % 5)) + i * 2.1;
          const d = .012 * night * (.7 + .3 * Math.sin(time * 5 + i));
          bits.put(halfWidth * .9 * Math.sin(a * .7 + i), floor + .25 + .5 * (.5 + .5 * Math.sin(a + i * 1.3)),
            -1.5 + .8 * Math.cos(a * .9 + i), d, d, d, FESTIVAL[i % 4], 0, 0, 0, null, PAT.sprinkle);
        }
      }
      for (let i = 0; i < trails.length; i++) {
        const s = trails[i];
        if (s.age >= .56) continue;
        s.age += dt;
        for (let j = 0; j < 8; j++) {
          const u = (s.age - .019 * j) / .42;
          if (u <= 0 || u >= 1) continue;
          const target = reserve;
          const z = s.z + (target.z - s.z) * u;
          const k = .032 - .003 * j, lift = Math.sin(Math.PI * u);
          put(s.x + (target.x - s.x) * u + lift * .09 * Math.cos(i + 6 * u),
            s.y + (target.y - s.y) * u + lift * .23, z, k, k, k * 1.8, s.color, u * 8);
        }
      }
      for (let i = 0; i < puffs.length; i++) {
        const s = puffs[i];
        if (s.age >= 1) continue;
        const u = s.age = Math.min(1, s.age + dt * 2.35);
        const k = s.size * Math.sin(u * Math.PI) * (1.24 - u * .52);
        put(s.x + .28 * u * Math.cos(s.a), s.y + .21 * u, s.z + .23 * u * Math.sin(s.a),
          k, k * .87, k, s.color, s.a, u * 3);
      }
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.fuse <= 0 || b.gone) continue;
        for (let j = 0; j < 4; j++) {
          const t = time * 42 + j * 2.1;
          bits.put(b.x + .03 * Math.cos(t), b.y + b.hy + .02 + Math.abs(Math.sin(t)) * .06, b.z,
            .012, .012, .012, 0xe8fdff, t, 0, t);
        }
      }
      for (let i = 0; i < SIZE; i++) {
        const s = sparks[i];
        if (s.life <= 0 || (s.life -= dt) <= 0) continue;
        s.vy -= dt * 4;
        s.x += dt * s.vx; s.y += dt * s.vy; s.z += dt * s.vz;
        if (s.y < floor && Math.abs(s.x) < halfWidth && s.z < -.55 && s.z > -2.45) { s.y = floor; s.vy *= -.3; }
        const k = s.scale * Math.min(1, s.life * 6);
        put(s.x, s.y, s.z, k, k * 1.75, k * .53, s.color, i + time * 12, time * 8, i, s.pattern);
      }
      for (let i = 0; i < waves.length; i++) {
        const r = waves[i];
        if (r.age >= .4) continue;
        r.age += dt;
        const k = .08 + Math.min(1, r.age / .4) * (r.radius - .08);
        rings.put(r.x, r.y, r.z, k, k, k, r.color);
      }
      bits.flush(); dust.flush(); rings.flush();
    },
  };
}
