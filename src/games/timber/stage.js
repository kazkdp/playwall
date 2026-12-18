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
  const geometry = art.geometry();
  const body = mesh(root, geometry, gloss(mood, glass));
  body.name = 'CandyCounter';
  body.frustumCulled = false;
  return { mask, body, half };
}
