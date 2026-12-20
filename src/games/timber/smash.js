import * as T from 'three';
import { gloss, mesh, paint, PAT, pool } from './art.js';

const SIZE = .082, CHUNKS = 96;

// A striped jam button with an inset gold star. Its shallow stand touches
// the counter even if an earlier swing removed the food behind it.
export function button(root, mood, glass, floor) {
  const a = paint(), flash = { value: 0 };
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const t = i * Math.PI / 5, r = i % 2 ? .27 : .53;
    if (i) star.lineTo(Math.sin(t) * r, Math.cos(t) * r);
    else star.moveTo(0, r);
  }
  a.state.pattern = PAT.drop;
  a.add(new T.CylinderGeometry(1, .94, .25, 40), 0xde123f, 0, 0, 0, 1, 1, 1, Math.PI / 2);
  a.add(new T.TorusGeometry(.91, .091, 8, 40), 0xfff6dd, 0, 0, .112);
  a.add(new T.TorusGeometry(.707, .032, 6, 40), 0xffb423, 0, 0, .134);
  a.add(new T.ExtrudeGeometry(star, { depth: .07, bevelSize: .03, bevelThickness: .044,
    bevelSegments: 3 }), 0xffd632, 0, 0, .16);
  const badge = mesh(root, a.geometry(), gloss(mood, glass, { flash }));
  badge.name = 'JamStar';
  const pole = paint();
  pole.drum(0xfff1c5, 0, .5, 0, .024, 1, .024);
  for (let i = 0; i < 6; i++) pole.drum(0xf3295c, 0, (i + .5) / 6, 0, .026, .08, .026);
  pole.drum(0xffbd19, 0, .046, 0, .10, .09, .10);
  const base = mesh(root, pole.geometry(), badge.material);
  base.name = 'StarStand';
  return {
    draw(at, t, visible, scale) {
      badge.visible = base.visible = visible;
      if (!visible) return;
      const pulse = (.5 + .5 * Math.sin(t * 5)) ** 4;
      badge.position.copy(at);
      badge.rotation.set(-.23, 0, .085 * Math.sin(t * 3));
      badge.scale.setScalar(SIZE * scale * (1 + .10 * pulse));
      flash.value = .08 + .24 * pulse;
      base.position.set(at.x, floor, at.z);
      base.scale.y = at.y - floor;
    },
    // Only the centre of the ball passing through the gold star counts.
    // Interpolate at the plate so either direction works at any frame rate.
    hit(at, prev, p, scale) {
      const dz = p.z - prev.z;
      if (!dz) return false;
      const u = (at.z - prev.z) / dz;
      if (u < 0 || u > 1) return false;
      const dx = prev.x + u * (p.x - prev.x) - at.x;
      const dy = prev.y + u * (p.y - prev.y) - at.y;
      return dx * dx + dy * dy <= (SIZE * .55 * scale) ** 2;
    },
  };
}

// Toasted wedges with a pale torn interior. Six wedges initially form one
// disc, then carry the momentum of the stroke with independent tumble.
export function crumbs(root, mood, glass, floor, half) {
  const a = paint(), shape = new T.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(.16, -.104);
  shape.lineTo(.34, -.18);
  shape.absarc(0, 0, .48, -.51, .51, false);
  shape.lineTo(.22, .147);
  shape.closePath();
  a.state.pattern = PAT.crumb;
  a.add(new T.ExtrudeGeometry(shape, { depth: .076, bevelSize: .012, bevelThickness: .012,
    bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -.038),
    (c, x, y, z) => c.setHex(Math.abs(y) > .04 ? 0xd4771d : Math.hypot(x, z) > .46 ? 0xffb34c : 0xffde9d),
    0, 0, 0, 1, 1, 1, -Math.PI / 2);
  const parts = pool(root, a.geometry(), gloss(mood, glass, { clipSide: 'far' }), CHUNKS);
  parts.mesh.name = 'BrokenPancakes';
  const pieces = Array.from({ length: CHUNKS }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, life: 0, size: 0, roll: 0, spin: 0,
  }));
  let next = 0;
  return {
    split(b) {
      if (b.food !== 'pancake' || b.y < floor - .1) return;
      for (let i = 0; i < 6; i++) {
        const q = pieces[next++ % CHUNKS], t = i * Math.PI / 3 + b.id * 2.4;
        q.x = b.x; q.y = b.y; q.z = b.z;
        q.vx = b.vx * .48 + .56 * Math.cos(t);
        q.vy = .48 + .18 * (next % 5) + Math.min(.6, .15 * Math.abs(b.vy));
        q.vz = b.vz * .46 - .56 * Math.sin(t);
        q.yaw = t; q.roll = b.rx; q.spin = (i % 2 ? -1 : 1) * (5 + next % 8);
        q.size = b.w; q.life = .4 + .033 * (next % 7);
      }
    },
    draw(dt) {
      parts.clear();
      for (let i = 0; i < CHUNKS; i++) {
        const q = pieces[i];
        if (q.life <= 0 || (q.life -= dt) <= 0) continue;
        q.x += dt * q.vx; q.z += dt * q.vz; q.y += dt * (q.vy -= 7.8 * dt);
        if (q.y < floor + .013 && Math.abs(q.x) < half && q.z > -2.45 && q.z < -.55) {
          q.y = floor + .013; q.vy *= -.34; q.spin *= .56;
        }
        q.roll += q.spin * dt;
        const k = q.size * Math.min(1, q.life * 5);
        parts.put(q.x, q.y, q.z, k, k * 1.85, k, 0xffffff, q.roll, q.yaw, q.roll * .41, null, PAT.crumb);
      }
      parts.flush();
    },
  };
}
