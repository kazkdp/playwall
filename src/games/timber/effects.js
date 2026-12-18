import * as T from 'three';
import { finish, paint, pool, windowed } from './art.js';
import { FAR, flightY, RADIUS } from './pendulum.js';

const COLORS = [0xffce45, 0xff7452, 0xfffac2, 0x21dac5, 0x82aaff];
const SIZE = 152;

function brush() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const wash = g.createRadialGradient(64, 64, 4, 64, 64, 60);
  wash.addColorStop(0, '#ffffffff');
  wash.addColorStop(.58, '#fffffff0');
  wash.addColorStop(1, '#ffffff00');
  g.fillStyle = wash;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 63; i++) {
    const a = i * 2.4, r = 34 + i * 17 % 26;
    g.fillStyle = i % 3 ? '#ffffffa6' : '#ffffff68';
    g.beginPath();
    g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r,
      Math.min(63 - r, 3 + i % 13), 1 + (i % 4), a, 0, Math.PI * 2);
    g.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// One brush and one draw. RGB selects ember, slime or dust respectively.
export function deckMarks(root, floor, halfWidth) {
  const mat = windowed(new T.MeshBasicMaterial({
    map: brush(), transparent: true, depthWrite: false, toneMapped: false,
  }));
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #if defined(USE_MAP) && defined(USE_COLOR)
        vec2 q = vMapUv * 2. - 1.;
        float r = length(q), rim = smoothstep(.29,.57,r) * (1.-smoothstep(.57,.77,r));
        vec3 ember = vec3(.049,.024,.016) + vec3(.78,.166,.018) * rim * rim;
        vec3 ooze = vec3(.025,.59,.16) + vec3(.66,.94,.39) * rim * max(0.,q.y-q.x);
        diffuseColor.rgb = vColor.r * ember + vColor.g * ooze + vColor.b * vec3(1.,.74,.39);
        diffuseColor.a *= .86 * vColor.r + .89 * vColor.g + .47 * rim * vColor.b;
      #endif`);
  };
  const marks = pool(root, new T.PlaneGeometry(), mat, 20);
  const m = marks.mesh;
  m.renderOrder = 2;
  m.name = 'DeckMarks';
  let cursor = 0, fading = false;
  return {
    event(type, b, primary = false) {
      let color, radius;
      if (type === 'pop') { color = 0xff0000; radius = .194; }
      else if (type === 'boing' || (type === 'pickup' && b.kind === 'slime')) {
        color = 0x00ff00; radius = .148;
      } else if (type === 'impact' && primary) { color = 0x0000ff; radius = .209; }
      else return;
      const x = T.MathUtils.clamp(b.x, radius - halfWidth, halfWidth - radius);
      const z = T.MathUtils.clamp(b.z, -2.45 + radius, -.55 - radius);
      const count = m.count;
      m.count = cursor;
      marks.put(x, floor + .004, z, radius * 2, radius * 2, 1, color, -Math.PI / 2, 0, cursor * 2.4);
      m.count = Math.max(count, m.count);
      cursor = (cursor + 1) % 20;
      mat.opacity = 1;
      marks.flush();
    },
    reset() { fading = true; },
    update(dt) {
      if (!fading) return;
      mat.opacity = Math.max(0, mat.opacity - dt / .48);
      if (mat.opacity > 0) return;
      fading = false;
      cursor = 0;
      marks.clear();
      marks.flush();
    },
  };
}

export function effects(root, floor, halfWidth) {
  const decals = deckMarks(root, floor, halfWidth);
  const speck = paint();
  speck.add(new T.OctahedronGeometry(.5), 0xffffff, 0, 0, 0);
  const geo = speck.geometry();
  const lit = finish(0, true, true);
  const bits = pool(root, geo, lit, SIZE + 128);
  const dust = pool(root, geo, finish(0, false, true), 96);
  const hoop = paint();
  hoop.add(new T.TorusGeometry(1, .021, 5, 48), 0xffda49, 0, 0, 0);
  const rings = pool(root, hoop.geometry(), lit, 16);
  const chevron = paint();
  for (const s of [-1, 1]) chevron.box(0xffe98c, s * .015, 0, 0, .04, .006, .009, 0, -s * .65);
  const arrows = pool(root, chevron.geometry(), lit, 12);
  const cloud = paint();
  cloud.add(new T.IcosahedronGeometry(.5, 1), 0xffffff, 0, 0, 0);
  const smoke = pool(root, cloud.geometry(), finish(), 60);
  const puffs = Array.from({ length: 60 }, () => ({ x: 0, y: 0, z: 0, a: 0, size: 0, age: 1 }));
  const trails = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, color: 0, age: 1 }));
  const sparks = Array.from({ length: SIZE }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, color: 0, scale: 0,
  }));
  const waves = Array.from({ length: 14 }, () => ({ x: 0, y: 0, z: 0, age: 1 }));
  let next = 0, wave = 0, puff = 0, trail = 0;

  function billow(b, n, size) {
    for (let i = 0; i < n; i++) {
      const s = puffs[puff++ % puffs.length];
      s.x = b.x; s.y = b.y; s.z = b.z;
      s.a = puff * 2.4; s.age = 0; s.size = size * (1 + .21 * (i % 3));
    }
  }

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
    reset: decals.reset,
    event(type, b, speed, primary) {
      decals.event(type, b, primary);
      if (type === 'gong') {
        const r = waves[wave++ % waves.length];
        r.x = b.x; r.y = b.y; r.z = b.z + .08; r.age = 0;
      } else if (type === 'pop') { burst(b, 29, 1.22); billow(b, 10, .135); }
      else if (type === 'impact') { burst(b, 21, .93); billow(b, 7, .092); }
      else if (type === 'clatter' && speed > 1.6) billow(b, 4, .066);
      else if (type === 'fling' || type === 'spin') burst(b, 22, 1.15);
      else if (type === 'pickup') {
        const a = trails[trail++ % trails.length];
        a.x = b.x; a.y = b.y; a.z = b.z; a.age = 0;
        a.color = b.kind === 'crystal' ? 0x68fff5 : b.kind === 'slime' ? 0x68ff65 : 0xffbd32;
      }
    },
    update(dt, time, p, blocks) {
      decals.update(dt);
      bits.clear(); dust.clear(); rings.clear(); smoke.clear(); arrows.clear();
      if (p.phase === 'held') {
        let first = null;
        for (let i = 0; i < blocks.length; i++) {
          const b = blocks[i];
          if (b.awake || Math.abs(b.x - p.x) > b.hx + RADIUS ||
              Math.abs(b.y - flightY(p, b.z)) > b.hy + RADIUS) continue;
          if (!first || b.z + b.hz > first.z + first.hz) first = b;
        }
        if (first) {
          const r = Math.min(.18, Math.max(.10, first.hx + .036)) + .009 * Math.sin(time * 8);
          rings.put(first.x, floor + .006, first.z, r, r, r, 0xffffff, Math.PI / 2);
          rings.put(first.x, floor + .007, first.z, .86 * r, .86 * r, r, 0xffcf70, Math.PI / 2);
        }
        for (let i = 1; i < 23; i++) {
          const u = (i + (time * 2) % 1) / 24;
          const z = p.z + (FAR - p.z) * u;
          const size = .007 + .006 * p.tension + .003 * Math.sin(i + time * 8);
          const stream = z < 0 ? bits : dust;
          if (z < -.08 && i % 3 === 0) {
            arrows.put(p.x, flightY(p, z), z, 1, 1, 1);
            continue;
          }
          stream.put(p.x, flightY(p, z) + .008 * Math.sin(i * 2 + time), z, size, size, size, 0xffdb62);
        }
      }
      for (let i = 0; i < trails.length; i++) {
        const s = trails[i];
        if (s.age >= .56) continue;
        s.age += dt;
        for (let j = 0; j < 8; j++) {
          const u = (s.age - .019 * j) / .42;
          if (u <= 0 || u >= 1) continue;
          const z = s.z + (p.z - s.z) * u;
          const k = .032 - .003 * j, lift = Math.sin(Math.PI * u);
          const stream = z < 0 ? bits : dust;
          stream.put(s.x + (p.x - s.x) * u + lift * .09 * Math.cos(i + 6 * u),
            s.y + (p.y - s.y) * u + lift * .23, z, k, k, k * 1.8, s.color, u * 8);
        }
      }
      for (let i = 0; i < puffs.length; i++) {
        const s = puffs[i];
        if (s.age >= 1) continue;
        const u = s.age = Math.min(1, s.age + dt * 2.35);
        const k = s.size * Math.sin(u * Math.PI) * (1.24 - u * .52);
        smoke.put(s.x + .28 * u * Math.cos(s.a), s.y + .21 * u, Math.min(-.1, s.z + .23 * u * Math.sin(s.a)),
          k, k * .87, k, i % 3 ? 0xffe0ab : 0xd98a56, s.a, u * 3);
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
      bits.flush(); dust.flush(); rings.flush(); smoke.flush(); arrows.flush();
    },
  };
}
