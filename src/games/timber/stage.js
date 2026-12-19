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
// The scenery shares a depth haze to keep the play pieces in focus.
const HILLS = [0xff9ed2, 0x9ef0d6, 0xffd98a, 0xc8a8ff, 0x8fd8ff, 0xffb08a, 0xb6f09a];
function candyland(art, floor) {
  const at = (deg, r) => [Math.sin(deg * Math.PI / 180) * r, -1.25 - Math.cos(deg * Math.PI / 180) * r];
  art.state.pattern = PAT.scenery;
  // A frosting meadow the counter stands in, so nothing floats.
  const ground = floor - .55;
  art.add(new T.CylinderGeometry(6.9, 6.9, .04, 48), 0x6edaca, 0, ground - .02, -1.25);
  art.add(new T.CylinderGeometry(2.2, 2.2, .045, 40), 0xffafca, 0, ground, -1.6, 1, 1, .7);
  // A low border of candy drops on the far side of the icing path.
  for (let i = -12; i <= 12; i++) {
    const x = i * .27, z = -4.27 - .26*Math.sin(x*2.3);
    const h = .24 + .107*Math.sin(i*2.52);
    art.oval(HILLS[(i+13) % HILLS.length], x, ground, z, .32,h*2,.31);
  }
  // Two rows of gumdrop hills hide the horizon.
  for (let i = 0; i < 9; i++) {
    const [x, z] = at(-84 + i * 21 + 6 * Math.sin(i * 2.3), 6.3);
    const w = 2.2 + .6 * Math.sin(i * 1.7);
    const h = 1.4 + .33 * Math.cos(i);
    art.add(new T.SphereGeometry(.5, 20, 10), HILLS[i % HILLS.length], x, ground, z, w, 2*h, w*.7);
    // Scalloped snowcaps follow the curvature of the gumdrops.
    const cap = new T.SphereGeometry(.51, 32, 7, 0, 2*Math.PI, 0, .84);
    const p = cap.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = Math.atan2(p.getX(k), p.getZ(k));
      const v = Math.acos(Math.min(1, p.getY(k)/.51));
      const t = v + .135 * v*v * Math.cos(9*u + i);
      p.setXYZ(k, .51*Math.sin(t)*Math.sin(u), .51*Math.cos(t), .51*Math.sin(t)*Math.cos(u));
    }
    cap.computeVertexNormals();
    art.add(cap, 0xfff6fa, x, ground, z, w, 2*h, w*.7);
  }
  for (let i = 0; i < 8; i++) {
    const [x, z] = at(-74 + i * 21, 5.5);
    const w = 1.2 + .3 * Math.cos(i * 2.1);
    art.add(new T.SphereGeometry(.5, 20, 10), HILLS[(i + 3) % HILLS.length], x, ground, z, w, 1.3 + .3 * Math.sin(i * 1.3), w * .8);
  }
  // Pleated cupcake liners and tiers of piped buttercream.
  for (const [deg, r, s, k] of [[-33, 4.4, 1.07, 0], [17, 4.95, 1.12, 1], [62, 4.4, .9, 2]]) {
    const [x, z] = at(deg, r);
    const paper = new T.CylinderGeometry(.61, .46, .78, 48);
    const p = paper.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = 1 + .045 * Math.cos(24 * Math.atan2(p.getX(i), p.getZ(i)));
      p.setXYZ(i, p.getX(i)*r, p.getY(i), p.getZ(i)*r);
    }
    const liner = paper.toNonIndexed();
    liner.computeVertexNormals();
    art.add(liner, [0xff9844, 0xf45890, 0x428aff][k], x, ground + .38*s, z, s,s,s);
    for (let i = 0; i < 4; i++) {
      const w = (1.37 - .31*i)*s;
      art.add(new T.SphereGeometry(.5, 20, 9), [0xffecf4, 0xffebac, 0xdcfffa][k],
        x, ground + (.82 + .212*i)*s, z, w, .45*s, w, 0,0,.09*Math.cos(i*3));
    }
    art.oval(0xf31043, x, ground + 1.7*s, z, .33*s,.33*s,.33*s);
    art.drum(0x82234d, x + .055*s, ground + 1.91*s, z, .027*s,.22*s,.027*s,0,0,-.5);
  }
  // Twisted candy ropes, with the flat face pointing towards the play area.
  for (const [deg, r, h, color] of [[-58, 4.6, 2.3, 0xff3d7f], [-14, 4.45, 2.03, 0xff4282], [38, 4.5, 2.1, 0x27bfff]]) {
    const [x, z] = at(deg, r), y = ground + h, face = -deg * Math.PI/180;
    art.drum(0xfff8ff, x, ground + h/2, z, .07, h, .07);
    art.add(new T.CylinderGeometry(.486, .486, .136, 36), color, x, y, z, 1,1,1, 0,face+Math.PI/2,Math.PI/2);
    for (let i = 0; i < 2; i++) {
      const spiral = [];
      for (let j = 0; j <= 60; j++) {
        const t = j/60, a = t*4.7*Math.PI + i*Math.PI, r = .017 + .422*t;
        spiral.push(new T.Vector3(r*Math.cos(a), r*Math.sin(a), .072));
      }
      art.add(new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 72, .049, 7),
        i ? color : 0xfff9eb, x, y, z, 1,1,1,0,face,0);
    }
    art.add(new T.TorusGeometry(.466, .041, 8, 40), color, x,y,z,1,1,1,0,face,0);
  }
  // Puffy cotton-candy clouds.
  art.state.pattern = PAT.scenery;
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
  art.soft(0xe9a369, 0, floor - .035, mid, half * 2, .07, depth);
  art.state.pattern = PAT.marble;
  art.soft(0xfbe3f1, 0, floor - .62, mid + .02, half * 2 - .03, 1.1, depth - .03);
  // Candy-striped front lip and a white bull-nose under the block edge.
  art.state.pattern = PAT.plain;
  art.add(new T.CylinderGeometry(.022, .022, half * 2, 12), 0xfffaf4, 0, floor - .085, FRONT + .006,
    1, 1, 1, 0, 0, Math.PI / 2);
  // Thin vanilla and caramel inlay, flush with the counter.
  for (const side of [-1,1]) {
    art.box(0xb46432, side*(half-.038), floor+.00025, mid, .025,.001,depth-.1);
    art.box(0xffe79e, side*(half-.038), floor+.0005, mid, .014,.001,depth-.101);
  }
  const stripes = Math.max(6, Math.round(half * 2 / .07));
  const colors = [0xff5fa8, 0xfff7fb, 0x4fe3c9, 0xfff7fb];
  for (let i = 0; i < stripes; i++) {
    const w = half * 2 / stripes;
    art.box(colors[i % 4], -half + w * (i + .5), floor - .17, FRONT + .012, w, .14, .02, 0, 0, .0);
  }
  for (let i = 0; i < stripes; i++) {
    const w = half*2/stripes, x = -half + w*(i+.5);
    art.oval(0xfff9de, x, floor-.095, FRONT+.012, w*1.16, .083, .064);
    art.add(new T.SphereGeometry(.5,8,5), i % 2 ? 0xff597c : 0xffba25, x, floor-.104, FRONT+.041, .024,.024,.014);
  }
  art.drum(0xffd35c, 0, floor - .25, FRONT + .016, .018, half * 2, .018, 0, 0, Math.PI / 2);
  candyland(art, floor);
  const geometry = art.geometry();
  const body = mesh(root, geometry, gloss(mood, glass));
  body.name = 'CandyCounter';
  body.frustumCulled = false;
  return { mask, body, half };
}
