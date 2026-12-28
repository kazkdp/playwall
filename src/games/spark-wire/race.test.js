import test from 'node:test';
import assert from 'node:assert/strict';
import { WIRE, GRIP_Y, GRIP_Z, layout, race, tracks, at } from './race.js';
import { Vector3 } from 'three';

const fit = layout(1.1, .66, { y: .15, z: .85 });
const courses = tracks(fit);
const dt = 1 / 90;

function player() {
  const events = [];
  const { state: s, step } = race(fit, courses, name => events.push(name));
  const p = { x: 0, y: 0, z: fit.z + GRIP_Z };
  function move(x, y) {
    p.x = fit.x + x;
    p.y = fit.y + GRIP_Y + y;
  }
  move(s.x, s.y);
  const hand = { id: 'left', hand: true, shape: { pinch: 1, curl: .1, palm: p, tip: p } };
  function ticks(count, hands = [hand]) {
    for (let i = 0; i < count; i++) step(dt, hands);
  }
  function trace(to, seconds) {
    const v = new Vector3(), start = s.t, n = Math.round(seconds / dt);
    for (let i = 1; i <= n; i++) {
      at(s.track, start + (to - start) * i / n, v);
      move(v.x, v.y);
      ticks(1);
    }
  }
  return { s, hand, p, events, ticks, move, trace };
}

test('wire handle stays clear of the home ring even on the smallest wall', () => {
  for (const width of [.6, .87, 1.1, 2.8]) {
    const f = layout(width, .66, { y: .1, z: .9 });
    for (const track of tracks(f)) {
      for (const p of track.path) assert.ok(width / 2 + .045 - (f.x + p.x + track.clearance) >= .22 - 1e-8);
    }
  }
});

test('even the smallest booth bends the wire without folding its inner surface', () => {
  for (const { path } of tracks(layout(.6, .4, { y: 0, z: .65 }))) {
    for (let i = 1; i < path.length - 1; i++) {
      const a = path[i].clone().sub(path[i - 1]);
      const b = path[i + 1].clone().sub(path[i]);
      const radius = a.length() / (2 * Math.sin(a.angleTo(b) / 2));
      assert.ok(radius > WIRE + .0005);
    }
  }
});

test('pickup needs a tracked bare hand within 12 cm, depth drift is ignored after pickup', () => {
  const { hand, p, s, ticks } = player();
  hand.hand = false;
  ticks(3);
  hand.hand = true;
  p.z += .121;
  ticks(3);
  assert.equal(s.phase, 'ready');
  p.z -= .003;
  ticks(1);
  assert.equal(s.held, 'left');
  p.z += .21;
  p.x += .02;
  ticks(4);
  assert.ok(Math.abs(s.x + fit.span / 2 - .02 * (1 - Math.exp(-4 * dt / .045))) < 1e-6);
  assert.equal(s.phase, 'race');
});

test('release or tracking loss parks the ring while the spark runs, either hand can take over', () => {
  const { hand, s, move, ticks, trace } = player();
  ticks(1);
  trace(.35, 1);
  const x = s.x, y = s.y, spark = s.spark;
  hand.shape.pinch = 0;
  ticks(15);
  assert.equal(s.held, null);
  assert.equal(s.x, x);
  assert.ok(s.spark > spark);
  move(x + .04, y);
  hand.id = 'right';
  hand.shape.curl = .5;
  ticks(4);
  assert.equal(s.held, 'right');
  assert.equal(s.x, x);
  ticks(5, []);
  assert.equal(s.held, null);
});

test('near miss warns, rim contact shocks once and recenters the held ring', () => {
  const { s, move, ticks, events } = player();
  ticks(1);
  move(s.x, -.043);
  ticks(22);
  assert.ok(s.warning > 0 && s.warning < 1);
  const spark = s.spark;
  move(s.x, -.065);
  ticks(4);
  assert.equal(s.phase, 'shock');
  assert.ok(s.spark - spark > .05);
  ticks(35);
  assert.equal(s.phase, 'race');
  assert.ok(s.refit > 0);
  assert.ok(Math.abs(s.y) < .001);
  ticks(24);
  assert.deepEqual(events, ['grab', 'shock']);
});

test('a sweep from start straight to bell cannot skip hills and recoil moves backwards', () => {
  const { s, move, ticks } = player();
  ticks(1);
  move(fit.span / 2, 0);
  ticks(2);
  assert.equal(s.phase, 'shock');
  const t = s.t;
  assert.ok(t > 0 && t < .25);
  ticks(28);
  assert.ok(s.t < t);
});

test('spark catches a released ring and returns it along the wire for another try', () => {
  const { s, ticks, trace } = player();
  ticks(1);
  trace(.17, .8);
  for (let i = 0; i < 500 && s.phase !== 'caught'; i++) ticks(1, []);
  assert.equal(s.phase, 'caught');
  const t = s.t;
  ticks(50, []);
  assert.ok(s.t > 0 && s.t < t);
  ticks(55, []);
  assert.equal(s.phase, 'ready');
  assert.equal(s.t, 0);
  assert.equal(s.trophies, 0);
});

test('clean runs win all courses, freeze at each capacitor, earn crown and repeat at master speed', () => {
  const { s, ticks, trace, events, move } = player();
  for (let i = 0; i < 5; i++) {
    const index = Math.min(i, 3);
    assert.equal(s.course, index);
    assert.equal(s.master, Math.max(0, i - 3));
    move(s.x, s.y);
    ticks(1);
    const spark = s.spark;
    ticks(9);
    assert.ok(Math.abs((s.spark - spark) * s.track.length - s.track.speed * .1 * (1 + .13 * s.master)) < 1e-6);
    trace(1, 5);
    ticks(12, []);
    assert.equal(s.phase, 'win');
    assert.equal(s.trophies, index + 1);
    assert.equal(s.spent, (1 << s.track.nodes.length) - 1);
    ticks(163, []);
    assert.equal(s.phase, 'ready');
  }
  assert.equal(events.filter(e => e === 'win').length, 5);
  assert.equal(events.filter(e => e === 'freeze').length, 7);
  assert.ok(!events.includes('shock'));
});

test('a capacitor freezes the pursuer for 1.5 seconds and cannot be farmed by backtracking', () => {
  const { s, ticks, trace, events, move } = player();
  ticks(1);
  trace(1, 4);
  ticks(175, []);
  move(s.x, s.y);
  ticks(1);
  const node = s.track.nodes[0];
  trace(node + .02, 3);
  const stopped = s.spark;
  assert.ok(s.freeze > 1.3);
  trace(node - .04, .6);
  trace(node + .03, .6);
  assert.equal(s.spark, stopped);
  assert.equal(events.filter(e => e === 'freeze').length, 1);
  ticks(32, []);
  assert.ok(s.spark > stopped);
});
