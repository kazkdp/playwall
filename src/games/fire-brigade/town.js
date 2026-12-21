import { PI, TAU, vec, turn, gold, red, ink, oak, pivot } from './models.js';

const plaster = 0xffd799,
  teal = 0x247880,
  beam = 0x533043,
  slate = 0x50577b;
export const street = -0.314,
  waterline = -0.416;

export function district(kit, scene) {
  const { box, post, part, ball, beam: bar, rim } = kit;
  const along = turn(PI / 2);
  let seed = 965;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function lantern(x, y, z) {
    box(beam, x, y + 0.034, z - 0.018, 0.014, 0.014, 0.065);
    post(ink, x, y, z, 0.02, 0.055);
    post(0xffbd56, x, y, z, 0.021, 0.039, 1);
    part('cone', teal, x, y + 0.032, z, 0.029, 0.025, 0.029);
    ball(gold, x, y - 0.031, z, 0.008, 5);
  }
  function window(x, y, z, w, h, shutters = true) {
    box(beam, x, y, z + 0.003, w + 0.025, h + 0.027, 0.018, 6);
    box(0xffab43, x, y, z + 0.014, w, h, 0.01, 1);
    box(0xffdf7d, x, y + 0.29 * h, z + 0.02, w * 0.94, h * 0.36, 0.004, 1);
    box(oak, x, y, z + 0.024, 0.008, h, 0.012, 6);
    box(oak, x, y + 0.092 * h, z + 0.024, w, 0.008, 0.012, 6);
    for (const s of [-1, 1]) {
      box(plaster, x + s * (w * 0.5 + 0.008), y, z + 0.02, 0.009, h + 0.025, 0.009);
      if (shutters) {
        const a = x + s * (w * 0.5 + 0.03);
        box(teal, a, y, z + 0.024, 0.036, h + 0.013, 0.018, 6, turn(0, s * 0.16));
        for (let j = -2; j < 3; j++) box(0x42a5a2, a, y + j * h * 0.19, z + 0.034, 0.032, 0.006, 0.005);
      }
    }
    box(0xffdaa5, x, y - 0.5 * h - 0.014, z + 0.026, w + 0.046, 0.018, 0.06);
    scene.box('glass', x, y, z + 0.019, w + 0.027, h + 0.014, 0.038);
  }
  function chimney(x, y, z) {
    box(0xb14836, x, y - 0.084, z, 0.067, 0.168, 0.066, 2);
    box(plaster, x, y - 0.009, z, 0.084, 0.021, 0.081);
    post(ink, x, y + 0.001, z, 0.03, 0.006);
    scene.box('brick', x, y - 0.082, z, 0.072, 0.158, 0.072);
  }
  function cottage(x, z, w, h, rise, color, roof, style) {
    const y = street + h,
      depth = 0.4;
    box(color, x, street + h / 2, z - depth / 2, w, h, depth, style === 'mill' || style === 'station' ? 2 : 0);
    scene.box('brick', x, street + h / 2, z - depth / 2, w, h, depth);
    box(beam, x, street + 0.023, z + 0.004, w + 0.02, 0.046, 0.022, 6);
    // Gable infill behind real sloping roof boards. Offset rows and ridge
    // caps break up the roof silhouette, including from the side.
    const a = Math.atan2(rise, w / 2),
      span = Math.hypot(w / 2, rise);
    for (let i = 0; i < 12; i++) {
      const width = w * (1 - i / 12);
      box(color, x, y + (rise * (i + 0.5)) / 12, z - 0.202, width, rise / 12 + 0.001, 0.394);
      scene.box('brick', x, y + (rise * (i + 0.5)) / 12, z - 0.202, width, rise / 12, 0.394);
    }
    for (const s of [-1, 1]) {
      const q = turn(0, 0, -s * a),
        rx = x + s * w * 0.25,
        ry = y + rise * 0.5;
      box(roof, rx, ry, z - 0.187, span + 0.092, 0.039, 0.518, 3, q);
      const tile = scene.box('roof', rx, ry, z - 0.187, span + 0.092, 0.04, 0.518, null, q);
      tile.eave = vec(x + s * w * 0.53, y - 0.009, z + 0.077);
      box(beam, rx, ry - 0.01, z + 0.076, span + 0.084, 0.036, 0.027, 6, q);
      box(0xeabb86, rx, ry, z + 0.092, span + 0.09, 0.012, 0.007, 0, q);
      post(teal, x + s * (w * 0.5 + 0.033), y - 0.042, z - 0.18, 0.013, 0.518, 5, along);
      box(beam, x + s * (w * 0.5 - 0.013), street + h / 2, z + 0.006, 0.024, h, 0.024, 6);
      for (let j = 0; j < 8; j++) {
        const k = (j + 0.5) / 8;
        box(roof, x + s * w * 0.5 * k, y + rise * (1 - k) + 0.019, z - 0.187, 0.016, 0.021, 0.52, 0, q);
      }
      if (s === 1) {
        post(0x356375, x + w * 0.5 - 0.012, street + h * 0.46, z + 0.028, 0.009, h * 0.92, 5);
        for (let i = 1; i <= 3; i++) post(gold, x + w * 0.5 - 0.012, street + (h * i) / 4, z + 0.028, 0.011, 0.009, 5);
      }
    }
    post(roof, x, y + rise + 0.027, z - 0.185, 0.021, 0.54, 0, along);
    box(beam, x, y - 0.023, z + 0.012, w, 0.02, 0.024, 6);
    box(beam, x, y + rise * 0.43, z + 0.004, 0.021, rise * 0.86, 0.023);
    if (style === 'station') {
      // Arched engine bay, deep black reveal, masonry keystone and crest.
      const cx = x - 0.052;
      box(ink, cx, street + 0.087, z + 0.004, 0.248, 0.174, 0.014);
      post(ink, cx, street + 0.156, z + 0.006, 0.124, 0.014, 0, along);
      for (let i = 0; i < 13; i++) {
        const u = ((i + 0.5) * PI) / 13;
        box(
          i % 2 ? plaster : 0xe79f69,
          cx + 0.137 * Math.cos(u),
          street + 0.156 + 0.137 * Math.sin(u),
          z + 0.024,
          0.031,
          0.035,
          0.049,
          0,
          turn(0, 0, u),
        );
      }
      for (const s of [-1, 1]) box(plaster, cx + s * 0.136, street + 0.077, z + 0.024, 0.031, 0.157, 0.049);
      window(x + 0.143, -0.12, z, 0.064, 0.11, false);
      rim(gold, x, y + 0.041, z + 0.035, 0.047, 5);
      post(red, x, y + 0.041, z + 0.024, 0.045, 0.022, 7, along);
      for (const angle of [-0.65, 0.65]) box(0xffdf98, x, y + 0.041, z + 0.039, 0.012, 0.071, 0.009, 0, turn(0, 0, angle));
      lantern(x + 0.163, -0.012, z + 0.044);
      scene.box('wood', cx, street + 0.098, z + 0.011, 0.258, 0.195, 0.031);
    } else {
      const bakery = style === 'bakery';
      for (const offset of bakery ? [-0.17, 0, 0.17] : [-0.079, 0.079])
        window(x + offset, -0.036, z, bakery ? 0.087 : 0.08, 0.107, !bakery);
      if (bakery) {
        box(beam, x, -0.22, z + 0.01, 0.114, 0.184, 0.043, 6);
        box(teal, x, -0.221, z + 0.039, 0.088, 0.164, 0.015, 6);
        box(0xffc650, x, -0.193, z + 0.049, 0.058, 0.076, 0.009, 1);
        ball(gold, x + 0.022, -0.245, z + 0.053, 0.007, 5);
        for (const s of [-1, 1]) {
          window(x + s * 0.165, -0.207, z, 0.102, 0.096, false);
          lantern(x + s * 0.082, -0.164, z + 0.05);
        }
      }
      if (rise > 0.14) {
        post(ink, x, y + 0.054, z + 0.022, 0.046, 0.033, 0, along);
        post(0xffba61, x, y + 0.054, z + 0.04, 0.036, 0.01, 1, along);
        rim(plaster, x, y + 0.054, z + 0.044, 0.039);
        box(beam, x, y + 0.054, z + 0.05, 0.009, 0.076, 0.008);
        box(beam, x, y + 0.054, z + 0.05, 0.076, 0.009, 0.008);
      }
    }
    // Ivy trails, with occasional little copper-coloured leaves.
    for (let i = 0; i < 21; i++) {
      const u = i / 21;
      part(
        'leaf',
        i % 3 ? 0x329170 : 0x71b363,
        x - w * 0.46 + 0.024 * Math.sin(i * 0.55),
        y - u * h * 0.61,
        z + 0.05,
        0.013 + random() * 0.01,
        0.021,
        0.014,
        0,
        turn(0, 0, i),
      );
    }
  }
  // Timber balcony, curved corbels and open rails below the side windows.
  for (const s of [-1, 1]) {
    const x = 0.164 * s;
    box(oak, x, -0.119, -0.89, 0.174, 0.012, 0.139, 6);
    box(oak, x, -0.075, -0.829, 0.172, 0.008, 0.009, 6);
    for (let j = -3; j <= 3; j++) post(0x473247, x + j * 0.026, -0.097, -0.829, 0.003, 0.046);
    for (const a of [-1, 1]) box(oak, x + a * 0.063, -0.146, -0.921, 0.011, 0.087, 0.012, 6, turn(0.77));
  }
  cottage(0, -0.97, 0.524, 0.403, 0.189, 0xffb661, 0xcc4732, 'bakery');
  cottage(-0.592, -0.824, 0.39, 0.38, 0.177, 0xc8593c, 0x273d66, 'mill');
  cottage(0.52, -0.857, 0.449, 0.395, 0.186, 0xdc4630, 0x93323b, 'station');
  chimney(-0.702, 0.296, -0.893);
  chimney(0.66, 0.221, -0.964);
  chimney(0.181, 0.236, -1.21);

  // Clock and belfry on the second street.
  const tx = -0.411,
    tz = -1.525;
  box(0xedb371, tx, 0.027, tz - 0.145, 0.246, 0.806, 0.29, 2);
  scene.box('brick', tx, 0.027, tz - 0.145, 0.246, 0.806, 0.29);
  for (const y of [0.12, 0.36, 0.406]) box(plaster, tx, y, tz - 0.144, 0.292, 0.028, 0.318);
  post(ink, tx, 0.253, tz + 0.014, 0.11, 0.027, 0, along);
  post(0xffdd96, tx, 0.253, tz + 0.032, 0.095, 0.014, 1, along);
  rim(gold, tx, 0.253, tz + 0.04, 0.1, 5);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    box(ink, tx + 0.076 * Math.cos(a), 0.253 + 0.076 * Math.sin(a), tz + 0.042, 0.014, 0.006, 0.008, 0, turn(0, 0, a));
  }
  const minute = pivot(tx, 0.253, tz + 0.049);
  box(ink, 0, 0.032, 0, 0.007, 0.08, 0.009, 0, null, minute);
  box(ink, tx - 0.023, 0.269, tz + 0.049, 0.065, 0.01, 0.009, 0, turn(0, 0, -0.6));
  ball(gold, tx, 0.253, tz + 0.058, 0.012, 5);
  part('cone', teal, tx, 0.483, tz - 0.14, 0.218, 0.151, 0.225, 0, turn(0, 0.34));
  ball(gold, tx, 0.569, tz - 0.14, 0.024, 5);
  scene.box('metal', tx, 0.253, tz + 0.024, 0.202, 0.202, 0.05);
  // Quay with individual voussoirs and a shadowed culvert.
  box(slate, 0, -0.48, -1.45, 12, 0.326, 1.88);
  box(0x93879b, 0, street - 0.011, -1.44, 12, 0.022, 1.89, 4);
  scene.box('stone', 0, -0.479, -1.45, 12, 0.334, 1.9);
  for (let i = -15; i <= 15; i++) {
    if (Math.abs(i) < 3) continue;
    box(i % 2 ? 0x726680 : 0x958099, i * 0.09, -0.374, -0.495, 0.088, 0.12, 0.054, 2);
    box(0xdfb897, i * 0.09, -0.313, -0.49, 0.09, 0.019, 0.068);
  }
  part('round', 0x101931, 0, -0.437, -0.483, 0.205, 0.122, 0.013);
  for (let i = 0; i < 18; i++) {
    const a = (PI * (i + 0.5)) / 18;
    const x = 0.223 * Math.cos(a),
      y = -0.444 + 0.136 * Math.sin(a);
    const q = turn(0, 0, Math.atan2(0.223 * Math.sin(a), 0.136 * Math.cos(a)));
    box(i % 3 ? 0xc79c86 : 0xe8c4a0, x, y, -0.461, 0.047, 0.04, 0.096, 0, q);
    scene.box('stone', x, y, -0.461, 0.047, 0.04, 0.096, null, q);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      box(slate, s * (0.168 + 0.062 * i), -0.36, -0.472, 0.062, 0.089, 0.076, 2);
    }
    const x = s * 0.231;
    post(ink, x, -0.252, -0.472, 0.008, 0.134);
    lantern(x, -0.182, -0.472);
    for (let i = 0; i < 5; i++) {
      const u = 0.24 + i * 0.158;
      post(oak, s * u, -0.375, -0.422, 0.019, 0.157, 6);
      post(gold, s * u, -0.324, -0.422, 0.02, 0.013, 5);
    }
    // Narrow canal sides continue up to the aperture.
    box(slate, s * 3.56, -0.495, -0.236, 5.63, 0.35, 0.489, 2);
    scene.box('stone', s * 3.56, -0.495, -0.236, 5.63, 0.35, 0.489);
  }
  // Market stall, folded canvas valance, produce crates.
  for (const s of [-1, 1]) post(oak, -0.268 + s * 0.119, -0.22, -0.61, 0.008, 0.202, 6);
  for (let i = 0; i < 9; i++) {
    const x = -0.404 + 0.034 * i,
      c = i % 2 ? 0xffedbe : 0xe32f37;
    box(c, x, -0.106, -0.671, 0.034, 0.018, 0.217, 0, turn(0.25));
    part('round', c, x, -0.137, -0.568, 0.017, 0.023, 0.009);
    for (let j = 0; j < 2; j++) ball(j ? 0xffaa19 : 0xe84223, x, -0.226, -0.62 - 0.032 * j, 0.016);
  }
  box(oak, -0.268, -0.27, -0.641, 0.284, 0.084, 0.124, 6);
  for (const y of [-0.285, -0.246]) box(0xe4843d, -0.268, y, -0.574, 0.286, 0.024, 0.015, 6);
  scene.box('wood', -0.268, -0.27, -0.641, 0.284, 0.084, 0.124);
  scene.box('wood', -0.268, -0.106, -0.671, 0.31, 0.021, 0.217, null, turn(0.25));

  // Lantern strings, side streets, cypresses and layered far rooftops.
  for (const s of [-1, 1]) {
    let last;
    for (let i = 0; i <= 14; i++) {
      const k = i / 14,
        p = vec(s * (0.261 + k * 0.725), 0.201 - 0.091 * Math.sin(k * PI), -0.81 + 0.22 * k);
      if (last) bar(ink, last, p, 0.004);
      if (i % 2) ball(i % 4 === 1 ? 0xffb549 : 0xffe9a6, p.x, p.y - 0.012, p.z, 0.01, 1);
      last = p;
    }
    for (let i = 0; i < 5; i++) {
      const x = (i * 0.39 + 0.962) * s,
        z = -0.862 - i * 0.07,
        h = 0.28 + random() * 0.23;
      box(i % 2 ? 0xe68d53 : plaster, x, street + h / 2, z, 0.36, h, 0.41, 2);
      part('cone', i % 2 ? slate : 0xb34339, x, street + h + 0.079, z, 0.31, 0.216, 0.319);
      scene.box('brick', x, street + h / 2, z, 0.36, h, 0.41);
      for (const j of [-1, 0, 1]) window(x + j * 0.102, street + h * 0.62, z + 0.21, 0.056, 0.091, false);
    }
    for (let i = 0; i < 13; i++) {
      const x = s * (0.768 + random() * 0.75),
        z = -0.54 - random() * 1.3;
      const h = 0.36 + random() * 0.41;
      post(oak, x, street + 0.094, z, 0.027, 0.19);
      part('leaf', i % 2 ? 0x195560 : 0x26816e, x, street + h * 0.69, z, 0.09, h * 0.52, 0.111);
    }
  }
  for (let j = 0; j < 3; j++)
    for (let i = -12; i <= 12; i++) {
      const x = i * (0.364 + j * 0.085) + 0.16 * random(),
        z = -2.13 - j * 0.836 - random() * 0.228;
      const y = -0.014 + 0.036 * j + 0.2 * random();
      box([0x614776, 0x766181, 0x865968, 0x605379][((i * i) % 3) + (j % 2)], x, y - 0.387, z, 0.346, 0.774, 0.44);
      part('cone', i % 2 ? 0x373857 : 0x863542, x, y + 0.084, z, 0.284, 0.233, 0.31);
      box(slate, x + 0.102, y + 0.139, z, 0.04, 0.189, 0.058);
      for (let a = -1; a <= 1; a++)
        box(a === 0 ? 0xffc462 : 0xd8803a, x + a * 0.093, y - 0.096, z + 0.227, 0.041, 0.068, 0.012, 1);
    }
  for (let i = -12; i <= 12; i++) {
    part('leaf', i % 2 ? 0x425598 : 0x4a5794, i * 1.1, -0.62, -5 - random() * 2, 1.93, 0.74 + random() * 0.35, 1.21);
  }
  scene.box('brick', 0, -0.702, -2.12, 12, 2.09, 0.38);
  scene.box('canal', 0, waterline - 0.059, -1.5, 16, 0.118, 3);
  return (t) => {
    minute.rotation.z = -t * 0.069;
  };
}
