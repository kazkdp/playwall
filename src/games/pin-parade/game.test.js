import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, STEP, HALF, GATE, R, advance, newLane, take, release, spawn, sweep, formation } from './lane.js';
import { playHands } from './hands.js';

function run(s, seconds, hz = 90) {
  for (let i = 0; i < Math.round(hz * seconds); i++) advance(s, 1 / hz);
}

function roll(s, x = 0, vx = 0, vz = -0.16) {
  const b = take(s, s.docks[0], 'left');
  assert.ok(b);
  b.x = x;
  assert.ok(release(s, b, vx, vz));
  return b;
}

function empty() {
  const s = newLane();
  s.phase = 'play';
  s.pins[0].mode = 'off';
  s.wave = 19;
  return s;
}

test('lane, returns and Home clear each other on small, tall, wide and default walls', () => {
  for (const width of [0.6, 0.75, 1.1, 2.8])
    for (const height of [0.4, 0.66, 1.8]) {
      for (const z of [0.53, 0.79, 0.96])
        for (const center of [0.95, 1.36, 1.55]) {
          const fit = layout(width, height, { y: 0.24, z }, -0.018, -center);
          const { x, y, front, scale } = fit;
          assert.ok(Math.abs(x) + HALF * scale < width * 0.5);
          assert.ok(y >= -0.5 * height && y + 0.42 * scale < 0.5 * height);
          assert.ok(y < 0.24);
          const s = newLane(front);
          for (const d of s.docks) {
            const handX = x + d.x * scale;
            const dy = y + d.y * scale - (Math.min(1.4, center) - center);
            assert.ok(Math.hypot(width * 0.5 + 0.045 - handX, dy) > 0.22, 'Home ring keeps its reserved area');
            assert.ok(Math.abs(d.x) - R > HALF);
            const distance = z - (d.z * scale + fit.glass);
            assert.ok(distance >= 0.29 && distance < 0.44);
          }
        }
    }
});

test('an idle grab, a backward gesture or an invalid release cannot start a round', () => {
  const s = newLane();
  for (const vz of [0, 0.3, NaN]) {
    const b = take(s, s.docks[0], 'left');
    assert.equal(release(s, b, 0, vz), false);
    run(s, 0.5);
    assert.equal(s.phase, 'idle');
    assert.equal(b.mode, 'off');
  }
});

test('gentle and fast forward rolls get identical speed, with controllable hook', () => {
  const shots = [-0.035, -2].map((v) => {
    const s = newLane();
    const b = roll(s, 0, 0, v);
    run(s, 1.4);
    return b;
  });
  assert.equal(shots[0].mode, 'roll');
  assert.equal(shots[0].vz, shots[1].vz);
  assert.ok(shots[0].vz < 0);
  const s = newLane();
  const b = roll(s, 0, 0.15);
  run(s, 1.45);
  assert.ok(b.spin > 0 && b.x > 0);
  const speed = Math.hypot(b.vx, b.vz);
  run(s, 0.1);
  assert.ok(Math.hypot(b.vx, b.vz) < speed);
});

test('controller and palm can take separate balls, tracking loss cancels only that side', () => {
  const s = newLane(),
    fit = { scale: 1, x: 0, y: 0, glass: 0 };
  const a = { id: 'left', active: true, ...s.docks[0] };
  const b = { id: 'right', hand: true, shape: { palm: { ...s.docks[1] }, curl: 0.73 } };
  const input = (hands) => playHands(s, fit, hands, 1 / 72);
  input([a, b]);
  assert.deepEqual(
    s.balls.slice(0, 2).map((q) => q.owner),
    ['left', 'right'],
  );
  input([b]);
  assert.equal(s.balls[0].mode, 'off');
  assert.equal(s.phase, 'idle');
  b.shape.palm.z -= 0.04;
  input([b]);
  for (let i = 0; i < 22; i++) input([b]);
  b.shape.curl = 0.12;
  input([b]);
  assert.equal(s.phase, 'count', 'a slow push, pause and open still rolls');
  assert.equal(s.balls[1].mode, 'feed');
  assert.equal(input([]), false);
  run(s, 0.5);
  assert.ok(take(s, s.docks[1], 'right'));
  input([{ ...b, shape: null }]);
  assert.equal(s.balls.filter((q) => q.mode === 'held').length, 0);
});

test('swept contact finds a crossing between samples and ignores receding shots', () => {
  assert.ok(Math.abs(sweep(0, 0.4, 0, -0.8, 0.1) - 0.375) < 1e-8);
  assert.equal(sweep(0, 0.4, 0, 0.8, 0.1), -1);
  assert.equal(sweep(0.21, 0.4, 0, -0.8, 0.1), -1);
  const s = empty(),
    pin = spawn(s, 'classic', 0, -0.42),
    ball = roll(s);
  Object.assign(ball, { mode: 'roll', z: -0.25, y: 0, vz: -55 });
  advance(s, STEP);
  assert.ok(pin.vz < -1 && pin.omega > 0);
});

test('first impact carries momentum through a triangle and scores exactly once per pin', () => {
  const events = [];
  const s = newLane(0.45, (type, p) => events.push([type, p?.id, p?.chain]));
  const b = roll(s);
  run(s, 0.8);
  assert.equal(s.phase, 'count');
  run(s, 1.6);
  assert.equal(s.knocked, 6);
  assert.equal(b.source.hits, 6);
  assert.ok(events.some(([e, , chain]) => e === 'fall' && chain >= 2));
  assert.equal(events.filter(([e]) => e === 'strike').length, 1);
  const score = s.score;
  assert.ok(score > 135);
  run(s, 1.1);
  assert.equal(s.score, score);
});

test('glancing impacts wobble then recover, and distant pins stay standing', () => {
  const s = empty(),
    p = spawn(s, 'heavy', 0, -0.55);
  const q = spawn(s, 'classic', 0.2, -0.5);
  const b = roll(s);
  Object.assign(b, { mode: 'roll', z: p.z + 0.11, y: 0, vz: -0.12 });
  run(s, 0.14);
  assert.ok(Math.abs(p.angle) > 0);
  b.mode = 'off';
  run(s, 2);
  assert.equal(p.mode, 'walk');
  assert.ok(Math.abs(p.angle) < 0.01);
  assert.equal(q.mode, 'walk');
  assert.equal(s.score, 0);
});

test('two balls exchange momentum and a rail absorbs most lateral speed', () => {
  const s = empty(),
    a = roll(s),
    b = take(s, s.docks[1], 'right');
  release(s, b, 0, -0.22);
  Object.assign(a, { mode: 'roll', x: 0, z: 0, y: 0, vz: -2 });
  Object.assign(b, { mode: 'roll', x: 0, z: -0.111, y: 0, vz: -0.2 });
  advance(s, STEP);
  assert.ok(b.vz < a.vz);
  Object.assign(a, { x: HALF - R - 0.001, vx: 1 });
  advance(s, STEP);
  assert.ok(a.vx < 0 && a.vx > -0.4);
  assert.ok(a.x <= HALF - R);
});

test('formations fit between rails and the timed procession reaches every type', () => {
  for (const name of ['triangle', 'pair', 'line', 'mixed', 'royal', 'guards', 'rush', 'diagonal', 'cluster']) {
    const s = empty();
    formation(name, (kind, x, z) => {
      const p = spawn(s, kind, x, z);
      assert.ok(Math.abs(x) + p.r < HALF);
    });
    assert.ok(s.pins.some((p) => p.mode === 'walk'));
  }
  const s = newLane(),
    seen = new Set();
  roll(s);
  for (let i = 0; i < 46 * 72; i++) {
    advance(s, 1 / 72);
    for (const p of s.pins) if (p.mode === 'walk') seen.add(p.kind);
    assert.ok(s.pins.filter((p) => p.mode === 'escape').length <= 4);
    if (s.elapsed < 35 - 1e-7) assert.equal(s.boss, 0);
  }
  assert.equal(s.wave, 19);
  assert.equal(seen.size, 6);
  assert.ok(s.escapes > 0);
  assert.equal(s.phase, 'play');
  run(s, 0.3);
  assert.equal(s.phase, 'prize');
  assert.equal(s.elapsed, 45);
});

test('an escaped team member prevents the clean sweep bonus, then returns home', () => {
  const s = empty(),
    team = { left: 2, lost: false };
  const p = spawn(s, 'classic', -0.18, s.front, team);
  spawn(s, 'gold', 0, -0.48, team);
  roll(s);
  run(s, 1);
  assert.equal(p.mode, 'escape');
  assert.equal(s.escapes, 1);
  assert.equal(s.score, 100);
  run(s, 2.6);
  assert.equal(p.mode, 'off');
});

test('the Kingpin needs three distinct rolls, and recoils through his escort', () => {
  const s = empty();
  s.elapsed = 35;
  s.boss = 3;
  const king = spawn(s, 'king', 0, GATE + 0.38);
  for (let i = 1; i <= 3; i++) {
    if (i === 3) spawn(s, 'classic', 0, king.z - 0.27);
    roll(s);
    run(s, 0.94);
    assert.equal(king.hits, i);
    assert.equal(s.boss, 3 - i);
    if (i < 3) assert.equal(king.mode, 'walk');
  }
  assert.equal(king.mode, 'down');
  assert.ok(s.score >= 510);
});

test('replay clears the previous round, spent balls and prize state', () => {
  const s = newLane();
  roll(s);
  run(s, 48, 30);
  assert.equal(s.phase, 'prize');
  assert.ok(s.score > 0);
  s.wind = 3;
  roll(s);
  assert.equal(s.round, 2);
  assert.equal(s.phase, 'count');
  for (const key of ['elapsed', 'score', 'knocked', 'escapes', 'wave', 'boss', 'wind']) assert.equal(s[key], 0);
  assert.equal(s.balls.filter((b) => b.mode !== 'off').length, 1);
  assert.ok(s.pins.every((p) => p.mode === 'off'));
  run(s, 1.3);
  assert.equal(s.pins.filter((p) => p.mode === 'walk').length, 6);
});

test('30, 72, 90 and 120 Hz agree over a full round with simultaneous moving balls', () => {
  function trial(hz) {
    const s = newLane();
    let peak = 0;
    for (let i = 0; i < 47 * hz; i++) {
      if (i % (hz / 2) === 0 && s.phase !== 'prize') roll(s, Math.sin(i / hz) * 0.16);
      advance(s, 1 / hz);
      peak = Math.max(peak, s.balls.filter((b) => b.mode === 'roll').length);
      for (const p of s.bodies)
        if (p.live) {
          assert.ok(Number.isFinite(p.x + p.y + p.z + p.vx + p.vz));
          assert.ok(Math.abs(p.x) + p.r <= HALF + 1e-7);
        }
    }
    assert.ok(peak >= 2);
    return [s.score, s.knocked, s.escapes, s.boss, s.phase];
  }
  const expected = trial(30);
  for (const hz of [72, 90, 120]) assert.deepEqual(trial(hz), expected);
});

const fit = { scale: 1, x: 0, y: 0, glass: 0 };

test('a pinched ball follows the finger pads but opening the fingers alone cannot throw it', () => {
  const s = newLane(),
    palm = { ...s.docks[0] },
    tip = { ...palm, y: palm.y + 0.04 };
  const shape = { palm, tip, pinch: 0.94, curl: 0.28 };
  const frame = () => playHands(s, fit, [{ id: 'left', hand: true, shape }], 1 / 90);
  frame();
  const b = s.balls[0];
  tip.x += 0.035;
  for (let i = 0; i < 12; i++) frame();
  assert.equal(b.x, tip.x);
  assert.ok(b.y < tip.y);
  tip.z -= 0.046;
  shape.pinch = 0.1;
  frame();
  assert.equal(b.mode, 'off');
  assert.equal(s.phase, 'idle');
});

test('cupped grip follows palm orientation and ignores thumb release while curled', () => {
  const s = newLane(),
    palm = { ...s.docks[1] };
  const shape = { palm, normal: { x: 0, y: 1, z: 0 }, pinch: 0, curl: 0.68 };
  const frame = (end) => playHands(s, fit, [{ id: 'right', hand: true, shape, end }], 1 / 72);
  frame(false);
  for (let i = 0; i < 8; i++) frame(false);
  assert.ok(s.balls[0].y > palm.y + 0.03);
  shape.pinch = 0.91;
  frame(false);
  shape.pinch = 0.15;
  frame(true);
  assert.equal(s.balls[0].mode, 'held');
  for (let i = 0; i < 8; i++) {
    palm.z -= 0.008;
    frame(false);
  }
  shape.curl = 0.1;
  frame(false);
  assert.equal(s.phase, 'count');
});

test('opening roll travels during all three lights and reaches the deck from its release height', () => {
  const s = newLane(),
    b = take(s, s.docks[1], 'right');
  b.x = 0.1;
  b.y = 0.24;
  release(s, b, 0, -0.2);
  let z = b.z;
  for (let i = 0; i < 10; i++) {
    advance(s, 0.1);
    assert.ok(b.z < z);
    assert.equal(b.x, 0.1);
    assert.equal(s.phase, 'count');
    if (i === 0) assert.ok(b.y > R && b.y < 0.24);
    z = b.z;
  }
  assert.equal(b.mode, 'roll');
});

test('changing the nearest pin cannot redirect the same release', () => {
  function line(x) {
    const s = empty();
    spawn(s, 'classic', x, -1.35);
    const b = roll(s, 0.055, 0.015);
    run(s, 0.4);
    return [b.x, b.z, b.vx, b.vz];
  }
  assert.deepEqual(line(-0.04), line(0.115));
});
