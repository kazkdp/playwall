import * as T from 'three';
import { gloss, mesh, paint, PAT, pool } from './art.js';

const SIZE = .045, CHUNKS = 96;

// Bake the hint at its physical size. Even before the first update the
// launcher must never see a metre-radius disc at the glass.
export function button(root, mood, glass) {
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
  const badge = mesh(root, a.geometry().scale(SIZE, SIZE, SIZE), gloss(mood, glass, { flash }));
  badge.name = 'JamStar';
  badge.visible = false;
  return {
    get visible() { return badge.visible; },
    hide() { badge.visible = false; },
    draw(at, t, halfWidth) {
      const pulse = (.5 + .5 * Math.sin(t * 5)) ** 4;
      badge.position.copy(at);
      badge.rotation.z = .085 * Math.sin(t * 3);
      badge.scale.setScalar(Math.min(1, halfWidth * .8 / SIZE) * (1 + .10 * pulse));
      flash.value = .08 + .24 * pulse;
      badge.visible = true;
    },
  };
}

// Toasted wedges with a pale torn interior. Six wedges initially form one
// disc, then carry the momentum of the stroke with independent tumble.
const wedges = { pancake:0xffffff, sandwich:0x693657, citrus:0xfffa50, macaron:0xffffff,
  cake:0xffa18a, donut:0xffde81 };
const chips = { brownie:0x7f3623, candybar:0x853721, wafer:0xffce77, waffle:0xffba44 };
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
  const shards = pool(root,new T.BoxGeometry(1,1,1),gloss(mood,glass,{clipSide:'far',vertexColors:false}), CHUNKS);
  shards.mesh.name = 'BrokenBiscuit';
  const pieces = Array.from({ length: CHUNKS }, () => ({
    chip:false, color:0, thickness:0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, life: 0, size: 0, roll: 0, spin: 0,
  }));
  let next = 0;
  return {
    reset() { for (const q of pieces) q.life=0; },
    split(b) {
      const chip = chips[b.food];
      if ((!chip && !wedges[b.food]) || b.y < floor - .1) return;
      for (let i = 0; i < 6; i++) {
        const q = pieces[next++ % CHUNKS], t = i * Math.PI / 3 + b.id * 2.4;
        q.x = b.x; q.y = b.y; q.z = b.z;
        q.chip = !!chip;
        q.color = chip || (b.food==='macaron' ? b.color : wedges[b.food]);
        if (chip) {
          q.x += Math.cos(t)*b.hx*.76;
          q.y += Math.sin(t)*b.hy*.8;
          q.z += Math.sin(t+.5)*b.hz*.72;
        }
        q.vx = b.vx * .48 + .56 * Math.cos(t);
        q.vy = .48 + .18 * (next % 5) + Math.min(.6, .15 * Math.abs(b.vy));
        q.vz = b.vz * .46 - .56 * Math.sin(t);
        q.yaw = t; q.roll = b.rx; q.spin = (i % 2 ? -1 : 1) * (5 + next % 8);
        q.size = Math.min(.213,b.w);
        q.thickness = Math.min(2.25,b.h*7.6/q.size);
        q.life = .58 + .067 * (next % 7);
      }
    },
    draw(dt) {
      parts.clear(); shards.clear();
      for (let i = 0; i < CHUNKS; i++) {
        const q = pieces[i];
        if (q.life <= 0 || (q.life -= dt) <= 0) continue;
        q.x += dt * q.vx; q.z += dt * q.vz; q.y += dt * (q.vy -= 7.8 * dt);
        if (q.y < floor + .013 && Math.abs(q.x) < half && q.z > -2.45 && q.z < -.55) {
          q.y = floor + .013; q.vy *= -.34; q.spin *= .56;
        }
        q.roll += q.spin * dt;
        const k = q.size * Math.min(1, q.life * 5);
        if (q.chip) {
          shards.put(q.x,q.y,q.z,k*.28,k*(.09+.035*(i%4)),k*.221,q.color,q.roll,q.yaw,q.roll*.41,null,PAT.crumb);
        } else {
          parts.put(q.x,q.y,q.z,k,k*q.thickness,k,q.color,q.roll,q.yaw,q.roll*.41,null,PAT.crumb);
        }
      }
      parts.flush(); shards.flush();
    },
  };
}
