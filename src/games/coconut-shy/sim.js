// Coconut Shy custom 120 Hz ballistic & comedic-wobble simulation.
// Pure (no three.js, no Havok/WASM). Fixed pooled structures so `step()`
// allocates zero objects per frame.
//
// Coordinates: booth-root metres (glass at z = 0, stall at z < 0, player at z > 0).
import { clamp, POST_COUNT } from './layout.js';
import { buildWave, seeded } from './waves.js';

export const G_BALL = 6.0;          // slightly floaty so calm bare-hand throws feel crisp
export const G_COCO = 7.4;          // weighty backward peg arc
export const G_HELM = 8.4;          // tin helmet pop-off gravity
export const CLEAR_HOLD = 0.24;     // celebratory bell beat before posts drop
export const DROP_DUR = 0.34;       // empty posts drop down cleanly
export const RISE_DUR = 0.62;       // fresh 5 coconuts spring back up (~1.2 s total transition!)
const STEP = 1 / 120;

export const MAX_BALLS = 10;
export const MAX_CURTAIN_IMPACTS = 6;

const easeOutBack = x => {
  x = clamp(x, 0, 1);
  const c = 1.65;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

// Swept-sphere closest point along segment p0 -> p1 to sphere center (cx, cy, cz).
// Writes into `out` to avoid per-frame allocations.
export function sweepSphere(p0x, p0y, p0z, p1x, p1y, p1z, cx, cy, cz, out) {
  const vx = p1x - p0x, vy = p1y - p0y, vz = p1z - p0z;
  const wx = cx - p0x, wy = cy - p0y, wz = cz - p0z;
  const vv = vx * vx + vy * vy + vz * vz;
  const t = vv > 1e-10 ? clamp((wx * vx + wy * vy + wz * vz) / vv, 0, 1) : 0;
  const qx = p0x + vx * t, qy = p0y + vy * t, qz = p0z + vz * t;
  const dx = qx - cx, dy = qy - cy, dz = qz - cz;
  out.t = t;
  out.qx = qx; out.qy = qy; out.qz = qz;
  out.dx = dx; out.dy = dy; out.dz = dz;
  out.d2 = dx * dx + dy * dy + dz * dz;
  return out;
}

// Swept closest point along segment p0 -> p1 to vertical post stem (cx, [y0..y1], cz).
export function sweepPost(p0x, p0y, p0z, p1x, p1y, p1z, cx, cz, y0, y1, out) {
  const vx = p1x - p0x, vy = p1y - p0y, vz = p1z - p0z;
  const ah = vx * vx + vz * vz;
  const t = ah > 1e-10 ? clamp(-((p0x - cx) * vx + (p0z - cz) * vz) / ah, 0, 1) : 0;
  const qx = p0x + vx * t, qy = p0y + vy * t, qz = p0z + vz * t;
  const sy = clamp(qy, y0, y1);
  const dx = qx - cx, dy = qy - sy, dz = qz - cz;
  out.t = t;
  out.qx = qx; out.qy = qy; out.qz = qz;
  out.d2 = dx * dx + dy * dy + dz * dz;
  return out;
}

export function createSim(fit, { emit = () => {}, seed = 1 } = {}) {
  const rng = seeded(seed);
  const { R, cocoR, postR, lane, booth, counter, k } = fit;
  const hitR = cocoR + R + 0.015;        // fair bare-hand Quest hit envelope
  const directRatio = 0.72;              // inner 72% = clean direct peg; outer 28% = comedic graze
  const postHitR = postR + R + 0.004;

  // Pre-allocated scratch result objects (zero allocations in step()).
  const _sw = { t: 0, qx: 0, qy: 0, qz: 0, dx: 0, dy: 0, dz: 0, d2: 0 };
  const _pw = { t: 0, qx: 0, qy: 0, qz: 0, d2: 0 };
  const _targetsOut = [];

  // Fixed pool of 5 posts + coconuts.
  const posts = Array.from({ length: POST_COUNT }, (_, i) => ({
    id: i,
    baseX: lane.postXs[i],
    x: lane.postXs[i],
    cupY: lane.y - cocoR * 0.82,
    z: lane.z,
    yOff: 0,
    bobAmp: 0,
    bobFreq: 0,
    bobPhase: i * 1.35,
    dropOffset: 0,        // vertical retraction offset during drop/rise transition
    recoil: 0,            // post recoil deflection on impact
    recoilV: 0,
    recoilDirX: 0,
    recoilDirZ: -1,
    // Coconut state:
    kind: 'normal',       // 'normal' | 'gold'
    helmet: false,        // currently wearing tin helmet
    mode: 'rising',       // 'rising' | 'standing' | 'wobble' | 'flying' | 'gone'
    cx: lane.postXs[i],
    cy: lane.y,
    cz: lane.z,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    wx: 0, wy: 0, wz: 0,
    // Comedic wobble state on cup:
    wobbleAmp: 0,         // oscillation amplitude (rad)
    wobblePhase: 0,       // oscillation phase
    wobbleAxisX: 0,       // lean direction X
    wobbleAxisZ: -1,      // lean direction Z
    wobbleT: 0,
    willTip: false,       // true -> comic lean then tips off; false -> steadies back upright
    tipDur: 0.55,
    rattleTick: 0,
    // Juice & expression:
    flashT: 0,
    expr: 'idle',         // 'idle' | 'alert' | 'surprised' | 'startled' | 'dizzy'
    exprT: 0,
    blinkT: 0.8 + i * 0.65,
    blinkDur: 0,
    scale: 1,
    life: 0,
    hitCurtain: false,
    settled: false,
  }));

  // Fixed pool of flying tin helmets (one per post max).
  const helmets = Array.from({ length: POST_COUNT }, (_, i) => ({
    id: i,
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    wx: 0, wy: 0, wz: 0,
    life: 0,
    scale: 1,
  }));

  // Fixed pool of thrown wooden balls.
  const balls = Array.from({ length: MAX_BALLS }, (_, i) => ({
    id: i,
    active: false,
    thrown: false,
    hitAny: false,
    scoredMiss: false,
    x: 0, y: 0, z: 0,
    px: 0, py: 0, pz: 0,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    wx: 0, wy: 0, wz: 0,
    life: 0,
    scale: 1,
    hitMask: 0, // bitmask of posts already struck by this ball
  }));

  // Fixed ring buffer of back-curtain ripple impacts.
  const curtainImpacts = Array.from({ length: MAX_CURTAIN_IMPACTS }, () => ({
    active: false,
    x: 0, y: 0,
    t: 0,
    strength: 0,
  }));

  let nextBallSlot = 0;
  let nextCurtainSlot = 0;
  let accum = 0;

  const S = {
    time: 0,
    wave: 0,            // 1-based display wave number
    waveIndex: -1,
    phase: 'rise',      // 'rise' | 'play' | 'clear' | 'drop'
    phaseT: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    peggedTotal: 0,
    thrownTotal: 0,
    hitsTotal: 0,
    remaining: POST_COUNT,
    rackX: 0,
    rackVX: 0,
    rackSwayAmp: 0,
    rackSwayFreq: 0,
    rackT: 0,
    posts,
    helmets,
    balls,
    curtainImpacts,
  };

  function addCurtainRipple(x, y, strength) {
    const c = curtainImpacts[nextCurtainSlot++ % MAX_CURTAIN_IMPACTS];
    c.active = true;
    c.x = x;
    c.y = y;
    c.t = 0;
    c.strength = clamp(strength, 0.25, 1.35);
  }

  function setupWave(waveIndex) {
    S.waveIndex = waveIndex;
    const def = buildWave(waveIndex, {
      maxStagger: lane.maxStagger,
      maxSway: lane.maxSway,
      rng,
    });
    S.wave = def.wave;
    S.rackSwayAmp = def.rackSwayAmp;
    S.rackSwayFreq = def.rackSwayFreq;
    if (!S.rackSwayAmp) {
      S.rackX = 0;
      S.rackVX = 0;
      S.rackT = 0;
    }

    const dropDist = 0.34 * fit.cs;
    for (let i = 0; i < POST_COUNT; i++) {
      const p = posts[i];
      const spec = def.posts[i];
      p.kind = spec.kind;
      p.helmet = spec.helmet;
      p.yOff = spec.yOff;
      p.bobAmp = spec.bobAmp;
      p.bobFreq = spec.bobFreq;
      p.bobPhase = spec.bobPhase;
      p.mode = 'rising';
      p.dropOffset = -dropDist;
      p.recoil = 0;
      p.recoilV = 0;
      p.vx = 0; p.vy = 0; p.vz = 0;
      p.rx = 0; p.ry = (rng() - 0.5) * 0.28; p.rz = 0;
      p.wx = 0; p.wy = 0; p.wz = 0;
      p.wobbleAmp = 0;
      p.wobblePhase = 0;
      p.wobbleT = 0;
      p.willTip = false;
      p.rattleTick = 0;
      p.flashT = 0;
      p.expr = 'idle';
      p.exprT = 0;
      p.scale = 1;
      p.life = 0;
      p.hitCurtain = false;
      p.settled = false;
    }
    S.remaining = POST_COUNT;
    S.phase = 'rise';
    S.phaseT = 0;
    updatePostPositions(0);
    emit('rise', { wave: S.wave });
  }

  function postTargetY(p, t) {
    const bob = p.bobAmp > 0 ? Math.sin(t * p.bobFreq + p.bobPhase) * p.bobAmp : 0;
    return clamp(lane.y + p.yOff + bob, lane.minY, lane.maxY);
  }

  function updatePostPositions(dt) {
    const dropDist = 0.34 * fit.cs;
    for (let i = 0; i < POST_COUNT; i++) {
      const p = posts[i];

      // Post recoil spring decay.
      if (Math.abs(p.recoil) > 1e-4 || Math.abs(p.recoilV) > 1e-4) {
        p.recoilV += (-160 * p.recoil - 15 * p.recoilV) * dt;
        p.recoil += p.recoilV * dt;
        if (Math.abs(p.recoil) < 1e-4 && Math.abs(p.recoilV) < 1e-3) {
          p.recoil = 0; p.recoilV = 0;
        }
      }

      // Drop / rise transition offset.
      if (S.phase === 'drop') {
        const stagger = Math.abs(i - 2) * 0.03;
        const u = clamp((S.phaseT - stagger) / Math.max(0.1, DROP_DUR - 0.06), 0, 1);
        p.dropOffset = -dropDist * (u * u);
      } else if (S.phase === 'rise') {
        const stagger = i * 0.04;
        const u = clamp((S.phaseT - stagger) / Math.max(0.12, RISE_DUR - 0.16), 0, 1);
        p.dropOffset = -dropDist * (1 - easeOutBack(u));
        if (u >= 1 && p.mode === 'rising') p.mode = 'standing';
      } else {
        p.dropOffset = 0;
      }

      const ty = postTargetY(p, S.time);
      p.x = p.baseX + S.rackX + p.recoil * p.recoilDirX * 0.022;
      p.z = lane.z + p.recoil * p.recoilDirZ * 0.022;
      p.cupY = ty - cocoR * 0.82 + p.dropOffset;

      if (p.mode === 'rising' || p.mode === 'standing') {
        p.cx = p.x;
        p.cy = ty + p.dropOffset;
        p.cz = p.z;
        p.rx = p.recoil * p.recoilDirZ * 0.25;
        p.rz = -p.recoil * p.recoilDirX * 0.25;
      } else if (p.mode === 'wobble') {
        p.wobbleT += dt;
        p.wobblePhase += dt * (p.willTip ? 14.5 : 18.0);

        let tilt = 0;
        if (p.willTip) {
          const u = clamp(p.wobbleT / p.tipDur, 0, 1);
          // Comedic shudder building into a dramatic lean before tipping off!
          const lean = 0.26 + 0.88 * u * u;
          const jitter = Math.sin(p.wobblePhase) * 0.22 * (1 - u * 0.55);
          tilt = lean + jitter;
          if (u >= 1) {
            // Tips off its cup cleanly!
            const vx = p.wobbleAxisX * (0.75 + rng() * 0.35);
            const vz = p.wobbleAxisZ * (0.85 + rng() * 0.35) - 0.35;
            pegOff(p, vx, 0.45, vz, 'tip');
            continue;
          }
        } else {
          // Dramatic damped wobble that steadies itself back upright!
          const decay = Math.exp(-3.1 * p.wobbleT);
          tilt = Math.sin(p.wobblePhase) * p.wobbleAmp * decay;
          if (p.wobbleT > 0.85 || p.wobbleAmp * decay < 0.03) {
            p.mode = 'standing';
            p.wobbleAmp = 0;
            p.rx = 0;
            p.rz = 0;
            p.cx = p.x;
            p.cy = ty;
            p.cz = p.z;
            continue;
          }
        }

        // Emit funny wooden cup rattle taps as it rocks back and forth.
        const rattleIdx = Math.floor(p.wobblePhase / Math.PI);
        if (rattleIdx > p.rattleTick && p.wobbleT < 0.72) {
          p.rattleTick = rattleIdx;
          emit('rattle', { x: p.x, y: p.cupY, z: p.z, intensity: clamp(Math.abs(tilt) * 1.4, 0.25, 1) });
        }

        // Pivot coconut around the cup lip.
        const pivotR = cocoR * 0.82;
        p.cx = p.x + Math.sin(tilt) * p.wobbleAxisX * pivotR;
        p.cy = p.cupY + Math.cos(tilt) * pivotR;
        p.cz = p.z + Math.sin(tilt) * p.wobbleAxisZ * pivotR;
        p.rx = tilt * p.wobbleAxisZ;
        p.rz = -tilt * p.wobbleAxisX;
      }
    }
  }

  function countStanding() {
    let n = 0;
    for (let i = 0; i < POST_COUNT; i++) {
      const m = posts[i].mode;
      if (m === 'standing' || m === 'rising' || m === 'wobble') n++;
    }
    return n;
  }

  function pegOff(p, vx, vy, vz, cause = 'direct') {
    if (p.mode === 'flying' || p.mode === 'gone') return false;
    p.mode = 'flying';
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    const hSp = Math.hypot(vx, vz) || 1;
    const spin = (cause === 'tip' ? 5.5 : 10.5) + rng() * 5.0;
    p.wx = (vz / hSp) * -spin;
    p.wz = (vx / hSp) * spin;
    p.wy = (rng() - 0.5) * 9.0;
    p.life = 0;
    p.hitCurtain = false;
    p.settled = false;
    p.flashT = cause === 'tip' ? 0.08 : 0.16;
    p.expr = 'dizzy';
    p.exprT = 2.0;

    const pts = p.kind === 'gold' ? 2 : 1;
    S.score += pts;
    S.streak++;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    S.peggedTotal++;
    S.remaining = countStanding();

    emit('peg', {
      id: p.id,
      kind: p.kind,
      cause,
      points: pts,
      streak: S.streak,
      score: S.score,
      remaining: S.remaining,
      x: p.cx, y: p.cy, z: p.cz,
    });

    if (p.kind === 'gold') {
      emit('gold', { id: p.id, x: p.cx, y: p.cy, z: p.cz, streak: S.streak });
    }
    return true;
  }

  function popHelmet(p, impactDirX, impactDirZ) {
    p.helmet = false;
    p.flashT = 0.14;
    p.expr = 'surprised';
    p.exprT = 1.25;
    p.recoilV = 11.5;
    p.recoilDirX = impactDirX;
    p.recoilDirZ = impactDirZ;

    // Brief comic tremble on the cup when helmet pops off.
    p.mode = 'wobble';
    p.wobbleAmp = 0.34;
    p.wobblePhase = 0;
    p.wobbleT = 0;
    p.wobbleAxisX = impactDirX;
    p.wobbleAxisZ = impactDirZ;
    p.willTip = false;
    p.rattleTick = 0;

    // Launch the tin helmet spinning high & away!
    const h = helmets[p.id];
    h.active = true;
    h.x = p.cx;
    h.y = p.cy + cocoR * 0.72;
    h.z = p.cz;
    h.vx = impactDirX * 1.15 + (rng() - 0.5) * 0.9;
    h.vy = 2.35 + rng() * 0.55;
    h.vz = impactDirZ * 1.2 - 0.65;
    h.rx = 0; h.ry = p.ry; h.rz = 0;
    h.wx = -11 - rng() * 6;
    h.wy = (rng() - 0.5) * 14;
    h.wz = (rng() < 0.5 ? -1 : 1) * (9 + rng() * 5);
    h.life = 0;
    h.scale = 1;

    S.score += 1;
    S.streak++;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;

    emit('bonk', {
      id: p.id,
      streak: S.streak,
      score: S.score,
      x: h.x, y: h.y, z: h.z,
    });
  }

  function handleBallCoconutHit(b, p, sw) {
    b.hitMask |= (1 << p.id);
    b.hitAny = true;
    S.hitsTotal++;

    const sp = Math.hypot(b.vx, b.vy, b.vz) || 1;
    const dirX = b.vx / sp;
    const dirZ = b.vz / sp;

    // Perpendicular impact parameter (distance from ball's trajectory line to coconut center)
    // determines clean direct hit vs outer-edge grazing hit — independent of substep size!
    const dirY = b.vy / sp;
    const toX = p.cx - sw.qx, toY = p.cy - sw.qy, toZ = p.cz - sw.qz;
    const along = toX * dirX + toY * dirY + toZ * dirZ;
    const px = toX - along * dirX;
    const py = toY - along * dirY;
    const pz = toZ - along * dirZ;
    const perpDist = Math.hypot(px, py, pz);
    const ratio = perpDist / hitR;

    // Recoil the turned-wood post cleanly.
    p.recoilDirX = clamp(dirX * 0.7 + (p.cx - sw.qx) * 3, -1, 1);
    p.recoilDirZ = -1;
    const rLen = Math.hypot(p.recoilDirX, p.recoilDirZ) || 1;
    p.recoilDirX /= rLen;
    p.recoilDirZ /= rLen;

    // Deflect the wooden ball off the coconut surface.
    let nx = sw.dx, ny = sw.dy, nz = sw.dz;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    if (p.helmet) {
      // First hit on a Helmet Coconut sends the tin helmet spinning away with BONK!
      popHelmet(p, p.recoilDirX, p.recoilDirZ);
      b.vx = b.vx * 0.32 + nx * 1.65;
      b.vy = Math.abs(b.vy) * 0.35 + 1.15;
      b.vz = Math.abs(b.vz) * 0.42 + 0.65;
      b.wx = (rng() - 0.5) * 14;
      b.wz = (rng() - 0.5) * 14;
      return;
    }

    const alreadyWobbling = p.mode === 'wobble';
    const isClean = ratio <= directRatio || alreadyWobbling;

    if (isClean) {
      p.recoilV = 13.5;
      const latX = clamp((p.cx - sw.qx) / Math.max(0.01, cocoR), -1.2, 1.2);
      const launchSpeed = clamp(sp * 0.78, 1.85, 3.6);
      const vx = b.vx * 0.42 + latX * 0.85 + (rng() - 0.5) * 0.25;
      const vy = clamp(0.85 + b.vy * 0.22 + (p.cy - sw.qy) * 4.5, 0.55, 2.05);
      const vz = -launchSpeed;
      pegOff(p, vx, vy, vz, 'direct');

      // Ball slows & bounces off the struck coconut.
      b.vx = b.vx * 0.38 + nx * 1.15;
      b.vy = Math.max(0.35, b.vy * 0.35 + ny * 0.9 + 0.45);
      b.vz = b.vz * 0.22 + nz * 0.95;
      b.wx = (rng() - 0.5) * 16;
      b.wz = (rng() - 0.5) * 16;
    } else {
      // Outer-edge grazing hit: dramatic wobble on cup!
      // Stronger outer graze (ratio < 0.86) tips off after a comic lean; lighter edge brush recovers.
      p.mode = 'wobble';
      p.recoilV = 8.0;
      p.flashT = 0.08;
      p.wobblePhase = 0;
      p.wobbleT = 0;
      p.rattleTick = 0;
      const pushX = clamp((p.cx - sw.qx) / Math.max(0.01, cocoR), -1, 1);
      const pushZ = -0.65;
      const pl = Math.hypot(pushX, pushZ) || 1;
      p.wobbleAxisX = pushX / pl;
      p.wobbleAxisZ = pushZ / pl;
      p.willTip = ratio < 0.86;
      p.tipDur = 0.44 + rng() * 0.20;
      p.wobbleAmp = p.willTip ? 0.58 : 0.46;
      p.expr = p.willTip ? 'dizzy' : 'startled';
      p.exprT = 1.05;

      emit('graze', {
        id: p.id,
        willTip: p.willTip,
        x: p.cx, y: p.cy, z: p.cz,
      });

      // Ball glances off cleanly past the edge.
      b.vx = b.vx * 0.72 + nx * 1.1;
      b.vy = b.vy * 0.72 + ny * 0.7 + 0.25;
      b.vz = b.vz * 0.76 + nz * 0.55;
    }
  }

  function stepSub(dt) {
    S.time += dt;
    S.phaseT += dt;

    // Gentle horizontal swaying rack on later waves.
    if (S.rackSwayAmp > 0 && S.phase === 'play') {
      const prevX = S.rackX;
      S.rackT += dt;
      S.rackX = Math.sin(S.rackT * S.rackSwayFreq) * S.rackSwayAmp;
      S.rackVX = (S.rackX - prevX) / dt;
    } else {
      S.rackVX = 0;
    }

    // Update phase transitions (continuous ~1.2 s wave reset!).
    if (S.phase === 'rise' && S.phaseT >= RISE_DUR) {
      for (let i = 0; i < POST_COUNT; i++) {
        if (posts[i].mode === 'rising') posts[i].mode = 'standing';
      }
      S.phase = 'play';
      S.phaseT = 0;
    } else if (S.phase === 'play' && S.remaining === 0) {
      S.phase = 'clear';
      S.phaseT = 0;
      emit('clear', { wave: S.wave, score: S.score, streak: S.streak });
    } else if (S.phase === 'clear' && S.phaseT >= CLEAR_HOLD) {
      S.phase = 'drop';
      S.phaseT = 0;
      emit('drop', { wave: S.wave });
    } else if (S.phase === 'drop' && S.phaseT >= DROP_DUR) {
      setupWave(S.waveIndex + 1);
    }

    updatePostPositions(dt);

    // Update eye blinks, hit-flash decay, and flying coconuts.
    for (let i = 0; i < POST_COUNT; i++) {
      const p = posts[i];
      if (p.flashT > 0) p.flashT = Math.max(0, p.flashT - dt);
      if (p.exprT > 0) {
        p.exprT -= dt;
        if (p.exprT <= 0 && p.mode === 'standing') p.expr = 'idle';
      }

      // Natural blinking cadence.
      if (p.blinkDur > 0) {
        p.blinkDur = Math.max(0, p.blinkDur - dt);
      } else {
        p.blinkT -= dt;
        if (p.blinkT <= 0) {
          p.blinkDur = 0.13;
          p.blinkT = 2.4 + rng() * 3.1;
        }
      }

      if (p.mode === 'flying') {
        p.life += dt;
        p.vy -= G_COCO * dt;
        p.cx += p.vx * dt;
        p.cy += p.vy * dt;
        p.cz += p.vz * dt;
        p.rx += p.wx * dt;
        p.ry += p.wy * dt;
        p.rz += p.wz * dt;

        // Bounce off back canvas curtain with a visible ripple!
        if (p.cz <= booth.back + cocoR) {
          p.cz = booth.back + cocoR;
          if (!p.hitCurtain) {
            p.hitCurtain = true;
            const imp = clamp(Math.abs(p.vz) / 3.0, 0.35, 1.15);
            addCurtainRipple(p.cx, p.cy, imp);
            emit('curtain', { x: p.cx, y: p.cy, z: booth.back, speed: Math.abs(p.vz), isCoconut: true });
          }
          p.vz = Math.abs(p.vz) * 0.24;
          p.vx *= 0.65;
          p.wy *= 0.7;
        }
        // Keep inside booth side walls.
        if (Math.abs(p.cx) > booth.halfW - cocoR) {
          p.cx = Math.sign(p.cx) * (booth.halfW - cocoR);
          p.vx *= -0.4;
        }
        // Drop into rear catch gutter and despawn cleanly.
        if (p.cy <= booth.gutterY + cocoR) {
          p.cy = booth.gutterY + cocoR;
          p.vy = Math.abs(p.vy) * 0.22;
          p.vx *= 0.78;
          p.vz *= 0.78;
          p.settled = true;
        }
        if (p.life > 1.35 || (p.settled && p.life > 0.75)) {
          p.scale = Math.max(0, p.scale - dt * 3.2);
          if (p.scale <= 0.01) p.mode = 'gone';
        }
      }
    }

    // Update flying tin helmets.
    for (let i = 0; i < POST_COUNT; i++) {
      const h = helmets[i];
      if (!h.active) continue;
      h.life += dt;
      h.vy -= G_HELM * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.z += h.vz * dt;
      h.rx += h.wx * dt;
      h.ry += h.wy * dt;
      h.rz += h.wz * dt;
      if (h.z <= booth.back + cocoR) {
        h.z = booth.back + cocoR;
        h.vz = Math.abs(h.vz) * 0.35;
      }
      if (h.y <= booth.gutterY) {
        h.y = booth.gutterY;
        h.vy = Math.abs(h.vy) * 0.3;
        h.vx *= 0.75;
      }
      if (h.life > 1.15) {
        h.scale = Math.max(0, h.scale - dt * 3.0);
        if (h.scale <= 0.01) h.active = false;
      }
    }

    // Advance curtain ripple clocks.
    for (let i = 0; i < MAX_CURTAIN_IMPACTS; i++) {
      const c = curtainImpacts[i];
      if (!c.active) continue;
      c.t += dt;
      if (c.t > 1.15) c.active = false;
    }

    // Integrate active wooden balls + swept-sphere hit detection against all 5 coconuts!
    const hitR2 = hitR * hitR;
    const postHitR2 = postHitR * postHitR;

    for (let i = 0; i < MAX_BALLS; i++) {
      const b = balls[i];
      if (!b.active) continue;
      b.life += dt;
      b.px = b.x; b.py = b.y; b.pz = b.z;
      b.vy -= G_BALL * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.rx += b.wx * dt;
      b.ry += b.wy * dt;
      b.rz += b.wz * dt;

      // Swept-sphere test against every standing/wobbling coconut.
      if (S.phase === 'play' || S.phase === 'rise') {
        let bestPost = null;
        let bestT = Infinity;
        let bestQx = 0, bestQy = 0, bestQz = 0, bestDx = 0, bestDy = 0, bestDz = 0, bestD2 = Infinity;

        for (let j = 0; j < POST_COUNT; j++) {
          const p = posts[j];
          if (p.mode !== 'standing' && p.mode !== 'wobble') continue;
          if (b.hitMask & (1 << p.id)) continue;

          sweepSphere(b.px, b.py, b.pz, b.x, b.y, b.z, p.cx, p.cy, p.cz, _sw);
          if (_sw.d2 <= hitR2 && _sw.t < bestT) {
            bestT = _sw.t;
            bestPost = p;
            bestQx = _sw.qx; bestQy = _sw.qy; bestQz = _sw.qz;
            bestDx = _sw.dx; bestDy = _sw.dy; bestDz = _sw.dz;
            bestD2 = _sw.d2;
          }
        }

        if (bestPost) {
          _sw.t = bestT;
          _sw.qx = bestQx; _sw.qy = bestQy; _sw.qz = bestQz;
          _sw.dx = bestDx; _sw.dy = bestDy; _sw.dz = bestDz;
          _sw.d2 = bestD2;
          b.x = bestQx; b.y = bestQy; b.z = bestQz;
          handleBallCoconutHit(b, bestPost, _sw);
        } else {
          // Check turned-wood post shafts below the cups (clack & wiggle, never steals a coconut hit!).
          for (let j = 0; j < POST_COUNT; j++) {
            const p = posts[j];
            if (b.hitMask & (1 << (p.id + 8))) continue;
            const stemTop = p.cupY - 0.015;
            if (stemTop <= lane.stageY) continue;
            sweepPost(b.px, b.py, b.pz, b.x, b.y, b.z, p.x, p.z, lane.stageY, stemTop, _pw);
            if (_pw.d2 <= postHitR2) {
              b.hitMask |= (1 << (p.id + 8));
              p.recoilDirX = clamp(b.vx * 0.4, -1, 1);
              p.recoilDirZ = -1;
              p.recoilV = 7.5;
              const sp = Math.hypot(b.vx, b.vy, b.vz);
              b.vx = -b.vx * 0.35 + (b.x - p.x) * 8;
              b.vy = Math.max(0.25, b.vy * 0.45 + 0.3);
              b.vz = Math.abs(b.vz) * 0.38;
              emit('post', { id: p.id, x: _pw.qx, y: _pw.qy, z: _pw.qz, speed: sp });
              break;
            }
          }
        }
      }

      // Back canvas curtain collision -> visible ripple + soft fabric thump!
      if (b.z <= booth.back + R) {
        const impSpeed = Math.abs(b.vz);
        b.z = booth.back + R;
        b.vz = impSpeed * 0.22;
        b.vx *= 0.52;
        b.vy *= 0.52;
        if (impSpeed > 0.35) {
          addCurtainRipple(b.x, b.y, clamp(impSpeed / 3.4, 0.3, 1.1));
          emit('curtain', { x: b.x, y: b.y, z: booth.back, speed: impSpeed, isCoconut: false });
        }
        if (b.thrown && !b.hitAny && !b.scoredMiss) {
          b.scoredMiss = true;
          if (S.streak > 0) {
            S.streak = 0;
            emit('miss', { x: b.x, y: b.y, z: booth.back });
          }
        }
      }

      // Booth side walls & ceiling.
      if (b.z < 0 && Math.abs(b.x) > booth.halfW - R) {
        b.x = Math.sign(b.x) * (booth.halfW - R);
        b.vx *= -0.45;
      }
      if (b.z < 0 && b.y > booth.ceil - R) {
        b.y = booth.ceil - R;
        b.vy = -Math.abs(b.vy) * 0.35;
      }

      // Front counter bounce (if dropped gently in front of booth).
      if (b.z >= 0 && b.z <= counter.front + R && Math.abs(b.x - counter.x) <= counter.w / 2) {
        if (b.py >= counter.top + R * 0.6 && b.y < counter.top + R) {
          b.y = counter.top + R;
          b.vy = Math.abs(b.vy) * 0.32;
          b.vx *= 0.72;
          b.vz *= 0.72;
        }
      }

      // Floor / gutter catch + miss check for short throws.
      const floorLim = b.z < 0 ? booth.gutterY + R : fit.floor + R;
      if (b.y <= floorLim) {
        b.y = floorLim;
        b.vy = Math.abs(b.vy) * 0.25;
        b.vx *= 0.74;
        b.vz *= 0.74;
        if (b.thrown && !b.hitAny && !b.scoredMiss && b.z < 0) {
          b.scoredMiss = true;
          if (S.streak > 0) {
            S.streak = 0;
            emit('miss', { x: b.x, y: b.y, z: b.z });
          }
        }
      }

      if (b.life > 1.8 || (b.life > 0.85 && Math.hypot(b.vx, b.vy, b.vz) < 0.25)) {
        b.scale = Math.max(0, b.scale - dt * 3.2);
        if (b.scale <= 0.01) b.active = false;
      }
    }
  }

  function step(dt) {
    accum += clamp(dt, 0, 0.1);
    while (accum >= STEP) {
      stepSub(STEP);
      accum -= STEP;
    }
  }

  function launch(origin, velocity, thrown = true) {
    const b = balls[nextBallSlot++ % MAX_BALLS];
    b.active = true;
    b.thrown = !!thrown;
    b.hitAny = false;
    b.scoredMiss = false;
    b.x = origin.x; b.y = origin.y; b.z = origin.z;
    b.px = origin.x; b.py = origin.y; b.pz = origin.z;
    b.vx = velocity.x; b.vy = velocity.y; b.vz = velocity.z;
    b.rx = rng() * 6.28; b.ry = rng() * 6.28; b.rz = rng() * 6.28;
    b.wx = -velocity.z * 2.4;
    b.wy = (rng() - 0.5) * 6;
    b.wz = velocity.x * 2.4;
    b.life = 0;
    b.scale = 1;
    b.hitMask = 0;
    if (thrown) S.thrownTotal++;
    return b;
  }

  // Predict positions of standing/wobbling coconuts `leadT` seconds ahead for aim-assist.
  function targets(leadT = 0) {
    _targetsOut.length = 0;
    const futureT = S.time + leadT;
    const futureRackX = S.rackSwayAmp > 0 && S.phase === 'play'
      ? Math.sin((S.rackT + leadT) * S.rackSwayFreq) * S.rackSwayAmp
      : S.rackX;
    for (let i = 0; i < POST_COUNT; i++) {
      const p = posts[i];
      if (p.mode !== 'standing' && p.mode !== 'wobble') continue;
      _targetsOut.push({
        id: p.id,
        kind: p.kind,
        helmet: p.helmet,
        x: p.baseX + futureRackX,
        y: postTargetY(p, futureT),
        z: lane.z,
      });
    }
    return _targetsOut;
  }

  // Force-peg helper (used by unit tests / deterministic checks).
  function forcePeg(index) {
    const p = posts[index];
    if (!p) return false;
    if (p.helmet) popHelmet(p, 0, -1);
    return pegOff(p, 0, 0.9, -2.2, 'direct');
  }

  setupWave(0);

  return {
    state: S,
    step,
    launch,
    targets,
    forcePeg,
  };
}
