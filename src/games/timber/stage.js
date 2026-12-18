import * as T from 'three';
import { mesh, paint, gloss, PAT } from './art.js';

export const BACK = -2.45, FRONT = -.55;

// The recessed world owns stencil bit 0x80. The mask draws first.
function opening(root, PW, PH) {
  const inset = .004, x = PW / 2 - inset, y = PH / 2 - inset;
  const r = Math.min(.05, Math.min(PW, PH) * .08) - inset;
  const s = new T.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI);
  const mask = mesh(root, new T.ShapeGeometry(s, 6), new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 128, stencilWriteMask: 0x80,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
  }));
  mask.name = 'PortalMask';
  mask.renderOrder = -90;
  return mask;
}

// A 190° candy sky around the counter, closed above and below so that no
// lean through the portal finds an edge. Vertex colour carries (u, v).
function dome(floor) {
  const cols = 48, cx = 0, cz = -1.25, radius = 7;
  const rows = [[0, floor - 2.2, 0], [radius, floor - 2.2, 0], [radius, floor + .1, .2],
    [radius, floor + 5.5, 1], [0, floor + 5.5, 1]];
  const pos = [], nor = [], idx = [];
  for (const [r, y] of rows) {
    for (let i = 0; i <= cols; i++) {
      const a = (i / cols - .5) * 190 * Math.PI / 180;
      pos.push(cx + r * Math.sin(a), y, cz - r * Math.cos(a));
      nor.push(0, 0, 1);
    }
  }
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + cols + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const v = y => rows.findIndex(r => r[1] >= y - 1e-6);
  return { g, coords(c, x, y, z) {
    const a = Math.atan2(x - cx, -(z - cz));
    const i = Math.max(0, v(y));
    c.setRGB(.5 + a / Math.PI * .5, rows[i][2], 0);
  } };
}

// A candy-land skyline far behind the counter: gumdrop hills, cupcake
// mountains, giant lollipops and puffy clouds. It joins the stage draw, so
// it costs vertices only. Angles are degrees round the dome's centre.
// Merged pieces read patterns in stage space, so they all stay plain.
const HILLS = [0xff9ed2, 0x9ef0d6, 0xffd98a, 0xc8a8ff, 0x8fd8ff, 0xffb08a, 0xb6f09a];
function candyland(art, floor) {
  const at = (deg, r) => [Math.sin(deg * Math.PI / 180) * r, -1.25 - Math.cos(deg * Math.PI / 180) * r];
  art.state.pattern = PAT.plain;
  // A frosting meadow the counter stands in, so nothing floats.
  const ground = floor - .55;
  art.add(new T.CylinderGeometry(6.9, 6.9, .04, 48), 0xbff2d8, 0, ground - .02, -1.25);
  art.add(new T.CylinderGeometry(2.2, 2.2, .045, 40), 0xffd6ec, 0, ground, -1.6, 1, 1, .7);
  // Two rows of gumdrop hills hide the horizon.
  for (let i = 0; i < 9; i++) {
    const [x, z] = at(-84 + i * 21 + 6 * Math.sin(i * 2.3), 6.3);
    const w = 2.2 + .6 * Math.sin(i * 1.7);
    art.add(new T.SphereGeometry(.5, 20, 10), HILLS[i % HILLS.length], x, ground, z, w, 2.6 + .6 * Math.cos(i), w * .7);
  }
  for (let i = 0; i < 8; i++) {
    const [x, z] = at(-74 + i * 21, 5.5);
    const w = 1.2 + .3 * Math.cos(i * 2.1);
    art.add(new T.SphereGeometry(.5, 20, 10), HILLS[(i + 3) % HILLS.length], x, ground, z, w, 1.3 + .3 * Math.sin(i * 1.3), w * .8);
  }
  // Cupcake mountains with a cherry on top.
  for (const [deg, r, s, k] of [[-38, 5.9, 1.05, 0], [27, 6.1, 1.25, 1], [62, 5.7, .9, 2]]) {
    const [x, z] = at(deg, r), floor = ground + .05;
    art.add(new T.CylinderGeometry(.62, .45, .8, 18), [0xffb35c, 0xff8fb8, 0x9fd8ff][k], x, floor + .35 * s, z, s, s, s);
    art.add(new T.SphereGeometry(.5, 20, 12), [0xfff0f8, 0xfff6c2, 0xd8fff0][k], x, floor + .95 * s, z, 1.45 * s, .9 * s, 1.45 * s);
    art.oval(0xff1744, x, floor + 1.45 * s, z, .3 * s, .3 * s, .3 * s);
  }
  // Giant lollipops on striped sticks.
  for (const [deg, r, h, color] of [[-58, 4.6, 2.3, 0xff3d7f], [-12, 5, 2.8, 0x3dc8ff], [44, 4.5, 2.1, 0xffd23d]]) {
    const [x, z] = at(deg, r), floor = ground + .2;
    art.drum(0xfff8ff, x, floor + h / 2 - .2, z, .07, h, .07);
    const face = Math.atan2(-x, -1.25 - z), y = floor + h - .2;
    art.add(new T.CylinderGeometry(.5, .5, .14, 28), color, x, y, z, 1, 1, 1, 0, face + Math.PI / 2, Math.PI / 2);
    // Candy rings on the face read as a swirl from across the room.
    for (const [r, c] of [[.36, 0xffffff], [.2, color], [.08, 0xffffff]]) {
      art.add(new T.TorusGeometry(r, .045, 6, 28), c, x + Math.sin(face) * .08, y, z + Math.cos(face) * .08, 1, 1, 1, 0, face, 0);
    }
  }
  // Puffy cotton-candy clouds.
  art.state.pattern = PAT.plain;
  for (const [deg, r, y, color] of [[-50, 5.2, 2.6, 0xffe4f4], [-5, 5.6, 3.1, 0xffffff], [38, 5, 2.4, 0xe6f2ff], [70, 5.4, 3, 0xfff0e0]]) {
    const [x, z] = at(deg, r);
    for (let i = 0; i < 4; i++) {
      const u = i - 1.5, puff = .55 + .2 * Math.cos(i * 2);
      art.oval(color, x + u * .42, floor + y + .12 * Math.cos(i * 1.7), z, puff * 1.3, puff, puff);
    }
  }
}

// One draw for the sky and the whole butcher-block and marble counter.
export function stage(root, PW, PH, floor, mood, glass) {
  const mask = opening(root, PW, PH);
  const art = paint(), half = PW * .475, depth = FRONT - BACK, mid = (FRONT + BACK) / 2;
  const sky = dome(floor);
  art.state.pattern = PAT.sky;
  art.add(sky.g, sky.coords, 0, 0, 0);
  art.state.pattern = PAT.butcher;
  art.soft(0xf0b27a, 0, floor - .035, mid, half * 2, .07, depth);
  art.state.pattern = PAT.marble;
  art.soft(0xfbe3f1, 0, floor - .62, mid + .02, half * 2 - .03, 1.1, depth - .03);
  // Candy-striped front lip and a white bull-nose under the block edge.
  art.state.pattern = PAT.plain;
  art.add(new T.CylinderGeometry(.022, .022, half * 2, 12), 0xfffaf4, 0, floor - .085, FRONT + .006,
    1, 1, 1, 0, 0, Math.PI / 2);
  const stripes = Math.max(6, Math.round(half * 2 / .07));
  const colors = [0xff5fa8, 0xfff7fb, 0x4fe3c9, 0xfff7fb];
  for (let i = 0; i < stripes; i++) {
    const w = half * 2 / stripes;
    art.box(colors[i % 4], -half + w * (i + .5), floor - .17, FRONT + .012, w, .14, .02, 0, 0, .0);
  }
  art.drum(0xffd35c, 0, floor - .25, FRONT + .016, .018, half * 2, .018, 0, 0, Math.PI / 2);
  candyland(art, floor);
  const geometry = art.geometry();
  const body = mesh(root, geometry, gloss(mood, glass));
  body.name = 'CandyCounter';
  body.frustumCulled = false;
  return { mask, body, half };
}
