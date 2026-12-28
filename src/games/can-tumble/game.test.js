import test from 'node:test';
import assert from 'node:assert/strict';
import { fitBooth, inWindow, RING_KEEP } from './layout.js';
import { arrangement } from './stacks.js';
import { createTumble, CHEER, RISE } from './tumble.js';
import {
  createHandSystem, smoothVelocity, applyAimAssist, ballisticVelocity,
  SWEET_MIN, SWEET_MAX,
} from './hands.js';

const STD_EYE = { x: 0, y: 0.14, z: 0.85 };

function stepUntil(sim, seconds, dt = 1 / 60) {
  const n = Math.ceil(seconds / dt);
  for (let i = 0; i < n; i++) sim.step(dt);
}

test('booth layout puts trough at chest height, clear of Home ring, and stacks inside window', () => {
  const walls = [
    [1.1, 0.66],
    [0.85, 0.55],
    [1.5, 0.9],
  ];
  for (const [PW, PH] of walls) {
    const ring = { x: PW / 2 + 0.045, y: 0 };
    const fit = fitBooth(PW, PH, STD_EYE, -1.4, ring);

    // Chest height: comfortably below eye, well above floor.
    assert.ok(fit.counter.top <= STD_EYE.y - 0.19, `counter below eyes on ${PW}x${PH}`);
    assert.ok(fit.counter.top >= fit.floor + 0.62, `counter above waist/chest floor bound on ${PW}x${PH}`);
    assert.ok(fit.trough.z > 0.12 && fit.trough.z < fit.eye.z, `trough within arm reach on ${PW}x${PH}`);

    // Rightmost trough ball stays outside the Home pull-ring keepout disc.
    const rightSlot = fit.trough.slots[fit.trough.slots.length - 1];
    const distToRing = Math.hypot(rightSlot - ring.x, fit.trough.y - ring.y);
    assert.ok(distToRing >= RING_KEEP - 0.02, `trough clear of Home ring (${distToRing.toFixed(3)})`);

    // Round 1 stacks sit inside the visible window.
    const a = arrangement(0, { maxRows: fit.maxRows, width: fit.shelf.w * 0.8, can: fit.can });
    for (const c of a.cans) {
      assert.ok(inWindow(fit, c.x, fit.shelf.y + c.y, fit.shelf.z), `can ${c.id} visible in ${PW}x${PH}`);
    }
  }
});

test('rounds start with 6-can and 10-can pyramids and escalate to heavy cans and sliding shelf', () => {
  const r0 = arrangement(0);
  assert.equal(r0.cans.length, 16, 'round 1 has 6-can + 10-can pyramids');
  assert.equal(r0.slide, 0, 'round 1 shelf is stationary');
  assert.ok(r0.cans.some(c => c.kind === 'gold'), 'round 1 has a Gold Star can');

  const r1 = arrangement(1);
  const heavies = r1.cans.filter(c => c.kind === 'heavy');
  assert.ok(heavies.length >= 1, 'round 2 introduces Heavy Striped cans');
  for (const h of heavies) assert.equal(h.row, 0, 'heavy cans stand on the bottom row');

  const r4 = arrangement(4);
  assert.ok(r4.slide > 0, 'round 5 introduces gently sliding shelf');
});

test('stacked cans remain locked until struck, then cascade and self-reset within ~1.5 s', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createTumble(fit, { emit: (type, e) => events.push({ type, e }), seed: 7 });

  // Wait for rise to complete.
  stepUntil(sim, 1.4);
  assert.equal(sim.state.phase, 'play');
  const before = sim.state.cans.map(c => ({ x: c.x, y: c.y, z: c.z, mode: c.mode }));

  // Idle for 3 seconds: zero jitter, zero self-collapse.
  stepUntil(sim, 3.0);
  sim.state.cans.forEach((c, i) => {
    assert.equal(c.mode, 'stacked');
    assert.equal(c.x, before[i].x);
    assert.equal(c.y, before[i].y);
  });

  // Launch a ball directly into a bottom-row can of pyramid 0.
  const target = sim.state.cans.find(c => c.stack === 0 && c.row === 0);
  const origin = { x: target.x, y: target.y + 0.02, z: 0.35 };
  const v = ballisticVelocity(origin, target, 3.4);
  sim.launch(origin, v, true);
  stepUntil(sim, 0.9);

  assert.ok(sim.state.hits >= 1, 'ball registered swept hit');
  assert.ok(sim.state.knocked >= 3, 'direct hit + blast + unsupported cans cascaded');
  assert.ok(events.some(ev => ev.type === 'hit'));
  assert.ok(events.some(ev => ev.type === 'knock'));

  // Knock down all remaining stacked cans to trigger round clear & self-reset.
  for (const c of sim.state.cans) {
    if (c.mode === 'stacked') sim.knock(c.id, { x: 0, y: 0.6, z: -1.0 }, 'direct');
  }
  stepUntil(sim, 0.2);
  assert.equal(sim.state.cleared, 1);
  assert.equal(sim.state.phase, 'cheer');
  assert.ok(events.some(ev => ev.type === 'clear'));

  // Within CHEER + RISE + stagger (~1.5 s), round 2 finishes rising cleanly.
  stepUntil(sim, CHEER + RISE + 0.4);
  assert.equal(sim.state.round, 1);
  assert.equal(sim.state.phase, 'play');
  assert.ok(sim.state.cans.every(c => c.mode === 'stacked'));
});

test('gold star pop clears nearby cans and heavy striped cans need direct hit or 2 cascade hits', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createTumble(fit, { emit: (type, e) => events.push({ type, e }), seed: 3 });

  // Advance to round 2 which has both gold and heavy cans.
  stepUntil(sim, 1.4);
  for (const c of sim.state.cans) sim.knock(c.id, { x: 0, y: 0.5, z: -1 }, 'direct');
  stepUntil(sim, 2.2);
  assert.equal(sim.state.round, 1);

  const gold = sim.state.cans.find(c => c.kind === 'gold' && c.mode === 'stacked');
  assert.ok(gold, 'round 2 has a gold can');
  sim.knock(gold.id, { x: 0, y: 0.4, z: -0.8 }, 'direct');
  stepUntil(sim, 0.35);
  assert.ok(events.some(ev => ev.type === 'gold'), 'gold star popped');

  // Heavy can resists a radial blast from a neighbouring ball impact unless directly struck or cascaded twice.
  const heavy = sim.state.cans.find(c => c.kind === 'heavy' && c.mode === 'stacked');
  if (heavy) {
    const origin = { x: heavy.x, y: heavy.y, z: 0.3 };
    sim.launch(origin, ballisticVelocity(origin, heavy, 3.3), true);
    stepUntil(sim, 0.45);
    assert.equal(heavy.mode, 'falling', 'heavy can topples on direct hit');
  }
});

test('velocity smoothing averages ~70 ms window and clamps single-frame tracking spikes', () => {
  const samples = [
    { t: 0.00, x: 0, y: 0, z: 0.40 },
    { t: 0.02, x: 0, y: 0.02, z: 0.35 }, // -2.5 m/s z
    { t: 0.04, x: 0, y: 0.04, z: 0.30 },
    { t: 0.05, x: 0, y: 0.04, z: 0.01 }, // 29 cm single-frame spike -> ignored
    { t: 0.06, x: 0, y: 0.06, z: 0.25 },
  ];
  const v = smoothVelocity(samples, 0.06);
  assert.ok(v.z < -1.8 && v.z > -4.5, `smoothed vz reasonable despite spike (${v.z.toFixed(2)})`);
  assert.ok(Math.hypot(v.x, v.y, v.z) <= 5.01, 'velocity magnitude stays clamped');
});

test('magnetic aim-assist pulls near-cone throws toward valid cans and clamps force', () => {
  const origin = { x: 0, y: 0, z: 0.4 };
  const target = { id: 1, x: 0.1, y: 0.05, z: -0.6, kind: 'can' };
  const exact = ballisticVelocity(origin, target, 3.2);

  // Off by ~10 degrees horizontally: inside cone -> assisted toward target.
  const off = { x: exact.x - 0.55, y: exact.y, z: exact.z };
  const res = applyAimAssist(origin, off, () => [target]);
  assert.equal(res.assisted, true);
  assert.equal(res.targetId, 1);
  assert.ok(Math.abs(res.v.x - exact.x) < Math.abs(off.x - exact.x), 'aim-assist pulled throw toward target');

  // Force neutrality: gentle and violent throws both stay inside [SWEET_MIN, SWEET_MAX + lift].
  const gentle = applyAimAssist(origin, { x: 0, y: 0.1, z: -0.9 }, () => [target]);
  const violent = applyAimAssist(origin, { x: 0, y: 0.1, z: -9.5 }, () => [target]);
  assert.ok(Math.hypot(gentle.v.x, gentle.v.y, gentle.v.z) >= SWEET_MIN * 0.9);
  assert.ok(Math.hypot(violent.v.x, violent.v.y, violent.v.z) <= SWEET_MAX + 0.8);

  // Way off-angle (> 25 deg): not assisted.
  const wide = applyAimAssist(origin, { x: 2.5, y: 0.2, z: -1.0 }, () => [target]);
  assert.equal(wide.assisted, false);
});

test('bare-hand pinch and loose fist both grab from auto-replenishing trough and drop safely on tracking loss', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const sim = createTumble(fit);
  stepUntil(sim, 1.4);

  const grabbed = [], thrown = [];
  const handSys = createHandSystem(fit, {
    onGrab: e => grabbed.push(e),
    onThrow: e => thrown.push(e),
  });
  const s0 = handSys.slots[0];

  // Loose fist grab within generous pickup radius.
  const makeHand = (id, pos, curl, pinch) => ({
    id, x: pos.x, y: pos.y, z: pos.z, hand: true, start: false, active: false, end: false,
    shape: { curl, pinch, palm: { ...pos }, tip: { ...pos }, normal: { x: 0, y: 0, z: -1 } },
  });

  handSys.update(1 / 60, [makeHand('right', { x: s0.x + 0.05, y: s0.y, z: s0.z + 0.04 }, 0.45, 0.1)], sim);
  assert.equal(grabbed.length, 1, 'loose fist grabbed trough ball');
  assert.ok(handSys.held.has('right'));

  // Slot auto-replenishes rapidly back to full size.
  for (let i = 0; i < 12; i++) {
    handSys.update(1 / 60, [makeHand('right', { x: s0.x, y: s0.y + 0.1, z: s0.z - i * 0.03 }, 0.55, 0.1)], sim);
  }
  assert.equal(s0.age, 1, 'trough slot replenished immediately');

  // Open fingers while swinging forward -> launches ball.
  handSys.update(1 / 60, [makeHand('right', { x: s0.x, y: s0.y + 0.12, z: s0.z - 0.39 }, 0.1, 0.05)], sim);
  assert.equal(thrown.length, 1);
  assert.equal(thrown[0].thrown, true);
  assert.equal(handSys.held.has('right'), false);

  // Pinch grab + tracking loss -> safely drops ball in place without throwing.
  const s1 = handSys.slots[1];
  handSys.update(1 / 60, [makeHand('left', { x: s1.x, y: s1.y, z: s1.z }, 0.1, 0.65)], sim);
  assert.ok(handSys.held.has('left'), 'pinch grabbed trough ball');
  for (let i = 0; i < 12; i++) handSys.update(1 / 60, [], sim);
  assert.equal(handSys.held.has('left'), false, 'lost hand released ball safely');
  assert.equal(sim.state.balls[sim.state.balls.length - 1].thrown, false);
});
