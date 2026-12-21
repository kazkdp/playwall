import { PI, turn, pivot, ink, red, gold, bronze } from './models.js';
import { clamp } from './flight.js';
import { street } from './town.js';

export function brigade(kit, scene, fire, sound) {
  const { post, box, part, ball, rim } = kit;
  const engine = pivot(0.468, street, -0.805),
    wheels = [],
    crew = [];
  const axle = turn(PI / 2);
  part('round', 0x161834, 0, 0.001, 0, 0.173, 0.002, 0.084, 8, null, engine);
  box(ink, 0, 0.043, 0, 0.27, 0.026, 0.11, 0, null, engine);
  box(red, 0.009, 0.087, 0, 0.264, 0.066, 0.115, 7, null, engine);
  box(red, -0.072, 0.125, 0, 0.096, 0.093, 0.124, 7, null, engine);
  box(0x73bfc6, -0.072, 0.142, 0, 0.098, 0.044, 0.126, 7, null, engine);
  box(red, -0.072, 0.176, 0, 0.111, 0.017, 0.14, 7, null, engine);
  box(gold, -0.126, 0.092, 0, 0.008, 0.061, 0.084, 5, null, engine);
  for (let j = -2; j <= 2; j++) box(ink, -0.132, 0.094, j * 0.015, 0.007, 0.048, 0.007, 0, null, engine);
  for (const s of [-1, 1]) {
    box(gold, 0, 0.071, s * 0.061, 0.276, 0.01, 0.007, 5, null, engine);
    box(red, -0.072, 0.143, s * 0.065, 0.01, 0.045, 0.007, 7, null, engine);
    box(gold, -0.094, 0.109, s * 0.064, 0.026, 0.008, 0.005, 5, null, engine);
    ball(0xffe789, -0.135, 0.081, s * 0.046, 0.013, 1, engine);
    rim(0xfdd280, 0.04, 0.102, s * 0.061, 0.033, 0, null, engine);
    rim(oakHose, 0.04, 0.102, s * 0.064, 0.024, 0, null, engine);
    post(bronze, 0.04, 0.102, s * 0.067, 0.015, 0.012, 5, axle, engine);
    for (const x of [-0.085, 0.085]) {
      const wheel = pivot(x, 0.037, s * 0.057, engine);
      wheels.push(wheel);
      post(ink, 0, 0, 0, 0.037, 0.033, 0, axle, wheel);
      post(red, 0, 0, s * 0.017, 0.023, 0.01, 7, axle, wheel);
      post(gold, 0, 0, s * 0.024, 0.011, 0.006, 5, axle, wheel);
      box(gold, 0, 0, s * 0.026, 0.005, 0.037, 0.003, 5, null, wheel);
    }
  }
  const beacon = pivot(-0.072, 0.195, 0, engine);
  post(bronze, 0, -0.008, 0, 0.022, 0.009, 5, null, beacon);
  post(0xff4b1f, 0, 0.004, 0, 0.017, 0.022, 1, null, beacon);
  ball(0xffec93, 0.016, 0.004, 0, 0.009, 1, beacon);
  const ladder = pivot(0.094, 0.15, 0, engine),
    extension = pivot(0, 0.009, 0, ladder);
  post(bronze, 0.094, 0.135, 0, 0.026, 0.03, 5, null, engine);
  for (const root of [ladder, extension]) {
    const w = root === extension ? 0.034 : 0.05;
    for (const s of [-1, 1]) box(gold, -0.108, 0, (s * w) / 2, 0.225, 0.009, 0.008, 5, null, root);
    for (let i = 0; i < 7; i++) box(0xffd389, -0.029 * i, 0, 0, 0.008, 0.009, w, 0, null, root);
  }
  const truck = scene.box('metal', 0, 0, 0, 0.272, 0.16, 0.137, null, engine.quaternion);
  for (let i = 0; i < 3; i++) {
    const root = pivot(),
      arms = [],
      legs = [];
    part('round', 0x161834, 0, 0.001, 0, 0.044, 0.002, 0.034, 8, null, root);
    const face = i === 2 ? 0xad633a : i === 1 ? 0xf8b078 : 0xffcd90;
    post(ink, 0, 0.045, 0, 0.023, 0.043, 0, null, root);
    post(0xffdb4b, 0, 0.039, 0, 0.024, 0.008, 1, null, root);
    ball(face, 0, 0.078, 0, 0.029, 0, root);
    for (const s of [-1, 1]) {
      ball(ink, s * 0.011, 0.079, 0.026, 0.004, 0, root);
      ball(0xf27957, s * 0.018, 0.071, 0.021, 0.005, 0, root);
      const arm = pivot(s * 0.023, 0.058, 0, root),
        leg = pivot(s * 0.011, 0.029, 0, root);
      post(ink, 0, -0.014, 0, 0.008, 0.028, 0, null, arm);
      ball(gold, 0, -0.029, 0, 0.009, 0, arm);
      post(ink, 0, -0.011, 0, 0.009, 0.024, 0, null, leg);
      box(0x141421, 0, -0.023, 0.005, 0.019, 0.012, 0.024, 0, null, leg);
      arms.push(arm);
      legs.push(leg);
    }
    box(ink, 0, 0.068, 0.027, 0.011, 0.003, 0.004, 0, null, root);
    const hat = i === 0 ? gold : red;
    part('round', hat, 0, 0.095, 0, 0.034, 0.023, 0.032, 7, null, root);
    post(hat, 0, 0.092, 0, 0.041, 0.008, 7, null, root);
    box(gold, 0, 0.101, 0.031, 0.015, 0.017, 0.004, 5, null, root);
    const c = { root, arms, legs, surprise: 0 };
    c.body = scene.box('cloth', 0, 0, 0, 0.078, 0.119, 0.071, () => {
      c.surprise = 0.66;
    });
    crew.push(c);
  }
  let route = 0,
    last = 0,
    motor = 0;
  return (dt, t) => {
    const f = fire.target,
      onDuty = f || fire.cheer > 0;
    route = clamp(route + (onDuty ? 1 : -1) * dt * 0.42);
    const u = clamp(route * 1.45),
      eased = u * u * (3 - 2 * u);
    const p = engine.position;
    p.set(0.468 - 0.363 * eased, street, -0.837 + 0.18 * Math.sin(u * PI * 0.5));
    engine.rotation.y = 1.32 * (1 - u);
    const roll = eased - last;
    for (const wheel of wheels) wheel.rotation.z += roll * 13;
    last = eased;
    if (Math.abs(roll) > 0.0001 && (motor -= dt) < 0) {
      sound.note(p, 88 + u * 46, 0.11, 0.023, 'triangle');
      motor = 0.131;
    }
    truck.p.copy(p).y += 0.081;
    beacon.rotation.y += dt * (onDuty ? 6.8 : 0.6);
    const deploy = clamp((route - 0.69) * 3.4);
    ladder.rotation.z = -0.26 - deploy * (f ? 0.77 : 0.27);
    ladder.rotation.y = 0.32 * deploy;
    extension.position.x = -0.161 * deploy;
    for (let i = 0; i < crew.length; i++) {
      const c = crew[i],
        a = c.root,
        left = i !== 2,
        phase = t * 14 + i;
      c.surprise = Math.max(0, c.surprise - dt);
      const run = clamp((route - 0.57 - i * 0.055) * 3.8),
        hop = Math.sin(run * PI);
      const joy = fire.cheer > 0 ? Math.abs(Math.sin(t * 9 + i)) : 0;
      a.position.set(
        p.x + (left ? -0.169 - i * 0.074 : 0.187) * run + 0.065 * (i - 1) * (1 - run),
        street + 0.119 * (1 - run) + 0.061 * hop + joy * 0.04 + 0.031 * c.surprise,
        p.z + 0.101 * run - 0.013 * i,
      );
      c.body.p.copy(a.position).y += 0.059;
      a.rotation.y = f ? clamp((f.p.x - a.position.x) * 2.8, -1.1, 1.1) : left ? -0.49 : 0.54;
      a.rotation.z = Math.sin(t * 17) * c.surprise * 0.64;
      for (let j = 0; j < 2; j++) {
        c.legs[j].rotation.x = (j ? 1 : -1) * hop * Math.sin(phase) * 0.94;
        c.arms[j].rotation.z =
          (j ? 1 : -1) * (0.29 + (f && j === (f.p.x < a.position.x ? 0 : 1) ? 1.7 * run : 0) + joy * 2.29 + c.surprise);
        c.arms[j].rotation.x = (j ? -1 : 1) * hop * Math.sin(phase) * 0.73;
      }
    }
  };
}
const oakHose = 0xc3854c;
