// Balloon Mania — Pure simulation, ergonomics, spatial containment, hand-state
// classification, 3D spatial hash, slow-mo time scaling, two-handed volley
// choreography, and 3-beat arcade wave director (zero Three.js/browser deps).

export const MAX_BALLOONS = 90;
export const FLOOD_TARGET_MIN = 75;
export const FLOOD_TARGET_MAX = 85;
export const HEAD_BUBBLE_R = 0.58;        // personal-space repulsion radius around player's head
export const PALM_WAKE_R = 0.55;          // slow open palm air-wake influence radius
export const POP_SHOCK_R = 0.65;          // percussive pop outward shockwave radius
export const BOOM_SHOCK_R = 1.38;         // giant Boom Balloon chain-detonation radius
export const RIBBON_SWEEP_R = 0.18;       // generous ribbon cleave sweep radius
export const PRE_POP_DUR = 0.022;         // 22 ms pre-rupture squash-tension frame
export const BOOM_FLASH_DUR = 0.050;      // 50 ms dramatic Boom pressure flash
export const MICRO_FREEZE_DUR = 0.020;    // 20 ms visual micro-freeze/flash on 3+ multi-slice

// Special arcade modifiers & tactile physics constants
export const SLOW_MO_DUR = 3.5;           // 3.5 s bullet-time duration on Frost Balloon cleave
export const SLOW_MO_SCALE = 0.36;        // world balloon timeScale during Frost Slow-Mo
export const PINATA_HITS = 5;             // 5 rapid bare-hand hits to break Golden Pinata Boss
export const PINATA_HIT_CD = 0.14;        // 140 ms debounce between consecutive Pinata hits
export const PINATA_CLIMAX_DUR = 0.065;   // 65 ms dramatic climax freeze on final 5th hit
export const BOWLING_DUR = 1.65;          // open-palm flung Boom Balloon armed window (s)
export const BOWLING_MIN_SPEED = 1.30;    // min impact speed (m/s) for Boom Bowling detonation
export const BOWLING_MIN_NEIGHBORS = 2;   // clustered balloons required to trigger Bowling Strike

// Bare-hand velocity thresholds (m/s) & ribbon sustain gate (s)
export const SPEED_CALM_MAX = 1.00;
export const SPEED_RIBBON_MIN = 1.55;
export const RIBBON_SUSTAIN_S = 0.035;    // 35 ms sustained >= 1.55 m/s to ignite Ribbon Mode
export const FINGERTIP_POKE_SPEED = 0.72; // sharp index-poke threshold when index extended
export const VEL_SMOOTH_WINDOW = 0.045;   // 45 ms velocity smoothing window

// Curated high-saturation Pixar gouache palettes cycled cleanly across waves
export const WAVE_PALETTES = [
  {
    name: 'Carnival Pop',
    colors: [0xff4769, 0xffd13b, 0x2bb8ff, 0x3ce07a, 0xa66cff, 0xff8a2b],
    boom: 0xff2e54,
    frost: 0x4de8ff,
    pinata: 0xffc838,
    accent: 0xffd13b,
  },
  {
    name: 'Tropical Soda',
    colors: [0xff54a8, 0xffb627, 0x1ad6c4, 0x8ce62e, 0x3e7bff, 0xff6b4a],
    boom: 0xff9f1c,
    frost: 0x62f4ff,
    pinata: 0xffcf40,
    accent: 0x1ad6c4,
  },
  {
    name: 'Berry Circus',
    colors: [0xf2385a, 0xff9f68, 0x6e85ff, 0x2bd999, 0xffe14d, 0xd85cff],
    boom: 0xe63946,
    frost: 0x52e5ff,
    pinata: 0xffd23f,
    accent: 0xffe14d,
  },
  {
    name: 'Sunburst Fiesta',
    colors: [0xff5e3a, 0xffcc29, 0x22c7ff, 0x52e05c, 0xff4fa3, 0x8b6eff],
    boom: 0xff3b30,
    frost: 0x5ceeff,
    pinata: 0xffc42e,
    accent: 0x22c7ff,
  },
];

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

// ---- 1. Calibrated Upright Eye (adapts upward for taller players, never drags down on crouch) ----
const CALIB_RING = 24;
const CALIB_STEP = 0.25;

export function createCalib() {
  return {
    baseY: NaN,
    x: 0,
    z: 1.35,
    ring: new Float32Array(CALIB_RING).fill(-1e9),
    ri: 0,
    acc: 0,
    t: 0,
  };
}

export function stepCalib(c, dt, head, floorY) {
  const minY = floorY + 0.88;
  const maxY = floorY + 2.05;
  if (!Number.isFinite(c.baseY)) {
    c.baseY = clamp(head.y, minY, maxY);
    c.x = head.x;
    c.z = Math.max(0.75, head.z);
    c.ring.fill(c.baseY);
    c.t = 0;
    return c;
  }
  c.t += dt;
  if (c.t < 1.5 && head.y > c.baseY) {
    c.baseY = clamp(head.y, minY, maxY);
  }
  c.acc += dt;
  if (c.acc >= CALIB_STEP) {
    c.acc = 0;
    c.ring[c.ri] = head.y;
    c.ri = (c.ri + 1) % CALIB_RING;
  }
  let highest = -1e9;
  for (let i = 0; i < CALIB_RING; i++) {
    if (c.ring[i] > highest) highest = c.ring[i];
  }
  if (highest > c.baseY + 0.02) {
    c.baseY = Math.min(highest, c.baseY + 0.22 * dt);
  }
  c.baseY = clamp(c.baseY, minY, maxY);
  const k = Math.min(1, dt * 1.4);
  c.x += (head.x - c.x) * k;
  c.z += (Math.max(0.75, head.z) - c.z) * k;
  return c;
}

// Comfortable chest-to-eye strike zone derived from floorY and calibrated baseEyeY
export function strikeZoneY(floorY, baseEyeY) {
  const low = Math.max(floorY + 0.90, baseEyeY - 0.58);
  const high = Math.min(floorY + 2.25, baseEyeY + 0.32);
  return {
    low,
    high: Math.max(low + 0.35, high),
    mid: (low + Math.max(low + 0.35, high)) * 0.5,
  };
}

// ---- 2. Sealed Room Containment (XRPlane intersection + guaranteed closed fallback box) ----
export function computeRoomBounds(planes, { PW, floorY }) {
  const pad = 0.14;
  const fbXMin = -(PW * 0.5 + 1.20);
  const fbXMax = +(PW * 0.5 + 1.20);
  const fbZMin = 0.08;
  const fbZMax = 3.25;
  const fbYMin = floorY;
  const fbYMax = floorY + 2.50;

  let xMin = fbXMin;
  let xMax = fbXMax;
  let zMin = fbZMin;
  let zMax = fbZMax;
  let yMin = fbYMin;
  let yMax = fbYMax;
  let scanned = false;

  for (const p of planes || []) {
    if (!p?.pts?.length || !p.n) continue;
    scanned = true;
    const label = (p.label || '').toLowerCase();
    let cx = 0, cy = 0, cz = 0;
    for (const q of p.pts) {
      cx += q.x; cy += q.y; cz += q.z;
    }
    const invN = 1 / p.pts.length;
    cx *= invN; cy *= invN; cz *= invN;

    if (!p.vertical) {
      if (label === 'ceiling' || p.n.y < -0.80) {
        if (cy > floorY + 1.60) yMax = Math.min(yMax, cy - pad);
      } else if (label === 'floor' || p.n.y > 0.80) {
        if (Math.abs(cy - floorY) < 0.35) yMin = Math.max(yMin, cy);
      }
      continue;
    }

    const ax = Math.abs(p.n.x);
    const az = Math.abs(p.n.z);
    if (ax > 0.72) {
      if (cx < -0.55) xMin = Math.max(xMin, cx + pad);
      else if (cx > 0.55) xMax = Math.min(xMax, cx - pad);
    } else if (az > 0.72) {
      if (cz > 1.25) zMax = Math.min(zMax, cz - pad);
    }
  }

  if (xMax - xMin < Math.max(1.4, PW + 0.3)) {
    const midX = (xMin + xMax) * 0.5;
    const half = Math.max(0.75, PW * 0.5 + 0.25);
    xMin = midX - half;
    xMax = midX + half;
  }
  zMax = clamp(zMax, 2.15, 3.50);
  yMax = Math.max(yMin + 1.85, Math.min(yMax, floorY + 2.50));

  return { xMin, xMax, yMin, yMax, zMin, zMax, scanned };
}

// ---- 3. Smart Floor Pit Placement (player-aware forward sightline + XRMesh nudging) ----
// Places pit comfortably ahead of the player's toes (clamp(playerZ - 0.68, 0.58, 1.00))
// so BOTH the PlayWall and glowing floor pit sit cleanly inside Quest 3's forward FOV!
export function findPitPosition(bounds, furnitureBoxes, floorY, pitRadius = 0.43, playerZ = 1.40) {
  const pad = pitRadius + 0.10;
  const idealZ = clamp((Number.isFinite(playerZ) ? playerZ : 1.40) - 0.68, 0.58, 1.00);

  const overlapsFurniture = (x, z) => {
    for (const b of furnitureBoxes || []) {
      if (!b?.min || !b?.max) continue;
      if (b.min[1] > floorY + 0.95) continue;
      if (b.max[1] < floorY + 0.08) continue;
      const cx = clamp(x, b.min[0], b.max[0]);
      const cz = clamp(z, b.min[2], b.max[2]);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < pad * pad) return true;
    }
    return false;
  };

  const inBounds = (x, z) => (
    x >= bounds.xMin + pitRadius + 0.08 &&
    x <= bounds.xMax - pitRadius - 0.08 &&
    z >= Math.max(0.56, bounds.zMin + pitRadius + 0.06) &&
    z <= bounds.zMax - pitRadius - 0.15
  );

  const candidates = [
    [0.0, idealZ],
    [0.0, Math.max(0.62, idealZ - 0.12)],
    [-0.36, idealZ],
    [0.36, idealZ],
    [0.0, Math.min(1.04, idealZ + 0.16)],
    [-0.45, Math.max(0.62, idealZ - 0.10)],
    [0.45, Math.max(0.62, idealZ - 0.10)],
    [-0.65, idealZ],
    [0.65, idealZ],
    [-0.88, idealZ],
    [0.88, idealZ],
    [-1.08, idealZ],
    [1.08, idealZ],
    [0.0, Math.min(bounds.zMax - pitRadius - 0.16, idealZ + 0.65)],
    [0.0, 0.72],
  ];

  for (const [cx, cz] of candidates) {
    if (inBounds(cx, cz) && !overlapsFurniture(cx, cz)) {
      return { x: cx, y: floorY, z: cz, nudged: cx !== 0 || Math.abs(cz - idealZ) > 0.005 };
    }
  }
  return {
    x: 0,
    y: floorY,
    z: clamp(0.72, bounds.zMin + pitRadius + 0.06, bounds.zMax - pitRadius - 0.10),
    nudged: true,
  };
}

// ---- 4. Geometry & Swept Collision Math ----
export function closestPointOnSegDistSq(ax, ay, az, bx, by, bz, px, py, pz, out) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let u = 0;
  if (lenSq > 1e-10) {
    u = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
  }
  const cx = ax + abx * u;
  const cy = ay + aby * u;
  const cz = az + abz * u;
  if (out) {
    out.x = cx; out.y = cy; out.z = cz; out.u = u;
  }
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return dx * dx + dy * dy + dz * dz;
}

// ---- 5. Three-State Bare-Hand Classifier (45 ms smoothed speed + 35 ms ribbon sustain) ----
export function createHandFilter() {
  return {
    speed: 0,
    tipSpeed: 0,
    ribbonHold: 0,
    ribbonCooldown: 0,
    mode: 'calm',
    vx: 0, vy: 0, vz: 0,
  };
}

export function stepHandFilter(f, dt, rawVx, rawVy, rawVz, rawTipSpeed, indexExtended = false) {
  const alpha = 1 - Math.exp(-dt / VEL_SMOOTH_WINDOW);
  f.vx += (rawVx - f.vx) * alpha;
  f.vy += (rawVy - f.vy) * alpha;
  f.vz += (rawVz - f.vz) * alpha;
  const smSpeed = Math.hypot(f.vx, f.vy, f.vz);
  f.speed = smSpeed;
  f.tipSpeed += (rawTipSpeed - f.tipSpeed) * alpha;

  const effectiveSweep = Math.max(smSpeed, f.tipSpeed * 0.92);
  if (effectiveSweep >= SPEED_RIBBON_MIN) {
    f.ribbonHold += dt;
    f.ribbonCooldown = 0.085;
  } else {
    f.ribbonHold = Math.max(0, f.ribbonHold - dt * 2.5);
    f.ribbonCooldown = Math.max(0, f.ribbonCooldown - dt);
  }

  if (f.ribbonHold >= RIBBON_SUSTAIN_S || (f.mode === 'ribbon' && f.ribbonCooldown > 0 && effectiveSweep >= 1.15)) {
    f.mode = 'ribbon';
  } else if (
    smSpeed >= SPEED_CALM_MAX ||
    (indexExtended && f.tipSpeed >= FINGERTIP_POKE_SPEED)
  ) {
    f.mode = 'poke';
  } else {
    f.mode = 'calm';
  }
  return f.mode;
}

// ---- 5b. Two-Hand Clap Smash Detector (zero allocation) ----
export const CLAP_DIST_MAX = 0.165;       // palms within 16.5 cm
export const CLAP_REARM_DIST = 0.23;      // palms separate >= 23 cm before next clap
export const CLAP_CLOSING_MIN = 1.05;     // mutual closing speed >= 1.05 m/s
export const CLAP_COOLDOWN = 0.45;        // 450 ms cooldown

export function createClapDetector() {
  return {
    armed: true,
    cd: 0,
    prevDist: NaN,
    out: { triggered: false, cx: 0, cy: 0, cz: 0 },
  };
}

export function stepClapDetector(c, dt, leftPalm, rightPalm, leftVel, rightVel) {
  c.out.triggered = false;
  if (c.cd > 0) c.cd = Math.max(0, c.cd - dt);
  if (!leftPalm || !rightPalm) {
    c.prevDist = NaN;
    c.armed = true;
    return c.out;
  }
  const dx = rightPalm.x - leftPalm.x;
  const dy = rightPalm.y - leftPalm.y;
  const dz = rightPalm.z - leftPalm.z;
  const d = Math.hypot(dx, dy, dz);

  if (d >= CLAP_REARM_DIST) c.armed = true;

  // Mutual closing velocity along the axis connecting left -> right palm
  let closingSpeed = 0;
  if (d > 1e-4 && leftVel && rightVel) {
    const invD = 1 / d;
    closingSpeed = ((leftVel.vx - rightVel.vx) * dx + (leftVel.vy - rightVel.vy) * dy + (leftVel.vz - rightVel.vz) * dz) * invD;
  }
  const distDropRate = Number.isFinite(c.prevDist) ? (c.prevDist - d) / Math.max(0.006, dt) : 0;
  const effectiveClose = Math.max(closingSpeed, distDropRate);

  if (c.armed && c.cd <= 0 && d <= CLAP_DIST_MAX && effectiveClose >= CLAP_CLOSING_MIN) {
    c.armed = false;
    c.cd = CLAP_COOLDOWN;
    c.out.triggered = true;
    c.out.cx = (leftPalm.x + rightPalm.x) * 0.5;
    c.out.cy = (leftPalm.y + rightPalm.y) * 0.5;
    c.out.cz = (leftPalm.z + rightPalm.z) * 0.5;
  }
  c.prevDist = d;
  return c.out;
}

// ---- 6. Flat Typed-Array 3D Spatial Hash (0.35 m cells, zero per-frame allocations) ----
export function createSpatialHash(maxItems = MAX_BALLOONS, cellSize = 0.35, tableSize = 512) {
  const head = new Int32Array(tableSize);
  const next = new Int32Array(maxItems);
  const invCell = 1 / cellSize;
  const mask = tableSize - 1;

  const hashCell = (ix, iy, iz) => (((ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)) & mask);

  return {
    cellSize,
    clear() {
      head.fill(-1);
    },
    insert(id, x, y, z) {
      const ix = Math.floor(x * invCell);
      const iy = Math.floor(y * invCell);
      const iz = Math.floor(z * invCell);
      const h = hashCell(ix, iy, iz);
      next[id] = head[h];
      head[h] = id;
    },
    query(x, y, z, radius, cb) {
      const r = Math.max(1, Math.ceil(radius * invCell));
      const cx = Math.floor(x * invCell);
      const cy = Math.floor(y * invCell);
      const cz = Math.floor(z * invCell);
      for (let dz = -r; dz <= r; dz++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            let id = head[hashCell(cx + dx, cy + dy, cz + dz)];
            while (id !== -1) {
              cb(id);
              id = next[id];
            }
          }
        }
      }
    },
  };
}

// ---- 7. 3-Beat Endless Arcade Wave Director + Slow-Mo Bullet-Time ----
export function createWaveDirector() {
  return {
    wave: 1,
    beat: 'leak',
    beatT: 0,
    pressure: 0.14,
    shutterOpen: 0.18,
    pitOpen: 0.0,
    pitTelegraph: 0.0,
    frameShake: 0.0,
    slowMoT: 0.0,
    timeScale: 1.0,
    leakPops: 0,
    leakGoal: 7,
    leakSpawnT: 0.35,
    volleysFired: 0,
    volleysGoal: 4,
    volleyTimer: 1.0,
    volleyPending: false,
    volleyPattern: 2, // Start with signature Two-Handed X-Cross or sweeping arcs!
    frostSpawnedPit: false,
    floodSpawned: 0,
    floodTarget: 78,
    floodPopped: 0,
    floodClearGoal: 54,
    floodBoomsSpawned: 0,
    floodBoomsTarget: 4,
    floodFrostSpawned: 0,
    pinataSpawned: false,
    floodSpawnAcc: 0,
    clearT: 0,
    totalPops: 0,
    combo: 0,
    bestCombo: 0,
    comboTimer: 0,
    paletteIndex: 0,
  };
}

export function startWave(d, waveNum) {
  d.wave = waveNum;
  d.paletteIndex = (waveNum - 1) % WAVE_PALETTES.length;
  d.beat = 'leak';
  d.beatT = 0;
  d.slowMoT = 0;
  d.timeScale = 1.0;
  d.leakPops = 0;
  d.leakGoal = Math.min(11, 6 + waveNum);
  d.leakSpawnT = 0.25;
  d.volleysFired = 0;
  d.volleysGoal = Math.min(5, 4 + Math.floor((waveNum - 1) / 2));
  d.volleyTimer = 1.15;
  d.volleyPending = false;
  d.volleyPattern = (waveNum - 1) % 4;
  d.frostSpawnedPit = false;
  d.floodSpawned = 0;
  d.floodTarget = clamp(76 + (waveNum - 1) * 3, FLOOD_TARGET_MIN, FLOOD_TARGET_MAX);
  d.floodPopped = 0;
  d.floodClearGoal = Math.round(d.floodTarget * 0.68);
  d.floodBoomsSpawned = 0;
  d.floodBoomsTarget = Math.min(6, 3 + waveNum);
  d.floodFrostSpawned = 0;
  d.pinataSpawned = false;
  d.floodSpawnAcc = 0;
  d.clearT = 0;
  d.pitTelegraph = 0;
  d.frameShake = 0;
}

// Smooth bullet-time scaler (3.5 s Frost Slow-Mo: world slows to 0.36x, hands stay 1.0x!)
export function stepSlowMo(d, realDt) {
  if (d.slowMoT > 0) {
    d.slowMoT = Math.max(0, d.slowMoT - realDt);
  }
  const target = d.slowMoT > 0 ? SLOW_MO_SCALE : 1.0;
  const rate = d.slowMoT > 0 ? 11.0 : 5.5;
  d.timeScale += (target - d.timeScale) * Math.min(1, realDt * rate);
  return d.timeScale;
}

// ---- 8. Choreographed Two-Handed Pit Volley Formations ----
// Patterns:
//   0 = Left-to-Right Ribbon Sweep
//   1 = Right-to-Left Ribbon Sweep
//   2 = Two-Handed Symmetric X-Cross (left & right ribbons cross cleanly through center!)
//   3 = Flowing Figure-8 Infinity Arc (continuous lemniscate curve for fluid two-hand ribbons!)
export function computeVolleyArcTargets(pattern, count, pitPos, zone, floorY, baseEye, spanX, strikeZ) {
  const targets = [];
  const yLow = Math.max(floorY + 0.96, zone.low + 0.06);
  const yHigh = Math.min(baseEye + 0.28, zone.high - 0.04);
  const yMid = (yLow + yHigh) * 0.5;
  const yHalf = Math.max(0.16, (yHigh - yLow) * 0.46);
  const p = ((pattern % 4) + 4) % 4;

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5; // 0..1
    const u = t * 2 - 1;                         // -1..+1
    let x = pitPos.x;
    let y = yMid;
    let z = strikeZ;
    let stagger = i * 0.11;

    if (p === 0) {
      // Left-to-Right sweeping arch
      x = pitPos.x + u * spanX;
      y = yLow + (1 - u * u * 0.65) * (yHigh - yLow);
      z = strikeZ - Math.abs(u) * 0.10;
    } else if (p === 1) {
      // Right-to-Left sweeping arch
      x = pitPos.x - u * spanX;
      y = yLow + (1 - u * u * 0.65) * (yHigh - yLow);
      z = strikeZ - Math.abs(u) * 0.10;
    } else if (p === 2) {
      // Two-Handed Symmetric X-Cross (alternating diagonals from bottom-left->top-right & bottom-right->top-left)
      const arm = i % 2 === 0 ? 1 : -1;
      const stepIdx = Math.floor(i / 2);
      const armCount = Math.max(1, Math.ceil(count / 2) - 1);
      const au = (stepIdx / armCount) * 2 - 1; // -1..+1 along diagonal
      x = pitPos.x + arm * au * spanX * 0.92;
      y = yMid + au * yHalf * 0.95;
      z = strikeZ + (arm > 0 ? 0.06 : -0.06);
      stagger = stepIdx * 0.14;
    } else {
      // Flowing Figure-8 Infinity Arc (parametric Lissajous / lemniscate curve)
      const theta = t * Math.PI * 2;
      x = pitPos.x + Math.sin(theta) * spanX * 0.94;
      y = yMid + Math.sin(theta * 2) * yHalf * 0.82;
      z = strikeZ + Math.cos(theta) * 0.12;
      stagger = i * 0.10;
    }

    targets.push({
      x,
      y: clamp(y, floorY + 0.95, baseEye + 0.30),
      z,
      stagger,
    });
  }
  return targets;
}

// Compute ballistic launch velocity from subterranean floor pit to chest-to-eye strike apex
export function pitVolleyVelocity(pitPos, targetX, apexY, targetZ, gravity = 3.2) {
  const startY = pitPos.y - 0.16;
  const rise = Math.max(0.55, apexY - startY);
  const vy = Math.sqrt(2 * gravity * rise);
  const tApex = vy / gravity;
  return {
    vx: (targetX - pitPos.x) / Math.max(0.35, tApex),
    vy,
    vz: (targetZ - pitPos.z) / Math.max(0.35, tApex),
    tApex,
  };
}
