// Unit tests for Crystal Rush pure math, swept collision, aim-assist magnetism,
// multi-orb streak tiers, kid-first skill-gated onboarding, comfort DDA,
// Crystal Energy Bar, and 4-zone Endless Rush cycling.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZONES,
  ZONE_DURATION,
  SLOWMO_DURATION,
  SLOWMO_SPEED_SCALE,
  BREACH_MIN_Z,
  BREACH_MAX_Z,
  BREACH_HOVER_LIFE,
  MAX_ENERGY,
  orbCountForStreak,
  tunnelSpeedForZone,
  bpmForZone,
  closestPointOnSeg,
  segmentSphereHit,
  segmentZBoxHit,
  computeMagnetAim,
  computeBreachTargetZ,
  stepBreacherMotion,
  isHandTouchingCube,
  wavePatternPoolForZone,
  signaturePatternForZone,
  computeIrisApertureOffset,
  shouldTriggerNewRecord,
  computeSkillTier,
  patternPoolForSkillTier,
  speedForSkillAndComfort,
  waveCooldownForSkillAndComfort,
  stepComfort,
  energyDrainForTier,
  damageGraceForTier,
  refillEnergy,
  pointsForSmash,
} from '../src/games/crystal-rush/zones.js';

test('Crystal Rush defines the 4 endless neon zones in spec order', () => {
  assert.equal(ZONES.length, 4);
  assert.equal(ZONES[0].accent, 0x00f0ff);
  assert.equal(ZONES[1].accent, 0xff2a85);
  assert.equal(ZONES[2].accent, 0xffb800);
  assert.equal(ZONES[3].accent, 0x9d4edd);
  assert.equal(ZONE_DURATION, 45.0);
  assert.equal(SLOWMO_DURATION, 5.0);
  assert.equal(SLOWMO_SPEED_SCALE, 0.40);
});

test('Multi-orb streak escalates 1 -> 3 -> 5 and resets cleanly to 1', () => {
  assert.equal(orbCountForStreak(0), 1);
  assert.equal(orbCountForStreak(2), 1);
  assert.equal(orbCountForStreak(3), 3);
  assert.equal(orbCountForStreak(6), 3);
  assert.equal(orbCountForStreak(7), 5);
  assert.equal(orbCountForStreak(20), 5);
});

test('Zone cycling increases tunnel speed and synthwave BPM gently', () => {
  const s0 = tunnelSpeedForZone(0);
  const s4 = tunnelSpeedForZone(4);
  assert.ok(s4 > s0, 'cycle 2 should be faster than cycle 1');
  const b0 = bpmForZone(0);
  const b4 = bpmForZone(4);
  assert.ok(b4 > b0, 'cycle 2 BPM should be slightly faster than cycle 1');
});

test('closestPointOnSeg & segmentSphereHit catch fast high-speed orb tunneling', () => {
  const out = { x: 0, y: 0, z: 0 };
  const t = closestPointOnSeg(0, 0, 1, 0, 0, -5, 0, 0, -2, out);
  assert.ok(Math.abs(t - 0.5) < 1e-6);
  assert.ok(Math.abs(out.z - (-2)) < 1e-6);

  assert.equal(segmentSphereHit(0, 0, 1, 0, 0, -5, 0.05, 0, -2, 0.14), true);
  assert.equal(segmentSphereHit(0, 0, 1, 0, 0, -5, 0.6, 0, -2, 0.14), false);
});

test('segmentZBoxHit detects rotated blades and reports exact Voronoi hitOut UV', () => {
  const rot = Math.PI * 0.25;
  assert.equal(segmentZBoxHit(0.28, 0.28, -2, 0.28, 0.28, -4, 0, 0, -3, 0.6, 0.1, 0.04, rot, 0.05), true);
  assert.equal(segmentZBoxHit(-0.28, 0.28, -2, -0.28, 0.28, -4, 0, 0, -3, 0.6, 0.1, 0.04, rot, 0.05), false);

  const hitOut = { u: 0, v: 0, x: 0, y: 0, z: 0 };
  const hit = segmentZBoxHit(0.25, -0.15, 0.2, 0.25, -0.15, -1.0, 0, 0, -0.5, 0.5, 0.5, 0.05, 0, 0.05, hitOut);
  assert.equal(hit, true);
  assert.ok(Math.abs(hitOut.u - 0.25) < 0.02);
  assert.ok(Math.abs(hitOut.v - (-0.15)) < 0.02);
});

test('computeMagnetAim bends shots toward crystals and breached room cubes and reports lockedOut', () => {
  const targets = [
    { active: true, x: 0.35, y: 0.15, z: -4.0, priority: 2.5 },
    { active: true, x: -0.9, y: -0.2, z: -6.0, priority: 0.75 },
    { active: true, x: 0.12, y: 0.05, z: 0.50, priority: 3.1 },
  ];
  const out = { x: 0, y: 0, z: -1 };
  const locked = { active: false, x: 0, y: 0, z: 0, priority: 0 };
  const assisted = computeMagnetAim(0, 0, 1.1, 0, 0, -1, targets, out, { lockedOut: locked });
  assert.equal(assisted, true);
  assert.equal(locked.active, true);
  assert.ok(Math.abs(locked.z - 0.50) < 1e-6);
  assert.ok(out.x > 0.04);
  assert.ok(out.z < -0.9);
});

test('Dual-Dimension Breaching Cubes brake smoothly into safe proscenium pocket and accept gentle touch', () => {
  const targetZ = computeBreachTargetZ(3);
  assert.ok(targetZ >= BREACH_MIN_Z && targetZ <= BREACH_MAX_Z);

  const cube = {
    x: 0.2, y: 0.05, z: -0.32,
    vx: 0.1, vy: 0.04, vz: 4.5,
    targetZ,
    age: 0, life: BREACH_HOVER_LIFE,
  };
  for (let i = 0; i < 150; i++) {
    stepBreacherMotion(cube, 1 / 60, 1.6, 1.2);
  }
  assert.ok(cube.z >= BREACH_MIN_Z - 0.05 && cube.z <= BREACH_MAX_Z + 0.08);
  assert.ok(Math.abs(cube.vz) < 0.05);

  assert.equal(isHandTouchingCube(cube.x + 0.18, cube.y, cube.z, cube.x, cube.y, cube.z, 0.16), true);
  assert.equal(isHandTouchingCube(cube.x + 0.55, cube.y, cube.z, cube.x, cube.y, cube.z, 0.16), false);
});

test('Progressive zone unlocks introduce Kinetic Iris, Domino Colonnade, and Counter-Phase Vault in order', () => {
  assert.deepEqual(wavePatternPoolForZone(0), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(wavePatternPoolForZone(1), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(wavePatternPoolForZone(2), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(wavePatternPoolForZone(3), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(signaturePatternForZone(1), 6);
  assert.equal(signaturePatternForZone(2), 7);
  assert.equal(signaturePatternForZone(3), 8);
  assert.ok([6, 7, 8].includes(signaturePatternForZone(4)));
});

test('computeIrisApertureOffset breathes smoothly within [0.72x, 1.42x] baseDist', () => {
  const base = 0.30;
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let i = 0; i < 200; i++) {
    const val = computeIrisApertureOffset(base, i * 0.05, 0.4);
    if (val < minVal) minVal = val;
    if (val > maxVal) maxVal = val;
  }
  assert.ok(minVal >= base * 0.719 && minVal <= base * 0.74);
  assert.ok(maxVal >= base * 1.40 && maxVal <= base * 1.421);
});

test('shouldTriggerNewRecord fires once per session only when passing a meaningful saved record', () => {
  assert.equal(shouldTriggerNewRecord(30, 0, false), false);
  assert.equal(shouldTriggerNewRecord(30, 24.9, false), false);
  assert.equal(shouldTriggerNewRecord(100, 100, false), false);
  assert.equal(shouldTriggerNewRecord(100.1, 100, false), true);
  assert.equal(shouldTriggerNewRecord(150, 100, true), false);
});

test('Kid-first skill-gated onboarding starts with warmup solo cubes ONLY, then single panes, saving late structures for deep runs', () => {
  // Tier 0: Warmup cubes ONLY until 4 cubes smashed (even if distance drifts)
  assert.equal(computeSkillTier(0, 0, 0, 0, 0), 0);
  assert.equal(computeSkillTier(3, 0, 3, 40, 0), 0);
  assert.deepEqual(patternPoolForSkillTier(0, 1.0), [-2]);

  // Tier 1: Single clean glass panes + solo cubes until 4 panes shattered
  assert.equal(computeSkillTier(4, 0, 4, 45, 0), 1);
  assert.equal(computeSkillTier(8, 3, 11, 90, 0), 1);
  assert.ok(patternPoolForSkillTier(1, 1.0).every(p => p === -2 || p === -1));

  // Tier 2 -> 3 -> 4 -> 5 -> 6 -> 7 progressive unlocks
  assert.equal(computeSkillTier(6, 4, 10, 80, 0), 2);
  assert.equal(computeSkillTier(10, 8, 18, 120, 0), 3);
  assert.ok(patternPoolForSkillTier(3, 1.0).includes(2), 'Tier 3 introduces Pier Switch Blast Doors');
  assert.ok(!patternPoolForSkillTier(3, 1.0).includes(1), 'Tier 3 holds windmills back until Tier 4');

  assert.equal(computeSkillTier(20, 15, 35, 230, 0), 4);
  assert.equal(computeSkillTier(30, 25, 55, 350, 1), 5); // Kinetic Iris unlocked
  assert.ok(patternPoolForSkillTier(5, 1.0).includes(6));
  assert.equal(computeSkillTier(40, 35, 75, 490, 2), 6); // Glass Domino unlocked
  assert.ok(patternPoolForSkillTier(6, 1.0).includes(7));
  assert.equal(computeSkillTier(55, 45, 100, 640, 3), 7); // Counter-Phase Vault unlocked
  assert.ok(patternPoolForSkillTier(7, 1.0).includes(8));
});

test('Invisible comfort DDA slows speed and widens wave spacing when a child misses, and Crystal Energy scales from forgiving to tense', () => {
  const fastSpeed = speedForSkillAndComfort(2, 0, 1.0);
  const easedSpeed = speedForSkillAndComfort(2, 0, 0.2);
  assert.ok(easedSpeed < fastSpeed * 0.85, 'low comfort slows tunnel smoothly');

  const normalCd = waveCooldownForSkillAndComfort(2, 1.0);
  const breatherCd = waveCooldownForSkillAndComfort(2, 0.2);
  assert.ok(breatherCd > normalCd * 1.2, 'low comfort widens spacing for breathing room');

  // Comfort clamps cleanly within [0, 1]
  assert.equal(stepComfort(0.95, 0.2), 1.0);
  assert.equal(stepComfort(0.1, -0.5), 0.0);

  // Forgiving-to-tense Crystal Energy Bar
  assert.equal(energyDrainForTier(0), 10); // ~10 forgiving chances at start!
  assert.equal(energyDrainForTier(1), 10);
  assert.equal(energyDrainForTier(3), 15);
  assert.equal(energyDrainForTier(5), 22);
  assert.equal(energyDrainForTier(7), 30); // ~3-4 hits in deep mastery
  assert.ok(damageGraceForTier(0) > damageGraceForTier(6));

  // Positive refills clamp cleanly at MAX_ENERGY
  assert.equal(refillEnergy(96, 12), MAX_ENERGY);
  assert.equal(refillEnergy(50, 8), 58);

  // Scoring rewards streaks and room breaches
  assert.ok(pointsForSmash('cube', 5, true) > pointsForSmash('cube', 1, false));
  assert.equal(pointsForSmash('golden', 1, false), 500);
});
