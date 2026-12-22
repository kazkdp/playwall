import { Group, Vector3 } from '@iwsdk/core';
import { Paint } from './paint.js';
import { BITE_TIME, clamp, length, radius } from './dive.js';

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
  const cheeks = [-1, 1].map((k) => {
    const paint = new Paint().ball(0, 0, 0, 0.18, 0.105, 0.068, 0xff8354, 16, 9);
    for (let j = -1; j <= 1; j++)
      paint.ball(j * 0.057, 0.016 - 0.028 * j * j, k * 0.061, 0.019, 0.02, 0.014, cream, 7, 4);
    const cheek = paint.mesh(mat, body);
    cheek.position.set(0.494, -0.179, 0.844 * k);
    cheek.rotation.y = k * 0.55;
    return cheek;
  });
  // Roll the lip back into a dark bowl with a tongue. The aperture and
  // pearl share this transform through every tilt, turn and pressure change.
  const lips = new Group();
  lips.name = 'Mouth';
  body.add(lips);
  lips.position.set(0.967, -0.139, 0);
  const lip = new Paint()
    .finish(0.19)
    .lathe(
      0,
      0,
      [
        [-0.062, 0.217, 0xe77031],
        [0.062, 0.234, 0xf66736],
        [0.129, 0.221, 0xff9451],
        [0.152, 0.191, 0xffb070],
        [0.15, 0.164, 0xd64538],
        [0.116, 0.151, 0x571532],
        [0.068, 0.119, 0x3e1531],
        [0.059, 0, 0x4c1732],
      ],
      32,
    )
    .finish(0.08)
    .ball(0.079, 0.095, 0, 0.058, 0.032, 0.117, 0xff7984, 16, 8)
    .mesh(mat, lips);
  lip.rotation.z = -Math.PI / 2;
  const mouth = new Vector3();
  let hungry = 0,
    puff = 0,
    previous = 0;
  const smile = new Paint().finish(0.05);
  const curve = [];
  for (let i = -7; i <= 7; i++) {
    const t = i / 7;
    curve.push([0.048 - 0.058 * t * t, 0.115 * t * t - 0.04, t * 0.26, 0.035 - 0.018 * t * t, 0x91362c]);
  }
  smile.tube(curve);
  const grin = smile.mesh(mat, lips);
  const tail = fan().mesh(mat, body);
  const fins = [tail.clone(), tail.clone()];
  const dorsal = tail.clone();
  body.add(...fins, dorsal);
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
    const posing = s.phase === 'ready' || s.phase === 'prize';
    const pose = posing ? 1 : clamp(1 - s.swimTime / 0.37);
    x += (-0.408 - x) * pose;
    const bite = s.bite ? s.bite.age / BITE_TIME : 0;
    const want = s.bite ? 1 : s.appetite;
    // Short interpolation keeps a near miss from snapping the jaw closed.
    const elapsed = Math.max(0, t - previous);
    previous = t;
    hungry += (want - hungry) * (1 - Math.exp(-elapsed / 0.065));
    puff += (a - puff) * (1 - Math.exp(-elapsed / 0.13));
    const gape = s.bite ? 1 - clamp((bite - 0.67) / 0.33) : hungry * clamp((1 - joy) * 5);
    const gulp = Math.sin(Math.PI * clamp((t - s.lastBite) * 4.2));
    const glance = clamp(1 - Math.abs((s.swimTime % 15) - 12.5) / 1.15) * (1 - aim) * (1 - hungry) * (1 - shock);
    const beat = Math.sin(t * 8.7 + 0.7 * Math.sin(t * 3));
    const wobble = Math.sin(shock * 14) * shock;
    const bob = (posing ? 0.017 : 0.003) * Math.sin(t * 3.25);
    root.position.set(x - shock ** 3 * 0.034, s.y + bob, -0.143 - 0.057 * pose);
    root.rotation.set(
      -0.2 + 0.063 * beat + joy * 0.16,
      -0.32 +
        0.042 * beat -
        shock * 0.794 -
        0.57 * s.turn -
        0.3 * joy -
        0.35 * hungry -
        0.65 * glance +
        wobble * 0.24,
      0.12 + 0.047 * beat + clamp(s.v * 0.58, -0.31, 0.31) + 0.34 * wobble + joy * 0.13 + s.gaze * hungry * 0.22,
      'ZXY',
    );
    const r = radius(a);
    root.scale.setScalar(1 + pose * (0.117 / r - 1));
    body.scale.set(length(a) * (1 - 0.19 * wobble - 0.06 * gulp), r * (1 + 0.16 * wobble + 0.072 * gulp), r * 0.94);
    const phase = (t + 0.26 * Math.sin(t * 0.47)) % 3.93,
      blink = 1 - clamp(1 - Math.abs(phase - 3.54) / 0.093);
    for (const { white, pupil, brow, k } of eyes) {
      const wide = 1 + 0.16 * shock - 0.235 * joy - 0.074 * aim + 0.12 * hungry;
      const squint = 1 - Math.max(s.squeeze * 0.87, gulp * 0.94);
      white.scale.set(1, Math.max(0.062, blink * squint) * wide, 1);
      pupil.position.set(
        (0.034 + 0.019 * Math.sin(t * 1.9) + 0.042 * hungry + shock * 0.083 - 0.055 * glance) * k,
        s.gaze * 0.063 + 0.02 * joy,
        0.203,
      );
      pupil.scale.setScalar(1 - 0.38 * shock + 0.08 * joy);
      brow.position.set(0, 0.368 + 0.066 * shock + 0.02 * joy - 0.045 * aim + 0.04 * hungry, -0.085);
      brow.rotation.z = k * (0.1 - 0.45 * aim + 0.29 * shock);
    }
    const open = Math.max(gape, shock * 0.75, pose * 0.12);
    lips.scale.set(
      0.86 + 0.42 * open,
      (0.32 + 0.11 * a + 0.04 * beat) * (1 - 0.86 * gulp) + 0.95 * open,
      0.74 + 0.45 * open + 0.19 * joy,
    );
    lips.position.y = -0.128 - 0.058 * open;
    grin.visible = open < 0.35 && shock < 0.1;
    grin.scale.set(1, 2.46 + joy, 1 + 0.45 * joy + 0.14 * glance);
    const swell = Math.abs(a - puff) * 0.72 + a * 0.12 + 0.68 * gulp + 0.06 * a * Math.sin(t * 17);
    for (const cheek of cheeks) cheek.scale.set(1 + 0.36 * swell, 1 + swell, 1 + 1.23 * swell);
    tail.scale.set(0.811 - a * 0.14, 1.02 - 0.13 * a, 1);
    tail.rotation.set(0, 0.58 * beat, 0.105 * Math.sin(t * 6));
    dorsal.rotation.x = 0.29 * beat;
    for (let j = 0; j < 2; j++) {
      const f = fins[j],
        k = j * 2 - 1;
      f.position.set(-0.14, -0.066, 0.968 * k);
      f.scale.set(0.58 - a * 0.087, 0.58 - a * 0.07, 0.7);
      f.rotation.set(
        k * 0.21,
        k * (0.45 + 0.39 * Math.sin(t * 15 + shock * 18 + 3 * hungry + gulp * 2)),
        0.21 + 0.24 * Math.cos(t * 15),
      );
    }
    // Work entirely in tank coordinates, including for a rotated PlayWall.
    lips.updateMatrix();
    body.updateMatrix();
    root.updateMatrix();
    return mouth.set(0.145, 0, 0).applyMatrix4(lips.matrix).applyMatrix4(body.matrix).applyMatrix4(root.matrix);
  };
}
