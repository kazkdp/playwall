import { Matrix4, PlaneGeometry, Vector3 } from '@iwsdk/core';
import { pi, TAU, paint, oval, lathe, gold, cream, bone, mint, ink, teal, red, ruby, petrol } from './workshop.js';
import { smooth, clamp, R, GATE } from './lane.js';

const shell = [
  [0, 0.023],
  [0.023, 0.023],
  [0.029, 0.026],
  [0.034, 0.033],
  [0.039, 0.045],
  [0.042, 0.061],
  [0.042, 0.075],
  [0.039, 0.091],
  [0.034, 0.103],
  [0.028, 0.115],
  [0.022, 0.128],
  [0.019, 0.14],
  [0.019, 0.15],
  [0.022, 0.16],
  [0.026, 0.17],
  [0.026, 0.18],
  [0.023, 0.19],
  [0.017, 0.197],
  [0.01, 0.201],
  [0, 0.203],
];
const marbles = [0x078cdf, 0xfb2660, 0x863cee, 0x00cbaa, 0xff6816, 0x4753fd];
const costumes = [0xf66183, 0x7b49c7, 0x21a2ce, 0x22ad8a];

function regalia() {
  const c = paint();
  c.drum(gold, 0, 0.008, 0, 0.029, 0.018, 0.034);
  c.ring(0xffdf74, 0, 0, 0, 0.03, 0.004, pi / 2);
  for (let j = 0; j < 7; j++) {
    const a = (TAU * j) / 7,
      x = 0.032 * Math.sin(a),
      z = 0.032 * Math.cos(a);
    c.drum(gold, x, 0.028, z, 0.014, 0.029, 0.001);
    c.bead(cream, x, 0.043, z, 0.004);
    c.bead(j % 2 ? teal : red, x, 0.011, z, 0.0055);
  }
  return c.bake();
}

function shoe() {
  const b = paint();
  b.drum(ruby, 0, 0.021, 0, 0.009, 0.022);
  b.bead(ink, 0, 0.009, 0.004, 0.014, 0.011, 0.021);
  b.bead(red, 0, 0.011, 0.011, 0.014, 0.009, 0.015);
  b.bead(0xffbb68, 0, 0.004, 0.006, 0.014, 0.003, 0.021);
  return b.bake();
}

function key() {
  const g = paint();
  g.drum(gold, 0, 0, 0, 0.005, 0.047, 0.005, 0, 0, pi / 2);
  for (const side of [-1, 1]) g.ring(gold, 0.025, side * 0.013, 0, 0.012, 0.004);
  return g.bake();
}

// The centre of the belly is also the tumbling pivot. A tilted pin is
// supported by its belly, boots or head, whichever reaches the wood first.
export function cast(art, fit) {
  const body = art.batch(lathe(shell, 18), 40, 'PIN'),
    crown = art.batch(regalia(), 2);
  const bead = art.batch(oval(6), 1040),
    boot = art.batch(shoe(), 80),
    winding = art.batch(key(), 1);
  const ball = art.batch(oval(24), 16, 'BALL');
  const shadow = art.batch(new PlaneGeometry(1, 1), 56, 'SHADE');
  const transform = new Matrix4(),
    temp = new Matrix4(),
    axis = new Vector3(),
    up = new Vector3();
  const { front, floor } = fit;
  function pin(p, x, y, z, t, scale, pose, yaw, style = -1) {
    const { kind, angle, dir, panic, blow } = p;
    const king = kind === 'king',
      toy = style >= 0,
      down = pose === 'down',
      wave = pose === 'wave',
      dance = pose === 'dance';
    const pace = kind === 'tiny' ? 19 : king ? 9 + p.hits * 1.6 : 12.8;
    const stride = Math.sin(t * pace + p.id * 0.17),
      jump = Math.abs(stride);
    const raised = down || panic > 0.2 || dance;
    const attitude = king ? blow * 0.26 + p.hits * 0.033 * Math.sin(8 * t) : 0;
    axis.set(Math.cos(dir), 0, -Math.sin(dir));
    transform.makeRotationAxis(axis, angle);
    transform.multiply(temp.makeRotationY(yaw));
    transform.multiply(temp.makeRotationX(down ? 0 : -0.105 + attitude));
    transform.multiply(
      temp.makeRotationZ(down ? 0 : stride * (dance ? 0.36 : king ? 0.06 + 0.048 * p.hits : 0.059) + blow * 0.13),
    );
    up.set(0, 1, 0).transformDirection(transform);
    const lift = down
      ? Math.max(0.042, 0.071 * up.y, -0.104 * up.y + 0.026)
      : 0.071 + jump * (dance ? 0.034 : 0.006);
    transform.scale(up.setScalar(scale));
    transform.setPosition(x, y + lift * scale, z);
    transform.multiply(temp.makeTranslation(0, -0.071, 0));
    const dot = (c, x, y, z, w, h = w, d = w, rz = 0) => bead(c, x, y, z, w, h, d, 0, 0, rz, transform);
    const coat = toy ? costumes[style % 4] : kind === 'gold' ? 0xffbc28 : king ? 0xffde8d : bone;
    body(coat, 0, 0, 0, 1, 1, 1, 0, 0, 0, transform);
    const blinking = (t + p.id * 0.31) % (2.54 + 0.11 * (p.id % 6)) < 0.094;
    const shock = Math.max(panic, blow, down ? 1 : 0);
    for (const side of [-1, 1]) {
      const foot = stride * side;
      boot(
        0xffffff,
        side * 0.016,
        0.013 * Math.max(0, foot),
        foot * 0.014,
        1,
        1,
        1,
        foot * 0.43,
        side * 0.15,
        0,
        transform,
      );
      const waveArm = wave && side === 1;
      const reach = waveArm ? 0.048 + 0.015 * Math.sin(t * 14) : raised ? 0.057 : 0.055 + foot * 0.004;
      const handY = waveArm ? 0.137 : raised ? 0.113 : 0.058 + foot * 0.013;
      const handZ = raised ? 0.012 : -foot * 0.03;
      // Two articulated sleeves and a mitten.
      dot(coat, side * 0.045, 0.086, 0.002, 0.015, 0.007, 0.008, side * (handY - 0.08) * 8);
      dot(
        cream,
        side * reach,
        (handY + 0.086) * 0.5,
        handZ * 0.55,
        0.006,
        0.008 + Math.abs(handY - 0.086) * 0.5,
        0.007,
        -side * 0.12,
      );
      dot(king ? gold : red, side * reach, handY, handZ, 0.012, 0.013, 0.012);
      dot(cream, side * (reach - 0.005), handY + 0.004, handZ + 0.008, 0.005);
      const ex = side * 0.015,
        ey = 0.084 + 0.002 * side * Math.sin(t * 2 + p.id);
      dot(0xff9380, side * 0.025, 0.071, 0.032, 0.008, 0.004, 0.003);
      if (down) {
        for (const d of [-1, 1]) dot(ink, ex, ey, 0.039, 0.002, 0.01, 0.003, d * 0.79);
      } else {
        dot(0xfffdfa, ex, ey, 0.037, 0.011, 0.013 + 0.003 * shock, 0.005);
        const look = clamp(-x * 0.023, -0.004, 0.004);
        dot(ink, ex + look, ey + 0.001, 0.041, 0.0068, blinking ? 0.0014 : 0.009 + shock * 0.002, 0.003);
        if (!blinking) dot(0xffffff, ex + look - 0.002, ey + 0.005, 0.044, 0.0026);
      }
      const arch = king ? 0.54 - blow * 0.92 : wave ? 0.31 : -shock * 0.38;
      dot(ink, ex, 0.101 + shock * 0.006, 0.032, 0.011, king ? 0.0044 : 0.0022, 0.003, side * arch);
      if (king) dot(ink, side * 0.013, 0.067, 0.044, 0.016, 0.006, 0.005, side * 0.23);
      if (kind === 'heavy') dot(petrol, side * 0.029, 0.093, 0.025, 0.009, 0.016, 0.009);
    }
    dot(ink, 0, 0.059, 0.042, shock > 0.2 ? 0.007 : 0.012, 0.005 + 0.008 * shock + 0.002 * stride, 0.003);
    dot(0xff6175, 0, 0.056 - shock * 0.004, 0.045, 0.005, 0.0025 + 0.001 * shock, 0.001);
    if (king || (toy && style === 11))
      crown(0xffffff, 0, 0.193, 0, 1, 1, 1, 0, 0, 0.09 * stride + blow * Math.sin(t * 29) * 0.47, transform);
    if (kind === 'jester' || kind === 'tiny' || (toy && style % 3 === 0)) {
      const color = kind === 'tiny' ? mint : teal;
      dot(color, 0, 0.196, 0, 0.026, 0.014, 0.026);
      dot(petrol, 0.01, 0.191, 0.016, 0.029, 0.003, 0.022, -0.16);
      dot(gold, 0, 0.21, 0, 0.005);
    }
    if (toy || kind === 'heavy') {
      const c = toy ? costumes[(style + 1) % 4] : petrol;
      for (const side of [-1, 1]) dot(c, side * 0.012, 0.12, 0.027, 0.014, 0.01, 0.007, side * 0.18);
      dot(gold, 0, 0.12, 0.033, 0.007);
    }
    if (toy) winding(0xffffff, 0.05, 0.082, 0, 1, 1, 1, t * 7, 0, 0, transform);
    const ground = pose === 'escape' || dance ? floor : 0;
    shadow(0xffffff, x, ground + 0.001, z, scale * 0.155, scale * 0.126, 1, -pi / 2);
  }

  function parade(p, t) {
    const a = p.age,
      side = p.side,
      jump = smooth(a / 0.57),
      back = smooth((a - 1.94) / 1.4);
    const x = p.startX * (1 - jump) + side * (0.44 + 0.095 * Math.sin(a * 5) * (1 - back)) * jump;
    const y = floor * jump + 0.125 * Math.sin(jump * pi);
    const z = (front + 0.095 + 0.065 * Math.sin(a * 3.1)) * (1 - back) + back * 0.026;
    pin(p, x, y, z, t, p.size * (1 - smooth((a - 3) / 0.34)), a > 0.6 && a < 1.94 ? 'dance' : 'escape', back * pi);
  }
  const toy = { id: 0, kind: 'classic', angle: 0, dir: 0, panic: 0, blow: 0 };
  function prize(s, t) {
    const a = 5 - s.wind;
    const drop = smooth(a / 0.65) - smooth((a - 4.35) / 0.65);
    const phase = (TAU * a) / 5;
    const z = GATE + (front - 0.165 - GATE) * smooth(s.time / 1.1);
    pin(
      toy,
      0.47 * Math.sin(phase) * drop,
      floor * drop + 0.095 * Math.sin(pi * drop),
      z + drop * (0.09 + 0.13 * Math.cos(phase * 2)),
      t,
      0.84,
      s.wind ? 'escape' : 'wave',
      drop * 0.8 * Math.cos(phase),
      s.prize,
    );
  }
  return function draw(s, t) {
    for (const p of s.pins) {
      if (p.mode === 'off') continue;
      if (p.mode === 'escape') {
        parade(p, t);
        continue;
      }
      const enter = p.mode === 'walk' && s.phase === 'play' ? smooth(p.age / 0.22) : 1;
      const size = p.size * enter * (p.mode === 'down' ? 1 - smooth((p.age - 0.78) / 0.34) : 1);
      pin(p, p.x, p.y + 0.046 * Math.sin(enter * pi), p.z, t, size, s.phase === 'idle' ? 'wave' : p.mode, p.yaw);
    }
    if (s.phase === 'prize') prize(s, t);
    for (const d of s.docks) {
      const u = 1 - (1 - clamp(d.age, 0, 1)) ** 2,
        z = -1.93 + (d.z + 1.93) * u;
      const size = R * (s.phase === 'prize' ? 1.22 : 1) * (1 + 0.06 * Math.sin(t * 4) * smooth(d.age));
      ball(marbles[d.color], d.x, d.y + (1 - u) * 0.09, z, size, size, size, (z - d.z) / R);
    }
    for (const b of s.balls)
      if (b.mode !== 'off') {
        ball(marbles[b.color], b.x, b.mode === 'roll' ? R : b.y, b.z, R, R, R, b.rot, b.spin * b.age);
        if (b.mode !== 'held') shadow(0xffffff, b.x, 0.001, b.z, 0.16, 0.15, 1, -pi / 2);
      }
  };
}
