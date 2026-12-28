import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BALL_R,
  LANE_HALF_W,
  Z_RAMP_START,
  Z_RAMP_END,
  BOARD_HALF_W,
  BOARD_LEN,
  RACK_SIZE,
  RINGS,
  laneSurface,
  layout,
} from '../src/games/skee-roll/layout.js';
import {
  createGameState,
  grabFromRack,
  releaseBall,
  stepGameState,
  tuneReleaseVelocity,
} from '../src/games/skee-roll/physics.js';
import { createHandController, PICKUP_RADIUS } from '../src/games/skee-roll/hands.js';

function simulateRoll(state, vx, vy, vz, maxSeconds = 4.5, xStart = 0) {
  const ball = grabFromRack(state, 1, 'right');
  assert.ok(ball, 'expected a ready ball in rack slot 1');
  ball.x = xStart;
  const released = releaseBall(state, ball, vx, vy, vz);
  assert.equal(released, true, 'roll should release onto alley');
  const dt = 1 / 60;
  for (let t = 0; t < maxSeconds; t += dt) {
    stepGameState(state, dt);
    if (ball.mode === 'off') break;
  }
  return ball;
}

test('layout fits standing ergonomics, smooth ramp, and non-overlapping scoring rings', () => {
  const fit = layout(1.3, 0.88, { x: 0, y: 0.22, z: 0.85 }, 0, -1.35);
  assert.ok(fit.scale > 0.7 && fit.scale <= 1.05);
  // Deck sits waist-to-chest (~0.48 m below standing eyes), with headroom for target board + marquee
  assert.ok(fit.top >= 0.52, `expected headroom >= 0.52, got ${fit.top}`);
  assert.ok(fit.front >= 0.22 && fit.front <= 0.65);

  // Continuous lane surface at ramp transition and upward launch slope at ramp lip
  const before = laneSurface(Z_RAMP_START + 1e-4);
  const after = laneSurface(Z_RAMP_START - 1e-4);
  assert.ok(Math.abs(before.y - after.y) < 1e-3, 'ramp height continuous at transition');
  assert.ok(Math.abs(before.slope - after.slope) < 0.01, 'ramp slope continuous at transition');
  const lip = laneSurface(Z_RAMP_END);
  assert.ok(lip.slope > 0.85, `expected strong upward launch slope at lip, got ${lip.slope}`);

  // All 6 rings exist (10, 20, 30, 50, 100L, 100R), fit on board, larger than ball, non-overlapping
  assert.deepEqual(
    RINGS.map((r) => r.points),
    [10, 20, 30, 50, 100, 100],
  );
  for (let i = 0; i < RINGS.length; i++) {
    const a = RINGS[i];
    assert.ok(a.holeR > BALL_R * 1.25, `${a.id} opening must be generously wider than ball`);
    assert.ok(Math.abs(a.x) + a.holeR <= BOARD_HALF_W + 1e-6, `${a.id} fits inside board width`);
    assert.ok(a.s - a.holeR >= 0 && a.s + a.holeR <= BOARD_LEN, `${a.id} fits inside board length`);
    for (let j = i + 1; j < RINGS.length; j++) {
      const b = RINGS[j];
      const d = Math.hypot(a.x - b.x, a.s - b.s);
      assert.ok(d > a.holeR + b.holeR, `${a.id} and ${b.id} openings must not overlap`);
    }
  }
});

test('ergonomic launch curve maps gentle rolls to 20-30, brisk to 50, and angled rolls to 100', () => {
  const scoredTiers = new Set();

  // Gentle natural underhand roll -> 20 or 30
  const eventsGentle = [];
  const sGentle = createGameState(0.38, (t, p) => eventsGentle.push({ t, p }), () => 0.99);
  simulateRoll(sGentle, 0, 0.1, -1.25);
  const gentleScore = eventsGentle.find((e) => e.t === 'score');
  assert.ok(gentleScore, 'gentle roll should land in a scoring ring');
  assert.ok(
    gentleScore.p.basePoints === 20 || gentleScore.p.basePoints === 30,
    `expected gentle roll to hit 20 or 30, got ${gentleScore.p.basePoints}`,
  );
  scoredTiers.add(gentleScore.p.basePoints);

  // Sweep brisk straight rolls to verify 50 is cleanly reachable
  let hit50 = false;
  for (const vz of [-1.75, -1.9, -2.05, -2.2, -2.35]) {
    const events = [];
    const st = createGameState(0.38, (t, p) => events.push({ t, p }), () => 0.99);
    simulateRoll(st, 0, 0.1, vz);
    const sc = events.find((e) => e.t === 'score');
    if (sc?.p.basePoints === 50) {
      hit50 = true;
      break;
    }
  }
  assert.ok(hit50, 'brisk straight roll should reach the 50 ring');

  // Deliberate angled roll -> reaches corner 100 cup (left and right)
  let hit100Left = false;
  let hit100Right = false;
  for (const vx of [-0.26, -0.31, -0.36, -0.41]) {
    for (const vz of [-2.05, -2.2, -2.35, -2.5]) {
      const events = [];
      const st = createGameState(0.38, (t, p) => events.push({ t, p }), () => 0.99);
      simulateRoll(st, vx, 0.1, vz, 4.5, -0.04);
      if (events.some((e) => e.t === 'score' && e.p.basePoints === 100)) hit100Left = true;
    }
  }
  for (const vx of [0.26, 0.31, 0.36, 0.41]) {
    for (const vz of [-2.05, -2.2, -2.35, -2.5]) {
      const events = [];
      const st = createGameState(0.38, (t, p) => events.push({ t, p }), () => 0.99);
      simulateRoll(st, vx, 0.1, vz, 4.5, 0.04);
      if (events.some((e) => e.t === 'score' && e.p.basePoints === 100)) hit100Right = true;
    }
  }
  assert.ok(hit100Left, 'deliberate left-angled roll should hit left 100 corner cup');
  assert.ok(hit100Right, 'deliberate right-angled roll should hit right 100 corner cup');
});

test('guardrail bank rebounds stay inside alley and short throws despawn cleanly within 2.5s', () => {
  const events = [];
  const state = createGameState(0.38, (t, p) => events.push({ t, p }), () => 0.99);

  // Crooked throw bounces off the side wooden guardrail cleanly
  const banked = grabFromRack(state, 0, 'left');
  releaseBall(state, banked, -0.75, 0, -1.35);
  let sawRail = false;
  for (let i = 0; i < 180; i++) {
    stepGameState(state, 1 / 60);
    if (events.some((e) => e.t === 'rail')) sawRail = true;
    if (banked.mode !== 'off') {
      assert.ok(Math.abs(banked.x) <= LANE_HALF_W, 'ball must never escape outside side guardrails');
    }
  }
  assert.ok(sawRail, 'angled roll should cleanly rebound off side guardrail');

  // Short throw that stalls on the lane enters gutter and despawns within <= 2.5s of entering gutter
  const shortState = createGameState(0.38, () => {}, () => 0.99);
  const shortBall = grabFromRack(shortState, 1, 'right');
  releaseBall(shortState, shortBall, 0, 0, -0.26);
  // Force slow roll that stalls before ramp lip
  shortBall.vz = -0.22;
  let gutterElapsed = 0;
  let despawned = false;
  for (let i = 0; i < 240; i++) {
    stepGameState(shortState, 1 / 60);
    if (shortBall.mode === 'gutter') gutterElapsed += 1 / 60;
    if (shortBall.mode === 'off') {
      despawned = true;
      break;
    }
  }
  assert.ok(despawned, 'short roll must despawn cleanly instead of getting stuck');
  assert.ok(gutterElapsed <= 2.5, `gutter despawn took ${gutterElapsed.toFixed(2)}s (> 2.5s)`);
});

test('9-ball rack counts down, completes with fanfare, relights immediately, and golden balls double points', () => {
  const events = [];
  let goldHits = 0;
  const state = createGameState(
    0.38,
    (t, p) => {
      events.push({ t, p });
      if (t === 'score' && p.gold) goldHits += 1;
    },
    () => 0.99, // forces deterministic guarantee of at least 1 golden ball in rack
  );

  assert.equal(state.ballsRemaining, RACK_SIZE);

  // Force first ball gold to directly verify 2x scoring math
  state.rack[1].gold = true;
  simulateRoll(state, 0, 0.1, -1.25);
  const firstScore = events.find((e) => e.t === 'score');
  assert.ok(firstScore, 'first golden roll should score');
  assert.equal(firstScore.p.gold, true);
  assert.equal(firstScore.p.points, firstScore.p.basePoints * 2, 'golden ball must award 2x points');
  assert.equal(state.ballsRemaining, RACK_SIZE - 1);

  // Finish the remaining 8 balls of the 9-ball rack
  for (let k = 0; k < RACK_SIZE - 1; k++) {
    // Wait briefly for rack slot refill
    stepGameState(state, 0.35);
    simulateRoll(state, 0, 0.1, -1.25);
  }

  assert.ok(events.some((e) => e.t === 'rackComplete'), 'completing 9 rolls must emit rackComplete');
  assert.equal(state.rackNumber, 2, 'rack number increments immediately for continuous loop');
  assert.equal(state.ballsRemaining, RACK_SIZE, 'all 9 bulbs immediately relight for next rack');
  assert.ok(state.rackCelebrate > 0, 'rack celebration timer activates for chasing marquee bulbs');
  assert.ok(goldHits >= 1, 'golden ball scored during rack');
});

test('bare-hand controller supports generous pinch & loose-close grab, immediate refill, and spike clamping', () => {
  const fit = layout(1.3, 0.88, { x: 0, y: 0.22, z: 0.85 }, 0, -1.35);
  const events = [];
  const state = createGameState(fit.front, (t, p) => events.push({ t, p }), () => 0.99);
  const ctrl = createHandController();

  const slot = state.rack[1];
  const worldSlotX = fit.x + slot.x * fit.scale;
  const worldSlotY = fit.y + slot.y * fit.scale;
  const worldSlotZ = fit.glass + slot.z * fit.scale;

  // Loose hand-close grab ~8 cm away from rack center (inside 11.5 cm generous pickup radius)
  assert.ok(PICKUP_RADIUS >= 0.1 && PICKUP_RADIUS <= 0.125);
  const hand = {
    id: 'right',
    hand: true,
    x: worldSlotX + 0.06,
    y: worldSlotY + 0.03,
    z: worldSlotZ + 0.04,
    start: false,
    active: false,
    end: false,
    shape: {
      curl: 0.52,
      pinch: 0.1,
      palm: { x: worldSlotX + 0.06, y: worldSlotY + 0.03, z: worldSlotZ + 0.04 },
      normal: { x: 0, y: 0, z: -1 },
      tip: { x: worldSlotX + 0.06, y: worldSlotY + 0.03, z: worldSlotZ + 0.04 },
    },
  };

  ctrl.update(state, fit, [hand], 1 / 60);
  const held = state.balls.find((b) => b.mode === 'held');
  assert.ok(held, 'loose hand close inside pickup radius should grab ball');
  assert.equal(state.rack[1].refill, 0, 'grabbing immediately starts rack refill animation');

  // Simulate smooth forward underhand swing with a single-frame Quest sideways tracking glitch
  const dt = 1 / 60;
  const grabX = worldSlotX + 0.06;
  for (let i = 1; i <= 5; i++) {
    const zPos = worldSlotZ - i * 0.025;
    // Inject a massive sideways teleport spike on frame 3 -> must be rejected!
    const glitchX = i === 3 ? grabX + 0.8 : grabX;
    hand.shape.palm = { x: glitchX, y: worldSlotY + 0.02, z: zPos };
    hand.shape.tip = hand.shape.palm;
    ctrl.update(state, fit, [hand], dt);
    stepGameState(state, dt);
  }

  // Open fingers to release
  hand.shape.curl = 0.08;
  hand.shape.pinch = 0.05;
  ctrl.update(state, fit, [hand], dt);

  assert.equal(held.mode, 'lane', 'opening hand should release ball onto the wooden lane');
  assert.ok(held.vz < -0.8, `ball should roll briskly forward, got vz=${held.vz}`);
  assert.ok(Math.abs(held.vx) < 0.35, `sideways spike should be rejected, got vx=${held.vx}`);

  // Confirm velocity curve clamps extreme force spikes (do not reward force)
  const clamped = tuneReleaseVelocity(0, 0, -15);
  assert.ok(Math.abs(clamped.vz) <= 2.9, 'extreme throw speed must clamp safely');
});
