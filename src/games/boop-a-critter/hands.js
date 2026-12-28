// Bare-hand open-palm slap tracker for Boop-a-Critter (pure, zero per-frame allocations).
// Tracks left and right palms independently, projects velocity onto the inward
// normal of the 45° tilted stage, sweeps between frames against each active
// critter's generous dome hitbox, and enforces a 150 ms per-hole/per-hand debounce.
import { boothToStage, clamp } from './layout.js';

export const SLAP_SPEED_MIN = 0.28;    // m/s inward along stage normal (gentle slap, zero force needed)
export const DEBOUNCE_S = 0.15;        // 150 ms per-hole / per-hand debounce
export const MAX_STEP_JUMP = 0.22;     // reject single-frame XR tracking teleports (m)
export const DOME_RADIUS_MULT = 1.58;  // generous dome horizontal radius relative to hole radius
export const DOME_HEAD_PAD = 0.085;    // generous dome extension above critter's head (m)
export const DOME_FLOOR_PAD = -0.025;  // allow follow-through slightly below rim plane
export const OPEN_PALM_MAX_CURL = 0.88;

const HIST_LEN = 4;

function makeHandState(side, holeCount) {
  const hist = [];
  for (let i = 0; i < HIST_LEN; i++) {
    hist.push({ x: 0, y: 0, z: 0, t: 0, valid: false });
  }
  const lastSlap = new Float64Array(holeCount);
  const latched = new Uint8Array(holeCount);
  for (let i = 0; i < holeCount; i++) lastSlap[i] = -10;

  return {
    side,
    tracked: false,
    hist,
    head: 0,
    count: 0,
    prevX: 0,
    prevY: 0,
    prevZ: 0,
    currX: 0,
    currY: 0,
    currZ: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    inwardSpeed: 0,
    lastSlap,
    latched,
  };
}

// Compute squared distance from point (u, v) to hole center, and test swept segment
// in stage-local coordinates against the critter's dome hitbox.
// Returns distance metric (< 1 means hit, Infinity means miss).
function testSweptDome(u0, v0, w0, u1, v1, w1, holeU, holeV, domeR, popW) {
  const topW = popW + DOME_HEAD_PAD;
  const midW = Math.max(0.03, popW * 0.55);

  // Closest parameter t in [0, 1] along segment to dome center (holeU, holeV, midW).
  const du = u1 - u0;
  const dv = v1 - v0;
  const dw = w1 - w0;
  const lenSq = du * du + dv * dv + dw * dw;
  let t = 1;
  if (lenSq > 1e-9) {
    t = clamp(((holeU - u0) * du + (holeV - v0) * dv + (midW - w0) * dw) / lenSq, 0, 1);
  }

  // Test both closest point on segment AND segment endpoint so fast sweeps never miss.
  let best = Infinity;
  for (let pass = 0; pass < 2; pass++) {
    const k = pass === 0 ? t : 1;
    const cu = u0 + du * k;
    const cv = v0 + dv * k;
    const cw = w0 + dw * k;

    if (cw < DOME_FLOOR_PAD || cw > topW) continue;
    const ru = cu - holeU;
    const rv = cv - holeV;
    const rNormSq = (ru * ru + rv * rv) / (domeR * domeR);
    if (rNormSq > 1) continue;

    // Gentle dome rounding above the critter's head.
    if (cw > popW) {
      const hNorm = (cw - popW) / DOME_HEAD_PAD;
      if (rNormSq + hNorm * hNorm > 1.05) continue;
    }

    const score = rNormSq + Math.abs(cw - midW) * 0.5;
    if (score < best) best = score;
  }
  return best;
}

export function createSlapTracker(fit) {
  const { stage, holes } = fit;
  const holeCount = holes.length;
  const nx = stage.normal.x;
  const ny = stage.normal.y;
  const nz = stage.normal.z;

  const left = makeHandState('left', holeCount);
  const right = makeHandState('right', holeCount);
  const states = { left, right };

  // Pre-allocated hover warmth per hole (0..1) and stage-local scratch structs.
  const hover = new Float32Array(holeCount);
  const sPrev = { u: 0, v: 0, w: 0 };
  const sCurr = { u: 0, v: 0, w: 0 };
  const seen = { left: false, right: false };

  function resetHand(hs) {
    hs.tracked = false;
    hs.count = 0;
    hs.vx = 0;
    hs.vy = 0;
    hs.vz = 0;
    hs.inwardSpeed = 0;
    for (let i = 0; i < holeCount; i++) hs.latched[i] = 0;
  }

  function pushSample(hs, x, y, z, now) {
    if (hs.tracked) {
      const jump = Math.hypot(x - hs.currX, y - hs.currY, z - hs.currZ);
      if (jump > MAX_STEP_JUMP) {
        // Tracking jump/teleport: restart history cleanly instead of firing a phantom slap.
        hs.count = 0;
        hs.prevX = hs.currX = x;
        hs.prevY = hs.currY = y;
        hs.prevZ = hs.currZ = z;
        hs.vx = hs.vy = hs.vz = 0;
        hs.inwardSpeed = 0;
      } else {
        hs.prevX = hs.currX;
        hs.prevY = hs.currY;
        hs.prevZ = hs.currZ;
        hs.currX = x;
        hs.currY = y;
        hs.currZ = z;
      }
    } else {
      hs.tracked = true;
      hs.count = 0;
      hs.prevX = hs.currX = x;
      hs.prevY = hs.currY = y;
      hs.prevZ = hs.currZ = z;
      hs.vx = hs.vy = hs.vz = 0;
      hs.inwardSpeed = 0;
    }

    const slot = hs.hist[hs.head];
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.t = now;
    slot.valid = true;
    hs.head = (hs.head + 1) % HIST_LEN;
    if (hs.count < HIST_LEN) hs.count++;

    // Smooth velocity over ~32–60 ms window to avoid single-frame sensor jitter.
    if (hs.count >= 2) {
      let oldest = null;
      for (let k = 1; k < hs.count; k++) {
        const idx = (hs.head - 1 - k + HIST_LEN * 2) % HIST_LEN;
        const cand = hs.hist[idx];
        if (!cand.valid) continue;
        const dt = now - cand.t;
        if (dt >= 0.012 && dt <= 0.11) {
          oldest = cand;
          if (dt >= 0.032) break;
        }
      }
      if (oldest) {
        const dt = now - oldest.t;
        hs.vx = (x - oldest.x) / dt;
        hs.vy = (y - oldest.y) / dt;
        hs.vz = (z - oldest.z) / dt;
        // Inward velocity along stage normal (-N): positive when moving into the 45° board.
        hs.inwardSpeed = -(hs.vx * nx + hs.vy * ny + hs.vz * nz);
      }
    }
  }

  // Update tracker for one frame. `hands` are in booth-root space (glass at z = 0).
  // Calls `sim.slap(holeId, side)` directly on slap impact (zero allocations).
  function update(dt, now, hands, sim) {
    // Decay hover warmth smoothly.
    const decay = Math.min(1, dt * 10);
    for (let i = 0; i < holeCount; i++) {
      hover[i] = Math.max(0, hover[i] - decay);
    }

    seen.left = false;
    seen.right = false;

    for (let hi = 0; hi < hands.length; hi++) {
      const h = hands[hi];
      const hs = states[h.id];
      if (!hs) continue;

      // Prefer tracked palm center for bare hands; fall back to grip for optional controllers.
      const p = h.hand && h.shape?.palm ? h.shape.palm : h;
      if (!p || !Number.isFinite(p.x + p.y + p.z)) continue;

      seen[h.id] = true;
      pushSample(hs, p.x, p.y, p.z, now);

      boothToStage(stage, hs.prevX, hs.prevY, hs.prevZ, sPrev);
      boothToStage(stage, hs.currX, hs.currY, hs.currZ, sCurr);

      // Update gentle proximity rim highlight for holes under this hand.
      for (let i = 0; i < holeCount; i++) {
        const hole = holes[i];
        const domeR = hole.r * DOME_RADIUS_MULT;
        const dist = Math.hypot(sCurr.u - hole.u, sCurr.v - hole.v);
        if (dist < domeR * 1.35 && sCurr.w > -0.04 && sCurr.w < stage.popHeight + 0.16) {
          const w = clamp(1 - dist / (domeR * 1.35), 0, 1);
          if (w > hover[i]) hover[i] = w;
        }
      }

      // Unlatch any hole once the hand pulls back or exits its dome.
      for (let i = 0; i < holeCount; i++) {
        if (!hs.latched[i]) continue;
        const hole = holes[i];
        const domeR = hole.r * DOME_RADIUS_MULT;
        const outXY = Math.hypot(sCurr.u - hole.u, sCurr.v - hole.v) > domeR * 1.05;
        const outW = sCurr.w > stage.popHeight + DOME_HEAD_PAD + 0.015;
        const pullingBack = hs.inwardSpeed < -0.06;
        if (outXY || outW || pullingBack || now - hs.lastSlap[i] > 0.32) {
          hs.latched[i] = 0;
        }
      }

      // Check open-palm posture gently (controllers have no shape and always pass).
      const curlOk = !h.hand || !h.shape || h.shape.curl <= OPEN_PALM_MAX_CURL;
      if (!curlOk || hs.inwardSpeed < SLAP_SPEED_MIN) continue;

      // Find the closest valid active critter dome entered by this hand's sweep.
      let bestId = -1;
      let bestScore = Infinity;

      for (let i = 0; i < holeCount; i++) {
        if (!sim.isSlappable(i)) continue;
        if (hs.latched[i]) continue;
        if (now - hs.lastSlap[i] < DEBOUNCE_S) continue;

        const hole = holes[i];
        const critter = sim.state.critters[i];
        const domeR = hole.r * DOME_RADIUS_MULT;
        const popW = Math.max(0.045, critter.pop * stage.popHeight);

        const score = testSweptDome(
          sPrev.u, sPrev.v, sPrev.w,
          sCurr.u, sCurr.v, sCurr.w,
          hole.u, hole.v, domeR, popW,
        );
        if (score < bestScore) {
          bestScore = score;
          bestId = i;
        }
      }

      if (bestId >= 0) {
        const res = sim.slap(bestId, h.id);
        if (res) {
          hs.lastSlap[bestId] = now;
          hs.latched[bestId] = 1;
          h.buzz?.(res === 'bonk' ? 0.55 : 0.45, res === 'bonk' ? 35 : 26);
        }
      }
    }

    if (!seen.left && left.tracked) resetHand(left);
    if (!seen.right && right.tracked) resetHand(right);
  }

  return {
    hover,
    states,
    update,
    reset() {
      resetHand(left);
      resetHand(right);
      hover.fill(0);
    },
  };
}
