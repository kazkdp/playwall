import { vec, turn, pivot, PI, TAU, gold, red, oak, ink, bronze } from './models.js';
import { clamp } from './flight.js';
import { waterline } from './town.js';

const along = turn(PI / 2);
const turquoise = 0x269795;
const exp = (x, rate, dt) => x * Math.exp(-dt * rate);

function rotors(kit, scene, sound, uniforms, state) {
  const { post, box, rim, ball } = kit;
  const wheel = pivot(-0.522, -0.195, -0.497),
    gear = pivot(-0.719, -0.063, -0.541);
  for (const z of [-0.046, 0.046]) {
    rim(oak, 0, 0, z, 0.17, 6, null, wheel);
    rim(0xde883a, 0, 0, z + 0.009, 0.151, 6, null, wheel);
    for (let i = 0; i < 6; i++) box(oak, 0, 0, z, 0.029, 0.326, 0.018, 6, turn(0, 0, (i * PI) / 6), wheel);
  }
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    box(
      i % 2 ? 0xb96429 : 0xc37c3e,
      0.181 * Math.cos(a),
      0.181 * Math.sin(a),
      0,
      0.048,
      0.018,
      0.137,
      6,
      turn(0, 0, a + 0.16),
      wheel,
    );
    ball(gold, 0.166 * Math.cos(a), 0.166 * Math.sin(a), 0.067, 0.008, 5, wheel);
  }
  post(ink, 0, 0, -0.092, 0.039, 0.361, 0, along, wheel);
  post(gold, 0, 0, 0.087, 0.027, 0.026, 5, along, wheel);
  post(bronze, 0, 0, 0, 0.066, 0.039, 5, along, gear);
  for (let i = 0; i < 8; i++) box(gold, 0, 0, 0, 0.013, 0.154, 0.026, 5, turn(0, 0, (i * PI) / 8), gear);
  post(ink, 0, 0, 0.014, 0.025, 0.04, 0, along, gear);
  let speed = 0,
    creak = 0;
  const spin = (hit, power) => {
    const dx = (hit.p.x - wheel.position.x) / 0.2,
      dy = (hit.p.y - wheel.position.y) / 0.2;
    // Paddle pitch catches the axial flow. The off-centre tangent
    // component reverses the drive naturally on the opposite bank.
    const torque = dx * (hit.v.y * 0.09 - 0.93) - dy * hit.v.x * 0.09;
    speed = clamp(speed + power * 14 * torque, -6, 6);
  };
  // Staggered bands approximate the circular silhouette without blocking
  // the empty corners of the wheel's bounding square.
  for (let i = -2; i <= 2; i++) {
    const w = 0.402 * Math.sqrt(1 - (i * 0.38) ** 2);
    scene.box('wood', wheel.position.x, wheel.position.y + i * 0.078, -0.494, w, 0.078, 0.124, spin);
  }
  scene.box('metal', -0.719, -0.063, -0.54, 0.137, 0.137, 0.055, spin);

  const rotor = pivot(0.675, 0.328, -0.948);
  post(bronze, 0.675, 0.261, -0.974, 0.008, 0.143, 5);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    box(turquoise, 0.06 * Math.cos(a), 0.06 * Math.sin(a), 0, 0.101, 0.043, 0.01, 7, turn(0.41, 0, a), rotor);
    box(gold, 0.05 * Math.cos(a), 0.05 * Math.sin(a), 0.009, 0.113, 0.008, 0.012, 5, turn(0, 0, a), rotor);
  }
  ball(gold, 0, 0, 0.019, 0.021, 5, rotor);
  let wind = 0,
    energy = 0,
    dawn = false,
    lock = 0;
  scene.box('metal', 0.675, 0.328, -0.948, 0.215, 0.215, 0.061, (h, power) => {
    wind = clamp(wind + power * 29 * (h.p.x > 0.675 ? -1 : 1), -10, 10);
    // A continuous spray changes the light only once. Leave the
    // blades for a moment before spinning them to change it again.
    if (lock > 0) {
      lock = 0.7;
      return;
    }
    energy += power;
    if (energy > 1.1) {
      dawn = !dawn;
      lock = 0.7;
      energy = 0;
      sound.note(rotor.position, dawn ? 1046 : 523, 0.84, 0.047);
    }
  });
  return (dt) => {
    wheel.rotation.z += speed * dt;
    gear.rotation.z = -wheel.rotation.z * 2.4;
    speed = exp(speed, 0.96, dt);
    state.wheel = speed;
    if ((creak -= Math.abs(speed) * dt) < 0) {
      creak = 1.47;
      sound.note(wheel.position, 112 + Math.abs(speed) * 6, 0.17, 0.039, 'triangle');
    }
    rotor.rotation.z += wind * dt;
    wind = exp(wind, 1.25, dt);
    lock -= dt;
    uniforms.day.value += (+dawn - uniforms.day.value) * (1 - Math.exp(-dt * 0.85));
  };
}

function bells(kit, scene, sound) {
  const { post, box, ball, part } = kit;
  box(oak, 0.44, 0.134, -0.713, 0.373, 0.023, 0.028, 6);
  for (const x of [0.279, 0.601]) box(bronze, x, 0.134, -0.777, 0.021, 0.025, 0.162, 5);
  const set = [523.25, 659.25, 784].map((note, i) => {
    const x = 0.325 + i * 0.115,
      bell = pivot(x, 0.128, -0.709);
    const r = 0.043 - i * 0.0045;
    post(ink, 0, -0.019, 0, 0.004, 0.046, 0, null, bell);
    part('cone', gold, 0, -0.049, 0, r, 0.069, r, 5, null, bell);
    post(gold, 0, -0.083, 0, r + 0.004, 0.012, 5, null, bell);
    ball(0xffd37c, 0, -0.042, 0, r * 0.58, 5, bell);
    ball(bronze, 0, -0.099, 0, 0.012, 5, bell);
    const b = { bell, v: 0, wait: 0 };
    scene.box('metal', x, 0.066, -0.71, 0.091, 0.119, 0.09, (h, power) => {
      b.v += power * (h.p.x > x ? 44 : -44);
      if (b.wait > 0) return;
      b.wait = 0.48;
      b.v += h.p.x > x ? 4 : -4;
      sound.bell(bell.position, note);
    });
    return b;
  });
  return (dt) => {
    for (const b of set) {
      b.wait -= dt;
      b.v = exp(b.v - b.bell.rotation.z * 60 * dt, 3.8, dt);
      b.bell.rotation.z = clamp(b.bell.rotation.z + b.v * dt, -0.85, 0.85);
    }
  };
}

function sluices(kit, scene, sound, fx, fire, state, wet) {
  const { box, part, post, ball } = kit;
  const spills = [];
  // The copper header feeds a wide trough across the bakery windows.
  // The smaller pail shares its rope with a brass counterweight.
  function reservoir(x, y, z, w, h, tank) {
    const body = pivot(x, y, z),
      level = pivot(0, 0, 0, body),
      half = w * 0.5;
    const metal = tank ? 0x479d9c : oak;
    box(metal, 0, 0, -0.047, w, h, 0.012, 6, null, body);
    for (const s of [-1, 1]) {
      box(metal, s * half, 0, 0, 0.013, h, 0.098, 6, null, body);
      box(metal, s * w * 0.33, 0, 0.045, w * 0.34, h, 0.01, 6, null, body);
      box(gold, s * half * 0.35, 0, 0.051, 0.009, h, 0.009, 5, null, body);
      if (tank) box(oak, x + s * (half + 0.011), y - 0.082, z - 0.052, 0.014, 0.15, 0.02, 6);
    }
    for (const s of [-1, 1]) box(gold, 0, s * h * 0.47, 0.003, w + 0.022, 0.013, 0.113, 5, null, body);
    box(0x2bd1ff, 0, 0, 0, w - 0.01, h, 0.085, 1, null, level);
    const spout = pivot(x, y, z + 0.082);
    const span = tank ? 0.475 : 0.08;
    for (let i = 0; i < 13; i++) {
      const a = (i / 12 - 0.5) * span;
      box(
        i % 4 ? 0x52d6ff : 0xa2f2ff,
        a,
        -0.5,
        0.014 * Math.cos(i * 3),
        span / 12,
        0.94 + 0.17 * Math.sin(i * 4),
        0.006,
        9,
        null,
        spout,
      );
    }
    let fill = 0,
      dump = 0,
      note = 0;
    const s = scene.box(tank ? 'metal' : 'wood', x, y, z, w + 0.019, h + 0.021, 0.117, (_, power) => {
      if (dump > 0) return;
      fill = clamp(fill + power * (tank ? 0.72 : 1.23));
      if (note <= 0) {
        note = 0.146;
        sound.note(body.position, 300 + fill * 470, 0.077, 0.022);
      }
      if (fill >= 1) dump = 1.38;
    });
    const point = vec(),
      vel = vec(0, -0.4, 0.036);
    spills.push((dt) => {
      note -= dt;
      if (dump > 0) {
        dump = Math.max(0, dump - dt);
        fill = clamp((dump - 0.44) / 0.7);
      }
      body.rotation.x = 1.48 * clamp(Math.min(1.38 - dump, dump) * 4);
      body.position.y = s.p.y = y - (tank ? 0 : fill * 0.125);
      level.scale.y = Math.max(0.001, fill);
      level.position.y = (fill - 1) * h * 0.5;
      const spilling = dump > 0.02 && dump < 1.23;
      spout.scale.y = spilling ? (tank ? 0.46 : 0.225) * clamp(Math.min(1.23 - dump, dump) * 5) : 0.0001;
      spout.scale.x = spilling ? 1 : 0.001;
      spout.position.y = body.position.y;
      if (spilling) {
        point.copy(spout.position);
        point.x += (Math.random() - 0.5) * span;
        fx.drop(point, vel, 0.007, 0.34);
        if (tank && dump < 1.01) {
          fire.douse(x, 0.246, dt);
          point.y = -0.07 + Math.random() * 0.21;
          point.z = -0.962;
          wet.paint(point, front);
        }
      }
      if (tank) state.tank = fill;
      else state.pail = fill;
    });
    return body;
  }
  const front = vec(0, 0, 1);
  reservoir(0, 0.316, -0.849, 0.19, 0.102, true);
  const pail = reservoir(0.359, -0.102, -0.442, 0.112, 0.104, false);
  const weight = pivot(0.284, -0.205, -0.418);
  post(gold, 0, 0, 0, 0.026, 0.079, 5, null, weight);
  const cords = [pivot(0.284, 0, -0.414), pivot(0.359, 0, -0.414)];
  for (const cord of cords) {
    post(oak, 0, 0, 0, 0.003, 1, 6, null, cord);
    post(gold, cord.position.x, 0.076, -0.414, 0.026, 0.019, 5, along);
  }
  box(oak, 0.323, 0.081, -0.426, 0.144, 0.018, 0.014, 6);
  // A sleeping ginger cat behind the mill shutters.
  const sx = -0.51,
    sy = -0.031,
    sz = -0.76;
  ball(0xff9730, sx, sy, sz, 0.042);
  const shutters = [];
  let pushed = 0;
  for (const side of [-1, 1]) {
    part('cone', 0xd56328, sx + 0.026 * side, sy + 0.036, sz, 0.016, 0.032, 0.015);
    ball(ink, sx + side * 0.015, sy + 0.006, sz + 0.039, 0.005);
    const pane = pivot(sx + side * 0.059, sy, sz + 0.051);
    box(turquoise, -side * 0.03, 0, 0, 0.06, 0.126, 0.013, 6, null, pane);
    for (const dy of [-0.04, 0.04]) box(gold, -side * 0.029, dy, 0.009, 0.056, 0.009, 0.006, 5, null, pane);
    const b = scene.box(
      'wood',
      sx + side * 0.03,
      sy,
      sz + 0.051,
      0.062,
      0.128,
      0.018,
      (_, power) => {
        pushed = clamp(pushed + power * 3.9);
      },
      pane.quaternion,
    );
    shutters.push({ pane, b, side });
  }
  ball(0x85382b, sx, sy - 0.004, sz + 0.043, 0.005);
  const offset = vec();
  return (dt) => {
    for (const step of spills) step(dt);
    weight.position.y = -0.205 + state.pail * 0.125;
    for (let i = 0; i < cords.length; i++) {
      const o = cords[i];
      const y = i ? pail.position.y + 0.055 : weight.position.y + 0.037;
      o.position.y = (0.076 + y) * 0.5;
      o.scale.y = 0.076 - y;
    }
    pushed = clamp(pushed - dt * 0.144);
    for (const { pane, b, side } of shutters) {
      pane.rotation.y = side * 1.84 * Math.max(pushed, state.pail);
      b.p.copy(pane.position).add(offset.set(-side * 0.03, 0, 0).applyQuaternion(b.q));
    }
  };
}

function barges(kit, scene, sound) {
  const { box, post, ball, part } = kit;
  const boats = [-0.281, 0.048, 0.288].map((x, i) => {
    const duck = i !== 1,
      r = duck ? 0.059 : 0.116;
    const root = pivot(x, waterline + 0.021, -0.17 - 0.063 * i);
    if (duck) {
      part('round', 0xffb513, 0, 0, 0, 0.057, 0.039, 0.043, 7, null, root);
      ball(0xffd42a, 0.021, 0.043, 0, 0.038, 7, root);
      box(0xff6918, 0.058, 0.04, 0, 0.036, 0.012, 0.036, 7, null, root);
      for (const s of [-1, 1]) {
        ball(ink, 0.037, 0.055, 0.029 * s, 0.006, 0, root);
        part('round', 0xffdf55, -0.009, 0.008, s * 0.037, 0.033, 0.019, 0.009, 7, null, root);
      }
    } else {
      part('round', 0xb04d28, 0, -0.006, 0, 0.124, 0.043, 0.051, 6, null, root);
      box(planks, 0, 0.025, 0, 0.169, 0.016, 0.074, 6, null, root);
      post(oak, 0, 0.092, 0, 0.005, 0.149, 6, null, root);
      for (let j = 0; j < 8; j++) {
        const w = (8 - j) * 0.011;
        box(j === 2 ? red : 0xffedc1, -w * 0.5 - 0.009, 0.046 + 0.014 * j, 0.004, w, 0.014, 0.009, 0, null, root);
      }
      box(red, 0.023, 0.159, 0.001, 0.048, 0.026, 0.006, 7, null, root);
    }
    const a = { root, r, v: vec(), spin: 0, quack: 0 };
    a.hull = scene.box(
      'wood',
      x,
      0,
      root.position.z,
      2 * r,
      duck ? 0.114 : 0.171,
      0.092,
      (h, power) => {
        a.v.x += power * (h.v.x * 0.52 + 0.9 * (root.position.x - h.p.x));
        a.v.z += power * h.v.z * 0.19;
        a.spin = clamp(a.spin + power * (h.p.x - root.position.x) * 105, -3, 3);
        if (duck && a.quack <= 0) {
          a.quack = 0.7;
          sound.note(root.position, 397, 0.125, 0.032, 'triangle');
        }
      },
      root.quaternion,
    );
    return a;
  });
  const delta = vec();
  return (dt, t) => {
    for (let i = 0; i < boats.length; i++) {
      const a = boats[i],
        p = a.root.position;
      a.quack -= dt;
      a.v.multiplyScalar(Math.exp(-2 * dt)).clampLength(0, 0.55);
      a.v.x += Math.sin(t + i * 3) * dt * 0.019;
      p.addScaledVector(a.v, dt);
      for (let j = 0; j < i; j++) {
        const b = boats[j],
          u = b.root.position;
        delta.subVectors(p, u).setY(0);
        const d = delta.length(),
          gap = a.r + b.r - d;
        if (gap <= 0) continue;
        if (d < 0.00001) delta.set(1, 0, 0);
        delta.normalize();
        p.addScaledVector(delta, gap * 0.5);
        u.addScaledVector(delta, -gap * 0.5);
        a.v.addScaledVector(delta, 0.057);
        b.v.addScaledVector(delta, -0.057);
      }
      const l = 0.374 - a.r;
      if (Math.abs(p.x) > l) {
        p.x = clamp(p.x, -l, l);
        a.v.x *= -0.67;
      }
      if (p.z < -0.397 + a.r || p.z > -0.016 - a.r) {
        p.z = clamp(p.z, -0.397 + a.r, -0.016 - a.r);
        a.v.z *= -0.68;
      }
      p.y = waterline + 0.021 + 0.006 * Math.sin(t * 2 + i);
      a.root.rotation.y += a.spin * dt;
      a.root.rotation.z = 0.062 * Math.sin(t * 2.65 + i);
      a.spin = exp(a.spin, 1.44, dt);
      a.hull.p.copy(p).y += i === 1 ? 0.056 : 0.027;
    }
  };
}
const planks = 0xf8ae60;

function garden(kit, scene, fx, sound) {
  const { box, post, ball, part } = kit;
  const flowers = [
    [-0.545, -0.126, -0.72],
    [0.694, -0.23, -0.646],
    [0.153, -0.121, -0.835],
  ].map(([x, y, z]) => {
    const blooms = [];
    box(oak, x, y, z, 0.151, 0.052, 0.063, 6);
    box(0xe77e33, x, y + 0.025, z, 0.164, 0.014, 0.072);
    for (let j = 0; j < 5; j++) {
      const stem = pivot(x - 0.059 + j * 0.03, y + 0.02, z);
      const tip = pivot(0, 0.067, 0, stem);
      post(0x317445, 0, 0.031, 0, 0.003, 0.067, 0, null, stem);
      part('leaf', 0x5baf60, 0.009, 0.039, 0, 0.018, 0.007, 0.01, 0, turn(0, 0, 0.48), stem);
      for (let i = 0; i < 5; i++) {
        const a = (TAU * i) / 5;
        ball(j % 2 ? 0xff726c : 0xffe8b4, 0.012 * Math.cos(a), 0.012 * Math.sin(a), 0, 0.009, 0, tip);
      }
      ball(gold, 0, 0, 0.008, 0.009, 1, tip);
      blooms.push({ stem, tip });
    }
    const plant = { blooms, growth: 0 };
    scene.box('wood', x, y + 0.029, z, 0.164, 0.102, 0.077, (_, power) => {
      plant.growth = clamp(plant.growth + power * 1.73);
    });
    return plant;
  });
  // A hanging guild sign with a round loaf under a bounded patch of soot.
  const x = -0.313,
    y = 0.025,
    z = -0.682;
  box(oak, x, 0.115, z - 0.11, 0.026, 0.024, 0.258, 6);
  post(gold, x, y, z, 0.074, 0.028, 5, along);
  post(turquoise, x, y, z + 0.018, 0.064, 0.014, 7, along);
  part('round', 0xffb04b, x, y, z + 0.029, 0.044, 0.027, 0.009, 1);
  for (let i = -1; i <= 1; i++) box(0xb85e27, x + i * 0.016, y + 0.01, z + 0.039, 0.006, 0.022, 0.004, 0, turn(0, 0, -0.56));
  const stains = [];
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      if (i * i + j * j > 6) continue;
      const p = pivot(x + i * 0.023, y + j * 0.023, z + 0.045);
      const r = 0.013 + 0.006 * Math.cos(i * 7 + j * 5);
      part('leaf', i % 2 ? 0x493835 : 0x543e3c, 0, 0, 0, r, r * 0.87, 0.007, 0, turn(0, 0, j * 2 + i), p);
      stains.push(p);
    }
  let clean = 0;
  scene.box('metal', x, y, z + 0.004, 0.143, 0.143, 0.101, (h, power) => {
    for (const s of stains) {
      const d = s.position.distanceTo(h.p);
      s.scale.setScalar(clamp(s.scale.x - 5 * power * clamp(1 - d / 0.097), 0.0001, 1));
    }
    clean = 16;
  });
  let steam = 0;
  const vent = vec(0.66, 0.242, -0.964);
  scene.box('brick', -0.702, 0.307, -0.893, 0.099, 0.064, 0.09, (_, power) => {
    steam = clamp(steam + power * 3);
    if (steam > 0.12) {
      fx.puff(vent, 0xfff4df, 0.067, 0.49);
      sound.hiss(vent);
      steam = 0;
    }
  });
  return (dt, t) => {
    clean -= dt;
    if (clean <= 0) for (const p of stains) p.scale.setScalar(Math.min(1, p.scale.x + dt * 0.026));
    for (const plant of flowers) {
      plant.growth = clamp(plant.growth - dt * 0.024);
      const k = plant.growth;
      for (let i = 0; i < plant.blooms.length; i++) {
        const { stem, tip } = plant.blooms[i];
        stem.rotation.z = Math.sin(i * 1.72 + 1) * (0.16 + 0.67 * (1 - k)) + 0.063 * Math.sin(3 * t + i);
        stem.scale.y = 0.48 + k * 0.65;
        tip.scale.setScalar(0.38 + 0.7 * k);
      }
    }
  };
}

export function machines(kit, scene, sound, uniforms, fx, fire, state, wet) {
  const steps = [
    rotors(kit, scene, sound, uniforms, state),
    bells(kit, scene, sound),
    sluices(kit, scene, sound, fx, fire, state, wet),
    barges(kit, scene, sound),
    garden(kit, scene, fx, sound),
  ];
  return (dt, t) => {
    for (const step of steps) step(dt, t);
  };
}
