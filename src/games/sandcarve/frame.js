// Sand Carve: the diorama frame (Kas 2026-12-08, part 1).
// A chunky frame of dressed sandstone blocks and warm timber beams around the sand, filling the
// wall (layout.js). It is a real box that stands out of the wall: back plate at z = 0, front at
// z = 0.18 m. Inside it is the cave (cave.js); the sand is its front face. The pillars have
// recessed alcoves for the gem sockets (right, then left); the crown sits on the top beam; the marble counter on the
// bottom beam. All of it is merged into one vertex-coloured mesh: one draw call.
import { Mesh, MeshStandardMaterial } from '@iwsdk/core';
import { GeoBuilder, seeded } from './geo-builder.js';
import { slotPositions, MAX_ALCOVES } from './layout.js';

const STONE = [0xc9b393, 0xbca684, 0xd3bf9d, 0xb39a78, 0xc4ab8a];
const MORTAR = 0x6e5f4f;
const TIMBER = [0x8b5a32, 0x9a6639, 0x7d4f2b];
const TIMBER_DARK = 0x4a2f1c;
const BRASS = 0xc59a45;
const ALCOVE_BACK = 0x2b2430;
const ALCOVE_SIDE = 0x4a3f45;
export const ALCOVE_SIZE = 0.088;
export const ALCOVE_DEPTH = 0.03;

export function createFrame({ parent, layout, PW }) {
  const f = layout.frame;
  const Z0 = f.backZ, Z1 = f.frontZ;
  const g = new GeoBuilder();
  const rnd = seeded(Math.round(PW * 1000) + 11);
  const stone = () => STONE[Math.floor(rnd() * STONE.length)];
  const bx0 = -layout.boardW * 0.5, bx1 = layout.boardW * 0.5;
  const postBot = f.y0 + f.beamH, postTop = f.sandTop;

  // back plate (seen from behind a free-standing wall) and mortar cores of the posts
  g.box(f.x0, f.y0, Z0 - 0.006, f.x1, f.y1, Z0, TIMBER_DARK, { faces: ['back', 'front'] });
  // (set back behind the alcoves' floors, so the joints between blocks read deep)
  const mortarZ = Z1 - ALCOVE_DEPTH - 0.006;
  g.box(f.x0 + 0.003, postBot, Z0, bx0 - 0.002, postTop, mortarZ, MORTAR, { faces: ['front', 'left'] });
  g.box(bx1 + 0.002, postBot, Z0, f.x1 - 0.003, postTop, mortarZ, MORTAR, { faces: ['front', 'right'] });

  // stone blocks: rows of dressed sandstone with a little relief each
  function stoneColumn(x0, x1, y0, y1, holes) {
    let y = y1;
    let row = 0;
    while (y > y0 + 0.01) {
      const h = Math.min(y - y0, 0.055 + rnd() * 0.025);
      const ya = y - h, yb = y;
      // the alcove (if any) that this row crosses
      const hole = holes.find(a => ya < a.y1 && yb > a.y0);
      const split = (x1 - x0) > 0.09 && row % 2 === 1;
      const pieces = [];
      if (hole) {
        // around the alcove: a narrow block each side of it, full blocks above and below
        const above = Math.max(ya, hole.y1), below = Math.min(yb, hole.y0);
        if (yb > hole.y1 + 0.012) pieces.push([x0, above, x1, yb]);
        if (ya < hole.y0 - 0.012) pieces.push([x0, ya, x1, below]);
        const sy0 = Math.max(ya, hole.y0), sy1 = Math.min(yb, hole.y1);
        if (hole.x0 - x0 > 0.008) pieces.push([x0, sy0, hole.x0, sy1]);
        if (x1 - hole.x1 > 0.008) pieces.push([hole.x1, sy0, x1, sy1]);
      } else if (split) {
        const xm = x0 + (x1 - x0) * (0.35 + rnd() * 0.3);
        pieces.push([x0, ya, xm, yb], [xm, ya, x1, yb]);
      } else {
        pieces.push([x0, ya, x1, yb]);
      }
      for (const [a, b, c, d] of pieces) {
        if (c - a < 0.006 || d - b < 0.006) continue;
        const relief = 0.002 + rnd() * 0.006;
        g.block(a + 0.0015, b + 0.0015, Z0 + 0.004, c - 0.0015, d - 0.0015, Z1 + relief, stone(), 0.006, 0.92 + rnd() * 0.16);
      }
      y = ya;
      row++;
    }
  }

  // alcoves in the right pillar for the gem sockets
  const alcoves = slotPositions(layout, PW, MAX_ALCOVES).map(p => ({
    x: p.x, y: p.y,
    x0: p.x - ALCOVE_SIZE / 2, x1: p.x + ALCOVE_SIZE / 2, y0: p.y - ALCOVE_SIZE / 2, y1: p.y + ALCOVE_SIZE / 2,
  }));
  for (const a of alcoves) {
    const zb = Z1 - ALCOVE_DEPTH;
    g.box(a.x0, a.y0, zb - 0.004, a.x1, a.y1, zb, ALCOVE_BACK, { faces: ['front'] });
    // inner walls of the niche (lit from above: the floor of the niche is lighter)
    g.quad([a.x0, a.y1, zb], [a.x1, a.y1, zb], [a.x1, a.y1, Z1 + 0.004], [a.x0, a.y1, Z1 + 0.004], ALCOVE_SIDE, 0.6);
    g.quad([a.x0, a.y0, Z1 + 0.004], [a.x1, a.y0, Z1 + 0.004], [a.x1, a.y0, zb], [a.x0, a.y0, zb], ALCOVE_SIDE, 1.2);
    g.quad([a.x0, a.y0, zb], [a.x0, a.y0, Z1 + 0.004], [a.x0, a.y1, Z1 + 0.004], [a.x0, a.y1, zb], ALCOVE_SIDE, 0.85);
    g.quad([a.x1, a.y0, Z1 + 0.004], [a.x1, a.y0, zb], [a.x1, a.y1, zb], [a.x1, a.y1, Z1 + 0.004], ALCOVE_SIDE, 0.85);
    // a little brass lintel over each niche
    g.block(a.x0 - 0.006, a.y1 + 0.001, Z1, a.x1 + 0.006, a.y1 + 0.009, Z1 + 0.012, BRASS, 0.002, 1);
  }
  stoneColumn(f.x0, bx0 - 0.002, postBot, postTop, alcoves.filter(a => a.x < 0));
  stoneColumn(bx1 + 0.002, f.x1, postBot, postTop, alcoves.filter(a => a.x > 0));

  // timber: top beam (two planks and a cap), bottom beam, all the way across
  const plank = (x0, y0, x1, y1, z1, k) => g.block(x0, y0, Z0 + 0.004, x1, y1, z1, TIMBER[k % TIMBER.length], 0.005, 0.95 + rnd() * 0.1);
  const tb = f.topBezel;
  plank(f.x0, f.sandTop, f.x1, f.sandTop + tb * 0.55, Z1 + 0.010, 0);
  plank(f.x0 - 0.004, f.sandTop + tb * 0.55, f.x1 + 0.004, f.y1, Z1 + 0.018, 1);
  plank(f.x0, f.y0, f.x1, f.y0 + f.beamH, Z1 + 0.016, 2);
  // a lighter timber trim round the sand opening, overlapping the sand's edge a little
  const trim = 0.014, tz = Z1 + 0.012;
  plank(bx0 - trim * 0.5, f.sandBot - 0.002, bx0 + trim * 0.5, f.sandTop, tz, 1);
  plank(bx1 - trim * 0.5, f.sandBot - 0.002, bx1 + trim * 0.5, f.sandTop, tz, 1);
  plank(bx0 - trim * 0.5, f.sandTop - trim * 0.5, bx1 + trim * 0.5, f.sandTop + trim * 0.4, tz + 0.002, 0);
  // a lip under the sand: the cave mouth's lintel (the chute leaves through its middle)
  const exitHalf = layout.boardW * 0.11 + 0.01;
  plank(bx0 - trim * 0.5, f.sandBot - trim * 0.6, -exitHalf, f.sandBot + trim * 0.4, tz, 2);
  plank(exitHalf, f.sandBot - trim * 0.6, bx1 + trim * 0.5, f.sandBot + trim * 0.4, tz, 2);
  // brass corner brackets
  for (const [x, y] of [[f.x0, f.y1], [f.x1, f.y1], [f.x0, f.y0], [f.x1, f.y0]]) {
    const sx = x < 0 ? 1 : -1, sy = y < 0 ? 1 : -1;
    const ax = Math.min(x, x + sx * 0.05), bxx = Math.max(x, x + sx * 0.05);
    const ay = Math.min(y, y + sy * 0.05), byy = Math.max(y, y + sy * 0.05);
    g.block(ax, ay, Z1, bxx, byy, Z1 + 0.024, BRASS, 0.004, 1);
  }

  const geometry = g.build();
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'sandcarve-frame';
  parent.add(mesh);

  return {
    mesh,
    alcoves,
    triangles: g.triangles,
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
