// Sand Carve: the lantern-lit cave inside the diorama frame (Kas 2026-12-08, part 1).
// A real recessed box between the frame's posts, from the back wall (z = 0) to just behind the
// sand (z = 0.17 m): rocky back wall with ledges, stalactites hanging from the roof, glowing
// crystal clusters, two lanterns, and a stone floor shelf along the bottom. The sand covers its
// front, so it is seen through every dug channel, and fully through the open cave mouth under
// the sand, where freed gems land on the shelf to be picked up.
// It is enclosed by the frame, so it needs no stencil tricks. Three draw calls: rock (unlit,
// light baked into vertex colours, flickering), crystals (emissive-looking, tinted per level),
// lantern glows (additive).
import {
  Mesh, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, AdditiveBlending, DoubleSide, Color,
} from '@iwsdk/core';
import { textures } from '../kit.js';
import { GeoBuilder, seeded } from './geo-builder.js';

export const SHELF_THICK = 0.016;   // the shelf's top is this far above the cave floor
const ROCK = [0x6d5a4e, 0x5e4c43, 0x7a6556, 0x564640];
const SHELF = [0x9c8670, 0x8e7863, 0xa8917a];
const WARM = [1.0, 0.72, 0.42];

export function createCave({ parent, layout }) {
  const f = layout.frame;
  const x0 = -layout.boardW * 0.5, x1 = layout.boardW * 0.5;
  const y0 = f.shelfBot, y1 = f.sandTop;
  const zb = f.backZ + 0.002, zf = f.caveFrontZ;
  const W = x1 - x0, H = y1 - y0, D = zf - zb;
  const rnd = seeded(Math.round(W * 997 + H * 131));
  const rock = new GeoBuilder();
  const crystals = new GeoBuilder();
  const rc = () => ROCK[Math.floor(rnd() * ROCK.length)];

  // lanterns: two low in the mouth (seen at once), one high (seen through the channels)
  const lanterns = [
    { x: x0 + W * 0.16, y: y0 + 0.07, z: zb + 0.03 },
    { x: x1 - W * 0.16, y: y0 + 0.07, z: zb + 0.03 },
    { x: x0 + W * 0.5, y: y1 - H * 0.28, z: zb + 0.025 },
  ];

  // 1. back wall: a bumpy grid of rock
  const nx = Math.max(6, Math.round(W / 0.08)), ny = Math.max(5, Math.round(H / 0.08));
  const bump = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const edge = i === 0 || j === 0 || i === nx || j === ny;
    bump.push(edge ? 0 : rnd() * 0.022);
  }
  const P = (i, j) => [x0 + (i / nx) * W, y0 + (j / ny) * H, zb + bump[j * (nx + 1) + i]];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = rc();
    rock.tri(P(i, j), P(i + 1, j), P(i + 1, j + 1), c, 0.9 + rnd() * 0.2);
    rock.tri(P(i, j), P(i + 1, j + 1), P(i, j + 1), c, 0.9 + rnd() * 0.2);
  }
  // side walls and roof, slightly ragged
  const sideSteps = 6;
  for (let k = 0; k < sideSteps; k++) {
    const za = zb + (k / sideSteps) * D, zc = zb + ((k + 1) / sideSteps) * D;
    const ja = 0.006 * rnd(), jc = 0.006 * rnd();
    rock.quad([x0 + ja, y0, za], [x0 + jc, y0, zc], [x0 + jc, y1, zc], [x0 + ja, y1, za], rc(), 0.75);
    rock.quad([x1 - jc, y0, zc], [x1 - ja, y0, za], [x1 - ja, y1, za], [x1 - jc, y1, zc], rc(), 0.75);
    rock.quad([x0, y1 - ja, za], [x1, y1 - ja, za], [x1, y1 - jc, zc], [x0, y1 - jc, zc], rc(), 0.55);
  }
  // ledges along the back wall
  for (let k = 0; k < 5; k++) {
    const lw = 0.08 + rnd() * 0.12;
    const lx = x0 + 0.02 + rnd() * (W - lw - 0.04);
    const ly = y0 + 0.13 + rnd() * (H - 0.22);
    rock.block(lx, ly - 0.014, zb, lx + lw, ly, zb + 0.03 + rnd() * 0.025, rc(), 0.004, 1.05);
    // a crystal cluster on some ledges
    if (rnd() < 0.7) {
      const cx = lx + lw * (0.25 + rnd() * 0.5);
      for (let q = 0; q < 3; q++) {
        crystals.crystal(cx + (q - 1) * 0.012, ly, zb + 0.015 + rnd() * 0.01, 0.006 + rnd() * 0.003, 0.03 + rnd() * 0.035,
          (q - 1) * 0.35, 1, 0.25, [0.85 + rnd() * 0.15, 0.85 + rnd() * 0.15, 0.95]);
      }
    }
  }
  // stalactites from the roof
  const nStal = Math.round(W / 0.05);
  for (let k = 0; k < nStal; k++) {
    const sx = x0 + 0.02 + rnd() * (W - 0.04);
    const sz = zb + 0.02 + rnd() * (D - 0.05);
    const len = 0.025 + rnd() * Math.min(0.09, H * 0.18);
    rock.cone(sx, y1 + 0.002, sz, 0.008 + rnd() * 0.012, len, rc(), 5, -1, 1.0, rnd() * 6);
  }
  // the stone shelf along the floor (front lip a little lighter), and pebbles
  const shelfTop = y0 + SHELF_THICK;
  rock.block(x0, y0, zb, x1, shelfTop, zf + 0.004, SHELF[0], 0.003, 1.1);
  rock.box(x0, shelfTop, zb, x1, shelfTop + 0.001, zf, SHELF[1], { faces: ['top'] });
  for (let k = 0; k < Math.round(W / 0.06); k++) {
    const px = x0 + 0.02 + rnd() * (W - 0.04), pz = zb + 0.01 + rnd() * 0.05;
    rock.cone(px, shelfTop, pz, 0.006 + rnd() * 0.01, 0.005 + rnd() * 0.012, SHELF[2], 5, 1, 1.0, rnd() * 6);
  }
  // crystals in the floor corners
  for (const [cx, dir] of [[x0 + 0.03, 1], [x1 - 0.03, -1]]) {
    for (let q = 0; q < 4; q++) {
      crystals.crystal(cx + dir * q * 0.012, shelfTop, zb + 0.02 + q * 0.012, 0.007 + rnd() * 0.004, 0.035 + rnd() * 0.05,
        dir * (0.2 + q * 0.15), 1, 0.2, [0.9, 0.9, 1.0]);
    }
  }
  // lantern bodies: brass cages with a bright core
  for (const L of lanterns) {
    rock.block(L.x - 0.012, L.y - 0.018, zb, L.x + 0.012, L.y + 0.018, L.z + 0.012, 0xc59a45, 0.003, 1.4);
    rock.block(L.x - 0.007, L.y - 0.012, zb, L.x + 0.007, L.y + 0.012, L.z + 0.016, 0xffe2a0, 0.002, 2.2);
    rock.block(L.x - 0.003, L.y + 0.018, zb, L.x + 0.003, L.y + 0.03, zb + 0.008, 0x3a2b20, 0.001, 1);
  }

  // bake the lantern light into the rock colours: warm near a lantern, a cool dim cave beyond
  const bake = (b, amb, gain) => {
    const p = b.pos, c = b.col;
    for (let i = 0; i < p.length; i += 3) {
      let r = amb[0], g = amb[1], bl = amb[2];
      for (const L of lanterns) {
        const dx = p[i] - L.x, dy = p[i + 1] - L.y, dz = p[i + 2] - L.z;
        const k = gain * Math.exp(-(dx * dx + dy * dy + dz * dz * 2) / 0.03);
        r += WARM[0] * k; g += WARM[1] * k; bl += WARM[2] * k;
      }
      // a soft fall-off towards the back so the cave reads deep
      const depth = 0.75 + 0.25 * Math.min(1, (p[i + 2] - zb) / D);
      c[i] *= r * depth; c[i + 1] *= g * depth; c[i + 2] *= bl * depth;
    }
  };
  bake(rock, [0.55, 0.55, 0.68], 1.25);

  const rockGeo = rock.build();
  const rockMat = new MeshBasicMaterial({ vertexColors: true });
  const rockMesh = new Mesh(rockGeo, rockMat);
  rockMesh.name = 'sandcarve-cave';
  parent.add(rockMesh);

  const crystalGeo = crystals.build();
  const crystalMat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
  const crystalMesh = new Mesh(crystalGeo, crystalMat);
  parent.add(crystalMesh);

  // lantern glows: one additive quad per lantern, all in one geometry
  const gp = [], guv = [], gcol = [];
  for (const L of lanterns) {
    const s = 0.075, z = L.z + 0.02;
    const corners = [[-s, -s, 0, 0], [s, -s, 1, 0], [s, s, 1, 1], [-s, -s, 0, 0], [s, s, 1, 1], [-s, s, 0, 1]];
    for (const [dx, dy, u, v] of corners) { gp.push(L.x + dx, L.y + dy, z); guv.push(u, v); gcol.push(1, 0.75, 0.42); }
  }
  const glowGeo = new BufferGeometry();
  glowGeo.setAttribute('position', new Float32BufferAttribute(gp, 3));
  glowGeo.setAttribute('uv', new Float32BufferAttribute(guv, 2));
  glowGeo.setAttribute('color', new Float32BufferAttribute(gcol, 3));
  const glowMat = new MeshBasicMaterial({
    map: textures().glow, vertexColors: true, transparent: true, opacity: 0.55,
    blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const glowMesh = new Mesh(glowGeo, glowMat);
  glowMesh.renderOrder = 3;
  parent.add(glowMesh);

  const tint = new Color(0xffffff);
  let stir = 0;

  return {
    lanterns,
    shelfTopY: shelfTop,
    triangles: rock.triangles + crystals.triangles + lanterns.length * 2,
    get state() { return { depth: D, lanterns: lanterns.length, triangles: rock.triangles + crystals.triangles }; },
    setLevel(_levelIndex, accent) {
      tint.setHex(accent ?? 0xffffff);
      crystalMat.color.copy(tint).lerp(new Color(1, 1, 1), 0.25);
    },
    // something happened in the cave (a gem landed): the lanterns flare for a moment
    stir() { stir = 1; },
    update(dt, time) {
      stir = Math.max(0, stir - dt * 1.5);
      // torch flicker: two slow waves and a fast one
      const fl = 0.93 + 0.05 * Math.sin(time * 7.3) + 0.03 * Math.sin(time * 13.1 + 1.3) + 0.02 * Math.sin(time * 23.7);
      rockMat.color.setScalar(fl + stir * 0.15);
      glowMat.opacity = 0.42 + 0.14 * fl + stir * 0.3;
      crystalMat.opacity = 1;
    },
    dispose() {
      for (const m of [rockMesh, crystalMesh, glowMesh]) m.removeFromParent();
      rockGeo.dispose(); rockMat.dispose(); crystalGeo.dispose(); crystalMat.dispose(); glowGeo.dispose(); glowMat.dispose();
    },
  };
}
