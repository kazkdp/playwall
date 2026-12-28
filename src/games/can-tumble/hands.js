// Bare-hand (and optional controller) grab, 70 ms velocity smoothing, spike
// clamping, auto-replenishing trough, and subtle magnetic aim-assist cone.
// Pure (no three.js) so every interaction case is unit-tested.
import { clamp } from './layout.js';
import { G_BALL } from './tumble.js';

export const WINDOW_S = 0.075;          // ~70 ms smoothing window before release
export const PICKUP_R = 0.135;          // generous bare-hand pickup radius (m)
export const MAX_STEP_JUMP = 0.24;      // single-frame teleport guard (m)
export const MAX_RAW_SPEED = 5.0;       // clamp hand-tracking velocity spikes (m/s)
export const MIN_THROW_SPEED = 0.55;    // below this, a release is a gentle drop
export const SWEET_MIN = 2.5;           // gentle tosses still reach the shelf
export const SWEET_MAX = 4.4;           // never rewards violent force
export const ASSIST_INNER_DEG = 8;      // full subtle pull inside 8 deg
export const ASSIST_OUTER_DEG = 21;     // tapers smoothly to 0 at 21 deg
export const ASSIST_MAX_BLEND = 0.62;   // subtle magnetic cone, preserves throw feel

const DEG = Math.PI / 180;

// Ballistic velocity from p to target q with horizontal/forward speed s and gravity G_BALL.
export function ballisticVelocity(p, q, speed) {
  const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-4) return { x: 0, y: 0, z: -speed, T: 0.2 };
  const T = clamp(dist / Math.max(1.6, speed), 0.12, 0.72);
  return {
    x: dx / T,
    y: dy / T + 0.5 * G_BALL * T,
    z: dz / T,
    T,
  };
}

// Compute smoothed throw velocity from the last ~70 ms of position samples,
// clamping per-step tracking spikes and keeping recent peak forward impulse
// against WebXR finger-opening deceleration lag.
export function smoothVelocity(samples, now) {
  const win = samples.filter(s => now - s.t <= WINDOW_S);
  if (win.length < 2) return { x: 0, y: 0, z: 0 };

  let sumW = 0, vx = 0, vy = 0, vz = 0;
  let bestFwd = 0, peak = null;

  for (let i = 1; i < win.length; i++) {
    const a = win[i - 1], b = win[i];
    const dt = b.t - a.t;
    if (dt <= 1e-4) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const stepD = Math.hypot(dx, dy, dz);
    if (stepD > MAX_STEP_JUMP) continue; // ignore single-frame tracking teleport

    let sx = dx / dt, sy = dy / dt, sz = dz / dt;
    const sp = Math.hypot(sx, sy, sz);
    if (sp > MAX_RAW_SPEED) {
      const f = MAX_RAW_SPEED / sp;
      sx *= f; sy *= f; sz *= f;
    }

    // Weight newer samples slightly higher, and forward throw motion strongly.
    const recency = 0.5 + 0.5 * (i / (win.length - 1));
    const fwdBoost = sz < -0.25 ? 1.35 : 0.75;
    const w = dt * recency * fwdBoost;
    vx += sx * w; vy += sy * w; vz += sz * w; sumW += w;

    if (-sz > bestFwd) {
      bestFwd = -sz;
      peak = { x: sx, y: sy, z: sz };
    }
  }

  if (sumW <= 1e-6) return { x: 0, y: 0, z: 0 };
  vx /= sumW; vy /= sumW; vz /= sumW;

  // Blend slightly toward the peak forward sample inside the 70 ms window so
  // natural deceleration while opening fingers doesn't kill a crisp toss.
  if (peak && bestFwd > 0.6 && -vz < bestFwd * 0.85) {
    vx = vx * 0.65 + peak.x * 0.35;
    vy = vy * 0.65 + peak.y * 0.35;
    vz = vz * 0.65 + peak.z * 0.35;
  }
  return { x: vx, y: vy, z: vz };
}

// Apply subtle magnetic aim-assist cone toward valid stacked can targets.
// Returns { v, assisted, targetId }.
export function applyAimAssist(origin, rawV, getTargets) {
  const rawSpeed = Math.hypot(rawV.x, rawV.y, rawV.z);
  if (rawSpeed < MIN_THROW_SPEED || rawV.z > -0.35) {
    return { v: { ...rawV }, assisted: false, targetId: null };
  }

  // Normalize release into a comfortable, force-neutral speed band so gentle
  // throws reach the cans and hard throws are not rewarded over calm ones.
  const tSpeed = clamp(rawSpeed * 1.18, SWEET_MIN, SWEET_MAX);
  const scale = tSpeed / rawSpeed;
  // Add a small natural upward lift when releasing level so throws arc nicely.
  const baseV = {
    x: rawV.x * scale,
    y: rawV.y * scale + 0.32,
    z: rawV.z * scale,
  };
  const baseLen = Math.hypot(baseV.x, baseV.y, baseV.z) || 1;
  const bx = baseV.x / baseLen, by = baseV.y / baseLen, bz = baseV.z / baseLen;

  // Estimate flight time to shelf to lead moving targets accurately.
  const probeTargets = getTargets(0);
  if (!probeTargets.length) return { v: baseV, assisted: false, targetId: null };
  const shelfZ = probeTargets[0].z;
  const estT = clamp((origin.z - shelfZ) / Math.max(1.6, -baseV.z), 0.14, 0.58);
  const targets = getTargets(estT);

  const outerRad = ASSIST_OUTER_DEG * DEG;
  const innerRad = ASSIST_INNER_DEG * DEG;
  let best = null;

  for (const tgt of targets) {
    const req = ballisticVelocity(origin, tgt, tSpeed);
    const rLen = Math.hypot(req.x, req.y, req.z) || 1;
    const dot = clamp((bx * req.x + by * req.y + bz * req.z) / rLen, -1, 1);
    const angle = Math.acos(dot);
    if (angle > outerRad) continue;
    // Slight preference for gold/heavy cans only when angles are nearly tied.
    const score = angle - (tgt.kind === 'gold' ? 0.012 : 0);
    if (!best || score < best.score) best = { tgt, req, angle, score };
  }

  if (!best) return { v: baseV, assisted: false, targetId: null };

  // Smooth falloff: strong near center of cone, zero at outer edge.
  const u = clamp((outerRad - best.angle) / Math.max(1e-4, outerRad - innerRad), 0, 1);
  const smooth = u * u * (3 - 2 * u);
  const blend = ASSIST_MAX_BLEND * smooth;

  return {
    v: {
      x: baseV.x + (best.req.x - baseV.x) * blend,
      y: baseV.y + (best.req.y - baseV.y) * blend,
      z: baseV.z + (best.req.z - baseV.z) * blend,
    },
    assisted: blend > 0.02,
    targetId: best.tgt.id,
  };
}

export const BALL_COLORS = [0xff2e3b, 0x1e88ff, 0xffc400, 0x22c55e];

export function createHandSystem(fit, { onGrab = () => {}, onThrow = () => {} } = {}) {
  const slots = fit.trough.slots.map((x, i) => ({
    index: i,
    x,
    y: fit.trough.y,
    z: fit.trough.z,
    age: 1, // 0..1 pop-in scale; auto-replenishes immediately when taken
    color: BALL_COLORS[i % BALL_COLORS.length],
    spin: i * 1.1,
  }));

  const held = new Map(); // handId -> state
  let nextColor = slots.length;
  let clock = 0;

  function replenish(slot) {
    slot.age = 0.05;
    slot.color = BALL_COLORS[nextColor++ % BALL_COLORS.length];
    slot.spin = (nextColor * 0.9) % (Math.PI * 2);
  }

  function handPoint(h) {
    const shape = h.shape;
    const p = shape?.palm ?? h;
    if (!p || !Number.isFinite(p.x + p.y + p.z)) return null;
    if (h.hand && !shape) return null;
    return {
      x: p.x,
      y: p.y,
      z: p.z,
      tip: shape?.tip && Number.isFinite(shape.tip.x + shape.tip.y + shape.tip.z) ? shape.tip : p,
      normal: shape?.normal ?? { x: 0, y: 0, z: -1 },
      pinch: shape?.pinch ?? 0,
      curl: shape?.curl ?? 0,
      isHand: !!shape,
    };
  }

  function carryPos(hp, gripMode, R) {
    if (gripMode === 'pinch' && hp.isHand) {
      return { x: hp.tip.x, y: hp.tip.y - R * 0.45, z: hp.tip.z };
    }
    return {
      x: hp.x + hp.normal.x * R * 0.62,
      y: hp.y + hp.normal.y * R * 0.62,
      z: hp.z + hp.normal.z * R * 0.62,
    };
  }

  function update(dt, hands, tumble, holders = []) {
    dt = clamp(dt, 0, 0.1);
    clock += dt;

    // Auto-replenish trough slots rapidly so the trough is never empty.
    for (const s of slots) {
      if (s.age < 1) s.age = Math.min(1, s.age + dt / 0.14);
    }

    const seen = new Set();
    let trackedCount = 0;

    for (const h of hands) {
      const hp = handPoint(h);
      if (!hp) continue;
      trackedCount++;
      seen.add(h.id);

      let hold = held.get(h.id);
      if (!hold) {
        // Forgiving grab: pinch, loose hand-close, controller trigger, or SDK grab proxy.
        const pinchGrab = hp.isHand && hp.pinch > 0.48;
        const fistGrab = hp.isHand && hp.curl > 0.36;
        const triggerGrab = !hp.isHand && (h.start || h.active);
        const wantsGrab = pinchGrab || fistGrab || triggerGrab || holders.includes(h.id);
        if (!wantsGrab) continue;

        let bestSlot = null, bestD = Infinity;
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          if (s.age < 0.25) continue;
          const dPalm = Math.hypot(hp.x - s.x, hp.y - s.y, hp.z - s.z);
          const dTip = Math.hypot(hp.tip.x - s.x, hp.tip.y - s.y, hp.tip.z - s.z);
          const d = Math.min(dPalm, dTip);
          const radius = holders[i] === h.id ? PICKUP_R * 1.15 : PICKUP_R;
          if (d <= radius && d < bestD) { bestD = d; bestSlot = s; }
        }
        if (!bestSlot) continue;

        const gripMode = !hp.isHand ? 'ctrl' : (pinchGrab && hp.pinch >= hp.curl ? 'pinch' : 'fist');
        const cPos = carryPos(hp, gripMode, fit.R);
        hold = {
          handId: h.id,
          gripMode,
          isHand: hp.isHand,
          color: bestSlot.color,
          x: bestSlot.x,
          y: bestSlot.y,
          z: bestSlot.z,
          offX: bestSlot.x - cPos.x,
          offY: bestSlot.y - cPos.y,
          offZ: bestSlot.z - cPos.z,
          gripT: 0,
          lostT: 0,
          prevCurl: hp.curl,
          prevPinch: hp.pinch,
          samples: [{ t: clock, x: hp.x, y: hp.y, z: hp.z }],
        };
        held.set(h.id, hold);
        replenish(bestSlot);
        h.buzz?.(0.18, 22);
        onGrab({ handId: h.id, x: bestSlot.x, y: bestSlot.y, z: bestSlot.z, color: hold.color });
        continue;
      }

      // Update held ball position and record ~70 ms motion window.
      hold.lostT = 0;
      hold.gripT += dt;
      const last = hold.samples[hold.samples.length - 1];
      const jump = last ? Math.hypot(hp.x - last.x, hp.y - last.y, hp.z - last.z) : 0;
      if (!last || jump <= MAX_STEP_JUMP) {
        hold.samples.push({ t: clock, x: hp.x, y: hp.y, z: hp.z });
      }
      while (hold.samples.length > 16 || (hold.samples.length > 2 && clock - hold.samples[0].t > WINDOW_S + 0.03)) {
        hold.samples.shift();
      }

      const cPos = carryPos(hp, hold.gripMode, fit.R);
      const snap = Math.max(0, 1 - hold.gripT / 0.07);
      hold.x = cPos.x + hold.offX * snap;
      hold.y = cPos.y + hold.offY * snap;
      hold.z = cPos.z + hold.offZ * snap;

      const dCurl = dt > 1e-4 ? (hp.curl - hold.prevCurl) / dt : 0;
      const dPinch = dt > 1e-4 ? (hp.pinch - hold.prevPinch) / dt : 0;
      hold.prevCurl = hp.curl;
      hold.prevPinch = hp.pinch;

      const rawV = smoothVelocity(hold.samples, clock);
      const movingFwd = rawV.z < -0.5;
      let release = false;
      if (!hold.isHand) {
        release = h.end || !h.active;
      } else if (hold.gripMode === 'pinch') {
        release = (hp.pinch < 0.30 && hp.curl < 0.38 && !h.active) || (movingFwd && dPinch < -2.6 && hp.pinch < 0.45);
      } else {
        release = (hp.curl < 0.25 && hp.pinch < 0.40) || (movingFwd && dCurl < -2.3 && hp.curl < 0.42);
      }

      if (release) {
        const origin = { x: hold.x, y: hold.y, z: hold.z };
        const { v, assisted, targetId } = applyAimAssist(origin, rawV, T => tumble.targets(T));
        const thrown = v.z < -0.35 && Math.hypot(v.x, v.y, v.z) >= MIN_THROW_SPEED;
        const ball = tumble.launch(origin, v, thrown);
        ball.color = hold.color;
        held.delete(h.id);
        h.buzz?.(thrown ? 0.25 : 0.1, 28);
        onThrow({ handId: h.id, origin, v, thrown, assisted, targetId, color: hold.color });
      }
    }

    // Conservative tracking-loss handling: drop held ball safely after brief grace.
    for (const [id, hold] of held) {
      if (seen.has(id)) continue;
      hold.lostT += dt;
      if (hold.lostT > 0.12) {
        const ball = tumble.launch({ x: hold.x, y: hold.y, z: hold.z }, { x: 0, y: 0, z: 0 }, false);
        ball.color = hold.color;
        held.delete(id);
      }
    }

    return trackedCount;
  }

  return { slots, held, update };
}
