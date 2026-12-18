import test from 'node:test';
import assert from 'node:assert/strict';
import { collapse, swept, HITSTOP, MAX_BLOCKS } from './collapse.js';
import { controls } from './hands.js';
import { moods } from './moods.js';
import { progress, CHARMS } from './progress.js';
import { deckMarks } from './effects.js';
import { fortresses, goldenVault, skyKingCitadel } from './fortresses.js';
import { pendulum, hold, launch, step, protect, award, ricochet, HOME, FAR, RADIUS } from './pendulum.js';

const head = { x: 0, y: .3, z: 1.35 };
const brick = (x, y, z, kind = 'stone', w = .1, h = .1, d = .1) => ({ x, y, z, w, h, d, kind });
const hit = (c, x, y, z) => c.sweep({ x, y, z: z + .08 }, { x, y, z }, .015, 0, -2);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('every layout fits its quarry, is bearing or suspended, and resets in place', () => {
  for (const width of [.6, 1.2, 2.8]) {
    const sets = fortresses(width, -.52);
    assert.equal(sets.length, 6);
    for (const set of [...sets, goldenVault(width, -.52), skyKingCitadel(width, -.52)]) {
      assert.ok(set.blocks.length <= MAX_BLOCKS && MAX_BLOCKS <= 68);
      const c = collapse(set.blocks, .475 * width, -.52);
      for (const b of c.blocks) {
        assert.ok(Math.abs(b.x) + b.hx <= .475 * width && b.z + b.hz <= -.55 && b.z - b.hz >= FAR);
        assert.ok(b.y - b.hy < -.519 || b.supportedBy.length, `${set.name} floating #${b.id}`);
      }
      assert.equal(set.seats.length, 4);
      const first = c.blocks[0];
      hit(c, first.x, first.y, first.z);
      c.step(.01);
      c.reset();
      assert.equal(c.fallen, 0);
      assert.ok(c.blocks.every((b, i) => !b.awake && b.y === set.blocks[i].y));
    }
  }
});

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
  const c = collapse([brick(-.3, .16, -1), brick(0, .16, -1), brick(.3, .49, -1, 'timber')],
    1, 0, (type, b, speed) => { if (type === 'clatter') sounds.push({ time, kind: b.kind, speed }); });
  for (const b of c.blocks) hit(c, b.x, b.y, b.z);
  for (let i = 0; i < 160; i++) { time += .005; c.step(.005); }
  assert.equal(sounds[0].kind, 'stone');
  assert.ok(sounds.some(s => s.kind === 'timber'));
  assert.ok(sounds.every((s, i) => s.speed > .55 && (!i || s.time - sounds[i - 1].time >= .045 - 1e-8)));
});

test('only the primary impact freezes a swing and follow-up callbacks have a 90 ms cooldown', async () => {
  const { impact } = await import('./game.js');
  const p = pendulum(1.2, .3, 1.8), sounds = [];
  const event = (type, b, speed) => sounds.push([type, speed]);
  launch(p, 0, -1, true);
  const speed = -p.vz;
  assert.equal(impact(p, speed, event), HITSTOP);
  near(-p.vz, speed * .91);
  step(p, .08, head);
  const before = p.vz;
  assert.equal(impact(p, -before, event), 0);
  near(p.vz, before);
  assert.equal(sounds.length, 1);
  step(p, .011, head);
  const next = -p.vz;
  assert.equal(impact(p, next, event), 0);
  near(-p.vz, next * .94);
  step(p, .02, head);
  impact(p, -p.vz, event);
  assert.deepEqual(sounds, [['impact', speed], ['impact', next * .85]]);
  launch(p, 0, 0, false);
  assert.equal(impact(p, -p.vz, event), HITSTOP);
});

test('frameless sky rig enters both apertures below the rim, including high and low calibration', async () => {
  const { Group, Matrix4, Vector3 } = await import('three');
  const { default: game } = await import('./game.js');
  for (const PH of [1.2, 2.4]) for (const y of [-.6, 0, .8]) {
    const group = new Group(), head = new Group();
    head.position.set(0, y, 1.2);
    const pod = game.create({ PW: 1.2, PH, head, group });
    pod.update(.01, 0, [], []);
    const { ball: p, baseEyeY, bell, dial } = pod.state;
    near(HOME, .28); near(p.pivotX, 0); near(p.pivotZ, -.68);
    near(p.pivotY - p.chain, baseEyeY - .39);
    near(p.restY, p.pivotY - Math.sqrt(p.chain ** 2 - .96 ** 2));
    const yGlass = p.restY + (p.pivotY - p.restY) * HOME / (HOME - p.pivotZ);
    assert.ok(yGlass <= PH / 2 - .06 + 1e-8);
    assert.ok(p.chain >= 2.48 && p.chain <= 3);
    near(bell.x, .39); near(bell.y, baseEyeY - .37); near(bell.z, .26); near(dial.x, -bell.x);
    for (const id of ['PostLeft', 'PostRight', 'CrossBeam', 'TimberArch', 'Trolley']) {
      assert.equal(group.getObjectByName(id), undefined);
    }
    for (const id of ['ResetBell', 'SunDial']) assert.ok(!group.getObjectByName(id).material.stencilWrite);
    for (const id of ['WreckingBall', 'SkyChain', 'TensionSheath']) {
      const [room, far] = group.getObjectsByProperty('name', id);
      assert.ok(!room.material.stencilWrite && far.material.stencilWrite);
      near(far.material.stencilRef, 128); near(far.material.stencilFuncMask, 128);
    }
    const links = group.getObjectsByProperty('name', 'SkyChain');
    const unique = new Set(), matrix = new Matrix4(), position = new Vector3(), axis = new Vector3();
    for (const link of links) for (let i = 0; i < link.count; i++) {
      link.getMatrixAt(i, matrix);
      position.setFromMatrixPosition(matrix);
      unique.add(position.y);
      axis.setFromMatrixColumn(matrix, 1).normalize();
      near(axis.z, (p.pivotZ - HOME) / p.chain);
      near(position.z, HOME + (position.y - p.restY) * axis.z / axis.y);
    }
    assert.equal(unique.size, 36);
    pod.dispose();
  }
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

test('each fortress passes 72% with a real heave, bounded lateral travel and impact drag', async () => {
  const { impact } = await import('./game.js');
  for (const width of [.6, 1.2, 2.8]) for (const height of [1.2, 2.4]) {
    for (const set of [...fortresses(width, -.52), goldenVault(width, -.52), skyKingCitadel(width, -.52)]) {
      const c = collapse(set.blocks, width * .475, -.52);
      const p = pendulum(width, 0, height);
      const shots = [0, -.24, .24, -.37, .37, -.13, .13, -.06, .06]
        .map(x => [x * Math.min(width, 1.85), 0, -.7, false]);
      // Start the brewery at its outside powder kegs. Sweep the front
      // domino lanes with diagonal punches after aiming at the rear.
      if (set.name === 'Fizz-Keg Brewery') shots.unshift([0, 1, -1.6, true], [0, -1, -1.6, true]);
      for (const vx of [-1.4, 1.4, -.6, .6]) shots.push([0, vx, -1.65, true]);
      for (const [x, dx, dz, strike] of shots) {
        if (!strike) hold(p, x, .32, .25, head);
        launch(p, dx, dz, strike);
        for (let i = 0; i < 450 && p.phase !== 'rest'; i++) {
          const prev = { x: p.x, y: p.y, z: p.z }, vx = p.vx, vz = p.vz, out = p.phase === 'out';
          step(p, 1 / 120, head);
          assert.ok(Math.abs(p.x) <= p.limit);
          if (out && c.sweep(prev, p, RADIUS, vx, vz)) impact(p, -vz, () => {});
          c.step(1 / 120);
        }
        assert.equal(p.phase, 'rest');
        if (c.fallen === c.blocks.length) break;
      }
      assert.ok(c.cleared, set.name);
      assert.equal(c.fallen, c.blocks.length, set.name + ' has unreachable blocks at ' + width);
    }
  }
});

test('pod lifecycle in glass coordinates, hitstop, bell, rebuild and disposal', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), headNode = new Group();
  group.position.set(.2, 1.2, .1);
  headNode.position.set(.2, 1.5, 1.42);
  let closed = false;
  const pod = game.create({ PW: 1.2, PH: 2.4, group, head: headNode,
    room: { glassZ: -.018, setPortal(open) { closed = !open; } } });
  const { state } = pod;
  const frame = (hands = []) => pod.update(.01, 0, [], hands);
  assert.ok(pod.ready && !closed);
  frame();
  assert.ok(closed);
  near(state.baseEyeY, .30);
  group.traverse(o => {
    if (o.material) assert.ok(pod.warmMaterials.includes(o.material));
    if (o.isInstancedMesh) assert.equal(o.visible, o.count > 0);
  });
  assert.equal(state.fortress, 'Domino Viaduct');
  frame([hand(0, .342, true)]);
  assert.equal(state.ball.phase, 'held');
  frame([hand(0, .342)]);
  for (let i = 0; i < 80 && !state.hitstop; i++) frame();
  assert.ok(state.hitstop > .025 && state.fallen > 0);
  const z = state.ball.z;
  frame(); frame();
  near(state.ball.z, z);
  const bell = state.bell;
  frame([hand(bell.x, .417, false, bell.y)]);
  frame([hand(bell.x, .342, false, bell.y)]);
  assert.equal(state.fortress, 'Bell-Tower Pagoda');
  assert.ok(state.rebuilding);
  for (let i = 0; i < 140; i++) frame();
  assert.ok(!state.rebuilding && state.fallen === 0);
  // Heave through one gong. Both wings must fall, then advance without
  // another bell press. Drive actual hand frames at 100 Hz.
  frame([hand(.08, .342, true)]);
  for (let i = 1; i <= 32; i++) frame([hand(.08 + i * .0083, .342 + i * .009, true)]);
  frame([hand(.346, .63)]);
  for (let i = 0; i < 310 && !state.rebuilding; i++) frame();
  assert.equal(state.fortress, 'Fizz-Keg Brewery');
  assert.ok(state.rebuilding);
  pod.dispose();
  assert.equal(group.children.length, 0);
});

test('the windmill has open gaps, a working axle and a powered sweep through both flanks', () => {
  const set = fortresses(1.2, -.52).find(s => s.name === 'Windmill Pinwheel');
  const c = collapse(set.blocks, .57, -.52);
  const rotor = c.blocks.find(b => b.kind === 'rotor');
  c.step(.03);
  near(rotor.rz, .72 * .03);
  assert.equal(hit(c, .55 * rotor.hx, rotor.y + .55 * rotor.hy, rotor.z), false);
  assert.equal(hit(c, .7 * rotor.hx, rotor.y, rotor.z), true);
  near(rotor.wz, 14.72);
  const before = rotor.rz;
  c.step(.1);
  near(rotor.rz - before, 1.472);
  near(rotor.y, -.16);
  for (const side of [-1, 1]) {
    assert.ok(c.blocks.some(b => b.awake && b.kind === 'domino' && b.x * side > 0));
  }
  assert.ok(c.blocks.find(b => b.core).awake);
  c.reset();
  near(rotor.rz, 0);
  assert.equal(c.fallen, 0);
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
      for (let j = 0; p.phase !== 'rest' && j < 320; j++) step(p, .01, head);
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

async function bakeryFixture() {
  const { readFileSync } = await import('node:fs');
  const { Texture } = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  // Parse the actual binary scenes and materials. Only the browser's image
  // decoding is stubbed, with a single persistent atlas per GLB.
  const loader = new GLTFLoader().register(parser => {
    parser.loadTextureImage = async () => new Texture();
    return { name: 'headless-images' };
  });
  const cache = new Map(), disposed = [];
  const watch = o => o.addEventListener('dispose', () => disposed.push(o.uuid));
  for (const name of ['TimberHeroKit.glb', 'QuarryPlinth.glb']) {
    const url = new URL('./assets/' + name, import.meta.url);
    const source = await loader.parseAsync(readFileSync(url).buffer, '');
    source.scene.traverse(o => {
      if (o.isMesh) { watch(o.geometry); watch(o.material); watch(o.material.map); }
    });
    cache.set(url.href, source);
  }
  const painting = new Texture();
  watch(painting);
  cache.set(new URL('./assets/sky-arc.webp', import.meta.url).href, painting);
  const manager = { loadGLTF: url => cache.get(url), loadTexture: url => cache.get(url) };
  return { manager, cache, disposed };
}

test('binding ignores retired hardware but rejects missing active meshes and atlases', async () => {
  const { bindBakery } = await import('./bakery.js');
  const { cache } = await bakeryFixture();
  const assets = [...cache.values()], hero = assets[0].scene;
  for (const old of ['PostLeft', 'PostRight', 'CrossBeam', 'Trolley']) hero.getObjectByName(old).removeFromParent();
  const kit = bindBakery(assets);
  assert.equal(kit.borrowed.size, 5);
  kit.sky.dispose();
  for (const id of ['WreckingBall', 'ResetBell', 'BrikkinBody', 'BrikkinHat', 'QuarryPlinth']) {
    const obj = hero.getObjectByName(id) ?? assets[1].scene.getObjectByName(id);
    const material = obj.material;
    obj.material = { map: null };
    assert.throws(() => bindBakery(assets), new RegExp(id));
    obj.material = material;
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

test('the same cached GLBs survive exit during loading, a full rotation and re-entry', async t => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const { manager, cache, disposed } = await bakeryFixture();
  // Exercise CanvasTexture ownership too. The Node stand-in only implements
  // the drawing calls used when creating the six maps.
  const oldDocument = globalThis.document;
  const context = new Proxy({}, { get: (target, key) => target[key] ?? (() => context) });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.after(() => {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  });
  function watchSession(group) {
    const resources = new Set(), log = [];
    group.traverse(o => {
      const m = o.material;
      if (m?.isShaderMaterial) resources.add(m);
      if (m?.map?.isCanvasTexture) resources.add(m.map);
      if (m?.uniforms?.painting) resources.add(m.uniforms.painting.value);
    });
    assert.equal([...resources].filter(x => x.isCanvasTexture).length, 6);
    for (const r of resources) r.addEventListener('dispose', () => log.push(r));
    return () => {
      assert.equal(log.length, resources.size);
      assert.equal(new Set(log).size, resources.size);
    };
  }
  const ctx = { group: new Group(), PW: 1.8, PH: 1.65, room: { glassZ: -.018 } };
  const aborted = game.create(ctx, manager);
  const checkAborted = watchSession(ctx.group);
  aborted.dispose();
  await aborted.loading;
  checkAborted();
  assert.ok(!aborted.ready && !ctx.group.children.length);
  const counts = [];
  for (let enter = 0; enter < 2; enter++) {
    const pod = game.create(ctx, manager);
    assert.equal(pod.ready, false);
    await pod.loading;
    assert.ok(pod.ready);
    const checkDisposal = watchSession(ctx.group);
    const frame = (hands = []) => pod.update(.01, 0, [], hands);
    frame();
    const source = cache.get(new URL('./assets/TimberHeroKit.glb', import.meta.url).href)
      .scene.getObjectByName('WreckingBall');
    const [room, quarry] = ctx.group.getObjectsByProperty('name', 'WreckingBall');
    assert.ok(!room.material.stencilWrite && quarry.material.stencilRef === 128);
    assert.equal(room.geometry, source.geometry);
    assert.equal(quarry.material.map, source.material.map);
    assert.notEqual(quarry.material, source.material);
    assert.equal(source.material.stencilWrite, false);
    let released = false;
    room.material.addEventListener('dispose', () => { released = true; });
    if (!enter) {
      const seen = new Set(), bell = pod.state.bell;
      for (let i = 0; i < 6; i++) {
        seen.add(pod.state.fortress);
        counts.push(batches(ctx.group));
        frame([hand(bell.x, .417, false, bell.y)]);
        frame([hand(bell.x, .342, false, bell.y)]);
        assert.ok(pod.state.rebuilding);
        for (let j = 0; j < 145; j++) frame();
      }
      assert.equal(seen.size, 6);
      assert.equal(pod.state.fortress, 'Domino Viaduct');
    }
    pod.dispose();
    checkDisposal();
    assert.ok(released);
    assert.deepEqual(disposed, []);
    assert.equal(ctx.group.children.length, 0);
  }
  assert.ok(Math.max(...counts) <= 28);
  t.diagnostic('Idle visible mesh batches in rotation order, before culling = ' + counts.join(', '));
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

test('the left medallion cycles all four moods, latches on contact and never resets the set', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), pod = game.create({ PW: 1.8, PH: 1.5, group, room: { glassZ: -.018 } });
  const { dial, bell } = pod.state;
  near(dial.x, -bell.x); near(dial.y, bell.y); near(dial.z, .26);
  const frame = (hands = []) => pod.update(.01, 0, [], hands);
  const tap = () => {
    frame([hand(dial.x, .41, false, dial.y)]);
    frame([hand(dial.x, .368, false, dial.y)]);
  };
  const sky = pod.warmMaterials.find(m => m.uniforms?.painting).uniforms;
  frame();
  assert.equal(pod.state.mood, 'Morning Gold');
  for (const name of ['High Noon Azure', 'Sunset Amber', 'Starlit Lantern Twilight', 'Morning Gold']) {
    const oldMist = sky.uMist.value.clone(), night = sky.uNight.value;
    tap();
    assert.equal(pod.state.mood, name);
    tap();
    assert.equal(pod.state.mood, name);
    for (let j = 0; j < 77; j++) frame();
    const midMist = sky.uMist.value.clone();
    near(sky.uNight.value, (night + (name === 'Starlit Lantern Twilight' ? 1 : 0)) / 2);
    for (let j = 0; j < 80; j++) frame();
    for (const key of ['r', 'g', 'b']) near(midMist[key], (oldMist[key] + sky.uMist.value[key]) / 2);
    for (const { value } of Object.values(sky)) {
      if (value?.isColor) assert.ok(value.toArray().every(Number.isFinite));
      else if (value !== null) assert.ok(Number.isFinite(value));
    }
    assert.equal(pod.state.fortress, 'Domino Viaduct');
    assert.equal(pod.state.ball.phase, 'rest');
  }
  pod.dispose();
});

test('three clears advance the light unless pinned and a second dial tap blends from the live sky', () => {
  const m = moods();
  m.clear(2);
  assert.equal(m.index, 0);
  m.clear(3);
  assert.equal(m.index, 1);
  m.update(.78);
  const mist = m.uniforms.uMist.value.clone();
  m.dial();
  m.update(0);
  assert.deepEqual(m.uniforms.uMist.value, mist);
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

test('a collision stamps a bounded deck pool once per event and a rebuild fades it clean', async () => {
  const { Group } = await import('three');
  const root = new Group(), marks = deckMarks(root, 0, 1);
  const mesh = root.getObjectByName('DeckMarks');
  const c = collapse([brick(0, .05, -1, 'keg'), brick(.16, .05, -1, 'slime')], 1, 0, marks.event);
  hit(c, 0, .05, -1);
  for (let i = 0; i < 25; i++) c.step(.01);
  assert.ok(c.blocks[0].gone && c.blocks[1].awake);
  assert.equal(mesh.count, 2);
  marks.event('impact', c.blocks[0], true);
  marks.event('impact', c.blocks[0], false);
  assert.equal(mesh.count, 3);
  for (let i = 0; i < 24; i++) marks.event('boing', c.blocks[1]);
  assert.equal(mesh.count, 20);
  marks.reset();
  marks.update(.24);
  near(mesh.material.opacity, .5);
  marks.update(.25);
  assert.ok(!mesh.visible && !mesh.count);
  marks.event('boing', c.blocks[1]);
  assert.ok(mesh.visible && mesh.count === 1 && mesh.material.opacity === 1);
  mesh.dispose(); mesh.material.dispose(); mesh.geometry.dispose();
});

test('six-set hand sequence stays under the draw budget through powered swings and rebuilds', async t => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), player = new Group();
  player.position.z = 1.15;
  const pod = game.create({ PW: 1.8, PH: 1.6, group, head: player });
  const { state } = pod, p = state.ball, marks = group.getObjectByName('DeckMarks');
  let peak = 0, stamped = false;
  function frame(sample) {
    if (sample) sample.id = 'right';
    pod.update(1 / 90, 0, [], sample ? [sample] : []);
    peak = Math.max(peak, batches(group));
    if (marks.visible) stamped = true;
  }
  frame();
  const powers = new Set();
  for (let i = 0; i < 6; i++) {
    const name = state.fortress;
    for (const dx of [0, .46, -.46, .22, -.22]) {
      const start = p.x;
      frame(hand(start, p.z, true, -.31));
      assert.equal(p.phase, 'held');
      for (let j = 1; j <= 32; j++) frame(hand(start + (dx - start) * j / 32, .36 + .009 * j, true, -.31));
      frame(hand(dx, .648, false, -.31));
      if (p.mutation) powers.add(p.mutation);
      for (let j = 0; j < 360 && name === state.fortress; j++) frame();
      if (name !== state.fortress) break;
    }
    // Finish any isolated front rows with an angled palm strike.
    for (const side of [-1, 1]) {
      if (name !== state.fortress) break;
      for (const d of [.38, .33, .28, .23]) frame(hand(side * d * .8, p.z + d, false, p.y));
      assert.equal(p.phase, 'out');
      for (let j = 0; j < 360 && name === state.fortress; j++) frame();
    }
    assert.equal(state.demolished, i + 1);
    for (let j = 0; j < 150; j++) frame();
    assert.equal(marks.count, 0);
  }
  assert.ok(stamped);
  assert.equal(powers.size, 3);
  assert.equal(state.mood, 'Sunset Amber');
  assert.equal(state.fortress, 'Citadel of the Sky-King');
  for (let j = 0; j < 910; j++) frame();
  const idle = batches(group);
  t.diagnostic('Visible draws before culling, peak ' + peak + ', idle with crown and flag ' + idle);
  assert.ok(peak <= 38 && idle <= 28);
  pod.dispose();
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

test('the four workers perform interruptible routines and drive all eight visor modes', async () => {
  const { Group } = await import('three');
  const { brikkins } = await import('./brikkins.js');
  const { bindBakery } = await import('./bakery.js');
  const { disposeArt } = await import('./art.js');
  const { BUILD } = await import('./blocks.js');
  const root = new Group(), kit = bindBakery(null), events = [];
  const crew = brikkins(root, -.52, 1.8, { play: (...args) => events.push(args) }, kit, moods());
  const w = crew.workers, p = pendulum(1.8, 0, 1.6);
  const set = fortresses(1.8, -.52)[0], scene = collapse(set.blocks, .855, -.52);
  const faces = root.children.find(m => m.geometry.attributes.expression).geometry.attributes.expression;
  const observed = new Set();
  function frame(idle, age = BUILD, eye = head, dt = .01) {
    crew.update(dt, idle, idle, p, eye, scene, set.seats, age);
    if (age >= BUILD) {
      for (let i = 0; i < 4; i++) {
        assert.equal(faces.getX(i), w[i].mode);
        observed.add(w[i].mode);
      }
    }
  }
  assert.deepEqual(w.map(a => a.name), ['Foreman Cog', 'Pip', 'Bramble', 'Tumble']);
  assert.ok(w[0].wrench);
  crew.reset();
  frame(0, BUILD - .01);
  assert.equal(w[0].mode, 3);
  assert.equal(events.length, 0);
  frame(0);
  frame(.1);
  assert.deepEqual(events, [['whistle']]);
  assert.ok(w.every(a => a.inspecting));
  hold(p, 0, .2, .1, head);
  frame(0);
  assert.ok(w.every(a => !a.inspecting));
  assert.deepEqual(w.map(a => a.mode), [3, 1, 1, 1]);
  assert.equal(events.at(-1)[0], 'gasp');
  hold(p, 0, .32, .55, head, 2);
  frame(0);
  assert.deepEqual(w.map(a => a.mode), [1, 4, 1, 4]);
  Object.assign(p, pendulum(1.8, 0, 1.6));
  crew.reset();
  frame(0, BUILD, head, .94);
  frame(.94, BUILD, head, .02);
  assert.ok(w[0].inspecting);
  frame(.96, BUILD, { ...head, z: .79 });
  assert.ok(!w[0].inspecting && w[1].mode === 4);
  frame(3.99);
  assert.ok(w[3].flip > .4 && w[3].flip < .6);
  frame(5.49);
  assert.equal(w[2].mode, 0);
  frame(5.5);
  assert.equal(w[2].mode, 5);
  frame(8.99);
  assert.ok(!w[3].flag);
  frame(9);
  assert.ok(w[3].flag);
  crew.react('nudge');
  frame(0, BUILD, head, .30);
  assert.ok(w.every(a => a.mode === 1));
  frame(.3, BUILD, head, .61);
  assert.ok(w.every(a => a.mode === 2));
  assert.equal(events.at(-1)[0], 'giggle');
  frame(6);
  assert.equal(w[2].mode, 5);
  crew.react('dial');
  frame(0);
  assert.equal(w[2].mode, 1);
  crew.react('ooh');
  frame(.1, BUILD, head, 2.21);
  assert.ok(w.every(a => a.mode === 4));
  frame(2.4);
  assert.ok(w.every(a => a.mode === 0));
  scene.blocks[set.seats[3].id].awake = true;
  frame(2.5);
  assert.equal(w[3].mode, 7);
  assert.deepEqual(events.at(-1), ['whee', 3]);
  crew.react('cheer');
  frame(2.6);
  assert.equal(w[0].mode, 6);
  assert.deepEqual([...observed].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  disposeArt(root, kit);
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

test('rapid bell vault, one-shot meteor and three return slaps work across real rebuilds', async t => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), pod = game.create({ PW: 1.8, PH: 1.6, group });
  const st = pod.state, p = st.ball, bonus = goldenVault(1.8, -.52);
  assert.ok(bonus.blocks.length <= 64 && bonus.blocks.length <= MAX_BLOCKS);
  let peak = 0;
  function frame(hands = []) {
    pod.update(.01, 0, [], hands);
    peak = Math.max(peak, batches(group));
  }
  function wait(n) { for (let i = 0; i < n; i++) frame(); }
  function tap(at) {
    frame([hand(at.x, .435, false, at.y)]);
    frame([hand(at.x, .36, false, at.y)]);
  }
  frame();
  for (let i = 0; i < 3; i++) { tap(st.dial); wait(56); }
  assert.ok(st.crew.every(w => w.mode === 4));
  tap(st.bell); wait(44);
  assert.equal(st.fortress, 'Bell-Tower Pagoda');
  tap(st.bell); wait(44);
  assert.equal(st.fortress, 'Fizz-Keg Brewery');
  tap(st.bell);
  assert.equal(st.fortress, 'Golden Vault');
  assert.equal(st.charms, 0);
  assert.ok(st.rebuilding);
  wait(150);
  assert.ok(st.crew.every(w => w.mode === 4));
  assert.equal(st.mood, 'Starlit Lantern Twilight');
  wait(755);
  award(p, 'crystal');
  frame();
  const idle = batches(group);
  assert.ok(st.crew[3].flag && idle <= 28);
  for (let i = 0; i < 86; i++) {
    const z = .36 + Math.min(.32, i * .01);
    frame([hand(-.1, z, true, p.y), hand(.1, z, true, p.y)]);
  }
  assert.ok(p.overcharged && p.heldHands === 2);
  assert.equal(st.charms, 0);
  frame([hand(-.1, .68, false, p.y), hand(.1, .68, false, p.y)]);
  assert.ok(p.meteor && st.swingsOnFortress === 1);
  assert.equal(st.charms, CHARMS.meteor);
  for (let i = 0; i < 60 && !st.hitstop; i++) frame();
  assert.ok(st.hitstop > .044 && st.hitstop <= .055);
  for (let i = 1; i <= 3; i++) {
    let maxCombo = 0;
    for (let j = 0; j < 360 && !(p.phase === 'return' && p.z >= .16); j++) {
      frame();
      maxCombo = Math.max(maxCombo, st.combo);
    }
    assert.equal(p.phase, 'return');
    if (i === 1) {
      assert.equal(st.oneShots, 1);
      assert.equal(maxCombo, bonus.blocks.length);
      assert.equal(st.demolished, 0);
      assert.equal(st.totalClears, 1);
      assert.equal(st.charms, CHARMS.meteor | CHARMS.oneshot | CHARMS.vault | CHARMS.combo);
      assert.ok(!p.meteor);
    }
    for (const dz of [.402, .362, .322, .282]) frame([hand(p.x, p.z + dz, false, p.y)]);
    assert.equal(p.phase, 'out');
    assert.equal(p.rhythmStreak, i);
    assert.equal(!!(st.charms & CHARMS.rhythm), i === 3);
    if (i === 1) {
      assert.equal(st.fortress, 'Windmill Pinwheel');
      assert.equal(st.swingsOnFortress, 1);
    }
  }
  wait(410);
  assert.equal(p.rhythmStreak, 0);
  assert.equal(st.combo, 0);
  assert.ok(peak <= 38);
  t.diagnostic('Twilight vault with flag and power, idle ' + idle + ', meteor and rhythm peak ' + peak);
  pod.dispose();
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
  near(filter.Q.value, 2.4);
  assert.equal(bass.type, 'sawtooth'); near(bass.detune.value, -8);
  assert.equal(fifth.type, 'triangle'); near(fifth.detune.value, 7);
  for (const snap of [true, false]) {
    bank.update(.01, .9);
    near(targets.find(([a]) => a === filter.frequency)[1], 4480);
    near(targets.find(([a]) => a === fifth.frequency)[1], 261.63 * 1.5 * 1.0135);
    assert.deepEqual(targets.at(-1), [gain, .055 + .9 * .115, 1, .04]);
    ramps.length = 0;
    if (snap) bank.play('snap', .94, true);
    bank.update(.01, 0);
    assert.deepEqual(ramps, [[gain, 0, 1.03]]);
  }
  assert.equal(voices.length, 2);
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
    for (const sound of ['gasp', 'whistle', 'ooh', 'charge', 'giggle', 'cheer', 'glass', 'clear', 'rhythm',
      'charm', 'crown', 'firework', 'finale']) {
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
  pod.update(.01, 0, [], []);
  assert.ok(pod.state.royal && pod.state.charms === 63);
  assert.equal(pod.state.mood, 'Starlit Lantern Twilight');
  const balls = group.getObjectsByProperty('name', 'WreckingBall');
  assert.equal(balls.length, 2);
  assert.ok(balls[0].material.color.r > 1 && balls[1].material.color.r > .8);
  assert.equal(group.getObjectsByProperty('name', 'TrophyRack').length, 1);
  assert.ok(group.getObjectByName('TrophyRack').visible);
  pod.dispose();
});

test('overflow is ignored and the crew shaders share the live sky without exact mode comparisons', async () => {
  const { Group, BoxGeometry, MeshBasicMaterial } = await import('three');
  const { pool, disposeArt } = await import('./art.js');
  const { default: game } = await import('./game.js');
  const root = new Group(), batch = pool(root, new BoxGeometry(), new MeshBasicMaterial(), 1);
  batch.put(1, 2, 3, 1, 1, 1);
  const saved = batch.mesh.instanceMatrix.array.slice();
  batch.put(4, 5, 6, 1, 1, 1);
  assert.equal(batch.mesh.count, 1);
  assert.deepEqual(batch.mesh.instanceMatrix.array, saved);
  const parent = new Group();
  parent.add(root);
  disposeArt(root);
  assert.equal(parent.children.length, 0);
  const pod = game.create({ group: new Group(), PW: 1.8, PH: 1.6 });
  const visor = pod.warmMaterials.find(m => m.vertexShader?.includes('attribute vec4 expression'));
  const gear = pod.warmMaterials.find(m => m.uniforms?.parts);
  const sky = pod.warmMaterials.find(m => m.uniforms?.painting);
  assert.doesNotMatch(visor.fragmentShader, /look\.x\s*==/);
  assert.equal(gear.uniforms.uRock, sky.uniforms.uRock);
  assert.match(gear.vertexShader, /mix\(vec3\(1\.\), uRock, \.65\)/);
  pod.dispose();
});

test('the sixth regular clear brings the crown crunch, full-speed head protection and 2.4 s concert', async () => {
  const { Group } = await import('three');
  const { default: game } = await import('./game.js');
  const group = new Group(), player = new Group(), storage = memoryStorage();
  player.position.z = 1.31;
  const pod = game.create({ PW: 1.8, PH: 1.6, group, head: player, storage });
  const s = pod.state, p = s.ball;
  const frame = () => pod.update(.01, 0, [], []);
  frame();
  assert.ok(!group.getObjectByName('TrophyRack').visible);
  const names = fortresses(1.8, -.52).map(set => set.name);
  names.push('Citadel of the Sky-King');
  let crunch = false, allFired = false;
  for (const name of names) {
    assert.equal(s.fortress, name);
    assert.ok(!(s.charms & CHARMS.citadel));
    for (const dx of [0, -.47, .47, -.25, .25]) {
      hold(p, dx, .32, .65, player.position, 2);
      launch(p, 0, -.8, false);
      for (let i = 0; i < 350 && s.fortress === name; i++) {
        frame();
        if (!crunch && s.slowMo) {
          assert.equal(s.fortress, names[6]);
          assert.ok(s.blocks.some(b => b.isCrownVault && b.awake));
          near(s.slowMo, .38);
          // Put the virtual eye inside the envelope for one real frame.
          // A scaled or skipped safety pass would leave an unsafe gap.
          player.position.set(p.x, p.y, p.z + .14);
          frame();
          near(s.slowMo, .37);
          near(Math.hypot(player.position.x - p.x, player.position.z - p.z), .540001);
          player.position.set(0, 0, 1.31);
          crunch = true;
        }
        if (s.encore >= 0) {
          assert.ok(s.royal && s.crew.every(w => w.mode === 6 && w.visible));
          assert.equal(s.demolished, 6);
          assert.equal(s.totalClears, 7);
          if (s.encore > 2.38) {
            assert.equal(s.fireworks, 6);
            allFired = true;
            near(s.encore, 2.39);
            frame();
            assert.equal(s.fortress, names[0]);
          }
        }
      }
      if (s.fortress !== name) break;
    }
    assert.notEqual(s.fortress, name);
    for (let i = 0; i < 150; i++) frame();
  }
  assert.ok(crunch && allFired);
  pod.dispose();
  const restored = progress(storage).data;
  assert.equal(restored.totalClears, 7);
  assert.equal(restored.mood, null);
  assert.ok(restored.charms & CHARMS.citadel);
});

test('30 simulated minutes at 90 Hz across five sessions keep cached assets, clearance and draw limits', async t => {
  const { Group } = await import('three');
  const { createHash } = await import('node:crypto');
  const { default: game } = await import('./game.js');
  const { manager, cache, disposed } = await bakeryFixture();
  const storage = memoryStorage(), names = new Set(), skies = new Set(), powers = new Set();
  const hz = 90, perVisit = 360 * hz, king = 'Citadel of the Sky-King';
  let seed = 478, frames = 0, peak = 0, idle = 0, twilightPeak = 0, bad = 0, lost = 0;
  let concerts = 0, vaults = 0, meteors = 0, streaks = 0, clears = 0;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function fingerprint() {
    const hash = createHash('sha256');
    for (const item of cache.values()) {
      if (item.isTexture) hash.update(item.uuid + item.version + item.colorSpace);
      else item.scene.traverse(m => {
        if (!m.isMesh) return;
        const g = m.geometry, mat = m.material, tex = mat.map;
        hash.update(g.uuid + mat.uuid + mat.color.getHex() + mat.stencilWrite + tex.uuid + tex.version + tex.colorSpace);
        for (const attr of Object.values(g.attributes)) hash.update(attr.array);
        if (g.index) hash.update(g.index.array);
      });
    }
    return hash.digest('hex');
  }
  const original = fingerprint();
  // Prime the shared manager once, then re-enter five times.
  const initial = game.create({ PW: 1.8, PH: 1.6, group: new Group(), storage }, manager);
  await initial.loading;
  assert.ok(initial.ready);
  initial.dispose();
  assert.equal(fingerprint(), original);
  // Support arrays only point back into the same block list. Visit each
  // object's direct numeric fields once per frame, without recursing cycles.
  function finite(obj) {
    for (const k in obj) {
      const value = obj[k];
      if (typeof value === 'number' && !Number.isFinite(value)) assert.fail(k + ' frame ' + frames);
    }
  }
  for (let session = 0; session < 5; session++) {
    const group = new Group(), head = new Group(), eye = head.position;
    eye.z = 1.26;
    const pod = game.create({ PW: 1.8, PH: 1.6, head, group, storage }, manager);
    await pod.loading;
    assert.ok(pod.ready);
    const s = pod.state, p = s.ball, rack = group.getObjectByName('TrophyRack');
    assert.equal(s.totalClears, clears);
    if (session) assert.ok(s.royal && s.charms === 63);
    let remaining = perVisit, stable = 0, prior = s.fortress;
    function frame(hands = []) {
      if (!remaining) return;
      remaining--; frames++;
      const wasMeteor = p.meteor, rhythm = p.rhythmStreak;
      const previous = s.charms, total = s.totalClears;
      const lean = s.slowMo && frames % 9 === 0;
      eye.set(.118 * Math.sin(frames / 91), lean ? p.y : .06 * Math.cos(frames / 64),
        lean ? .64 : 1.23 + .09 * Math.sin(frames / 53));
      pod.update(1 / hz, frames / hz, [], hands);
      finite(s); finite(p); finite(s.bell); finite(s.dial);
      for (const worker of s.crew) finite(worker);
      for (const block of s.blocks) finite(block);
      const gap = Math.abs(eye.y - p.y) < .2 ? .54 : p.phase === 'held' ? .34 : .42;
      if (Math.hypot(eye.x - p.x, eye.z - p.z) < gap - 1e-7) assert.fail('unsafe frame ' + frames);
      const calls = batches(group);
      peak = Math.max(peak, calls);
      // Check the first frame of each unlock as well as its persistence
      // on all later frames, including interrupted swings and bell resets.
      let expected = previous;
      if (s.combo >= 15) expected |= CHARMS.combo;
      if (p.meteor) expected |= CHARMS.meteor;
      if (p.rhythmStreak >= 3) expected |= CHARMS.rhythm;
      if (s.totalClears > total) {
        if (s.swingsOnFortress === 1) expected |= CHARMS.oneshot;
        if (s.fortress === 'Golden Vault') expected |= CHARMS.vault;
        if (s.fortress === king) expected |= CHARMS.citadel;
      }
      assert.equal(s.charms, expected);
      assert.equal(rack.visible, s.charms !== 0);
      if (s.fortress !== prior) {
        if (s.fortress === 'Golden Vault') vaults++;
        prior = s.fortress;
      }
      names.add(s.fortress);
      skies.add(s.mood);
      if (p.phase === 'out' && p.mutation) powers.add(p.mutation);
      if (p.meteor && !wasMeteor) meteors++;
      if (p.rhythmStreak === 3 && rhythm === 2) streaks++;
      if (s.encore === 0) concerts++;
      if (s.encore >= 0 && s.mood === 'Starlit Lantern Twilight' && s.charms === 63) {
        twilightPeak = Math.max(twilightPeak, calls);
      }
      stable = !s.rebuilding && !s.fallen && p.phase === 'rest' && s.encore < 0 ? stable + 1 : 0;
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
    // Ring the secret in every session, then play three early slaps
    // through successive sets with genuine hand samples and no state edits.
    for (let i = 0; i < 3; i++) { tap(s.bell); wait(42); }
    wait(180);
    assert.equal(s.fortress, 'Golden Vault');
    throwBall(0, true, false);
    for (let i = 1; i <= 3; i++) {
      for (let j = 0; j < 360 && !(p.phase === 'return' && p.z >= .22); j++) frame();
      const intercept = p.z;
      for (const dz of [.465, .409, .353, .297]) frame([hand(p.x, intercept + dz, false, p.y)]);
      assert.equal(p.rhythmStreak, i, s.fortress + ' ' + p.phase + ' ' + p.z);
    }
    let attempt = 0, last = '', dialAt = remaining;
    const lanes = [0, -.46, .46, -.24, .24];
    while (remaining) {
      if (s.rebuilding || s.encore >= 0 || p.phase !== 'rest' || s.fallen >= s.blocks.length * .72) {
        frame();
        continue;
      }
      if (s.fortress !== last) {
        last = s.fortress;
        attempt = 0;
        if (last === king) {
          for (let j = 0; j < 4 && s.mood !== 'Starlit Lantern Twilight'; j++) {
            wait(52); tap(s.dial);
          }
          wait(155);
        } else if (remaining <= dialAt) {
          tap(s.dial);
          dialAt = remaining - 12 * hz;
        }
      }
      if (attempt === 14) {
        // Retry a stalled lane from a fresh rack.
        tap(s.bell);
        attempt = 0;
        continue;
      }
      throwBall(lanes[attempt++ % lanes.length], random() < .47 || last === king, random() < .18);
    }
    clears = s.totalClears;
    assert.equal(s.charms, 63);
    pod.dispose();
    assert.equal(group.children.length, 0);
    assert.deepEqual(disposed, []);
    assert.equal(fingerprint(), original);
  }
  t.diagnostic(JSON.stringify({ frames, clears, vaults, concerts, meteors, streaks, lost, bad, idle, peak, twilightPeak }));
  assert.equal(frames, 1800 * hz);
  assert.equal(names.size, 8);
  assert.equal(skies.size, 4);
  assert.equal(powers.size, 3);
  assert.ok(concerts >= 5 && vaults === 5 && meteors >= 5 && streaks >= 5 && lost && bad);
  assert.ok(twilightPeak && idle && idle <= 28 && peak <= 38);
});
