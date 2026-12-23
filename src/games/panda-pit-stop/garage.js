import { Color, Vector4 } from '@iwsdk/core';
import {
  ink,
  steel,
  rubber,
  ivory,
  gold,
  brass,
  chrome,
  scarlet,
  jade,
  PI,
  TAU,
  half,
  lacquer,
  pool,
} from './paint.js';
import { feed, smooth, rear, R, lift, LIFT, HUB, PAD } from './race.js';

function gun(batch, parent, common, color, scale) {
  const b = batch();
  b.gloss = 0.64;
  b.disc(steel, 0, 0, 0.07, 0.031, 0.069);
  b.disc(color, 0, 0, 0.119, 0.039, 0.076, 20);
  b.oval(color, 0, 0, 0.151, 0.039, 0.039, 0.029, 16);
  b.disc(ink, 0, 0, 0.167, 0.03, 0.014);
  b.disc(brass, 0, 0, 0.176, 0.026, 0.008);
  b.disc(ink, 0, 0, 0.181, 0.022, 0.004);
  for (let i = -4; i <= 4; i++) {
    const a = (i * PI) / 6;
    b.box(i === 4 ? scarlet : ivory, 0.017 * Math.sin(a), 0.017 * Math.cos(a), 0.184, 0.002, 0.005, 0.002, 0, 0, -a);
  }
  b.disc(chrome, 0, 0, 0.089, 0.04, 0.011);
  b.disc(gold, 0, 0, 0.102, 0.04, 0.006);
  b.disc(ink, 0, 0, 0.05, 0.033, 0.021);
  for (let i = 0; i < 8; i++) {
    const a = i * PI * 0.25;
    b.box(steel, 0.032 * Math.sin(a), 0.032 * Math.cos(a), 0.056, 0.009, 0.006, 0.028, 0, 0, -a);
  }
  for (let s = -1; s <= 1; s += 2) {
    b.cyl(brass, 0.039 * s, 0, 0.129, 0.014, 0.004, 12, 0, 0, half);
    b.cyl(ink, 0.042 * s, 0, 0.129, 0.01, 0.003, 6, 0, 0, half);
    b.rod(ivory, [s * 0.025, 0.03, 0.109], [s * 0.024, 0.03, 0.151], 0.003);
  }
  b.cyl(color, 0, -0.06, 0.139, 0.021, 0.103, 12, -0.13);
  b.gloss = 0.11;
  for (let i = 0; i < 6; i++) b.cyl(rubber, 0, -0.059 - 0.008 * i, 0.14 + i * 0.001, 0.022, 0.006, 12, -0.13);
  b.cyl(ink, 0, -0.11, 0.146, 0.025, 0.011);
  b.cyl(gold, 0, -0.12, 0.147, 0.01, 0.014, 6);
  b.cyl(chrome, 0, -0.13, 0.147, 0.006, 0.01, 8);
  b.tag = 1;
  b.gloss = 0.81;
  b.disc(chrome, 0, 0, 0.025, 0.022, 0.047, 12);
  b.disc(ink, 0, 0, 0.001, 0.015, 0.004, 6);
  b.disc(gold, 0, 0, 0.012, 0.023, 0.006, 12);
  for (let i = 0; i < 3; i++) b.box(ink, 0, 0, 0.028, 0.005, 0.045, 0.012, 0, 0, (PI * i) / 3);
  b.tag = 2;
  b.box(scarlet, 0, 0.008, 0.187, 0.0025, 0.026, 0.002);
  b.disc(brass, 0, 0, 0.188, 0.004, 0.003, 8);
  b.tag = 3;
  b.oval(gold, 0, -0.044, 0.109, 0.012, 0.019, 0.009, 10, 0.26);
  b.tag = 4;
  b.gloss = -1.65;
  b.ring(0xffffff, 0, 0, 0.046, 0.033, 0.002);
  b.ring(0xffffff, 0, 0, 0.174, 0.028, 0.0018, 22);
  b.oval(0xffffff, 0, -0.013, 0.184, 0.005, 0.0026, 0.001, 8);
  const tint = { value: new Color() };
  // Socket, trigger, needle and contact light share one draw per hand.
  const mechanism = { value: new Vector4() };
  const root = b.mesh(
    parent,
    lacquer(
      common,
      false,
      { paint: tint, mechanism },
      `
    if(tag==1. || tag==2.) {
      float a=tag==1. ? mechanism.x : mechanism.y;
      mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
      p.xy=spin*p.xy; n.xy=spin*n.xy;
      if(tag==1.) p.z+=mechanism.z;
    } else if(tag==3.) p.z+=mechanism.w;
    else if(tag==4.) albedo=paint;`,
    ),
  );
  root.scale.setScalar(1 / scale);
  let seat = 0,
    pressure = 0.8,
    trigger = 0,
    axle = 0,
    socketDepth = 0;
  return (r, h, i, dt, t, pit) => {
    root.visible = h.tracked && r.phase !== 'prize' && r.phase !== 'parade';
    if (!root.visible) {
      seat = trigger = h.kick = 0;
      pressure = 0.8;
      return;
    }
    const lock = h.target >= 0 && r.phase === 'work',
      wheel = lock ? r.wheels[h.target] : null;
    const active = wheel?.owner === i;
    const seated = lock && (wheel.owner < 0 || active);
    const swapping = wheel?.stage === 'swap';
    h.kick *= Math.exp(-dt * 21);
    const rotation = wheel?.stage === 'loose' ? -1 : 1;
    h.spin = (h.spin + dt * (active ? rotation * 94 : h.select ? 8 : 0)) % TAU;
    const recoil = h.kick + (active ? 0.003 * Math.sin(t * 167) : 0);
    // Ease the final centimetres into alignment. Exit quickly on withdrawal
    // and never carry a displacement across to a different axle.
    if (seated) {
      if (axle !== h.target) seat = 0;
      axle = h.target;
      socketDepth = swapping
        ? 0.114 * Math.sin(PI * Math.pow(wheel.progress, 0.7))
        : 0.002 + 0.019 * (wheel.stage === 'worn' ? wheel.progress : 1 - wheel.progress);
    }
    seat += ((seated ? 1 : 0) - seat) * (1 - Math.exp(-dt * (seated ? 46 : 66)));
    const blend = smooth(seat);
    root.position.set(
      h.x + (rear(axle) - h.x) * blend,
      h.y + (R + lift(r) - h.y) * blend,
      h.z + (pit + HUB + socketDepth - h.z) * blend + recoil / scale,
    );
    root.rotation.set(h.dy * (1 - blend), -h.dx * (1 - blend), 0);
    pressure +=
      ((active ? -1.51 + 0.29 * Math.sin(57 * t) : seated ? -0.61 : 0.8) - pressure) * (1 - Math.exp(-dt * 28));
    trigger += ((h.select || active ? 0.011 : 0) - trigger) * (1 - Math.exp(-dt * 45));
    mechanism.value.set(h.spin, pressure, active ? 0.002 + 0.002 * Math.cos(156 * t) : 0, trigger);
    tint.value.set(
      r.wheels[axle].flash && (seated || h.kick > 0.0001)
        ? jade
        : active
          ? rotation === 1
            ? 0xff9812
            : 0x22cdff
          : swapping
            ? 0xffdc69
            : lock
              ? ivory
              : 0x286a83,
    );
  };
}
function pitFloor(batch, parent, mat, pit) {
  const b = batch();
  b.box(ink, 0, -0.046, pit + 0.127, 0.654, 0.079, 0.28);
  b.box(steel, 0, -0.057, pit + 0.258, 0.657, 0.056, 0.035);
  b.box(scarlet, 0, -0.039, pit + 0.27, 0.656, 0.023, 0.018);
  b.box(brass, 0, -0.021, pit + 0.271, 0.661, 0.006, 0.019);
  b.box(0x393e53, 0, -0.005, pit + 0.139, 0.59, 0.012, 0.247);
  b.box(0x253149, 0, -0.018, pit, 0.438, 0.027, 0.272);
  // Recessed pockets for the scissor jack and the replacement feed.
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      x = rear(i);
    b.box(ink, x, 0.001, pit + 0.123, 0.119, 0.003, 0.092);
    b.box(0x0e1628, s * 0.299, 0, pit + 0.222, 0.118, 0.005, 0.075);
    b.box(gold, s * 0.302, -0.012, pit + 0.259, 0.124, 0.024, 0.007);
    for (let j = 0; j < 6; j++)
      b.box(ink, s * (0.258 + j * 0.018), -0.012, pit + 0.264, 0.008, 0.023, 0.004, 0, 0, -0.46);
    for (let j = 0; j < 6; j++) {
      const x = s * (0.094 + j * 0.025);
      b.box(steel, x, 0.003, pit + 0.232, 0.02, 0.005, 0.052);
      b.box(ink, x, 0.006, pit + 0.232, 0.016, 0.003, 0.041);
      b.box(chrome, x, 0.005, pit + 0.209, 0.019, 0.002, 0.003);
      b.box(gold, x, 0.005, pit + 0.254, 0.019, 0.002, 0.003);
    }
    for (let j = 0; j < 4; j++) {
      b.box(steel, x + (j - 1.5) * 0.026, 0.003, pit + 0.167, 0.018, 0.002, 0.003);
      b.box(rubber, x + (j - 1.5) * 0.026, 0.002, pit + 0.185, 0.017, 0.003, 0.015);
    }
    b.box(steel, s * 0.299, 0.002, pit + 0.185, 0.119, 0.012, 0.007);
    b.box(steel, s * 0.299, 0.002, pit + 0.259, 0.119, 0.012, 0.007);
    for (let j = 0; j < 4; j++) b.disc(brass, s * (0.115 + j * 0.061), -0.052, pit + 0.28, 0.005, 0.005, 6);
    b.box(ivory, 0.208 * s, 0.002, pit, 0.008, 0.002, 0.216);
    b.box(ivory, 0.183 * s, 0.002, pit - 0.104, 0.049, 0.002, 0.008);
    b.box(gold, 0.213 * s, -0.021, pit + 0.165, 0.219, 0.027, 0.012);
  }
  b.cyl(ink, 0, -0.03, pit + PAD, 0.092, 0.071, 32);
  b.cyl(gold, 0, 0.004, pit + PAD, 0.082, 0.019, 32);
  for (let j = 0; j < 12; j++) {
    const angle = (TAU * j) / 12;
    b.cyl(steel, 0.077 * Math.sin(angle), 0.014, pit + PAD + 0.077 * Math.cos(angle), 0.0027, 0.003, 6);
  }
  b.cyl(ink, 0, 0.012, pit + PAD, 0.073, 0.017, 32);
  b.mesh(parent, mat);
}
function pushButton(batch, parent, mat, common, pit) {
  const color = { value: new Color() };
  const enamel = lacquer(common, false, { paint: color }, 'if(tag==1.) albedo=paint;');
  const b = batch();
  b.tag = 1;
  b.gloss = 0.55;
  b.cyl(0xffffff, 0, 0, 0, 0.066, 0.028, 32);
  b.oval(0xffffff, 0, 0.014, 0, 0.066, 0.019, 0.066, 24);
  b.gloss = -1.9;
  b.ring(0xffffff, 0, 0.007, 0, 0.067, 0.002, 28, half);
  const cap = b.mesh(parent, enamel);
  const arrows = batch();
  arrows.gloss = -1.6;
  for (let i = -1; i <= 1; i += 2)
    for (let j = -1; j <= 1; j += 2)
      arrows.rod(ivory, [0.005 + i * 0.021, 0.035, 0], [-0.015 + i * 0.021, 0.034, j * 0.021], 0.005);
  const go = arrows.mesh(cap, mat);
  const restart = batch(),
    path = [];
  restart.gloss = -1.45;
  for (let i = 0; i <= 14; i++) path.push([0.03 * Math.sin(i * 0.369), 0.035, -0.03 * Math.cos(i * 0.369)]);
  restart.path(ivory, path, 0.004);
  restart.face(ivory, [-0.035, 0.035, -0.015], [-0.01, 0.035, -0.035], [-0.009, 0.035, -0.007]);
  const reset = restart.mesh(cap, mat);
  return (r, t) => {
    const live = r.phase === 'ready' || r.phase === 'prize';
    const bounce = live ? Math.sin(r.age * 33) * Math.exp(-r.age * 9) : 0;
    color.value.set(live ? 0x00d968 : 0x184137);
    cap.position.set(
      0,
      (live ? 0.034 + 0.0025 * Math.cos(8 * t) + 0.012 * bounce : 0.013) - 0.011 * smooth(r.pressed / 0.09),
      pit + PAD,
    );
    go.visible = live && r.phase === 'ready';
    reset.visible = r.phase === 'prize';
  };
}
export function garage(batch, parent, mat, common, pit, scale, road) {
  pitFloor(batch, parent, road, pit);
  const button = pushButton(batch, parent, mat, common, pit);
  const tools = [gun(batch, parent, common, 0x0793b7, scale), gun(batch, parent, common, scarlet, scale)];
  const lamp = batch();
  lamp.gloss = -1.65;
  lamp.ring(0xffffff, 0, 0, 0, 0.036, 0.0047, 28);
  const halos = pool(parent, lamp.geometry(), mat, 4);
  const ticks = batch();
  ticks.gloss = -1.35;
  ticks.box(0xffffff, 0, 0, 0, 0.009, 0.009, 0.005);
  const progress = pool(parent, ticks.geometry(), mat, 36);
  const arms = batch();
  arms.gloss = 0.5;
  arms.box(steel, 0, -0.059, 0, 0.027, 0.126, 0.024);
  arms.box(gold, 0, -0.04, 0, 0.033, 0.079, 0.029);
  arms.disc(ink, 0, 0, 0, 0.03, 0.024, 14);
  arms.disc(chrome, 0, 0, 0.016, 0.011, 0.011, 8);
  for (let s = -1; s <= 1; s += 2) {
    arms.box(steel, s * 0.037, -0.042, 0.021, 0.015, 0.023, 0.075);
    arms.box(brass, s * 0.051, -0.027, 0.035, 0.01, 0.036, 0.017, 0, 0, -s * 0.47);
  }
  const loader = pool(parent, arms.geometry(), mat, 2);
  const jack = batch();
  jack.box(ink, 0, 0, 0, 0.232, 0.014, 0.145);
  for (const s of [-1, 1]) {
    jack.box(gold, s * 0.087, -0.026, 0, 0.024, 0.056, 0.13);
    jack.disc(steel, s * 0.087, -0.019, 0.068, 0.008, 0.01, 8);
  }
  const platform = jack.mesh(parent, mat);
  const hint = batch();
  hint.gloss = -1.22;
  for (let i = 0; i < 3; i++)
    for (let s = -1; s <= 1; s += 2) {
      hint.rod(brass, [-0.22 + i * 0.031, 0.006, 0], [-0.203 + i * 0.031, 0.006, s * 0.018], 0.004);
    }
  const arrows = hint.mesh(parent, mat);
  const stand = batch();
  stand.box(ink, 0, 0.016, 0, 0.449, 0.04, 0.09);
  stand.box(brass, 0, 0.036, 0, 0.45, 0.007, 0.091);
  // Velvet-lined bays and a knurled edge on the casting tray.
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.11;
    stand.box(0x165057, x, 0.039, 0, 0.105, 0.004, 0.085);
    stand.box(scarlet, x, 0.018, 0.045, 0.102, 0.024, 0.004);
    for (let s = -1; s <= 1; s += 2) stand.disc(brass, x + s * 0.042, 0.018, 0.048, 0.004, 0.003, 6);
    for (let k = -2; k <= 2; k++) stand.box(ivory, x + 0.013 * k, 0.018, 0.048, 0.007, 0.012, 0.002, 0, 0, -0.32);
  }
  const podium = stand.mesh(parent, mat);
  podium.position.set(0, 0, pit - 0.151);
  return (r, hands, t, dt, toy) => {
    arrows.visible = r.phase === 'prize' && toy.state === 'rest';
    arrows.position.set(0.014 * Math.sin(6 * t), 0, pit);
    button(r, t);
    podium.visible = r.phase === 'prize' && r.awards > 1;
    platform.position.set(0, -0.018 + (0.049 * lift(r)) / LIFT, pit);
    halos.clear();
    progress.clear();
    loader.clear();
    for (let i = 0; i < 2; i++) {
      const w = r.wheels[i],
        x = rear(i);
      tools[i](r, hands[i], i, dt, t, pit);
      if (r.phase === 'work' && w.stage === 'swap') {
        const k = feed(w.progress);
        loader.put(x, R + LIFT - 0.118 * k, pit + 0.066 + 0.108 * Math.sin(PI * k));
      }
      if (r.phase !== 'work' && r.phase !== 'ready') continue;
      if (w.stage === 'swap' || (w.stage === 'done' && !w.flash)) continue;
      const done = w.stage === 'done',
        engaged = w.owner >= 0,
        focus = hands[0].target === i || hands[1].target === i;
      const tint = done ? jade : engaged ? ivory : focus ? 0x64eeff : w.stage === 'worn' ? 0xff9825 : 0x20cfff;
      const y = R + lift(r);
      const k = done ? w.flash / 0.36 : 1 + 0.064 * Math.cos(t * 8);
      halos.put(x, y, pit + HUB - 0.002, 0, 0, 0, k, tint);
      if (!done)
        for (let j = 0; j < 16; j++) {
          const a = (TAU * j) / 16,
            lit = j / 16 < w.progress;
          progress.put(
            x + 0.046 * Math.sin(a),
            y + 0.046 * Math.cos(a),
            pit + HUB,
            0,
            0,
            -a,
            lit ? 1 : 0.56,
            lit ? jade : tint,
          );
        }
    }
    if (r.phase === 'ready') {
      // The light travels from both hubs to the release dome.
      const phase = (r.age * 11) % 10;
      for (let j = 0; j < 6; j++) {
        const k = 1 - smooth(Math.abs(phase - (5 - j)) / 2.5);
        for (let s = -1; s <= 1; s += 2) {
          const x = s * (0.094 + j * 0.025);
          for (let row = -1; row <= 1; row++) {
            progress.put(x, 0.009, pit + 0.232 + row * 0.011, half, 0, 0, 1.05, k > 0.4 ? ivory : jade);
          }
        }
      }
    }
    halos.flush();
    progress.flush();
    loader.flush();
  };
}
