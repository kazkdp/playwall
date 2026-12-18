import * as T from 'three';
import { MAX_BLOCKS } from './collapse.js';
import { paint, finish, pool } from './art.js';

const WHITE = 0xffffff, IRON = 0x413849, GOLD = 0xffd264;
const KINDS = ['timber', 'stone', 'roof', 'domino', 'gong', 'keg'];
const FACE = Math.PI / 2;

function shape(kind) {
  const a = paint();
  switch (kind) {
    case 'timber':
      a.soft(WHITE, 0, 0, 0, 1, 1, 1);
      for (const s of [-1, 1]) {
        a.box(0xb9a795, s * .413, 0, 0, .055, 1.015, 1.012);
        a.box(0x76604a, s * .413, 0, .512, .031, .12, .02);
      }
      break;
    case 'stone':
      a.soft(WHITE, 0, 0, 0, .986, .977, .992);
      break;
    case 'roof': {
      const triangle = new T.Shape();
      triangle.moveTo(-.5, -.5); triangle.lineTo(.5, -.5);
      triangle.lineTo(0, .5); triangle.closePath();
      a.add(new T.ExtrudeGeometry(triangle, { depth: .96, bevelThickness: .02,
        bevelSize: .012, bevelSegments: 1 }), WHITE, 0, 0, -.48);
      a.box(0x9e816c, 0, -.45, 0, 1.05, .11, 1.03);
      break;
    }
    case 'domino':
      a.soft(WHITE, 0, 0, 0, 1, 1, 1);
      break;
    case 'gong':
      for (const s of [-1, 1]) a.box(IRON, s * .24, .39, 0, .038, .24, .083);
      a.drum(0xd88823, 0, -.085, 0, .98, .45, .795, FACE);
      a.ring(GOLD, 0, -.085, .2, 1, .824, .83);
      a.ring(0x9f431f, 0, -.085, .243, .59, .49, .48);
      a.oval(GOLD, 0, -.085, .25, .36, .303, .5);
      break;
    case 'keg':
      a.drum(0xe34b28, 0, -.055, 0, .94, .875, .94);
      for (const s of [-1, 1]) a.drum(IRON, 0, -.055 + s * .297, 0, 1, .13, 1);
      a.drum(0xffca62, 0, .441, 0, .087, .13, .093, 0, 0, -.29);
      for (let i = 0; i < 3; i++) a.box(0xfff2b9, 0, -.045, .48, .41, .082, .035, 0, 0, i * Math.PI / 3);
      break;
  }
  return a.geometry();
}

// Keystone by keystone, from the footings to the roof. The same scale
// attaches a perched Brikkin to the rising platform.
export const BUILD = 1.4;
export function rise(b, floor, age) {
  if (age >= BUILD) return 1;
  const t = Math.min(1, Math.max(0, (age - (b.y - b.hy - floor) * 1.13 - (b.id % 5) * .029) / .41));
  return 1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;
}

export function toys(root, floor) {
  const models = {}, wood = finish(.08), brass = finish(.64);
  for (const kind of KINDS) models[kind] = pool(root, shape(kind), kind === 'gong' ? brass : wood, MAX_BLOCKS);
  const dots = paint();
  dots.box(0xffefb2, 0, 0, .509, .78, .02, .026);
  for (const s of [-1, 1]) {
    dots.drum(0xfff3c9, s * .185, .26 + s * .065, .51, .185, .045, .12, FACE);
    dots.drum(0xfff3c9, s * .185, -.26 + s * .09, .51, .185, .045, .12, FACE);
  }
  const pips = pool(root, dots.geometry(), wood, MAX_BLOCKS);
  const contact = paint();
  contact.drum(0x925133, 0, 0, 0, 1, 1, 1);
  const shade = finish(0, true, true);
  shade.transparent = true; shade.opacity = .29; shade.depthWrite = false;
  const shadows = pool(root, contact.geometry(), shade, MAX_BLOCKS);

  return function draw(blocks, age) {
    for (let i = 0; i < KINDS.length; i++) models[KINDS[i]].clear();
    pips.clear(); shadows.clear();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.gone) continue;
      const k = rise(b, floor, age);
      if (k < .001) continue;
      const y = b.y - (1 - k) * b.hy;
      const tint = b.kind === 'keg' || b.kind === 'gong' ? WHITE : b.color;
      models[b.kind].put(b.x, y, b.z, b.w * k, b.h * k, b.d * k, tint, b.rx, b.ry, b.rz);
      if (b.kind === 'domino') pips.put(b.x, y, b.z, b.w * k, b.h * k, b.d * k, WHITE, b.rx, b.ry, b.rz);
      if (y - b.hy < floor + .08 && y > floor && b.z < -.64 && b.z > -2.34 && !b.awake) {
        shadows.put(b.x, floor + .001, b.z, b.w * 1.3 * k, .001, b.d * 1.24 * k);
      }
    }
    for (let i = 0; i < KINDS.length; i++) models[KINDS[i]].flush();
    pips.flush(); shadows.flush();
  };
}
