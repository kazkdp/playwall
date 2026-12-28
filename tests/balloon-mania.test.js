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
import { contact, createFlight, contain, scannedWalls } from '../src/games/balloon-mania/flight.js';
import { createAudioEngine, snap } from '../src/games/balloon-mania/audio.js';
const room = { x0: -2.5, x1: 2.5, z0: 0, z1: 5, floorY: -1.5, ceilY: 1, width: 1.1, height: 0.7 };
const head = { x: 0, y: 0, z: 2.5 };
function seeded(seed = 3) {
  return createFlight(() => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
}
test('100 balloons spread through the room and respect the head and walls', () => {
  for (const seed of [1, 6, 12]) {
    const f = seeded(seed);
    let sum = 0;
    for (let i = 1; i <= 1440; i++) {
      f.step(1 / 72, room, head, [], [], undefined, 100);
      if (i === 576) assert.ok(f.balls.filter((b) => b.z > 2.5).length > 100 / 3);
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
    assert.equal(f.balls.length, 100);
  }
});
test('free-standing wall supports negative z, visits follow a seated head and avoid furniture', () => {
  const f = seeded(),
    s = { ...room, z0: -2, z1: 3 },
    seat = { x: 0, y: -0.6, z: 1 };
  const sofa = { min: [-0.8, -1.5, 0.3], max: [0, -0.4, 1.7] };
  let visits = 0;
  for (let i = 0; i < 2400; i++) {
    f.step(1 / 60, s, i < 120 ? head : seat, [sofa], [], undefined, 40);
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
test('controller buzzes once, final dent ends the flight without an early refill', () => {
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
  assert.equal(f.balls.length, 12);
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
    if (hits < 12) assert.equal(f.round, 1);
  }
  assert.equal(hits, 12);
  assert.equal(finals, 1);
  assert.equal(buzz, 12);
  assert.equal(f.balls.length, 0);
  for (let i = 0; i < 90; i++) run();
  assert.equal(f.round, 1);
  assert.equal(f.balls.length, 0);
  f.clear();
  assert.equal(f.balls.length, 0);
});
test('intro sound buffers are reused, playback stays capped and exit releases every voice', () => {
  let voices = 0,
    buffers = 0;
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
    playbackRate: {},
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
  const context = {
    currentTime: 1,
    createGain: node,
    sampleRate: 48000,
    createBuffer: () => {
      buffers++;
      return {
        copyToChannel(samples) {
          assert.ok(samples.length > 0 && samples.every(Number.isFinite));
          assert.ok(samples[0] === 0 && Math.abs(samples.at(-1)) < 1e-6);
        },
      };
    },
    createBufferSource: node,
    createPanner: node,
  };
  const audio = createAudioEngine(() => ({ context, getInput: node }));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) audio.warm(i);
  assert.equal(voices, 0);
  const prepared = buffers;
  assert.ok(prepared > 0);
  audio.cue(head, 'bounce');
  audio.cue(head, 'grab');
  audio.cue(head, 'stretch');
  assert.equal(voices, 2);
  for (let i = 0; i < 10; i++) audio.pop(head, 0.15);
  assert.equal(voices, 6);
  audio.pop(head, 0.135, true);
  assert.equal(buffers, prepared);
  assert.equal(voices, 6);
  audio.dispose();
  audio.pop(head, 0.15);
  assert.equal(voices, 0);
});

test('scaled skin, first contact direction and one immediate snap per hit', () => {
  const f = seeded();
  for (let i = 0; i < 300; i++) f.step(0.01, room, head);
  for (const b of f.balls) assert.ok(b.r >= 0.105 && b.r <= 0.1275);
  const b = f.balls[0];
  const swept = contact(
    { ...b, ox: b.x, oy: b.y, oz: b.z },
    { ...b, x: b.x + 0.16 },
    { ...b, x: b.x - 0.16 },
  );
  assert.ok(swept[0] < -0.99);
  let snaps = 0;
  const hands = [{ id: 'left', hand: true, shape: { palm: b, tip: b } }];
  f.step(0.01, room, head, [], hands, undefined, undefined, () => snaps++);
  assert.equal(snaps, 1);
  assert.ok(b.dent > 0);
});
test('finite angled XR wall reflects normal speed, preserves glide, and leaves the opening clear', () => {
  const n = Math.SQRT1_2;
  const plane = {
    vertical: true,
    label: 'WALL_FACE',
    n: { x: n, z: n },
    pts: [
      { x: -1, y: -1, z: 2 },
      { x: 1, y: 1, z: 0 },
    ],
  };
  const walls = scannedWalls([plane, { ...plane, label: 'table' }, { ...plane, vertical: false }]);
  assert.equal(walls.length, 1);
  const b = { x: 0.5, z: 0.49, ox: 0.55, oz: 0.6, y: 0, vx: -1, vy: 0, vz: -2, r: 0.12 };
  contain(b, { ...room, walls }, head, []);
  assert.ok(b.vx + b.vz > 0 && b.coast > 0);
  assert.ok(Math.abs(b.vx - b.vz - 1) < 1e-6);
  assert.ok(Math.abs((b.x + b.z - 1) * n - b.r) < 1e-6);
  const outside = { ...b, x: -1.4, z: 2.4, vx: -1, vz: -2 };
  contain(outside, { ...room, walls }, head, []);
  assert.equal(outside.vx, -1);
});
test('fallback walls and furniture rebound without reversing outgoing motion', () => {
  const b = { x: 2.42, y: 0, z: 1, vx: 1, vy: 0, vz: 0, r: 0.12 };
  contain(b, room, head, []);
  assert.ok(b.vx < 0 && b.x === 2.38 && b.coast > 0);
  b.x = 0.59;
  b.vx = -0.7;
  contain(b, room, head, [{ min: [0, -1, 0], max: [0.5, 0.5, 2] }]);
  assert.ok(b.vx > 0 && b.x >= 0.62);
});
test('snap envelope starts and ends silent and six voices have peak headroom', () => {
  for (const rate of [44100, 48000])
    for (const gold of [false, true]) {
      const samples = snap(rate, gold);
      assert.ok(samples[0] === 0 && samples.at(-1) === 0);
      const peak = Math.max(...samples.map(Math.abs));
      assert.ok(peak > 0.25 && peak * 0.12 * 6 < 1);
    }
});

import { approach, createRing } from '../src/games/balloon-mania/home.js';
import { createRescue } from '../src/games/balloon-mania/rescue.js';
import { createRounds } from '../src/games/balloon-mania/rounds.js';

const ringFor = (s) => createRing(s.width * 0.9, s.height * 0.88);
function handAt(p, closed = false, id = 'left') {
  const palm = { x: p.x, y: p.y, z: p.z };
  return { id, hand: true, ...palm, shape: { palm, tip: palm, curl: closed ? 0.8 : 0.1, pinch: 0 } };
}
test('a seated player can pinch a high string, pull it down, recover tracking, then enter the ring', () => {
  const rescue = createRescue(),
    seat = { x: 0, y: -0.45, z: 1.65 };
  const tick = (...hands) => rescue.step(0.01, room, seat, [], hands);
  for (let i = 0; i < 400; i++) tick();
  const a = rescue.animals.find((a) => a.y > seat.y + 0.32);
  assert.ok(a);
  assert.ok(a.line.at(-1).y < seat.y - 0.2);
  const p = { ...a.line[9] },
    start = a.y;
  const h = handAt(p);
  h.shape.pinch = 0.87;
  tick(h);
  assert.equal(a.mode, 'held');
  assert.ok(a.lift > 0.2);
  h.shape.palm = { ...h.shape.palm, z: h.shape.palm.z + 0.1 };
  h.shape.tip.y -= 0.21;
  for (let i = 0; i < 65; i++) tick(h);
  assert.ok(a.y < start - 0.1);
  for (let i = 0; i < 24; i++) tick();
  assert.equal(a.mode, 'held');
  tick(h);
  Object.assign(h.shape.tip, ringFor(room));
  tick(h);
  assert.equal(a.mode, 'return');
  assert.equal(rescue.saved, 0);
  for (let i = 0; i < 85; i++) tick();
  assert.equal(rescue.saved, 1);
  assert.equal(a.mode, 'home');
});
test('open touches do nothing, two hands can hold separate animals, dropped and lost animals stay playable', () => {
  const rescue = createRescue();
  const tick = (...hands) => rescue.step(0.01, room, head, [], hands);
  for (let i = 0; i < 500; i++) tick();
  const [a, b] = rescue.animals;
  tick(handAt(a));
  assert.equal(a.mode, 'free');
  tick(handAt(a, true), handAt(b, true, 'right'));
  assert.equal(a.owner, 'left');
  assert.equal(b.owner, 'right');
  tick(handAt(a));
  assert.equal(a.mode, 'free');
  for (let i = 0; i < 50; i++) tick();
  assert.equal(b.mode, 'free');
  assert.equal(rescue.saved, 0);
  assert.equal(rescue.animals.length, 10);
  rescue.clear();
  assert.equal(rescue.animals.length, 0);
});
test('12 pops, ten rescues, 100 pops, local records and automatic replay with no menu', () => {
  let saved,
    burst = 0,
    home = 0,
    flood = 0;
  const storage = () => ({
    getItem: () => saved,
    setItem: (_, v) => {
      saved = v;
    },
  });
  const game = createRounds(storage);
  const events = { burst: () => burst++, home: () => home++, flood: () => flood++ };
  const tick = (hands = [], visible = true) => game.update(0.02, room, head, [], hands, events, visible);
  function until(done, play = () => tick()) {
    for (let i = 0; i < 2000 && !done(); i++) play();
    assert.ok(done(), JSON.stringify(game.state));
  }
  const result = () => game.state.phase === 'result';
  for (const [level, count] of [12, 10, 100].entries()) {
    until(() => game.state.phase === 'play');
    assert.equal(game.state.level, level);
    assert.equal(game.state.remaining, count);
    for (let i = 0; i < 180; i++) tick([handAt({ x: 4, y: 0, z: 2 })]);
    const time = game.state.elapsed;
    tick();
    tick([handAt(head)], false);
    assert.equal(game.state.elapsed, time + 0.02);
    if (level === 1) {
      assert.equal(game.balls.length, 0);
      until(result, () => {
        const a = game.animals.find((a) => a.mode === 'free' && a.cool <= 0);
        if (!a) return tick();
        const ring = ringFor(room);
        tick([handAt(a.line.at(-1), true)]);
        tick([handAt(ring, true)]);
        tick([handAt(ring)]);
      });
      assert.equal(home, 10);
      assert.equal(burst, 12);
    } else {
      assert.equal(game.animals.length, 0);
      until(result, () => {
        const b = game.balls[0];
        tick(b.dent ? [] : [handAt(b)]);
      });
      assert.equal(burst, level === 0 ? 12 : 112);
    }
    assert.equal(game.state.remaining, 0);
    assert.ok(game.state.times[level] > 0);
  }
  assert.equal(flood, 1);
  assert.deepEqual(game.state.times, game.state.best);
  assert.deepEqual(createRounds(storage).state.best, game.state.best);
  until(() => game.state.level === 0);
  assert.equal(game.state.remaining, 12);
  assert.deepEqual(game.state.times, []);
  game.dispose();
});
test('invalid or blocked local storage cannot prevent a round', () => {
  for (const storage of [
    () => {
      throw Error('blocked');
    },
    () => ({ getItem: () => '{bad json' }),
  ]) {
    const game = createRounds(storage);
    assert.deepEqual(game.state.best, [null, null, null]);
    for (let i = 0; i < 90; i++) game.update(0.02, room, head, [], []);
    assert.equal(game.balls.length, 12);
  }
});

import { blocked, recover, reachableSpot } from '../src/games/balloon-mania/reach.js';
import { createProfile } from '../src/games/balloon-mania/profile.js';

test('opening reuses 100 bodies, ignores touches behind the pane and releases all at Quest frame rates', () => {
  for (const hz of [72, 90]) {
    const f = seeded(23);
    f.prepare(room, head, [], 100, 0.45);
    const first = f.balls.slice();
    f.prepare(room, head, [], 100, 2);
    assert.equal(f.balls.length, 100);
    assert.ok(first.every((b, i) => b === f.balls[i] && b.live && b.z < 0 && !b.entered));
    const waiting = first[99];
    for (let frame = 0; frame < 3.5 * hz; frame++) {
      const hands = frame < 6 ? [handAt(waiting)] : [];
      f.step(1 / hz, room, head, [], hands, () => assert.fail('unexpected pop'), 100);
      for (const b of f.balls)
        if (b.entered) {
          assert.ok(b.y >= room.floorY + b.r && b.y <= room.ceilY - b.r);
          assert.ok(Math.hypot(b.x, b.y, b.z - head.z) > 0.44999);
        }
    }
    assert.ok(first.every((b) => b.entered));
    assert.ok(first.some((b) => b.x < -0.9) && first.some((b) => b.x > 0.9));
  }
});
test('a body hidden by a tall cabinet returns on a clear side without a scoring event', () => {
  const cabinet = { min: [-0.15, -1.5, 1.5], max: [0.15, 1, 2.15] };
  const boxes = [cabinet],
    a = { x: 0, y: 0, z: 1, r: 0.14, vx: 0, vy: 0, vz: 0 };
  assert.ok(blocked(head, a, boxes));
  let moved = false;
  for (let i = 0; i < 900; i++) if (recover(a, 1 / 90, room, head, boxes, false)) moved = true;
  assert.ok(moved);
  assert.equal(blocked(head, a, boxes), false);
  assert.ok(Math.abs(a.x) > 0.35 && Math.hypot(a.x, a.y, a.z - head.z) < 0.65);
  assert.equal(a.reachScale, 1);
  const all = { min: [-3, -2, -1], max: [3, 2, 6] };
  assert.equal(reachableSpot({}, room, head, [all], 0.14, 1), false);
  const wall = { nx: 0, nz: 1, offset: 2.2, lo: -2, hi: 2, bottom: -1.5, top: 1 };
  assert.equal(blocked(head, { x: 0, y: 0, z: 1 }, [], [wall]), true);
});
test('the last gold balloon comes to a stationary player and still waits for a real touch', () => {
  const f = seeded();
  for (let i = 0; i < 250; i++) f.step(0.02, room, head, [], [], undefined, 100);
  let touches = 0;
  const tick = (hands) => f.step(0.02, room, head, [], hands, undefined, 100, () => touches++);
  for (let i = 0; i < 300 && f.balls.length > 1; i++) {
    const b = f.balls[0];
    tick(b.dent ? [] : [handAt(b)]);
  }
  assert.equal(f.balls.length, 1);
  const last = f.balls[0];
  assert.ok(last.gold);
  for (let i = 0; i < 600; i++) tick([]);
  assert.equal(touches, 99);
  assert.ok(last.r > 0.12 && Math.hypot(last.x, last.y, last.z - head.z) < 0.7);
  tick([handAt(last)]);
  tick([]);
  assert.equal(touches, 100);
  assert.equal(f.balls.length, 0);
});
test('a held string follows the grip and stretching it plays once without popping', () => {
  const r = createRescue();
  let pulls = 0;
  const tick = (hands) =>
    r.step(0.01, room, head, [], hands, {
      sound: (_, kind) => {
        if (kind === 'stretch') pulls++;
      },
    });
  for (let i = 0; i < 400; i++) tick([]);
  const a = r.animals.find((a) => a.y > head.y + 0.32);
  const h = handAt(a.line[10], true);
  tick([h]);
  assert.equal(a.mode, 'held');
  h.shape.palm.y -= 0.16;
  for (let i = 0; i < 40; i++) tick([h]);
  assert.ok(a.line.some((p) => Math.hypot(p.x - h.x, p.z - h.z, p.y - h.shape.palm.y) < 0.001));
  assert.equal(pulls, 1);
  assert.equal(r.saved, 0);
});
test('device diagnostics distinguish cadence from JS cost and keep phases separate', () => {
  const profile = createProfile(),
    s = { level: 2, phase: 'intro' };
  profile.sample(s, 0, 1, 90);
  profile.sample(s, 11, 13, 90);
  profile.sample(s, 34, 37, 90);
  profile.sample({ ...s, phase: 'play' }, 100, 101, 72);
  const [intro, play] = profile.report();
  assert.equal(intro.budget90Ms, 10);
  assert.equal(intro.meanUpdateMs, 2);
  assert.equal(intro.missed, 1);
  assert.equal(play.missed, 0);
  assert.equal(play.budget90Ms, 12.5);
});

test('both hands can hold one cord, transfer control and release it just once', () => {
  const r = createRescue();
  let sent = 0,
    arrived = 0;
  const tick = (...hands) =>
    r.step(0.01, room, head, [], hands, { zip: () => sent++, home: () => arrived++ });
  for (let i = 0; i < 400; i++) tick();
  const a = r.animals.find((a) => a.y > 0.32 && a.z > 1);
  const low = handAt(a.line[11], true, 'right');
  tick(low);
  const high = handAt(a.line[5], true);
  tick(low, high);
  assert.equal(a.grips.length, 2);
  const before = a.y;
  low.shape.palm.y -= 0.16;
  high.shape.palm.y -= 0.16;
  for (let i = 0; i < 55; i++) tick(high, low);
  assert.ok(a.y < before - 0.07);
  for (const h of [high, low])
    assert.ok(a.line.some((p) => Math.hypot(p.x - h.x, p.y - h.shape.palm.y, p.z - h.z) < 0.001));
  for (let i = 0; i < 24; i++) tick(low);
  assert.equal(a.grips.length, 2);
  high.shape.palm.z -= 0.12;
  high.shape.curl = 0;
  tick(high, low);
  assert.equal(a.owner, 'right');
  assert.equal(sent, 0);
  const body = handAt(a, true);
  tick(low, body);
  assert.equal(a.grips.length, 2);
  assert.equal(a.grips[0].slot, 0);
  for (let i = 0; i < 42; i++) tick(body);
  assert.equal(a.grips.length, 1);
  assert.equal(a.owner, 'left');
  assert.equal(sent, 0);
  Object.assign(body.shape.palm, ringFor(room));
  tick(body);
  assert.equal(a.mode, 'return');
  assert.equal(sent, 1);
  while (!a.inside && a.travel < 1) tick();
  assert.ok(a.inside && a.z <= 0);
  assert.equal(r.saved, 0);
  for (let i = 0; i < 90; i++) tick();
  assert.equal(a.mode, 'home');
  assert.ok(a.z < -0.1 && a.tail === null);
  assert.equal(arrived, 1);
  assert.equal(r.saved, 1);
});
test('only a held hand at the shared ring can send, even with the string end inside', () => {
  const r = createRescue();
  const tick = (...hands) => r.step(0.01, room, head, [], hands);
  for (let i = 0; i < 400; i++) tick();
  const a = r.animals.find((a) => a.z > 1);
  const h = handAt(a.line[7], true);
  tick(h);
  const target = ringFor(room);
  assert.deepEqual(a.aim, target);
  for (const p of [
    { ...target, z: 0.56 },
    { ...target, z: 0.46 },
    { ...target, x: target.reach + 0.15 },
  ]) {
    Object.assign(h.shape.palm, p);
    Object.assign(a.line[12], target);
    tick(h);
    assert.equal(a.mode, 'held');
    assert.equal(r.saved, 0);
  }
  Object.assign(h.shape.palm, target);
  tick(h);
  assert.equal(a.mode, 'return');
  for (let i = 0; i < 100; i++) tick();
  assert.equal(r.saved, 1);
});
test('rescue animals cross the room, rebound from scanned walls and revisit seated reach', () => {
  const r = createRescue();
  const s = { ...room, walls: [{ nx: -1, nz: 0, offset: -1.38, lo: 0, hi: 5, bottom: -1.5, top: 1 }] };
  const seat = { ...head, y: -0.38 };
  const visitors = new Set(),
    roamers = new Set();
  let rebounds = 0;
  for (let i = 0; i < 72 * 32; i++) {
    r.step(1 / 72, s, seat, [], []);
    if (i < 72 * 3) continue;
    for (const a of r.animals) {
      assert.ok(a.x <= 1.38 - 0.14 - a.r + 1e-6);
      assert.ok(a.z >= 0.52);
      if (Math.abs(a.x - (1.38 - 0.14 - a.r)) < 1e-5 && a.vx < -0.2) rebounds++;
      if (Math.hypot(a.x, a.z - seat.z) > 1.45) roamers.add(a.id);
      if (i > 72 * 12 && a.line.some((p) => Math.hypot(p.x, p.y - seat.y, p.z - seat.z) < 0.69))
        visitors.add(a.id);
    }
  }
  assert.ok(rebounds > 0);
  assert.ok(roamers.size >= 8);
  assert.equal(visitors.size, 10);
});
test('older tracking-dependent times stay archived under their original keys', () => {
  const entries = new Map([['playwall.balloon-mania.best.v1', '[15,24,68]']]);
  entries.set('playwall.balloon-mania.best.v2', '[3,4,5]');
  const r = createRounds(() => ({ getItem: (k) => entries.get(k) }));
  assert.deepEqual(r.state.best, [null, null, null]);
  assert.equal(entries.get('playwall.balloon-mania.best.v2'), '[3,4,5]');
  assert.equal(entries.get('playwall.balloon-mania.best.v1'), '[15,24,68]');
});

test('brief gaps still count and sustained loss pauses clock and flight together', () => {
  const game = createRounds();
  const tick = (hands = [], visible = true, delta = 0.02) =>
    game.update(0.02, room, head, [], hands, {}, visible, delta);
  const tracked = [handAt({ x: 5, y: 0, z: 2 })];
  while (game.state.phase === 'intro') tick(tracked);
  const start = game.state.elapsed;
  for (let i = 0; i < 600; i++) tick(i % 50 === 0 ? tracked : []);
  assert.ok(Math.abs(game.state.elapsed - start - 12) < 1e-6);
  for (let i = 0; i < 90; i++) tick();
  const time = game.state.elapsed,
    x = game.balls[0].x;
  tick();
  tick(tracked, false);
  assert.equal(game.state.elapsed, time);
  assert.equal(game.balls[0].x, x);
  tick(tracked, true, 0.09);
  assert.equal(game.state.elapsed, time + 0.09);
  assert.notEqual(game.balls[0].x, x);
});

test('a 2 cm release away from the board never scores at either sampling speed', () => {
  for (const n of [1, 5]) {
    const r = createRescue();
    const tick = (...hands) => r.step(0.01, room, head, [], hands);
    for (let i = 0; i < 400; i++) tick();
    const a = r.animals.find((a) => a.z > 1);
    const h = handAt(a.line[12], true);
    tick(h);
    assert.equal(a.mode, 'held');
    for (let i = 1; i <= n; i++) {
      h.shape.palm.z -= 0.02 / n;
      if (i === n) h.shape.curl = 0;
      tick(h);
    }
    assert.equal(a.mode, 'free');
    assert.equal(r.saved, 0);
  }
});

test('two hands deliver two animals through the same opening in one frame', () => {
  for (const size of [0.65, 1, 2]) {
    const s = { ...room, width: room.width * size, height: room.height * size };
    const r = createRescue(),
      ring = ringFor(s);
    const tick = (...hands) => r.step(0.01, s, head, [], hands);
    for (let i = 0; i < 400; i++) tick();
    const [a, b] = r.animals.filter((a) => a.z > 1);
    tick(handAt(a.line[12], true), handAt(b.line[12], true, 'right'));
    assert.equal(a.mode, 'held');
    assert.equal(b.mode, 'held');
    assert.equal(a.aim, b.aim);
    tick(handAt({ ...ring, x: -0.14, z: 0.35 }, true), handAt({ ...ring, x: 0.14, z: 0.35 }, true, 'right'));
    assert.equal(a.mode, 'return');
    assert.equal(b.mode, 'return');
    assert.equal(a.ring, b.ring);
    for (let i = 0; i < 46; i++) tick();
    assert.ok(a.inside && b.inside && a.x < 0 && b.x > 0);
    for (const q of [a, b]) assert.ok(Math.hypot(q.x, q.y - ring.y) + q.scale * 0.24 < ring.radius * 0.88);
    for (let i = 0; i < 90; i++) tick();
    assert.equal(r.saved, 2);
    assert.ok(a.z < -0.1 && b.z < -0.1);
    assert.notEqual(a.x, b.x);
  }
});

test('a distant push or reappearing hand inside a ring cannot attach a balloon', () => {
  const r = createRescue();
  const tick = (...hands) => r.step(0.01, room, head, [], hands);
  for (let i = 0; i < 400; i++) tick();
  const a = r.animals.find((a) => a.z > 1.5);
  const h = handAt(a.line[12], true);
  tick(h);
  const ring = ringFor(room);
  Object.assign(h.shape.palm, { x: ring.x, y: ring.y, z: 1.3 });
  tick(h);
  assert.equal(a.mode, 'held');
  tick();
  Object.assign(h.shape.palm, ring);
  for (let i = 0; i < 10; i++) tick(h);
  assert.equal(a.mode, 'held');
  h.shape.palm.z += 0.1;
  tick(h);
  Object.assign(h.shape.palm, ring);
  tick(h);
  assert.equal(a.mode, 'return');
  assert.equal(a.grips.length, 0);
  for (let i = 0; i < 90; i++) tick(h);
  assert.equal(r.saved, 1);
  assert.ok(!r.animals.some((a) => a.grips.length));
});

test('opening the hand on arrival drops the string without attaching it', () => {
  const r = createRescue();
  const tick = (...hands) => r.step(0.01, room, head, [], hands);
  for (let i = 0; i < 400; i++) tick();
  const a = r.animals.find((a) => a.z > 1);
  tick(handAt(a.line[12], true));
  assert.equal(a.mode, 'held');
  tick(handAt(ringFor(room)));
  assert.equal(a.mode, 'free');
  assert.equal(a.aim, null);
  assert.equal(r.saved, 0);
});

test('simultaneous palms leave a visible gold finish, with bounded surprises and no double hits', () => {
  const counts = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const f = seeded(seed);
    let jets = 0,
      confetti = 0,
      gold = 0,
      removed = 0;
    const seen = new Set();
    const tick = (hands = []) =>
      f.step(
        1 / 72,
        room,
        head,
        [],
        hands,
        () => removed++,
        100,
        (b) => {
          assert.ok(!seen.has(b));
          seen.add(b);
          if (b.jet) jets++;
          if (b.confetti) confetti++;
          if (b.gold) {
            assert.ok(b.goldAge >= 0.5);
            assert.equal(seen.size, 100);
            gold++;
          }
        },
      );
    for (let i = 0; i < 300; i++) tick();
    for (let i = 0; i < 500 && f.balls.length; i++) {
      const targets = f.balls.filter((b) => !b.dent);
      tick(targets.slice(0, 2).map((b, i) => handAt(b, false, i ? 'right' : 'left')));
      for (const b of f.balls) {
        if (!b.jet) continue;
        assert.ok(b.reachScale > 0 && b.reachScale <= 1);
        assert.ok(b.x >= room.x0 + b.r && b.x <= room.x1 - b.r && b.z >= b.r && b.z <= room.z1 - b.r);
        assert.ok(Math.hypot(b.x, b.y, b.z - head.z) >= 0.44999);
      }
    }
    assert.equal(removed, 100);
    assert.equal(gold, 1);
    assert.equal(confetti, 4);
    counts.add(jets);
  }
  assert.deepEqual([...counts].sort(), [2, 3]);
});

test('a stationary 60 cm reach clears the last eight without a long wait or automatic scoring', () => {
  const f = seeded(37);
  let last = 0,
    taps = 0;
  for (let i = 0; i < 72 * 120; i++) {
    const b =
      i - last >= 18 &&
      f.balls.find((b) => b.entered && !b.dent && Math.hypot(b.x, b.y, b.z - head.z) <= 0.6);
    f.step(1 / 72, room, head, [], b ? [handAt(b)] : [], undefined, 100, () => {
      if (f.balls.length <= 8) assert.ok(i - last < 4 * 72);
      taps++;
      last = i;
    });
    if (!f.balls.length) break;
  }
  assert.equal(taps, 100);
  assert.equal(f.balls.length, 0);
});

test('resting near the wall with jitter cannot attach, and retreat never counts', () => {
  const target = ringFor(room);
  for (const hz of [72, 90, 120]) {
    const grip = {};
    for (let i = 0; i < 3 * hz; i++) {
      const p = { ...target, x: target.x + 0.009 * Math.sin(i), z: 0.19 + 0.01 * Math.cos(i) };
      assert.ok(approach(p, grip, target, 1 / hz) < 1);
    }
    assert.ok(approach({ ...target, z: 0.23 }, grip, target, 1 / hz) < 1);
    assert.equal(approach({ ...target, z: 0.16 }, grip, target, 1 / hz), 1);
  }
});

test('slow approaches still work without a speed threshold', () => {
  const ring = ringFor(room);
  for (const hz of [72, 90, 120]) {
    const grip = {};
    let captured = false;
    for (let i = 0; i <= hz * 6; i++) {
      const p = { ...ring, z: 0.5 - (0.02 * i) / hz };
      if (approach(p, grip, ring) === 1) {
        captured = true;
        break;
      }
    }
    assert.ok(captured);
  }
});

test('a soft grip pulls the loose end and snaps once from 22 cm off centre and 40 cm from the wall', () => {
  const r = createRescue();
  let clicks = 0;
  const tick = (...hands) => r.step(0.01, room, head, [], hands, { home: () => clicks++ });
  for (let i = 0; i < 400; i++) tick();
  const a = r.animals[0],
    target = ringFor(room);
  const h = handAt(a.line[7], true);
  tick(h);
  assert.equal(a.mode, 'held');
  h.shape.curl = 0.23;
  Object.assign(h.shape.palm, { x: target.x - 0.22, y: target.y, z: 0.48 });
  tick(h);
  assert.equal(a.mode, 'held');
  assert.ok(a.magnet > 0 && a.line.at(-1).z < 0.48);
  h.shape.palm.z = 0.4;
  tick(h);
  assert.equal(a.mode, 'return');
  for (let i = 0; i < 100; i++) tick(h);
  assert.equal(clicks, 1);
  assert.equal(r.saved, 1);
});

test('rescue launches across the room while leaving a string within reach', () => {
  for (const hz of [72, 90, 120]) {
    const r = createRescue();
    for (let i = 1; i <= 3 * hz; i++) {
      r.step(1 / hz, room, head, [], []);
      if (i !== 2 * hz && i !== 3 * hz) continue;
      const span = (axis) => {
        const values = r.animals.map((a) => a[axis]);
        return Math.max(...values) - Math.min(...values);
      };
      assert.ok(span('x') > 3 && span('z') > 2);
      assert.ok(r.animals.some((a) => a.line.some((p) => Math.hypot(p.x, p.y, p.z - head.z) < 0.72)));
    }
  }
});

test('both hands can rescue all ten without fully opening between catches', () => {
  const r = createRescue();
  const tick = (...hands) => r.step(0.01, room, head, [], hands);
  const ring = ringFor(room);
  for (let i = 0; i < 400; i++) tick();
  for (let i = 0; i < 10; i++) {
    const id = i % 2 ? 'right' : 'left';
    const a = r.animals.find((a) => a.mode === 'free' && a.cool <= 0);
    tick(handAt(a.line[12], true, id));
    assert.equal(a.mode, 'held');
    const hand = handAt({ ...ring, z: 0.31 }, true, id);
    tick(hand);
    assert.equal(a.mode, 'return');
    const next = r.animals.find((b) => b.mode === 'free');
    if (next) {
      tick(handAt(next.line[12], true, id));
      assert.equal(next.mode, 'free');
    }
    hand.shape.curl = 0.32;
    for (let j = 0; j < 50; j++) tick(hand);
  }
  for (let i = 0; i < 90; i++) tick();
  assert.equal(r.saved, 10);
  assert.equal(new Set(r.animals.map((a) => [a.x, a.y, a.z].join(','))).size, 10);
});
