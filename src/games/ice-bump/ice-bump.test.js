import test from 'node:test';
import assert from 'node:assert/strict';
import { bird, delivery, distance, FAR, FISH, HALF, launch, layout, MAX_ANGLE, NEAR,
  R, range, resting, sheet, startSpot, step, winners } from './rink.js';
import { Push } from './push.js';
import { plan } from './rival.js';
import { createMatch } from './match.js';

const flat = sheet(), start = { x: 0, s: 0 };
const blue = (push = .16, angle = 0) => launch(bird(0, 'blue'), delivery([], start, angle, push, 1));
function finish(board, ice = flat) {
  const impacts = [];
  for (let i = 0; i < 720; i++) {
    if (step(board, ice, (...args) => impacts.push(args))) return impacts;
  }
  assert.fail('motion did not settle');
}
function checkClear(board, ice) {
  for (const [i, b] of board.entries()) {
    assert.ok(resting(b) && Math.abs(b.x) <= HALF - R + 1e-6);
    assert.ok(b.s >= NEAR + R - 1e-6 && b.s <= FAR - R + 1e-6);
    for (const c of board.slice(i + 1)) assert.ok(Math.hypot(b.x - c.x, b.s - c.s) >= 2 * R - 1e-6);
    for (const c of ice.posts) assert.ok(Math.hypot(b.x - c.x, b.s - c.s) >= R + c.r - 1e-6);
  }
}
test('light draw, guard weight and button weight glide to rest without drift', () => {
  for (const travel of [.046, .09, .13, .16]) {
    const b = blue(travel);
    assert.equal(finish([b]).length, 0);
    assert.ok(Math.abs(b.s - range(travel)) < .0001);
    const past = { ...b };
    step([b], flat);
    assert.deepEqual(b, past);
  }
});
test('a faster hit knocks a leader off the fish and transfers momentum', () => {
  const b = blue(.192), rival = bird(3, 'red', 0, FISH);
  const hits = finish([rival, b]);
  assert.ok(hits.some(([, other]) => other === rival));
  assert.ok(distance(rival) > .22 && distance(b) < distance(rival));
});
test('glancing hit separates sideways with spin without adding energy', () => {
  const b = blue(.19), c = bird(3, 'red', .095, 1);
  const v2 = b.vs ** 2;
  let spun = false;
  while (!step([b, c], flat)) {
    assert.ok(b.vx ** 2 + b.vs ** 2 + c.vx ** 2 + c.vs ** 2 <= v2);
    if (!spun && Math.abs(b.spin) > .5) {
      assert.ok(b.vx < 0 && c.vx > 0);
      spun = true;
    }
  }
  assert.ok(spun);
});
test('mirrored wooden banks return symmetric shots', () => {
  const l = blue(.17, -.31), r = blue(.17, .31);
  for (const b of [l, r]) {
    const hits = finish([b]);
    assert.equal(hits.length, 1);
    assert.ok(!hits[0][1] && Math.abs(b.x) < .1);
  }
  assert.equal(l.x, -r.x);
});
test('a touching chain transfers the hit all the way through a guard', () => {
  const board = [blue(.19), ...[1, 2, 3, 4, 5].map(i => bird(i, 'red', 0, .87 + i * 2 * R))];
  const hits = finish(board);
  assert.ok(hits.length >= 5 && board.at(-1).s > 2.4);
  checkClear(board, flat);
});
test('the closest centre wins irrespective of order or scarf, exact ties share', () => {
  const board = [bird(5, 'red', .12, FISH), bird(2, 'blue', 0, FISH - .13)];
  assert.deepEqual(winners(board), [board[0]]);
  board.push(bird(0, 'blue', -.12, FISH));
  assert.deepEqual(winners(board), [board[0], board[2]]);
});
test('opponent draws, takes out and guards without changing the live board', () => {
  const leader = bird(0, 'blue', 0, FISH);
  const protectedLead = [bird(3, 'red', 0, FISH), bird(0, 'blue', .25, FISH - .08)];
  for (const [board, goal] of [[[], 'draw'], [[leader], 'attack'], [protectedLead, 'guard']]) {
    const copy = structuredClone(board);
    const think = plan(board, start, flat, 7, 1, () => .5);
    let shot;
    for (let n = 0; !shot && n < 20; n++) shot = think();
    assert.equal(shot.intent, goal);
    assert.deepEqual(board, copy);
    const guard = launch(bird(4, 'red'), delivery(board, start, shot.angle, shot.push, 1));
    finish([...copy, guard]);
    if (goal === 'guard') {
      assert.ok(guard.s < FISH - .18 && guard.s > FISH - .85);
      finish([...copy, guard, blue(.196)]);
      assert.ok(distance(copy[0]) < .08);
    } else assert.ok(distance(guard) < (copy[0] ? distance(copy[0]) : .01));
  }
});
test('opening aim improves with experience and retains human error', () => {
  const shot = n => plan([], start, flat, n, 1, () => .7)(100);
  assert.ok(Math.abs(shot(1).angle) > Math.abs(shot(7).angle) && shot(7).angle !== 0);
});
const target = { x: 0, y: -.2, z: .465 };
const hand = (id, travel = 0, x = 0) => ({ id, x, y: -.14, z: target.z + .088 - travel });
function gesture(id, duration, hz, amplitude = .16) {
  const input = new Push();
  for (let frame = 0; frame < 3 * hz; frame++) {
    const travel = amplitude * Math.max(0, Math.min(1, (frame / hz - .18) / duration));
    const h = hand(id, travel, .05 * travel);
    const sample = id === 'left' ? { id, shape: { palm: h } } : h;
    const result = input.read(1 / hz, [sample], target, 1);
    if (result) return result;
  }
}
test('either hand, slow or brisk, at 72/90 Hz gets the same weight and aim', () => {
  for (const hz of [72, 90]) for (const id of ['left', 'right']) for (const duration of [.24, 1.5]) {
    const g = gesture(id, duration, hz);
    assert.ok(Math.abs(g.push - .16) < .002 && Math.abs(g.angle - .018) < .001);
  }
  assert.equal(gesture('right', .35, 90, .026), undefined);
});
test('crossing hands, jitter, tracking gaps and teleports cannot launch', () => {
  const p = new Push();
  const read = (...hands) => assert.equal(p.read(.015, hands, target, 1), undefined);
  for (let i = 0; i < 16; i++) read(hand('left', .002 * Math.sin(i)));
  for (let i = 1; i <= 12; i++) read(hand('left', i * .01));
  assert.ok(p.preview.push > .05);
  for (let i = 0; i < 30; i++) read(hand('right', .18));
  assert.equal(p.armed, false);
  for (let i = 0; i < 20; i++) read(hand('left'));
  for (let i = 0; i < 30; i++) read(hand('left', .2));
  assert.equal(p.armed, false);
});
test('six deliveries, correct team order, awards and consecutive automatic rematches', () => {
  const teams = [], awards = [];
  const m = createMatch({ ...target, scale: 1 }, '', (event, s) => {
    if (event === 'slide') teams.push(s.turn);
    if (event === 'cheer') {
      assert.equal(s.board.length, 6);
      checkClear(s.board, s.ice);
      awards.push(s.winners[0]);
      assert.equal(distance(s.board.find(b => b.id === s.winners[0])), Math.min(...s.board.map(distance)));
    }
  }, () => .5);
  for (let i = 0; i < 10000 && m.state.round < 3; i++) {
    const t = m.state.time;
    m.update(1 / 90, [hand('left', Math.min(.16, Math.max(0, (t - .22) * .32)))]);
  }
  assert.deepEqual(teams, ['blue','red','blue','red','blue','red','red','blue','red','blue','red','blue']);
  assert.equal(awards.length, 2);
  assert.equal(m.state.round, 3);
  assert.equal(m.state.board.length, 0);
});
test('wall extrema, delivery clearance and 2400 seeded shots across all ice variants', () => {
  let seed = 42;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (const mode of ['', 'mill', 'fast', 'banks']) {
    const ice = sheet(mode);
    for (let i = 0; i < 100; i++) {
      const w = i % 2 ? .6 : 2.8, h = i % 3 ? .4 : 1.8;
      const { y, scale, z } = layout(w, h, -1.38, .24);
      assert.ok(scale * (HALF + .055) < w / 2 && y > -h / 2 && y < h / 2);
      assert.ok(z - .24 > .15 && FISH * scale > z);
      const board = [];
      for (let j = 0; j < 6; j++) {
        const spot = startSpot(board);
        const shot = delivery(board, spot, (rand() * 2 - 1) * MAX_ANGLE, .046 + .194 * rand(), scale);
        board.push(launch(bird(j, j % 2 ? 'blue' : 'red'), shot));
        finish(board, ice); checkClear(board, ice);
      }
    }
  }
});

test('a blocked launch moves to a clear spot and the stroke stops at first contact', () => {
  const board = [bird(3, 'red', 0, 0), bird(4, 'red', -.17, .25)];
  const spot = startSpot(board);
  assert.equal(spot.x, -.17);
  const shot = delivery(board, spot, 0, .21, .62);
  assert.ok(Math.abs(shot.s - (.25 - 2 * R)) < 1e-6);
  board.push(launch(bird(0, 'blue'), shot));
  const hits = finish(board);
  assert.equal(hits[0][1].id, 4);
  checkClear(board, flat);
});

test('intentional lift releases once, a cancelled stroke never resumes, travel is capped', () => {
  const p = new Push();
  const read = h => p.read(.015, [h], target, 1);
  for (let i = 0; i < 10; i++) read(hand('right'));
  for (let i = 1; i <= 10; i++) read(hand('right', i * .015, i * .007));
  const lifted = { ...hand('right', .15, .07), y: -.07 };
  read(lifted);
  lifted.y = -.01;
  read(lifted);
  lifted.y = .015;
  const fired = read(lifted);
  assert.ok(fired.angle > .12 && fired.push > .13);
  assert.equal(read(lifted), undefined);
  for (let i = 0; i < 10; i++) read(hand('right'));
  for (let i = 1; i <= 10; i++) read(hand('right', i * .015));
  assert.ok(p.armed);
  p.reset();
  for (let i = 0; i < 30; i++) assert.equal(read(hand('right', .15)), undefined);
  assert.equal(gesture('left', .91, 90, .35).push, .24);
});

test('a wide bank gesture does not confuse lateral travel with a pullback', () => {
  const input = new Push();
  let shot;
  for (let i = 0; i < 125; i++) {
    const t = Math.max(0, Math.min(1, (i - 15) / 80));
    shot = input.read(1 / 90, [hand('left', .15 * t, .24 * t)], target, 1);
    if (shot) {
      assert.equal(t, 1);
      break;
    }
  }
  assert.ok(shot.push > .20 && shot.angle > .44);
});

test('a continuous push from feet or back works on the first pass without a pause', () => {
  for (const scale of [.566, 1]) for (const back of [0, .08]) {
    const p = new Push();
    let shot;
    for (let i = 0; i < 32 && !shot; i++) {
      const progress = Math.min(1, i / 10);
      const palm = { x: -.024 * progress, y: target.y + .08, z: target.z + back - .16 * progress };
      shot = p.read(1 / 90, [{ id: 'left', hand: true, active: false, shape: { palm } }], target, scale);
      if (i === 1) assert.ok(p.preview?.push > 0);
    }
    assert.ok(shot.angle < 0 && Math.abs(shot.push - .16) < .002);
  }
});

test('a fingertip alone pushes even if the other hand rests on the ice', () => {
  const game = createMatch({ ...target, scale: 1 }, '');
  const { state } = game;
  const hands = [hand('left'), { ...hand('right', 0, .23), hand: true }];
  while (state.phase === 'walk') game.update(1 / 72, hands);
  for (let i = 0; i < 60; i++) game.update(1 / 72, hands);
  assert.equal(state.phase, 'ready');
  assert.equal(state.preview, null);
  for (let i = 0; i < 30 && state.phase === 'ready'; i++) {
    const k = Math.min(1, i / 12);
    game.update(1 / 72, hands, [{ id: 'right', x: .024 * k, y: target.y + .06, d: target.z + .085 - .16 * k }]);
    if (i === 5) assert.ok(state.active.s > .025 && state.active.x > 0);
  }
  assert.equal(state.phase, 'slide');
  assert.equal(state.board.length, 1);
  assert.ok(state.board[0].vx > 0);
});

test('touching, swiping across or approaching from the fish cannot fire a shot', () => {
  const p = new Push();
  for (const point of [
    t => hand('right', 0, .25 - .5 * t),
    t => hand('right', .23 - .21 * t),
    t => ({ ...hand('right'), y: target.y + .24 - .2 * t }),
  ]) {
    p.reset();
    for (let i = 0; i < 100; i++) {
      assert.equal(p.read(1 / 90, [point(Math.min(1, i / 60))], target, 1), undefined);
    }
    assert.equal(p.preview, null);
  }
});

test('red dives and fires within 0.7 s without a player cue or a hand-controlled turn', () => {
  const phases = [];
  const game = createMatch({ ...target, scale: 1 }, '', (phase, s) => {
    if (s.turn === 'red') phases.push(phase);
  }, () => .5);
  const s = game.state;
  for (let i = 0; i < 450 && s.turn === 'blue'; i++) {
    game.update(1 / 72, [hand('left', Math.min(.16, s.time * .38))]);
  }
  assert.equal(s.phase, 'dive');
  assert.equal(s.board.length, 1);
  const baseline = structuredClone(s.board);
  const choice = plan(baseline, s.start, s.ice, s.round, 1, () => .5)(100);
  const expected = launch(bird(3, 'red'), delivery(baseline, s.start, choice.angle, choice.push, 1));
  for (let i = 0; i < 50 && s.phase !== 'slide'; i++) {
    game.update(1 / 72, [hand('left', i * .011, -.008 * i)]);
    assert.equal(s.armed, false);
    assert.equal(s.preview, null);
  }
  assert.deepEqual(phases, ['dive', 'slide']);
  assert.deepEqual(s.board, [...baseline, expected]);
});
