// Lightweight custom physics, scoring, rack progression, and golden-ball variety
// for Skee-Roll. Zero physics WASM, zero per-frame allocations in step().

import {
  BALL_R,
  LANE_HALF_W,
  Z_RAMP_START,
  Z_RAMP_END,
  BOARD_Z0,
  BOARD_Y0,
  BOARD_COS,
  BOARD_SIN,
  BOARD_LEN,
  BOARD_HALF_W,
  BACKSTOP_Z,
  GRAVITY,
  RACK_SIZE,
  RACK_SLOTS,
  MAX_ACTIVE_BALLS,
  RINGS,
  LIP_COS,
  LIP_SIN,
  clamp,
  laneSurface,
  boardCoords,
  rackSlotPositions,
} from './layout.js';

export const SUBSTEP = 1 / 120;
const RAIL_LIMIT = LANE_HALF_W - BALL_R;
const GUTTER_DESPAWN = 2.1; // clean despawn within ~2.5s
const MAX_LIVE_TIME = 5.5; // hard safety cap so a ball can never get stuck
const RACK_REFILL_TIME = 0.28; // quick slide/pop replacement into rack

// Scratch objects reused every physics substep (zero per-frame heap allocations)
const _surf = { y: 0, slope: 0, ny: 1, nz: 0 };
const _bc0 = { s: 0, d: 0 };
const _bc1 = { s: 0, d: 0 };

function makeBall(id) {
  return {
    id,
    mode: 'off', // 'off' | 'held' | 'lane' | 'air' | 'board' | 'chute' | 'gutter'
    gold: false,
    owner: null,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinZ: 0,
    rotX: 0,
    rotZ: 0,
    age: 0,
    gutterAge: 0,
    chuteAge: 0,
    chuteRing: -1,
    settled: false,
    launched: false,
    // Hand tracking scratch fields (used by hands.js)
    seen: false,
    finger: false,
    isHand: false,
    gripTime: 0,
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
  };
}

/**
 * Create pure Skee-Roll game state.
 * onEvent(type, payload) notifies visuals & audio of gameplay events.
 */
export function createGameState(front, onEvent = () => {}, rng = Math.random) {
  const slots = rackSlotPositions(front);
  const rack = slots.map((pos, index) => ({
    index,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    ready: true,
    gold: false,
    refill: 1, // 0..1 slide/pop-in progress
  }));

  const balls = Array.from({ length: MAX_ACTIVE_BALLS }, (_, i) => makeBall(i));
  const ringFlash = RINGS.map(() => 0);

  return {
    front,
    score: 0,
    rackScore: 0,
    rackNumber: 1,
    ballsRemaining: RACK_SIZE, // 9 glowing bulbs count down as balls are rolled
    pendingInRack: 0, // balls rolled in this rack still in flight/gutter
    rackCelebrate: 0, // seconds remaining in chasing-bulb rack fanfare
    goldSpawnedInRack: false,
    rollsInRack: 0,
    rack,
    balls,
    ringFlash,
    rollSpeed: 0, // fastest rolling ball speed on the lane (drives audio rumble)
    time: 0,
    rng,
    emit: onEvent,
  };
}

function shouldSpawnGold(state) {
  // Guarantee at least one exciting Golden Ball per rack (around roll 5-8),
  // plus ~16% organic chance whenever none is currently on the rack.
  const anyGoldOnRack = state.rack.some((s) => s.gold);
  if (anyGoldOnRack) return false;
  if (!state.goldSpawnedInRack && state.rollsInRack >= 5) return true;
  return state.rng() < 0.16;
}

/**
 * Grab a ready wooden ball from a front rack slot.
 * Immediately triggers a replacement ball to slide/pop into that slot so the rack never runs dry.
 */
export function grabFromRack(state, slotIndex, ownerId) {
  const slot = state.rack[slotIndex];
  if (!slot || !slot.ready || slot.refill < 0.55) return null;

  // Find a free ball slot (or recycle the oldest gutter/chute ball if all busy)
  let ball = state.balls.find((b) => b.mode === 'off');
  if (!ball) {
    ball = state.balls
      .filter((b) => b.mode === 'gutter' || b.mode === 'chute')
      .sort((a, b) => b.age - a.age)[0];
  }
  if (!ball) return null;

  const isGold = slot.gold;
  ball.mode = 'held';
  ball.gold = isGold;
  ball.owner = ownerId;
  ball.x = slot.x;
  ball.y = slot.y;
  ball.z = slot.z;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spinX = 0;
  ball.spinZ = 0;
  ball.age = 0;
  ball.gutterAge = 0;
  ball.chuteAge = 0;
  ball.chuteRing = -1;
  ball.settled = false;
  ball.launched = false;

  // Immediately schedule replacement ball sliding/popping into this rack slot
  slot.refill = 0;
  slot.ready = true;
  slot.gold = shouldSpawnGold(state);
  if (slot.gold) state.goldSpawnedInRack = true;

  state.emit('pickup', { x: slot.x, y: slot.y, z: slot.z, gold: isGold });
  return ball;
}

/**
 * Map smoothed hand release velocity (stage m/s) onto an ergonomic Skee-Roll launch curve.
 * - Gentle natural underhand roll -> lands in 20-30
 * - Brisk roll -> reaches 50
 * - Deliberate angled roll -> reaches corner 100 cups
 * - Clamps spikes so force is never rewarded and tracking jitter never fires sideways.
 */
export function tuneReleaseVelocity(vx, vy, vz, out = { vx: 0, vy: 0, vz: 0 }) {
  const forwardRaw = -vz; // positive when moving toward the alley (-Z)
  if (forwardRaw <= 0.16) {
    out.vx = clamp(vx, -0.5, 0.5);
    out.vy = clamp(vy, -0.5, 0.5);
    out.vz = clamp(vz, -0.16, 0.4);
    return out;
  }

  // Ergonomic forward speed mapping (accounting for sloped alley + curved ramp climb):
  // hand forward ~0.50 m/s -> launches into 10
  // hand forward ~1.00-1.65 m/s (gentle natural underhand roll) -> lands in 20-30
  // hand forward ~1.85-2.25 m/s (brisk roll) -> reaches 50
  // hand forward ~2.05-2.55 m/s (deliberate angled roll) -> reaches corner 100 cups
  // hand forward >= 2.65 m/s -> softly saturated at 2.85 m/s (never rewards brute force)
  const norm = clamp((forwardRaw - 0.16) / 2.49, 0, 1);
  const curved = Math.pow(norm, 0.72);
  const speedZ = 0.96 + curved * 1.89; // [0.96 .. 2.85] m/s

  // Subtle horizontal stabilization: damp small involuntary drift while preserving deliberate corner aim.
  const lateralRatio = clamp(vx / Math.max(0.6, forwardRaw), -0.55, 0.55);
  const absLat = Math.abs(lateralRatio);
  // Small angles (<0.09) get gently calmed toward straight; intentional corner angles pass cleanly.
  const stabilizedRatio = absLat < 0.09 ? lateralRatio * 0.62 : lateralRatio * 0.88;
  const speedX = clamp(stabilizedRatio * speedZ, -1.05, 1.05);

  // Gently damp upward/downward throw component so balls settle smoothly onto the wooden lane
  const speedY = clamp(vy * 0.35, -0.9, 0.65);

  out.vx = speedX;
  out.vy = speedY;
  out.vz = -speedZ;
  return out;
}

const _tuned = { vx: 0, vy: 0, vz: 0 };

/**
 * Release a held ball onto the alley (or drop it cleanly if not rolled forward).
 * Returns true if the release counts as a committed roll down the alley.
 */
export function releaseBall(state, ball, vx, vy, vz) {
  if (!ball || ball.mode !== 'held') return false;
  ball.owner = null;

  const forward = -vz;
  // If the player just lets go gently near the rack without rolling forward, return cleanly without spending a bulb
  if (forward < 0.22 && ball.z > state.front - 0.14) {
    ball.mode = 'off';
    state.emit('drop', { x: ball.x, y: ball.y, z: ball.z });
    return false;
  }

  tuneReleaseVelocity(vx, vy, vz, _tuned);
  ball.vx = _tuned.vx;
  ball.vy = _tuned.vy;
  ball.vz = _tuned.vz;
  ball.x = clamp(ball.x, -RAIL_LIMIT + 0.004, RAIL_LIMIT - 0.004);
  const surf = laneSurface(clamp(ball.z, Z_RAMP_END, state.front + 0.15), _surf);
  if (ball.y < surf.y + BALL_R) ball.y = surf.y + BALL_R;
  ball.mode = 'lane';
  ball.age = 0;
  ball.gutterAge = 0;
  ball.settled = false;
  ball.launched = false;

  // Count down one bulb on the 9-ball rack immediately on release
  if (state.ballsRemaining > 0) {
    state.ballsRemaining -= 1;
    state.rollsInRack += 1;
    state.pendingInRack += 1;
  }

  state.emit('release', {
    x: ball.x,
    y: ball.y,
    z: ball.z,
    speed: Math.hypot(ball.vx, ball.vz),
    gold: ball.gold,
  });
  return true;
}

function resolveBallFinished(state) {
  if (state.pendingInRack > 0) state.pendingInRack -= 1;
  if (state.ballsRemaining === 0 && state.pendingInRack === 0) {
    // Rack complete! Quick carnival bell fanfare + chasing bulbs, immediately relight for next rack.
    state.emit('rackComplete', {
      rackNumber: state.rackNumber,
      rackScore: state.rackScore,
      totalScore: state.score,
    });
    state.rackNumber += 1;
    state.rackScore = 0;
    state.ballsRemaining = RACK_SIZE;
    state.rollsInRack = 0;
    state.goldSpawnedInRack = false;
    state.rackCelebrate = 1.8;
  }
}

function scoreInRing(state, ball, ringIndex) {
  const ring = RINGS[ringIndex];
  const multiplier = ball.gold ? 2 : 1;
  const awarded = ring.points * multiplier;
  state.score += awarded;
  state.rackScore += awarded;
  state.ringFlash[ringIndex] = 1;

  ball.mode = 'chute';
  ball.chuteAge = 0;
  ball.chuteRing = ringIndex;
  ball.x = ring.x;
  ball.y = ring.y;
  ball.z = ring.z;
  ball.vx = 0;
  ball.vy = -0.55;
  ball.vz = -0.18;

  state.emit('score', {
    ringIndex,
    points: awarded,
    basePoints: ring.points,
    gold: ball.gold,
    tier: ring.tier,
    x: ring.x,
    y: ring.y,
    z: ring.z,
    totalScore: state.score,
  });
  resolveBallFinished(state);
}

function sendToGutter(state, ball) {
  if (ball.mode === 'gutter') return;
  ball.mode = 'gutter';
  ball.gutterAge = 0;
  // Nudge gently toward the nearest side return gutter and forward toward despawn
  const side = ball.x >= 0 ? 1 : -1;
  ball.vx = side * 0.42;
  ball.vz = Math.max(0.45, ball.vz);
  ball.vy = Math.min(0, ball.vy);
  state.emit('gutter', { x: ball.x, y: ball.y, z: ball.z });
}

/**
 * Swept-segment check against every scoring ring on the angled target board.
 * Returns matching ring index or -1.
 */
function checkSweptRings(x0, y0, z0, x1, y1, z1) {
  boardCoords(y0, z0, _bc0);
  boardCoords(y1, z1, _bc1);

  // Determine the closest approach to the board surface along the segment
  let bestT = 1;
  if (_bc0.d > 0 && _bc1.d <= BALL_R * 0.65) {
    const span = _bc0.d - _bc1.d;
    bestT = span > 1e-6 ? clamp((_bc0.d - BALL_R * 0.25) / span, 0, 1) : 1;
  } else if (Math.abs(_bc1.d) <= BALL_R * 1.15) {
    bestT = 1;
  } else {
    return -1;
  }

  const sx = x0 + (x1 - x0) * bestT;
  const ss = _bc0.s + (_bc1.s - _bc0.s) * bestT;
  const sd = _bc0.d + (_bc1.d - _bc0.d) * bestT;
  if (sd > BALL_R * 1.05 || sd < -BALL_R * 1.4) return -1;

  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i];
    const dist = Math.hypot(sx - r.x, ss - r.s);
    // Forgiving capture radius: anything whose center passes cleanly inside the ring opening
    if (dist <= r.holeR * 0.96 && dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function stepLaneBall(state, ball, dt) {
  // Subtle horizontal stabilization while rolling straight down the flat wooden lane
  if (ball.z > Z_RAMP_START && ball.vz < -0.25) {
    ball.vx *= Math.exp(-0.28 * dt);
  }

  // Rolling friction (very gentle wood resistance)
  const drag = Math.exp(-0.16 * dt);
  ball.vz *= drag;

  // Apply gravity along the ramp slope when settled on the surface
  const surf = laneSurface(clamp(ball.z, Z_RAMP_END, state.front + 0.2), _surf);
  const floorY = surf.y + BALL_R;

  if (ball.y > floorY + 0.004) {
    // Still settling down onto the wooden lane
    ball.vy -= GRAVITY * 1.45 * dt;
  } else {
    // Gently uphill deceleration along the sloped alley + jump ramp
    ball.vz += GRAVITY * surf.slope * 0.34 * dt;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Re-evaluate surface at new z and settle with heavily damped vertical bounce
  const nextSurf = laneSurface(clamp(ball.z, Z_RAMP_END, state.front + 0.2), _surf);
  const nextFloorY = nextSurf.y + BALL_R;
  if (ball.y <= nextFloorY) {
    const impactVy = -ball.vy;
    ball.y = nextFloorY;
    if (!ball.settled && impactVy > 0.35) {
      ball.vy = impactVy * 0.14; // heavily damped wood thud
      state.emit('thud', { x: ball.x, y: ball.y, z: ball.z, speed: impactVy });
    } else {
      ball.vy = -ball.vz * nextSurf.slope;
      ball.settled = true;
    }
  }

  // Clean elastic rebounds off chunky side wooden guardrails
  if (ball.x < -RAIL_LIMIT) {
    ball.x = -RAIL_LIMIT;
    const impact = Math.abs(ball.vx);
    ball.vx = Math.abs(ball.vx) * 0.74;
    if (impact > 0.14) state.emit('rail', { x: ball.x, y: ball.y, z: ball.z, speed: impact });
  } else if (ball.x > RAIL_LIMIT) {
    ball.x = RAIL_LIMIT;
    const impact = Math.abs(ball.vx);
    ball.vx = -Math.abs(ball.vx) * 0.74;
    if (impact > 0.14) state.emit('rail', { x: ball.x, y: ball.y, z: ball.z, speed: impact });
  }

  // Visual rolling spin
  ball.rotX += (ball.vz / BALL_R) * dt;
  ball.rotZ -= (ball.vx / BALL_R) * dt;

  // Launch smoothly off the curved jump lip into a predictable parabolic arc!
  if (ball.z <= Z_RAMP_END) {
    const forwardSpeed = -ball.vz;
    if (forwardSpeed > 0.42) {
      // Preserve speed along the ramp exit tangent (clean predictable jump arc!)
      const launchSpeed = clamp(forwardSpeed, 0.55, 2.65);
      ball.vz = -launchSpeed * LIP_COS;
      ball.vy = launchSpeed * LIP_SIN;
      ball.y = Math.max(ball.y, nextFloorY);
      ball.mode = 'air';
      ball.launched = true;
      state.emit('launch', {
        x: ball.x,
        y: ball.y,
        z: ball.z,
        speed: launchSpeed,
        gold: ball.gold,
      });
      return;
    }
    // Crawled barely to the lip without enough momentum -> roll into gutter
    sendToGutter(state, ball);
    return;
  }

  // Fell short / stalled / rolled back toward the player -> cleanly guide to side gutter
  if (ball.vz > 0.06 || (ball.age > 0.65 && Math.abs(ball.vz) < 0.12) || ball.z > state.front + 0.16) {
    sendToGutter(state, ball);
  }
}

function stepAirBall(state, ball, dt) {
  const x0 = ball.x;
  const y0 = ball.y;
  const z0 = ball.z;

  ball.vy -= GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.rotX += (ball.vz / BALL_R) * dt * 0.8;

  // Keep inside side booth walls cleanly
  if (ball.x < -RAIL_LIMIT) {
    ball.x = -RAIL_LIMIT;
    ball.vx = Math.abs(ball.vx) * 0.68;
    state.emit('rail', { x: ball.x, y: ball.y, z: ball.z, speed: Math.abs(ball.vx) });
  } else if (ball.x > RAIL_LIMIT) {
    ball.x = RAIL_LIMIT;
    ball.vx = -Math.abs(ball.vx) * 0.68;
    state.emit('rail', { x: ball.x, y: ball.y, z: ball.z, speed: Math.abs(ball.vx) });
  }

  // Swept-sphere check against every ring opening
  const hitRing = checkSweptRings(x0, y0, z0, ball.x, ball.y, ball.z);
  if (hitRing >= 0) {
    scoreInRing(state, ball, hitRing);
    return;
  }

  // Cushioned backstop baffle behind top of board (keeps fast throws in play!)
  if (ball.z < BACKSTOP_Z + BALL_R) {
    ball.z = BACKSTOP_Z + BALL_R;
    ball.vz = Math.abs(ball.vz) * 0.24;
    ball.vy = Math.min(ball.vy, 0.15);
    ball.vx *= 0.6;
    state.emit('thud', { x: ball.x, y: ball.y, z: ball.z, speed: 0.7 });
  }

  // Check contact with the angled target board plane
  boardCoords(ball.y, ball.z, _bc1);
  if (_bc1.s >= -0.02 && _bc1.s <= BOARD_LEN + 0.05 && _bc1.d <= BALL_R) {
    // Check if near any ring's forgiving funnel rim -> pull into the hole!
    for (let i = 0; i < RINGS.length; i++) {
      const r = RINGS[i];
      const dist = Math.hypot(ball.x - r.x, _bc1.s - r.s);
      if (dist <= r.funnelR) {
        scoreInRing(state, ball, i);
        return;
      }
    }

    // Landed on wooden board between rings -> damp normal bounce and roll down board!
    const vDotN = ball.vy * BOARD_COS + ball.vz * BOARD_SIN;
    if (vDotN < 0) {
      // Project position onto board surface
      const push = BALL_R - _bc1.d;
      ball.y += push * BOARD_COS;
      ball.z += push * BOARD_SIN;
      // Gently damped bounce so ball settles onto the board and can funnel into a lower ring
      const rest = 0.22;
      ball.vy -= (1 + rest) * vDotN * BOARD_COS;
      ball.vz -= (1 + rest) * vDotN * BOARD_SIN;
      ball.vx *= 0.78;
      if (-vDotN > 0.3) state.emit('thud', { x: ball.x, y: ball.y, z: ball.z, speed: -vDotN });
    }
    ball.mode = 'board';
    return;
  }

  // Fell into the gap below the ramp/board -> clean gutter despawn
  if (ball.y < -0.08 || ball.z > Z_RAMP_END + 0.06) {
    sendToGutter(state, ball);
  }
}

function stepBoardBall(state, ball, dt) {
  const x0 = ball.x;
  const y0 = ball.y;
  const z0 = ball.z;

  // Roll along the tilted target board surface under gravity
  boardCoords(ball.y, ball.z, _bc0);
  // Tangential speed along board (+s is up the board)
  let vs = -ball.vz * BOARD_COS + ball.vy * BOARD_SIN;
  let vx = ball.vx;

  // Gravity pulls down the 32° slope (-s direction)
  vs -= GRAVITY * BOARD_SIN * 0.9 * dt;
  vs *= Math.exp(-0.55 * dt);
  vx *= Math.exp(-0.55 * dt);

  // Forgiving funnel rim pull when rolling near any ring collar!
  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i];
    const dx = r.x - ball.x;
    const ds = r.s - _bc0.s;
    const dist = Math.hypot(dx, ds);
    if (dist <= r.holeR * 0.98) {
      scoreInRing(state, ball, i);
      return;
    }
    if (dist <= r.funnelR + 0.014 && dist > 1e-4) {
      // Smooth inward funnel pull so lip touches drop in rather than bouncing away
      const pull = (1 - dist / (r.funnelR + 0.014)) * 7.2;
      vx += (dx / dist) * pull * dt;
      vs += (ds / dist) * pull * dt;
    }
  }

  const nextS = _bc0.s + vs * dt;
  const nextX = clamp(ball.x + vx * dt, -BOARD_HALF_W + BALL_R, BOARD_HALF_W - BALL_R);

  // Keep ball seated cleanly on the board surface
  ball.x = nextX;
  ball.y = BOARD_Y0 + nextS * BOARD_SIN + BALL_R * BOARD_COS;
  ball.z = BOARD_Z0 - nextS * BOARD_COS + BALL_R * BOARD_SIN;
  ball.vx = vx;
  ball.vy = vs * BOARD_SIN;
  ball.vz = -vs * BOARD_COS;
  ball.rotX += (ball.vz / BALL_R) * dt;

  // Swept check in case it crossed a ring center during this substep
  const hitRing = checkSweptRings(x0, y0, z0, ball.x, ball.y, ball.z);
  if (hitRing >= 0) {
    scoreInRing(state, ball, hitRing);
    return;
  }

  // Exited bottom of target board -> drops cleanly into side return gutter
  if (nextS < -0.02 || ball.age > MAX_LIVE_TIME - 1.2) {
    sendToGutter(state, ball);
  }
}

function stepChuteBall(state, ball, dt) {
  ball.chuteAge += dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vy -= GRAVITY * 0.8 * dt;
  if (ball.chuteAge >= 0.24) {
    ball.mode = 'off';
  }
}

function stepGutterBall(state, ball, dt) {
  ball.gutterAge += dt;
  const side = ball.x >= 0 ? 1 : -1;
  const targetX = side * (LANE_HALF_W - BALL_R * 0.45);
  ball.x += (targetX - ball.x) * Math.min(1, dt * 7);
  ball.vz = Math.min(1.15, ball.vz + 1.4 * dt);
  ball.z += ball.vz * dt;
  const surf = laneSurface(clamp(ball.z, Z_RAMP_END, state.front + 0.15), _surf);
  ball.y += (surf.y + BALL_R * 0.6 - ball.y) * Math.min(1, dt * 10);
  ball.rotX += (ball.vz / BALL_R) * dt;

  if (ball.gutterAge >= GUTTER_DESPAWN || ball.z > state.front + 0.18) {
    ball.mode = 'off';
    resolveBallFinished(state);
  }
}

/**
 * Advance the Skee-Roll simulation by dt seconds (substepped for deterministic accuracy).
 */
export function stepGameState(state, dt) {
  if (dt <= 0) return;
  const clampedDt = clamp(dt, 0, 0.1);
  state.time += clampedDt;

  // Refill animation for the 3 front rack balls
  for (let i = 0; i < RACK_SLOTS; i++) {
    const slot = state.rack[i];
    if (slot.refill < 1) {
      slot.refill = Math.min(1, slot.refill + clampedDt / RACK_REFILL_TIME);
    }
  }

  // Decay ring flash highlights and rack celebration timer
  for (let i = 0; i < state.ringFlash.length; i++) {
    if (state.ringFlash[i] > 0) {
      state.ringFlash[i] = Math.max(0, state.ringFlash[i] - clampedDt * 2.1);
    }
  }
  if (state.rackCelebrate > 0) {
    state.rackCelebrate = Math.max(0, state.rackCelebrate - clampedDt);
  }

  // Substep ball physics
  const steps = Math.max(1, Math.ceil(clampedDt / SUBSTEP));
  const subDt = clampedDt / steps;
  let maxRollSpeed = 0;

  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < state.balls.length; i++) {
      const b = state.balls[i];
      if (b.mode === 'off' || b.mode === 'held') continue;
      b.age += subDt;

      // Hard anti-stuck safety cap
      if (b.age > MAX_LIVE_TIME && b.mode !== 'chute' && b.mode !== 'gutter') {
        sendToGutter(state, b);
      }

      if (b.mode === 'lane') {
        stepLaneBall(state, b, subDt);
        if (b.mode === 'lane') {
          const sp = Math.hypot(b.vx, b.vz);
          if (sp > maxRollSpeed) maxRollSpeed = sp;
        }
      } else if (b.mode === 'air') {
        stepAirBall(state, b, subDt);
      } else if (b.mode === 'board') {
        stepBoardBall(state, b, subDt);
        if (b.mode === 'board') {
          const sp = Math.hypot(b.vx, b.vz) * 0.65;
          if (sp > maxRollSpeed) maxRollSpeed = sp;
        }
      } else if (b.mode === 'chute') {
        stepChuteBall(state, b, subDt);
      } else if (b.mode === 'gutter') {
        stepGutterBall(state, b, subDt);
        if (b.mode === 'gutter') {
          const sp = Math.abs(b.vz) * 0.45;
          if (sp > maxRollSpeed) maxRollSpeed = sp;
        }
      }
    }
  }

  state.rollSpeed = maxRollSpeed;
}
