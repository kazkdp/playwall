import { take, release, clamp } from './lane.js';

export function playHands(s, fit, hands, dt, holders = []) {
  const { scale, y, glass } = fit;
  let tracked = false;
  for (const b of s.balls) if (b.mode === 'held') b.seen = false;
  for (const h of hands) {
    const p = h.shape?.palm ?? h;
    if (!Number.isFinite(p.x + p.y + p.z) || (h.hand && !h.shape)) continue;
    const x = (p.x - fit.x) / scale,
      z = (p.z - glass) / scale,
      height = (p.y - y) / scale;
    tracked = true;
    const curl = Math.max(h.shape?.curl ?? 0, h.shape?.pinch ?? 0);
    let b = s.balls.find((q) => q.owner === h.id && q.mode === 'held');
    if (b && Math.hypot(x - b.lastX, z - b.lastZ, height - b.lastY) * scale > 0.31) continue;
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
        if (d.age < 1 || Math.hypot(x - d.x, height - d.y, z - d.z) * scale > 0.132) continue;
        // The grip proxy covers the SDK's close grab. Also accept select
        // and a relaxed fist on the larger moving ball, including pinch.
        if (!(holders[i] === h.id || h.start || h.active || curl > 0.54)) continue;
        b = take(s, d, h.id);
        if (!b) break;
        Object.assign(b, { lastX: x, lastZ: z, lastY: height, dx: 0, dz: 0, back: z, peak: curl, seen: true });
        h.buzz?.(0.16, 25);
        break;
      }
      continue;
    }
    b.seen = true;
    const k = 1 - Math.exp(-dt * 23);
    if (dt > 0) {
      b.dx += k * (clamp((x - b.lastX) / dt, -2, 2) - b.dx);
      b.dz += k * (clamp((z - b.lastZ) / dt, -2, 2) - b.dz);
    }
    b.lastX = x;
    b.lastY = height;
    b.lastZ = z;
    b.back = Math.max(b.back, z);
    b.x = x;
    b.y = Math.max(0.057, height);
    b.z = z;
    b.peak = Math.max(b.peak, curl);
    if (h.end || (!h.shape && !h.active) || (h.shape && (curl < 0.31 || (b.peak > 0.68 && curl < 0.43)))) {
      // A slow push followed by a pause before opening is still a roll.
      if (release(s, b, b.dx, b.dz < 0.05 && b.back - z > 0.026 ? Math.min(-0.12, b.dz) : b.dz))
        h.buzz?.(0.22, 38);
    }
  }
  for (const b of s.balls)
    if (b.mode === 'held' && !b.seen) {
      b.owner = null;
      b.mode = 'off';
    }
  return tracked;
}
