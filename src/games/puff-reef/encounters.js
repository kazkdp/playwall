import { Mesh } from '@iwsdk/core';
import { Paint, rng } from './paint.js';
import { fanCoral, plate, sponge } from './garden.js';
import { minnow } from './wildlife.js';
import { BITE_TIME, PEARL, clamp, reveal, pearlLight } from './dive.js';

// Obstacles use the dimensions of their collision boxes. Their anchor is the
// centre of the box. Flipping the same reef gives a hanging formation.
function outcrop(kind) {
  const p = new Paint(),
    random = rng(163);
  const coral = kind === 'coral',
    island = kind === 'isle';
  const tones = coral ? [0x692555, 0xc63b55, 0x9f2646] : [0x283858, 0x346584, 0x436e81];
  // A single rough basalt spine, then overlapping shelves, polyps and fans.
  // Use a fluted profile to keep a solid silhouette right down to the sill.
  p.lathe(
    0,
    0,
    [
      [-0.5, 0.472, tones[0]],
      [-0.28, 0.433, tones[1]],
      [-0.11, 0.468, tones[0]],
      [0.09, 0.397, tones[2]],
      [0.24, 0.454, tones[1]],
      [coral ? 0.32 : 0.431, 0.361, tones[0]],
      [coral ? 0.325 : 0.437, 0, tones[1]],
    ],
    20,
    0.89,
    5,
    0.076,
  );
  for (let i = 0; i < 9; i++) {
    const x = (random() - 0.5) * 0.48,
      y = -0.439 + i * (coral ? 0.088 : 0.103);
    const w = 0.454 - Math.abs(x);
    p.ball(x, y, 0.19, w, 0.089, 0.234, tones[i % 3], 11, 6, 0.116 * Math.sin(i * 3.57));
    plate(p, x, y + 0.018, 0.208, w * 1.04, 0.049, 0.245, i * 4.2, !coral);
    for (let j = 0; j < 4; j++) {
      const u = (random() - 0.5) * 0.7;
      p.ball(
        u,
        y + 0.077,
        0.376 - 0.57 * u * u,
        0.019 + random() * 0.033,
        0.013,
        0.029,
        coral ? 0xffb955 : 0x69dec3,
        6,
        4,
      );
    }
  }
  if (coral) {
    for (let i = -1; i <= 1; i++) fanCoral(p, i * 0.255, 0.243, 0.086 + i * 0.12, 0.263, i === 0 ? 2 : 0);
    fanCoral(p, 0.154, 0.12, 0.372, 0.227, 1);
    sponge(p, -0.227, 0.088, 0.35, 0.15);
    sponge(p, -0.155, -0.167, 0.394, 0.128);
  } else {
    p.ball(0, 0.428, 0, 0.46, 0.07, 0.462, island ? 0x40c3a1 : 0x74e2cd, 16, 7);
    if (island) {
      fanCoral(p, -0.18, 0.12, 0.34, 0.36, 1);
      sponge(p, 0.18, 0.02, 0.41, 0.31);
    } else {
      for (let i = 0; i < 5; i++) {
        const x = 0.37 * Math.sin(i * 3.93);
        p.finish(0.3, 0.53).tube(
          [
            [x, 0.29, 0.32, 0.064, 0x256997],
            [x + 0.018, 0.402, 0.36, 0.054, 0x47dcca],
            [x + 0.04, 0.472, 0.35, 0.001, 0xb6fffd],
          ],
          5,
        );
      }
    }
  }
  return p.geometry();
}

// Recessed stone surround. Its near edge is behind the swimming plane.
function archway() {
  const p = new Paint();
  for (const k of [-1, 1]) {
    p.tube(
      [
        [k * 0.458, -0.61, 0, 0.076, 0x20425f],
        [k * 0.426, -0.289, 0, 0.11, 0x2e6780],
        [k * 0.38, -0.11, 0, 0.073, 0x439a90],
        [k * 0.22, 0.036, 0, 0.116, 0x428576],
      ],
      8,
    );
  }
  for (let i = 0; i < 15; i++) {
    const t = ((i + 0.5) * Math.PI) / 15;
    p.ball(
      0.429 * Math.cos(t),
      -0.239 + 0.32 * Math.sin(t),
      0,
      0.159,
      0.09,
      0.139,
      i % 3 ? 0x396887 : 0x367c8c,
      10,
      6,
      t,
    );
  }
  fanCoral(p, -0.398, -0.327, 0.078, 0.21, 2);
  return p.geometry();
}

// Gold-lined fan shells open in sequence behind the hidden pearl trail.
function scallop() {
  const p = new Paint();
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.267;
      const u = Math.sin(a),
        v = Math.cos(a);
      const c = i % 2 ? 0x8c3956 : 0xc4544d;
      p.finish(0.19).ball(
        u * 0.67,
        side * v * 0.84,
        -0.13,
        0.104,
        0.247,
        0.08,
        (x, y) => (Math.abs(x) > 0.5 ? c : 0xf3994e),
        7,
        4,
        -side * a,
      );
      p.finish(0.31, 0.37).ball(u * 0.66, side * v * 0.69, -0.065, 0.041, 0.043, 0.044, 0xffdf8b, 6, 3);
    }
    p.finish(0.25, 0.37).ball(0, side * 0.99, 0, 0.12, 0.135, 0.09, 0x58ffdb);
  }
  return p.geometry();
}

function jelly() {
  const p = new Paint().finish(0.47, 0.36);
  p.lathe(
    0,
    0,
    [
      [0.05, 0.02, 0x992492],
      [0.04, 0.46, 0xff98ec],
      [0.12, 0.499, 0xf853ad],
      [0.236, 0.433, 0xde429e],
      [0.405, 0.332, 0xff86bc],
      [0.483, 0.168, 0xffd1d3],
      [0.494, 0, 0xffdbdf],
    ],
    32,
    0.86,
    8,
  );
  for (let j = 0; j < 10; j++) {
    const x = 0.395 * Math.cos(0.628 * j),
      z = 0.351 * Math.sin(0.628 * j);
    p.ball(x, 0.071, z, 0.127, 0.056, 0.108, 0xffbbda, 8, 5);
    const path = [];
    for (let i = 0; i < 7; i++)
      path.push([
        x * 0.81 + 0.061 * Math.sin(i * 1.42 + j),
        0.05 - i * (0.078 + 0.008 * Math.cos(j)),
        z,
        0.051 - 0.005 * i,
        i > 4 ? 0xffecb8 : j % 2 ? 0xf774f2 : 0xff86ac,
        0.002 * i,
      ]);
    p.tube(path, 5);
  }
  p.finish(0.19);
  for (const x of [-0.17, 0.17]) p.ball(x, 0.221, 0.35, 0.051, 0.067, 0.057, 0x4a2257);
  return p.geometry();
}

function oyster(lid) {
  const p = new Paint().finish(0.26);
  for (let j = -6; j <= 6; j++) {
    const x = j * 0.069,
      r = 0.5 - 0.008 * j * j;
    const c = j % 2 ? 0x7758ae : 0xb778cf;
    p.ball(x, lid ? 0.023 : -0.092, 0, 0.086, lid ? 0.418 : 0.23, r, c, 10, 6);
    p.ball(x, lid ? -0.266 : 0.206, 0, 0.086, 0.131, r * 0.964, 0xffbeaf, 10, 6);
  }
  p.ball(0, lid ? -0.396 : 0.38, 0, 0.478, 0.099, 0.432, 0xffe7ba, 16, 7);
  if (!lid) p.ball(0, -0.31, 0, 0.448, 0.242, 0.437, 0x4b416e);
  return p.geometry();
}

function mantle() {
  const p = new Paint();
  for (let i = 0; i < 7; i++) {
    p.ball((i - 3) * 0.093, 0, 0, 0.092, 0.5, 0.113, i % 2 ? 0xca657d : 0xff9e92, 8, 6, 0.055 * (i - 3));
  }
  return p.geometry();
}

function sentinel() {
  const p = new Paint();
  for (const k of [-1, 1]) {
    p.ball(0.377, k * 0.093, 0, 0.157, 0.098, 0.054, 0xff7134, 9, 6, k * 0.76);
    p.ball(0.046, k * 0.315, 0, 0.171, 0.22, 0.04, 0xffb13e, 9, 6, k * -0.47);
  }
  p.ball(
    -0.061,
    0,
    0,
    0.387,
    0.391,
    0.217,
    (x, y) => (Math.cos(x * 10 - y * 2) > 0.19 ? 0x143560 : 0xff9746),
    26,
    12,
  );
  p.ball(-0.31, 0.066, 0.156, 0.109, 0.108, 0.069, 0xfff6cc);
  p.ball(-0.344, 0.066, 0.208, 0.062, 0.071, 0.053, 0x14264b);
  p.ball(-0.436, -0.081, 0, 0.064, 0.039, 0.065, 0xff624d);
  return p.geometry();
}

function shoal() {
  const p = new Paint();
  for (let i = 0; i < 6; i++)
    minnow(p, Math.sin(i * 4.5) * 0.28, 0.155 * i - 0.394, Math.cos(i) * 0.25, 0.181, 0x52cbd7);
  return p.geometry();
}

function pearl() {
  return new Paint()
    .finish(0.52, 0.24)
    .ball(0, 0, 0, 1, 1, 1, (x, y) => (y < -0.61 ? 0xe67426 : y < 0.35 ? 0xffbd24 : 0xffe884), 20, 12)
    .finish(0.3, 0.95)
    .ball(-0.31, 0.54, 0.773, 0.238, 0.174, 0.105, 0xfffee5, 12, 7)
    .geometry();
}

// Geometry is made once. Rebind a bounded pool of nodes to the visible
// encounters, including pearls, as the course scrolls.
export function inhabitants(root, mat, layout, glint) {
  const rock = outcrop('rock');
  const art = {
    mantle: mantle(),
    archway: archway(),
    coral: outcrop('coral'),
    arch: rock,
    rock,
    isle: outcrop('isle'),
    scallop: scallop(),
    jelly: jelly(),
    shell: oyster(false),
    lid: oyster(true),
    guard: sentinel(),
    shoal: shoal(),
    pearl: pearl(),
  };
  const pool = [];
  let count = 0;
  function place(name, x, y, w, h, d) {
    const m = pool[count++];
    m.visible = true;
    m.name = name;
    m.geometry = art[name];
    m.position.set(x, y, -0.153);
    m.scale.set(w, h, d);
    m.rotation.z = 0;
    return m;
  }
  for (let i = 0; i < 6 * (Math.ceil(1.3 * layout.span) + 4); i++) {
    const m = new Mesh(rock, mat);
    m.visible = false;
    root.add(m);
    pool.push(m);
  }
  function jewel(x, y, z, k, phase) {
    if (k <= 0) return;
    const r = PEARL * k;
    place('pearl', x, y, r, r, r).position.z = z;
    glint(x, y, z, r * 3.15, 0xffbb27, 0.5, 1);
    glint(x - r * 0.69, y + r * 0.76, z + r, r * 0.77, 0xfff7ae, 0.64 + 0.34 * Math.sin(phase), 2);
  }
  return {
    update(s, mouth) {
      count = 0;
      for (const e of s.course) {
        const dx = e.x - s.distance,
          x = layout.fishX + dx;
        if (Math.abs(x) > layout.span * 0.77 + (e.bonus ? 1.46 : 0.45)) continue;
        if (e.bonus) {
          for (let j = 0; j < e.bonus.length; j++) {
            const k = reveal(dx, j) * clamp((e.bonus[j].x - s.distance + 0.16) * 4.6);
            if (k === 0) continue;
            const px = layout.fishX + e.bonus[j].x - s.distance,
              y = e.bonus[j].y;
            const m = place('scallop', px, y, 0.124 * k, 0.164 * k, 0.124 * k);
            m.position.z = -0.38;
            m.rotation.z = -e.side * j * 0.15;
            glint(px, y, -0.32, 0.19 * k, 0xffbd44, 0.31, 1);
          }
        }
        if (e.kind === 'arch') place('archway', x, -0.015, 1, 1, 1).position.z = -0.472;
        if (e.kind === 'oyster') {
          const base = e.blocks[0].hi,
            gap = e.blocks[1].lo - base;
          place('mantle', x, base + gap * 0.5, 0.34, gap + 0.073, 0.27).position.z = -0.24;
        }
        for (const a of e.blocks) {
          const flip = a.hi > 0.5 ? -1 : 1;
          const m = place(a.art, x, (a.hi + a.lo) / 2, a.w, (a.hi - a.lo) * flip, Math.min(0.256, a.w));
          if (a.art === 'guard' || a.art === 'shoal') m.rotation.z = Math.sin(s.time * 5) * 0.12 - 0.26 * e.reaction;
          if (a.art === 'shoal') m.rotation.z += Math.PI;
          if (a.art === 'jelly') m.scale.x *= 1 + 0.074 * Math.sin(s.time * 5);
        }
        for (const p of e.pearls) {
          jewel(layout.fishX + p.x - s.distance, p.y, -0.132, pearlLight(e, p, dx), 5 * s.time + p.x * 11);
        }
      }
      if (s.bite) {
        const t = s.bite.age / BITE_TIME,
          k = t * t * (3 - 2 * t);
        const x = layout.fishX + s.bite.x;
        const bow = 4 * t * (1 - t);
        jewel(
          x + (mouth.x - x) * k,
          s.bite.y + (mouth.y - s.bite.y) * k + 0.012 * bow,
          -0.132 + (mouth.z + 0.132) * k + 0.034 * bow,
          clamp((1 - t) * 2.2),
          t * 6,
        );
      }
      for (let i = count; i < pool.length; i++) pool[i].visible = false;
    },
    // The wall disposes any bound geometry. Release the unbound library too.
    dispose() {
      const unused = new Set(Object.values(art));
      for (const m of pool) unused.delete(m.geometry);
      for (const g of unused) g.dispose();
    },
  };
}
