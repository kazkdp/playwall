// Painted wooden parts, in centimetres. +Z is the nose, Y=0 is the contact
// plane. Each joint is a transform only. The renderer batches by shape.
import { Object3D } from 'three';
const red = 0xe03935,
  cream = 0xffedbc,
  gold = 0xffbb2c,
  navy = 0x253552,
  dark = 0x202337,
  blue = 0x3581ce,
  mint = 0x27af9b,
  pink = 0xf77784,
  wood = 0xbb6038,
  white = 0xfff8df,
  glass = 0x295472;
const paints = [red, blue, gold, mint, pink, cream],
  sides = [-1, 1],
  half = Math.PI / 2;

export function model(a, part) {
  const root = new Object3D(),
    joints = [];
  function joint(parent, x, y, z) {
    const j = new Object3D();
    j.position.set(x, y, z);
    parent.add(j);
    return j;
  }
  let base = root;
  const rig = {};
  function shape(type, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const p = joint(base, x, y, z);
    p.scale.set(w, h, d);
    p.rotation.set(rx, ry, rz);
    p.updateMatrix();
    p.matrixAutoUpdate = false;
    part(type, c, p);
    return p;
  }
  const box = (...v) => shape('box', ...v),
    soft = (...v) => shape('soft', ...v),
    cyl = (...v) => shape('cyl', ...v),
    ball = (...v) => shape('ball', ...v),
    cone = (...v) => shape('cone', ...v),
    ring = (...v) => shape('ring', ...v);
  function bar(c, x, y, u, v, z, t, d = t) {
    box(c, (x + u) / 2, (y + v) / 2, z, t, Math.hypot(u - x, v - y), d, 0, 0, -Math.atan2(u - x, v - y));
  }
  function wheelset(z, r, x, paint = gold) {
    for (const s of sides) {
      base = joint(root, x * s, r, z);
      joints.push(base);
      cyl(dark, 0, 0, 0, r * 2, 1.36, r * 2, 0, 0, half);
      cyl(paint, s * 0.69, 0, 0, r * 1.52, 0.22, r * 1.52, 0, 0, half);
      cyl(cream, s * 0.84, 0, r * 0.24, r * 0.51, 0.19, r * 0.51, 0, 0, half);
      base = root;
    }
  }
  const v = a.variant,
    kind = a.kind;
  if (kind === 'engine' || kind === 'wagon') {
    const loco = kind === 'engine',
      L = loco ? 22 : 18;
    soft(navy, 0, 4, 0, 10.7, 2.6, L);
    box(gold, 0, 5.37, 0, 11, 0.58, L);
    cyl(dark, 0, 3, -L * 0.52, 1.8, 3, 1.8, half);
    // Brass drawbar and buffers bridge the gaps between carriages.
    if (!loco) cyl(gold, 0, 3, L * 0.57, 1.35, 4.15, 1.35, half);
    if (loco) {
      wheelset(-6, 3.78, 5.5, red);
      wheelset(1.6, 3.45, 5.5, red);
      wheelset(8, 2.23, 5, gold);
      rig.pistons = [];
      for (const s of sides) {
        base = joint(root, 0, 0, 0);
        rig.pistons.push(base);
        for (const z of [-6, 1.6]) cyl(gold, s * 6.87, 3.7, z, 0.97, 0.38, 0.97, 0, 0, half);
        soft(cream, s * 6.48, 3.7, -2.2, 0.43, 0.79, 9);
        base = root;
        for (let i = 0; i < 4; i++) box(cream, s * 4.16, 9.4, -1 + i * 1.14, 0.45, 2.43, 0.37);
        cyl(gold, s * 3.8, 4, 11.5, 2.05, 1.45, 2.05, half);
      }
      soft(red, 0, 4, 11, 11.5, 2, 1.2);
      for (let i = -2; i <= 2; i++) box(red, i * 2.15, 2.53, 11.38, 1.12, 3.14, 0.7, -0.45);
      cyl(red, 0, 9.2, 3.1, 8.7, 12.7, 8.7, half);
      for (const z of [-2, 3.7, 8.8]) cyl(gold, 0, 9.2, z, 8.97, 0.65, 8.97, half);
      cyl(navy, 0, 9.2, 9.66, 8, 0.97, 8, half);
      cyl(gold, 0, 9.2, 10.2, 5.9, 0.41, 5.9, half);
      cyl(red, 0, 9.2, 10.48, 4.97, 0.4, 4.97, half);
      cyl(cream, 0, 9.2, 10.8, 2.48, 0.5, 2.48, half);
      cyl(navy, 0, 15, 6.7, 2.96, 5, 2.96);
      cyl(gold, 0, 16.75, 6.7, 4.7, 1, 4.7);
      cyl(navy, 0, 17.55, 6.7, 4.14, 0.8, 4.14);
      ball(white, 0, 9.24, 11.11, 1.9, 1.9, 0.71);
      cyl(gold, 0, 14.12, 1.43, 2.29, 2.6, 2.29);
      ball(gold, 0, 13.57, 0.12, 3.35, 3.55, 3.35);
      soft(red, 0, 8, -6.9, 11, 6, 7.7);
      soft(glass, 0, 13.8, -6.9, 9.52, 6.9, 6.4);
      for (const s of sides) {
        for (const t of sides) box(cream, 5 * s, 13.8, -6.9 + 3.17 * t, 1.17, 7, 1.17);
        cyl(gold, 5.6 * s, 8.5, -7, 3.3, 0.3, 3.3, 0, 0, half);
        box(gold, 5.2 * s, 14, -7, 0.68, 6, 0.56);
      }
      soft(gold, 0, 17.2, -6.9, 12.45, 1.27, 9.1);
      soft(mint, 0, 18.05, -6.9, 12.85, 1.66, 9.56);
      ball(mint, 0, 18.59, -6.9, 12.5, 1.75, 9.32);
    } else {
      const c = [blue, mint, wood, red][v];
      for (const z of [-5, 5]) wheelset(z, 2.48, 5, red);
      soft(c, 0, 7, 0, 10.5, 4.7, 17.6);
      if (v % 2) {
        soft(cream, 0, 11.84, 0, 10, 5.85, 17);
        for (const s of sides) for (let i = -1; i <= 1; i++) soft(glass, 5 * s, 11.81, i * 5.34, 0.45, 4.13, 3.8);
        soft(c, 0, 15, 0, 11.6, 1.75, 18.4);
        ball(c, 0, 15.39, 0, 11.3, 2.4, 18);
      } else {
        for (const s of sides) {
          box(gold, s * 5.27, 8, 0, 0.58, 3.83, 17.7);
          for (const z of [-6, 0, 6]) box(c, s * 5.63, 8, z, 0.44, 4.3, 1.21);
        }
        if (a.hold) base = rig.cargo = joint(root, 0, 0, 0);
        for (let i = -1; i <= 1; i++) {
          if (v === 2) cyl(cream, i * 3, 10.35, 0, 3.16, 16, 3.16, half);
          else
            for (const side of sides) ball(side === 1 ? red : 0x9fc936, side * 2.1, 10.15, i * 5.6, 4.9, 5.1, 5);
        }
      }
    }
  } else if (kind === 'tractor') {
    wheelset(5.86, 2.04, 3.53, gold);
    wheelset(-2.71, 3.43, 4.1, gold);
    soft(0x6aab39, 0, 4.41, 1.77, 6.42, 4.92, 12.25);
    box(navy, 0, 4.36, 7.97, 4.96, 3.65, 0.53);
    for (let i = -1; i <= 1; i++) box(cream, i * 1.52, 4.36, 8.32, 0.49, 3.53, 0.32);
    cyl(navy, 2, 8.46, 4.82, 1.1, 6.2, 1.1);
    for (const s of sides) box(0x6aab39, s * 2.7, 8.64, -2, 0.68, 6.7, 1.13);
    soft(cream, 0, 12, -2, 8.9, 1.32, 6.29);
    box(wood, 0, 5, -6.82, 9.42, 3.32, 5);
    base = rig.cargo = joint(root, 0, 0, 0);
    for (const s of sides)
      for (const d of sides) ball(d === 1 ? red : gold, 2 * s, 7.23, -6.82 + d * 1.62, 3.67, 3.77, 3.7);
  } else if (a.route && kind !== 'track' && kind !== 'street') {
    const bus = kind === 'bus',
      van = kind === 'van' || kind === 'ice',
      truck = kind === 'truck';
    const special = kind === 'fire' || kind === 'mixer';
    const c = kind === 'fire' ? red : kind === 'mixer' ? gold : [red, gold, mint, blue, gold, pink][v],
      L = bus ? 19 : special ? 17 : van || truck ? 15 : 12.8;
    for (const s of sides) wheelset(s * L * 0.31, 1.98, 3.9, cream);
    soft(c, 0, 3.72, 0, 8.4, 4.42, L);
    soft(cream, 0, 2.55, L / 2, 8.08, 1.2, 0.91);
    for (const s of sides) {
      ball(cream, 2.67 * s, 4.18, L * 0.487, 1.7, 1.7, 1.2);
      box(red, s * 2.85, 3.69, -L * 0.5, 1.54, 1.32, 0.4);
    }
    const z = bus ? 0 : special ? 5.36 : van || truck ? 4.28 : -0.83,
      len = bus ? 18.6 : van || truck || special ? 5.85 : 7.59;
    soft(glass, 0, 7, z, 7.8, 4.52, len);
    soft(bus ? gold : cream, 0, 9.12, z, 8.14, 1.15, len + 0.34);
    for (const s of sides)
      for (let i = 0; i <= (bus ? 5 : 2); i++)
        box(c, s * 3.85, 7, z + (0.5 - i / (bus ? 5 : 2)) * (len - 0.68), 0.66, 4.3, 0.65);
    if (van) {
      soft(cream, 0, 7.1, -3.05, 8.52, 7.7, 9.5);
      box(c, 0, 7, -3, 8.69, 2.3, 9.61);
      if (kind === 'ice') {
        cone(wood, 0, 12.2, -3, 3.85, 4, 3.85, Math.PI);
        ball(pink, 0, 14, -3, 4.1, 4, 4.1);
      }
    }
    if (kind === 'fire') {
      soft(red, 0, 6.3, -3, 8.8, 3, 10.41);
      for (const s of sides) {
        box(cream, 4.42 * s, 5.37, -3, 0.36, 0.86, 10.1);
        cyl(blue, 2.21 * s, 10.42, 5.3, 1.78, 1.51, 1.78);
      }
      base = rig.ladder = joint(root, 0, 8, -7.67);
      for (const s of sides) box(cream, 2.1 * s, 0, 6.47, 0.58, 0.57, 14.2);
      for (let i = 0; i < 7; i++) box(navy, 0, 0, i * 2.19, 4.22, 0.45, 0.46);
      base = root;
    }
    if (kind === 'mixer') {
      const pivot = joint(root, 0, 9.06, -3);
      pivot.rotation.x = 0.26;
      base = rig.drum = joint(pivot, 0, 0, 0);
      cyl(mint, 0, 0, 0, 8.4, 6.8, 8.4, half);
      cyl(cream, 0, 0, 0, 8.5, 1.62, 8.5, half);
      cone(mint, 0, 0, -5.32, 8.38, 4.36, 8.38, -half);
      cyl(navy, 0, 0, -6.54, 3.1, 1.1, 3.1, half);
      for (const s of sides) box(gold, 4.14 * s, 0, 0, 0.43, 1.21, 6.62);
      base = root;
    }
    if (truck) {
      soft(wood, 0, 6, -3, 8.91, 3.5, 9.36, 0.08);
      base = rig.cargo = joint(root, 0, 0, 0);
      for (const s of sides) for (const z of [-5, -1]) ball(red, s * 1.97, 8.5, z, 4.24, 4.1, 4.14);
      base = root;
    }
    if (bus) for (const s of sides) box(navy, 4.21 * s, 4, 0, 0.28, 0.57, 18);
  } else if (kind === 'track' || kind === 'street') {
    // Follow the curve with shared endpoints on both edges. A single
    // centre-line chord leaves wedges of empty floor around tight bends.
    const { route, s, yaw } = a,
      rail = kind === 'track';
    const sample = (t) => route.at(s + route.segment * t);
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    function local(p, offset) {
      const x = p.x - a.x + offset * Math.cos(p.yaw),
        z = p.z - a.z - offset * Math.sin(p.yaw);
      return { x: (x * cs - z * sn) * 100, z: (x * sn + z * cs) * 100 };
    }
    function strip(u, v, offset, y, w, h, c, extra) {
      const p = local(u, offset),
        q = local(v, offset);
      box(
        c,
        (q.x + p.x) / 2,
        y,
        (q.z + p.z) / 2,
        w,
        h,
        Math.hypot(q.x - p.x, q.z - p.z) + extra,
        0,
        Math.atan2(q.x - p.x, q.z - p.z),
      );
    }
    const n = Math.abs(Math.sin(sample(-0.5).yaw - sample(0.5).yaw)) > 0.1 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const u = sample(i / n - 0.5),
        v = sample((i + 1) / n - 0.5);
      if (rail) {
        for (const side of sides) strip(u, v, 0.0425 * side, 1.65, 1.18, 1.31, 0x8997aa, 0.38);
      } else {
        strip(u, v, 0, 0.36, 17, 0.72, 0x596980, 3.36);
        for (const side of sides) strip(u, v, 0.0777 * side, 0.76, 0.52, 0.11, 0xc7c7b5, 0.28);
      }
    }
    if (rail)
      for (const t of [-0.33, 0, 0.33]) {
        const u = sample(t),
          p = local(u, 0);
        joints.push(box(wood, p.x, 0.65, p.z, 14, 1.28, 2.58, 0, u.yaw - yaw));
      }
    else strip(sample(-0.24), sample(0.24), 0, 0.76, 0.84, 0.14, cream, 0);
  } else if (kind === 'gate') {
    cyl(navy, 0, 1, 0, 6.2, 2, 6.2);
    box(gold, 0, 8, 0, 2.32, 14, 2.32);
    for (const s of sides) {
      bar(cream, 4 * s, 15, -4 * s, 21, 0, 1.57);
      cyl(navy, 2.3 * s, 13, -0.6, 4.26, 2.66, 4.26, half);
    }
    rig.lamps = sides.map((s) => ball(red, 2.29 * s, 13, -2, 3.05, 3.05, 1.3));
    base = rig.boom = joint(root, 0, 7, -1.82);
    for (let i = 0; i < 7; i++) box(i % 2 ? cream : red, -a.side * (i + 0.5) * 2.67, 0, 0, 2.68, 1.42, 0.96);
    cyl(navy, 0, 0, -0.72, 3.33, 1.2, 3.33, half);
  } else if (kind === 'tower') {
    for (const s of sides)
      for (const z of sides) {
        box(wood, s * 5.3, 9, z * 5.3, 1.37, 18, 1.37);
        bar(cream, -5, s * 6 + 9, 5, 9 - s * 6, z * 5, 1);
      }
    cyl(blue, 0, 24.5, 0, 17, 14, 17);
    for (const y of [18, 22, 29, 31]) cyl(cream, 0, y, 0, 17.81, 1.31, 17.81);
    cone(red, 0, 34.67, 0, 20, 7.18, 20);
    ball(gold, 0, 38.72, 0, 2.77, 3.17, 2.77);
    for (const s of sides) box(gold, 1.97 * s, 10, 8.71, 0.67, 20, 0.67);
    for (let i = 0; i < 6; i++) box(gold, 0, 2 + i * 3.04, 8.7, 4.25, 0.6, 0.6);
  } else if (kind === 'mill') {
    cyl(cream, 0, 11, 0, 15.47, 22, 15.47);
    cone(red, 0, 25.6, 0, 18.26, 9.65, 18.26);
    soft(mint, 0, 4, 7.5, 4, 8, 1);
    base = rig.sails = joint(root, 0, 19, 9);
    for (let i = 0; i < 4; i++) {
      const b = i * half;
      bar(wood, 0, 0, 13 * Math.sin(b), 13 * Math.cos(b), 0, 1.2);
      box(mint, 8.5 * Math.sin(b), 8.5 * Math.cos(b), 0.5, 3.9, 8.73, 0.67, 0, 0, -b);
      box(cream, 11 * Math.sin(b), 11 * Math.cos(b), 0.96, 3.9, 1.15, 0.48, 0, 0, -b);
    }
    cyl(gold, 0, 0, 1, 4, 2, 4, half);
  } else if (kind === 'carousel') {
    cyl(mint, 0, 1, 0, 21, 2, 21);
    cyl(gold, 0, 8, 0, 2, 14, 2);
    base = rig.ride = joint(root, 0, 0, 0);
    cone(pink, 0, 15, 0, 22, 7, 22);
    ball(gold, 0, 19, 0, 2.68, 3.1, 2.68);
    for (let i = 0; i < 8; i++) {
      const b = (i * Math.PI) / 4;
      ball(i % 2 ? red : cream, 9.41 * Math.sin(b), 11.56, 9.41 * Math.cos(b), 7.7, 2.31, 3.8, 0, b);
    }
    base = rig.cargo = joint(base, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const b = i * half,
        x = 6.54 * Math.sin(b),
        z = 6.54 * Math.cos(b);
      cyl(gold, x, 7, z, 0.76, 10, 0.76);
      cyl(paints[i], x, 4, z, 5.92, 3.4, 5.92);
      cyl(cream, x, 5.8, z, 6.3, 0.52, 6.3);
    }
  } else if (kind === 'fence') {
    box(cream, 0, 3.42, 0, 1.42, 6.84, 2.46);
    cone(cream, 0, 7.59, 0, 2.87, 1.7, 2.87);
    for (const y of [2.24, 4.86]) box(wood, -0.66, y, 0, 0.88, 0.67, 7);
  } else if (kind === 'chair') {
    soft(mint, 0, 2, 0, 5, 4, 4);
    soft(mint, 0, 4, -1.59, 5, 5, 1.6);
  } else if (kind === 'parcel') {
    soft(wood, 0, 2, 0, 5, 4, 4);
    box(cream, 0, 2, 0, 1, 4.39, 4.25);
  } else if (kind === 'apple') {
    ball(v % 2 ? red : 0x9bc940, 0, 2.55, 0, 5.5, 5, 5.5);
    ball(mint, 1, 5.12, 0, 2.66, 1.3, 1.5);
  } else if (kind === 'drop') {
    ball(0x57c8fa, 0, 1.88, 0, 5.2, 3.9, 5.2);
    ball(white, -1, 3, 0.67, 1, 1, 1);
  } else if (kind === 'doughnut') {
    shape('pastry', paints[v], 0, 1, 0, 4, 4, 4, half);
    for (let i = 0; i < 4; i++) box(cream, 2 * Math.sin(i * half), 2, 2 * Math.cos(i * half), 1, 0.41, 0.39, 0, i);
  } else if (kind === 'cup') {
    cyl(paints[v], 0, 1.74, 0, 5.9, 3.48, 5.9);
    cyl(cream, 0, 3.55, 0, 6.21, 0.5, 6.21);
  } else if (kind === 'bridge') {
    for (const s of sides) {
      box(wood, s * 8, 1.3, 0, 2, 2.6, 25);
      for (let i = -2; i <= 2; i++) box(red, s * 8, 4, i * 5.7, 1.2, 7, 1.22);
      box(red, s * 8, 7, 0, 1.6, 1.23, 25);
    }
  } else if (kind === 'tunnel') {
    // Open arch with a dark intrados. No end wall for trains to pass through.
    for (const s of sides) {
      soft(navy, 12 * s, 7, 0, 5.6, 14, 15);
      for (let i = 0; i < 3; i++) soft(0x8396a7, 12 * s, 2.27 + i * 4.55, 0, 6, 4.37, 16);
      soft(mint, 12 * s, 1.35, 0, 7.58, 2.7, 17);
    }
    for (let i = -5; i <= 5; i++) {
      const r = i * 0.289;
      box(
        i === 0 ? cream : 0x879baa,
        12 * Math.sin(r),
        14 + 12 * Math.cos(r),
        0,
        4.24,
        i === 0 ? 6.44 : 5,
        16.4,
        0,
        0,
        -r,
      );
    }
    for (const s of sides) cyl(gold, 0, 25.86, 8.4 * s, 3.26, 0.67, 3.26, half);
    // The same basket sits on the arch in rooms without a suitable table.
    const lift = (rig.lift = joint(root, 0, 0, 0));
    base = rig.trestle = joint(lift, 0, 29, 0);
    for (const s of sides) box(mint, 6 * s, 7.5, 0, 1.3, 15, 1.4);
    box(gold, 0, 15, 0, 14, 1.5, 2);
    base = rig.depot = joint(lift, 0, 0, 0);
    soft(mint, 0, 1, 0, 14, 2, 10);
    for (const s of sides) box(red, 5 * s, 9, 0, 1.5, 16, 1.5);
    box(cream, 0, 17, 0, 14, 1.5, 6);
    for (let i = -2; i <= 2; i++) box(i % 2 ? cream : red, i * 2.76, 18, 0, 2.77, 1.4, 7.5);
    base = rig.line = joint(lift, 0, 44, 0);
    for (const s of sides) box(navy, 2 * s, 0, 0.5, 0.51, 0.51, 1);
    base = rig.basket = joint(lift, 0, 30, 0);
    box(gold, 0, 0, 0, 12, 1.3, 6.5);
    for (const s of sides) bar(navy, 5 * s, 0, 2 * s, 10, 0, 0.57);
    cyl(red, 0, 10, 0, 3.6, 5, 3.6, 0, 0, half);
    base = rig.cargo = joint(base, 0, 0, 0);
    for (let i = -1; i <= 1; i++) {
      box(i === 0 ? red : wood, 3.63 * i, 2.6, 0, 3.54, 4, 4);
      box(cream, 3.63 * i, 2.6, 0, 0.76, 4.3, 4.27);
    }
  } else if (kind === 'wheel') {
    base = joint(root, 0, 0, 0);
    joints.push(base);
    for (const s of sides) {
      ring(red, 0, 0, s * 3.8, 44, 44, 37);
      ring(gold, 0, 0, s * 3.8, 35, 35, 24);
    }
    for (let i = 0; i < 10; i++) {
      const t = (i * Math.PI) / 5,
        x = 22 * Math.cos(t),
        y = 22 * Math.sin(t);
      bar(cream, 0, 0, x, y, 0, 1.4, 3.4);
      cyl(gold, x, y, 0, 1.64, 10, 1.64, half);
      for (const s of sides) ball(white, x * 0.79, y * 0.79, s * 4.65, 1.61, 1.61, 1.61);
      const hub = base;
      base = joint(hub, x, y, 0);
      joints.push(base);
      const c = paints[i % 5];
      for (const s of sides) bar(navy, 0, 0, 2.44 * s, -4, 4, 0.41);
      soft(c, 0, -4.2, 0, 6.54, 4, 8.5);
      soft(cream, 0, -2.89, 0, 6.97, 0.76, 8.62);
      soft(c, 0, 0.03, 0, 7.7, 1.37, 9.3);
      base = hub;
    }
    cyl(mint, 0, 0, 0, 10.65, 13.13, 10.65, half);
    for (const s of sides) {
      cyl(cream, 0, 0, 6.65 * s, 8.36, 1.14, 8.36, half);
      ball(gold, 0, 0, 7.42 * s, 6.5, 6.5, 2.35);
    }
  } else if (kind === 'stand') {
    soft(mint, 0, 1.71, 0, 35, 3.42, 19);
    soft(gold, 0, 3.5, 0, 32, 1.28, 17);
  } else if (kind === 'leg') {
    for (const s of sides) bar(blue, 0, 3, -a.side * 11.5, 31, s * 6, 2.59);
  } else if (kind === 'foot') {
    soft(navy, 0, 2, 0, 19, 4, 17);
    for (let i = -2; i <= 2; i++) box(gold, 3.6 * i, 2.12, 8.52, 1.94, 3.4, 0.33, 0, 0, -0.45);
    cyl(gold, 0, 4.7, 0, 14, 2, 14);
  } else if (kind === 'mast') {
    for (const s of sides) {
      for (const t of sides) box(gold, 4.26 * s, 24, 4.26 * t, 1.28, 48, 1.28);
      for (let i = 0; i < 6; i++) {
        const x = i % 2 ? 4 : -4;
        bar(gold, x, i * 8, -x, i * 8 + 8, 4.26 * s, 0.88);
        box(gold, 4.26 * s, i * 8 + 4, 0, 1, 11.55, 1, i % 2 ? 0.78 : -0.78);
      }
    }
    cyl(navy, 0, 47, 0, 13.46, 3, 13.46);
  } else if (kind === 'jib') {
    for (const s of sides) {
      for (const y of [0, 5]) box(gold, 3.42 * s, y, 9, 1.3, 1.36, 53);
      for (let i = 0; i < 9; i++) box(gold, 3.42 * s, 2.5, i * 5.8 - 14.3, 1.1, 7.68, 1.14, i % 2 ? 0.87 : -0.87);
    }
    soft(navy, 0, -0.52, -13, 10, 9, 8);
    soft(gold, 0, 4, 4, 11, 10, 10);
    soft(glass, 0, 5, 4.94, 11.25, 5, 8.6);
    box(gold, 0, 9.4, 4, 12, 1.31, 11);
    ball(red, 0, 10.75, 4, 2.8, 2.6, 2.8);
    box(navy, 0, -0.51, 24, 8.41, 2, 4.8);
  } else if (kind === 'load') {
    soft(wood, 0, 4, 0, 9, 8, 9);
    for (const s of sides) box(gold, 2.46 * s, 4, 0, 0.94, 8.5, 9.32);
    ring(dark, 0, 9.8, 0, 3.8, 3.8, 6);
  } else if (kind === 'frame') {
    box(v === 2 ? red : wood, 0, 7.59, 0, 16, 1.63, 14);
    for (const s of sides) for (const t of sides) box(cream, s * 6.5, 3.5, t * 5.42, 2, 7, 2);
    bar(gold, -6, 0, 6, 7, 6, 1);
  } else if (kind === 'launch') {
    cyl(navy, 0, 1.5, 0, 39, 3, 39);
    cyl(gold, 0, 3.5, 0, 37, 1, 37);
    cyl(glass, 0, 4, 0, 28, 0.36, 28);
  } else if (kind === 'gantry') {
    bar(wood, 0, 3, -a.side * 3.5, 20, 0, 2.76, 6);
    soft(gold, -a.side * 5.14, 19, 0, 7.33, 2.84, 5);
  } else if (kind === 'rocket') {
    cyl(navy, 0, 4, 0, 12, 6, 12);
    cyl(gold, 0, 2.6, 0, 13, 2, 13);
    ball(cream, 0, 23, 0, 20, 36, 20);
    cyl(red, 0, 17, 0, 18.93, 2.37, 18.93);
    cone(red, 0, 43, 0, 19.25, 21, 19.25);
    cyl(gold, 0, 32.55, 0, 19.33, 1.25, 19.33);
    ball(gold, 0, 53, 0, 2.54, 3, 2.54);
    for (const s of sides) {
      cyl(mint, 0, 28, 9.45 * s, 10.25, 2, 10.25, half);
      cyl(glass, 0, 28, 10.55 * s, 7.56, 1.18, 7.56, half);
      ball(white, -1.47, 29.3, 11.2 * s, 2, 2, 0.55);
      ball(red, s * 10.64, 10, 0, 8.7, 22.44, 6, 0, 0, -s * 0.34);
      cyl(gold, s * 13.53, 1, 0, 6, 2, 6);
    }
  } else if (kind === 'slab') {
    soft(mint, 0, 1.56, 0, 26, 3.12, 21);
    box(wood, 0, 2.13, 10.55, 8.12, 1.91, 2.3);
  } else if (kind === 'house') {
    const h = [18, 28.2, 16, 21.3][v],
      c = [red, blue, mint, pink][v];
    soft([cream, 0x9cdae2, 0xffd799, white][v], 0, h / 2, 0, 22, h, 17.52);
    soft(c, 0, 5, 8.89, 5.46, 10, 0.9);
    for (const s of sides) {
      box(wood, s * 6.69, 3.56, 9.73, 6.66, 1.4, 2.14);
      for (let i = -1; i <= 1; i++) ball(i % 2 ? pink : gold, s * 6.69 + i * 1.86, 4.58, 10, 1.52, 1.54, 1.47);
      box(cream, s * 11.14, h - 0.6, 0, 0.63, 1.7, 17.8);
    }
    ball(gold, 1.76, 4.36, 9.56, 0.83, 0.83, 0.71);
    for (const s of sides) {
      for (let j = 0; j < (v === 1 ? 2 : 1); j++) {
        const y = 7.66 + j * 11;
        box(white, 6.69 * s, y, 8.82, 6.52, 7.44, 0.7);
        soft(glass, 6.69 * s, y, 9.21, 5.23, 6.25, 0.51);
        box(cream, 6.69 * s, y, 9.55, 0.5, 6.24, 0.35);
        box(c, 6.69 * s, y - 3.66, 9.37, 7, 0.97, 2.38);
      }
      box(c, s * 10.52, h / 2, 8.77, 1, h, 0.75);
      soft(glass, 11 * s, 8, 0, 0.69, 7, 6);
    }
    if (v === 2 || v === 3)
      for (let i = -4; i <= 4; i++) soft(i % 2 ? cream : c, i * 2.48, 12.97, 10.7, 2.53, 1.39, 6.19, 0.31);
    if (v === 3) {
      cyl(navy, 0, 17, 9.35, 6, 1, 6, half);
      cyl(cream, 0, 17, 9.92, 5.34, 0.24, 5.34, half);
      bar(navy, 0, 17, 0, 19, 10.16, 0.42);
      bar(navy, 0, 17, 1.48, 16, 10.16, 0.39);
    }
  } else if (kind === 'roof') {
    const c = [red, blue, mint, pink][v];
    if (v === 2) {
      soft(mint, 0, 1, 0, 24, 3, 19);
      soft(gold, 0, 3.5, 0, 21, 2, 16);
      for (let i = -1; i <= 1; i++) ball(wood, i * 3.5, 6, 3, 5, 5, 6);
    } else {
      const height = v === 1 ? 12 : 8;
      shape('gable', cream, 0, height / 2, 0, 22, height, 17.5);
      for (const s of sides) {
        const angle = -s * Math.atan2(height, 11);
        soft(c, 6 * s, height / 2, 0, Math.hypot(13, height + 2), 2.19, 21, 0, 0, angle);
        for (let i = -2; i <= 2; i++)
          box(c, 6 * s, height / 2 + 0.94, i * 4.3, Math.hypot(13, height + 2), 0.65, 0.56, 0, 0, angle);
      }
      cyl(wood, 0, height + 0.65, 0, 2.42, 21, 2.42, half);
    }
  } else if (kind === 'chimney') {
    soft(wood, 0, 2, 0, 4.64, 10.51, 4);
    soft(cream, 0, 7.52, 0, 5.76, 1.75, 5.27);
  } else if (kind === 'tree') {
    cyl(wood, 0, 4, 0, 2.7, 8, 2.7);
    if (v === 1) ball(0x69b84d, 0, 11, 0, 11.31, 14, 11.31);
    else
      for (let i = 0; i < 3; i++)
        cone([0x237676, 0x209673, 0x65bb6a][i], 0, 8 + i * 4, 0, 12 - i * 2, 11, 12 - i * 2);
  } else if (kind === 'sign') {
    cyl(wood, 0, 6, 0, 1.6, 12, 1.6);
    cyl(red, 0, 12, 0, 8, 1, 8, half);
    box(white, 0, 12, 0.62, 5.4, 1.6, 0.36);
  } else if (kind === 'tent') {
    for (const s of sides) box(wood, s * 5, 6, 0, 0.86, 12, 0.86);
    soft(mint, 0, 3.73, 0, 12, 7, 8);
    for (let i = -2; i <= 2; i++) soft(i % 2 ? cream : v > 0 ? red : blue, i * 2.7, 11, 0, 2.76, 2.83, 10, 0.16);
  } else if (kind === 'marble' || kind === 'gumball') {
    ball(paints[v], 0, 3, 0, 6, 6, 6);
    ball(white, -1, 5.15, 1.44, 1.34, 1.34, 1.34);
  } else if (kind === 'cone') {
    soft(red, 0, 0.64, 0, 5.71, 1.27, 5.71);
    cone(0xff6014, 0, 4.15, 0, 5, 7, 5);
    cyl(white, 0, 4, 0, 2.96, 1.24, 2.96);
  } else if (kind === 'crate') {
    soft(paints[v], 0, 3.9, 0, 7.79, 7.79, 7.79);
    for (const s of sides) bar(cream, 3.4 * s, 0.5, -3.4 * s, 7.3, 3.94, 0.88);
  }
  return { root, joints, rig };
}
