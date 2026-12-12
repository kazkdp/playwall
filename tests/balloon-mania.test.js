// Balloon Mania: pure logic, ergonomics, spatial containment, hand-state
// transitions, clap detection, two-handed volley choreography, and Quest 3
// single-pass invariants.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SLOW_MO_DUR, SLOW_MO_SCALE,
  createCalib, stepCalib, strikeZoneY,
  computeRoomBounds, findPitPosition,
  closestPointOnSegDistSq,
  createHandFilter, stepHandFilter,
  createClapDetector, stepClapDetector,
  createSpatialHash,
  createWaveDirector, startWave, stepSlowMo,
  computeVolleyArcTargets, pitVolleyVelocity,
} from '../src/games/balloon-mania/logic.js';

const GAME_DIR = new URL('../src/games/balloon-mania/', import.meta.url).pathname;

test('upright eye calibration adapts upward and stays clamped on crouch', () => {
  const floorY = -1.3;
  const c = createCalib();
  stepCalib(c, 0.016, { x: 0, y: 0.20, z: 1.4 }, floorY);
  const initialY = c.baseY;
  assert.ok(Math.abs(initialY - 0.20) < 1e-6);

  // Crouching briefly must not drag baseY down
  for (let i = 0; i < 30; i++) {
    stepCalib(c, 0.05, { x: 0, y: -0.35, z: 1.4 }, floorY);
  }
  assert.ok(c.baseY >= initialY - 1e-6, `crouch lowered baseY: ${c.baseY}`);

  // Standing taller raises baseY smoothly
  for (let i = 0; i < 40; i++) {
    stepCalib(c, 0.1, { x: 0, y: 0.45, z: 1.4 }, floorY);
  }
  assert.ok(c.baseY > initialY + 0.1, `taller pose should raise baseY: ${c.baseY}`);

  const zone = strikeZoneY(floorY, c.baseY);
  assert.ok(zone.low >= floorY + 0.90);
  assert.ok(zone.high > zone.low + 0.34);
});

test('floor pit placement centers in forward sightline and nudges around furniture', () => {
  const floorY = -1.3;
  const bounds = computeRoomBounds([], { PW: 1.9, floorY });
  assert.equal(bounds.scanned, false);
  assert.ok(bounds.xMax > 1.5 && bounds.zMax >= 2.15);

  const openPit = findPitPosition(bounds, [], floorY, 0.43, 1.40);
  assert.equal(openPit.x, 0);
  assert.ok(Math.abs(openPit.z - 0.72) < 0.01, `expected forward pit z~0.72, got ${openPit.z}`);
  assert.equal(openPit.nudged, false);

  // Place a coffee table right over (0, 0.72) -> pit should nudge clear
  const table = [{ min: [-0.30, floorY + 0.1, 0.50], max: [0.30, floorY + 0.55, 0.95] }];
  const nudgedPit = findPitPosition(bounds, table, floorY, 0.43, 1.40);
  assert.equal(nudgedPit.nudged, true);
  assert.ok(Math.hypot(nudgedPit.x - 0, nudgedPit.z - 0.72) > 0.25);
});

test('three-state bare-hand classifier separates calm, poke, and sustained ribbon slash', () => {
  const f = createHandFilter();

  // Gentle drift stays calm
  for (let i = 0; i < 10; i++) {
    stepHandFilter(f, 0.016, 0.35, 0.1, 0, 0.38, false);
  }
  assert.equal(f.mode, 'calm');

  // Index poke at 0.85 m/s triggers poke mode
  for (let i = 0; i < 10; i++) {
    stepHandFilter(f, 0.016, 0.6, 0, 0, 0.92, true);
  }
  assert.equal(f.mode, 'poke');

  // Sustained fast slash >= 1.55 m/s for > 35 ms ignites ribbon mode
  for (let i = 0; i < 8; i++) {
    stepHandFilter(f, 0.016, 2.6, 0.4, 0, 2.8, false);
  }
  assert.equal(f.mode, 'ribbon');
});

test('clap smash detector ignores close first frame, triggers on real clap, and respects cooldown + rearm', () => {
  const det = createClapDetector();

  // First frame with palms already close and zero velocity MUST NOT false-trigger
  const first = stepClapDetector(
    det, 0.016,
    { x: -0.05, y: 0, z: 0.9 }, { x: 0.05, y: 0, z: 0.9 },
    { vx: 0, vy: 0, vz: 0 }, { vx: 0, vy: 0, vz: 0 },
  );
  assert.equal(first.triggered, false);

  // Separate palms cleanly
  stepClapDetector(
    det, 0.016,
    { x: -0.22, y: 0.1, z: 0.9 }, { x: 0.22, y: 0.1, z: 0.9 },
    { vx: 0, vy: 0, vz: 0 }, { vx: 0, vy: 0, vz: 0 },
  );

  // Fast mutual clap closing at 1.8 m/s
  const clap = stepClapDetector(
    det, 0.016,
    { x: -0.06, y: 0.1, z: 0.9 }, { x: 0.06, y: 0.1, z: 0.9 },
    { vx: 0.95, vy: 0, vz: 0 }, { vx: -0.95, vy: 0, vz: 0 },
  );
  assert.equal(clap.triggered, true);
  assert.ok(Math.abs(clap.cx) < 1e-6 && Math.abs(clap.cy - 0.1) < 1e-6);

  // Immediate next frame while still close must NOT retrigger
  const repeat = stepClapDetector(
    det, 0.016,
    { x: -0.04, y: 0.1, z: 0.9 }, { x: 0.04, y: 0.1, z: 0.9 },
    { vx: 0.9, vy: 0, vz: 0 }, { vx: -0.9, vy: 0, vz: 0 },
  );
  assert.equal(repeat.triggered, false);

  // Losing hand tracking resets prevDist safely without triggering when hands return close
  stepClapDetector(det, 0.5, null, null, null, null);
  const afterLoss = stepClapDetector(
    det, 0.016,
    { x: -0.05, y: 0, z: 0.9 }, { x: 0.05, y: 0, z: 0.9 },
    { vx: 0, vy: 0, vz: 0 }, { vx: 0, vy: 0, vz: 0 },
  );
  assert.equal(afterLoss.triggered, false);
});

test('swept segment distance and 3D spatial hash find neighbors accurately', () => {
  const hit = { x: 0, y: 0, z: 0, u: 0 };
  const d2 = closestPointOnSegDistSq(-0.5, 0, 0, 0.5, 0, 0, 0.1, 0.2, 0, hit);
  assert.ok(Math.abs(d2 - 0.04) < 1e-9);
  assert.ok(Math.abs(hit.x - 0.1) < 1e-9);

  const hash = createSpatialHash(16, 0.35, 128);
  hash.clear();
  hash.insert(0, 0.0, 0.1, 0.8);
  hash.insert(1, 0.12, 0.15, 0.82);
  hash.insert(2, 2.5, 0.1, 0.8);
  const found = new Set();
  hash.query(0.05, 0.12, 0.8, 0.25, id => found.add(id));
  assert.ok(found.has(0) && found.has(1) && !found.has(2));
});

test('choreographed pit volleys (sweeps, X-Cross, Figure-8) hit chest-to-eye apex and slow-mo scales cleanly', () => {
  const floorY = -1.3;
  const baseEye = 0.25;
  const zone = strikeZoneY(floorY, baseEye);
  const pit = { x: 0, y: floorY, z: 0.72 };

  for (let pattern = 0; pattern < 4; pattern++) {
    const targets = computeVolleyArcTargets(pattern, 6, pit, zone, floorY, baseEye, 0.80, 0.80);
    assert.equal(targets.length, 6);
    for (const t of targets) {
      assert.ok(t.y >= floorY + 0.95 && t.y <= baseEye + 0.30, `pattern ${pattern} apex out of band: ${t.y}`);
      const launch = pitVolleyVelocity(pit, t.x, t.y, t.z, 3.2);
      const peakY = (pit.y - 0.16) + (launch.vy * launch.vy) / (2 * 3.2);
      assert.ok(Math.abs(peakY - t.y) < 0.01);
    }
  }

  const dir = createWaveDirector();
  startWave(dir, 1);
  dir.slowMoT = SLOW_MO_DUR;
  for (let i = 0; i < 30; i++) stepSlowMo(dir, 0.02);
  assert.ok(dir.timeScale < SLOW_MO_SCALE + 0.05, `expected slow-mo scale near ${SLOW_MO_SCALE}, got ${dir.timeScale}`);
  for (let i = 0; i < 200; i++) stepSlowMo(dir, 0.03);
  assert.ok(dir.timeScale > 0.95, `expected slow-mo recovery to ~1.0, got ${dir.timeScale}`);
});

test('balloon-mania obeys Quest 3 single-pass rules (no transmission or banned APIs)', () => {
  const files = readdirSync(GAME_DIR).filter(n => n.endsWith('.js'));
  assert.ok(files.length >= 10, `expected full pod files, found ${files.length}`);
  const banned = /transmission\s*:|MinMaxSoftOcclusion|ShadowCatcher|DepthOccludable|EnvironmentRaycastSystem|localClippingEnabled|Havok/;
  for (const file of files) {
    const src = readFileSync(join(GAME_DIR, file), 'utf8');
    assert.doesNotMatch(src, banned, `${file} uses a banned Quest 3 API`);
  }
});
