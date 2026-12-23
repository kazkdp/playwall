import { Group, Mesh, BufferAttribute, BufferGeometry, Color, Vector4 } from '@iwsdk/core';
import { ink, rubber, gold, brass, ivory, chrome, steel, scarlet, PI, TAU, half, pool, lacquer } from './paint.js';
import { AXLE, HUB, R, clamp, feed, lift, rear, smooth } from './race.js';

const white = 0xfff8e9,
  leather = 0x923e25,
  coal = 0x171c2c,
  glass = 0x096395;
const axles = [-AXLE, AXLE, 0];
const numbers = [7, 2, 4, 6];
const digits = {
  7: [
    [-1, 1],
    [1, 1],
    [-0.45, -1],
  ],
  2: [
    [-1, 0.61],
    [-0.6, 1],
    [0.6, 1],
    [1, 0.58],
    [0.92, 0.21],
    [-1, -1],
    [1, -1],
  ],
  4: [
    [0.56, -1],
    [0.56, 1],
    [-1, -0.32],
    [1, -0.32],
  ],
  6: [
    [0.8, 0.86],
    [0, 1],
    [-0.93, 0.35],
    [-0.93, -0.62],
    [-0.48, -1],
    [0.45, -1],
    [0.92, -0.56],
    [0.8, 0.03],
    [0.34, 0.2],
    [-0.93, 0],
  ],
};

export function numeral(b, kind, x, y, z, side = 1) {
  b.path(
    ink,
    digits[numbers[kind]].map(([a, d]) => [x + 0.0115 * a * side, y + 0.017 * d, z]),
    0.0038,
    6,
  );
}

// Cross sections [station along chassis, centre height, height radius, half beam].
// Duplicate the seam normal across the longitudinal enamel pinstripes.
function shell(b, sections, striped = true, segments = 28, body = white) {
  const positions = [],
    ids = [];
  for (const [x, y, h, w] of sections)
    for (let j = 0; j < segments; j++) {
      const a = (TAU * j) / segments;
      positions.push(x, y + Math.cos(a) * h, Math.sin(a) * w);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  for (let i = 0; i < sections.length - 1; i++)
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j,
        d = i * segments + ((j + 1) % segments);
      ids.push(a, d, a + segments, d, d + segments, a + segments);
    }
  g.setIndex(ids);
  g.computeVertexNormals();
  const p = g.attributes.position,
    n = g.attributes.normal;
  const paint = b.tag;
  // Keep normals continuous at colour boundaries.
  for (let j = 0; j < segments; j++) {
    const gap = Math.min(j, segments - 1 - j);
    const stripe = striped && gap < 2;
    b.tag = stripe ? 0 : paint;
    const row = [],
      normals = [],
      ix = [];
    for (let i = 0; i < sections.length; i++) {
      for (const a of [i * segments + j, i * segments + ((j + 1) % segments)]) {
        row.push(p.getX(a), p.getY(a), p.getZ(a));
        normals.push(n.getX(a), n.getY(a), n.getZ(a));
      }
      const k = i * 2;
      if (i) ix.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
    const strip = new BufferGeometry();
    strip.setAttribute('position', new BufferAttribute(new Float32Array(row), 3));
    strip.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
    strip.setIndex(ix);
    b.put(strip, stripe ? (gap === 0 ? ivory : gold) : body, 0, 0, 0, 1, 1, 1);
  }
  b.tag = paint;
}
function coachwork(batch, kind) {
  const b = batch(),
    aero = kind === 1,
    buggy = kind === 2,
    six = kind === 3;
  b.gloss = 0.68;
  b.tag = 1;
  const length = buggy ? 0.175 : aero ? 0.24 : 0.207;
  shell(b, [
    [-length, 0.073, 0.003, 0.005],
    [-length + 0.009, 0.073, 0.023, 0.029],
    [-0.143, 0.078, 0.049, 0.06],
    [-0.094, 0.076, 0.056, 0.072],
    [-0.058, 0.061, 0.038, 0.078],
    [-0.006, 0.056, 0.034, 0.076],
    [0.042, 0.067, 0.045, 0.069],
    [0.065, 0.079, 0.054, 0.069],
    [0.12, buggy ? 0.064 : 0.08, buggy ? 0.04 : 0.053, 0.064],
    [length - 0.025, aero ? 0.066 : 0.077, aero ? 0.04 : 0.046, 0.053],
    [length - 0.006, 0.073, 0.034, 0.037],
    [length, 0.073, 0.026, 0.03],
  ]);
  if (aero) {
    b.oval(white, -0.172, 0.111, 0, 0.075, 0.054, 0.025, 16, 0, 0, 0.28);
    for (const s of [-1, 1]) b.oval(white, 0.012, 0.046, 0.069 * s, 0.204, 0.023, 0.015, 16);
  }
  if (buggy) {
    b.oval(white, 0, 0.055, 0, 0.14, 0.043, 0.077, 16);
    for (const x of [-0.135, 0.135])
      for (const s of [-1, 1]) b.oval(white, x, 0.118, 0.104 * s, 0.061, 0.01, 0.032, 12);
  }
  if (six) {
    b.box(white, -0.202, 0.151, 0, 0.055, 0.012, 0.211, 0, 0, -0.16);
    for (const s of [-1, 1]) {
      b.oval(white, -0.205, 0.151, 0.107 * s, 0.037, 0.026, 0.006, 10);
      b.oval(white, -0.17, 0.117, s * 0.049, 0.036, 0.066, 0.018, 12, 0, 0, 0.39);
    }
  }
  b.tag = 0;
  b.gloss = 0.38;
  b.oval(ink, 0, 0.034, 0, 0.176, 0.016, 0.068, 14);
  b.oval(leather, -0.024, 0.095, 0, 0.082, 0.021, 0.064, 18);
  b.oval(0x481e21, -0.024, 0.102, 0, 0.074, 0.019, 0.057, 18);
  b.oval(leather, -0.089, 0.127, 0, 0.021, 0.047, 0.052, 14, 0, 0, 0.27);
  b.oval(0xe79a60, -0.09, 0.143, 0, 0.016, 0.029, 0.046, 12, 0, 0, 0.27);
  b.rod(steel, [0.059, 0.092, 0], [0.029, 0.14, 0], 0.004);
  b.ring(0x703326, 0.034, 0.137, 0, 0.033, 0.004, 20, 0, half, 0.38);
  b.rod(chrome, [0.034, 0.137, -0.03], [0.034, 0.137, 0.03], 0.003);
  b.cyl(brass, 0.034, 0.137, 0, 0.009, 0.008, 10, 0, 0, half);
  // A recessed oval radiator, chrome slats, headlights and split bumper.
  b.oval(brass, length, 0.073, 0, 0.005, 0.031, 0.036, 16);
  b.oval(coal, length + 0.003, 0.073, 0, 0.005, 0.027, 0.032, 16);
  for (let j = -3; j <= 3; j++) b.box(chrome, length + 0.008, 0.073, j * 0.007, 0.002, 0.045 - 0.002 * j * j, 0.0017);
  for (const s of [-1, 1]) {
    if (buggy || six) {
      b.path(
        steel,
        [
          [-0.091, 0.084, 0.059 * s],
          [-0.118, 0.208, 0.059 * s],
          [-0.098, 0.225, 0.059 * s],
          [-0.098, 0.225, 0],
        ],
        0.005,
      );
      b.cyl(gold, 0.119, 0.115, 0.046 * s, 0.021, 0.023, 12, 0, 0, half);
      b.oval(ivory, 0.133, 0.115, 0.046 * s, 0.007, 0.018, 0.018, 10);
    }
    b.rod(chrome, [0.041, 0.106, 0.055 * s], [0.06, 0.148, 0.084 * s], 0.0035);
    b.tag = 1;
    b.oval(white, 0.062, 0.148, 0.084 * s, 0.011, 0.012, 0.021, 12);
    b.tag = 0;
    b.oval(0x94dcfc, 0.055, 0.148, 0.084 * s, 0.006, 0.01, 0.017, 10);
    for (let i = 0; i < 4; i++) {
      const x = 0.076 + i * 0.014;
      b.rod(steel, [x, 0.103, 0.062 * s], [x - 0.005, 0.082, 0.068 * s], 0.0025);
      b.rod(chrome, [x - 0.005, 0.071, 0.058 * s], [x - 0.025, 0.045, 0.077 * s], 0.004);
    }
    b.rod(steel, [-0.19, 0.045, 0.075 * s], [0.09, 0.045, 0.075 * s], 0.007, 10);
    b.rod(chrome, [-0.211, 0.05, 0.075 * s], [-0.141, 0.05, 0.075 * s], 0.009, 10);
    b.cyl(ink, -0.212, 0.05, 0.075 * s, 0.006, 0.002, 8, 0, 0, half);
    for (const x of six ? axles : [-AXLE, AXLE]) {
      for (const k of [-1, 1]) b.rod(chrome, [x + 0.034 * k, 0.041, 0.048 * s], [x, 0.054, 0.109 * s], 0.004);
      b.rod(ink, [x + 0.022, 0.095, 0.043 * s], [x, 0.055, 0.092 * s], 0.005);
      for (let j = 1; j <= 4; j++)
        b.oval(gold, x + 0.022 - 0.003 * j, 0.094 - 0.0058 * j, (0.043 + 0.007 * j) * s, 0.008, 0.003, 0.008, 7);
    }
    // Painted race roundel, with a hand-lettered numeral on each flank.
    const x = six ? 0.072 : 0,
      y = six ? 0.087 : 0.076;
    b.disc(brass, x, y, 0.075 * s, 0.032, 0.009, 22);
    b.disc(ivory, x, y, 0.081 * s, 0.029, 0.005, 22);
    numeral(b, kind, x, y, 0.084 * s, s);
    for (let i = 0; i < 5; i++) b.oval(gold, -0.056 + i * 0.023, 0.052, s * 0.076, 0.0021, 0.0021, 0.0021, 6);
    b.oval(brass, -length + 0.009, 0.085, 0.026 * s, 0.009, 0.011, 0.01, 10);
    b.tag = 5;
    b.oval(scarlet, -length + 0.004, 0.085, 0.026 * s, 0.008, 0.009, 0.008, 9);
    b.tag = 0;
  }
  return b.geometry();
}

function head(batch) {
  const b = batch();
  b.gloss = 0.07;
  b.oval(white, 0, 0, 0, 0.074, 0.065, 0.061, 24);
  for (const s of [-1, 1]) {
    b.oval(coal, 0.061 * s, 0.043, -0.006, 0.027, 0.028, 0.021, 14);
    b.oval(0x47314a, 0.062 * s, 0.043, 0.008, 0.017, 0.017, 0.009, 10);
    b.oval(coal, 0.029 * s, -0.003, 0.054, 0.022, 0.026, 0.011, 16, 0, s * 0.37, s * 0.46);
    b.oval(0xff9292, 0.046 * s, -0.022, 0.045, 0.011, 0.005, 0.005, 10, 0, s * 0.52);
    b.tag = 2;
    b.gloss = 0.28;
    b.oval(0x794530, 0.026 * s, -0.001, 0.063, 0.012, 0.014, 0.007, 14);
    b.oval(0x080e1c, 0.026 * s, 0.001, 0.065, 0.0105, 0.012, 0.006, 12);
    b.gloss = -1.12;
    b.oval(0xffffff, 0.026 * s - 0.003, 0.006, 0.071, 0.0043, 0.0043, 0.002, 9);
    b.oval(0xffebbf, 0.026 * s + 0.004, -0.004, 0.071, 0.0019, 0.0019, 0.001, 7);
    b.tag = 0;
    b.gloss = 0.07;
  }
  b.oval(0xffefdb, 0, -0.021, 0.057, 0.024, 0.016, 0.009, 14);
  b.oval(ink, 0, -0.015, 0.066, 0.009, 0.006, 0.005, 12);
  b.oval(0xe3f9ff, -0.003, -0.013, 0.0705, 0.0021, 0.0012, 0.0005, 8);
  b.tag = 3;
  b.oval(coal, 0, -0.029, 0.065, 0.009, 0.006, 0.002, 12);
  b.oval(0xff6974, 0, -0.031, 0.067, 0.005, 0.0026, 0.001, 10);
  for (const s of [-1, 1]) b.rod(coal, [s * 0.005, -0.028, 0.065], [s * 0.01, -0.025, 0.064], 0.0013);
  // Open face helmet and flying goggles pushed up above the eyes.
  b.gloss = 0.65;
  b.tag = 1;
  b.oval(white, 0, 0.028, -0.011, 0.076, 0.057, 0.066, 22);
  b.tag = 0;
  b.oval(ivory, 0, 0.044, -0.013, 0.012, 0.043, 0.066, 16);
  b.oval(leather, 0, 0.034, -0.009, 0.078, 0.014, 0.068, 20);
  b.oval(gold, 0, 0.036, 0.048, 0.074, 0.005, 0.015, 18);
  for (const s of [-1, 1]) {
    b.oval(brass, s * 0.014, 0.047, -0.012, 0.0026, 0.038, 0.058, 16);
    b.box(brass, s * 0.073, 0.034, 0.01, 0.009, 0.016, 0.017);
    b.box(leather, s * 0.076, 0.034, 0.01, 0.005, 0.009, 0.01);
    b.disc(leather, 0.027 * s, 0.047, 0.049, 0.024, 0.012, 18);
    b.disc(brass, 0.027 * s, 0.047, 0.056, 0.022, 0.009, 18);
    b.oval(glass, 0.027 * s, 0.047, 0.061, 0.018, 0.017, 0.006, 16);
    b.oval(0x64e2ff, 0.027 * s - 0.004, 0.052, 0.067, 0.011, 0.003, 0.001, 10, 0, 0, 0.53);
    b.oval(white, 0.027 * s + 0.006, 0.045, 0.067, 0.002, 0.002, 0.001, 8);
  }
  b.rod(gold, [-0.009, 0.046, 0.06], [0.009, 0.046, 0.06], 0.0035);
  return b.geometry();
}
function arm(batch) {
  const b = batch();
  b.oval(coal, 0.022, 0, 0, 0.039, 0.014, 0.015, 12);
  b.oval(ivory, 0.041, 0, 0, 0.007, 0.016, 0.016, 10);
  b.oval(coal, 0.058, 0, 0, 0.02, 0.017, 0.015, 12);
  b.oval(0xff968a, 0.057, 0, 0.014, 0.008, 0.006, 0.002, 10);
  for (let i = -1; i <= 1; i++) b.oval(0xffaaa1, 0.069, i * 0.007, 0.01, 0.003, 0.003, 0.002, 7);
  return b.geometry();
}

// A bevelled tyre with twin tread channels, fluted cast spokes and trim ring.
// The centre nut is a separate captive part for the two accessible wheels.
function tyre(batch, worn) {
  const b = batch();
  b.gloss = 0.055;
  b.disc(rubber, 0, 0, 0, 0.053, 0.038, 24);
  for (const s of [-1, 1]) {
    b.ring(rubber, 0, 0, s * 0.017, 0.046, 0.008, 24);
    b.disc(steel, 0, 0, s * 0.019, 0.035, 0.007, 20);
  }
  for (let i = -1; i <= 1; i++) b.disc(0x131a26, 0, 0, i * 0.009, R, 0.003, 24);
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12;
    b.box(0x313749, 0.053 * Math.sin(a), 0.053 * Math.cos(a), 0, 0.005, 0.0016, 0.034, 0.11, 0, -a);
  }
  b.gloss = 0.6;
  b.ring(worn ? 0xca7743 : ivory, 0, 0, 0.024, 0.041, 0.0019, 24);
  b.ring(chrome, 0, 0, 0.024, 0.032, 0.0035, 22);
  b.disc(ink, 0, 0, 0.023, 0.028, 0.0035);
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10;
    b.box(
      i % 2 ? chrome : brass,
      0.018 * Math.cos(a),
      0.018 * Math.sin(a),
      0.026,
      0.024,
      0.005,
      0.004,
      0,
      0,
      a + 0.18,
    );
  }
  b.disc(gold, 0, 0, 0.027, 0.014, 0.006, 12);
  return b.geometry();
}
export function fleet(batch, parent, common, mat) {
  const root = new Group(),
    sprung = new Group();
  parent.add(root);
  root.add(sprung);
  const paint = { value: new Color() },
    blink = { value: 1 },
    mechanism = { value: new Vector4() };
  const enamel = lacquer(
    common,
    false,
    { paint, blink, mechanism },
    `
    if(tag==1.) albedo=paint;
    if(tag==2.) {
      p.y=(p.y+.001)*blink-.001+mechanism.y;
      p.x+=mechanism.x;
    }
    if(tag==3.) {
      p.x*=.85+.54*mechanism.z;
      p.y=(p.y+.028)*(.54+.79*mechanism.z)-.028;
    }
    if(tag==4.) {
      float tail=max(0.,-p.x-.064);
      p.y+=tail*(.18*sin(clock*18.+p.x*42.)+.5*cheer);
      p.z+=tail*.09*cos(clock*12.+p.x*36.);
    }
    if(tag==5.) albedo+=vec3(2.,.1,.025)*mechanism.w;`,
  );
  const bodies = [];
  for (let i = 0; i < 4; i++) {
    const body = new Mesh(coachwork(batch, i), enamel);
    sprung.add(body);
    bodies.push(body);
  }
  const skull = new Group();
  sprung.add(skull);
  const b = batch();
  b.tag = 1;
  b.oval(white, -0.029, 0.127, 0, 0.05, 0.039, 0.047, 14);
  b.tag = 0;
  b.oval(ivory, -0.03, 0.15, 0, 0.051, 0.019, 0.051, 14);
  // A silk neckerchief. The knot stays pinned as the tails lift in the wind.
  b.tag = 4;
  b.oval(0x078b99, -0.03, 0.148, 0, 0.054, 0.017, 0.052, 16);
  b.oval(0x30d9c3, -0.074, 0.148, 0.026, 0.016, 0.014, 0.017, 10);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 9; j++) {
      const edge = (l, s) => [
        -0.073 - l * (i ? 0.01 : 0.012),
        0.15 + l * (i ? 0.003 : 0.001) + s * 0.009,
        0.027 + l * (i ? 0.0005 : 0.002) + s * 0.004,
      ];
      b.face(j === 7 ? ivory : i ? 0x078b99 : 0x2cdacf, edge(j, -1), edge(j + 1, -1), edge(j + 1, 1), edge(j, 1));
    }
  }
  b.mesh(sprung, enamel);
  skull.add(new Mesh(head(batch), enamel));
  const paws = [];
  const paw = arm(batch);
  for (let i = 0; i < 2; i++) {
    const hand = new Mesh(paw, mat);
    sprung.add(hand);

    paws.push(hand);
  }
  const fresh = pool(root, tyre(batch, false), mat, 8),
    worn = pool(root, tyre(batch, true), mat, 4);
  const hardware = batch();
  hardware.gloss = 0.78;
  hardware.disc(chrome, 0, 0, 0, 0.011, 0.014, 6);
  hardware.disc(scarlet, 0, 0, 0.008, 0.006, 0.003, 6);
  const nuts = pool(root, hardware.geometry(), mat, 6);
  const footprint = common.footprint.value;
  let lean = 0,
    joy = 0,
    turn = 0;
  const waveAmount = [0, 0];
  return {
    root,
    update(r, pose, t, dt, tools) {
      const shown = r.phase !== 'parade' && r.phase !== 'prize';
      root.visible = shown;
      if (!shown) {
        footprint.set(10, 10, 1, 0);
        return;
      }
      const raising = lift(r),
        work = r.phase === 'work',
        ready = r.phase === 'ready',
        exit = r.phase === 'out';
      const brake = r.phase === 'in' ? Math.sin(PI * clamp((r.age / r.duration - 0.71) / 0.29)) : 0;
      const drive = exit ? smooth(r.age / 0.19) * (1 - smooth((r.age - 0.22) / 0.39)) : 0;
      // The service scale blends into the smaller mountain field through each arch.
      const gate = smooth((Math.abs(pose.s) - 0.075) / 0.42) * (1 - smooth((pose.z - 0.18) / 0.28));
      const size = 1 - 0.3 * gate - 0.41 * smooth((-pose.z - 0.08) / 0.6);
      root.scale.setScalar(size);
      footprint.set(pose.x, pose.z, Math.cos(pose.yaw) / size, Math.sin(pose.yaw) / size);
      root.position.set(pose.x, raising + pose.y, pose.z);
      root.rotation.y = pose.yaw;
      sprung.position.y = 0.002 * Math.sin(t * 32) - 0.008 * brake + 0.001 * Math.sin(47 * t);
      sprung.rotation.z = -0.067 * brake + 0.057 * drive;
      paint.value.set(r.paint);
      for (let i = 0; i < 4; i++) bodies[i].visible = i === r.kind;
      blink.value = 1 - 0.92 * Math.pow(Math.max(0, Math.cos(t * 2.2 + 1.15)), 145);
      const [a, b] = r.wheels;
      const busyA = a.owner >= 0 || a.stage === 'swap',
        busyB = b.owner >= 0 || b.stage === 'swap';
      const near =
        busyA && busyB ? -1 : busyA ? 0 : busyB ? 1 : tools[0].target >= 0 ? tools[0].target : tools[1].target;
      const lock = Math.max(a.flash, b.flash) / 0.36;
      const hop = Math.sin(PI * lock) * lock;
      const pop = Math.max(0, 1 - Math.min(a.pop, b.pop) * 5);
      joy += ((ready || exit ? 1 : lock) - joy) * (1 - Math.exp(-dt * 16));
      blink.value *= 1 - 0.84 * pop;
      mechanism.value.set(near >= 0 ? rear(near) * 0.018 : 0, ready || busyA || busyB ? -0.0027 : 0, joy, brake);
      const impatient = work && r.age > 3.6;
      const peek = work ? (busyA || busyB || near >= 0 ? 1 : smooth(Math.sin(t * 2.6) * 2 - 1)) : 0;
      lean += (peek - lean) * Math.min(1, dt * 10);
      const angle = work || ready ? (near >= 0 ? rear(near) * 3.9 : 0.12 * Math.sin(t * 2)) : 1.24;
      turn += (angle - turn) * Math.min(1, dt * 8);
      skull.position.set(
        -0.034,
        0.203 +
          0.019 * hop +
          0.004 * Math.cos(t * 4) -
          0.015 * lean +
          (ready ? 0.011 * Math.abs(Math.sin(t * 9)) : 0),
        0.039 * lean,
      );
      skull.rotation.set(
        0.4 * lean -
          0.33 +
          0.19 * brake -
          0.17 * pop +
          (ready ? 0.22 + 0.12 * Math.sin(6 * t) : 0) +
          (impatient ? 0.068 * Math.sin(14 * t) : 0),
        turn,
        0.09 * Math.sin(t * 3) - 0.19 * lean,
        'YXZ',
      );
      for (let i = 0; i < 2; i++) {
        const wave = ready || (i && work && near < 0 && !busyA && !busyB && (r.age < 1.18 || impatient));
        const paw = paws[i];
        waveAmount[i] += ((wave ? 1 : 0) - waveAmount[i]) * Math.min(1, dt * 16);
        const k = waveAmount[i];
        paw.position.set(-0.028 + (i ? 0.031 : -0.039) * k, 0.137, i ? 0.04 + 0.016 * k : -0.04 + 0.092 * k);
        paw.rotation.set(
          0,
          i ? 0.16 - 0.39 * k : -0.16 - (PI - 0.39) * k,
          0.02 + k * (0.49 + 0.29 * Math.sin(t * 13 + i)),
          'YXZ',
        );
      }
      fresh.clear();
      worn.clear();
      nuts.clear();
      for (let i = 0; i < (r.kind === 3 ? 3 : 2); i++) {
        const x = axles[i],
          steer = i === 1 ? pose.steer : 0,
          a = -pose.s / R;
        fresh.put(x, R, -0.108, 0, PI + steer, -a);
        const w = r.wheels[i];
        if (w && w.pop < 0.73) {
          const k = clamp(w.pop / 0.73),
            side = i ? 1 : -1;
          worn.put(
            x + side * 0.172 * smooth(k / 0.83),
            R +
              0.029 * Math.abs(Math.sin(k * PI * 2.4)) -
              raising * smooth(k / 0.44) -
              0.116 * smooth((k - 0.66) / 0.34),
            0.108 + 0.121 * smooth(k / 0.32),
            0.1 * Math.sin(k * 8),
            0,
            -side * k * 5,
            1 - smooth((k - 0.78) / 0.22),
          );
        }
        if (w?.stage === 'swap') {
          const k = feed(w.progress);
          fresh.put(x, R - 0.118 * k, 0.108 + 0.108 * Math.sin(PI * k), 0, 0, k * 3);
          // Keep the loose fastener in front of the spindle during the exchange.
          nuts.put(x, R, HUB + 0.011 + 0.114 * Math.sin(PI * Math.pow(w.progress, 0.7)), 0, 0, 26);
          continue;
        }
        (w?.stage === 'worn' ? worn : fresh).put(x, R, 0.108, 0, steer, a);
        const spin = w?.stage === 'worn' ? w.progress : w?.stage === 'loose' ? 1 - w.progress : 0;
        nuts.put(x, R, HUB - 0.008 + 0.019 * spin, 0, steer, a + spin * 26);
      }
      fresh.flush();
      worn.flush();
      nuts.flush();
    },
  };
}
