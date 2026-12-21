import { Paint, rng } from './paint.js';

// Branching gorgonians, chimney sponges and swaying ribbon weed are shared
// between the distant banks and the coral that sets the play boundaries.
export function fanCoral(p, x, y, z, size, tone = 0) {
  const [base, mid, tip] = [
    [0x962050, 0xff514b, 0xffba78],
    [0x6c358f, 0xe54ca4, 0xffc6d2],
    [0xc84640, 0xff8836, 0xffea7c],
    [0x176a90, 0x19debf, 0xafffdd],
  ][tone];
  const twig = (x, y, z, a, len, n) => {
    const u = Math.sin(a) * len,
      v = Math.cos(a) * len;
    const r = len * (n ? 0.158 : 0.22),
      w = size * 0.035 * (3 - n);
    p.tube(
      [
        [x, y, z, r, n === 2 ? base : mid, w],
        [x + u * 0.57, y + v * 0.45, z + r, r * 0.83, mid, w + 0.001],
        [x + u, y + v, z, r * 0.53, n ? mid : tip, w + 0.002],
        [x + u, y + v + r * 0.5, z, 0.001, n ? mid : tip, w + 0.002],
      ],
      5,
    );
    if (n) {
      twig(x + u * 0.75, y + v * 0.8, z + 0.008, a * 0.66 + 0.67, len * 0.661, n - 1);
      twig(x + u * 0.94, y + v * 0.97, z - 0.003, a * 0.62 - 0.54, len * 0.792, n - 1);
    }
  };
  p.finish(0.1, 0.095);
  for (let i = -1; i <= 1; i++) twig(x, y, z + i * 0.005, i * 0.73, size * (i === 0 ? 0.48 : 0.41), 2);
  p.finish();
}

function kelp(p, x, y, z, h, phase) {
  for (let i = -2; i <= 2; i++) {
    const a = phase + i * 4;
    const w = h * (0.065 + 0.021 * Math.cos(a));
    const len = h * (0.8 + 0.17 * Math.sin(a));
    const start = p.pos.length / 3;
    for (let j = 0; j <= 7; j++) {
      const t = j / 7;
      const u = x + i * len * 0.134 * t + Math.sin(t * 7 + a) * 0.066 * len * t;
      const size = w * Math.sin(Math.PI * t) ** 0.65;
      const c = j < 2 ? 0x105070 : j < 6 ? (i % 2 ? 0x18b6a0 : 0x50c684) : 0xb7ed74;
      for (let k = -1; k <= 1; k++) {
        p.vertex(
          u + size * k,
          y + t * len,
          z + size * (0.33 - k * k * 0.49),
          k * 0.55,
          0.1,
          1,
          k === 0 && j > 1 ? 0x8ae699 : c,
          0.14 * h * t * t,
        );
      }
      if (j) {
        const v = start + 3 * j;
        p.tri.push(v - 3, v - 2, v, v, v - 2, v + 1, v - 2, v - 1, v + 1, v + 1, v - 1, v + 2);
      }
    }
  }
}

export function sponge(p, x, y, z, h) {
  for (let j = -1; j <= 1; j++) {
    const r = h * 0.135,
      top = y + h * (1 - 0.22 * Math.abs(j) + 0.09 * j);
    p.lathe(
      x + j * r * 1.91,
      z + j * r * 0.7,
      [
        [y, 0.49 * r, 0x592866],
        [top - r * 0.7, r, 0xd554a9],
        [top, r * 1.05, 0xff91a5],
        [top + r * 0.1, r * 0.78, 0xffdba2],
        [top - r * 0.33, r * 0.68, 0x80275e],
        [top - r * 0.66, 0, 0x32184c],
      ],
      9,
    );
  }
}

export function bank(seed, distant) {
  const p = new Paint(),
    random = rng(seed);
  const count = distant ? 6 : 9;
  for (let j = 0; j < count; j++) {
    const x = 2 * (j / count - 0.5),
      z = -0.27 - random() * 0.18;
    const y = -0.566 - random() * 0.049,
      r = 0.115 + random() * 0.08;
    p.ball(x, y, z, r * 1.33, r * 0.76, r, [0x144469, 0x157887, 0x2d5e83][j % 3], 9, 5, random() * 0.37);
    p.ball(x, y + r * 0.43, z, r * 1.14, r * 0.34, r * 0.95, j % 2 ? 0x16887b : 0x36ab95, 9, 5);
    if (j % 2 === 0) kelp(p, x, y + 0.049, z - 0.061, 0.197 + random() * 0.205, j);
    if (j % 3 === 0 && !distant) fanCoral(p, x, y + 0.091, z + 0.024, 0.12 + 0.137 * random(), (j + seed) % 4);
    if (j % 4 === 1 && !distant) sponge(p, x - 0.07, y + 0.06, z + 0.071, 0.165);
    if (j % 3 === 2)
      for (let i = 0; i < 5; i++) {
        const u = x + 0.058 * Math.sin(i * 2.3);
        p.ball(
          u,
          y + 0.046 + i * 0.027,
          z + 0.068,
          0.108 - i * 0.011,
          0.019,
          0.072,
          (a, b) => (b > 0.26 ? 0xff8b4b : b < -0.2 ? 0xa23056 : 0xffda85),
          10,
          5,
          0.18 * Math.sin(i * 3.74),
        );
      }
    if (!distant) {
      for (let i = 0; i < 3; i++) {
        p.ball(
          x + 0.116 * Math.cos(i * 8),
          y + 0.05 + random() * 0.037,
          z + 0.097,
          0.042,
          0.027,
          0.038,
          [0x365e97, 0x58898b, 0x479b87][i % 3],
          7,
          4,
        );
      }
    }
  }
  return p.geometry();
}

export function ruins() {
  const p = new Paint(),
    random = rng(496);
  // Fluted columns and dovetailed voussoirs framing the open blue beyond.
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.05;
    const a = 0x54878d,
      b = 0xb0c3a3,
      c = 0x31717b;
    const h = i === -3 || i === 3 ? -0.23 : 0.21;
    p.lathe(
      x,
      0,
      [
        [-1.7, 0.171, c],
        [-0.91, 0.18, b],
        [-0.887, 0.139, c],
        [h - 0.065, 0.112, a],
        [h - 0.05, 0.135, b],
        [h, 0.135, a],
        [h, 0.184, b],
        [h + 0.062, 0.184, a],
        [h + 0.074, 0, b],
      ],
      24,
      1,
      8,
      0.092,
    );
    p.box(x, h + 0.085, 0, 0.41, 0.067, 0.39, a);
    p.ball(x, h + 0.116, 0, 0.24, 0.051, 0.21, 0x369279, 12, 5);
    if (i < 2 && i >= -2) {
      for (let k = 0; k < 13; k++) {
        const angle = ((k + 0.5) * Math.PI) / 13;
        p.box(
          x + 0.525 + 0.526 * Math.cos(angle),
          h + 0.126 + 0.526 * Math.sin(angle),
          0,
          0.18,
          0.123,
          0.25,
          k === 6 ? 0xe2be74 : k % 2 ? b : a,
          angle,
        );
      }
    }
    if (i % 2 === 0) fanCoral(p, x + 0.12, h + 0.109, 0.046, 0.18, 2);
    for (let j = 0; j < 5; j++) {
      const u = x + 0.15 * Math.sin(j * 3);
      p.tube(
        [
          [u, h + 0.114, 0.164, 0.018, 0x358c71],
          [u + 0.03, h - 0.032, 0.21, 0.013, 0x45b788, 0.014],
          [u, h - 0.38 * random(), 0.225, 0.002, 0x94cd84, 0.041],
        ],
        4,
      );
    }
  }
  return p.geometry();
}

export function cave() {
  const p = new Paint(),
    random = rng(239);
  for (let i = -11; i <= 11; i++) {
    const x = i * 0.302,
      z = -random() * 0.38;
    for (const k of [-1, 1]) {
      const h = 0.48 + 0.67 * random();
      p.ball(x, k * 1.22, z, 0.39, h, 0.3, i % 2 ? 0x372c6b : 0x284987, 8, 6);
      const y = k * (1.22 - h);
      for (let j = 0; j < 4; j++) {
        const u = x + random() * 0.25 - 0.125;
        p.tube(
          [
            [u, y + k * 0.23, z + 0.067, 0.089, 0x251340],
            [u + 0.03, y, z + 0.13, 0.054, 0x3676ab],
            [u + 0.04, y - k * random() * 0.22, z + 0.14, 0.002, 0x54e2ea],
          ],
          5,
        );
      }
      p.finish(0.2, 0.84);
      for (let j = 0; j < 9; j++) {
        const r = 0.012 + random() ** 3 * 0.044;
        p.ball(
          x + random() * 0.35 - 0.17,
          y + random() * 0.12 * k,
          z + 0.21,
          r,
          0.73 * r,
          r,
          j % 2 ? 0x4fffe7 : 0xfd87ff,
          7,
          4,
        );
      }
      p.finish();
    }
  }
  return p.geometry();
}

export function wreck() {
  const p = new Paint();
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.86;
    for (let j = -6; j <= 6; j++) {
      const y = j * 0.163;
      if (Math.abs(j) < 2) {
        for (const k of [-1, 1]) p.box(x + k * 0.342, y, -0.19, 0.182, 0.155, 0.102, 0x603637);
      } else p.box(x, y, -0.19, 0.85, 0.154, 0.102, j % 2 ? 0x693636 : 0x995134);
    }
    // Portholes are open through the hull. The ribs curl towards the glass.
    const rim = [];
    for (let k = 0; k <= 32; k++) {
      const t = (k * Math.PI) / 16;
      rim.push([x + Math.sin(t) * 0.249, Math.cos(t) * 0.249, -0.084, 0.049, 0xffba51]);
      if (k % 4 === 0)
        p.ball(x + Math.sin(t) * 0.249, Math.cos(t) * 0.249, -0.04, 0.017, 0.017, 0.017, 0xffe78c, 7, 4);
    }
    p.tube(rim, 8);
    p.tube(
      [
        [x + 0.43, -1.6, 0.86, 0.105, 0x40243b],
        [x + 0.43, -0.7, 0.22, 0.095, 0xaa583a],
        [x + 0.43, 0, 0, 0.084, 0x743934],
        [x + 0.43, 0.73, 0.22, 0.091, 0xaf6140],
        [x + 0.43, 1.3, 0.74, 0.108, 0x421d35],
      ],
      7,
    );
    if (i % 2) {
      p.tube(
        [
          [x + 0.45, 1, 0.27, 0.014, 0x975439],
          [x + 0.45, 0.26, 0.27, 0.014, 0xc89342],
        ],
        6,
      );
      p.finish(0.3, 0.92).ball(x + 0.45, 0.19, 0.27, 0.071, 0.101, 0.071, 0xffcd64);
      p.finish().box(x + 0.45, 0.295, 0.27, 0.19, 0.039, 0.18, 0x874120);
      p.box(x + 0.45, 0.085, 0.27, 0.15, 0.028, 0.14, 0x542841);
    } else kelp(p, x, -0.89, 0.1, 0.54, i);
  }
  return p.geometry();
}
