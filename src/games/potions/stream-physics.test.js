import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlight, startFlight, advanceFlight, emitLiquid, sampleFlight, traceStream, distanceFallen } from './stream-physics.js';

const lip = { x: 0, y: 0.6, z: 0.1 };

test('flight crosses the mouth before the receiver fills, and a longer fall delays contact', () => {
  const f = createFlight();
  let previous = 0;
  for (const gap of [0.012, 0.2, 0.5]) {
    startFlight(f, lip, 2, gap, 0.18);
    assert.ok(f.mouthTime < f.duration && f.duration > previous);
    assert.ok(Math.abs(distanceFallen(f.speed, f.mouthTime) - gap) < 1e-8);
    assert.ok(Math.abs(distanceFallen(f.speed, f.duration) - gap - 0.18) < 1e-8);
    previous = f.duration;
    for (let i = 0; i < 45; i++) {
      emitLiquid(f, 1 / 90, lip, 2, 2 - f.volume);
      advanceFlight(f, 1 / 90, 0.18);
      if (f.time < f.duration) {
        assert.equal(f.landed, 0);
        assert.equal(f.impact, false);
      }
    }
    assert.ok(f.landed > 0 && f.landed < f.volume);
  }
});

test('a glugging transfer stops at the requested volume and drains exactly once after cut-off', () => {
  for (const hz of [30, 72, 90, 120]) {
    const dt = 1 / hz;
    const f = createFlight();
    startFlight(f, lip, 2.1, 0.32, 0.2);
    let sent = 0, landed = 0, glugs = 0, lastDrops = 0, detached = false;
    for (let i = 0; i < 3 * hz; i++) {
      if (f.feeding) {
        sent += emitLiquid(f, dt, lip, 2.1, 2 - sent);
        if (f.glug) glugs++;
      }
      advanceFlight(f, dt, 0.2 - 0.04 * landed);
      assert.ok(f.landed >= landed && f.landed <= sent);
      landed = f.landed;
      if (sent >= 2) f.feeding = false;
      if (f.live && f.tail > f.head) {
        assert.ok(landed < sent);
        detached = true;
      }
      if (f.lastDrop) lastDrops++;
    }
    assert.ok(glugs > 1 && detached);
    assert.equal(lastDrops, 1);
    assert.equal(landed, 2);
    assert.equal(f.live, false);
  }
});

test('the falling tail remembers the emitting hand after ring buffer reuse and release', () => {
  const f = createFlight();
  const p = { ...lip };
  startFlight(f, p, 0.55, 0.45, 0.15);
  for (let i = 1; i <= 300; i++) {
    p.x = i / 1000;
    emitLiquid(f, 0.01, p, 0.55, 4 - f.volume);
    advanceFlight(f, 0.01, 0.15);
  }
  f.feeding = false;
  p.x = -2;
  advanceFlight(f, 0.01, 0.15);
  assert.ok(Math.abs(sampleFlight(f, 0.115).x - 0.2895) < 1e-6);
  assert.equal(sampleFlight(f, 0.01).x, 0.3);
  startFlight(f, p, 1, 0.08, 0.1);
  assert.equal(sampleFlight(f, 0).x, -2);
  assert.equal(f.volume, 0);
  assert.equal(f.landed, 0);
});

test('contact follows the glugs in flight, with separate arrivals for the two tail beads', () => {
  for (const hz of [30, 72, 90, 120]) {
    const f = createFlight();
    startFlight(f, lip, 2, 0.32, 0.18);
    let first = 0, surges = 0, beads = 0;
    for (let i = 0; i < 2 * hz; i++) {
      if (i === hz) f.feeding = false;
      if (f.feeding) emitLiquid(f, 1 / hz, lip, 2, 4 - f.volume);
      advanceFlight(f, 1 / hz, 0.18);
      if (f.firstContact) first++;
      if (f.surge) surges++;
      if (f.bead) beads++;
      if (f.arrivalFlow) {
        assert.ok(f.impact && !f.bead);
        assert.equal(f.arrivalFlow, sampleFlight(f, f.duration).flow);
      }
      if (!f.impact) assert.ok(!f.firstContact && !f.surge && !f.bead);
    }
    assert.equal(first, 1);
    assert.ok(surges >= 3);
    assert.equal(beads, 2);
  }
});

test('a final emission and a stop in the same update only advance the flight once', () => {
  const f = createFlight();
  const dt = 1/72;
  startFlight(f, lip, 2.7, 0.25, 0.16, 1);
  emitLiquid(f, dt, lip, 2.7, 0.01);
  f.feeding = false;
  advanceFlight(f, dt, 0.16);
  assert.equal(f.time, dt);
  assert.equal(f.age, 0);
  assert.equal(f.tail, 0);
  advanceFlight(f, dt, 0.16);
  assert.equal(f.time, 2*dt);
  assert.equal(f.age, dt);
});

test('viscosity stretches the cut-off but every recipe delivers exactly the committed amount', () => {
  for (const hz of [30, 72, 90, 120]) {
    let previous = Infinity;
    for (const viscosity of [0, 0.5, 1]) {
      const dt = 1/hz;
      const f = createFlight();
      startFlight(f, lip, 2.6, 0.43, 0.19, viscosity);
      let last = 0;
      for (let i = 0; i < hz * 2; i++) {
        if (f.feeding) {
          emitLiquid(f, dt, lip, 2.6, 2 - f.volume);
          if (f.volume >= 2) f.feeding = false;
        }
        const before = f.landed;
        advanceFlight(f, dt, 0.19);
        assert.ok(f.landed >= before && f.landed <= f.volume);
        if (f.age === dt && f.live) {
          assert.ok(f.separation > 0 && f.separation < previous);
          previous = f.separation;
        }
        if (f.lastDrop) last++;
      }
      assert.equal(last, 1);
      assert.equal(f.landed, 2);
    }
  }
});

test('a moving lip feeds a tilted receiver through its opening and stays inside the throat', () => {
  const f = createFlight();
  const p = { ...lip };
  const out = {};
  const mouth = { x: -0.03, y: 0.2, z: 0.12 };
  const up = { x: 0.6, y: 0.8, z: 0 };
  const end = { x: mouth.x - 0.12, y: mouth.y - 0.16, z: mouth.z + 0.014 };
  const inside = Math.hypot(0.20, 0.014);
  startFlight(f, p, 2, p.y - mouth.y, inside, 0.5);
  for (let i = 0; i < 80; i++) {
    p.x += 0.001;
    emitLiquid(f, 1/90, p, 2, 4 - f.volume);
    advanceFlight(f, 1/90, inside);
  }
  assert.ok(sampleFlight(f, 0.1).vx > 0.08);
  for (const [age, expected] of [[0, p], [f.mouthTime, mouth], [f.duration, end]]) {
    traceStream(f, age, mouth, up, end, out);
    assert.ok(Math.hypot(out.x - expected.x, out.y - expected.y, out.z - expected.z) < 1e-6);
  }
  for (let i = 1; i <= 100; i++) {
    traceStream(f, f.mouthTime + (f.duration - f.mouthTime) * i / 100, mouth, up, end, out);
    const depth = (mouth.x - out.x) * up.x + (mouth.y - out.y) * up.y;
    const offset = Math.hypot(out.x - mouth.x + depth * up.x, out.y - mouth.y + depth * up.y, out.z - mouth.z);
    if (depth <= 0.037) assert.ok(offset + 0.007 < 0.0165);
  }
  // A tracking jump cannot launch the new strand sideways.
  emitLiquid(f, 1/90, { ...p, x: 1 }, 2, 1);
  assert.equal(sampleFlight(f, 0).vx, 0);
});
