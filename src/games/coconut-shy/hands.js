// Bare-hand (and optional controller) grab, ~70 ms velocity smoothing,
// spike clamping, 5-ball auto-replenishing trough, and subtle magnetic
// aim-assist cone tuned for crisp left-to-right sniping across 5 posts.
// Pure (no three.js) so every interaction edge case is unit-tested.
import { clamp } from './layout.js';
import { G_BALL } from './sim.js';

export const WINDOW_S = 0.072;          // ~70 ms release velocity smoothing window
export const PICKUP_R = 0.12;           // ~10-12 cm generous bare-hand pickup radius
export const MAX_STEP_JUMP = 0.24;      // single-frame tracking teleport clamp (m)
export const MAX_RAW_SPEED = 5.0;       // clamp raw hand-tracking velocity spikes (m/s)
export const MIN_THROW_SPEED = 0.55;    // below this, release is a gentle drop
export const SWEET_MIN = 2.65;          // calm overhand tosses cleanly reach the posts
export const SWEET_MAX = 4.35;          // force-neutral ceiling (never rewards violent force)
export const ASSIST_INNER_DEG = 6.5;    // full subtle pull inside 6.5 deg
export const ASSIST_OUTER_DEG = 16.5;   // tapers cleanly to 0 at 16.5 deg (preserves L-to-R aim!)
export const ASSIST_MAX_BLEND = 0.56;   // crisp & fair without snapping across posts

const DEG = Math.PI / 180;

// Ballistic velocity from p to q at speed `speed` under gravity G_BALL.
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

// Smooth hand velocity over the last ~70 ms before release, rejecting
// single-frame tracking teleports and clamping tracking spikes while
// preserving peak forward throw impulse against finger-opening lag.
export function smoothVelocity(samples, now) {
  let first = 0;
  while (first < samples.length && now - samples[first].t > WINDOW_S) first++;
  const count = samples.length - first;
  if (count < 2) return { x: 0, y: 0, z: 0 };

  let sumW = 0, vx = 0, vy = 0, vz = 0;
  let bestFwd = 0, peakX = 0, peakY = 0, peakZ = 0, hasPeak = false;

  for (let i = first + 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const dt = b.t - a.t;
    if (dt <= 1e-4) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const stepD = Math.hypot(dx, dy, dz);
    if (stepD > MAX_STEP_JUMP) continue;

    let sx = dx / dt, sy = dy / dt, sz = dz / dt;
    const sp = Math.hypot(sx, sy, sz);
    if (sp > MAX_RAW_SPEED) {
      const f = MAX_RAW_SPEED / sp;
      sx *= f; sy *= f; sz *= f;
    }

    const recency = 0.5 + 0.5 * ((i - first) / (count - 1));
    const fwdBoost = sz < -0.25 ? 1.35 : 0.75;
    const w = dt * recency * fwdBoost;
    vx += sx * w; vy += sy * w; vz += sz * w; sumW += w;

    if (-sz > bestFwd) {
      bestFwd = -sz;
      peakX = sx; peakY = sy; peakZ = sz;
      hasPeak = true;
    }
  }

  if (sumW <= 1e-6) return { x: 0, y: 0, z: 0 };
  vx /= sumW; vy /= sumW; vz /= sumW;

  if (hasPeak && bestFwd > 0.6 && -vz < bestFwd * 0.85) {
    vx = vx * 0.65 + peakX * 0.35;
    vy = vy * 0.65 + peakY * 0.35;
    vz = vz * 0.65 + peakZ * 0.35;
  }
  return { x: vx, y: vy, z: vz };
}

// Apply subtle magnetic aim-assist cone toward the nearest standing coconut
// along the player's throw vector.
export function applyAimAssist(origin, rawV, getTargets) {
  const rawSpeed = Math.hypot(rawV.x, rawV.y, rawV.z);
  if (rawSpeed < MIN_THROW_SPEED || rawV.z > -0.35) {
    return { v: { x: rawV.x, y: rawV.y, z: rawV.z }, assisted: false, targetId: null };
  }

  const tSpeed = clamp(rawSpeed * 1.16, SWEET_MIN, SWEET_MAX);
  const scale = tSpeed / rawSpeed;
  const baseV = {
    x: rawV.x * scale,
    y: rawV.y * scale + 0.28,
    z: rawV.z * scale,
  };
  const baseLen = Math.hypot(baseV.x, baseV.y, baseV.z) || 1;
  const bx = baseV.x / baseLen, by = baseV.y / baseLen, bz = baseV.z / baseLen;

  const probe = getTargets(0);
  if (!probe.length) return { v: baseV, assisted: false, targetId: null };
  const laneZ = probe[0].z;
  const estT = clamp((origin.z - laneZ) / Math.max(1.6, -baseV.z), 0.14, 0.56);
  const targets = getTargets(estT);

  const outerRad = ASSIST_OUTER_DEG * DEG;
  const innerRad = ASSIST_INNER_DEG * DEG;
  let best = null;

  for (let i = 0; i < targets.length; i++) {
    const tgt = targets[i];
    const req = ballisticVelocity(origin, tgt, tSpeed);
    const rLen = Math.hypot(req.x, req.y, req.z) || 1;
    const dot = clamp((bx * req.x + by * req.y + bz * req.z) / rLen, -1, 1);
    const angle = Math.acos(dot);
    if (angle > outerRad) continue;
    if (!best || angle < best.angle) best = { tgt, req, angle };
  }

  if (!best) return { v: baseV, assisted: false, targetId: null };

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

export function createHandSystem(fit, { onGrab = () => {}, onThrow = () => {} } = {}) {
  // 5 chunky tan wooden balls in the counter trough; auto-replenish immediately when grabbed.
  const slots = fit.trough.slots.map((x, i) => ({
    index: i,
    x,
    y: fit.trough.y,
    z: fit.trough.z,
    age: 1,
    spin: i * 1.15,
  }));

  const held = new Map();
  const seen = new Set();
  let clock = 0;
  let grabCounter = 0;

  function replenish(slot) {
    slot.age = 0.04;
    slot.spin = ((++grabCounter) * 0.95) % (Math.PI * 2);
  }

  function handPoint(h) {
    const shape = h.shape;
    const p = shape?.palm ?? h;
    if (!p || !Number.isFinite(p.x + p.y + p.z)) return null;
    if (h.hand && !shape) return null;
    const tip = shape?.tip && Number.isFinite(shape.tip.x + shape.tip.y + shape.tip.z) ? shape.tip : p;
    return {
      x: p.x, y: p.y, z: p.z,
      tipX: tip.x, tipY: tip.y, tipZ: tip.z,
      nx: shape?.normal?.x ?? 0,
      ny: shape?.normal?.y ?? 0,
      nz: shape?.normal?.z ?? -1,
      pinch: shape?.pinch ?? 0,
      curl: shape?.curl ?? 0,
      isHand: !!shape,
    };
  }

  function setCarryPos(out, hp, gripMode, R) {
    if (gripMode === 'pinch' && hp.isHand) {
      out.x = hp.tipX;
      out.y = hp.tipY - R * 0.45;
      out.z = hp.tipZ;
    } else {
      out.x = hp.x + hp.nx * R * 0.60;
      out.y = hp.y + hp.ny * R * 0.60;
      out.z = hp.z + hp.nz * R * 0.60;
    }
  }

  const _carry = { x: 0, y: 0, z: 0 };

  function update(dt, hands, sim, holders = []) {
    dt = clamp(dt, 0, 0.1);
    clock += dt;

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (s.age < 1) s.age = Math.min(1, s.age + dt / 0.14);
    }

    seen.clear();
    let trackedCount = 0;

    for (let hi = 0; hi < hands.length; hi++) {
      const h = hands[hi];
      const hp = handPoint(h);
      if (!hp) continue;
      trackedCount++;
      seen.add(h.id);

      let hold = held.get(h.id);
      if (!hold) {
        // Forgiving bare-hand grab (pinch or loose hand-close) + optional controller/SDK proxy.
        const pinchGrab = hp.isHand && hp.pinch > 0.46;
        const fistGrab = hp.isHand && hp.curl > 0.34;
        const triggerGrab = !hp.isHand && (h.start || h.active);
        const proxyGrab = holders.includes(h.id);
        if (!pinchGrab && !fistGrab && !triggerGrab && !proxyGrab) continue;

        let bestSlot = null, bestD = Infinity;
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          if (s.age < 0.25) continue;
          const dPalm = Math.hypot(hp.x - s.x, hp.y - s.y, hp.z - s.z);
          const dTip = Math.hypot(hp.tipX - s.x, hp.tipY - s.y, hp.tipZ - s.z);
          const d = Math.min(dPalm, dTip);
          const radius = holders[i] === h.id ? PICKUP_R * 1.15 : PICKUP_R;
          if (d <= radius && d < bestD) {
            bestD = d;
            bestSlot = s;
          }
        }
        if (!bestSlot) continue;

        const gripMode = !hp.isHand ? 'ctrl' : (pinchGrab && hp.pinch >= hp.curl ? 'pinch' : 'fist');
        setCarryPos(_carry, hp, gripMode, fit.R);
        hold = {
          handId: h.id,
          gripMode,
          isHand: hp.isHand,
          x: bestSlot.x, y: bestSlot.y, z: bestSlot.z,
          offX: bestSlot.x - _carry.x,
          offY: bestSlot.y - _carry.y,
          offZ: bestSlot.z - _carry.z,
          gripT: 0,
          lostT: 0,
          prevCurl: hp.curl,
          prevPinch: hp.pinch,
          samples: [{ t: clock, x: hp.x, y: hp.y, z: hp.z }],
        };
        held.set(h.id, hold);
        replenish(bestSlot);
        h.buzz?.(0.18, 22);
        onGrab({ handId: h.id, x: bestSlot.x, y: bestSlot.y, z: bestSlot.z });
        continue;
      }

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

      setCarryPos(_carry, hp, hold.gripMode, fit.R);
      const snap = Math.max(0, 1 - hold.gripT / 0.065);
      hold.x = _carry.x + hold.offX * snap;
      hold.y = _carry.y + hold.offY * snap;
      hold.z = _carry.z + hold.offZ * snap;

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
        release = (hp.pinch < 0.28 && hp.curl < 0.36 && !h.active) || (movingFwd && dPinch < -2.5 && hp.pinch < 0.44);
      } else {
        release = (hp.curl < 0.24 && hp.pinch < 0.38) || (movingFwd && dCurl < -2.2 && hp.curl < 0.40);
      }

      if (release) {
        const origin = { x: hold.x, y: hold.y, z: hold.z };
        const { v, assisted, targetId } = applyAimAssist(origin, rawV, T => sim.targets(T));
        const thrown = v.z < -0.35 && Math.hypot(v.x, v.y, v.z) >= MIN_THROW_SPEED;
        sim.launch(origin, v, thrown);
        held.delete(h.id);
        h.buzz?.(thrown ? 0.25 : 0.1, 28);
        onThrow({ handId: h.id, origin, v, thrown, assisted, targetId });
      }
    }

    // Conservative tracking-loss handling: drop held ball safely after brief grace.
    for (const [id, hold] of held) {
      if (seen.has(id)) continue;
      hold.lostT += dt;
      if (hold.lostT > 0.12) {
        sim.launch({ x: hold.x, y: hold.y, z: hold.z }, { x: 0, y: 0, z: 0 }, false);
        held.delete(id);
      }
    }

    return trackedCount;
  }

  return { slots, held, update };
}
