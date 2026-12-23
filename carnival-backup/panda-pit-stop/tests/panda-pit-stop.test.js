import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from '@iwsdk/core';
import game from '../src/games/panda-pit-stop/game.js';
import { newRace, tick, ROUND, paradeDuration } from '../src/games/panda-pit-stop/race.js';
import { toolRise, toolLength } from '../src/games/panda-pit-stop/input.js';

const dt = 1 / 90,
  left = { target: 0, down: true },
  right = { target: 1, down: true };
function advance(r, sec, tools = [], pad = false, emit) {
  for (let j = 0; j < Math.round(sec / dt); j++) tick(r, dt, tools, pad, emit);
}
function working() {
  const r = newRace();
  advance(r, 2.2);
  assert.equal(r.phase, 'work');
  return r;
}
function release(r) {
  advance(r, 1.13, [left, right]);
  assert.equal(r.phase, 'ready');
  tick(r, dt, [], true);
  assert.equal(r.phase, 'out');
}
function arrive(r) {
  for (let j = 0; j < 200 && r.phase !== 'work'; j++) tick(r, dt, [], false);
  assert.equal(r.phase, 'work');
}

test('warm-up has unlimited time, a captive nut, feed and a separate tightening stage', () => {
  const r = working(),
    w = r.wheels[0];
  advance(r, 60);
  assert.equal(r.time, ROUND);
  advance(r, 0.26, [left]);
  assert.equal(w.stage, 'swap');
  advance(r, 0.49);
  assert.equal(w.stage, 'loose');
  advance(r, 0.3, [left]);
  assert.equal(w.stage, 'done');
  tick(r, dt, [], true);
  assert.equal(r.phase, 'work');
  advance(r, 1.12, [right], true);
  assert.equal(r.phase, 'ready');
  assert.equal(r.timed, false);
  tick(r, dt, [], false);
  tick(r, dt, [], true);
  assert.equal(r.phase, 'out');
  assert.equal(r.timed, true);
  assert.equal(r.time, ROUND);
  assert.equal(r.count, 0);
});

test('two guns work in parallel, and a held release cannot repeat a service', () => {
  const r = working(),
    counts = {};
  advance(r, 1.12, [left, right], false, (name) => {
    counts[name] = (counts[name] ?? 0) + 1;
  });
  assert.equal(counts.pop, 2);
  assert.equal(counts.lock, 2);
  assert.equal(counts.ready, 1);
  tick(r, dt, [], true);
  advance(r, 4, [left, right], true);
  assert.equal(r.phase, 'ready');
  assert.equal(r.history.length, 1);
  assert.equal(r.points, 0);
});

test('a contested nut has only one owner and cannot accumulate partial spins across tracking loss', () => {
  const r = working(),
    w = r.wheels[0];
  advance(r, 0.16, [left, left]);
  assert.equal(w.owner, 0);
  assert.equal(w.stage, 'worn');
  tick(r, dt, [null, left], false);
  assert.equal(w.owner, 1);
  assert.ok(w.progress < 0.1);
  advance(r, 0.24, [null, left]);
  advance(r, 0.5);
  assert.equal(w.stage, 'loose');
  advance(r, 0.18, [left]);
  tick(r, dt, [], false);
  assert.equal(w.progress, 0);
  assert.equal(w.owner, -1);
  assert.equal(w.stage, 'loose');
  advance(r, 0.28, [left]);
  assert.equal(w.stage, 'done');
  advance(r, 2, [left]);
  assert.equal(r.count, 0);
});

test('one and two wheel jobs, gold, six wheels, a clean streak and the closing sprint affect the race', () => {
  const r = working();
  release(r);
  const times = [],
    points = [];
  for (let j = 0; j < 5; j++) {
    arrive(r);
    if (j === 0) assert.equal(r.wheels.filter((w) => w.stage === 'worn').length, 1);
    if (j === 1) assert.ok(r.wheels.every((w) => w.stage === 'worn'));
    if (j === 2) assert.ok(r.gold);
    if (j === 3) assert.equal(r.kind, 3);
    times.push(r.duration);
    release(r);
    points.push(r.points);
  }
  assert.deepEqual(points, [12, 26, 52, 73, 89]);
  assert.equal(r.streak, 5);
  assert.equal(r.count, 5);
  assert.ok(times[0] > times[4]);
  arrive(r);
  advance(r, 0.12, [left, right]);
  advance(r, 0.05);
  release(r);
  assert.equal(r.streak, 0);
  assert.equal(r.best, 5);
  advance(r, r.time - 8);
  assert.ok(r.rush);
  advance(r, 8.1);
  assert.equal(r.phase, 'parade');
  assert.equal(r.rank, 1);
});

test('expiration wins a same-frame release, results latch, restart requires a new press', () => {
  const r = working();
  release(r);
  arrive(r);
  advance(r, 1.16, [left, right]);
  assert.equal(r.phase, 'ready');
  const remaining = Math.round(r.time / dt);
  for (let i = 0; i < remaining - 1; i++) tick(r, dt, [], false);
  assert.ok(r.time > 0 && r.time < dt + 0.00001);
  tick(r, dt, [], true);
  assert.equal(r.phase, 'parade');
  assert.equal(r.count, 0);
  assert.equal(r.time, 0);
  assert.equal(r.rank, 3);
  assert.equal(r.awards, 1);
  advance(r, paradeDuration(r) + 1, [left, right], true);
  assert.equal(r.phase, 'prize');
  assert.equal(r.count, 0);
  tick(r, dt, [], false);
  tick(r, dt, [], true);
  assert.equal(r.phase, 'in');
  assert.equal(r.awards, 1);
  assert.equal(r.round, 1);
  assert.equal(r.time, ROUND);
  assert.equal(r.timed, false);
  assert.equal(r.history.length, 0);
});

function rig(PW = 1.1, PH = 0.66) {
  const group = new Group(),
    changes = [];
  const instance = game.create({
    PW,
    PH,
    group,
    room: {
      glassZ: -0.018,
      setPortal(v) {
        changes.push(v);
      },
    },
  });
  const { state } = instance;
  let f = 0;
  function step(sec, hands = [], touches = []) {
    for (let i = 0; i < Math.round(sec / dt); i++) instance.update(dt, ++f * dt, touches, hands);
  }
  function hand(i, id = 'left', active = true) {
    const p = state.hubs[i];
    return { id, x: p.x, y: p.y - toolRise, z: p.z + toolLength, active, dir: { x: 0, y: 0, z: -1 } };
  }
  function pad() {
    const b = state.button;
    step(0.04, [{ id: 'left', ...b }], [{ x: b.x, y: b.y, d: b.z }]);
  }
  step(2.4);
  return { instance, group, state, changes, step, hand, pad };
}

test('minimum, default and maximum apertures leave the exit ring clear, allow a single bare hand, and clean up on exit', () => {
  for (const [w, h] of [
    [0.6, 0.4],
    [1.1, 0.66],
    [2.8, 1.8],
    [0.6, 1.8],
  ]) {
    const { state, step, hand, pad, instance, changes, group } = rig(w, h);
    assert.ok(state.hubs[1].x < w / 2 + 0.045 - 0.22);
    assert.ok(state.y >= -h / 2 && state.y + 0.3 * state.scale < h / 2);
    assert.ok(state.button.z > state.hubs[1].z);
    step(0.4, [hand(0, 'left', false)]);
    assert.equal(state.race.wheels[0].progress, 0);
    step(1.28, [{ ...hand(0, 'left', false), hand: true }]);
    assert.equal(state.race.wheels[0].stage, 'done');
    step(1.2, [{ ...hand(1, 'left', false), hand: true, shape: { pinch: 0.93 } }]);
    assert.equal(state.race.phase, 'ready');
    pad();
    assert.equal(state.race.phase, 'out');
    const time = state.race.time;
    step(1, [{ id: 'right', x: NaN, y: 0, z: 0 }]);
    assert.equal(state.race.time, time);
    let instances = 0,
      disposed = 0;
    group.traverse((o) => {
      if (o.isInstancedMesh) {
        instances++;
        o.addEventListener('dispose', () => disposed++);
      }
    });
    instance.dispose();
    instance.dispose();
    step(0.5, [hand(0)]);
    assert.deepEqual(changes, [false, true]);
    assert.equal(state.race.time, time);
    assert.equal(disposed, instances);
  }
});

test('a single gun seats through a contested swap and deliberate contact can take over from hover', () => {
  const { state, hand, step, instance } = rig();
  const left = hand(0, 'left', false);
  const right = { ...hand(0, 'right'), x: left.x + 0.022 };
  step(0.05, [left]);
  assert.deepEqual(state.sockets, [0, -1]);
  step(0.12, [left, right]);
  assert.deepEqual(state.sockets, [-1, 0]);
  assert.equal(state.race.wheels[0].owner, 1);
  left.active = true;
  step(0.26, [right, left]);
  assert.equal(state.race.wheels[0].stage, 'swap');
  assert.deepEqual(state.sockets, [-1, 0]);
  step(0.05, [left]);
  assert.deepEqual(state.sockets, [0, -1]);
  step(0.63, [left, right]);
  assert.equal(state.race.wheels[0].stage, 'done');
  assert.equal(state.race.wheels[1].stage, 'worn');
  instance.dispose();
});

test('a held pad remains latched across a tracking gap', () => {
  const { state, hand, step, pad, instance } = rig();
  step(1.2, [hand(0), hand(1, 'right')]);
  pad();
  const touch = { id: 'left', ...state.button };
  step(3.1, [touch, hand(1, 'right')]);
  assert.equal(state.race.phase, 'ready');
  const time = state.race.time;
  step(0.4);
  step(0.04, [touch]);
  assert.equal(state.race.phase, 'ready');
  assert.ok(state.race.time > time - 0.06);
  step(0.1, [hand(1, 'left', false)]);
  pad();
  assert.equal(state.race.count, 1);
  instance.dispose();
});

test('tracked dual guns, gap in input, prize spring, collection and restart work through the pod contract', () => {
  const { state, step, hand, pad, instance } = rig();
  const { race: r, toy, pit, scale, y, glassZ } = state;
  const both = [hand(0), hand(1, 'right')];
  step(1.21, both);
  assert.equal(r.phase, 'ready');
  pad();
  step(1.82, [hand(0)]);
  assert.equal(r.phase, 'work');
  step(0.14, both);
  step(0.3);
  assert.equal(r.wheels[1].owner, -1);
  assert.equal(r.wheels[1].progress, 0);
  step(1.15, [hand(1)]);
  pad();
  assert.equal(r.count, 1);
  assert.equal(r.streak, 0);
  step(43, [hand(0, 'left', false)]);
  assert.equal(r.phase, 'parade');
  step(6);
  assert.equal(r.phase, 'prize');
  const grip = { id: 'left', x: 0, y: y + scale * 0.06, z: glassZ + pit * scale, active: true };
  step(0.12, [grip]);
  step(0.09, [{ ...grip, x: -0.14 }]);
  assert.equal(toy.state, 'pull');
  assert.ok(toy.s < -0.12);
  step(0.05);
  assert.equal(toy.state, 'rest');
  const pinching = (x, pinch) => ({
    id: 'left',
    hand: true,
    shape: { palm: { ...grip, x: x + 0.14 }, tip: { ...grip, x }, pinch },
  });
  step(0.12, [pinching(0, 1)]);
  step(0.13, [pinching(-0.17, 1)]);
  assert.ok(toy.draw > 0.16);
  step(0.1, [pinching(-0.17, 0)]);
  assert.equal(toy.state, 'run');
  assert.ok(toy.s > 0);
  step(10);
  assert.equal(toy.state, 'rest');
  assert.equal(toy.s, 0);
  pad();
  assert.equal(r.phase, 'in');
  assert.equal(r.count, 0);
  assert.equal(r.awards, 1);
  instance.dispose();
});

test('four replays award all body styles and previously earned cars can return to the straight', () => {
  const { state, step, hand, pad, instance } = rig();
  const { race, pit, scale, y, glassZ } = state;
  const idle = [{ id: 'right', x: 0.3, y: 0.18, z: 0.5 }];
  for (let round = 0; round < 4; round++) {
    if (round) step(2.3, idle);
    step(1.2, [hand(0), hand(1, 'right')]);
    pad();
    step(50, idle);
    assert.equal(race.phase, 'prize');
    assert.equal(race.prize, round);
    assert.equal(race.awards, round + 1);
    if (round < 3) pad();
  }
  const slot = (index) => ({
    id: 'left',
    x: (index - 1.5) * 0.11 * scale,
    y: y + 0.08 * scale,
    z: glassZ + (pit - 0.151) * scale,
    active: true,
    start: true,
  });
  step(dt, [slot(1)]);
  assert.equal(race.prize, 1);
  assert.equal(race.awards, 4);
  instance.dispose();
});
