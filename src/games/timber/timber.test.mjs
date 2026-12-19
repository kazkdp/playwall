import test from 'node:test';
import assert from 'node:assert/strict';
import { collapse, swept, HITSTOP, MAX_BLOCKS, FIZZ } from './collapse.js';
import { controls, aim } from './hands.js';
import { moods } from './moods.js';
import { progress, MAX_SAVED } from './progress.js';
import { level, stars, LEVELS, JELLY, BOSS } from './levels.js';
import { landing, FOODS, BUILD } from './food.js';
import { JELLY_HITSTOP, GROW_CAP, OUT_TIME } from './cast.js';
import { helium, palmAudio } from './audio.js';
import { Vector3 } from 'three';
import { magazine, advance, SPEED, MEGA_SPEED, RADIUS, SHOTS } from './shots.js';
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

const forward = { x: 0, y: 0, z: .55, nx: 0, ny: 0, nz: -1 };
const quietCast = { collide: () => 0 };
const input = () => controls(-.018);
function hand(x, z, y = 0, id = 'right') {
  return { id, hand: true, shape: { palm: { x, y, z }, normal: { x: 0, y: 0, z: -1 }, curl: 0 } };
}

test('open palm launches once from the palm in glass space, then needs rearming', () => {
  const hands = input(), h = hand(.2, .72, -.15), shots = [];
  h.shape.normal = { x: -.4, y: .3, z: -.866 };
  const frame = (dz = 0, ready = true) => {
    h.shape.palm.z += dz;
    hands.update([h], .01, ready, (o, mega) => shots.push({ ...o, mega }));
  };
  for (let i = 0; i < 10; i++) frame(-.004);
  assert.equal(shots.length, 0);
  for (let i = 0; i < 25; i++) frame(-.012);
  assert.equal(shots.length, 1);
  const first = shots[0];
  near(first.x, .2); near(first.y, -.15);
  near(first.z, .72 - .04 - .012 * 2 + .018);
  assert.ok(first.nx < 0 && first.ny > 0 && first.nz < -.8 && !first.mega);
  for (let i = 0; i < 20; i++) frame(.012);
  for (let i = 0; i < 8; i++) frame(-.012);
  assert.equal(shots.length, 2);
  for (let i = 0; i < 20; i++) frame(.012);
  for (let i = 0; i < 8; i++) frame(-.012, false);
  for (let i = 0; i < 8; i++) frame(-.012);
  assert.equal(shots.length, 2, 'no buffered launches across a rebuild');
});

test('closed reaches, sideways motion, missing samples and tracking jumps never fire', () => {
  const hands = input(), h = hand(0, .75);
  const frame = (list = [h]) => hands.update(list, 1/90, true, () => assert.fail('unexpected shot'));
  h.shape.curl = .7;
  for (let i = 0; i < 12; i++) { h.shape.palm.z -= .014; frame(); }
  frame([]);
  h.shape.curl = .1;
  for (let i = 0; i < 18; i++) { h.shape.palm.x += .01; frame(); }
  h.shape.palm.z = .22; frame();
  h.shape.palm.z = NaN; frame();
  h.shape.palm.z = .12; frame(); frame(); frame();
  frame([{id:'right',hand:true,start:true,x:0,y:0,z:.5}]);
});

test('aim follows the palm, ignores fallen food and preserves a miss outside the cone', () => {
  const dir = new Vector3();
  const scene = collapse([brick(-.32, .25, -1), brick(.3, -.12, -1)], 1, -.52);
  const o = { ...forward, nx: -.13, ny: .07 };
  assert.equal(aim(dir, o, scene.blocks), scene.blocks[0]);
  assert.ok(dir.x < o.nx && dir.y > o.ny && dir.z < 0);
  scene.blocks[0].awake = true;
  assert.equal(aim(dir, o, scene.blocks), scene.blocks[1]);
  assert.ok(dir.x > 0 && dir.y < 0);
  assert.equal(aim(dir, { ...forward, x: 3 }, scene.blocks), null);
  near(dir.x, 0); near(dir.y, 0); near(dir.z, -1);
});

test('a low open palm still connects with the thin treat chosen by aim assist', () => {
  const c = collapse([brick(0, -.55, -.77, 'slab', .11, .07, .1)], .55, -.586);
  const origin = { ...forward, y: -.165, z: .648, ny: -.623, nz: -.641 };
  const p = magazine().launch(origin, false, c.blocks);
  const end = new Vector3().copy(origin).addScaledVector(p.direction, 3);
  assert.equal(c.firstContact(origin, end, RADIUS, 0), c.blocks[0]);
  const prev = new Vector3();
  for (let i = 0; i < 25 && !p.hit; i++) advance(p, 1/120, prev, c, quietCast, () => {});
  assert.ok(p.hit && c.fallen === 1);
});

test('a wide shot passing below the tower stays a miss even with palm assist', () => {
  const scene = collapse(level(0, 1.1, -.586).blocks, .5225, -.586);
  const origin = { ...forward, x: 3, y: 2, z: .648, ny: -.623, nz: -.641 };
  const prev = new Vector3();
  for (const mega of [false, true]) {
    const p = magazine().launch(origin, mega, scene.blocks);
    for (let i = 0; i < 90 && p.phase === 'out'; i++) advance(p, 1/120, prev, scene, quietCast, () => {});
    assert.ok(!p.hit && scene.fallen === 0);
  }
});

test('a controller trigger fires once and synchronized palms launch one heavier shot', () => {
  const hands = input(), ammo = magazine(), buzz = [];
  const fire = (o, mega) => ammo.launch(o, mega, []);
  const trigger = { id: 'left', start: true, x: .1, y: .1, z: .4, dir: { x: -.2, y: .1, z: -.94 },
    buzz: (...a) => buzz.push(a) };
  hands.update([trigger], .01, true, fire);
  trigger.start = false;
  for (let i = 0; i < 20; i++) hands.update([trigger], .01, true, fire);
  assert.equal(ammo.remaining, 2);
  const ball = ammo.balls[0];
  near(Math.hypot(ball.vx, ball.vy, ball.vz), SPEED);
  assert.ok(ball.vx < 0 && ball.vy > 0);
  assert.equal(buzz.length, 1);
  const pair = [hand(-.2, .58, 0, 'left'), hand(.1, .58)];
  for (let i = 0; i < 14; i++) {
    for (const h of pair) h.shape.palm.z -= .012;
    hands.update(pair, .01, true, fire);
  }
  assert.equal(ammo.remaining, 1);
  const heavy = ammo.balls[1];
  assert.ok(heavy.meteor && heavy.radius > RADIUS);
  near(heavy.origin.x, -.05); near(heavy.vz, -MEGA_SPEED);
});

test('three independent slots, two powered shots and one primary impact per projectile', () => {
  const ammo = magazine(), prev = new Vector3(), events = [];
  const c = collapse([brick(0, 0, -.7), brick(0, 0, -1.35), brick(.52, 0, -1.35)], 1, -.4);
  const first = ammo.launch(forward, false, c.blocks);
  ammo.award('gong');
  const second = ammo.launch(forward, false, []), third = ammo.launch(forward, true, []);
  assert.equal(ammo.remaining, 0);
  assert.equal(ammo.launch(forward, true, []), null);
  assert.equal(first.mutation, null);
  assert.equal(second.mutation, 'gong');
  assert.equal(third.mutation, 'gong');
  assert.equal(ammo.power, null);
  let freeze = 0;
  for (let i = 0; i < 100 && first.phase === 'out'; i++) {
    freeze += advance(first, 1/120, prev, c, quietCast, name => events.push(name));
    assert.ok(first.z < prev.z);
    c.step(1/120);
  }
  assert.equal(first.phase, 'rest');
  assert.ok(first.hit && c.blocks[1].awake && !c.blocks[2].awake);
  assert.deepEqual(events, ['impact', 'shock']);
  near(freeze, HITSTOP);
  near(second.z, forward.z);
  ammo.reset();
  assert.ok(ammo.balls.every(b => b.phase === 'rest'));
  assert.equal(ammo.remaining, 3);
});

test('sight chooses the earliest swept contact regardless of layout order and never wakes a block', () => {
  const scene = collapse([brick(.1, 0, -.72), brick(.09, 0, -.715), brick(.4, 0, -.6)], .6, -.35);
  const start = { x: .09, y: 0, z: -.54 }, end = { x: .1, y: 0, z: -.65 };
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

test('musical cascades follow each level and two formant voices release the entire bank', async () => {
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
  bank.update();
  const sound = palmAudio(null, null, () => ({ ctx, master: {} }));
  sound.start();
  sound.play(forward, false);
  assert.ok(starts.some(([, v]) => v === 398 * 1.45));
  assert.ok(ramps.some(([, v, t]) => v === .26 && t === 1.004));
  sound.play(forward, true);
  assert.ok(starts.some(([, v]) => v === 210 * 1.45));
  assert.ok(starts.some(([, v]) => v === 110));
  const count = nodes.length, voices = nodes.filter(n => n.type === 'sawtooth' && n.targets.length === 2);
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
    const notes = starts.filter(([param]) => nodes.some(n => n.type === 'sine' && n.frequency === param));
    assert.equal(new Set(notes.map(n => n[2])).size, 7);
    for (const sound of ['gasp', 'ooh', 'giggle', 'cheer', 'clear', 'impact',
      'level', 'star', 'firework', 'finale', 'rock']) {
      ctx.currentTime++;
      bank.play(sound, 2);
      bank.update();
    }
    mood.set((k + 1) % 4);
  }
  assert.equal(nodes.length, count);
  bank.dispose(); bank.dispose(); sound.dispose(); sound.dispose();
  assert.ok(nodes.every(n => !n.running && n.disconnected));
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
  const pod = game.create({ PW: 1.4, PH: 1.8, group, head: headNode, ...opts });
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

const COUNTER = (w, b) => Math.abs(b.x) + b.w / 2 <= w * .475 + 1e-6 && b.z - b.d / 2 >= -2.45 - 1e-6 &&
  b.z + b.d / 2 <= -.55 + 1e-6;

test('every level fits the counter, bears its weight and seats 1-3 reachable jellies across PW 0.6 to 2.8', () => {
  for (const w of [.6, 1, 1.4, 2, 2.8]) {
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
        assert.ok(Math.abs(perch.x) <= w * .475, `${info.name} jelly out of reach at ${w}`);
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

test('rock candy never falls: the ball clonks and stops on contact', () => {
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
  const ball = magazine().launch({ ...forward, y: .1 }, false, []);
  const prev = new Vector3();
  for (let i = 0; i < 30 && ball.phase === 'out'; i++) advance(ball, 1/120, prev, c, quietCast, () => {});
  assert.equal(ball.phase, 'rest');
  assert.ok(ball.z > -1 && !c.blocks[0].awake);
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
  // Exercise scoring after a single shot.
  frame([{id: 'right', x: .12, y: st.floor + .2, z: .5, start: true}]);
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

test('a miss lets survivors snack and puff up (capped)', async () => {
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
  const pod = game.create({ PW: 1.2, PH: 2.4, group, head: headNode, storage: memoryStorage(),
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
  for (const name of ['ShotRoom', 'GlowRoom', 'RoomSpecks', 'LevelBoard']) {
    assert.ok(!group.getObjectByName(name).material.stencilWrite, name);
  }
  for (const name of ['CandyCounter', 'ShotRecessed', 'GlowRecessed', 'JellyLimbs', 'Specks', 'Stains', 'WinStars']) {
    assert.ok(group.getObjectByName(name).material.stencilWrite, name);
  }
  pod.dispose();
  assert.equal(group.children.length, 0);
  assert.equal(disposed.size, owned.size);
});

test('three misses lock out a fourth push, then rebuild the same tower with no free clear', async () => {
  const { pod, st, frame } = await snackPod();
  const name = st.level, attempts = st.total;
  const miss = { id: 'right', x: 2.8, y: 1, z: .4, start: true };
  for (let i = 1; i <= 4; i++) {
    frame([miss]);
    assert.equal(st.shotsFired, Math.min(i, SHOTS));
    if (i === 2) assert.ok(st.balls[0].phase === 'out' && st.balls[1].phase === 'out');
    for (let j = 0; j < 13; j++) frame();
  }
  for (let i = 0; i < 240 && !st.rebuilding; i++) frame();
  assert.ok(st.rebuilding && st.level === name && st.total === attempts);
  assert.ok(st.shotsRemaining === SHOTS && st.fallen === 0);
  frame([miss]);
  assert.equal(st.shotsFired, 0);
  for (let j = 0; j < 140; j++) frame();
  frame([{ ...miss, x: 0, y: st.floor + .25 }]);
  for (let j = 0; j < 60; j++) frame();
  assert.ok(st.fallen > 0 && st.shotsRemaining === 2);
  pod.dispose();
});


test('three shots can clear every level and its mirror by targeting the jelly perches', async () => {
  for (const PW of [.6, 1.4, 2.8]) {
    const { pod, st, frame, group } = await snackPod({ PW });
    for (let n = 0; n < LEVELS * 2; n++) {
      st.play(n);
      for (let i = 0; i < 210; i++) frame();
      for (let k = 0; k < SHOTS && !st.won; k++) {
        const j = st.cast.heroes.find(j => j.active && !j.out);
        const x = j.x, y = st.floor + j.y + .045;
        const palm = hand(x, .58, y);
        for (let i = 0; i < 8; i++) { palm.shape.palm.z -= .012; frame([palm]); }
        for (let i = 0; i < 160 && !st.won; i++) {
          frame();
          assert.ok(batches(group) <= 32);
        }
      }
      assert.ok(st.won, st.name + ' width ' + PW + ' level ' + n);
    }
    pod.dispose();
  }
});
