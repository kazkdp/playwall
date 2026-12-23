import { CatmullRomCurve3 } from '@iwsdk/core';
import { ink, ivory, scarlet, gold, chrome, steel, PI, vec, pool } from './paint.js';
import { clamp, smooth, team, R, AXLE, paradeDuration } from './race.js';

import { numeral } from './cars.js';

const road = 0x494e61,
  edge = 0x25324a;
// Sample the centreline once. Geometry, wheel odometry, steering, pull-back
// car and the lap of honour all use the same distance coordinate.
function rail(nodes) {
  const curve = new CatmullRomCurve3(
    nodes.map((a) => vec(...a)),
    true,
  );
  curve.arcLengthDivisions = 1200;
  const length = curve.getLength(),
    samples = curve.getSpacedPoints(900);
  function at(s, out, lane = 0) {
    const u = ((((s / length) % 1) + 1) % 1) * 900;
    const i = Math.floor(u) % 900,
      f = u - Math.floor(u);
    const a = samples[i],
      b = samples[i + 1];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    out.yaw = Math.atan2(-dz, dx);
    out.x = a.x + f * dx + lane * Math.sin(out.yaw);
    out.z = a.z + f * dz + lane * Math.cos(out.yaw);
    out.y = a.y + f * (b.y - a.y);
    out.s = s;
    return out;
  }
  function nearestZ(z, positive) {
    const i = samples.findIndex((a) => a.z < z);
    if (positive) return (length * i) / 900;
    let j = 900;
    while (j > 0 && samples[j].z >= z) j--;
    return length * (j / 900 - 1);
  }
  return { at, length, nearestZ };
}
function pave(b, route, start, end, width) {
  const steps = Math.ceil((end - start) / 0.082);
  function row(s) {
    const p = route.at(s, {}),
      rise = smooth(-p.z / 0.75);
    const w = width * (1 - 0.16 * rise);
    const pt = (d, h) => [p.x + Math.sin(p.yaw) * d * w, p.y + h, p.z + Math.cos(p.yaw) * d * w];
    return [
      pt(-1, -0.057),
      pt(-1, -0.046),
      pt(-1, -0.011),
      pt(-1, 0),
      pt(-0.86, 0),
      pt(-0.82, 0),
      pt(-0.79, 0),
      pt(0.79, 0),
      pt(0.82, 0),
      pt(0.86, 0),
      pt(1, 0),
      pt(1, -0.011),
      pt(1, -0.046),
      pt(1, -0.057),
    ];
  }
  let a = row(start);
  for (let i = 1; i <= steps; i++) {
    const d = row(start + ((end - start) * i) / steps);
    const curb = i % 2 ? scarlet : ivory;
    const colors = [gold, edge, chrome, curb, road, ivory, road, ivory, road, curb, chrome, edge, gold, ink];
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      b.face(colors[j], a[j], a[k], d[k], d[j]);
    }
    a = d;
  }
}
export function circuit(batch, parent, mat, pit) {
  const loop = rail([
    [0, 0, pit],
    [0.205, 0, pit],
    [0.338, 0, pit - 0.046],
    [0.414, 0, pit - 0.154],
    [0.416, 0, Math.min(0, pit - 0.23)],
    [0.416, 0, -0.33],
    [0.621, 0, -0.71],
    [1.1, 0, -1.05],
    [1.16, 0, -1.52],
    [0.89, 0, -1.82],
    [0.32, 0, -2.04],
    [0.22, 0, -2.41],
    [0.62, 0, -2.96],
    [0.48, 0, -3.41],
    [-0.36, 0, -3.64],
    [-1.24, 0, -3.34],
    [-1.57, 0, -2.68],
    [-1.23, 0, -2.15],
    [-0.46, 0, -1.97],
    [-0.33, 0, -1.59],
    [-0.68, 0, -1.32],
    [-1.01, 0, -1.05],
    [-0.88, 0, -0.78],
    [-0.55, 0, -0.58],
    [-0.416, 0, -0.33],
    [-0.416, 0, Math.min(0, pit - 0.23)],
    [-0.414, 0, pit - 0.154],
    [-0.338, 0, pit - 0.046],
    [-0.205, 0, pit],
  ]);
  const b = batch();
  const crossL = loop.nearestZ(-0.49, false),
    crossR = loop.nearestZ(-0.49, true);
  const start = loop.nearestZ(-0.68, false),
    end = loop.nearestZ(-0.68, true);
  b.gloss = 0.08;
  pave(b, loop, 0, loop.length, 0.164);
  // The main field bypasses the raised service apron along the back straight.
  b.box(road, 0, -0.027, -0.49, 0.97, 0.052, 0.31);
  for (const s of [-1, 1]) {
    b.box(ivory, 0, 0.0004, -0.49 + 0.121 * s, 0.81, 0.001, 0.005);
    for (let i = -5; i <= 5; i++)
      b.box(i % 2 ? scarlet : ivory, i * 0.063, 0, -0.49 + s * 0.145, 0.063, 0.003, 0.019);
  }
  for (let i = -4; i <= 4; i++) b.box(ivory, i * 0.076, 0.0003, -0.49, 0.038, 0.001, 0.004);
  b.mesh(parent, mat);
  const temp = {},
    car = {};
  function pitPose(r) {
    let s = 0;
    if (r.phase === 'in') {
      const u = clamp(r.age / r.duration);
      s = start * (1 - u) * (1 - u * u);
    }
    if (r.phase === 'out') {
      const u = clamp((r.age - 0.055) / (r.rush ? 0.535 : 0.725));
      s = end * u * u * (2 - u);
    }
    loop.at(s, car);
    const bend = loop.at(s + 0.121, temp).yaw - loop.at(s - 0.121, temp).yaw;
    car.steer = clamp(Math.sin(bend) * 0.43, -0.48, 0.48);
    return car;
  }
  const straight = 0.96,
    dist = loop.length + crossL - crossR;
  function racingPose(progress, lane, p) {
    const s = progress * (dist + straight);
    if (s < dist) return loop.at(crossR + s, p, lane);
    p.x = s - dist - straight * 0.5;
    p.z = -0.49 + lane;
    p.y = p.yaw = 0;
    return p;
  }
  return { loop, pitPose, racingPose };
}

// Small castings for the passing field, parade, and four spring-powered prizes.
// Accent, wheels and driver keep their colours when the enamel is tinted.
function casting(batch, kind, detail) {
  const b = batch(),
    long = kind === 1,
    bug = kind === 2,
    six = kind === 3;
  b.gloss = 0.57;
  b.oval(0xffffff, 0, 0.076, 0, long ? 0.235 : bug ? 0.164 : 0.204, 0.061, bug ? 0.082 : 0.07, detail ? 16 : 10);
  b.oval(0xffffff, -0.089, 0.11, 0, 0.069, 0.049, 0.059, 9);
  if (six) {
    b.box(0xffffff, -0.18, 0.148, 0, 0.068, 0.012, 0.2, 0, 0, -0.19);
    b.box(0xffffff, -0.166, 0.11, 0, 0.012, 0.068, 0.085);
  } else if (long) b.oval(0xffffff, -0.155, 0.127, 0, 0.083, 0.047, 0.014, 10, 0, 0, 0.36);
  b.tag = 1;
  b.oval(ivory, 0.068, 0.096, 0, long ? 0.165 : bug ? 0.095 : 0.134, 0.043, 0.019, 10);
  b.oval(ink, -0.025, 0.13, 0, 0.075, 0.023, 0.061, 10);
  b.oval(ivory, -0.028, 0.176, 0, 0.061, 0.057, 0.057, detail ? 14 : 8);
  for (const k of [-1, 1]) {
    b.oval(ink, -0.028 + k * 0.05, 0.207, 0, 0.023, 0.022, 0.021, 7);
    b.oval(ink, -0.028 + k * 0.024, 0.177, 0.05, 0.016, 0.018, 0.008, 8);
    b.oval(ivory, -0.028 + k * 0.024, 0.18, 0.058, 0.004, 0.004, 0.003, 6);
    b.rod(steel, [-0.16, 0.05, 0.07 * k], [0.12, 0.05, 0.07 * k], 0.008);
    if (bug) {
      b.rod(ink, [-0.11, 0.075, 0.047 * k], [-0.115, 0.221, 0.047 * k], 0.006);
      b.oval(gold, 0.138, 0.106, 0.045 * k, 0.018, 0.019, 0.019, 7);
    }
  }
  b.oval(ink, -0.028, 0.165, 0.057, 0.008, 0.005, 0.005, 6);
  b.tag = 0;
  b.oval(0xffffff, -0.028, 0.211, 0, 0.063, 0.04, 0.057, 10);
  b.tag = 1;
  b.oval(gold, -0.028, 0.209, 0.036, 0.06, 0.007, 0.024, 10);
  if (detail) {
    // Carry the full-size car's badge, helmet and goggles into the casting.
    const badgeX = six ? 0.068 : 0,
      badgeZ = bug ? 0.084 : 0.072;
    b.disc(gold, badgeX, 0.078, badgeZ - 0.004, 0.032, 0.011);
    b.disc(ivory, badgeX, 0.078, badgeZ, 0.028, 0.009);
    numeral(b, kind, badgeX, 0.078, badgeZ + 0.006);
    b.oval(ivory, -0.028, 0.223, 0, 0.008, 0.031, 0.051, 10);
    for (const s of [-1, 1]) {
      const x = -0.028 + s * 0.022;
      b.disc(gold, x, 0.211, 0.051, 0.019, 0.013, 10);
      b.oval(0x0a608d, x, 0.211, 0.058, 0.015, 0.014, 0.005, 9);
      b.oval(chrome, x - 0.003, 0.214, 0.063, 0.008, 0.002, 0.001, 6, 0, 0, 0.5);
      b.oval(0xff9376, -0.028 + s * 0.036, 0.16, 0.045, 0.008, 0.004, 0.003, 7);
      b.rod(chrome, [-0.174, 0.051, s * 0.07], [-0.118, 0.051, s * 0.07], 0.01);
    }
    b.oval(ink, long ? 0.222 : bug ? 0.158 : 0.191, 0.076, 0, 0.016, 0.025, 0.03, 10);
    for (let i = -1; i <= 1; i++)
      b.box(chrome, long ? 0.236 : bug ? 0.172 : 0.205, 0.076, i * 0.011, 0.004, 0.037, 0.004);
  } else {
    for (const x of six ? [-AXLE, 0, AXLE] : [-AXLE, AXLE])
      for (const k of [-1, 1]) {
        b.disc(ink, x, R, k * 0.1, R, 0.047, 9);
        b.disc(ivory, x, R, k * 0.125, 0.029, 0.006, 8);
      }
    b.oval(0x262d3c, 0, 0.001, 0, 0.183, 0.002, 0.122, 9);
  }
  return b.geometry();
}
export const prizeScale = 0.44;
export function field(batch, parent, mat, course, footprint) {
  const fleet = [],
    mini = [];
  for (let i = 0; i < 4; i++) {
    fleet.push(pool(parent, casting(batch, i, false), mat, 16));
    mini.push(pool(parent, casting(batch, i, true), mat, 2));
  }
  const b = batch();
  b.disc(ink, 0, 0, 0, R, 0.046, 14);
  b.disc(gold, 0, 0, 0.022, 0.036, 0.008, 12);
  b.disc(ink, 0, 0, 0.027, 0.025, 0.003, 10);
  for (let i = 0; i < 3; i++) b.box(ivory, 0, 0, 0.03, 0.06, 0.008, 0.003, 0, 0, (PI * i) / 3);
  const wheels = pool(parent, b.geometry(), mat, 26);
  const p = {},
    colors = [team, 0x13a3ed, 0xffb32b];
  function model(kind, x, y, z, yaw, scale, spin) {
    mini[kind].put(x, y, z, 0, yaw, 0, scale, team);
    for (let j = 0; j < (kind === 3 ? 3 : 2); j++)
      for (let k = -1; k <= 1; k += 2) {
        const a = (j === 0 ? -AXLE : j === 1 ? AXLE : 0) * scale,
          d = 0.102 * k * scale;
        wheels.put(
          x + Math.cos(yaw) * a + Math.sin(yaw) * d,
          y + R * scale,
          z - Math.sin(yaw) * a + Math.cos(yaw) * d,
          0,
          k === 1 ? yaw : yaw + PI,
          -k * spin,
          scale,
        );
      }
  }
  const leader = {};
  function update(r, t, toy, pit) {
    for (let i = 0; i < 4; i++) {
      fleet[i].clear();
      mini[i].clear();
    }
    wheels.clear();
    // Clear the race lanes at the flag for the parade and pull-back car.
    for (let i = 0; i < 3 && r.time > 0; i++) {
      const progress = r.timed ? r.laps[i] : t * 0.094 + i * 0.29;
      course.racingPose(progress % 1, (i - 1) * 0.084, i === 0 ? leader : p);
      const v = i === 0 ? leader : p;
      fleet[i].put(v.x, v.y + 0.003, v.z, 0, v.yaw, 0, 0.29, colors[i]);
    }
    if (r.phase === 'parade') {
      const lap = paradeDuration(r) - 0.315 * (r.history.length - 1);
      for (let j = 0; j < r.history.length; j++) {
        const u = (r.age - j * 0.315) / lap;
        if (u < 0 || u > 1) continue;
        const car = r.history[j];
        course.loop.at(u * course.loop.length - 0.78, p);
        if (j === 0) {
          leader.x = p.x;
          leader.z = p.z;
        }
        fleet[car.kind].put(p.x, p.y + 0.002, p.z, 0, p.yaw, 0, 0.67, car.paint);
      }
    }
    if (r.phase === 'prize') {
      const k = smooth(r.age / 0.43);
      course.loop.at(toy.s, p);
      leader.x = p.x;
      leader.z = p.z;
      if (k > 0.85) footprint.set(p.x, p.z, Math.cos(p.yaw) / prizeScale, Math.sin(p.yaw) / prizeScale);
      if (k > 0) model(r.prize, p.x, p.y + 0.16 * (1 - k), p.z, p.yaw, prizeScale * k, toy.s / (prizeScale * R));
      const count = Math.min(r.awards, 4);
      for (let j = 0; j < count; j++) if (j !== r.prize) model(j, (j - 1.5) * 0.11, 0.041, pit - 0.151, 0, 0.221, 0);
    }
    for (let i = 0; i < 4; i++) {
      fleet[i].flush();
      mini[i].flush();
    }
    wheels.flush();
  }
  return { update, leader };
}
