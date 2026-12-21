import { Group } from '@iwsdk/core';
import { Paint } from './paint.js';
import { clamp, length, radius } from './dive.js';

const gold = 0xffb321,
  ink = 0x391d34,
  cream = 0xfff1ba;

// A lobed fan with radial fin rays. Local +x is the root, -x the trailing edge.
function fan() {
  const f = new Paint();
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.205;
    const w = 0.49 + 0.042 * Math.cos(i * 2.09);
    f.ball(
      -w * Math.cos(a),
      w * Math.sin(a),
      0,
      w,
      0.145,
      0.065,
      (u) => (u < -0.65 ? 0xffda54 : u > 0.36 ? gold : 0xff823a),
      12,
      6,
      -a,
    );
    for (const side of [-1, 1]) {
      f.tube(
        [
          [0, 0, 0, 0.008, gold],
          [-0.48, 0.46 * Math.tan(a), 0.065 * side, 0.016, 0xffe68b],
          [-1.83 * w * Math.cos(a), 1.83 * w * Math.sin(a), 0.029 * side, 0.007, 0xffb441],
        ],
        4,
      );
    }
  }
  return f;
}

function skin() {
  const body = new Paint().finish(0.18);
  body.ball(
    0,
    0,
    0,
    1,
    1,
    1,
    (x, y, z) => {
      const line = y + 0.3 + x * 0.08 + Math.sin(x * 9 + z * 2) * 0.043;
      if (line < 0) return y < -0.75 ? 0xffdfa1 : cream;
      if (line < 0.06) return 0xffcf51;
      return y > 0.55 ? 0xffb513 : 0xffcf1a;
    },
    52,
    36,
  );
  // Directional rows leave a clean face. Broad rounded bases grow out of
  // the skin and taper towards soft vanilla tips.
  body.finish(0.08);
  for (let j = 0; j < 6; j++) {
    const b = (j - 2.5) * 0.47;
    const n = Math.round(12 * Math.cos(b));
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) * Math.PI * 2) / n;
      const x = Math.cos(a) * Math.cos(b),
        y = Math.sin(b),
        z = Math.sin(a) * Math.cos(b);
      if (x > 0.22 || (x < -0.84 && Math.abs(y) < 0.4)) continue;
      const base = y < -0.31 ? 0xffdda0 : 0xf89c21;
      const tip = y < -0.31 ? 0xfff3ce : 0xffe769;
      const h = 1.105 + 0.032 * Math.sin(9 * a);
      body.tube(
        [
          [x * 0.97, y * 0.97, z * 0.97, 0.1, base],
          [x * 1.04 - 0.012, y * 1.04, z * 1.04, 0.067, tip],
          [x * h - 0.035, y * h, z * h, 0.032, tip],
          [x * (h + 0.02) - 0.04, y * (h + 0.02), z * (h + 0.02), 0, tip],
        ],
        8,
      );
    }
  }
  for (const k of [-1, 1]) {
    // Russet freckles and scattered flecks of sunlight along both flanks.
    for (const [x, y, r] of [
      [-0.71, 0.39, 0.125],
      [-0.49, 0.56, 0.087],
      [-0.33, 0.32, 0.068],
      [-0.13, 0.65, 0.103],
      [0.11, 0.45, 0.057],
      [0.28, 0.69, 0.081],
      [-0.78, 0.08, 0.067],
      [-0.49, 0.14, 0.093],
    ]) {
      const z = Math.sqrt(1 - x * x - y * y) * k;
      body.ball(x * 0.989, y * 0.989, z * 0.989, r, r, 0.035, 0xe17b1c, 9, 5, 0, Math.atan2(x, z), -Math.asin(y));
    }
    body.ball(0.494, -0.179, 0.844 * k, 0.177, 0.095, 0.048, 0xff8952, 18, 9, 0.1, k * 0.55);
    for (let i = 0; i < 3; i++) {
      body.ball(
        0.452 + i * 0.048,
        -0.173 + (i % 2) * 0.038,
        k * (0.904 - i * 0.029),
        0.018,
        0.019,
        0.02,
        cream,
        7,
        4,
      );
    }
    body.ball(0.952, 0.116, 0.275 * k, 0.025, 0.036, 0.025, 0xa84e27, 9, 6);
  }
  return body;
}

function eye(parent, k, mat) {
  const socket = new Group();
  socket.position.set(0.704, 0.177, 0.616 * k);
  socket.rotation.y = k === 1 ? 0.85 : Math.PI - 0.85;
  parent.add(socket);
  const white = new Paint()
    .finish(0.14)
    .ball(0, 0.009, -0.017, 0.312, 0.344, 0.244, 0xba581c, 22, 15)
    .ball(0, 0, 0, 0.301, 0.318, 0.262, 0xfffbde, 24, 16)
    .mesh(mat, socket);
  const pupil = new Paint()
    .finish(0.08)
    .ball(0, 0, 0, 0.215, 0.235, 0.095, ink, 24, 14)
    .ball(0, -0.019, 0.019, 0.196, 0.206, 0.092, (x, y) => (y < -0.53 ? 0x53bbad : 0x126184), 22, 12)
    .ball(0, 0.019, 0.05, 0.164, 0.183, 0.084, 0x17162b, 22, 14)
    .finish(0.15, 0.93)
    .ball(-0.065 * k, 0.102, 0.126, 0.062, 0.066, 0.026, 0xfffffa, 14, 8)
    .ball(0.078 * k, -0.057, 0.131, 0.03, 0.03, 0.018, 0xd2ffff, 11, 6)
    .mesh(mat, white);
  const brow = new Paint().finish(0.04).ball(0, 0.012, 0, 0.148, 0.032, 0.039, 0x91402b, 14, 7).mesh(mat, socket);
  return { white, pupil, brow, k };
}

export function puffer(parent, mat) {
  const root = new Group(),
    body = skin().mesh(mat, root);
  root.name = 'Pip';
  parent.add(root);
  const eyes = [eye(body, 1, mat), eye(body, -1, mat)];
  const lips = new Group();
  body.add(lips);
  lips.position.set(0.992, -0.118, 0);
  const lip = new Paint()
    .finish(0.18)
    .ball(0, 0, 0, 0.071, 0.112, 0.157, 0xef6733, 20, 10)
    .ball(0.045, 0.019, 0, 0.042, 0.087, 0.134, 0xff995a, 20, 10)
    .ball(0.077, 0.013, 0, 0.02, 0.059, 0.099, 0x602237, 19, 10)
    .ball(0.092, -0.013, 0, 0.011, 0.022, 0.065, 0xff8582, 14, 7)
    .mesh(mat, lips);
  const smile = new Paint().finish(0.05);
  const curve = [];
  for (let i = -7; i <= 7; i++) {
    const t = i / 7;
    curve.push([0.048 - 0.058 * t * t, 0.115 * t * t - 0.04, t * 0.26, 0.035 - 0.018 * t * t, 0x91362c]);
  }
  smile.tube(curve);
  const grin = smile.mesh(mat, lips);
  const fin = fan();
  const tail = fin.mesh(mat, body);
  const fins = [-1, 1].map((k) => fin.mesh(mat, body));
  const dorsal = fin.mesh(mat, body);
  dorsal.position.set(-0.46, 0.83, 0);
  dorsal.scale.set(0.37, 0.312, 0.62);
  dorsal.rotation.z = -0.85;
  tail.position.set(-0.909, 0, 0);
  return (s, x) => {
    const t = s.time,
      a = s.fill,
      shock = s.ouch,
      joy = s.joy,
      aim = s.focus;
    const beat = Math.sin(t * 8.7 + 0.7 * Math.sin(t * 3));
    const wobble = Math.sin(shock * 14) * shock;
    const bob = (s.started ? 0.003 : 0.011) * Math.sin(t * 3.25);
    root.position.set(x - shock ** 3 * 0.034, s.y + bob, -0.143);
    root.rotation.set(
      -0.2 + 0.063 * beat + joy * 0.16,
      -0.269 + 0.042 * beat - shock * 0.794 - 0.92 * s.turn - 0.27 * joy,
      0.12 + 0.047 * beat + clamp(s.v * 0.58, -0.31, 0.31) + 0.34 * wobble + joy * 0.13,
      'ZXY',
    );
    const r = radius(a);
    body.scale.set(length(a) * (1 - 0.19 * wobble), r * (1 + 0.16 * wobble), r * 0.94);
    const phase = (t + 0.26 * Math.sin(t * 0.47)) % 3.93,
      blink = 1 - clamp(1 - Math.abs(phase - 3.54) / 0.093);
    for (const { white, pupil, brow, k } of eyes) {
      const wide = 1 + 0.16 * shock - 0.235 * joy - 0.074 * aim;
      white.scale.set(1, Math.max(0.062, blink) * wide, 1);
      pupil.position.set((0.049 + 0.024 * Math.sin(t * 1.9) - shock * 0.091) * k, s.gaze * 0.063 + 0.02 * joy, 0.203);
      pupil.scale.setScalar(1 - 0.38 * shock + 0.08 * joy);
      brow.position.set(0, 0.368 + 0.066 * shock + 0.02 * joy - 0.045 * aim, -0.085);
      brow.rotation.z = k * (0.1 - 0.45 * aim + 0.29 * shock);
    }
    lip.scale.set(1 + a * 0.24, 0.81 + a * 0.31 + shock * 0.8 + 0.064 * beat - joy * 0.22, 1 + 0.47 * joy);
    grin.visible = joy > 0.05 || (shock < 0.02 && a < 0.45);
    tail.scale.set(0.811 - a * 0.14, 1.02 - 0.13 * a, 1);
    tail.rotation.set(0, 0.58 * beat, 0.105 * Math.sin(t * 6));
    dorsal.rotation.x = 0.29 * beat;
    for (let j = 0; j < 2; j++) {
      const f = fins[j],
        k = j * 2 - 1;
      f.position.set(-0.14, -0.066, 0.968 * k);
      f.scale.set(0.58 - a * 0.087, 0.58 - a * 0.07, 0.7);
      f.rotation.set(k * 0.21, k * (0.45 + 0.39 * Math.sin(t * 15 + shock * 18)), 0.21 + 0.24 * Math.cos(t * 15));
    }
  };
}
