import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { makeRally } from './rally.js';
import { GLAZE, CLAY, FAULT, TWIN, strike, hitIdol, tickStage, WALL } from './stages.js';
import { BLOCK, FIRE, MEGA, assist, palm, swept, BUBBLE } from './physics.js';

function game() {
  const log = [];
  const g = makeRally(1.1, .66, -.018, {
    sound: (name, pitch) => log.push([name, pitch]), burst() {}, ripple() {},
  });
  g.state.stage.age = 1;
  return { ...g, s: g.state.stage, log };
}
const hand = (x, z, id = 'left') => ({
  id, hand: true, shape: { curl: 0, palm: { x, y: 0, z: z - .018 }, normal: { x: 0, y: 0, z: -1 } },
});

test('Tile Smash weights reflection and steering 55/45, normalizing shot speed', () => {
  const shot = assist(new Vector3(), new Vector3(1, 0, -1), new Vector3(-5, 0, -5));
  assert.ok(Math.abs(shot.x / -shot.z - .1) < 1e-6);
  assert.ok(Math.abs(shot.length() - 1) < 1e-6);
});

test('Tile Smash crossing chimes once, dips 22%, holds upright height and clears the head', () => {
  const g = game(), b = g.launch(0, 0, -.38, 1);
  g.update(1 / 90, []);
  g.state.head.y -= .1;
  for (let i = 0; i < 135 && b.p.z < 1.2; i++) {
    g.update(1 / 90, []);
    assert.ok(b.p.distanceTo(g.state.head) >= BUBBLE + b.r - 1e-6);
    if (b.p.z > .23) {
      assert.ok(b.p.y >= .24 - .38 && b.p.y <= .24 - .15);
      assert.ok(Math.abs(b.v.z / b.speed - .78) < .001);
    }
  }
  assert.equal(g.log.filter(([name]) => name === 'cross').length, 1);
  assert.ok(b.p.z >= 1.2);
});

test('Tile Smash tests relative sweeps even with both endpoints outside', () => {
  const h = palm();
  h.open = true;
  h.p.set(.4, 0, .2);
  h.last.set(-.4, 0, .2);
  assert.ok(swept(new Vector3(0, 0, 0), new Vector3(0, 0, .4), h, .16));
  h.open = false;
  assert.ok(!swept(new Vector3(), new Vector3(0, 0, .4), h, .16));
});

test('Tile Smash steady block, forward smash and no controller or fist returns', () => {
  for (const mode of [BLOCK, FIRE]) {
    const g = game(), b = g.launch(-.2, 0, .05, -1);
    g.update(1 / 72, [hand(-.2, .30)]);
    g.update(1 / 72, [hand(-.2, mode === BLOCK ? .30 : .28)]);
    assert.ok(b.v.z < 0);
    assert.equal(b.mode, mode);
  }
  const g = game(), b = g.launch(-.2, 0, .05, -1);
  const closed = hand(-.2, .1);
  closed.shape.curl = .98;
  g.update(1 / 72, [closed, { ...hand(-.2, .1, 'right'), hand: false }]);
  assert.ok(b.v.z > 0);
});

test('Tile Smash clap holds through resonance and a shove fires wide, lost hands release safely', () => {
  for (const lost of [false, true]) {
    const g = game(), b = g.launch(-.2, 0, .15, -1);
    const pair = [hand(-.3, .19), hand(-.1, .19, 'right')];
    g.update(.25, pair);
    assert.ok(b.charge > 0 && b.v.z > 0);
    if (!lost) for (const h of pair) h.shape.palm.z -= .04;
    g.update(.1, lost ? [] : pair);
    assert.equal(b.mode, lost ? BLOCK : MEGA);
    assert.ok(b.v.z < 0 && !b.charge);
    if (!lost) assert.ok(b.r > .12);
  }
});

test('Tile Smash punch-through distinguishes glazed tile and clay on either face', () => {
  for (const type of [GLAZE, CLAY]) for (const mode of [BLOCK, FIRE, MEGA]) {
    const g = game(), t = g.s.tiles.find(t => t.type === type);
    const b = g.launch(t.x, t.y, t.z + .14, -1);
    b.v.set(0, 0, -3);
    b.mode = mode;
    g.update(.025, []);
    assert.equal(t.hp, type === CLAY && mode !== MEGA ? 1 : 0);
    assert.equal(b.v.z < 0, mode === MEGA || mode === FIRE && type !== CLAY);
    if (t.hp) {
      b.behind = true;
      b.p.set(t.x, t.y, WALL - .15);
      b.v.set(0, 0, 3);
      g.update(.03, []);
      assert.equal(t.hp, 0);
      assert.ok(b.v.z < 0);
    }
  }
});

test('Tile Smash fault cascade staggers hits by 45 ms without duplicate triggers', () => {
  const g = game(), chain = g.s.tiles.filter(t => t.type === FAULT && t.link === 1);
  strike(g.s, chain[1], false, g.fx);
  strike(g.s, chain[2], true, g.fx);
  for (let n = 1; n <= 3; n++) {
    tickStage(g.s, .044, g.fx);
    assert.equal(chain.filter(t => !t.hp).length, n);
    tickStage(g.s, .001, g.fx);
  }
  assert.deepEqual(g.log.map(e => e[1]), [0, 1, 2, 3]);
});

test('Tile Smash twin split adds two and respects the five-ball cap', () => {
  const g = game(), twins = g.s.tiles.filter(t => t.type === TWIN);
  g.launch(0, 0, 0, 1);
  strike(g.s, twins[0], false, g.fx);
  assert.equal(g.state.balls.filter(b => b.active).length, 3);
  g.launch(0, 0, 0, 1);
  strike(g.s, twins[1], false, g.fx);
  assert.equal(g.state.balls.filter(b => b.active).length, 5);
  assert.equal(g.launch(0, 0, 0, 1), null);
});

test('Tile Smash dodges twice into fresh cover then clears the wall and loops all four stages', () => {
  const g = game(), s = g.s;
  for (let stage = 0; stage < 4; stage++) {
    assert.equal(s.kind, stage);
    for (let hit = 0; hit < 2; hit++) {
      const old = s.idol.x;
      hitIdol(s, g.fx);
      tickStage(s, .7, g.fx);
      assert.ok(Math.abs(s.idol.x - old) > .9 * s.size);
      assert.ok(s.tiles.some(t => t.hp && Math.abs(t.x - s.idol.x) < .01 && Math.abs(t.y - s.idol.y) < .01));
    }
    hitIdol(s, g.fx);
    assert.ok(s.tiles.every(t => !t.hp));
    tickStage(s, 1.59, g.fx);
    assert.equal(s.kind, stage);
    tickStage(s, .011, g.fx);
    assert.equal(s.kind, (stage + 1) % 4);
    assert.ok(s.remaining && s.idol.hits === 0);
  }
});

test('Tile Smash last miss re-serves after .8 s preserving damage, stage and best', () => {
  const g = game(), s = g.s;
  const t = s.tiles.find(t => t.type === GLAZE);
  strike(s, t, false, g.fx);
  g.update(.01, []);
  assert.equal(s.combo, 1);
  g.state.balls[0].p.z = 1.21;
  g.update(.17, []);
  assert.equal(s.combo, 0);
  g.update(.76, []);
  assert.ok(!g.state.balls.some(b => b.active));
  g.update(.05, []);
  assert.ok(g.state.balls.some(b => b.active && b.p.z < 0));
  assert.ok(t.hp === 0 && s.best === 1 && s.number === 1);
});

test('Tile Smash swept volleys can breach the four layouts without clearing every tile', () => {
  const g = game(), hands = [hand(-.23, .22), hand(.23, .22, 'right')];
  let breachedEarly = false;
  for (let i = 0; i < 72 * 240 && g.s.number < 5; i++) {
    const time = i / 72;
    for (const h of hands) {
      h.shape.normal.x = .5 * Math.sin(time * 1.8);
      h.shape.normal.y = .38 * Math.sin(time * 2.7);
      h.shape.palm.z = .21 + .08 * Math.sin(time * 12);
    }
    const before = g.s.remaining;
    g.update(1 / 72, hands);
    if (g.s.celebration && before > 1) breachedEarly = true;
    for (const b of g.state.balls) {
      if (b.active) assert.ok(b.p.distanceTo(g.state.head) >= BUBBLE + b.r - 1e-6);
    }
  }
  assert.equal(g.s.number, 5);
  assert.ok(breachedEarly);
  assert.ok(g.log.some(([event]) => event === 'gong'));
});
