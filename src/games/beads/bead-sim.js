// Zero-allocation 14,000-bead Structure-of-Arrays (SoA) sensory physics engine.
// Engineered for locked 90 Hz on Meta Quest 3:
// - 3-tier mixed bead sizes (seed pearls, medium sensory beads, chunky hero marbles)
//   + 22% mirror-metallic chrome mix + volumetric depth AO.
// - Sleeping wall-bead culling: settled wall beads offload breathing to the vertex shader
//   (zero CPU cost at rest) and wake instantly when hands or shockwaves approach.
// - 4 flagship modes with smooth 0.8 s swarm morphs:
//   0: DIP & SCOOP — slow-closing finger trenches, radial touch shockwaves, 750-bead fist scoops,
//      hand-to-hand catching/pouring, two-fist marble fountain clash, real furniture/floor bounces.
//   1: MAGIC DIP — hold hand > 0.30 s to coat 900 mixed beads across all tracked joints;
//      two-hand rubbing sheds clacking rain; shake (> 1.3 m/s) or clap bursts into shower.
//   2: FLOATING CLOUD — buoyant zero-G 14k cloud, two-hand magnetic energy ribbon between
//      open palms, double-fist binary galaxy vortex, fist-to-open snap analytical ripples.
//   3: BEAD WATERFALL — continuous 14k marble curtain, single-palm deflectors, two-hand
//      brimming overflowing marble bowl that tilts to pour onto real furniture/floor.

export const BEAD_COUNT = 14000;

export const MODE_DIP_SCOOP = 0;
export const MODE_MAGIC_DIP = 1;
export const MODE_CLOUD = 2;
export const MODE_WATERFALL = 3;

const ST_WALL = 0;
const ST_SCOOPED = 1;
const ST_SPILLED = 2;
const ST_RETURNING = 3;
const ST_COATED = 4;
const ST_CLOUD = 5;
const ST_WATERFALL = 6;

const HEAD_REPEL_R = 0.48;      // 0.48 m eye-comfort repulsion bubble around player.head
const MAX_SCOOP_PER_HAND = 750; // Mode 1 lush fist scoop capacity
const MAX_COAT_PER_HAND = 900;  // Mode 2 dense Magic Dip coat capacity per hand
const DIP_LATCH_TIME = 0.30;    // Hold inside wall > 0.30 s to coat
const SHAKE_BLAST_SPEED = 1.3;  // m/s brisk shake blasts coated beads off
const GRAVITY_SPILL = -5.4;
const GRAVITY_WATERFALL = -2.65;

// Fast deterministic Mulberry32 PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBeadSim({
  PW,
  PH,
  floorY = -1.35,
  onBounce = null,
  onPourClack = null,
  onRipple = null,
  onCoatBurst = null,
  onFistClash = null,
}) {
  const N = BEAD_COUNT;
  const rng = mulberry32(20261214);

  // Pre-allocated flat typed arrays (ZERO per-frame heap allocations)
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const restPos = new Float32Array(N * 3);
  const cloudRest = new Float32Array(N * 3);
  const size = new Float32Array(N);
  // Static GPU attribute uploaded ONCE: [radius, colorMix, metalMix, depthAO]
  const staticData = new Float32Array(N * 4);
  // Dynamic GPU attribute uploaded in place: [exciteShimmer, scaleAlpha, sleepPhase]
  const dynData = new Float32Array(N * 3);

  const state = new Uint8Array(N);
  const awake = new Uint8Array(N);        // 0 = sleeping on GPU breath, 1 = active CPU sim
  const trenchHold = new Float32Array(N); // slow-closing finger valley timer
  const excite = new Float32Array(N);     // 0..1 touch-wake prismatic excitement
  const attachedHand = new Int8Array(N);
  const attachedJoint = new Uint8Array(N);
  const localOffset = new Float32Array(N * 3);
  const returnTimer = new Float32Array(N);
  const phase = new Float32Array(N);
  const phaseSin = new Float32Array(N);
  const phaseCos = new Float32Array(N);
  const phaseSin13 = new Float32Array(N);
  const phaseCos13 = new Float32Array(N);

  // Wall cushion bounds (~92% of PW x PH, protruding +0.02 m to +0.24 m into open room air)
  const cushionHalfW = PW * 0.46;
  const cushionHalfH = PH * 0.46;
  const zMin = 0.022;
  const zMax = 0.238;

  // Stratified 10-layer mixed-size packing so 14,000 beads look unbelievably thick and lush
  const aspect = Math.max(0.5, PW / Math.max(0.3, PH));
  const layers = 10;
  const perLayer = Math.ceil(N / layers);
  const cols = Math.max(16, Math.round(Math.sqrt(perLayer * aspect)));
  const rows = Math.max(16, Math.ceil(perLayer / cols));

  for (let i = 0; i < N; i++) {
    const i3 = i * 3;
    const i4 = i * 4;
    const layer = Math.floor(i / perLayer);
    const inLayer = i - layer * perLayer;
    const row = Math.floor(inLayer / cols);
    const col = inLayer - row * cols;

    const u = ((col + 0.12 + rng() * 0.76) / cols) * 2 - 1;
    const v = ((row + 0.12 + rng() * 0.76) / rows) * 2 - 1;
    const rx = Math.max(-cushionHalfW, Math.min(cushionHalfW, u * cushionHalfW));
    const ry = Math.max(-cushionHalfH, Math.min(cushionHalfH, v * cushionHalfH));

    // Pillowed front cushion contour
    const edgeDist = Math.max(Math.abs(u), Math.abs(v));
    const pillow = 1 - Math.max(0, edgeDist - 0.76) * 0.92;
    const layerFrac = (layer + rng()) / layers;
    const rz = zMin + layerFrac * (zMax - zMin) * (0.64 + 0.36 * pillow);

    restPos[i3] = rx;
    restPos[i3 + 1] = ry;
    restPos[i3 + 2] = rz;

    pos[i3] = rx;
    pos[i3 + 1] = ry;
    pos[i3 + 2] = rz;

    // Buoyant zero-G cloud layout hovering at comfortable chest/arm height (z = +0.25..+0.95 m)
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const rShell = Math.cbrt(rng());
    const cloudSpanX = Math.min(0.86, Math.max(0.44, PW * 0.54));
    const cloudSpanY = Math.min(0.56, Math.max(0.32, PH * 0.44));
    cloudRest[i3] = Math.sin(phi) * Math.cos(theta) * rShell * cloudSpanX;
    cloudRest[i3 + 1] = Math.cos(phi) * rShell * cloudSpanY - PH * 0.04;
    cloudRest[i3 + 2] = 0.60 + Math.sin(phi) * Math.sin(theta) * rShell * 0.34;

    // 3-tier mixed physical bead diameters:
    // ~32% fine seed pearls (0.76-1.04 cm), ~50% medium beads (1.12-1.52 cm), ~18% chunky hero marbles (1.60-2.04 cm)
    const tierRoll = rng();
    let rad;
    if (tierRoll < 0.32) {
      rad = 0.0038 + rng() * 0.0014;
    } else if (tierRoll < 0.82) {
      rad = 0.0056 + rng() * 0.0020;
    } else {
      rad = 0.0080 + rng() * 0.0022;
    }
    size[i] = rad;

    // Organic jewel swirl across wall + 22% mirror-chrome metallic accent beads!
    const cm = Math.max(0, Math.min(1,
      0.5 + 0.30 * Math.sin(u * 2.5 + v * 1.7) + 0.16 * (layerFrac - 0.5) + (rng() - 0.5) * 0.24
    ));
    const metalMix = rng() < 0.22 ? (0.82 + rng() * 0.18) : (rng() * 0.08);
    const depthAO = Math.max(0, Math.min(1, (rz - zMin) / (zMax - zMin)));
    const ph = 0.15 + rng() * 6.13; // Strictly > 0 so sleepPhase > 0 means GPU breathing active!

    staticData[i4] = rad;
    staticData[i4 + 1] = cm;
    staticData[i4 + 2] = metalMix;
    staticData[i4 + 3] = depthAO;

    phase[i] = ph;
    phaseSin[i] = Math.sin(ph);
    phaseCos[i] = Math.cos(ph);
    phaseSin13[i] = Math.sin(ph * 1.3);
    phaseCos13[i] = Math.cos(ph * 1.3);
    dynData[i3] = 0;      // exciteShimmer
    dynData[i3 + 1] = 1.0; // scaleAlpha
    dynData[i3 + 2] = ph;  // sleeping on wall -> GPU vertex shader breathes!

    state[i] = ST_WALL;
    awake[i] = 0;
    trenchHold[i] = 0;
    excite[i] = 0;
    attachedHand[i] = -1;
    attachedJoint[i] = 0;
    returnTimer[i] = 0;
  }

  let mode = MODE_DIP_SCOOP;
  let morphTimer = 0;
  let curFloorY = floorY;

  // Lightweight horizontal furniture collision AABBs (wall-local)
  const furniture = [];

  // Active Mode 3 Cloud analytical ripple waves (pre-allocated pool of 3)
  const ripples = [
    { active: false, x: 0, y: 0, z: 0, r: 0, maxR: 1.08, t: 0, dur: 0.85 },
    { active: false, x: 0, y: 0, z: 0, r: 0, maxR: 1.08, t: 0, dur: 0.85 },
    { active: false, x: 0, y: 0, z: 0, r: 0, maxR: 1.08, t: 0, dur: 0.85 },
  ];

  // Active Wall touch-compression shockwaves (Modes 1 & 2, pre-allocated pool of 4)
  const wallWaves = [
    { active: false, x: 0, y: 0, z: 0, r: 0, maxR: 0.56, t: 0, dur: 0.56 },
    { active: false, x: 0, y: 0, z: 0, r: 0, maxR: 0.56, t: 0, dur: 0.56 },
    { active: false, x: 0, y: 0, z: 0, r: 0, maxR: 0.56, t: 0, dur: 0.56 },
    { active: false, x: 0, y: 0, z: 0, r: 0, maxR: 0.56, t: 0, dur: 0.56 },
  ];

  // Pre-allocated per-hand counters & gesture cooldowns
  const handScoopCount = new Int32Array(3);
  const handCoatCount = new Int32Array(3);
  const handInsideHits = new Int32Array(3);
  const waveCooldown = new Float32Array(3);
  let fistClashCooldown = 0;
  let dripAccumulator = 0;
  let rubAccumulator = 0;

  function emitRipple(x, y, z) {
    let slot = ripples[0];
    for (let i = 0; i < ripples.length; i++) {
      if (!ripples[i].active) { slot = ripples[i]; break; }
      if (ripples[i].t > slot.t) slot = ripples[i];
    }
    slot.active = true;
    slot.x = x; slot.y = y; slot.z = z;
    slot.r = 0.06;
    slot.t = 0;
    onRipple?.(x, y, z);
  }

  function emitWallWave(x, y, z) {
    let slot = wallWaves[0];
    for (let i = 0; i < wallWaves.length; i++) {
      if (!wallWaves[i].active) { slot = wallWaves[i]; break; }
      if (wallWaves[i].t > slot.t) slot = wallWaves[i];
    }
    slot.active = true;
    slot.x = x; slot.y = y; slot.z = z;
    slot.r = 0.04;
    slot.t = 0;
  }

  function releaseHandBeads(handIdx, modeType, vx, vy, vz, burstSpeed = 0) {
    let released = 0;
    for (let i = 0; i < N; i++) {
      if (attachedHand[i] !== handIdx) continue;
      if (modeType === ST_SCOOPED && state[i] !== ST_SCOOPED) continue;
      if (modeType === ST_COATED && state[i] !== ST_COATED) continue;
      const i3 = i * 3;
      state[i] = ST_SPILLED;
      awake[i] = 1;
      dynData[i3 + 2] = 0;
      attachedHand[i] = -1;
      returnTimer[i] = 3.0 + ((i * 2654435761 >>> 0) / 4294967296) * 2.0; // 3.0..5.0 s
      excite[i] = Math.min(1.0, excite[i] + (burstSpeed > 0 ? 0.95 : 0.45));

      const lx = localOffset[i3];
      const ly = localOffset[i3 + 1];
      const lz = localOffset[i3 + 2];
      const lLen = Math.hypot(lx, ly, lz) + 1e-4;
      const spread = burstSpeed > 0 ? burstSpeed * (0.55 + (i % 7) * 0.12) : 0.24;
      vel[i3] = vx * 0.72 + (lx / lLen) * spread;
      vel[i3 + 1] = vy * 0.72 + (ly / lLen) * spread + (burstSpeed > 0 ? 0.55 : -0.16);
      vel[i3 + 2] = vz * 0.72 + (lz / lLen) * spread + (burstSpeed > 0 ? 0.36 : 0.14);
      released++;
    }
    return released;
  }

  function setMode(nextMode) {
    const m = Math.max(0, Math.min(3, nextMode | 0));
    if (m === mode) return;
    mode = m;
    morphTimer = 0.80; // Smooth 0.8 s swarm morph between modes

    handScoopCount.fill(0);
    handCoatCount.fill(0);

    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      attachedHand[i] = -1;
      trenchHold[i] = 0;
      excite[i] = 0.55;
      awake[i] = 1;
      dynData[i3 + 2] = 0; // CPU takes over during morph

      if (m === MODE_DIP_SCOOP || m === MODE_MAGIC_DIP) {
        state[i] = ST_WALL;
        vel[i3] *= 0.35;
        vel[i3 + 1] *= 0.35;
        vel[i3 + 2] *= 0.35;
      } else if (m === MODE_CLOUD) {
        state[i] = ST_CLOUD;
        vel[i3] += (cloudRest[i3] - pos[i3]) * 1.45;
        vel[i3 + 1] += (cloudRest[i3 + 1] - pos[i3 + 1]) * 1.45;
        vel[i3 + 2] += (cloudRest[i3 + 2] - pos[i3 + 2]) * 1.45;
      } else if (m === MODE_WATERFALL) {
        state[i] = ST_WATERFALL;
        returnTimer[i] = 0;
        vel[i3] *= 0.25;
        vel[i3 + 1] = -0.35 - ((i * 19) % 17) * 0.045;
        vel[i3 + 2] *= 0.25;
      }
    }
  }

  function setFloorY(y) {
    curFloorY = y;
  }

  function setFurniture(list) {
    furniture.length = 0;
    for (let i = 0; i < list.length && i < 12; i++) {
      furniture.push(list[i]);
    }
  }

  function collideSurfaces(i3, rad, dt, bounceRestitution) {
    let px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
    let vx = vel[i3], vy = vel[i3 + 1], vz = vel[i3 + 2];
    let bounced = false;
    let impact = 0;

    // 1. Real scanned horizontal furniture surfaces (tables, couches, desks)
    const fLen = furniture.length;
    for (let f = 0; f < fLen; f++) {
      const box = furniture[f];
      if (px >= box.minX - rad && px <= box.maxX + rad && pz >= box.minZ - rad && pz <= box.maxZ + rad) {
        const top = box.maxY + rad;
        if (py <= top && py >= box.maxY - 0.09 && vy < 0) {
          impact = -vy;
          py = top;
          vy = impact > 0.22 ? impact * bounceRestitution : 0;
          const rollFric = Math.exp(-3.0 * dt);
          vx *= rollFric;
          vz *= rollFric;
          bounced = true;
          break;
        }
      }
    }

    // 2. Real room floor (`floorY`)
    const floorTop = curFloorY + rad;
    if (py <= floorTop) {
      if (vy < -0.20) {
        impact = Math.max(impact, -vy);
        vy = -vy * bounceRestitution;
        bounced = true;
      } else {
        vy = 0;
      }
      py = floorTop;
      const rollFric = Math.exp(-3.4 * dt);
      vx *= rollFric;
      vz *= rollFric;
    }

    // Keep beads in front of physical drywall
    if (pz < zMin) {
      pz = zMin;
      if (vz < 0) vz = -vz * 0.35;
    }

    pos[i3] = px; pos[i3 + 1] = py; pos[i3 + 2] = pz;
    vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;

    if (bounced && impact > 0.42 && onBounce) {
      const sizeNorm = Math.max(0, Math.min(1, (rad - 0.0038) / 0.0064));
      onBounce(px, py, pz, impact, sizeNorm);
    }
    return bounced;
  }

  // Reusable per-frame active hand array (zero allocations)
  const activeHands = [];

  function step(dt, time, tracker, headX, headY, headZ) {
    const hDt = Math.min(dt, 0.033);
    if (morphTimer > 0) morphTimer = Math.max(0, morphTimer - hDt);
    const morphBoost = morphTimer > 0 ? 1 + (morphTimer / 0.80) * 2.3 : 1.0;
    if (fistClashCooldown > 0) fistClashCooldown = Math.max(0, fistClashCooldown - hDt);

    activeHands.length = 0;
    for (let s = 0; s < 2; s++) {
      if (waveCooldown[s] > 0) waveCooldown[s] = Math.max(0, waveCooldown[s] - hDt);
      if (tracker.slots[s].active) activeHands.push(tracker.slots[s]);
    }
    if (waveCooldown[2] > 0) waveCooldown[2] = Math.max(0, waveCooldown[2] - hDt);
    if (tracker.desktopSlot.active) activeHands.push(tracker.desktopSlot);

    handInsideHits.fill(0);
    handScoopCount.fill(0);
    handCoatCount.fill(0);

    for (let i = 0; i < N; i++) {
      const h = attachedHand[i];
      if (h >= 0 && h < 3) {
        if (state[i] === ST_SCOOPED) handScoopCount[h]++;
        else if (state[i] === ST_COATED) handCoatCount[h]++;
      }
    }

    const leftH = tracker.slots[0];
    const rightH = tracker.slots[1];
    const bothXR = leftH.active && rightH.active;
    let palmDist = 99;
    let midPalmX = 0, midPalmY = 0, midPalmZ = 0;
    if (bothXR) {
      palmDist = Math.hypot(
        leftH.palmX - rightH.palmX,
        leftH.palmY - rightH.palmY,
        leftH.palmZ - rightH.palmZ,
      );
      midPalmX = (leftH.palmX + rightH.palmX) * 0.5;
      midPalmY = (leftH.palmY + rightH.palmY) * 0.5;
      midPalmZ = (leftH.palmZ + rightH.palmZ) * 0.5;
    }

    // ---- Pre-step gesture & two-hand triggers ----
    for (let hi = 0; hi < activeHands.length; hi++) {
      const hand = activeHands[hi];
      const hIdx = hand.index;
      const inWallNow =
        Math.abs(hand.palmX) < cushionHalfW + 0.09 &&
        Math.abs(hand.palmY) < cushionHalfH + 0.09 &&
        hand.palmZ > -0.05 && hand.palmZ < zMax + 0.10;
      hand.inWall = inWallNow;

      // Brisk poke or swipe inside bead wall launches an expanding compression & shimmer shockwave!
      if ((mode === MODE_DIP_SCOOP || mode === MODE_MAGIC_DIP) && inWallNow && hand.speed > 0.52 && waveCooldown[hIdx] <= 0) {
        emitWallWave(hand.palmX, hand.palmY, Math.max(0.06, hand.palmZ));
        waveCooldown[hIdx] = 0.22;
      }

      // Mode 1: Opening fist spills scooped handful with crisp marble cascade
      if (mode === MODE_DIP_SCOOP && hand.justOpenedFist && handScoopCount[hIdx] > 0) {
        const count = releaseHandBeads(hIdx, ST_SCOOPED, hand.vx, hand.vy, hand.vz, 0);
        handScoopCount[hIdx] = 0;
        if (count > 20) onPourClack?.(4, 0.72, hIdx);
      }

      // Mode 2: Hold hand inside wall > 0.30 s to coat; brisk shake blasts off
      if (mode === MODE_MAGIC_DIP) {
        if (inWallNow) {
          hand.dipTimer += hDt;
        } else {
          hand.dipTimer = Math.max(0, hand.dipTimer - hDt * 2.0);
        }
        if (handCoatCount[hIdx] > 0 && hand.speed > SHAKE_BLAST_SPEED && !inWallNow) {
          releaseHandBeads(hIdx, ST_COATED, hand.vx, hand.vy, hand.vz, 1.55);
          handCoatCount[hIdx] = 0;
          hand.dipTimer = 0;
          onCoatBurst?.(hand.palmX, hand.palmY, hand.palmZ, hIdx);
        }
      } else {
        hand.dipTimer = 0;
      }

      // Mode 3: Snapping from fist to wide-open palm emits smooth analytical ripple wave
      if (mode === MODE_CLOUD && hand.snappedOpen) {
        emitRipple(hand.palmX, hand.palmY, hand.palmZ);
      }
    }

    // Mode 1: Bumping two scooped fists together explodes BOTH into a joyful clacking marble fountain!
    if (
      mode === MODE_DIP_SCOOP && bothXR && fistClashCooldown <= 0 &&
      palmDist < 0.145 && handScoopCount[0] > 30 && handScoopCount[1] > 30
    ) {
      fistClashCooldown = 0.55;
      releaseHandBeads(0, ST_SCOOPED, leftH.vx * 0.4, 0.95, 0.35, 1.75);
      releaseHandBeads(1, ST_SCOOPED, rightH.vx * 0.4, 0.95, 0.35, 1.75);
      handScoopCount[0] = 0;
      handScoopCount[1] = 0;
      onFistClash?.(midPalmX, midPalmY, midPalmZ);
    }

    // Release scoops/coats if a hand disappeared past its 150 ms grace period
    for (let s = 0; s < 3; s++) {
      const slot = s < 2 ? tracker.slots[s] : tracker.desktopSlot;
      if (!slot.active) {
        if (handScoopCount[s] > 0) {
          releaseHandBeads(s, ST_SCOOPED, 0, -0.2, 0.15, 0);
          handScoopCount[s] = 0;
        }
        if (handCoatCount[s] > 0) {
          releaseHandBeads(s, ST_COATED, 0, -0.2, 0.15, 0.45);
          handCoatCount[s] = 0;
        }
      }
    }

    // Mode 2: Clapping both hands together blasts coated beads off BOTH hands!
    if (mode === MODE_MAGIC_DIP && tracker.clapped && (handCoatCount[0] > 0 || handCoatCount[1] > 0)) {
      releaseHandBeads(0, ST_COATED, leftH.vx * 0.5, 0.65, 0.42, 1.75);
      releaseHandBeads(1, ST_COATED, rightH.vx * 0.5, 0.65, 0.42, 1.75);
      handCoatCount[0] = 0;
      handCoatCount[1] = 0;
      leftH.dipTimer = 0;
      rightH.dipTimer = 0;
      onCoatBurst?.(midPalmX, midPalmY, midPalmZ, -1);
    }

    // Mode 2: Rubbing two coated hands together sheds a lively stream of clacking marbles!
    const rubbingCoated =
      mode === MODE_MAGIC_DIP && bothXR && palmDist < 0.17 &&
      (handCoatCount[0] > 0 || handCoatCount[1] > 0) && (leftH.speed + rightH.speed) > 0.28;
    let rubDropsAllowed = 0;
    if (rubbingCoated) {
      rubAccumulator += hDt * 45;
      rubDropsAllowed = Math.floor(rubAccumulator);
      if (rubDropsAllowed > 0) {
        rubAccumulator -= rubDropsAllowed;
        onPourClack?.(2, 0.58, -1);
      }
    }

    // Mode 3 Two-Hand Flags: Energy Ribbon (both open) vs Double-Fist Binary Galaxy Vortex (both fists)
    const twoOpenCloud = mode === MODE_CLOUD && bothXR && !leftH.isFist && !rightH.isFist && palmDist > 0.16 && palmDist < 1.35;
    const twoFistCloud = mode === MODE_CLOUD && bothXR && leftH.isFist && rightH.isFist;
    let ribDx = 0, ribDy = 0, ribDz = 0, ribLen = 1;
    if (twoOpenCloud) {
      ribDx = (rightH.palmX - leftH.palmX) / palmDist;
      ribDy = (rightH.palmY - leftH.palmY) / palmDist;
      ribDz = (rightH.palmZ - leftH.palmZ) / palmDist;
      ribLen = palmDist;
    }

    // Mode 4 Two-Hand Brimming Waterfall Bowl (both open palms held close together!)
    const twoHandBowl = mode === MODE_WATERFALL && bothXR && !leftH.isFist && !rightH.isFist && palmDist < 0.29;
    const bowlTiltX = twoHandBowl ? Math.max(-1, Math.min(1, (leftH.palmY - rightH.palmY) * 6.5)) : 0;
    let bowlFillCount = 0;

    // Advance Mode 3 analytical ripple waves
    let hasRipples = false;
    for (let r = 0; r < ripples.length; r++) {
      const rip = ripples[r];
      if (!rip.active) continue;
      rip.t += hDt;
      if (rip.t >= rip.dur) rip.active = false;
      else {
        const u = rip.t / rip.dur;
        rip.r = 0.06 + (1 - (1 - u) * (1 - u)) * (rip.maxR - 0.06);
        hasRipples = true;
      }
    }

    // Advance Wall touch-compression shockwaves (Modes 1 & 2)
    let hasWallWaves = false;
    for (let w = 0; w < wallWaves.length; w++) {
      const ww = wallWaves[w];
      if (!ww.active) continue;
      ww.t += hDt;
      if (ww.t >= ww.dur) ww.active = false;
      else {
        const u = ww.t / ww.dur;
        ww.r = 0.04 + (1 - (1 - u) * (1 - u)) * (ww.maxR - 0.04);
        hasWallWaves = true;
      }
    }

    // Drip budget for Mode 2 slow motion trailing beads
    dripAccumulator += hDt * 15;
    let dripsAllowed = Math.floor(dripAccumulator);
    if (dripsAllowed > 0) dripAccumulator -= dripsAllowed;

    const springWall = 10.5 * morphBoost;
    const dampWall = Math.exp(-5.4 * hDt);
    const dampCloud = Math.exp(-2.2 * hDt);
    const airDragSpill = Math.exp(-0.42 * hDt);
    const airDragWaterfall = Math.exp(-0.34 * hDt);
    const returnDamp = Math.exp(-3.4 * hDt);
    const headR2 = HEAD_REPEL_R * HEAD_REPEL_R;
    const activeHandCount = activeHands.length;
    const exciteDecay = Math.exp(-2.6 * hDt);
    // Hoisted per-frame trig constants (eliminates 42,000 Math.sin/cos calls per frame in Cloud/Wall)
    const sinC1 = Math.sin(time * 0.55), cosC1 = Math.cos(time * 0.55);
    const sinC2 = Math.sin(time * 0.48), cosC2 = Math.cos(time * 0.48);
    const sinC3 = Math.sin(time * 0.42), cosC3 = Math.cos(time * 0.42);
    const sinW1 = Math.sin(time * 1.25), cosW1 = Math.cos(time * 1.25);
    const sinW2 = Math.sin(time * 0.95), cosW2 = Math.cos(time * 0.95);
    const sinR1 = Math.sin(time * 2.5), cosR1 = Math.cos(time * 2.5);
    const sinR2 = Math.sin(time * 2.2), cosR2 = Math.cos(time * 2.2);
    const sinR5 = Math.sin(time * 5.0), cosR5 = Math.cos(time * 5.0);
    const sinV28 = Math.sin(time * 2.8), cosV28 = Math.cos(time * 2.8);
    const sinV22 = Math.sin(time * 2.2), cosV22 = Math.cos(time * 2.2);
    const alphaStep8 = Math.min(1, hDt * 8);
    const alphaStep6 = Math.min(1, hDt * 6);
    const alphaStep75 = Math.min(1, hDt * 7.5);
    let pourCatchCount = 0;
    let pourCatchHand = -1;

    // ---- Main 14,000-Bead Zero-Allocation Physics Loop ----
    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      const st = state[i];

      // FAST SLEEPING WALL CULL: untouched settled beads breathe on GPU at ZERO CPU cost!
      if (st === ST_WALL && awake[i] === 0) {
        let shouldWake = morphTimer > 0;
        if (!shouldWake && activeHandCount > 0) {
          const rx = restPos[i3], ry = restPos[i3 + 1], rz = restPos[i3 + 2];
          for (let hi = 0; hi < activeHandCount; hi++) {
            const hand = activeHands[hi];
            const dx = rx - hand.palmX, dy = ry - hand.palmY, dz = rz - hand.palmZ;
            if (dx * dx + dy * dy + dz * dz < 0.062) { // 25 cm wake sphere
              shouldWake = true;
              break;
            }
          }
        }
        if (!shouldWake && hasWallWaves) {
          const rx = restPos[i3], ry = restPos[i3 + 1];
          for (let w = 0; w < wallWaves.length; w++) {
            const ww = wallWaves[w];
            if (!ww.active) continue;
            const d2 = (rx - ww.x) * (rx - ww.x) + (ry - ww.y) * (ry - ww.y);
            const outer = ww.r + 0.08;
            if (d2 < outer * outer) {
              shouldWake = true;
              break;
            }
          }
        }
        if (!shouldWake) continue;
        // Wake this bead seamlessly from its exact GPU-breathed position!
        awake[i] = 1;
        const ph = phase[i];
        pos[i3] = restPos[i3];
        pos[i3 + 1] = restPos[i3 + 1] + Math.cos(time * 0.95 + ph * 1.3) * 0.0038;
        pos[i3 + 2] = restPos[i3 + 2] + Math.sin(time * 1.25 + ph + restPos[i3] * 3.1) * 0.0085;
        dynData[i3 + 2] = 0; // disable GPU breath while CPU owns it
      }

      let px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
      let vx = vel[i3], vy = vel[i3 + 1], vz = vel[i3 + 2];
      let alpha = dynData[i3 + 1];
      let exc = excite[i] * exciteDecay;
      const rad = size[i];
      const ph = phase[i];

      // ================================================================
      // STATE: SCOOPED (Mode 1 dense shimmering fist clump)
      // ================================================================
      if (st === ST_SCOOPED) {
        const hIdx = attachedHand[i];
        const hand = hIdx < 2 ? tracker.slots[hIdx] : tracker.desktopSlot;
        if (!hand || !hand.active) {
          state[i] = ST_SPILLED;
          attachedHand[i] = -1;
          returnTimer[i] = 3.5;
        } else {
          const swirlA = time * 2.3 + ph;
          const ox = localOffset[i3], oy = localOffset[i3 + 1], oz = localOffset[i3 + 2];
          const c = Math.cos(swirlA * 0.14), s = Math.sin(swirlA * 0.14);
          const tx = hand.palmX + (ox * c - oz * s);
          const ty = hand.palmY + oy + Math.sin(swirlA) * 0.004;
          const tz = hand.palmZ + (ox * s + oz * c);

          vx += (tx - px) * 62 * hDt;
          vy += (ty - py) * 62 * hDt;
          vz += (tz - pz) * 62 * hDt;
          const d = Math.exp(-11.5 * hDt);
          vx *= d; vy *= d; vz *= d;
          px += vx * hDt; py += vy * hDt; pz += vz * hDt;
          alpha += (1.0 - alpha) * Math.min(1, hDt * 8);
          exc = Math.max(exc, 0.25 + Math.min(0.45, hand.speed * 0.3));
          handInsideHits[hIdx]++;
        }
      }

      // ================================================================
      // STATE: COATED (Mode 2 dazzling crystal/chrome bead gloves)
      // ================================================================
      else if (st === ST_COATED) {
        const hIdx = attachedHand[i];
        const hand = hIdx < 2 ? tracker.slots[hIdx] : tracker.desktopSlot;
        if (!hand || !hand.active) {
          state[i] = ST_SPILLED;
          attachedHand[i] = -1;
          returnTimer[i] = 3.5;
        } else {
          const jIdx = Math.min(attachedJoint[i], Math.max(0, hand.jointCount - 1));
          const j3 = jIdx * 3;
          const pulse = 1.0 + Math.sin(time * 3.6 + ph) * 0.06;
          const tx = hand.jointPos[j3] + localOffset[i3] * pulse;
          const ty = hand.jointPos[j3 + 1] + localOffset[i3 + 1] * pulse;
          const tz = hand.jointPos[j3 + 2] + localOffset[i3 + 2] * pulse;

          vx += (tx - px) * 78 * hDt;
          vy += (ty - py) * 78 * hDt;
          vz += (tz - pz) * 78 * hDt;
          const d = Math.exp(-13.5 * hDt);
          vx *= d; vy *= d; vz *= d;
          px += vx * hDt; py += vy * hDt; pz += vz * hDt;
          alpha += (1.0 - alpha) * Math.min(1, hDt * 8);
          exc = Math.max(exc, 0.30 + Math.min(0.50, hand.speed * 0.35));
          handInsideHits[hIdx]++;

          // Shed clacking marble rain when rubbing coated hands together or moving gently in air
          const dropFromRub = rubDropsAllowed > 0 && ((i + ((time * 90) | 0)) % 31) === 0;
          const dropFromMove = !hand.inWall && dripsAllowed > 0 && hand.speed > 0.04 && ((i + ((time * 60) | 0)) % 113) === 0;
          if (dropFromRub || dropFromMove) {
            if (dropFromRub) rubDropsAllowed--;
            else dripsAllowed--;
            state[i] = ST_SPILLED;
            attachedHand[i] = -1;
            returnTimer[i] = 3.0 + (i % 10) * 0.18;
            vx = hand.vx * 0.35 + ((i % 7) - 3) * 0.05;
            vy = -0.22;
            vz = hand.vz * 0.35 + (((i * 3) % 7) - 3) * 0.05;
          }
        }
      }

      // ================================================================
      // STATE: SPILLED (hand-to-hand pouring + furniture & floor bounces)
      // ================================================================
      else if (st === ST_SPILLED) {
        vy += GRAVITY_SPILL * hDt;
        vx *= airDragSpill; vz *= airDragSpill;
        px += vx * hDt; py += vy * hDt; pz += vz * hDt;

        // Hand-to-hand catching/pouring: spilled beads land, pool, & rattle inside any open catching palm!
        for (let hi = 0; hi < activeHandCount; hi++) {
          const hand = activeHands[hi];
          if (hand.isFist) continue;
          const dx = px - hand.palmX;
          const dy = py - hand.palmY;
          const dz = pz - hand.palmZ;
          if (dy > -0.025 && dy < 0.055 && dx * dx + dz * dz < 0.0085) { // 9.2 cm open palm cup
            const horizD = Math.hypot(dx, dz) + 1e-4;
            if (vy < 0) {
              py = hand.palmY + 0.014 + (i % 4) * 0.004;
              vy = -vy * 0.16 + hand.vy * 0.65;
              // Gently pool toward center if near middle, spill over edge if crowded/tilted
              vx = vx * 0.68 + hand.vx * 0.35 + (dx / horizD) * (horizD > 0.055 ? 0.38 : -0.14);
              vz = vz * 0.68 + hand.vz * 0.35 + (dz / horizD) * (horizD > 0.055 ? 0.38 : -0.14);
              returnTimer[i] = Math.max(returnTimer[i], 2.5);
              exc = Math.min(1.0, exc + 0.45);
              handInsideHits[hand.index]++;
              pourCatchCount++;
              pourCatchHand = hand.index;
            }
          }
        }

        pos[i3] = px; pos[i3 + 1] = py; pos[i3 + 2] = pz;
        vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
        collideSurfaces(i3, rad, hDt, 0.48);
        px = pos[i3]; py = pos[i3 + 1]; pz = pos[i3 + 2];
        vx = vel[i3]; vy = vel[i3 + 1]; vz = vel[i3 + 2];

        returnTimer[i] -= hDt;
        if (returnTimer[i] <= 0) {
          state[i] = ST_RETURNING;
          vy += 0.48;
        }
        alpha += (1.0 - alpha) * Math.min(1, hDt * 8);
      }

      // ================================================================
      // STATE: RETURNING (graceful buoyant float back up to rejoin wall)
      // ================================================================
      else if (st === ST_RETURNING) {
        const tx = restPos[i3], ty = restPos[i3 + 1], tz = restPos[i3 + 2];
        const dx = tx - px, dy = ty - py, dz = tz - pz;
        const dist2 = dx * dx + dy * dy + dz * dz;

        const pSin = phaseSin[i], pCos = phaseCos[i];
        vx += (dx * 4.0 + (sinR1 * pCos + cosR1 * pSin) * 0.14) * hDt;
        vy += (dy * 4.0 + 0.16) * hDt;
        vz += (dz * 4.0 + (cosR2 * pCos - sinR2 * pSin) * 0.14) * hDt;
        vx *= returnDamp; vy *= returnDamp; vz *= returnDamp;
        px += vx * hDt; py += vy * hDt; pz += vz * hDt;
        alpha = 0.80 + 0.20 * (sinR5 * pCos + cosR5 * pSin);

        if (dist2 < 0.0014) {
          state[i] = (mode === MODE_CLOUD) ? ST_CLOUD : (mode === MODE_WATERFALL ? ST_WATERFALL : ST_WALL);
          alpha = 1.0;
        }
      }

      // ================================================================
      // STATE: WALL (Mode 1 Dip & Scoop + Mode 2 Magic Dip — Trenches & Shockwaves!)
      // ================================================================
      else if (st === ST_WALL) {
        // Slow-closing finger trench timer softens spring return so carved valleys linger before oozing shut!
        let hold = trenchHold[i];
        if (hold > 0) {
          hold = Math.max(0, hold - hDt);
          trenchHold[i] = hold;
        }
        const trenchFactor = hold > 0 ? (0.07 + 0.93 * (1 - Math.min(1, hold / 0.85)) * (1 - Math.min(1, hold / 0.85))) : 1.0;

        const breathZ = (sinW1 * phaseCos[i] + cosW1 * phaseSin[i]) * 0.0085;
        const breathY = (cosW2 * phaseCos13[i] - sinW2 * phaseSin13[i]) * 0.0038;
        const tx = restPos[i3];
        const ty = restPos[i3 + 1] + breathY;
        const tz = restPos[i3 + 2] + breathZ;

        const kSpring = springWall * trenchFactor;
        vx += (tx - px) * kSpring * hDt;
        vy += (ty - py) * kSpring * hDt;
        vz += (tz - pz) * kSpring * hDt;

        // Expanding radial touch-compression shockwaves rolling across the bead wall!
        if (hasWallWaves) {
          for (let w = 0; w < wallWaves.length; w++) {
            const ww = wallWaves[w];
            if (!ww.active) continue;
            const wdx = px - ww.x, wdy = py - ww.y;
            const wd2 = wdx * wdx + wdy * wdy;
            const maxBand = ww.r + 0.075;
            const minBand = ww.r > 0.075 ? ww.r - 0.075 : 0;
            if (wd2 < maxBand * maxBand && wd2 >= minBand * minBand) {
              const wd = Math.sqrt(wd2) + 1e-4;
              const band = Math.abs(wd - ww.r);
              if (band < 0.075) {
                const strength = (1 - band / 0.075) * (1 - ww.t / ww.dur);
                const invWd = 1 / wd;
                vx += wdx * invWd * strength * 2.6 * hDt;
                vy += wdy * invWd * strength * 2.6 * hDt;
                vz += strength * 3.2 * hDt;
                exc = Math.min(1.0, Math.max(exc, strength * 0.95));
              }
            }
          }
        }

        // Bare-hand joint interaction: carve glowing trenches, part & swirl, scoop or Magic Dip coat!
        let touchedByHand = false;
        for (let hi = 0; hi < activeHandCount; hi++) {
          const hand = activeHands[hi];
          const hIdx = hand.index;

          const pdx = px - hand.palmX;
          const pdy = py - hand.palmY;
          const pdz = pz - hand.palmZ;
          const pDist2 = pdx * pdx + pdy * pdy + pdz * pdz;
          if (pDist2 > 0.058) continue;

          if (pDist2 < 0.025) handInsideHits[hIdx]++;

          // Mode 1: Fist closed inside/near cushion -> scoop up to 750 mixed beads!
          if (mode === MODE_DIP_SCOOP && hand.isFist && handScoopCount[hIdx] < MAX_SCOOP_PER_HAND && pDist2 < 0.028) {
            state[i] = ST_SCOOPED;
            attachedHand[i] = hIdx;
            const pDist = Math.sqrt(pDist2) + 1e-4;
            const clumpR = Math.min(0.082, 0.024 + pDist * 0.36);
            localOffset[i3] = (pdx / pDist) * clumpR;
            localOffset[i3 + 1] = (pdy / pDist) * clumpR;
            localOffset[i3 + 2] = (pdz / pDist) * clumpR;
            handScoopCount[hIdx]++;
            exc = 0.85;
            touchedByHand = true;
            break;
          }

          // Mode 2: Hold hand inside wall > 0.30 s -> magnetically coat tracked joints with up to 900 beads!
          if (mode === MODE_MAGIC_DIP && hand.dipTimer > DIP_LATCH_TIME && handCoatCount[hIdx] < MAX_COAT_PER_HAND && pDist2 < 0.038) {
            let bestJ = 0;
            let bestD2 = 1e9;
            const jc = hand.jointCount;
            const jp = hand.jointPos;
            for (let j = 0; j < jc; j++) {
              const j3 = j * 3;
              const jdx = px - jp[j3], jdy = py - jp[j3 + 1], jdz = pz - jp[j3 + 2];
              const d2 = jdx * jdx + jdy * jdy + jdz * jdz;
              if (d2 < bestD2) { bestD2 = d2; bestJ = j; }
            }
            if (bestD2 < 0.015) {
              const j3 = bestJ * 3;
              const jR = hand.jointRadius[bestJ] + rad * 0.72;
              const ox = px - jp[j3], oy = py - jp[j3 + 1], oz = pz - jp[j3 + 2];
              const oLen = Math.hypot(ox, oy, oz) + 1e-4;
              localOffset[i3] = (ox / oLen) * jR;
              localOffset[i3 + 1] = (oy / oLen) * jR;
              localOffset[i3 + 2] = (oz / oLen) * jR;
              attachedHand[i] = hIdx;
              attachedJoint[i] = bestJ;
              state[i] = ST_COATED;
              handCoatCount[hIdx]++;
              exc = 0.90;
              touchedByHand = true;
              break;
            }
          }

          // Per-joint parting + slow-closing finger trench carving + bead-over-hand immersion!
          const jc = hand.jointCount;
          const jp = hand.jointPos;
          const jr = hand.jointRadius;
          const stepJ = jc > 12 ? 3 : 1;
          for (let j = 0; j < jc; j += stepJ) {
            const j3 = j * 3;
            const jdx = px - jp[j3], jdy = py - jp[j3 + 1], jdz = pz - jp[j3 + 2];
            const d2 = jdx * jdx + jdy * jdy + jdz * jdz;
            const pushR = jr[j] + 0.048;
            if (d2 < pushR * pushR && d2 > 1e-7) {
              const dist = Math.sqrt(d2);
              const fall = 1 - dist / pushR;
              const push = fall * 15.5 * hDt;
              vx += (jdx / dist) * push + hand.vx * fall * 0.30;
              vy += (jdy / dist) * push + hand.vy * fall * 0.30;
              // Keep front-layer beads draping over fingers so real hands vanish inside the mass
              const zFactor = jdz > 0 ? 0.28 : 0.88;
              vz += (jdz / dist) * push * zFactor + hand.vz * fall * 0.22;
              // Carve slow-closing valley + ignite prismatic wake shimmer!
              trenchHold[i] = Math.max(trenchHold[i], 0.55 + fall * 0.55);
              exc = Math.min(1.0, Math.max(exc, 0.45 + fall * 0.55));
              touchedByHand = true;
            }
          }
        }

        vx *= dampWall; vy *= dampWall; vz *= dampWall;
        px += vx * hDt; py += vy * hDt; pz += vz * hDt;

        if (pz < zMin) { pz = zMin; if (vz < 0) vz = -vz * 0.25; }
        alpha += (1.0 - alpha) * Math.min(1, hDt * 8);

        // Return settled beads cleanly to zero-CPU GPU breathing sleep state!
        if (!touchedByHand && morphTimer <= 0 && trenchHold[i] <= 0 && exc < 0.015) {
          const err2 = (tx - px) * (tx - px) + (ty - py) * (ty - py) + (tz - pz) * (tz - pz);
          const v2 = vx * vx + vy * vy + vz * vz;
          if (err2 < 0.000008 && v2 < 0.0003) {
            awake[i] = 0;
            pos[i3] = restPos[i3];
            pos[i3 + 1] = restPos[i3 + 1];
            pos[i3 + 2] = restPos[i3 + 2];
            vel[i3] = vel[i3 + 1] = vel[i3 + 2] = 0;
            excite[i] = 0;
            dynData[i3] = 0;
            dynData[i3 + 1] = 1.0;
            dynData[i3 + 2] = ph; // GPU vertex breathing resumes!
            continue;
          }
        }
      }

      // ================================================================
      // STATE: CLOUD (Mode 3 Zero-G — Two-Hand Ribbon + Double-Fist Galaxy Vortex!)
      // ================================================================
      else if (st === ST_CLOUD) {
        const pSin = phaseSin[i], pCos = phaseCos[i];
        const tx = cloudRest[i3] + (sinC1 * pCos + cosC1 * pSin) * 0.045;
        const ty = cloudRest[i3 + 1] + (cosC2 * phaseCos13[i] - sinC2 * phaseSin13[i]) * 0.038;
        const tz = cloudRest[i3 + 2] + (sinC3 * pCos + cosC3 * pSin) * 0.040;

        const tetherK = 1.12 * morphBoost;
        vx += (tx - px) * tetherK * hDt;
        vy += (ty - py) * tetherK * hDt;
        vz += (tz - pz) * tetherK * hDt;

        // 1. Two-Hand Magnetic Energy Ribbon (both open palms create a swirling bead river!)
        if (twoOpenCloud) {
          const relX = px - leftH.palmX, relY = py - leftH.palmY, relZ = pz - leftH.palmZ;
          const proj = relX * ribDx + relY * ribDy + relZ * ribDz;
          if (proj > -0.10 && proj < ribLen + 0.10) {
            const clampedProj = proj < 0 ? 0 : (proj > ribLen ? ribLen : proj);
            const uRib = clampedProj / ribLen;
            // Smooth parabolic arch across the magnetic bridge (no per-bead sin!)
            const archY = 4.0 * uRib * (1.0 - uRib) * 0.065;
            const bx = leftH.palmX + ribDx * clampedProj;
            const by = leftH.palmY + ribDy * clampedProj + archY;
            const bz = leftH.palmZ + ribDz * clampedProj;
            const rx = px - bx, ry = py - by, rz = pz - bz;
            const rDist2 = rx * rx + ry * ry + rz * rz;
            if (rDist2 < 0.09) { // 30 cm capture tube
              const rDist = Math.sqrt(rDist2) + 1e-4;
              const pull = (1 - rDist / 0.30);
              const streamDir = (i & 1) === 0 ? 1 : -1;
              const swirlX = ribDy * rz - ribDz * ry;
              const swirlY = ribDz * rx - ribDx * rz;
              const swirlZ = ribDx * ry - ribDy * rx;
              vx += (-rx * 9.5 + ribDx * 3.8 * streamDir + swirlX * 14.0) * pull * hDt;
              vy += (-ry * 9.5 + ribDy * 3.8 * streamDir + swirlY * 14.0) * pull * hDt;
              vz += (-rz * 9.5 + ribDz * 3.8 * streamDir + swirlZ * 14.0) * pull * hDt;
              exc = Math.min(1.0, Math.max(exc, pull * 0.85));
            }
          }
        }

        // 2. Double-Fist Binary Galaxy Vortex (twin orbiting gravity cores — single sqrt, zero modulo!)
        if (twoFistCloud) {
          const mdx = px - midPalmX, mdy = py - midPalmY, mdz = pz - midPalmZ;
          const md2 = mdx * mdx + mdy * mdy + mdz * mdz;
          if (md2 < 0.68) {
            const isLeftCore = (i & 1) === 0;
            const core = isLeftCore ? leftH : rightH;
            const cdx = px - core.palmX, cdy = py - core.palmY, cdz = pz - core.palmZ;
            const cd2 = cdx * cdx + cdy * cdy + cdz * cdz;
            const cd = Math.sqrt(cd2) + 1e-4;
            const invCd = 1 / cd;
            const fall = 1.0 - md2 * 1.4706; // smooth parabolic falloff (eliminates 2nd sqrt!)
            const orbitErr = (0.12 + (i & 7) * 0.015) - cd;
            const spinSign = isLeftCore ? 1 : -1;
            const bobY = (sinV28 * pCos + cosV28 * pSin) * 1.1;
            const fDt = fall * hDt;
            vx += (cdx * invCd * orbitErr * 13.0 - cdz * invCd * 6.4 * spinSign) * fDt;
            vy += (cdy * invCd * orbitErr * 13.0 + bobY) * fDt;
            vz += (cdz * invCd * orbitErr * 13.0 + cdx * invCd * 6.4 * spinSign) * fDt;
            const vExc = fall * 0.90;
            if (vExc > exc) exc = vExc;
            if (cd2 < 0.0324) handInsideHits[core.index]++;
          }
        } else {
          // Single-hand curl swirl & single-fist orbiting gravity well
          for (let hi = 0; hi < activeHandCount; hi++) {
            const hand = activeHands[hi];
            const hIdx = hand.index;
            const dx = px - hand.palmX, dy = py - hand.palmY, dz = pz - hand.palmZ;
            const d2 = dx * dx + dy * dy + dz * dz;

            if (hand.isFist) {
              if (d2 < 0.50 && d2 > 1e-6) {
                const dist = Math.sqrt(d2);
                const wellFall = 1 - dist * 1.4142;
                const radialErr = (0.115 + (i & 7) * 0.009) - dist;
                const invD = 1 / dist;
                const pull = radialErr * 11.5 * wellFall * hDt;
                const swirl = 5.0 * wellFall * hDt;
                const bobY = (sinV22 * pCos + cosV22 * pSin) * 0.85 * wellFall * hDt;
                vx += dx * invD * pull - dz * invD * swirl + hand.vx * wellFall * 0.15;
                vy += dy * invD * pull + bobY + hand.vy * wellFall * 0.15;
                vz += dz * invD * pull + dx * invD * swirl + hand.vz * wellFall * 0.15;
                const fExc = wellFall * 0.78;
                if (fExc > exc) exc = fExc;
                if (d2 < 0.05) handInsideHits[hIdx]++;
              }
            } else {
              if (d2 < 0.12 && d2 > 1e-6) {
                const dist = Math.sqrt(d2);
                const fall = 1 - dist * 2.8868;
                const invD = 1 / dist;
                const cx = hand.vy * dz - hand.vz * dy;
                const cy = hand.vz * dx - hand.vx * dz;
                const cz = hand.vx * dy - hand.vy * dx;
                const fDt = fall * hDt;
                vx += (hand.vx * 2.6 + cx * 5.6 + dx * invD * 0.55) * fDt;
                vy += (hand.vy * 2.6 + cy * 5.6 + dy * invD * 0.55) * fDt;
                vz += (hand.vz * 2.6 + cz * 5.6 + dz * invD * 0.55) * fDt;
                const sExc = fall * 0.70;
                if (sExc > exc) exc = sExc;
                if (d2 < 0.045) handInsideHits[hIdx]++;
              }
            }
          }
        }

        // Expanding analytical ripple rings push beads smoothly outward!
        if (hasRipples) {
          for (let r = 0; r < ripples.length; r++) {
            const rip = ripples[r];
            if (!rip.active) continue;
            const rdx = px - rip.x, rdy = py - rip.y, rdz = pz - rip.z;
            const d2 = rdx * rdx + rdy * rdy + rdz * rdz;
            const maxR = rip.r + 0.15;
            const minR = rip.r > 0.15 ? rip.r - 0.15 : 0;
            if (d2 < maxR * maxR && d2 >= minR * minR) {
              const d = Math.sqrt(d2) + 1e-4;
              const shellDiff = Math.abs(d - rip.r);
              if (shellDiff < 0.15) {
                const wave = (1 - shellDiff / 0.15) * (1 - rip.t / rip.dur);
                const push = wave * 12.8 * hDt;
                const invD = 1 / d;
                vx += rdx * invD * push;
                vy += rdy * invD * push;
                vz += rdz * invD * push;
                exc = Math.min(1.0, Math.max(exc, wave));
              }
            }
          }
        }

        vx *= dampCloud; vy *= dampCloud; vz *= dampCloud;
        px += vx * hDt; py += vy * hDt; pz += vz * hDt;

        if (pz < 0.08) { pz = 0.08; if (vz < 0) vz = -vz * 0.4; }
        if (py < curFloorY + 0.12) { py = curFloorY + 0.12; if (vy < 0) vy = -vy * 0.4; }
        alpha += (1.0 - alpha) * alphaStep6;
      }

      // ================================================================
      // STATE: WATERFALL (Mode 4 — Two-Hand Brimming Bowl + Open-Palm Splash)
      // ================================================================
      else if (st === ST_WATERFALL) {
        vy += GRAVITY_WATERFALL * hDt;
        vx *= airDragWaterfall; vz *= airDragWaterfall;

        if (returnTimer[i] <= 0 && pz > 0.24) {
          vz -= (pz - 0.18) * 0.45 * hDt;
        }

        // 1. Two-Hand Brimming Waterfall Bowl (both open palms cupped together!)
        let caughtInBowl = false;
        if (twoHandBowl) {
          const dx = px - midPalmX;
          const dy = py - midPalmY;
          const dz = pz - midPalmZ;
          const horiz2 = dx * dx + dz * dz;
          const bowlR = 0.168;
          if (horiz2 < bowlR * bowlR && dy > -0.045 && dy < 0.095) {
            const horizD = Math.sqrt(horiz2) + 1e-4;
            const cupFloor = midPalmY - 0.012 + (horiz2 / (bowlR * bowlR)) * 0.038;
            if (py < cupFloor + 0.025 && vy < 0.45) {
              caughtInBowl = true;
              bowlFillCount++;
              py = Math.max(py, cupFloor);
              vy = Math.max(vy * -0.15, 0.06 + (leftH.vy + rightH.vy) * 0.35);
              // Pool swirls visibly inside cupped hands and overflows along tilt direction when full!
              const brimPush = bowlFillCount > 240 ? 1.05 : 0.25;
              const invH = 1 / horizD;
              vx += ((-dz * invH) * 0.55 + bowlTiltX * 2.2 + (dx * invH) * brimPush) * hDt * 12;
              vz += ((dx * invH) * 0.55 + 0.45 + (dz * invH) * brimPush) * hDt * 12;
              returnTimer[i] = Math.max(returnTimer[i], 0.04);
              exc = Math.min(1.0, Math.max(exc, 0.65));
              handInsideHits[0]++;
              handInsideHits[1]++;
            }
          }
        }

        // 2. Single-hand open-palm scoop & deflector splash
        if (!caughtInBowl) {
          for (let hi = 0; hi < activeHandCount; hi++) {
            const hand = activeHands[hi];
            const hIdx = hand.index;
            const dx = px - hand.palmX, dy = py - hand.palmY, dz = pz - hand.palmZ;
            const d2 = dx * dx + dy * dy + dz * dz;
            const cupR = hand.isFist ? 0.065 : 0.118;

            if (d2 < cupR * cupR && d2 > 1e-6) {
              handInsideHits[hIdx]++;
              const horizD = Math.hypot(dx, dz) + 1e-4;
              if (!hand.isFist && dy > -0.025 && dy < 0.065 && vy < 0.38) {
                const edgeFrac = horizD / cupR;
                py = Math.max(py, hand.palmY + 0.016);
                vy = Math.max(vy * -0.18, 0.08 + hand.vy * 0.65);
                const splashPush = (0.45 + edgeFrac * 0.98) * (1 + hand.speed * 0.6);
                vx += (dx / horizD) * splashPush * hDt * 18 + hand.vx * 0.22;
                vz += ((dz / horizD) * splashPush * 0.9 + 0.52) * hDt * 18 + hand.vz * 0.22;
                returnTimer[i] = Math.max(returnTimer[i], 0.05);
                exc = Math.min(1.0, Math.max(exc, 0.60));
              } else {
                const dist = Math.sqrt(d2);
                const push = (1 - dist / cupR) * 14.5 * hDt;
                vx += (dx / dist) * push + hand.vx * 0.2;
                vy += (dy / dist) * push + hand.vy * 0.2;
                vz += (dz / dist) * push + hand.vz * 0.2;
                exc = Math.min(1.0, Math.max(exc, 0.45));
              }
            }
          }
        }

        px += vx * hDt; py += vy * hDt; pz += vz * hDt;

        pos[i3] = px; pos[i3 + 1] = py; pos[i3 + 2] = pz;
        vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
        const hitSurface = collideSurfaces(i3, rad, hDt, 0.48);
        px = pos[i3]; py = pos[i3 + 1]; pz = pos[i3 + 2];
        vx = vel[i3]; vy = vel[i3 + 1]; vz = vel[i3 + 2];

        if (hitSurface || py < curFloorY + 0.06 || py < -cushionHalfH - 0.18) {
          returnTimer[i] += hDt;
        }

        const recycleLimit = 1.05 + (i % 7) * 0.14;
        if (returnTimer[i] > recycleLimit || py < curFloorY - 0.05 || pz > 2.4 || Math.abs(px) > PW * 1.45) {
          px = restPos[i3];
          py = cushionHalfH + ((i % 11) - 5) * 0.008;
          pz = 0.045 + ((i * 31) % 100) * 0.0014;
          vx = ((i % 9) - 4) * 0.012;
          vy = -0.25 - (i % 5) * 0.08;
          vz = 0.06 + (i % 4) * 0.025;
          returnTimer[i] = 0;
          alpha = 0.08;
        } else if (returnTimer[i] > recycleLimit - 0.25) {
          alpha = Math.max(0.02, (recycleLimit - returnTimer[i]) / 0.25);
        } else {
          alpha += (1.0 - alpha) * Math.min(1, hDt * 7.5);
        }
      }

      // ================================================================
      // UNIVERSAL: 0.48 m soft eye-comfort repulsion bubble around player.head
      // ================================================================
      const hdx = px - headX, hdy = py - headY, hdz = pz - headZ;
      const hd2 = hdx * hdx + hdy * hdy + hdz * hdz;
      if (hd2 < headR2 && hd2 > 1e-6) {
        const hd = Math.sqrt(hd2);
        const pen = HEAD_REPEL_R - hd;
        const invHd = 1 / hd;
        const nudge = pen * Math.min(1, hDt * 16);
        px += hdx * invHd * nudge;
        py += hdy * invHd * nudge;
        pz += hdz * invHd * nudge;
        vx += hdx * invHd * pen * 6.5 * hDt;
        vy += hdy * invHd * pen * 6.5 * hDt;
        vz += hdz * invHd * pen * 6.5 * hDt;
      }

      // Commit updated state & GPU dynamic attributes in place
      pos[i3] = px; pos[i3 + 1] = py; pos[i3 + 2] = pz;
      vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
      excite[i] = exc;

      const v2 = vx * vx + vy * vy + vz * vz;
      const shimmer = v2 * 0.52;
      const outExc = exc > shimmer ? exc : shimmer;
      dynData[i3] = outExc < 1.0 ? outExc : 1.0;
      dynData[i3 + 1] = alpha;
    }

    // Trigger crisp tactile pour/bowl marble rattle clacks when beads land in catching palm or waterfall bowl
    if (pourCatchCount > 6 && onPourClack) {
      onPourClack(Math.min(3, Math.ceil(pourCatchCount / 18)), 0.62, pourCatchHand);
    } else if (bowlFillCount > 35 && onPourClack) {
      onPourClack(2, 0.52, -1);
    }

    // Write back per-hand telemetry for HRTF clack audio & inspection
    for (let s = 0; s < 2; s++) {
      const slot = tracker.slots[s];
      slot.insideDensity = Math.min(1, handInsideHits[s] / 120);
      slot.scoopedCount = handScoopCount[s];
      slot.coatedCount = handCoatCount[s];
    }
    tracker.desktopSlot.insideDensity = Math.min(1, handInsideHits[2] / 120);
    tracker.desktopSlot.scoopedCount = handScoopCount[2];
    tracker.desktopSlot.coatedCount = handCoatCount[2];
  }

  return {
    count: N,
    pos,
    vel,
    restPos,
    size,
    staticData,
    dynData,
    state,
    awake,
    attachedHand,
    attachedJoint,
    localOffset,
    returnTimer,
    ripples,
    wallWaves,
    cushionHalfW,
    cushionHalfH,
    get mode() { return mode; },
    get morphTimer() { return morphTimer; },
    setMode,
    setFloorY,
    setFurniture,
    emitRipple,
    emitWallWave,
    step,
  };
}
