import { Group } from '@iwsdk/core';
import { Paint, rng } from './paint.js';
import { clamp } from './dive.js';

export function minnow(p, x, y, z, r, c) {
  p.ball(x, y, z, r, r * 0.43, r * 0.31, (u, v) => (v < -0.17 ? 0xb5efe3 : c), 8, 5);
  for (const k of [-1, 1]) p.ball(x - r, y + k * 0.18 * r, z, 0.46 * r, 0.17 * r, 0.1 * r, c, 6, 4, -0.62 * k);
  p.ball(x + 0.53 * r, y + 0.1 * r, z + 0.24 * r, 0.096 * r, 0.096 * r, 0.096 * r, 0x132a41, 6, 4);
}

// All visits use the same water shader and are attached before the stencil
// walk. Only the active animal's joints are traversed and animated.
function turtle(root, mat, { fishX, span }) {
  const p = new Paint();
  const jade = 0x38a185,
    moss = 0x27636a,
    sand = 0xffdf89;
  p.ball(0, 0, 0, 0.174, 0.063, 0.128, sand, 22, 10);
  p.ball(-0.009, 0.022, 0, 0.17, 0.083, 0.131, 0xad913c, 26, 12);
  p.ball(-0.008, 0.011, 0, 0.182, 0.018, 0.136, 0xfdd27e, 26, 6);
  // A crown and two rows of gold-bordered shell scutes.
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 0.091;
    p.ball(x - 0.012, 0.088 - 0.013 * Math.abs(j - 1), 0, 0.059, 0.025, 0.06, 0x247075, 8, 5, -x * 3);
    for (const k of [-1, 1]) {
      const z = k * (0.085 - 0.013 * Math.abs(j - 1));
      p.ball(
        x - 0.009,
        0.065 - 0.012 * Math.abs(j - 1),
        z,
        0.054,
        0.021,
        0.048,
        j === 1 ? 0x207370 : 0x278a71,
        7,
        5,
        -x * 2.5,
        0,
        -k * 0.59,
      );
      p.ball(x, 0.082 - 0.012 * Math.abs(j - 1), z, 0.022, 0.006, 0.019, 0x72bc71, 7, 4, -x * 2.5, 0, -k * 0.59);
    }
  }
  p.ball(-0.172, -0.021, 0, 0.051, 0.013, 0.024, jade);
  p.ball(0.156, 0, 0, 0.052, 0.041, 0.048, jade);
  p.mesh(mat, root);
  const face = new Paint()
    .ball(0, 0, 0, 0.073, 0.066, 0.067, (x, y) => (y < -0.24 ? sand : jade), 20, 12)
    .ball(0.044, -0.013, 0, 0.041, 0.034, 0.054, 0xf7d27b, 16, 8);
  const eyes = [],
    fins = [];
  for (const k of [-1, 1]) {
    face.tube(
      [
        [0.079, -0.022, 0, 0.003, moss],
        [0.062, -0.024, 0.046 * k, 0.003, moss],
        [0.036, -0.017, 0.059 * k, 0.002, moss],
      ],
      6,
    );
    face.ball(0.073, 0.004, k * 0.022, 0.004, 0.004, 0.004, moss, 7, 4);
    for (let j = 0; j < 4; j++)
      face.ball(-0.039 + j * 0.014, 0.03 + 0.012 * (j % 2), k * 0.045, 0.009, 0.008, 0.007, moss, 7, 4);
    const eye = new Paint()
      .ball(0, 0, 0, 0.023, 0.026, 0.013, 0xffefb3, 12, 7)
      .ball(0.005, 0.001, 0.005 * k, 0.018, 0.021, 0.014, 0x112643, 12, 7)
      .finish(0.12, 0.8)
      .ball(0.008, 0.009, 0.017 * k, 0.006, 0.006, 0.004, 0xffffff, 7, 4)
      .mesh(mat, root);
    eye.position.set(0.031, 0.012, 0.055 * k);
    eyes.push(eye);
    const f = new Paint();
    f.ball(-0.047, 0, 0.085 * k, 0.049, 0.017, 0.115, jade, 15, 7, 0, -0.55 * k);
    for (let j = 0; j < 5; j++) {
      const z = 0.032 * j + 0.027;
      f.ball(-z * 0.6, 0.014, z * k, 0.023, 0.005, 0.017, j % 2 ? 0x77c57d : moss, 6, 4, 0, -0.55 * k);
    }
    const flipper = f.mesh(mat, root);
    flipper.position.set(0.084, -0.012, k * 0.083);
    fins.push(flipper);
    const rear = f.mesh(mat, root);
    rear.position.set(-0.115, -0.021, 0.066 * k);
    rear.scale.setScalar(0.53);
  }
  const head = face.mesh(mat, root);
  head.position.set(0.211, 0.018, 0);
  head.add(...eyes);
  return (s, t) => {
    const arrive = clamp(t / 3.8),
      leave = clamp((t - 8.6) / 4.4);
    // Trail off the port quarter, keeping the head clear of Pip's face
    // as he lines up the first bite. Dive beneath him on departure.
    const x = fishX * 1.62 - 0.377 + (span + 1.66) * (leave * leave - (1 - arrive) ** 2);
    root.position.set(
      x,
      -0.078 + 0.26 * s.y + 0.046 * Math.sin(t * 1.7) - 0.28 * Math.sin(leave * Math.PI),
      -0.86 - 0.13 * Math.cos(t * 0.79),
    );
    root.rotation.set(0.22, -0.33 + 0.18 * Math.sin(0.9 * t), 0.12 * Math.cos(t * 1.7) + 0.22 * leave);
    head.rotation.z = -0.18 + 0.14 * Math.sin(t * 1.9) + 0.31 * s.y;
    head.rotation.y = -0.27 + 0.19 * Math.cos(1.6 * t);
    for (let j = 0; j < 2; j++) {
      eyes[j].scale.y = clamp(Math.abs((t % 3.6) - 2.25) * 9, 0.06, 1);
      fins[j].rotation.x = (j * 2 - 1) * (0.26 + 0.78 * Math.sin(t * 3.9));
      fins[j].rotation.y = (j * 2 - 1) * 0.28 * Math.cos(t * 3.9);
    }
  };
}

// Sweep elliptical rings from flukes to rostrum. The throat pleats and
// scattered pale barnacles follow the curvature of the ventral pouch.
function whale(root, mat, { span }) {
  const p = new Paint();
  const blue = 0x225787,
    belly = 0x8dcddd;
  const profile = [
    [-1.22, 0.054, 0.08, 0.062],
    [-0.98, 0.018, 0.136, 0.091],
    [-0.62, 0.01, 0.205, 0.16],
    [-0.21, 0.023, 0.301, 0.248],
    [0.19, 0.018, 0.35, 0.319],
    [0.52, 0.01, 0.34, 0.329],
    [0.8, 0.006, 0.288, 0.285],
    [0.99, 0.029, 0.19, 0.21],
    [1.12, 0.065, 0.082, 0.108],
    [1.15, 0.068, 0.001, 0.001],
  ];
  const count = 36;
  for (const [x, y, h, d] of profile) {
    for (let j = 0; j < count; j++) {
      const a = (2 * Math.PI * j) / count,
        u = Math.sin(a),
        v = Math.cos(a);
      const c = u < -0.14 ? (j % 2 ? 0x68a3bc : belly) : u < 0.35 ? blue : 0x357c9c;
      const r = u < -0.26 && j % 2 ? 0.97 : 1;
      p.vertex(x, y + u * h * r, v * d * r, x > 0.75 ? (x - 0.75) * 3 : x < 0.1 ? -0.21 : 0, u, v, c);
    }
  }
  p.join(0, count, profile.length - 1);
  p.tube(
    [
      [-0.38, 0.236, 0, 0.109, blue],
      [-0.49, 0.329, 0, 0.071, blue],
      [-0.65, 0.42, 0, 0.005, 0x5687ac],
    ],
    9,
  );
  const random = rng(395);
  for (const k of [-1, 1]) {
    p.ball(0.679, 0.027, k * 0.306, 0.036, 0.036, 0.024, 0x122742, 12, 8);
    p.ball(0.689, 0.041, k * 0.324, 0.012, 0.012, 0.009, 0xf4ffff, 8, 5);
    p.tube(
      [
        [0.73, -0.009, 0.302 * k, 0.012, 0x193758],
        [0.9, 0.006, 0.253 * k, 0.011, 0x193758],
        [1.057, 0.042, 0.172 * k, 0.009, 0x193758],
        [1.15, 0.074, 0, 0.006, 0x193758],
      ],
      7,
    );
    for (let i = 0; i < 40; i++) {
      const j = 2 + Math.floor(random() * 5),
        [x, y, h, d] = profile[j];
      const a = random() * 1.27 + 0.17,
        r = 0.005 + random() * 0.018;
      p.ball(x + (random() - 0.5) * 0.152, y + Math.sin(a) * h, k * Math.cos(a) * d, r, r, r, 0x78bed1, 6, 4);
    }
  }
  p.mesh(mat, root);
  const tail = new Paint(),
    fins = [];
  for (const k of [-1, 1]) {
    tail.tube(
      [
        [0.061, 0, 0, 0.085, blue],
        [-0.081, 0, 0.19 * k, 0.14, blue],
        [-0.19, 0.012, 0.4 * k, 0.092, blue],
        [-0.37, 0.098, 0.57 * k, 0, belly],
      ],
      12,
    );
    const f = new Paint()
      .tube(
        [
          [0, 0, 0, 0.078, blue],
          [-0.12, -0.071, 0.157 * k, 0.132, blue],
          [-0.38, -0.107, 0.367 * k, 0.106, 0x467da6],
          [-0.63, -0.072, 0.461 * k, 0.058, belly],
          [-0.71, -0.036, 0.493 * k, 0, belly],
        ],
        12,
      )
      .mesh(mat, root);
    f.position.set(0.298, -0.067, 0.23 * k);
    f.scale.y = 0.44;
    fins.push(f);
  }
  const flukes = tail.mesh(mat, root);
  flukes.position.set(-1.19, 0.052, 0);
  flukes.scale.y = 0.41;
  return (s, t) => {
    root.position.set((t / 6.5 - 1) * (span * 1.58 + 1.85), -0.064 + 0.127 * Math.sin(t * 0.87), -1.92);
    root.rotation.set(0.29, -0.19, 0.071 * Math.cos(t * 0.87));
    flukes.rotation.z = 0.48 * Math.sin(t * 1.8);
    for (let i = 0; i < 2; i++) fins[i].rotation.x = (i * 2 - 1) * (0.38 + 0.52 * Math.sin(t * 1.3));
  };
}

// A travelling wave runs from the manta's shoulders out to its wingtips.
// Deform the closed wing mesh and its normals together.
function manta(root, mat, { span }) {
  const wings = new Paint(),
    p = new Paint();
  const navy = 0x28336f,
    cream = 0xa0eff4;
  const count = 14;
  for (const k of [-1, 1]) {
    const start = wings.pos.length / 3;
    for (let i = 0; i <= 18; i++) {
      const r = i / 18,
        w = (1 - r) ** 1.24;
      for (let j = 0; j < count; j++) {
        const a = (j * 2 * Math.PI) / count,
          u = Math.cos(a),
          v = -Math.sin(a) * k;
        wings.vertex(
          0.14 * r - 0.18 * r * r + u * (0.32 * w + 0.002),
          v * (0.049 * w + 0.001),
          r * k,
          0.22 * u,
          v,
          0.07 * k,
          v < 0 ? cream : r > 0.87 ? 0x68c2e6 : u > 0.87 ? 0x5081c6 : navy,
        );
      }
    }
    wings.join(start, count, 18);
    p.tube([
      [0.226, 0, 0.091 * k, 0.048, navy],
      [0.314, -0.033, 0.121 * k, 0.034, 0x3e6dc4],
      [0.395, -0.02, 0.165 * k, 0.019, cream],
      [0.412, 0.034, 0.186 * k, 0.001, cream],
    ]);
    p.ball(0.244, 0.014, 0.112 * k, 0.023, 0.019, 0.019, 0x131937);
    p.ball(0.254, 0.021, 0.127 * k, 0.008, 0.008, 0.006, 0xfffea4, 6, 4);
    for (let j = 0; j < 5; j++) p.ball(0.144 - 0.045 * j, 0.064, 0.06 * k, 0.018, 0.007, 0.014, cream, 7, 4);
  }
  p.ball(0, 0, 0, 0.311, 0.081, 0.155, (x, y) => (y < -0.1 ? cream : navy), 20, 10);
  p.tube([
    [-0.209, 0, 0, 0.047, navy],
    [-0.49, 0, 0, 0.021, navy],
    [-0.94, 0.052, 0, 0.008, navy, 0.02],
    [-1.13, 0.131, 0, 0.001, cream, 0.04],
  ]);
  p.mesh(mat, root);
  const wing = wings.mesh(mat, root);
  wing.frustumCulled = false;
  const { position, normal } = wing.geometry.attributes;
  return (s, t) => {
    root.position.set((1 - t / 6.5) * (span * 1.22 + 1.45), -0.145 + 0.103 * Math.cos(t * 1.35), -1.56);
    root.rotation.set(0.22 * Math.cos(t * 0.8), -2.48, 0.15 * Math.cos(t * 1.06));
    for (let i = 0; i < position.count; i += count) {
      const z = position.getZ(i),
        r = Math.abs(z);
      const a = t * 2.33 - 2.21 * r;
      const y = 0.44 * r * r * Math.sin(a),
        slope = 0.44 * Math.sign(z) * r * (2 * Math.sin(a) - 2.21 * r * Math.cos(a));
      for (let j = i; j < i + count; j++) {
        position.setY(j, wings.pos[3 * j + 1] + y);
        normal.setZ(j, wings.norm[3 * j + 2] - slope * normal.getY(j));
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  };
}

function octopus(root, mat, { fishX }) {
  const ink = 0x392753,
    coral = 0xff714e;
  const p = new Paint().ball(0, 0.08, 0, 0.157, 0.187, 0.143, (x, y) => (y > 0.45 ? 0xff8b51 : coral), 26, 16);
  const eyes = [],
    arms = [];
  for (const k of [-1, 1]) {
    p.ball(k * 0.108, 0.009, 0.092, 0.025, 0.018, 0.017, 0xee3a60);
    for (let j = 0; j < 4; j++)
      p.ball((0.035 + 0.022 * j) * k, 0.186 - 0.019 * j, 0.106, 0.013, 0.016, 0.012, 0xffcc72, 8, 5);
    const eye = new Paint()
      .ball(0, 0, 0, 0.048, 0.057, 0.042, 0xffedd1, 16, 9)
      .ball(-0.009, 0, 0.029, 0.03, 0.039, 0.023, ink, 12, 8)
      .finish(0.12, 0.83)
      .ball(-0.014, 0.015, 0.051, 0.01, 0.011, 0.008, 0xffffff, 7, 5)
      .mesh(mat, root);
    eye.position.set(k * 0.06, 0.055, 0.126);
    eyes.push(eye);
  }
  p.tube([
    [-0.031, 0, 0.121, 0.006, ink],
    [0, -0.012, 0.121, 0.007, ink],
    [0.031, 0, 0.121, 0.006, ink],
  ]);
  p.mesh(mat, root);
  for (let i = 0; i < 8; i++) {
    const k = i % 2 ? 1 : -1,
      a = (i - 3.5) * 0.72;
    const arm = new Paint();
    const path = [];
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      const x = t * 0.201 + 0.085 * Math.sin(t * 4.94);
      const y = -0.123 * t - 0.074 * Math.sin(t * 5.9);
      const r = 0.043 - 0.04 * t;
      path.push([x, y, 0, r, t > 0.7 ? 0xffb776 : coral, 0.014 * t]);
      if (j % 2 === 1) arm.ball(x, y - r * 0.69, 0.39 * r, r * 0.39, r * 0.39, r * 0.39, 0xffdbaf, 6, 4);
    }
    const m = arm.tube(path, 8).mesh(mat, root);
    m.position.set(0.068 * k, -0.035, 0.087 * Math.cos(a));
    m.scale.x = k;
    m.rotation.y = a * 0.53;
    arms.push(m);
  }
  return (s, t) => {
    const k = clamp(Math.min(t, 13 - t) / 2.9);
    root.position.set(0.39 - 0.048 * t, -1.56 + 1.19 * k * (2 - k) + 0.055 * Math.sin(t * 2), -0.67);
    root.rotation.z = 0.12 * Math.cos(t * 1.26);
    root.rotation.y = -0.15 + 0.15 * Math.cos(t * 1.31);
    for (let i = 0; i < 8; i++)
      arms[i].rotation.z = i === 3 ? 1.03 + 0.51 * Math.cos(t * 4) : 0.42 * Math.sin(t * 2.47 + i);
    for (const eye of eyes) {
      eye.rotation.y = clamp((fishX - root.position.x) * 0.56, -0.42, 0.42);
      eye.rotation.x = -0.25 - 0.49 * s.y;
      eye.scale.y = clamp(10 * Math.abs((t % 3.1) - 1.8), 0.04, 1);
    }
  };
}

// Twenty-two silver fish per ribbon. The ribbons divide around Pip and
// rejoin in his wake. These are further back than the striped gatekeepers.
function silver(root, mat, { fishX, span }) {
  const random = rng(341),
    ribbons = [];
  for (let j = 0; j < 10; j++) {
    const p = new Paint();
    for (let i = 0; i < 22; i++) {
      const x = random() * 0.72 - 0.36,
        y = random() * 0.128 - 0.064,
        z = random() * 0.22;
      const r = 0.024 + 0.024 * random();
      p.finish(0.65, 0.16).ball(x, y, z, r, 0.295 * r, 0.223 * r, (u, v) => (v < 0 ? 0xcaf9ec : 0x459bbb), 6, 4);
      // A forked caudal fin has two thin blades. Share their root.
      const base = p.pos.length / 3;
      p.vertex(x + 0.72 * r, y, z, 0, 0, 1, 0x4688c1);
      p.vertex(x + 1.37 * r, y + 0.41 * r, z, 0, 0.35, 1, 0x8ce5ef);
      p.vertex(x + 1.09 * r, y, z + 0.064 * r, 0, 0, 1, 0xcefff8);
      p.vertex(x + 1.37 * r, y - 0.41 * r, z, 0, -0.35, 1, 0x8ce5ef);
      p.tri.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    ribbons.push(p.mesh(mat, root));
  }
  return (s, t) => {
    for (let i = 0; i < ribbons.length; i++) {
      const k = i % 2 ? 1 : -1;
      const x = (1 - t / 6.5) * (1.17 * span + 2.4) + 0.28 * (i - 4.5);
      const dx = x - fishX,
        part = Math.exp(-dx * dx * 2.6);
      const m = ribbons[i];
      const y = -0.14 + 0.18 * Math.cos(t * 1.28 + i * 0.31) + k * 0.039 * i;
      m.position.set(x, y + (s.y + k * (0.245 + 0.019 * i + 0.085 * s.fill) - y) * part, -0.7 - i * 0.07);
      m.rotation.set(
        0.41 * Math.sin(i + t * 4.9),
        0.22 * Math.sin(t * 6 + i),
        -0.35 * k * dx * part * 4 + 0.09 * Math.cos(t * 1.2 + i * 0.18),
      );
    }
  };
}

export function visitors(parent, mat, layout) {
  const guests = Object.entries({ turtle, whale, manta, octopus, shoal: silver }).map(([name, build]) => {
    const root = new Group();
    root.name = name;
    parent.add(root);
    return { root, animate: build(root, mat, layout) };
  });
  return (s) => {
    for (const { root, animate } of guests) {
      root.visible = root.name === s.visitor;
      if (root.visible) animate(s, s.visitAge);
    }
  };
}
