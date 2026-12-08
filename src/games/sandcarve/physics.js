// Sand Carve: decoupled 2D wall marble physics + 3D room ballistics.
// - Fixed 1/60 s timestep with 3 substeps (decoupled from the 72/90 Hz XR refresh); room
//   marble pairs once per fixed step. Seeded randomness, so a level plays the same every time.
// - Zero per-frame heap allocations inside the simulation loop.
// - On the wall: marbles roll through the dug channels and over sloping ledges, boing off
//   Bouncy Mushroom Springs and ride Air Draft Fans (the only two toys, Kas 2026-12-08).
// - Deep Dig: a first stage drains into a corked funnel; once its quota is in, the game pans to
//   the second stage and the funnel's marbles drop in at its top (startPan).
// - In the room: the glass chute aims every marble into the treasure basin on the floor, where
//   they clink, settle and fall asleep; a splashed-out marble hops back in after a moment. The
//   full crown launches the basin's marbles as the marble rain (launchBasin).

import {
  GRID_W, GRID_H, CELL_AIR, CELL_ROCK,
  MARBLE_R_U, EXIT_U_MIN, EXIT_U_MAX, EXIT_V_START,
} from './sand-field.js';
import { MARBLE_COLORS, DORMANT_COLOR, GOLDEN_COLOR } from './levels.js';

export const MAX_MARBLES = 160;
const DEFAULT_ASPECT = GRID_H / GRID_W; // 1.25
const FIXED_DT = 1 / 60;
const SUBSTEPS = 3;
const SUB_DT = FIXED_DT / SUBSTEPS;

const GRAV_U = 2.45;            // 2D gravity in board-width units / s^2
const MAX_WALL_SPEED = 2.15;
const G_3D = 6.8;               // 3D room gravity (m/s^2)
const FLOOR_RESTITUTION = 0.5;
const TABLE_RESTITUTION = 0.5;
const FLOOR_RADIUS_MAX = 3.0;   // clamp floor marbles within 3 m of the wall
const FLOOR_LIFE = 7.0;         // rain marbles roll about ~7 s before a shimmer pop
const WIN_PAUSE = 4.0;
export const RAIN_PAUSE = 9.5;  // a level that ends a set of five: marble rain, then the next level
export const PAN_TIME = 0.85;   // Deep Dig pan between the two stages (ease in-out)

// Marble size in metres (22% smaller than before the studio pass)
export const MARBLE_R_MIN = 0.0121;
export const MARBLE_R_MAX = 0.0176;

// Toys
const SPRING_KICK = 1.05;       // boing speed, in board widths / s on a 0.65 m board
const FAN_ACC = 1.7;            // draft acceleration, as a multiple of gravity

// Treasure basin on the floor
export const BASIN_R = 0.17;          // inner radius
export const BASIN_WALL = 0.022;      // wall thickness
export const BASIN_H = 0.10;          // rim height above the floor
const BASIN_FLOOR = 0.016;            // inside floor height at the centre
const BASIN_CURVE = 0.6;              // bowl: floor rises by BASIN_CURVE * r^2 towards the wall
export const BASIN_MAX = 80;          // more than this: the oldest one sparkles away
const HOP_REST = 1.0;                 // a splashed-out marble rests this long, then hops back

// Pre-computed 12-point circumference sampling table (zero trig in hot loop)
const N_SAMPLES = 12;
const COS12 = new Float32Array(N_SAMPLES);
const SIN12 = new Float32Array(N_SAMPLES);
for (let k = 0; k < N_SAMPLES; k++) {
  const a = (k / N_SAMPLES) * Math.PI * 2;
  COS12[k] = Math.cos(a);
  SIN12[k] = Math.sin(a);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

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
    // 'dormant' | 'wall' | 'funnel' (gulped by the plug) | 'held' (waiting in the funnel) |
    // 'scroll' (left behind on the first stage while it pans away) | 'chute' | 'air' |
    // 'floor' | 'basin' | 'shimmer'
    mode: 'wall',
    color: MARBLE_COLORS[0],
    golden: false,
    rain: false,     // thrown out by the marble rain (batted in mid-air too)
    // 2D board state (u, v in [0, 1] of the current stage; velocities in board widths / s)
    u: 0.5, v: 0.15, vu: 0, vv: 0,
    wakePop: 0,
    springCd: 0,
    funnelT: 0, fu: 0, fv: 0,
    rotX: (id * 1.37) % (Math.PI * 2),
    rotY: (id * 2.19) % (Math.PI * 2),
    rotZ: (id * 0.91) % (Math.PI * 2),
    squash: 0,
    // 3D room state (wall-local metres)
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    chuteT: 0, chuteSpeed: 1.5, chuteOffX: 0,
    floorAge: 0, restT: 0, hops: 0, sleep: false, basinT: 0,
    resting: false,
    shadowY: -1.2,
    shimmerT: 0,
    scale: 1,
  };
}

export class MarbleSim {
  constructor(sandField, callbacks = {}) {
    this.sand = sandField;
    this.cb = callbacks;
    this._rand = mulberry32(0x5a17c0de);
    this.marbles = Array.from({ length: MAX_MARBLES }, (_, i) => makeMarble(i));
    this.accum = 0;
    this.level = null;
    this.stage = null;
    this.boardW = 0.65;
    this.boardH = 0.8125;
    this.aspect = DEFAULT_ASPECT;
    this.boardCenterY = 0.06;
    this.floorY = -1.35;
    this.marbleR = 0.0142;
    this.marbleRU = MARBLE_R_U;

    // Counter anchor, wall-local metres (on the bottom beam beside the chute)
    this.hud = { x: 0.2, y: -0.45, z: 0.022 };
    this.wallZ = 0.016;
    this.chuteZ0 = 0.016;
    this.frameFrontZ = 0;
    this.frameBottomY = -Infinity;

    // Live furniture AABBs in wall-local metres: [{ minX, maxX, minY, maxY, minZ, maxZ }]
    this.furniture = [];
    // The treasure basin on the floor (null: marbles just roll about and sparkle away)
    this.basin = null;
    this.basinCount = 0;

    this.springs = [];
    this.fans = [];
    this.gems = [];

    // Counters & win flow: a marble counts the moment it shoots out of the chute
    // (or, on a funnel stage, the moment the funnel swallows it)
    this.collected = 0;
    this.quota = 8;
    this.chuteLaunched = 0;
    this.phase = 'play'; // 'play' | 'plug' (funnel full) | 'grace' (quota met) | 'complete'
    this.phaseT = 0;
    this.rockSoundCd = 0;
    this.springSoundCd = 0;
    this.fanSoundCd = 0;

    // Pan between the two stages of a Deep Dig
    this.panT = -1;
    this.panE = 0;

    this.hasCarved = false;
    this.isStuck = false;
    this._stuckCheckT = 0;
    this._wasQuotaMet = false;
    this.winPause = WIN_PAUSE;
    this._rainLeft = 0;
    this._rainT = 0;

    this._p = { x: 0, y: 0, z: 0 };
    this._t = { x: 0, y: 0, z: 0 };
    this._room = new Int16Array(MAX_MARBLES);
  }

  setLayout({ boardW, boardH, boardCenterY, floorY, sandZ = null, frame = null }) {
    this.boardW = boardW;
    this.boardH = boardH;
    this.aspect = boardH / boardW;
    this.boardCenterY = boardCenterY;
    this.floorY = floorY;
    this.marbleR = Math.max(MARBLE_R_MIN, Math.min(MARBLE_R_MAX, boardW * MARBLE_R_U));
    this.marbleRU = this.marbleR / boardW;
    if (this.basin) this.basin.y = floorY;

    const boardBottomY = boardCenterY - boardH * 0.5;
    if (Number.isFinite(sandZ)) {
      this.wallZ = sandZ - this.marbleR * 1.05;
      this.chuteZ0 = sandZ - 0.004;
    }
    this.hud.x = Math.max(0.19, boardW * 0.30);
    if (frame) {
      this.frameFrontZ = frame.frontZ + 0.02;
      this.frameBottomY = frame.y0;
      this.hud.y = frame.y0 + frame.beamH * 0.5;
      this.hud.z = frame.frontZ + 0.018;
    } else {
      this.hud.y = boardBottomY - 0.048;
      this.hud.z = 0.022;
    }
  }

  setFurniture(boxes) {
    this.furniture = boxes || [];
  }

  // The treasure basin: centre (x, z) on the floor, wall-local metres. Moving it carries the
  // marbles that are in it.
  setBasin(x, z) {
    if (!this.basin) {
      this.basin = { x, z, y: this.floorY, r: BASIN_R, wall: BASIN_WALL, h: BASIN_H };
      return;
    }
    const dx = x - this.basin.x, dz = z - this.basin.z;
    if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return;
    this.basin.x = x; this.basin.z = z;
    for (const m of this.marbles) {
      if (m.active && m.mode === 'basin') { m.x += dx; m.z += dz; }
    }
  }

  get marbleRadiusM() { return this.marbleR; }
  get boardBottomY() { return this.boardCenterY - this.boardH * 0.5; }
  get panning() { return this.panT >= 0; }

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

  // Load the first stage of a level (or a bare stage). Marbles already out in the room (in the
  // basin, flying, rolling) stay where they are.
  loadLevel(levelOrStage) {
    const stage = levelOrStage.stages ? levelOrStage.stages[0] : levelOrStage;
    this.level = levelOrStage.stages ? levelOrStage : null;
    this._rand = mulberry32(0x5a17c0de + (levelOrStage.id ?? 0) * 7919);
    this.accum = 0;
    this.chuteLaunched = 0;
    this.phase = 'play';
    this.phaseT = 0;
    this.hasCarved = false;
    this.isStuck = false;
    this._stuckCheckT = 0;
    this._wasQuotaMet = false;
    this.winPause = WIN_PAUSE;
    this.panT = -1;
    this.panE = 0;
    for (const m of this.marbles) {
      if (!m.active) continue;
      if (m.mode === 'wall' || m.mode === 'dormant' || m.mode === 'funnel' || m.mode === 'held' || m.mode === 'scroll') m.active = false;
    }
    this._enterStage(stage);
  }

  _enterStage(stage) {
    this.stage = stage;
    this.collected = 0;
    this.quota = stage.quota;
    this.springs = (stage.springs || []).map(s => ({ ...s, hit: 0 }));
    this.fans = (stage.fans || []).map(f => {
      const a = (f.angle * Math.PI) / 180;
      return { ...f, cx: Math.cos(a), cy: -Math.sin(a), busy: 0 };
    });
    this.gems = (stage.gems || []).map((g, k) => ({ ...g, i: g.index ?? k, found: false }));

    let colorIdx = 0;
    const rScale = this.marbleRU / MARBLE_R_U;
    for (const sp of stage.spawns || []) {
      const spread = Math.max(this.marbleRU * 2.5, sp.r * rScale * 0.72);
      this._spawnCluster(sp.u, sp.v, sp.count, spread, 'wall', () => MARBLE_COLORS[(colorIdx++) % MARBLE_COLORS.length]);
    }
    for (const pk of stage.pockets || []) {
      const spread = Math.max(this.marbleRU * 2.3, pk.r * rScale * 0.72);
      this._spawnCluster(pk.u, pk.v - (pk.lift || 0) / this.aspect, pk.count, spread, 'dormant', () => DORMANT_COLOR);
    }
  }

  // Deep Dig: the plug has popped. The funnel's marbles (and any still rolling) drop into the
  // next stage at its entry; sleeping ones are left behind and pan away with the first stage.
  // The sand field must already hold the next stage (sandField.loadLevel(..., stageIndex 1)).
  startPan(nextStage) {
    const entry = nextStage.entry || { u: 0.5, v: 0.1 };
    let n = 0;
    for (const m of this.marbles) {
      if (!m.active) continue;
      if (m.mode === 'dormant') { m.mode = 'scroll'; continue; }
      if (m.mode !== 'held' && m.mode !== 'funnel' && m.mode !== 'wall') continue;
      // a little cluster at the entry, keeping their colours
      const a = n * 2.3999632, d = n === 0 ? 0 : Math.min(0.05, Math.sqrt(n) * this.marbleRU * 1.3);
      m.mode = 'wall';
      m.u = entry.u + Math.cos(a) * d;
      m.v = entry.v + (Math.sin(a) * d) / this.aspect;
      m.vu = 0; m.vv = 0.2;
      m.scale = 1; m.funnelT = 0;
      n++;
    }
    this.phase = 'play';
    this.phaseT = 0;
    this._wasQuotaMet = false;
    this._enterStage(nextStage);
    this.panT = 0;
    this.panE = 0;
    this._placePan();
    return n;
  }

  _placePan() {
    const e = this.panE, H = this.boardH, top = this.boardCenterY + H * 0.5, bot = top - H, r = this.marbleR;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;
      let shift;
      if (m.mode === 'scroll') shift = e * H;
      else if (m.mode === 'wall' || m.mode === 'dormant') shift = -(1 - e) * H;
      else continue;
      this.uvToWall(m.u, m.v, m);
      m.y += shift;
      // fade out past the sand's edges (the marbles are not clipped by the frame)
      const inside = Math.min(top - m.y, m.y - bot);
      m.scale = Math.max(0, Math.min(1, inside / (2 * r) + 0.5));
    }
  }

  // Marble rain (Kas 2026-12-07, idea 6): extra marbles burst out of the whole sand wall into
  // the room to bat about. They don't count; the level waits RAIN_PAUSE before moving on.
  startRain(n = 40, colors = MARBLE_COLORS) {
    this._rainLeft = n;
    this._rainT = 0;
    this._rainColors = colors;
    this._rainI = 0;
    this.winPause = Math.max(this.winPause, RAIN_PAUSE);
  }

  // The full crown launches every marble in the basin (and the ones hopping back to it) up into
  // the room as the marble rain (Kas 2026-12-08). Returns how many flew.
  launchBasin() {
    const b = this.basin;
    let n = 0;
    for (const m of this.marbles) {
      if (!m.active || m.rain) continue;
      if (m.mode !== 'basin' && m.mode !== 'floor' && !(m.mode === 'air' && m.hops > 0)) continue;
      const a = this._rand() * Math.PI * 2, out = 0.35 + this._rand() * 0.75;
      m.mode = 'air';
      m.rain = true;
      m.sleep = false;
      m.floorAge = 0;
      m.vx = Math.cos(a) * out;
      m.vz = Math.sin(a) * out + 0.2;
      m.vy = 2.1 + this._rand() * 1.3;
      if (b) m.y = Math.max(m.y, b.y + b.h * 0.6);
      m.squash = 0.7;
      m.shadowY = this._supportYBelow(m.x, m.y, m.z);
      this.cb.onRainMarble?.(m);
      n++;
    }
    this.basinCount = 0;
    this.winPause = Math.max(this.winPause, RAIN_PAUSE);
    return n;
  }

  _stepRain(dt) {
    this._rainT += dt;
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
      m.sleep = false;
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
      if (m.mode === 'shimmer' || m.mode === 'floor' || m.mode === 'basin') {
        if (!oldest || m.floorAge + m.basinT > oldest.floorAge + oldest.basinT) oldest = m;
      }
    }
    if (oldest?.mode === 'basin') this.basinCount--;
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
      m.wakePop = 0;
      m.springCd = 0;
      m.squash = 0;
      m.rotX = (i * 1.13 + cu * 5.2) % (Math.PI * 2);
      m.rotY = (i * 2.07 + cv * 4.1) % (Math.PI * 2);
      m.rotZ = (i * 0.79) % (Math.PI * 2);
      m.scale = 1;
      m.floorAge = 0;
      m.restT = 0;
      m.hops = 0;
      m.basinT = 0;
      m.sleep = false;
      m.shimmerT = 0;
      m.resting = false;
      this.uvToWall(m.u, m.v, m);
    }
  }

  // A hand near marbles in the room bats them; in the basin it splashes them up
  batNearHands(handPoints) {
    if (!handPoints || !handPoints.length) return;
    const rM = this.marbleRadiusM;
    const reach = 0.115 + rM;
    const reachSq = reach * reach;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;
      const inBasin = m.mode === 'basin';
      if (m.mode !== 'floor' && !inBasin && !(m.mode === 'air' && (m.golden || m.rain))) continue;
      for (let h = 0; h < handPoints.length; h++) {
        const hp = handPoints[h];
        const dx = m.x - hp.x, dy = m.y - hp.y, dz = m.z - hp.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < reachSq && dSq > 1e-6) {
          if (inBasin && hp.speed < 0.25) break; // a resting hand doesn't splash
          const d = Math.sqrt(dSq);
          const nx = dx / d, ny = dy / d, nz = dz / d;
          const push = Math.min(2.6, Math.max(0.65, hp.speed * 1.15));
          m.vx = m.vx * 0.35 + (hp.vx * 0.65 + nx * push);
          m.vy = Math.max(0.35, m.vy * 0.3 + hp.vy * 0.45 + Math.max(0.25, ny) * push * 0.55);
          m.vz = m.vz * 0.35 + (hp.vz * 0.65 + nz * push);
          m.squash = 0.85;
          m.resting = false;
          m.sleep = false;
          m.restT = 0;
          if (inBasin) {
            m.vy = Math.max(m.vy, 1.1 + 0.6 * Math.min(1, hp.speed));
            m.mode = 'air';
            this.basinCount--;
            this.cb.onSplash?.(m);
          } else if (m.mode === 'air' && m.golden) {
            m.vy = Math.max(0.45, m.vy);
            this.cb.onGoldenBat?.(m);
          } else {
            m.floorAge = Math.min(m.floorAge, FLOOR_LIFE * 0.45);
            this.cb.onHandBat?.(m, push);
          }
          break;
        }
      }
    }
  }

  step(dt, handPoints = null) {
    const clamped = Math.min(dt, 0.05);
    this.accum += clamped;
    this.rockSoundCd = Math.max(0, this.rockSoundCd - clamped);
    this.springSoundCd = Math.max(0, this.springSoundCd - clamped);
    this.fanSoundCd = Math.max(0, this.fanSoundCd - clamped);
    for (const s of this.springs) s.hit = Math.max(0, s.hit - clamped * 5);
    for (const f of this.fans) f.busy = Math.max(0, f.busy - clamped * 2);
    if (!this.panning) this._checkGems();

    const sqDecay = clamped * 8.5;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (m.squash > 0) m.squash = Math.max(0, m.squash - sqDecay);
    }

    if (this.phase === 'grace') {
      this.phaseT += clamped;
      if (this.phaseT >= this.winPause) {
        this.phase = 'complete';
        this.cb.onLevelComplete?.();
      }
    }

    if (this._rainLeft > 0) this._stepRain(clamped);
    if (handPoints) this.batNearHands(handPoints);

    if (this.panning) {
      this.panT += clamped;
      const k = Math.min(1, this.panT / PAN_TIME);
      this.panE = easeInOut(k);
      if (k >= 1) {
        this.panT = -1;
        this.panE = 1;
        for (const m of this.marbles) {
          if (m.active && m.mode === 'scroll') m.active = false;
          else if (m.active && (m.mode === 'wall' || m.mode === 'dormant')) { m.scale = 1; this.uvToWall(m.u, m.v, m); }
        }
        this.cb.onPanEnd?.();
      } else {
        this._placePan();
      }
    }

    let steps = 0;
    while (this.accum >= FIXED_DT && steps < 4) {
      this.accum -= FIXED_DT;
      steps++;
      for (let s = 0; s < SUBSTEPS; s++) this._substep(SUB_DT);
      this._stepRoomPairs();
    }

    this._stuckCheckT += clamped;
    if (this._stuckCheckT >= 0.25) {
      this._stuckCheckT = 0;
      this._updateStuckState();
    }
  }

  markCarved() {
    this.hasCarved = true;
  }

  // Only an unreachable quota is "stuck" (marbles sitting still are not: the player may be
  // thinking, and more digging always helps). The game then restarts the level by itself.
  _updateStuckState() {
    if (this.phase !== 'play' || this.panning || this.collected >= this.quota) {
      this.isStuck = false;
      return;
    }
    let reachable = 0;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;
      if (m.mode === 'wall' || m.mode === 'dormant' || m.mode === 'chute') reachable++;
    }
    this.isStuck = this.collected + reachable < this.quota;
  }

  _substep(dt) {
    if (!this.panning) this._stepWallMarbles(dt);
    if (!this.panning) this._stepWallPairs();
    this._stepRoomMarbles(dt);
  }

  _stepWallMarbles(dt) {
    const sand = this.sand;
    const rU = this.marbleRU;
    const aspect = this.aspect;
    // Scale gravity gently so wider boards feel just as brisk as compact boards
    const grav = GRAV_U * (0.65 / Math.max(0.55, this.boardW));
    const funnelExit = this.stage?.exit === 'funnel';

    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;

      if (m.mode === 'dormant') {
        this.uvToWall(m.u, m.v, m);
        continue;
      }

      // swallowed by the funnel: slide into the plug and shrink away
      if (m.mode === 'funnel') {
        m.funnelT += dt * 4;
        m.u += (0.5 - m.u) * Math.min(1, dt * 12);
        m.v += (1.0 - m.v) * Math.min(1, dt * 12);
        m.rotX += dt * 12;
        m.scale = Math.max(0.001, 1 - m.funnelT);
        this.uvToWall(m.u, m.v, m);
        if (m.funnelT >= 1) { m.mode = 'held'; m.scale = 0; }
        continue;
      }

      if (m.mode !== 'wall') continue;

      if (m.wakePop > 0) {
        m.wakePop = Math.max(0, m.wakePop - dt * 4.5);
        m.scale = 1 + 0.32 * Math.sin(m.wakePop * Math.PI);
      } else {
        m.scale = 1;
      }
      if (m.springCd > 0) m.springCd -= dt;

      m.vv += grav * dt;

      // Air Draft Fans: a steady push along the draft
      for (let f = 0; f < this.fans.length; f++) {
        const fan = this.fans[f];
        const du = m.u - fan.u, dv = (m.v - fan.v) * aspect;
        const along = du * fan.cx + dv * fan.cy;
        if (along < -0.02 || along > fan.len) continue;
        const side = Math.abs(-du * fan.cy + dv * fan.cx);
        if (side > fan.w * 0.5) continue;
        const k = FAN_ACC * grav * (1 - 0.45 * Math.max(0, along) / fan.len);
        m.vu += fan.cx * k * dt;
        m.vv += fan.cy * k * dt;
        if (fan.busy < 0.5) this.cb.onFan?.(fan, m);
        fan.busy = 1;
      }

      const spdSq = m.vu * m.vu + m.vv * m.vv;
      if (spdSq > MAX_WALL_SPEED * MAX_WALL_SPEED) {
        const s = MAX_WALL_SPEED / Math.sqrt(spdSq);
        m.vu *= s; m.vv *= s;
      }

      m.u += m.vu * dt;
      m.v += (m.vv / aspect) * dt;

      const invR = 1 / Math.max(0.005, rU);
      m.rotZ -= m.vu * dt * invR * 0.92;
      m.rotX += m.vv * dt * invR * 0.58;

      // 12-point circumference normal sampling against the occupancy grid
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

      // Bouncy Mushroom Springs: boing up and off towards the side the cap leans to
      for (let b = 0; b < this.springs.length; b++) {
        const sp = this.springs[b];
        const du = m.u - sp.u;
        const dv = (m.v - sp.v) * aspect;
        const minD = sp.r + rU;
        const dSq = du * du + dv * dv;
        if (dSq >= minD * minD || dSq < 1e-10) continue;
        const d = Math.sqrt(dSq);
        const nx2 = du / d, ny2 = dv / d;
        m.u += nx2 * (minD - d);
        m.v += (ny2 * (minD - d)) / aspect;
        const vn = m.vu * nx2 + m.vv * ny2;
        if (vn < 0.35 && m.springCd <= 0) {
          let kx = nx2 * 0.5 + sp.dir * 0.75, ky = Math.min(ny2, 0) * 0.5 - 0.7;
          const kl = Math.hypot(kx, ky);
          kx /= kl; ky /= kl;
          const speed = SPRING_KICK * Math.sqrt(grav / (GRAV_U * (0.65 / 0.65))) * (0.9 + 0.2 * this._rand());
          m.vu = kx * speed;
          m.vv = ky * speed;
          m.springCd = 0.15;
          m.squash = 0.85;
          if (this.springSoundCd <= 0) { this.springSoundCd = 0.06; this.cb.onSpring?.(sp, m); }
          sp.hit = 1;
        }
      }

      // Clamp safety inside horizontal bounds
      m.u = Math.max(0.03, Math.min(0.97, m.u));
      if (m.v < 0.03) { m.v = 0.03; m.vv = Math.max(0, m.vv); }

      // Bottom exit: the glass chute out into the room, or the corked funnel of a first stage
      if (m.v >= EXIT_V_START && m.u >= EXIT_U_MIN - 0.03 && m.u <= EXIT_U_MAX + 0.03) {
        if (funnelExit) {
          m.mode = 'funnel';
          m.funnelT = 0;
          this._countMarble(m, true);
          this.uvToWall(m.u, m.v, m);
          continue;
        }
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
          const imp = -0.64 * vn;
          a.vu -= imp * nx; a.vv -= imp * ny;
          b.vu += imp * nx; b.vv += imp * ny;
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

  // Ballistic throw from (x, y, z) into the basin (a little scatter so they don't stack)
  _aimAtBasin(m, gScale, flight = null) {
    const b = this.basin;
    const a = this._rand() * Math.PI * 2, rr = Math.sqrt(this._rand()) * b.r * 0.45;
    const tx = b.x + Math.cos(a) * rr, tz = b.z + Math.sin(a) * rr;
    const ty = b.y + BASIN_FLOOR + this.marbleR + 0.02;
    const dx = tx - m.x, dz = tz - m.z, dy = ty - m.y;
    const T = flight ?? Math.max(0.32, Math.min(0.8, 0.3 + Math.hypot(dx, dz) * 0.45));
    const g = G_3D * gScale;
    m.vx = dx / T;
    m.vz = dz / T;
    m.vy = (dy + 0.5 * g * T * T) / T;
  }

  _basinFloorY(rho) {
    return this.basin.y + BASIN_FLOOR + BASIN_CURVE * rho * rho;
  }

  _enterBasin(m) {
    m.mode = 'basin';
    m.sleep = false;
    m.restT = 0;
    m.basinT = 0;
    m.hops = 0;
    this.basinCount++;
    this.cb.onBasinLand?.(m, this.basinCount);
    if (this.basinCount > BASIN_MAX) {
      // the basin is full: its oldest marble sparkles away
      let oldest = null;
      for (const o of this.marbles) {
        if (o.active && o.mode === 'basin' && o !== m && (!oldest || o.basinT > oldest.basinT)) oldest = o;
      }
      if (oldest) {
        oldest.mode = 'shimmer';
        oldest.shimmerT = 0;
        this.basinCount--;
        this.cb.onShimmerPop?.(oldest);
      }
    }
  }

  _stepRoomMarbles(dt) {
    const rM = this.marbleRadiusM;
    const invRM = 1 / Math.max(0.006, rM);
    const b = this.basin;

    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (!m.active) continue;

      if (m.mode === 'chute') {
        m.chuteT += m.chuteSpeed * dt;
        m.rotX += m.chuteSpeed * dt * 11.5;
        if (m.chuteT >= 1) {
          evalChutePoint(1, this.boardBottomY, this._p, this.chuteZ0);
          evalChuteTangent(1, this._t);
          m.mode = 'air';
          m.x = this._p.x + m.chuteOffX;
          m.y = this._p.y;
          m.z = this._p.z;
          if (b) {
            this._aimAtBasin(m, m.golden ? 0.62 : 1, m.golden ? 0.95 : null);
          } else {
            const launchSpd = m.golden ? 0.72 : (0.58 + (this._rand() - 0.5) * 0.08);
            m.vx = (this._rand() - 0.5) * 0.55 + m.chuteOffX * 4.0;
            m.vy = m.golden ? 0.36 : (this._t.y * launchSpd + 0.08);
            m.vz = this._t.z * launchSpd * (m.golden ? 1.15 : 1.0) + this._rand() * 0.25;
          }
          m.shadowY = this._supportYBelow(m.x, m.y, m.z);
          this._countMarble(m, false);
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
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        m.rotX += m.vz * dt * invRM * 0.65;
        m.rotZ -= m.vx * dt * invRM * 0.65;
        if (m.rain) m.floorAge += dt * 0.3;

        if (b && m.vy < 0) {
          const dx = m.x - b.x, dz = m.z - b.z, rho = Math.hypot(dx, dz);
          const rimTop = b.y + b.h;
          if (rho < b.r - rM * 0.5 && m.y <= rimTop) {
            // dropped into the basin
            if (m.y <= this._basinFloorY(rho) + rM + 0.002 || m.y < rimTop - 0.01) {
              this._enterBasin(m);
              continue;
            }
          } else if (rho >= b.r - rM * 0.5 && rho < b.r + b.wall + rM && m.y <= rimTop + rM && m.y > rimTop - 0.03) {
            // clipped the rim: a tick, and a nudge inwards
            m.y = rimTop + rM;
            m.vy = -m.vy * 0.4;
            const k = 0.5 / Math.max(1e-3, rho);
            m.vx -= dx * k; m.vz -= dz * k;
            this.cb.onBasinTick?.(m);
          }
        }

        const supY = this._supportYBelow(m.x, m.y, m.z);
        m.shadowY = supY;
        if (m.y <= supY + rM) {
          m.mode = 'floor';
          m.floorAge = 0;
          m.restT = 0;
          m.resting = false;
        }
        continue;
      }

      if (m.mode === 'basin') {
        m.basinT += dt;
        if (m.rain) {
          m.floorAge += dt;
          if (m.floorAge >= FLOOR_LIFE) { this._shimmer(m); this.basinCount--; continue; }
        }
        if (m.sleep) continue;
        m.vy -= G_3D * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        m.rotX += m.vz * dt * invRM;
        m.rotZ -= m.vx * dt * invRM;
        const dx = m.x - b.x, dz = m.z - b.z;
        let rho = Math.hypot(dx, dz);
        let contact = false;
        // bowl floor
        const yb = this._basinFloorY(rho);
        if (m.y < yb + rM) {
          m.y = yb + rM;
          const s = 2 * BASIN_CURVE * rho;
          const inv = 1 / Math.sqrt(1 + s * s);
          const rx = rho > 1e-5 ? dx / rho : 0, rz = rho > 1e-5 ? dz / rho : 0;
          const nx = -s * rx * inv, ny = inv, nz = -s * rz * inv;
          const vn = m.vx * nx + m.vy * ny + m.vz * nz;
          if (vn < 0) {
            m.vx -= 1.3 * vn * nx; m.vy -= 1.3 * vn * ny; m.vz -= 1.3 * vn * nz;
            if (-vn > 0.35) { m.squash = Math.min(0.6, -vn * 0.3); this.cb.onBasinClink?.(m, -vn); }
          }
          contact = true;
        }
        // inner wall
        const lim = b.r - rM;
        if (rho > lim) {
          const rx = dx / rho, rz = dz / rho;
          m.x = b.x + rx * lim; m.z = b.z + rz * lim;
          const vr = m.vx * rx + m.vz * rz;
          if (vr > 0) {
            m.vx -= 1.45 * vr * rx; m.vz -= 1.45 * vr * rz;
            if (vr > 0.35) this.cb.onBasinClink?.(m, vr);
          }
          rho = lim;
        }
        if (contact) {
          const drag = Math.exp(-2.6 * dt);
          m.vx *= drag; m.vz *= drag;
          const sp = m.vx * m.vx + m.vy * m.vy + m.vz * m.vz;
          if (sp < 0.0025) {
            m.restT += dt;
            if (m.restT > 0.35) { m.sleep = true; m.vx = m.vy = m.vz = 0; }
          } else {
            m.restT = 0;
          }
        }
        if (m.y > b.y + b.h + 0.04 && m.vy > 0) { m.mode = 'air'; this.basinCount--; }
        m.shadowY = b.y + BASIN_FLOOR;
        continue;
      }

      if (m.mode === 'floor') {
        m.floorAge += dt;
        if ((m.rain || !b) && m.floorAge >= FLOOR_LIFE) {
          this._shimmer(m);
          continue;
        }

        const prevX = m.x, prevY = m.y, prevZ = m.z;
        m.vy -= G_3D * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        m.rotX += m.vz * dt * invRM;
        m.rotZ -= m.vx * dt * invRM;

        // 1. Quest-scanned furniture boxes (tables, couches, benches)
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

        // 2. The real floor
        const floorTop = this.floorY + rM;
        let resting = false;
        if (!landedOnFurniture && m.y <= floorTop) {
          m.y = floorTop;
          const impact = -m.vy;
          if (impact > 0.20) {
            m.vy = impact * FLOOR_RESTITUTION;
            m.vx += (this._rand() - 0.5) * 0.24;
            m.vz += (this._rand() - 0.5) * 0.24;
            m.squash = Math.min(1, impact * 0.44);
            this.cb.onFloorBounce?.(m, impact, 'floor');
          } else {
            m.vy = 0;
            resting = true;
            const rollDrag = Math.exp(-1.4 * dt);
            m.vx *= rollDrag;
            m.vz *= rollDrag;
          }
        }
        m.resting = resting;

        // 3. The basin's outside wall
        if (b) {
          const dx = m.x - b.x, dz = m.z - b.z, rho = Math.hypot(dx, dz), out = b.r + b.wall + rM;
          if (rho < out && m.y < b.y + b.h + rM && rho > 1e-4) {
            const rx = dx / rho, rz = dz / rho;
            m.x = b.x + rx * out; m.z = b.z + rz * out;
            const vr = m.vx * rx + m.vz * rz;
            if (vr < 0) { m.vx -= 1.5 * vr * rx; m.vz -= 1.5 * vr * rz; }
          }
        }

        // 4. Keep marbles in front of the wall and within 3 m of it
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

        // 5. A splashed-out marble rests a moment, then hops back into the basin
        if (b && !m.rain) {
          const slow = m.vx * m.vx + m.vz * m.vz < 0.04;
          m.restT = (resting || landedOnFurniture) && slow ? m.restT + dt : 0;
          if (m.restT >= HOP_REST) {
            if (m.hops >= 4) { this._shimmer(m); continue; }
            m.hops++;
            m.restT = 0;
            m.mode = 'air';
            m.y += 0.005;
            this._aimAtBasin(m, 1, 0.55);
            this.cb.onHop?.(m);
            continue;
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

  _shimmer(m) {
    m.mode = 'shimmer';
    m.shimmerT = 0;
    this.cb.onShimmerPop?.(m);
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

  // Shake every gem still buried in this stage loose (before a Deep Dig pans away from it)
  freeAllGems() {
    for (const g of this.gems) {
      if (g.found) continue;
      g.found = true;
      this.cb.onGemFound?.(g);
    }
  }

  // A marble leaving the chute (or swallowed by a first stage's funnel) counts towards the quota.
  _countMarble(m, funnel) {
    if (this.phase === 'complete') return;
    this.collected++;
    const crossedQuota = !this._wasQuotaMet && this.collected >= this.quota;
    if (crossedQuota) {
      this._wasQuotaMet = true;
      this.isStuck = false;
    }
    if (funnel) {
      this.cb.onFunnel?.(m, this.collected, this.quota, crossedQuota);
      if (crossedQuota && this.phase === 'play') {
        this.phase = 'plug';
        this.phaseT = 0;
        this.cb.onFunnelFull?.();
      }
      return;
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
    const b = this.basin;
    if (b && y > b.y + BASIN_FLOOR && Math.hypot(x - b.x, z - b.z) < b.r) best = b.y + BASIN_FLOOR;
    for (let f = 0; f < this.furniture.length; f++) {
      const box = this.furniture[f];
      if (x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ && box.maxY <= y + 0.04 && box.maxY > best) {
        best = box.maxY;
      }
    }
    return best;
  }

  // Room marbles bump into each other: in the basin (asleep ones hold still like a pile) and on
  // the floor. Once per fixed step, over a packed list.
  _stepRoomPairs() {
    const list = this._room;
    let n = 0;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = this.marbles[i];
      if (m.active && (m.mode === 'basin' || m.mode === 'floor')) list[n++] = i;
    }
    const minD = this.marbleRadiusM * 2.02;
    const minDSq = minD * minD;
    for (let ii = 0; ii < n; ii++) {
      const a = this.marbles[list[ii]];
      for (let jj = ii + 1; jj < n; jj++) {
        const b = this.marbles[list[jj]];
        if (a.mode !== b.mode) continue;
        if (a.sleep && b.sleep) continue;
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq >= minDSq || dSq < 1e-9) continue;
        const d = Math.sqrt(dSq);
        const nx = dx / d, ny = dy / d, nz = dz / d;
        const rvx = b.vx - a.vx, rvy = b.vy - a.vy, rvz = b.vz - a.vz;
        const vn = rvx * nx + rvy * ny + rvz * nz;
        const pen = minD - d;
        // a hard knock wakes a sleeping marble; otherwise it holds still like part of the pile
        if (a.sleep && vn < -0.4) { a.sleep = false; a.restT = 0; }
        if (b.sleep && vn < -0.4) { b.sleep = false; b.restT = 0; }
        if (a.sleep || b.sleep) {
          const mv = a.sleep ? b : a, s = a.sleep ? 1 : -1;
          mv.x += nx * pen * s; mv.y += ny * pen * s; mv.z += nz * pen * s;
          const v2 = (mv.vx * nx + mv.vy * ny + mv.vz * nz) * s;
          if (v2 < 0) { mv.vx -= 1.4 * v2 * nx * s; mv.vy -= 1.4 * v2 * ny * s; mv.vz -= 1.4 * v2 * nz * s; }
          continue;
        }
        const half = pen * 0.5;
        a.x -= nx * half; a.y -= ny * half; a.z -= nz * half;
        b.x += nx * half; b.y += ny * half; b.z += nz * half;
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
