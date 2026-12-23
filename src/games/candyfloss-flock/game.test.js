import test from 'node:test';
import assert from 'node:assert/strict';
import {
  round,
  advance,
  launch,
  restart,
  choose,
  predict,
  wind,
  winding,
  sizeOf,
  layout,
  point,
  TAU,
  FLIGHT,
  LAP,
} from './round.js';
import { controls, REACH, DROP } from './hands.js';

const view = layout(1.1, 0.66, { y: 0.24, z: 0.79 });
const circle = (a, r = 0.097) => ({ x: r * Math.cos(a), z: r * Math.sin(a), y: 0.024 });
function spin(w, turns, hz = 72) {
  for (let i = 0; i <= Math.abs(turns) * hz; i++) wind(w, circle((Math.sign(turns) * TAU * i) / hz), 1 / hz);
}
function deliver(s, id, turns = 2) {
  s.wind.turns = turns;
  assert.ok(launch(s, id, view.bowl));
  advance(s, FLIGHT + 0.001);
}
test('one, two and three comfortable laps in either direction, variable rates', () => {
  for (const rate of [24, 45, 72, 90, 120])
    for (const sign of [-1, 1])
      for (const n of [1, 2, 3]) {
        const w = winding();
        spin(w, n * sign, rate);
        assert.equal(sizeOf(w.turns), n);
        assert.ok(Math.abs(w.turns - n) < 0.024);
      }
  const w = winding();
  spin(w, 1);
  spin(w, -1);
  assert.equal(sizeOf(w.turns), 2);
});
test('no growth at rest, with jitter, across jumps, invalid radius, depth or gaps', () => {
  const w = winding();
  for (let i = 0; i < 360; i++) {
    wind(w, circle(0.035 * Math.sin(i)), 1 / 90);
    wind(w, circle(0), 1 / 90);
  }
  for (let i = 0; i < 100; i++) {
    wind(w, null, 0.02);
    wind(w, circle(i), 0.02);
    wind(w, circle(i + Math.PI), 0.02);
    wind(w, circle(i, 0.029), 0.02);
    wind(w, { ...circle(i), y: 0.15 }, 0.02);
    wind(w, circle(i), 0.35);
  }
  assert.equal(w.turns, 0);
});
test('brief overgrowth rescue and timed burst', () => {
  const w = winding();
  spin(w, 4);
  assert.ok(w.hot > 0 && w.hot < 0.94);
  for (let i = 0; i < 80; i++) assert.equal(wind(w, null, 0.02), false);
  for (let i = 0; i < 60; i++) wind(w, circle(0), 0.02);
  assert.ok(w.hot > 0.94);
});
test('prediction agrees with moving seat, occupancy and launch reservations are exclusive', () => {
  const s = round(view);
  assert.equal(s.phase, 'idle');
  deliver(s, 2);
  assert.equal(s.phase, 'countdown');
  advance(s, 2.11);
  s.wind.turns = 2;
  const i = choose(s, view.bowl, 0.2, point()),
    dest = predict(s, i, FLIGHT, point());
  assert.notEqual(i, 2);
  assert.equal(launch(s, 2, view.bowl), false);
  assert.ok(launch(s, i, view.bowl));
  s.wind.turns = 1;
  assert.equal(launch(s, 3, view.bowl), false);
  advance(s, FLIGHT);
  assert.deepEqual(s.seats[i].pos, dest);
  assert.equal(s.delivered, 2);
  assert.equal(s.combo, 2);
  assert.equal(s.score, 215);
});
test('one timed revolution, changing sizes, late catch, prize and reset', () => {
  const s = round(view);
  deliver(s, 0);
  advance(s, 2.11);
  const start = s.angle;
  for (let i = 0; i < 398; i++) advance(s, 0.1);
  assert.ok(s.seats.some((c) => c.size === 1));
  assert.ok(s.seats.some((c) => c.size === 3));
  const bonus = s.seats.find((c) => c.final);
  s.tint = 4;
  deliver(s, bonus.id, 3);
  assert.ok(Math.abs(s.angle - start - TAU) < 1e-7);
  assert.equal(s.elapsed, LAP);
  assert.equal(s.phase, 'finish');
  assert.equal(s.special, bonus.id);
  assert.equal(s.score, 445);
  advance(s, 2.4);
  assert.equal(s.phase, 'prize');
  restart(s);
  assert.equal(s.score, 0);
  assert.equal(s.phase, 'idle');
  assert.equal(s.special, -1);
  assert.ok(s.seats.every((c) => !c.sheep && !c.final));
});
test('size matches beat mismatches, rainbow comes up and a full wheel never double books', () => {
  const s = round(view);
  deliver(s, 0, 1);
  assert.equal(s.score, 55);
  advance(s, 2.11);
  for (let i = 1; i < 12; i++) {
    if (i === 5) assert.equal(s.tint, 4);
    deliver(s, i);
  }
  assert.equal(choose(s, point(), 0, point()), -1);
  assert.equal(s.combo, 5);
  assert.equal(s.delivered, 12);
  advance(s, 40);
  assert.equal(s.phase, 'finish');
});
function hand(p, id = 'left') {
  return { id, x: p.x + view.bowl.x, y: p.y + view.bowl.y + DROP, z: p.z + view.bowl.z + REACH - 0.018 };
}
test('bare palm winding, tracking loss, transfer to controller and gentle assisted release', () => {
  const s = round(view),
    c = controls(s, -0.018);
  for (let i = 0; i <= 72; i++)
    c.update(1 / 72, [{ id: 'left', shape: { palm: hand(circle((i * TAU) / 72)) } }], 0);
  const turns = s.wind.turns;
  assert.equal(sizeOf(turns), 1);
  for (let i = 0; i < 20; i++) c.update(1 / 72, [], 0);
  assert.equal(c.u.owner, null);
  assert.equal(s.wind.turns, turns);
  for (let i = 0; i <= 12; i++) c.update(0.02, [hand({ x: 0.09, y: 0.03 + i * 0.01, z: 0.05 }, 'right')], 0);
  assert.equal(c.u.owner, 'right');
  assert.equal(s.flight.id, -1);
  for (let i = 0; i < 8; i++) c.update(0.02, [hand({ x: 0.09, y: 0.15, z: 0.05 - i * 0.01 }, 'right')], 0);
  assert.ok(s.flight.id >= 0);
});
test('squeezing the pet changes colour once, release bounces, winding the next stick resets the game', () => {
  const s = round(view),
    c = controls(s, -0.018);
  deliver(s, 1);
  advance(s, 2.2);
  advance(s, 40);
  advance(s, 2.5);
  const h = { ...view.prize, z: view.prize.z - 0.018, id: 'left', active: true };
  for (let i = 0; i < 8; i++) c.update(0.02, [h], i * 0.02);
  assert.equal(c.u.petTint, 1);
  assert.equal(c.u.held, 'left');
  c.update(0.02, [{ ...h, end: true, active: false }], 0);
  assert.ok(c.u.bounce > 0);
  for (let i = 0; i <= 20; i++) c.update(0.02, [hand(circle(i * 0.13))], 0);
  assert.equal(s.phase, 'idle');
  assert.equal(s.replay, 1);
  assert.equal(s.delivered, 0);
});
test('wall clearances, winding grip and suspension spacing through a full lap', () => {
  for (const w of [0.6, 0.9, 1.1, 2.8])
    for (const h of [0.4, 0.66, 1.8]) {
      const v = layout(w, h, { y: 0.24, z: 0.79 }),
        s = round(v);
      assert.ok(v.bowl.z - 0.19 > 0.01);
      assert.ok(v.bowl.z + REACH + 0.13 < 0.79 - 0.2);
      assert.ok(0.13 < w / 2 - 0.12);
      assert.ok(v.cz + v.scale * 0.1 < 0);
      assert.ok(2 * v.radius * Math.sin(Math.PI / 12) > 0.108 * 1.22 * v.scale);
      for (let k = 0; k < 120; k++) {
        advance(s, 0.8);
        for (const c of s.seats) {
          assert.ok(Math.abs(c.pos.x) + v.scale * 0.071 < w / 2);
          const screenY = ((c.pos.y - 0.24) * 0.79) / (0.79 - c.pos.z) + 0.24;
          assert.ok(Math.abs(screenY) < h / 2);
        }
      }
    }
});
