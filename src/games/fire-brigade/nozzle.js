import { Group } from '@iwsdk/core';
import { batch, pivot, vec, turn, PI, TAU, gold, bronze, red, ink } from './models.js';
import { tube } from './tube.js';

export function nozzle(root, uniforms, dock, width, height) {
  const mount = new Group();
  root.add(mount);
  const kit = batch(mount, uniforms, true);
  const { box, post, part, ball, rim } = kit;
  const tool = pivot(),
    lever = pivot(0, 0.03, -0.069, tool),
    along = turn(PI / 2);
  const barrel = (c, z, r, h, f = 5) => post(c, 0, 0, z, r, h, f, along, tool);
  // Centre of the rubber grip is the tracked point. Local -Z is forward.
  barrel(ink, 0, 0.027, 0.123, 0);
  for (let i = -8; i <= 8; i++) barrel(i % 3 ? 0x303340 : 0x25242e, i * 0.006, 0.0288, 0.003, 0);
  barrel(red, -0.093, 0.036, 0.084, 7);
  barrel(0xc5782b, 0.071, 0.036, 0.032);
  barrel(gold, 0.086, 0.033, 0.01);
  barrel(red, 0.097, 0.026, 0.015, 7);
  barrel(gold, -0.149, 0.029, 0.053);
  barrel(0xa46a36, -0.142, 0.032, 0.018);
  barrel(bronze, -0.181, 0.023, 0.036);
  barrel(ink, -0.201, 0.021, 0.006, 0);
  barrel(gold, -0.202, 0.019, 0.005);
  barrel(0x081126, -0.205, 0.014, 0.002, 0);
  for (const z of [-0.192, -0.172, -0.157, -0.128, -0.115, -0.065, -0.054, 0.056, 0.079]) {
    const r = z < -0.17 ? 0.024 : z < -0.135 ? 0.03 : 0.037;
    barrel(gold, z, r, 0.004);
    barrel(bronze, z + 0.003, r, 0.0015);
  }
  for (let i = 0; i < 40; i++) {
    const a = (i * TAU) / 40,
      x = Math.cos(a),
      y = Math.sin(a);
    box(i % 2 ? gold : 0xd9882e, 0.032 * x, 0.032 * y, -0.142, 0.003, 0.003, 0.019, 5, turn(0, 0, a), tool);
    if (i % 5 === 0) {
      part('nut', gold, 0.035 * x, 0.035 * y, 0.068, 0.005, 0.007, 0.005, 5, turn(0, 0, a - PI / 2), tool);
      box(bronze, 0.039 * x, 0.039 * y, 0.068, 0.001, 0.006, 0.0015, 0, turn(0, 0, a), tool);
      box(gold, 0.036 * x, 0.036 * y, -0.091, 0.002, 0.012, 0.012, 5, turn(PI / 4, 0, a), tool);
    }
  }
  for (const s of [-1, 1]) {
    box(bronze, s * 0.032, 0.02, -0.07, 0.008, 0.042, 0.018, 5, turn(0.2), tool);
    post(gold, s * 0.038, 0.035, -0.067, 0.008, 0.008, 5, turn(0, 0, PI / 2), tool);
    box(gold, s * 0.026, 0.012, 0.018, 0.008, 0.015, 0.058, 5, turn(-0.28), lever);
  }
  box(red, 0, 0.022, 0.065, 0.06, 0.011, 0.064, 7, turn(-0.06), lever);
  box(gold, 0, 0.024, 0.099, 0.058, 0.008, 0.006, 5, null, lever);
  // Brass shoe, supply valve and porcelain pressure dial.
  const x = -width * 0.445,
    y = -height * 0.375,
    supply = vec(x, y, 0.136);
  post(bronze, x, y, 0.023, 0.078, 0.04, 5, along);
  post(red, x, y, 0.068, 0.055, 0.095, 7, along);
  post(gold, x, y, 0.119, 0.042, 0.025, 5, along);
  post(0xfff2cf, x, y + 0.063, 0.092, 0.031, 0.014, 0, along);
  rim(gold, x, y + 0.063, 0.101, 0.032, 5);
  box(ink, x + 0.006, y + 0.068, 0.101, 0.003, 0.027, 0.002, 0, turn(0, 0, -0.75));
  for (let i = 0; i < 9; i++) {
    const a = (i * PI) / 8;
    box(ink, x + 0.024 * Math.cos(a), y + 0.063 + 0.024 * Math.sin(a), 0.101, 0.005, 0.0016, 0.002, 0, turn(0, 0, a));
  }
  const base = vec(dock.x, dock.y - 0.055, dock.z - 0.01);
  kit.beam(bronze, vec(x, y, 0.055), base, 0.022, 5);
  box(red, base.x, base.y, base.z, 0.104, 0.018, 0.11, 7);
  for (const s of [-1, 1]) {
    box(gold, base.x + s * 0.044, base.y + 0.024, base.z, 0.012, 0.05, 0.09, 5);
    ball(0xffcd69, base.x + s * 0.044, base.y + 0.049, base.z + 0.038, 0.009, 1);
  }
  kit.finish();
  const hose = tube(mount, uniforms, 37, 12, true);
  const mouth = vec(),
    back = vec(),
    end = vec(),
    bend = vec(),
    sag = vec(),
    forward = vec(0, 0, -1);
  function update(dt, t, grip, aim, pressure) {
    tool.position.copy(grip).addScaledVector(aim, -0.002 * pressure * Math.sin(48 * t));
    tool.quaternion.setFromUnitVectors(forward, aim);
    lever.rotation.x = 0.32 * pressure;
    kit.update();
    mouth.copy(tool.position).addScaledVector(aim, 0.206);
    end.copy(tool.position).addScaledVector(aim, -0.101);
    back.copy(end).addScaledVector(aim, -0.125);
    back.z = Math.min(back.z, end.z + 0.09);
    bend.lerpVectors(end, supply, 0.43);
    bend.y = Math.min(supply.y, end.y) - 0.22 + pressure * 0.046;
    bend.z = Math.max(0.24, end.z - 0.03);
    sag.lerp(bend, dt ? 1 - Math.exp(-dt * 7) : 1);
    let length = 0;
    for (let i = 0; i <= 36; i++) {
      const u = i / 36,
        v = 1 - u,
        a = hose.rings[i];
      a.p
        .copy(supply)
        .multiplyScalar(v ** 3)
        .addScaledVector(sag, 3 * u * v * v)
        .addScaledVector(back, 3 * u * u * v)
        .addScaledVector(end, u ** 3);
      a.p.y -= 0.155 * Math.sin(PI * u) ** 2;
      if (i) length += a.p.distanceTo(hose.rings[i - 1].p);
      a.r = 0.0205 + 0.0012 * pressure;
      a.first = !i;
      a.u = length;
    }
    hose.draw(37, t);
  }
  update(0, 0, dock, vec(0.28, 0.16, -1).normalize(), 0);
  return { update, mouth };
}
