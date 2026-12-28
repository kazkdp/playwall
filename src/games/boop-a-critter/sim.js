// Pure gameplay simulation for Boop-a-Critter (zero Three.js, zero per-frame allocations).
// Manages critter lifecycles, normal/helmeted/twin pop-ups, instant comic squash,
// comedic party-horn misses (zero penalty), adaptive pacing, and rising combo scale.
import { clamp, TWIN_PAIRS } from './layout.js';

export const RISE_DUR = 0.22;
export const SQUASH_DUR = 0.28;
export const DAZED_DUR = 1.55;
export const TOOT_DUR = 0.68;
export const DUCK_DUR = 0.20;
export const TWIN_WINDOW = 0.36;
export const SCALE_MAX = 9;
export const SCALE_RESET_IDLE = 3.2;

// Distinct cheerful cartoon palettes for the 7 holes.
export const CRITTER_STYLES = [
  { name: 'gopher', fur: 0xc97b42, belly: 0xffe4b8, nose: 0xff6b8a, cheek: 0xff8fa3, hat: 0xffd233 },
  { name: 'mole', fur: 0x7a5c8a, belly: 0xf2d9ff, nose: 0xff85a1, cheek: 0xff9eb5, hat: 0xf03848 },
  { name: 'chipmunk', fur: 0xd98a36, belly: 0xfff0cc, nose: 0xe84868, cheek: 0xff8c94, hat: 0xffd233 },
  { name: 'berry', fur: 0xd45b7a, belly: 0xffe3ec, nose: 0xffc857, cheek: 0xff8ca8, hat: 0xffd233 },
  { name: 'prairie', fur: 0xb8844c, belly: 0xfff3d4, nose: 0xff6f7d, cheek: 0xff9494, hat: 0xf03848 },
  { name: 'teal', fur: 0x45a0a8, belly: 0xdcf7f5, nose: 0xff708d, cheek: 0xff96aa, hat: 0xffd233 },
  { name: 'cocoa', fur: 0x99613d, belly: 0xfce6c2, nose: 0xff778f, cheek: 0xff95a8, hat: 0xf03848 },
];

// Deterministic PRNG (Mulberry32) so tests can run reproducibly.
function makeRng(seed) {
  if (seed == null) return Math.random;
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSim(fit, { emit = null, seed = null } = {}) {
  const rng = makeRng(seed);
  const holes = fit.holes;

  // Pre-allocated critter slots (one per hole).
  const critters = holes.map((h, i) => ({
    id: i,
    styleIndex: i % CRITTER_STYLES.length,
    state: 'hidden', // hidden | rising | up | dazed | squashed | tooting | ducking
    kind: 'normal',  // normal | helmet | twin
    helmetOn: false,
    helmetColor: CRITTER_STYLES[i % CRITTER_STYLES.length].hat,
    twinGroup: 0,
    twinPartner: -1,
    t: 0,            // time inside current state
    dwell: 2.8,      // stay-up duration before comedic miss
    pop: 0,          // 0 (hidden in hole) .. 1 (fully popped up)
    squash: 0,       // 0 .. 1 impact compression factor
    wiggle: 0,       // giggling/dazed animation phase
    horn: 0,         // 0 .. 1 party horn extension during comedic miss
    sparkle: 0,      // 0 .. 1 excited twin eyes sparkle
    dazedSpin: 0,    // dizzy animation timer after helmet bonk
    lastHitTime: -10,
    cooldown: 0,     // brief rest after retreating before hole can reuse
  }));

  // Active twin pairs waiting for matching double-slap within TWIN_WINDOW.
  const twinRecords = [];
  let nextTwinId = 1;

  // Pre-allocated event payload scratch object to avoid per-frame GC.
  const evScratch = {
    id: 0,
    critter: null,
    hole: null,
    handId: null,
    points: 0,
    score: 0,
    streak: 0,
    scaleStep: 0,
    twin: false,
    helmetColor: 0xffd233,
    partnerId: -1,
  };

  function fire(type, id, extra = null) {
    if (!emit) return;
    evScratch.id = id;
    evScratch.critter = critters[id] || null;
    evScratch.hole = holes[id] || null;
    evScratch.handId = extra?.handId ?? null;
    evScratch.points = extra?.points ?? 0;
    evScratch.score = state.score;
    evScratch.streak = state.streak;
    evScratch.scaleStep = state.scaleStep;
    evScratch.twin = !!extra?.twin;
    evScratch.helmetColor = extra?.helmetColor ?? 0xffd233;
    evScratch.partnerId = extra?.partnerId ?? -1;
    emit(type, evScratch);
  }

  const state = {
    time: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    scaleStep: 0,
    totalBoops: 0,
    helmetBonks: 0,
    twinCombos: 0,
    misses: 0,
    pace: 0.1, // 0 (relaxed) .. 1 (lively carnival rhythm)
    idleSinceHit: 0,
    recentMisses: 0,
    spawnTimer: 0.35, // first critter pops up fast so playable in < 1 second
    twinCelebration: 0,
    critters,
  };

  // Pre-allocated scratch array for choosing free holes without allocating.
  const freeIds = [];

  function countActive() {
    let n = 0;
    for (let i = 0; i < critters.length; i++) {
      if (critters[i].state !== 'hidden') n++;
    }
    return n;
  }

  function collectFree() {
    freeIds.length = 0;
    for (let i = 0; i < critters.length; i++) {
      const c = critters[i];
      if (c.state === 'hidden' && c.cooldown <= 0) freeIds.push(i);
    }
    return freeIds;
  }

  function dwellForPace(kind) {
    // Generous dwell when relaxed, brisker at high pace; never punishing.
    const base = 3.25 - state.pace * 1.25;
    if (kind === 'helmet') return base + 0.45;
    if (kind === 'twin') return base + 0.35;
    return base + (rng() - 0.5) * 0.35;
  }

  function nextSpawnDelay() {
    const base = 1.12 - state.pace * 0.58;
    return clamp(base + (rng() - 0.5) * 0.22, 0.46, 1.3);
  }

  function spawnCritter(id, kind, twinGroup = 0, twinPartner = -1) {
    const c = critters[id];
    c.state = 'rising';
    c.kind = kind;
    c.helmetOn = kind === 'helmet';
    c.helmetColor = rng() < 0.55 ? 0xffd233 : 0xe8313f;
    c.twinGroup = twinGroup;
    c.twinPartner = twinPartner;
    c.t = 0;
    c.dwell = dwellForPace(kind);
    c.pop = 0;
    c.squash = 0;
    c.wiggle = 0;
    c.horn = 0;
    c.sparkle = kind === 'twin' ? 1 : 0;
    c.dazedSpin = 0;
    c.cooldown = 0;
    fire('pop', id, { twin: kind === 'twin', helmetColor: c.helmetColor, partnerId: twinPartner });
  }

  function spawnWave() {
    const active = countActive();
    const maxActive = state.pace < 0.28 ? 2 : state.pace < 0.65 ? 3 : 4;
    if (active >= maxActive) return false;

    const free = collectFree();
    if (free.length === 0) return false;

    // Early spawns are simple normal critters so the player learns in 2 seconds.
    const canHelmet = state.totalBoops >= 2 || state.pace >= 0.22;
    const canTwin = (state.totalBoops >= 4 || state.pace >= 0.32) && active + 2 <= maxActive && free.length >= 2;

    // Try a Twin Pop-Up on two neighboring holes.
    const twinChance = canTwin ? 0.22 + state.pace * 0.14 : 0;
    if (canTwin && rng() < twinChance) {
      // Pick a random valid neighboring pair where both holes are free.
      const start = Math.floor(rng() * TWIN_PAIRS.length);
      for (let k = 0; k < TWIN_PAIRS.length; k++) {
        const pair = TWIN_PAIRS[(start + k) % TWIN_PAIRS.length];
        const a = critters[pair[0]];
        const b = critters[pair[1]];
        if (a.state === 'hidden' && a.cooldown <= 0 && b.state === 'hidden' && b.cooldown <= 0) {
          const gid = nextTwinId++;
          spawnCritter(pair[0], 'twin', gid, pair[1]);
          spawnCritter(pair[1], 'twin', gid, pair[0]);
          return true;
        }
      }
    }

    // Single critter: normal or helmeted.
    const pickIdx = free[Math.floor(rng() * free.length)];
    const helmetChance = canHelmet ? 0.22 + state.pace * 0.10 : 0;
    const kind = rng() < helmetChance ? 'helmet' : 'normal';
    spawnCritter(pickIdx, kind, 0, -1);
    return true;
  }

  function registerTwinSlap(c, handId) {
    if (!c.twinGroup) return false;
    // Check if the partner in this twin group was slapped within TWIN_WINDOW.
    for (let i = twinRecords.length - 1; i >= 0; i--) {
      const rec = twinRecords[i];
      if (rec.group === c.twinGroup && rec.id !== c.id) {
        const dt = state.time - rec.time;
        twinRecords.splice(i, 1);
        if (dt <= TWIN_WINDOW) {
          state.twinCombos++;
          state.score += 2;
          state.pace = clamp(state.pace + 0.1, 0.05, 1);
          state.twinCelebration = 1.0;
          fire('twin', c.id, { handId, points: 2, twin: true, partnerId: rec.id });
          return true;
        }
        return false;
      }
    }
    twinRecords.push({ group: c.twinGroup, id: c.id, time: state.time });
    if (twinRecords.length > 8) twinRecords.shift();
    return false;
  }

  // Test if a hole is currently slappable.
  function isSlappable(id) {
    const c = critters[id];
    if (!c) return false;
    if (c.state === 'up' || c.state === 'dazed') return true;
    // Allow slapping once critter has emerged past 45% of its rise so fast players feel snappy response.
    if (c.state === 'rising' && c.pop >= 0.45) return true;
    return false;
  }

  // Apply a bare-hand slap to hole `id`. Returns result tag or null if ignored.
  function slap(id, handId = 'right') {
    if (!isSlappable(id)) return null;
    const c = critters[id];

    state.idleSinceHit = 0;
    state.recentMisses = 0;
    c.lastHitTime = state.time;

    // Helmeted critter: 1st slap pops helmet off with comic BONK, stays up dazed!
    if (c.kind === 'helmet' && c.helmetOn) {
      c.helmetOn = false;
      c.state = 'dazed';
      c.t = 0;
      c.pop = 1;
      c.squash = 0.42; // brief shock jolt
      c.dazedSpin = 0;
      state.helmetBonks++;
      fire('bonk', id, { handId, helmetColor: c.helmetColor });
      return 'bonk';
    }

    // Normal, dazed (2nd hit on helmeted), or twin critter -> instant comic squash!
    const wasDazed = c.state === 'dazed';
    const points = wasDazed ? 2 : 1;
    c.state = 'squashed';
    c.t = 0;
    c.squash = 1.0;
    c.horn = 0;

    state.totalBoops++;
    state.score += points;
    state.streak++;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    state.scaleStep = Math.min(SCALE_MAX, state.scaleStep + 1);
    state.pace = clamp(state.pace + (wasDazed ? 0.085 : 0.065), 0.05, 1);

    fire('boop', id, { handId, points, twin: c.kind === 'twin' });

    if (c.kind === 'twin') {
      registerTwinSlap(c, handId);
    }

    return wasDazed ? 'bonus' : 'boop';
  }

  function step(rawDt) {
    const dt = clamp(rawDt, 0, 0.1);
    state.time += dt;
    state.idleSinceHit += dt;
    state.twinCelebration = Math.max(0, state.twinCelebration - dt * 1.4);

    // Gently reset rising musical scale after a comfortable pause.
    if (state.idleSinceHit > SCALE_RESET_IDLE && state.scaleStep > 0) {
      state.scaleStep = 0;
    }

    // Adaptive pacing: ease cadence back down gently if player pauses.
    if (state.idleSinceHit > 3.8) {
      state.pace = Math.max(0.08, state.pace - dt * 0.09);
    }

    // Prune expired twin slap records.
    for (let i = twinRecords.length - 1; i >= 0; i--) {
      if (state.time - twinRecords[i].time > TWIN_WINDOW + 0.2) {
        twinRecords.splice(i, 1);
      }
    }

    // Step each critter state machine.
    for (let i = 0; i < critters.length; i++) {
      const c = critters[i];
      if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);

      if (c.state === 'hidden') {
        c.pop = 0;
        c.squash = 0;
        c.horn = 0;
        c.sparkle = 0;
        continue;
      }

      c.t += dt;

      if (c.state === 'rising') {
        const u = clamp(c.t / RISE_DUR, 0, 1);
        // Snappy pop-out overshoot curve
        const back = 1 + 1.45 * Math.pow(u - 1, 3) + 0.45 * Math.pow(u - 1, 2);
        c.pop = clamp(back, 0, 1.08);
        c.wiggle += dt * 7;
        if (u >= 1) {
          c.state = 'up';
          c.t = 0;
          c.pop = 1;
        }
      } else if (c.state === 'up') {
        c.pop = 1 + 0.03 * Math.sin(c.t * 6.5 + i);
        c.wiggle += dt * 5.2;
        if (c.t >= c.dwell) {
          // Comedic miss: zero penalty! Blows squeaky party horn and wiggles cheekily.
          c.state = 'tooting';
          c.t = 0;
          c.horn = 0;
          state.misses++;
          state.recentMisses++;
          state.streak = 0;
          // Ease pacing gently if player misses several in a row.
          if (state.recentMisses >= 2) {
            state.pace = Math.max(0.08, state.pace - 0.14);
          }
          fire('toot', i);
        }
      } else if (c.state === 'dazed') {
        // Helmet popped off: stays popped up ~1.5 s with wide startled eyes & wobble.
        c.dazedSpin += dt * 11;
        c.squash = Math.max(0, c.squash - dt * 2.8);
        c.pop = 1 + 0.04 * Math.sin(c.t * 14);
        c.wiggle += dt * 14;
        if (c.t >= DAZED_DUR) {
          c.state = 'ducking';
          c.t = 0;
        }
      } else if (c.state === 'squashed') {
        // Instant comic squash + snappy elastic bounce, then zips smoothly down.
        const u = clamp(c.t / SQUASH_DUR, 0, 1);
        if (u < 0.38) {
          // Hold squashed flat with elastic ring bounce
          const k = u / 0.38;
          c.squash = 1 - 0.22 * Math.sin(k * Math.PI);
          c.pop = 0.85 * (1 - 0.3 * k);
        } else {
          // Zip down into hole
          const k = (u - 0.38) / 0.62;
          c.squash = Math.max(0, 0.85 * (1 - k));
          c.pop = Math.max(0, 0.6 * (1 - k * k));
        }
        if (u >= 1) {
          c.state = 'hidden';
          c.t = 0;
          c.pop = 0;
          c.squash = 0;
          c.twinGroup = 0;
          c.twinPartner = -1;
          c.cooldown = 0.45;
        }
      } else if (c.state === 'tooting') {
        // Blows quick party horn (0..0.42 s), giggles, then ducks cleanly into hole.
        const u = clamp(c.t / TOOT_DUR, 0, 1);
        c.wiggle += dt * 22;
        if (u < 0.62) {
          const k = u / 0.62;
          c.horn = Math.sin(clamp(k * 1.35, 0, 1) * Math.PI);
          c.pop = 1 + 0.06 * Math.sin(k * Math.PI * 3);
        } else {
          const k = (u - 0.62) / 0.38;
          c.horn = 0;
          c.pop = Math.max(0, 1 - k * k);
        }
        if (u >= 1) {
          c.state = 'hidden';
          c.t = 0;
          c.pop = 0;
          c.horn = 0;
          c.twinGroup = 0;
          c.twinPartner = -1;
          c.cooldown = 0.5;
        }
      } else if (c.state === 'ducking') {
        const u = clamp(c.t / DUCK_DUR, 0, 1);
        c.pop = Math.max(0, 1 - u * u);
        c.wiggle += dt * 10;
        if (u >= 1) {
          c.state = 'hidden';
          c.t = 0;
          c.pop = 0;
          c.twinGroup = 0;
          c.twinPartner = -1;
          c.cooldown = 0.45;
        }
      }
    }

    // Spawn rhythm controller: never leaves the board empty for long.
    state.spawnTimer -= dt;
    const activeNow = countActive();
    if (activeNow === 0 && state.spawnTimer > 0.38) {
      state.spawnTimer = 0.38;
    }
    if (state.spawnTimer <= 0) {
      const spawned = spawnWave();
      state.spawnTimer = spawned ? nextSpawnDelay() : 0.28;
    }
  }

  return {
    state,
    step,
    slap,
    isSlappable,
    spawnCritter, // exposed for deterministic unit tests
  };
}
