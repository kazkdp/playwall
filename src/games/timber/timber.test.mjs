import test from 'node:test';
import assert from 'node:assert/strict';
import { collapse, swept, HITSTOP, MAX_BLOCKS, FIZZ } from './collapse.js';
import { BITES, bite } from './bites.js';
import { contact, advance } from './touch.js';
import { controls } from './hands.js';
import { moods } from './moods.js';
import { progress, MAX_SAVED } from './progress.js';
import { level, stars, LEVELS, JELLY, BOSS } from './levels.js';
import { landing, FOODS, BUILD } from './food.js';
import { JELLY_HITSTOP, GROW_CAP, OUT_TIME } from './cast.js';
import { helium } from './audio.js';
import { pendulum, hold, launch, step, protect, award, rebound, flightY, HOME, FAR, RADIUS, LIFT_MAX } from './pendulum.js';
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
  assert.equal(c.fallen, 6);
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
const input = () => controls(0);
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

test('a controller can swing forward while gripped and releases on trigger up', () => {
  const p = pendulum(1.8, 0, 1.6), pads = input(), pulses = [];
  const grip = { hand: false, id: 'right', active: true, x: 0, y: p.y, z: HOME,
    buzz: (v, ms) => pulses.push([v, ms]) };
  const frame = () => pads.update(p, [grip], .01, head);
  assert.equal(frame(), 'lock');
  near(p.weightDip, .015); near(p.flash, 1);
  for (let i = 0; i < 30; i++) { grip.z += .01; frame(); }
  assert.ok(p.prog <= .72 && !p.overcharged);
  for (let i = 0; i < 4 && p.phase === 'held'; i++) { grip.z -= .055; frame(); }
  assert.equal(p.phase, 'held');
  grip.active = false;
  frame();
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
  for (const kind of ['sunbell']) {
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
  for (const [k, scale] of scales.entries()) {
    assert.deepEqual(scale.map((_, i) => pitch(mood.index, i)), scale);
    starts.length = 0;
    bank.play('domino', 6);
    assert.ok(starts.some(([, hz]) => hz === scale[1] * 2));
    starts.length = 0;
    bank.play('oneshot');
    // Feed the look-ahead in frame steps. The last rescue must not queue
    // every note and harmony on its own frame.
    assert.ok(starts.length < 16);
    for (let i=0; i<54; i++) {
      ctx.currentTime += 1/90;
      bank.update(1/90,0);
    }
    const notes = starts.filter(([param]) => nodes.some(n => n.type === 'sine' && n.frequency === param));
    assert.equal(new Set(notes.map(n => n[2])).size, 7);
    for (const sound of ['gasp', 'ooh', 'charge', 'giggle', 'cheer', 'clear', 'rhythm', 'star',
      'level', 'rock', 'firework', 'finale', 'ratchet', 'dock']) {
      ctx.currentTime++;
      bank.play(sound, 2);
      bank.update(.01, .85, 1);
    }
    mood.set((k + 1) % 4);
  }
  // A simultaneous tower break stays within the prewarmed audio bank.
  for (const food of ['pancake','wafer','jam','orange','candybar']) {
    ctx.currentTime += .12;
    starts.length = 0;
    for (let i=0; i<48; i++) bank.crack({food,vy:-2},true,.25);
    assert.equal(starts.length,0);
    bank.update(.12,0);
    assert.ok(starts.length > 0 && starts.length < 40);
  }
  bank.play('finale');
  bank.play('level');
  starts.length = 0;
  ctx.currentTime += .6;
  bank.update(.01,0);
  assert.equal(starts.length,0,'changing boards cancels future fanfare events');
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
  const pod = game.create({ campaign: true, PW: 1.4, PH: 1.8, group, head: headNode, ...opts });
  const frame = (hands = [], touches = [], dt = 1 / 90) => pod.update(dt, 0, touches, hands);
  frame();
  for (let i = 0; i < 140; i++) frame();
  return { pod, group, frame, st: pod.state, cast: pod.state.jellies, p: pod.state.ball };
}
// Wait until the level is built and its jellies have landed on their perches.
function settle(frame, cast) {
  for (let i = 0; i < 600 && cast.state.heroes.some(j => j.mode === 'arrive'); i++) frame();
}

test('voices scale inversely with body size: 2.1x tiny, 1x normal, 0.42x Kaiju', () => {
  near(Math.round(helium(.15) * 100) / 100, 2.1);
  near(helium(.45), 1);
  assert.ok(Math.abs(helium(1.5) - .42) < .005);
  near(helium(.01), 2.1); near(helium(9), .42);
  for (let s = .1; s < 2; s += .05) assert.ok(helium(s) >= helium(s + .05));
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
  assert.ok(before < 4 && c.fallen === 4);
  assert.equal(c.topple(), false, 'nothing left to topple');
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

const COUNTER = (w, b) => Math.abs(b.x) + b.w / 2 <= w * .475 + 1e-6 && b.z - b.d / 2 >= -2.45 - 1e-6 &&
  b.z + b.d / 2 <= -.55 + 1e-6;

test('every level fits the counter, bears its weight and seats 1-3 reachable jellies across PW 0.6 to 2.8', () => {
  for (const w of [.6, 1, 1.4, 2, 2.8]) {
    const p = pendulum(w, .2, 1.6);
    for (let n = 0; n < 2 * LEVELS; n++) {
      const info = level(n, w, -.52), mirror = level(n % LEVELS, w, -.52);
      assert.ok(info.blocks.length <= MAX_BLOCKS && info.par >= info.crew.length, info.name);
      assert.ok(info.crew.length >= 1 && info.crew.length <= 3, info.name);
      assert.equal(new Set(info.crew.map(c => c.kind)).size, info.crew.length, 'one of each jelly');
      assert.equal(info.boss, n % LEVELS === LEVELS - 1);
      const scene = collapse(info.blocks, w * .475, -.52);
      for (const [i, b] of scene.blocks.entries()) {
        assert.ok(COUNTER(w, b), `${info.name} piece ${i} off the counter at ${w}`);
        // Everything off the floor rests on (or a gong hangs from) a piece.
        if (b.y - b.hy > -.52 + 1e-3) assert.ok(b.supportedBy.length, `${info.name} piece ${i} floats`);
        if (n >= LEVELS) near(b.x, -mirror.blocks[i].x);
      }
      for (const c of info.crew) {
        const perch = scene.blocks[c.on];
        assert.ok(perch && perch.kind !== 'gong' && perch.kind !== 'rock', info.name);
        assert.ok(perch.y + perch.hy > -.52 + .05, 'perched off the counter');
        // The ball (or the soda beside it) can reach every jelly.
        assert.ok(Math.abs(perch.x) <= p.limit + RADIUS + .12, `${info.name} jelly out of reach at ${w}`);
        assert.equal(c.size, info.boss && c.kind === 0 ? BOSS : JELLY);
        assert.equal(c.hp, info.boss && c.kind === 0 ? 2 : 1);
      }
    }
  }
});

test('stars: par or better earns three, up to two over par two, otherwise one', () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(s => stars(s, 1)), [3, 2, 2, 1, 1]);
  assert.deepEqual([2, 3, 5].map(s => stars(s, 3)), [3, 3, 2]);
});

test('progress resumes the level and keeps the best stars, with denied or invalid storage', async () => {
  const storage = memoryStorage();
  const a = progress(storage);
  assert.equal(a.data.level, 0);
  assert.equal(a.finish(0, 2), 2);
  assert.equal(a.finish(1, 3), 3);
  assert.equal(a.total, 5);
  await Promise.resolve();
  const b = progress(storage);
  assert.equal(b.data.level, 2);
  assert.equal(b.finish(0, 1), 2, 'a worse replay keeps the best');
  assert.equal(b.finish(0, 3), 3);
  assert.equal(b.total, 6);
  storage.setItem('playwall.timber.v2', JSON.stringify({ level: 99, best: [3, 'x', 7, -1] }));
  const c = progress(storage);
  assert.deepEqual(c.data.best, [3, 0, 0, 0]);
  assert.equal(c.data.level, 4);
  const denied = progress({ getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } });
  assert.equal(denied.finish(0, 3), 3);
  await Promise.resolve();
  assert.equal(denied.finish(MAX_SAVED + 5, 2), 2);
});

test('the build drops every piece bottom to top inside the build window', () => {
  for (let n = 0; n < LEVELS; n++) {
    const blocks = collapse(level(n, 1.4, -.52).blocks, .66, -.52).blocks, times = landing(blocks);
    for (const [i, b] of blocks.entries()) {
      assert.ok(times[i] > 0 && times[i] <= 1.2 + 1e-6 && times[i] < BUILD);
      if (b.kind !== 'gong') for (const a of b.supportedBy) assert.ok(times[a.id] <= times[i], 'supports land first');
    }
  }
  assert.ok(FOODS.includes('rockcandy'));
});

test('rock candy never falls: the ball clonks straight back off it', () => {
  const c = collapse([brick(0, .1, -1, 'rock', .2, .2, .2), brick(0, .25, -1, 'slab')], 1, 0);
  assert.equal(c.sweep({ x: 0, y: .1, z: -.8 }, { x: 0, y: .1, z: -1 }, .04, 0, -3), 2);
  assert.ok(!c.blocks[0].awake && !c.blocks[1].awake && c.fallen === 0);
  assert.equal(c.sweep({ x: 0, y: .19, z: -.8 }, { x: 0, y: .19, z: -1 }, .04, 0, -3), 3);
  assert.equal(c.fallen, 1);
  assert.equal(c.topple(), false, 'rock never teeters');
  // Falling food lands on the rock top, not inside it.
  for (let i = 0; i < 200; i++) c.step(.01);
  const slab = c.blocks[1];
  assert.ok(slab.y - slab.hy > .18 || Math.abs(slab.x) > .15 || Math.abs(slab.z + 1) > .15, 'not inside the rock');
  const p = pendulum(1.4, .2, 1.6);
  launch(p, 0, 0, false);
  for (let i = 0; i < 40; i++) step(p, 1 / 120, head);
  const x = p.x, z = p.z, vz = p.vz;
  assert.ok(vz < 0);
  rebound(p, x, z + .01);
  assert.equal(p.phase, 'return');
  assert.ok(p.vz > 0 && p.vz <= .32 * -vz + 1e-9);
  for (let i = 0; i < 900 && p.phase !== 'rest'; i++) step(p, 1 / 120, head);
  assert.equal(p.phase, 'rest');
});

test('jellies drop onto their perches; knock them all down to win, earn stars and move on', async () => {
  const storage = memoryStorage();
  const { pod, st, frame, cast } = await snackPod({ storage });
  settle(frame, cast);
  assert.equal(st.level, 0);
  assert.equal(st.name, 'Pancake Stack');
  const [pip] = cast.state.heroes.filter(j => j.active);
  assert.equal(pip.mode, 'perch');
  near(pip.y, pip.perch.y + pip.perch.hy - st.floor);
  assert.equal(st.standing, 1);
  // Pretend one swing knocked the stack over.
  st.ball.swingsOnFortress = 1;
  st.scene.topple();
  for (let i = 0; i < 400 && !st.won; i++) frame();
  assert.ok(st.won && st.standing === 0 && pip.out);
  assert.equal(st.stars, 3);
  assert.equal(st.total, 3);
  for (let i = 0; i < 400 && st.level === 0; i++) frame();
  assert.equal(st.level, 1);
  assert.equal(st.name, 'Up High');
  assert.ok(st.rebuilding && !st.won);
  pod.dispose();
  await Promise.resolve();
  // A new visit resumes on the next level.
  const again = await snackPod({ storage });
  assert.equal(again.st.level, 1);
  assert.deepEqual(again.st.best, [3]);
  again.pod.dispose();
});

function strikeBall(cast, j, st, opts = {}) {
  const y = st.floor + j.y + j.size * .45;
  const p = { phase: 'out', x: j.x, y, z: j.z + .02, vx: 0, vz: -3, meteor: false, ...opts };
  const prev = { x: j.x, y, z: j.z + (p.vz < 0 ? .3 : -.3) };
  return cast.collide(prev, p);
}

test('a direct hit knocks a jelly off its perch; the boss takes two', async () => {
  const { pod, st, frame, cast } = await snackPod();
  st.play(7);
  for (let i = 0; i < 200; i++) frame();
  settle(frame, cast);
  assert.equal(st.name, 'King Bumbo');
  const [king] = cast.state.heroes;
  assert.ok(king.active && king.size === BOSS && king.mode === 'perch');
  assert.equal(strikeBall(cast, king, st), JELLY_HITSTOP);
  assert.equal(king.mode, 'perch', 'the king shrugs off the first hit');
  for (let i = 0; i < 90; i++) frame();
  assert.equal(strikeBall(cast, king, st), JELLY_HITSTOP);
  assert.equal(king.mode, 'fly');
  for (let i = 0; i < 300 && !king.out; i++) frame();
  assert.ok(king.out);
  assert.equal(st.standing, 2);
  pod.dispose();
});

test('a fizzing soda throws the jelly off its rock perch', async () => {
  const { pod, st, frame, cast } = await snackPod();
  st.play(4);
  for (let i = 0; i < 200; i++) frame();
  settle(frame, cast);
  assert.equal(st.name, 'Soda Pop');
  const can = st.blocks.find(b => b.kind === 'keg');
  st.scene.sweep({ x: can.x, y: can.y, z: can.z + .2 }, { x: can.x, y: can.y, z: can.z }, RADIUS, 0, -3);
  for (let i = 0; i < 400 && !st.won; i++) frame();
  assert.ok(st.won, 'the fizz knocked Bumbo down');
  pod.dispose();
});

test('a miss lets survivors snack and puff up (capped); three misses and they tumble off', async () => {
  const { pod, st, frame, cast, p } = await snackPod();
  st.play(1);
  for (let i = 0; i < 200; i++) frame();
  settle(frame, cast);
  const wiggle = cast.state.heroes[1];
  for (let k = 0; k < 8; k++) {
    // Spill a snack on the counter beside the rock.
    const b = st.blocks.find(b => !b.awake && b.kind === 'slab' && b !== wiggle.perch);
    if (b) { b.awake = true; b.settled = 1; b.x = .2; b.z = -1.3; b.y = st.floor + b.hy; b.vx = b.vy = b.vz = 0; }
    else {
      const spare = st.blocks.find(b => b.gone && b.kind === 'slab');
      if (!spare) break;
      spare.gone = false; spare.eat = 0; spare.claim = -1; spare.awake = true; spare.settled = 1;
      spare.x = .2; spare.z = -1.3; spare.y = st.floor + spare.hy;
    }
    cast.taunt(st.blocks);
    for (let i = 0; i < 90; i++) frame();
  }
  assert.ok(wiggle.eaten >= 2 && wiggle.size > wiggle.base * 1.3, 'puffed ' + wiggle.size);
  assert.ok(wiggle.target <= wiggle.base * GROW_CAP + 1e-9);
  // Three swings that knock nobody down: the leftovers teeter over.
  for (let k = 0; k < 3 && !st.teeters; k++) {
    const start = p.x;
    for (let j = 0; j <= 32; j++) frame([hand(start, .36 + .01 * j, true, p.y)]);
    frame([hand(start, .68, false, p.y)]);
    for (let i = 0; i < 600 && p.phase !== 'rest'; i++) frame();
    frame();
  }
  assert.equal(st.teeters, 1);
  for (let i = 0; i < 400 && !st.won; i++) frame();
  assert.ok(st.won && st.stars === 2);
  pod.dispose();
});

test('the hitchhiker rides the ball, can be poked and pulled, and a hard swing punts it home', async () => {
  const { pod, st, frame, cast, p } = await snackPod();
  settle(frame, cast);
  cast.attachHitch();
  const rider = cast.state.hitch;
  frame();
  assert.ok(rider.active);
  // A fingertip on its body squishes it; a pinch on its crown pulls taffy.
  frame([], [{ id: 'left', x: p.x, y: p.y + .12 * .78 + .06, d: p.z }]);
  const pinch = hand(p.x, p.z, true, p.y + .12 * .78 + .13 * .85);
  pinch.id = 'left';
  frame([pinch], [{ id: 'left', x: p.x, y: p.y + .12 * .78 + .13 * .85, d: p.z }]);
  assert.equal(cast.state.captured, 'left');
  frame([pinch], [{ id: 'left', x: p.x, y: p.y + .3, d: p.z }]);
  frame([hand(p.x, p.z, false, p.y + .3)], [{ id: 'left', x: p.x, y: p.y + .3, d: p.z }]);
  assert.equal(cast.state.captured, null);
  // Swing hard: it flies back into the portal.
  const start = p.x;
  for (let j = 0; j <= 32 && rider.active; j++) frame([hand(start, .36 + .01 * j, true, p.y)]);
  frame([hand(start, .68, false, p.y)]);
  for (let i = 0; i < 200 && rider.active; i++) frame();
  assert.ok(!rider.active);
  pod.dispose();
});

test('knocked toward the room, a jelly faceplants on the glass, slides down and is out', async () => {
  const { pod, st, frame, cast } = await snackPod();
  settle(frame, cast);
  const [pip] = cast.state.heroes.filter(j => j.active);
  strikeBall(cast, pip, st, { vz: 3, phase: 'return' });
  assert.equal(pip.mode, 'fly');
  for (let i = 0; i < 90 && pip.mode !== 'splat'; i++) frame();
  assert.equal(pip.mode, 'splat');
  assert.equal(cast.state.stats.splats, 1);
  for (let i = 0; i < 400 && !st.won; i++) frame();
  assert.ok(pip.out && st.won);
  pod.dispose();
});

test('pod lifecycle: prewarm contract, stencil ownership, level board and full disposal', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), headNode = new Group();
  group.position.set(.2, 1.2, .1);
  headNode.position.set(.2, 1.5, 1.42);
  let closed = false;
  const pod = game.create({ campaign: true, PW: 1.2, PH: 2.4, group, head: headNode, storage: memoryStorage(),
    room: { glassZ: -.018, setPortal(open) { closed = !open; } } });
  assert.ok(pod.ready && !closed);
  const owned = new Set(), disposed = new Set();
  group.traverse(o => {
    if (o.material) assert.ok(pod.warmMaterials.includes(o.material), o.name);
    for (const r of [o.geometry, o.material]) if (r && !owned.has(r)) { owned.add(r); r.addEventListener('dispose', () => disposed.add(r)); }
  });
  assert.ok(!group.getObjectByProperty('isLight', true));
  for (const gone of ['WallHardware', 'MiniPip']) assert.equal(group.getObjectByName(gone), undefined);
  pod.update(.01, 0, [], []);
  assert.ok(closed);
  const mask = group.getObjectByName('PortalMask');
  assert.ok(mask.renderOrder === -90 && mask.material.stencilWriteMask === 0x80 && mask.material.stencilRef === 128);
  for (const name of ['Bumbo', 'Wiggle', 'Pip']) {
    group.getObjectByName(name).traverse(o => {
      if (o.material) assert.ok(o.material.stencilWrite && o.material.stencilRef === 128 && o.material.stencilFuncMask === 0x80, name);
    });
  }
  for (const name of ['WreckingBall', 'HitchhikerRoom', 'HitchhikerLimbs', 'RoomSpecks']) {
    assert.ok(!group.getObjectByName(name).material.stencilWrite, name);
  }
  for (const name of ['CandyCounter', 'WreckingBallRecessed', 'JellyLimbs', 'Specks', 'Stains', 'WinStars', 'LevelBoard']) {
    assert.ok(group.getObjectByName(name).material.stencilWrite, name);
  }
  pod.dispose();
  assert.equal(group.children.length, 0);
  assert.equal(disposed.size, owned.size);
});

test('30 simulated minutes at 90 Hz across five sessions: finite, clear of the face, no leaks, <= 32 draws', async t => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const storage = memoryStorage(), names = new Set(), skies = new Set(), modes = new Set();
  const hz = 90, perVisit = 360 * hz;
  let seed = 478, frames = 0, peak = 0, bad = 0, lost = 0, meteors = 0, levels = 0, rocks = 0;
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
    const PW = [1.8, .6, 2.8, 1.2, 1.4][session];
    const pod = game.create({ campaign: true, PW, PH: [1.6, 1.2, 2.4, 1.8, 1.5][session], head, group, storage });
    assert.ok(pod.ready);
    const owned = new Set(), disposed = new Set();
    group.traverse(o => {
      for (const r of [o.geometry, o.material]) if (r && !owned.has(r)) { owned.add(r); r.addEventListener('dispose', () => disposed.add(r)); }
    });
    const s = pod.state, p = s.ball, cast = s.cast;
    assert.equal(s.level, levels, 'resumes where the last visit stopped');
    let remaining = perVisit;
    function frame(hands = [], touches = []) {
      if (!remaining) return;
      remaining--; frames++;
      const wasMeteor = p.meteor, phase = p.phase;
      const lean = s.slowMo && frames % 9 === 0;
      eye.set(.118 * Math.sin(frames / 91), lean ? p.y : .06 * Math.cos(frames / 64),
        lean ? .64 : 1.23 + .09 * Math.sin(frames / 53));
      pod.update(1 / hz, frames / hz, touches, hands);
      finite(s, 'state'); finite(p, 'ball');
      for (const b of s.blocks) finite(b, 'block');
      for (const j of [...cast.heroes, cast.hitch]) {
        finite(j, 'jelly');
        if (j.active) {
          modes.add(j.mode);
          assert.ok(j.size > .05 && j.size <= BOSS * GROW_CAP + .1, 'size ' + j.size);
        }
      }
      const gap = Math.abs(eye.y - p.y) < .2 ? .54 : p.phase === 'held' ? .34 : .42;
      if (Math.hypot(eye.x - p.x, eye.z - p.z) < gap - 1e-7) assert.fail('unsafe frame ' + frames);
      peak = Math.max(peak, batches(group));
      names.add(s.name);
      skies.add(s.mood);
      if (p.meteor && !wasMeteor) meteors++;
      if (phase === 'out' && p.phase === 'return' && p.vz > 0 && p.z < -.5) rocks++;
    }
    function wait(n) { for (let j = 0; remaining && j < n; j++) frame(); }
    function throwBall(x, lift, charge, noisy) {
      const start = p.x, y0 = p.y;
      for (let j = 0; remaining && j <= (charge ? 84 : 32); j++) {
        const u = Math.min(j / 32, 1), cx = start + (x - start) * u, z = .36 + .32 * u, y = y0 + lift * u;
        const right = hand(cx + (charge ? .086 : 0), z, true, y);
        right.id = 'right';
        const left = hand(cx - .086, z, true, y);
        left.id = 'left';
        if (noisy && random() < .033) {
          if (random() < .5) { frame(); lost++; }
          else { right.shape.palm.z = NaN; frame([right]); bad++; }
        } else frame(charge ? [left, right] : [right]);
        if (p.phase !== 'held') return;
      }
      const a = hand(x + (charge ? .086 : 0), .68, false, y0 + lift), b = hand(x - .086, .68, false, y0 + lift);
      a.id = 'right'; b.id = 'left';
      frame(charge ? [a, b] : [a]);
    }
    frame();
    while (remaining) {
      if (s.rebuilding || s.won || p.phase !== 'rest') { frame(); continue; }
      if (cast.hitch.active && random() < .3) {
        frame([], [{ id: 'left', x: p.x, y: p.y + .12, d: p.z }]);
        continue;
      }
      // Aim like a child: roughly opposite the nearest jelly, lifting for high ones.
      const target = cast.heroes.find(j => j.active && !j.out);
      const x = (target ? -target.x : 0) + (random() - .5) * .2;
      throwBall(x, target && target.y > .3 && random() < .6 ? .3 : 0, random() < .3, random() < .18);
      wait((random() * 120) | 0);
    }
    levels = s.won ? s.level + 1 : s.level;
    pod.dispose();
    await Promise.resolve();
    assert.equal(group.children.length, 0);
    assert.equal(disposed.size, owned.size, 'every owned geometry and material disposed');
  }
  t.diagnostic(JSON.stringify({ frames, levels, meteors, rocks, lost, bad, peak, names: names.size, skies: skies.size, modes: [...modes] }));
  assert.equal(frames, 1800 * hz);
  assert.ok(levels >= 2 * LEVELS && names.size === LEVELS && skies.size === 4, 'played every level');
  assert.ok(meteors >= 5 && rocks > 0 && lost && bad);
  assert.ok(peak <= 32, `draws peak ${peak}`);
});

test('the same pull can lead either way with a sideways release and retains lateral momentum on return', () => {
  for (const side of [-1, 1]) {
    const p = pendulum(2, .2, 1.8);
    hold(p, .18, .24, .4, head);
    launch(p, side * 1.25, -.2, false);
    assert.ok(p.vx * side > .25);
    while (p.phase === 'out') step(p, 1/120, head);
    const x = p.x, vx = p.vx;
    for (let i = 0; i < 12; i++) step(p, 1/120, head);
    assert.ok(Math.abs(p.x - x - vx * .1) < .04);
    near(Math.hypot(p.x, p.y - p.pivotY, p.z - p.pivotZ), p.chain);
  }
});

test('a return sweep knocks standing food toward the glass without spending a second swing', async () => {
  const { pod, st, frame, p } = await snackPod();
  const target = st.cast.heroes.find(j => j.active).perch;
  launch(p, 0, -1, false);
  p.phase = 'return';
  p.hit = true;
  p.x = target.x;
  p.z = target.z - target.hz - RADIUS - .04;
  p.y = flightY(p, p.z);
  p.vz = 2.8;
  for (let i = 0; i < 15 && !target.awake; i++) frame();
  assert.ok(target.awake && target.vz > 0 && p.struckBack && st.hitstop > 0);
  assert.equal(st.swings, 1);
  pod.dispose();
});

function playgroundRig(dt = 1 / 90) {
  const ball = pendulum(1.4, 0, 1.8);
  let chimes = 0;
  const touch = contact(-.018, () => chimes++);
  function frame(hands = [], tips = []) {
    touch.begin(dt, tips, hands);
    const n = Math.ceil(120 * dt);
    for (let k = 0; k < n; k++) {
      touch.step(ball, 1 - (k + 1) / n, dt / n);
      advance(ball, dt / n, head);
    }
  }
  return { frame, ball, get chimes() { return chimes; } };
}

test('playground: stationary hands, gripping, withdrawal and a tracking jump never fire', () => {
  const r = playgroundRig(), b = r.ball;
  const q = { id: 'left', x: 0, y: b.y, z: .41 };
  for (let i = 0; i < 80; i++) {
    q.active = i < 30;
    r.frame([q]);
  }
  assert.equal(r.chimes, 1);
  for (let i = 0; i < 20; i++) { q.z += .006; r.frame([q]); }
  q.z = .29;
  r.frame([q]); r.frame(); r.frame([q]);
  q.z = NaN;
  r.frame([q]);
  near(b.z, HOME);
  assert.equal(b.swingsOnFortress, 0);
});

test('playground: fingertip tap rocks, a short push swings and a brisk push reaches deeper', () => {
  function depth(speed, hz) {
    const r = playgroundRig(1 / hz), b = r.ball;
    const t = { id: 'right', x: 0, y: b.y, d: .48 };
    let far = HOME;
    for (let i = 0; i < 6 * hz; i++) {
      t.d -= speed / hz;
      r.frame([], t.d > .33 ? [t] : []);
      far = Math.min(far, b.z);
    }
    assert.equal(b.phase, 'rest');
    assert.ok(Math.abs(b.z - HOME) < .002);
    return far;
  }
  for (const hz of [60, 72, 90, 120]) {
    const tap = depth(.11, hz), push = depth(.36, hz), swipe = depth(.87, hz);
    assert.ok(tap < HOME - .01 && tap > 0);
    assert.ok(push < -.99 && swipe < push - .25);
  }
});

test('playground: either hand can steer, a resting palm brakes and a push reverses the return', () => {
  for (const side of [-1, 1]) {
    const r = playgroundRig(), b = r.ball;
    const palm = { x: .22 * side, y: b.y, z: HOME - .018 };
    const h = { hand: true, id: side < 0 ? 'left' : 'right', shape: { palm } };
    for (let i = 0; i < 20; i++) { palm.x -= side * .007; r.frame([h]); }
    assert.ok(b.x * side < -.04 && !b.swingsOnFortress);
  }
  for (const moving of [false, true]) {
    const r = playgroundRig(), b = r.ball;
    b.phase = 'return'; b.z = .015; b.vz = 1.35; b.y = flightY(b, b.z);
    const hand = { id: 'right', x: 0, y: b.y, z: .26 };
    for (let i = 0; i < 11; i++) {
      if (moving) hand.z -= .006;
      r.frame([hand]);
    }
    if (moving) assert.ok(b.phase === 'out' && b.vz < -1);
    else assert.ok(Math.abs(b.vz) < .45 && b.swingsOnFortress === 0);
  }
});

function tourIndex(name) {
  for (let i = 0; i < BITES; i++) if (bite(i, 1.4, 0).name === name) return i;
  assert.fail('missing layout ' + name);
}

test('Maple Mountains: diagonal stroke hits both ways, survivors remain and fallen pancakes break', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), head = new Group();
  head.position.z = 1.2;
  const storage = memoryStorage();
  const pod = game.create({ group, head, PW: 1.4, PH: 1.8, storage });
  const s = pod.state, b = s.ball;
  s.play(tourIndex('Maple Mountains'));
  assert.equal(new Set(s.blocks.map(a => a.x)).size, 5);
  const owned = new Set(), disposed = new Set();
  group.traverse(o => {
    if (o.material) assert.ok(pod.warmMaterials.includes(o.material));
    for (const r of [o.geometry, o.material]) if (r && !owned.has(r)) {
      owned.add(r);
      r.addEventListener('dispose', () => disposed.add(r));
    }
  });
  let down = false, back = false;
  const palm = { x: 0, y: b.y, z: .52 };
  const hands = [{ hand: true, id: 'right', shape: { palm } }];
  for (let i = 0; i < 550; i++) {
    palm.z = .52 - .6 * i / 90;
    palm.x = (i / 90 - .125) * .48;
    pod.update(1 / 90, i / 90, [], palm.z >= .29 ? hands : []);
    down ||= b.hit && s.fallen > 0;
    back ||= b.struckBack && s.fallen > 0;

    assert.ok(batches(group) <= 32);
  }
  assert.ok(down && back && !s.sweet);
  assert.ok(s.fallen > 0 && s.fallen < s.blocks.length && s.standing);
  assert.ok(s.blocks.every(b => !b.awake || b.gone));
  assert.equal(b.swingsOnFortress, 1);
  pod.dispose();
  assert.equal(group.children.length, 0);
  assert.equal(disposed.size, owned.size);
});

test('playground: two jittering palms never send the ball out or lose face clearance', () => {
  const r = playgroundRig(), b = r.ball;
  const hands = [{ id: 'left', x: -.04, y: b.y }, { id: 'right', x: .04, y: b.y }];
  for (let i = 0; i < 900; i++) {
    hands[0].z = .393 + .004 * Math.sin(i * 1.4);
    hands[1].z = .40 + .004 * Math.sin(i * 1.2);
    r.frame(hands);
  }
  assert.equal(b.swingsOnFortress, 0);
  const eye = { x: 0, y: b.y, z: .65 };
  for (let i = 0; i < 200; i++) {
    eye.y = b.y;
    advance(b, 1 / 120, eye);
    assert.ok(Math.hypot(eye.x - b.x, eye.z - b.z) >= .54);
  }
  assert.equal(b.swingsOnFortress, 0);
});

test('a continuous volley advances past a clear without waiting for the ball to settle', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const pod = game.create({ PW: 1.4, PH: 1.8, group: new Group() });
  const s = pod.state, b = s.ball;
  const palm = { x: 0, y: b.y, z: .52 }, hands = [{ id: 'left', shape: { palm }, hand: true }];
  let stroke = 0, hits = 0;
  for (let i = 0; i < 1800 && s.level < 2; i++) {
    if (b.phase === 'return' && b.z > -.12 && stroke > 60) stroke = 0;
    palm.y = b.y;
    palm.z = (i < 80 ? .52 : .34) - .008 * stroke++;
    const before = s.fallen;
    pod.update(1 / 90, i / 90, [], palm.z > .10 ? hands : []);
    if (!before && s.fallen > 0) hits++;
    if (i > 30) assert.notEqual(b.phase, 'rest');
  }
  assert.ok(hits >= 2 && s.level >= 2);
  pod.dispose();
});

test('touch layouts and mirrors have reachable pins, mounted or supported food and reset correctly', () => {
  for (const width of [.6, 1, 1.4, 1.85, 2.8]) {
    const ball = pendulum(width, .24, .66);
    const floor = ball.baseEyeY - .52;
    for (let n = 0; n < BITES * 2; n++) {
      const info = bite(n, width, floor);
      const c = collapse(info.blocks, width * .475, floor);
      const pin = c.blocks[info.pin];
      if (pin) {
        assert.ok(Math.abs(pin.x) <= ball.limit + RADIUS);
        assert.ok(Math.abs(pin.y - flightY(ball, pin.z, pin.x)) < pin.hy);
      }
      assert.ok(info.crew.length >= 1 && info.crew.length <= 3);
      assert.equal(new Set(info.crew.map(a => a.kind)).size, info.crew.length);
      for (const b of c.blocks) {
        assert.ok(COUNTER(width, b));
        assert.ok(b.y - b.hy <= floor + .001 || b.supportedBy.length, info.name);
      }
      c.cascade(pin || c.blocks[0]);
      for (let i = 0; i < 180; i++) c.step(1 / 120);
      assert.equal(c.fallen, c.blocks.length);
      assert.ok(c.blocks.every(b => b.gone), info.name);
      c.reset();
      assert.ok(c.blocks.every(b => !b.gone && !b.wave && !b.delay && !b.awake));
    }
  }
});

test('a pancake breaks once on contact and loose layers can break on the return or the counter', () => {
  const blocks = Array.from({ length: 7 }, (_, i) => ({
    ...brick(0, .025 + i * .05, -1.25, 'slab', .17, .05, .17), food: 'pancake', crisp: true,
  }));
  const breaks = [];
  const c = collapse(blocks, .65, 0, (type, b) => { if (type === 'break') breaks.push(b.id); });
  const a = { x: 0, y: .025, z: -.8 }, b = { ...a, z: -1.3 };
  assert.equal(c.sweep(a, b, .015, 0, -2), 1);
  assert.deepEqual(breaks, [0]);
  assert.equal(c.sweep(a, b, .015, 0, -2), 0);
  for (let i = 0; i < 6; i++) c.step(1 / 120);
  const loose = c.blocks[1];
  assert.ok(loose.awake && !loose.gone);
  assert.equal(c.sweep({ ...b, y: loose.y }, { ...a, y: loose.y }, .01, 0, 2), 1);
  assert.ok(loose.gone && loose.vz > 0);
  for (let i = 0; i < 180; i++) c.step(1 / 120);
  assert.deepEqual(breaks.sort(), [0, 1, 2, 3, 4, 5, 6]);
});

async function touchTour(PW = 1.4, PH = 1.8, storage) {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), pod = game.create({ PW, PH, group, storage });
  const s = pod.state, palm = { x: 0, y: s.ball.restY, z: .52 };
  const hands = [{ id: 'right', hand: true, shape: { palm } }];
  function wait(frames) {
    for (let i = 0; i < frames; i++) pod.update(1 / 90, 0);
  }
  function push(vx = 0, watch, speed = .6) {
    for (let i = 0; i < 450 && !s.won; i++) {
      palm.z = .52 - speed * i / 90;
      palm.x = (i / 90 - .075 / speed) * vx;
      pod.update(1 / 90, 0, [], palm.z > .29 ? hands : []);
      watch?.();
      assert.ok(batches(group) <= 32);
    }
  }
  return { group, pod, s, wait, push };
}

test('the launcher can show the game before its first update and a parked finger cannot pause it', async () => {
  const { group, pod, s, wait, push } = await touchTour(.6, .66);
  const badge = group.getObjectByName('JamStar');
  const ball = group.getObjectByName('WreckingBall');
  badge.geometry.computeBoundingBox();
  const { min, max } = badge.geometry.boundingBox;
  assert.ok(!badge.visible && max.x - min.x < .1);
  assert.ok(!group.getObjectByName('StarMap').visible && !group.getObjectByName('Replay'));
  assert.ok(ball.visible && ball.position.z === s.ball.z && ball.position.y === s.ball.y);
  const tab = group.getObjectByName('MapSign').position;
  const tip = { id:'left', x:tab.x, y:tab.y, d:tab.z };
  for (let i = 0; i < 90; i++) pod.update(1/90,0,[tip]);
  assert.ok(!s.mapOpen);
  assert.equal(s.ball.swingsOnFortress,0);
  wait(290);
  assert.ok(badge.visible && badge.position.z < -.55 && (max.x-min.x)*badge.scale.x < .1);
  tap(pod, tab);
  assert.ok(s.mapOpen);
  assert.ok(!badge.visible && !s.hint);
  tap(pod, tab);
  assert.ok(!s.mapOpen);
  wait(95);
  assert.ok(!badge.visible);
  push();
  assert.ok(s.won);
  pod.dispose();
});

test('The Last Straw tips around the surviving leg, slides one jelly off and remembers the damage', async () => {
  const { pod, s, wait, push } = await touchTour();
  s.play(tourIndex('The Last Straw'));
  wait(100);
  const [left, right, deck, pink, mint] = s.blocks;
  const before = pink.x;
  let slide = false;
  push(0, () => {
    if (!pink.awake && left.awake && pink.x < before - .04) slide = true;
  });
  assert.ok(s.sweet && slide && left.gone && !right.awake && !deck.awake && deck.rz > .1);
  assert.ok(pink.gone && !mint.awake && s.standing === 1 && !s.won);
  const angle = deck.rz;
  wait(120);
  near(deck.rz, angle);
  assert.equal(s.standing, 1);
  push(.36);
  assert.ok(s.won && right.awake && deck.awake && s.stars === 2 && !s.trick);
  pod.dispose();
});

test('Soda Run rolls downhill into a live fuse, Double Dip catches the loaded shelf on the way back', async () => {
  for (const [width, height] of [[.6, .66], [1.4, 1.8], [2.8, 2.4]]) {
    const { pod, s, wait, push } = await touchTour(width, height);
    for (const lap of [0, BITES]) {
      s.play(lap + tourIndex('Soda Run'));
      wait(150);
      const [post, ramp, peg, orange, can] = s.blocks;
      const start = orange.x, high = orange.y;
      let rolled = false, lit = false;
      push(0, () => {
        if (Math.abs(orange.x - start) > .1 && orange.y < high && !orange.awake) {
          assert.ok(peg.gone && !ramp.awake && !post.awake && Math.abs(orange.rz) > .5);
          rolled = true;
        }
        if (can.fuse > 0 && !lit) {
          assert.ok(rolled && Math.abs(orange.x - can.x) < orange.hx + can.hx + .02);
          lit = true;
        }
      });
      assert.ok(s.sweet && lit && can.gone && s.won && s.stars === 3, 'soda ' + width);
      wait(380);
      s.play(lap + tourIndex('Double Dip'));
      wait(150);
      const [, gate, deck, seat] = s.blocks;
      let set = false;
      push(0, () => {
        if (s.ball.phase === 'out') assert.ok(!deck.awake && !seat.awake);
        if (s.ball.phase === 'return' && gate.gone && !deck.awake && Math.abs(deck.rz) > .25) {
          set = true;
          assert.ok(!s.cast.heroes[1].perch && s.cast.heroes[2].perch === seat);
        }
      }, .36);
      assert.ok(s.sweet && set && s.ball.struckBack && deck.awake && s.won, 'return ' + width);
      assert.equal(s.ball.swingsOnFortress, 1);
      wait(380);
    }
    pod.dispose();
  }
});

test('a missed return leaves the lowered shelf reachable for another ordinary push', async () => {
  const { pod, s, wait, push } = await touchTour();
  s.play(tourIndex('Double Dip'));
  wait(150);
  push(.28);
  const [, gate, deck] = s.blocks;
  assert.ok(gate.gone && !deck.awake && deck.rz > .25 && s.standing === 1);
  push();
  assert.ok(s.won && deck.awake && s.stars === 1 && !s.trick);
  pod.dispose();
});

test('only repeated misses bring one intact tower within reach and still requires another hit', async () => {
  const { pod, s, wait, push } = await touchTour();
  s.play(tourIndex('Donut Bells'));
  wait(100);
  const l = s.cast.heroes[2], r = s.cast.heroes[1];
  const left = l.x, right = r.x;
  push();
  assert.equal(s.standing, 2);
  near(l.x, left);
  near(r.x, right);
  push();
  assert.equal(s.standing, 2);
  near(l.x, left);
  near(r.x, right);
  push();
  near(l.x, left);
  near(r.x, right);
  push();
  assert.notEqual(l.x === left, r.x === right);
  assert.ok(!s.sweet && !s.won);
  push();
  assert.equal(s.standing, 1);
  pod.dispose();
});

test('the whole tour advances with real hits and the boss pin releases its connected wings', async () => {
  const storage = memoryStorage();
  const { pod, s, wait, push } = await touchTour(1.4, 1.8, storage);
  for (let n = 0; n < BITES; n++) {
    wait(150);
    assert.equal(s.level, n);
    assert.equal(s.standing, bite(n, 1.4, s.floor).crew.length);
    assert.ok(s.cast.heroes.every(j => !j.active || j.mode === 'perch'));
    for (let k = 0; k < 12 && !s.won; k++) push(n === BITES - 1 ? .28 : 0);
    assert.ok(s.won && s.standing === 0, s.name);
    if (n === BITES - 1) assert.ok(s.sweet && s.stars === 3 && s.fallen === s.blocks.length);
    for (let i = 0; i < 530 && s.level === n; i++) wait(1);
    assert.equal(s.level, n + 1);
  }
  assert.ok(!s.mapOpen && s.mode === 'tour' && !s.won);
  assert.equal(s.friends, (1 << 9) - 1);
  pod.dispose();
  assert.equal(storage.getItem('playwall.timber.v2'), null);
  const resumed = await touchTour(1.4, 1.8, storage);
  resumed.wait(120);
  assert.ok(!resumed.s.mapOpen);
  assert.equal(resumed.s.level, BITES);
  assert.equal(resumed.s.friends, s.friends);
  assert.ok(resumed.s.blocks[0].x < 0);
  resumed.push();
  assert.ok(resumed.s.won);
  resumed.pod.dispose();
});

test('returning players see the three new levels once in sequence without losing saved stars', async () => {
  const storage = memoryStorage(), key = 'playwall.timber.touch.v1';
  storage.setItem(key, JSON.stringify({ level: 4, best: [1, 3, 2, 3] }));
  const { pod, s, wait, push } = await touchTour(1.4, 1.8, storage);
  assert.equal(s.name, 'The Last Straw');
  assert.equal(s.level, 4);
  wait(120);
  push();
  push(.36);
  assert.ok(s.won);
  pod.dispose();
  assert.deepEqual(JSON.parse(storage.getItem(key)).best, [1, 3, 2, 3, 2]);
  const resumed = await touchTour(1.4, 1.8, storage);
  assert.equal(resumed.s.level, 5);
  assert.equal(resumed.s.name, 'Soda Run');
  resumed.pod.dispose();
});

test('a straight opening swing leaves a follow-up on the independent tower layouts', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  for (const PW of [.6, 1.4, 2.8]) {
    const pod = game.create({ PW, PH: 1.8, group: new Group() });
    const s = pod.state, b = s.ball;
    const palm = { x: 0, y: b.restY, z: .52 };
    const hands = [{ id: 'right', hand: true, shape: { palm } }];
    for (let n = tourIndex('Banana Split'); n < BITES - 1; n++) {
      s.play(n);
      const label = s.name + ' at ' + PW;
      for (let i = 0; i < 100; i++) pod.update(1 / 60, 0);
      for (let i = 0; i < 410; i++) {
        palm.z = .52 - .60 * i / 90;
        pod.update(1 / 90, 0, [], palm.z > .29 ? hands : []);
      }
      assert.equal(s.level, n, label);
      assert.equal(b.swingsOnFortress, 1, label);
      assert.ok(s.fallen > 0 && s.fallen < s.blocks.length, label);
      assert.ok(s.standing && !s.sweet && !s.won, label);
      assert.ok(s.cast.heroes.some(j => j.active && j.mode === 'perch'), label);
    }
    pod.dispose();
  }
});

test('sodas and bells can bring down their own tower without blasting the next one', () => {
  for (const n of ['Soda Run', 'Pop Parade', 'Donut Bells'].map(tourIndex)) {
    const info = bite(n, .6, 0);
    const c = collapse(info.blocks, .285, 0);
    const b = c.blocks.find(a => a.kind === 'keg' || a.kind === 'gong');
    assert.equal(hit(c, b.x, b.y, b.z), 1);
    for (let i = 0; i < 180; i++) c.step(1 / 120);
    for (const j of info.crew) {
      const perch = c.blocks[j.on];
      assert.equal(perch.gone, perch.section === b.section, info.name);
    }
    // Children mounted on the can lose support, but the blast must
    // never wake a free-standing piece in the other section.
    assert.ok(c.blocks.every(a => a.section === b.section || !a.awake || a.mount !== undefined), info.name);
  }
});

test('Banana Split rewards two separate hits without the star', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const pod = game.create({ PW: 1.4, PH: 1.8, group: new Group() });
  const s = pod.state, b = s.ball;
  s.play(tourIndex('Banana Split'));
  const palm = { x: 0, y: b.restY, z: .52 };
  const hands = [{ id: 'left', shape: { palm }, hand: true }];
  for (let i = 0; i < 90; i++) pod.update(1 / 90, 0);
  for (const vx of [0, .36]) {
    for (let i = 0; i < 410 && !s.won; i++) {
      palm.z = .52 - .60 * i / 90;
      palm.x = (i / 90 - .125) * vx;
      pod.update(1 / 90, 0, [], palm.z > .29 ? hands : []);
    }
    assert.ok(!s.sweet);
    assert.equal(s.standing, vx ? 0 : 1);
  }
  assert.ok(s.won && b.swingsOnFortress === 2);
  assert.equal(s.stars, 2);
  pod.dispose();
});

test('a jelly beyond the counter is caught once, lands on the tray and keeps its release score', async () => {
  const { pod, s, wait } = await touchTour();
  wait(100);
  const j = s.cast.heroes[2];
  s.ball.swingsOnFortress = 1;
  j.perch.awake = true;
  wait(1);
  j.x = 2; j.y = -.16; j.vy = -1;
  wait(1);
  assert.equal(j.mode, 'rescue');
  assert.ok(!s.won && s.standing === 1);
  s.ball.swingsOnFortress++;
  wait(52);
  assert.ok(j.active && j.out && j.mode === 'home' && s.won);
  near(j.x, j.slot);
  assert.equal(s.cast.stats.knocked, 1);
  assert.equal(s.stars, 3);
  pod.dispose();
});

test('both passthrough cutouts follow the SDK skin, disconnect independently and release borrowed meshes', async () => {
  const { Group, SkinnedMesh } = await import('three');
  const { handPunch } = await import('./hand-punch.js');
  const hand = {}, tracked = new Set(['left', 'right']);
  for (const id of tracked) {
    const model = new Group();
    model.add(new SkinnedMesh());
    hand[id] = { visual: { model } };
  }
  const xr = { visualAdapters: { hand }, getPrimaryInputSource: id => ({ hand: tracked.has(id) }) };
  const mask = handPunch({ input: { xr } });
  mask.update();
  const left = hand.left.visual.model.children[1], right = hand.right.visual.model.children[1];
  assert.ok(left.visible && right.visible && mask.material.depthTest);
  tracked.delete('left');
  mask.update();
  assert.ok(!left.visible && right.visible);
  tracked.add('left');
  mask.update();
  assert.ok(left.visible);
  mask.dispose();
  assert.ok(!left.parent && !right.parent);
});

test('the two lessons give a one-time reachable hint, retired on progress and never on a mirror', async () => {
  const storage = memoryStorage();
  const { pod, s, wait, push } = await touchTour(1.4, 1.8, storage);
  wait(160);
  assert.ok(!s.hint);
  wait(220);
  assert.ok(s.hint && s.target.z < -.6);
  push();
  assert.ok(s.won && !s.hint);
  wait(575);
  assert.ok(s.hint);
  wait(230);
  assert.ok(!s.hint);
  for (const n of [0,1,2,3,BITES-1,BITES,BITES+1]) {
    s.play(n);
    wait(390);
    assert.ok(!s.hint);
  }
  pod.dispose();
  const resumed = await touchTour(1.4, 1.8, storage);
  resumed.wait(390);
  assert.ok(!resumed.s.hint);
  resumed.pod.dispose();
});

test('replays combine independent awards, keep the best swing count and never rewind a save', async () => {
  const { album } = await import('./album.js');
  const storage = memoryStorage(), key = 'playwall.timber.touch.v1';
  const stages = Array.from({ length: BITES }, (_, i) => ({design: bite(i, 1.4, 0)}));
  const { design } = stages[4];
  const record = progress(storage, key);
  const log = album(record, 0, stages);
  log.clear(4, design, 2, false, true);
  assert.equal(record.total, 2);
  assert.equal(log.clear(4 + BITES, design, 4, true, false), 0);
  assert.equal(record.total, 3);
  assert.equal(record.data.level, 5);
  record.flush();
  const saved = album(progress(storage, key), 0, stages);
  assert.deepEqual(saved.pages[design.name], { mask: 7, best: 2 });
  assert.equal(saved.friends, (1 << 3) | (1 << 1));
});

function tap(pod, position, dx=0, dy=0) {
  const tip = { id:'left', x:position.x+dx, y:position.y+dy, d:position.z };
  pod.update(1/90,0,[{ ...tip, d:tip.d+.11 }]);
  for (let i = 0; i < 8; i++) pod.update(1/90,0,[tip]);
  pod.update(1/90,0);
}

test('the map pauses, ignores locked stops, replays a level and returns to the saved one with better stars', async () => {
  const store = memoryStorage(), key = 'playwall.timber.touch.v1';
  store.setItem(key,JSON.stringify({ level:2, tourStart:0, best:[1,2] }));
  const { group,pod,s,wait,push } = await touchTour(1.4,1.8,store);
  wait(110);
  const sign = group.getObjectByName('MapSign'), map = group.getObjectByName('StarMap');
  tap(pod,sign.position);
  assert.ok(s.mapOpen && map.visible);
  tap(pod,map.position,.195,.146);
  assert.ok(s.mapOpen && s.level===2);
  tap(pod,map.position,-.195,.146);
  assert.ok(!s.mapOpen && s.level===0 && s.mode==='replay');
  wait(110);
  push();
  assert.equal(s.stars,3);
  wait(230);
  assert.ok(!s.mapOpen && s.mode==='tour' && s.level===2);
  pod.dispose();
  const data = JSON.parse(store.getItem(key));
  assert.deepEqual(data.best,[3,2]);
  assert.equal(data.level,2);
  assert.equal(data.album['First Bite'].mask,7);
  assert.equal(data.album['The Last Straw'].mask,3);
});

test('the extended tour keeps mirrored saves and the last map stop still replays the boss', async () => {
  const store = memoryStorage(), key = 'playwall.timber.touch.v1';
  store.setItem(key, JSON.stringify({
    level:13, tourStart:2, best:[2,1,...Array(10).fill(1),3],
    album:{ 'King of Cake':{mask:7,best:1} },
  }));
  const { group,pod,s,wait,push } = await touchTour(1.4,1.8,store);
  wait(90);
  assert.equal(s.level,2+BITES);
  assert.equal(s.name,'First Bite');
  tap(pod,group.getObjectByName('MapSign').position);
  tap(pod,group.getObjectByName('StarMap').position,-.065,-.145);
  assert.equal(s.name,'King of Cake');
  wait(100);
  push(-.28);
  assert.ok(s.won);
  pod.dispose();
  const saved = JSON.parse(store.getItem(key));
  assert.equal(saved.level,2+BITES);
  assert.deepEqual(saved.best.slice(12),[0,0,0,0,3]);
  assert.deepEqual(saved.album['King of Cake'],{mask:7,best:1});
  assert.deepEqual(saved.album['Waffle Wave'],{mask:0,best:0});
});

test('Party has no swing cap, counts rescues across boards and leaves the story untouched', async () => {
  const store = memoryStorage(), key = 'playwall.timber.touch.v1';
  const { group,pod,s,wait,push } = await touchTour(1.4,1.8,store);
  const sign = group.getObjectByName('PartySign');
  wait(90);
  tap(pod,sign.position);
  assert.equal(s.mode,'party');
  assert.equal(s.name,'Waffle Wave');
  wait(110);
  assert.equal(s.standing,3);
  s.ball.swingsOnFortress=3;
  for(let i=0;i<12 && !s.won;i++) push();
  assert.ok(s.ball.swingsOnFortress>3 && s.won);
  wait(240);
  assert.equal(s.name,'Fizzy Fireworks');
  assert.ok(s.mode==='party' && s.level===1 && s.rescued===3 && !s.mapOpen);
  tap(pod,sign.position);
  assert.ok(s.mode==='tour' && s.level===0 && !s.friends && !s.mapOpen);
  pod.dispose();
  assert.equal(store.getItem(key),null);
});

test('the score and signs stay within the wall and every rescued jelly clears the entire swing', async () => {
  const { Box3 } = await import('three');
  for(const [width,height] of [[.6,.66],[1.4,.66],[2.8,2.4]]) {
    const { group,pod,s,wait } = await touchTour(width,height);
    s.play(6);
    wait(110);
    for(const name of ['LevelBoard','MapSign','PartySign','StarMap']) {
      const box = new Box3().setFromObject(group.getObjectByName(name));
      assert.ok(box.max.y<height/2 && box.min.y>-height/2 && box.min.x>-width/2 && box.max.x<width/2,name);
    }
    const plate = new Box3().setFromObject(group.getObjectByName('LevelBoard'));
    assert.ok(plate.max.z < 0 && plate.max.y < 0 && plate.min.y > s.floor-.5275);
    assert.ok(group.getObjectByName('MapSign').position.y > s.ball.restY);
    const stand = new Box3().setFromObject(group.getObjectByName('PartyTray'));
    assert.ok(stand.max.x < -s.ball.limit - RADIUS);
    for (const j of s.cast.heroes) j.perch.awake = true;
    for(let i=0;i<300 && !s.won;i++) wait(1);
    assert.ok(s.won);
    for (const j of s.cast.heroes) {
      assert.equal(j.mode,'home');
      near(j.z,group.getObjectByName('PartyTray').position.z);
      assert.ok(j.x+j.size < -s.ball.limit-RADIUS);
    }
    pod.dispose();
  }
});

test('each optional trick is reachable with an ordinary stroke on both laps and three widths', async () => {
  for (const width of [.6,1.4,2.8]) {
    const { pod,s,wait } = await touchTour(width,width === .6 ? .66 : 1.8);
    const span = Math.min(width,1.48);
    const angles = [0,.055+.17*span,0,0,.08+.14*span,-.06-.224*span,-.2,.1+.155*span,0,0,
      -.27*span,.26*span,-.27*span,.27*span,.16+.07*span];
    const palm = { x:0, y:s.ball.restY, z:.52 };
    const hands = [{id:'left',hand:true,shape:{palm}}];
    for (let i = 0; i < BITES*2; i++) {
      s.play(i);
      wait(72);
      const side = i >= BITES ? -1 : 1;
      for (let f = 0; f < 240 && !s.trick; f++) {
        const t = f/90;
        palm.x = (t-.125)*angles[i%BITES]*side;
        palm.z = .52-.6*t;
        pod.update(1/90,0,[],t<.38 ? hands : []);
      }
      const label = s.name+' at '+width+' on side '+side;
      assert.ok(s.trick && s.ball.swingsOnFortress === 1, label);
      if (i%BITES >= tourIndex('Waffle Wave') && i%BITES < BITES-1) {
        for (let f=0; f<280 && !s.won; f++) wait(1);
        assert.ok(s.won && s.sweet && s.stars === 3, label);
        assert.equal(s.ball.swingsOnFortress, 1, label);
        assert.equal(s.fallen, s.blocks.length, label);
      }
    }
    pod.dispose();
  }
});

test('one wing tilts the surviving crown, two expose the final support without awarding the win', async () => {
  const { mechanism } = await import('./tricks.js');
  for (const n of [BITES-1, 2*BITES-1]) {
    const info = bite(n,1.4,0), c = collapse(info.blocks,.665,0);
    const rig = mechanism(info,c,()=>{});
    const { wings, crown } = info.trick;
    const pin = c.blocks[info.pin], top = c.blocks[crown.at(-1)];
    rig.reset();
    for (const i of [0,1]) {
      c.wake(c.blocks[wings[i]],0,0,-.2,true);
      for (let k = 0; k < 150; k++) { c.step(1/120); rig.step(1/120); }
      assert.ok(!pin.awake && !top.awake);
      if (!i) assert.ok(Math.abs(top.rz) > .12 && !c.blocks[wings[1]].awake);
      else assert.ok(Math.abs(pin.x) < .01 && Math.abs(top.rz) < .01);
    }
  }
});
