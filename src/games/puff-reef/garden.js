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
    a += 0.18 * Math.sin(57 * x + 39 * z + size * 12 + n);
    const u = Math.sin(a) * len,
      v = Math.cos(a) * len;
    const r = len * (n ? 0.158 : 0.22),
      w = 0.002 * (2 - n);
    p.finish(0.1, n ? 0.085 : 0.31);
    p.tube(
      [
        [x, y, z, r, n === 2 ? base : mid, w],
        [x + u * 0.61, y + v * 0.39, z + r, r * 0.83, mid, w + 0.001],
        [x + u, y + v, z, r * (n ? 0.57 : 0.79), n ? mid : tip, w + 0.002],
        [x + u, y + v + r * 0.5, z, 0.001, n ? mid : tip, w + 0.002],
      ],
      5,
    );
    if (!n) {
      p.finish(0.18, 0.58, w + 0.002).ball(x + u, y + v, z, r * 0.82, r * 0.89, r * 0.82, tip, 6, 4);
    }
    if (n) {
      twig(x + u * 0.75, y + v * 0.8, z + 0.008, a * 0.66 + 0.67, len * 0.661, n - 1);
      twig(x + u * 0.94, y + v * 0.97, z - 0.003, a * 0.62 - 0.54, len * 0.792, n - 1);
    }
  };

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
        [top - 3.3 * r, 0.93 * r, 0x803194],
        [top - 1.6 * r, 0.78 * r, 0xec6592],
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

// The wide layout can display seven banks at once. Simplify the tiny
// rosettes and pebbles there, keeping the same silhouette and swim lane.
export function bank(seed, distant, wide) {
  const p = new Paint(),
    random = rng(seed);
  const count = distant ? 6 : 9;
  const coarse = distant || wide;
  for (let j = 0; j < count; j++) {
    const x = 2 * (j / count - 0.5),
      z = -0.27 - random() * 0.18;
    const y = -0.591 + 0.05 * Math.sin(j * 1.81 + seed) - random() * 0.025,
      r = 0.115 + random() * 0.08;
    p.ball(x, y, z, r * 1.33, r * 0.76, r, [0x144469, 0x157887, 0x2d5e83][j % 3], 9, 5, random() * 0.37);
    // Dye the lower ledges indigo. Little rosettes and flecks break up
    // the large planes, even when seen obliquely around the window.
    p.ball(
      x,
      y + r * 0.35,
      z,
      r * 1.18,
      r * 0.47,
      r,
      (u, v, t) => {
        if (v < -0.16) return 0x302b61;
        if (v < 0.42) return 0x155c79;
        return Math.sin(12 * u + 8 * t) > 0 ? 0x148a89 : 0x30ae95;
      },
      coarse ? 9 : 13,
      coarse ? 5 : 8,
      0.19 * Math.sin(j),
    );
    if (!distant) {
      for (let n = 0; n < (wide ? 2 : 9); n++) {
        const a = n * 2.4 + seed,
          size = 0.008 + 0.007 * Math.cos(n * 1.2);
        const u = Math.cos(a) * (0.35 + 0.054 * n),
          v = Math.sin(a) * (0.35 + 0.054 * n);
        const h = 0.35 + 0.464 * Math.sqrt(1 - u * u - v * v);
        p.ball(x + r * u, y + h * r, z + r * v, size, 0.009, size, n % 3 ? 0x6bd79d : 0xa5ed99, 5, 3);
      }
      for (let n = 0; n < (wide ? 4 : 7); n++) {
        const a = n * 2.4,
          u = Math.sin(a),
          v = Math.cos(a);
        const c = n % 2 ? 0x197895 : 0x3954a5;
        p.ball(
          x + 0.088 + u * 0.028,
          y + 0.109 + v * 0.018,
          z + 0.043 + v * 0.035,
          0.017,
          0.056,
          0.014,
          (u, v) => (v > 0.6 ? 0x74edf4 : c),
          wide ? 5 : 7,
          wide ? 3 : 4,
          -u * 0.9,
          0,
          v * 0.79,
        );
      }
    }
    if (j % 2 === 0) kelp(p, x, y + 0.049, z - 0.061, 0.183 + random() * 0.186, j);
    if (j % 3 === 0 && !distant) fanCoral(p, x, y + 0.091, z + 0.024, 0.157 + 0.148 * random(), (j + seed) % 4);
    if (j % 4 === 1 && !distant) sponge(p, x - 0.07, y + 0.06, z + 0.071, 0.18);
    if (j % 3 === 2) {
      p.ball(x, y + 0.073, z + 0.057, 0.061, 0.124, 0.057, 0x963255, 9, 6);
      for (let i = 0; i < (distant ? 3 : 5); i++) {
        const u = x + 0.035 * Math.sin(i * 2.1 + seed);
        plate(
          p,
          u,
          y + 0.058 + i * 0.027,
          z + 0.064,
          0.118 - 0.011 * i,
          0.027,
          0.084,
          seed + j + i,
          distant,
          coarse ? 14 : 24,
        );
      }
    }
    if (!distant && j % 4 === 1) seaStar(p, x + 0.054, y + 0.093, z + 0.103, 0.064, j);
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
          wide ? 5 : 7,
          wide ? 3 : 4,
        );
      }
    }
  }
  return p.geometry();
}

// Scrolling plate coral. Each lip undulates on two scales and wraps down
// into a dark underside. Pigment pools in the folds and fades at the edge.
export function plate(p, x, y, z, rx, ry, rz, phase, cool, count = 24) {
  const base = p.pos.length / 3;
  const [stem, shade, edge, face] = cool
    ? [0x223b69, 0x21678c, 0x85efdb, 0x23ae99]
    : [0x7e1b51, 0xe44052, 0xffdf85, 0xff7443];
  const section = [
    [0, -1, stem],
    [0.92, 0.22, shade],
    [1, 0.6, edge],
    [0.93, 0.79, edge],
    [0.76, 0.47, face],
    [0, 0.07, shade],
  ];
  for (let j = 0; j < section.length; j++) {
    const [r, h, c] = section[j];
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count,
        u = Math.cos(a),
        v = Math.sin(a);
      const ripple = 0.34 * Math.sin(a * 4 + phase) + 0.21 * Math.sin(a * 7 - phase) + 0.38 * u * Math.cos(phase);
      const k = r * (1 + 0.13 * ripple);
      p.vertex(x + rx * u * k, y + ry * (h + r * ripple), z + rz * v * k, u, j < 2 ? -1 : j === 2 ? 0 : 1.45, v, c);
    }
  }
  p.join(base, count, section.length - 1, true);
}

function seaStar(p, x, y, z, r, phase) {
  p.finish(0.1, 0.24);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25664 + phase,
      u = Math.sin(a) * r,
      v = Math.cos(a) * r;
    p.tube(
      [
        [x, y, z, 0.32 * r, 0xe23551],
        [x + u * 0.55, y + v * 0.5, z + r * 0.12, 0.17 * r, 0xff7144],
        [x + u - 0.13 * v, y + v + 0.13 * u, z, 0.053 * r, 0xffaf44],
        [x + u - 0.17 * v, y + v + 0.17 * u, z, 0.001, 0xffcc76],
      ],
      6,
    );
    p.ball(x + 0.4 * u, y + 0.4 * v, z + 0.31 * r, 0.004, 0.004, 0.004, 0xffef96, 5, 3);
  }
  p.ball(x, y, z, 0.36 * r, 0.36 * r, 0.32 * r, 0xff6742);
  p.finish();
}

export function anemone() {
  const p = new Paint();
  p.ball(0, 0.015, 0, 0.052, 0.036, 0.049, 0x4c246d);
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4,
      u = Math.sin(a),
      v = Math.cos(a),
      r = 0.096 - 0.0039 * i;
    const h = 0.082 + 0.0031 * i + 0.009 * Math.cos(i * 7);
    const x = r * u,
      z = r * v;
    p.finish(0.14, 0.23).tube(
      [
        [x * 0.24, 0.016, z * 0.24, 0.016, 0x601577, 0],
        [x * 0.52, h * 0.47, z * 0.52, 0.012, 0xb039cd, 0.003],
        [x * 0.84, h * 0.81, z * 0.84, 0.009, 0xff59ad, 0.009],
        [x, h, z, 0.005, 0xffb193, 0.013],
      ],
      6,
    );
    p.finish(0.28, 0.85, 0.013).ball(x, h, z, 0.009, 0.011, 0.009, i % 3 ? 0xffce84 : 0x94fff0, 7, 4);
  }
  return p.geometry();
}
