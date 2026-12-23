import { take, release, clamp, R, smooth } from './lane.js';

// The grip point moves as fingers open. Measure the swing at the palm
// instead, retaining the last forward stroke through a short release lag.
function swing(b, x, y, z, dt) {
  const k = 1 - Math.exp(-dt * 26);
  if (dt > 0) {
    b.dx += k * (clamp((x - b.lastX) / dt, -2, 2) - b.dx);
    b.dy += k * (clamp((y - b.lastY) / dt, -2, 2) - b.dy);
    b.dz += k * (clamp((z - b.lastZ) / dt, -2, 2) - b.dz);
  }
  b.lastX = x;
  b.lastY = y;
  b.lastZ = z;
  b.back = Math.max(b.back, z);
  b.lag += dt;
  if (b.dz < -0.035 && (b.lag > 0.09 || b.dz < b.strokeZ * 0.78)) {
    b.strokeX = b.dx;
    b.strokeY = b.dy;
    b.strokeZ = b.dz;
    b.lag = 0;
  }
}

export function playHands(s, fit, hands, dt, holders = []) {
  const { scale, y, glass } = fit;
  let tracked = false;
  for (const b of s.balls) if (b.mode === 'held') b.seen = false;
  for (const h of hands) {
    const shape = h.shape,
      p = shape?.palm ?? h;
    if (!Number.isFinite(p.x + p.y + p.z) || (h.hand && !shape)) continue;
    const x = (p.x - fit.x) / scale,
      z = (p.z - glass) / scale,
      height = (p.y - y) / scale;
    const pinch = shape?.pinch ?? 0,
      curl = shape?.curl ?? 0;
    let b = s.balls.find((q) => q.owner === h.id && q.mode === 'held');
    if (b && (b.isHand !== !!shape || Math.hypot(x - b.lastX, z - b.lastZ, height - b.lastY) * scale > 0.31))
      continue;
    tracked = true;
    const tip = shape?.tip;
    const normal = shape?.normal;
    // A pinch carries the ball below the finger pads. A fist cups it on
    // the palm side of the knuckles. Keep the same grip until released.
    const finger = b ? b.finger : !!tip && (pinch > 0.53 || h.active || h.start);
    const useTip = finger && tip && Number.isFinite(tip.x + tip.y + tip.z);
    const cx = useTip ? (tip.x - fit.x) / scale : x + (normal?.x ?? 0) * R * 0.78;
    const cy = useTip ? (tip.y - y) / scale - R * 0.65 : height + (normal?.y ?? 0) * R * 0.78;
    const cz = useTip ? (tip.z - glass) / scale : z + (normal?.z ?? -1) * R * 0.78;
    if (!Number.isFinite(cx + cy + cz)) continue;
    if (!b) {
      if (
        s.phase === 'prize' &&
        s.time > 1 &&
        s.wind === 0 &&
        Math.hypot(x, height - 0.09, z - (s.front - 0.165)) * scale < 0.102
      ) {
        s.wind = 5;
        s.emit('wind');
        h.buzz?.(0.16, 36);
        continue;
      }
      for (let i = 0; i < s.docks.length; i++) {
        const d = s.docks[i];
        if (d.age < 1) continue;
        const distance =
          Math.min(Math.hypot(cx - d.x, cy - d.y, cz - d.z), Math.hypot(x - d.x, height - d.y, z - d.z)) * scale;
        const sdk = holders[i] === h.id;
        if (distance > (sdk ? 0.13 : 0.103) || !(sdk || h.start || h.active || pinch > 0.6 || curl > 0.49))
          continue;
        b = take(s, d, h.id);
        if (!b) break;
        Object.assign(b, {
          lastX: x,
          lastZ: z,
          lastY: height,
          dx: 0,
          dy: 0,
          dz: 0,
          back: z,
          lag: 1,
          strokeZ: 0,
          finger,
          isHand: !!shape,
          seen: true,
          gripTime: 0,
          offsetX: d.x - cx,
          offsetY: d.y - cy,
          offsetZ: d.z - cz,
        });
        h.buzz?.(0.16, 25);
        break;
      }
      continue;
    }
    b.seen = true;
    swing(b, x, height, z, dt);
    b.gripTime += dt;
    const remaining = 1 - smooth(b.gripTime / 0.094);
    b.x = cx + b.offsetX * remaining;
    b.y = Math.max(R, cy + b.offsetY * remaining);
    b.z = cz + b.offsetZ * remaining;
    // Opening the thumb should not drop a ball held with the other fingers.
    const open = !shape ? h.end || !h.active : finger ? pinch < 0.4 || h.end : curl < 0.27 && pinch < 0.45;
    if (open) {
      const travel = (b.back - z) * scale;
      const recent = b.lag < 0.105 && b.dz < 0.13;
      const forward = recent ? b.strokeZ : b.dz;
      const vz = travel < 0.01 ? 0 : travel > 0.025 && forward < 0.05 ? Math.min(-0.12, forward) : forward;
      if (release(s, b, recent ? b.strokeX : b.dx, vz, recent ? b.strokeY : b.dy)) h.buzz?.(0.22, 38);
    }
  }
  for (const b of s.balls)
    if (b.mode === 'held' && !b.seen) {
      b.owner = null;
      b.mode = 'off';
    }
  return tracked;
}
