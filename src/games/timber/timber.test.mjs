import test from 'node:test';
import assert from 'node:assert/strict';
import { collapse, swept, HITSTOP, MAX_BLOCKS, FIZZ } from './collapse.js';
import { controls } from './hands.js';
import { moods } from './moods.js';
import { progress, CHARMS } from './progress.js';
import { towers, candyVault, weddingCake } from './towers.js';
import { landing, FOODS } from './food.js';
import { KAIJU, POP_SIZE, MINIS, RAISIN, JELLY_HITSTOP, TINY, HATCH, DODGE } from './cast.js';
import { helium } from './audio.js';
import { pendulum, hold, launch, step, protect, award, ricochet, flightY, HOME, FAR, RADIUS, LIFT_MAX } from './pendulum.js';
const head = { x: 0, y: .3, z: 1.35 };
const brick = (x, y, z, kind = 'slab', w = .1, h = .1, d = .1) => ({ x, y, z, w, h, d, kind });
const hit = (c, x, y, z) => c.sweep({ x, y, z: z + .08 }, { x, y, z }, .015, 0, -2);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('AABB support requires footprint overlap and tolerates a 2 cm gap, then staggers a drop', () => {
  const c = collapse([brick(0, .05, -1), brick(0, .17, -1), brick(.1, .05, -1), brick(0, .05, -1.11)], 1, 0);
  const b = c.blocks[1];
  assert.deepEqual(b.supportedBy.map(a => a.id), [0]);
  hit(c, 0, .05, -1);
  assert.ok(b.delay >= .015 && b.delay <= .035);
  c.step(.014);
  assert.equal(b.awake, false);
  c.step(.021);
  assert.ok(b.awake);
});

test('a lintel tips toward either missing pillar while its other support stays put', () => {
  for (const side of [-1, 1]) {
    const c = collapse([brick(-.16, .05, -1), brick(.16, .05, -1), brick(0, .15, -1, 'timber', .5)], 1, 0);
    hit(c, side * .16, .05, -1);
    assert.equal(c.fallen, 2);
    assert.ok(c.blocks[2].awake && c.blocks[2].wz * side < 0);
  }
});

test('sweep catches a thin slab between frames but rejects a rounded corner miss', () => {
  const b = collapse([brick(0, 0, -1)], 1, 0).blocks[0];
  const ray = x => swept({ x, y: .14, z: 0 }, { x, y: .14, z: -3 }, .1, b);
  assert.equal(ray(.05), true);
  assert.equal(ray(.14), false);
  assert.equal(HITSTOP, .038);
});

test('a single tap propagates along a domino row in note order', () => {
  const notes = [];
  const c = collapse(Array.from({ length: 6 }, (_, i) => brick(0, .12, -.65 - .135 * i, 'domino', .12, .24, .055)),
    1, 0, (kind, b, note) => { if (kind === 'domino') notes.push(note); });
  hit(c, 0, .12, -.65);
  for (let i = 0; i < 110; i++) c.step(1 / 120);
  assert.deepEqual(notes, [0, 1, 2, 3, 4, 5]);
  assert.ok(c.cleared);
});

test('a keg waits for its fuse, then ignites its neighbour and throws debris', () => {
  const c = collapse([brick(0, .05, -1, 'keg'), brick(.37, .05, -1, 'keg'), brick(.83, .05, -1)], 1, 0);
  hit(c, 0, .05, -1);
  for (let i = 0; i < 23; i++) c.step(.01);
  assert.equal(c.fallen, 1);
  c.step(.01);
  assert.ok(c.blocks[0].gone && c.blocks[1].fuse > 0);
  for (let i = 0; i < 25; i++) c.step(.01);
  assert.ok(c.blocks[2].vx > 0);
});

test('gong range is local and blocks that clear a cliff deactivate', () => {
  const c = collapse([brick(0, .05, -1, 'gong'), brick(.7, .05, -1), brick(-.8, .05, -1)], .75, 0);
  hit(c, 0, .05, -1);
  assert.equal(c.fallen, 2);
  for (let i = 0; i < 150; i++) c.step(.01);
  assert.ok(c.blocks[1].gone);
});

test('simultaneous plinth bounces share a 45 ms clatter budget and report incoming speed', () => {
  const sounds = [];
  let time = 0;
  const c = collapse([brick(-.3, .16, -1), brick(0, .16, -1), brick(.3, .49, -1, 'domino')],
    1, 0, (type, b, speed) => { if (type === 'clatter') sounds.push({ time, kind: b.kind, speed }); });
  for (const b of c.blocks) hit(c, b.x, b.y, b.z);
  for (let i = 0; i < 160; i++) { time += .005; c.step(.005); }
  assert.equal(sounds[0].kind, 'slab');
  assert.ok(sounds.some(s => s.kind === 'domino'));
  assert.ok(sounds.every((s, i) => s.speed > .55 && (!i || s.time - sounds[i - 1].time >= .045 - 1e-8)));
});

test('only the primary impact freezes a swing and follow-up callbacks have a 90 ms cooldown', async () => {
  const { impact } = await import('./game.js');
  const p = pendulum(1.2, .3, 1.8), sounds = [];
  const event = (type, b, speed) => sounds.push([type, speed]);
  launch(p, 0, -1, true);
  const speed = -p.vz;
  assert.equal(impact(p, speed, event), HITSTOP);
  near(-p.vz, speed * .95);
  step(p, .08, head);
  const before = p.vz;
  assert.equal(impact(p, -before, event), 0);
  near(p.vz, before);
  assert.equal(sounds.length, 1);
  step(p, .011, head);
  const next = -p.vz;
  assert.equal(impact(p, next, event), 0);
  near(-p.vz, next * .97);
  step(p, .02, head);
  impact(p, -p.vz, event);
  assert.deepEqual(sounds, [['impact', speed], ['impact', next * .85]]);
  launch(p, 0, 0, false);
  assert.equal(impact(p, -p.vz, event), HITSTOP);
});

test('spring lag, charge and face protection stay independent through a head lean and hitstop', () => {
  const p = pendulum(1.2, .3, 1.8), eye = { x: 0, y: .3, z: 1.35 };
  hold(p, 0, .30, .4, eye);
  const lag = p.anchorZ - p.z;
  assert.ok(lag > .03 && lag <= .09);
  assert.ok(p.prog > .71 && p.prog <= .72);
  eye.y = p.y; eye.z = .72;
  for (let i = 0; i < 40; i++) {
    hold(p, 0, .33, .01, eye, 2);
    assert.ok(eye.z - p.z >= .54);
  }
  assert.ok(p.overcharged && p.prog > .99);
  eye.z = .67;
  protect(p, eye);
  assert.ok(eye.z - p.z >= .54);
  launch(p, 0, -1, false);
  for (let i = 0; i < 400; i++) {
    eye.y = i % 2 ? p.y : .3;
    step(p, .01, eye);
    assert.ok(eye.z - p.z >= (Math.abs(eye.y - p.y) < .20 ? .54 : .42));
  }
});

test('dock stays centred and a left pull crosses right on a constrained free swing', () => {
  for (const x of [0, -.34]) {
    const p = pendulum(1.8, 0, 1.8);
    for (const lean of [-.5, .18, .64]) { step(p, .02, { ...head, x: lean }); near(p.x, 0); }
    hold(p, x, .31, .35, head);
    if (x) assert.ok(p.x < 0 && p.y > p.restY);
    launch(p, 0, 0, false);
    let peak = 0, peakZ = 0, minZ = 0, reversed = false;
    for (let i = 0; i < 400 && p.phase !== 'rest'; i++) {
      const prior = p.z;
      step(p, .01, head);
      near(Math.hypot(p.x, p.y - p.pivotY, p.z - p.pivotZ), p.chain);
      assert.ok(Math.abs(p.x) <= p.limit && p.z >= FAR);
      if (p.phase === 'out' && -p.vz > peak) { peak = -p.vz; peakZ = p.z; }
      minZ = Math.min(minZ, p.z);
      if (p.z < -1.4 && p.phase === 'out') assert.ok(x ? p.x > .17 : p.x === 0);
      if (p.phase === 'return' && p.vz > 0) reversed = true;
      if (prior > .14 && reversed) assert.ok(p.z - prior < .013);
    }
    if (!x) assert.ok(Math.abs(peakZ - p.pivotZ) < .04);
    assert.ok(reversed && minZ > FAR && minZ < -2.1);
    assert.equal(p.phase, 'rest');
    near(p.z, HOME); near(p.x, 0); near(p.y, p.restY);
  }
});

function hand(x, z, pinch = false, y = -.04) {
  return { hand: true, id: x < 0 ? 'left' : 'right', active: pinch,
    shape: { palm: { x, y, z }, normal: { x: 0, y: 1, z: 0 }, curl: 0, pinch: +pinch } };
}
const input = () => controls(0, { x: .52, y: 0, z: .28 });
test('two open hands can scoop, transfer to one hand, flick, or lose tracking safely', () => {
  for (const lost of [true, false]) {
    const p = pendulum(1, .3, 1.8), pads = input();
    for (let i = 0; i < 6; i++) pads.update(p, [hand(-.14, .36), hand(.14, .36)], .01, head);
    assert.equal(p.phase, 'held');
    pads.update(p, [hand(.14, .45)], .02, head);
    assert.ok(p.prog > 0);
    if (!lost) pads.update(p, [hand(.14, .39)], .02, head);
    pads.update(p, lost ? [] : [hand(.14, .33)], .02, head);
    assert.equal(p.phase, lost ? 'return' : 'out');
  }
});

test('90 Hz jitter, a single tracking spike and a fast sideways reach do not launch', () => {
  for (const path of [
    [hand(0, .665), hand(0, .65), hand(0, .664)],
    [hand(0, .7), hand(0, .635), hand(0, .70)],
    [hand(.36, .42), hand(.32, .405), hand(.28, .4)],
  ]) {
    const p = pendulum(1, .3, 1.8), pads = input();
    for (const sample of path) assert.equal(pads.update(p, [sample], 1 / 90, head), '');
    assert.equal(p.phase, 'rest');
  }
});

test('a forward heave snaps without waiting for unpinch, controllers pulse only on interaction', () => {
  const p = pendulum(1.8, 0, 1.6), pads = input(), pulses = [];
  const grip = { hand: false, id: 'right', active: true, x: 0, y: p.y, z: HOME,
    buzz: (v, ms) => pulses.push([v, ms]) };
  const frame = () => pads.update(p, [grip], .01, head);
  assert.equal(frame(), 'lock');
  near(p.weightDip, .015); near(p.flash, 1);
  for (let i = 0; i < 30; i++) { grip.z += .01; frame(); }
  assert.ok(p.prog <= .72 && !p.overcharged);
  for (let i = 0; i < 4 && p.phase === 'held'; i++) { grip.z -= .055; frame(); }
  assert.equal(p.phase, 'out');
  assert.deepEqual(pulses[0], [.45, 45]);
  assert.deepEqual(pulses.at(-1), [1, 95]);
  assert.ok(pulses.some(([v, ms]) => v > .29 && v <= .63 && ms === 22));
});

test('bare-hand forward strikes and sideways hooks project onto the sphere before capture', () => {
  for (const side of [-1, 0, 1]) {
    const p = pendulum(1.8, 0, 1.6), pads = input();
    let action;
    for (const d of [.415, .375, .335, .295]) {
      const palm = hand(-side * d, HOME + (side ? 0 : d), false, p.y);
      if (side > 0) palm.shape.curl = .8;
      action = pads.update(p, [palm], .02, head);
    }
    assert.equal(action, 'clang');
    if (side) { assert.ok(p.vx * side > 2); near(p.vz, 0); }
    else { near(p.vx, 0); assert.ok(p.vz < -2); }
    let minZ = HOME, widest = 0;
    for (let i = 0; i < 420 && p.phase !== 'rest'; i++) {
      step(p, .01, head);
      minZ = Math.min(minZ, p.z); widest = Math.max(widest, side * p.x);
    }
    assert.ok(minZ < -.68 && (!side || widest > .5));
    assert.equal(p.phase, 'rest');
  }
});

test('pickups bind on the winch, last for two complete swings and expire', () => {
  for (const kind of ['slime', 'crystal', 'sunbell']) {
    const p = pendulum(1.2, .3, 1.8);
    const power = kind === 'sunbell' ? 'gong' : kind;
    const c = collapse([brick(0, .05, -1, kind)], 1, 0, (event, b) => {
      if (event === 'pickup') award(p, b.kind);
    });
    launch(p, 0, -1, false);
    hit(c, 0, .05, -1);
    assert.equal(p.pending, power);
    assert.equal(p.mutation, null);
    for (let i = 2; i >= 0; i--) {
      for (let j = 0; p.phase !== 'rest' && j < 600; j++) step(p, .01, head);
      assert.equal(p.phase, 'rest');
      assert.equal(p.pending, null);
      assert.equal(p.mutation, i ? power : null);
      assert.equal(p.charges, i);
      if (i) launch(p, 0, -1, true);
    }
  }
});

test('slime starts at either a block or a lateral limit and rebounds exactly three times', () => {
  for (const edge of [false, true]) {
    const p = pendulum(1.2, .3, 1.8), sounds = [];
    const emit = (e, b, n) => { if (e === 'boing') sounds.push(n); };
    award(p, 'slime');
    launch(p, edge ? 1.8 : 0, -1, edge);
    if (!edge) {
      while (p.z > -.78) step(p, .01, head);
      ricochet(p, emit);
    }
    let min = 0, max = 0;
    for (let i = 0; i < 200 && p.phase === 'out'; i++) {
      step(p, .01, head, emit);
      min = Math.min(min, p.x); max = Math.max(max, p.x);
    }
    assert.deepEqual(sounds, [1, 2, 3]);
    near(min, -p.limit); near(max, p.limit); near(p.z, FAR);
    assert.equal(p.charges, 1);
    assert.equal(p.phase, 'return');
  }
});

test('crystal captures awake debris within 85 cm, rotates it and ejects the cluster', () => {
  const p = pendulum(2, .3, 1.8);
  award(p, 'crystal');
  launch(p, 0, -1, false);
  p.z = -1;
  const c = collapse([brick(.6, .05, -1), brick(-.84, .05, -1),
    brick(.86, .05, -1), brick(0, .05, -1.4)], 1, 0);
  const [a, b, far, asleep] = c.blocks;
  for (const piece of [a, b, far]) hit(c, piece.x, piece.y, piece.z);
  for (let i = 0; i < 12; i++) c.step(.01, p);
  assert.ok(a.captured && b.captured && !far.captured && !asleep.captured);
  assert.ok(a.x < .3 && a.y > .1 && a.ry > .7);
  c.fling(p);
  for (const piece of [a, b]) {
    assert.ok(!piece.captured && Math.abs(piece.vz) >= 2.6);
    assert.ok(piece.vx * piece.x + (piece.vy - 2.1) * piece.y > 0);
  }
});

test('mega-gong fires on each direct contact and reaches 78 cm', () => {
  const rings = [];
  const p = pendulum(2, .3, 1.8);
  award(p, 'sunbell');
  launch(p, 0, -1, false);
  const c = collapse([brick(0, .05, -.7), brick(.77, .05, -.7),
    brick(-.79, .05, -.7), brick(-.08, .05, -1.66), brick(.08, .05, -1.66)], 1, 0,
    (e, b) => { if (e === 'gong') rings.push(b.id); });
  for (const z of [-.7, -1.66]) {
    c.sweep({ x: 0, y: .05, z: z + .2 }, { x: 0, y: .05, z }, RADIUS, 0, -4, p.mutation);
  }
  assert.deepEqual(rings, [0, 3, 4]);
  assert.ok(c.blocks[1].vx > 0);
  assert.equal(c.blocks[2].awake, false);
});

test('a high open palm survives 90 ms of normal flicker and releases at 100 ms or on a throw', () => {
  for (const throwing of [false, true]) {
    const p = pendulum(1.2, .3, 1.8), pads = input(), palm = hand(0, .36, false, .13);
    const frame = () => pads.update(p, [palm], .01, head);
    for (let i = 0; i < 6; i++) frame();
    assert.equal(p.phase, 'held');
    for (let i = 0; i < 2; i++) {
      palm.shape.normal.y = 1;
      frame();
      palm.shape.normal.y = 0;
      for (let j = 0; j < 9; j++) frame();
      assert.equal(p.phase, 'held');
    }
    if (throwing) {
      palm.shape.normal.y = 1;
      palm.shape.palm.z -= .04;
    }
    assert.equal(frame(), 'release');
    assert.equal(p.phase, 'out');
  }
});

test('early return slap accepts the 12 cm boundary and rejects the preceding centimetre', () => {
  for (const z of [.11, .12, .23]) {
    const p = pendulum(1.2, .3, 1.8), pads = input();
    p.phase = 'return'; p.z = z;
    for (const dz of [.385, .355, .325, .295]) pads.update(p, [hand(0, z + dz, false, p.y)], .02, head);
    assert.equal(p.phase, z >= .12 ? 'out' : 'return');
  }
});

test('sight chooses the earliest swept contact regardless of layout order and never wakes a block', () => {
  const scene = collapse([brick(.1, 0, -.72), brick(.09, 0, -.715), brick(.4, 0, -.6)], .6, -.35);
  const start = { x: .09, y: 0, z: -.54 }, end = { x: .1, y: 0, z: -.58 };
  const first = scene.firstContact(start, end, RADIUS, 0);
  assert.equal(first, scene.blocks[1]);
  assert.equal(scene.fallen, 0);
  assert.ok(scene.sweep(start, end, RADIUS, 0, -3));
  assert.ok(first.awake);
});

function batches(group) {
  let count = 0;
  group.traverseVisible(o => {
    if (!o.isMesh || (o.isInstancedMesh && !o.count)) return;
    assert.ok(!o.isInstancedMesh || o.count <= o.instanceMatrix.count);
    count += o.material.transparent && o.material.side === 2 && !o.material.forceSinglePass ? 2 : 1;
  });
  return count;
}

test('three clears advance the light unless pinned and a second dial tap blends from the live sky', () => {
  const m = moods();
  m.clear(2);
  assert.equal(m.index, 0);
  m.clear(3);
  assert.equal(m.index, 1);
  m.update(.78);
  const mist = m.uniforms.uHorizon.value.clone();
  m.dial();
  m.update(0);
  assert.deepEqual(m.uniforms.uHorizon.value, mist);
  m.update(10);
  m.clear(6);
  assert.equal(m.index, 2);
  m.update(36);
  m.clear(9);
  assert.equal(m.index, 3);
});

test('one glancing brush nudges both axes, stays out of strike mode and damps to rest', () => {
  const p = pendulum(1.8, .3, 1.5), pads = input(), events = [];
  for (let i = 0; i < 13; i++) {
    const sample = hand(-.232 + i * .011, .37 - i * .004);
    sample.shape.curl = .78;
    const action = pads.update(p, [sample], .02, head);
    if (action) events.push(action);
    step(p, .02, head);
  }
  assert.deepEqual(events, ['nudge']);
  assert.ok(p.swayX > .01 && p.swayZ < 0 && p.x > 0);
  for (let i = 0; i < 420; i++) step(p, .01, head);
  assert.equal(p.phase, 'rest');
  assert.ok(Math.hypot(p.swayX, p.swayZ, p.swayVx, p.swayVz) < .0002);
});

test('a returning ball can be caught with a single open palm or two distant palms', () => {
  for (const pair of [true, false]) {
    const p = pendulum(1.8, 0, 1.6), pads = input();
    launch(p, 0, -.3, true);
    for (let i = 0; i < 360 && !(p.phase === 'return' && p.z >= .12); i++) step(p, .01, head);
    assert.equal(p.phase, 'return');
    const hands = pair ? [hand(-.28, p.z, false, p.y), hand(.28, p.z, false, p.y)] :
      [hand(.105, p.z, false, p.y)];
    for (let i = 0; i < (pair ? 1 : 4); i++) {
      if (p.phase !== 'held') step(p, .01, head);
      pads.update(p, hands, .01, head);
    }
    assert.equal(p.heldHands, pair ? 2 : 1);
    near(p.weightDip, .015);
    pads.update(p, [], .01, head);
    assert.equal(p.phase, 'return');
    near(p.prog, 0);
  }
});

test('35 ms magnetic dwell, open-palm pull, Peak Load latch and opening release', () => {
  const p = pendulum(1.8, 0, 1.6), pads = input();
  const right = hand(.14, HOME, false, p.y), left = hand(-.14, HOME, false, p.y);
  right.shape.curl = left.shape.curl = .38;
  for (let i = 0; i < 3; i++) pads.update(p, [right], .01, head);
  assert.equal(p.phase, 'rest');
  assert.equal(pads.update(p, [right], .005, head), 'lock');
  assert.equal(p.heldHands, 1);
  for (let i = 0; i < 50; i++) {
    right.shape.palm.z = HOME + Math.min(i * .01, .3);
    pads.update(p, [right], .01, head);
  }
  assert.ok(p.prog > .7 && p.prog <= .72);
  assert.ok(p.anchorZ - p.z > .03);
  left.shape.palm.z = right.shape.palm.z;
  assert.equal(pads.update(p, [right, left], .01, head), 'lock');
  for (let i = 0; i < 80; i++) pads.update(p, [left, right], .01, head);
  assert.ok(p.overcharged && p.heldHands === 2 && p.prog > .99);
  for (let i = 0; i < 32; i++) {
    left.shape.palm.z -= .005; right.shape.palm.z -= .005;
    pads.update(p, [left, right], .01, head);
  }
  assert.ok(p.prog < .86 && p.overcharged);
  right.shape.curl = left.shape.curl = 0;
  assert.equal(pads.update(p, [left, right], .01, head), 'release');
  assert.ok(p.meteor && !p.prog && p.peakProg >= .86);
});

test('two hands reach Peak Load without a timer, then meteor hits once at .95 m and resets', async () => {
  const { impact } = await import('./game.js');
  const p = pendulum(1.8, 0, 1.5);
  hold(p, 0, .19, .8, head, 2);
  assert.ok(!p.overcharged);
  hold(p, 0, .32, .25, head, 2);
  assert.ok(p.overcharged && p.prog >= .86);

  const plain = { ...p, overcharged: false };
  launch(plain, 0, -.85, false);
  launch(p, 0, -.85, false);
  near(p.vz, 1.32 * plain.vz);
  assert.ok(p.meteor && !p.overcharged && !p.heldHands && !p.prog);
  const c = collapse([brick(.94, p.y, p.z), brick(.96, p.y, p.z)], 1, p.y - .05);
  const rings = [], event = (kind, _, r) => { if (kind === 'shock') rings.push(r); };
  near(impact(p, -p.vz, event, c), .055);
  assert.equal(c.fallen, 1);
  assert.ok(c.blocks[0].vx > 0);
  p.impactCooldown = 0;
  near(impact(p, -p.vz, event, c), 0);
  assert.deepEqual(rings, [.95]);
  for (let i = 0; i < 365; i++) step(p, .01, head);
  assert.ok(p.phase === 'rest' && !p.prog && !p.meteor);
});

test('rhythm earns 6% per early slap up to three, shocks at .55 m, breaks on hold or pause', async () => {
  const { impact } = await import('./game.js');
  const p = pendulum(1.8, 0, 1.6);
  const rings = [];
  for (let i = 0; i <= 4; i++) {
    if (i) { p.phase = 'return'; p.z = .16; }
    launch(p, 0, -1, true);
    assert.equal(p.rhythmStreak, i);
    const tangent = 1 - ((p.z - p.pivotZ) / p.chain) ** 2;
    near(-p.vz, 2.47 * tangent * (1 + .06 * Math.min(i, 3)));
    const c = collapse([brick(.54, p.y, p.z), brick(.56, p.y, p.z)], 1, p.y - .05);
    const event = (kind, _, radius) => { if (kind === 'shock') rings.push(radius); };
    near(impact(p, -p.vz, event, c), HITSTOP);
    assert.equal(c.fallen, i < 3 ? 0 : 1);
  }
  assert.deepEqual(rings, [.55, .55]);
  const grab = { ...p };
  hold(grab, 0, .13, .02, head);
  assert.equal(grab.rhythmStreak, 0);
  p.phase = 'rest';
  step(p, .64, head);
  assert.equal(p.rhythmStreak, 4);
  step(p, .02, head);
  assert.equal(p.rhythmStreak, 0);
});

test('musical cascades follow the dial and two formant voices release the entire bank', async () => {
  const { foley, pitch } = await import('./audio.js');
  const mood = moods(), nodes = [], starts = [], targets = [], ramps = [];
  function param() {
    return {
      cancelScheduledValues() {},
      setTargetAtTime(...args) { targets.push([this, ...args]); },
      linearRampToValueAtTime(...args) { ramps.push([this, ...args]); },
      setValueAtTime(value, t) { starts.push([this, value, t]); },
      exponentialRampToValueAtTime(value) { assert.ok(Number.isFinite(value) && value > 0); },
    };
  }
  function node() {
    const n = {
      gain: param(), Q: param(), detune: param(), frequency: param(), targets: [],
      connect(to) { this.targets.push(to); return to; },
      start() { this.running = true; }, stop() { this.running = false; },
      disconnect() { this.disconnected = true; },
    };
    nodes.push(n);
    return n;
  }
  const ctx = { currentTime: 1, createGain: node, createBiquadFilter: node,
    createBufferSource: node, createOscillator: node };
  const bank = foley(mood, () => ({ ctx, master: {}, noise: {} }));
  assert.equal(nodes.length, 0);
  bank.update(.01, 0, 0);
  const count = nodes.length, voices = nodes.filter(n => n.type === 'sawtooth' && n.targets.length === 2);
  const filter = nodes.find(n => n.type === 'lowpass'), gain = filter.targets[0].gain;
  const [bass, fifth] = nodes.filter(n => n.targets[0] === filter);
  // The heavy pull is a low groan two octaves down, never a bright whine.
  near(filter.Q.value, .9);
  assert.equal(bass.type, 'triangle'); near(bass.detune.value, -6);
  assert.equal(fifth.type, 'sine'); near(fifth.detune.value, 5);
  for (const snap of [true, false]) {
    bank.update(.01, .9);
    near(targets.find(([a]) => a === filter.frequency)[1], 240 + .9 * 420);
    assert.ok(Math.max(...targets.filter(([a]) => a === filter.frequency).map(t => t[1])) < 700);
    near(targets.find(([a]) => a === fifth.frequency)[1], 261.63 / 4 * 1.5 * (1 + .9 * .34));
    assert.deepEqual(targets.at(-1), [gain, .04 + .9 * .1, 1, .06]);
    ramps.length = 0;
    if (snap) bank.play('snap', .94, true);
    bank.update(.01, 0);
    assert.deepEqual(ramps, [[gain, 0, 1.03]]);
  }
  // Two concert singers plus four jelly chatter voices.
  assert.equal(voices.length, 6);
  for (const v of voices) {
    assert.equal(v.targets.length, 2);
    assert.ok(v.targets.every(n => n.type === 'bandpass'));
    assert.equal(v.targets[0].targets[0], v.targets[1].targets[0]);
  }
  for (const [id, pair] of [[520, 1150], [420, 2450], [380, 920], [680, 1850]].entries()) {
    starts.length = 0;
    bank.play('whee', id);
    const filters = voices[id % 2].targets;
    assert.deepEqual(filters.map(f => starts.find(([p]) => p === f.frequency)[1]), pair);
  }
  const scales = [[261.63,293.66,329.63,392,440], [261.63,329.63,369.99,392,493.88],
    [293.66,329.63,392,440,523.25], [349.23,440,523.25,659.25,783.99]];
  for (const scale of scales) {
    assert.deepEqual(scale.map((_, i) => pitch(mood.index, i)), scale);
    starts.length = 0;
    bank.play('domino', 6);
    assert.ok(starts.some(([, hz]) => hz === scale[1] * 2));
    starts.length = 0;
    bank.play('oneshot');
    const notes = starts.filter(([param]) => nodes.some(n => n.type === 'sine' && n.frequency === param));
    assert.equal(new Set(notes.map(n => n[2])).size, 7);
    starts.length = 0;
    bank.play('combo', 19);
    assert.ok(starts.some(([, hz]) => hz === scale[4] * 1.5));
    assert.ok(starts.some(([, hz]) => hz === scale[4] * 2));
    for (const sound of ['gasp', 'ooh', 'charge', 'giggle', 'cheer', 'glass', 'clear', 'rhythm',
      'charm', 'crown', 'firework', 'finale', 'ratchet', 'dock']) {
      ctx.currentTime++;
      bank.play(sound, 2);
      bank.update(.01, .85, 1);
    }
    mood.dial();
  }
  assert.equal(nodes.length, count);
  bank.dispose(); bank.dispose();
  assert.ok(nodes.every(n => !n.running && n.disconnected));
});

test('two pinches may open a few frames apart, but a hand transfer or dropout never banks a meteor', () => {
  for (const delay of [0, 4, 8, 9, 12, -1, -2]) {
    const p = pendulum(1.8, .3, 1.6), pads = input();
    const frame = hands => pads.update(p, hands, .01, head);
    for (let i = 0; i < 86; i++) {
      const z = .36 + Math.min(.32, i * .01);
      frame([hand(-.1, z, true), hand(.1, z, true)]);
    }
    assert.ok(p.overcharged);
    if (delay === -2) {
      frame([hand(.1, .68, true)]);
      assert.ok(!p.overcharged && p.heldHands === 1);
      frame([hand(.1, .68)]);
      assert.ok(!p.meteor && p.phase === 'out');
    } else if (delay === -1) {
      frame([]);
      assert.ok(!p.meteor && p.phase === 'return');
    } else {
      for (let j = 0; j < delay; j++) frame([hand(-.1, .68), hand(.1, .68, true)]);
      assert.equal(frame([hand(-.1, .68), hand(.1, .68)]), 'release');
      assert.equal(p.meteor, delay <= 8);
    }
  }
});

function memoryStorage() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}

test('progress keeps manual skies and unique medals, including with denied or invalid storage', async () => {
  const storage = memoryStorage(), key = 'playwall.timber.v1';
  const fresh = { mood: null, totalClears: 0, charms: 0 };
  for (const value of ['{', '{"mood":4,"totalClears":-4,"charms":64}', 'null']) {
    storage.setItem(key, value);
    assert.deepEqual(progress(storage).data, fresh);
  }
  const denied = () => { throw new Error('Blocked'); };
  for (const store of [null, { getItem: denied, setItem: denied }, { getItem: () => null, setItem: denied }]) {
    const session = progress(store);
    session.clear();
    session.dial(0);
    session.unlock(CHARMS.vault);
    session.flush();
    assert.deepEqual(session.data, { mood: 0, totalClears: 1, charms: 8 });
  }
  const session = progress(storage);
  session.dial(3);
  session.clear();
  for (const bit of Object.values(CHARMS)) {
    assert.equal(session.unlock(bit), true);
    assert.equal(session.unlock(bit), false);
  }
  await Promise.resolve();
  assert.deepEqual(JSON.parse(storage.getItem(key)), { mood: 3, totalClears: 1, charms: 63 });
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), pod = game.create({ PW: 1.8, PH: 1.6, group, storage });
  for (let i = 0; i < 30; i++) pod.update(.01, 0, [], []);
  assert.ok(pod.state.royal && pod.state.charms === 63);
  assert.equal(pod.state.mood, 'Neon Disco Night');
  // Royal ball glaze and all six medals hang from the festoon wire.
  const ball = group.getObjectByName('WreckingBall');
  assert.ok(ball.material.uniforms.uCoatK.value > .05);
  const medals = group.getObjectByName('WallHardware').material.uniforms.uMedals.value;
  assert.ok(medals.length === 6 && medals.every(m => m.w > 0));
  pod.dispose();
});

// ---------------------------------------------------------------- SNACK SMASH!
const ALL_SETS = w => [...towers(w, -.52), candyVault(w, -.52), weddingCake(w, -.52)];

test('every snack tower fits the counter, bears its weight, is tall and resets in place', () => {
  for (const width of [.6, 1.2, 2.8]) {
    const sets = towers(width, -.52);
    assert.equal(sets.length, 6);
    assert.ok(sets.filter(s => Math.max(...s.blocks.map(b => b.y + b.h / 2)) + .52 > .6).length >= 4);
    for (const set of ALL_SETS(width)) {
      assert.ok(set.blocks.length <= MAX_BLOCKS && MAX_BLOCKS <= 68);
      assert.ok(set.blocks.every(b => FOODS.includes(b.food)), set.name);
      assert.ok(set.blocks.some(b => ['chili', 'lemon', 'rainbow', 'soda'].includes(b.food)), set.name + ' has a gag food');
      const c = collapse(set.blocks, .475 * width, -.52);
      for (const b of c.blocks) {
        assert.ok(Math.abs(b.x) + b.hx <= .475 * width && b.z + b.hz <= -.55 && b.z - b.hz >= FAR, set.name);
        assert.ok(b.y - b.hy < -.519 || b.supportedBy.length, `${set.name} floating #${b.id}`);
      }
      const first = c.blocks[0];
      hit(c, first.x, first.y, first.z);
      c.step(.01);
      c.reset();
      assert.equal(c.fallen, 0);
      assert.ok(c.blocks.every((b, i) => !b.awake && b.y === set.blocks[i].y && b.claim === -1 && !b.eat));
    }
  }
});

test('the stack-drop lands every piece bottom to top inside the build window', () => {
  for (const set of ALL_SETS(1.2)) {
    const c = collapse(set.blocks, .57, -.52), times = landing(c.blocks);
    for (const a of c.blocks) for (const b of c.blocks) {
      if (a.y - a.hy < b.y - b.hy - 1e-9) assert.ok(times[a.id] <= times[b.id]);
    }
    assert.ok(Math.min(...times) >= .2 && Math.max(...times) <= 1.2 + 1e-6);
  }
});

test('each snack tower passes 72% with real heaves across PW 0.6 to 2.8', async () => {
  const { impact } = await import('./game.js');
  for (const width of [.6, 1.2, 2.8]) for (const height of [1.2, 2.4]) {
    for (const set of ALL_SETS(width)) {
      const c = collapse(set.blocks, width * .475, -.52);
      const p = pendulum(width, 0, height);
      const shots = [0, -.24, .24, -.37, .37, -.13, .13, -.06, .06];
      for (const x of shots) {
        hold(p, x * Math.min(width, 1.85), .32, .25, head);
        launch(p, 0, -.7, false);
        for (let i = 0; i < 450 && p.phase !== 'rest'; i++) {
          const prev = { x: p.x, y: p.y, z: p.z }, vx = p.vx, vz = p.vz, out = p.phase === 'out';
          step(p, 1 / 120, head);
          assert.ok(Math.abs(p.x) <= p.limit && p.z >= FAR);
          if (out && c.sweep(prev, p, RADIUS, vx, vz)) impact(p, -vz, () => {}, c);
          c.step(1 / 120);
        }
        assert.equal(p.phase, 'rest');
        if (c.cleared) break;
      }
      assert.ok(c.cleared, `${set.name} at ${width} x ${height}: ${c.fallen}/${c.blocks.length}`);
    }
  }
});

test('a toppled soda only fizzes on a direct hit and its geyser reaches 80 cm', () => {
  const c = collapse([brick(0, .05, -1, 'keg'), brick(0, .15, -1, 'keg'), brick(.79, .05, -1), brick(.83, .05, -1.6)], 1, 0);
  c.blocks.forEach(b => { b.food = 'soda'; });
  hit(c, 0, .05, -1);
  assert.ok(c.blocks[0].fuse > 0);
  for (let i = 0; i < 4; i++) c.step(.01);
  assert.ok(c.blocks[1].awake && c.blocks[1].fuse === 0, 'the soda on top only falls');
  for (let i = 0; i < 25; i++) c.step(.01);
  assert.ok(c.blocks[0].gone && c.blocks[2].awake && !c.blocks[3].awake);
  near(FIZZ, .8);
});

async function snackPod(opts = {}) {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), headNode = new Group();
  headNode.position.set(0, .2, 1.3);
  const pod = game.create({ PW: 1.4, PH: 1.8, group, head: headNode, ...opts });
  const frame = (hands = [], touches = [], dt = 1 / 90) => pod.update(dt, 0, touches, hands);
  frame();
  for (let i = 0; i < 140; i++) frame();
  return { pod, group, frame, st: pod.state, cast: pod.state.jellies, p: pod.state.ball };
}
// Topple a piece onto the counter beside a jelly so it is ready to eat.
function serve(st, j, food = 'pancake', dx = .12) {
  const b = st.blocks.find(b => !b.awake && !b.gone);
  b.awake = true; b.settled = 1; b.food = food; b.claim = -1;
  b.x = j.x + dx; b.z = j.z; b.y = st.floor + b.hy; b.vx = b.vy = b.vz = 0;
  return b;
}
const kinds = ['Bumbo', 'Wiggle', 'Pip'];

test('jellies rush settled food, gulp it whole and inflate with a springy overshoot up to Kaiju', async () => {
  const { pod, st, frame } = await snackPod();
  const [bumbo, ...others] = st.cast.heroes;
  // Heroes hatch big enough to read from the room, in front of the tower.
  assert.ok(st.cast.heroes.every(j => Math.abs(j.size - HATCH) < 1e-9 && j.z > -1.25));
  for (const j of others) { j.mode = 'disco'; j.timer = 1e9; }
  let overshoot = 0, eaten = 0;
  for (let n = 0; n < 40 && bumbo.target < KAIJU; n++) {
    const b = serve(st, bumbo);
    for (let i = 0; i < 120 && !b.gone; i++) { frame(); overshoot = Math.max(overshoot, bumbo.size - bumbo.target); }
    assert.ok(b.gone, 'snack ' + n + ' eaten');
    eaten++;
    for (let i = 0; i < 40; i++) frame();
  }
  for (let i = 0; i < 200; i++) { frame(); overshoot = Math.max(overshoot, bumbo.size - bumbo.target); }
  assert.ok(eaten >= 7 && eaten < 20, String(eaten));
  assert.ok(Math.abs(bumbo.target - KAIJU) < 1e-9 && Math.abs(bumbo.size - KAIJU) < .02);
  assert.ok(st.cast.stats.eaten >= eaten);
  // The Kaiju stays behind the glass at the front of the counter.
  const r = .42 * bumbo.size / .86;
  assert.ok(bumbo.z + r * .88 < 0 && bumbo.z >= -2.45);
  assert.equal(st.cast.heroes[0].mode, 'idle');
  pod.dispose();
});

test('voices scale inversely with body size: 2.1x tiny, 1x normal, 0.42x Kaiju', () => {
  near(Math.round(helium(.15) * 100) / 100, 2.1);
  near(helium(.45), 1);
  assert.ok(Math.abs(helium(1.5) - .42) < .005);
  near(helium(.01), 2.1); near(helium(9), .42);
  for (let s = .1; s < 2; s += .05) assert.ok(helium(s) >= helium(s + .05));
});

function strikeBall(cast, j, st, opts = {}) {
  const y = st.floor + j.y + j.size * .45;
  const p = { phase: 'out', x: j.x, y, z: j.z + .02, vx: 0, vz: -3, meteor: false, restX: 0, restY: st.ball.restY, ...opts };
  const prev = { x: j.x, y, z: j.z + .5 * Math.sign(p.vz || -1) * -1 };
  return cast.collide(prev, p);
}

test('a big jelly struck by the ball chunk-pops 35-45% smaller and blasts 2-3 mini Pips; the pool recycles', async () => {
  const { pod, st, frame, cast } = await snackPod();
  const wiggle = st.cast.heroes[1];
  wiggle.size = wiggle.target = 1;
  wiggle.x = 0; wiggle.z = -1.2;
  frame();
  const freeze = strikeBall(cast, wiggle, st);
  near(freeze, JELLY_HITSTOP);
  assert.ok(wiggle.target >= .55 - 1e-9 && wiggle.target <= .65 + 1e-9, String(wiggle.target));
  const born = st.cast.minis.filter(m => m.active).length + (st.cast.hitch.active ? 1 : 0);
  assert.ok(born >= 2 && born <= 3);
  assert.equal(strikeBall(cast, wiggle, st), 0, 'cooldown');
  // Small jellies only recoil.
  const pip = st.cast.heroes[2];
  pip.size = pip.target = POP_SIZE * .9; pip.x = .3; pip.z = -1.6;
  frame();
  strikeBall(cast, pip, st);
  assert.ok(Math.abs(pip.target - POP_SIZE * .9) < 1e-9 && pip.mode === 'fly');
  for (const j of st.cast.heroes) { j.mode = 'disco'; j.timer = 1e9; }
  for (let i = 0; i < 12; i++) cast.spawnMini(0, .2, -1.4, 0, 1, 0, TINY);
  assert.equal(st.cast.minis.filter(m => m.active).length, MINIS);
  assert.equal(st.cast.minis.length, MINIS);
  // Mini Pips land, run for scraps and keep growing.
  const mini = st.cast.minis[0];
  for (let i = 0; i < 120; i++) frame();
  assert.ok(st.cast.minis.some(m => m.active && m.mode !== 'fly'));
  const b = serve(st, mini, 'pancake', .08);
  for (let i = 0; i < 200 && !b.gone; i++) frame();
  assert.ok(b.gone && st.cast.minis.some(m => m.active && m.target > TINY));
  pod.dispose();
});

test('an Overcharged Meteor melts a jelly into a puddle for 2 s, then it boings back', async () => {
  const { pod, st, frame, cast } = await snackPod();
  const j = st.cast.heroes[0];
  j.x = 0; j.z = -1.3; j.size = j.target = .8;
  frame();
  strikeBall(cast, j, st, { meteor: true });
  assert.equal(j.mode, 'melt');
  for (let i = 0; i < 90; i++) frame();
  assert.ok(st.cast.heroes[0].mode === 'melt' && j.melt === 1);
  for (let i = 0; i < 110; i++) frame();
  assert.notEqual(j.mode, 'melt');
  assert.equal(j.melt, 0);
  pod.dispose();
});

test('food gags: chili rocket bowls, soda blimp floats into the lane, lemon raisin, rainbow disco coats the ball', async () => {
  const { pod, st, frame, cast, p } = await snackPod();
  const [bumbo, wiggle, pip] = st.cast.heroes;
  const eat = (j, food) => {
    // Only the chosen jelly is hungry; the others dance in place.
    for (const o of [...st.cast.heroes, ...st.cast.minis]) if (o !== j && o.mode !== 'blimp') { o.mode = 'disco'; o.timer = 1e9; }
    j.mode = 'idle';
    // A tower can clear and restack mid-gag; serve again on the new one.
    let b;
    for (let attempt = 0; attempt < 3 && !b?.gone; attempt++) {
      b = serve(st, j, food);
      // Reserve every other loose snack so the jelly eats the served one.
      for (const o of st.blocks) if (o !== b && !o.gone && o.claim < 0) o.claim = 99;
      for (let i = 0; i < 150 && !b.gone; i++) frame();
      for (const o of st.blocks) if (o.claim === 99) o.claim = -1;
    }
    assert.ok(b.gone, food);
  };
  // Chili: rockets around the counter and wakes standing food in its path.
  const fallen = st.fallen;
  eat(bumbo, 'chili');
  assert.equal(bumbo.mode, 'rocket');
  const x0 = bumbo.x, z0 = bumbo.z;
  let travel = 0;
  for (let i = 0; i < 200 && bumbo.mode === 'rocket'; i++) {
    frame();
    travel += 1;
    assert.ok(Math.abs(bumbo.x) <= .475 * 1.4 && bumbo.z <= -.55 && bumbo.z >= -2.45);
  }
  assert.ok(Math.hypot(bumbo.x - x0, bumbo.z - z0) > .1 || st.fallen > fallen);
  // Soda: bloats into a blimp that drifts into the ball lane, then a hit pops it.
  eat(wiggle, 'soda');
  assert.equal(wiggle.mode, 'blimp');
  for (let i = 0; i < 200; i++) frame();
  assert.ok(wiggle.bloat > .9 && Math.abs(wiggle.x) < .1 && wiggle.z > -1.2 && wiggle.y > 0);
  wiggle.cool = 0;
  const before = st.cast.minis.filter(m => m.active).length;
  strikeBall(cast, wiggle, st);
  assert.ok(wiggle.mode === 'fly' && st.cast.minis.filter(m => m.active).length >= Math.min(MINIS, before + 2));
  // Lemon: puckers into a 12 cm raisin that ricochets.
  eat(pip, 'lemon');
  assert.equal(pip.mode, 'raisin');
  frame();
  assert.ok(pip.sour > .9 && pip.mat.uniforms.squeeze.value > .9);
  const s = pip.node.scale.x * .82;
  near(Math.round(s * 1000) / 1000, RAISIN);
  // Rainbow: disco prism dance, and hitting a rainbow jelly coats the ball.
  const mini = cast.spawnMini(0, 0, -1.6, 0, 0, 0, .3);
  for (let i = 0; i < 60; i++) frame();
  eat(mini, 'rainbow');
  assert.equal(mini.mode, 'disco');
  frame();
  assert.equal(mini.mat.uniforms.rainbow.value, 1);
  p.mutation = null;
  mini.cool = 0;
  strikeBall(cast, mini, st);
  assert.ok(p.mutation === 'slime' || p.pending === 'slime');
  pod.dispose();
});

test('smashed specials grant ball powers, sour spray and a fizzy geyser that throws jellies', async () => {
  const { pod, st, frame, cast, p } = await snackPod();
  const smash = b => st.scene.sweep({ x: b.x, y: b.y, z: b.z + .3 }, b, RADIUS, 0, -2, null);
  const lemon = st.blocks.find(b => b.food === 'lemon'), chili = st.blocks.find(b => b.food === 'chili');
  const pip = st.cast.heroes[2];
  pip.x = Math.max(-.6, Math.min(.6, lemon.x + .25)); pip.z = Math.max(-2.2, Math.min(-.8, lemon.z));
  frame();
  assert.ok(smash(lemon));
  assert.equal(p.mutation, 'crystal');
  assert.ok(pip.sour > .9 && pip.cheeks > .9);
  assert.ok(smash(chili));
  assert.equal(p.mutation, 'gong');
  const bumbo = st.cast.heroes[0];
  bumbo.mode = 'idle'; bumbo.y = 0;
  cast.blast({ x: bumbo.x + .3, z: bumbo.z }, FIZZ);
  assert.ok(bumbo.mode === 'fly' && bumbo.vy > 1.2);
  const far = st.cast.heroes[1];
  far.mode = 'idle'; far.x = bumbo.x + 1.2;
  cast.blast({ x: bumbo.x, z: bumbo.z }, FIZZ);
  assert.equal(far.mode, 'idle');
  pod.dispose();
});

test('the living-room hitchhiker latches on, can be poked and pulled like taffy and is punted back', async () => {
  const { pod, st, frame, cast, p, group } = await snackPod();
  for (let i = 0; i < 300; i++) frame();
  const big = st.cast.heroes[1];
  big.size = big.target = 1; big.x = 0; big.z = -1.2;
  frame();
  strikeBall(cast, big, st);
  const rider = st.cast.hitch;
  assert.ok(rider.active, 'a mini latched on');
  const far = group.getObjectByName('Hitchhiker').children[0].children[0];
  const room = group.getObjectByName('HitchhikerRoom');
  assert.ok(far.material.stencilWrite && far.material.stencilRef === 128 && 'CLIP_FAR' in far.material.defines);
  assert.ok(!room.material.stencilWrite && 'CLIP_NEAR' in room.material.defines);
  assert.equal(room.material.uniforms, far.material.uniforms);
  frame();
  assert.equal(p.phase, 'rest');
  const node = group.getObjectByName('Hitchhiker');
  near(node.position.x, p.x);
  assert.ok(node.position.y > p.y && node.position.z > 0, 'rides in the room');
  // Poke with a bare fingertip.
  const cy = p.y + RADIUS * .78 + rider.size * .45;
  const tip = { id: 'right', x: p.x, y: cy, d: p.z };
  frame([], [tip]);
  assert.ok(far.material.uniforms.press.value > .2);
  // Pinch the crown and pull it like taffy; the ball ignores that hand.
  const top = p.y + RADIUS * .78 + rider.size * .85;
  const pinch = { id: 'right', hand: true, active: true, x: p.x, y: top, z: p.z, shape: { pinch: 1, palm: { x: p.x, y: top, z: p.z }, normal: { x: 0, y: 1, z: 0 }, curl: .5 } };
  frame([pinch], [{ id: 'right', x: p.x, y: top, d: p.z }]);
  assert.equal(st.cast.captured, 'right');
  assert.equal(cast.filter([pinch]).length, 0);
  for (let i = 1; i <= 10; i++) frame([pinch], [{ id: 'right', x: p.x, y: top + .01 * i, d: p.z }]);
  assert.ok(far.material.uniforms.pull.value.y > .1);
  assert.equal(p.phase, 'rest');
  pinch.active = false; pinch.shape.pinch = 0;
  frame([pinch], [{ id: 'right', x: p.x, y: top + .1, d: p.z }]);
  assert.equal(st.cast.captured, null);
  // Heave the ball: the rider is punted back into the counter as a mini.
  launch(p, 0, -1.4, true);
  const active = st.cast.minis.filter(m => m.active).length;
  for (let i = 0; i < 60 && rider.active; i++) frame();
  assert.ok(!rider.active);
  assert.ok(st.cast.minis.filter(m => m.active).length >= Math.min(MINIS, active + 1) || active === MINIS);
  pod.dispose();
});

test('glass-splat: knocked toward the room a jelly faceplants on the glass, slides down and flops back', async () => {
  const { pod, st, frame, cast } = await snackPod();
  const j = st.cast.heroes[0];
  for (const o of st.cast.heroes) if (o !== j) o.x = o.kind === 1 ? -.5 : .5;
  j.size = j.target = .4; j.x = 0; j.z = -1.0;
  frame();
  strikeBall(cast, j, st, { phase: 'return', vz: 2 });
  let splat = false, front = -Infinity;
  for (let i = 0; i < 60 && !splat; i++) { frame(); splat = j.mode === 'splat'; }
  assert.ok(splat);
  const r = .42 * j.size / .86;
  front = j.z + r * .88;
  assert.ok(front < 0 && front > -.03, String(front));
  frame();
  assert.ok(j.press > .9 && j.cheeks > .9 && j.surprise > .9);
  assert.ok(st.cast.stats.splats >= 1);
  for (let i = 0; i < 400 && j.mode !== 'idle'; i++) frame();
  assert.equal(j.mode, 'idle');
  assert.ok(j.z <= -.55 && j.y === 0);
  pod.dispose();
});

test('after a lull the standing jellies stack into a swaying totem that one smash scatters', async () => {
  const { pod, st, frame, cast } = await snackPod();
  // Knock the stack down from the top to just over half, then let the
  // jellies finish the leftovers.
  const order = [...st.blocks].sort((a, b) => b.y - a.y);
  for (const b of order) {
    if (st.fallen >= st.blocks.length * .55) break;
    if (!b.awake) st.scene.sweep({ x: b.x, y: b.y, z: b.z + .2 }, b, .01, 0, -1, null);
  }
  assert.ok(!st.scene.cleared);
  for (const b of st.blocks) if (b.awake) b.gone = true;
  for (let i = 0; i < 400 && !st.cast.totem; i++) frame();
  assert.ok(st.cast.totem);
  const stack = st.cast.heroes.filter(j => j.mode === 'totem').sort((a, b) => a.level - b.level);
  assert.ok(stack.length >= 2 && stack[1].level > 0 && stack[0].level === 0);
  for (let i = 0; i < 60; i++) frame();
  assert.ok(stack[1].y > .5 * stack[1].level);
  stack[0].cool = 0;
  strikeBall(cast, stack[0], st);
  assert.ok(!st.cast.totem && stack.every(j => j.mode !== 'totem'));
  pod.dispose();
});

test('pod lifecycle: prewarm contract, stencil ownership, bell rebuild and full disposal', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), headNode = new Group();
  group.position.set(.2, 1.2, .1);
  headNode.position.set(.2, 1.5, 1.42);
  let closed = false;
  const pod = game.create({ PW: 1.2, PH: 2.4, group, head: headNode,
    room: { glassZ: -.018, setPortal(open) { closed = !open; } } });
  const { state } = pod;
  assert.ok(pod.ready && !closed);
  const owned = new Set(), disposed = new Set();
  group.traverse(o => {
    if (o.material) assert.ok(pod.warmMaterials.includes(o.material), o.name);
    for (const r of [o.geometry, o.material]) if (r && !owned.has(r)) { owned.add(r); r.addEventListener('dispose', () => disposed.add(r)); }
  });
  assert.ok(!group.getObjectByProperty('isLight', true));
  const frame = (hands = []) => pod.update(.01, 0, [], hands);
  frame();
  assert.ok(closed);
  // The mask writes bit 0x80 first; every recessed jelly reads it.
  const mask = group.getObjectByName('PortalMask');
  assert.ok(mask.renderOrder === -90 && mask.material.stencilWriteMask === 0x80 && mask.material.stencilRef === 128);
  for (const name of kinds) {
    group.getObjectByName(name).traverse(o => {
      if (o.material) assert.ok(o.material.stencilWrite && o.material.stencilRef === 128 && o.material.stencilFuncMask === 0x80, name);
    });
  }
  for (const name of ['WallHardware', 'WreckingBall', 'HitchhikerRoom', 'HitchhikerLimbs', 'RoomSpecks']) {
    assert.ok(!group.getObjectByName(name).material.stencilWrite, name);
  }
  for (const name of ['CandyCounter', 'WreckingBallRecessed', 'JellyLimbs', 'Specks', 'Stains']) {
    assert.ok(group.getObjectByName(name).material.stencilWrite, name);
  }
  const [near0, far0] = group.getObjectsByProperty('name', 'SkyChain');
  assert.ok(!near0.material.stencilWrite && far0.material.stencilWrite);
  const [sheathNear, sheathFar] = group.getObjectsByProperty('name', 'TensionSheath');
  assert.ok(!sheathNear.material.stencilWrite && sheathFar.material.stencilWrite);
  group.traverse(o => { if (o.isInstancedMesh) assert.equal(o.visible, o.count > 0); });
  assert.equal(state.tower, 'Leaning Tower of Pancakes');
  assert.ok(state.rebuilding);
  for (let i = 0; i < 150; i++) frame();
  assert.ok(!state.rebuilding);
  frame([hand(0, .342, true)]);
  assert.equal(state.ball.phase, 'held');
  frame([hand(0, .342)]);
  for (let i = 0; i < 80 && !state.hitstop; i++) frame();
  assert.ok(state.hitstop > .025 && state.fallen > 0);
  const z = state.ball.z;
  frame(); frame();
  near(state.ball.z, z);
  const bell = state.bell;
  for (let i = 0; i < 300 && state.ball.phase !== 'rest'; i++) frame();
  frame([hand(bell.x, .417, false, bell.y)]);
  frame([hand(bell.x, .342, false, bell.y)]);
  assert.equal(state.tower, '12-Layer Mega-Burger');
  assert.ok(state.rebuilding && state.fallen === 0);
  pod.dispose();
  assert.equal(group.children.length, 0);
  assert.equal(disposed.size, owned.size);
});

test('the sixth regular clear brings the wedding cake, crown slow-mo crunch and 2.4 s jelly opera', async () => {
  const { pod, st, frame } = await snackPod();
  const seen = [];
  const topple = () => st.scene.blast({ x: 0, y: st.floor, z: -1.5 }, 9, 4);
  for (let n = 0; n < 6; n++) {
    const name = st.tower;
    seen.push(name);
    for (let i = 0; i < 150 && st.rebuilding; i++) frame();
    topple();
    for (let i = 0; i < 700 && st.tower === name; i++) frame();
  }
  assert.equal(new Set(seen).size, 6);
  assert.equal(st.demolished, 6);
  assert.equal(st.tower, 'Grand Wedding-Cake Monolith');
  for (let i = 0; i < 150 && st.rebuilding; i++) frame();
  topple();
  near(st.slowMo, .38);
  let encore = 0, fired = 0;
  for (let i = 0; i < 400 && st.tower === 'Grand Wedding-Cake Monolith'; i++) {
    frame();
    encore = Math.max(encore, st.encore); fired = Math.max(fired, st.fireworks);
  }
  assert.ok(encore >= 2.38 && fired === 6, `${encore} ${fired}`);
  assert.ok(st.charms & CHARMS.citadel);
  assert.equal(st.tower, 'Leaning Tower of Pancakes');
  pod.dispose();
});

test('30 simulated minutes at 90 Hz across five sessions: finite, clear of the face, no leaks, <= 32 draws', async t => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const storage = memoryStorage(), names = new Set(), skies = new Set(), powers = new Set(), modes = new Set();
  const hz = 90, perVisit = 360 * hz;
  let seed = 478, frames = 0, peak = 0, idle = 0, bad = 0, lost = 0, clears = 0, meteors = 0;
  let eaten = 0, pops = 0, splats = 0, rides = 0, kaiju = 0;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function finite(obj, label) {
    for (const k in obj) {
      const value = obj[k];
      if (typeof value === 'number' && !Number.isFinite(value)) assert.fail(label + '.' + k + ' frame ' + frames);
    }
  }
  for (let session = 0; session < 5; session++) {
    const group = new Group(), head = new Group(), eye = head.position;
    eye.z = 1.26;
    const pod = game.create({ PW: [1.8, .6, 2.8, 1.2, 1.4][session], PH: [1.6, 1.2, 2.4, 1.8, 1.5][session], head, group, storage });
    assert.ok(pod.ready);
    const owned = new Set(), disposed = new Set();
    group.traverse(o => {
      for (const r of [o.geometry, o.material]) if (r && !owned.has(r)) { owned.add(r); r.addEventListener('dispose', () => disposed.add(r)); }
    });
    const s = pod.state, p = s.ball, cast = s.cast;
    assert.equal(s.totalClears, clears);
    let remaining = perVisit, stable = 0, rode = false;
    function frame(hands = [], touches = []) {
      if (!remaining) return;
      remaining--; frames++;
      const wasMeteor = p.meteor;
      const lean = s.slowMo && frames % 9 === 0;
      eye.set(.118 * Math.sin(frames / 91), lean ? p.y : .06 * Math.cos(frames / 64),
        lean ? .64 : 1.23 + .09 * Math.sin(frames / 53));
      pod.update(1 / hz, frames / hz, touches, hands);
      finite(s, 'state'); finite(p, 'ball');
      for (const b of s.blocks) finite(b, 'block');
      for (const j of [...cast.heroes, ...cast.minis, cast.hitch]) {
        finite(j, 'jelly');
        if (j.active) {
          modes.add(j.mode);
          assert.ok(j.size > .05 && j.size <= 1.75, 'size ' + j.size);
          if (j.hero && j.size > 1.45) kaiju++;
        }
      }
      const gap = Math.abs(eye.y - p.y) < .2 ? .54 : p.phase === 'held' ? .34 : .42;
      if (Math.hypot(eye.x - p.x, eye.z - p.z) < gap - 1e-7) assert.fail('unsafe frame ' + frames);
      const calls = batches(group);
      peak = Math.max(peak, calls);
      names.add(s.tower);
      skies.add(s.mood);
      if (p.phase === 'out' && p.mutation) powers.add(p.mutation);
      if (p.meteor && !wasMeteor) meteors++;
      if (cast.hitch.active && !rode) { rides++; rode = true; }
      if (!cast.hitch.active) rode = false;
      stable = !s.rebuilding && p.phase === 'rest' && s.encore < 0 ? stable + 1 : 0;
      if (stable > hz) idle = Math.max(idle, calls);
    }
    function wait(n) { for (let j = 0; remaining && j < n; j++) frame(); }
    function tap(at) {
      frame([hand(at.x, .435, false, at.y)]);
      frame([hand(at.x, .36, false, at.y)]);
    }
    function throwBall(x, charge, noisy) {
      const start = p.x;
      for (let j = 0; remaining && j <= (charge ? 84 : 32); j++) {
        const u = Math.min(j / 32, 1), cx = start + (x - start) * u, z = .36 + .32 * u;
        const right = hand(cx + (charge ? .086 : 0), z, true, p.y);
        right.id = 'right';
        const left = hand(cx - .086, z, true, p.y);
        left.id = 'left';
        if (noisy && random() < .033) {
          if (random() < .5) { frame(); lost++; }
          else { right.shape.palm.z = NaN; frame([right]); bad++; }
        } else frame(charge ? [left, right] : [right]);
        if (p.phase !== 'held') return;
      }
      const a = hand(x + (charge ? .086 : 0), .68, false, p.y), b = hand(x - .086, .68, false, p.y);
      a.id = 'right'; b.id = 'left';
      frame(charge ? [a, b] : [a]);
    }
    frame();
    for (let i = 0; i < 3; i++) { tap(s.bell); wait(42); }
    let attempt = 0, dialAt = remaining;
    const span = Math.min(1.85, [1.8, .6, 2.8, 1.2, 1.4][session]);
    const lanes = [0, -.24, .24, -.37, .37, -.13, .13];
    while (remaining) {
      if (s.rebuilding || s.encore >= 0 || p.phase !== 'rest') { frame(); continue; }
      if (cast.hitch.active && random() < .3) {
        // Poke the hitchhiker with a bare fingertip while it rides home.
        const y = p.y + .12;
        frame([], [{ id: 'left', x: p.x, y, d: p.z }]);
        continue;
      }
      if (remaining <= dialAt) { tap(s.dial); dialAt = remaining - 40 * hz; }
      if (attempt % 25 === 24) tap(s.bell);
      throwBall(lanes[attempt++ % lanes.length] * span, random() < .4, random() < .18);
      wait((random() * 120) | 0);
    }
    clears = s.totalClears;
    eaten += cast.stats.eaten; pops += cast.stats.pops; splats += cast.stats.splats;
    pod.dispose();
    assert.equal(group.children.length, 0);
    assert.equal(disposed.size, owned.size, 'every owned geometry and material disposed');
  }
  t.diagnostic(JSON.stringify({ frames, clears, meteors, eaten, pops, splats, rides, kaiju, lost, bad, idle, peak,
    towers: names.size, skies: skies.size, powers: [...powers], modes: [...modes] }));
  assert.equal(frames, 1800 * hz);
  assert.ok(names.size >= 7 && skies.size === 4 && powers.size === 3);
  assert.ok(clears > 50 && meteors >= 5 && eaten > 100 && pops > 10 && splats > 0 && lost && bad);
  assert.ok(peak <= 32 && idle <= 28, `draws peak ${peak}, idle ${idle}`);
});

test('a stalled tower teeters over: topple drops every standing piece', () => {
  const c = collapse([brick(0, .05, -1), brick(0, .15, -1), brick(0, .25, -1), brick(.6, .05, -1.9)], 1, 0);
  hit(c, 0, .05, -1);
  for (let i = 0; i < 30; i++) c.step(.01);
  const before = c.fallen;
  assert.ok(c.topple());
  assert.ok(c.blocks[1].delay < c.blocks[2].delay || c.blocks[1].awake, 'lowest first');
  for (let i = 0; i < 200; i++) c.step(.01);
  assert.equal(c.fallen, 4);
  assert.ok(before < 4 && c.cleared);
  assert.equal(c.topple(), false, 'nothing left to topple');
});

test('three swings that fell nothing new make the leftovers teeter over', async () => {
  const { pod, st, frame, p } = await snackPod();
  const fallen = st.fallen;
  for (let k = 0; k < 3; k++) {
    // A whiff: the ball leaves and docks again without touching anything.
    p.phase = 'out';
    frame([], [], 1e-6);
    p.phase = 'rest';
    frame([], [], 1e-6);
  }
  assert.equal(st.teeters, 1);
  for (let i = 0; i < 200; i++) frame();
  assert.ok(st.fallen > fallen && (st.scene.cleared || st.fallen === st.blocks.length));
  pod.dispose();
});

test('small jellies scurry out of the ball lane while it is pulled back; a Kaiju stands its ground', async () => {
  const { pod, st, frame, p } = await snackPod();
  const [small, big, other] = st.cast.heroes;
  other.x = .6;
  small.size = small.target = .3; small.x = .02; small.z = -1;
  big.size = big.target = DODGE + .3; big.x = -.02; big.z = -1.1;
  const bigX = big.x;
  // A pinch pulls the ball straight back and holds it there.
  for (let i = 0; i < 40; i++) {
    const h = hand(0, .36 + Math.min(.3, i * .01), true, p.y);
    h.id = 'right';
    frame([h]);
  }
  assert.equal(p.phase, 'held');
  assert.ok(Math.abs(small.x) > .2, 'small jelly dodged ' + small.x);
  assert.ok(Math.abs(big.x - bigX) < .2, 'Kaiju held its ground');
  pod.dispose();
});

test('a released ball keeps its momentum: it swings out, comes back on its own and bobs past home into the cradle', () => {
  const p = pendulum(1.4, .3, 1.8);
  hold(p, 0, .3, .3, head);
  launch(p, 0, -.6, false);
  let far = 0, past = -Infinity, docked = false, steps = 0;
  while (p.phase !== 'rest' && steps++ < 900) {
    step(p, 1 / 120, head);
    far = Math.min(far, p.z);
    if (p.cradled) { docked = true; past = Math.max(past, p.z); }
  }
  assert.equal(p.phase, 'rest');
  assert.ok(far < -1.2, 'swung deep ' + far);
  assert.ok(docked && past > HOME + .005, 'overshoots home ' + past);
  assert.ok(Math.abs(p.swayVz) > 0, 'leftover motion becomes sway');
});

test('the chain hangs straight under load, whips when kicked slack and straightens again', async () => {
  const { rope, NODES } = await import('./rope.js');
  const { Vector3 } = await import('three');
  const r = rope(), a = new Vector3(0, 2.5, -.68), b = new Vector3(0, 0, .2);
  const bend = () => Math.max(...r.pos.map((n, i) => {
    const t = i / NODES;
    return Math.hypot(n.x - (a.x + (b.x - a.x) * t), n.y - (a.y + (b.y - a.y) * t), n.z - (a.z + (b.z - a.z) * t));
  }));
  for (let i = 0; i < 90; i++) r.update(1 / 90, a, b);
  assert.ok(bend() < .01, 'taut ' + bend());
  r.kick(.02);
  let peak = 0;
  for (let i = 0; i < 30; i++) { b.x = .1 * Math.sin(i / 5); r.update(1 / 90, a, b); peak = Math.max(peak, bend()); }
  assert.ok(peak > .05, 'whips ' + peak);
  for (let i = 0; i < 300; i++) r.update(1 / 90, a, b);
  assert.ok(bend() < .02 && r.slack < 1e-3);
  assert.ok(r.pos.every(n => Number.isFinite(n.x + n.y + n.z)));
});

test('pulling back clicks a ratchet about once per tenth of the pull', async () => {
  const { pod, st, frame, p } = await snackPod();
  for (let i = 0; i < 60; i++) {
    const h = hand(0, .36 + Math.min(.32, i * .008), true, p.y);
    h.id = 'right';
    frame([h]);
  }
  assert.equal(p.phase, 'held');
  assert.ok(st.clicks >= 5 && st.clicks <= Math.floor(p.prog * 10), `${st.clicks} clicks at ${p.prog}`);
  pod.dispose();
});

test('raising the hands winches the chain: the swing runs higher, stays under the rim and eases back at rest', () => {
  for (const [w, h] of [[.6, 1.2], [1.4, 1.6], [2.8, 2.4]]) {
    const low = pendulum(w, .2, h), high = pendulum(w, .2, h);
    for (let i = 0; i < 60; i++) { hold(low, 0, .3, 1 / 90, head); hold(high, 0, .3, 1 / 90, head, 1, .6); }
    assert.ok(high.lift > 0 && high.lift <= Math.min(LIFT_MAX, high.liftMax) + 1e-9);
    assert.ok(high.y > low.y + .2, 'held ball rises');
    // At the tower's depth the raised swing passes much higher.
    assert.ok(flightY(high, -1.3) - flightY(low, -1.3) > .3);
    // Under the top rim where it crosses the glass.
    assert.ok(flightY(high, 0) <= h / 2 - .06 - RADIUS - .04 + 1e-9);
    launch(high, 0, -.6, false);
    let steps = 0;
    while (high.phase !== 'rest' && steps++ < 900) step(high, 1 / 120, head);
    for (let i = 0; i < 400; i++) step(high, 1 / 120, head);
    assert.equal(high.phase, 'rest');
    assert.ok(high.lift < .01 && Math.abs(high.chain - high.length) < .01, 'winch eases back');
    assert.ok(Number.isFinite(high.y));
  }
});

test('lifting a pinched hand raises the ball through the real hand controls', () => {
  const p = pendulum(1.4, .3, 1.8), pads = input();
  for (let i = 0; i < 4; i++) pads.update(p, [hand(.0, .36, true, p.y)], .01, head);
  assert.equal(p.phase, 'held');
  const y0 = p.y;
  for (let i = 0; i < 60; i++) pads.update(p, [hand(.0, .40, true, y0 + Math.min(.3, i * .006))], .01, head);
  assert.ok(p.lift > .15 && p.y > y0 + .12, `lift ${p.lift}`);
});
