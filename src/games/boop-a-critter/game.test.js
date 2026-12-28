import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fitBooth, stageToBooth, boothToStage, STAGE_TILT, RING_KEEP,
} from './layout.js';
import {
  createSim, RISE_DUR, SQUASH_DUR, DAZED_DUR, TOOT_DUR, SCALE_RESET_IDLE,
} from './sim.js';
import { createSlapTracker, DEBOUNCE_S } from './hands.js';

const STD_EYE = { x: 0, y: 0.14, z: 0.85 };

function stepSim(sim, seconds, dt = 1 / 60) {
  const n = Math.ceil(seconds / dt);
  for (let i = 0; i < n; i++) sim.step(dt);
}

test('45-degree stage sits at chest-to-eye height, within arm reach, with generous spacing and Home ring clearance', () => {
  const walls = [
    [0.85, 0.55],
    [1.1, 0.66],
    [1.5, 0.9],
  ];

  for (const [PW, PH] of walls) {
    const ring = { x: PW / 2 + 0.045, y: 0 };
    const fit = fitBooth(PW, PH, STD_EYE, -1.4, ring);
    const { stage, holes } = fit;

    // Exact 45° tilt facing standing player.
    assert.ok(Math.abs(stage.tilt - Math.PI / 4) < 1e-6);
    assert.ok(Math.abs(stage.normal.y - Math.SQRT1_2) < 1e-6);
    assert.ok(Math.abs(stage.normal.z - Math.SQRT1_2) < 1e-6);

    // Chest-to-eye height: comfortably below eyes, never waist-down.
    assert.ok(stage.y <= STD_EYE.y - 0.16, `stage below eyes on ${PW}x${PH}`);
    assert.ok(stage.y >= fit.floor + 0.80, `stage well above waist on ${PW}x${PH}`);

    // 7 holes in 2 staggered rows (3 upper, 4 lower).
    assert.equal(holes.length, 7);
    assert.equal(holes.filter(h => h.row === 0).length, 3);
    assert.equal(holes.filter(h => h.row === 1).length, 4);

    const shoulderY = STD_EYE.y - 0.22;
    const shoulderZ = STD_EYE.z;

    for (let i = 0; i < holes.length; i++) {
      const h = holes[i];
      // Every hole protrudes cleanly in front of the flat glass wall.
      assert.ok(h.z > 0.05, `hole ${i} clear of wall on ${PW}x${PH} (z=${h.z.toFixed(3)})`);
      // Comfortable standing arm's reach (< 0.68 m from shoulder).
      const reach = Math.hypot(h.x - STD_EYE.x, h.y - shoulderY, h.z - shoulderZ);
      assert.ok(reach < 0.68, `hole ${i} within natural reach on ${PW}x${PH} (${reach.toFixed(3)} m)`);

      // Clear of Home pull-ring keepout disc.
      const ringDist = Math.hypot(h.x - ring.x, h.y - ring.y);
      assert.ok(ringDist >= RING_KEEP - 0.01, `hole ${i} clear of Home ring (${ringDist.toFixed(3)} m)`);

      // Generous center-to-center spacing between every pair of holes.
      for (let j = i + 1; j < holes.length; j++) {
        const sep = Math.hypot(h.u - holes[j].u, h.v - holes[j].v);
        assert.ok(sep >= stage.holeR * 3.0, `holes ${i} & ${j} cleanly separated (${sep.toFixed(3)} m)`);
      }

      // stageToBooth <-> boothToStage roundtrip accuracy.
      const b = stageToBooth(stage, h.u, h.v, 0.09);
      const s = boothToStage(stage, b.x, b.y, b.z);
      assert.ok(Math.abs(s.u - h.u) < 1e-6);
      assert.ok(Math.abs(s.v - h.v) < 1e-6);
      assert.ok(Math.abs(s.w - 0.09) < 1e-6);
    }
  }
});

test('open-palm slap tracker ignores resting hands, fires immediately on inward slap, and enforces 150 ms debounce', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createSim(fit, { emit: (type, e) => events.push({ type, id: e.id, handId: e.handId }), seed: 11 });
  const tracker = createSlapTracker(fit);

  // Spawn a helmeted critter in hole 1 so we can test single-hit BONK without double-triggering.
  sim.spawnCritter(1, 'helmet');
  stepSim(sim, RISE_DUR + 0.05);
  assert.equal(sim.state.critters[1].state, 'up');

  const h1 = fit.holes[1];
  const makeBareHand = (id, u, v, w, curl = 0.1) => {
    const pt = stageToBooth(fit.stage, u, v, w);
    return { id, x: pt.x, y: pt.y, z: pt.z, hand: true, shape: { curl, palm: pt } };
  };

  // 1. Gently resting hand hovering right inside the dome does NOT misfire.
  let t = 0;
  for (let i = 0; i < 15; i++) {
    t += 1 / 60;
    const rest = makeBareHand('right', h1.u, h1.v, 0.10 - i * 0.0005);
    tracker.update(1 / 60, t, [rest], sim);
  }
  assert.equal(sim.state.helmetBonks, 0, 'resting hand must not misfire');
  assert.equal(sim.state.totalBoops, 0, 'resting hand must not boop');

  // 2. Fast inward open-palm slap along -normal pops the helmet cleanly with BONK,
  //    and continuing downward sweep within 150 ms does NOT double-trigger the 2nd hit!
  const startW = 0.24;
  for (let i = 1; i <= 8; i++) {
    t += 1 / 60;
    const w = startW - i * 0.028; // ~1.68 m/s inward speed
    const slapHand = makeBareHand('right', h1.u, h1.v, w);
    tracker.update(1 / 60, t, [slapHand], sim);
  }
  assert.equal(sim.state.helmetBonks, 1, '1st slap bonked the helmet off');
  assert.equal(sim.state.critters[1].state, 'dazed', 'critter stays up dazed after 1st slap');
  assert.equal(sim.state.totalBoops, 0, 'single continuous slap must not double-trigger');

  // 3. Lift hand out, wait past 150 ms debounce, slap again -> boops dazed critter for +2 bonus!
  for (let i = 0; i < 12; i++) {
    t += 1 / 60;
    const liftHand = makeBareHand('right', h1.u, h1.v, 0.26);
    tracker.update(1 / 60, t, [liftHand], sim);
  }
  for (let i = 1; i <= 6; i++) {
    t += 1 / 60;
    const w = 0.24 - i * 0.032;
    const slap2 = makeBareHand('right', h1.u, h1.v, w);
    tracker.update(1 / 60, t, [slap2], sim);
  }
  assert.equal(sim.state.totalBoops, 1, '2nd slap booped dazed critter');
  assert.equal(sim.state.score, 2, 'dazed critter awards +2 bonus points');
  assert.equal(sim.state.critters[1].state, 'squashed');
});

test('two-hand simultaneous Twin Pop-Up triggers twin combo chime and bonus points', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createSim(fit, { emit: (type, e) => events.push({ type, id: e.id, points: e.points }), seed: 42 });
  const tracker = createSlapTracker(fit);

  // Spawn twin pair in holes 3 & 5.
  sim.spawnCritter(3, 'twin', 99, 5);
  sim.spawnCritter(5, 'twin', 99, 3);
  stepSim(sim, RISE_DUR + 0.05);

  const h3 = fit.holes[3];
  const h5 = fit.holes[5];
  let t = 0;

  // Simultaneous left & right open-palm slaps within ~0.1 s!
  for (let i = 0; i < 8; i++) {
    t += 1 / 60;
    const wL = 0.24 - i * 0.03;
    const wR = 0.26 - i * 0.03;
    const pL = stageToBooth(fit.stage, h3.u, h3.v, wL);
    const pR = stageToBooth(fit.stage, h5.u, h5.v, wR);
    tracker.update(1 / 60, t, [
      { id: 'left', x: pL.x, y: pL.y, z: pL.z, hand: true, shape: { curl: 0.1, palm: pL } },
      { id: 'right', x: pR.x, y: pR.y, z: pR.z, hand: true, shape: { curl: 0.1, palm: pR } },
    ], sim);
    sim.step(1 / 60);
  }

  assert.equal(sim.state.totalBoops, 2, 'both twin critters booped independently');
  assert.equal(sim.state.twinCombos, 1, 'twin double-slap combo registered');
  assert.equal(sim.state.score, 4, '1 + 1 + 2 twin combo bonus');
  assert.ok(events.some(e => e.type === 'twin'), 'twin combo event emitted');
});

test('comedic miss triggers party-horn TOOT with zero penalty and adaptive pacing rises on streaks and eases on idle/misses', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const events = [];
  const sim = createSim(fit, { emit: (type, e) => events.push({ type, id: e.id }), seed: 5 });

  // Land a streak of boops: pace and musical scale step climb smoothly.
  const startPace = sim.state.pace;
  for (let i = 0; i < 5; i++) {
    const hole = i % 7;
    sim.spawnCritter(hole, 'normal');
    stepSim(sim, RISE_DUR + 0.03);
    sim.slap(hole, 'right');
    stepSim(sim, SQUASH_DUR + 0.02);
  }
  const highPace = sim.state.pace;
  assert.ok(highPace > startPace + 0.2, 'streak increases pacing');
  assert.equal(sim.state.score, 5);
  assert.equal(sim.state.scaleStep, 5);

  // Let spawned critters expire un-slapped: comedic TOOT fires, score never drops,
  // scale resets after pause, and pace eases back down gently.
  stepSim(sim, 8.0);
  assert.equal(sim.state.score, 5, 'misses never deduct score');
  assert.ok(sim.state.misses >= 1, 'un-slapped critter triggered comedic miss');
  assert.ok(events.some(e => e.type === 'toot'), 'party-horn toot event emitted');
  assert.equal(sim.state.scaleStep, 0, 'musical scale resets gently after pause');
  assert.ok(sim.state.pace < highPace, 'pace eases back down after pause and misses');
});

test('dazed helmeted critter ducks back down cleanly without penalty if not slapped a second time', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const sim = createSim(fit, { seed: 3 });

  sim.spawnCritter(2, 'helmet');
  stepSim(sim, RISE_DUR + 0.05);
  assert.equal(sim.slap(2, 'left'), 'bonk');
  assert.equal(sim.state.critters[2].state, 'dazed');

  stepSim(sim, DAZED_DUR + 0.35);
  assert.equal(sim.state.critters[2].state, 'hidden', 'dazed critter returns safely into hole');
  assert.equal(sim.state.score, 0, 'no penalty when dazed critter ducks away');
});

test('tracking teleport jump never fires a phantom slap', () => {
  const fit = fitBooth(1.1, 0.66, STD_EYE, -1.4);
  const sim = createSim(fit, { seed: 9 });
  const tracker = createSlapTracker(fit);

  sim.spawnCritter(0, 'normal');
  stepSim(sim, RISE_DUR + 0.05);

  const h0 = fit.holes[0];
  const far = stageToBooth(fit.stage, h0.u, h0.v, 0.60);
  const inside = stageToBooth(fit.stage, h0.u, h0.v, 0.06);

  tracker.update(1 / 60, 0.1, [{ id: 'left', x: far.x, y: far.y, z: far.z, hand: true, shape: { curl: 0.1, palm: far } }], sim);
  tracker.update(1 / 60, 0.1 + 1 / 60, [{ id: 'left', x: inside.x, y: inside.y, z: inside.z, hand: true, shape: { curl: 0.1, palm: inside } }], sim);

  assert.equal(sim.state.totalBoops, 0, 'single-frame tracking jump rejected');
  assert.equal(DEBOUNCE_S, 0.15);
  assert.ok(STAGE_TILT > 0.78 && STAGE_TILT < 0.79);
  assert.ok(TOOT_DUR > 0.5);
  assert.ok(SCALE_RESET_IDLE > 2.0);
});
