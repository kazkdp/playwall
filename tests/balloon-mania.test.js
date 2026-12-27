import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const GAME_DIR = new URL('../src/games/balloon-mania/', import.meta.url).pathname;
test('balloon-mania obeys Quest 3 single-pass rules (no transmission or banned APIs)', () => {
  const files = readdirSync(GAME_DIR).filter((n) => n.endsWith('.js'));
  const banned =
    /transmission\s*:|MinMaxSoftOcclusion|ShadowCatcher|DepthOccludable|EnvironmentRaycastSystem|localClippingEnabled|Havok/;
  for (const file of files) {
    const src = readFileSync(join(GAME_DIR, file), 'utf8');
    assert.doesNotMatch(src, banned, `${file} uses a banned Quest 3 API`);
  }
});
import { contact, createFlight } from '../src/games/balloon-mania/flight.js';
import { createAudioEngine } from '../src/games/balloon-mania/audio.js';
const room = { x0: -2.5, x1: 2.5, z0: 0, z1: 5, floorY: -1.5, ceilY: 1, width: 1.1, height: 0.7 };
const head = { x: 0, y: 0, z: 2.5 };
function seeded(seed = 3) {
  return createFlight(() => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
}
test('80 balloons spread through the room and respect the head and walls', () => {
  for (const seed of [1, 6, 12]) {
    const f = seeded(seed);
    let sum = 0;
    for (let i = 1; i <= 1440; i++) {
      f.step(1 / 72, room, head, [], [], undefined, 80);
      if (i === 576) assert.ok(f.balls.filter((b) => b.z > 2.5).length > 80 / 3);
      if (i <= 576) continue;
      const cells = new Set();
      for (const { x, y, z, r } of f.balls) {
        assert.ok(x >= -2.5 + r && x <= 2.5 - r && y >= -1.5 + r && y <= 1 - r && z >= r && z <= 5 - r);
        assert.ok(Math.hypot(x, y, z - 2.5) > 0.44999);
        cells.add(Math.floor((x + 2.5) * 0.6) + 3 * Math.floor((y + 1.5) * 1.2) + 9 * Math.floor(z * 0.6));
      }
      sum += cells.size;
    }
    assert.ok(sum / 864 >= 20);
    assert.equal(f.balls.length, 80);
  }
});
test('free-standing wall supports negative z, visits follow a seated head and avoid furniture', () => {
  const f = seeded(),
    s = { ...room, z0: -2, z1: 3 },
    seat = { x: 0, y: -0.6, z: 1 };
  const sofa = { min: [-0.8, -1.5, 0.3], max: [0, -0.4, 1.7] };
  let visits = 0;
  for (let i = 0; i < 2400; i++) {
    f.step(1 / 60, s, i < 120 ? head : seat, [sofa]);
    for (const b of f.balls)
      if (i > 500 && b.cell === -1 && b.age === 0) {
        visits++;
        assert.ok(b.tx >= 0.2 || b.tz <= 0.1 || b.tz >= 1.9 || b.tx <= -1);
        assert.ok(b.ty < -0.59);
      }
  }
  assert.ok(visits > 0);
  assert.ok(Math.abs(f.eye + 0.6) < 0.001);
  assert.ok(f.balls.some((b) => b.z < -0.5));
});
test('slow finger and slap contact the skin, including between frames, with no air push', () => {
  const b = { x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, r: 0.15 },
    p = (x) => ({ x, y: 0, z: 0 });
  for (const speed of [0.1, 3]) assert.ok(contact(b, p(0.15), p(0.15 + speed / 72)));
  assert.ok(contact(b, p(0.2), p(-0.2)));
  assert.equal(contact(b, p(0.25), p(0.3)), undefined);
});
test('controller buzzes once, final dent precedes refill, leaving clears flight', () => {
  const f = seeded();
  let hits = 0,
    buzz = 0,
    finals = 0;
  const run = (hands = []) =>
    f.step(0.01, room, head, [], hands, (_, last) => {
      hits++;
      if (last) finals++;
    });
  for (let i = 0; i < 350; i++) run();
  assert.equal(f.balls.length, 40);
  for (let i = 0; i < 200 && f.balls.length; i++) {
    const b = f.balls[0];
    if (!b.dent)
      run([
        {
          id: 'left',
          x: b.x,
          y: b.y,
          z: b.z,
          buzz() {
            buzz++;
          },
        },
      ]);
    else run();
    if (hits < 40) assert.equal(f.round, 1);
  }
  assert.equal(hits, 40);
  assert.equal(finals, 1);
  assert.equal(buzz, 40);
  assert.equal(f.balls.length, 0);
  for (let i = 0; i < 90; i++) run();
  assert.equal(f.round, 2);
  f.clear();
  assert.equal(f.balls.length, 0);
});
test('spatial audio caps voices at six and releases all on exit', () => {
  let voices = 0;
  const param = () => ({
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  });
  const node = () => ({
    connect(n) {
      return n;
    },
    disconnect() {},
    gain: param(),
    frequency: param(),
    positionX: {},
    positionY: {},
    positionZ: {},
    start() {
      voices++;
    },
    stop(t) {
      if (t === undefined) voices--;
    },
  });
  const context = { currentTime: 1, createGain: node, createOscillator: node, createPanner: node };
  const audio = createAudioEngine(() => ({ context, getInput: node }));
  for (let i = 0; i < 10; i++) audio.pop(head, 0.15);
  assert.equal(voices, 6);
  audio.dispose();
  audio.pop(head, 0.15);
  assert.equal(voices, 0);
});
