import { Group, Object3D, Color } from '@iwsdk/core';
import { finish, cream, gold, red, teal, paints } from './craft.js';
import { TAU, COUNT } from './round.js';

const R = 0.272,
  dark = 0x11416a;
export const capacity = (size) => (size === 1 ? 0.77 : size === 2 ? 1 : 1.22);
export function wheel(parent, batch, U, s) {
  const root = new Group(),
    rotor = new Group(),
    mat = finish(U);
  parent.add(root);
  root.add(rotor);
  const { cy, cz, scale } = s.view;
  root.position.set(0, cy, cz - 0.072 * scale);
  root.scale.setScalar(scale);
  const legs = batch();
  for (const d of [-1, 1]) {
    legs.rod(dark, 0, 0, -0.067, d * 0.214, -0.39, -0.067, 0.018, 8);
    legs.rod(teal, 0, 0, -0.063, d * 0.214, -0.39, -0.063, 0.016, 8);
    legs.rod(gold, 0, 0, -0.045, d * 0.214, -0.39, -0.045, 0.003);
    legs.box(red, d * 0.204, -0.365, -0.066, 0.053, 0.055, 0.065);
  }
  legs.rod(cream, -0.154, -0.28, -0.064, 0.154, -0.28, -0.064, 0.009);
  legs.mesh(root, mat);

  const rim = batch(),
    lamps = batch();
  for (const z of [-0.048, 0]) {
    rim.ring(red, 0, 0, z, R, 0.008, 60);
    rim.ring(cream, 0, 0, z, R - 0.031, 0.004, 60);
    rim.ring(teal, 0, 0, z, 0.097, 0.005, 44);
  }
  for (let i = 0; i < COUNT; i++) {
    const a = (i * TAU) / COUNT,
      x = Math.cos(a),
      y = Math.sin(a);
    rim.rod(gold, x * R, y * R, -0.053, x * R, y * R, 0.027, 0.004);
    for (const d of [-1, 1]) {
      const u = Math.cos(a + (d * TAU) / 24),
        v = Math.sin(a + (d * TAU) / 24);
      rim.rod(cream, x * R, y * R, 0, u * (R - 0.03), v * (R - 0.03), 0, 0.0026);
      rim.rod(d < 0 ? teal : red, x * R, y * R, -0.022, u * 0.032, v * 0.032, d * 0.022, 0.0037);
      rim.rod(cream, x * 0.097, y * 0.097, 0, u * 0.053, v * 0.053, 0, 0.002);
    }
    rim.ball(gold, x * 0.097, y * 0.097, 0.004, 0.008, 0.008, 0.006, 6);
    for (let j = 0; j < 6; j++) {
      const b = a + (j * TAU) / 72;
      lamps.glow = i + 1;
      lamps.ball(0xffde83, R * Math.cos(b), R * Math.sin(b), 0.008, 0.0042, 0.0042, 0.0042, 6);
    }
  }
  for (const [r, z, c] of [
    [0.065, 0.001, red],
    [0.059, 0.011, gold],
    [0.051, 0.019, teal],
  ]) {
    rim.cyl(c, 0, 0, z, r, 0.014, r, 36, Math.PI / 2);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    rim.ball(cream, Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0.03, 0.014, 0.005, 0.004, 7, 0, 0, a);
  }
  rim.ball(gold, 0, 0, 0.032, 0.026, 0.026, 0.018, 20);
  rim.mesh(rotor, mat);
  const lights = { ...U, party: { value: -1 } };
  lamps.mesh(
    rotor,
    finish(
      lights,
      'inside',
      `
    float light=finish.y;
    detail.y=party<0.? .27+.51*max(0.,cos(clock*4.-light*1.57)):step(light,party)*1.65;
  `,
      '',
      1,
    ),
  );
  // Each cabin is suspended from the axle above the passenger. The dye's
  // magnitude also drives the chasing target lights on the valance.
  const cabin = batch();
  cabin.gloss = -1;
  cabin.lathe(
    0xffffff,
    0,
    0,
    0,
    [
      [0, -0.042],
      [0.033, -0.042],
      [0.043, -0.036],
      [0.05, -0.012],
      [0.05, -0.007],
      [0.045, -0.005],
      [0.042, -0.02],
      [0, -0.022],
    ],
    16,
  );
  cabin.lathe(
    0xffffff,
    0,
    0,
    0,
    [
      [0.054, 0.043],
      [0.048, 0.051],
      [0.019, 0.063],
      [0, 0.064],
    ],
    16,
  );
  cabin.gloss = 0.35;
  cabin.rod(dark, 0, 0, -0.05, 0, 0.065, -0.05, 0.003);
  cabin.rod(gold, 0, 0.065, -0.05, 0, 0.065, 0, 0.003);
  cabin.ball(gold, 0, 0, -0.05, 0.006);
  for (const d of [-1, 1]) {
    cabin.rod(gold, d * 0.043, -0.01, 0, d * 0.043, 0.044, 0, 0.003);
    cabin.rod(dark, d * 0.042, 0.045, -0.008, 0, 0.067, -0.012, 0.003);
  }
  cabin.ring(cream, 0, -0.006, 0, 0.049, 0.0035, 16, Math.PI / 2);
  cabin.ring(gold, 0, -0.036, 0, 0.043, 0.002, 16, Math.PI / 2);
  cabin.cyl(cream, 0, 0.043, 0, 0.054, 0.006, 0.054, 16);
  cabin.ball(gold, 0, 0.065, 0, 0.008, 0.009, 0.008, 7);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    cabin.rod(cream, Math.cos(a) * 0.054, 0.046, Math.sin(a) * 0.054, 0, 0.065, 0, 0.002);
    cabin.rod(
      0x91353f,
      Math.cos(a) * 0.044,
      -0.035,
      Math.sin(a) * 0.044,
      Math.cos(a) * 0.05,
      -0.01,
      Math.sin(a) * 0.05,
      0.0009,
      3,
    );
  }
  cabin.gloss = -2;
  for (let i = -2; i <= 2; i++)
    cabin.ball(0xffdb84, 0.018 * i, -0.021, 0.048 - 0.004 * i * i, 0.004, 0.004, 0.004, 5);
  const cars = cabin.mesh(
    root,
    finish(
      U,
      'inside',
      `
    if(finish.x<-.5) {
      tint=finish.x<-1.5?paint:dye;
      detail.x=.25;
      detail.y=finish.x<-1.5?max(.15,max(dye.r,max(dye.g,dye.b)) - .86):0.;
    }
  `,
    ),
    12,
  );
  const o = new Object3D(),
    color = new Color();
  const halos = batch();
  halos.ring(0xffdd67, 0, 0, 0, 0.074, 0.0028, 32);
  halos.glow = 1;
  for (let i = 0; i < 8; i++) halos.ball(cream, Math.cos(i * 0.785) * 0.074, Math.sin(i * 0.785) * 0.074, 0, 0.004);
  const halo = halos.mesh(root, mat);
  return function update(t) {
    lights.party.value = s.phase === 'finish' ? s.age * 10 : s.phase === 'prize' ? 13 : -1;
    rotor.rotation.z = s.angle;
    halo.visible = false;
    cars.count = COUNT;
    for (let i = 0; i < COUNT; i++) {
      const c = s.seats[i],
        k = capacity(c.size) * (c.final ? 1.09 : 1);
      const focused = i === s.target || i === s.flight.id;
      o.position.set(c.pos.x / scale + 0.057 * k * Math.sin(c.swing), (c.pos.y - cy) / scale, 0.072);
      o.scale.setScalar(k);
      o.rotation.z = c.swing;
      o.updateMatrix();
      cars.setMatrixAt(i, o.matrix);
      color.setHex(c.size === 3 ? 0xffb30b : paints[i % 6]);
      if (focused || c.final || (c.sheep && c.age < 0.6)) color.multiplyScalar(1.45 + 0.36 * Math.sin(t * 9));
      cars.setColorAt(i, color);
      if (focused || (c.final && !c.sheep && s.target < 0)) {
        halo.visible = true;
        halo.position.copy(o.position);
        halo.position.z -= 0.015;
        halo.scale.setScalar(k * (1 + 0.042 * Math.sin(t * 8)));
        halo.rotation.z = t;
      }
    }
    cars.instanceMatrix.needsUpdate = cars.instanceColor.needsUpdate = true;
  };
}
