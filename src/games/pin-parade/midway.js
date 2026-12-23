import { PlaneGeometry, BoxGeometry, CylinderGeometry, TorusGeometry } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import {
  pi,
  TAU,
  paint,
  oval,
  hoop,
  star,
  gold,
  brass,
  cream,
  mint,
  petrol,
  teal,
  ink,
  ruby,
  red,
} from './workshop.js';
import { GATE, smooth } from './lane.js';

function maple() {
  return canvasTex(512, 2048, (g, w, h) => {
    let seed = 312;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let x = 0; x < w; x += 32)
      for (let y = -random() * 400; y < h; ) {
        const len = 295 + random() * 398;
        g.fillStyle = 'hsl(' + (30 + random() * 6) + ' 83% ' + (61 + random() * 16) + '%)';
        g.fillRect(x, y, 32, len + 1);
        g.fillStyle = '#803e2575';
        g.fillRect(x, y, 1, len);
        g.fillRect(x, y, 32, 1);
        g.fillStyle = '#fff5b588';
        g.fillRect(x + 1, y, 1, len);
        for (let k = 0; k < 46; k++) {
          const u = x + random() * 30 + 1,
            v = y + random() * len;
          g.beginPath();
          g.moveTo(u, v);
          g.bezierCurveTo(u + random() * 3, v + 52, u - 2, v + 93, u, v + random() * 240);
          g.strokeStyle = k % 2 ? '#80381020' : '#fffdd637';
          g.lineWidth = random() * 1.6;
          g.stroke();
        }
        y += len;
      }
    for (const x of [13, 499]) {
      g.fillStyle = '#5b2418';
      g.fillRect(x - 3, 0, 6, h);
      g.fillStyle = '#fff097';
      g.fillRect(x - 1, 0, 2, h);
    }
    for (let i = -3; i <= 3; i++) {
      const x = 256 + i * 60,
        y = h - 392 - Math.abs(i) * 35;
      g.fillStyle = '#693929';
      g.beginPath();
      g.moveTo(x, y - 38);
      g.lineTo(x - 11, y + 8);
      g.lineTo(x + 11, y + 8);
      g.fill();
      for (const a of [h - 66, h - 1390]) {
        g.beginPath();
        g.arc(x, a, 5, 0, TAU);
        g.fill();
      }
    }
  });
}

function lettering() {
  return canvasTex(1024, 192, (g, w, h) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = '1000 133px Georgia, serif';
    g.translate(w / 2, h * 0.54);
    g.scale(0.93, 1.06);
    for (const [color, y, width] of [
      ['#64102f', 10, 17],
      ['#9c2931', 4, 12],
      ['#ffe195', 0, 6],
    ]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.strokeText('PIN PARADE', 0, y);
    }
    const fill = g.createLinearGradient(0, -50, 0, 48);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(0.5, '#fffada');
    fill.addColorStop(0.52, '#ffd96a');
    fill.addColorStop(1, '#ffa921');
    g.fillStyle = fill;
    g.fillText('PIN PARADE', 0, 0);
  });
}

function counter(art, x, y) {
  const map = canvasTex(128, 1280, (g, w, h) => {
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = 'bold 108px monospace';
    for (let i = 0; i < 10; i++) {
      const a = i * 128;
      g.fillStyle = '#231a31';
      g.fillRect(0, a, w, 128);
      g.fillStyle = '#fff1c5';
      g.fillText(String(i), 64, a + 69);
      g.fillStyle = '#140d2188';
      g.fillRect(0, a + 64, w, 3);
    }
  });
  const wheels = [];
  for (let i = 0; i < 5; i++) {
    const g = new CylinderGeometry(0.048, 0.048, 0.029, 40, 1, true, 0, TAU);
    g.rotateZ(-pi / 2);
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getY(j), 1 - uv.getX(j));
    const wheel = art.mesh(g, 'DECAL', false, map);
    wheel.position.set(x + (2 - i) * 0.031, y, 0.011);
    wheels.push(wheel);
  }
  let shown = 0;
  return (score, dt) => {
    shown = score === 0 ? 0 : Math.min(score, shown + dt * Math.max(35, (score - shown) * 8));
    for (let i = 0; i < 5; i++) {
      const d = shown / 10 ** i,
        value = Math.floor(d) + smooth(((d % 1) - 0.79) / 0.21);
      wheels[i].rotation.x = (-(value + 0.5) * TAU) / 10;
    }
  };
}

function gears() {
  const g = paint();
  g.drum(brass, 0, 0, 0, 0.84, 0.22, 0.84, pi / 2);
  g.ring(gold, 0, 0, 0.115, 0.71, 0.085);
  g.drum(petrol, 0, 0, 0.125, 0.57, 0.055, 0.57, pi / 2);
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    g.box(gold, 0.9 * Math.cos(a), 0.9 * Math.sin(a), 0, 0.23, 0.21, 0.155, 0, 0, a);
    if (i % 2 === 0) g.box(brass, 0.34 * Math.cos(a), 0.34 * Math.sin(a), 0.18, 0.53, 0.095, 0.07, 0, 0, a);
  }
  g.drum(cream, 0, 0, 0.174, 0.2, 0.11, 0.2, pi / 2);
  return g.bake();
}

function cup(g, x, y, z) {
  g.round(ruby, x, y + 0.013, z, 0.116, 0.032, 0.093, 0.009);
  g.box(gold, x, y + 0.013, z + 0.048, 0.055, 0.019, 0.004);
  g.drum(gold, x, y + 0.044, z, 0.038, 0.039, 0.012);
  for (const d of [-1, 1]) g.ring(gold, x + d * 0.047, y + 0.108, z, 0.025, 0.006);
  g.add(new CylinderGeometry(0.054, 0.018, 0.073, 20), gold, x, y + 0.102, z);
  g.ring(cream, x, y + 0.14, z, 0.054, 0.005, pi / 2);
  g.add(star().scale(0.015, 0.015, 1), ruby, x, y + 0.114, z + 0.047);
}

function arch(g, z, r, base, depth) {
  for (let i = 0; i < 23; i++) {
    const a = ((i + 0.5) * pi) / 23;
    g.box(
      i % 2 ? red : cream,
      (r + 0.054) * Math.cos(a),
      base + (r + 0.054) * Math.sin(a) * 0.52,
      z,
      0.111,
      (r + 0.06) * 0.15,
      depth,
      0,
      0,
      a,
    );
  }
  for (const radius of [r, r + 0.11])
    g.add(new TorusGeometry(radius, 0.014, 6, 36, pi).scale(1, 0.52, 1), gold, 0, base, z + depth / 2);
  for (const d of [-1, 1]) {
    g.box(ruby, d * (r + 0.055), base / 2 - 0.1, z, 0.109, base + 0.2, depth);
    g.box(gold, d * r, base / 2 - 0.1, z + depth / 2, 0.015, base + 0.2, 0.012);
  }
}

export function midway(art, fit) {
  const shell = paint(),
    machine = paint(),
    facade = paint();
  const { width, height, front, top, floor } = fit;
  const cy = top - height / 2,
    w = width / 2,
    signY = top + 0.005;
  const z0 = -2.18,
    zc = (front + z0) * 0.5,
    length = front - z0;
  const deck = art.mesh(new PlaneGeometry(0.54, length), 'BOARD', false, maple());
  deck.rotation.x = -pi / 2;
  deck.position.z = zc;
  shell.round(petrol, 0, -0.057, zc, 0.602, 0.109, length + 0.016, 0.021);
  shell.round(red, 0, -0.043, front, 0.598, 0.078, 0.035, 0.011);
  shell.box(gold, 0, -0.017, front + 0.018, 0.565, 0.005, 0.005);
  for (let j = -3; j <= 3; j++) shell.add(star().scale(0.018, 0.018, 1), cream, j * 0.073, -0.049, front + 0.019);
  for (const side of [-1, 1]) {
    shell.box(gold, side * 0.28, 0.006, zc, 0.019, 0.025, length);
    shell.box(ruby, side * 0.293, -0.013, zc, 0.009, 0.045, length);
    const x = side * 0.363;
    // The marble travels on the pair of polished rods right into its cup.
    const run = front - 0.059 + 1.93;
    shell.round(teal, x, -0.041, zc, 0.144, 0.117, length, 0.029);
    shell.box(gold, x + side * 0.071, -0.035, zc, 0.006, 0.009, length - 0.048);
    for (const dir of [-1, 1]) {
      shell.drum(cream, x + dir * 0.039, 0.066, front - 0.059 - run / 2, 0.009, run, 0.009, pi / 2 + 0.09 / run);
      shell.drum(petrol, x + dir * 0.056, 0.074, front - 0.059 - run / 2, 0.01, run, 0.01, pi / 2 + 0.09 / run);
    }
    for (let i = 1; i <= 8; i++) {
      const z = front - 0.059 - (i * run) / 9;
      shell.box(petrol, x, 0.02 + i * 0.01, z, 0.125, 0.026, 0.037);
    }
    shell.drum(ruby, x, 0.001, front - 0.059, 0.078, 0.043);
    shell.ring(gold, x, 0.025, front - 0.059, 0.069, 0.008, pi / 2);
    shell.ring(cream, x, 0.033, front - 0.059, 0.058, 0.004, pi / 2);
    shell.bead(teal, x, -0.045, front - 0.017, 0.072, 0.052, 0.056);
    shell.bead(gold, x, -0.033, front + 0.03, 0.016, 0.016, 0.009);
    // Little painted doors on the room side, at floor level.
    const dx = side * 0.44;
    shell.round(teal, dx, floor + 0.107, 0.019, 0.187, 0.23, 0.042, 0.02);
    shell.round(gold, dx, floor + 0.099, 0.039, 0.153, 0.207, 0.023, 0.011);
    shell.round(ink, dx, floor + 0.094, 0.052, 0.13, 0.193, 0.01, 0.004);
    shell.add(star().scale(0.013, 0.013, 1), gold, dx, floor + 0.207, 0.057);
  }
  art.mesh(shell.bake());

  // Factory, bandstand, stacked boilers and brass pipework at real depth.
  machine.box(0x263250, 0, 0.3, -4.28, 24, 18, 0.1);
  machine.box(0x3c2035, 0, -0.18, -2.5, 21, 0.12, 11);
  machine.box(0x481932, 0, 2.45, -2.5, 24, 0.1, 7);
  for (const side of [-1, 1]) {
    machine.box(0x19324c, side * 3, 0.8, -2.8, 0.1, 8, 7);
    for (let i = 0; i < 8; i++) {
      const x = side * (0.64 + (i % 4) * 0.44),
        z = -0.45 - i * 0.45;
      machine.drum(i % 2 ? petrol : teal, x, 0.25, z, 0.17, 1.34);
      machine.bead(mint, x, 0.91, z, 0.17, 0.11, 0.17);
      for (const y of [0.08, 0.71, 0.91]) machine.drum(brass, x, y, z, 0.18, 0.033);
      for (let j = 0; j < 4; j++)
        machine.box(i % 2 ? gold : cream, x + (j - 1.5) * 0.051, 0.57, z + 0.173, 0.029, 0.101, 0.012);
      machine.drum(gold, x, 1.3, z, 0.046, 0.66);
      machine.drum(ruby, x, 1.64, z, 0.072, 0.078);
    }
    for (let j = 0; j < 4; j++) {
      const x = side * (0.46 + 0.043 * j);
      machine.drum(j % 2 ? gold : brass, x, 0.19, -0.43, 0.017, 0.77);
      machine.drum(cream, x, 0.31, -0.43, 0.02, 0.038);
    }
    machine.round(teal, side * 0.527, 0.024, -0.319, 0.18, 0.242, 0.28, 0.02);
    machine.box(gold, side * 0.527, 0.14, -0.319, 0.185, 0.021, 0.276);
    cup(machine, side * 0.527, 0.15, -0.32);
    for (let i = 0; i < 3; i++) {
      const z = -0.61 - i * 0.58;
      machine.round(petrol, side * 0.374, -0.044, z, 0.16, 0.15, 0.14, 0.024);
      machine.ring(gold, side * 0.363, 0.088 + 0.034 * i, z + 0.073, 0.08, 0.008);
      if (i === 2) machine.drum(ink, side * 0.363, 0.156, z + 0.075, 0.068, 0.013, 0.068, pi / 2);
    }
  }
  arch(machine, -0.91, 0.64, 0.33, 0.15);
  arch(machine, GATE - 0.15, 0.465, 0.235, 0.13);
  arch(machine, -2.64, 0.57, 0.42, 0.21);
  machine.box(ink, 0, 0.29, -2.92, 1.25, 0.93, 0.15);
  machine.box(petrol, 0, -0.057, -2.48, 0.58, 0.1, 0.63);
  for (let i = 0; i < 7; i++)
    machine.drum(i % 2 ? teal : mint, 0, -0.032, -2.21 - i * 0.086, 0.039, 0.53, 0.039, 0, 0, pi / 2);
  for (let i = -3; i <= 3; i++) {
    machine.box(i % 2 ? teal : 0x157780, i * 0.14, 0.29, -2.82, 0.124, 0.89, 0.072);
    machine.box(cream, i * 0.14, 0.27, -2.773, 0.017, 0.38, 0.017);
  }
  art.mesh(machine.bake(), 'PAINT', true);

  // The dimensional marquee and drum counter stay on the glass.
  for (const side of [-1, 1]) {
    facade.round(ruby, side * (w - 0.028), cy, 0.008, 0.056, height, 0.044, 0.017);
    facade.box(gold, side * (w - 0.052), cy, 0.025, 0.007, height - 0.032, 0.01);
    facade.box(cream, side * (w - 0.01), cy, 0.029, 0.004, height - 0.035, 0.007);
    for (let i = 0; i < 5; i++) {
      const x = side * (0.312 + (i * (w - 0.33)) / 4);
      facade.box(i % 2 ? cream : red, x, signY, 0.011, (w - 0.33) / 4 + 0.001, 0.075, 0.052);
      facade.bead(i % 2 ? cream : red, x, signY - 0.035, 0.011, (w - 0.33) / 8, 0.018, 0.026);
    }
  }
  facade.round(red, 0, top - height + 0.024, 0.008, width, 0.048, 0.043, 0.016);
  facade.round(ruby, 0, top - 0.023, 0.008, width, 0.046, 0.046, 0.014);
  facade.box(gold, 0, top - 0.008, 0.035, width - 0.044, 0.006, 0.01);
  facade.round(gold, 0, signY, 0.033, 0.584, 0.118, 0.045, 0.022);
  facade.round(ruby, 0, signY, 0.054, 0.573, 0.108, 0.038, 0.016);
  facade.round(red, 0, signY + 0.003, 0.067, 0.554, 0.094, 0.021, 0.01);
  for (const d of [-1, 1]) facade.add(star().scale(0.021, 0.021, 1), cream, d * 0.255, signY, 0.08);
  const sign = art.mesh(new PlaneGeometry(0.46, 0.087), 'DECAL', false, lettering());
  sign.position.set(-fit.x / fit.scale, signY, 0.081);
  const panelX = -0.362,
    panelY = signY - 0.116;
  facade.round(gold, panelX, panelY, 0.002, 0.19, 0.09, 0.05, 0.016);
  facade.round(petrol, panelX, panelY, 0.023, 0.178, 0.08, 0.028, 0.009);
  for (const d of [-1, 1]) facade.box(teal, panelX, panelY + d * 0.029, 0.053, 0.169, 0.027, 0.021);
  const count = counter(art, panelX - fit.x / fit.scale, panelY);
  facade.round(gold, -panelX, panelY, 0.022, 0.181, 0.083, 0.039, 0.015);
  facade.round(petrol, -panelX, panelY, 0.042, 0.17, 0.072, 0.022, 0.009);
  art.mesh(facade.bake()).position.x = -fit.x / fit.scale;

  const gear = art.batch(gears(), 16, 'PAINT', true),
    lamp = art.batch(oval(6), 160, 'LIT');
  const lightStar = art.batch(star(), 4, 'LIT'),
    dash = art.batch(new BoxGeometry(), 32, 'LIT');
  const curtain = art.batch(new CylinderGeometry(1, 1, 1, 10), 22, 'PAINT', true);
  const spindle = art.batch(hoop(0.068, 0.007, 16), 8, 'PAINT', true);
  let flash = 0;
  return {
    pulse() {
      flash = 1;
    },
    draw(s, t, dt) {
      flash = Math.max(0, flash - dt * 1.6);
      count(s.score, dt);
      const idle = s.phase === 'idle',
        boss = s.elapsed >= 35,
        left = 1 - s.elapsed / 45;
      const open = s.phase !== 'play' ? 1 : smooth((Math.abs(s.elapsed - 34.78) - 0.18) / 0.64);
      for (let i = 0; i < 3; i++) {
        const active =
          s.phase === 'count'
            ? s.count > i * 0.4
            : boss
              ? s.boss > i
              : idle
                ? Math.sin(5 * t - i) > -0.3
                : s.knocked > i * 10;
        const r = active ? 0.023 + 0.003 * Math.sin(8 * t + i) : 0.016;
        lightStar(
          active ? 0xffe668 : 0x406778,
          -fit.x / fit.scale - panelX + 0.052 * (i - 1),
          panelY,
          0.056,
          r,
          r,
          1,
          0,
          0,
          0.09 * Math.sin(4 * t + i),
        );
      }
      for (const side of [-1, 1]) {
        for (let j = 0; j < 11; j++) {
          const x = side * (0.017 + j * 0.031 + 0.349 * open);
          curtain(j % 2 ? ruby : red, x, 0.259, GATE - 0.046, 0.024, 0.54, 0.022);
          lamp(gold, x, 0.009, GATE - 0.021, 0.016);
        }
        for (let j = 0; j < 5; j++) {
          const size = j % 2 ? 0.11 : 0.135;
          gear(
            0xffffff,
            side * (0.526 + 0.105 * (j % 2)),
            0.339 + j * 0.021,
            -0.56 - j * 0.48,
            size,
            size,
            size,
            0,
            0,
            side * (j % 2 ? 1 : -1) * t * 0.62,
          );
        }
        for (let i = 0; i < 3; i++)
          spindle(i % 2 ? red : mint, side * 0.363, 0.088 + 0.034 * i, -0.52 - i * 0.58, 1, 1, 1, 0, 0, t);
        for (let i = 0; i < 18; i++) {
          const bright = flash > 0.3 || i / 18 < left;
          lamp(
            bright ? (Math.sin(i * 0.78 - t * 4) > 0 ? 0xfff8bf : 0xffcb50) : 0x682739,
            side * (w - 0.029) - fit.x / fit.scale,
            top - 0.052 - ((height - 0.115) * i) / 17,
            0.034,
            0.011,
          );
        }
        for (let i = 0; i < 15; i++) {
          const z = front - 0.15 - i * 0.136;
          lamp(
            flash > 0.1 ? 0xffffff : i % 3 === Math.floor(t * 6) % 3 ? 0xfffdad : 0xfb9931,
            side * 0.28,
            0.022,
            z,
            0.008,
          );
        }
        for (let i = 0; i < 6; i++)
          for (const d of [-1, 1]) {
            const z = front - 0.255 - i * 0.28;
            dash(
              (i + Math.floor(t * 5)) % 3 === 0 ? 0xfff5a9 : 0xd86e29,
              side * 0.236 + d * 0.009,
              0.001,
              z,
              0.008,
              0.001,
              0.031,
              0,
              -d * 0.81,
            );
          }
      }
      gear(0xffffff, 0, 0.222, -2.58, 0.187, 0.187, 0.187, 0, 0, -t * 0.78);
      for (let j = 0; j < 23; j++) {
        const a = ((j + 0.5) * pi) / 23;
        lamp(
          j % 3 === Math.floor(t * 6) % 3 ? 0xffffdb : 0xffbf53,
          0.515 * Math.cos(a),
          0.235 + 0.515 * 0.52 * Math.sin(a),
          GATE - 0.075,
          0.019,
        );
      }
    },
  };
}
