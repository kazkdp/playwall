import * as T from 'three';
import { finish, paint, pool, windowed, clip } from './art.js';
import { pendulum, launch, step, ricochet, RADIUS } from './pendulum.js';

const COLORS = [0xffce45, 0xff7452, 0xfffac2, 0x21dac5, 0x82aaff];
const SIZE = 240;
const FESTIVAL = [0xffca35, 0x46faff, 0xff685a, 0x35ff9e];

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

export function effects(root, floor, halfWidth, audio, glass) {
  const decals = deckMarks(root, floor, halfWidth);
  const speck = paint();
  speck.add(new T.OctahedronGeometry(.5), 0xffffff, 0, 0, 0);
  const geo = speck.geometry();
  const lit = clip(finish(0, true, true), true, glass);
  const warm = clip(finish(0, false, true), false, glass);
  // Reserve space for 64 pickup samples, all fuses, lamps, sleep motes,
  // aim dots, vault sparkles and a comet independently of the burst ring.
  const bits = pool(root, geo, lit, SIZE + 320);
  const dust = pool(root, geo, warm, 320);
  const hoop = paint();
  hoop.add(new T.TorusGeometry(1, .021, 5, 48), 0xffda49, 0, 0, 0);
  const hoopGeo = hoop.geometry();
  const rings = pool(root, hoopGeo, lit, 20);
  const roomRings = pool(root, hoopGeo, warm, 16);
  const chevron = paint();
  for (const s of [-1, 1]) chevron.box(0xffe98c, s * .015, 0, 0, .04, .006, .009, 0, -s * .65);
  const arrows = pool(root, chevron.geometry(), lit, 32);
  const cloud = paint();
  cloud.add(new T.IcosahedronGeometry(.5, 1), 0xffffff, 0, 0, 0);
  const smoke = pool(root, cloud.geometry(), finish(), 60);
  const puffs = Array.from({ length: 60 }, () => ({ x: 0, y: 0, z: 0, a: 0, size: 0, age: 1 }));
  // The last six slots belong to the medals. Pickup cascades cannot
  // overwrite a stream already on its way to the wire.
  const trails = Array.from({ length: 14 }, () => ({ x: 0, y: 0, z: 0, color: 0, age: 1, target: null }));
  const sparks = Array.from({ length: SIZE }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, color: 0, scale: 0,
  }));
  const waves = Array.from({ length: 14 }, () => ({ x: 0, y: 0, z: 0, age: 1, radius: 0 }));
  let next = 0, wave = 0, puff = 0, trail = 0;
  const crown = new T.Vector3(), mortar = new T.Vector3();
  let fountain = 1, fired = 0, popped = 0;

  function festival(time, encore) {
    for (let i = 0; i < 10; i++) {
      const u = (time * .086 + i * .618) % 1;
      const x = halfWidth * (i % 2 ? 1 : -1) * (.79 + .118 * Math.sin(time + i * 5));
      const y = floor - .35 + 2.17 * u, z = -2.8 - (i % 3) * .53;
      const d = .095 * Math.sin(Math.PI * u);
      bits.put(x, y, z, d, d * 1.57, d, 0xff7a17);
      bits.put(x, y, z + d * .28, d * .71, d, d * .7, 0xffed91);
      bits.put(x, y - d * .78, z, d * .6, d * .32, d * .6, 0xa3351c);
    }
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
        if (popped <= i) { popped++; billow(mortar.set(x, y, z), 5, .12); }
        const u = (age - .32) / .57;
        for (let j = 0; j < 36; j++) {
          const a = j * Math.PI / 18, r = (.32 + .13 * (j % 2)) * (1 - (1 - u) ** 3);
          const d = (.047 + .019 * Math.cos(32 * u + j)) * (1 - u);
          bits.put(x + r * Math.cos(a), y + r * Math.sin(a) - .17 * u * u,
            z + r * .46 * Math.sin(3 * a), d * 2.3, d, d, j % 5 ? color : 0xfffeda, 0, 0, a);
        }
      }
    }
  }

  function billow(b, n, size) {
    for (let i = 0; i < n; i++) {
      const s = puffs[puff++ % puffs.length];
      s.x = b.x; s.y = b.y; s.z = b.z;
      s.a = puff * 2.4; s.age = 0; s.size = size * (1 + .21 * (i % 3));
    }
  }

  function burst(b, n, power, gold = false) {
    for (let i = 0; i < n; i++) {
      const s = sparks[next++ % SIZE], a = i * 2.4 + next;
      s.x = b.x; s.y = b.y; s.z = b.z;
      s.vx = power * Math.cos(a); s.vz = power * Math.sin(a);
      s.vy = power * (.5 + i % 7 * .26);
      s.life = .32 + .024 * (i % 9);
      s.scale = .017 + .004 * (i % 3);
      s.color = gold ? i % 2 ? 0xffb219 : 0xffef96 : COLORS[i % (power > 1 ? 5 : 3)];
    }
  }

  // The sight replays a release into scratch state. The same tangent
  // impulse, midpoint integration and capsule tests run during play.
  const ghost = pendulum(halfWidth / .475, 0, 2.4);
  const prev = new T.Vector3();
  function aim(p, scene, time, eye) {
    ghost.x = p.x; ghost.y = p.y; ghost.z = p.z;
    ghost.chain = p.chain; ghost.pivotY = p.pivotY;
    ghost.mutation = p.mutation;
    ghost.peakProg = p.peakProg;
    ghost.overcharged = p.overcharged;
    launch(ghost, p.heaveX, p.heaveZ, false);
    let first = null, travel = 0, dots = 0;
    for (let i = 0; i < 228; i++) {
      prev.copy(ghost);
      step(ghost, 1 / 120, eye);
      if (!first && ghost.z < -.42) {
        first = scene.firstContact(prev, ghost, RADIUS, i / 120);
        if (first && !ghost.bounces) ricochet(ghost);
      }
      travel += prev.distanceTo(ghost);
      if (travel >= .098) {
        travel -= .098;
        const size = .011 + .007 * p.prog + .003 * Math.sin(dots - time * 9);
        if (ghost.z < -.08 && ++dots % 3 === 0) {
          arrows.put(ghost.x, ghost.y, ghost.z, 1, 1, 1, p.overcharged ? 0xff9115 : 0xffffff,
            0, Math.atan2(-ghost.vx, -ghost.vz));
        } else {
          const stream = ghost.z < 0 ? bits : dust;
          stream.put(ghost.x, ghost.y, ghost.z, size, size, size, 0xffdb62);
        }
      }
      if (ghost.phase !== 'out') break;
    }
    if (first) {
      const r = Math.min(.18, Math.max(.10, first.hx + .036)) + .009 * Math.sin(time * 8);
      rings.put(first.x, floor + .006, first.z, r, r, r, 0xffffff, Math.PI / 2);
      rings.put(first.x, floor + .007, first.z, .86 * r, .86 * r, r, 0xffcf70, Math.PI / 2);
    }
  }

  const shackle = new T.Vector3();
  let strain = 0;
  function grip(p, pads, dt, time) {
    const k = p.prog;
    for (let i = 0; i < pads.length; i++) {
      const a = pads[i];
      if (!a.held) continue;
      const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z;
      const d = Math.hypot(dx, dy, dz);
      const r = .034 + .013 * k + .004 * Math.sin(time * 22);
      const hoops = a.z < 0 ? rings : roomRings;
      hoops.put(a.x, a.y, a.z, r, r, r, 0xffe8ac, 0, time * .6);
      const length = Math.max(.03, Math.min(.09, d - RADIUS));
      for (let j = 0; j < 6; j++) {
        const u = (j + (time * 6) % 1) / 6 * length / Math.max(.01, d);
        const z = a.z + dz * u, size = (.006 + .007 * k) * (1 - .08 * j);
        const stream = z < 0 ? bits : dust;
        stream.put(a.x + dx * u, a.y + dy * u, z, size, size, size, 0xffdf79);
      }
    }
    strain += dt * (12 + k * 28);
    while (strain >= 1) {
      strain--;
      burst(shackle, 1, .26 + .47 * k, true);
    }
  }

  function snap(p, pads) {
    burst(shackle, 18, .86, true);
    for (let i = 0; i < pads.length; i++) {
      if (pads[i].released) burst(pads[i], 11, .64, !p.meteor);
    }
    for (let i = 0; i < 2; i++) {
      const r = waves[wave++ % waves.length];
      r.x = p.x; r.y = p.y; r.z = p.z; r.age = 0;
      r.radius = (.24 + .11 * i) * (1 + .3 * p.peakProg);
    }
  }

  return {
    dust, shackle, snap,
    get fired() { return fired; },
    reset() {
      decals.reset();
      fired = popped = 0;
      fountain = 1;
    },
    charm(bit, origin, target) {
      const a = trails[8 + Math.log2(bit)];
      a.x = origin.x; a.y = origin.y; a.z = origin.z;
      a.age = 0; a.target = target; a.color = 0xffe452;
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
      }
    },
    event(type, b, speed, primary) {
      decals.event(type, b, primary);
      if (type === 'glint') burst(b, 5, .68, true);
      else if (type === 'gong' || type === 'shock' || type === 'crown') {
        const r = waves[wave++ % waves.length];
        r.x = b.x; r.y = b.y; r.z = b.z + .08; r.age = 0;
        r.radius = type === 'shock' ? speed : type === 'crown' ? 1.15 : .79;
        if (type === 'crown') { fountain = 0; crown.copy(b); }
      } else if (type === 'pop') { burst(b, 29, 1.22); billow(b, 10, .135); }
      else if (type === 'impact') { burst(b, 21, .93); billow(b, 7, .092); }
      else if (type === 'clatter' && speed > 1.6) billow(b, 4, .066);
      else if (type === 'fling' || type === 'spin') burst(b, 22, 1.15);
      else if (type === 'pickup') {
        const a = trails[trail++ % 8];
        a.x = b.x; a.y = b.y; a.z = b.z; a.age = 0;
        a.color = b.kind === 'crystal' ? 0x68fff5 : b.kind === 'slime' ? 0x68ff65 : 0xffbd32;
      }
    },
    update(dt, time, p, scene, workers, night, vault, citadel, encore, royal, pads, eye) {
      const blocks = scene.blocks;
      decals.update(dt);
      bits.clear(); rings.clear(); roomRings.clear(); smoke.clear(); arrows.clear();
      if (citadel) festival(time, encore);
      if (fountain < .68) {
        fountain += dt;
        for (let i = 0; i < 64; i++) {
          const u = fountain - (i % 8) * .014;
          if (u < 0 || u > .57) continue;
          const a = i * 2.4, d = .034 * (1 - u / .57), r = (.32 + .14 * (i % 5)) * u;
          bits.put(crown.x + r * Math.sin(a), crown.y + u * (1.24 + .21 * (i % 7) - 3.8 * u),
            crown.z + r * Math.cos(a), d, d * 2, d, i % 2 ? 0xffb21b : 0xffed86, a, 0, u * 8);
        }
      }
      if (royal) {
        for (let i = 0; i < 6; i++) {
          const a = time * 1.78 + i * Math.PI / 3, z = p.z + .148 * Math.cos(a);
          const d = .018 + .008 * Math.cos(time * 5 + i), stream = z < 0 ? bits : dust;
          stream.put(p.x + .148 * Math.sin(a), p.y + .081 * Math.sin(2 * a + time),
            z, d, d * 1.63, d, i % 2 ? 0xffd433 : 0xffefae, 0, 0, a);
        }
      }
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        if (!w.visible) continue;
        if (night > .35) {
          const d = .021 * night;
          bits.put(w.lampX, w.lampY, w.lampZ, d, d, d * 1.65, 0xffefa7);
        }
        if (w.mode !== 5) continue;
        for (let j = 0; j < 3; j++) {
          const u = (time * .58 + j / 3) % 1;
          const x = w.lampX + .053 + u * .05, y = w.lampY + u * .18;
          const d = .032 * Math.sin(Math.PI * u);
          for (let s = -1; s <= 1; s++) bits.put(x, y + s * d * .42, w.lampZ,
            s ? d : 1.27 * d, d * .24, d * .18, 0xfff1c0, 0, 0, s ? 0 : .79);
        }
      }
      if (vault) {
        for (let i = 0; i < blocks.length; i += 2) {
          const b = blocks[i];
          if (b.awake) continue;
          const d = Math.max(0, Math.sin(time * 4 + i * 1.7)) ** 8 * .045;
          if (d > .002) {
            const x = b.x + b.hx * Math.cos(i), y = b.y + b.hy * .79, z = b.z + b.hz + .005;
            bits.put(x, y, z, d, .23 * d, .25 * d, 0xfff7ca);
            bits.put(x, y, z, .17 * d, 1.37 * d, .25 * d, 0xffde55);
          }
        }
      }
      if (p.overcharged) {
        for (let i = 0; i < 28; i++) {
          const a = time * 9 + i * 2.4, h = .11 * Math.sin(i * 5 + time * 4);
          const r = Math.sqrt(.154 ** 2 - h * h), z = p.z + r * Math.cos(a);
          const d = .012 + .007 * Math.sin(i + time * 49);
          const stream = z < 0 ? bits : dust;
          stream.put(p.x + r * Math.sin(a), p.y + h, z, d * 2.4, d, d, i % 2 ? 0xff7512 : 0xffdc3b, 0, a);
        }
      }
      if (p.phase === 'out' && (p.meteor || p.rhythmStreak >= 3)) {
        const n = p.meteor ? 34 : 21;
        for (let i = 0; i < n; i++) {
          const u = (i + time * 80) % n / n, a = i * 2.4, r = .144 * (1 - u);
          const z = p.z + .09 + u * (p.meteor ? .55 : .34), d = .026 * (1 - u);
          const stream = z < 0 ? bits : dust;
          stream.put(p.x + r * Math.sin(a) - p.vx * u * .065, p.y + r * Math.cos(a),
            z, d, d, d * 3.5, p.meteor && i % 2 ? 0xff6a18 : 0xffd44d);
        }
      }
      if (p.phase === 'held') {
        grip(p, pads, dt, time);
        aim(p, scene, time, eye);
      } else strain = 0;
      for (let i = 0; i < trails.length; i++) {
        const s = trails[i];
        if (s.age >= .56) continue;
        s.age += dt;
        for (let j = 0; j < 8; j++) {
          const u = (s.age - .019 * j) / .42;
          if (u <= 0 || u >= 1) continue;
          const target = s.target || p;
          const z = s.z + (target.z - s.z) * u;
          const k = .032 - .003 * j, lift = Math.sin(Math.PI * u);
          const stream = z < 0 ? bits : dust;
          stream.put(s.x + (target.x - s.x) * u + lift * .09 * Math.cos(i + 6 * u),
            s.y + (target.y - s.y) * u + lift * .23, z, k, k, k * 1.8, s.color, u * 8);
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
        s.x += dt * s.vx; s.y += dt * s.vy; s.z += dt * s.vz;
        const k = s.scale * Math.min(1, s.life * 6);
        const stream = s.z < 0 ? bits : dust;
        stream.put(s.x, s.y, s.z, k, k * 1.75, k * .53, s.color, i + time * 12, time * 8, i);
      }
      for (let i = 0; i < waves.length; i++) {
        const r = waves[i];
        if (r.age >= .4) continue;
        r.age += dt;
        const k = .08 + Math.min(1, r.age / .4) * (r.radius - .08);
        const stream = r.z < 0 ? rings : roomRings;
        stream.put(r.x, r.y, r.z, k, k, k);
      }
      bits.flush(); dust.flush(); rings.flush(); roomRings.flush(); smoke.flush(); arrows.flush();
    },
  };
}
