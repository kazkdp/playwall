// Sand Carve: decoupled 2D wall marble physics + 3D AR chute/furniture/floor ballistics.
// - Fixed 1/60s timestep with 3 substeps per frame (decoupled from 72/90Hz XR refresh).
// - Zero per-frame heap allocations inside the simulation loop.
// - Adaptive aspect-ratio & physical marble radius scaling up to 1.20m x 1.15m walls.
// - True velocity-driven 3D rolling spin (rotX/rotY/rotZ), tactile squash-and-stretch impulses,
//   smooth tangential herd flow, and lively furniture + real-floor (y = 0) bounce scatter.

import {
  GRID_W, GRID_H, CELL_AIR, CELL_ROCK,
  MARBLE_R_U, EXIT_U_MIN, EXIT_U_MAX, EXIT_V_START,
} from './sand-field.js';
import { MARBLE_COLORS, DORMANT_COLOR, GOLDEN_COLOR, barTilt } from './levels.js';

export const MAX_MARBLES = 160;
const DEFAULT_ASPECT = GRID_H / GRID_W; // 1.25
const FIXED_DT = 1 / 60;
const SUBSTEPS = 3;
const SUB_DT = FIXED_DT / SUBSTEPS;

const GRAV_U = 2.45;            // 2D gravity in board-width units / s^2
const MAX_WALL_SPEED = 2.15;
const G_3D = 6.8;               // 3D AR gravity (m/s^2)
const FLOOR_RESTITUTION = 0.56;
const TABLE_RESTITUTION = 0.52;
const FLOOR_RADIUS_MAX = 3.0;   // clamp floor marbles within 3m of wall origin
const FLOOR_LIFE = 7.0;         // stay rolling on floor ~7s before shimmer pop-out
const WIN_PAUSE = 4.0;
export const RAIN_PAUSE = 9.5;   // a level that ends a set of five: marble rain, then the next level          // seconds of celebration (marbles spreading over the floor) before the next level

// Pre-computed 12-point circumference sampling table (zero trig in hot loop)
const N_SAMPLES = 12;
const COS12 = new Float32Array(N_SAMPLES);
const SIN12 = new Float32Array(N_SAMPLES);
for (let k = 0; k < N_SAMPLES; k++) {
  const a = (k / N_SAMPLES) * Math.PI * 2;
  COS12[k] = Math.cos(a);
  SIN12[k] = Math.sin(a);
}

// Curved 3D glass chute spline from bottom of board (z = 0.015) jutting ~25 cm forward into room.
export function evalChutePoint(t, boardBottomY, out, z0 = 0.016) {
  const s = Math.max(0, Math.min(1, t));
  const angle = s * (Math.PI * 0.44);
  const reachZ = 0.255;
  const dropY = 0.135;
  out.x = 0;
  out.y = boardBottomY + 0.012 - Math.sin(angle) * dropY - s * s * 0.025;
  out.z = z0 + (1 - Math.cos(angle)) * reachZ;
  return out;
}

export function evalChuteTangent(t, out) {
  const s = Math.max(0, Math.min(1, t));
  const angle = s * (Math.PI * 0.44);
  const dy = -Math.cos(angle) * 0.135 * (Math.PI * 0.44) - 0.05 * s;
  const dz = Math.sin(angle) * 0.255 * (Math.PI * 0.44);
  const len = Math.hypot(dy, dz) || 1;
  out.x = 0;
  out.y = dy / len;
  out.z = dz / len;
  return out;
}

function makeMarble(id) {
  return {
    id,
    active: false,
    mode: 'wall', // 'dormant' | 'wall' | 'chute' | 'air' | 'floor' | 'shimmer' | 'void'
    color: MARBLE_COLORS[0],
    golden: false,
    rain: false, // thrown out by the marble rain (batted in mid-air too)
    // 2D normalized board state (u in [0,1], v in [0,1])
    u: 0.5,
    v: 0.15,
    vu: 0,
    vv: 0, // vertical velocity in board-width units / s (divide by aspect for dv/dt)
    gatesMask: 0,
    paintMask: 0,
    wakePop: 0,
    // Expressive visual reaction state (rolling orientation + elastic squash-and-stretch)
    rotX: (id * 1.37) % (Math.PI * 2),
    rotY: (id * 2.19) % (Math.PI * 2),
    rotZ: (id * 0.91) % (Math.PI * 2),
    squash: 0, // 0..1 elastic impact impulse
    // 3D AR state (wall-local metres)
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    chuteT: 0,
    chuteSpeed: 1.5,
    chuteOffX: 0,
    floorAge: 0,
    resting: false,
    shadowY: -1.2,
    shimmerT: 0,
    voidT: 0,
    voidX: 0,
    voidY: 0,
    scale: 1,
  };
}

// Small seeded PRNG (Mulberry32): the simulation's randomness is repeatable, so a level plays
// the same way every time it is loaded (and the unit tests are deterministic).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class MarbleSim {
  constructor(sandField, callbacks = {}) {
    this._rand = mulberry32(0x5a17c0de);
    this.sand = sandField;
    this.cb = callbacks;
    this.marbles = Array.from({ length: MAX_MARBLES }, (_, i) => makeMarble(i));
    this.accum = 0;
    this.level = null;
    this.boardW = 0.65;
    this.boardH = 0.8125;
    this.aspect = DEFAULT_ASPECT;
    this.boardCenterY = 0.06;
    this.floorY = -1.35;

    // Consistent physical marble size (clamped to ~1.55–2.25 cm radius for ideal hand/eye scale)
    this.marbleR = 0.0182;
    this.marbleRU = MARBLE_R_U;

    // Counter pill + level buttons anchor, wall-local metres (beside the chute, under the board)
    this.hud = { x: 0.2, y: -0.45, z: 0.022 };

    // Depth of the board (the frame sticks out of the wall; layout.js): marbles on the board roll
    // just behind the sand's face, the chute starts there, and nothing in the room goes into the frame.
    this.wallZ = 0.016;
    this.chuteZ0 = 0.016;
    this.frameFrontZ = 0;
    this.frameBottomY = -Infinity;

    // Live furniture AABBs in wall-local metres: [{ minX, maxX, minY, maxY, minZ, maxZ }]
    this.furniture = [];

    // Dynamic level elements
    this.pinwheels = [];
    this.gates = [];
    this.voids = [];
    this.bumpers = [];  // bouncy pads: marbles boing off them
    this.paints = [];   // paint bars: marbles change colour as they roll through
    this.gems = [];     // gems buried in the sand: digging them free pops them out

    // Counters & win flow: a marble counts the moment it shoots out of the chute
    this.collected = 0;
    this.quota = 8;
    this.chuteLaunched = 0;
    this.phase = 'play'; // 'play' | 'grace' (quota met, celebrating) | 'complete'
    this.phaseT = 0;
    this.rockSoundCd = 0;
    this.pinSoundCd = 0;

    // Stuck-level rescue detection (drives friendly Reset button pulse when quota is unreachable or stalled)
    this.hasCarved = false;
    this.stallTime = 0;
    this.isStuck = false;
    this._stuckCheckT = 0;
    this._wasQuotaMet = false;
    this.winPause = WIN_PAUSE;
    this._rainLeft = 0;
    this._rainT = 0;

    // Reusable scratch vectors (zero allocations in tick!)
    this._p = { x: 0, y: 0, z: 0 };
    this._t = { x: 0, y: 0, z: 0 };
  }

  setLayout({ boardW, boardH, boardCenterY, floorY, sandZ = null, frame = null }) {
    this.boardW = boardW;
    this.boardH = boardH;
    this.aspect = boardH / boardW;
    this.boardCenterY = boardCenterY;
    this.floorY = floorY;

    // Physical marble radius stays joyful & hand-friendly across compact (0.6m) through huge (1.2m) walls
    this.marbleR = Math.max(0.0155, Math.min(0.0225, boardW * MARBLE_R_U));
    this.marbleRU = this.marbleR / boardW;

    const boardBottomY = boardCenterY - boardH * 0.5;
    if (Number.isFinite(sandZ)) {
      this.wallZ = sandZ - this.marbleR * 1.05;
      this.chuteZ0 = sandZ - 0.004;
    }
    if (frame) {
      this.frameFrontZ = frame.frontZ + 0.02;
      this.frameBottomY = frame.y0;
      // the marble counter sits on the bottom beam, right of the chute
      this.hud.x = Math.max(0.19, boardW * 0.30);
      this.hud.y = frame.y0 + frame.beamH * 0.5;
      this.hud.z = frame.frontZ + 0.018;
    } else {
      this.hud.x = Math.max(0.19, boardW * 0.30);
      this.hud.y = boardBottomY - 0.048;
      this.hud.z = 0.022;
    }
  }

  setFurniture(boxes) {
    this.furniture = boxes || [];
  }

  get marbleRadiusM() {
    return this.marbleR;
  }

  get boardBottomY() {
    return this.boardCenterY - this.boardH * 0.5;
  }

  uvToWall(u, v, out) {
    out.x = (u - 0.5) * this.boardW;
    out.y = this.boardCenterY + (0.5 - v) * this.boardH;
    out.z = this.wallZ;
    return out;
  }

  wallToUV(x, y, out) {
    out.u = x / this.boardW + 0.5;
    out.v = 0.5 - (y - this.boardCenterY) / this.boardH;
    return out;
  }

  loadLevel(level) {
    this.level = level;
    this._rand = mulberry32(0x5a17c0de + (level.id ?? 0) * 7919);
    this.accum = 0;
    this.collected = 0;
    this.quota = level.quota;
    this.chuteLaunched = 0;
    this.phase = 'play';
    this.phaseT = 0;
    this.hasCarved = false;
    this.stallTime = 0;
    this.isStuck = false;
    this._stuckCheckT = 0;
    this._wasQuotaMet = false;

    for (const m of this.marbles) {
      m.active = false;
      m.scale = 1;
      m.gatesMask = 0;
      m.paintMask = 0;
      m.wakePop = 0;
      m.squash = 0;
      m.floorAge = 0;
      m.shimmerT = 0;
      m.voidT = 0;
      m.golden = false;
      m.rain = false;
      m.resting = false;
    }

    this.pinwheels = (level.pinwheels || []).map(pw => ({
      ...pw,
      angle: 0,
      hitCd: 0,
    }));
    this.gates = (level.gates || []).map(g => ({
      ...g,
      used: false,
      flash: 0,
    }));
    this.voids = (level.voids || []).map(vd => ({
      ...vd,
      phase: 0,
    }));
    this.bumpers = (level.bumpers || []).map(b => ({ ...b, hit: 0 }));
    this.paints = (level.paints || []).map(pt => ({ ...pt, flash: 0 }));
    this.gems = (level.gems || []).map((g, i) => ({ ...g, i, found: false }));

    let colorIdx = 0;
    const rScale = this.marbleRU / MARBLE_R_U;
    for (const sp of level.spawns) {
      const spread = Math.max(this.marbleRU * 2.5, sp.r * rScale * 0.72);
      this._spawnCluster(sp.u, sp.v, sp.count, spread, 'wall', () => MARBLE_COLORS[(colorIdx++) % MARBLE_COLORS.length]);
    }
    for (const pk of level.pockets) {
      const spread = Math.max(this.marbleRU * 2.3, pk.r * rScale * 0.72);
      this._spawnCluster(pk.u, pk.v, pk.count, spread, 'dormant', () => DORMANT_COLOR);
    }
  }

  // Marble rain (Kas 2026-12-07, idea 6): when a set of levels is done, a
  // burst of marbles pours out of the whole sand wall into the room to bat
  // about. They don't count; the level waits RAIN_PAUSE before moving on.
  startRain(n = 40, colors = MARBLE_COLORS) {
    this._rainLeft = n;
    this._rainT = 0;
    this._rainColors = colors;
    this._rainI = 0;
    this.winPause = Math.max(this.winPause, RAIN_PAUSE);
  }

  _stepRain(dt) {
    this._rainT += dt;
    // about 2 seconds of pouring, a few marbles per frame
    let n = Math.min(this._rainLeft, Math.max(1, Math.round(dt * 22)));
    while (n-- > 0) {
      const m = this._allocMarble();
      this._rainLeft--;
      if (!m) continue;
      const cols = this._rainColors;
      m.active = true;
      m.mode = 'air';
      m.rain = true;
      m.golden = false;
      m.color = cols[(this._rainI++) % cols.length];
      m.scale = 1;
      m.squash = 0.6;
      m.floorAge = 0;
      m.shimmerT = 0;
      m.resting = false;
      m.x = (this._rand() - 0.5) * this.boardW * 0.9;
      m.y = this.boardBottomY + this.boardH * (0.15 + this._rand() * 0.8);
      m.z = this.wallZ + 0.03;
      m.vx = (this._rand() - 0.5) * 0.9;
      m.vy = 0.5 + this._rand() * 0.9;
      m.vz = 0.8 + this._rand() * 0.9;
      m.shadowY = this._supportYBelow(m.x, m.y, m.z);
      this.cb.onRainMarble?.(m);
    }
  }

  _allocMarble() {
    for (let i = 0; i < MAX_MARBLES; i++) {
      if (!this.marbles[i].active) return this.marbles[i];
    }
    let oldest = null;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (m.mode === 'shimmer' || m.mode === 'floor') {
        if (!oldest || m.floorAge > oldest.floorAge) oldest = m;
      }
    }
    return oldest;
  }

  _spawnCluster(cu, cv, count, spreadR, mode, pickColor) {
    const rU = this.marbleRU;
    const step = rU * 2.08;
    const aspect = this.aspect;
    for (let i = 0; i < count; i++) {
      const m = this._allocMarble();
      if (!m) break;
      const a = i * 2.3999632;
      const dist = i === 0 ? 0 : Math.min(Math.max(rU, spreadR - rU), Math.sqrt(i) * step * 0.62);
      m.active = true;
      m.mode = mode;
      m.color = pickColor(i);
      m.golden = false;
      m.rain = false;
      m.u = cu + Math.cos(a) * dist;
      m.v = cv + (Math.sin(a) * dist) / aspect;
      m.vu = 0;
      m.vv = 0;
      m.gatesMask = 0;
      m.paintMask = 0;
      m.wakePop = 0;
      m.squash = 0;
      m.rotX = (i * 1.13 + cu * 5.2) % (Math.PI * 2);
      m.rotY = (i * 2.07 + cv * 4.1) % (Math.PI * 2);
      m.rotZ = (i * 0.79) % (Math.PI * 2);
      m.scale = 1;
      m.floorAge = 0;
      m.shimmerT = 0;
      m.voidT = 0;
      m.resting = false;
      this.uvToWall(m.u, m.v, m);
    }
  }

  // Triggered when a hand reaches near rolling/flying AR marbles (light playful bat!)
  batNearHands(handPoints) {
    if (!handPoints || !handPoints.length) return;
    const rM = this.marbleRadiusM;
    const reach = 0.115 + rM;
    const reachSq = reach * reach;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active || (m.mode !== 'floor' && !(m.mode === 'air' && (m.golden || m.rain)))) continue;
      for (let h = 0; h < handPoints.length; h++) {
        const hp = handPoints[h];
        const dx = m.x - hp.x, dy = m.y - hp.y, dz = m.z - hp.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < reachSq && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d, ny = dy / d, nz = dz / d;
          const push = Math.min(2.6, Math.max(0.65, hp.speed * 1.15));
          m.vx = m.vx * 0.35 + (hp.vx * 0.65 + nx * push);
          m.vy = Math.max(0.35, m.vy * 0.3 + hp.vy * 0.45 + Math.max(0.25, ny) * push * 0.55);
          m.vz = m.vz * 0.35 + (hp.vz * 0.65 + nz * push);
          m.squash = 0.85;
          m.resting = false;
          m.floorAge = Math.min(m.floorAge, FLOOR_LIFE * 0.45);
          if (m.mode === 'air' && m.golden) {
            m.vy = Math.max(0.45, m.vy);
            this.cb.onGoldenBat?.(m);
          } else {
            this.cb.onHandBat?.(m, push);
          }
          break;
        }
      }
    }
  }

  // Advance simulation using a fixed 1/60s accumulator split into 3 substeps.
  step(dt, handPoints = null) {
    const clamped = Math.min(dt, 0.05);
    this.accum += clamped;
    this.rockSoundCd = Math.max(0, this.rockSoundCd - clamped);
    this.pinSoundCd = Math.max(0, this.pinSoundCd - clamped);

    for (const g of this.gates) g.flash = Math.max(0, g.flash - clamped * 2.4);
    for (const vd of this.voids) vd.phase += clamped * 3.2;
    for (const b of this.bumpers) b.hit = Math.max(0, b.hit - clamped * 5);
    for (const pt of this.paints) pt.flash = Math.max(0, pt.flash - clamped * 2.4);
    this._checkGems();

    // Decay elastic squash-and-stretch cleanly (~110 ms snappy bounce-back)
    const sqDecay = clamped * 8.5;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (m.squash > 0) m.squash = Math.max(0, m.squash - sqDecay);
    }

    // Quota met -> short celebration while the last marbles spread over the floor -> next level
    if (this.phase === 'grace') {
      this.phaseT += clamped;
      if (this.phaseT >= this.winPause) {
        this.phase = 'complete';
        this.cb.onLevelComplete?.();
      }
    }

    if (this._rainLeft > 0) this._stepRain(clamped);

    if (handPoints) this.batNearHands(handPoints);

    let steps = 0;
    while (this.accum >= FIXED_DT && steps < 4) {
      this.accum -= FIXED_DT;
      steps++;
      for (let s = 0; s < SUBSTEPS; s++) {
        this._substep(SUB_DT);
      }
    }

    // Periodically evaluate stuck-level rescue state (~4 Hz, zero per-frame overhead)
    this._stuckCheckT += clamped;
    if (this._stuckCheckT >= 0.25) {
      const elapsedCheck = this._stuckCheckT;
      this._stuckCheckT = 0;
      this._updateStuckState(elapsedCheck);
    }
  }

  markCarved() {
    this.hasCarved = true;
    this.stallTime = 0;
  }

  _updateStuckState(checkDt) {
    if (this.phase !== 'play' || this.collected >= this.quota) {
      this.isStuck = false;
      this.stallTime = 0;
      return;
    }

    let reachable = 0;
    let wallOrDormant = 0;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;
      if (m.mode === 'wall' || m.mode === 'dormant' || m.mode === 'chute' || m.mode === 'air') {
        reachable++;
        if (m.mode === 'wall' || m.mode === 'dormant') wallOrDormant++;
      }
    }

    // Include remaining potential clones from untriggered multiplier gates still reachable below marbles
    let gatePotential = 0;
    if (wallOrDormant > 0) {
      for (const g of this.gates) {
        if (g.mode === 'add' && !g.used) gatePotential += g.value;
        else if (g.mode === 'mul') gatePotential += Math.min(12, wallOrDormant * Math.max(1, g.value - 1));
      }
    }

    if (this.collected + reachable + gatePotential < this.quota) {
      this.isStuck = true;
      return;
    }

    // Marbles sitting still is NOT stuck: the player may just be thinking, and more digging
    // always helps. Only an unreachable quota counts (the game then restarts the level itself).
    this.isStuck = false;
  }

  _substep(dt) {
    for (let p = 0; p < this.pinwheels.length; p++) {
      const pw = this.pinwheels[p];
      pw.angle += pw.speed * dt;
      if (pw.hitCd > 0) pw.hitCd -= dt;
    }

    this._stepWallMarbles(dt);
    this._stepWallPairs();
    this._stepARMarbles(dt);
    this._stepARPairs();
  }

  _stepWallMarbles(dt) {
    const sand = this.sand;
    const rU = this.marbleRU;
    const aspect = this.aspect;
    // Scale gravity gently so wider boards feel just as brisk and joyful as compact boards
    const grav = GRAV_U * (0.65 / Math.max(0.55, this.boardW));

    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;

      if (m.mode === 'dormant') {
        this.uvToWall(m.u, m.v, m);
        continue;
      }

      if (m.mode === 'void') {
        m.voidT += dt * 3.4;
        m.u += (m.voidX - m.u) * Math.min(1, dt * 10);
        m.v += (m.voidY - m.v) * Math.min(1, dt * 10);
        m.rotZ += dt * 14;
        m.scale = Math.max(0.001, 1 - m.voidT);
        this.uvToWall(m.u, m.v, m);
        if (m.voidT >= 1) m.active = false;
        continue;
      }

      if (m.mode !== 'wall') continue;

      if (m.wakePop > 0) {
        m.wakePop = Math.max(0, m.wakePop - dt * 4.5);
        m.scale = 1 + 0.32 * Math.sin(m.wakePop * Math.PI);
      } else {
        m.scale = 1;
      }

      // Gravity + speed clamp
      m.vv += grav * dt;
      const spdSq = m.vu * m.vu + m.vv * m.vv;
      if (spdSq > MAX_WALL_SPEED * MAX_WALL_SPEED) {
        const s = MAX_WALL_SPEED / Math.sqrt(spdSq);
        m.vu *= s; m.vv *= s;
      }

      m.u += m.vu * dt;
      m.v += (m.vv / aspect) * dt;

      // True rolling spin across the carved sand channel!
      const invR = 1 / Math.max(0.01, rU);
      m.rotZ -= m.vu * dt * invR * 0.92;
      m.rotX += m.vv * dt * invR * 0.58;

      // 12-point circumference normal sampling against decoupled occupancy grid
      let nx = 0, ny = 0, hits = 0, hitRock = false;
      for (let k = 0; k < N_SAMPLES; k++) {
        const su = m.u + COS12[k] * rU;
        const sv = m.v + (SIN12[k] * rU) / aspect;
        const cell = sand.cellAtUV(su, sv);
        if (cell !== CELL_AIR) {
          nx -= COS12[k];
          ny -= SIN12[k];
          hits++;
          if (cell === CELL_ROCK) hitRock = true;
        }
      }

      if (hits > 0) {
        const nLen = Math.hypot(nx, ny);
        if (nLen > 1e-4) {
          nx /= nLen;
          ny /= nLen;
          const push = rU * (0.09 + 0.24 * (hits / N_SAMPLES));
          m.u += nx * push;
          m.v += (ny * push) / aspect;

          const vn = m.vu * nx + m.vv * ny;
          if (vn < 0) {
            const rest = hitRock ? 0.40 : 0.16;
            m.vu -= (1 + rest) * vn * nx;
            m.vv -= (1 + rest) * vn * ny;
            const tx = -ny, ty = nx;
            const vt = m.vu * tx + m.vv * ty;
            const fric = hitRock ? 0.996 : 0.992;
            m.vu = (m.vu - vt * tx) + vt * fric * tx;
            m.vv = (m.vv - vt * ty) + vt * fric * ty;

            if (hitRock && -vn > 0.42) {
              m.squash = Math.max(m.squash, Math.min(0.75, -vn * 0.48));
              if (this.rockSoundCd <= 0) {
                this.rockSoundCd = 0.08;
                this.cb.onRockBounce?.(m, -vn);
              }
            }
          }

          // Anti-wedge nudge: glide smoothly downhill around tiny stair-step pixels
          if (hits >= 3 && Math.hypot(m.vu, m.vv) < 0.22 && ny < -0.15) {
            const tx = -ny, ty = nx;
            const dir = ty > 0 ? 1 : (ty < 0 ? -1 : (m.u < 0.5 ? 1 : -1));
            m.vu += tx * dir * 0.48 * dt;
            m.vv += Math.abs(ty) * 0.36 * dt;
          }
        } else {
          m.vu *= 0.7;
          m.vv *= 0.7;
        }
      }

      // Pinwheel blade collisions
      for (let p = 0; p < this.pinwheels.length; p++) {
        const pw = this.pinwheels[p];
        const du = m.u - pw.u;
        const dv = (m.v - pw.v) * aspect;
        const maxR = pw.radius + rU + 0.02;
        if (du * du + dv * dv > maxR * maxR) continue;
        const bladeStep = (Math.PI * 2) / pw.blades;
        const bladeHalfThick = 0.015;
        for (let b = 0; b < pw.blades; b++) {
          const ba = pw.angle + b * bladeStep;
          const bx = Math.cos(ba) * pw.radius;
          const by = Math.sin(ba) * pw.radius;
          const proj = Math.max(0, Math.min(1, (du * bx + dv * by) / (pw.radius * pw.radius)));
          const cx = bx * proj, cy = by * proj;
          const rx = du - cx, ry = dv - cy;
          const dSq = rx * rx + ry * ry;
          const minD = rU + bladeHalfThick;
          if (dSq < minD * minD && dSq > 1e-8) {
            const d = Math.sqrt(dSq);
            const bnx = rx / d, bny = ry / d;
            const pen = minD - d;
            m.u += bnx * pen;
            m.v += (bny * pen) / aspect;
            const bvx = -pw.speed * cy * 1.15;
            const bvy = pw.speed * cx * 1.15;
            const rvx = m.vu - bvx, rvy = m.vv - bvy;
            const rvn = rvx * bnx + rvy * bny;
            if (rvn < 0) {
              m.vu -= 1.48 * rvn * bnx;
              m.vv -= 1.48 * rvn * bny;
              m.squash = 0.78;
              if (pw.hitCd <= 0 && this.pinSoundCd <= 0) {
                pw.hitCd = 0.09;
                this.pinSoundCd = 0.07;
                this.cb.onPinwheelFlick?.(m);
              }
            }
          }
        }
      }

      // Multiplier gates (+5 / x2)
      for (let g = 0; g < this.gates.length; g++) {
        const bit = 1 << g;
        if (m.gatesMask & bit) continue;
        const gate = this.gates[g];
        if (Math.abs(m.v - (gate.v + barTilt(gate) * (m.u - gate.u))) < 0.03 && Math.abs(m.u - gate.u) < gate.width * 0.5) {
          m.gatesMask |= bit;
          m.squash = 0.72;
          if (gate.mode === 'mul') {
            gate.flash = 1;
            const clones = Math.max(1, gate.value - 1);
            for (let c = 0; c < clones; c++) {
              this._spawnClone(m, gate, bit, c);
            }
            this.cb.onGateTrigger?.(gate, m);
          } else if (gate.mode === 'add' && !gate.used) {
            gate.used = true;
            gate.flash = 1;
            for (let c = 0; c < gate.value; c++) {
              this._spawnClone(m, gate, bit, c);
            }
            this.cb.onGateTrigger?.(gate, m);
          }
        }
      }

      // Bouncy pads: push the marble out and send it off a little faster (a happy boing)
      for (let b = 0; b < this.bumpers.length; b++) {
        const bp = this.bumpers[b];
        const du = m.u - bp.u;
        const dv = (m.v - bp.v) * aspect;
        const minD = bp.r + rU;
        const dSq = du * du + dv * dv;
        if (dSq >= minD * minD || dSq < 1e-10) continue;
        const d = Math.sqrt(dSq);
        const nx = du / d, ny = dv / d;
        m.u += nx * (minD - d);
        m.v += (ny * (minD - d)) / aspect;
        const vn = m.vu * nx + m.vv * ny;
        if (vn < 0.35) {
          const kick = Math.max(0.55, -vn * 1.25);
          m.vu += (kick - vn) * nx;
          m.vv += (kick - vn) * ny;
          m.squash = 0.85;
          if (bp.hit < 0.5) this.cb.onBumper?.(bp, m);
          bp.hit = 1;
        }
      }

      // Paint bars: roll through to change colour (purely for fun)
      for (let pIdx = 0; pIdx < this.paints.length; pIdx++) {
        const pt = this.paints[pIdx];
        if (m.paintMask & (1 << pIdx)) continue;
        if (Math.abs(m.v - (pt.v + barTilt(pt) * (m.u - pt.u))) < 0.03 && Math.abs(m.u - pt.u) < pt.width * 0.5) {
          m.paintMask |= 1 << pIdx;
          if (!m.golden) m.color = pt.color;
          m.squash = Math.max(m.squash, 0.6);
          pt.flash = 1;
          this.cb.onPaint?.(pt, m);
        }
      }

      // Void hazard pits (Levels 6–8)
      for (let vIdx = 0; vIdx < this.voids.length; vIdx++) {
        const vd = this.voids[vIdx];
        const du = vd.u - m.u;
        const dv = (vd.v - m.v) * aspect;
        const d = Math.hypot(du, dv);
        if (d < vd.r * 1.15 && d > 1e-4) {
          const pull = (1 - d / (vd.r * 1.15)) * 4.5 * dt;
          m.vu += (du / d) * pull;
          m.vv += (dv / d) * pull;
        }
        if (d < vd.r * 0.68) {
          m.mode = 'void';
          m.voidT = 0;
          m.voidX = vd.u;
          m.voidY = vd.v;
          this.cb.onVoidSwallow?.(m);
          break;
        }
      }
      if (m.mode !== 'wall') {
        this.uvToWall(m.u, m.v, m);
        continue;
      }

      // Clamp safety inside horizontal bounds
      m.u = Math.max(0.03, Math.min(0.97, m.u));
      if (m.v < 0.03) { m.v = 0.03; m.vv = Math.max(0, m.vv); }

      // Bottom exit chute handoff -> 3D AR physics!
      if (m.v >= EXIT_V_START && m.u >= EXIT_U_MIN - 0.03 && m.u <= EXIT_U_MAX + 0.03) {
        m.mode = 'chute';
        m.chuteT = 0;
        m.chuteSpeed = Math.max(1.55, Math.min(2.6, 1.35 + Math.abs(m.vv) * 0.65));
        m.chuteOffX = Math.max(-0.028, Math.min(0.028, (m.u - 0.5) * this.boardW * 0.55));
        this.chuteLaunched++;
        if (this.chuteLaunched % 10 === 0) {
          m.golden = true;
          m.color = GOLDEN_COLOR;
        }
        evalChutePoint(0, this.boardBottomY, this._p, this.chuteZ0);
        m.x = this._p.x + m.chuteOffX;
        m.y = this._p.y;
        m.z = this._p.z;
        this.cb.onChuteEnter?.(m);
        continue;
      }

      this.uvToWall(m.u, m.v, m);
    }
  }

  _spawnClone(src, gate, bit, idx) {
    const c = this._allocMarble();
    if (!c) return;
    const rU = this.marbleRU;
    c.active = true;
    c.mode = 'wall';
    c.color = MARBLE_COLORS[(src.id + idx + 2) % MARBLE_COLORS.length];
    c.golden = false;
    c.rain = false;
    const spread = ((idx % 2 === 0 ? 1 : -1) * (Math.floor(idx / 2) + 1)) * (rU * 1.15);
    c.u = Math.max(0.06, Math.min(0.94, src.u + spread * 0.6));
    c.v = Math.min(0.90, gate.v + 0.022 + (idx % 3) * 0.012);
    c.vu = src.vu * 0.6 + spread * 2.2;
    c.vv = Math.max(0.28, src.vv * 0.85);
    c.gatesMask = src.gatesMask | bit;
    c.paintMask = src.paintMask;
    c.wakePop = 0.85;
    c.squash = 0.85;
    c.rotX = src.rotX + idx * 1.1;
    c.rotY = src.rotY + idx * 1.7;
    c.rotZ = src.rotZ + idx * 0.8;
    c.scale = 1;
    c.floorAge = 0;
    c.shimmerT = 0;
    c.voidT = 0;
    c.resting = false;
    this.uvToWall(c.u, c.v, c);
  }

  _stepWallPairs() {
    const rU = this.marbleRU;
    const aspect = this.aspect;
    const minD = rU * 2.02;
    const minDSq = minD * minD;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const a = this.marbles[i];
      if (!a.active || (a.mode !== 'wall' && a.mode !== 'dormant')) continue;
      for (let j = i + 1; j < MAX_MARBLES; j++) {
        const b = this.marbles[j];
        if (!b.active || (b.mode !== 'wall' && b.mode !== 'dormant')) continue;
        if (a.mode === 'dormant' && b.mode === 'dormant') continue;

        const du = b.u - a.u;
        const dv = (b.v - a.v) * aspect;
        const dSq = du * du + dv * dv;
        if (dSq >= minDSq || dSq < 1e-9) continue;

        if (a.mode === 'dormant') this._wakeMarble(a);
        if (b.mode === 'dormant') this._wakeMarble(b);

        const d = Math.sqrt(dSq);
        const nx = du / d, ny = dv / d;
        const overlap = (minD - d) * 0.48;
        a.u -= nx * overlap;
        a.v -= (ny * overlap) / aspect;
        b.u += nx * overlap;
        b.v += (ny * overlap) / aspect;

        const rvx = b.vu - a.vu, rvy = b.vv - a.vv;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          // Soft elastic separation + gentle tangential slip so herds glide smoothly like oiled beads
          const imp = -0.64 * vn;
          a.vu -= imp * nx; a.vv -= imp * ny;
          b.vu += imp * nx; b.vv += imp * ny;
          // Subtle lateral slip when stacked vertically so columns flow fluidly around curves
          if (Math.abs(nx) < 0.25 && Math.abs(ny) > 0.85) {
            const slip = (a.id & 1 ? 1 : -1) * 0.018;
            a.vu -= slip; b.vu += slip;
          }
        }
      }
    }
  }

  _wakeMarble(m) {
    m.mode = 'wall';
    m.color = MARBLE_COLORS[m.id % MARBLE_COLORS.length];
    m.wakePop = 1;
    m.squash = 0.92;
    m.vv = -0.22;
    m.vu = (this._rand() - 0.5) * 0.26;
    this.cb.onWake?.(m);
  }

  _stepARMarbles(dt) {
    const rM = this.marbleRadiusM;
    const invRM = 1 / Math.max(0.008, rM);

    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;

      if (m.mode === 'chute') {
        m.chuteT += m.chuteSpeed * dt;
        // Spin rapidly forward as marble shoots down the translucent 3D glass chute!
        m.rotX += m.chuteSpeed * dt * 11.5;
        if (m.chuteT >= 1) {
          evalChutePoint(1, this.boardBottomY, this._p, this.chuteZ0);
          evalChuteTangent(1, this._t);
          const launchSpd = m.golden ? 0.72 : (0.58 + (this._rand() - 0.5) * 0.08);
          m.mode = 'air';
          m.x = this._p.x + m.chuteOffX;
          m.y = this._p.y;
          m.z = this._p.z;
          // Fan out so the marbles spread across the floor instead of piling up in one spot
          m.vx = (this._rand() - 0.5) * 0.55 + m.chuteOffX * 4.0;
          m.vy = m.golden ? 0.36 : (this._t.y * launchSpd + 0.08);
          m.vz = this._t.z * launchSpd * (m.golden ? 1.15 : 1.0) + this._rand() * 0.25;
          m.shadowY = this._supportYBelow(m.x, m.y, m.z);
          this._countMarble(m);
        } else {
          evalChutePoint(m.chuteT, this.boardBottomY, this._p, this.chuteZ0);
          m.x = this._p.x + m.chuteOffX * (1 - 0.35 * m.chuteT);
          m.y = this._p.y + rM * 0.65;
          m.z = this._p.z;
        }
        continue;
      }

      if (m.mode === 'air') {
        const gScale = m.golden ? 0.62 : 1.0;
        m.vy -= G_3D * gScale * dt;
        const prevY = m.y;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        m.rotX += m.vz * dt * invRM * 0.65;
        m.rotZ -= m.vx * dt * invRM * 0.65;

        const supY = this._supportYBelow(m.x, m.y, m.z);
        m.shadowY = supY;
        if (m.y <= supY + rM) {
          m.mode = 'floor';
          m.floorAge = 0;
          m.resting = false;
        }
        continue;
      }

      if (m.mode === 'floor') {
        m.floorAge += dt;
        if (m.floorAge >= FLOOR_LIFE) {
          m.mode = 'shimmer';
          m.shimmerT = 0;
          this.cb.onShimmerPop?.(m);
          continue;
        }

        const prevX = m.x, prevY = m.y, prevZ = m.z;
        m.vy -= G_3D * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;

        // True physical ball-rolling spin across furniture & real living-room floor!
        m.rotX += m.vz * dt * invRM;
        m.rotZ -= m.vx * dt * invRM;

        // 1. Check Quest-scanned furniture boxes (tables, couches, benches)
        let landedOnFurniture = false;
        for (let f = 0; f < this.furniture.length; f++) {
          const box = this.furniture[f];
          if (m.x + rM < box.minX || m.x - rM > box.maxX || m.z + rM < box.minZ || m.z - rM > box.maxZ) continue;
          if (prevY >= box.maxY + rM * 0.25 && m.y < box.maxY + rM) {
            m.y = box.maxY + rM;
            const impact = -m.vy;
            if (impact > 0.20) {
              m.vy = impact * TABLE_RESTITUTION;
              m.vx += (this._rand() - 0.5) * 0.22;
              m.vz += (this._rand() - 0.5) * 0.22;
              m.squash = Math.min(1, impact * 0.42);
              this.cb.onFloorBounce?.(m, impact, 'table');
            } else {
              m.vy = 0;
              const rollDrag = Math.exp(-0.78 * dt);
              m.vx *= rollDrag;
              m.vz *= rollDrag;
            }
            landedOnFurniture = true;
            break;
          }
          if (m.y < box.maxY && m.y > box.minY) {
            const dxMin = Math.abs(prevX - box.minX), dxMax = Math.abs(prevX - box.maxX);
            const dzMin = Math.abs(prevZ - box.minZ), dzMax = Math.abs(prevZ - box.maxZ);
            const mMin = Math.min(dxMin, dxMax, dzMin, dzMax);
            if (mMin === dxMin) { m.x = box.minX - rM; m.vx = -Math.abs(m.vx) * 0.55; }
            else if (mMin === dxMax) { m.x = box.maxX + rM; m.vx = Math.abs(m.vx) * 0.55; }
            else if (mMin === dzMin) { m.z = box.minZ - rM; m.vz = -Math.abs(m.vz) * 0.55; }
            else { m.z = box.maxZ + rM; m.vz = Math.abs(m.vz) * 0.55; }
          }
        }

        // 2. Real physical floor plane (y = 0 in local-floor space -> wall-local floorY)
        const floorTop = this.floorY + rM;
        if (!landedOnFurniture && m.y <= floorTop) {
          m.y = floorTop;
          const impact = -m.vy;
          if (impact > 0.20) {
            m.vy = impact * FLOOR_RESTITUTION;
            m.vx += (this._rand() - 0.5) * 0.24;
            m.vz += (this._rand() - 0.5) * 0.24;
            m.squash = Math.min(1, impact * 0.44);
            m.resting = false;
            this.cb.onFloorBounce?.(m, impact, 'floor');
          } else {
            m.vy = 0;
            m.resting = true;
            const rollDrag = Math.exp(-0.72 * dt);
            m.vx *= rollDrag;
            m.vz *= rollDrag;
          }
        }

        // 3. Keep marbles gently in front of the wall & within 3.0m radius of the living room
        const minZ = m.y + rM > this.frameBottomY ? this.frameFrontZ + rM : 0.05;
        if (m.z < minZ) { m.z = minZ; m.vz = Math.abs(m.vz) * 0.55; }
        const radRoom = Math.hypot(m.x, m.z - 0.35);
        if (radRoom > FLOOR_RADIUS_MAX) {
          const nx = m.x / radRoom, nz = (m.z - 0.35) / radRoom;
          m.x = nx * FLOOR_RADIUS_MAX;
          m.z = 0.35 + nz * FLOOR_RADIUS_MAX;
          const vn = m.vx * nx + m.vz * nz;
          if (vn > 0) {
            m.vx -= 1.45 * vn * nx;
            m.vz -= 1.45 * vn * nz;
          }
        }

        m.shadowY = this._supportYBelow(m.x, m.y, m.z);
        continue;
      }

      if (m.mode === 'shimmer') {
        m.shimmerT += dt * 2.6;
        m.y += 0.16 * dt;
        m.rotY += dt * 8;
        const k = Math.min(1, m.shimmerT);
        m.scale = k < 0.25 ? (1 + k * 1.4) : Math.max(0.001, (1 - (k - 0.25) / 0.75) * 1.35);
        if (m.shimmerT >= 1) m.active = false;
      }
    }
  }

  // A gem counts as found once the sand over its centre has been dug away.
  _checkGems() {
    for (const g of this.gems) {
      if (g.found) continue;
      if (this.sand.cellAtUV(g.u, g.v) === 0) {
        g.found = true;
        this.cb.onGemFound?.(g);
      }
    }
  }

  // A marble leaving the chute counts towards the level quota.
  _countMarble(m) {
    if (this.phase === 'complete') return;
    this.collected++;
    const crossedQuota = !this._wasQuotaMet && this.collected >= this.quota;
    if (crossedQuota) {
      this._wasQuotaMet = true;
      this.isStuck = false;
    }
    this.cb.onCollect?.(m, this.collected, this.quota, crossedQuota);
    if (this.phase === 'play' && this.collected >= this.quota) {
      this.phase = 'grace';
      this.phaseT = 0;
      this.cb.onWin?.(m.x, m.y, m.z);
    }
  }

  _supportYBelow(x, y, z) {
    let best = this.floorY;
    for (let f = 0; f < this.furniture.length; f++) {
      const box = this.furniture[f];
      if (x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ && box.maxY <= y + 0.04 && box.maxY > best) {
        best = box.maxY;
      }
    }
    return best;
  }

  _stepARPairs() {
    const minD = this.marbleRadiusM * 2.02;
    const minDSq = minD * minD;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const a = this.marbles[i];
      if (!a.active || a.mode !== 'floor') continue;
      for (let j = i + 1; j < MAX_MARBLES; j++) {
        const b = this.marbles[j];
        if (!b.active || b.mode !== a.mode) continue;

        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq >= minDSq || dSq < 1e-9) continue;

        const d = Math.sqrt(dSq);
        const nx = dx / d, ny = dy / d, nz = dz / d;
        const pen = (minD - d) * 0.45;
        a.x -= nx * pen; a.y -= ny * pen * 0.5; a.z -= nz * pen;
        b.x += nx * pen; b.y += ny * pen * 0.5; b.z += nz * pen;
        const rvx = b.vx - a.vx, rvy = b.vy - a.vy, rvz = b.vz - a.vz;
        const vn = rvx * nx + rvy * ny + rvz * nz;
        if (vn < 0) {
          const imp = -0.76 * vn;
          a.vx -= imp * nx; a.vy -= imp * ny; a.vz -= imp * nz;
          b.vx += imp * nx; b.vy += imp * ny; b.vz += imp * nz;
          if (-vn > 0.35) {
            const sq = Math.min(0.45, -vn * 0.22);
            a.squash = Math.max(a.squash, sq);
            b.squash = Math.max(b.squash, sq);
          }
        }
      }
    }
  }
}
