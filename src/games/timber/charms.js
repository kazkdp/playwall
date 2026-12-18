import * as T from 'three';
import { PAT } from './art.js';

const GOLD = 0xffbd36, EDGE = 0xffed85, INK = 0x38203c, RED = 0xed2939;
const GREEN = 0x10cd8a, IVORY = 0xfff8db, FACE = Math.PI / 2;

// Sculpt in centimetres around each medal's centre. The six attachment
// points also serve as the exact end points of the pickup arcs. The wire
// and medals join the wall hardware draw: medals scale in on the GPU.
export function trophies(art, width, height, mask) {
  const slots = [], medals = [];
  const ages = new Float32Array(6), spacing = width * .112;
  const size = Math.min(.01, spacing / 8);
  // The festoon is bolted into both upper wall corners outside the portal.
  const top = height * .5 - .035, half = width * .5 + .01, z = .03;
  const wireY = x => top - .05 * (1 - (x / half) ** 2);
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const x = half * (i / 12 - 1);
    points.push(new T.Vector3(x, wireY(x), z));
  }
  art.state.pattern = PAT.gold;
  art.state.part = 0;
  art.add(new T.TubeGeometry(new T.CatmullRomCurve3(points), 40, .0026, 6), GOLD, 0, 0, 0);
  for (const x of [-half, half]) {
    art.state.pattern = PAT.iron;
    art.soft(0x3a3348, x, top, .008, .05, .05, .016);
    art.state.pattern = PAT.gold;
    art.drum(GOLD, x, top, z / 2 + .008, .014, z, .014, FACE);
    art.oval(EDGE, x, top, z + .004, .026, .026, .02);
  }
  function relief(color, points, z) {
    const path = new T.Shape();
    for (let i = 0; i < points.length; i += 2) {
      if (!i) path.moveTo(points[i], points[i + 1]);
      else path.lineTo(points[i], points[i + 1]);
    }
    path.closePath();
    art.add(new T.ExtrudeGeometry(path, { depth: .46, bevelSize: .14,
      bevelThickness: .11, bevelSegments: 1 }), color, 0, 0, z);
  }
  function jewel(x, y, z, color) {
    art.add(new T.OctahedronGeometry(.53), color, x, y, z, 1, 1.4, .73);
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * spacing;
    slots.push(new T.Vector3(x, wireY(x) - size * 4.28, z));
    medals.push(new T.Vector4(slots[i].x, slots[i].y, slots[i].z, mask & (1 << i) ? size : 0));
    ages[i] = mask & (1 << i) ? 1 : -1;
    art.state.part = 3 + i;
    art.state.pattern = PAT.plain;
    art.ring(GOLD, 0, 3.23, 0, 1.93, 2.37, 3.1);
    art.drum(EDGE, 0, 4.28, .32, 1.07, .86, 1.07, FACE);
    switch (i) {
      case 0:
        art.soft(0x158ca1, 0, 0, 0, 3.8, 5.54, 1.28);
        art.soft(IVORY, 0, 0, .57, 3.22, 4.98, .33);
        art.box(INK, 0, 0, .77, 3, .18, .11);
        for (const s of [-1, 1]) {
          art.drum(INK, s * .76, 1.3 + s * .54, .81, .74, .18, .74, FACE);
          art.drum(INK, s * .76, -1.3 - s * .54, .81, .74, .18, .74, FACE);
        }
        art.drum(RED, 0, -1.3, .81, .74, .18, .74, FACE);
        break;
      case 1: {
        relief(0xfe561e, [-3, 3, .6, 1, 1, -.9, -2.45, .06, -1, .5], -.58);
        const points = [];
        for (let j = 0; j < 10; j++) {
          const r = j % 2 ? 1.24 : 2.67;
          points.push(.35 + Math.sin(j * Math.PI / 5) * r, -.32 + Math.cos(j * Math.PI / 5) * r);
        }
        relief(GOLD, points, .02); jewel(.35, -.32, .76, IVORY);
        break;
      }
      case 2:
        relief(RED, [.1, 2.95, 2.21, 2.95, .35, .52, 2.04, .52, -1.7, -3.19,
          -.51, -.45, -2.22, -.45], -.16);
        art.box(EDGE, -.18, 1.38, .58, .23, 2.77, .11, 0, 0, -.56);
        break;
      case 3:
        art.add(new T.TorusGeometry(1.24, .44, 6, 18), GOLD, 0, 1.29, 0);
        art.soft(GOLD, 0, -1.59, 0, .79, 3.03, .81);
        for (const y of [-1.49, -2.72]) art.box(EDGE, .79, y, 0, 1.38, .53, .71);
        jewel(0, 1.31, .24, 0x24eaff);
        break;
      case 4:
        for (let j = 0; j < 4; j++) {
          const d = 5.58 - 1.42 * j;
          art.drum([GOLD, GREEN, IVORY, GREEN][j], 0, 0, j * .19, d, .63, d, FACE);
        }
        break;
      case 5:
        relief(GOLD, [-2.63, -1.86, -3.27, 2.2, -1.32, .4, 0, 2.94,
          1.32, .4, 3.27, 2.2, 2.63, -1.86], -.21);
        art.soft(EDGE, 0, -1.93, .05, 5.74, .75, 1.03);
        for (let j = -1; j <= 1; j++) jewel(j * 1.59, -.91, .58, j ? RED : 0x22d4ff);
        break;
    }

  }
  art.state.part = 0;
  return {
    medals,
    unlock(bit) {
      const i = Math.log2(bit);
      ages[i] = 0;
      return slots[i];
    },
    tick(dt) {
      for (let i = 0; i < 6; i++) {
        if (ages[i] < 0 || ages[i] === 1) continue;
        const a = ages[i] = Math.min(1, ages[i] + dt);
        const u = Math.max(0, (a - .32) / .68);
        medals[i].w = size * (1 - Math.cos(u * 14) * (1 - u) ** 5);
      }
    },
  };
}
