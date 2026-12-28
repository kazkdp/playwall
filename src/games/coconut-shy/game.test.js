import test from 'node:test';
import assert from 'node:assert/strict';
import { fitBooth, inWindow, RING_KEEP, POST_COUNT, BALL_SLOTS } from './layout.js';
import { buildWave } from './waves.js';
import { createSim, sweepSphere, CLEAR_HOLD, DROP_DUR, RISE_DUR } from './sim.js';
import {
  createHandSystem, smoothVelocity, applyAimAssist, ballisticVelocity,
  SWEET_MIN, SWEET_MAX, PICKUP_R,
} from './hands.js';

const STD_EYE = { x: 0, y: 0.14, z: 0.85 };

function stepUntil(sim, seconds, dt = 1 / 60) {
  const n = Math.ceil(seconds / dt);
  for (let i = 0; i < n; i++) sim.step(dt);
}

test('booth layout places 5 trough balls at chest-to-waist height clear of Home ring and 5 coconuts in one visible depth lane', () => {
  const walls = [
    [1.1, 0.66],
    [0.85, 0.55],
    [1.5, 0.9],
  ];
  for (const [PW, PH] of walls) {
    const ring = { x: PW / 2 + 0.045, y: 0 };
    const fit = fitBooth(PW, PH, STD_EYE, -1.4, ring);

    assert.equal(fit.trough.slots.length, BALL_SLOTS);
    assert.equal(fit.lane.postXs.length, POST_COUNT);

    // Front ball bin: chest-to-waist height within arm reach.
    assert.ok(fit.counter.top <= STD_EYE.y - 0.21, `counter below eyes on ${PW}x${PH}`);
    assert.ok(fit.counter.top >= fit.floor + 0.62, `counter comfortably above floor on ${PW}x${PH}`);
    assert.ok(fit.trough.z > 0.12 && fit.trough.z < fit.eye.z, `trough within arm reach on ${PW}x${PH}`);

    // Rightmost trough ball stays clear of Home pull-ring keepout disc.
    const rightSlot = fit.trough.slots[fit.trough.slots.length - 1];
    const distToRing = Math.hypot(rightSlot - ring.x, fit.trough.y - ring.y);
    assert.ok(distToRing >= RING_KEEP - 0.02, `trough clear of Home ring (${distToRing.toFixed(3)})`);

    // All 5 coconuts sit inside the visible window at chest-to-eye height in one depth lane.
    for (let i = 0; i < POST_COUNT; i++) {
      assert.ok(inWindow(fit, fit.lane.postXs[i], fit.lane.y, fit.lane.z), `post ${i} visible on ${PW}x${PH}`);
    }
  }
});

test('waves progress from classic Wave 1 to helmets, golden crowns, staggered heights, bobbing posts, and rack sway', () => {
  const w1 = buildWave(0);
  assert.equal(w1.wave, 1);
  assert.equal(w1.posts.length, POST_COUNT);
  assert.equal(w1.rackSwayAmp, 0);
  assert.ok(w1.posts.every(p => p.kind === 'normal' && !p.helmet && p.yOff === 0 && p.bobAmp === 0));

  const w2 = buildWave(1);
  assert.equal(w2.wave, 2);
  assert.ok(w2.posts.some(p => p.helmet), 'Wave 2 introduces Helmet Coconut');
  assert.ok(w2.posts.some(p => p.kind === 'gold'), 'Wave 2 introduces Golden Crown Coconut');
  assert.ok(w2.posts.some(p => p.yOff !== 0), 'Wave 2 introduces staggered post heights');

  const w3 = buildWave(2);
  assert.ok(w3.posts.some(p => p.bobAmp > 0), 'Wave 3 introduces gently bobbing post');

  const w5 = buildWave(4);
  assert.ok(w5.rackSwayAmp > 0, 'Wave 5 introduces slow horizontal swaying rack');
});

test('swept-sphere hit detection catches fast throws without tunneling, pegs coconuts, and ripples the curtain on miss', () => {
  // Pure swept-sphere guard: a 2 m/frame segment crossing a coconut center hits at t = 0.5.
  const out = { t: 0, qx: 0, qy: 0, qz: 0, dx: 0, dy: 0, dz: 0, d2: 0 };
  sweepSphere(0, 0, 1.0, 0, 0, -1.0, 0, 0, 0, out);
  assert.ok(Math.abs(out.t - 0.5) < 1e-6);
  assert.ok(out.d2 < 1e-10);

  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createSim(fit, { emit: (type, e) => events.push({ type, e }), seed: 5 });

  stepUntil(sim, RISE_DUR + 0.15);
  assert.equal(sim.state.phase, 'play');
  assert.equal(sim.state.remaining, POST_COUNT);

  // Direct center strike on post 2.
  const target = sim.state.posts[2];
  const origin = { x: target.cx, y: target.cy, z: 0.36 };
  const v = ballisticVelocity(origin, { x: target.cx, y: target.cy, z: target.cz }, 3.8);
  sim.launch(origin, v, true);
  stepUntil(sim, 0.7);

  assert.equal(sim.state.peggedTotal, 1);
  assert.equal(sim.state.score, 1);
  assert.equal(sim.state.streak, 1);
  assert.equal(sim.state.remaining, POST_COUNT - 1);
  assert.ok(events.some(e => e.type === 'peg' && e.e.cause === 'direct'));

  // Intentional miss into the back curtain triggers a curtain ripple and resets streak.
  const missOrigin = { x: fit.lane.postXs[2], y: fit.lane.y + 0.16, z: 0.36 };
  sim.launch(missOrigin, { x: 0, y: 0.6, z: -3.6 }, true);
  stepUntil(sim, 0.6);

  assert.equal(sim.state.streak, 0, 'missed ball hitting curtain resets streak');
  assert.ok(events.some(e => e.type === 'curtain' && !e.e.isCoconut));
  assert.ok(sim.state.curtainImpacts.some(c => c.active), 'curtain ripple recorded');
});

test('grazing hit on outer edge triggers comedic wobble with wood rattle (tips off or steadies back)', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createSim(fit, { emit: (type, e) => events.push({ type, e }), seed: 9 });
  stepUntil(sim, RISE_DUR + 0.15);

  const hitR = fit.cocoR + fit.R + 0.015;
  // Aim squarely into the outer grazing ring (~80% of hitR -> comic lean then tip-off).
  const pTip = sim.state.posts[1];
  const aimTip = { x: pTip.cx + hitR * 0.80, y: pTip.cy, z: pTip.cz };
  const origTip = { x: aimTip.x, y: aimTip.y, z: 0.35 };
  sim.launch(origTip, ballisticVelocity(origTip, aimTip, 3.4), true);
  stepUntil(sim, 0.32);

  assert.ok(events.some(e => e.type === 'graze' && e.e.id === 1), 'outer-edge graze triggered');
  assert.equal(pTip.mode, 'wobble', 'grazed coconut wobbles on cup before tipping');

  // After comic lean duration, it tips off and emits rattle + peg!
  stepUntil(sim, 0.85);
  assert.ok(events.some(e => e.type === 'rattle'), 'wobbling coconut emitted wooden cup rattle');
  assert.ok(pTip.mode === 'flying' || pTip.mode === 'gone', 'strong graze tipped off after comic lean');

  // Lighter outer-edge brush (~91% of hitR) wobbles dramatically then steadies itself back upright!
  const pSteady = sim.state.posts[3];
  const aimSteady = { x: pSteady.cx + hitR * 0.91, y: pSteady.cy, z: pSteady.cz };
  const origSteady = { x: aimSteady.x, y: aimSteady.y, z: 0.35 };
  sim.launch(origSteady, ballisticVelocity(origSteady, aimSteady, 3.4), true);
  stepUntil(sim, 0.32);
  assert.equal(pSteady.mode, 'wobble', 'light graze wobbles on cup');
  stepUntil(sim, 1.1);
  assert.equal(pSteady.mode, 'standing', 'light graze steadied back upright for a second shot');
});

test('Wave 2 Helmet Coconut takes two hits (BONK then peg), Golden Crown gives double points, and full clear resets in ~1.2 s', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createSim(fit, { emit: (type, e) => events.push({ type, e }), seed: 3 });

  stepUntil(sim, RISE_DUR + 0.15);
  assert.equal(sim.state.wave, 1);

  // Clear all 5 pegs in Wave 1.
  for (let i = 0; i < POST_COUNT; i++) sim.forcePeg(i);
  stepUntil(sim, 0.05);
  assert.equal(sim.state.phase, 'clear');
  assert.ok(events.some(e => e.type === 'clear'));

  // Entire clear -> drop -> spring-up transition finishes cleanly in ~1.2 s!
  const totalTransition = CLEAR_HOLD + DROP_DUR + RISE_DUR;
  assert.ok(totalTransition >= 1.0 && totalTransition <= 1.35, `wave transition ~1.2 s (${totalTransition.toFixed(2)} s)`);
  stepUntil(sim, totalTransition + 0.15);
  assert.equal(sim.state.wave, 2);
  assert.equal(sim.state.phase, 'play');
  assert.equal(sim.state.remaining, POST_COUNT);

  // Find Wave 2 Helmet Coconut and hit it twice!
  const helmPost = sim.state.posts.find(p => p.helmet);
  assert.ok(helmPost, 'Wave 2 has a Helmet Coconut');
  const scoreBeforeBonk = sim.state.score;
  const orig1 = { x: helmPost.cx, y: helmPost.cy, z: 0.36 };
  sim.launch(orig1, ballisticVelocity(orig1, { x: helmPost.cx, y: helmPost.cy, z: helmPost.cz }, 3.5), true);
  stepUntil(sim, 0.45);

  assert.equal(helmPost.helmet, false, 'first hit pops helmet off');
  assert.equal(helmPost.expr, 'surprised', 'coconut gets surprised eyes when bonked');
  assert.ok(sim.state.helmets[helmPost.id].active, 'detached tin helmet flies away');
  assert.ok(events.some(e => e.type === 'bonk' && e.e.id === helmPost.id));
  assert.ok(helmPost.mode === 'wobble' || helmPost.mode === 'standing', 'coconut stays on cup after helmet bonk');
  assert.equal(sim.state.score, scoreBeforeBonk + 1);

  // Second hit pegs the now-unarmored coconut off cleanly!
  stepUntil(sim, 0.9);
  const orig2 = { x: helmPost.cx, y: helmPost.cy, z: 0.36 };
  sim.launch(orig2, ballisticVelocity(orig2, { x: helmPost.cx, y: helmPost.cy, z: helmPost.cz }, 3.5), true);
  stepUntil(sim, 0.45);
  assert.ok(helmPost.mode === 'flying' || helmPost.mode === 'gone', 'second hit pegs coconut off');

  // Hit Golden Crown Coconut -> awards double points (+2) and gold firework event!
  const goldPost = sim.state.posts.find(p => p.kind === 'gold');
  assert.ok(goldPost, 'Wave 2 has a Golden Crown Coconut');
  const scoreBeforeGold = sim.state.score;
  const origG = { x: goldPost.cx, y: goldPost.cy, z: 0.36 };
  sim.launch(origG, ballisticVelocity(origG, { x: goldPost.cx, y: goldPost.cy, z: goldPost.cz }, 3.5), true);
  stepUntil(sim, 0.45);
  assert.equal(sim.state.score, scoreBeforeGold + 2, 'Golden Crown awards double points');
  assert.ok(events.some(e => e.type === 'gold' && e.e.id === goldPost.id));
});

test('bare-hand grab supports pinch & loose close, auto-replenishes, smooths velocity spikes, and preserves L-to-R aiming', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const sim = createSim(fit, { seed: 11 });
  stepUntil(sim, RISE_DUR + 0.15);

  // 1. Velocity smoothing rejects single-frame tracking teleport spikes.
  const samples = [
    { t: 0.00, x: 0, y: 0, z: 0.40 },
    { t: 0.02, x: 0, y: 0, z: 0.36 },
    { t: 0.04, x: 0, y: 0, z: 0.32 },
    { t: 0.05, x: 0.8, y: 0.6, z: -0.4 }, // tracking teleport spike (> MAX_STEP_JUMP)
    { t: 0.06, x: 0, y: 0, z: 0.28 },
  ];
  const smoothed = smoothVelocity(samples, 0.06);
  assert.ok(Math.hypot(smoothed.x, smoothed.y, smoothed.z) <= 5.05, 'spike clamped cleanly');
  assert.ok(smoothed.z < -1.0, 'forward motion preserved');

  // 2. Aim-assist biases toward the post the player aims at left-to-right (does not snap to center).
  const origin = { x: 0, y: fit.trough.y + 0.12, z: 0.35 };
  const leftPost = sim.state.posts[0];
  const rightPost = sim.state.posts[4];
  const rawLeft = ballisticVelocity(origin, { x: leftPost.cx + 0.03, y: leftPost.cy, z: leftPost.cz }, 3.2);
  const rawRight = ballisticVelocity(origin, { x: rightPost.cx - 0.03, y: rightPost.cy, z: rightPost.cz }, 3.2);
  const resLeft = applyAimAssist(origin, rawLeft, T => sim.targets(T));
  const resRight = applyAimAssist(origin, rawRight, T => sim.targets(T));
  assert.equal(resLeft.targetId, 0, 'left aim assists toward leftmost post 0');
  assert.equal(resRight.targetId, 4, 'right aim assists toward rightmost post 4');
  const spL = Math.hypot(resLeft.v.x, resLeft.v.y, resLeft.v.z);
  assert.ok(spL >= SWEET_MIN * 0.9 && spL <= SWEET_MAX * 1.15, 'speed stays in force-neutral band');

  // 3. Loose hand-close pickup within PICKUP_R grabs immediately and auto-replenishes the slot.
  let grabbed = 0, thrown = 0;
  const handSys = createHandSystem(fit, {
    onGrab: () => { grabbed++; },
    onThrow: () => { thrown++; },
  });
  const s0 = handSys.slots[0];
  const hx = s0.x - PICKUP_R * 0.5;
  handSys.update(1 / 60, [{
    id: 'right',
    x: hx, y: s0.y, z: s0.z,
    hand: true,
    shape: {
      palm: { x: hx, y: s0.y, z: s0.z },
      tip: { x: hx, y: s0.y, z: s0.z },
      normal: { x: 0, y: 0, z: -1 },
      pinch: 0.1,
      curl: 0.45, // loose hand-close
    },
  }], sim);

  assert.equal(grabbed, 1, 'loose hand-close picked up wooden ball');
  assert.ok(handSys.held.has('right'));
  assert.ok(s0.age < 0.2, 'slot immediately triggered auto-replenish');

  // Auto-replenish restores full ball in ~0.14 s.
  for (let i = 0; i < 12; i++) {
    handSys.update(1 / 60, [{
      id: 'right',
      x: s0.x, y: s0.y + 0.1, z: s0.z - i * 0.015,
      hand: true,
      shape: {
        palm: { x: s0.x, y: s0.y + 0.1, z: s0.z - i * 0.015 },
        tip: { x: s0.x, y: s0.y + 0.1, z: s0.z - i * 0.015 },
        normal: { x: 0, y: 0, z: -1 },
        pinch: 0.1,
        curl: 0.45,
      },
    }], sim);
  }
  assert.equal(s0.age, 1, 'trough slot auto-replenished');

  // Conservative tracking loss: dropping hand tracking releases safely without stray throw.
  for (let i = 0; i < 12; i++) handSys.update(1 / 60, [], sim);
  assert.equal(handSys.held.size, 0, 'tracking loss released held ball safely');
  assert.equal(thrown, 0, 'tracking loss did not count as an intentional throw');
});
