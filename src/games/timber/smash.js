import * as T from 'three';
import { gloss, mesh, paint, PAT, pool } from './art.js';

const SIZE = .045, CHUNKS = 144;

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
const wedges = { pancake:0xffbd66, sandwich:0x693657, citrus:0xffc429, macaron:0xffffff,
  cake:0xffa18a, donut:0xffde81, shortcake:0xffc576, melon:0xff204d, cupcake:0xffaba3, roll:0xffc05c };
const chips = { smore:0xfaaf57, twist:0xfff9d5, jello:0xffffff, brownie:0x7f3623, candybar:0x853721, wafer:0xffce77, waffle:0xffba44 };
const flavours = { melon:PAT.melon, shortcake:PAT.layer, cupcake:PAT.layer, roll:PAT.layer,
  smore:PAT.smore, jello:PAT.jello, wafer:PAT.wafer, waffle:PAT.wafer, cake:PAT.layer,
  macaron:PAT.layer, sandwich:PAT.layer };
const strands = [0xff4377,0x26dfed,0xffe368,0xfff4dc];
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
    (c, x, y, z) => c.setHex(Math.abs(y) > .04 ? 0xe3bea6 : Math.hypot(x, z) > .46 ? 0xffddc2 : 0xfffbee),
    0, 0, 0, 1, 1, 1, -Math.PI / 2);
  const parts = pool(root, a.geometry(), gloss(mood, glass, { clipSide: 'far' }), CHUNKS);
  parts.mesh.name = 'BrokenPancakes';
  // A chipped corner and a pale, toasted seam on each broken biscuit.
  const chipMesh = new T.BoxGeometry(1,1,1,1,3,1), pos = chipMesh.attributes.position;
  for (let i=0; i<pos.count; i++) {
    if (pos.getX(i)>0 && pos.getZ(i)>0) pos.setX(i,.18 + .22*pos.getY(i));
  }
  chipMesh.computeVertexNormals();
  const biscuit = paint();
  biscuit.add(chipMesh, (c,x,y) => c.setScalar(Math.abs(y)<.3 ? 1.6 : .79), 0,0,0);
  const shards = pool(root,biscuit.geometry(),parts.mesh.material, CHUNKS);
  shards.mesh.name = 'BrokenBiscuit';
  const pieces = Array.from({ length: CHUNKS }, () => ({
    visibleAt:0, chip:false, color:0, pattern:0, thickness:0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, life: 0, size: 0, roll: 0, spin: 0,
  }));
  // Reserve part of the pool for the first punch through the tower. Falling
  // debris can keep breaking without replacing every piece of that hit.
  const directSlots = 48;
  let next = 0, punched = 0;
  return {
    reset() { for (const q of pieces) q.life=0; },
    split(b, visibleAt = 0) {
      const food = b.skin ?? b.food;
      const chip = chips[food];
      if ((!chip && !wedges[food]) || b.y < floor - .1) return;
      const speed = Math.hypot(b.vx,b.vz);
      const fan = visibleAt ? Math.min(.68,speed*.2) / Math.max(.01,speed) : 0;
      const length = Math.max(b.w,b.h,b.d);
      const count = chip ? Math.min(14,6 + 2*Math.floor(length/.22)) : 6;
      const cos=Math.cos(b.rz), sin=Math.sin(b.rz);
      for (let i = 0; i < count; i++) {
        const slot = visibleAt ? punched++ % directSlots : directSlots + next++ % (CHUNKS-directSlots);
        const q = pieces[slot], t = i * Math.PI / 3 + b.id * 2.4;
        q.visibleAt = visibleAt;
        q.x = b.x + (visibleAt ? b.vx*.02 : 0); q.y = b.y; q.z = b.z + (visibleAt ? b.vz*.02 : 0);
        q.chip = !!chip;
        q.pattern = flavours[food] ?? (chip ? PAT.crumb : PAT.wedge);
        q.color = food==='twist' ? strands[i%4] : food==='jello' || food==='macaron' ? b.color : chip || wedges[food];
        if (chip) {
          // Split along the tilted plank, including the far end of a span.
          const u = (i+.5)*2/count-1;
          const x = (length===b.w ? u : Math.cos(t)*.72)*b.hx;
          const y = (length===b.h ? u : Math.sin(t)*.72)*b.hy;
          q.x += x*cos-y*sin;
          q.y += x*sin+y*cos;
          q.z += (length===b.d ? u : Math.sin(t+.5)*.72)*b.hz;
        }
        // Split around the stroke. The return pass sends pieces forward.
        const side = fan * (i % 2 ? 1 : -1) * (.6 + .17*(i%3));
        q.vx = b.vx * .48 + .56 * Math.cos(t) - side*b.vz;
        q.vy = .48 + .18 * (slot % 5) + Math.min(.6, .15 * Math.abs(b.vy));
        q.vz = b.vz * .46 - .56 * Math.sin(t) + side*b.vx;
        q.yaw = t; q.roll = b.rx; q.spin = (i % 2 ? -1 : 1) * (5 + slot % 8);
        q.size = chip ? Math.min(.316,Math.max(.121,length*.65,b.w)) : Math.min(.213,b.w);
        q.thickness = chip ? .151+.031*(slot%4) : Math.min(2.25,b.h*7.6/q.size);
        q.life = .58 + .067 * (slot % 7);
      }
    },
    draw(dt, time, marks) {
      parts.clear(); shards.clear();
      for (let i = 0; i < CHUNKS; i++) {
        const q = pieces[i];
        if (q.life <= 0) continue;
        // Reveal on the same frame that the squashed skin disappears.
        if (time < q.visibleAt) continue;
        if ((q.life -= dt) <= 0) continue;
        q.x += dt * q.vx; q.z += dt * q.vz; q.y += dt * (q.vy -= 7.8 * dt);
        const k = q.size * Math.min(1, q.life * 5);
        const surface = floor + k*q.thickness*(q.chip ? .5 : .05);
        if (q.y < surface && q.vy < 0 && Math.abs(q.x) < half && q.z > -2.45 && q.z < -.55) {
          q.y = surface;
          if (q.vy < -.54) {
            q.vy *= -.34; q.spin *= .56; q.vx *= .76; q.vz *= .76;
          } else {
            const drag = Math.exp(-9*dt);
            q.vy = q.spin = 0;
            q.vx *= drag; q.vz *= drag; q.roll *= drag;
          }
        }
        q.roll += q.spin * dt;
        if (!q.chip && q.y < floor+.088 && q.y > floor && !(i%2)) {
          const offset = k*.28;
          marks.shadow(q.x+offset*Math.cos(q.yaw), q.z-offset*Math.sin(q.yaw), k*.26);
        }
        if (q.chip) {
          shards.put(q.x,q.y,q.z,k*(.29+.042*(i%3)),k*q.thickness,k*.245,q.color,q.roll,q.yaw,q.roll*.41,null,q.pattern);
        } else {
          parts.put(q.x,q.y,q.z,k,k*q.thickness,k,q.color,q.roll,q.yaw,q.roll*.41,null,q.pattern);
        }
      }
      parts.flush(); shards.flush();
    },
  };
}
