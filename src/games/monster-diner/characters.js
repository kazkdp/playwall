// Curved cross-sections with painted root-to-tip ramps. These are built once
// into the same rigid batches as the rest of the customer.
import { T, Bake, V, cos, sin, tau, gold, ink, milk, red, mint } from './art.js';

function tint(a, b, t) {
  let rgb = 0;
  for (const shift of [0, 8, 16]) {
    const x = (a >> shift) & 255,
      y = (b >> shift) & 255;
    rgb |= Math.round(x + (y - x) * t) << shift;
  }
  return rgb;
}

function surface(b, rows, count, gloss, sample) {
  const xyz = [],
    idx = [],
    color = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < count; i++) {
      const [x, y, z, c] = sample(j, (i * tau) / count);
      xyz.push(x, y, z);
      color.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
      if (!j) continue;
      const k = (j - 1) * count + i,
        l = (j - 1) * count + ((i + 1) % count);
      idx.push(k, l, l + count, k, l + count, k + count);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const start = b.ink.length;
  b.put(g, 0, 0, 0, 0, gloss);
  for (let k = 0; k < color.length; k++) b.ink[start + 4 * Math.floor(k / 3) + (k % 3)] = color[k];
}

// A tapered stroke along a quadratic path, in millimetres. The cross-section
// follows the bend, so a horn can curl back on itself without flat end caps.
function lock(b, from, via, to, width, depth, base, tip, power = 1, steps = 6, sides = 8, gloss = 0.14) {
  const curve = new T.QuadraticBezierCurve3(V(...from), V(...via), V(...to));
  const axis = V(),
    ortho = V(),
    vert = V(0, 0, 1);
  let p, r, c;
  surface(b, steps + 1, sides, gloss, (j, a) => {
    if (a === 0) {
      const u = j / steps;
      p = curve.getPoint(u);
      const tangent = curve.getTangent(u);
      axis.crossVectors(tangent, vert).normalize();
      ortho.crossVectors(axis, tangent);
      r =
        power === 0
          ? Math.pow(sin(Math.PI * u), 0.64)
          : Math.pow(1 - u, power) * (1 + 0.34 * sin(Math.PI * u));
      c = tint(base, tip, Math.sqrt(u));
    }
    const v = axis
      .clone()
      .multiplyScalar(width * r * sin(a))
      .addScaledVector(ortho, depth * r * cos(a))
      .add(p);
    return [v.x * 0.001, v.y * 0.001, v.z * 0.001, c];
  });
}

const palettes = [
  [0x32ba99, 0x59bf68, 0x6093da],
  [0x24c9bd, 0x66a5ff, 0xfc749e],
  [0xffad49, 0xff807b, 0xffb267],
  [0x9874e1, 0x547ebd, 0x8682ff],
  [0xe2f7ff],
];
export function costume(i, face, body, hat, jaw, mat) {
  const ogre = i === 0,
    jelly = i === 1,
    baby = i === 2,
    imp = i === 3,
    vip = i === 4;
  const palette = palettes[i],
    c = palette[Math.floor(Math.random() * palette.length)];
  const low = tint(c, 0x331d60, vip ? 0.45 : 0.54),
    light = tint(c, 0xfff7be, vip ? 0.42 : 0.199);
  const torso = new Bake(),
    head = new Bake(),
    trim = new Bake(),
    chin = new Bake();
  const scarf = vip ? 0x99234d : ogre ? 0xb12732 : 0x205671;
  // Pear-shaped chest, with a shaded collar under the head.
  surface(torso, 12, 22, 0.16, (j, a) => {
    const f = j / 11,
      w = Math.pow(sin(Math.PI * f), 0.53) * (1.3 - 0.52 * f);
    return [
      0.205 * w * sin(a),
      -0.628 + 0.54 * f,
      0.157 * w * cos(a),
      tint(low, c, Math.min(1, 3.2 * (1 - f))),
    ];
  });
  torso.ball(tint(c, milk, 0.82), 0, -0.388, 0.121, 0.155, 0.188, 0.053, 0.12);
  if (!jelly) {
    torso
      .ball(scarf, 0, -0.214, 0.049, 0.219, 0.068, 0.147, 0.25)
      .ball(tint(scarf, red, 0.72), 0, -0.231, 0.066, 0.2, 0.042, 0.139, 0.33);
    if (ogre || imp) {
      lock(torso, [78, -231, 182], [159, -245, 208], [146, -352, 161], 35, 22, scarf, red, 0.68);
      lock(torso, [81, -229, 179], [177, -228, 161], [211, -281, 97], 32, 23, scarf, 0xff7339, 0.75);
      torso.ball(red, 0.096, -0.234, 0.174, 0.047, 0.042, 0.039);
    } else {
      for (const s of [-1, 1]) {
        lock(
          torso,
          [s * 3, -242, 210],
          [s * 64, -249, 213],
          [s * 116, -220, 188],
          47,
          24,
          0x771d48,
          red,
          0,
          8,
        );
        torso.ball(milk, s * 0.068, -0.241, 0.228, 0.008, 0.008, 0.005, 0.2, undefined, 7);
      }
      torso
        .ball(gold, 0, -0.242, 0.234, 0.027, 0.027, 0.014, 2)
        .ball(0x03c9c2, 0, -0.242, 0.245, 0.017, 0.017, 0.008, 1);
    }
  } else {
    torso.ball(0x68efe4, 0, -0.25, 0.103, 0.18, 0.043, 0.085, 1);
    for (let j = 0; j < 5; j++)
      torso.ball(
        milk,
        0.043 * (j - 2),
        -0.276 + 0.004 * (j - 2) ** 2,
        0.181 - 0.004 * (j - 2) ** 2,
        0.012,
        0.014,
        0.01,
      );
  }
  torso.finish(body, mat);

  // Sculpt the cheeks more broadly than the brow. The underside, eye mask
  // and side planes each have their own painted occlusion falloff.
  const W = ogre ? 0.29 : jelly ? 0.228 : 0.248,
    H = jelly ? 0.273 : 0.218;
  surface(head, 21, 36, jelly ? 1.23 : 0.14, (j, a) => {
    const v = Math.PI * (j / 20 - 0.5),
      u = sin(v),
      r = cos(v) ** (ogre ? 0.74 : 0.92);
    const x = W * r * (1 - (jelly ? 0.26 : 0.093) * u) * sin(a),
      y = H * u,
      z = 0.187 * r * cos(a);
    const ao = Math.min(1, Math.max(0, (Math.hypot(x / 0.203, (y - 0.02) / 0.103) - 0.9) * 2.5));
    let pigment = tint(low, c, Math.min(1, 0.81 + 0.34 * u - 0.33 * (1 - ao) * Math.max(0, cos(a))));
    pigment = tint(pigment, light, Math.max(0, u) ** 3 * 0.85);
    return [x, y, z, pigment];
  });
  if (vip || baby) {
    // Two offset rows of swept locks. Leave space for the eyes and hat.
    for (let k = 0; k < 24; k++) {
      const a = (k * tau) / 24,
        x = cos(a),
        y = sin(a),
        swing = sin(k * 4.1);
      lock(
        head,
        [185 * x, 158 * y, 26],
        [257 * x - 22 * y, 220 * y + 24 * x, 58],
        [(292 + 18 * swing) * x - 40 * y, (249 + 18 * swing) * y + 42 * x, 19],
        41,
        64,
        low,
        light,
        0.72,
        6,
        7,
      );
    }
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * 51;
      lock(
        head,
        [x, 167 - x * x * 0.0016, 77],
        [x - 37, 218 - x * x * 0.0018, 142],
        [x + 23, 139 - x * x * 0.0019 + 9 * sin(k * 2), 167 - x * x * 0.0015],
        29,
        34,
        low,
        light,
        0,
        7,
        8,
      );
    }
    for (const s of [-1, 1])
      for (let k = 0; k < 4; k++)
        lock(
          head,
          [s * (184 - k * 31), -56 - k * 21, 92],
          [s * (242 - k * 26), -95 - k * 28, 146],
          [s * (198 - k * 33), -153 - k * 20, 101],
          34,
          38,
          low,
          light,
          0,
          6,
          7,
        );
  }
  for (const s of [-1, 1]) {
    if (imp || ogre || baby) {
      const w = imp ? 462 : ogre ? 364 : 325;
      lock(
        head,
        [s * 198, 0, 6],
        [s * (w - 52), -66, 8],
        [s * w, imp ? 151 : 72, 18],
        68,
        46,
        low,
        c,
        0.68,
        8,
      );
      lock(
        head,
        [s * 239, 0, 45],
        [s * (w - 56), -37, 56],
        [s * (w - 18), imp ? 107 : 46, 39],
        33,
        12,
        0x843458,
        0xffac78,
        0,
        7,
      );
      if (s === -1 && !baby) head.ring(gold, -0.303, -0.053, 0.038, 0.026, 0.006, 2, [0, 0.18, 0], 14);
    }
    if (ogre || vip) {
      const x = ogre ? 212 : 228;
      lock(
        head,
        [s * x, 110, 34],
        [s * 343, 150, 28],
        [s * 282, 266, 63],
        49,
        48,
        0x87514d,
        0xffecae,
        0.78,
        11,
        12,
        0.42,
      );
      head.ring(gold, s * (x + 42) * 0.001, 0.13, 0.038, 0.048, 0.006, 2, [0, 0, -s * 1.09], 18);
    }
    if (jelly) {
      lock(head, [s * 41, 235, 59], [s * 99, 221, 128], [s * 129, 140, 132], 15, 6, c, 0xbffff0, 0, 7);
      for (let j = 0; j < 5; j++) {
        const h = 0.052 + j * 0.029;
        const w = Math.sqrt(1 - (h / 0.273) ** 2) * (1 - (0.26 * h) / 0.273);
        head.ball(mint, s * 0.186 * w, h, 0.109 * w, 0.012, 0.014, 0.012, 0.89, undefined, 10);
      }
    }
  }
  // A shadowed mouth with a curved lower lip, tongue and little milk teeth.
  head
    .ball(0x35132c, 0, -0.091, 0.167, 0.119, 0.072, 0.038, 0.03, undefined, 24)
    .ball(0xff5375, 0, -0.119, 0.195, 0.063, 0.03, 0.012, 0.46);
  for (const s of [-1, 1]) {
    head.ball(tint(c, light, 0.38), s * 0.164, -0.05, 0.14, 0.069, 0.046, 0.038, 0.21, [0, s * 0.3, 0], 22);
    head.ball(0xff8474, s * 0.176, -0.054, 0.175, 0.033, 0.016, 0.005, 0.27, [0, s * 0.3, 0], 18);
    for (let k = 0; k < 3; k++)
      head.ball(
        milk,
        s * (0.159 + k * 0.015),
        -0.052 - 0.006 * (k % 2),
        0.19 - 0.006 * k,
        0.0035,
        0.0035,
        0.003,
        0.32,
        undefined,
        6,
      );
    lock(
      head,
      [s * 78, -58, 207],
      [s * 78, -87, 218],
      [s * 68, -95, 205],
      14,
      10,
      milk,
      0xffda9b,
      0.62,
      6,
      9,
      0.4,
    );
  }
  if (ogre || vip) {
    head.ball(vip ? 0x43557c : low, 0, -0.069, 0.207, 0.042, 0.025, 0.022, 0.32, undefined, 20);
    for (const s of [-1, 1])
      head.ball(ink, s * 0.017, -0.076, 0.226, 0.005, 0.006, 0.003, 0.18, undefined, 8);
  }
  const cw = ogre ? 0.186 : 0.139;
  chin
    .ball(tint(c, low, 0.46), 0, -0.054, 0.052, cw, 0.061, 0.084, 0.18, undefined, 28)
    .ball(vip ? light : tint(c, milk, 0.36), 0, -0.047, 0.069, cw * 0.98, 0.056, 0.086, 0.21, undefined, 32);
  if (ogre)
    for (const s of [-1, 1]) {
      lock(
        chin,
        [s * 125, -45, 105],
        [s * 155, -10, 139],
        [s * 123, 24, 123],
        24,
        19,
        0xd89658,
        milk,
        0.68,
        8,
        10,
        0.47,
      );
      chin.ball(low, s * 0.077, -0.053, 0.139, 0.005, 0.004, 0.002, 0.04, undefined, 6);
    }
  if (vip)
    for (const s of [-1, 1])
      lock(chin, [s * 7, -19, 127], [s * 63, -40, 177], [s * 135, -10, 87], 26, 17, 0x83a8d2, 0xfffee7, 0, 8);
  chin.finish(jaw, mat);
  head.finish(face, mat);
  if (ogre) {
    trim
      .drum(gold, 0, 0.036, 0, 0.076, 0.06, 0.062, 2)
      .ring(0x9b2739, 0, 0.009, 0, 0.061, 0.014)
      .ring(0xffdc6e, 0, 0.025, 0, 0.066, 0.006, 2);
    for (let k = 0; k < 7; k++) {
      const a = (k * tau) / 7,
        x = sin(a),
        z = cos(a);
      trim
        .drum(gold, 0.065 * x, 0.083, 0.065 * z, 0.002, 0.076, 0.033, 2, undefined, 7)
        .ball(0xffd671, 0.065 * x, 0.12, 0.065 * z, 0.01, 0.01, 0.01, 2, undefined, 8)
        .ball(k % 2 ? 0x00c7bd : red, 0.072 * x, 0.049, 0.072 * z, 0.013, 0.014, 0.013, 0.94, undefined, 8);
    }
  } else if (jelly) {
    for (const s of [-1, 1])
      trim
        .line(
          ink,
          [
            [s * 0.04, 0, 0],
            [s * 0.084, 0.106, 0],
            [s * 0.129, 0.134, 0],
          ],
          0.009,
        )
        .ball(mint, s * 0.129, 0.134, 0, 0.042, 0.042, 0.042, 1.23, undefined, 18)
        .ball(milk, s * 0.121, 0.155, 0.041, 0.008, 0.009, 0.004);
  } else if (vip) {
    trim
      .drum(0xad1548, 0, 0.054, 0, 0.06, 0.108, 0.079)
      .ring(gold, 0, 0.103, 0, 0.06, 0.004, 2)
      .ring(gold, 0, 0.029, 0, 0.075, 0.004, 2)
      .ring(red, 0, 0.011, 0, 0.076, 0.011)
      .ball(gold, 0, 0.107, 0, 0.015)
      .line(
        gold,
        [
          [0, 0.11, 0],
          [0.074, 0.13, 0],
          [0.105, 0.045, 0.02],
        ],
        0.005,
        2,
      )
      .ball(gold, 0.105, 0.03, 0.02, 0.013, 0.029, 0.013, 2);
    for (let k = 0; k < 10; k++)
      trim.box(gold, 0.071 * sin(k * 0.628), 0.058, 0.071 * cos(k * 0.628), 0.016, 0.016, 0.006, 0.002, 2, [
        0,
        k * 0.628,
        0.785,
      ]);
  } else {
    trim
      .ball(imp ? ink : red, 0, 0.023, 0, 0.116, 0.067, 0.119)
      .ball(gold, 0, 0.091, 0, 0.019)
      .ball(milk, 0, 0.008, 0.097, 0.099, 0.013, 0.087);
  }
  trim.finish(hat, mat);
  hat.position.set(jelly ? 0 : 0.036, jelly ? 0.237 : vip || baby ? 0.207 : 0.195, 0.02);
  return c;
}
