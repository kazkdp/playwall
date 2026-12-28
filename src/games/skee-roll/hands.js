// Bare-hand (and optional controller) grab, 75 ms velocity smoothing, spike clamping,
// and natural underhand release feel for Skee-Roll. Zero per-frame heap allocations.

import { BALL_R, RACK_SLOTS, clamp, smoothstep } from './layout.js';
import { grabFromRack, releaseBall } from './physics.js';

export const PICKUP_RADIUS = 0.115; // 11.5 cm generous grab radius around rack balls
export const SDK_PICKUP_RADIUS = 0.135;
export const SMOOTH_WINDOW = 0.075; // ~75 ms velocity smoothing window
const MAX_FRAME_JUMP = 0.28; // metres: ignore single-frame Quest tracking teleports
const MAX_SAMPLE_VEL = 3.8; // m/s clamp on raw hand velocity spikes
const TRACK_LOSS_DROP = 0.12; // seconds before releasing a ball whose hand lost tracking
const SAMPLE_CAP = 12;

function createHandTracker() {
  return {
    t: new Float64Array(SAMPLE_CAP),
    x: new Float64Array(SAMPLE_CAP),
    y: new Float64Array(SAMPLE_CAP),
    z: new Float64Array(SAMPLE_CAP),
    head: 0,
    count: 0,
    clock: 0,
    lostTime: 0,
    peakVx: 0,
    peakVy: 0,
    peakVz: 0,
    peakAge: 1,
    hasPrev: false,
    prevX: 0,
    prevY: 0,
    prevZ: 0,
  };
}

function resetTracker(tr, x, y, z) {
  tr.head = 0;
  tr.count = 1;
  tr.clock = 0;
  tr.lostTime = 0;
  tr.t[0] = 0;
  tr.x[0] = x;
  tr.y[0] = y;
  tr.z[0] = z;
  tr.peakVx = 0;
  tr.peakVy = 0;
  tr.peakVz = 0;
  tr.peakAge = 1;
  tr.hasPrev = true;
  tr.prevX = x;
  tr.prevY = y;
  tr.prevZ = z;
}

function pushSample(tr, x, y, z, dt, scale) {
  if (dt <= 0) return;
  tr.clock += dt;
  tr.peakAge += dt;

  // Reject single-frame tracking teleport spikes
  if (tr.hasPrev) {
    const jump = Math.hypot(x - tr.prevX, y - tr.prevY, z - tr.prevZ) * scale;
    if (jump > MAX_FRAME_JUMP) return;
    const sampleDt = Math.max(dt, tr.clock - tr.t[tr.head]);
    const ivx = clamp((x - tr.prevX) / sampleDt, -MAX_SAMPLE_VEL, MAX_SAMPLE_VEL);
    const ivy = clamp((y - tr.prevY) / sampleDt, -MAX_SAMPLE_VEL, MAX_SAMPLE_VEL);
    const ivz = clamp((z - tr.prevZ) / sampleDt, -MAX_SAMPLE_VEL, MAX_SAMPLE_VEL);
    // Remember the strongest forward stroke over the last ~85 ms so finger-opening lag doesn't kill throws
    if (ivz < -0.18 && (tr.peakAge > 0.085 || ivz <= tr.peakVz * 0.85)) {
      tr.peakVx = ivx;
      tr.peakVy = ivy;
      tr.peakVz = ivz;
      tr.peakAge = 0;
    }
  }

  tr.prevX = x;
  tr.prevY = y;
  tr.prevZ = z;
  tr.hasPrev = true;

  tr.head = (tr.head + 1) % SAMPLE_CAP;
  tr.t[tr.head] = tr.clock;
  tr.x[tr.head] = x;
  tr.y[tr.head] = y;
  tr.z[tr.head] = z;
  if (tr.count < SAMPLE_CAP) tr.count += 1;
}

const _velOut = { vx: 0, vy: 0, vz: 0 };

/**
 * Compute smoothed velocity over the last ~75 ms window with spike clamping.
 */
function smoothedVelocity(tr, out = _velOut) {
  if (tr.count < 2) {
    out.vx = 0;
    out.vy = 0;
    out.vz = 0;
    return out;
  }

  const nowT = tr.t[tr.head];
  let sumVx = 0;
  let sumVy = 0;
  let sumVz = 0;
  let sumW = 0;

  // Walk consecutive sample pairs newest -> oldest within SMOOTH_WINDOW (~75 ms)
  for (let k = 0; k < tr.count - 1; k++) {
    const i1 = (tr.head - k + SAMPLE_CAP) % SAMPLE_CAP;
    const i0 = (tr.head - k - 1 + SAMPLE_CAP) % SAMPLE_CAP;
    const dt = tr.t[i1] - tr.t[i0];
    if (dt <= 1e-5) continue;
    const age = nowT - tr.t[i1];
    if (age > SMOOTH_WINDOW && sumW > 0) break;

    const svx = clamp((tr.x[i1] - tr.x[i0]) / dt, -MAX_SAMPLE_VEL, MAX_SAMPLE_VEL);
    const svy = clamp((tr.y[i1] - tr.y[i0]) / dt, -MAX_SAMPLE_VEL, MAX_SAMPLE_VEL);
    const svz = clamp((tr.z[i1] - tr.z[i0]) / dt, -MAX_SAMPLE_VEL, MAX_SAMPLE_VEL);

    // Weight fresher samples slightly higher while averaging out Quest jitter
    const w = Math.exp(-age / 0.045) * dt;
    sumVx += svx * w;
    sumVy += svy * w;
    sumVz += svz * w;
    sumW += w;
  }

  if (sumW > 0) {
    out.vx = sumVx / sumW;
    out.vy = sumVy / sumW;
    out.vz = sumVz / sumW;
  } else {
    out.vx = 0;
    out.vy = 0;
    out.vz = 0;
  }

  // Blend in recent peak forward stroke when releasing out of an underhand swing
  if (tr.peakAge < 0.085 && tr.peakVz < out.vz && out.vz < 0.15) {
    const blend = 0.65;
    out.vx = out.vx * (1 - blend) + tr.peakVx * blend;
    out.vy = out.vy * (1 - blend) + tr.peakVy * blend;
    out.vz = out.vz * (1 - blend) + tr.peakVz * blend;
  }

  return out;
}

/**
 * Create a zero-allocation bare-hand controller for Skee-Roll.
 */
export function createHandController() {
  const trackers = {
    left: createHandTracker(),
    right: createHandTracker(),
  };

  function getTracker(id) {
    if (id === 'left') return trackers.left;
    if (id === 'right') return trackers.right;
    if (!trackers[id]) trackers[id] = createHandTracker();
    return trackers[id];
  }

  return {
    /**
     * Process left/right hands (and optional SDK OneHandGrabbable rack holders).
     * Returns true if any hand is currently tracked.
     */
    update(state, fit, hands, dt, holders = null) {
      const { scale, x: fitX, y: fitY, glass } = fit;
      let anyTracked = false;

      for (let i = 0; i < state.balls.length; i++) {
        if (state.balls[i].mode === 'held') state.balls[i].seen = false;
      }

      for (let hi = 0; hi < hands.length; hi++) {
        const h = hands[hi];
        const shape = h.shape;
        const p = shape?.palm ?? h;
        if (!Number.isFinite(p.x + p.y + p.z)) continue;
        if (h.hand && !shape) continue;

        anyTracked = true;
        const px = (p.x - fitX) / scale;
        const py = (p.y - fitY) / scale;
        const pz = (p.z - glass) / scale;

        const pinch = shape?.pinch ?? 0;
        const curl = shape?.curl ?? 0;
        const tip = shape?.tip;
        const normal = shape?.normal;

        let held = null;
        for (let bi = 0; bi < state.balls.length; bi++) {
          const b = state.balls[bi];
          if (b.mode === 'held' && b.owner === h.id) {
            held = b;
            break;
          }
        }

        const usePinch = held ? held.finger : !!tip && (pinch > 0.45 || h.active || h.start);
        const hasTip = usePinch && tip && Number.isFinite(tip.x + tip.y + tip.z);
        const cx = hasTip ? (tip.x - fitX) / scale : px + (normal?.x ?? 0) * BALL_R * 0.72;
        const cy = hasTip ? (tip.y - fitY) / scale - BALL_R * 0.55 : py + (normal?.y ?? 0) * BALL_R * 0.72;
        const cz = hasTip ? (tip.z - glass) / scale : pz + (normal?.z ?? -1) * BALL_R * 0.72;
        if (!Number.isFinite(cx + cy + cz)) continue;

        const tr = getTracker(h.id);
        tr.lostTime = 0;

        if (!held) {
          // Forgiving grab check across the 3 ready rack slots
          const wantsGrab = h.start || h.active || pinch > 0.45 || curl > 0.36;
          let bestSlot = -1;
          let bestDist = Infinity;

          for (let si = 0; si < RACK_SLOTS; si++) {
            const slot = state.rack[si];
            if (!slot.ready || slot.refill < 0.55) continue;
            const sdkGrabbed = holders && holders[si] === h.id;
            if (!wantsGrab && !sdkGrabbed) continue;

            const dCarry = Math.hypot(cx - slot.x, cy - slot.y, cz - slot.z) * scale;
            const dPalm = Math.hypot(px - slot.x, py - slot.y, pz - slot.z) * scale;
            const d = Math.min(dCarry, dPalm);
            const limit = sdkGrabbed ? SDK_PICKUP_RADIUS : PICKUP_RADIUS;
            if (d <= limit && d < bestDist) {
              bestDist = d;
              bestSlot = si;
            }
          }

          if (bestSlot >= 0) {
            const ball = grabFromRack(state, bestSlot, h.id);
            if (ball) {
              ball.seen = true;
              ball.finger = usePinch;
              ball.isHand = !!shape;
              ball.gripTime = 0;
              ball.offsetX = ball.x - cx;
              ball.offsetY = ball.y - cy;
              ball.offsetZ = ball.z - cz;
              resetTracker(tr, px, py, pz);
              h.buzz?.(0.16, 22);
            }
          }
          continue;
        }

        // Update currently held ball
        held.seen = true;
        pushSample(tr, px, py, pz, dt, scale);
        held.gripTime += dt;
        const easeRemain = 1 - smoothstep(held.gripTime / 0.085);
        held.x = cx + held.offsetX * easeRemain;
        held.y = Math.max(BALL_R, cy + held.offsetY * easeRemain);
        held.z = cz + held.offsetZ * easeRemain;

        // Release check: pinch release, open hand, or controller trigger release
        const released = !shape
          ? h.end || !h.active
          : held.finger
            ? pinch < 0.3 || h.end
            : curl < 0.24 && pinch < 0.35;

        if (released) {
          const v = smoothedVelocity(tr, _velOut);
          if (releaseBall(state, held, v.vx, v.vy, v.vz)) {
            h.buzz?.(0.24, 32);
          }
        }
      }

      // Conservative tracking-loss handling for any held ball whose hand disappeared
      for (let bi = 0; bi < state.balls.length; bi++) {
        const b = state.balls[bi];
        if (b.mode !== 'held' || b.seen) continue;
        const tr = getTracker(b.owner);
        tr.lostTime += dt;
        if (tr.lostTime >= TRACK_LOSS_DROP) {
          b.owner = null;
          b.mode = 'off';
        }
      }

      return anyTracked;
    },
  };
}
