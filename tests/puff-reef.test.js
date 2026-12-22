import test from 'node:test';
import { launchPose, perch, PIN_RADIUS } from '../src/games/puff-reef/flight.js';
import { round, playRound, pins, SECONDS } from '../src/games/puff-reef/round.js';
import assert from 'node:assert/strict';
import {
  advance,
  bellows,
  BITE_TIME,
  dive,
  encounter,
  layout,
  length,
  LIMIT,
  radius,
  readPress,
  section,
  STROKE,
} from '../src/games/puff-reef/dive.js';

const close = (x, target, tolerance = 0.001) =>
  assert.ok(Math.abs(x - target) < tolerance, `${x} expected within ${tolerance} of ${target}`);
const top = layout(1.1, 0.66, { x: 0, y: 0.24, z: 0.772 }, -1.36).pump;
const palm = (id, stroke, dx = 0) => ({
  id,
  hand: true,
  shape: {
    palm: { x: top.x + dx, y: top.y + 0.015 - stroke * STROKE, z: top.z },
  },
});
function press(b, hands, frames = 40) {
  for (let i = 0; i < frames; i++) readPress(b, 1 / 90, top, hands);
}
function swim(s, seconds, pressure, hz = 90) {
  for (let i = 0; i < Math.round(seconds * hz); i++) advance(s, 1 / hz, pressure);
}

test('the raised pump clears the default window and leaves the old central hand position free', () => {
  const eye = { x: 0, y: 0.24, z: 0.772 };
  // Project the highest and farthest limits of the padded plate onto the glass.
  const scale = (eye.z + 0.018) / (eye.z - (top.z - 0.107));
  assert.ok(eye.y + (top.y + 0.005 - eye.y) * scale < -0.66 / 2);
  assert.ok(top.x - 0.13 > 0);
  assert.ok(Math.hypot(top.x, eye.z - top.z) < 0.54);
  const b = bellows();
  press(b, [palm('left', 0.5, -top.x)]);
  assert.equal(b.owner, null);
  press(b, [palm('left', 0.5, -0.08)]);
  close(b.pressure, 0.5);
});

test('narrow walls keep the pump centre and both palm offsets outside home-ring capture', () => {
  for (const width of [0.6, 0.75, 1.1, 2.8]) {
    for (const x of [-0.12, 0, 0.12]) {
      const { pump } = layout(width, 0.4, { x, y: 0.47, z: 0.65 }, -1.1);
      const ringX = width / 2 + 0.045;
      assert.ok(pump.x > 0 && ringX - (pump.x + 0.05) > 0.22);
    }
  }
});

test('a prize crosses the wall once and lands within reach, clear of the pump and home ring', () => {
  for (const [width, height] of [
    [0.6, 0.4],
    [1.1, 0.66],
    [2.8, 1.8],
  ]) {
    for (const eye of [
      { x: -0.12, y: -0.22, z: 0.48 },
      { x: 0, y: 0.24, z: 0.772 },
      { x: 0.12, y: 0.37, z: 1.18 },
    ]) {
      const { pump } = layout(width, height, eye, -1.36);
      const end = perch(eye, pump);
      assert.ok(end.z > PIN_RADIUS);
      assert.ok(Math.hypot(eye.x - end.x, eye.y - end.y, eye.z - end.z) < 0.55);
      assert.ok(pump.x - end.x > 0.13 + PIN_RADIUS);
      assert.ok(width / 2 + 0.045 - end.x > 0.22 + PIN_RADIUS);
      const start = { x: width * 0.32, y: 0, z: -0.06 },
        out = {};
      assert.equal(launchPose(out, start, end, 0), 0);
      assert.deepEqual(out, start);
      for (let i = 1; i <= 90; i++) {
        const z = out.z;
        launchPose(out, start, end, i / 90);
        assert.ok(out.z >= z && out.z <= end.z + 1e-8);
      }
      for (const key of ['x', 'y', 'z']) close(out[key], end[key]);
    }
  }
});

test('continuous palm height, alternate hands, edge hysteresis and no push from below', () => {
  const b = bellows();
  press(b, [palm('left', 2)]);
  close(b.pressure, 0);
  press(b, [palm('left', 0.38)]);
  close(b.pressure, 0.38);
  press(b, [palm('left', 0.48, 0.15)]);
  close(b.pressure, 0.48);
  press(b, [palm('left', 0.28), palm('right', 1)]);
  close(b.pressure, 1);
  assert.equal(b.owner, 'right');
  press(b, [palm('right', 1, 0.23)]);
  close(b.pressure, 0);
  assert.equal(b.paused, false);
  press(b, [{ id: 'left', hand: false, ...top, y: top.y + 0.025 - STROKE / 2 }]);
  close(b.pressure, 0.5);
});

test('short tracking dropout preserves pressure, sustained loss pauses, opposite palm resumes', () => {
  const b = bellows();
  press(b, [palm('right', 0.94)]);
  press(b, [], 10);
  close(b.pressure, 0.94);
  assert.equal(b.paused, false);
  press(b, [palm('left', 0.5, 0.3)], 80);
  assert.equal(b.paused, true);
  close(b.pressure, 0.5, 0.003);
  press(b, [palm('left', 0.56)]);
  assert.equal(b.paused, false);
  close(b.pressure, 0.56);
});

test('waits for contact, inflates, rises, holds with jitter around half, then sinks', () => {
  const s = dive();
  swim(s, 6, 0);
  assert.equal(s.distance, 0);
  // Isolate drag from the low coral by swimming through the open pearl stretch.
  s.distance = 2.43;
  swim(s, 0.63, 1);
  assert.ok(s.fill > 0.98 && s.v > 0.32 && s.y > -0.01);
  swim(s, 0.85, 0.5);
  const y = s.y;
  for (let i = 0; i < 70; i++) advance(s, 1 / 72, i % 2 ? 0.54 : 0.46);
  close(s.y, y, 0.002);
  swim(s, 0.43, 0);
  assert.ok(s.fill < 0.01 && s.v < -0.29 && s.y < y - 0.07);
});

test('first four encounters can be cleared on the same continuous pressure curve at 20, 72 and 90 Hz', () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => encounter(i).kind),
    ['coral', 'arch', 'pearl', 'slot'],
  );
  for (const hz of [20, 72, 90]) {
    const s = dive();
    for (let i = 0; i < 17 * hz; i++) {
      const target = s.distance < 1.25 ? 0.145 : s.distance < 2.4 ? -0.17 : 0.178;
      advance(s, 1 / hz, 0.5 + 2.3 * (target - s.y) - 0.65 * s.v);
    }
    close(s.distance, 4.862);
    assert.equal(s.caught, 8);
    assert.equal(s.bumps, 0);
  }
});

test('same opening rejects a puff and admits a released, still ascending fish', () => {
  const e = encounter(3);
  const half = (e.blocks[1].lo - e.blocks[0].hi) / 2;
  assert.ok(radius(0) < half && half < radius(1));
  assert.ok(length(1) > length(0));
  assert.ok(section(0.16, 0.14, 1) > 0 && section(0.16, 0.14, 0) === 0);
  const big = Object.assign(dive(), { started: true, distance: e.x, y: 0.16, fill: 1 });
  advance(big, 1 / 90, 1);
  assert.equal(big.bumps, 1);
  const s = Object.assign(dive(), { started: true, distance: e.x - 0.18, y: 0.123, fill: 1, v: 0.39 });
  swim(s, 15 / 90, 0);
  assert.ok(s.v > 0 && s.y > 0.15 && radius(s.fill) < half);
  swim(s, 1.3, 0.5);
  assert.ok(s.distance > e.x + 0.22);
  assert.equal(s.caught, 1);
  assert.equal(s.bumps, 0);
});

test('a bump nudges the fish to clearance, counts once, and does not auto-collect the pearl', () => {
  const s = Object.assign(dive(), { started: true, distance: 4.3, y: -0.24 });
  swim(s, 1.6, 0);
  assert.ok(s.distance > 4.57 && s.ouch === 0);
  close(s.y, 0.16, 0.01);
  assert.equal(s.caught, 0);
  assert.equal(s.bumps, 1);
  swim(s, 1, 1);
  assert.ok(s.fill > 0.8);
});

test('opposing currents work at neutral pressure, and each school responds to its preferred size', () => {
  for (const [i, sign] of [
    [5, 1],
    [10, -1],
  ]) {
    const s = Object.assign(dive(), { started: true, distance: encounter(i).x - 0.06, y: 0 });
    swim(s, 0.43, 0.5);
    assert.ok(s.v * sign > 0.18);
  }
  for (const [i, wanted, attempt] of [
    [9, 0, 0],
    [11, 1, 1],
  ]) {
    const response = (p) => {
      const s = Object.assign(dive(), {
        started: true,
        attempt,
        distance: encounter(i, attempt).x - 0.59,
        y: 0,
        fill: p,
      });
      swim(s, 0.75, p);
      return s.course.find((e) => e.i === i).reaction;
    };
    assert.ok(response(wanted) > 0.96);
    assert.equal(response(1 - wanted), 0);
  }
});

test('fork offers a broad side and a small treasure side, with clearance at every wall size', () => {
  for (const [w, h] of [
    [0.6, 0.4],
    [0.6, 1.8],
    [2.8, 0.4],
    [2.8, 1.8],
    [1.1, 0.66],
  ]) {
    const { unit, fishX } = layout(w, h, { x: 0, y: 0.24, z: 0.772 }, -1.36);
    assert.ok((Math.abs(fishX) + length(1)) * unit < w / 2);
    assert.ok(LIMIT * unit < h / 2);
  }
  for (const i of [6, 15]) {
    const e = encounter(i),
      b = e.blocks[0];
    const paths = [LIMIT - b.hi, b.lo + LIMIT].sort();
    assert.ok(paths[0] > radius(0) * 2 && paths[0] < radius(1) * 2 && paths[1] > radius(1) * 2);
    for (const p of e.pearls) {
      assert.ok(p.hidden && Math.abs(p.y) + radius(0) < LIMIT);
      assert.ok(p.y - radius(0) > b.hi || p.y + radius(0) < b.lo);
    }
  }
});

test('four consecutive rounds stay bounded, rotate routes and finish without stalls', () => {
  const s = round(7),
    visited = new Set(),
    courses = new Set(),
    results = [];
  const emit = (kind, detail) => {
    if (kind === 'finish') results.push(detail);
  };
  for (let j = 0; j < 4; j++) {
    let prev = 0;
    for (let i = 0; i < 72 * SECONDS; i++) {
      playRound(s, 1 / 72, 0.5 + 0.49 * Math.cos(i / 60), emit);
      assert.ok(s.distance > prev);
      assert.ok(Math.abs(s.y) + radius(s.fill) <= LIMIT + 1e-8);
      assert.ok(s.course.length <= 14);
      if (s.visitor) visited.add(s.visitor);
      if (i === 72 * 41) courses.add(s.course.map((e) => e.kind).join('-'));
      prev = s.distance;
    }
    for (let i = 0; i < 30; i++) playRound(s, 1 / 72, 0, emit);
    assert.equal(s.phase, 'prize');
    assert.equal(s.attempt, j);
    assert.equal(s.remaining, 0);
    assert.ok(s.distance > 20 && s.caught > 0 && s.bumps > 0);
    assert.equal(results.length, j + 1);
  }
  assert.equal(courses.size, 4);
  assert.deepEqual([...visited], ['turtle', 'whale', 'manta', 'shoal', 'octopus']);
});

test('filtered palm travel can coast through the elevated opening and catch its pearl', () => {
  for (const hz of [72, 90]) {
    const b = bellows();
    press(b, [palm('left', 0.99)]);
    const s = Object.assign(dive(), { started: true, distance: 4.245, fill: 0.99, y: 0.11, v: 0.38 });
    for (let i = 0; i < 1.65 * hz; i++) {
      const p = readPress(b, 1 / hz, top, [palm('left', i < 0.23 * hz ? 0 : 0.5)]);
      advance(s, 1 / hz, p);
    }
    assert.ok(s.distance > 4.64);
    assert.equal(s.caught, 1);
    assert.equal(s.bumps, 0);
  }
});

test('oyster protects its treasure when closed and permits the low route when open', () => {
  const e = encounter(7);
  for (const open of [true, false]) {
    const time = (10 * Math.PI + (open ? 0 : Math.PI)) / 1.66 - e.i * 2.3;
    const s = Object.assign(dive(), {
      started: true,
      time,
      swimTime: time,
      distance: e.x - 0.12,
      y: -0.18,
      fill: 0.5,
    });
    advance(s, 1 / 72, 0.5);
    assert.equal(s.bumps, open ? 0 : 1);
    assert.equal(!!s.bite, open);
    assert.equal(s.caught, 0);
    swim(s, BITE_TIME + 0.02, 0.5);
    assert.equal(s.caught, open ? 1 : 0);
  }
});

test('moving coral leaves room for an inflated fish and the jelly crosses both sides', () => {
  for (const i of [4, 13]) {
    const s = dive();
    s.distance = encounter(i).x - 0.65;
    let low = Infinity,
      high = -Infinity;
    for (let frame = 0; frame < 360; frame++) {
      advance(s, 1 / 72, 0);
      const [a, b] = s.course.find((e) => e.i === i).blocks;
      const center = b ? (a.hi + b.lo) / 2 : (a.hi + a.lo) / 2;
      low = Math.min(low, center);
      high = Math.max(high, center);
      if (b) assert.ok(b.lo - a.hi > 2 * radius(1));
      else assert.ok(Math.max(LIMIT - a.hi, a.lo + LIMIT) > 2 * radius(1));
    }
    assert.ok(low < -0.09 && high > 0.09);
  }
});

test('residual air affects both lift and size at the same hand height', () => {
  const heavy = Object.assign(dive(), { started: true, y: 0, fill: 0 });
  const full = Object.assign(dive(), { started: true, y: 0, fill: 1 });
  for (const s of [heavy, full]) advance(s, 1 / 72, 0.5);
  assert.ok(full.v > 0 && heavy.v < 0);
  assert.ok(radius(full.fill) > radius(heavy.fill));
});

test('food is seen, pulled toward the mouth and counted once on swallowing at each frame rate', () => {
  const pearl = encounter(2).pearls[0];
  for (const hz of [20, 72, 90]) {
    const s = Object.assign(dive(), { started: true, distance: pearl.x - 0.34, y: pearl.y, fill: 0.5 });
    const sounds = [];
    const tick = () => advance(s, 1 / hz, 0.5, (kind, value) => sounds.push([kind, value]));
    tick();
    assert.ok(s.appetite > 0 && !s.bite);
    for (let i = 0; i < hz && !s.bite; i++) tick();
    assert.ok(s.bite && s.bite.x > length(0.5));
    assert.equal(s.bite.y, pearl.y);
    assert.equal(s.caught, 0);
    assert.deepEqual(sounds, [['slurp', undefined]]);
    for (let i = 0; i < hz && s.bite; i++) tick();
    assert.equal(s.caught, 1);
    assert.ok(s.joy > 0.9);
    for (let i = 0; i < hz; i++) tick();
    assert.deepEqual(sounds, [
      ['slurp', undefined],
      ['pearl', 1],
    ]);
  }
});

test('swimming past food or brushing it with the tail gives no reward', () => {
  const e = encounter(2);
  for (const [distance, y] of [
    [e.x - 0.25, -0.06],
    [e.x + 0.005, e.pearls[0].y],
  ]) {
    const s = Object.assign(dive(), { started: true, distance, y, fill: 0.5 });
    swim(s, 1.33, 0.5);
    assert.equal(s.bite, null);
    assert.equal(s.caught, 0);
  }
});

test('only a clean tight route opens the extra pearl string, on either side', () => {
  for (const i of [6, 15]) {
    const e = encounter(i);
    for (const path of ['tight', 'wide', 'bump']) {
      const y = path === 'tight' ? 0.342 * e.side : path === 'wide' ? -0.225 * e.side : 0;
      const s = Object.assign(dive(), { started: true, distance: e.x - 0.42, fill: 0.5, y });
      const notes = [];
      let opened = 0;
      for (let n = 0; n < 72 * 3 && s.distance < e.x + 0.33; n++) {
        advance(s, 1 / 72, 0.5, (kind, n) => {
          if (kind === 'pearl') notes.push(n);
          if (kind === 'passage') opened++;
        });
      }
      const fork = s.course.find((f) => f.i === i);
      assert.equal(opened, path === 'tight' ? 1 : 0);
      assert.equal(fork.pearls.length, opened ? 7 : 3);
      assert.equal(s.bumps, path === 'bump' ? 1 : 0);
      if (!opened) {
        assert.equal(s.caught, 0);
        continue;
      }
      assert.deepEqual(notes.slice(0, 3), [1, 2, 3]);
      for (let j = 0; j < 72 * 4 && s.distance < e.x + 1.32; j++) {
        const progress = Math.max(0, Math.min(1, (s.distance - e.x - 0.37) / 0.69));
        const goal = e.side * (0.318 - 0.17 * progress * progress);
        advance(s, 1 / 72, 0.5 + 2.3 * (goal - s.y) - 0.65 * s.v);
      }
      assert.equal(s.caught, 7);
      assert.equal(s.bumps, 0);
    }
  }
});

test('visits and festival wait for the first press and fade without resetting the swim', () => {
  const s = dive(),
    cues = [];
  swim(s, 57, 0);
  assert.equal(s.swimTime, 0);
  assert.equal(s.visitor, null);
  assert.equal(s.festival, 0);
  const tick = () =>
    advance(s, 1 / 72, 0.5, (kind) => {
      if (kind === 'festival' || kind === 'whale') cues.push(kind);
    });
  for (let i = 0; i < 72 * 54; i++) tick();
  assert.equal(s.festival, 1);
  const distance = s.distance;
  for (let i = 0; i < 72 * 12; i++) tick();
  assert.equal(s.festival, 0);
  assert.ok(s.distance > distance);
  assert.deepEqual(cues, ['whale', 'festival']);
});

test('inflating into the lip of the slot interrupts a bite before any pearl note or reward', () => {
  for (const hz of [20, 72, 90]) {
    const s = Object.assign(dive(), { started: true, distance: encounter(3).x - 0.164, fill: 0.5, y: 0.16 });
    const sounds = [];
    for (let i = 0; i < hz; i++) advance(s, 1 / hz, i ? 1 : 0.5, (kind) => sounds.push(kind));
    assert.deepEqual(sounds, ['slurp', 'bump']);
    assert.equal(s.caught, 0);
    assert.equal(s.bite, null);
    assert.equal(s.joy, 0);
    assert.equal(s.bumps, 1);
  }
});

test('a gentle press starts exactly 75 active seconds, a held pump cannot replay', () => {
  assert.equal(SECONDS, 75);
  for (const hz of [20, 72, 90]) {
    const s = round(),
      events = [];
    const tick = (p) => playRound(s, 1 / hz, p, (k) => events.push(k));
    for (let i = 0; i < 200; i++) tick(0.04);
    assert.equal(s.phase, 'ready');
    assert.equal(s.remaining, 75);
    tick(0.12);
    assert.equal(s.phase, 'swim');
    for (let i = 1; i < 75 * hz - 1; i++) tick(0.5);
    close(s.remaining, 1 / hz);
    assert.equal(s.result, null);
    tick(0.5);
    close(s.swimTime, 75);
    assert.equal(s.remaining, 0);
    const d = s.distance;
    for (let i = 0; i < hz; i++) tick(0.5);
    const result = s.result;
    assert.equal(s.phase, 'prize');
    assert.equal(s.distance, d);
    assert.equal(s.armed, false);
    assert.equal(events.filter((k) => k === 'finish').length, 1);
    assert.equal(events.filter((k) => k === 'tick').length, 5);
    tick(0);
    assert.equal(s.phase, 'prize');
    assert.equal(s.armed, true);
    tick(0.12);
    assert.equal(s.phase, 'swim');
    assert.equal(s.attempt, 1);
    assert.equal(s.result, null);
    assert.equal(s.caught, 0);
    assert.equal(s.bumps, 0);
    assert.equal(s.bite, null);
    assert.equal(s.best, result.score);
    close(s.remaining, 75 - 1 / hz);
    assert.equal(events.filter((k) => k === 'start').length, 2);
  }
});

test('inspecting a prize over the pump blocks replay until release and a fresh stroke', () => {
  const s = Object.assign(round(), {
    phase: 'swim',
    started: true,
    remaining: 0.01,
    caught: 14,
    pin: { holder: null },
  });
  const tick = (pressure) => playRound(s, 0.02, pressure);
  tick(0);
  assert.equal(s.armed, true);
  const result = s.result;
  s.pin.holder = 'left';
  for (const p of [0.9, 0, 0.6]) tick(p);
  s.pin.holder = null;
  tick(0.5);
  assert.equal(s.phase, 'prize');
  assert.equal(s.result, result);
  assert.equal(s.armed, false);
  tick(0);
  tick(0.3);
  assert.equal(s.phase, 'swim');
  assert.equal(s.result, null);
  assert.equal(s.best, 14);
});

test('pin thresholds are inclusive and only newly collected pins are reported', () => {
  const all = ['puff-reef/coral-star', 'puff-reef/moon-shell', 'puff-reef/royal-pip'];
  for (const [score, n] of [
    [0, 0],
    [4, 0],
    [5, 1],
    [13, 1],
    [14, 2],
    [23, 2],
    [24, 3],
    [40, 3],
  ]) {
    assert.deepEqual(pins(score), all.slice(0, n));
    const s = Object.assign(round(1.7, 14), { phase: 'swim', started: true, remaining: 0.01, caught: score });
    const results = [];
    playRound(s, 0.02, 0.5, (k, result) => {
      if (k === 'finish') results.push(result);
    });
    assert.deepEqual(results, [
      {
        gameId: 'puff-reef',
        seconds: 75,
        score,
        best: Math.max(14, score),
        record: score > 14,
        prizes: all.slice(0, n),
        newPrizes: all.slice(2, n),
      },
    ]);
  }
});

test('the final bite can win a pin after the bell without extra movement or a second catch', () => {
  const s = Object.assign(round(), {
    phase: 'swim',
    started: true,
    remaining: 0.02,
    caught: 4,
    distance: encounter(2).x - 0.13,
    y: 0.159,
    fill: 0.5,
  });
  const events = [];
  const tick = () => playRound(s, 0.05, 0.5, (k) => events.push(k));
  tick();
  const d = s.distance;
  assert.equal(s.remaining, 0);
  assert.ok(s.bite && !s.result);
  for (let i = 0; i < 19; i++) tick();
  assert.equal(s.distance, d);
  assert.deepEqual(events, ['slurp', 'pearl', 'pin', 'finish']);
  assert.equal(s.result.score, 5);
  assert.deepEqual(s.result.newPrizes, ['puff-reef/coral-star']);
});

test('gold is reachable with one filtered palm at 72 and 90 Hz, across all four courses', () => {
  for (const hz of [72, 90]) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const s = round(),
        b = bellows(),
        awards = [];
      s.attempt = attempt;
      const course = Array.from({ length: 17 }, (_, i) => encounter(i, attempt));
      const targets = {
        coral: 0.145,
        arch: -0.17,
        pearl: 0.159,
        slot: 0.16,
        oyster: -0.18,
        spire: 0.236,
        tunnel: -0.105,
        gate: -0.114,
      };
      for (let f = 0; f < 76 * hz && !s.result; f++) {
        const d = s.distance;
        const { kind, x, i } = course.find((e) => e.x + 0.34 > d) ?? {};
        const a = d - (d < 12 ? course[6] : course[15]).x;
        let y = targets[kind] ?? 0;
        if (kind === 'jelly') y = i < 8 ? -0.26 : 0.26;
        if (kind === 'fork') y = i < 8 ? 0.344 : -0.344;
        if (kind === 'up' || kind === 'down')
          y = (kind === 'up' ? 1 : -1) * Math.max(-0.125, Math.min(0.125, (d - x + 0.18) * 0.61));
        if (a > 0.34 && a < 1.3) y = (d < 12 ? 1 : -1) * (0.315 - 0.17 * Math.min(1, ((a - 0.33) / 0.69) ** 2));
        if (kind === 'finish' && a >= 1.3) y = -0.04 + (d - x + 0.16) * 0.29;
        const stroke = Math.min(1, Math.max(0, 0.5 + 3.4 * (y - s.y) - 0.77 * s.v));
        const p = readPress(b, 1 / hz, top, [palm('left', stroke)]);
        playRound(s, 1 / hz, p, (k, n) => {
          if (k === 'pin') awards.push(n);
        });
      }
      assert.ok(s.result.score >= 24, `course ${attempt}, ${hz} Hz scored ${s.caught}`);
      assert.deepEqual(awards, [0, 1, 2]);
    }
  }
});
