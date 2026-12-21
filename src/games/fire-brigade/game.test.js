import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '@iwsdk/core';
import { flight, obstacles } from './flight.js';
import { handle } from './grip.js';
import { sites } from './fire.js';
import { turn } from './models.js';
import game from './game.js';

const vec = (...a) => new Vector3(...a);
const dt = 1 / 72,
  glassZ = -0.018;

test('emissions keep their launch vector after a sweep and fall after release', () => {
  const water = flight(obstacles(0.55, 0.33), 1, () => assert.fail('unexpected impact'));
  const mouth = vec(0, 0, 0.16),
    forward = vec(0, 0, -1);
  water.advance(dt, true, mouth, forward);
  const first = water.at(0),
    speed = first.v.z;
  water.advance(dt, true, vec(0.05, 0.05, 0.14), vec(0.5, 0, -1).normalize());
  assert.ok(water.at(0).v.x > 1);
  assert.equal(first.p.x, 0);
  assert.equal(first.v.z, speed);
  assert.ok(first.p.y < 0);
  const count = water.serial;
  for (let i = 0; i < 15; i++) water.advance(dt, false, mouth, forward);
  assert.equal(water.serial, count + 1);
  assert.ok(Math.abs(first.p.y + 4.905 * (16 * dt) ** 2) < 1e-6);
  for (let i = 0; i < 60; i++) water.advance(dt, false, mouth, forward);
  assert.ok(!water.pool.some((s) => s.active));
});

test('nearest solid and aperture block water, including thin, rotated shutters', () => {
  const world = obstacles(0.54, 0.33);
  const fire = world.box('fire', 0, 0, -0.85, 0.21, 0.21, 0.09);
  const shutter = world.box('wood', 0, 0, -0.7, 0.22, 0.2, 0.006, null, turn(0, 0.44));
  const v = vec(0, 0, -8);
  let hit = world.cast(vec(0, 0, 0.1), vec(0, 0, -1), v);
  assert.equal(hit.target, shutter);
  assert.ok(hit.n.z > 0.8 && hit.n.x > 0.3);
  assert.ok(Math.abs(hit.p.z + 0.697) < 0.001);
  shutter.enabled = false;
  hit = world.cast(vec(0, 0, 0.1), vec(0, 0, -1), v);
  assert.equal(hit.target, fire);
  assert.equal(world.cast(vec(0.6, 0, 0.1), vec(0.6, 0, -0.1), v).target.material, 'rim');
  assert.equal(world.cast(vec(0, 0.4, 0.1), vec(0, 0.4, -0.1), v).p.z, 0);
});

test('either hand can latch without holding a gesture, dock, lose tracking and recover', () => {
  for (const id of ['left', 'right']) {
    const dock = vec(-0.21, -0.07, 0.39),
      h = handle(null, new Group(), dock, glassZ);
    const hand = { id, x: dock.x, y: dock.y, z: dock.z + glassZ, dir: vec(0, 0, -1) };
    for (let i = 0; i < 15; i++) h.update(dt, [{ ...hand }]);
    assert.equal(h.owner, id);
    hand.x = 0;
    for (let i = 0; i < 30; i++) assert.ok(h.update(dt, [hand]));
    assert.ok(!h.update(dt, []));
    assert.ok(h.update(dt, [hand]));
    hand.x = dock.x;
    assert.ok(!h.update(dt, [hand]));
    assert.equal(h.owner, null);
    for (let i = 0; i < 30; i++) assert.ok(!h.update(dt, [hand]));
    h.update(dt, []);
    hand.active = true;
    assert.ok(h.update(dt, [hand]));
    hand.dir.x = NaN;
    for (let i = 0; i < 40; i++) assert.ok(!h.update(dt, [hand]));
    assert.equal(h.owner, null);
    h.dispose();
  }
});

function play(PW = 1.1, PH = 0.66) {
  const group = new Group();
  const runtime = game.create({
    PW,
    PH,
    group,
    room: {
      glassZ,
      setPortal(open) {
        assert.equal(open, false);
      },
    },
  });
  const { state } = runtime;
  let time = 0;
  const h = { id: 'left', ...state.dock, active: true, dir: vec(0, 0, -1) };
  const hands = [h];
  function frames(n) {
    for (let i = 0; i < n; i++) runtime.update(dt, (time += dt), [], hands);
  }
  frames(1);
  Object.assign(h, { x: 0, y: -0.05, z: 0.392 + glassZ, active: false });
  function aim(x, y, z) {
    const v = h.dir
      .set(x, y, z)
      .multiplyScalar(state.scale)
      .sub(vec(h.x, h.y, h.z - glassZ));
    v.y += 4.905 * ((v.length() - 0.206) / 7.65) ** 2;
    v.normalize();
  }
  return { runtime, state, frames, h, aim, group };
}

test('scaled wall, one-handed pickup, progressive fire, wet masonry, next incident and cleanup', () => {
  for (const dims of [
    [0.6, 0.4],
    [1.1, 0.66],
    [2.8, 1.8],
  ]) {
    const { runtime, state, group, frames, aim } = play(...dims);
    assert.equal(state.incident, 'bakery');
    aim(...sites[0].slice(1, 4));
    frames(32);
    assert.ok(state.heat < 1 && state.heat > 0);
    frames(105);
    assert.equal(state.incident, null);
    let skin, wet;
    group.traverse((o) => {
      if (o.name === 'Ballistic water') skin = o;
      if (o.material?.uniforms?.damp) wet = o.material.uniforms.damp.value.image.data;
    });
    assert.ok(wet.some((v, i) => i % 4 === 0 && v > 0));
    const p = skin.geometry.attributes.position;
    const center = vec();
    for (let j = 0; j < 10; j++) center.add(vec().fromBufferAttribute(p, j));
    center.multiplyScalar(state.scale / 10);
    center.z += glassZ;
    assert.ok(center.distanceTo(state.mouth) < 0.0001);
    frames(244);
    assert.equal(state.incident, 'market');
    runtime.dispose();
    runtime.dispose();
  }
});

test('the street stays playable across successive fires and a two-window tank rescue', () => {
  const { state, frames, aim, runtime } = play();
  for (const [index, site] of sites.entries()) {
    if (index === 4) continue; // Both windows light together.
    assert.equal(state.incident, site[0]);
    aim(...site.slice(1, 4));
    if (index === 3) {
      // Let the tank knock out both windows without a direct spray.
      assert.equal(state.incident, 'right window');
      aim(0, 0.316, -0.849);
      frames(205);
      assert.ok(state.tank < 1);
    } else frames(153);
    assert.equal(state.incident, null, `${site[0]} blocked by ${state.contact}`);
    for (let i = 0; i < 300 && !state.incident; i++) frames(1);
  }
  runtime.dispose();
});

test('wheel keeps momentum, reverses under opposite torque and the pail drains', () => {
  const { runtime, state, frames, aim } = play();
  aim(-0.443, -0.207, -0.437);
  frames(64);
  assert.ok(state.wheel < -0.4);
  aim(0, 0.386, -0.5);
  frames(24);
  assert.ok(state.wheel < -0.2);
  aim(-0.655, -0.212, -0.44);
  frames(120);
  assert.ok(state.wheel > 0.5);
  aim(0.359, -0.102, -0.44);
  frames(39);
  assert.ok(state.pail > 0.12);
  aim(0.359, -0.2, -0.44);
  frames(46);
  aim(0.1, 0.16, -0.56);
  frames(145);
  assert.equal(state.pail, 0);
  runtime.dispose();
});

test('a sustained spray changes the light once and does not switch it back', () => {
  const { runtime, state, frames, aim } = play();
  assert.equal(state.day, 0);
  aim(0.675, 0.328, -0.948);
  frames(560);
  assert.ok(state.day > 0.96);
  aim(0.05, 0.11, -0.45);
  frames(84);
  aim(0.675, 0.328, -0.948);
  frames(399);
  assert.ok(state.day < 0.05);
  runtime.dispose();
});

test('spraying toward the player stops flow, and the nozzle stays in front of the glass', () => {
  const { runtime, state, frames, aim, h } = play();
  aim(0, -0.04, -0.88);
  h.z = 0.05;
  frames(35);
  assert.ok(state.spraying);
  assert.ok(state.mouth.z > glassZ);
  h.dir.set(0, 0, 1);
  frames(1);
  assert.equal(state.spraying, false);
  frames(60);
  assert.equal(state.contact, null);
  runtime.dispose();
});
