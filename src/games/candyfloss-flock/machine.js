import { Group, Object3D, Color } from '@iwsdk/core';
import { finish, cream, gold, red, teal, ink, paints } from './craft.js';
import { TAU, clamp, smooth, sizeOf } from './round.js';
import { DROP, REACH } from './hands.js';

const pink = 0xfa4785,
  plum = 0x762146,
  blue = 0x235479,
  H = Math.PI / 2;
const steel = `
  vec3 r=reflect(-v,n);
  float grain=sin(5500.*length(model.xz)+1500.*model.y);
  float seam=smoothstep(-.05,.11,r.y);
  vec3 env=mix(vec3(.24,.16,.24),vec3(.58,.82,.97),seam);
  env+=vec3(.54,.29,.21)*pow(abs(r.x),9.);
  env+=.55*pow(max(0.,r.z),16.);
  float glint=pow(abs(sin(4.*r.x+1.8*r.z)),18.);
  col=mix(col,env,.76)+.19*glint+.022*grain+.18*rim*rim;
  float radius=length(model.xz);
  col*=.69+.31*smoothstep(.032,.088,radius);
  col+=vec3(.12,.0,.045)*(1.-smoothstep(.04,.16,radius));
`;
export function machine(glass, batch, U, s) {
  const { bowl } = s.view,
    unit = new Group();
  unit.position.copy(bowl);
  glass.add(unit);
  const mat = finish(U, 'room'),
    shiny = finish(U, 'room', '', steel);
  const base = batch(),
    dish = batch(),
    spinner = batch(),
    wand = batch(),
    dispenser = batch();
  base.gloss = 0.53;
  base.lathe(
    pink,
    0,
    0,
    0,
    [
      [0, -0.217],
      [0.121, -0.217],
      [0.138, -0.208],
      [0.141, -0.196],
      [0.127, -0.115],
      [0.124, -0.087],
      [0.113, -0.078],
      [0, -0.078],
    ],
    44,
  );
  for (const [y, r, c] of [
    [-0.212, 0.136, plum],
    [-0.204, 0.14, gold],
    [-0.193, 0.14, cream],
    [-0.111, 0.13, gold],
    [-0.091, 0.126, plum],
  ]) {
    base.ring(c, 0, y, 0, r, 0.0036, 44, H);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24;
    base.ball(gold, 0.138 * Math.sin(a), -0.189, 0.138 * Math.cos(a), 0.0032, 0.0032, 0.0032, 6);
  }
  for (const d of [-1, 1]) {
    base.cyl(blue, d * 0.089, -0.225, 0.04, 0.023, 0.026);
    base.cyl(gold, d * 0.089, -0.214, 0.04, 0.024, 0.006);
    base.ball(gold, d * 0.113, -0.151, 0.084, 0.015, 0.012, 0.011, 9);
    base.rod(ink, d * 0.113, -0.151, 0.086, d * 0.128, -0.137, 0.11, 0.004);
    base.ball(d > 0 ? red : teal, d * 0.128, -0.137, 0.11, 0.009);
    for (let i = 0; i < 3; i++) {
      const x = d * (0.07 + i * 0.009);
      base.box(plum, x, -0.15, 0.118 - i * 0.007, 0.004, 0.037, 0.005, -0.15, d * 0.6);
    }
    base.rod(blue, d * 0.081, -0.191, 0, d * 0.081, -0.191, -bowl.z, 0.017);
    base.box(gold, d * 0.081, -0.191, -bowl.z + 0.008, 0.053, 0.069, 0.016);
  }
  base.ball(gold, 0, -0.15, 0.134, 0.067, 0.037, 0.012, 20);
  base.ball(teal, 0, -0.15, 0.14, 0.061, 0.032, 0.012, 20);
  base.ball(ink, 0, -0.15, 0.146, 0.052, 0.023, 0.011, 16);
  base.mesh(unit, mat);
  dish.lathe(
    0xacc3ce,
    0,
    0,
    0,
    [
      [0, -0.087],
      [0.104, -0.087],
      [0.131, -0.082],
      [0.152, -0.072],
      [0.169, -0.053],
      [0.181, -0.029],
      [0.187, -0.003],
      [0.184, 0.003],
      [0.178, 0.003],
      [0.17, -0.024],
      [0.159, -0.043],
      [0.143, -0.057],
      [0.116, -0.067],
      [0, -0.067],
    ],
    64,
  );
  dish.ring(cream, 0, 0.002, 0, 0.184, 0.006, 64, H);
  dish.mesh(unit, shiny);
  const band = batch();
  band.ring(gold, 0, -0.008, 0, 0.184, 0.003, 56, H);
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36;
    band.ball(i % 3 ? cream : pink, 0.1815 * Math.cos(a), -0.016, 0.1815 * Math.sin(a), 0.003, 0.003, 0.003, 6);
  }
  for (let i = 0; i < 3; i++) {
    band.cyl(gold, 0.03 * (i - 1), -0.15, 0.157, 0.01, 0.004, 0.01, 14, H);
  }
  band.mesh(unit, mat);
  const bulbs = batch();
  bulbs.glow = 0.93;
  bulbs.ball(cream, 0, 0, 0, 0.0076);
  const leds = bulbs.mesh(unit, finish(U, 'room', 'tint=dye;'), 3);
  spinner.gloss = 0.6;
  spinner.cyl(ink, 0, -0.043, 0, 0.034, 0.045);
  spinner.cyl(gold, 0, -0.019, 0, 0.039, 0.009, 0.039, 24);
  spinner.cyl(plum, 0, -0.011, 0, 0.035, 0.008, 0.035, 24);
  spinner.ball(pink, 0, -0.008, 0, 0.032, 0.013, 0.032, 16);
  for (let i = 0; i < 12; i++)
    spinner.ball(cream, 0.026 * Math.cos((i * TAU) / 12), -0.001, 0.026 * Math.sin((i * TAU) / 12), 0.003);
  const rotor = spinner.mesh(unit, mat);

  // A continuous barber-pole stripe around the paper. Local +Y runs back
  // to the palm so the rendered tip and the winding centre always coincide.
  wand.cyl(cream, 0, 0.099, 0, 0.006, 0.198, 0.006, 12);
  for (let i = 0; i < 8; i++) {
    wand.cyl(gold, 0, 0.012 + i * 0.024, 0, 0.0061, 0.001);
  }
  wand.ball(gold, 0, 0.199, 0, 0.007);
  const stickMat = finish(
    U,
    'cross',
    '',
    `
    if(length(model.xz)<.00605 && abs(n.y)<.99) {
      float stripe=sin(model.y*265.+atan(model.x,model.z));
      col*=mix(vec3(1.,.04,.22),vec3(1.),smoothstep(-.17,.1,stripe));
    }
  `,
  );
  const stick = wand.mesh(glass, stickMat);
  stick.rotation.x = Math.atan2(REACH, DROP);
  dispenser.cyl(teal, 0, -0.076, 0, 0.032, 0.142, 0.033, 18);
  for (const y of [-0.14, -0.015]) dispenser.ring(gold, 0, y, 0, 0.033, 0.004, 20, H);
  dispenser.cyl(ink, 0, -0.008, 0, 0.029, 0.005);
  dispenser.box(pink, 0.032, -0.1, 0, 0.054, 0.033, 0.043);
  const holder = dispenser.mesh(unit, mat);
  holder.position.set(-0.204, -0.018, 0);
  const spare = new Group();
  unit.add(spare);
  spare.position.copy(holder.position);
  for (let i = -1; i <= 1; i++) {
    const extra = stick.clone();
    extra.position.set(0.012 * i, -0.083 + 0.015 * Math.cos(i * 2), 0);
    extra.rotation.set(0.11 * i, 0, -0.133 * i);
    spare.add(extra);
  }
  const mote = batch();
  mote.glow = 0.44;
  mote.ball(cream, 0, 0, 0, 1, 1, 1, 5);
  const dust = mote.mesh(glass, finish(U, 'cross', 'tint=dye;'), 128);
  const o = new Object3D(),
    col = new Color(),
    flash = Array.from({ length: 64 }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      c: 0,
    }));
  let cursor = 0,
    spin = 0,
    feed = 0;
  function shower(p, n) {
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n,
        q = flash[cursor++ % 64],
        v = 0.12 + Math.random() * 0.39;
      Object.assign(q, p);
      q.life = 1;
      q.c = paints[i % 6];
      q.vx = v * Math.cos(a);
      q.vz = v * Math.sin(a);
      q.vy = 0.1 + Math.random() * 0.5;
    }
  }
  function dot(x, y, z, r, c) {
    o.position.set(x, y, z);
    o.scale.setScalar(r);
    o.updateMatrix();
    dust.setColorAt(dust.count, col.setHex(c));
    dust.setMatrixAt(dust.count++, o.matrix);
  }
  return {
    shower,
    update(dt, t, tip, show, turns) {
      const power = s.wind.speed;
      spin += dt * (3.1 + power * 16);
      rotor.rotation.y = spin;
      unit.position.y = bowl.y + Math.sin(t * 67) * (0.00027 + 0.00066 * power);
      feed = (feed + dt * 4) % TAU;
      spare.position.y =
        holder.position.y + 0.006 * Math.sin(feed) - 0.058 * (s.flight.id < 0 ? 0 : 1 - smooth(s.flight.t / 0.53));
      stick.visible = show;
      stick.position.copy(tip);
      leds.count = 3;
      for (let i = 0; i < 3; i++) {
        o.position.set(0.03 * (i - 1), -0.15, 0.16);
        o.scale.setScalar(1);
        o.updateMatrix();
        leds.setMatrixAt(i, o.matrix);
        const on = s.phase === 'countdown' ? i <= s.age / 0.7 : i < sizeOf(turns);
        leds.setColorAt(i, col.setHex(on ? 0x52ffaf : i === 0 && Math.sin(t * 5) > 0 ? 0xff9b18 : 0x70213c));
      }
      leds.instanceMatrix.needsUpdate = leds.instanceColor.needsUpdate = true;
      dust.count = 0;
      // A filament drawn directly between the rotating sugar head and paper.
      const wrapping = show && s.wind.valid && power > 0.035;
      for (let i = 0; i < 60; i++) {
        if (wrapping && i < 22) {
          const k = (i + (spin % 1)) / 22;
          const curl = k * (1 - k) * 0.034;
          dot(
            bowl.x + (tip.x - bowl.x) * k + curl * Math.cos(spin + k * 9),
            bowl.y + (tip.y - bowl.y) * k + curl * (2 + Math.sin(spin - k * 11)),
            bowl.z + (tip.z - bowl.z) * k + curl * Math.sin(spin + k * 9),
            0.0028,
            i % 3 ? pink : cream,
          );
          continue;
        }
        const a = spin + i * 2.4,
          f = (t * (0.48 + 0.06 * (i % 7)) + i * 0.314) % 1,
          r = 0.039 + 0.117 * f;
        dot(
          bowl.x + r * Math.sin(a),
          bowl.y - 0.028 + Math.sin(f * Math.PI) * (0.039 + power * 0.048),
          bowl.z + r * Math.cos(a),
          0.0027 * Math.sin(f * Math.PI),
          i % 3 ? 0xff8eba : cream,
        );
      }
      for (let i = 0; i < 64; i++) {
        const q = flash[i];
        if (q.life <= 0) continue;
        q.life = clamp(q.life - dt * 1.38);
        q.vy -= dt * 1.43;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        dot(q.x, q.y, q.z, 0.008 * q.life, q.c);
      }
      dust.instanceMatrix.needsUpdate = dust.instanceColor.needsUpdate = true;
    },
  };
}
