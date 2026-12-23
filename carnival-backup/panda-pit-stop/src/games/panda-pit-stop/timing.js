import { Group } from '@iwsdk/core';
import { ink, ivory, gold, brass, steel, scarlet, jade, PI, TAU, pool, lacquer } from './paint.js';
import { checks } from './valley.js';
import { ROUND, team } from './race.js';

// The timer and service odometer live on the pit building. The three pennants
// climb with championship distance and settle in finishing order.
function bridge(batch, root, mat) {
  const b = batch();
  b.gloss = 0.44;
  b.box(ink, 0, 0.315, -0.083, 0.417, 0.109, 0.069);
  b.box(gold, 0, 0.369, -0.083, 0.397, 0.012, 0.074);
  b.box(gold, 0, 0.261, -0.083, 0.393, 0.012, 0.074);
  for (const s of [-1, 1]) {
    b.box(steel, s * 0.179, 0.254, -0.092, 0.017, 0.073, 0.042);
    b.disc(gold, s * 0.151, 0.316, -0.055, 0.071, 0.048, 30);
    b.disc(ink, s * 0.151, 0.316, -0.029, 0.063, 0.009, 30);
    b.ring(brass, s * 0.151, 0.316, -0.023, 0.059, 0.003, 27);
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      b.disc(steel, s * 0.151 + 0.066 * Math.sin(a), 0.316 + 0.066 * Math.cos(a), -0.029, 0.0025, 0.003, 6);
    }
  }
  for (let i = 0; i < 30; i++) {
    const a = (i * TAU) / 30;
    b.box(
      i >= 24 ? scarlet : ivory,
      -0.151 + 0.049 * Math.sin(a),
      0.316 + 0.049 * Math.cos(a),
      -0.022,
      0.003,
      i % 5 ? 0.007 : 0.013,
      0.004,
      0,
      0,
      -a,
    );
  }
  b.disc(brass, -0.151, 0.316, -0.01, 0.009, 0.008);
  for (let j = -1; j <= 1; j++) {
    const x = 0.052 * j;
    b.disc(steel, x, 0.324, -0.049, 0.025, 0.023);
    b.disc(ink, x, 0.324, -0.036, 0.022, 0.008);
    b.cyl(gold, x, 0.419, -0.101, 0.003, 0.112, 7);
    b.oval(brass, x, 0.478, -0.101, 0.006, 0.006, 0.006, 8);
  }
  b.mesh(root, mat);
  const needle = batch();
  needle.rod(0xff572d, [0, -0.012, 0], [0, 0.046, 0], 0.0033);
  const hand = needle.mesh(root, mat);
  hand.position.set(-0.151, 0.316, -0.016);
  return hand;
}
const glyphs = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
function odometer(batch, root, mat) {
  const b = batch();
  b.gloss = -1.22;
  b.box(ivory, 0, 0, 0, 0.021, 0.0046, 0.002);
  const bars = pool(root, b.geometry(), mat, 14);
  const segments = [
    [0, 2, 0],
    [1, 1, 1],
    [1, -1, 1],
    [0, -2, 0],
    [-1, -1, 1],
    [-1, 1, 1],
    [0, 0, 0],
  ];
  let previous = -1;
  return (count) => {
    if (count === previous) return;
    previous = count;
    bars.clear();
    for (let j = 0; j < 2; j++) {
      const glyph = glyphs[(j ? count : Math.floor(count / 10)) % 10];
      for (let k = 0; k < glyph.length; k++) {
        const [x, y, rot] = segments[glyph.charCodeAt(k) - 97];
        bars.put(0.151 + (j - 0.5) * 0.038 + x * 0.012, 0.316 + y * 0.012, -0.021, 0, 0, (rot * PI) / 2);
      }
    }
    bars.flush();
  };
}
function official(batch, root, mat, common, sign) {
  const group = new Group();
  root.add(group);
  // Keep both waving arms on the infield side, clear of passing drivers.
  group.position.set(-0.172 * sign, 0.035, 0.034);
  const base = batch();
  base.cyl(ink, -0.172 * sign, 0.003, 0.034, 0.045, 0.05, 18);
  base.cyl(gold, -0.172 * sign, 0.03, 0.034, 0.045, 0.009, 18);
  base.mesh(root, mat);
  const b = batch();
  b.oval(ink, 0, 0.009, 0, 0.036, 0.016, 0.027);
  b.oval(ivory, 0, 0.046, 0, 0.035, 0.045, 0.03);
  b.oval(ink, 0, 0.046, 0, 0.036, 0.015, 0.032);
  b.oval(ivory, 0, 0.102, 0, 0.052, 0.043, 0.041, 14);
  for (const s of [-1, 1]) {
    b.oval(ink, 0.044 * s, 0.125, 0, 0.018, 0.018, 0.018, 9);
    b.oval(ink, 0.021 * s, 0.101, 0.035, 0.015, 0.018, 0.009, 10, 0, 0, s * 0.32);
    b.oval(0xffffff, 0.019 * s, 0.106, 0.044, 0.004, 0.004, 0.002, 7);
  }
  b.oval(ink, 0, 0.091, 0.042, 0.006, 0.004, 0.003, 7);
  b.oval(scarlet, 0, 0.133, 0, 0.052, 0.022, 0.047, 12);
  b.oval(ink, 0, 0.128, 0.028, 0.046, 0.005, 0.035, 12);
  b.disc(brass, 0, 0.141, 0.044, 0.008, 0.003, 8);
  b.rod(ink, [-sign * 0.021, 0.057, 0], [-sign * 0.041, 0.029, 0.028], 0.012);
  b.mesh(group, mat);
  const arm = new Group();
  group.add(arm);
  arm.position.set(0.028 * sign, 0.056, 0);
  arm.scale.setScalar(0.67);
  const flag = batch();
  flag.rod(ink, [0, 0, 0], [0.041 * sign, 0, 0.029], 0.014);
  flag.oval(ink, 0.042 * sign, 0, 0.029, 0.018, 0.019, 0.018, 10);
  flag.tag = 1;
  flag.rod(gold, [0.044 * sign, -0.024, 0.027], [0.044 * sign, 0.145, 0.027], 0.004);
  if (sign < 0) checks(flag, -0.044, 0.076, 0.027, -0.125, 0.069);
  else {
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 9; i++) {
        const x = 0.044 + i * 0.014,
          y = 0.076 + j * 0.014;
        const cross = (i === 4 && j >= 1 && j <= 3) || (j === 2 && i >= 3 && i <= 5);
        flag.face(
          cross ? ivory : scarlet,
          [x, y, 0.027],
          [x + 0.014, y, 0.027],
          [x + 0.014, y + 0.014, 0.027],
          [x, y + 0.014, 0.027],
        );
      }
  }
  // Stow the flags at prize time while the marshals keep waving.
  const raised = { value: 1 };
  flag.mesh(
    arm,
    lacquer(
      common,
      false,
      { raised },
      `
    if(tag==1.){
      p.z+=.013*sin(60.*p.x+clock*10.)*smoothstep(.05,.15,abs(p.x));
      p*=raised;
    }`,
    ),
  );
  return (r, t) => {
    const celebrate = r.phase === 'parade' || r.phase === 'prize',
      wave = celebrate || r.phase === 'ready';
    arm.rotation.z = sign * (wave ? 0.37 * Math.sin(t * 8) : -0.16 + 0.12 * Math.cos(t * 4));
    group.position.y = 0.036 + Math.abs(Math.sin(t * (wave ? 9 : 4))) * (wave ? 0.029 : 0.005);
    raised.value = r.phase === 'prize' ? 0 : 1;
    group.rotation.y = sign * 0.09 + 0.1 * Math.sin(4 * t);
  };
}
export function timing(batch, root, mat, common) {
  const hand = bridge(batch, root, mat),
    count = odometer(batch, root, mat);
  const marshals = [official(batch, root, mat, common, -1), official(batch, root, mat, common, 1)];
  const bulbs = batch();
  bulbs.gloss = 0.64;
  bulbs.oval(0xffffff, 0, 0, 0, 0.019, 0.019, 0.011, 12);
  bulbs.gloss = -1.26;
  bulbs.oval(0xffffff, 0, 0, 0.006, 0.0165, 0.0165, 0.006, 10);
  bulbs.tag = 1;
  bulbs.oval(ivory, -0.006, 0.007, 0.011, 0.005, 0.0025, 0.001, 8, 0, 0, 0.46);
  const lamps = pool(root, bulbs.geometry(), mat, 10);
  const flag = batch();
  flag.face(0xffffff, [0, 0, 0], [0.046, 0.01, 0], [0, 0.027, 0]);
  const flags = pool(root, flag.geometry(), mat, 3);
  const colors = [team, 0x1b97ff, 0xffbc23],
    signals = [0xff192b, 0xffad12, 0x19ff81];
  const finish = batch();
  finish.rod(brass, [0, -0.16, 0], [0, 0.077, 0], 0.006);
  checks(finish, 0, -0.064, 0, 0.273, 0.141, 10, 5);
  const checkered = finish.mesh(
    root,
    lacquer(common, false, {}, 'p.z+=.026*sin(31.*p.x-clock*11.)*smoothstep(.0,.13,p.x);'),
  );
  checkered.position.set(-0.146, 0.294, 0.121);
  const trophy = batch();
  trophy.gloss = 0.74;
  trophy.cyl(ink, 0, 0, 0, 0.047, 0.02, 16);
  trophy.cyl(brass, 0, 0.013, 0, 0.034, 0.008, 16);
  trophy.cyl(gold, 0, 0.038, 0, 0.016, 0.05, 10, 0, 0, 0, 0.6);
  trophy.cyl(gold, 0, 0.078, 0, 0.021, 0.063, 18, 0, 0, 0, 2.3);
  trophy.ring(brass, 0, 0.11, 0, 0.05, 0.004, 22, PI / 2);
  trophy.cyl(0x884327, 0, 0.111, 0, 0.044, 0.002, 18);
  for (const sign of [-1, 1]) trophy.ring(brass, 0.044 * sign, 0.082, 0, 0.023, 0.004);
  trophy.disc(brass, 0, 0.08, 0.036, 0.014, 0.006, 14);
  trophy.disc(scarlet, 0, 0.08, 0.041, 0.011, 0.004, 12);
  trophy.rod(ivory, [0, 0.074, 0.044], [0, 0.086, 0.044], 0.002);
  trophy.rod(ivory, [-0.005, 0.086, 0.044], [0, 0.086, 0.044], 0.002);
  const cup = trophy.mesh(root, mat);
  cup.position.set(0, 0.124, 0.055);
  const balcony = batch();
  balcony.box(ink, 0, 0.103, 0.039, 0.16, 0.018, 0.144);
  balcony.box(gold, 0, 0.113, 0.039, 0.162, 0.004, 0.147);
  for (const s of [-1, 1]) {
    balcony.rod(steel, [s * 0.056, 0.025, -0.009], [s * 0.056, 0.094, 0.082], 0.01);
    balcony.disc(brass, s * 0.066, 0.103, 0.112, 0.005, 0.003, 8);
  }
  const pedestal = balcony.mesh(root, mat);
  return (r, t) => {
    const done = r.phase === 'parade' || r.phase === 'prize';
    checkered.visible = r.phase === 'parade';
    pedestal.visible = cup.visible = r.phase === 'prize' && r.rank === 1;
    cup.rotation.y = 0.22 * Math.sin(t * 2);
    cup.scale.setScalar(Math.min(1, r.age * 3.4));
    checkered.rotation.z = 0.46 * Math.sin(7 * t);
    hand.rotation.z = -TAU * (1 - r.time / ROUND);
    count(r.count);
    lamps.clear();
    flags.clear();
    const signal = r.phase === 'ready' || r.phase === 'out' || done ? 2 : r.phase === 'work' ? 1 : 0;
    for (let i = 0; i < 3; i++) {
      const k = signal === i;
      lamps.put((i - 1) * 0.052, 0.324, -0.027, 0, 0, 0, k ? 1 : 0.84, k ? signals[i] : 0x231f29);
      let rank = 0;
      for (let j = 0; j < 3; j++) if (r.rivals[j] > r.rivals[i]) rank++;
      const rise = done ? 0.072 - 0.029 * rank : Math.min(0.07, r.rivals[i] * 0.012);
      flags.put(
        (i - 1) * 0.052,
        0.381 + rise,
        -0.1,
        0,
        0.29 * Math.sin(t * 6 + i),
        0,
        done && !rank ? 1.35 : 1,
        colors[i],
      );
    }
    for (let j = 0; j < 5; j++)
      lamps.put(
        (j - 2) * 0.024,
        0.284,
        -0.042,
        0,
        0,
        0,
        0.32,
        r.rush && !done && Math.sin(12 * t + j) > 0.1 ? 0xff4433 : r.streak > j ? 0xffcd53 : 0x3e4650,
      );
    lamps.flush();
    flags.flush();
    for (const move of marshals) move(r, t);
  };
}
