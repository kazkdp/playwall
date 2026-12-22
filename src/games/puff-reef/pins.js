// Cast metal rims with three raised enamel designs. Each pin is one draw.
// Coordinates are in pin radii, with the relief facing the viewer.
import { Paint } from './paint.js';

const navy = 0x09284b,
  ivory = 0xfff5bb;
const alloys = [
  [0x8c3b2f, 0xe47d45, 0xffc088],
  [0x43618b, 0xafdcf7, 0xf3fcff],
  [0x9b4624, 0xffb320, 0xffed81],
];
function smile(p, x, y, z, size) {
  for (const k of [-1, 1]) {
    p.ball(x + k * size * 0.5, y + 0.08 * size, z, 0.175 * size, 0.222 * size, 0.15 * size, navy, 12, 7);
    p.finish(0.14, 0.95).ball(
      x + k * size * 0.5 - 0.035 * size,
      y + 0.16 * size,
      z + 0.129 * size,
      0.059 * size,
      0.067 * size,
      0.048 * size,
      0xffffff,
      7,
      4,
    );
    p.finish(0.12, 0.18);
  }
  p.tube(
    [
      [-0.25, -0.14],
      [-0.14, -0.26],
      [0, -0.3],
      [0.14, -0.26],
      [0.25, -0.14],
    ].map(([u, v]) => [x + u * size, y + v * size, z + 0.056 * size, 0.047 * size, navy]),
    6,
  );
}

function coralStar(p) {
  for (let j = 0; j < 5; j++) {
    const a = j * Math.PI * 0.4,
      u = Math.sin(a),
      v = Math.cos(a);
    p.tube(
      [
        [0, 0, 0.21, 0.302, 0xe62c51],
        [u * 0.395, v * 0.395, 0.242, 0.202, 0xff4e4a],
        [u * 0.659, v * 0.659, 0.256, 0.097, 0xff914e],
        [u * 0.728, v * 0.728, 0.248, 0.043, 0xffbe64],
        [u * 0.747, v * 0.747, 0.24, 0, 0xffdc68],
      ],
      10,
    );
    p.ball(0.426 * u, 0.426 * v, 0.437, 0.044, 0.044, 0.027, ivory, 7, 4);
    p.ball(0.555 * u, 0.555 * v, 0.374, 0.032, 0.032, 0.021, ivory, 7, 4);
  }
  p.ball(0, 0, 0.31, 0.387, 0.366, 0.188, 0xff624e, 18, 10);
  smile(p, 0, 0.01, 0.485, 0.333);
}
function moonShell(p) {
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.292;
    p.ball(
      0.472 * Math.sin(a),
      -0.414 + 0.472 * Math.cos(a),
      0.24,
      0.157,
      0.547,
      0.123,
      (x, y) => (y > 0.67 ? 0xffd6de : y < -0.3 ? 0x7846aa : i % 2 ? 0xd568e8 : 0xff91cf),
      11,
      7,
      -a,
    );
  }
  p.finish(0.53, 0.38).ball(0, -0.115, 0.41, 0.296, 0.287, 0.232, (x, y) => (y < -0.3 ? 0x80eaff : 0xfff2fa), 18, 12);
  p.finish(0.2, 0.94).ball(-0.118, 0.02, 0.596, 0.054, 0.045, 0.025, 0xffffff, 9, 5);
  for (let i = -3; i <= 3; i++)
    p.ball(i * 0.113, -0.49 + 0.01 * i * i, 0.245, 0.098, 0.125, 0.098, 0xcb8afc, 9, 5, -0.14 * i);
}
function royalPip(p) {
  for (const k of [-1, 1]) {
    for (let n = 0; n < 3; n++)
      p.ball(k * 0.542, -0.11 + n * 0.078, 0.235, 0.191, 0.07, 0.091, 0xff8f22, 9, 6, k * (n - 1) * 0.53);
    p.ball(k * 0.282, -0.188, 0.48, 0.093, 0.042, 0.03, 0xff7c57, 9, 5);
  }
  p.ball(0, -0.066, 0.254, 0.535, 0.493, 0.302, (x, y) => (y < -0.37 ? ivory : 0xffcf21), 22, 14);
  smile(p, 0, -0.066, 0.535, 0.427);
  for (let j = -1; j <= 1; j++) {
    const h = j ? 0.614 : 0.74;
    p.tube(
      [
        [0.178 * j, 0.329, 0.35, 0.164, 0xe54a46],
        [0.257 * j, h, 0.34, 0.028, 0xffca33],
      ],
      8,
    );
    p.finish(0.3, 0.64).ball(0.257 * j, h, 0.34, 0.056, 0.056, 0.056, ivory, 8, 4);
  }
  p.ball(0, 0.352, 0.403, 0.372, 0.062, 0.065, 0xffba26);
  p.ball(0, 0.39, 0.481, 0.068, 0.083, 0.04, 0x0defdf);
}

export function prizePin(index, parent, material) {
  const p = new Paint().finish(0.49, 0.17);
  const [shadow, rim, trim] = alloys[index];
  // Flat back and bevel under the score stamp, visible when the pin turns.
  p.tube(
    [
      [0, 0, -0.02, 0.92, shadow],
      [0, 0, -0.113, 0.875, rim],
      [0, 0, -0.151, 0.812, trim],
      [0, 0, -0.151, 0, rim],
    ],
    36,
  );
  p.ball(0, 0, 0, 1, 1, 0.141, (x, y, z) => (z < 0.1 ? shadow : rim), 36, 10);
  p.ball(0, 0, 0.066, 0.941, 0.941, 0.102, trim, 36, 9);
  p.finish(0.19, 0.05).ball(0, 0, 0.101, 0.854, 0.854, 0.095, (x, y) => (y > 0.38 ? 0x197693 : navy), 36, 9);
  p.finish(0.23, 0.5);
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI * 0.1;
    p.ball(0.902 * Math.cos(a), 0.902 * Math.sin(a), 0.119, 0.028, 0.028, 0.026, i % 2 ? rim : trim, 5, 3);
  }
  p.finish(0.2, 0.21);
  [coralStar, moonShell, royalPip][index](p);
  return p.mesh(material, parent);
}
