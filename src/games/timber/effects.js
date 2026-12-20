import * as T from 'three';
import { sauce, splashes, extraDrops } from './mess.js';
import { gloss, paint, pool, PAT } from './art.js';
import { pendulum, launch, step, RADIUS } from './pendulum.js';

const COLORS = [0xffce45, 0xff5fa8, 0xfffac2, 0x21dac5, 0x9b7bff];
const SIZE = 384;
const SUGAR = [0xff2966,0xffd43f,0xfdf1db,0x36ffdd,0x9643ff,0x9eee34];
const FESTIVAL = [0xffca35, 0x46faff, 0xff5fa8, 0x35ff9e];

// The dry and wet parts of each recipe follow different arcs.
const CRUMBS = { cupcake:0x9d4525, shortcake:0xffc671, smore:0x8f331a, twist:0xffe0d2,
  brownie:0x682717, sandwich:0x411527, macaron:0xffc38b, roll:0xffbc51,
  sundae:0xffd126, pancake: 0xffbb56, waffle: 0xe88c31, wafer: 0xffc362,
  candybar: 0x722814, cake: 0xffefb1, donut: 0xffa84c };
const FILLING = { melon:0xff1748, shortcake:0xfa134d, smore:0xffefce,
  twist:0xfc6595, cupcake:0xff94bf, strawberry:0xfd1649, blueberry:0x8238ea,
  citrus:0xffb20d, orange:0xff8907, brownie:0x9c4013, sandwich:0xffefdf, roll:0xe51b56, jam:0xfe1259,
  sundae:0xff84a6, pudding:0xcf4a0e, macaron:0xff3672, pancake: 0xdd5a0b, syrup: 0xce4504, cake: 0xff2462,
  candybar: 0xffcb65, wafer: 0xfff2df, waffle: 0xffe78e };

function filling(food, b) {
  if (food === 'soda') return b.color === 0xff5cb3 ? 0xff357c : 0x35d5ff;
  if (food === 'twist') return SUGAR[(b.id+1)%SUGAR.length];
  return FILLING[food] ?? b.color;
}

// Room particles clip at the glass, recessed ones never leave the portal.
export function effects(root, floor, halfWidth, audio, glass, mood, stains) {
  const speck = paint();
  speck.add(new T.OctahedronGeometry(.5), 0xffffff, 0, 0, 0);
  const geo = speck.geometry();
  const bits = pool(root, geo, gloss(mood, glass, { clipSide: 'far', vertexColors: false }), SIZE + 360);
  const drops = pool(root, new T.SphereGeometry(.5, 8, 5), bits.mesh.material, SIZE + extraDrops + 48);
  const ribbons = sauce(drops,floor,halfWidth,stains);
  const crowns = splashes(root,drops,floor,halfWidth,stains);
  drops.mesh.name = 'Filling';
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

  function crumble(b, direct, contact = false) {
    const food = b.skin ?? b.food;
    const dry = CRUMBS[food], wet = filling(food,b);
    const sticky = !dry || food === 'cake' || food === 'sundae' || food === 'roll' ||
      food === 'shortcake' || food === 'cupcake' || food === 'smore';
    const candy = food === 'donut' || food === 'macaron' || food === 'cupcake' ||
      food === 'cake' || food === 'twist' || food === 'sundae';
    const maple = contact && food === 'pancake' && (!b.supports.length || !(b.id % 2));
    if (direct && (sticky || maple || candy) && b.y>floor-.04) {
      if (contact || sticky) crowns.splash(b,wet,contact);
      if (contact || food !== 'smore') ribbons.fling(b,wet,false,contact);
    }
    const count = direct ? (sticky ? 26 : 17) + (contact ? 5 : 0) : 5;
    for (let i = 0; i < count; i++) {
      const s = sparks[next++ % SIZE], a = i * 2.4 + b.id;
      const sprinkle = candy && i%3 === 1;
      const liquid = !sprinkle && (!dry || i % (sticky ? 2 : 5) === 0);
      const speed = (contact ? 1.14 : direct ? .9 : .35) * (.54 + .13 * (i % 6));
      const x = Math.cos(a), z = Math.sin(a);
      s.x = b.x + x * b.hx * .83; s.y = b.y + .36 * b.hy; s.z = b.z + z * b.hz * .83;
      const carry = contact ? (liquid ? .52 : .37) : .23;
      s.vx = x * speed + b.vx * carry; s.vz = z * speed + b.vz * carry;
      s.vy = speed * (.52 + .27 * (i % 5));
      if (direct && liquid && i===0 && b.vz>.3) s.vz+=1.55;
      s.life = .34 + (liquid ? .25 : 0) + .026 * (i % 7);
      s.scale = (liquid ? .027 : .016) * (.67 + .2 * (i % 5));
      s.pattern = liquid ? PAT.drop : sprinkle ? PAT.sugar : PAT.crumb;
      if (sprinkle) s.color = SUGAR[(i+b.id+Math.floor(i/3))%6];
      else if (liquid) s.color = dry && i%4===2 ? 0xffefcf : wet;
      else s.color = i % 3 ? dry : 0xffe9b7;
    }
  }

  // The sight replays a release into scratch state. The same tangent
  // impulse, midpoint integration and capsule tests run during play.
  const ghost = pendulum(halfWidth / .475, 0, 2.4);
  const prev = new T.Vector3(), hitAt = new T.Vector3();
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
        if (first) hitAt.copy(ghost);
      }
      travel += prev.distanceTo(ghost);
      if (travel >= .098) {
        travel -= .098;
        const size = .011 + .007 * p.prog + .003 * Math.sin(dots - time * 9);
        const big = ++dots % 3 === 0;
        put(ghost.x, ghost.y, ghost.z, size * (big ? 1.6 : 1), size, size * (big ? 1.6 : 1),
          big && p.overcharged ? 0xff9115 : 0xffdb62);
      }
      if (ghost.phase !== 'out') break;
    }
    if (first) {
      // A target ring stands where the ball will strike, at strike height,
      // so raising the ball visibly moves the hit up the tower.
      const t = .11 + .012 * Math.sin(time * 10);
      rings.put(hitAt.x, hitAt.y, Math.max(hitAt.z, first.z + first.hz + .01), t, t, t, 0xffffff);
      rings.put(hitAt.x, hitAt.y, Math.max(hitAt.z, first.z + first.hz + .01), .7 * t, .7 * t, t, 0xff5fa8);
      const r = Math.min(.18, Math.max(.10, first.hx + .036)) + .009 * Math.sin(time * 8);
      rings.put(first.x, floor + .006, first.z, r, r, r, 0xffffff, Math.PI / 2);
      rings.put(first.x, floor + .007, first.z, .86 * r, .86 * r, r, 0xff8ad8, Math.PI / 2);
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
      for (let j = 0; j < 10; j++) {
        const t = j * .628 + time * .6;
        put(a.x + r * Math.cos(t), a.y + r * Math.sin(t), a.z, .006, .006, .006, 0xffe8ac);
      }
      const length = Math.max(.03, Math.min(.09, d - RADIUS));
      for (let j = 0; j < 6; j++) {
        const u = (j + (time * 6) % 1) / 6 * length / Math.max(.01, d);
        const size = (.006 + .007 * k) * (1 - .08 * j);
        put(a.x + dx * u, a.y + dy * u, a.z + dz * u, size, size, size, 0xffdf79);
      }
    }
    strain += dt * (12 + k * 28);
    while (strain >= 1) {
      strain--;
      burst(shackle, 1, .26 + .47 * k, 0xffd84a);
    }
  }

  function snap(p, pads) {
    burst(shackle, 18, .86, 0xffd84a);
    for (let i = 0; i < pads.length; i++) {
      if (pads[i].released) burst(pads[i], 11, .64, p.meteor ? 0xff7512 : 0xffe98c);
    }
    ring(p, (.24 + .11) * (1 + .3 * p.peakProg), 0xffda49);
  }

  function ring(b, radius, color = 0xffda49) {
    const r = waves[wave++ % waves.length];
    r.x = b.x; r.y = b.y; r.z = Math.min(-.02, b.z + .08); r.age = 0; r.radius = radius; r.color = color;
  }

  const SPLAT = { boing: 0xb8ff6a, gong: 0xff9ee0 };
  // Syrup, jam and frosting land on the counter as splats.
  function splat(x, z, r, color, vx, vz) {
    stains.splat(Math.max(r - halfWidth, Math.min(halfWidth - r, x)),
      Math.max(-2.45 + r, Math.min(-.55 - r, z)), r, color, vx, vz);
  }
  return {
    splat, crumble,
    dust, shackle, snap, burst, billow, ring,
    get fired() { return fired; },
    reset() {
      stains.reset();
      ribbons.reset();
      crowns.reset();
      for (const s of puffs) s.age=1;
      for (const r of waves) r.age=1;
      for (let i = 0; i < SIZE; i++) sparks[i].life = 0;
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
      if (type === 'clatter' && speed > 1.4 && !CRUMBS[b.skin ?? b.food]) {
        splat(b.x, b.z, .083, filling(b.skin ?? b.food,b));
      } else if (type === 'boing') splat(b.x, b.z, .17, SPLAT.boing);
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
        const soda = filling('soda',b);
        splat(b.x,b.z,.17,soda);
        crowns.splash(b,soda,true);
        ribbons.fling(b,soda,true);
        burst(b, 40, 1.4, soda,PAT.drop,.88);
        billow(b, 10, .101, soda===0xff357c ? 0xffdae7 : 0xe8fdff);
      } else if (type === 'impact') billow(b, primary ? 5 : 2, .042, 0xffd78c);
      else if (type === 'clatter' && speed > 1.6) billow(b, 3, .038, 0xffdeac);
      else if (type === 'spin') burst(b, 22, 1.15, -1, PAT.sprinkle);
      else if (type === 'pickup') {
        const a = trails[trail++ % trails.length];
        a.x = b.x; a.y = b.y; a.z = b.z; a.age = 0;
        a.color = 0xff4a1a;
      }
    },
    update(dt, time, p, scene, night, encore, pads, eye) {
      const blocks = scene.blocks;
      bits.clear(); drops.clear(); rings.clear();
      festival(time, encore);
      crowns.update(dt);
      ribbons.update(dt,blocks);
      if (night > .35) {
        // Disco fireflies drift over the counter at night.
        for (let i = 0; i < 18; i++) {
          const a = time * (.3 + .05 * (i % 5)) + i * 2.1;
          const d = .012 * night * (.7 + .3 * Math.sin(time * 5 + i));
          bits.put(halfWidth * .9 * Math.sin(a * .7 + i), floor + .25 + .5 * (.5 + .5 * Math.sin(a + i * 1.3)),
            -1.5 + .8 * Math.cos(a * .9 + i), d, d, d, FESTIVAL[i % 4], 0, 0, 0, null, PAT.sprinkle);
        }
      }
      if (p.overcharged) {
        for (let i = 0; i < 28; i++) {
          const a = time * 9 + i * 2.4, h = .11 * Math.sin(i * 5 + time * 4);
          const r = Math.sqrt(.154 ** 2 - h * h), z = p.z + r * Math.cos(a);
          const d = .012 + .007 * Math.sin(i + time * 49);
          put(p.x + r * Math.sin(a), p.y + h, z, d * 2.4, d, d, i % 2 ? 0xff7512 : 0xffdc3b, 0, a);
        }
      }
      if (p.phase === 'out' && (p.meteor || p.rhythmStreak >= 3)) {
        const n = p.meteor ? 34 : 21;
        for (let i = 0; i < n; i++) {
          const u = (i + time * 80) % n / n, a = i * 2.4, r = .144 * (1 - u);
          const z = p.z + .09 + u * (p.meteor ? .55 : .34), d = .026 * (1 - u);
          put(p.x + r * Math.sin(a) - p.vx * u * .065, p.y + r * Math.cos(a),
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
          const target = p;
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
        drops.put(s.x + .24*u*Math.cos(s.a), s.y + .21*u, s.z + .19*u*Math.sin(s.a),
          k, k*.87, k, s.color, s.a, u*3, 0, null, PAT.jello);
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
        const liquid = s.pattern === PAT.drop;
        s.vy -= dt * (liquid ? 7.8 : 4);
        s.x += dt * s.vx; s.y += dt * s.vy; s.z += dt * s.vz;
        if (s.y < floor && Math.abs(s.x) < halfWidth && s.z < -.55 && s.z > -2.45) {
          if (liquid) {
            splat(s.x, s.z, s.scale * 1.72, s.color, s.vx, s.vz);
            if (s.vy < -1.15 && i%3===0) {
              s.vx *= .68; s.vz *= .68; s.vy *= -.32;
              s.y=floor+.007; s.scale*=.52;
              continue;
            }
            s.life = 0;
            continue;
          }
          s.y = floor; s.vy *= -.3;
        }
        if ((liquid || s.pattern === PAT.crumb || s.pattern === PAT.sugar) && s.z >= 0) {
          if (liquid) stains.glassDrop(s.x,s.y,s.scale,s.color);
          s.life = 0;
          continue;
        }
        const k = s.scale * Math.min(1, s.life * 6);
        if (liquid) {
          ribbons.bead(s.x,s.y,s.z,k,k*(1+.31*Math.abs(s.vy)),s.color,s.vx,s.vy,s.vz);
        } else if (s.pattern===PAT.sugar) {
          bits.put(s.x,s.y,s.z,k*.91,k*2.52,k*.85,s.color,time*11,i,time*19+i,null,PAT.sugar);
        } else put(s.x, s.y, s.z, k, k * 1.75, k * .53, s.color, i + time * 12, time * 8, i, s.pattern);
      }
      for (let i = 0; i < waves.length; i++) {
        const r = waves[i];
        if (r.age >= .4) continue;
        r.age += dt;
        const k = .08 + Math.min(1, r.age / .4) * (r.radius - .08);
        rings.put(r.x, r.y, r.z, k, k, k, r.color);
      }
      bits.flush(); drops.flush(); dust.flush(); rings.flush();
    },
  };
}
