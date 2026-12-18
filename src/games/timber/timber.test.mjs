import test from 'node:test';
import assert from 'node:assert/strict';
import { collapse, swept, HITSTOP } from './collapse.js';
import { controls } from './hands.js';
import { fortresses } from './fortresses.js';
import { pendulum, hold, launch, step, protect, HOME, FAR, STOP, RADIUS } from './pendulum.js';

const head = { x: 0, y: .3, z: 1.35 };
const brick = (x, y, z, kind = 'stone', w = .1, h = .1, d = .1) => ({ x, y, z, w, h, d, kind });
const hit = (c, x, y, z) => c.sweep({ x, y, z: z + .08 }, { x, y, z }, .015, 0, -2);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('every layout fits its quarry, is bearing or suspended, and resets in place', () => {
  for (const width of [.6, 1.2, 2.8]) {
    for (const set of fortresses(width, -.52)) {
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

test('clamped eye height, pivot, chain and lateral travel fit short and tall apertures', async () => {
  const { Group } = await import('three');
  const { default: meta } = await import('./index.js');
  const { default: game } = await meta.load();
  for (const [PW, PH, y, expected, limit] of [
    [.6, .4, 1.1, .088, .18], [1.2, .7, -.43, -.07, .41], [2.8, 1.8, 1, .396, 1.12],
    [1.2, 1.8, .15, .15, .41],
  ]) {
    const player = new Group();
    player.position.set(0, y, 1);
    const pod = game.create({ PW, PH, head: player, group: new Group() });
    const { ball: p, baseEyeY } = pod.state;
    near(baseEyeY, expected);
    near(p.pivotY, Math.min(expected + .44, PH / 2 - .14));
    assert.ok(p.pivotY <= PH / 2 - .14);
    near(p.restY, expected - .30);
    near(p.chain, Math.max(.56, p.pivotY - p.restY));
    near(p.limit, limit);
    pod.dispose();
  }
});

test('chest pull gains 25–30 cm, face clearance holds even mid-hitstop, rest and return stay out', () => {
  const p = pendulum(1.2, .3, 1.8);
  const eye = { x: 0, y: .3, z: .97 };
  step(p, .01, eye);
  const initial = p.z;
  hold(p, 0, .30, .2, eye);
  assert.ok(p.z - initial >= .25 && p.z - initial <= .30);
  assert.ok(eye.z - p.z >= .34);
  eye.y = p.y + .19;
  protect(p, eye);
  assert.ok(eye.z - p.z >= .54);
  launch(p, 0, -1, false);
  eye.z = .72;
  for (let i = 0; i < 200; i++) {
    eye.y = i < 100 ? p.y : .3;
    step(p, .01, eye);
    assert.ok(eye.z - p.z >= (Math.abs(eye.y - p.y) < .20 ? .54 : .42));
  }
  near(p.z, .30);
});

test('small head leans leave the resting trolley still, larger steps move it', () => {
  const p = pendulum(1.2, .3, 1.8);
  for (const x of [-.14, .13, .14]) { step(p, .02, { ...head, x }); near(p.tx, 0); }
  step(p, .02, { ...head, x: .38 });
  assert.ok(p.tx > 0 && p.tx < .38);
});

test('a taut heave tows the Z rail the whole way at smash height, then brakes in .75 s', () => {
  const p = pendulum(1.2, .3, 1.8);
  hold(p, 2, .32, .25, head);
  assert.ok(p.tx > .40 && p.tx <= p.limit);
  launch(p, 0, -.6, false);
  for (let i = 0; i < 150 && p.phase === 'out'; i++) {
    step(p, .01, head);
    if (p.z > 0) near(p.tz, HOME);
    if (p.z < -.55) assert.ok(p.y < .12 && p.y >= -.001);
  }
  near(p.z, FAR); near(p.tz, STOP);
  for (let i = 0; i < 75; i++) {
    const lastZ = p.z;
    step(p, .01, head);
    assert.ok(p.z >= lastZ && p.z <= HOME);
    if (lastZ > .20) assert.ok(p.z - lastZ < .015);
  }
  assert.equal(p.phase, 'rest');
  near(p.z, HOME); near(p.y, 0);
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
    assert.ok(p.tension > 0);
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

test('a late pinch release carries the smoothed peak for 80 ms, then forgets it', () => {
  function throwSpeed(delay) {
    const p = pendulum(1, .3, 1.8), pads = input();
    for (let i = 0; i <= 4; i++) pads.update(p, [hand(0, .36 - .025 * i, true)], .01, head);
    for (let i = 0; i < delay; i++) pads.update(p, [hand(0, .26, true)], .01, head);
    assert.equal(pads.update(p, [hand(0, .26)], .01, head), 'release');
    return -p.vz;
  }
  const peak = 2.5 * (1 - Math.exp(-24 * .04));
  near(throwSpeed(5), 3.75 + .75 * peak);
  assert.ok(throwSpeed(17) < throwSpeed(5) - .8);
});

test('a bare-hand strike beats capture and a light tap returns in .50 s', () => {
  const p = pendulum(1, .3, 1.8), pads = input();
  for (const z of [.745, .715, .685]) pads.update(p, [hand(0, z)], .02, head);
  assert.equal(pads.update(p, [hand(0, .655)], .02, head), 'clang');
  for (let i = 0; i < 150 && p.phase === 'out'; i++) step(p, .01, head);
  assert.ok(p.z < -.55);
  for (let i = 0; i < 50; i++) {
    pads.update(p, [hand(0, .72 - .02 * Math.max(0, i - 46))], .01, head);
    step(p, .01, head);
  }
  assert.equal(p.phase, 'rest');
  assert.equal(pads.update(p, [hand(0, .64)], .01, head), 'clang');
});

test('each fortress can pass 72% through playable lanes', () => {
  for (const width of [.6, 1.2, 2.8]) {
    for (const set of fortresses(width, -.52)) {
      const c = collapse(set.blocks, width * .475, -.52);
      for (const x of [0, -.27, .27, -.37, .37]) {
        const lane = x * Math.min(width, 1.85);
        c.sweep({ x: lane, y: -.26, z: 0 }, { x: lane, y: -.26, z: FAR }, RADIUS, 0, -5);
        for (let i = 0; i < 150; i++) c.step(.01);
        if (c.cleared) break;
      }
      assert.ok(c.cleared, `${set.name} at ${width}: ${c.fallen}/${c.blocks.length}`);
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
  const pod = game.create({ PW: 1.2, PH: .7, group, head: headNode,
    room: { glassZ: -.018, setPortal(open) { closed = !open; } } });
  const { state } = pod;
  const frame = (hands = []) => pod.update(.01, 0, [], hands);
  assert.ok(pod.ready && !closed);
  frame();
  assert.ok(closed);
  near(state.baseEyeY, .154);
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
