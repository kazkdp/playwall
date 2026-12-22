import { Group, Mesh, Vector3, CatmullRomCurve3, TubeGeometry, MeshBasicMaterial, SphereGeometry } from '@iwsdk/core';
import { Paint } from './paint.js';
import { STROKE, NEUTRAL, clamp } from './dive.js';

const brass = 0xd58639,
  bevel = 0xffcf6b,
  copper = 0x8d3c25;
const dark = 0x452039,
  leather = 0x0c6166,
  enamel = 0x37b6ac;
const wood = [0x673236, 0xa8522a, 0xce7638, 0x914125, 0xc16d32];

// Stacked turned wood and brass with a rolled rim and studded edge.
function plate(parent, mat, upper) {
  const b = new Paint().finish(0.65);
  b.lathe(
    0,
    0,
    [
      [-0.032, 0, dark],
      [-0.032, 0.114, copper],
      [-0.031, 0.122, brass],
      [-0.028, 0.126, bevel],
      [-0.024, 0.126, brass],
      [-0.022, 0.123, copper],
    ],
    64,
    0.82,
  );
  b.finish(0.16);
  const profile = [];
  for (let i = 0; i <= 10; i++) {
    profile.push([
      -0.022 + 0.00155 * i,
      0.123 + 0.002 * Math.sin(i * 0.31),
      (t) => wood[(Math.floor(t * 7 + Math.sin(i * 0.82 + Math.cos(t * 4))) + i + 5) % 5],
    ]);
  }
  b.lathe(0, 0, profile, 64, 0.82);
  b.finish(0.68);
  b.lathe(
    0,
    0,
    [
      [-0.007, 0.122, copper],
      [-0.006, 0.129, bevel],
      [-0.001, 0.13, brass],
      [0.002, 0.128, bevel],
      [0.004, 0.12, brass],
      [0.004, 0, copper],
    ],
    64,
    0.82,
  );
  for (let j = 0; j < 18; j++) {
    const t = (j * Math.PI) / 9;
    b.ball(0.124 * Math.cos(t), -0.014, 0.102 * Math.sin(t), 0.004, 0.004, 0.004, bevel, 8, 4);
  }
  if (upper) {
    b.finish(0.2).lathe(
      0,
      0,
      [
        [0.004, 0.116, dark],
        [0.008, 0.117, leather],
        [0.015, 0.113, enamel],
        [0.017, 0.11, leather],
        [0.019, 0.105, leather],
        [0.022, 0.093, 0x248b88],
        [0.024, 0, leather],
      ],
      64,
      0.82,
    );
    b.finish(0.45);
    b.lathe(
      0,
      0,
      [
        [0.018, 0.107, brass],
        [0.021, 0.105, bevel],
        [0.019, 0.103, brass],
      ],
      64,
      0.82,
    );
    // Inlaid scallop shell pointing down the stroke, with a pearl at its foot.
    for (let j = -4; j <= 4; j++) {
      const t = j * 0.294,
        u = Math.sin(t),
        v = Math.cos(t);
      b.ball(0.029 * u, 0.024, 0.022 - 0.035 * v, 0.006, 0.002, 0.032, j % 2 ? brass : bevel, 10, 5, 0, -t);
    }
    b.ball(0, 0.025, 0.031, 0.01, 0.004, 0.01, 0xffefb6, 16, 9);
    for (const k of [-1, 1]) {
      b.ball(0.077 * k, 0.023, 0, 0.014, 0.002, 0.004, bevel);
      b.ball(0.077 * k, 0.023, 0, 0.004, 0.002, 0.013, bevel);
    }
  } else {
    b.lathe(
      0,
      0,
      [
        [-0.047, 0, copper],
        [-0.046, 0.091, copper],
        [-0.039, 0.108, brass],
        [-0.031, 0.108, bevel],
      ],
      48,
      0.82,
    );
  }
  return b.mesh(mat, parent);
}

function folds(parent, mat) {
  const f = new Paint(),
    profile = [];
  for (let i = 0; i < 7; i++) {
    const t = i / 7;
    profile.push(
      [t, 0.084, 0x831e2a],
      [t + 0.043, 0.099, 0xee4227],
      [t + 0.065, 0.107, 0xff8337],
      [t + 0.079, 0.107, 0xffae4b],
      [t + 0.097, 0.102, 0xd93524],
      [t + 0.139, 0.084, 0x861932],
    );
  }
  f.lathe(0, 0, profile, 56, 0.81, 14, 0.01);
  return f.mesh(mat, parent);
}

function plumbing(group, tank, paints, layout, width, height, glassZ) {
  const { pump, unit } = layout;
  const x = Math.min(0.43 * width, 0.43),
    y = -height / 2 + 0.044,
    z = glassZ + 0.014;
  const base = new Paint().finish(0.55);
  // Flanged bulkhead, silk-wrapped support and a rigid hinged pressure arm.
  const start = new Vector3(pump.x, pump.y - 0.226, pump.z);
  const end = new Vector3(pump.x, -height / 2 + 0.05, z);
  const point = (p, r, c) => [p.x, p.y, p.z, r, c];
  base.tube(
    [
      point(end, 0.049, copper),
      point(end.clone().lerp(start, 0.035), 0.05, bevel),
      point(end.clone().lerp(start, 0.07), 0.027, brass),
      point(end.clone().lerp(start, 0.12), 0.022, leather),
      point(end.clone().lerp(start, 0.7), 0.022, leather),
      point(end.clone().lerp(start, 0.74), 0.025, bevel),
      point(start, 0.025, brass),
    ],
    20,
  );
  base.tube(
    [
      [x, y, glassZ, 0.044, copper],
      [x, y, z, 0.045, bevel],
      [x, y, z + 0.006, 0.035, brass],
      [x, y, z + 0.009, 0.02, leather],
      [x, y, z + 0.03, 0.019, bevel],
      [x, y, z + 0.031, 0.012, copper],
    ],
    28,
  );
  const px = pump.x + 0.123,
    py = pump.y - 0.207,
    pz = pump.z;
  base.tube(
    [
      [px - 0.012, py, pz, 0.02, copper],
      [px + 0.012, py, pz, 0.019, brass],
      [px + 0.016, py, pz, 0.017, bevel],
      [px + 0.025, py, pz, 0.017, leather],
      [px + 0.029, py, pz, 0.014, bevel],
    ],
    20,
  );
  base.mesh(paints.dry, group);
  const path = new CatmullRomCurve3([
    new Vector3(px + 0.017, py, pz),
    new Vector3(px + 0.086, py + 0.015, pz - 0.012),
    new Vector3(Math.max(px + 0.125, x - 0.05), py + (y - py) * 0.62, pz * 0.56 + 0.036),
    new Vector3(x, y, z + 0.079),
    new Vector3(x, y, z + 0.021),
  ]);
  const glass = new Mesh(
    new TubeGeometry(path, 40, 0.012, 10, false),
    new MeshBasicMaterial({ color: 0x8ff5ff, transparent: true, opacity: 0.24, depthWrite: false }),
  );
  glass.renderOrder = 3;
  group.add(glass);
  const ribs = new Paint().finish(0.48, 0.28);
  const samples = path.getSpacedPoints(48);
  for (const side of [-1, 1]) {
    const glint = samples.map((p, i) => {
      const dir = path.getTangentAt(i / 48);
      const normal = dir.cross(new Vector3(0, 1, 0.5)).normalize();
      return [
        p.x + 0.011 * normal.x * side,
        p.y + 0.011 * normal.y * side,
        p.z + 0.011 * normal.z * side,
        0.00087,
        side === 1 ? 0xe4ffff : 0x35889b,
      ];
    });
    ribs.tube(glint, 4);
  }
  ribs.mesh(paints.dry, group);
  const bubbles = [],
    bubbleGeo = new SphereGeometry(1, 9, 6);
  const bubbleMat = new MeshBasicMaterial({ color: 0xb8ffff });
  const spray = new Paint().finish(0.4, 0.6);
  for (let i = 0; i < 7; i++) {
    const m = new Mesh(bubbleGeo, bubbleMat);
    group.add(m);
    bubbles.push(m);
    spray.ball(0.02 * Math.sin(i * 4), 0.039 * i, -0.014 * i, 0.009, 0.009, 0.009, 0xaaffff, 7, 4);
  }
  const stream = spray.mesh(paints.wet, tank);
  let flow = 0,
    last = 0,
    breath = 0;
  return (p, dt, emit) => {
    breath = clamp(Math.max(breath - dt * 1.34, ((p - last) / Math.max(0.001, dt)) * 0.44, p * 0.58));
    last = p;
    const prev = Math.floor(flow * 3);
    flow += dt * (0.32 + 1.62 * breath);
    if (prev !== Math.floor(flow * 3) && breath > 0.31) emit('air');
    for (let i = 0; i < bubbles.length; i++) {
      const m = bubbles[i],
        f = (flow + i / 7) % 1;
      m.visible = breath > 0.03;
      path.getPointAt(f, m.position);
      m.scale.setScalar((0.0045 + 0.002 * Math.sin(i * 8)) * Math.sqrt(breath) * Math.sin(Math.PI * f) ** 0.25);
    }
    stream.visible = breath > 0.03;
    stream.position.set(x / unit, y / unit + (flow % 1) * 0.046, -0.046);
    stream.scale.set(Math.sqrt(breath), 0.54 + breath * 0.5, Math.sqrt(breath));
  };
}

export function pumpModel(group, tank, paints, layout, width, height, glassZ) {
  const root = new Group();
  root.name = 'Brass & saffron bellows';
  root.position.copy(layout.pump);
  group.add(root);
  const top = plate(root, paints.dry, true),
    base = plate(root, paints.dry, false);
  const fabric = folds(root, paints.dry);
  base.position.y = -0.194;
  fabric.position.y = -0.191;
  // The pale inlay brightens as the hand finds the hold-depth band.
  const ring = new Paint()
    .finish(0.14, 0.85)
    .lathe(
      0,
      0,
      [
        [0.022, 0.1, 0x39deda],
        [0.023, 0.098, 0xd6ffee],
        [0.022, 0.095, 0x39deda],
      ],
      56,
      0.82,
    )
    .mesh(paints.dry, top);
  const air = plumbing(group, tank, paints, layout, width, height, glassZ);
  const cue = new Paint().finish(0.2, 0.67);
  for (const k of [-1, 1]) {
    cue.tube(
      [
        [-0.031, k * 0.013, 0, 0.005, 0xffe77b],
        [0, k * 0.013 - 0.018, 0, 0.006, 0xffffc5],
        [0.031, k * 0.013, 0, 0.005, 0xffe77b],
      ],
      8,
    );
  }
  const arrow = cue.mesh(paints.dry, root);
  return (control, s, dt, emit) => {
    const travel = control.pressure * STROKE;
    ring.visible = !control.paused && Math.abs(control.pressure - 0.5) < NEUTRAL;
    top.position.y = -0.024 - travel;
    fabric.scale.set(1 + travel * 0.34, 0.137 - travel, 1 + travel * 0.34);
    arrow.visible = s.phase !== 'swim' || control.paused;
    arrow.rotation.z = s.phase === 'prize' && !s.armed ? Math.PI : 0;
    arrow.position.set(0, 0.071 + 0.018 * Math.sin(s.time * 4) - travel, 0.012);
    air(control.paused ? 0 : control.pressure, dt, emit);
  };
}
